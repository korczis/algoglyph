//! Test signals with known parts, so a receiver's output can be judged against them: tones,
//! broadcast pre-emphasis, the FM stereo multiplex, frequency modulation, noise, int8 quantising,
//! and [`Transmitter`], a station that streams its IQ block by block for as long as it is asked.

use super::rds::{group_0a, group_2a, group_bits};
use super::C32;

const TAU: f64 = 2.0 * core::f64::consts::PI;

/// The broadcaster's pre-emphasis at `rate`: the exact inverse of [`super::fm::Deemphasis`]
/// with the same time constant `tau` (seconds).
pub fn preemphasis(x: &mut [f64], rate: f64, tau: f64) {
    let a = (-1.0 / (rate * tau)).exp();
    let mut prev = 0.0;
    for v in x.iter_mut() {
        let cur = *v;
        *v = (cur - a * prev) / (1.0 - a);
        prev = cur;
    }
}

/// A sum of sines at `freqs` (each phase-shifted by its index), `level` each, `n` samples.
pub fn tones(freqs: &[f64], level: f64, rate: f64, n: usize) -> Vec<f64> {
    (0..n)
        .map(|i| {
            let t = i as f64 / rate;
            freqs
                .iter()
                .enumerate()
                .map(|(k, f)| level * (TAU * f * t + k as f64).sin())
                .sum()
        })
        .collect()
}

/// A stereo FM multiplex at `rate` from left and right tones (pre-emphasised with `tau`):
/// (L+R) + a 19 kHz pilot at 9 % + (L-R) on a 38 kHz suppressed carrier, scaled to at most 1
/// (full deviation). Without `stereo`, only L+R.
pub fn multiplex(
    left: &[f64],
    right: &[f64],
    rate: f64,
    seconds: f64,
    tau: f64,
    stereo: bool,
) -> Vec<f64> {
    let n = (seconds * rate) as usize;
    let mut l = tones(left, 0.08, rate, n);
    let mut r = tones(right, 0.08, rate, n);
    preemphasis(&mut l, rate, tau);
    preemphasis(&mut r, rate, tau);
    let mut m: Vec<f64> = (0..n)
        .map(|i| {
            let t = i as f64 / rate;
            let mut v = 0.45 * (l[i] + r[i]);
            if stereo {
                v += 0.09 * (TAU * 19_000.0 * t).sin()
                    + 0.45 * (l[i] - r[i]) * (TAU * 38_000.0 * t).sin();
            }
            v
        })
        .collect();
    let peak = m.iter().fold(1.0f64, |a, v| a.max(v.abs()));
    m.iter_mut().for_each(|v| *v /= peak);
    m
}

/// An RDS subcarrier for a multiplex whose pilot is `sin(2 pi 19 kHz t)`: `bits` (repeated)
/// differentially coded, each sent biphase (shaped) over 16 pilot cycles, as BPSK on `sin(3 t)` at
/// `level` (a fraction of full deviation; stations use 2-5 %).
pub fn rds(bits: &[u8], rate: f64, n: usize, level: f64) -> Vec<f64> {
    let (mut k_last, mut e) = (u64::MAX, 0u8);
    (0..n)
        .map(|i| {
            let c = 19_000.0 * i as f64 / rate;
            let pos = c / 16.0;
            let k = pos.floor() as u64;
            if k != k_last {
                e ^= bits[(k % bits.len() as u64) as usize];
                k_last = k;
            }
            // biphase, shaped: one period of a sine per bit (positive half first for a 1), so
            // the spectrum stays within a few kHz of 57 kHz as a station's shaping filter keeps it
            let chip = if e == 1 { 1.0 } else { -1.0 } * (TAU * pos.fract()).sin();
            level * chip * (TAU * 3.0 * c).sin()
        })
        .collect()
}

/// Frequency-modulate `mpx` (at most 1) onto a carrier `offset` Hz from the centre, with
/// `deviation` Hz at full scale and an amplitude of `level_db` dBFS: complex baseband at `rate`.
pub fn fm(mpx: &[f64], rate: f64, offset: f64, deviation: f64, level_db: f64) -> Vec<C32> {
    let amp = 10f64.powf(level_db / 20.0);
    let mut phase = 0.0f64;
    mpx.iter()
        .map(|&m| {
            phase = (phase + TAU * (offset + deviation * m) / rate) % TAU;
            C32::new((amp * phase.cos()) as f32, (amp * phase.sin()) as f32)
        })
        .collect()
}

/// Amplitude-modulate `audio` (at most 1) onto a carrier `offset` Hz from the centre with
/// modulation index `depth`, the carrier at `level_db` dBFS: complex baseband at `rate`.
pub fn am(audio: &[f64], rate: f64, offset: f64, depth: f64, level_db: f64) -> Vec<C32> {
    let amp = 10f64.powf(level_db / 20.0);
    audio
        .iter()
        .enumerate()
        .map(|(i, &a)| {
            let ph = TAU * offset * i as f64 / rate;
            let e = amp * (1.0 + depth * a);
            C32::new((e * ph.cos()) as f32, (e * ph.sin()) as f32)
        })
        .collect()
}

/// Add complex Gaussian noise of total power `level_db` dBFS, from a seeded generator.
pub fn add_noise(x: &mut [C32], level_db: f64, seed: u64) {
    add_noise_from(x, level_db, seed);
}

/// As [`add_noise`]; the generator's state afterwards, from which the noise goes on.
fn add_noise_from(x: &mut [C32], level_db: f64, seed: u64) -> u64 {
    let sigma = 10f64.powf(level_db / 20.0) / 2f64.sqrt();
    let mut s = seed.max(1);
    let mut uniform = || {
        s ^= s << 13;
        s ^= s >> 7;
        s ^= s << 17;
        ((s >> 11) as f64 + 0.5) / (1u64 << 53) as f64
    };
    for v in x.iter_mut() {
        let (u1, u2) = (uniform(), uniform());
        let r = sigma * (-2.0 * u1.ln()).sqrt();
        v.re += (r * (TAU * u2).cos()) as f32;
        v.im += (r * (TAU * u2).sin()) as f32;
    }
    s
}

/// Round to the 8-bit grid of an SDR's ADC (full scale 1), as the device would deliver it.
pub fn quantise_int8(x: &mut [C32]) {
    let q = |v: f32| (v * 127.0).round().clamp(-128.0, 127.0) / 127.0;
    for v in x.iter_mut() {
        *v = C32::new(q(v.re), q(v.im));
    }
}

