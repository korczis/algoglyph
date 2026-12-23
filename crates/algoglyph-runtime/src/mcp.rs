//! The MCP server over stdio: JSON-RPC 2.0, one message per line (the MCP stdio transport).
//! Every registered capability is one tool, derived from its descriptor: the name is the id
//! with dots made underscores ([`crate::tool_name`]), the input and output schemas are the
//! capability's own. A refusal is a tool result with `isError: true` whose text is the same
//! `{ code, reason, field, message }` every transport returns; a call of a tool this runtime
//! does not register is a JSON-RPC error carrying `unknown_capability`.
use std::io::{BufRead, Write};

use serde_json::{json, Value};

use crate::{tool_name, InvokeError, Registry};

/// Modern requests carry the version on each message. Only initialize selects the old wire.
pub const PROTOCOL_VERSION: &str = "2026-07-28";
const LEGACY: &str = "2025-06-18";
const VERSION: &str = "io.modelcontextprotocol/protocolVersion";
const CAPABILITIES: &str = "io.modelcontextprotocol/clientCapabilities";
const INFO: &str = "io.modelcontextprotocol/serverInfo";
/// How long a client may keep discovery and the tool list. The registry of a running server is
/// fixed; the site's next deploy replaces it, so the hint is minutes, not days.
const TTL_MS: u64 = 300_000;

type RpcError = (i64, String, Value);

fn server_info() -> Value {
    json!({ "name": "algoglyph", "version": env!("CARGO_PKG_VERSION") })
}

fn versions() -> Value {
    json!([PROTOCOL_VERSION, LEGACY])
}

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

