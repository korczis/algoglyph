//! One trial of a row of [`super::variants`]: send, disturb, receive, and say what came of it beside
//! what theory expects. The same numbers for every row, so nothing outside needs to know a family.

use core::f64::consts::TAU;

use super::super::{measure, synth::add_noise, C32};
use super::analog::{Amplitude, AmplitudeDemodulator, AmplitudeDetector, AmplitudeModulator, Angle, AngleDemodulator, AngleModulator, Sidebands};
use super::cpm::{Cpm, CpmModulator, CpmSequence, FrequencyPulse, ToneBank};
use super::keying::{PulseKind, Pulsed};
use super::linear::{DifferentialPhase, Linear, LinearDemodulator, LinearModulator};
use super::map::{Constellation, Levels};
use super::metrics::Errors;
use super::navigation::{altboc, altboc_demodulate, E5, E5_GRAIN};
use super::ofdm::{Ofdm, OfdmModem};
use super::pulse::Pulse;
use super::radar::{chirp, pulse_train, strongest_echo, Fmcw, Target, LIGHT};
use super::spread::{despread, gps_ca, hop, spread, Chirps};
use super::subcarrier::{Afsk, AfskDemodulator, AfskModulator, Outer};
use super::sync::{cubic, find_word, LinearReceiver, Loops};
use super::theory::{self, Expected};
use super::variants::{Carrier, Map, Recipe};
use super::{bits, code};

/// What happens between sender and receiver.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Channel {
    /// The energy of a symbol over the noise's density, dB; for audio and radar the signal's power over
    /// the noise's in the whole band. `None` for no noise.
    pub noise_db: Option<f64>,
    /// The carrier off by so many turns a symbol.
    pub offset: f64,
    /// The receiver's clock slow by so many parts in a million.
    pub ppm: f64,
    pub seed: u64,
}

/// Why a trial is refused.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum TrialError {
    /// The row answers something else.
    Answer,
    /// Fewer than 1 symbol, or more samples than [`MAX_SAMPLES`].
    Size,
    /// This receiver is given its carrier and clock, so neither may be off.
    NotFollowed,
    /// A number of the channel, the message or the target is out of its range.
    Number,
}

/// The most samples a trial makes.
pub const MAX_SAMPLES: usize = 1 << 23;
/// The widest carrier offset, turns a symbol, and clock error.
pub const MAX_OFFSET: f64 = 0.25;
pub const MAX_PPM: f64 = 500.0;
/// The range of the noise figure, dB.
pub const NOISE_DB: (f64, f64) = (-30.0, 100.0);

impl Channel {
    pub const CLEAN: Self = Self { noise_db: None, offset: 0.0, ppm: 0.0, seed: 1 };

    fn check(&self, followed: bool) -> Result<(), TrialError> {
        let noise = self.noise_db.is_none_or(|v| (NOISE_DB.0..=NOISE_DB.1).contains(&v));
        let within = |v: f64, most: f64| (-most..=most).contains(&v);
        if !(noise && within(self.offset, MAX_OFFSET) && within(self.ppm, MAX_PPM)) {
            return Err(TrialError::Number);
        }
        if !followed && self.moved() {
            return Err(TrialError::NotFollowed);
        }
        Ok(())
    }

    fn moved(&self) -> bool {
        self.offset != 0.0 || self.ppm != 0.0
    }

    /// Noise for a symbol of `energy`, the sum of its samples' powers.
    fn disturb(&self, x: &mut [C32], energy: f64) {
        if let Some(db) = self.noise_db {
            add_noise(x, 10.0 * energy.log10() - db, self.seed);
        }
    }

    fn ratio(&self) -> f64 {
        10f64.powf(self.noise_db.unwrap_or(NOISE_DB.1) / 10.0)
    }
}

/// What became of a message of symbols.
#[derive(Clone, Debug)]
pub struct Symbols {
    pub sent: Vec<u32>,
    /// As many as were sent; when the receiver lost its hold, whatever it read, or nothing.
    pub got: Vec<u32>,
    /// Bits a symbol.
    pub bits: u32,
    /// The signal as received.
    pub signal: Vec<C32>,
    /// What the decisions were made on, where that is a point.
    pub points: Vec<C32>,
    /// The table the points belong to; empty without one.
    pub table: Vec<C32>,
    /// The symbol error rate theory has for this receiver.
    pub expected: Expected,
    /// Whether the receiver held from the word before the message to the one after it; `None` for a receiver that was given its carrier and clock.
    pub locked: Option<bool>,
}

impl Symbols {
    /// Wrong symbols; a message that did not arrive is wrong in all of them.
    pub fn errors(&self) -> Errors {
        if self.got.len() == self.sent.len() {
            Errors::between(&self.got, &self.sent)
        } else {
            let n = self.sent.len() as u64;
            Errors { wrong: n, of: n }
        }
    }

    /// Wrong bits, in the same way.
    pub fn bit_errors(&self) -> Errors {
        if self.got.len() == self.sent.len() {
            Errors::between(&bits::unpack(&self.got, self.bits), &bits::unpack(&self.sent, self.bits))
        } else {
            let n = self.sent.len() as u64 * u64::from(self.bits);
            Errors { wrong: n, of: n }
        }
    }
}

