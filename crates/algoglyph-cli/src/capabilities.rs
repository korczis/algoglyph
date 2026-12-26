//! The capabilities of `algoglyph-runtime` on the command line: list and export the manifest,
//! invoke one, run a Rhai script against them, or serve them over HTTP or MCP (stdio).
use std::io::Read;
use std::path::PathBuf;
use std::process::ExitCode;
use std::sync::Arc;

use algoglyph_runtime::{http, mcp, rhai_host, Registry};
use clap::Subcommand;

/// Where the static site publishes the manifest of its build.
pub const MANIFEST_PATH: &str = "public/capabilities.json";

#[derive(Debug, Subcommand)]
pub enum Action {
    /// List the registered capabilities (id, version, title).
    List,
    /// Print one capability's descriptor: schemas, limits, rules, refusals, examples.
    Describe { id: String },
    /// Write the manifest to public/capabilities.json; --check refuses a stale one instead.
    Export {
        #[arg(long)]
        check: bool,
        #[arg(long, default_value = MANIFEST_PATH)]
        out: PathBuf,
    },
    /// Run a capability on a request (a file, or - for standard input); exit 1 on a refusal.
    Invoke { id: String, input: String },
    /// Run a Rhai script with the capabilities registered; --input binds `input`.
    Rhai {
        script: PathBuf,
        #[arg(long)]
        input: Option<String>,
    },
    /// Serve the capabilities over HTTP on the loopback address (local host, no authentication).
    Http {
        #[arg(long, default_value = "127.0.0.1:8787")]
        addr: String,
    },
    /// Serve the capabilities as MCP tools over stdio.
    Mcp,
}

/// A request's text, read up to one byte past the kernel's cap. Past the cap it is decoded
/// lossily, so the capability refuses the length (`request_too_large`) as every transport does;
/// under it, bytes that are not UTF-8 are the refusal `malformed_request`.
fn read(input: &str) -> Result<Result<String, algoglyph_runtime::InvokeError>, String> {
    let cap = algoglyph_runtime::MAX_REQUEST_BYTES as u64 + 1;
    let mut bytes = Vec::new();
    let read = if input == "-" {
        std::io::stdin().take(cap).read_to_end(&mut bytes).map_err(|e| format!("standard input: {e}"))
    } else {
        std::fs::File::open(input)
            .and_then(|f| f.take(cap).read_to_end(&mut bytes))
            .map_err(|e| format!("{input}: {e}"))
    };
    read?;
    if bytes.len() as u64 >= cap {
        return Ok(Ok(String::from_utf8_lossy(&bytes).into_owned()));
    }
    Ok(String::from_utf8(bytes).map_err(|_| algoglyph_runtime::InvokeError::malformed(format!("{input}: not UTF-8"))))
}

fn refusal(e: &algoglyph_runtime::InvokeError) -> ExitCode {
    println!("{}", serde_json::to_string_pretty(&serde_json::json!({ "error": e })).expect("serialises"));
    ExitCode::from(1)
}

pub fn manifest_text(reg: &Registry) -> String {
    serde_json::to_string_pretty(&reg.manifest()).expect("serialises") + "\n"
}

pub fn run(action: &Action) -> Result<ExitCode, String> {
    let reg = Registry::builtin();
    match action {
        Action::List => {
            for d in reg.descriptors() {
                println!("{}\tv{}\t{}", d.id, d.contract_version, d.title);
            }
        }
        Action::Describe { id } => match reg.get(id) {
            Some(c) => println!("{}", serde_json::to_string_pretty(&c.descriptor()).expect("serialises")),
            None => return Err(algoglyph_runtime::InvokeError::unknown(id).to_string()),
        },
        Action::Export { check, out } => {
            let want = manifest_text(&Registry::computed());
            if *check {
                let have = std::fs::read_to_string(out).unwrap_or_default();
                if let Err(e) = algoglyph_runtime::read_manifest(&have) {
                    eprintln!("algoglyph: {}: {e}; run `just capabilities`", out.display());
                    return Ok(ExitCode::from(1));
                }
                if have != want {
                    eprintln!("algoglyph: {} is stale: the registry changed; run `just capabilities`", out.display());
                    return Ok(ExitCode::from(1));
                }
                println!("{} is current", out.display());
            } else {
                std::fs::write(out, want).map_err(|e| format!("{}: {e}", out.display()))?;
                println!("wrote {}", out.display());
            }
        }
        Action::Invoke { id, input } => {
            let text = match read(input)? {
                Ok(text) => text,
                Err(e) => return Ok(refusal(&e)),
            };
            match reg.invoke(id, &text) {
                Ok(v) => println!("{}", serde_json::to_string_pretty(&v).expect("serialises")),
                Err(e) => return Ok(refusal(&e)),
            }
        }
        Action::Rhai { script, input } => {
            let source = std::fs::read_to_string(script).map_err(|e| format!("{}: {e}", script.display()))?;
            let input = match input {
                Some(path) => match read(path)? {
                    Ok(text) => Some(serde_json::from_str(&text).map_err(|e| format!("{path}: {e}"))?),
                    Err(e) => return Ok(refusal(&e)),
                },
                None => None,
            };
            let out = rhai_host::eval(Arc::new(reg), &source, input)?;
            println!("{}", serde_json::to_string_pretty(&out).expect("serialises"));
        }
        Action::Http { addr } => {
            http::serve(&reg, addr, |bound| {
                eprintln!("algoglyph: serving {} capabilities on http://{bound} (local host)", reg.ids().count());
            })?;
        }
        Action::Mcp => {
            let stdin = std::io::stdin();
            mcp::serve(&reg, stdin.lock(), std::io::stdout()).map_err(|e| e.to_string())?;
        }
    }
    Ok(ExitCode::SUCCESS)
}