/// How a [`Transmitter`] puts its tone on the carrier.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Modulation {
    /// Broadcast FM: the tone at `deviation` Hz, and, when asked, the stereo pilot, L-R and RDS.
    Wfm,
    /// Narrowband FM: the tone at `deviation` Hz.
    Nfm,
    /// AM: the tone at modulation depth `deviation` (0..1).
    Am,
}

/// The stereo pilot's deviation, a fraction of [`super::fm::WFM_DEVIATION`] (9 %, as stations send).
pub const PILOT_LEVEL: f64 = 0.09;
/// RDS's deviation, a fraction of full deviation (stations use 2-5 %).
pub const RDS_LEVEL: f64 = 0.04;

/// The RDS bit stream of a station: its name (group 0A, four segments) interleaved with its
/// RadioText (group 2A, as many segments as the text needs, ended by a carriage return), sent
/// round and round.
pub fn rds_bits(pi: u16, pty: u8, ps: &str, rt: &str) -> Vec<u8> {
    let mut name = [b' '; 8];
    for (d, b) in name.iter_mut().zip(ps.bytes()) {
        *d = b;
    }
    let mut text = [b' '; 64];
    let used = rt.len().min(63);
    text[..used].copy_from_slice(&rt.as_bytes()[..used]);
    text[used] = b'\r';
    let segments = (used + 1).div_ceil(4);
    let rounds = segments.max(4);
    let mut bits = Vec::with_capacity(rounds * 2 * 104);
    for i in 0..rounds {
        bits.extend(group_bits(group_0a(pi, pty, &name, i % 4), false));
        if rt.is_empty() {
            continue;
        }
        bits.extend(group_bits(
            group_2a(pi, pty, &text, i % segments, false),
            false,
        ));
    }
    bits
}

/// A station on the air, as IQ: one tone (two in stereo) on a carrier `offset` Hz from the
/// centre at `level_db` dBFS, plus the noise of the band. It keeps its phase, its pilot and its
/// RDS bit clock between calls, so a stream cut into blocks of any size is the same stream: a
/// receiver can listen to it for as long as it runs, which a block of [`fm`] cannot give.
#[derive(Clone, Debug)]
pub struct Transmitter {
    rate: f64,
    modulation: Modulation,
    offset: f64,
    amp: f64,
    deviation: f64,
    tone: [f64; 2],
    stereo: bool,
    rds: Vec<u8>,
    noise: f64,
    seed: u64,
    t: [f64; 2],
    pilot: f64,
    phase: f64,
    bit: u64,
    level: u8,
    emph: f64,
    pre: [f64; 2],
}

/// The broadcast pre-emphasis a WFM [`Transmitter`] applies unless told otherwise (Europe's 50 us).
pub const PREEMPHASIS_TAU: f64 = 50e-6;

impl Transmitter {
    /// A station at `rate`: `tone_hz` modulated by `modulation`, at `deviation` Hz (FM) or depth
    /// (AM), mono, without RDS and without noise until asked.
    pub fn new(
        rate: f64,
        modulation: Modulation,
        offset: f64,
        level_db: f64,
        tone_hz: f64,
        deviation: f64,
    ) -> Self {
        Self {
            rate,
            modulation,
            offset,
            amp: 10f64.powf(level_db / 20.0),
            deviation,
            tone: [tone_hz, tone_hz],
            stereo: false,
            rds: Vec::new(),
            noise: 0.0,
            seed: 1,
            t: [0.0, 1.0 / TAU],
            pilot: 0.0,
            phase: 0.0,
            bit: u64::MAX,
            level: 0,
            emph: 0.0,
            pre: [0.0; 2],
        }
        .with_preemphasis(if modulation == Modulation::Wfm {
            PREEMPHASIS_TAU
        } else {
            0.0
        })
    }

    fn with_preemphasis(mut self, tau: f64) -> Self {
        self.set_preemphasis(tau);
        self
    }

    /// Pre-emphasis with time constant `tau` seconds (0 turns it off), the exact inverse of the
    /// receiver's de-emphasis as [`preemphasis`] is: a WFM station sends 50 us unless told.
    pub fn set_preemphasis(&mut self, tau: f64) {
        self.emph = if tau > 0.0 {
            (-1.0 / (self.rate * tau)).exp()
        } else {
            0.0
        };
    }

    /// Broadcast FM in stereo: the pilot, `right_hz` in the right channel, L-R on 38 kHz. A
    /// `right_hz` of 0 leaves the right channel silent: the left-only tone of a stereo test.
    pub fn stereo(mut self, right_hz: f64) -> Self {
        self.set_stereo(right_hz);
        self
    }

    /// As [`Transmitter::stereo`], in place.
    pub fn set_stereo(&mut self, right_hz: f64) {
        self.stereo = true;
        self.tone[1] = right_hz;
    }

    /// Broadcast FM with RDS: `bits` (see [`rds_bits`]) sent round and round, biphase BPSK on
    /// 57 kHz, locked to the pilot's phase as the standard asks.
    pub fn rds(mut self, bits: Vec<u8>) -> Self {
        self.set_rds(bits);
        self
    }

    /// As [`Transmitter::rds`], in place.
    pub fn set_rds(&mut self, bits: Vec<u8>) {
        self.rds = bits;
    }

    /// Complex Gaussian noise of total power `level_db` dBFS from the seeded generator `seed`.
    pub fn noise(mut self, level_db: f64, seed: u64) -> Self {
        self.set_noise(level_db, seed);
        self
    }

    /// As [`Transmitter::noise`], in place.
    pub fn set_noise(&mut self, level_db: f64, seed: u64) {
        self.noise = 10f64.powf(level_db / 20.0) / 2f64.sqrt();
        self.seed = seed.max(1);
    }

    fn uniform(&mut self) -> f64 {
        let s = &mut self.seed;
        *s ^= *s << 13;
        *s ^= *s >> 7;
        *s ^= *s << 17;
        ((*s >> 11) as f64 + 0.5) / (1u64 << 53) as f64
    }

    /// How much the pre-emphasis lifts the louder of the two tones (1 without it).
    fn emphasis_gain(&self) -> f64 {
        if self.emph == 0.0 {
            return 1.0;
        }
        let a = self.emph;
        let tones = if self.stereo { 2 } else { 1 };
        self.tone[..tones]
            .iter()
            .map(|f| {
                let w = TAU * f / self.rate;
                ((1.0 - a * w.cos()).powi(2) + (a * w.sin()).powi(2)).sqrt() / (1.0 - a)
            })
            .fold(1.0, f64::max)
    }

