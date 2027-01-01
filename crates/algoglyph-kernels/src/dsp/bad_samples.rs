//! What a sample that is no number, one far too loud, or a long silence does to each receiver and to
//! each block that remembers.
//!
//! A receiver puts silence in the place of a sample that is none (`C32::or_silence`), once, where the
//! band comes in: one comparison a sample there, and nothing behind it sees one. The blocks behind it
//! take numbers only. [`a_block_that_keeps_a_bad_sample_is_known`] lists what each does with another,
//! for whoever uses a block by itself.

use super::afc::{stay, Afc, AfcRules, Tuned};
use super::blend::{HighBlend, Lowpass2, NoiseMeter};
use super::burst::BurstReceiver;
use super::ctcss::{Ctcss, TONES};
use super::dc::DcBlock;
use super::decim::Decimator;
use super::fir::lowpass;
use super::fm::{Channelizer, Deemphasis, Discriminator, WfmReceiver};
use super::mode_s::ModeSReceiver;
use super::modem::stream::Stream;
use super::narrow::{AmReceiver, NfmReceiver};
use super::nco::Nco;
use super::rds::RdsDemod;
use super::resample::Resampler;
use super::spectrum::SpectrumAnalyzer;
use super::squelch::{Squelch, SquelchRules};
use super::stereo::StereoDecoder;
use super::synth::{add_noise, Aircraft, rds_bits, Keyer, Keyers, Modulation, Squitters, Transmitter};
use super::{C32, MAX_SAMPLE};
use core::f64::consts::TAU;

const RATE: u32 = 400_000;
const OFFSET: f64 = 20_000.0;
/// Values that are no samples: the last two are numbers whose squares are none.
const BAD: [f32; 5] = [f32::NAN, f32::INFINITY, f32::NEG_INFINITY, 1e25, f32::MAX];

/// A receiver, with everything on that remembers.
#[derive(Clone)]
enum Rx {
    Wfm(Box<WfmReceiver>),
    Nfm(Box<NfmReceiver>),
    Am(Box<AmReceiver>),
    Stream(Box<Stream>),
}

impl Rx {
    fn new(which: &str) -> Self {
        Self::at(RATE, which)
    }

    fn at(rate: u32, which: &str) -> Self {
        match which {
            "wfm" | "wfm stereo" => {
                let mut r = WfmReceiver::new(rate, OFFSET, 50e-6).unwrap();
                r.stereo_out = which == "wfm stereo";
                r.blend.enabled = true;
                Self::Wfm(Box::new(r))
            }
            "nfm" | "nfm bare" => {
                let mut r = NfmReceiver::new(rate, OFFSET, 6_000.0, 5_000.0, 3_000.0).unwrap();
                if which == "nfm" {
                    assert!(r.set_squelch(Some(SquelchRules::default())) && r.set_afc(Some(AfcRules::default())));
                    r.set_ctcss(Ctcss::new(&TONES));
                }
                Self::Nfm(Box::new(r))
            }
            "am" | "am bare" => {
                let mut r = AmReceiver::new(rate, OFFSET, 9_000.0).unwrap();
                if which == "am" {
                    assert!(r.set_squelch(Some(SquelchRules::AM)) && r.set_afc(Some(AfcRules::default())));
                }
                Self::Am(Box::new(r))
            }
            id => Self::Stream(Box::new(Stream::new(id, rate, OFFSET).unwrap())),
        }
    }

    fn hear(&mut self, iq: &[C32]) -> Vec<f32> {
        let mut out = Vec::new();
        for c in iq.chunks(8_192) {
            match self {
                Self::Wfm(r) => r.process(c, &mut out),
                Self::Nfm(r) => r.process(c, &mut out),
                Self::Am(r) => r.process(c, &mut out),
                Self::Stream(r) => r.process(c, &mut out),
            }
        }
        out
    }

    /// What it says of itself, by name.
    fn says(&self) -> Vec<(&'static str, f64)> {
        let narrow = |level: f32, afc: &Afc, squelch: Option<&Squelch>| {
            let mut all = vec![("level", f64::from(level)), ("offset", afc.offset_hz()), ("correction", afc.correction_hz())];
            if let Some(h) = squelch.map(Squelch::heard) {
                all.extend([("noise", f64::from(h.noise_db)), ("heard", f64::from(h.level_db)), ("open", f64::from(u8::from(h.open)))]);
            }
            all
        };
        match self {
            Self::Wfm(r) => vec![
                ("level", f64::from(r.level_db)),
                ("snr", f64::from(r.blend.snr_db)),
                ("cutoff", f64::from(r.blend.cutoff_hz())),
                ("pilot", r.stereo.pll.level()),
                ("locked", f64::from(u8::from(r.pilot_locked()))),
                ("separation", f64::from(r.separation)),
                ("beside", r.beside_hz()),
                ("rds", f64::from(r.rds_demod.quality)),
                ("synced", f64::from(u8::from(r.rds.synced()))),
            ],
            Self::Nfm(r) => {
                let mut all = narrow(r.level_db, r.afc(), r.squelch());
                all.push(("tone", f64::from(r.tone_hz().unwrap_or(0.0))));
                all
            }
            Self::Am(r) => narrow(r.level_db, r.afc(), r.squelch()),
            Self::Stream(r) => vec![("level", r.status().level_db)],
        }
    }
}