/// The pulse of the linear rows, and their samples a symbol. It is long because the orders above a
/// thousand feel what a shorter one leaves of the neighbours.
const SPAN: u32 = 40;
pub const PULSE: Pulse = Pulse::RootRaisedCosine { roll: 0.35, span: SPAN };
pub const SPS: u32 = 8;
/// Symbols sent before the message for the loops to settle on, and the known word after them.
const SETTLE: usize = 3000;
const WORD: usize = 64;
/// The hops of the FHSS row, turns a sample, a hop every so many symbols.
const HOPS: [f64; 7] = [-0.31, 0.12, 0.4, -0.05, 0.27, -0.42, -0.18];
const DWELL: usize = 4;
/// Chips a symbol of the AltBOC row.
const CHIPS: usize = 31;
/// OFDM's numbers: those of IEEE 802.11a.
const SIZE: usize = 64;
const USED: usize = 52;
/// Bits a block of the COFDM row: with its tail, 8 symbols of 52 carriers with 2 bits, at rate 1/2.
const BLOCK: usize = 8 * USED - code::TAIL;

fn labels(n: usize, m: u32, seed: u64) -> Vec<u32> {
    let mut s = seed;
    (0..n).map(|_| {
        s = s.wrapping_mul(6_364_136_223_846_793_005).wrapping_add(1_442_695_040_888_963_407);
        (s >> 40) as u32 % m
    }).collect()
}

/// The symbol error rate theory has for a row's receiver at an energy a symbol of `es` times the noise's
/// density, carrier and clock known.
pub fn expected(recipe: &Recipe, es: f64) -> Expected {
    match *recipe {
        Recipe::Linear { map, .. } => match (map, map.points()) {
            (Map::Psk(m, _), _) => Expected::Exact(theory::phases(m, es)),
            (Map::Qam(m), _) if m.ilog2() % 2 == 0 => Expected::Exact(theory::square(m, es)),
            (Map::Ask(m, _), Ok(table)) => Expected::Exact(theory::levels(m, table.least_distance(), es)),
            (_, Ok(table)) => Expected::AtMost(theory::union(&table, es)),
            (_, Err(_)) => Expected::Unknown("there is no such table"),
        },
        Recipe::Steps { m, .. } => Expected::Exact(theory::phase_steps(m, es)),
        Recipe::Tones { m, p, q, .. } if p % q == 0 => Expected::Exact(theory::orthogonal(m, es)),
        Recipe::Tones { p: 1, q: 2, pulse: FrequencyPulse::Rect, .. } => Expected::Near(2.0 * theory::q((2.0 * es).sqrt())),
        Recipe::Tones { .. } => Expected::Unknown("the rate follows from the distances between phase paths, not from a closed form"),
        Recipe::Pulse { kind, m } => {
            match kind {
                PulseKind::Amplitude => Expected::Exact(theory::levels(m, f64::from(m - 1).recip(), es)),
                PulseKind::Width { .. } | PulseKind::Position { .. } => Expected::AtMost(pulses(kind, m, es)),
            }
        }
        Recipe::Carriers { .. } => Expected::Exact(theory::square(16, es)),
        Recipe::CodedCarriers => Expected::Unknown("the code's rate is known by simulation and by bounds of its distances, not in closed form"),
        Recipe::Code | Recipe::Subcarrier(_) => Expected::Exact(theory::phases(2, es)),
        Recipe::Hops => Expected::Exact(theory::orthogonal(4, es)),
        Recipe::Chirps { factor } => Expected::Exact(theory::orthogonal(1 << factor, es)),
        Recipe::AltBoc => Expected::Unknown("the products that keep the envelope constant take a share of the power that depends on the codes"),
        Recipe::Audio(_) => Expected::Unknown("the outer receiver shapes the noise before the tones are read"),
        _ => Expected::Unknown("the answer is no symbol"),
    }
}

/// Pulses of `m` values, each against each other, added up. The distances are those of the samples
/// sent: an edge inside a sample gives it a share f of the pulse, which counts f^2 in the distance and
/// not f, so the widths alone would say too much and the sum would be no bound.
fn pulses(kind: PulseKind, m: u32, es: f64) -> f64 {
    let frame = samples_a_symbol(&Recipe::Pulse { kind, m });
    let values: Vec<f64> = (0..m).map(|k| f64::from(k) / f64::from(m - 1)).collect();
    let mut x = Vec::new();
    Pulsed { kind, frame: frame as u32 }.modulate(&values, &mut x).expect("a fixed row is valid");
    let sent: Vec<&[f32]> = x.chunks_exact(frame).collect();
    let mut sum = 0.0;
    for (i, a) in sent.iter().enumerate() {
        for b in &sent[..i] {
            let apart = a.iter().zip(*b).map(|(a, b)| f64::from(a - b).powi(2)).sum::<f64>() / frame as f64;
            sum += 2.0 * theory::q((apart * es / 2.0).sqrt());
        }
    }
    (sum / f64::from(m)).min(1.0)
}

