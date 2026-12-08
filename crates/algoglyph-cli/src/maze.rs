//! `algoglyph maze`: the command line of maze-rs (github.com/korczis/maze-rs) over the capability
//! `algoglyph.maze.generate`, with its flags and defaults, its REST host (`-r`, `-p`) and its
//! verbosity (`-v`). The answer stays in this process, so a maze may have `MAX_NATIVE_CELLS`
//! cells, more than a transport carries; the REST host keeps to the transport's `MAX_CELLS`.
use std::io::IsTerminal;
use std::path::PathBuf;
use std::process::ExitCode;
use std::time::{Instant, SystemTime, UNIX_EPOCH};

use algoglyph_runtime::maze::kernel::{generate_within, MazeRequest, MazeResult, Output, MAX_CELLS, MAX_NATIVE_CELLS};
use algoglyph_runtime::InvokeError;
use base64::Engine;
use serde_json::json;

/// Mazes one REST request may ask for.
pub const MAX_REST_COUNT: u32 = 64;

#[derive(Debug, clap::Args)]
pub struct Args {
    /// aldous-broder, binary, sidewinder or wilson.
    #[arg(short, long, default_value = "aldous-broder")]
    algorithm: String,
    /// Cells across.
    #[arg(short = 'x', long, default_value_t = 5)]
    width: u32,
    /// Cells down.
    #[arg(short = 'y', long, default_value_t = 5)]
    height: u32,
    /// ascii, json (maze-rs's x, y and links) or png.
    #[arg(short, long, default_value = "ascii", value_parser = ["ascii", "json", "png"])]
    format: String,
    /// Then print the solution from the first cell to the last, and back.
    #[arg(short, long)]
    solution: bool,
    /// The maze's seed; a new one from the clock when absent. Each further maze adds one.
    #[arg(long)]
    seed: Option<u64>,
    /// How many mazes to print.
    #[arg(short = 'n', long, default_value_t = 1)]
    count: u32,
    /// Pixels of a cell's side (png).
    #[arg(short, long, default_value_t = 80)]
    cell_size: u32,
    /// Pixels of a wall's thickness (png).
    #[arg(short, long, default_value_t = 20)]
    wall_size: u32,
    /// Any CSS colour (png).
    #[arg(long, default_value = "#fff")]
    color_cell: String,
    /// Any CSS colour (png).
    #[arg(long, default_value = "#000")]
    color_wall: String,
    /// Where the png goes; further mazes add their seed to the name.
    #[arg(short, long, default_value = "output.png")]
    output: PathBuf,
    /// Serve mazes over HTTP instead, as maze-rs did: GET /?count=&width=&height=[&algorithm=&seed=]
    /// answers the mazes as text, with the time taken in the header x-time-sec.
    #[arg(short, long)]
    rest: bool,
    /// The REST host's port (0: any free one).
    #[arg(short = 'p', long, default_value_t = 5000)]
    rest_port: u16,
    /// The REST host's address; maze-rs listened on 0.0.0.0, this one on this machine alone
    /// unless told otherwise.
    #[arg(long, default_value = "127.0.0.1")]
    rest_host: String,
    /// More about each maze on standard error: -v its passages, dead ends and the generator's
    /// steps, -vv also the time it took.
    #[arg(short, long, action = clap::ArgAction::Count)]
    verbose: u8,
    /// Colour the solution's path: auto (when standard output is a terminal), always or never.
    #[arg(long, default_value = "auto", value_parser = ["auto", "always", "never"])]
    color: String,
}

fn clock() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_micros() as u64) & ((1 << 53) - 1)
}

/// One maze of the capability's own JSON request, so the kernel names what it refuses.
fn carve(request: serde_json::Value, max_cells: u32) -> Result<(MazeRequest, MazeResult), String> {
    let request: MazeRequest = serde_json::from_value(request).map_err(|e| e.to_string())?;
    let result = generate_within(&request, max_cells).map_err(|e| InvokeError::from(e).to_string())?;
    Ok((request, result))
}

/// The marks of a route in green, as maze-rs printed them: every letter or digit inside a cell.
pub fn green(text: &str) -> String {
    let mut out = String::with_capacity(text.len() * 2);
    for line in text.lines() {
        for (i, ch) in line.chars().enumerate() {
            if i % 4 == 2 && ch.is_ascii_alphanumeric() {
                out.push_str(&format!("\x1b[32m{ch}\x1b[0m"));
            } else {
                out.push(ch);
            }
        }
        out.push('\n');
    }
    out
}

