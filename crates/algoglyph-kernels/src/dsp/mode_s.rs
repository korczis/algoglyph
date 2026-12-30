//! Mode S on 1090 MHz: [`ModeSReceiver`] finds the squitters of aircraft, and their replies to
//! radars, in a stream of IQ and reads them ([`super::squitter`]).
//!
//! A frame is an 8 µs preamble of four pulses and 56 or 112 bits of 1 µs, each a half-microsecond
//! pulse in its first half (a one) or its second (a zero). The receiver
//!
//! 1. takes out the radio's own DC, mixes the channel to zero, and averages over a quarter of a
//!    microsecond before the magnitude is taken, which a transponder's 1 MHz tolerance allows;
//! 2. looks for four pulses that stand out of the gaps between them;
//! 3. fits the preamble's shape at fractions of a sample, which gives the start and the levels of
//!    pulse and gap;
//! 4. decides the bits together. A sample that straddles two pulses holds a part of each, and at
//!    2 MS/s every sample may; a two-state trellis (the only memory is whether the bit before
//!    ended in a pulse) finds the bits whose pulses, cut into samples the same way, lie nearest;
//! 5. checks the parity, takes a reply to a radar only from an aircraft that proved its address
//!    within a minute by a message no bit of which was repaired, and in formats 17 and 18 flips
//!    back one bit when the parity locates it and the trellis had held it among the most doubtful.
//!    A reply's parity shows no error, so the trellis must be sure of its bits, all together. What
//!    is let go for one of these reasons is counted ([`Counts`]). The same is asked of a frame with
//!    a repaired bit, unless a frame of that address came whole within a minute.
//!
//! The stream is worked through in hops of a fixed size counted from its first sample, so it gives
//! the same frames cut into pieces of any length, and nothing is allocated after `new` but room
//! for the frames of the largest call. A frame is out at most [`ModeSReceiver::latency`] samples
//! after its last.

use super::nco::Nco;
use super::squitter::{damaged_bit, length, syndrome, Message, SpeedKind, Tracker, LONG, SHORT};
use super::C32;

/// The sample rates a receiver takes, in Hz.
pub const RATES: (u32, u32) = (2_000_000, 24_000_000);
/// The samples of a hop.
const HOP: usize = 4096;
/// The parts of a hop of which the quietest gives the DC: a frame fills few of them.
const PARTS: usize = 64;
/// The chips (half microseconds) of the preamble, and those that hold a pulse.
const PREAMBLE: usize = 16;
const PULSES: [usize; 4] = [0, 2, 7, 9];
const GAPS: [usize; 12] = [1, 3, 4, 5, 6, 8, 10, 11, 12, 13, 14, 15];
const BITS: usize = 8 * LONG;
/// The pulses must be this many times as high as the gaps.
const CONTRAST: f32 = 1.8;
/// The shape's worst fit: the mean squared error over the squared height of a pulse.
const MISFIT: f32 = 0.25;
/// The starts nearest in shape that are tried.
const TRIES: usize = 4;
/// A bit is repaired only when no more than this many were as doubtful.
const DOUBTFUL: usize = 6;
/// How sure the bits of a reply must be, all of them together. Its parity shows no error, so noise
/// that reads as a known address would pass; the bits read out of noise are each half a guess. A
/// frame with a repaired bit must be as sure where its address was not heard whole lately: noise is
/// repaired into some address up to six times as often as its parity holds by itself.
const REPLY_SURE: f32 = 0.75;
/// A sample past this, or not a number, counts as silence.
const MAX_SAMPLE: f32 = 1e15;

/// A frame received.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Frame {
    /// Seconds from the stream's first sample to the frame's first pulse.
    pub at: f64,
    bytes: [u8; LONG],
    len: usize,
    pub message: Message,
    /// Latitude and longitude, when this report completed a pair, or came from the ground near the
    /// receiver's known place.
    pub position: Option<(f64, f64)>,
    /// The height of its pulses, dBFS.
    pub level_db: f32,
    /// How sure the most doubtful bit was, 0 to 1.
    pub confidence: f32,
    /// The bits repaired, 0 or 1.
    pub repaired: u32,
}

impl Frame {
    /// The 7 or 14 bytes, after any repair.
    pub fn bytes(&self) -> &[u8] {
        &self.bytes[..self.len]
    }

    /// The frame as numbers, for a host that reads memory: the columns [`ROW`] names, in its
    /// order, NaN where the frame does not say.
    pub fn row(&self) -> [f64; ROW.len()] {
        let m = &self.message;
        let velocity = m.velocity;
        [
            self.at,
            f64::from(m.df),
            f64::from(m.icao),
            f64::from(m.type_code),
            self.len as f64,
            f64::from(self.repaired),
            f64::from(self.level_db),
            f64::from(self.confidence),
            or_nan(m.category.map(f64::from)),
            or_nan(m.altitude.map(|a| a.feet)),
            flag(m.altitude.map(|a| a.gnss)),
            or_nan(self.position.map(|p| p.0)),
            or_nan(self.position.map(|p| p.1)),
            or_nan(velocity.and_then(|v| v.speed_kt)),
            or_nan(velocity.and_then(|v| v.track_deg)),
            or_nan(velocity.and_then(|v| v.vertical_fpm)),
            or_nan(velocity.map(|v| match v.kind {
                SpeedKind::Ground => 0.0,
                SpeedKind::Indicated => 1.0,
                SpeedKind::True => 2.0,
            })),
            flag(m.cpr.map(|c| c.odd)),
            or_nan(m.cpr.map(|c| f64::from(c.lat))),
            or_nan(m.cpr.map(|c| f64::from(c.lon))),
        ]
    }

    /// What the frame says of the aircraft's state and of its flight on the ground: the columns
    /// [`STATUS`] names, in its order, NaN where the frame does not say.
    pub fn status_row(&self) -> [f64; STATUS.len()] {
        let m = &self.message;
        [
            or_nan(m.squawk.map(f64::from)),
            flag(m.on_ground),
            or_nan(m.surface.and_then(|s| s.speed_kt)),
            or_nan(m.surface.and_then(|s| s.track_deg)),
            or_nan(m.emergency.map(|e| f64::from(e.code()))),
            or_nan(m.flight_status.map(|s| f64::from(s.code()))),
            flag(m.alert),
            flag(m.ident),
            or_nan(m.target.and_then(|t| t.altitude_ft)),
            or_nan(m.target.and_then(|t| t.heading_deg)),
        ]
    }
}

/// A column of a frame that does not say it is no number.
fn or_nan(v: Option<f64>) -> f64 {
    v.unwrap_or(f64::NAN)
}

fn flag(v: Option<bool>) -> f64 {
    or_nan(v.map(|b| f64::from(u8::from(b))))
}

/// The columns of [`Frame::status_row`]. A host asks how many there are; new ones are only ever
/// appended.
pub const STATUS: [&str; 10] = [
    "squawk, its four digits as a number, 7700",
    "on the ground, 1 or 0",
    "speed on the ground, kt",
    "track on the ground, degrees",
    "emergency: 0 none, 1 general, 2 medical, 3 minimum fuel, 4 no radio, 5 unlawful interference, 6 downed",
    "flight status: 0 airborne, 1 ground, 2 alert airborne, 3 alert ground, 4 alert and ident, 5 ident, 6 and 7 unassigned",
    "alert, 1 or 0",
    "ident, 1 or 0",
    "altitude selected, ft",
    "heading selected, degrees",
];

