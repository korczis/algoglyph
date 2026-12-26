//! Key a burst of frequency keying, receive it and print its runs:
//!
//!   cargo run -q -p algoglyph-kernels --example fsk-burst
//!   cargo run -q -p algoglyph-kernels --example fsk-burst -- 100 300 100 100 200 100 100 300
//!
//! The arguments are the runs to send, in microseconds: how long to keep to the higher tone, to the
//! lower, and so on. The receiver takes a burst of 8 runs or more, a millisecond long or more.

use algoglyph_kernels::dsp::fsk::{Burst, FskReceiver};
use algoglyph_kernels::dsp::synth::{add_noise, FskKeyer};
use algoglyph_kernels::dsp::C32;

const RATE: u32 = 2_000_000;
/// A preamble of ones and zeros in turn at 10 kbit/s, then a few bits.
const RUNS: [f32; 12] =
    [100.0, 100.0, 100.0, 100.0, 100.0, 100.0, 200.0, 100.0, 300.0, 200.0, 100.0, 400.0];

/// What a receiver of 2 MHz of band makes of `runs` sent 310 kHz over its middle, 25 dB over the
/// noise of the whole band.
fn received(runs: &[f32]) -> Vec<Burst> {
    let sent = FskKeyer {
        hz: 310_000.0,
        deviation_hz: 35_000.0,
        level_db: -20.0,
        runs: runs.to_vec(),
        first_s: 0.02,
    };
    let seconds = 0.05 + f64::from(runs.iter().sum::<f32>()) * 1e-6;
    let mut iq = vec![C32::default(); (seconds * f64::from(RATE)) as usize];
    sent.add_to(&mut iq, 0, f64::from(RATE));
    add_noise(&mut iq, -45.0, 1);
    let mut receiver = FskReceiver::new(RATE).expect("the rate is within the receiver's");
    // as a radio gives them, a block at a time
    iq.chunks(16_384).flat_map(|block| receiver.process(block).to_vec()).collect()
}

fn line(b: &Burst) -> String {
    let runs: Vec<String> = b.runs.iter().map(|us| format!("{us:.0}")).collect();
    format!(
        "at {:.4} s, {:.1} kHz, {:.1} kHz to each side, {:.0} dBFS: {} us",
        b.at,
        b.hz / 1e3,
        b.deviation_hz / 1e3,
        b.level_db,
        runs.join(" ")
    )
}

fn main() {
    let given: Result<Vec<f32>, _> = std::env::args().skip(1).map(|a| a.parse()).collect();
    let runs = match given {
        Ok(runs) if runs.is_empty() => RUNS.to_vec(),
        Ok(runs) if runs.iter().all(|&us| us > 0.0 && us <= 100_000.0) => runs,
        _ => {
            eprintln!("give each run in microseconds, over 0 and up to 100000");
            std::process::exit(2);
        }
    };
    let bursts = received(&runs);
    if bursts.is_empty() {
        println!("no burst");
    }
    for b in &bursts {
        println!("{}", line(b));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_runs_printed_are_the_runs_sent() {
        let got = received(&RUNS);
        assert_eq!(got.len(), 1);
        assert_eq!(got[0].runs.len(), RUNS.len());
        assert!(got[0].runs.iter().zip(RUNS).all(|(a, b)| (a - b).abs() < 5.0), "{got:?}");
        let said = line(&got[0]);
        assert!(said.starts_with("at 0.0200 s, 310."), "{said}");
        assert!(said.ends_with(" us"), "{said}");
    }

    #[test]
    fn too_few_runs_are_no_burst() {
        assert_eq!(received(&RUNS[..6]), vec![]);
    }
}
