//! Three calls on a hissing channel, heard through the usual squelch and through one of your own:
//! `cargo run -p algoglyph-kernels --example squelch`. Change `mine` and run it again.
use algoglyph_kernels::dsp::narrow::NfmReceiver;
use algoglyph_kernels::dsp::squelch::{Gate, Heard, SquelchRules};
use algoglyph_kernels::dsp::synth::{add_noise, fm, tones};
use algoglyph_kernels::dsp::C32;

const RATE: f64 = 400_000.0;
const SECONDS: f64 = 4.0;
/// From when to when each call lasts, in seconds, and its level, dBFS.
const CALLS: [(f64, f64, f64); 3] = [(0.4, 1.0, -30.0), (1.6, 2.2, -45.0), (2.8, 3.4, -57.0)];

fn channel() -> Vec<C32> {
    let n = (SECONDS * RATE) as usize;
    let tone = tones(&[1_000.0], 1.0, RATE, n);
    let mut iq = vec![C32::default(); n];
    for (from, to, level) in CALLS {
        let call = fm(&tone, RATE, 0.0, 2_500.0, level);
        let (a, b) = ((from * RATE) as usize, (to * RATE) as usize);
        iq[a..b].copy_from_slice(&call[a..b]);
    }
    add_noise(&mut iq, -50.0, 1);
    iq
}

fn listen(name: &str, iq: &[C32], gate: &mut dyn Gate) {
    let mut radio = NfmReceiver::new(RATE as u32, 0.0, 6_000.0, 2_500.0, 3_500.0).expect("a channel it takes");
    assert!(radio.set_squelch(Some(SquelchRules::default())));
    let (mut noise, mut open, mut audio) = (String::new(), String::new(), Vec::new());
    let mut frame = 0;
    radio.process_by(iq, &mut audio, &mut |heard: &Heard| {
        if frame % 5 == 0 {
            // one column is 50 ms; the darker, the more noise is left
            let left = (1.0 + heard.noise_db / 25.0).clamp(0.0, 0.99);
            noise.push([' ', '.', ':', '+', '#'][(left * 5.0) as usize]);
            open.push(if heard.open { '=' } else { ' ' });
        }
        frame += 1;
        gate.open(heard)
    });
    println!("\n{name}\n  noise |{noise}|\n  open  |{open}|");
}

fn main() {
    let iq = channel();
    listen("the usual squelch", &iq, &mut SquelchRules::default());
    // yours: only the strong ones, and never longer than 300 ms of anybody
    let mut frames = 0;
    listen("yours (strong calls, 300 ms each)", &iq, &mut |heard: &Heard| {
        let strong = heard.level_db > -50.0 && heard.noise_db < -6.0;
        frames = if strong { frames + 1 } else { 0 };
        strong && frames <= 30
    });
}