/// The columns of [`Frame::row`].
pub const ROW: [&str; 20] = [
    "seconds from the stream's first sample",
    "downlink format",
    "address",
    "type code, 0 without one",
    "bytes, 7 or 14",
    "bits repaired",
    "level, dBFS",
    "confidence of the most doubtful bit, 0 to 1",
    "category, 0xA3 for A3",
    "altitude, ft",
    "altitude is by satellite, 1 or 0",
    "latitude, degrees",
    "longitude, degrees",
    "speed, kt",
    "track or heading, degrees",
    "climb, ft/min",
    "speed is over ground 0, indicated 1, true 2",
    "report is odd, 1 or 0",
    "report's latitude, 17 bits",
    "report's longitude, 17 bits",
];

/// What a receiver has met since it was made.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Counts {
    /// Places that looked like a preamble.
    pub preambles: u64,
    /// Frames taken, and how many of them with a repaired bit.
    pub frames: u64,
    pub repaired: u64,
    /// Frames let go, one at most in the length of a short frame. Replies of a proven address, but
    /// with bits too unsure for a parity that shows no error;
    pub doubtful: u64,
    /// with bits sure enough, but of an address nobody proved lately, which noise gives too;
    pub unproven: u64,
    /// and answers to one interrogator, in format 11, of an aircraft not heard before.
    pub interrogated: u64,
    /// Frames one bit from a parity that holds, too unsure to be repaired for an address not heard whole.
    pub unmended: u64,
}

/// Why a frame was let go.
#[derive(Clone, Copy)]
enum Missed {
    Doubtful,
    Unproven,
    Interrogated,
    Unmended,
}

/// How much of one sample each chip fills, for a sample of the preamble or of a bit.
#[derive(Clone, Copy, Debug)]
struct Part {
    /// The bit whose first half begins last before the sample's end.
    bit: u32,
    /// The second half of the bit before, then the halves of this one.
    of: [f32; 3],
}

/// The frame's shape when it starts a fraction of a sample after sample 0.
#[derive(Clone, Debug)]
struct Shape {
    /// The pulse's share of each sample of the preamble.
    preamble: Vec<f32>,
    /// The first sample of the data, and the parts of it and those after.
    first: usize,
    data: Vec<Part>,
}

/// How far samples `i - len + 1 ..= i` lie within `from .. to`, as a share of them.
fn share(i: usize, len: usize, from: f64, to: f64) -> f32 {
    let (a, b) = ((i + 1) as f64 - len as f64, (i + 1) as f64);
    ((b.min(to) - a.max(from)).max(0.0) / len as f64) as f32
}

impl Shape {
    fn new(chip: f64, len: usize, offset: f64) -> Self {
        let edge = |c: usize| offset + chip * c as f64;
        let (start, end) = (edge(PREAMBLE), edge(PREAMBLE + 2 * BITS));
        let preamble = (0..start.floor() as usize)
            .map(|i| PULSES.iter().map(|&c| share(i, len, edge(c), edge(c + 1))).sum())
            .collect();
        // a sample belongs to the last bit that has a part in it
        let first = start.floor() as usize;
        let data = (first..(end + len as f64 - 1.0).ceil() as usize)
            .map(|i| {
                let bit = (((i + 1) as f64 - 1e-9 - start) / (2.0 * chip)).floor().max(0.0);
                let bit = (bit as usize).min(BITS - 1);
                let c = PREAMBLE + 2 * bit;
                let of = [c - 1, c, c + 1].map(|c| share(i, len, edge(c), edge(c + 1)));
                Part { bit: bit as u32, of }
            })
            .collect();
        Self { preamble, first, data }
    }
}

/// The levels of gap and pulse that fit samples to a shape, and the mean squared error left.
#[derive(Clone, Copy, Debug)]
struct Fit {
    gap: f32,
    height: f32,
    error: f32,
}

fn fit(x: &[f32], shape: &[f32]) -> Fit {
    let n = shape.len() as f32;
    let (mut e, mut ee, mut s, mut ss, mut se) = (0.0, 0.0, 0.0, 0.0, 0.0);
    for (&x, &w) in x.iter().zip(shape) {
        e += w;
        ee += w * w;
        s += x;
        ss += x * x;
        se += x * w;
    }
    let (vx, vw, c) = (ss - s * s / n, ee - e * e / n, se - s * e / n);
    let height = c / vw;
    Fit {
        gap: (s - height * e) / n,
        height,
        error: ((vx - height * c) / n).max(0.0),
    }
}

/// A receiver of Mode S frames from a stream of IQ.
#[derive(Clone, Debug)]
pub struct ModeSReceiver {
    rate: f64,
    /// Samples in half a microsecond.
    chip: f64,
    nco: Option<Nco>,
    dc: Option<C32>,
    /// The samples averaged before the magnitude, and those summed for a look at a chip.
    len: usize,
    look: usize,
    /// The chips' places from a start, for that look.
    pulses: [usize; 4],
    gaps: [usize; 12],
    /// The samples a start needs after it.
    ahead: usize,
    shapes: Vec<Shape>,
    /// The end of the last hop, then this one.
    raw: Vec<C32>,
    filled: usize,
    sums: Vec<C32>,
    mag: Vec<f32>,
    looks: Vec<f32>,
    /// Pulses minus gaps at each start, or 0 where they do not stand out.
    contrast: Vec<f32>,
    /// The stream's sample at `mag[0]`, and the first start still open.
    base: i64,
    open: i64,
    /// Until this sample a frame let go is the one counted last.
    let_go: i64,
    tracker: Tracker,
    frames: Vec<Frame>,
    counts: Counts,
}

impl ModeSReceiver {
    /// A receiver for a stream at `rate`, within [`RATES`], whose 1090 MHz lies `offset` Hz from
    /// its centre. `None` for another rate, or when the channel would leave the band.
    pub fn new(rate: u32, offset: f64) -> Option<Self> {
        let fs = f64::from(rate);
        if !(RATES.0..=RATES.1).contains(&rate) || !(offset.abs() <= fs / 2.0 - 1e6) {
            return None;
        }
        let chip = fs * 0.5e-6;
        let len = ((chip / 2.0) as usize).max(1);
        let look = (chip as usize + 1 - len).max(1);
        let place = |c: usize| (chip * c as f64).round() as usize + len - 1;
        // fractions of a sample no further apart than 100 ns
        let steps = ((1e7 / fs).ceil() as usize).max(2);
        let shapes: Vec<Shape> = (0..steps)
            .map(|k| Shape::new(chip, len, k as f64 / steps as f64))
            .collect();
        let ahead = shapes.iter().fold(0, |n, s| n.max(s.first + s.data.len())) + 1;
        let near = chip.ceil() as usize;
        let span = ahead + near + 2;
        Some(Self {
            rate: fs,
            chip,
            nco: (offset != 0.0).then(|| Nco::new(offset, fs)),
            dc: None,
            len,
            look,
            pulses: PULSES.map(place),
            gaps: GAPS.map(place),
            ahead: span,
            shapes,
            raw: vec![C32::default(); len - 1 + HOP],
            filled: 0,
            sums: vec![C32::default(); HOP],
            mag: vec![0.0; span + HOP],
            looks: vec![0.0; span + HOP],
            contrast: vec![0.0; HOP + near + 1],
            base: -(span as i64),
            open: 0,
            let_go: 0,
            tracker: Tracker::new(),
            frames: Vec::with_capacity(16),
            counts: Counts::default(),
        })
    }

    /// Say where the receiver stands, latitude and longitude in degrees: what a report from the ground
    /// needs to give a position by itself ([`Tracker::set_reference`]). `false` for no such place.
    pub fn set_reference(&mut self, here: Option<(f64, f64)>) -> bool {
        self.tracker.set_reference(here)
    }