/// Send `count` symbols and read them.
pub fn symbols(recipe: &Recipe, count: usize, channel: &Channel) -> Result<Symbols, TrialError> {
    // a row without symbols has 0, and is refused by the last arm below
    let m = recipe.order().max(1);
    let followed = match recipe {
        Recipe::Linear { map, offset, .. } => !offset && !matches!(map, Map::Ask(_, Levels::Unipolar)),
        Recipe::Steps { .. } => true,
        _ => false,
    };
    channel.check(followed)?;
    let each = samples_a_symbol(recipe);
    if count == 0 || count.saturating_add(SETTLE + WORD).saturating_mul(each) > MAX_SAMPLES {
        return Err(TrialError::Size);
    }
    let sent = labels(count, m, channel.seed ^ 0x5bd1_e995);
    let mut r = Symbols {
        sent, got: Vec::new(), bits: m.ilog2(), signal: Vec::new(), points: Vec::new(), table: Vec::new(),
        expected: expected(recipe, channel.ratio()), locked: None,
    };
    // the rows below are fixed and valid, as the tests of `variants` and of this file run each
    const FIXED: &str = "a fixed row is valid";
    match *recipe {
        Recipe::Linear { map, offset, turn } => {
            let spec = Linear { turn, offset, ..Linear::new(map.points().expect(FIXED), PULSE, SPS) };
            let data = r.sent.clone();
            linear(&spec, &data, channel, &mut r);
            r.got = r.points.iter().map(|&p| spec.constellation.nearest(p)).collect();
            r.table = spec.constellation.points().to_vec();
        }
        Recipe::Steps { m, turn } => {
            let mut coder = DifferentialPhase::new(m, turn);
            // one symbol more, for the first to be a step from
            let data: Vec<u32> = core::iter::once(0).chain(r.sent.iter().map(|&d| coder.encode(d))).collect();
            let spec = Linear { turn, ..Linear::new(Constellation::psk(m, 0.0).expect(FIXED), PULSE, SPS) };
            linear(&spec, &data, channel, &mut r);
            let mut reader = DifferentialPhase::new(m, 0.0);
            r.got = r.points.iter().map(|&p| reader.decide(p)).skip(1).collect();
            r.table = spec.constellation.points().to_vec();
        }
        Recipe::Tones { m, p, q, pulse } => {
            let spec = Cpm { m, p, q, pulse, sps: SPS.max(2 * m) };
            let mut tx = CpmModulator::new(spec).expect(FIXED);
            if p % q == 0 {
                tx.process(&r.sent, &mut r.signal);
                channel.disturb(&mut r.signal, each as f64);
                ToneBank::new(spec).expect(FIXED).process(&r.signal, &mut r.got);
            } else {
                let mut rx = CpmSequence::new(spec).expect(FIXED);
                let mut data = r.sent.clone();
                data.resize(count + rx.latency(), 0);
                tx.process(&data, &mut r.signal);
                channel.disturb(&mut r.signal, each as f64);
                rx.process(&r.signal, &mut r.got);
            }
        }
        Recipe::Pulse { kind, m } => {
            let spec = Pulsed { kind, frame: each as u32 };
            let values: Vec<f64> = r.sent.iter().map(|&s| f64::from(s) / f64::from(m - 1)).collect();
            let mut x = Vec::new();
            spec.modulate(&values, &mut x).expect(FIXED);
            r.signal = x.iter().map(|&v| C32::new(v, 0.0)).collect();
            channel.disturb(&mut r.signal, each as f64);
            let x: Vec<f32> = r.signal.iter().map(|v| v.re).collect();
            spec.decide(&x, m, &mut r.got).expect(FIXED);
        }
        Recipe::Carriers { prefix, spread } => {
            let table = Constellation::qam(16).expect(FIXED);
            let modem = OfdmModem::new(Ofdm { size: SIZE, carriers: USED, prefix, spread }).expect(FIXED);
            let mut data = r.sent.clone();
            data.resize(count.next_multiple_of(USED), 0);
            let points: Vec<C32> = data.iter().map(|&l| table.point(l)).collect();
            modem.modulate(&points, &mut r.signal).expect(FIXED);
            channel.disturb(&mut r.signal, SIZE as f64 / USED as f64);
            modem.demodulate(&r.signal, &mut r.points, &mut Vec::new()).expect(FIXED);
            r.points.truncate(count);
            r.got = r.points.iter().map(|&p| table.nearest(p)).collect();
            r.table = table.points().to_vec();
        }
        Recipe::CodedCarriers => {
            let table = Constellation::qam(4).expect(FIXED);
            let modem = OfdmModem::new(Ofdm { size: SIZE, carriers: USED, prefix: 16, spread: false }).expect(FIXED);
            let mut data = bits::unpack(&r.sent, 1);
            data.resize(count.next_multiple_of(BLOCK), 0);
            let points: Vec<C32> = data.chunks(BLOCK)
                .flat_map(|b| bits::pack(&code::interleave(&code::encode(b), 16), 2)).map(|l| table.point(l)).collect();
            modem.modulate(&points, &mut r.signal).expect(FIXED);
            // a point carries two coded bits, so one of the message
            channel.disturb(&mut r.signal, SIZE as f64 / USED as f64);
            modem.demodulate(&r.signal, &mut r.points, &mut Vec::new()).expect(FIXED);
            let mut soft = vec![0.0; 2 * r.points.len()];
            for (p, s) in r.points.iter().zip(soft.chunks_exact_mut(2)) {
                table.soft(*p, 1.0, s);
            }
            r.got = soft.chunks(2 * (BLOCK + code::TAIL)).flat_map(|b| code::decode(&code::deinterleave(b, 16)))
                .map(u32::from).take(count).collect();
            r.table = table.points().to_vec();
        }
        Recipe::Code => {
            let (chips, table) = (gps_ca(1).expect(FIXED), Constellation::psk(2, 0.0).expect(FIXED));
            let points: Vec<C32> = r.sent.iter().map(|&l| table.point(l)).collect();
            spread(&points, &chips, &mut r.signal);
            channel.disturb(&mut r.signal, each as f64);
            despread(&r.signal, &chips, &mut r.points);
            r.got = r.points.iter().map(|&p| table.nearest(p)).collect();
            r.table = table.points().to_vec();
        }
        Recipe::Hops => {
            let spec = Cpm { m: 4, p: 1, q: 1, pulse: FrequencyPulse::Rect, sps: each as u32 };
            CpmModulator::new(spec).expect(FIXED).process(&r.sent, &mut r.signal);
            hop(&mut r.signal, &HOPS, DWELL * each, 0, false);
            channel.disturb(&mut r.signal, each as f64);
            let mut still = r.signal.clone();
            hop(&mut still, &HOPS, DWELL * each, 0, true);
            ToneBank::new(spec).expect(FIXED).process(&still, &mut r.got);
        }
        Recipe::Chirps { factor } => {
            let css = Chirps::new(factor).expect(FIXED);
            css.modulate(&r.sent, &mut r.signal);
            channel.disturb(&mut r.signal, each as f64);
            css.demodulate(&r.signal, &mut r.got);
        }
        Recipe::Subcarrier(s) => {
            let chips: Vec<u8> = r.sent.iter().map(|&b| b as u8).collect();
            let (mut x, mut soft) = (Vec::new(), Vec::new());
            s.modulate(&chips, each, &mut x);
            r.signal = x.iter().map(|&v| C32::new(v, 0.0)).collect();
            channel.disturb(&mut r.signal, each as f64);
            let x: Vec<f32> = r.signal.iter().map(|v| v.re).collect();
            s.demodulate(&x, each, &mut soft);
            r.got = soft.iter().map(|&v| u32::from(v < 0.0)).collect();
        }
        Recipe::AltBoc => {
            // four bits a symbol, each under a code of its own
            let codes: Vec<Vec<u8>> = (1..=4).filter_map(gps_ca).collect();
            let chip = |i: usize, bits: u32| -> E5 { core::array::from_fn(|k| codes[k][i % 1023] ^ (bits >> (3 - k) & 1) as u8) };
            let chips: Vec<E5> = (0..count * CHIPS).map(|i| chip(i, r.sent[i / CHIPS])).collect();
            altboc(&chips, E5_GRAIN, &mut r.signal);
            channel.disturb(&mut r.signal, each as f64);
            let mut soft = Vec::new();
            altboc_demodulate(&r.signal, E5_GRAIN, &mut soft);
            r.got = soft.chunks_exact(CHIPS).enumerate().map(|(n, part)| {
                (0..4).fold(0, |label, k| {
                    let sum: f32 = part.iter().enumerate()
                        .map(|(i, s)| s[k] * (1.0 - 2.0 * f32::from(codes[k][(n * CHIPS + i) % 1023]))).sum();
                    label << 1 | u32::from(sum < 0.0)
                })
            }).collect();
        }
        Recipe::Audio(carrier) => {
            let rate = 1200.0 * each as f64;
            let amplitude = |sidebands, carrier| Outer::Amplitude(Amplitude { sidebands, carrier, edge: 300.0, rate });
            let spec = Afsk::bell_202(each as u32, match carrier {
                Carrier::Fm => Outer::Angle(Angle::Frequency { deviation: 3000.0, rate }),
                Carrier::Am => amplitude(Sidebands::Both, 1.0),
                Carrier::Usb => amplitude(Sidebands::Upper, 0.0),
            });
            let (mut tx, mut rx) = (AfskModulator::new(spec).expect(FIXED), AfskDemodulator::new(spec).expect(FIXED));
            let mut data = r.sent.clone();
            data.resize(count + rx.latency() + (2 * tx.delay()).div_ceil(each), 0);
            tx.process(&data, &mut r.signal);
            let power = r.signal.iter().map(|v| f64::from(v.norm_sqr())).sum::<f64>() / r.signal.len() as f64;
            channel.disturb(&mut r.signal, power * each as f64);
            rx.process(&r.signal, &mut r.got);
            r.got.truncate(count);
        }
        _ => return Err(TrialError::Answer),
    }
    Ok(r)
}

