//! `algoglyph maze`: the command line of maze-rs (github.com/korczis/maze-rs) over the capability
//! `algoglyph.maze.generate`, with its flags and defaults. maze-rs's REST host is
//! `algoglyph capabilities http`. The answer stays in this process, so a maze may have
//! `MAX_NATIVE_CELLS` cells, more than a transport carries.
use std::path::PathBuf;
use std::process::ExitCode;
use std::time::{SystemTime, UNIX_EPOCH};

use algoglyph_runtime::maze::kernel::{generate_within, MazeRequest, Output, MAX_NATIVE_CELLS};
use algoglyph_runtime::InvokeError;
use base64::Engine;
use serde_json::json;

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
}

pub fn run(args: &Args) -> Result<ExitCode, String> {
    let clock = || SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_micros() as u64);
    let first = args.seed.unwrap_or_else(clock);
    for i in 0..args.count {
        let seed = first.saturating_add(u64::from(i));
        // the request is the capability's own JSON, so the kernel names what it refuses
        let request: MazeRequest = serde_json::from_value(json!({
            "width": args.width, "height": args.height, "algorithm": args.algorithm, "seed": seed,
            "format": if args.format == "json" { "links" } else { &args.format },
            "cell_size": args.cell_size, "wall_size": args.wall_size,
            "color_cell": args.color_cell, "color_wall": args.color_wall,
        }))
        .map_err(|e| e.to_string())?;
        let ask = |r: &MazeRequest| generate_within(r, MAX_NATIVE_CELLS).map_err(|e| InvokeError::from(e).to_string());
        match ask(&request)?.output {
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
                let r = ask(&MazeRequest { format, solution: true, start, goal: Some(goal), ..request.clone() })?;
                if let Output::Ascii { text } = r.output {
                    print!("{title}: {} steps\n{text}", r.solution_steps);
                }
            }
        }
    }
    Ok(ExitCode::SUCCESS)
}