/// `seconds` of what `which` receives.
fn air(which: &str, seconds: f64) -> Vec<C32> {
    air_at(RATE, which, seconds)
}

fn air_at(rate: u32, which: &str, seconds: f64) -> Vec<C32> {
    let rate = f64::from(rate);
    let send = |m, tone, deviation| Transmitter::new(rate, m, OFFSET, -20.0, tone, deviation).noise(-60.0, 3);
    let n = (seconds * rate) as usize;
    let mut iq = Vec::new();
    match which {
        "wfm" | "wfm stereo" => send(Modulation::Wfm, 1_000.0, 40_000.0).stereo(3_000.0).rds(rds_bits(0xC0DE, 10, "ALGO FM", "TEXT")).process(n, &mut iq),
        "nfm" | "nfm bare" => send(Modulation::Nfm, 123.0, 1_500.0).process(n, &mut iq),
        "am" | "am bare" => send(Modulation::Am, 1_000.0, 0.5).process(n, &mut iq),
        id => {
            let hz = OFFSET + if id == "lsb" { -1_000.0 } else { 1_000.0 };
            iq = (0..n).map(|i| {
                let (s, c) = (TAU * (hz * i as f64 / rate).fract()).sin_cos();
                C32::new(0.1 * c as f32, 0.1 * s as f32)
            }).collect();
            add_noise(&mut iq, -60.0, 3);
        }
    }
    iq
}

fn finite(x: &[f32]) -> bool {
    x.iter().all(|v| v.is_finite())
}

/// After how many seconds from `from` on `x`, all numbers, stays within a hundredth of the loudest of `clean`.
fn same_after(x: &[f32], clean: &[f32], from: f64, seconds: f64) -> f64 {
    let most = clean[clean.len() / 2..].iter().fold(0f32, |a, v| a.max(v.abs()));
    let last = x.iter().zip(clean).rposition(|(a, b)| (a - b).abs() > 0.01 * most);
    last.map_or(0.0, |i| ((i + 1) as f64 / x.len() as f64 * seconds - from).max(0.0))
}

/// `which` hears no bad sample, and is itself again `soon` seconds after one, `later` after a run.
fn gets_over(which: &str, soon: f64, later: f64) {
    const SECONDS: f64 = 2.4;
    const AT: f64 = 1.0;
    let x = air(which, SECONDS);
    let mut rx = Rx::new(which);
    let (clean, said) = (rx.hear(&x), rx.says());
    assert!(finite(&clean) && said.iter().all(|s| s.1.is_finite()), "{which}: {said:?}");
    let middle = (AT * f64::from(RATE)) as usize;
    // the first sample of all, the first and the last of a block, and one inside it
    let block = middle / 8_192 * 8_192;
    let places = [(0, 1), (block, 1), (block - 1, 1), (middle, 1), (middle, 3), (middle, 1_000), (middle, RATE as usize / 5)];
    let mut worst = [0f64; 2];
    for (at, long) in places {
        // every kind at one place, the others with the two that differ most
        for bad in if (at, long) == (middle, 1) { &BAD[..] } else { &BAD[..2] } {
            let what = format!("{which}: {bad} for {long} samples from {at}");
            let mut y = x.clone();
            for (i, v) in y[at..at + long].iter_mut().enumerate() {
                *v = [C32::new(*bad, *bad), C32::new(*bad, 0.1), C32::new(0.1, *bad)][i % 3];
            }
            let mut rx = Rx::new(which);
            let out = rx.hear(&y);
            let bad_ones = out.iter().filter(|v| !v.is_finite()).count();
            assert_eq!(bad_ones, 0, "{what}: that many of {} are no numbers", out.len());
            let took = same_after(&out, &clean, (at + long) as f64 / f64::from(RATE), SECONDS);
            let k = usize::from(long > 1_000);
            worst[k] = worst[k].max(took);
            for ((name, a), (_, b)) in rx.says().iter().zip(&said) {
                assert!((a - b).abs() <= 0.02 * b.abs().max(1.0), "{what}: {name} says {a}, not {b}");
            }
        }
    }
    println!("{which}: itself again after {:.3} s, and {:.3} s after a run of 0.2 s", worst[0], worst[1]);
    assert!(worst[0] <= soon && worst[1] <= later, "{which}: {worst:?}");
    // silence, long enough for every mean to run dry, then the signal
    let mut rx = Rx::new(which);
    rx.hear(&x);
    for part in 0..3 {
        let out = rx.hear(&vec![C32::default(); 2 * RATE as usize]);
        assert!(finite(&out) && rx.says().iter().all(|s| s.1.is_finite()), "{which}, silent, {part}: {:?}", rx.says());
    }
    let out = rx.hear(&x);
    assert!(finite(&out), "{which} after silence");
    let rms = |v: &[f32]| (v[v.len() * 3 / 4..].iter().map(|v| f64::from(v * v)).sum::<f64>()).sqrt();
    assert!((rms(&out) / rms(&clean) - 1.0).abs() < 0.02, "{which} after silence: {} of {}", rms(&out), rms(&clean));
    for ((name, a), (_, b)) in rx.says().iter().zip(&said) {
        assert!((a - b).abs() <= 0.05 * b.abs().max(1.0), "{which} after silence: {name} says {a}, not {b}");
    }
}

