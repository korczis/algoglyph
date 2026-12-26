//! A radio's mirror images in the terminal, before and after, and a rule of your own in the place
//! of the usual one: `cargo run -p algoglyph-kernels --example iq_correction`. Change `mine` and
//! run it again.
use algoglyph_kernels::dsp::iq::{Correction, IqBalance, IqRules, IqSettings, Judge, Seen};
use algoglyph_kernels::dsp::spectrum::SpectrumAnalyzer;
use algoglyph_kernels::dsp::synth::{add_noise, fm, murmur, unbalance};
use algoglyph_kernels::dsp::C32;

const RATE: f64 = 2.4e6;
const N: usize = 1 << 20;
const COLUMNS: usize = 96;

/// A strong station right of the centre and a weak one left of it, through a poor radio.
fn band() -> Vec<C32> {
    let mut iq = vec![C32::default(); N];
    for (seed, hz, level) in [(3, 500_000.0, -10.0), (5, -800_000.0, -42.0)] {
        let station = fm(&murmur(N, RATE, 3_000.0, seed), RATE, hz, 20_000.0, level);
        iq.iter_mut().zip(station).for_each(|(v, s)| *v += s);
    }
    add_noise(&mut iq, -45.0, 7);
    unbalance(&mut iq, 0.6, 2.5, 0.02, -0.01);
    iq
}

fn draw(name: &str, iq: &[C32]) {
    let mut analyser = SpectrumAnalyzer::new(1024, 512).expect("sizes that fit");
    analyser.process(&iq[N / 2..]);
    let seen = analyser.take().expect("whole blocks");
    println!("\n{name}");
    for level in (0..9).map(|r| -15.0 - 8.0 * r as f32) {
        let row: String = (0..COLUMNS)
            .map(|c| {
                let bins = &seen.db()[c * 512 / COLUMNS..(c + 1) * 512 / COLUMNS];
                if bins.iter().any(|&v| v >= level) {
                    '#'
                } else {
                    ' '
                }
            })
            .collect();
        println!("{level:>5} |{row}");
    }
}

fn main() {
    let raw = band();
    draw(
        "the radio: the station right of the centre has a copy on the left",
        &raw,
    );

    let mut balance = IqBalance::new(IqSettings::default(), IqRules::default()).expect("in range");
    let mut iq = raw.clone();
    balance.process(&mut iq);
    draw("corrected, from the samples alone", &iq);
    let (c, fit) = (
        balance.correction(),
        balance.fit().expect("a strong station"),
    );
    println!(
        "found: Q {:+.3} dB, {:+.2} degrees off, image {:.1} dB, from {} pairs that differ by {:.1} dB",
        c.gain_db(), c.phase_deg(), c.image_db(), fit.pairs, fit.spread_db
    );

    // yours: believe the usual rules once, then never move again
    let (mut usual, mut settled) = (IqRules::default(), false);
    let mut mine = |seen: &Seen, now: Correction| {
        if settled {
            return now;
        }
        settled = seen.fit(&usual).is_some();
        usual.judge(seen, now)
    };
    let mut balance = IqBalance::new(IqSettings::default(), IqRules::default()).expect("in range");
    let mut iq = raw;
    balance.process_by(&mut iq, &mut mine);
    draw("yours (the first answer, kept)", &iq);
}