    /// Append the next `n` samples to `out`.
    pub fn process(&mut self, n: usize, out: &mut Vec<C32>) {
        out.reserve(n);
        let full = super::fm::WFM_DEVIATION;
        let step = [self.tone[0] / self.rate, self.tone[1] / self.rate];
        let cycles = 19_000.0 / self.rate;
        for _ in 0..n {
            let mut l = (TAU * self.t[0]).sin();
            let mut r = if self.tone[1] == 0.0 {
                0.0
            } else {
                (TAU * self.t[1]).sin()
            };
            self.t[0] = (self.t[0] + step[0]).fract();
            self.t[1] = (self.t[1] + step[1]).fract();
            if self.emph > 0.0 {
                let a = self.emph;
                let raw = [l, r];
                l = (l - a * self.pre[0]) / (1.0 - a);
                r = (r - a * self.pre[1]) / (1.0 - a);
                self.pre = raw;
            }
            let (mut re, mut im) = match self.modulation {
                Modulation::Am => {
                    let e = self.amp * (1.0 + self.deviation * l);
                    let ph = self.phase;
                    self.phase = (self.phase + self.offset / self.rate).fract();
                    (e * (TAU * ph).cos(), e * (TAU * ph).sin())
                }
                Modulation::Nfm | Modulation::Wfm => {
                    let mut f = self.offset;
                    // the pilot and RDS take their share of the 75 kHz, and the audio, pre-emphasised,
                    // gets the rest: a station's limiter, exact for tones
                    let mut dev = self.deviation;
                    if self.modulation == Modulation::Wfm {
                        let pilot = if self.stereo { PILOT_LEVEL } else { 0.0 };
                        let rds = if self.rds.is_empty() { 0.0 } else { RDS_LEVEL };
                        dev = dev.min(full * (1.0 - pilot - rds) / self.emphasis_gain());
                    }
                    if self.modulation == Modulation::Nfm || !self.stereo {
                        f += dev * l;
                    } else {
                        // the pilot's phase is the clock: L-R on twice it, RDS on three times it
                        let (s1, c1) = (TAU * self.pilot.fract()).sin_cos();
                        let s2 = 2.0 * s1 * c1;
                        f += dev * 0.5 * (l + r)
                            + full * PILOT_LEVEL * s1
                            + dev * 0.5 * (l - r) * s2;
                    }
                    if self.modulation == Modulation::Wfm && !self.rds.is_empty() {
                        let pos = self.pilot / super::rds::CYCLES_PER_BIT;
                        let k = pos as u64;
                        if k != self.bit {
                            self.level ^= self.rds[(k % self.rds.len() as u64) as usize];
                            self.bit = k;
                        }
                        let chip =
                            if self.level == 1 { 1.0 } else { -1.0 } * (TAU * pos.fract()).sin();
                        f += full * RDS_LEVEL * chip * (TAU * 3.0 * self.pilot.fract()).sin();
                    }
                    self.pilot += cycles;
                    self.phase = (self.phase + f / self.rate).rem_euclid(1.0);
                    let (s, c) = (TAU * self.phase).sin_cos();
                    (self.amp * c, self.amp * s)
                }
            };
            if self.noise > 0.0 {
                let (u1, u2) = (self.uniform(), self.uniform());
                let g = self.noise * (-2.0 * u1.ln()).sqrt();
                let (s, c) = (TAU * u2).sin_cos();
                re += g * c;
                im += g * s;
            }
            out.push(C32::new(re as f32, im as f32));
        }
    }
}

/// An aircraft as its transponder announces it: [`Squitters::add`] puts it on the air.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Aircraft {
    /// The 24-bit address.
    pub icao: u32,
    /// Up to eight of A-Z, 0-9 and space.
    pub callsign: [u8; 8],
    /// Letter and number as hexadecimal digits: `0xA3` is A3, a large aeroplane.
    pub category: u8,
    /// Where it is at the stream's first sample, in degrees; it flies on from there.
    pub lat: f64,
    pub lon: f64,
    /// Feet, -1000 to 50175, sent in steps of 25.
    pub altitude_ft: f64,
    /// Ground speed in knots, below 1023, and track in degrees clockwise from north.
    pub speed_kt: f64,
    pub track_deg: f64,
    /// Feet per minute, up positive, sent in steps of 64.
    pub vertical_fpm: f64,
    /// The height of its pulses, dBFS, and its carrier's distance from 1090 MHz, in Hz.
    pub level_db: f64,
    pub carrier_hz: f64,
}

/// Metres per second in a knot, and the earth's mean radius in metres.
const KNOT: f64 = 1852.0 / 3600.0;
const EARTH: f64 = 6_371_008.8;

impl Aircraft {
    /// Whether every value fits the fields it is sent in.
    pub fn can_be_sent(&self) -> bool {
        self.icao < 1 << 24
            && (0xA..=0xD).contains(&(self.category >> 4))
            && self.category & 15 < 8
            && self.lat.abs() <= 90.0
            && self.lon.abs() <= 180.0
            && (-1000.0..=50_175.0).contains(&self.altitude_ft)
            && (0.0..=1022.0).contains(&self.speed_kt)
            && self.track_deg.is_finite()
            && self.vertical_fpm.abs() <= 32_640.0
            && self.level_db <= 0.0
            && self.carrier_hz.abs() <= 1e6
    }

    /// Latitude, longitude and altitude `t` seconds into the stream.
    pub fn at(&self, t: f64) -> (f64, f64, f64) {
        let way = (self.speed_kt * KNOT * t / EARTH).to_degrees();
        let (east, north) = self.track_deg.to_radians().sin_cos();
        let lat = self.lat + way * north;
        let lon = self.lon + way * east / self.lat.to_radians().cos();
        (lat, (lon + 180.0).rem_euclid(360.0) - 180.0, self.altitude_ft + self.vertical_fpm * t / 60.0)
    }

    /// The head of its extended squitter around 56 bits of message, and the parity after them.
    fn squitter(&self, message: u64) -> [u8; 14] {
        extended_squitter(self.icao, message)
    }

    /// Its callsign and category.
    pub fn identification(&self) -> [u8; 14] {
        let letters = self.callsign.iter().fold(0u64, |v, &c| {
            v << 6
                | match c.to_ascii_uppercase() {
                    c @ b'A'..=b'Z' => u64::from(c - b'A' + 1),
                    c @ b'0'..=b'9' => u64::from(c),
                    _ => 32,
                }
        });
        let (letter, number) = (u64::from(self.category >> 4), u64::from(self.category & 7));
        self.squitter((14 - letter.clamp(10, 13)) << 51 | number << 48 | letters)
    }