#[test]
fn wideband_fm_gets_over_a_bad_sample() {
    gets_over("wfm", 0.25, 1.0);
}

#[test]
fn stereo_gets_over_a_bad_sample() {
    gets_over("wfm stereo", 0.25, 1.4);
}

#[test]
fn narrowband_fm_gets_over_a_bad_sample() {
    gets_over("nfm bare", 0.25, 0.25);
    gets_over("nfm", 0.25, 1.0);
}

#[test]
fn am_gets_over_a_bad_sample() {
    gets_over("am bare", 0.25, 0.5);
    gets_over("am", 0.25, 1.0);
}

/// `work`, or a failure when it takes longer than `seconds`: a loop that never ends would hold up the
/// whole suite. Its thread then lives until the suite ends.
fn within<T: Send + 'static>(seconds: u64, work: impl FnOnce() -> T + Send + 'static) -> T {
    let (done, wait) = std::sync::mpsc::channel();
    let worker = std::thread::spawn(move || done.send(work()));
    match wait.recv_timeout(std::time::Duration::from_secs(seconds)) {
        Ok(x) => x,
        Err(std::sync::mpsc::RecvTimeoutError::Timeout) => panic!("not done after {seconds} s"),
        Err(_) => std::panic::resume_unwind(worker.join().expect_err("it ended without an answer")),
    }
}

/// `count` symbols of QPSK, 40 000 a second.
fn points(count: usize) -> Vec<C32> {
    use super::modem::{linear::{Linear, LinearModulator}, pulse::Pulse, variants::Map};
    let table = Map::Psk(4, 0.0).points().unwrap();
    let mut seed = 11u32;
    let labels: Vec<u32> = (0..count).map(|_| { seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223); (seed >> 16) % 4 }).collect();
    let (mut x, mut iq) = (Vec::new(), Vec::new());
    LinearModulator::new(Linear::new(table, Pulse::RootRaisedCosine { roll: 0.35, span: 8 }, 8)).unwrap().process(&labels, &mut x);
    Resampler::<C32>::new(320_000.0, 5, 4, 30_000.0, 100_000.0, 60.0).process(&x, &mut iq);
    Nco::new(-OFFSET, f64::from(RATE)).mix(&mut iq);
    iq.iter_mut().for_each(|v| *v = C32::new(0.1 * v.re, 0.1 * v.im));
    add_noise(&mut iq, -50.0, 7);
    iq
}

/// Points come as symbols and hold again soon; how they lie is judged by the receiver's own lock.
#[test]
fn points_get_over_a_bad_sample_and_a_silence() {
    const PART: usize = RATE as usize / 100;
    let x = points(24_000);
    let start = || {
        let mut s = Stream::new("qpsk", RATE, OFFSET).unwrap();
        s.set("symbol-rate", 40_000.0).unwrap();
        s
    };
    /// Whether it holds after each 10 ms.
    fn held(s: &mut Stream, iq: &[C32]) -> Vec<bool> {
        iq.chunks(PART).map(|c| {
            let mut out = Vec::new();
            s.process(c, &mut out);
            assert!(finite(&out) && s.status().row().iter().all(|v| v.is_finite()), "{:?}", s.status());
            s.status().locked == 1.0
        }).collect()
    }
    let mut worst = 0;
    for bad in &BAD[..3] {
        for (at, long) in [(0, 1), (100_000, 1), (100_000, 1_000), (100_000, 40_000)] {
            let mut y = x.clone();
            y[at..at + long].fill(C32::new(*bad, *bad));
            let mut s = start();
            let got = within(60, move || held(&mut s, &y));
            let from = (at + long).div_ceil(PART);
            let took = got.iter().rposition(|h| !h).map_or(0, |i| (i + 1).saturating_sub(from));
            worst = worst.max(took);
            assert!(took <= 10, "{bad} for {long} from {at}: holds after {took} times 10 ms");
        }
    }
    println!("qpsk: holds again after {worst} times 10 ms");
    let (first, silence) = within(120, move || {
        let mut s = start();
        held(&mut s, &x);
        let silence = held(&mut s, &vec![C32::default(); 3 * RATE as usize]);
        (held(&mut s, &x), silence)
    });
    assert!(!silence[silence.len() - 1], "a silence holds no points");
    let took = first.iter().rposition(|h| !h).map_or(0, |i| i + 1);
    assert!(took <= 10, "after a silence it holds after {took} times 10 ms");
}

