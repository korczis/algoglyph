//! Three calls on one channel, each off its frequency and with a tone of its own: what the receiver
//! reads of them, and a squelch and a tuner of your own, that open to one group and leave a
//! small error alone: `cargo run -p algoglyph-kernels --example who_calls`.
use algoglyph_kernels::dsp::afc::{AfcRules, Tuned, Tuner};
use algoglyph_kernels::dsp::ctcss::{Ctcss, TONES};
use algoglyph_kernels::dsp::narrow::NfmReceiver;
use algoglyph_kernels::dsp::squelch::{Gate, Heard, SquelchRules};
use algoglyph_kernels::dsp::synth::{add_noise, fm, tones};
use algoglyph_kernels::dsp::C32;

const RATE: f64 = 400_000.0;
const TUNED_MHZ: f64 = 446.0;
/// Each call's offset, Hz, and tone, Hz; each lasts 1.5 s, with 0.5 s of nothing before it.
const CALLS: [(f64, f64); 3] = [(900.0, 88.5), (-1_400.0, 123.0), (300.0, 88.5)];

fn main() {
    let mut iq = Vec::new();
    let n = (1.5 * RATE) as usize;
    for (off, tone) in CALLS {
        let mut sound = tones(&[440.0, 1_300.0], 0.35, RATE, n);
        sound.iter_mut().zip(tones(&[tone], 0.15, RATE, n)).for_each(|(a, b)| *a += b);
        iq.extend(vec![C32::default(); n / 3]);
        iq.extend(fm(&sound, RATE, off, 2_500.0, -40.0));
    }
    add_noise(&mut iq, -50.0, 1);

    let mut radio = NfmReceiver::new(RATE as u32, 0.0, 6_000.0, 2_500.0, 3_500.0).expect("a channel it takes");
    assert!(radio.set_squelch(Some(SquelchRules::default())));
    radio.set_ctcss(Ctcss::new(&TONES));
    // yours: open to group 88.5 alone, and leave 100 Hz of error alone
    let (mut usual, mut follow) = (SquelchRules::default(), AfcRules::default());
    let mut gate = |h: &Heard| usual.open(h) && h.tone_hz == Some(88.5);
    let mut tuner = |t: &Tuned| if t.off_hz.abs() < 100.0 { t.correction_hz } else { follow.correct(t) };

    println!("   s  open  noise dB  tone Hz   offset Hz    ppm  moved Hz");
    let mut audio = Vec::new();
    for (i, quarter) in iq.chunks(RATE as usize / 4).enumerate() {
        radio.process_with(quarter, &mut audio, &mut gate, &mut tuner);
        let (h, afc) = (radio.squelch().expect("it was set").heard(), radio.afc());
        let tone = h.tone_hz.map_or("-".to_string(), |t| format!("{t:.1}"));
        println!(
            "{:4.2}  {:4}  {:8.1}  {tone:>7}  {:10.0}  {:5.2}  {:8.0}",
            (i + 1) as f64 / 4.0,
            if h.open { "yes" } else { "" },
            h.noise_db,
            afc.offset_hz(),
            afc.offset_hz() / TUNED_MHZ,
            afc.correction_hz(),
        );
    }
}