    /// The samples after a frame's last that may pass before it is out.
    pub fn latency(&self) -> usize {
        HOP + self.ahead
    }

    /// What it has met since it was made.
    pub fn counts(&self) -> Counts {
        self.counts
    }

    /// The frames of the last [`ModeSReceiver::process`], in the order they were sent.
    pub fn frames(&self) -> &[Frame] {
        &self.frames
    }

    /// Feed `iq`, of any length; the frames it completed.
    pub fn process(&mut self, mut iq: &[C32]) -> &[Frame] {
        self.frames.clear();
        while !iq.is_empty() {
            let (now, later) = iq.split_at(iq.len().min(HOP - self.filled));
            let at = self.len - 1 + self.filled;
            for (to, x) in self.raw[at..].iter_mut().zip(now) {
                // false for NaN too
                let good = (x.re.abs() <= MAX_SAMPLE) & (x.im.abs() <= MAX_SAMPLE);
                *to = if good { *x } else { C32::default() };
            }
            self.filled += now.len();
            if self.filled == HOP {
                self.filled = 0;
                self.hop();
            }
            iq = later;
        }
        &self.frames
    }

    fn hop(&mut self) {
        self.baseband();
        self.find();
        let mut n = self.open.max(self.base) - self.base;
        while (n as usize) < HOP {
            let from = n as usize;
            let Some(hit) = self.contrast[from..HOP].iter().position(|&c| c > 0.0) else {
                break;
            };
            // the best start within a chip of the first
            let window = from + hit..self.contrast.len().min(from + hit + self.chip.ceil() as usize);
            let best = window.fold(from + hit, |b, i| {
                if self.contrast[i] > self.contrast[b] { i } else { b }
            });
            self.counts.preambles += 1;
            n = self.receive(best).unwrap_or(best + 1) as i64;
        }
        self.open = self.base + n.max(HOP as i64);
        // the next hop begins with what this one looked ahead at
        self.mag.copy_within(HOP.., 0);
        self.base += HOP as i64;
    }

    /// Bring the new samples to the magnitude: no DC, the channel at zero, averaged.
    fn baseband(&mut self) {
        let new = &mut self.raw[self.len - 1..];
        // the mean of the quietest part, where no frame is, is the radio's own
        let (mut now, mut least) = (C32::default(), f32::INFINITY);
        for part in new.chunks_exact(HOP / PARTS) {
            let k = PARTS as f32 / HOP as f32;
            let (mut sum, mut power) = (C32::default(), 0.0);
            for &x in part {
                sum += x;
                power += x.norm_sqr();
            }
            let mean = C32::new(sum.re * k, sum.im * k);
            let spread = power * k - mean.norm_sqr();
            if spread < least {
                (now, least) = (mean, spread);
            }
        }
        let dc = self.dc.map_or(now, |d| {
            C32::new(d.re + (now.re - d.re) / 8.0, d.im + (now.im - d.im) / 8.0)
        });
        self.dc = Some(dc);
        for x in new.iter_mut() {
            *x = *x - dc;
        }
        if let Some(nco) = &mut self.nco {
            nco.mix(new);
        }
        self.sums.copy_from_slice(&self.raw[..HOP]);
        for k in 1..self.len {
            for (s, x) in self.sums.iter_mut().zip(&self.raw[k..]) {
                *s += *x;
            }
        }
        let k = 1.0 / self.len as f32;
        for (m, s) in self.mag[self.ahead..].iter_mut().zip(&self.sums) {
            *m = s.norm_sqr().sqrt() * k;
        }
        self.raw.copy_within(HOP.., 0);
    }

    /// Mark the starts where four pulses stand out.
    fn find(&mut self) {
        let last = self.gaps[11] + self.contrast.len();
        let looks = &mut self.looks[..last];
        looks.copy_from_slice(&self.mag[..last]);
        for k in 1..self.look {
            for (l, m) in looks.iter_mut().zip(&self.mag[k..]) {
                *l += *m;
            }
        }
        let n = self.contrast.len();
        let at = |o: usize| &looks[o..o + n];
        let [p0, p1, p2, p3] = self.pulses.map(at);
        let g = self.gaps.map(at);
        for (i, c) in self.contrast.iter_mut().enumerate() {
            let on = p0[i] + p1[i] + p2[i] + p3[i];
            let off = (g[0][i] + g[1][i] + g[2][i] + g[3][i] + g[4][i] + g[5][i])
                + (g[6][i] + g[7][i] + g[8][i] + g[9][i] + g[10][i] + g[11][i]);
            // a lone strong pulse is no preamble: the weakest stands above the gaps too
            let least = p0[i].min(p1[i]).min(p2[i].min(p3[i]));
            let stands = (3.0 * on > CONTRAST * off) & (12.0 * least > off);
            *c = if stands { on - off / 3.0 } else { 0.0 };
        }
    }

    /// Read the frame that starts near `n`; where to look on, when there is one. One let go is counted.
    fn receive(&mut self, n: usize) -> Option<usize> {
        let mut missed = None;
        let next = self.read_frame(n, &mut missed);
        let at = self.base + n as i64;
        if let (None, Some(why), true) = (next, missed, at >= self.let_go) {
            // the same one is met again a sample or two further on
            self.let_go = at + (self.chip * (PREAMBLE + 16 * SHORT) as f64) as i64;
            *match why {
                Missed::Doubtful => &mut self.counts.doubtful,
                Missed::Unproven => &mut self.counts.unproven,
                Missed::Interrogated => &mut self.counts.interrogated,
                Missed::Unmended => &mut self.counts.unmended,
            } += 1;
        }
        next
    }

    fn read_frame(&mut self, n: usize, missed: &mut Option<Missed>) -> Option<usize> {
        let steps = self.shapes.len();
        // the starts whose shape fits best, best first
        let mut best = [(f32::INFINITY, 0, 0); TRIES];
        for at in n.saturating_sub(1)..n + 1 {
            for (k, shape) in self.shapes.iter().enumerate() {
                let f = fit(&self.mag[at..], &shape.preamble);
                let miss = f.error / (f.height * f.height);
                if f.height > 0.0 && miss < best[TRIES - 1].0 {
                    best[TRIES - 1] = (miss, at, k);
                    let mut i = TRIES - 1;
                    while i > 0 && best[i].0 < best[i - 1].0 {
                        best.swap(i, i - 1);
                        i -= 1;
                    }
                }
            }
        }
        let mut damaged: Option<(Read, usize, usize)> = None;
        for (_, at, k) in best.into_iter().filter(|b| b.0 < MISFIT) {
            let read = self.shapes[k].read(&self.mag[at..]);
            let df = read.bytes[0] >> 3;
            let Some(len) = length(df) else { continue };
            let start = at as f64 + k as f64 / steps as f64;
            let now = (self.base as f64 + start) / self.rate;
            if !matches!(df, 11 | 17 | 18) {
                let known = |icao| self.tracker.proven(icao, now);
                match (Message::reply(&read.bytes[..len], known), read.firm(len)) {
                    (Some(m), true) => return Some(self.keep(&read, len, m, start, 0)),
                    (Some(_), false) => *missed = Some(Missed::Doubtful),
                    (None, true) => *missed = missed.or(Some(Missed::Unproven)),
                    (None, false) => {}
                }
                continue;
            }
            if let Some(m) = Message::read(&read.bytes[..len]) {
                // the answer to an interrogator leaves seven bits of the parity open, so it is
                // taken only from an aircraft already heard
                if m.interrogator == 0 || self.tracker.knows(m.icao) {
                    return Some(self.keep(&read, len, m, start, 0));
                }
                *missed = Some(Missed::Interrogated);
            } else if matches!(df, 17 | 18) && damaged.as_ref().is_none_or(|(d, ..)| read.error < d.error) {
                damaged = Some((read, at, k));
            }
        }
        let (mut read, at, k) = damaged?;
        let bit = damaged_bit(syndrome(&read.bytes))?;
        let doubt = read.sure[bit];
        if read.sure.iter().filter(|&&s| s <= doubt).count() > DOUBTFUL {
            return None;
        }
        read.bytes[bit / 8] ^= 0x80 >> (bit % 8);
        // a repair that makes another format of it is none
        let m = Message::read(&read.bytes)?;
        let start = at as f64 + k as f64 / steps as f64;
        if !read.firm(LONG) && !self.tracker.whole(m.icao, (self.base as f64 + start) / self.rate) {
            *missed = Some(Missed::Unmended);
            return None;
        }
        Some(self.keep(&read, LONG, m, start, 1))
    }