/// `count` symbols of packet radio's tones, on the carrier of the row `id`.
fn tones(id: &str, count: usize) -> Vec<C32> {
    let rate = f64::from(RATE);
    let (mut seed, mut tone, mut carrier, mut mark) = (11u32, 0.0f64, 0.0f64, false);
    let mut next = 0.0;
    let mut iq: Vec<C32> = (0..(count as f64 / 1_200.0 * rate) as usize).map(|i| {
        if i as f64 >= next {
            seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
            (mark, next) = (seed >> 16 & 1 == 1, next + rate / 1_200.0);
        }
        tone = (tone + TAU * if mark { 1_200.0 } else { 2_200.0 } / rate) % TAU;
        let (hz, size) = match id {
            "afsk-fm" => (OFFSET + 3_000.0 * tone.sin(), 0.1),
            "afsk-am" => (OFFSET, 0.1 + 0.05 * tone.sin()),
            _ => (OFFSET, 0.1),
        };
        carrier = (carrier + TAU * hz / rate) % TAU;
        // the upper sideband of a tone is a carrier that far above
        let (s, c) = (carrier + if id == "afsk-usb" { tone } else { 0.0 }).sin_cos();
        C32::new((size * c) as f32, (size * s) as f32)
    }).collect();
    add_noise(&mut iq, -60.0, 3);
    iq
}

/// Tones keyed in the sound of another receiver are over a bad sample when that receiver is.
#[test]
fn keyed_tones_get_over_a_bad_sample_and_a_silence() {
    const PART: usize = RATE as usize / 100;
    /// Whether it holds after each 10 ms.
    fn held(s: &mut Stream, iq: &[C32]) -> Vec<bool> {
        iq.chunks(PART).map(|c| {
            let mut out = Vec::new();
            s.process(c, &mut out);
            let st = s.status();
            assert!(finite(&out) && st.level_db.is_finite() && st.rate.is_finite(), "{st:?}");
            st.locked == 1.0
        }).collect()
    }
    for id in ["afsk-fm", "afsk-am", "afsk-usb"] {
        let x = tones(id, 1_800);
        let mut worst = 0;
        for bad in &BAD {
            for (at, long) in [(0, 1), (200_000, 1), (200_000, 1_000), (200_000, 40_000)] {
                let mut y = x.clone();
                y[at..at + long].fill(C32::new(*bad, *bad));
                let got = held(&mut Stream::new(id, RATE, OFFSET).unwrap(), &y);
                let from = (at + long).div_ceil(PART);
                let took = got.iter().rposition(|h| !h).map_or(0, |i| (i + 1).saturating_sub(from));
                worst = worst.max(took);
                assert!(took <= 50, "{id}, {bad} for {long} from {at}: holds after {took} times 10 ms");
            }
        }
        println!("{id}: holds again after {worst} times 10 ms");
        let mut s = Stream::new(id, RATE, OFFSET).unwrap();
        held(&mut s, &x);
        let silence = held(&mut s, &vec![C32::default(); 3 * RATE as usize]);
        assert!(!silence[silence.len() - 1], "{id}: a silence holds no tones");
        assert!(*held(&mut s, &x).last().unwrap(), "{id} after a silence");
    }
}

/// A sideband's level lets go of a peak with 0.5 s, by its square: 2.3 s for each power of ten. That
/// is the same for a strong station that leaves, and a quicker one would lift the noise in every
/// pause of a voice. So one absurd sample mutes it until then, 2.3 s more for each power of ten.
#[test]
fn a_sideband_comes_back_from_a_sample_far_too_loud() {
    let x = air("usb", 9.0);
    let clean = Rx::new("usb").hear(&x);
    let back = |loud: f32| {
        let mut y = x.clone();
        y[200_000] = C32::new(loud, loud);
        let out = Rx::new("usb").hear(&y);
        assert!(finite(&out), "{loud}");
        // half as loud as without it, by blocks of 10 ms
        let most = |v: &[f32]| v.iter().fold(0f32, |a, v| a.max(v.abs()));
        let quiet = out.chunks(480).zip(clean.chunks(480)).rposition(|(a, b)| most(a) < 0.5 * most(b));
        quiet.map_or(0.0, |i| (i + 1) as f64 * 0.01 - 0.5)
    };
    // both far above the tone, which adds its own part to a weaker peak
    let (near, far) = (back(1e3), back(1e4));
    println!("usb: back after {near:.2} s from 1e3, {far:.2} s from 1e4");
    assert!((far - near - 2.303).abs() < 0.05, "{near} {far}");
    // eleven powers more to the loudest there is
    assert!(far + 11.0 * 2.303 < 35.0, "{far}");
}