pub fn run(args: &Args) -> Result<ExitCode, String> {
    if args.rest {
        return serve(&format!("{}:{}", args.rest_host, args.rest_port), |addr| eprintln!("algoglyph maze: serving on http://{addr}"));
    }
    let colour = match args.color.as_str() {
        "always" => true,
        "never" => false,
        _ => std::io::stdout().is_terminal(),
    };
    let first = args.seed.unwrap_or_else(clock);
    for i in 0..args.count {
        let seed = first.saturating_add(u64::from(i));
        let started = Instant::now();
        let (request, result) = carve(
            json!({
                "width": args.width, "height": args.height, "algorithm": args.algorithm, "seed": seed,
                "format": if args.format == "json" { "links" } else { &args.format },
                "cell_size": args.cell_size, "wall_size": args.wall_size,
                "color_cell": args.color_cell, "color_wall": args.color_wall,
            }),
            MAX_NATIVE_CELLS,
        )?;
        if args.verbose > 0 {
            eprintln!(
                "maze {}: {}x{} {}, seed {seed}: {} passages, {} dead ends, {} generator steps, {} steps from corner to corner",
                i + 1, result.width, result.height, args.algorithm, result.passages, result.dead_ends, result.walk_steps, result.solution_steps
            );
            if args.verbose > 1 {
                eprintln!("maze {}: {:.6} s", i + 1, started.elapsed().as_secs_f64());
            }
        }
        match result.output {
            Output::Ascii { text } => print!("{text}"),
            Output::Links { x, y, links } => println!("{}", json!({ "x": x, "y": y, "links": links })),
            Output::Png { width, height, base64 } => {
                let bytes = base64::engine::general_purpose::STANDARD.decode(base64).map_err(|e| e.to_string())?;
                let path = if i == 0 { args.output.clone() } else { args.output.with_extension(format!("{seed}.png")) };
                std::fs::write(&path, bytes).map_err(|e| format!("{}: {e}", path.display()))?;
                println!("wrote {} ({width} by {height} pixels, seed {seed})", path.display());
            }
            Output::Cells { .. } => unreachable!("the command never asks for cells"),
        }
        if args.solution {
            let last = [args.width - 1, args.height - 1];
            for (title, start, goal) in [("Solution", [0, 0], last), ("Solution (Reversed)", last, [0, 0])] {
                let format = serde_json::from_value(json!("ascii")).expect("a form of the contract");
                let r = generate_within(&MazeRequest { format, solution: true, start, goal: Some(goal), ..request.clone() }, MAX_NATIVE_CELLS)
                    .map_err(|e| InvokeError::from(e).to_string())?;
                if let Output::Ascii { text } = r.output {
                    print!("{title}: {} steps\n{}", r.solution_steps, if colour { green(&text) } else { text });
                }
            }
        }
    }
    Ok(ExitCode::SUCCESS)
}

/// The answer of maze-rs's REST host to one query string: the mazes as text, one after another,
/// or a refusal (status, text). Every maze keeps to the transport's limit, and so do all of them.
pub fn answer(query: &str) -> Result<String, (u16, String)> {
    let mut count = 1u32;
    let mut request = json!({ "width": 5, "height": 5, "algorithm": "aldous-broder", "seed": clock() });
    let mut seeded = false;
    for pair in query.split('&').filter(|p| !p.is_empty()) {
        let (k, v) = pair.split_once('=').unwrap_or((pair, ""));
        let (k, v) = (decode(k), decode(v));
        let (k, v) = (k.as_str(), v.as_str());
        let number = || v.parse::<u64>().map_err(|_| (400, format!("{k}: {v:?} is not a whole number")));
        match k {
            "count" => count = u32::try_from(number()?).unwrap_or(u32::MAX),
            "width" | "height" => request[k] = json!(u32::try_from(number()?).map_err(|_| (422, format!("{k}: {v} is too large")))?),
            "seed" => {
                request[k] = json!(number()?);
                seeded = true;
            }
            "algorithm" => request[k] = json!(v),
            _ => return Err((400, format!("{k}: not a parameter (count, width, height, algorithm, seed)"))),
        }
    }
    if count == 0 || count > MAX_REST_COUNT {
        return Err((422, format!("count: {count} is outside 1..={MAX_REST_COUNT}")));
    }
    let cells = request["width"].as_u64().unwrap_or(0).saturating_mul(request["height"].as_u64().unwrap_or(0));
    let all = cells.saturating_mul(u64::from(count));
    if all > u64::from(MAX_CELLS) {
        return Err((422, format!("count × width × height: {all} cells, over {MAX_CELLS}")));
    }
    let mut out = Vec::new();
    for i in 0..count {
        let mut r = request.clone();
        if seeded || i > 0 {
            r["seed"] = json!(request["seed"].as_u64().unwrap_or(0) + u64::from(i));
        }
        match carve(r, MAX_CELLS).map_err(|e| (422, e))?.1.output {
            Output::Ascii { text } => out.push(text),
            _ => unreachable!("the host asks for text"),
        }
    }
    Ok(out.join("\n"))
}