    fn keep(&mut self, read: &Read, len: usize, message: Message, start: f64, repaired: u32) -> usize {
        let at = (self.base as f64 + start) / self.rate;
        let mut bytes = [0; LONG];
        bytes[..len].copy_from_slice(&read.bytes[..len]);
        self.counts.frames += 1;
        self.counts.repaired += u64::from(repaired);
        let position = if repaired == 0 {
            self.tracker.take(&message, at)
        } else {
            self.tracker.take_repaired(&message, at)
        };
        self.frames.push(Frame {
            at,
            bytes,
            len,
            message,
            position,
            level_db: 20.0 * (read.fit.gap + read.fit.height).max(1e-10).log10(),
            confidence: read.sure[..8 * len].iter().copied().fold(1.0, f32::min),
            repaired,
        });
        // the next frame may follow at once: half a microsecond of grace
        (start + self.chip * (PREAMBLE + 16 * len - 1) as f64) as usize
    }
}

/// A frame's bits as the trellis read them.
#[derive(Clone, Debug)]
struct Read {
    bytes: [u8; LONG],
    /// How much nearer the samples lie to these bits than to the best others with this one
    /// turned, over what a clean bit gives: 1 is as sure as can be, 0 a coin's toss.
    sure: [f32; BITS],
    fit: Fit,
    /// The squared distance left, in pulse heights.
    error: f32,
}

impl Read {
    /// Whether the bits of its first `len` bytes are sure enough where the parity alone proves too little.
    fn firm(&self, len: usize) -> bool {
        let sure = &self.sure[..8 * len];
        sure.iter().sum::<f32>() >= REPLY_SURE * sure.len() as f32
    }
}

