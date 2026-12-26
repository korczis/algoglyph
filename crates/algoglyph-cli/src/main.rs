//! `algoglyph`: the repository's tooling as one CLI (ADR 0005 §6). Every subcommand reads its
//! policy from data under `config/`, and its custom checks are Rhai scripts discovered by
//! convention under `tools/checks/`, so adding a check is dropping a file, not editing code.
//!
//! The existing Node scripts stay the gates until a port is proven equivalent; this binary runs
//! next to them (`just facts-rs`) and `tests/equivalence.rs` holds the two to the same findings.

mod algorithms;
mod capabilities;
mod catalogue;
mod facts;
mod fmt;
mod jsre;
mod maze;
mod pathx;
mod plugins;
mod serve;
mod yaml;

use std::process::ExitCode;

use clap::{Parser, Subcommand};

#[derive(Debug, Parser)]
#[command(name = "algoglyph", version, about = "algoglyph's repository tooling")]
struct Cli {
    #[command(subcommand)]
    command: Command,
}

#[derive(Debug, Subcommand)]
enum Command {
    /// The derived-facts gate (rule project.derived-facts): no hand-typed count, plate number
    /// or dangling link; driven by config/derived-facts.yaml and the Rhai checks.
    Facts(facts::Args),
    /// The capabilities of algoglyph-runtime: list, describe, export the manifest, invoke, run
    /// a Rhai script, or serve them over HTTP or MCP (stdio).
    #[command(subcommand)]
    Capabilities(capabilities::Action),
    /// The algorithm packages (algorithms/<name>/algorithm.rhai): list them, derive their
    /// README files (--check refuses a stale one), or scaffold a new one.
    #[command(subcommand)]
    Algorithms(algorithms::Action),
    /// Serve a directory over HTTP on a free loopback port and print its address: what the checks
    /// that open the built site use.
    Serve(serve::Args),
    /// Format the repository's Rhai files (ADR 0040); --check refuses one that is not formatted.
    Fmt(fmt::Args),
    /// Carve a maze and print it, or write it as a PNG: the command of maze-rs.
    #[command(version)]
    Maze(maze::Args),
}

fn main() -> ExitCode {
    let cli = Cli::parse();
    let result = match cli.command {
        Command::Facts(args) => facts::run(&args),
        Command::Capabilities(action) => capabilities::run(&action),
        Command::Algorithms(action) => algorithms::run(&action),
        Command::Serve(args) => serve::run(&args),
        Command::Fmt(args) => fmt::run(&args),
        Command::Maze(args) => maze::run(&args),
    };
    match result {
        Ok(code) => code,
        Err(error) => {
            eprintln!("algoglyph: {error}");
            ExitCode::from(2)
        }
    }
}