/// The check changes no sample it lets through, so it changes no answer on good samples.
#[test]
fn a_good_sample_goes_through_bit_for_bit() {
    let bits = |x: C32| (x.re.to_bits(), x.im.to_bits());
    let few = [0.0, -0.0, f32::from_bits(1), -f32::from_bits(1), f32::MIN_POSITIVE, 1.0, -1.0, MAX_SAMPLE, -MAX_SAMPLE];
    // and a walk through every exponent and both signs
    let all: Vec<f32> = few.into_iter().chain((0..=u32::MAX).step_by(9_973).map(f32::from_bits)).collect();
    let (mut good, mut none) = (0, 0);
    for (i, &v) in all.iter().enumerate() {
        for x in [C32::new(v, few[i % few.len()]), C32::new(few[i % few.len()], v)] {
            if v.is_finite() && v.abs() <= MAX_SAMPLE {
                assert_eq!(bits(x.or_silence()), bits(x), "{v:e}");
                good += 1;
            } else {
                assert_eq!(bits(x.or_silence()), (0, 0), "{v:e}");
                none += 1;
            }
        }
    }
    assert!(good > 500_000 && none > 100_000, "{good} {none}");
    let next = f32::from_bits(MAX_SAMPLE.to_bits() + 1);
    assert_eq!(bits(C32::new(next, 1.0).or_silence()), (0, 0));
    // the channel's front gives what its parts give the samples as they came
    let mut x = air("am", 0.1);
    x[..few.len()].iter_mut().zip(few).for_each(|(x, v)| *x = C32::new(v, -v));
    let mut front = Channelizer::new(RATE, OFFSET, 8e3, 4e4).unwrap();
    let mut out = Vec::new();
    front.process(&x, &mut out);
    Nco::new(OFFSET, f64::from(RATE)).mix(&mut x);
    assert!(front.plan().is_empty() && out.iter().zip(&x).all(|(a, b)| bits(*a) == bits(*b)) && out.len() == x.len());
}

#[test]
fn a_parameter_that_is_no_number_is_refused() {
    use super::fm::PlanError::Offset;
    for bad in [f64::NAN, f64::INFINITY, f64::NEG_INFINITY] {
        assert_eq!(Channelizer::new(RATE, bad, 8e3, 4e4).err(), Some(Offset), "{bad}");
        assert_eq!(WfmReceiver::new(RATE, bad, 50e-6).err(), Some(Offset), "{bad}");
        assert_eq!(WfmReceiver::new(RATE, 0.0, bad).err(), Some(Offset), "{bad}");
        assert_eq!(NfmReceiver::new(RATE, bad, 6e3, 5e3, 3e3).err(), Some(Offset), "{bad}");
        assert_eq!(NfmReceiver::new(RATE, 0.0, 6e3, bad, 3e3).err(), Some(Offset), "{bad}");
        assert_eq!(AmReceiver::new(RATE, bad, 9e3).err(), Some(Offset), "{bad}");
        for id in ["wfm", "nfm", "am", "usb", "qpsk"] {
            assert_eq!(Stream::new(id, RATE, bad).err(), Some(super::modem::stream::StreamError::Plan), "{id}, {bad}");
        }
    }
    assert!(WfmReceiver::new(RATE, 0.0, -50e-6).is_err() && WfmReceiver::new(RATE, 0.0, 0.0).is_ok());
}

/// The loudest sample that still counts as one: AM's carrier comes down from it by its own time
/// constant of 50 ms, about forty of them down to a hundredth of a carrier at -20 dBFS.
#[test]
fn a_sample_far_too_loud_ends() {
    for (which, soon) in [("wfm", 0.5), ("nfm bare", 0.25), ("am bare", 2.3)] {
        let x = air(which, 3.0);
        let clean = Rx::new(which).hear(&x);
        let mut y = x.clone();
        y[80_000] = C32::new(MAX_SAMPLE, -MAX_SAMPLE);
        let out = Rx::new(which).hear(&y);
        assert!(finite(&out), "{which}");
        let took = same_after(&out, &clean, 0.2, 3.0);
        println!("{which}: itself again {took:.3} s after the loudest sample");
        assert!(took <= soon, "{which}: {took}");
    }
}

/// A sideband has no block that averages but its gain.
#[test]
fn a_sideband_gets_over_a_bad_sample() {
    for id in ["usb", "lsb"] {
        let x = air(id, 1.0);
        let clean = Rx::new(id).hear(&x);
        for bad in &BAD {
            for long in [1, 1_000] {
                let mut y = x.clone();
                y[200_000..200_000 + long].fill(C32::new(*bad, *bad));
                let out = Rx::new(id).hear(&y);
                assert!(finite(&out), "{id}, {bad} for {long}");
                assert!(same_after(&out, &clean, 0.5, 1.0) < 0.25, "{id}, {bad} for {long}");
            }
        }
        let mut rx = Rx::new(id);
        rx.hear(&x);
        assert!(finite(&rx.hear(&vec![C32::default(); 6 * RATE as usize])) && finite(&rx.hear(&x)), "{id} after silence");
    }
}

const FAST: u32 = 2_000_000;