/// A query-string component with `+` as a space and `%XX` as its byte; a broken escape stays as written.
pub fn decode(text: &str) -> String {
    let bytes = text.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        let hex = |b: u8| (b as char).to_digit(16);
        match bytes[i] {
            b'+' => out.push(b' '),
            b'%' if i + 2 < bytes.len() && hex(bytes[i + 1]).is_some() && hex(bytes[i + 2]).is_some() => {
                out.push((hex(bytes[i + 1]).unwrap() * 16 + hex(bytes[i + 2]).unwrap()) as u8);
                i += 2;
            }
            b => out.push(b),
        }
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

/// maze-rs's REST host until the process ends; `on_ready` gets the bound address. Each request is
/// answered on a thread of its own, so a client that never reads holds up no other.
pub fn serve(addr: &str, on_ready: impl FnOnce(&str)) -> Result<ExitCode, String> {
    let server = tiny_http::Server::http(addr).map_err(|e| format!("{addr}: {e}"))?;
    on_ready(&server.server_addr().to_string());
    let text = tiny_http::Header::from_bytes("content-type", "text/plain; charset=utf-8").expect("a header");
    for request in server.incoming_requests() {
        let text = text.clone();
        std::thread::spawn(move || respond(request, text));
    }
    Ok(ExitCode::SUCCESS)
}

fn respond(request: tiny_http::Request, text: tiny_http::Header) {
    {
        let started = Instant::now();
        let (path, query) = request.url().split_once('?').unwrap_or((request.url(), ""));
        let answer = match (request.method(), path) {
            (tiny_http::Method::Get, "/") => answer(query),
            (tiny_http::Method::Get, _) => Err((404, format!("{path}: only / is served"))),
            _ => Err((405, "only GET".into())),
        };
        let (status, body) = answer.map_or_else(|(s, e)| (s, format!("{e}\n")), |b| (200, b));
        let time = tiny_http::Header::from_bytes("x-time-sec", format!("{:.6}", started.elapsed().as_secs_f64())).expect("a header");
        let _ = request.respond(tiny_http::Response::from_string(body).with_status_code(status).with_header(text).with_header(time));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_rest_host_answers_mazes_as_text_and_refuses_what_it_cannot() {
        let two = answer("count=2&width=4&height=3&algorithm=wilson&seed=9").unwrap();
        assert_eq!(two.matches("+---+---+---+---+\n").count(), 4, "a top and a bottom border each");
        assert_eq!(two.lines().count(), 2 * 7 + 1);
        assert_eq!(answer("width=4&height=3&seed=9").unwrap().lines().count(), 7);
        assert_eq!(answer("").unwrap().lines().count(), 11, "maze-rs's defaults: one 5-by-5 maze");
        assert_eq!(answer("count=0").unwrap_err().0, 422);
        assert_eq!(answer("count=65").unwrap_err().0, 422);
        assert_eq!(answer("count=2&width=200&height=200").unwrap_err().0, 422);
        assert_eq!(answer("width=x").unwrap_err().0, 400);
        assert_eq!(answer("colour=red").unwrap_err().0, 400);
        assert_eq!(answer("algorithm=prim").unwrap_err().0, 422);
        assert_eq!(answer("count").unwrap_err().0, 400, "a parameter without a value");
        assert_eq!(answer("width=2147483648&height=2147483648&count=4").unwrap_err().0, 422, "no overflow");
        assert_eq!(answer("width=4294967296").unwrap_err().0, 422);
        assert_eq!(answer("algorithm=aldous%2Dbroder&seed=%39&width=3&height=3+").unwrap_err().0, 400, "decoded: '3 ' is no number");
        assert_eq!(answer("algorithm=aldous%2Dbroder&seed=%39&width=3&height=3").unwrap(), answer("seed=9&width=3&height=3").unwrap());
        assert_eq!(answer("count=99999999999").unwrap_err().0, 422);
        // unseeded, the clock seeds the first and each further one adds one: different mazes
        let unseeded = answer("count=2&width=8&height=8").unwrap();
        let parts: Vec<&str> = unseeded.split("\n\n").collect();
        assert_eq!(parts.len(), 2);
        assert_ne!(parts[0], parts[1].trim_end());
    }

    #[test]
    fn a_query_component_is_decoded_and_a_broken_escape_kept() {
        assert_eq!(decode("aldous%2Dbroder"), "aldous-broder");
        assert_eq!(decode("a+b%20c"), "a b c");
        assert_eq!(decode("100%"), "100%");
        assert_eq!(decode("%zz%4"), "%zz%4");
    }

    #[test]
    fn only_the_marks_inside_cells_turn_green() {
        let art = "+---+---+\n| 0   1 |\n+---+   +\n|     2 |\n+---+---+\n";
        let g = green(art);
        assert_eq!(g.matches("\x1b[32m").count(), 3);
        assert!(g.starts_with("+---+---+\n| \x1b[32m0\x1b[0m"));
    }
}