/// Samples a symbol of a row takes on the air.
pub fn samples_a_symbol(recipe: &Recipe) -> usize {
    match *recipe {
        Recipe::Linear { .. } | Recipe::Steps { .. } => SPS as usize,
        Recipe::Tones { m, .. } => SPS.max(2 * m) as usize,
        Recipe::Pulse { .. } => 64,
        // rounded up: a part of a symbol of carriers
        Recipe::Carriers { .. } | Recipe::CodedCarriers => 2,
        Recipe::Code => 1023,
        Recipe::Hops => 16,
        Recipe::Chirps { factor } => 1 << factor,
        Recipe::Subcarrier(s) => s.grain(),
        Recipe::AltBoc => CHIPS * E5_GRAIN,
        Recipe::Audio(_) => 40,
        Recipe::Amplitude { .. } | Recipe::Phase { .. } | Recipe::Frequency { .. } | Recipe::Fmcw | Recipe::Pulses { .. } => 1,
    }
}

/// Points through a linear signal: with nothing off, by a receiver that is given carrier and clock; else
/// by one that finds them on symbols sent before.
fn linear(spec: &Linear, data: &[u32], channel: &Channel, r: &mut Symbols) {
    const FIXED: &str = "a fixed row is valid";
    let sps = f64::from(spec.sps);
    if !channel.moved() {
        let mut rx = LinearDemodulator::new(spec).expect(FIXED);
        let mut all = data.to_vec();
        all.resize(data.len() + rx.latency(), 0);
        LinearModulator::new(spec.clone()).expect(FIXED).process(&all, &mut r.signal);
        channel.disturb(&mut r.signal, sps);
        rx.process(&r.signal, &mut r.points);
        return;
    }
    let m = spec.constellation.points().len() as u32;
    let mut all = labels(SETTLE + WORD, m, !channel.seed);
    let word: Vec<C32> = all[SETTLE..].iter().map(|&l| spec.constellation.point(l)).collect();
    all.extend_from_slice(data);
    // the word again, to see that nothing slipped on the way
    all.extend_from_within(SETTLE..SETTLE + WORD);
    // both filters' delay, the slip of the clock over the message, and some more
    all.resize(all.len() + 2 * SPAN as usize + (all.len() as f64 * MAX_PPM * 1e-6) as usize, 0);
    let fine = Linear { sps: spec.sps * 4, ..spec.clone() };
    let mut x = Vec::new();
    LinearModulator::new(fine).expect(FIXED).process(&all, &mut x);
    // read between the finer samples, a third of a sample late
    let step = 4.0 * (1.0 + channel.ppm * 1e-6);
    r.signal = (0u32..).map(|i| 1.0 + 4.0 / 3.0 + step * f64::from(i)).take_while(|t| t + 3.0 < x.len() as f64)
        .enumerate().map(|(i, t)| {
            let v = cubic(&x[t as usize - 1..t as usize + 3], t.fract() as f32);
            let (s, c) = (TAU * (0.2 + channel.offset * i as f64 / sps)).sin_cos();
            v * C32::new(c as f32, s as f32)
        }).collect();
    channel.disturb(&mut r.signal, sps);
    let mut rx = LinearReceiver::new(spec, Loops::default()).expect("a followed row is one the loops take");
    let mut points = Vec::new();
    rx.process(&r.signal, &mut points);
    // around where it must come
    let from = SETTLE - 200;
    let found = points.get(from..SETTLE + WORD + 200).and_then(|near| find_word(near, &word, 0.7));
    let (at, turn) = found.unwrap_or((SETTLE - from, C32::new(1.0, 0.0)));
    let mut read = points.into_iter().skip(from + at + WORD).map(|p| p * turn);
    r.points = read.by_ref().take(data.len()).collect();
    let again = read.zip(&word).filter(|(p, w)| spec.constellation.point(spec.constellation.nearest(*p)) == **w).count();
    r.locked = Some(4 * again >= 3 * WORD);
}