/// A burst of 49 pulses and gaps from 0.35 s in 1 s of noise, and 2 s of an aircraft.
fn keyed() -> (Vec<C32>, Vec<C32>) {
    let mut keys = Keyers::new(f64::from(FAST));
    let runs = [500.0f32, 1_000.0].repeat(24).into_iter().chain([500.0]).collect();
    assert!(keys.add(Keyer { hz: 300_000.0, level_db: -20.0, runs, first_s: 0.35, every_s: 0.0 }));
    keys.set_noise(-50.0, 5);
    let mut x = Vec::new();
    keys.process(FAST as usize, &mut x);
    let mut sky = Squitters::new(f64::from(FAST), 0.0);
    sky.add(Aircraft {
        icao: 0x4840D6,
        callsign: *b"KLM1023 ",
        category: 0xA3,
        lat: 52.0,
        lon: 4.5,
        altitude_ft: 37_000.0,
        speed_kt: 450.0,
        track_deg: 75.0,
        vertical_fpm: 0.0,
        level_db: -20.0,
        carrier_hz: 0.0,
    });
    sky.set_noise(-50.0, 7);
    let mut s = Vec::new();
    sky.process(2 * FAST as usize, &mut s);
    (x, s)
}

/// These look at a block of samples at a time and take out what is no sample themselves.
#[test]
fn bursts_squitters_and_spectra_get_over_a_bad_sample() {
    let (x, s) = keyed();
    let bursts = |y: &[C32]| BurstReceiver::new(FAST).unwrap().process(y).iter().map(|b| b.runs.len()).collect::<Vec<_>>();
    let heard = bursts(&x);
    assert_eq!(heard, [49]);
    let frames = |y: &[C32]| ModeSReceiver::new(FAST, 0.0).unwrap().process(y).len();
    let seen = frames(&s);
    assert!(seen > 4, "{seen}");
    for bad in BAD {
        for (at, long) in [(0, 5_000), (400_000, 1)] {
            let spoil = |x: &[C32]| {
                let mut y = x.to_vec();
                y[at..at + long].fill(C32::new(bad, bad));
                y
            };
            assert_eq!(bursts(&spoil(&x)), heard, "bursts, {bad} for {long} from {at}");
            assert!(frames(&spoil(&s)) + 1 >= seen, "squitters, {bad} for {long} from {at}");
            let mut a = SpectrumAnalyzer::new(1_024, 1_024).unwrap();
            a.process(&spoil(&x));
            // it takes louder ones for samples, and shows them
            let taken = bad.abs() <= super::spectrum::MAX_SAMPLE;
            assert_eq!(a.dropped() == 0, taken, "{bad}");
            assert!(a.take().unwrap().db().iter().all(|v| v.is_finite()), "spectrum, {bad} for {long} from {at}");
        }
    }
    // silent before it began, then again in the middle
    let silent = |x: &[C32]| {
        let none = vec![C32::default(); 2 * FAST as usize];
        [&none[..], x, &none[..], x].concat()
    };
    assert_eq!(bursts(&silent(&x)), [49, 49]);
    assert!(frames(&silent(&s)) + 2 >= 2 * seen);
}

/// What a block remembers a second after one bad value.
#[derive(Clone, Copy, Debug, PartialEq)]
enum After {
    /// Nothing of it.
    Clear,
    /// A number, but not the one it would have without it: on its way back, or, of a decision
    /// (a squelch's, a bit), wrong for good.
    Off,
    /// No number, and that for good.
    Kept,
}

