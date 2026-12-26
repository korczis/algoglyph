//! `algoglyph serve`: a directory over HTTP, for the checks that open the built site in a browser.
//! It replaces a Python one-liner, so the repository's tooling needs no Python (rule
//! `project.no-python`).
//!
//! The address actually bound is the first line on standard output, so a caller that asks for port
//! 0 reads its own server's port and never another job's. Only GET and HEAD are answered, and only
//! with files inside the directory: a path that leaves it, by `..` or by a symbolic link, is a 404.
//!
//! One thread a connection, one answer a connection. A pool that keeps idle connections open can
//! queue a new one behind them: a browser opens several at once, and its page then never finishes
//! loading (tiny_http 0.12 did, and the MCP proof timed out on it).

use std::fs;
use std::io::{self, BufRead, BufReader, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::{Path, PathBuf};
use std::process::ExitCode;
use std::time::Duration;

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

/// The longest request head read, and how long a silent client is waited for: a browser opens
/// connections it may never use, and each costs one parked thread until then.
const MAX_HEAD: u64 = 64 * 1024;
const PATIENCE: Duration = Duration::from_secs(60);

fn send(mut to: &TcpStream, status: &str, kind: &str, body: &[u8], head_only: bool) -> io::Result<()> {
    write!(
        to,
        "HTTP/1.1 {status}\r\nContent-Type: {kind}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
        body.len()
    )?;
    if !head_only {
        to.write_all(body)?;
    }
    to.flush()
}

/// Read one request and answer it. Dropping the stream closes the connection.
fn respond(root: &Path, stream: &TcpStream) -> io::Result<()> {
    const TEXT: &str = "text/plain; charset=utf-8";
    stream.set_read_timeout(Some(PATIENCE))?;
    let mut lines = BufReader::new(stream.take(MAX_HEAD));
    let mut request = String::new();
    lines.read_line(&mut request)?;
    // the headers are read to their end, so that closing does not reset a client still writing
    let mut line = String::new();
    while lines.read_line(&mut line)? > 0 && !line.trim_end().is_empty() {
        line.clear();
    }
    let mut words = request.split_whitespace();
    let (Some(method), Some(url)) = (words.next(), words.next()) else {
        return Ok(()); // opened and closed without a request
    };
    let head_only = method == "HEAD";
    if !head_only && method != "GET" {
        return send(stream, "405 Method Not Allowed", TEXT, b"only GET and HEAD\n", false);
    }
    match find(root, url).and_then(|p| fs::read(&p).ok().map(|body| (p, body))) {
        Some((path, body)) => send(stream, "200 OK", media(&path), &body, head_only),
        None => send(stream, "404 Not Found", TEXT, b"not found\n", head_only),
    }
}

pub fn run(args: &Args) -> Result<ExitCode, String> {
    let root = args
        .dir
        .canonicalize()
        .map_err(|e| format!("{}: {e}", args.dir.display()))?;
    if !root.is_dir() {
        return Err(format!("{}: not a directory", args.dir.display()));
    }
    let server = TcpListener::bind(&args.addr).map_err(|e| format!("{}: {e}", args.addr))?;
    let bound = server.local_addr().map_err(|e| format!("{}: {e}", args.addr))?;
    let mut out = io::stdout();
    writeln!(out, "http://{}/", bound)
        .and_then(|()| out.flush())
        .map_err(|e| format!("standard output: {e}"))?;
    for stream in server.incoming().flatten() {
        let root = root.clone();
        // a client that went away before it had read the answer has nobody to tell
        std::thread::spawn(move || respond(&root, &stream));
    }
    Ok(ExitCode::SUCCESS)
}