    /// Where it is `t` seconds into the stream, as an even or an odd report.
    pub fn position(&self, t: f64, odd: bool) -> [u8; 14] {
        let (lat, lon, feet) = self.at(t);
        let steps = ((feet + 1000.0) / 25.0).round().clamp(0.0, 2047.0) as u64;
        let height = (steps & !15) << 1 | 16 | steps & 15;
        // zones of latitude, 60 or 59 around the globe; of longitude, by the zone's own latitude
        let part = |angle: f64, zones: f64| {
            let zone = angle / (360.0 / zones);
            ((zone - zone.floor()) * 131_072.0).round()
        };
        let rows = if odd { 59.0 } else { 60.0 };
        let y = part(lat, rows);
        let sent = 360.0 / rows * ((lat / (360.0 / rows)).floor() + y / 131_072.0);
        let x = part(lon, (zones_at(sent) - f64::from(u8::from(odd))).max(1.0));
        let cpr = (y as u64 & 0x1_FFFF) << 17 | x as u64 & 0x1_FFFF;
        self.squitter(11 << 51 | height << 36 | u64::from(odd) << 34 | cpr)
    }

    /// Its speed over ground, track and climb.
    pub fn velocity(&self) -> [u8; 14] {
        let (east, north) = self.track_deg.to_radians().sin_cos();
        // a sign and a magnitude counted from 1
        let signed = |v: f64, bits: u32| {
            let size = (v.abs().round() as u64 + 1).min((1 << bits) - 1);
            u64::from(v < 0.0) << bits | size
        };
        let ground = signed(self.speed_kt * east, 10) << 11 | signed(self.speed_kt * north, 10);
        let climb = signed(self.vertical_fpm / 64.0, 9);
        self.squitter(19 << 51 | 1 << 48 | ground << 21 | climb << 10)
    }
}

/// The longitude zones at a latitude, counted down through the transitions DO-260B defines.
fn zones_at(lat: f64) -> f64 {
    let bend = (1.0 - (TAU / 60.0).cos()).sqrt();
    let holds = |n: f64| lat.abs().to_radians().cos() * (1.0 - (TAU / n).cos()).sqrt() >= bend;
    (2..=59).rev().map(f64::from).find(|&n| holds(n)).unwrap_or(1.0)
}

/// Format 17, capability 5 (airborne), an address, 56 bits of message, and the remainder of the
/// 88 bits' division by the generator, bit by bit as the standard writes it.
pub fn extended_squitter(icao: u32, message: u64) -> [u8; 14] {
    let head = 17u128 << 83 | 5 << 80 | u128::from(icao & 0xFF_FFFF) << 56;
    let data = (head | u128::from(message & 0xFF_FFFF_FFFF_FFFF)) << 24;
    let left = (24..112).rev().fold(data, |v, bit| {
        if v >> bit & 1 == 1 {
            v ^ 0x1FF_F409 << (bit - 24)
        } else {
            v
        }
    });
    let frame = (data | left).to_be_bytes();
    core::array::from_fn(|i| frame[i + 2])
}

/// A frame of 7 or 14 bytes on the air: its pulses with edges of [`EDGE_S`], as a receiver with
/// a filter as wide as its sample rate takes them.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Burst {
    pub frame: [u8; 14],
    pub len: usize,
    /// When its first pulse rises, in samples of the stream; it need not be a whole number.
    pub start: f64,
    pub level_db: f64,
    pub carrier_hz: f64,
    /// The carrier's phase at the stream's first sample, in cycles.
    pub phase: f64,
}

/// How long a pulse takes to rise and to fall (the standard asks for 50 to 100 and 50 to 200 ns).
pub const EDGE_S: f64 = 80e-9;

impl Burst {
    /// How high the pulses stand `us` microseconds after the first rises, 0 to 1.
    fn height(&self, us: f64) -> f64 {
        let on = |chip: i64| match chip {
            0 | 2 | 7 | 9 => 1.0,
            16.. if (chip as usize) < 16 * (self.len + 1) => {
                let k = chip as usize - 16;
                let bit = self.frame[k / 16] >> (7 - k / 2 % 8) & 1;
                f64::from(u8::from(usize::from(bit) != k % 2))
            }
            _ => 0.0,
        };
        // the edge is a ramp centred on the chip's own
        let edge = EDGE_S * 1e6 / 0.5;
        let t = us / 0.5 + edge / 2.0;
        let (chip, into) = (t.floor(), t - t.floor());
        let now = on(chip as i64);
        if into >= edge {
            return now;
        }
        let before = on(chip as i64 - 1);
        before + (now - before) * into / edge
    }

    /// Add what of it falls into `out`, whose first sample is the stream's `from`.
    pub fn add_to(&self, out: &mut [C32], from: u64, rate: f64) {
        const FINE: usize = 8;
        let us = 1e6 / rate;
        let long = (8.0 + 8.0 * self.len as f64 + 1.0) / us;
        let first = (self.start - 1.0 - from as f64).max(0.0) as usize;
        let last = (self.start + long - from as f64).max(0.0) as usize;
        let amp = 10f64.powf(self.level_db / 20.0);
        let last = last.min(out.len());
        for (i, v) in out.iter_mut().enumerate().take(last).skip(first) {
            let n = (from + i as u64) as f64;
            let fine = |k: usize| (n - self.start + (k as f64 + 0.5) / FINE as f64) * us;
            let e = amp * (0..FINE).map(|k| self.height(fine(k))).sum::<f64>() / FINE as f64;
            let (s, c) = (TAU * (self.phase + self.carrier_hz * n / rate).fract()).sin_cos();
            *v += C32::new((e * c) as f32, (e * s) as f32);
        }
    }
}

/// The 1090 MHz of a sky: aircraft that fly on and squitter as transponders do, a position and a
/// velocity twice a second and a callsign every five, each a little early or late so that two
/// aircraft do not fall together again and again, plus the band's noise. A stream cut into
/// blocks of any size is the same stream.
#[derive(Clone, Debug)]
pub struct Squitters {
    rate: f64,
    offset: f64,
    aircraft: Vec<Flying>,
    air: Vec<Burst>,
    noise: Option<(f64, u64)>,
    sent: u64,
    /// The samples made so far.
    n: u64,
}

#[derive(Clone, Debug)]
struct Flying {
    craft: Aircraft,
    /// When it next sends its position, velocity and callsign, in seconds.
    next: [f64; 3],
    odd: bool,
    chance: u64,
}