/// What became of a tone, or of two.
#[derive(Clone, Debug)]
pub struct Audio {
    pub signal: Vec<C32>,
    pub rate: f64,
    /// The tone sent, Hz, and what was heard.
    pub tone: f64,
    pub audio: Vec<f32>,
    /// The tone over all else from 20 Hz to [`HEARD`], dB.
    pub sinad_db: f64,
    /// ISB's other sideband: its tone, sound and measure.
    pub lower: Option<(f64, Vec<f32>, f64)>,
}

/// What is heard, Hz: an analogue trial measures up to here, as a receiver's audio filter would.
pub const HEARD: f64 = 6000.0;
/// Samples until the filters have settled: what is measured starts here.
pub const SETTLED: usize = 4096;
/// The tones an analogue trial takes, Hz.
pub const TONE: (f64, f64) = (400.0, 5000.0);

/// Send a tone of `tone` Hz and hear it; ISB sends one of 0.7 times that below its carrier.
pub fn audio(recipe: &Recipe, tone: f64, channel: &Channel) -> Result<Audio, TrialError> {
    enum Way {
        Angle(Angle),
        Amplitude(Amplitude),
    }
    let (way, rate) = match *recipe {
        Recipe::Amplitude { sidebands, carrier, edge } => (Way::Amplitude(Amplitude { sidebands, carrier, edge, rate: 48_000.0 }), 48_000.0),
        Recipe::Phase { deviation } => (Way::Angle(Angle::Phase { deviation }), 48_000.0),
        Recipe::Frequency { deviation, rate } => (Way::Angle(Angle::Frequency { deviation, rate }), rate),
        _ => return Err(TrialError::Answer),
    };
    channel.check(false)?;
    if !(TONE.0..=TONE.1).contains(&tone) {
        return Err(TrialError::Number);
    }
    const FIXED: &str = "a fixed row is valid";
    // what is measured, and what the filters and loops need before
    let (measured, settle) = (1usize << 15, SETTLED);
    let sine = |f: f64| -> Vec<f32> {
        (0..measured + 2 * settle).map(|i| (0.8 * (TAU * f * i as f64 / rate).sin()) as f32).collect()
    };
    let (mut signal, mut heard, mut lower) = (Vec::new(), Vec::new(), Vec::new());
    let noise = |x: &mut [C32]| {
        let power = x.iter().map(|v| f64::from(v.norm_sqr())).sum::<f64>() / x.len() as f64;
        channel.disturb(x, power);
    };
    let below = if tone * 0.7 < 400.0 { tone * 1.7 } else { tone * 0.7 };
    match way {
        Way::Angle(spec) => {
            AngleModulator::new(spec).expect(FIXED).process(&sine(tone), &mut signal);
            noise(&mut signal);
            AngleDemodulator::new(spec).expect(FIXED).process(&signal, &mut heard);
        }
        Way::Amplitude(spec) => {
            let by = match spec.sidebands {
                Sidebands::Both if spec.carrier >= 1.0 => AmplitudeDetector::Envelope,
                Sidebands::Both => AmplitudeDetector::Product,
                _ => AmplitudeDetector::Sideband,
            };
            let two = if spec.sidebands == Sidebands::Independent { sine(below) } else { Vec::new() };
            AmplitudeModulator::new(spec).expect(FIXED).process(&sine(tone), &two, &mut signal);
            noise(&mut signal);
            AmplitudeDemodulator::new(spec, by).expect(FIXED).process(&signal, &mut heard, &mut lower);
        }
    }
    let measure = |x: &[f32], f: f64| {
        let band = (20.0, HEARD);
        measure::sinad(&x[settle..settle + measured], rate, &[f], f, band, 10.0 * rate / measured as f64).sinad_db
    };
    let sinad_db = measure(&heard, tone);
    let lower = (!lower.is_empty()).then(|| {
        let db = measure(&lower, below);
        (below, lower, db)
    });
    Ok(Audio { signal, rate, tone, audio: heard, sinad_db, lower })
}