fn call(reg: &Registry, params: &Value) -> Result<Value, RpcError> {
    let name = params.get("name").and_then(Value::as_str).unwrap_or_default();
    let Some(id) = reg.ids().find(|id| tool_name(id) == name) else {
        let e = InvokeError::unknown(name);
        return Err((-32602, e.message.clone(), json!(e)));
    };
    let args = params.get("arguments").cloned().unwrap_or_else(|| json!({}));
    Ok(match reg.invoke(id, &args.to_string()) {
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

fn dispatch(reg: &Registry, method: &str, params: &Value, legacy: bool) -> Result<Value, RpcError> {
    let meta = &params["_meta"];
    let modern = meta.get(VERSION).is_some() || meta.get(CAPABILITIES).is_some()
        || meta.get("io.modelcontextprotocol/clientInfo").is_some();
    let capabilities = json!({ "tools": { "listChanged": false } });
    if method == "initialize" && !modern {
        return Ok(json!({
            "protocolVersion": LEGACY, "capabilities": capabilities, "serverInfo": server_info(),
        }));
    }
    // 2026-07-28 removed ping, and an older client may send it before its handshake.
    if method == "ping" && !modern {
        return Ok(json!({}));
    }
    let old_wire = legacy && !modern && method != "server/discover";
    if !old_wire {
        let invalid = || {
            (-32602, "Missing or invalid MCP request metadata".into(), Value::Null)
        };
        let version = meta[VERSION].as_str().ok_or_else(invalid)?;
        if version != PROTOCOL_VERSION {
            return Err((-32022, "Unsupported protocol version".into(),
                json!({ "requested": version, "supported": versions() })));
        }
        if !meta[CAPABILITIES].is_object() {
            return Err(invalid());
        }
    }
    let mut result = match method {
        "server/discover" => json!({
            "supportedVersions": versions(), "capabilities": capabilities
        }),
        "tools/list" => tools(reg),
        "tools/call" => call(reg, params)?,
        other => return Err((-32601, format!("method '{other}' is not served"), Value::Null)),
    };
    if !old_wire {
        result["resultType"] = json!("complete");
        if matches!(method, "server/discover" | "tools/list") {
            result["ttlMs"] = json!(TTL_MS);
            result["cacheScope"] = json!("public");
        }
        result["_meta"] = json!({ (INFO): server_info() });
    }
    Ok(result)
}

/// Only a legacy handshake has connection state. A modern call always validates its own
/// metadata, including when a legacy client has used the same server.
#[derive(Default)]
pub struct Session {
    legacy: bool,
}

impl Session {
    /// The era of one HTTP request, which its headers name: HTTP has no connection to remember it.
    pub fn request(legacy: bool) -> Self {
        Session { legacy }
    }

    fn handle(&mut self, reg: &Registry, msg: &Value) -> Option<Value> {
        let method = msg.get("method").and_then(Value::as_str);
        let id = msg.get("id").cloned().unwrap_or(Value::Null);
        let readable = id.is_string() || id.is_i64() || id.is_u64();
        if msg["jsonrpc"] != "2.0" || method.is_none() || (msg.get("id").is_some() && !readable) {
            return Some(json!({ "jsonrpc": "2.0", "id": if readable { id } else { Value::Null },
                "error": { "code": -32600, "message": "Invalid Request" } }));
        }
        msg.get("id")?; // A notification never has a reply.
        let method = method.unwrap();
        Some(match dispatch(reg, method, &msg["params"], self.legacy) {
            Ok(result) => {
                if method == "initialize" {
                    self.legacy = true;
                }
                json!({ "jsonrpc": "2.0", "id": id, "result": result })
            }
            Err((code, message, data)) => json!({
                "jsonrpc": "2.0", "id": id,
                "error": { "code": code, "message": message, "data": data }
            }),
        })
    }
}

/// The native process and each installed lab host own one session.
pub fn reply(reg: &Registry, line: &str, session: &mut Session) -> Option<String> {
    if line.trim().is_empty() {
        return None;
    }
    let reply = match serde_json::from_str::<Value>(line) {
        Ok(msg) => session.handle(reg, &msg),
        Err(e) => Some(json!({ "jsonrpc": "2.0", "id": null,
            "error": { "code": -32700, "message": format!("parse error: {e}") } })),
    };
    reply.map(|r| r.to_string())
}

/// Process an independent message without an earlier handshake.
pub fn handle(reg: &Registry, msg: &Value) -> Option<Value> {
    Session::default().handle(reg, msg)
}

/// Serve messages from `input` until it closes, one JSON line in, one JSON line out.
pub fn serve(reg: &Registry, input: impl BufRead, mut output: impl Write) -> std::io::Result<()> {
    let mut session = Session::default();
    for line in input.lines() {
        if let Some(r) = reply(reg, &line?, &mut session) {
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
            json!({
                "jsonrpc":"2.0","id":1,"method":"initialize",
                "params":{
                    "protocolVersion":LEGACY,"capabilities":{},
                    "clientInfo":{"name":"t","version":"0"}
                }
            }),
            json!({"jsonrpc":"2.0","method":"notifications/initialized"}),
            json!({"jsonrpc":"2.0","id":2,"method":"tools/list"}),
            json!({"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"algoglyph_pathfinding_compare","arguments":reference}}),
            json!({"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"algoglyph_pathfinding_compare","arguments":{"grid":{"width":0,"height":1},"start":[0,0],"goal":[0,0]}}}),
            json!({"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"name":"nope","arguments":{}}}),
        ]);
        assert_eq!(out.len(), 5, "the notification gets no reply");
        assert_eq!(out[0]["result"]["protocolVersion"], LEGACY);
        assert_eq!(out[1]["result"]["tools"][0]["name"], "algoglyph_pathfinding_compare");
        assert_eq!(out[2]["result"]["structuredContent"]["astar"]["cost"], 24);
        assert_eq!(out[3]["result"]["isError"], true);
        let err: Value = serde_json::from_str(out[3]["result"]["content"][0]["text"].as_str().unwrap()).unwrap();
        assert_eq!(err["error"]["reason"], "empty_grid");
        assert_eq!(out[4]["error"]["data"]["code"], "unknown_capability");
    }

    fn request(id: &str, method: &str, mut params: Value) -> Value {
        params["_meta"] = json!({(VERSION):PROTOCOL_VERSION, (CAPABILITIES):{}});
        json!({"jsonrpc":"2.0","id":id,"method":method,"params":params})
    }

    #[test]
    fn every_message_stands_alone() {
        let reg = Registry::builtin();
        let ask = |msg: Value| handle(&reg, &msg).unwrap();
        let discover = request("first", "server/discover", json!({}));
        let result = &ask(discover.clone())["result"];
        assert_eq!(result["supportedVersions"], json!(["2026-07-28", "2025-06-18"]));
        assert_eq!(result["_meta"][INFO]["name"], "algoglyph");
        assert_eq!(result["capabilities"]["tools"]["listChanged"], false);
        assert_eq!(result["resultType"], "complete");
        let list = &ask(request("l", "tools/list", json!({})))["result"];
        for cacheable in [result, list] {
            assert_eq!(cacheable["cacheScope"], "public");
            assert!(cacheable["ttlMs"].as_u64().unwrap() > 0);
        }
        let mut bad = discover.clone();
        bad["params"]["_meta"][VERSION] = json!("unknown");
        let out = ask(bad.clone());
        assert_eq!(out["error"]["code"], -32022);
        assert_eq!(out["error"]["data"], json!({"requested":"unknown", "supported":versions()}));
        assert_eq!(out["id"], "first");
        for key in [VERSION, CAPABILITIES] {
            let mut missing = discover.clone();
            missing["params"]["_meta"].as_object_mut().unwrap().remove(key);
            assert_eq!(ask(missing)["error"]["code"], -32602);
        }
        for id in [json!(null), json!(false), json!(1.5)] {
            let mut invalid = discover.clone();
            invalid["id"] = id;
            let out = ask(invalid);
            assert_eq!((&out["error"]["code"], &out["id"]), (&json!(-32600), &Value::Null));
        }
        let mut other = discover.clone();
        other["jsonrpc"] = json!("1.0");
        let out = ask(other);
        assert_eq!((&out["error"]["code"], &out["id"]), (&json!(-32600), &json!("first")));
        for method in ["nope", "ping", "initialize"] {
            assert_eq!(ask(request("x", method, json!({})))["error"]["code"], -32601, "{method}");
        }
        let out = session(&[
            json!({
                "jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":LEGACY}
            }),
            bad, discover, request("list", "tools/list", json!({})),
            json!({"jsonrpc":"2.0","id":2,"method":"ping"}),
        ]);
        assert_eq!(out[1]["error"]["code"], -32022);
        assert_eq!(out[2]["result"], *result);
        assert_eq!(out[3]["result"]["resultType"], "complete");
        assert_eq!(out[4]["result"], json!({}));
    }

    #[test]
    fn an_http_request_carries_its_own_era() {
        let reg = Registry::builtin();
        let list = r#"{"jsonrpc":"2.0","id":1,"method":"tools/list"}"#;
        let ask = |legacy| -> Value {
            serde_json::from_str(&reply(&reg, list, &mut Session::request(legacy)).unwrap()).unwrap()
        };
        let old = &ask(true)["result"];
        assert!(old["tools"].is_array());
        for modern in ["resultType", "_meta", "ttlMs", "cacheScope"] {
            assert!(old.get(modern).is_none(), "{modern}");
        }
        assert_eq!(ask(false)["error"]["code"], -32602);
    }

    #[test]
    fn the_sources_tools_answer_a_tools_call_over_mcp() {
        let out = session(&[
            request("a", "tools/call", json!({"name":"algoglyph_sources_list","arguments":{}})),
            request("b", "tools/call", json!({
                "name":"algoglyph_sources_get","arguments":{"source":"murphy-mlapp","chapter":11}
            })),
            request("c", "tools/call", json!({
                "name":"algoglyph_sources_get","arguments":{"source":"nope"}
            })),
        ]);
        assert_eq!(out[0]["result"]["resultType"], "complete");
        assert_eq!(out[2]["result"]["resultType"], "complete");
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
        let mut session = Session::default();
        let mut line = |text| reply(&reg, text, &mut session);
        assert_eq!(line("  "), None, "a blank line is skipped");
        assert_eq!(line(r#"{"jsonrpc":"2.0","method":"notifications/initialized"}"#), None);
        let ping = line(r#"{"jsonrpc":"2.0","id":7,"method":"ping"}"#).unwrap();
        assert_eq!(ping, r#"{"id":7,"jsonrpc":"2.0","result":{}}"#, "a ping may precede the handshake");
        let list = line(r#"{"jsonrpc":"2.0","id":8,"method":"tools/list"}"#).unwrap();
        assert_eq!(serde_json::from_str::<Value>(&list).unwrap()["error"]["code"], -32602);
        let bad: Value = serde_json::from_str(&line("{nope").unwrap()).unwrap();
        assert_eq!((bad["id"].clone(), bad["error"]["code"].clone()), (Value::Null, json!(-32700)));
        let mut out = Vec::new();
        serve(&reg, "{nope\n\n".as_bytes(), &mut out).unwrap();
        assert_eq!(String::from_utf8(out).unwrap(), line("{nope").unwrap() + "\n");
    }
}
