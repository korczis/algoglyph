//! A crowded band in the terminal, read by the median, by the local floor, and by a floor of your
//! own: `cargo run -p algoglyph-kernels --example noise_floor`. Change `mine` and run it again.
use algoglyph_kernels::dsp::floor::{stretch, Floor, FloorRules, LocalFloor};
use algoglyph_kernels::dsp::spectrum::{PeakRules, Spectrum, SpectrumAnalyzer};
use algoglyph_kernels::dsp::synth::add_noise;
use algoglyph_kernels::dsp::C32;

const SIZE: usize = 4096;
const BINS: usize = 1024;
const COLUMNS: usize = 96;
/// Where the weak carrier lies, as a fraction of the sample rate from the centre.
const WEAK: f64 = 0.36;

/// A block of noise over the lower 60 % of the band, the receiver's own noise, one weak carrier.
fn band() -> Vec<C32> {
    let n = 16 * SIZE;
    let mut iq = vec![C32::default(); n];
    for k in 0..2458 {
        // a carrier on every bin, each at a phase of its own, is as good as a wide signal
        let (f, phase) = (k as f64 / SIZE as f64 - 0.5, (k * k) as f64 * 0.37);
        add_tone(&mut iq, f, 1e-3, phase);
    }
    add_tone(&mut iq, WEAK, 1.5e-4, 0.0);
    add_noise(&mut iq, -60.0, 7);
    iq
}

fn add_tone(iq: &mut [C32], f: f64, amp: f64, phase: f64) {
    for (i, v) in iq.iter_mut().enumerate() {
        let (s, c) = (std::f64::consts::TAU * (f * i as f64).fract() + phase).sin_cos();
        *v += C32::new((amp * c) as f32, (amp * s) as f32);
    }
}

fn draw(name: &str, seen: &mut Spectrum) {
    let rules = PeakRules { count: BINS, ..PeakRules::default() };
    let weak = ((WEAK + 0.5) * BINS as f64) as usize;
    let mut found = false;
    seen.peaks(rules, |p| found |= p.bin.abs_diff(weak) < 2);
    println!("\n{name}: the weak carrier is {}", if found { "FOUND" } else { "missed" });
    let per = BINS / COLUMNS;
    let top = |v: &[f32], c: usize| v[c * per..(c + 1) * per].iter().copied().fold(-200.0, f32::max);
    for db in (0..10).map(|r| -52.0 - 5.0 * r as f32) {
        let row: String = (0..COLUMNS)
            .map(|c| {
                let (level, floor) = (top(seen.db(), c), top(seen.floor(), c));
                match () {
                    _ if (db - 2.5..db + 2.5).contains(&floor) => '-',
                    _ if level >= db => '#',
                    _ => ' ',
                }
            })
            .collect();
        println!("{db:>5} |{row}");
    }
}

fn main() {
    let mut analyser = SpectrumAnalyzer::new(SIZE, BINS).expect("sizes that fit");
    analyser.process(&band());
    let seen = analyser.take().expect("whole blocks");
    draw("the median", seen);

    let mut local = LocalFloor::new(SIZE, FloorRules::default()).expect("rules that fit");
    seen.refloor(&mut local);
    draw("the local floor", seen);

    // yours: a closure sees the levels and the floor so far, and leaves its own
    let mut mine = |levels: &[f32], averages: u32, out: &mut [f32]| {
        local.measure(levels, averages, out);
        let quietest = out.iter().copied().fold(f32::INFINITY, f32::min);
        stretch(&[quietest], out);
    };
    seen.refloor(&mut mine);
    draw("yours (the quietest place, everywhere)", seen);
}