/// Each block by itself, given 0.3 s of a signal, a bad value or a silence of 6 s, and 1 s of the
/// signal: what it then gives out and says.
#[test]
fn a_block_that_keeps_a_bad_sample_is_known() {
    use After::{Clear, Kept, Off};
    /// The signal with what is put into it.
    fn with<T: Copy>(rate: f64, bad: Option<T>, zeros: Option<T>, good: impl Fn(usize) -> T) -> Vec<T> {
        let (first, then) = ((0.3 * rate) as usize, rate as usize);
        let between = zeros.map_or(Vec::new(), |z| vec![z; 6 * rate as usize]);
        let mut x: Vec<T> = (0..first).map(&good).chain(between).chain((first..first + then).map(&good)).collect();
        x[first] = bad.unwrap_or(x[first]);
        x
    }
    let sine = |hz: f64, rate: f64, i: usize| (TAU * hz * i as f64 / rate).sin() as f32;
    // a tone, for what takes sound; a multiplex with its pilot; a carrier modulated by a tone
    let sound = |b: Option<f32>, quiet: bool| with(80_000.0, b, quiet.then_some(0.0), |i| 0.5 * sine(1_000.0, 80_000.0, i));
    let mpx = |b: Option<f32>, quiet: bool| with(400_000.0, b, quiet.then_some(0.0), |i| 0.5 * sine(1_000.0, 4e5, i) + 0.1 * sine(19_000.0, 4e5, i));
    let carrier = |b: Option<f32>, quiet: bool| with(80_000.0, b.map(|b| C32::new(b, b)), quiet.then_some(C32::default()), |i| {
        let (s, c) = (TAU * 500.0 * i as f64 / 8e4 + 2.0 * f64::from(sine(100.0, 8e4, i))).sin_cos();
        C32::new(0.1 * c as f32, 0.1 * s as f32)
    });
    let of = |x: &[f32]| x[x.len() - 1_000..].iter().map(|v| f64::from(*v)).collect::<Vec<f64>>();
    let of_c = |x: &[C32]| x[x.len() - 1_000..].iter().flat_map(|v| [f64::from(v.re), f64::from(v.im)]).collect::<Vec<f64>>();
    type Run<'a> = Box<dyn Fn(Option<f32>, bool) -> Vec<f64> + 'a>;
    let blocks: Vec<(&str, Run, [After; 4])> = vec![
        ("mixer", Box::new(|b, q| { let mut x = carrier(b, q); Nco::new(1e3, 8e4).mix(&mut x); of_c(&x) }), [Clear; 4]),
        ("decimating filter", Box::new(|b, q| { let mut o = Vec::new(); Decimator::new(&lowpass(0.1, 0.2, 60.0), 1).process(&sound(b, q), &mut o); of(&o) }), [Clear; 4]),
        ("resampler", Box::new(|b, q| { let mut o = Vec::new(); Resampler::new(8e4, 3, 5, 15e3, 18.5e3, 72.0).process(&sound(b, q), &mut o); vec![rms(&of(&o))] }), [Clear; 4]),
        ("channel", Box::new(|b, q| { let x = with(4e5, b.map(|b| C32::new(b, b)), q.then_some(C32::default()), |i| C32::new(sine(1e3, 4e5, i), 0.0)); let mut o = Vec::new(); Channelizer::new(400_000, 0.0, 8e3, 4e4).unwrap().process(&x, &mut o); of_c(&o) }), [Clear; 4]),
        ("discriminator", Box::new(|b, q| { let mut o = Vec::new(); Discriminator::new(8e4, 5e3).process(&carrier(b, q), &mut o); of(&o) }), [Clear; 4]),
        ("de-emphasis", Box::new(|b, q| { let mut x = mpx(b, q); Deemphasis::new(4e5, 50e-6).process(&mut x); of(&x) }), [Kept, Kept, Clear, Clear]),
        ("constant part", Box::new(|b, q| { let mut x = sound(b, q); let mut d = DcBlock::new(8e4, 5.0); d.process(&mut x); [of(&x), vec![d.mean()]].concat() }), [Kept, Kept, Off, Clear]),
        ("pilot loop", Box::new(|b, q| { let mut d = StereoDecoder::new(4e5); let mut o = Vec::new(); d.process(&mpx(b, q), &mut o, None); vec![d.pll.level(), d.pll.error(), f64::from(u8::from(d.pll.locked()))] }), [Kept, Kept, Off, Clear]),
        ("noise meter", Box::new(|b, q| { let mut m = NoiseMeter::new(4e5); for c in mpx(b, q).chunks(4_000) { m.process(c); } vec![m.k() * 1e15] }), [Kept, Kept, Off, Off]),
        ("treble filter", Box::new(|b, q| { let mut f = Lowpass2::new(8e4, 5e3); of(&sound(b, q).iter().map(|v| f.process(*v)).collect::<Vec<_>>()) }), [Kept, Kept, Clear, Clear]),
        ("treble blend", Box::new(|b, q| {
            let mut h = HighBlend::new(4e5, 8e4, 8e4, 50e-6);
            h.enabled = true;
            let mut x = sound(b, q);
            for c in x.chunks_mut(800) {
                h.measure_noise(&[0.001; 4_000]);
                h.measure_audio(c);
                h.process(c);
            }
            vec![f64::from(h.snr_db), f64::from(h.cutoff_hz())]
        }), [Kept, Kept, Clear, Clear]),
        ("RDS", Box::new(|b, q| {
            let bits = rds_bits(0xC0DE, 10, "ALGO FM", "TEXT");
            let sent = super::synth::rds(&bits, 4e5, 600_000, 0.05);
            let x = with(4e5, b, q.then_some(0.0), |i| sent[i] as f32);
            let cycles: Vec<f64> = (0..x.len()).map(|i| 19_000.0 * i as f64 / 4e5).collect();
            let (mut d, mut out) = (RdsDemod::new(4e5), Vec::new());
            for (x, c) in x.chunks(4_000).zip(cycles.chunks(4_000)) { d.process(x, c, &mut out); }
            // the quality takes a NaN for 1 (`f32::min`), the bits do not lie
            out[out.len() - 200..].iter().map(|b| f64::from(*b)).collect()
        }), [Off, Off, Clear, Clear]),
        ("squelch", Box::new(|b, q| {
            // an empty channel, which has to stay shut
            let mut noise = vec![C32::default(); 104_000];
            add_noise(&mut noise, -40.0, 9);
            let x = with(8e4, b.map(|b| C32::new(b, b)), q.then_some(C32::default()), |i| noise[i]);
            let mut base = Vec::new();
            Discriminator::new(8e4, 5e3).process(&x, &mut base);
            let mut rules = SquelchRules::default();
            let filter = Decimator::new(&lowpass(6e3 / 8e4, 8e3 / 8e4, 70.0), 1);
            let mut s = Squelch::new(rules, 6e3, false, filter, |n| { let mut o = Vec::new(); Discriminator::new(8e4, 5e3).process(n, &mut o); o }).unwrap();
            let mut o = Vec::new();
            s.process(&x, &base, &base, &mut rules, &mut o);
            vec![f64::from(s.heard().level_db), f64::from(u8::from(s.heard().open)), f64::from(s.heard().noise_db)]
        }), [Off, Off, Clear, Clear]),
        ("offset meter", Box::new(|b, q| {
            let mut a = Afc::new();
            let x = carrier(b, q);
            let mut rest = &x[..];
            while !rest.is_empty() {
                let (now, later) = rest.split_at(a.left().min(rest.len()));
                a.read(now, None, &mut |t: &Tuned| stay(t));
                rest = later;
            }
            vec![a.offset_hz()]
        }), [Kept, Kept, Clear, Clear]),
        ("sub-audible tone", Box::new(|b, q| {
            let mut c = Ctcss::new(&TONES).unwrap();
            c.process(&with(8e4, b, q.then_some(0.0), |i| 0.2 * sine(123.0, 8e4, i)));
            vec![f64::from(c.tone_hz().unwrap_or(0.0))]
        }), [Clear; 4]),
    ];
    let mut wrong = Vec::new();
    for (name, run, want) in &blocks {
        let clean = run(None, false);
        let most = clean.iter().fold(0f64, |a, v| a.max(v.abs()));
        let got = [(Some(f32::NAN), false), (Some(f32::INFINITY), false), (Some(1e30), false), (None, true)].map(|(b, q)| {
            let x = run(b, q);
            if x.iter().any(|v| !v.is_finite()) {
                Kept
            } else if x.len() == clean.len() && x.iter().zip(&clean).all(|(a, b)| (a - b).abs() <= 0.02 * most) {
                Clear
            } else {
                Off
            }
        });
        println!("{name}: NaN {:?}, infinity {:?}, 1e30 {:?}, silence {:?}", got[0], got[1], got[2], got[3]);
        if got != *want {
            wrong.push(format!("{name}: {got:?}, not {want:?}"));
        }
    }
    assert!(wrong.is_empty(), "{wrong:#?}");
}

