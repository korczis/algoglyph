//! `algoglyph-cards <out>`: reads one card per line of standard input as JSON and writes its PNG.
use std::{io, path::Path, process::ExitCode};

fn main() -> ExitCode {
    let Some(out) = std::env::args().nth(1) else {
        eprintln!("usage: algoglyph-cards <output folder> < cards.jsonl");
        return ExitCode::from(2);
    };
    match algoglyph_cards::draw_all(io::stdin().lock(), Path::new(&out)) {
        Ok(n) => { println!("cards: {n} drawn"); ExitCode::SUCCESS }
        Err(e) => { eprintln!("cards: {e}"); ExitCode::FAILURE }
    }
}