/// What a radar saw, beside what was there.
#[derive(Clone, Debug)]
pub struct Echoes {
    pub signal: Vec<C32>,
    pub rate: f64,
    pub there: Target,
    /// `None` when nothing stood out of the noise. A pulse tells no speed: that is then 0.
    pub seen: Option<Target>,
    /// Two targets nearer to each other than this are one, m.
    pub metres_apart: f64,
    /// Beyond this a target shows at another distance, m.
    pub farthest: f64,
    /// The same for speeds, m/s; `None` for a waveform that tells none.
    pub speed_apart: Option<f64>,
    pub fastest: Option<f64>,
}

/// The radar of the FMCW row: a car's.
pub const FMCW: Fmcw = Fmcw { carrier: 77e9, band: 300e6, rate: 10e6, samples: 512, chirps: 128 };
/// The pulse rows: a chirp of this many samples and band over the rate, every so many samples.
const PULSE_RATE: f64 = 100e6;
const PULSE_SAMPLES: usize = 512;
const PULSE_BAND: f64 = 0.4;
const EVERY: usize = 4096;
/// What must stand over the noise, dB.
const STANDS_OUT: f64 = 16.0;

/// The farthest and the fastest target a trial takes, m and m/s.
pub const MOST_METRES: f64 = 1e5;
pub const MOST_SPEED: f64 = 1000.0;

/// Look at one target. The noise is `noise_db` under the echo in each sample.
pub fn echoes(recipe: &Recipe, there: Target, channel: &Channel) -> Result<Echoes, TrialError> {
    if recipe.answer() != super::variants::Answer::Estimate {
        return Err(TrialError::Answer);
    }
    channel.check(false)?;
    if !(there.metres >= 0.0 && there.metres <= MOST_METRES && there.speed.abs() <= MOST_SPEED) {
        return Err(TrialError::Number);
    }
    let Recipe::Pulses { count } = *recipe else {
        let mut signal = FMCW.beat(there);
        channel.disturb(&mut signal, 1.0);
        let seen = FMCW.strongest(&signal, STANDS_OUT);
        return Ok(Echoes {
            rate: FMCW.rate, there, seen, signal, metres_apart: FMCW.metres_apart(), farthest: FMCW.farthest(),
            speed_apart: Some(FMCW.speed_apart()), fastest: Some(FMCW.speed_apart() * FMCW.chirps as f64 / 2.0),
        });
    };
    let pulse = chirp(PULSE_SAMPLES, PULSE_BAND);
    let train = pulse_train(&pulse, EVERY, count).unwrap_or_default();
    // the whole train comes back, late; what comes after the next pulse was sent looks near
    let late = (2.0 * there.metres / LIGHT * PULSE_RATE) % EVERY as f64;
    let mut signal = vec![C32::default(); (count + 1) * EVERY + PULSE_SAMPLES];
    let (whole, part) = (late as usize, late.fract() as f32);
    for (i, w) in train.windows(4).enumerate() {
        signal[whole + i + 2] = cubic(w, 1.0 - part);
    }
    channel.disturb(&mut signal, 1.0);
    let metres = |samples: f64| samples / PULSE_RATE * LIGHT / 2.0;
    let sent = &train[..train.len() - (EVERY - PULSE_SAMPLES)];
    let seen = strongest_echo(&signal[..EVERY + sent.len()], sent, STANDS_OUT).map(|e| Target { metres: metres(e.delay), speed: 0.0 });
    Ok(Echoes {
        signal, rate: PULSE_RATE, there, seen, metres_apart: metres(1.0 / PULSE_BAND), farthest: metres(EVERY as f64),
        speed_apart: None, fastest: None,
    })
}