/// Seconds between two of a kind, and how far either way chance moves each.
const EVERY: [(f64, f64); 3] = [(0.5, 0.1), (0.5, 0.1), (5.0, 0.2)];

/// A number from 0 up to 1 (xorshift).
fn chance(s: &mut u64) -> f64 {
    *s ^= *s << 13;
    *s ^= *s >> 7;
    *s ^= *s << 17;
    (*s >> 11) as f64 / (1u64 << 53) as f64
}

impl Squitters {
    /// An empty sky at `rate`, its 1090 MHz `offset` Hz from the stream's centre.
    pub fn new(rate: f64, offset: f64) -> Self {
        Self {
            rate,
            offset,
            aircraft: Vec::new(),
            air: Vec::new(),
            noise: None,
            sent: 0,
            n: 0,
        }
    }

    /// Put an aircraft on the air. It first sends its callsign, its velocity and an even and an
    /// odd position within a second and a fifth.
    pub fn add(&mut self, craft: Aircraft) {
        let mut chance_of = u64::from(craft.icao) << 8 | 0x5B;
        let now = self.n as f64 / self.rate;
        let next = EVERY.map(|_| now + 0.5 * chance(&mut chance_of));
        self.aircraft.push(Flying {
            craft,
            next,
            odd: false,
            chance: chance_of,
        });
    }

    /// Complex Gaussian noise of total power `level_db` dBFS from the seeded generator `seed`.
    pub fn set_noise(&mut self, level_db: f64, seed: u64) {
        self.noise = Some((level_db, seed.max(1)));
    }

    /// The frames sent so far: those whose first pulse has begun.
    pub fn sent(&self) -> u64 {
        self.sent
    }

    /// Append the next `n` samples to `out`.
    pub fn process(&mut self, n: usize, out: &mut Vec<C32>) {
        let (from, first) = (self.n, out.len());
        self.n += n as u64;
        for i in 0..self.aircraft.len() {
            while let Some(burst) = self.aircraft[i].send(self.n as f64 / self.rate, self.rate) {
                self.sent += 1;
                self.air.push(Burst {
                    carrier_hz: burst.carrier_hz + self.offset,
                    ..burst
                });
            }
        }
        out.resize(first + n, C32::default());
        for b in &self.air {
            b.add_to(&mut out[first..], from, self.rate);
        }
        // the longest frame and its edges
        let (end, long) = (self.n as f64, 122e-6 * self.rate);
        self.air.retain(|b| b.start + long > end);
        if let Some((level, seed)) = &mut self.noise {
            *seed = add_noise_from(&mut out[first..], *level, *seed);
        }
    }
}

impl Flying {
    /// The next frame it sends before `end` seconds.
    fn send(&mut self, end: f64, rate: f64) -> Option<Burst> {
        let kind = (0..3).fold(0, |a, b| if self.next[b] < self.next[a] { b } else { a });
        let at = self.next[kind];
        if at >= end {
            return None;
        }
        let (every, about) = EVERY[kind];
        self.next[kind] = at + every + about * (2.0 * chance(&mut self.chance) - 1.0);
        // one transmitter: whatever else was due waits until this is sent
        for next in &mut self.next {
            *next = next.max(at + 1e-3);
        }
        let frame = match kind {
            0 => {
                self.odd = !self.odd;
                self.craft.position(at, !self.odd)
            }
            1 => self.craft.velocity(),
            _ => self.craft.identification(),
        };
        Some(Burst {
            frame,
            len: 14,
            start: at * rate,
            level_db: self.craft.level_db,
            carrier_hz: self.craft.carrier_hz,
            phase: chance(&mut self.chance),
        })
    }
}

/// A transmitter that keys its carrier on and off: a remote, a door contact, a thermometer.
#[derive(Clone, Debug, PartialEq)]
pub struct Keyer {
    /// Its carrier, in Hz from the band's centre.
    pub hz: f64,
    /// The height of its pulses, dBFS.
    pub level_db: f64,
    /// The pulses and gaps of one burst in turn, in microseconds, a pulse first.
    pub runs: Vec<f32>,
    /// When it first sends, in seconds, and how long from one burst's start to the next; it sends
    /// once when that is 0.
    pub first_s: f64,
    pub every_s: f64,
}

/// The length of a pulse's edges, in microseconds: a switched oscillator starts this slowly.
const KEYED_EDGE_US: f64 = 10.0;

/// A transmitter that keys its frequency between two tones, its phase unbroken: a thermometer, a
/// tyre sensor, a meter.
#[derive(Clone, Debug, PartialEq)]
pub struct FskKeyer {
    /// The middle of its tones, in Hz from the band's centre.
    pub hz: f64,
    /// How far each tone lies from it.
    pub deviation_hz: f64,
    pub level_db: f64,
    /// How long it keeps to the higher tone, the lower and so on in turn, in microseconds.
    pub runs: Vec<f32>,
    /// When its carrier comes, in seconds.
    pub first_s: f64,
}

impl FskKeyer {
    /// Add what of it falls into `out`, whose first sample is the stream's `from`, at `rate`. Its
    /// carrier comes and goes as slowly as a [`Keyer`]'s pulse, half way at its time.
    pub fn add_to(&self, out: &mut [C32], from: u64, rate: f64) {
        let amp = 10f64.powf(self.level_db / 20.0);
        let long = self.runs.iter().map(|&us| f64::from(us) * 1e-6).sum::<f64>();
        let edge = KEYED_EDGE_US * 1e-6;
        // the run under way: when it began, when it ends, and the deviation's turns before it
        let (mut run, mut began, mut turns) = (0, 0.0, 0.0);
        for (i, v) in out.iter_mut().enumerate() {
            let sample = (from + i as u64) as f64;
            let t = sample / rate - self.first_s;
            if t.min(long - t) <= -edge / 2.0 {
                continue;
            }
            let sign = |run: usize| if run % 2 == 0 { 1.0 } else { -1.0 };
            while run + 1 < self.runs.len() && t >= began + f64::from(self.runs[run]) * 1e-6 {
                let us = f64::from(self.runs[run]) * 1e-6;
                turns += sign(run) * self.deviation_hz * us;
                began += us;
                run += 1;
            }
            let e = amp * (t.min(long - t) / edge + 0.5).min(1.0);
            let turn = self.hz * sample / rate + turns + sign(run) * self.deviation_hz * (t - began);
            let (s, c) = (TAU * turn.fract()).sin_cos();
            *v += C32::new((e * c) as f32, (e * s) as f32);
        }
    }
}