impl Shape {
    /// Decide the bits of the frame whose shape this is, from its first sample on.
    fn read(&self, x: &[f32]) -> Read {
        let fit = fit(x, &self.preamble);
        let scale = 1.0 / fit.height;
        // costs[k][p][b]: bit k is b after a bit p, against the same samples empty
        let mut costs = [[[0.0f32; 2]; 2]; BITS];
        let mut clean = [0.0f32; BITS];
        for (part, &x) in self.data.iter().zip(&x[self.first..]) {
            let y = (x - fit.gap) * scale;
            let [before, one, two] = part.of;
            let k = part.bit as usize;
            // a zero ends in a pulse, a one begins with it
            for (p, row) in costs[k].iter_mut().enumerate() {
                let left = if p == 0 { before } else { 0.0 };
                for (cost, half) in row.iter_mut().zip([two, one]) {
                    let miss = y - left - half;
                    *cost += miss * miss;
                }
            }
            clean[k] += (one - two) * (one - two) + before * before;
        }
        // the best way to each bit, and from each bit to the end
        let mut to = [[0.0f32; 2]; BITS];
        // the preamble ends in a gap, as a one does
        let mut way = [f32::INFINITY, 0.0];
        for (to, c) in to.iter_mut().zip(&costs) {
            way = [0, 1].map(|b| (way[0] + c[0][b]).min(way[1] + c[1][b]));
            *to = way;
        }
        let error = way[0].min(way[1]);
        let mut bytes = [0u8; LONG];
        let mut sure = [0.0f32; BITS];
        let mut rest = [0.0f32; 2];
        for k in (0..BITS).rev() {
            let [zero, one] = [0, 1].map(|b| to[k][b] + rest[b]);
            if one < zero {
                bytes[k / 8] |= 0x80 >> (k % 8);
            }
            sure[k] = ((one - zero).abs() / clean[k]).min(1.0);
            let c = &costs[k];
            rest = [0, 1].map(|p| (c[p][0] + rest[0]).min(c[p][1] + rest[1]));
        }
        Read { bytes, sure, fit, error }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::dsp::squitter::tests::hex;
    use crate::dsp::squitter::{crc24, AIRCRAFT, KNOWN_S};
    use crate::dsp::Sample;
    use crate::dsp::synth::{add_noise, quantise_int8, Aircraft, Burst, Squitters};

    /// The rates radios give, one of them no whole number of samples to a bit.
    const RATES: [u32; 4] = [2_000_000, 2_400_000, 8_000_000, 10_000_000];

    fn craft() -> Aircraft {
        Aircraft {
            icao: 0x4840D6,
            callsign: *b"KLM1023 ",
            category: 0xA3,
            lat: 52.0,
            lon: 4.5,
            altitude_ft: 37_000.0,
            speed_kt: 450.0,
            track_deg: 75.0,
            vertical_fpm: -1280.0,
            level_db: -20.0,
            carrier_hz: 0.0,
        }
    }

    fn burst(frame: &str, start: f64, level_db: f64) -> Burst {
        let bytes = hex(frame);
        let mut frame = [0; LONG];
        frame[..bytes.len()].copy_from_slice(&bytes);
        Burst { frame, len: bytes.len(), start, level_db, carrier_hz: 0.0, phase: 0.1 }
    }

    /// The bursts in `n` samples, with noise, and silence enough after them.
    fn sky(bursts: &[Burst], rate: u32, n: usize, noise_db: f64, seed: u64) -> Vec<C32> {
        let mut iq = vec![C32::default(); n + 2 * HOP + 4096];
        for b in bursts {
            b.add_to(&mut iq, 0, f64::from(rate));
        }
        add_noise(&mut iq, noise_db, seed);
        iq
    }

    fn receive(iq: &[C32], rate: u32) -> Vec<Frame> {
        ModeSReceiver::new(rate, 0.0).unwrap().process(iq).to_vec()
    }

    const CALLSIGN: &str = "8D4840D6202CC371C32CE0576098";
    const EVEN: &str = "8D40621D58C382D690C8AC2863A7";
    const ODD: &str = "8D40621D58C386435CC412692AD6";
    /// An all-call reply without an interrogator.
    const REPLY: &str = "5D4840D6F8740F";

    #[test]
    fn published_frames_are_received_at_every_rate_and_every_fraction_of_a_sample() {
        for rate in RATES {
            let fs = f64::from(rate);
            for k in 0..20 {
                let at = |ms: f64| (ms * 1e-3 * fs).floor() + f64::from(k) / 20.0;
                let bursts = [
                    burst(CALLSIGN, at(0.0), -10.0),
                    burst(EVEN, at(0.3), -30.0),
                    burst(ODD, at(0.6), -30.0),
                    burst(REPLY, at(0.9), -30.0),
                ];
                let iq = sky(&bursts, rate, at(1.0) as usize, -55.0, 7);
                let f = receive(&iq, rate);
                assert_eq!(f.len(), 4, "{rate} {k}: {f:?}");
                for (f, b) in f.iter().zip(&bursts) {
                    assert_eq!(f.bytes(), &b.frame[..b.len]);
                    assert!((f.at * fs - b.start).abs() < 0.12e-6 * fs, "{rate} {k}: {f:?}");
                    assert!((f64::from(f.level_db) - b.level_db).abs() < 1.5, "{rate} {k}: {f:?}");
                    assert_eq!(f.repaired, 0);
                }
                let (lat, lon) = f[2].position.unwrap();
                assert!((lat - 52.26578).abs() < 1e-5 && (lon - 3.93891).abs() < 1e-5);
            }
        }
    }

    /// A reply of format 5 that says squawk 7700, from this address.
    fn emergency(icao: u32) -> String {
        let data = [5 << 3, 0, 0x0A, 0xAA];
        let parity = crc24(&data) ^ icao;
        data.iter().map(|b| format!("{b:02X}")).collect::<String>() + &format!("{parity:06X}")
    }

    #[test]
    fn a_reply_is_taken_only_from_an_aircraft_that_proved_itself_lately() {
        let rate = 2_000_000;
        let fs = f64::from(rate);
        let own = emergency(0x4840D6);
        let bursts = [burst(&own, 0.1 * fs, -20.0), burst(CALLSIGN, 0.2 * fs, -20.0),
            burst(&own, 0.3 * fs, -20.0), burst(&emergency(0x4840D7), 0.4 * fs, -20.0)];
        let mut r = ModeSReceiver::new(rate, 0.0).unwrap();
        let first = r.process(&sky(&bursts, rate, (0.5 * fs) as usize, -50.0, 9)).to_vec();
        let said: Vec<_> = first.iter().map(|f| (f.message.df, f.message.icao, f.message.squawk)).collect();
        assert_eq!(said, [(17, 0x4840D6, None), (5, 0x4840D6, Some(7700))]);
        assert_eq!(first[1].bytes(), hex(&own));
        let c = r.counts();
        assert!(c.unproven >= 2 && c.doubtful == 0, "the first one and the stranger's are counted: {c:?}");
        // a minute later its word alone is worth nothing, however often it was believed
        let quiet = vec![C32::default(); rate as usize];
        let again = sky(&[burst(&own, 5000.0, -20.0)], rate, 9000, -50.0, 3);
        let mut heard = Vec::new();
        for second in 1..KNOWN_S as usize + 5 {
            r.process(&quiet);
            if second % 20 == 19 || second > KNOWN_S as usize {
                heard.extend(r.process(&again).iter().map(|_| second));
            }
        }
        assert_eq!(heard, [19, 39, 59]);
    }

    #[test]
    fn a_reply_is_not_believed_on_the_word_of_a_repaired_squitter() {
        let rate = 8_000_000;
        let squitter = burst(EVEN, 5_000.0, -20.0);
        let reply = emergency(0x40621D);
        let bursts = [squitter, burst(&reply, 7_000.0, -20.0)];
        let formats = |damaged: bool| -> Vec<u8> {
            let mut iq = sky(&bursts, rate, 10_000, -50.0, 3);
            if damaged {
                hurt(&mut iq, &squitter, rate, 40);
            }
            receive(&iq, rate).iter().map(|f| f.message.df).collect()
        };
        assert_eq!((formats(false), formats(true)), (vec![17, 5], vec![17]));
    }

    #[test]
    fn an_aircraft_on_the_ground_is_placed_when_the_receiver_knows_where_it_stands() {
        let rate = 2_400_000;
        let report = burst("8C4841753A8A35323FAEBDAC702D", 9_000.3, -20.0);
        let iq = sky(&[report], rate, 12_000, -50.0, 3);
        let place = |here| {
            let mut r = ModeSReceiver::new(rate, 0.0).unwrap();
            assert!(r.set_reference(here));
            r.process(&iq)[0].position
        };
        assert_eq!(place(None), None);
        let (lat, lon) = place(Some((51.99, 4.375))).unwrap();
        assert!((lat - 52.320607).abs() < 1e-5 && (lon - 4.734735).abs() < 1e-5);
        assert!(!ModeSReceiver::new(rate, 0.0).unwrap().set_reference(Some((0.0, 181.0))));
    }

    #[test]
    fn a_stream_cut_anywhere_gives_the_same_frames() {
        for rate in RATES {
            // frames across the ends of hops: the start, the preamble, the data and the last bit
            let long = 120e-6 * f64::from(rate);
            let ends = [0.0, 10.4, long / 2.0, long - 1.0, long + 2.3];
            let bursts: Vec<Burst> = (0..ends.len())
                .map(|k| burst(ODD, (2 * HOP * (k + 1)) as f64 - ends[k], -20.0))
                .collect();
            let iq = sky(&bursts, rate, 2 * HOP * 6, -45.0, 3);
            let whole = receive(&iq, rate);
            assert_eq!(whole.len(), ends.len(), "{rate}");
            for size in [1, 7, HOP - 1, HOP, HOP + 1, 3 * HOP + 5] {
                let mut r = ModeSReceiver::new(rate, 0.0).unwrap();
                let mut got = Vec::new();
                for c in iq.chunks(size) {
                    got.extend_from_slice(r.process(c));
                }
                assert_eq!(got, whole, "{rate} in pieces of {size}");
            }
        }
    }

    #[test]
    fn a_frame_is_out_within_the_latency() {
        for rate in RATES {
            for start in [0.0, 1000.3, 4095.9] {
                let b = burst(CALLSIGN, start, -20.0);
                let iq = sky(&[b], rate, 40_000, -60.0, 3);
                let mut r = ModeSReceiver::new(rate, 0.0).unwrap();
                let end = (start + 120e-6 * f64::from(rate)).ceil() as usize;
                assert_eq!(r.process(&iq[..end + r.latency()]).len(), 1, "{rate} {start}");
                assert_eq!(r.frames()[0].bytes(), &b.frame, "{rate} {start}");
            }
        }
    }

    #[test]
    fn a_sky_of_aircraft_is_read_as_they_fly() {
        for rate in RATES {
            let fs = f64::from(rate);
            let mut sky = Squitters::new(fs, 0.0);
            let crafts: Vec<Aircraft> = (0..5)
                .map(|i| Aircraft {
                    icao: 0xABC000 + i,
                    lat: [52.0, -33.9, 0.2, 78.2, -51.7][i as usize],
                    lon: [4.5, 151.2, -179.99, 15.6, -57.8][i as usize],
                    track_deg: 72.0 * f64::from(i) + 5.0,
                    carrier_hz: 2e5 * f64::from(i) - 4e5,
                    level_db: -12.0 - 3.0 * f64::from(i),
                    ..craft()
                })
                .collect();
            for c in &crafts {
                sky.add(*c);
            }
            sky.set_noise(-48.0, 5);
            let mut iq = Vec::new();
            sky.process((1.4 * fs) as usize, &mut iq);
            let got = receive(&iq, rate);
            assert!(got.len() as f64 > 0.75 * sky.sent() as f64, "{rate}: {} of {}", got.len(), sky.sent());
            for c in &crafts {
                let own = || got.iter().filter(|f| f.message.icao == c.icao);
                let called = own().find_map(|f| f.message.callsign).unwrap();
                assert_eq!(called, c.callsign);
                assert_eq!(own().find_map(|f| f.message.category), Some(0xA3));
                let v = own().find_map(|f| f.message.velocity).unwrap();
                assert!((v.speed_kt.unwrap() - 450.0).abs() < 1.0, "{v:?}");
                assert!((v.track_deg.unwrap() - c.track_deg).abs() < 0.15, "{v:?}");
                assert_eq!(v.vertical_fpm, Some(-1280.0));
                let mut fixes = 0;
                for f in own() {
                    let Some((lat, lon)) = f.position else { continue };
                    let (true_lat, true_lon, feet) = c.at(f.at);
                    // half a step of the report, 2.6 m north and at most 6 m east near the pole
                    assert!((lat - true_lat).abs() < 3e-5, "{rate} {f:?} {true_lat}");
                    let east = ((lon - true_lon + 540.0).rem_euclid(360.0) - 180.0).abs();
                    assert!(east * lat.to_radians().cos() < 6e-5, "{rate} {f:?} {true_lon}");
                    assert!((f.message.altitude.unwrap().feet - feet).abs() <= 12.6);
                    fixes += 1;
                }
                assert!(fixes > 0, "{rate} {:X}", c.icao);
            }
        }
    }

    #[test]
    fn what_a_radio_adds_does_not_stop_it() {
        let rate = 8_000_000;
        // its own carrier at the centre above the frames, and the channel off the centre
        for offset in [0.0, 1.5e6, -2.5e6] {
            let mut b = burst(EVEN, 30_000.4, -30.0);
            b.carrier_hz = offset;
            let mut iq = sky(&[b], rate, 40_000, -45.0, 3);
            for v in &mut iq {
                *v += C32::new(0.05, -0.03);
            }
            quantise_int8(&mut iq);
            iq[29_990] = C32::new(f32::NAN, 0.0);
            iq[33_000].im = f32::INFINITY;
            let mut r = ModeSReceiver::new(rate, offset).unwrap();
            let f = r.process(&iq);
            assert_eq!(f.len(), 1, "{offset}");
            assert_eq!(f[0].bytes(), &b.frame);
        }
    }

    /// `frame` in which bit `at` came out weak and the wrong way round.
    fn hurt(iq: &mut [C32], b: &Burst, rate: u32, at: usize) {
        let us = f64::from(rate) / 1e6;
        let from = (b.start + us * (8.0 + at as f64)).round() as usize;
        let half = (us / 2.0) as usize;
        for k in 0..half {
            let (one, two) = (iq[from + k], iq[from + half + k]);
            let mix = |a: C32, b: C32| a.scale(0.25) + b.scale(0.75);
            iq[from + k] = mix(one, two);
            iq[from + half + k] = mix(two, one);
        }
    }

    #[test]
    fn one_damaged_bit_is_repaired_and_two_drop_the_frame() {
        let rate = 8_000_000;
        let b = burst(EVEN, 5_000.0, -20.0);
        let with = |bits: &[usize]| {
            let mut iq = sky(&[b], rate, 10_000, -50.0, 3);
            for &at in bits {
                hurt(&mut iq, &b, rate, at);
            }
            let mut r = ModeSReceiver::new(rate, 0.0).unwrap();
            let f = r.process(&iq).to_vec();
            (f, r.counts())
        };
        for at in [8, 40, 71, 88, 111] {
            let (f, counts) = with(&[at]);
            assert_eq!(f.len(), 1, "{at}");
            assert_eq!((f[0].bytes(), f[0].repaired), (&b.frame[..], 1), "{at}");
            assert!(f[0].confidence < 0.6, "{at}: {}", f[0].confidence);
            assert_eq!((counts.frames, counts.repaired), (1, 1));
        }
        assert!(with(&[40, 71]).0.is_empty());
        // a bit that was sent wrong stands as clear as the others: that is no damage to repair
        let mut wrong = b;
        wrong.frame[6] ^= 1;
        assert!(receive(&sky(&[wrong], rate, 10_000, -50.0, 3), rate).is_empty());
    }

    /// 1000 weak squitters of one aircraft, heard whole a moment ago or never: what became of them.
    fn weak_repairs(rate: u32, snr_db: f64, heard: bool) -> Counts {
        let (gap, mut s) = (0.2e-3 * f64::from(rate), 11);
        let bursts: Vec<Burst> = (0..1000)
            .map(|k| Burst { phase: uniform(&mut s), carrier_hz: 1e6 * (2.0 * uniform(&mut s) - 1.0), ..burst(EVEN, gap * (k as f64 + 0.2 * uniform(&mut s)), -10.0) })
            .collect();
        let mut all = Counts::default();
        // each is the first its receiver meets
        for (k, b) in bursts.iter().enumerate() {
            let one = Burst { start: 1_000.0 + b.start.fract(), ..*b };
            let mut r = ModeSReceiver::new(rate, 0.0).unwrap();
            if heard {
                r.tracker.take(&Message::read(&hex(EVEN)).unwrap(), 0.0);
            }
            r.process(&sky(&[one], rate, 1_000 + gap as usize + 2 * HOP, -10.0 - snr_db, 3 + k as u64));
            let c = r.counts();
            all.frames += c.frames;
            all.repaired += c.repaired;
            all.unmended += c.unmended;
        }
        all
    }

    #[test]
    fn a_stranger_is_repaired_only_where_its_bits_are_sure() {
        let (known, stranger) = (weak_repairs(8_000_000, 4.0, true), weak_repairs(8_000_000, 4.0, false));
        println!("8 MS/s at 4 dB, of 1000: heard {known:?}, a stranger {stranger:?}");
        assert!(known.repaired > 0 && known.unmended == 0, "{known:?}");
        assert!(stranger.unmended > 0 && stranger.repaired > 0, "{stranger:?}");
        assert!(stranger.frames <= known.frames, "{known:?} {stranger:?}");
    }

    #[test]
    fn a_repair_that_makes_another_format_of_it_is_none() {
        // format 19, a military squitter nobody reads here, with a parity that holds
        let mut frame = [0x5A; LONG];
        frame[0] = 19 << 3;
        let parity = crc24(&frame[..11]);
        frame[11..].copy_from_slice(&parity.to_be_bytes()[1..]);
        let rate = 8_000_000;
        let b = Burst { frame, ..burst(EVEN, 5_000.0, -20.0) };
        let mut iq = sky(&[b], rate, 10_000, -50.0, 3);
        // the bit that tells it from format 17
        hurt(&mut iq, &b, rate, 3);
        let mut r = ModeSReceiver::new(rate, 0.0).unwrap();
        assert!(r.process(&iq).is_empty());
        assert!(r.counts().preambles > 0);
    }

    #[test]
    fn an_airspeed_says_which_it_is() {
        let rate = 2_400_000;
        // the published airspeed, and the same frame with the bit that says indicated
        let kind = |indicated: bool| {
            let mut b = burst("8DA05F219B06B6AF189400CBC33F", 5_000.3, -20.0);
            if indicated {
                b.frame[7] &= 0x7F;
                let parity = crc24(&b.frame[..11]);
                b.frame[11..].copy_from_slice(&parity.to_be_bytes()[1..]);
            }
            let row = receive(&sky(&[b], rate, 10_000, -50.0, 3), rate)[0].row();
            (row[13], row[16])
        };
        assert_eq!((kind(true), kind(false)), ((375.0, 1.0), (375.0, 2.0)));
    }

    #[test]
    fn of_two_frames_that_overlap_the_stronger_is_read() {
        for rate in RATES {
            let us = f64::from(rate) / 1e6;
            for apart in [3.3, 20.0, 60.7, 115.0] {
                for (first, second) in [(-20.0, -34.0), (-34.0, -20.0)] {
                    let a = burst(EVEN, 9_000.2, first);
                    let mut b = burst(CALLSIGN, 9_000.2 + apart * us, second);
                    b.carrier_hz = 3e5;
                    let f = receive(&sky(&[a, b], rate, 12_000, -60.0, 3), rate);
                    let strong = if first > second { a } else { b };
                    assert!(f.iter().any(|f| f.bytes() == strong.frame), "{rate} {apart} {first}");
                    assert!(f.iter().all(|f| f.bytes() == a.frame || f.bytes() == b.frame));
                }
            }
            // one right after the other: both
            let next = burst(CALLSIGN, 9_000.2 + 120.5 * us, -20.0);
            let two = [burst(EVEN, 9_000.2, -20.0), next];
            assert_eq!(receive(&sky(&two, rate, 12_000, -60.0, 3), rate).len(), 2, "{rate}");
        }
    }

    #[test]
    fn a_reply_to_an_interrogator_is_taken_only_from_an_aircraft_already_heard() {
        let rate = 2_400_000;
        let answer = |at| burst("5D484FDEA248F5", at, -20.0);
        let mut own = craft();
        own.icao = 0x484FDE;
        let known = Burst { frame: own.identification(), len: LONG, ..answer(10_000.0) };
        let mut r = ModeSReceiver::new(rate, 0.0).unwrap();
        let f = r.process(&sky(&[answer(1_000.0), known, answer(20_000.0)], rate, 25_000, -50.0, 3)).to_vec();
        assert_eq!((f.len(), r.counts().interrogated), (2, 1));
        assert_eq!((f[1].message.interrogator, f[1].bytes().len()), (22, SHORT));
    }

    #[test]
    fn rates_and_channels_outside_the_band_are_refused() {
        for (rate, offset, ok) in [
            (2_000_000, 0.0, true),
            (1_999_999, 0.0, false),
            (24_000_000, -11e6, true),
            (24_000_001, 0.0, false),
            (8_000_000, 3e6, true),
            (8_000_000, 3.1e6, false),
            (8_000_000, f64::NAN, false),
        ] {
            assert_eq!(ModeSReceiver::new(rate, offset).is_some(), ok, "{rate} {offset}");
        }
    }

    fn uniform(s: &mut u64) -> f64 {
        *s ^= *s << 13;
        *s ^= *s >> 7;
        *s ^= *s << 17;
        (*s >> 11) as f64 / (1u64 << 53) as f64
    }

    /// Of `n` frames whose pulses stand `snr_db` over the noise of the whole band, each from a
    /// fraction of a sample and on a carrier up to `off_hz` away: the share received, and how
    /// many frames came that were not sent.
    fn rate_at(rate: u32, snr_db: f64, off_hz: f64, n: usize) -> (f64, usize) {
        let mut s = 0x9E37_79B9 ^ u64::from(rate) << 8 ^ snr_db.to_bits();
        let gap = 0.2e-3 * f64::from(rate);
        let bursts: Vec<Burst> = (0..n)
            .map(|k| {
                let mut a = craft();
                a.icao = (uniform(&mut s) * 16_777_215.0) as u32;
                a.lat = 120.0 * uniform(&mut s) - 60.0;
                a.lon = 360.0 * uniform(&mut s) - 180.0;
                let frame = match k % 3 {
                    0 => a.identification(),
                    1 => a.velocity(),
                    _ => a.position(0.0, k % 2 == 0),
                };
                Burst {
                    frame,
                    len: LONG,
                    start: gap * (k as f64 + 0.2 * uniform(&mut s)),
                    level_db: -10.0,
                    carrier_hz: off_hz * (2.0 * uniform(&mut s) - 1.0),
                    phase: uniform(&mut s),
                }
            })
            .collect();
        let iq = sky(&bursts, rate, (gap * n as f64) as usize, -10.0 - snr_db, 3);
        let got = receive(&iq, rate);
        let sent = |f: &&Frame| bursts.iter().any(|b| b.frame == f.bytes());
        let right = got.iter().filter(sent).count();
        (right as f64 / n as f64, got.len() - right)
    }

    #[test]
    fn weak_frames_are_received_at_the_measured_rates() {
        // measured with 1000 frames (just dsp-bench): 98.9, 99.6, 96.2 and 76.6 %
        for (rate, snr_db, least) in [
            (8_000_000, 6.0, 0.96),
            (10_000_000, 6.0, 0.96),
            (2_400_000, 14.0, 0.92),
            (2_000_000, 14.0, 0.68),
        ] {
            let (share, wrong) = rate_at(rate, snr_db, 1e6, 300);
            assert!(share >= least, "{rate} at {snr_db} dB: {share}");
            assert_eq!(wrong, 0, "{rate}");
        }
    }

    /// The frames found in `seconds` of nothing but noise.
    fn invented(rate: u32, seconds: usize, seed: u64) -> Counts {
        let mut r = ModeSReceiver::new(rate, 0.0).unwrap();
        for k in 0..4 * seconds {
            let mut iq = vec![C32::default(); rate as usize / 4];
            add_noise(&mut iq, -30.0, seed + k as u64);
            r.process(&iq);
        }
        r.counts()
    }

    #[test]
    fn noise_alone_gives_no_frame() {
        for rate in RATES {
            let c = invented(rate, 2, 77);
            assert!(c.preambles > 1000 && c.frames == 0, "{rate}: {c:?}");
        }
    }

    /// The replies that `seconds` of nothing but noise make up of a sky of 512 aircraft, all proven.
    fn made_up(rate: u32, seconds: usize, seed: u64) -> (usize, Counts) {
        let mut r = ModeSReceiver::new(rate, 0.0).unwrap();
        let mut s = seed;
        let known: Vec<Message> = (0..AIRCRAFT)
            .map(|_| {
                let icao = 1 + (uniform(&mut s) * 16_777_214.0) as u32;
                Message::read(&Aircraft { icao, ..craft() }.velocity()).unwrap()
            })
            .collect();
        let mut n = 0;
        for k in 0..4 * seconds {
            for m in &known {
                r.tracker.take(m, k as f64 / 4.0);
            }
            let mut iq = vec![C32::default(); rate as usize / 4];
            add_noise(&mut iq, -30.0, seed + k as u64);
            n += r.process(&iq).len();
        }
        (n, r.counts())
    }

    #[test]
    fn noise_makes_up_no_reply_of_a_full_sky() {
        // the doubtful ones are those that would be taken were no certainty asked for, so the run is
        // long enough to have met some
        let (n, counts) = made_up(2_000_000, 40, 5);
        assert!(n == 0 && counts.doubtful >= 3, "{n} made up, {counts:?}");
    }

    #[test]
    fn a_weak_reply_is_read_as_often_as_a_squitter() {
        // a short reply has half the bits to lose, so it is read at least as often as a long squitter
        for (rate, snr_db, least) in [(8_000_000, 6.0, 0.96), (2_400_000, 14.0, 0.92), (2_000_000, 14.0, 0.68)] {
            let gap = 0.2e-3 * f64::from(rate);
            let mut s = 11;
            let reply = emergency(0x40621D);
            let place = |k: usize, s: &mut u64| gap * (k as f64 + 0.2 * uniform(s));
            let bursts: Vec<Burst> = (0..300)
                .map(|k| Burst { carrier_hz: 1e6 * (2.0 * uniform(&mut s) - 1.0), phase: uniform(&mut s), ..burst(&reply, place(k, &mut s), -10.0) })
                .collect();
            let iq = sky(&bursts, rate, (gap * 300.0) as usize, -10.0 - snr_db, 3);
            let mut r = ModeSReceiver::new(rate, 0.0).unwrap();
            r.tracker.take(&Message::read(&hex(EVEN)).unwrap(), 0.0);
            let got = r.process(&iq).iter().filter(|f| f.bytes() == hex(&reply)).count();
            assert!(got as f64 >= least * 300.0, "{rate} at {snr_db} dB: {got} of 300");
        }
    }

    /// How many frames `READS` readings of noise may make up, reckoned before the run. A reading of noise passes
    /// for an answer when the 24 bits it gives are the address of one of the aircraft known, so of N readings
    /// N * AIRCRAFT / 2^24 pass. To these come the squitters: at most 0.014 whole and 0.001 repaired in 40 s.
    /// That is 3.05 in all, and by Poisson's law more than 10 come once in 3000 runs.
    #[test]
    #[ignore = "five minutes of the air, on up to four threads (just dsp-noise, which CI runs)"]
    fn long_noise_makes_up_no_more_than_was_reckoned() {
        const RUNS: u64 = 8;
        const READS: f64 = 11_986.0 * RUNS as f64; // sure enough and of an address nobody proved, in 40 s with seed 5
        const MOST: usize = 10;
        let expected = READS * AIRCRAFT as f64 / f64::from(1 << 24) + 0.015 * RUNS as f64;
        let (mut term, mut within) = ((-expected).exp(), 0.0);
        for k in 0..=MOST {
            within += term;
            term *= expected / (k + 1) as f64;
        }
        assert!(1.0 - within < 1e-3, "{expected:.2} expected: a false alarm in {:.0} runs", 1.0 / (1.0 - within));
        // a run takes 160 seeds one after another, so these share none
        let threads = std::thread::available_parallelism().map_or(1, |n| n.get().min(4)) as u64;
        let mut runs: Vec<_> = std::thread::scope(|s| {
            let started: Vec<_> = (0..threads)
                .map(|t| {
                    let mine = (1..=RUNS).filter(move |k| k % threads == t);
                    s.spawn(move || mine.map(|k| (k, made_up(2_000_000, 40, 1000 * k))).collect::<Vec<_>>())
                })
                .collect();
            started.into_iter().flat_map(|h| h.join().unwrap()).collect()
        });
        runs.sort_by_key(|r| r.0);
        let n: usize = runs.iter().map(|(_, (n, _))| n).sum();
        let reads: u64 = runs.iter().map(|(_, (_, c))| c.unproven).sum();
        println!("mode-s, {} s of noise with {AIRCRAFT} aircraft known: {n} made up, {expected:.2} expected, {MOST} allowed, {reads} readings", 40 * RUNS);
        for (k, (n, counts)) in &runs {
            println!("  seed {}: {n} made up, {counts:?}", 1000 * k);
        }
        assert!(n <= MOST, "{n} made up where {expected:.2} were expected");
        // the bound holds for as many readings as it was reckoned from
        assert!((reads as f64 / READS - 1.0).abs() < 0.05, "{reads} readings, not {READS}");
    }

    #[test]
    #[ignore = "a measurement (just dsp-bench)"]
    fn throughput_in_a_crowded_sky_and_of_one_message() {
        /// The seconds of the quickest of some runs: the others waited for a busy machine.
        fn quickest(mut run: impl FnMut()) -> f64 {
            let one = |_| {
                let t = std::time::Instant::now();
                run();
                t.elapsed().as_secs_f64()
            };
            (0..7).map(one).fold(f64::INFINITY, f64::min)
        }
        // 200 aircraft near and far, some nine hundred frames a second, many over one another
        for rate in [2_000_000u32, 10_000_000] {
            let mut sky = Squitters::new(f64::from(rate), 0.0);
            for i in 0..200 {
                let far = f64::from(i % 20);
                sky.add(Aircraft { icao: 1000 + i, lat: 50.0 + far / 10.0, level_db: -15.0 - 1.5 * far, ..craft() });
            }
            sky.set_noise(-45.0, 11);
            let mut iq = Vec::new();
            sky.process(2 * rate as usize, &mut iq);
            quantise_int8(&mut iq);
            let mut counts = Counts::default();
            let times = 2.0 / quickest(|| {
                let mut r = ModeSReceiver::new(rate, 0.0).unwrap();
                for c in iq.chunks(131_072) {
                    r.process(c);
                }
                counts = r.counts();
            });
            println!("mode-s {rate} S/s, crowded: {times:.1} times real time; {} sent, {counts:?}", sky.sent());
            // slower than the radio, it would lose samples
            assert!(times > 1.0, "{rate}: {times:.2} times real time");
        }
        let squitters = [CALLSIGN, EVEN, "8D485020994409940838175B284F", "8C4841753A8A35323FAEBDAC702D"].map(hex);
        let replies = ["2000171806A983", "2A00516D492B80", "A000083E202CC371C31DE0AA1CCF"].map(hex);
        let time = |what: &str, frames: &[Vec<u8>], read: &dyn Fn(&[u8]) -> bool| {
            const ROUNDS: usize = 20_000;
            let s = quickest(|| assert!((0..ROUNDS).all(|_| frames.iter().all(|f| read(std::hint::black_box(f))))));
            let ns = s * 1e9 / (ROUNDS * frames.len()) as f64;
            println!("mode-s, one {what} read: {ns:.0} ns");
            assert!(ns < 5_000.0, "{what}: {ns:.0} ns");
        };
        time("squitter", &squitters, &|f| std::hint::black_box(Message::read(f)).is_some());
        time("reply", &replies, &|f| std::hint::black_box(Message::reply(f, |_| true)).is_some());
    }

    #[test]
    #[ignore = "a measurement (just dsp-bench)"]
    fn throughput_of_the_mode_s_receiver_and_its_decode_rates() {
        for off in [0.0, 1e6] {
            for rate in RATES {
                let row: Vec<String> = (4..=16)
                    .step_by(2)
                    .map(|snr| {
                        let (r, wrong) = rate_at(rate, f64::from(snr), off, 1000);
                        format!("{snr} dB {:5.1} %{}", 100.0 * r, "!".repeat(wrong))
                    })
                    .collect();
                println!("mode-s {rate} S/s, carrier within {off} Hz: {}", row.join(", "));
            }
        }
        for (rate, snr) in [(2_000_000, 12.0), (2_000_000, 14.0), (2_400_000, 14.0), (8_000_000, 4.0), (8_000_000, 6.0)] {
            for heard in [true, false] {
                println!("mode-s {rate} S/s at {snr} dB, 1000 squitters of one heard whole {heard}: {:?}", weak_repairs(rate, snr, heard));
            }
        }
        for rate in [2_400_000, 8_000_000] {
            println!("mode-s {rate} S/s, 120 s of noise: {:?}", invented(rate, 120, 1));
            println!("mode-s {rate} S/s, 60 s of noise with 512 aircraft known, replies made up: {:?}", made_up(rate, 60, 1));
        }
        for (rate, planes) in [(8_000_000u32, 0), (8_000_000, 40), (8_000_000, 200), (2_400_000, 40), (20_000_000, 40)] {
            let mut sky = Squitters::new(f64::from(rate), 0.0);
            for i in 0..planes {
                let far = f64::from(i % 20);
                sky.add(Aircraft { icao: 1000 + i, lat: 50.0 + far / 10.0, level_db: -15.0 - 1.5 * far, ..craft() });
            }
            sky.set_noise(-45.0, 11);
            let mut iq = Vec::new();
            sky.process(2 * rate as usize, &mut iq);
            quantise_int8(&mut iq);
            let mut r = ModeSReceiver::new(rate, 0.0).unwrap();
            let t = std::time::Instant::now();
            for c in iq.chunks(131_072) {
                r.process(c);
            }
            let s = t.elapsed().as_secs_f64();
            println!("mode-s {rate} S/s, {planes} aircraft: {:.0} MS/s, {:.1} times real time; {} sent, {:?}",
                iq.len() as f64 / s / 1e6, 2.0 / s, sky.sent(), r.counts());
        }
    }
}
