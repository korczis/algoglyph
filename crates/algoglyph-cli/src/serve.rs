//! `algoglyph serve`: a directory over HTTP, for the checks that open the built site in a browser.
//! It replaces a Python one-liner, so the repository's tooling needs no Python (rule
//! `project.no-python`).
//!
//! The address actually bound is the first line on standard output, so a caller that asks for port
//! 0 reads its own server's port and never another job's. Only GET and HEAD are answered, and only
//! with files inside the directory: a path that leaves it, by `..` or by a symbolic link, is a 404.

use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::ExitCode;

use tiny_http::{Header, Method, Request, Response, Server};

use crate::maze::decode;

#[derive(Debug, clap::Args)]
pub struct Args {
    /// The directory to serve.
    dir: PathBuf,
    /// The address to bind; port 0 takes a free one.
    #[arg(long, default_value = "127.0.0.1:0")]
    addr: String,
}

/// The media type a browser needs to run the file: a module script or a wasm module of another type
/// is refused by the browser.
fn media(path: &Path) -> &'static str {
    match path.extension().and_then(|e| e.to_str()).unwrap_or("") {
        "html" => "text/html; charset=utf-8",
        "js" | "mjs" => "text/javascript; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "json" | "map" | "webmanifest" => "application/json; charset=utf-8",
        "wasm" => "application/wasm",
        "svg" => "image/svg+xml",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "webp" => "image/webp",
        "ico" => "image/x-icon",
        "woff2" => "font/woff2",
        "xml" => "application/xml; charset=utf-8",
        "txt" | "md" | "sh" => "text/plain; charset=utf-8",
        _ => "application/octet-stream",
    }
}

/// The file `url` names inside `root` (already canonical); a directory answers with its index.html.
fn find(root: &Path, url: &str) -> Option<PathBuf> {
    // a plus is a plus in a path; only a query reads it as a space
    let path = decode(
        &url.split(['?', '#'])
            .next()
            .unwrap_or("")
            .replace('+', "%2B"),
    );
    let file = root
        .join(path.trim_start_matches('/'))
        .canonicalize()
        .ok()?;
    let file = if file.is_dir() {
        file.join("index.html").canonicalize().ok()?
    } else {
        file
    };
    (file.starts_with(root) && file.is_file()).then_some(file)
}

fn respond(root: &Path, request: Request) {
    let header = |k: &str, v: &str| Header::from_bytes(k, v).expect("a header");
    let text = |status: u16, body: &str| {
        Response::from_string(body)
            .with_status_code(status)
            .with_header(header("content-type", "text/plain; charset=utf-8"))
    };
    let answered = if !matches!(request.method(), Method::Get | Method::Head) {
        request.respond(text(405, "only GET and HEAD\n"))
    } else {
        match find(root, request.url()).and_then(|p| fs::read(&p).ok().map(|body| (p, body))) {
            Some((path, body)) => request.respond(
                Response::from_data(body).with_header(header("content-type", media(&path))),
            ),
            None => request.respond(text(404, "not found\n")),
        }
    };
    // the client went away before it had read the answer: nothing to tell it
    let _ = answered;
}

pub fn run(args: &Args) -> Result<ExitCode, String> {
    let root = args
        .dir
        .canonicalize()
        .map_err(|e| format!("{}: {e}", args.dir.display()))?;
    if !root.is_dir() {
        return Err(format!("{}: not a directory", args.dir.display()));
    }
    let server = Server::http(&args.addr).map_err(|e| format!("{}: {e}", args.addr))?;
    let mut out = std::io::stdout();
    writeln!(out, "http://{}/", server.server_addr())
        .and_then(|()| out.flush())
        .map_err(|e| format!("standard output: {e}"))?;
    for request in server.incoming_requests() {
        let root = root.clone();
        std::thread::spawn(move || respond(&root, request));
    }
    Ok(ExitCode::SUCCESS)
}
