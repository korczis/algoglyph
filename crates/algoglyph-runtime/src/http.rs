//! The local HTTP host: the registry over HTTP/1.1, for clients that cannot link the crate.
//!
//! ```text
//!   GET  /                              what this host serves
//!   GET  /capabilities                  the manifest (the same document as public/capabilities.json)
//!   GET  /capabilities/<id>             one descriptor; 404 unknown_capability
//!   POST /capabilities/<id>/invoke      body: the input JSON; 200 the result, or 4xx { "error": … }
//!   GET  /openapi.json                  OpenAPI 3.1, derived from the registry
//! ```
//!
//! Status codes from the refusal's class: invalid_input 400, unsupported_version 422,
//! limit_exceeded 413, unknown_capability 404. The host binds the loopback address unless told
//! otherwise and has no authentication: every capability it serves is a pure computation
//! that reads and writes nothing. A body is read up to the largest request a capability
//! accepts plus one byte, so an oversized body is refused by the capability's own limit.
use std::io::Read;

use serde_json::{json, Value};
use tiny_http::{Header, Method, Request, Response, Server};

use crate::{InvokeError, Registry};

/// The largest body read: the pathfinding capability's request cap, plus one byte so that a
/// body past it reaches the capability and is refused there with its own code.
pub const MAX_BODY: usize = crate::MAX_REQUEST_BYTES + 1;

pub fn status_of(e: &InvokeError) -> u16 {
    match e.code.as_str() {
        "unknown_capability" => 404,
        "limit_exceeded" => 413,
        "unsupported_version" => 422,
        _ => 400,
    }
}

/// One request's answer: status and JSON body. Pure, so it is tested without a socket.
pub fn answer(reg: &Registry, method: &str, path: &str, body: &str) -> (u16, Value) {
    let parts: Vec<&str> = path.trim_end_matches('/').split('/').filter(|s| !s.is_empty()).collect();
    let refuse = |e: InvokeError| (status_of(&e), json!({ "error": e }));
    match (method, parts.as_slice()) {
        ("GET", []) => (200, json!({
            "service": "algoglyph runtime (local host)",
            "capabilities": reg.descriptors().iter().map(|d| &d.id).collect::<Vec<_>>(),
            "endpoints": ["GET /capabilities", "GET /capabilities/<id>",
                "POST /capabilities/<id>/invoke", "GET /openapi.json"],
        })),
        ("GET", ["capabilities"]) => (200, reg.manifest()),
        ("GET", ["openapi.json"]) => (200, openapi(reg)),
        ("GET", ["capabilities", id]) => match reg.get(id) {
            Some(c) => (200, serde_json::to_value(c.descriptor()).expect("serialises")),
            None => refuse(InvokeError::unknown(id)),
        },
        ("POST", ["capabilities", id, "invoke"]) => match reg.invoke(id, body) {
            Ok(v) => (200, v),
            Err(e) => refuse(e),
        },
        (_, ["capabilities", _, "invoke"]) | (_, ["capabilities", ..]) | (_, ["openapi.json"]) | (_, []) => {
            (405, json!({ "error": { "code": "method_not_allowed", "reason": "method_not_allowed",
                "field": null, "message": format!("{method} is not served on {path}") } }))
        }
        _ => (404, json!({ "error": { "code": "not_found", "reason": "not_found", "field": null,
            "message": format!("nothing is served on {path}") } })),
    }
}

/// OpenAPI 3.1 for the registry: one invoke operation per capability, its request and response
/// schemas the capability's own.
pub fn openapi(reg: &Registry) -> Value {
    let mut paths = serde_json::Map::new();
    paths.insert("/capabilities".into(), json!({ "get": {
        "summary": "The manifest: every capability this runtime registers",
        "responses": { "200": { "description": "the manifest" } } } }));
    for d in reg.descriptors() {
        let error = json!({ "description": "a refusal", "content": { "application/json": {
            "schema": { "type": "object", "properties": { "error": d.error_schema } } } } });
        paths.insert(format!("/capabilities/{}", d.id), json!({ "get": {
            "summary": format!("Describe {}", d.id),
            "responses": { "200": { "description": "the descriptor" } } } }));
        paths.insert(format!("/capabilities/{}/invoke", d.id), json!({ "post": {
            "operationId": crate::tool_name(&d.id),
            "summary": d.title,
            "description": d.summary,
            "requestBody": { "required": true, "content": { "application/json": {
                "schema": d.input_schema,
                "example": d.examples.first().map(|e| e.input.clone()) } } },
            "responses": {
                "200": { "description": "the result", "content": { "application/json": { "schema": d.output_schema } } },
                "400": error.clone(), "413": error.clone(), "422": error,
            } } }));
    }
    json!({
        "openapi": "3.1.0",
        "info": { "title": "algoglyph runtime", "version": env!("CARGO_PKG_VERSION"),
            "description": "The capabilities of this build, derived from algoglyph-runtime's registry." },
        "paths": paths,
    })
}

