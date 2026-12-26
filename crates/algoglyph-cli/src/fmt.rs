//! `algoglyph fmt`: the Rhai formatter of `algoglyph_runtime::format` over the repository's scripts
//! (ADR 0040, rule `project.rhai-is-formatted`). Every `.rhai` file git knows is found, none listed.
use std::io::Read;
use std::path::PathBuf;
use std::process::{Command, ExitCode};

use algoglyph_runtime::format::format;

#[derive(Debug, clap::Args)]
pub struct Args {
    /// Files to format; none means every Rhai file of the repository, `-` standard input.
    files: Vec<PathBuf>,
    /// Write nothing; name each file that is not formatted and exit 1.
    #[arg(long)]
    check: bool,
}

fn tracked() -> Result<Vec<PathBuf>, String> {
    let out = Command::new("git")
        .args(["ls-files", "-z", "--cached", "--others", "--exclude-standard", "*.rhai"])
        .output()
        .map_err(|e| format!("git: {e}"))?;
    if !out.status.success() {
        return Err("git ls-files failed; run this in the repository".into());
    }
    Ok(String::from_utf8_lossy(&out.stdout).split('\0').filter(|p| !p.is_empty()).map(PathBuf::from).filter(|p| p.exists()).collect())
}

pub fn run(args: &Args) -> Result<ExitCode, String> {
    if args.files.first().is_some_and(|f| f.as_os_str() == "-") {
        let mut source = String::new();
        std::io::stdin().read_to_string(&mut source).map_err(|e| e.to_string())?;
        print!("{}", format(&source));
        return Ok(ExitCode::SUCCESS);
    }
    let files = if args.files.is_empty() { tracked()? } else { args.files.clone() };
    let mut changed = 0;
    for file in &files {
        let name = file.display();
        let source = std::fs::read_to_string(file).map_err(|e| format!("{name}: {e}"))?;
        let formatted = format(&source);
        if formatted == source {
            continue;
        }
        changed += 1;
        if args.check {
            let line = source.lines().zip(formatted.lines()).position(|(a, b)| a != b).map_or(0, |i| i + 1);
            println!("{name}:{line}: not formatted; run `algoglyph fmt {name}`");
        } else {
            std::fs::write(file, &formatted).map_err(|e| format!("{name}: {e}"))?;
            println!("{name}: formatted");
        }
    }
    println!("fmt: {} file(s), {changed} {}", files.len(), if args.check { "not formatted" } else { "changed" });
    Ok(if args.check && changed > 0 { ExitCode::from(1) } else { ExitCode::SUCCESS })
}
