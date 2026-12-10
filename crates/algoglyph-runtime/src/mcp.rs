//! The MCP server over stdio: JSON-RPC 2.0, one message per line (the MCP stdio transport).
//! Every registered capability is one tool, derived from its descriptor: the name is the id
//! with dots made underscores ([`crate::tool_name`]), the input and output schemas are the
//! capability's own. A refusal is a tool result with `isError: true` whose text is the same
//! `{ code, reason, field, message }` every transport returns; a call of a tool this runtime
//! does not register is a JSON-RPC error carrying `unknown_capability`.
use std::io::{BufRead, Write};

use serde_json::{json, Value};

use crate::{tool_name, InvokeError, Registry};

/// The protocol revision this server speaks (structured tool output, output schemas).
pub const PROTOCOL_VERSION: &str = "2025-06-18";

fn tools(reg: &Registry) -> Value {
    let list: Vec<Value> = reg
        .descriptors()
        .into_iter()
        .map(|d| {
            json!({
                "name": tool_name(&d.id),
                "title": d.title,
                "description": format!("{} Capability {} v{}.", d.summary, d.id, d.contract_version),
                "inputSchema": d.input_schema,
                "outputSchema": d.output_schema,
                "annotations": { "readOnlyHint": true, "idempotentHint": true, "openWorldHint": false },
            })
        })
        .collect();
    json!({ "tools": list })
}

fn call(reg: &Registry, params: &Value) -> Result<Value, (i64, String, Value)> {
    let name = params.get("name").and_then(Value::as_str).unwrap_or_default();
    let Some(d) = reg.descriptors().into_iter().find(|d| tool_name(&d.id) == name) else {
        let e = InvokeError::unknown(name);
        return Err((-32602, e.message.clone(), json!(e)));
    };
    let args = params.get("arguments").cloned().unwrap_or_else(|| json!({}));
    Ok(match reg.invoke(&d.id, &args.to_string()) {
        Ok(result) => json!({
            "content": [{ "type": "text", "text": result.to_string() }],
            "structuredContent": result,
            "isError": false,
        }),
        Err(e) => json!({
            "content": [{ "type": "text", "text": json!({ "error": e }).to_string() }],
            "isError": true,
        }),
    })
}

/// Answer one message; `None` for a notification, which gets no reply.
pub fn handle(reg: &Registry, msg: &Value) -> Option<Value> {
    let id = msg.get("id").cloned();
    let method = msg.get("method").and_then(Value::as_str).unwrap_or_default();
    let params = msg.get("params").cloned().unwrap_or(Value::Null);
    let id = id?; // a notification (no id): initialized, cancelled, … needs no answer
    let result = match method {
        "initialize" => Ok(json!({
            "protocolVersion": PROTOCOL_VERSION,
            "capabilities": { "tools": { "listChanged": false } },
            "serverInfo": { "name": "algoglyph", "version": env!("CARGO_PKG_VERSION") },
        })),
        "ping" => Ok(json!({})),
        "tools/list" => Ok(tools(reg)),
        "tools/call" => call(reg, &params),
        other => Err((-32601, format!("method '{other}' is not served"), Value::Null)),
    };
    Some(match result {
        Ok(r) => json!({ "jsonrpc": "2.0", "id": id, "result": r }),
        Err((code, message, data)) => {
            json!({ "jsonrpc": "2.0", "id": id, "error": { "code": code, "message": message, "data": data } })
        }
    })
}

/// Answer one line of the stdio transport with the line the server writes, `None` when it writes
/// none (a blank line, a notification). [`serve`] writes exactly this; the lab answers it in wasm
/// (`{"op":"mcp","line":…}`), which is how the Node host installed from the site serves the same
/// bytes as this server without a second implementation of the protocol.
pub fn reply(reg: &Registry, line: &str) -> Option<String> {
    if line.trim().is_empty() {
        return None;
    }
    let reply = match serde_json::from_str::<Value>(line) {
        Ok(msg) => handle(reg, &msg),
        Err(e) => Some(json!({ "jsonrpc": "2.0", "id": null,
            "error": { "code": -32700, "message": format!("parse error: {e}") } })),
    };
    reply.map(|r| r.to_string())
}

