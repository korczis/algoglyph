//! The capability runtime in the browser.
//!
//! `algoglyph-runtime` without its hosts, compiled to `wasm32-unknown-unknown`: the same
//! [`Registry`] the CLI, HTTP and MCP serve (compiled kernels and every algorithm package), a Rhai
//! cell evaluator over it, and packages installed at run time. One JSON request in, one envelope
//! out, through four exports (`ag_lab_input`, `ag_lab_run`, `ag_lab_output`, `ag_lab_contract`),
//! the ABI every capability of `algoglyph-kernels` has. The page runs it in a Web Worker
//! (`src/livebook/worker.ts`), so a long run never blocks the page and cancelling is ending the
//! worker.
//!
//! ```text
//!   { "op": "manifest" }                              the registry's manifest, cells included
//!   { "op": "invoke", "id", "input", "check"? }       { output, check }: the run, and the
//!                                                     capability's own invariant on it (null when
//!                                                     it has none or `check` is false)
//!   { "op": "eval", "script", "scope" }               a Rhai cell: { value, prints, views }
//!   { "op": "describe", "name", "source" }            a package read, not installed: { descriptor, cell }
//!   { "op": "install", "name", "source" }             the same, then registered as user.<name>
//!   { "op": "block", "source" }                       { contract, digest }: a source as a flow block
//!                                                     (algoglyph_runtime::block), not installed
//!   { "op": "run_block", "source", "contract", "params", "inputs" }
//!                                                     { outputs }: one checked run; a contract that
//!                                                     is not the one the source has is refused
//!   { "op": "views", "value" }                        the views a value's shape asks for
//!   { "op": "mcp", "line", "legacy" }                 { reply }: the line `algoglyph capabilities
//!                                                     mcp` writes for this one (null for none),
//!                                                     from the same code (algoglyph_runtime::mcp).
//!                                                     `legacy` is the era of one HTTP request;
//!                                                     without it the lab is one stdio session
//!   { "op": "analyse", "source" }                     { fault, functions, formatted }: what an editor
//!                                                     shows about a script (algoglyph_runtime::format)
//! ```
use std::collections::{BTreeMap, VecDeque};
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::{Arc, Mutex};

use algoglyph_runtime::script::{ScriptCapability, INSTALLED_PREFIX};
use algoglyph_runtime::{block, cell, format, mcp, rhai_host, Capability, InvokeError, Registry, MAX_REQUEST_BYTES};
use rhai::{Dynamic, EvalAltResult, Map as RhaiMap, Scope};
use serde::Deserialize;
use serde_json::{json, Map, Value};

/// The version of this request protocol; a page built for another refuses to start.
pub const LAB_CONTRACT: u32 = 1;
/// Lines of `print` and `debug` one cell keeps; past them the output says how many were dropped.
pub const MAX_PRINTS: usize = 1000;
/// Blocks kept loaded: a run of a source already read neither compiles nor runs its examples again.
pub const MAX_BLOCKS: usize = 32;