fn respond(mut req: Request, reg: &Registry) {
    let method = req.method().as_str().to_owned();
    let path = req.url().split('?').next().unwrap_or("/").to_owned();
    let mut body = Vec::new();
    let read = if matches!(req.method(), Method::Post) {
        let mut r = req.as_reader().take(MAX_BODY as u64);
        r.read_to_end(&mut body).map(|_| ())
    } else {
        Ok(())
    };
    // past the cap the body is decoded lossily: a cut inside a character must not turn the
    // capability's request_too_large (413) into a malformed body (400); U+FFFD is never shorter
    // than the bytes it replaces, so the capability still sees a request past its cap
    let (status, value) = match read.map_err(|e| e.to_string()).and_then(|_| {
        if body.len() > crate::MAX_REQUEST_BYTES {
            Ok(String::from_utf8_lossy(&body).into_owned())
        } else {
            String::from_utf8(body).map_err(|_| "the body is not UTF-8".to_owned())
        }
    }) {
        Ok(text) => answer(reg, &method, &path, &text),
        Err(msg) => (400, json!({ "error": InvokeError::malformed(msg) })),
    };
    let header = Header::from_bytes("Content-Type", "application/json").expect("a valid header");
    let text = serde_json::to_string_pretty(&value).expect("serialises") + "\n";
    // always a Content-Length, never chunked: a large manifest or trace stays readable by the
    // simplest client (tiny_http would chunk anything past 32 KiB)
    let response = Response::from_string(text).with_status_code(status).with_header(header)
        .with_chunked_threshold(usize::MAX);
    let _ = req.respond(response);
}

/// Serve until the process ends. `on_ready` receives the bound address (port 0 picks one).
pub fn serve(reg: &Registry, addr: &str, on_ready: impl FnOnce(&str)) -> Result<(), String> {
    let server = Server::http(addr).map_err(|e| format!("cannot bind {addr}: {e}"))?;
    let bound = server.server_addr().to_ip().map(|a| a.to_string()).unwrap_or_else(|| addr.to_owned());
    on_ready(&bound);
    for req in server.incoming_requests() {
        respond(req, reg);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn routes_answer_with_their_status() {
        let r = Registry::builtin();
        let id = "algoglyph.pathfinding.compare";
        assert_eq!(answer(&r, "GET", "/capabilities", "").0, 200);
        assert_eq!(answer(&r, "GET", &format!("/capabilities/{id}"), "").0, 200);
        assert_eq!(answer(&r, "GET", "/capabilities/nope", "").0, 404);
        assert_eq!(answer(&r, "POST", "/capabilities/nope/invoke", "{}").0, 404);
        assert_eq!(answer(&r, "GET", &format!("/capabilities/{id}/invoke"), "").0, 405);
        assert_eq!(answer(&r, "GET", "/elsewhere", "").0, 404);
        let (s, v) = answer(&r, "POST", &format!("/capabilities/{id}/invoke"), "not json");
        assert_eq!((s, v["error"]["code"].as_str()), (400, Some("invalid_input")));
        let big = format!(r#"{{"grid":{{"width":65,"height":2}},"start":[0,0],"goal":[1,0]}}"#);
        let (s, v) = answer(&r, "POST", &format!("/capabilities/{id}/invoke"), &big);
        assert_eq!((s, v["error"]["reason"].as_str()), (413, Some("grid_too_large")));
        let (s, v) = answer(&r, "POST", &format!("/capabilities/{id}/invoke"), crate::pathfinding::REFERENCE);
        assert_eq!((s, v["astar"]["cost"].as_u64()), (200, Some(24)));
    }

    #[test]
    fn the_openapi_document_has_one_invoke_per_capability() {
        let r = Registry::builtin();
        let doc = openapi(&r);
        for d in r.descriptors() {
            let op = &doc["paths"][format!("/capabilities/{}/invoke", d.id)]["post"];
            assert_eq!(op["requestBody"]["content"]["application/json"]["schema"], d.input_schema);
        }
    }
}