/// Serve messages from `input` until it closes, one JSON line in, one JSON line out.
pub fn serve(reg: &Registry, input: impl BufRead, mut output: impl Write) -> std::io::Result<()> {
    for line in input.lines() {
        if let Some(r) = reply(reg, &line?) {
            writeln!(output, "{r}")?;
            output.flush()?;
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn session(lines: &[Value]) -> Vec<Value> {
        let input: String = lines.iter().map(|l| l.to_string() + "\n").collect();
        let mut out = Vec::new();
        serve(&Registry::builtin(), input.as_bytes(), &mut out).unwrap();
        String::from_utf8(out).unwrap().lines().map(|l| serde_json::from_str(l).unwrap()).collect()
    }

    #[test]
    fn discovery_to_result_in_one_session() {
        let reference: Value = serde_json::from_str(crate::pathfinding::REFERENCE).unwrap();
        let out = session(&[
            json!({"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":PROTOCOL_VERSION,"capabilities":{},"clientInfo":{"name":"t","version":"0"}}}),
            json!({"jsonrpc":"2.0","method":"notifications/initialized"}),
            json!({"jsonrpc":"2.0","id":2,"method":"tools/list"}),
            json!({"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"algoglyph_pathfinding_compare","arguments":reference}}),
            json!({"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"algoglyph_pathfinding_compare","arguments":{"grid":{"width":0,"height":1},"start":[0,0],"goal":[0,0]}}}),
            json!({"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"name":"nope","arguments":{}}}),
        ]);
        assert_eq!(out.len(), 5, "the notification gets no reply");
        assert_eq!(out[0]["result"]["protocolVersion"], PROTOCOL_VERSION);
        assert_eq!(out[1]["result"]["tools"][0]["name"], "algoglyph_pathfinding_compare");
        assert_eq!(out[2]["result"]["structuredContent"]["astar"]["cost"], 24);
        assert_eq!(out[3]["result"]["isError"], true);
        let err: Value = serde_json::from_str(out[3]["result"]["content"][0]["text"].as_str().unwrap()).unwrap();
        assert_eq!(err["error"]["reason"], "empty_grid");
        assert_eq!(out[4]["error"]["data"]["code"], "unknown_capability");
    }

    #[test]
    fn the_sources_tools_answer_a_tools_call_over_mcp() {
        let out = session(&[
            json!({"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"algoglyph_sources_list","arguments":{}}}),
            json!({"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"algoglyph_sources_get","arguments":{"source":"murphy-mlapp","chapter":11}}}),
            json!({"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"algoglyph_sources_get","arguments":{"source":"nope"}}}),
        ]);
        let listed = out[0]["result"]["structuredContent"]["sources"].as_array().unwrap();
        assert!(listed.iter().any(|s| s["id"] == "murphy-mlapp" && s["chapters"].as_array().unwrap().len() == 28));
        let chapter = &out[1]["result"]["structuredContent"]["chapters"][0];
        assert_eq!(chapter["n"], 11);
        assert!(chapter["algorithms"].as_array().unwrap().iter().any(|a| a["entry"] == "gaussian-mixture-em"));
        assert_eq!(out[2]["result"]["isError"], true);
    }

    #[test]
    fn a_line_gets_the_reply_serve_writes() {
        let reg = Registry::builtin();
        assert_eq!(reply(&reg, "  "), None, "a blank line is skipped");
        assert_eq!(reply(&reg, r#"{"jsonrpc":"2.0","method":"notifications/initialized"}"#), None);
        let ping = reply(&reg, r#"{"jsonrpc":"2.0","id":7,"method":"ping"}"#).unwrap();
        assert_eq!(ping, r#"{"id":7,"jsonrpc":"2.0","result":{}}"#);
        let bad: Value = serde_json::from_str(&reply(&reg, "{nope").unwrap()).unwrap();
        assert_eq!((bad["id"].clone(), bad["error"]["code"].clone()), (Value::Null, json!(-32700)));
        let mut out = Vec::new();
        serve(&reg, "{nope\n\n".as_bytes(), &mut out).unwrap();
        assert_eq!(String::from_utf8(out).unwrap(), reply(&reg, "{nope").unwrap() + "\n");
    }
}