/// A band in which [`Keyer`]s send, plus its noise. A stream cut into blocks of any size is the
/// same stream.
#[derive(Clone, Debug)]
pub struct Keyers {
    rate: f64,
    keyers: Vec<(Keyer, Vec<f64>)>,
    noise: Option<(f64, u64)>,
    /// The samples made so far.
    n: u64,
}

impl Keyers {
    /// An empty band at `rate`.
    pub fn new(rate: f64) -> Self {
        Self {
            rate,
            keyers: Vec::new(),
            noise: None,
            n: 0,
        }
    }

    /// Put a transmitter on the air. `false`, and nothing changes, when it cannot be sent: outside
    /// the band, without a run, a run that is not a length, or a burst longer than its period.
    pub fn add(&mut self, k: Keyer) -> bool {
        let mut edges = vec![0.0];
        for &us in &k.runs {
            edges.push(edges[edges.len() - 1] + f64::from(us) * 1e-6);
        }
        let long = edges[edges.len() - 1];
        let good = !k.runs.is_empty()
            && k.runs.iter().all(|&us| us > 0.0 && us.is_finite())
            && k.hz.abs() < self.rate / 2.0
            && k.level_db.is_finite()
            && k.first_s >= 0.0
            && k.first_s.is_finite()
            && (k.every_s == 0.0 || (k.every_s > long && k.every_s.is_finite()));
        if good {
            self.keyers.push((k, edges));
        }
        good
    }

    /// Complex Gaussian noise of total power `level_db` dBFS from the seeded generator `seed`.
    pub fn set_noise(&mut self, level_db: f64, seed: u64) {
        self.noise = Some((level_db, seed.max(1)));
    }