#[derive(Deserialize)]
#[serde(tag = "op", rename_all = "snake_case", deny_unknown_fields)]
enum Request {
    Manifest,
    Invoke { id: String, input: Value, #[serde(default = "yes")] check: bool },
    Eval { script: String, #[serde(default)] scope: Map<String, Value> },
    Describe { name: String, source: String },
    Install { name: String, source: String },
    Block { source: String },
    RunBlock { source: String, contract: block::Contract, #[serde(default)] params: Map<String, Value>, #[serde(default)] inputs: BTreeMap<String, block::Input> },
    Views { value: Value },
    Mcp { line: String, #[serde(default)] legacy: Option<bool> },
    Analyse { source: String },
}

fn yes() -> bool {
    true
}

fn error(code: &str, reason: &str, message: impl Into<String>) -> InvokeError {
    InvokeError { code: code.into(), reason: reason.into(), field: None, message: message.into() }
}


/// A source read as a block.
struct Loaded {
    digest: String,
    capability: ScriptCapability,
    contract: block::Contract,
}

/// One lab: a registry that grows by what is installed into it, and the blocks last asked for.
pub struct Lab {
    reg: Registry,
    mcp: mcp::Session,
    blocks: VecDeque<Loaded>,
}

impl Default for Lab {
    fn default() -> Self {
        Lab { reg: Registry::builtin(), mcp: mcp::Session::default(), blocks: VecDeque::new() }
    }
}

/// A failure inside a cell, as a refusal: a capability's refusal keeps its own code and reason.
fn cell_failure(e: &EvalAltResult) -> InvokeError {
    match e {
        EvalAltResult::ErrorTooManyOperations(_) => error(
            "limit_exceeded",
            "operation_limit",
            format!("the cell took more than {} operations", rhai_host::MAX_OPERATIONS),
        ),
        EvalAltResult::ErrorRuntime(v, _) if v.is_map() => {
            let m: RhaiMap = v.clone().cast();
            let get = |k: &str| m.get(k).map(|x| x.to_string()).unwrap_or_default();
            InvokeError {
                code: get("code"),
                reason: get("reason"),
                field: m.get("field").filter(|f| !f.is_unit()).map(|f| f.to_string()),
                message: format!("a capability refused: {}", get("message")),
            }
        }
        EvalAltResult::ErrorRuntime(v, pos) => error("invalid_input", "thrown", format!("{v} ({pos})")),
        EvalAltResult::ErrorInFunctionCall(_, _, inner, _) => cell_failure(inner),
        other => error("invalid_input", "script_error", other.to_string()),
    }
}

impl Lab {
    pub fn registry(&self) -> &Registry {
        &self.reg
    }

    /// Answer one request's text with its envelope, `{"ok":true,"result":…}` or
    /// `{"ok":false,"error":…}`.
    pub fn respond(&mut self, text: &str) -> String {
        let r = if text.len() > MAX_REQUEST_BYTES {
            Err(error("limit_exceeded", "request_too_large", format!("the request is {} bytes; at most {MAX_REQUEST_BYTES} are read", text.len())))
        } else {
            serde_json::from_str::<Request>(text)
                .map_err(|e| error("invalid_input", "malformed_request", e.to_string()))
                .and_then(|req| self.handle(req))
        };
        match r {
            Ok(result) => json!({ "ok": true, "result": result }).to_string(),
            Err(e) => json!({ "ok": false, "error": e }).to_string(),
        }
    }

    /// The block of a source, read once while it is among the last [`MAX_BLOCKS`].
    fn block(&mut self, source: &str) -> Result<&Loaded, InvokeError> {
        let digest = cell::digest(source.as_bytes());
        let at = match self.blocks.iter().position(|b| b.digest == digest) {
            Some(i) => i,
            None => {
                let refuse = |m| error("invalid_input", "invalid_block", m);
                let capability = ScriptCapability::new(INSTALLED_PREFIX, "block", source).map_err(refuse)?;
                let contract = block::contract(&capability).map_err(refuse)?;
                self.blocks.truncate(MAX_BLOCKS - 1);
                self.blocks.push_front(Loaded { digest, capability, contract });
                0
            }
        };
        Ok(&self.blocks[at])
    }

    fn handle(&mut self, req: Request) -> Result<Value, InvokeError> {
        match req {
            Request::Manifest => Ok(self.reg.manifest()),
            Request::Invoke { id, input, check } => {
                let c = self.reg.get(&id).ok_or_else(|| InvokeError::unknown(&id))?;
                let output = c.invoke(&input.to_string())?;
                let verdict = if check { c.verify(&input, &output) } else { None };
                let check = match verdict {
                    None => Value::Null,
                    Some(Ok(b)) => json!(b),
                    Some(Err(m)) => json!({ "error": m }),
                };
                Ok(json!({ "output": output, "check": check }))
            }
            Request::Eval { script, scope } => self.eval(&script, scope),
            Request::Describe { name, source } => {
                let c = ScriptCapability::new(INSTALLED_PREFIX, &name, &source)
                    .map_err(|m| error("invalid_input", "invalid_package", m))?;
                Ok(json!({ "descriptor": c.descriptor(), "cell": cell::card(&c) }))
            }
            Request::Install { name, source } => {
                let d = self.reg.install(&name, &source)?;
                let c = self.reg.get(&d.id).expect("just installed");
                Ok(json!({ "descriptor": d, "cell": cell::card(c) }))
            }
            Request::Block { source } => {
                let b = self.block(&source)?;
                Ok(json!({ "contract": b.contract, "digest": b.digest }))
            }
            Request::RunBlock { source, contract, params, inputs } => {
                let b = self.block(&source)?;
                if b.contract != contract {
                    return Err(error("invalid_input", "contract_mismatch",
                        "the contract that came with this source is not the one the source has; edit it to derive the contract again"));
                }
                Ok(json!({ "outputs": block::run(&b.capability, &b.contract, &params, &inputs)? }))
            }
            Request::Views { value } => Ok(Value::Array(cell::views(&value))),
            Request::Analyse { source } => Ok(json!(format::analyse(&rhai_host::engine(Arc::new(self.reg.clone())), &source))),
            Request::Mcp { line, legacy } => {
                // stdio remembers its handshake; an HTTP request names its own era
                let mut own = legacy.map(mcp::Session::request);
                let session = own.as_mut().unwrap_or(&mut self.mcp);
                let reply = mcp::reply(&self.reg, &line, session);
                Ok(json!({ "reply": reply }))
            }
        }
    }

    /// Run a Rhai cell with the registry's functions (`invoke`, one per capability,
    /// `capabilities()`) and the scope's values bound by name.
    fn eval(&self, script: &str, scope: Map<String, Value>) -> Result<Value, InvokeError> {
        let mut engine = rhai_host::engine(Arc::new(self.reg.clone()));
        // in a worker a cell is bounded by its operations; a size limit would make Rhai measure a
        // whole list on every push (n² for a list of n), as in algoglyph_runtime::script::engine
        engine.set_max_string_size(0);
        engine.set_max_array_size(0);
        engine.set_max_map_size(0);
        let prints: Arc<Mutex<Vec<String>>> = Arc::default();
        let dropped = Arc::new(AtomicU32::new(0));
        let keep = {
            let (prints, dropped) = (prints.clone(), dropped.clone());
            move |line: String| {
                let mut p = prints.lock().expect("one cell at a time");
                if p.len() < MAX_PRINTS {
                    p.push(line);
                } else {
                    dropped.fetch_add(1, Ordering::Relaxed);
                }
            }
        };
        {
            let keep = keep.clone();
            engine.on_print(move |s| keep(s.to_string()));
        }
        engine.on_debug(move |s, _, _| keep(s.to_string()));
        let mut sc = Scope::new();
        for (k, v) in scope {
            let d: Dynamic = rhai::serde::to_dynamic(&v).map_err(|e| error("invalid_input", "malformed_request", e.to_string()))?;
            sc.push_constant_dynamic(k, d);
        }
        let ast = engine.compile_with_scope(&sc, script).map_err(|e| error("invalid_input", "script_error", e.to_string()))?;
        let out: Dynamic = engine.eval_ast_with_scope(&mut sc, &ast).map_err(|e| cell_failure(&e))?;
        let value: Value = if out.is_unit() {
            Value::Null
        } else {
            rhai::serde::from_dynamic(&out).map_err(|e| error("invalid_input", "script_error", e.to_string()))?
        };
        let views = cell::views(&value);
        let mut lines = prints.lock().expect("one cell at a time").clone();
        let more = dropped.load(Ordering::Relaxed);
        if more > 0 {
            lines.push(format!("… {more} more lines dropped"));
        }
        Ok(json!({ "value": value, "prints": lines, "views": views }))
    }
}

#[cfg(target_arch = "wasm32")]
mod abi {
    //! The four exports, as every capability of `algoglyph-kernels` has them.
    use std::cell::RefCell;

    use algoglyph_kernels::contract::Buffers;

    use super::{Lab, LAB_CONTRACT};

    thread_local! {
        static IO: Buffers = const { Buffers::new() };
        static LAB: RefCell<Option<Lab>> = const { RefCell::new(None) };
    }

    #[no_mangle]
    pub extern "C" fn ag_lab_input(len: usize) -> *mut u8 {
        IO.with(|io| io.input(len))
    }

    #[no_mangle]
    pub extern "C" fn ag_lab_run(len: usize) -> usize {
        IO.with(|io| {
            io.run(len, |bytes, len| {
                let text = if len > bytes.len() {
                    // past the cap the buffer was never given: answer the length the caller asked for
                    String::from_utf8_lossy(&vec![b' '; len]).into_owned()
                } else {
                    match std::str::from_utf8(bytes) {
                        Ok(t) => t.to_string(),
                        Err(e) => {
                            return serde_json::json!({ "ok": false, "error": {
                                "code": "invalid_input", "reason": "malformed_request", "field": null,
                                "message": format!("the request is not UTF-8: {e}") } })
                            .to_string()
                        }
                    }
                };
                LAB.with(|l| l.borrow_mut().get_or_insert_with(Lab::default).respond(&text))
            })
        })
    }

    #[no_mangle]
    pub extern "C" fn ag_lab_output() -> *const u8 {
        IO.with(|io| io.output())
    }

    #[no_mangle]
    pub extern "C" fn ag_lab_contract() -> u32 {
        LAB_CONTRACT
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ask(lab: &mut Lab, req: Value) -> Value {
        serde_json::from_str(&lab.respond(&req.to_string())).unwrap()
    }

    #[test]
    fn a_block_is_derived_run_and_held_to_its_contract_without_being_installed() {
        let mut lab = Lab::default();
        let source = |k: usize| format!("//! # C\n//!\n//! s.\nfn example() {{ #{{ n: 1.0 }} }}\nfn run(i) {{ #{{ m: i.n * {k}.0 }} }}\n");
        let before = lab.registry().ids().count();
        let r = ask(&mut lab, json!({ "op": "block", "source": source(2) }));
        let contract = r["result"]["contract"].clone();
        assert_eq!(contract["inputs"][0]["kind"], "scalar", "{r}");
        assert_eq!(r["result"]["digest"], json!(cell::digest(source(2).as_bytes())));
        for k in [2, 3] {
            let r = ask(&mut lab, json!({ "op": "run_block", "source": source(k), "contract": contract, "inputs": { "n": 5.0 } }));
            assert_eq!(r["result"]["outputs"]["m"], json!(5.0 * k as f64), "{r}");
        }
        let mut lie = contract.clone();
        lie["outputs"][1]["unit"] = json!("V");
        let r = ask(&mut lab, json!({ "op": "run_block", "source": source(2), "contract": lie }));
        assert_eq!(r["error"]["reason"], "contract_mismatch");
        let r = ask(&mut lab, json!({ "op": "run_block", "source": source(2), "contract": contract, "params": { "z": 1 } }));
        assert_eq!(r["error"]["reason"], "unknown_param");
        for broken in ["fn run(", "//! # C\n//!\n//! s.\nfn example() { #{ s: \"a\" } }\nfn run(i) { #{ m: 1 } }\n"] {
            for op in ["block", "run_block"] {
                let mut q = json!({ "op": op, "source": broken });
                if op == "run_block" { q["contract"] = contract.clone(); }
                assert_eq!(ask(&mut lab, q)["error"]["reason"], "invalid_block");
            }
        }
        for k in 10..10 + MAX_BLOCKS + 3 {
            assert_eq!(ask(&mut lab, json!({ "op": "block", "source": source(k) }))["ok"], true);
        }
        assert_eq!(lab.blocks.len(), MAX_BLOCKS);
        assert_eq!(lab.registry().ids().count(), before);
    }

    #[test]
    fn an_mcp_line_gets_the_native_servers_reply_byte_for_byte() {
        let reg = Registry::builtin();
        let mut session = mcp::Session::default();
        let reference = algoglyph_runtime::pathfinding::REFERENCE;
        let lines = [
            r#"{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"t","version":"0"}}}"#.to_string(),
            r#"{"jsonrpc":"2.0","method":"notifications/initialized"}"#.to_string(),
            r#"{"jsonrpc":"2.0","id":2,"method":"tools/list"}"#.to_string(),
            format!(r#"{{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{{"name":"algoglyph_pathfinding_compare","arguments":{reference}}}}}"#),
            r#"{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"nope","arguments":{}}}"#.to_string(),
            "{nope".to_string(),
        ];
        let mut lab = Lab::default();
        for line in &lines {
            let got = ask(&mut lab, json!({ "op": "mcp", "line": line }));
            assert_eq!(got["ok"], true, "{line}");
            let expected = mcp::reply(&reg, line, &mut session);
            assert_eq!(got["result"]["reply"].as_str().map(str::to_owned), expected, "{line}");
        }
        // one HTTP request names its era, whatever this lab was asked before
        let mut fresh = Lab::default();
        for (lab, legacy) in [(&mut fresh, true), (&mut lab, false)] {
            let got = ask(lab, json!({ "op": "mcp", "line": lines[2], "legacy": legacy }));
            let expected = mcp::reply(&reg, &lines[2], &mut mcp::Session::request(legacy));
            assert_eq!(got["result"]["reply"].as_str().map(str::to_owned), expected);
            assert_eq!(expected.unwrap().contains("\"tools\""), legacy);
        }
    }

    #[test]
    fn the_manifest_is_the_registrys_and_every_capability_has_a_cell() {
        let mut lab = Lab::default();
        let m = ask(&mut lab, json!({ "op": "manifest" }));
        assert_eq!(m["ok"], true);
        assert_eq!(m["result"], Registry::builtin().manifest());
        for c in m["result"]["capabilities"].as_array().unwrap() {
            assert!(c["cell"]["params"].is_array() && c["cell"]["views"].is_array(), "{}", c["id"]);
        }
    }

    #[test]
    fn an_invoke_answers_as_the_native_registry_does_and_runs_the_packages_check() {
        let mut lab = Lab::default();
        let r = ask(&mut lab, json!({ "op": "invoke", "id": "algoglyph.euclid-gcd", "input": { "a": 1071, "b": 462 } }));
        assert_eq!(r["result"]["output"]["gcd"], 21);
        assert_eq!(r["result"]["check"], true);
        let p: Value = serde_json::from_str(algoglyph_runtime::pathfinding::REFERENCE).unwrap();
        let r = ask(&mut lab, json!({ "op": "invoke", "id": "algoglyph.pathfinding.compare", "input": p }));
        let native = Registry::builtin().invoke("algoglyph.pathfinding.compare", &p.to_string()).unwrap();
        assert_eq!(r["result"]["output"], native);
        assert_eq!(r["result"]["check"], Value::Null, "a compiled kernel declares no check of its own");
        let e = ask(&mut lab, json!({ "op": "invoke", "id": "algoglyph.euclid-gcd", "input": { "a": 0, "b": 1 } }));
        assert_eq!((e["ok"].clone(), e["error"]["reason"].clone()), (json!(false), json!("out_of_range")));
        let e = ask(&mut lab, json!({ "op": "invoke", "id": "nope", "input": {} }));
        assert_eq!(e["error"]["code"], "unknown_capability");
        assert_eq!(ask(&mut lab, json!({ "op": "fly" }))["error"]["reason"], "malformed_request");
    }

    #[test]
    fn a_cell_reads_its_scope_calls_capabilities_and_prints() {
        let mut lab = Lab::default();
        let r = ask(&mut lab, json!({ "op": "eval", "scope": { "pair": { "a": 12, "b": 18 } },
            "script": "print(\"asking\"); let r = euclid_gcd(pair); #{ g: r.gcd, ids: capabilities().len() }" }));
        assert_eq!(r["result"]["value"]["g"], 6);
        assert!(r["result"]["value"]["ids"].as_i64().unwrap() >= 6);
        assert_eq!(r["result"]["prints"], json!(["asking"]));
        assert_eq!(r["result"]["views"][0]["kind"], "readouts");
        let e = ask(&mut lab, json!({ "op": "eval", "script": "euclid_gcd(#{ a: 0, b: 1 })" }));
        assert_eq!((e["error"]["code"].as_str(), e["error"]["reason"].as_str()), (Some("invalid_input"), Some("out_of_range")));
        let e = ask(&mut lab, json!({ "op": "eval", "script": "loop {}" }));
        assert_eq!(e["error"]["reason"], "operation_limit");
        let e = ask(&mut lab, json!({ "op": "eval", "script": "let x = ;" }));
        assert_eq!(e["error"]["reason"], "script_error");
        let e = ask(&mut lab, json!({ "op": "eval", "script": "throw \"stop\"" }));
        assert_eq!(e["error"]["reason"], "thrown");
        let unit = ask(&mut lab, json!({ "op": "eval", "script": "let x = 1;" }));
        assert_eq!(unit["result"]["value"], Value::Null);
    }

    #[test]
    fn a_script_is_analysed_without_running_it() {
        let mut lab = Lab::default();
        let a = ask(&mut lab, json!({ "op": "analyse", "source": "// Never ends.\nfn f(x) {\nloop {}\n}\nf(1)" }));
        assert_eq!(a["result"]["fault"], Value::Null);
        assert_eq!(a["result"]["functions"], json!([{ "name": "f", "params": ["x"], "line": 2, "doc": "Never ends." }]));
        assert_eq!(a["result"]["formatted"], "// Never ends.\nfn f(x) {\n    loop {}\n}\nf(1)\n");
        let bad = ask(&mut lab, json!({ "op": "analyse", "source": "let x = ;" }));
        assert_eq!((bad["result"]["fault"]["line"].clone(), bad["result"]["formatted"].clone()), (json!(1), Value::Null));
    }

    #[test]
    fn a_package_is_described_without_installing_then_installed_once() {
        let mut lab = Lab::default();
        let src = "//! # Square\n//!\n//! A number squared.\nfn example() { #{ x: 3 } }\nfn run(i) { #{ y: i.x * i.x } }\nfn check(i, o) { o.y / i.x == i.x }\n";
        let d = ask(&mut lab, json!({ "op": "describe", "name": "square", "source": src }));
        assert_eq!(d["result"]["descriptor"]["id"], "user.square");
        assert!(lab.registry().get("user.square").is_none(), "describe installs nothing");
        let i = ask(&mut lab, json!({ "op": "install", "name": "square", "source": src }));
        assert_eq!(i["result"]["cell"]["origin"]["digest"], d["result"]["cell"]["origin"]["digest"]);
        assert_eq!(ask(&mut lab, json!({ "op": "invoke", "id": "user.square", "input": { "x": 7 } }))["result"]["output"]["y"], 49);
        assert_eq!(ask(&mut lab, json!({ "op": "install", "name": "square", "source": src }))["ok"], true, "the same source again");
        let other = src.replace("i.x * i.x", "i.x * i.x + 0");
        assert_eq!(ask(&mut lab, json!({ "op": "install", "name": "square", "source": other }))["error"]["reason"], "name_in_use");
        assert_eq!(ask(&mut lab, json!({ "op": "install", "name": "bad", "source": "fn x() {}" }))["error"]["reason"], "invalid_package");
        let cell = ask(&mut lab, json!({ "op": "eval", "script": "user_square(#{ x: 5 }).y" }));
        assert_eq!(cell["result"]["value"], 25, "a cell reaches an installed package by its namespaced name");
    }
}