#[cfg(test)]
mod tests {
    use super::super::variants::{find, Answer, VARIANTS};
    use super::*;

    fn rows(answer: Answer) -> impl Iterator<Item = &'static super::super::variants::Variant> {
        VARIANTS.iter().filter(move |v| v.recipe.answer() == answer)
    }

    fn recipe(id: &str) -> Recipe {
        find(id).unwrap().recipe
    }

    #[test]
    fn every_row_of_symbols_comes_back_without_noise() {
        for v in rows(Answer::Symbols) {
            for count in [1, 700] {
                let r = symbols(&v.recipe, count, &Channel::CLEAN).unwrap();
                assert_eq!(r.got, r.sent, "{}", v.id);
                assert_eq!((r.errors().wrong, r.bit_errors().wrong, r.locked), (0, 0, None));
                assert_eq!(1 << r.bits, v.recipe.order(), "{}", v.id);
                assert!(r.points.is_empty() == r.table.is_empty() && !r.signal.is_empty(), "{}", v.id);
            }
        }
    }

    /// Each row at the noise where theory has about 2 errors in 100: the measured rate lies within four
    /// standard errors of an exact rate, and not above a bound.
    #[test]
    fn every_row_errs_as_theory_says() {
        for v in rows(Answer::Symbols) {
            let value = |db: f64| match expected(&v.recipe, 10f64.powf(db / 10.0)) {
                Expected::Exact(p) | Expected::Near(p) | Expected::AtMost(p) => Some(p),
                Expected::Unknown(why) => { assert!(!why.is_empty()); None }
            };
            let (mut low, mut high) = (0.0, 64.0);
            while high - low > 1.0 {
                let middle: f64 = (low + high) / 2.0;
                if value(middle).is_some_and(|p| p > 0.02) { low = middle } else { high = middle }
            }
            // FM needs its signal over the noise in each sample, or it hears clicks
            let bare = if matches!(v.recipe, Recipe::Audio(_)) { 20.0 } else { 9.0 };
            let db = if value(high).is_none() { bare } else { high };
            let count = (400_000 / samples_a_symbol(&v.recipe)).clamp(6000, 40_000).min(MAX_SAMPLES / samples_a_symbol(&v.recipe) - SETTLE - WORD);
            let r = symbols(&v.recipe, count, &Channel { noise_db: Some(db), seed: 77, ..Channel::CLEAN }).unwrap();
            let (e, (lo, hi)) = (r.errors(), r.errors().interval(4.0));
            let what = format!("{} at {db} dB: {e:?} against {:?}", v.id, r.expected);
            match r.expected {
                Expected::Exact(p) => assert!(lo <= p && p <= hi, "{what}"),
                Expected::Near(p) => assert!(lo <= 1.2 * p && 0.8 * p <= hi, "{what}"),
                Expected::AtMost(p) => assert!(lo <= p && hi > p / 3.0, "{what}"),
                Expected::Unknown(_) => assert!(e.rate() < 0.2, "{what}"),
            }
            assert!(r.bit_errors().rate() <= e.rate() + 1e-12, "{what}");
        }
    }

    /// A bound by the widths of the pulses alone said 1.65 % for PWM at 16 dB, where 1.74 % are wrong:
    /// few enough of 2000 symbols to pass for chance, not of these 360,000.
    #[test]
    fn the_bounds_of_pulses_are_bounds() {
        for id in ["pwm", "ppm"] {
            let (recipe, db) = (recipe(id), 16.0);
            let Expected::AtMost(bound) = expected(&recipe, 10f64.powf(db / 10.0)) else { panic!("{id} has a bound") };
            let mut e = Errors::default();
            for seed in 1..=3 {
                let r = symbols(&recipe, 120_000, &Channel { noise_db: Some(db), seed, ..Channel::CLEAN }).unwrap().errors();
                e = Errors { wrong: e.wrong + r.wrong, of: e.of + r.of };
            }
            let (lo, hi) = e.interval(2.0);
            assert!(lo <= bound && bound < 1.1 * hi, "{id}: {e:?}, {lo} to {hi}, against {bound}");
            // no noise tells nothing apart, and a share is at most 1
            assert_eq!(expected(&recipe, 0.0), Expected::AtMost(1.0));
        }
    }

    #[test]
    fn the_receivers_that_follow_do_and_the_others_refuse() {
        let off = Channel { noise_db: Some(38.0), offset: 0.0005, ppm: 40.0, seed: 5 };
        let mut followed = 0;
        for v in rows(Answer::Symbols).filter(|v| v.recipe.order() <= 64) {
            match symbols(&v.recipe, 3000, &off) {
                Ok(r) => {
                    followed += 1;
                    assert_eq!(r.locked, Some(true), "{}", v.id);
                    assert_eq!(r.got.len(), r.sent.len(), "{}", v.id);
                    assert!(r.errors().rate() < 1e-3, "{}: {:?}", v.id, r.errors());
                }
                Err(e) => assert_eq!(e, TrialError::NotFollowed, "{}", v.id),
            }
        }
        assert!(followed > 20, "{followed}");
        // farther than the loop reaches: no claim of a lock
        let r = symbols(&recipe("qam-16"), 3000, &Channel { offset: 0.2, ..off }).unwrap();
        assert_eq!(r.locked, Some(false));
        assert!(r.errors().rate() > 0.5);
        // the word before is found, the noise too strong for sixty-four phases: the word after says so
        let weak = Channel { noise_db: Some(14.0), offset: 0.001, ..off };
        let r64 = symbols(&recipe("psk-64"), 3000, &weak).unwrap();
        assert_eq!(r64.locked, Some(false));
        assert!(r64.errors().rate() > 0.25);
        // the same signal carries two phases without a mistake
        let r2 = symbols(&recipe("bpsk"), 3000, &weak).unwrap();
        assert_eq!((r2.locked, r2.errors().wrong), (Some(true), 0));
        // nothing came: all of it is wrong
        let none = Symbols { got: Vec::new(), ..r };
        assert_eq!((none.errors().wrong, none.bit_errors().wrong), (3000, 12_000));
    }

    #[test]
    fn every_tone_is_heard_and_noise_costs_what_it_must() {
        for v in rows(Answer::Audio) {
            for tone in [450.0, 1000.0, 4000.0] {
                let r = audio(&v.recipe, tone, &Channel::CLEAN).unwrap();
                assert!(r.sinad_db > 40.0, "{} at {tone}: {}", v.id, r.sinad_db);
                assert_eq!(r.lower.is_some(), v.id == "isb");
                if let Some((f, _, db)) = r.lower {
                    assert!(f != tone && db > 40.0, "{db}");
                }
            }
            let noisy = audio(&v.recipe, 1000.0, &Channel { noise_db: Some(20.0), ..Channel::CLEAN }).unwrap();
            assert!(noisy.sinad_db > 8.0 && noisy.sinad_db < 60.0, "{}: {}", v.id, noisy.sinad_db);
        }
    }

    #[test]
    fn every_radar_finds_its_target_and_nothing_in_noise() {
        for v in rows(Answer::Estimate) {
            for metres in [0.0, 37.3, 201.0] {
                let there = Target { metres, speed: 9.0 };
                let r = echoes(&v.recipe, there, &Channel { noise_db: Some(-3.0), ..Channel::CLEAN }).unwrap();
                let seen = r.seen.unwrap_or_else(|| panic!("{} saw nothing at {metres}", v.id));
                assert!((seen.metres - metres).abs() < 0.5 * r.metres_apart && metres < r.farthest, "{}: {seen:?}", v.id);
                if let (Some(apart), Some(most)) = (r.speed_apart, r.fastest) {
                    assert!((seen.speed - 9.0).abs() < 0.5 * apart && most > 9.0, "{seen:?}");
                }
            }
            let lost = echoes(&v.recipe, Target { metres: 100.0, speed: 0.0 }, &Channel { noise_db: Some(-30.0), ..Channel::CLEAN }).unwrap();
            if v.id == "chirp" {
                assert_eq!(lost.seen, None);
            }
        }
        // beyond what it can tell, a target looks near
        let far = echoes(&recipe("pulse-train"), Target { metres: 7000.0, speed: 0.0 }, &Channel::CLEAN).unwrap();
        assert!((far.seen.unwrap().metres - (7000.0 - far.farthest)).abs() < far.metres_apart);
    }

    #[test]
    fn refusals() {
        let (qpsk, am, fmcw) = (recipe("qpsk"), recipe("am"), recipe("fmcw"));
        let there = Target { metres: 1.0, speed: 0.0 };
        let clean = Channel::CLEAN;
        assert_eq!(symbols(&am, 1, &clean).err(), Some(TrialError::Answer));
        assert_eq!(audio(&qpsk, 1000.0, &clean).err(), Some(TrialError::Answer));
        assert_eq!(echoes(&am, there, &clean).err(), Some(TrialError::Answer));
        for n in [0, MAX_SAMPLES, usize::MAX] {
            assert_eq!(symbols(&qpsk, n, &clean).err(), Some(TrialError::Size));
        }
        for bad in [
            Channel { noise_db: Some(f64::NAN), ..clean }, Channel { noise_db: Some(101.0), ..clean },
            Channel { offset: 0.3, ..clean }, Channel { ppm: f64::INFINITY, ..clean },
        ] {
            assert_eq!(symbols(&qpsk, 1, &bad).err(), Some(TrialError::Number));
        }
        for tone in [399.0, f64::NAN] {
            assert_eq!(audio(&am, tone, &clean).err(), Some(TrialError::Number));
        }
        assert_eq!(audio(&am, 1000.0, &Channel { ppm: 1.0, ..clean }).err(), Some(TrialError::NotFollowed));
        assert_eq!(echoes(&fmcw, Target { metres: f64::NAN, ..there }, &clean).err(), Some(TrialError::Number));
        assert!(matches!(expected(&am, 1.0), Expected::Unknown(_)));
        let none = Recipe::Linear { map: Map::Apsk(16, "none"), offset: false, turn: 0.0 };
        assert!(matches!(expected(&none, 1.0), Expected::Unknown(_)));
        assert!([am, fmcw].iter().all(|r| samples_a_symbol(r) == 1));
    }
}