fn rms(x: &[f64]) -> f64 {
    (x.iter().map(|v| v * v).sum::<f64>() / x.len() as f64).sqrt()
}

/// What the good samples give, as one number, and how fast: to hold two builds against each other.
#[test]
#[ignore = "a measurement: cargo test --release -p algoglyph-kernels --lib good_samples -- --ignored --nocapture"]
fn good_samples_give_the_same_and_how_fast() {
    // FNV-1a over the bits
    let hash = |bits: &mut dyn Iterator<Item = u64>| bits.fold(0xcbf2_9ce4_8422_2325u64, |h, v| (h ^ v).wrapping_mul(0x100_0000_01b3));
    let best = |name: &str, n: usize, run: &mut dyn FnMut() -> u64| {
        let (mut best, mut hash) = (f64::INFINITY, 0);
        for _ in 0..5 {
            let start = std::time::Instant::now();
            hash = run();
            best = best.min(start.elapsed().as_secs_f64());
        }
        println!("GOOD {name}: {hash:016x}, {:.1} MS/s", n as f64 / best / 1e6);
    };
    for which in ["wfm", "wfm stereo", "nfm", "nfm bare", "am", "am bare", "usb"] {
        for rate in [RATE, FAST] {
            let x = air_at(rate, which, 1.5);
            best(&format!("{which} at {rate}"), x.len(), &mut || {
                let mut rx = Rx::at(rate, which);
                let out = rx.hear(&x);
                let said = rx.says();
                hash(&mut out.iter().map(|v| u64::from(v.to_bits())).chain(said.iter().map(|s| s.1.to_bits())))
            });
        }
    }
    let (x, s) = keyed();
    best("bursts", x.len(), &mut || {
        let mut r = BurstReceiver::new(FAST).unwrap();
        let of = |b: &super::burst::Burst| [b.at.to_bits(), b.hz.to_bits(), u64::from(b.snr_db.to_bits())].into_iter().chain(b.runs.iter().map(|v| u64::from(v.to_bits()))).collect::<Vec<_>>();
        let all: Vec<u64> = r.process(&x).iter().flat_map(of).collect();
        hash(&mut all.into_iter().chain([r.counts().opened]))
    });
    best("squitters", s.len(), &mut || {
        let mut r = ModeSReceiver::new(FAST, 0.0).unwrap();
        let all = format!("{:?}", r.process(&s));
        hash(&mut all.bytes().map(u64::from))
    });
}
