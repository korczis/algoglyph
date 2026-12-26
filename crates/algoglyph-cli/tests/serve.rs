//! `algoglyph serve` as the checks use it: a free port read from its first line, the files with the
//! types a browser needs, and nothing outside the directory.

use std::io::{BufRead, BufReader, Read, Write};
use std::net::TcpStream;
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};

struct Running(Child);
impl Drop for Running {
    fn drop(&mut self) {
        let _ = self.0.kill();
        let _ = self.0.wait();
    }
}

fn folder(name: &str) -> PathBuf {
    let dir = PathBuf::from(env!("CARGO_TARGET_TMPDIR")).join(name);
    let _ = std::fs::remove_dir_all(&dir);
    std::fs::create_dir_all(dir.join("site/sub")).unwrap();
    std::fs::write(dir.join("secret.txt"), "outside").unwrap();
    std::fs::write(dir.join("site/index.html"), "<h1>home</h1>").unwrap();
    std::fs::write(dir.join("site/sub/index.html"), "<h1>sub</h1>").unwrap();
    std::fs::write(dir.join("site/a b.mjs"), "export {}").unwrap();
    std::fs::write(dir.join("site/lab.wasm"), [0, 97, 115, 109]).unwrap();
    std::fs::write(dir.join("site/plain"), "bytes").unwrap();
    std::fs::write(dir.join("site/c++.txt"), "plus").unwrap();
    dir
}

fn start(dir: &PathBuf) -> (Running, String) {
    let mut child = Command::new(env!("CARGO_BIN_EXE_algoglyph"))
        .arg("serve")
        .arg(dir)
        .stdout(Stdio::piped())
        .spawn()
        .unwrap();
    let mut line = String::new();
    BufReader::new(child.stdout.take().unwrap())
        .read_line(&mut line)
        .unwrap();
    let addr = line
        .trim()
        .trim_start_matches("http://")
        .trim_end_matches('/')
        .to_string();
    (Running(child), addr)
}

fn ask(addr: &str, method: &str, path: &str) -> String {
    let mut s = TcpStream::connect(addr).unwrap();
    write!(
        s,
        "{method} {path} HTTP/1.1\r\nHost: {addr}\r\nConnection: close\r\n\r\n"
    )
    .unwrap();
    let mut out = Vec::new();
    s.read_to_end(&mut out).unwrap();
    String::from_utf8_lossy(&out).to_lowercase()
}

#[test]
fn files_are_served_with_their_types_and_nothing_outside_the_directory_is() {
    let dir = folder("serve-files");
    #[cfg(unix)]
    std::os::unix::fs::symlink(dir.join("secret.txt"), dir.join("site/link.txt")).unwrap();
    let (_server, addr) = start(&dir.join("site"));
    assert!(!addr.ends_with(":0"), "the bound port is printed: {addr}");
    for (path, kind, body) in [
        ("/", "text/html", "<h1>home</h1>"),
        ("/?v=1", "text/html", "<h1>home</h1>"),
        ("/sub/", "text/html", "<h1>sub</h1>"),
        ("/a%20b.mjs", "text/javascript", "export {}"),
        ("/lab.wasm", "application/wasm", "asm"),
        ("/c++.txt", "text/plain", "plus"),
        ("/plain", "application/octet-stream", "bytes"),
    ] {
        let got = ask(&addr, "GET", path);
        assert!(
            got.starts_with("http/1.1 200")
                && got.contains(&format!("content-type: {kind}"))
                && got.ends_with(body),
            "{path}: {got}"
        );
    }
    assert!(
        !ask(&addr, "HEAD", "/").contains("<h1>"),
        "HEAD has no body"
    );
    for path in [
        "/missing",
        "/../secret.txt",
        "/%2e%2e/secret.txt",
        "/sub/../../secret.txt",
        "/link.txt",
    ] {
        let got = ask(&addr, "GET", path);
        assert!(
            got.starts_with("http/1.1 404") && !got.contains("outside"),
            "{path}: {got}"
        );
    }
    assert!(ask(&addr, "POST", "/").starts_with("http/1.1 405"));
}

#[test]
fn connections_that_stay_silent_do_not_hold_up_the_next_ones() {
    let dir = folder("serve-silent");
    let (_server, addr) = start(&dir.join("site"));
    // a browser opens connections ahead of need; more of them than any small pool has threads
    let silent: Vec<TcpStream> = (0..32).map(|_| TcpStream::connect(&addr).unwrap()).collect();
    let (tell, told) = std::sync::mpsc::channel();
    for _ in 0..32 {
        let (addr, tell) = (addr.clone(), tell.clone());
        std::thread::spawn(move || tell.send(ask(&addr, "GET", "/")));
    }
    for i in 0..32 {
        let got = told
            .recv_timeout(std::time::Duration::from_secs(30))
            .unwrap_or_else(|e| panic!("answer {i} of 32: {e}"));
        assert!(got.starts_with("http/1.1 200"), "{got}");
    }
    drop(silent);
}

#[test]
fn a_missing_directory_a_file_and_a_bad_address_are_refused() {
    let dir = folder("serve-refusals");
    let run = |args: &[&std::ffi::OsStr]| {
        Command::new(env!("CARGO_BIN_EXE_algoglyph"))
            .arg("serve")
            .args(args)
            .output()
            .unwrap()
    };
    for bad in [dir.join("nowhere"), dir.join("secret.txt")] {
        let out = run(&[bad.as_os_str()]);
        assert_eq!(
            (out.status.code(), out.stdout.len()),
            (Some(2), 0),
            "{}",
            bad.display()
        );
    }
    assert_eq!(
        run(&[
            dir.join("site").as_os_str(),
            "--addr".as_ref(),
            "nonsense".as_ref()
        ])
        .status
        .code(),
        Some(2)
    );
}