    /// Append the next `n` samples to `out`.
    pub fn process(&mut self, n: usize, out: &mut Vec<C32>) {
        let (from, first) = (self.n, out.len());
        self.n += n as u64;
        out.resize(first + n, C32::default());
        let edge = KEYED_EDGE_US * 1e-6;
        for (k, edges) in &self.keyers {
            let amp = 10f64.powf(k.level_db / 20.0);
            let long = edges[edges.len() - 1];
            let mut run = 0;
            for (i, v) in out[first..].iter_mut().enumerate() {
                let sample = (from + i as u64) as f64;
                let mut t = sample / self.rate - k.first_s;
                if k.every_s > 0.0 && t >= 0.0 {
                    t %= k.every_s;
                }
                if t < 0.0 || t >= long + edge {
                    continue;
                }
                if t < edges[run] {
                    run = 0; // the next burst
                }
                while run + 1 < edges.len() && t >= edges[run + 1] {
                    run += 1;
                }
                // each edge is a ramp from its time on
                let on = |r: usize| r + 1 < edges.len() && r % 2 == 0;
                let into = ((t - edges[run]) / edge).min(1.0);
                let was = f64::from(u8::from(run > 0 && on(run - 1)));
                let e = amp * (was + (f64::from(u8::from(on(run))) - was) * into);
                if e > 0.0 {
                    let (s, c) = (TAU * (k.hz * sample / self.rate).fract()).sin_cos();
                    *v += C32::new((e * c) as f32, (e * s) as f32);
                }
            }
        }
        if let Some((level, seed)) = &mut self.noise {
            *seed = add_noise_from(&mut out[first..], *level, *seed);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn preemphasis_inverts_deemphasis() {
        let rate = 400_000.0;
        let x = tones(&[1_000.0, 9_000.0], 0.3, rate, 4_000);
        let mut y = x.clone();
        preemphasis(&mut y, rate, 50e-6);
        let mut d = crate::dsp::fm::Deemphasis::new(rate, 50e-6);
        let mut z: Vec<f32> = y.iter().map(|&v| v as f32).collect();
        d.process(&mut z);
        for (a, b) in x.iter().zip(&z) {
            assert!((a - *b as f64).abs() < 1e-4);
        }
    }

    #[test]
    fn multiplex_stays_within_full_scale_and_fm_keeps_its_level() {
        let m = multiplex(&[1_000.0], &[3_000.0], 400_000.0, 0.01, 50e-6, true);
        assert!(m.iter().all(|v| v.abs() <= 1.0 + 1e-12));
        let iq = fm(&m, 400_000.0, 10_000.0, 75_000.0, -6.0);
        let p = iq.iter().map(|v| v.norm_sqr() as f64).sum::<f64>() / iq.len() as f64;
        assert!((10.0 * p.log10() + 6.0).abs() < 0.01);
    }

    #[test]
    fn noise_has_its_power_and_quantising_snaps_to_the_grid() {
        let mut x = vec![C32::default(); 100_000];
        add_noise(&mut x, -20.0, 3);
        let p = x.iter().map(|v| v.norm_sqr() as f64).sum::<f64>() / x.len() as f64;
        assert!((10.0 * p.log10() + 20.0).abs() < 0.1);
        quantise_int8(&mut x);
        assert!(x
            .iter()
            .all(|v| ((v.re * 127.0).round() - v.re * 127.0).abs() < 1e-4));
    }

    #[test]
    fn a_transmitter_cut_into_blocks_is_one_stream() {
        let make = || {
            Transmitter::new(400_000.0, Modulation::Wfm, 20_000.0, -20.0, 880.0, 20_000.0)
                .stereo(440.0)
                .rds(rds_bits(0xC0DE, 10, "WAVE", "hi"))
                .noise(-50.0, 9)
        };
        let mut whole = Vec::new();
        make().process(10_000, &mut whole);
        let mut parts = Vec::new();
        let mut t = make();
        for n in [1, 999, 3_000, 6_000] {
            t.process(n, &mut parts);
        }
        assert_eq!(whole, parts);
        let p = whole.iter().map(|v| v.norm_sqr() as f64).sum::<f64>() / whole.len() as f64;
        assert!((10.0 * p.log10() + 20.0).abs() < 0.05, "{p}");
    }

    #[test]
    fn rds_bits_carry_the_name_and_the_text_in_whole_groups() {
        let bits = rds_bits(0xC0DE, 10, "SIM FM 3", "RDS by algoglyph");
        // 17 characters with the return: five text segments, so five rounds of a name and a text group
        assert_eq!(bits.len(), 5 * 2 * 104);
        assert!(bits.iter().all(|&b| b <= 1));
        assert_eq!(rds_bits(1, 0, "A", "").len(), 4 * 104);
    }

    #[test]
    fn am_and_nfm_transmitters_keep_their_carrier_level() {
        for m in [Modulation::Am, Modulation::Nfm] {
            let mut x = Vec::new();
            Transmitter::new(
                400_000.0,
                m,
                0.0,
                -10.0,
                1_000.0,
                if m == Modulation::Am { 0.0 } else { 2_500.0 },
            )
            .process(40_000, &mut x);
            let p = x.iter().map(|v| v.norm_sqr() as f64).sum::<f64>() / x.len() as f64;
            assert!((10.0 * p.log10() + 10.0).abs() < 0.01, "{m:?} {p}");
        }
    }

    #[test]
    fn a_wfm_transmitter_and_the_receiver_are_flat_from_1_to_10_khz() {
        let level = |hz: f64| {
            let mut iq = Vec::new();
            Transmitter::new(400_000.0, Modulation::Wfm, 0.0, -10.0, hz, 15_000.0)
                .process(200_000, &mut iq);
            let mut out = Vec::new();
            crate::dsp::fm::WfmReceiver::new(400_000, 0.0, PREEMPHASIS_TAU)
                .unwrap()
                .process(&iq, &mut out);
            let tail = &out[out.len() / 2..];
            (tail.iter().map(|v| (*v as f64).powi(2)).sum::<f64>() / tail.len() as f64).sqrt()
        };
        let db = 20.0 * (level(10_000.0) / level(1_000.0)).log10();
        assert!(db.abs() < 1.0, "10 kHz is {db:.2} dB from 1 kHz");
    }

    #[test]
    fn full_deviation_leaves_room_for_the_pilot_and_rds() {
        let mut iq = Vec::new();
        Transmitter::new(400_000.0, Modulation::Wfm, 0.0, 0.0, 1_000.0, 75_000.0)
            .stereo(1_000.0)
            .rds(rds_bits(1, 0, "A", ""))
            .process(40_000, &mut iq);
        // the instantaneous frequency of the carrier, from successive phases
        let peak = iq
            .windows(2)
            .map(|w| (w[1] * w[0].conj()).arg().abs() as f64 * 400_000.0 / TAU)
            .fold(0.0, f64::max);
        assert!(peak <= 75_000.0 * 1.02, "{peak:.0} Hz");
        assert!(peak > 60_000.0, "{peak:.0} Hz");
    }

    #[test]
    fn a_left_only_station_is_heard_on_the_left_in_stereo_and_on_both_in_mono() {
        let mut iq = Vec::new();
        Transmitter::new(400_000.0, Modulation::Wfm, 0.0, -10.0, 880.0, 20_000.0)
            .stereo(0.0)
            .process(400_000, &mut iq);
        let rms = |stereo: bool| {
            let mut rx = crate::dsp::fm::WfmReceiver::new(400_000, 0.0, PREEMPHASIS_TAU).unwrap();
            rx.stereo_out = true;
            let mut out = Vec::new();
            rx.process(&iq, &mut out);
            if !stereo {
                // the same signal, the stereo decoder off: what a mono set hears
                let mut rx =
                    crate::dsp::fm::WfmReceiver::new(400_000, 0.0, PREEMPHASIS_TAU).unwrap();
                let mut mono = Vec::new();
                rx.process(&iq, &mut mono);
                out = mono.iter().flat_map(|v| [*v, *v]).collect();
            }
            let tail = &out[out.len() / 2..];
            let ch = |c: usize| {
                let v: Vec<f64> = tail.iter().skip(c).step_by(2).map(|v| *v as f64).collect();
                (v.iter().map(|x| x * x).sum::<f64>() / v.len() as f64).sqrt()
            };
            (ch(0), ch(1))
        };
        let (l, r) = rms(true);
        assert!(l > 0.05, "left {l}");
        assert!(20.0 * (r / l).log10() < -20.0, "right {r} of left {l}");
        let (l, r) = rms(false);
        assert!((l - r).abs() < 1e-9 && l > 0.02, "mono {l} {r}");
    }

    #[test]
    fn a_new_width_keeps_the_receivers_lock_its_stereo_and_its_rds() {
        use crate::dsp::fm::WfmReceiver;
        let mut tx = Transmitter::new(400_000.0, Modulation::Wfm, 0.0, -10.0, 880.0, 40_000.0)
            .stereo(0.0)
            .rds(rds_bits(0xC0DE, 10, "WIDTH", "kept across a new width"));
        let mut rx = WfmReceiver::new(400_000, 0.0, PREEMPHASIS_TAU).unwrap();
        rx.stereo_out = true;
        let (mut iq, mut out) = (Vec::new(), Vec::new());
        let mut second = |tx: &mut Transmitter, rx: &mut WfmReceiver| {
            iq.clear();
            tx.process(400_000, &mut iq);
            rx.process(&iq, &mut out);
        };
        for _ in 0..3 {
            second(&mut tx, &mut rx);
        }
        assert!(
            rx.pilot_locked() && rx.separation > 0.9,
            "{}",
            rx.separation
        );
        let blocks = rx.rds.state.blocks;
        assert_eq!(rx.rds.state.ps.as_deref(), Some("WIDTH   "));
        rx.set_width(160_000.0).unwrap();
        second(&mut tx, &mut rx);
        // nothing after the filter started again: the lock held, the name stayed, blocks went on
        assert!(
            rx.pilot_locked() && rx.separation > 0.9,
            "{}",
            rx.separation
        );
        assert_eq!(rx.rds.state.ps.as_deref(), Some("WIDTH   "));
        // RDS is 1187.5 bit/s, about 45.7 blocks a second; a rebuilt decoder would count from 0
        assert!(
            rx.rds.state.blocks >= blocks + 40,
            "{} after {blocks}",
            rx.rds.state.blocks
        );
        // refused, and nothing changes
        assert!(rx.set_width(500_000.0).is_err());
        assert!(rx.set_width(0.0).is_err());
        second(&mut tx, &mut rx);
        assert!(rx.pilot_locked());
    }

    #[test]
    fn a_new_width_filters_as_a_receiver_built_with_it() {
        use crate::dsp::fm::{WfmReceiver, CHANNEL_PASS, CHANNEL_STOP};
        use crate::dsp::narrow::{AmReceiver, NfmReceiver};
        // a carrier just inside the wide filter and past the narrow one, and one on the channel
        fn carrier(at: f64) -> Vec<C32> {
            (0..400_000)
                .map(|i| {
                    let ph = TAU * at * i as f64 / 2_000_000.0;
                    C32::new((0.1 * ph.cos()) as f32, (0.1 * ph.sin()) as f32)
                })
                .collect()
        }
        let level_wfm = |at: f64, set: Option<f64>, built: f64| {
            let (p, s) = (built / 2.0, built / 2.0 + CHANNEL_STOP - CHANNEL_PASS);
            let mut rx = WfmReceiver::with_channel(2_000_000, 0.0, PREEMPHASIS_TAU, p, s).unwrap();
            if let Some(w) = set {
                rx.set_width(w).unwrap();
            }
            rx.process(&carrier(at), &mut Vec::new());
            rx.level_db
        };
        let level_nfm = |at: f64, set: Option<f64>, built: f64| {
            let mut rx = NfmReceiver::new(2_000_000, 0.0, built / 2.0, 5_000.0, 3_500.0).unwrap();
            if let Some(w) = set {
                rx.set_width(w).unwrap();
            }
            rx.process(&carrier(at), &mut Vec::new());
            rx.level_db
        };
        let level_am = |at: f64, set: Option<f64>, built: f64| {
            let mut rx = AmReceiver::new(2_000_000, 0.0, built).unwrap();
            if let Some(w) = set {
                rx.set_width(w).unwrap();
            }
            rx.process(&carrier(at), &mut Vec::new());
            rx.level_db
        };
        type Level = dyn Fn(f64, Option<f64>, f64) -> f32;
        let cases: [(&str, &Level, f64, f64, f64); 3] = [
            ("wfm", &level_wfm, 120_000.0, 100_000.0, 260_000.0),
            ("nfm", &level_nfm, 7_000.0, 4_000.0, 16_000.0),
            ("am", &level_am, 7_000.0, 2_000.0, 16_000.0),
        ];
        for (mode, level, near, narrow, wide) in cases {
            for at in [near, 0.0] {
                let set = level(at, Some(narrow), wide);
                let built = level(at, None, narrow);
                assert!(
                    (set - built).abs() < 0.5,
                    "{mode} at {at}: set {set}, built {built}"
                );
                let set = level(at, Some(wide), narrow);
                let built = level(at, None, wide);
                assert!(
                    (set - built).abs() < 0.5,
                    "{mode} at {at}: set {set}, built {built}"
                );
            }
            assert!(
                level(near, Some(narrow), wide) < level(near, Some(wide), narrow) - 40.0,
                "{mode}"
            );
        }
        let mut nfm = NfmReceiver::new(2_000_000, 0.0, 6_000.0, 5_000.0, 3_500.0).unwrap();
        assert!(nfm.set_width(40_000.0).is_err());
        let mut am = AmReceiver::new(2_000_000, 0.0, 10_000.0).unwrap();
        assert!(am.set_width(1_000.0).is_err());
    }

    fn craft() -> Aircraft {
        Aircraft {
            icao: 0x40621D,
            callsign: *b"KLM1023 ",
            category: 0xA0,
            lat: 52.25720,
            lon: 3.91937,
            altitude_ft: 38_000.0,
            speed_kt: 159.2,
            track_deg: 182.88,
            vertical_fpm: -832.0,
            level_db: -20.0,
            carrier_hz: 1e5,
        }
    }

    #[test]
    fn an_aircraft_sends_the_published_frames() {
        let hex = |f: [u8; 14]| f.iter().map(|b| format!("{b:02X}")).collect::<String>();
        let callsign = Aircraft { icao: 0x4840D6, ..craft() }.identification();
        assert_eq!(hex(callsign), "8D4840D6202CC371C32CE0576098");
        assert_eq!(hex(craft().position(0.0, false)), "8D40621D58C382D690C8AC2863A7");
        let odd = Aircraft { lat: 52.265780, lon: 3.938913, ..craft() };
        assert_eq!(hex(odd.position(0.0, true)), "8D40621D58C386435CC412692AD6");
        // the published one says more (its accuracy, the difference of its two altitudes)
        let v = hex(craft().velocity());
        assert_eq!((&v[..8], &v[11..17]), ("8D40621D", "409940"), "{v}");
    }

    #[test]
    fn the_zones_change_where_the_standard_says() {
        // the first and last transitions of DO-260B's table
        for (lat, zones) in [(0.0, 59.0), (10.4704, 59.0), (10.4705, 58.0), (86.5353, 3.0), (86.5354, 2.0), (87.1, 1.0)] {
            assert_eq!(zones_at(lat), zones, "{lat}");
            assert_eq!(zones_at(-lat), zones, "{lat}");
        }
    }

    #[test]
    fn a_sky_cut_into_blocks_is_the_same_sky_and_keeps_the_transponders_pace() {
        let make = || {
            let mut s = Squitters::new(2_000_000.0, 2e5);
            s.add(craft());
            s.add(Aircraft { icao: 7, level_db: -30.0, ..craft() });
            s.set_noise(-50.0, 4);
            s
        };
        let (mut whole, mut cut) = (make(), make());
        let (mut a, mut b) = (Vec::new(), Vec::new());
        whole.process(1_000_000, &mut a);
        for n in [1, 239, 100_000, 0, 899_760] {
            cut.process(n, &mut b);
        }
        assert!(a == b, "the cut stream differs");
        let mut later = Vec::new();
        for _ in 0..19 {
            later.clear();
            whole.process(1_000_000, &mut later);
        }
        // 10 s: 20 positions, 20 velocities and 2 callsigns of each, give or take one of a kind
        assert!((78..=92).contains(&whole.sent()), "{}", whole.sent());
        let peak = a.iter().map(|v| v.norm_sqr()).fold(0.0, f32::max).sqrt();
        assert!((0.095..0.14).contains(&peak), "{peak}");
    }

    #[test]
    fn keyed_bursts_are_the_same_stream_however_it_is_cut_and_repeat_on_time() {
        let make = |piece: usize| {
            let mut k = Keyers::new(1e6);
            let runs = vec![300.0, 600.0, 900.0];
            assert!(k.add(Keyer { hz: 1e5, level_db: 0.0, runs, first_s: 0.001, every_s: 0.004 }));
            k.set_noise(-60.0, 4);
            let mut out = Vec::new();
            while out.len() < 12_000 {
                k.process(piece.min(12_000 - out.len()), &mut out);
            }
            out
        };
        let whole = make(12_000);
        assert_eq!(make(777), whole);
        let on = |us: usize| whole[us].norm_sqr() > 0.5;
        for burst in [1_000, 5_000, 9_000] {
            assert!(!on(burst - 5) && on(burst + 20) && on(burst + 290) && !on(burst + 320));
            assert!(!on(burst + 890) && on(burst + 920) && on(burst + 1_790) && !on(burst + 1_820));
        }
    }
}
