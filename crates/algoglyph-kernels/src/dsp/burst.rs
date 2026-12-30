//! Short on-off keyed bursts anywhere in a band, as remotes, door contacts and thermometers send
//! them near 433.92 and 868 MHz: [`BurstReceiver`] finds each, says where it lies and gives the
//! lengths of its pulses and gaps, which is all a decoder of such a device needs.
//!
//! The receiver
//!
//! 1. looks at the band in frames of about a quarter of a millisecond, and knows the noise of every
//!    bin; a bin that stands out opens a burst at its frequency;
//! 2. mixes that frequency to zero from two frames before, so the first pulse is whole, and keeps
//!    the amplitude through a filter about 45 kHz wide, which a cheap transmitter's drift allows;
//! 3. closes the burst when its frequency has been quiet for [`QUIET_S`], longer than the pause
//!    between two repeats of a frame, and finds the two levels the amplitude keeps to;
//! 4. cuts it halfway between them. The filter is symmetric, so a cut at half height leaves a
//!    pulse as long as it was; the crossing is placed between samples.
//!
//! What keeps to one level (a carrier, frequency keying, a voice) is refused, and a carrier that
//! stays becomes part of the noise its bin is known by.
//!
//! The stream is worked through in frames counted from its first sample, so it gives the same
//! bursts cut into pieces of any length.

use super::fft::Fft;
use super::nco::Nco;
use super::C32;

/// The sample rates a receiver takes, in Hz.
pub const RATES: (u32, u32) = (250_000, 24_000_000);
/// A burst ends when its frequency has been quiet this long, in seconds.
pub const QUIET_S: f64 = 0.025;
/// The longest burst, in seconds. A longer one is given in parts, each marked as cut.
pub const LONGEST_S: f64 = 1.25;
/// The fewest pulses and gaps that make a burst.
pub const FEWEST_RUNS: usize = 8;
/// The most bursts followed at once.
pub const AT_ONCE: usize = 8;
/// Two transmitters nearer than this, in Hz, are taken for one.
pub const APART_HZ: f64 = 75_000.0;
/// How far a bin must stand out of its noise, in dB, unless [`BurstReceiver::set_opening`] says
/// otherwise: here noise alone opens one about once in two minutes at 2 MS/s, and what it opens
/// has no two levels.
pub const OPENS_DB: f64 = 13.0;

/// The amplitude's sample, in seconds, before a rate rounds it.
const STEP_S: f64 = 5e-6;
/// The steps of each of the two averages the amplitude is taken through.
const AVERAGE: usize = 4;
/// The averages' delay, in steps: a step's middle, then half of each average.
const DELAY: f64 = 0.5 + (AVERAGE - 1) as f64;
/// Frames mixed again from before the one that opened a burst.
const BEFORE: usize = 2;
/// A bin this far under the strongest that stands out in the frame is that one's own splatter.
const SPLATTER: f32 = 1e-3;
/// The bins about 0 Hz that hold the radio's own DC.
const DC_BINS: usize = 2;
/// The frames that teach the noise before a bin may open a burst.
const LEARNING: u32 = 16;
/// The upper level must be this many times the lower.
const CONTRAST: f32 = 2.5;
/// Half the dead zone about the cut, as a share of the height between the levels.
const DEAD_ZONE: f32 = 0.12;
/// A run shorter than this, in microseconds, is a splinter of noise.
const SPLINTER_US: f32 = 40.0;

/// A burst received.
#[derive(Clone, Debug, PartialEq)]
pub struct Burst {
    /// Seconds from the stream's first sample to the first pulse.
    pub at: f64,
    /// Its carrier, in Hz from the band's centre.
    pub hz: f64,
    /// The height of its pulses, dBFS.
    pub level_db: f32,
    /// How far the pulses stand out of the gaps, dB.
    pub snr_db: f32,
    /// It was longer than [`LONGEST_S`]: this is a part.
    pub cut: bool,
    /// Its pulses and gaps in turn, in microseconds, a pulse first and last.
    pub runs: Vec<f32>,
}

/// What a receiver has met since it was made.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Counts {
    /// Places in the band that stood out.
    pub opened: u64,
    /// Those that were bursts.
    pub bursts: u64,
}

/// What the receiver sees at one frequency, burst or not ([`BurstReceiver::watch`]).
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Watched {
    /// Seconds between two frames, the first beginning with the stream.
    pub frame_s: f64,
    /// Each frame's power in the bin about the frequency that stands out most, a carrier of full
    /// scale being 1.
    pub levels: Vec<f32>,
    /// The power at which that bin opens a burst; infinite while the noise is still learnt.
    pub opens: Vec<f32>,
    /// Seconds from the stream's first sample to the first amplitude, and between two.
    pub from_s: f64,
    pub step_s: f64,
    /// The amplitude the runs are cut from, full scale being 1.
    pub amplitude: Vec<f32>,
}

#[derive(Clone, Debug)]
struct Watch {
    open: Open,
    levels: Vec<f32>,
    opens: Vec<f32>,
}

/// A place in the band being followed.
#[derive(Clone, Debug)]
struct Open {
    hz: f64,
    nco: Nco,
    /// The sum of the step under way, and the samples in it.
    sum: C32,
    summed: usize,
    /// The last steps, and their averages.
    steps: [C32; AVERAGE],
    means: [C32; AVERAGE],
    at: usize,
    before: C32,
    /// The sum of each step times the one before, turned back: its angle is what `hz` missed.
    turn: C32,
    amplitude: Vec<f32>,
    /// The stream's sample at which `amplitude` begins.
    from: i64,
    /// The frames since it was last heard.
    quiet: usize,
}

/// A receiver of on-off keyed bursts from a stream of IQ.
#[derive(Clone, Debug)]
pub struct BurstReceiver {
    rate: f64,
    fft: Fft<f32>,
    window: Vec<f32>,
    /// The last frames, [`BEFORE`] of them old, then the one being filled.
    raw: Vec<C32>,
    filled: usize,
    re: Vec<f32>,
    im: Vec<f32>,
    /// The frame's power and the noise of each bin, lowest frequency first.
    power: Vec<f32>,
    noise: Vec<f32>,
    frames: u32,
    /// The frames that still begin the noise afresh.
    begins: u32,
    /// The magnitude of each bin that holds the radio's own DC, a frame ago.
    centre: [f32; 2 * DC_BINS + 1],
    /// How far each went up or down since, as a power.
    moved: [f32; 2 * DC_BINS + 1],
    /// How far those bins have swung lately, as a power, and the frames since they last did.
    swing: f32,
    still: usize,
    /// Samples in a step of the amplitude.
    down: usize,
    /// How a bin's noise grows in one frame while something stands on it: twofold in a second.
    grows: f32,
    quiet: usize,
    longest: usize,
    /// The stream's sample at `raw[0]`.
    base: i64,
    open: Vec<Open>,
    spare: Vec<Open>,
    mixed: Vec<C32>,
    bursts: Vec<Burst>,
    counts: Counts,
    /// How many times its noise a bin's power must be to open a burst.
    opens: f32,
    watch: Option<Box<Watch>>,
}

impl BurstReceiver {
    /// A receiver for a stream at `rate`, within [`RATES`]. `None` for another rate.
    pub fn new(rate: u32) -> Option<Self> {
        if !(RATES.0..=RATES.1).contains(&rate) {
            return None;
        }
        let fs = f64::from(rate);
        let size = ((fs * 256e-6) as usize).next_power_of_two().max(64);
        let down = ((fs * STEP_S).round() as usize).max(1);
        let window = (0..size)
            .map(|i| {
                let w = core::f64::consts::TAU * (i as f64 + 0.5) / size as f64;
                (0.5 - 0.5 * w.cos()) as f32
            })
            .collect();
        let frame_s = size as f64 / fs;
        Some(Self {
            rate: fs,
            fft: Fft::new(size)?,
            window,
            raw: vec![C32::default(); (BEFORE + 1) * size],
            filled: 0,
            re: vec![0.0; size],
            im: vec![0.0; size],
            power: vec![0.0; size],
            noise: vec![0.0; size],
            frames: 0,
            begins: 1,
            centre: [0.0; 2 * DC_BINS + 1],
            moved: [0.0; 2 * DC_BINS + 1],
            swing: 0.0,
            still: 0,
            down,
            grows: 2f64.powf(frame_s) as f32,
            quiet: (QUIET_S / frame_s).ceil() as usize,
            longest: (LONGEST_S * fs) as usize / down,
            base: -((BEFORE * size) as i64),
            open: Vec::with_capacity(AT_ONCE),
            spare: Vec::with_capacity(AT_ONCE),
            mixed: vec![C32::default(); size],
            bursts: Vec::new(),
            counts: Counts::default(),
            opens: power_of(OPENS_DB),
            watch: None,
        })
    }

    /// Open a burst where a bin stands `db` out of its noise instead of [`OPENS_DB`]. Lower hears
    /// weaker bursts and follows more noise, at most [`AT_ONCE`] places of it.
    pub fn set_opening(&mut self, db: f64) {
        self.opens = power_of(db);
    }

    /// Keep what the receiver sees at `hz` from the frame now being filled on, for as long as it
    /// is fed: a picture of a short record, never of an endless stream. It changes no burst.
    pub fn watch(&mut self, hz: f64) {
        let mut open = Open::empty(0);
        open.start(hz, self.rate, self.base + (BEFORE * self.window.len()) as i64);
        self.watch = Some(Box::new(Watch { open, levels: Vec::new(), opens: Vec::new() }));
    }

    /// What [`BurstReceiver::watch`] kept so far. `None` when it was not asked.
    pub fn watched(&self) -> Option<Watched> {
        let w = self.watch.as_ref()?;
        Some(Watched {
            frame_s: self.window.len() as f64 / self.rate,
            levels: w.levels.clone(),
            opens: w.opens.clone(),
            from_s: (w.open.from as f64 + (1.0 - DELAY) * self.down as f64) / self.rate,
            step_s: self.down as f64 / self.rate,
            amplitude: w.open.amplitude.clone(),
        })
    }

    /// The samples after a burst's last pulse that may pass before it is out.
    pub fn latency(&self) -> usize {
        (self.quiet + 2) * self.window.len()
    }

    /// What it has met since it was made.
    pub fn counts(&self) -> Counts {
        self.counts
    }

    /// The bursts of the last [`BurstReceiver::process`], in the order they ended.
    pub fn bursts(&self) -> &[Burst] {
        &self.bursts
    }

    /// Feed `iq`, of any length; the bursts it completed.
    pub fn process(&mut self, mut iq: &[C32]) -> &[Burst] {
        self.bursts.clear();
        let size = self.window.len();
        while !iq.is_empty() {
            let (now, later) = iq.split_at(iq.len().min(size - self.filled));
            let at = BEFORE * size + self.filled;
            for (to, x) in self.raw[at..].iter_mut().zip(now) {
                *to = x.or_silence();
            }
            self.filled += now.len();
            if self.filled == size {
                self.filled = 0;
                self.frame();
            }
            iq = later;
        }
        &self.bursts
    }

    /// One whole frame lies at the end of `raw`.
    fn frame(&mut self) {
        let size = self.window.len();
        self.look();
        self.swing();
        self.see();
        self.begin();
        let first = size / 2 - DC_BINS;
        for i in (0..self.open.len()).rev() {
            let (bin, reach) = (self.bin(self.open[i].hz), self.bins(APART_HZ / 4.0));
            // what stands still in the middle is no one sending, and would keep a burst from ending
            let heard = (bin.saturating_sub(reach)..=(bin + reach).min(size - 1)).any(|k| {
                let middle = self.moved.get(k.wrapping_sub(first));
                *middle.unwrap_or(&self.power[k]) > self.opens * self.noise[k]
            });
            let o = &mut self.open[i];
            o.quiet = if heard { 0 } else { o.quiet + 1 };
            o.take(&self.raw[BEFORE * size..], &mut self.mixed, self.down);
            let full = o.amplitude.len() >= self.longest;
            if full || o.quiet >= self.quiet {
                let mut o = self.open.swap_remove(i);
                if let Some(b) = o.burst(self.rate, self.down, full) {
                    self.counts.bursts += 1;
                    self.bursts.push(b);
                }
                o.amplitude.clear();
                self.spare.push(o);
            }
        }
        if self.frames >= LEARNING {
            self.find();
        }
        self.learn();
        self.raw.copy_within(size.., 0);
        self.base += size as i64;
    }

    /// The frame's power, bin by bin.
    fn look(&mut self) {
        let size = self.window.len();
        let frame = &self.raw[BEFORE * size..];
        for (i, (x, w)) in frame.iter().zip(&self.window).enumerate() {
            self.re[i] = x.re * w;
            self.im[i] = x.im * w;
        }
        self.fft.forward(&mut self.re, &mut self.im);
        for (k, p) in self.power.iter_mut().enumerate() {
            let at = (k + size / 2) % size;
            *p = self.re[at] * self.re[at] + self.im[at] * self.im[at];
        }
    }

    /// How far the middle of the band goes up and down. The radio's own DC and a steady carrier keep
    /// their magnitude, wherever they turn; a signal keyed there does not, and stays known as one
    /// for as long as a burst may pause.
    fn swing(&mut self) {
        let first = self.power.len() / 2 - DC_BINS;
        for (i, p) in self.power[first..=first + 2 * DC_BINS].iter().enumerate() {
            let (now, before) = (p.sqrt(), self.centre[i]);
            let went = if self.frames > 0 { now - before } else { 0.0 };
            self.moved[i] = went * went;
            self.centre[i] = now;
        }
        let most = self.moved.iter().fold(0f32, |a, &m| a.max(m));
        self.still += 1;
        if most > self.swing / 2.0 {
            self.swing = self.swing.max(most);
            self.still = 0;
        } else if self.still > self.quiet {
            self.swing = most;
            self.still = 0;
        }
    }

    /// The watched frequency's part of the frame, as the bins about it are judged below.
    fn see(&mut self) {
        let Some(mut w) = self.watch.take() else { return };
        let size = self.window.len();
        let (bin, reach) = (self.bin(w.open.hz), self.bins(APART_HZ / 4.0));
        let out = |k: &usize| self.power[*k] / self.noise[*k].max(f32::MIN_POSITIVE);
        let k = (bin.saturating_sub(reach)..=(bin + reach).min(size - 1))
            .max_by(|a, b| out(a).total_cmp(&out(b)))
            .expect("the reach holds the bin itself");
        // a carrier of full scale sums the window, whose mean is a half
        let full = (size * size) as f32 / 4.0;
        w.levels.push(self.power[k] / full);
        w.opens.push(if self.frames >= LEARNING { self.opens * self.noise[k] / full } else { f32::INFINITY });
        w.open.take(&self.raw[BEFORE * size..], &mut self.mixed, self.down);
        self.watch = Some(w);
    }

    fn bin(&self, hz: f64) -> usize {
        let size = self.window.len() as f64;
        (hz / self.rate * size + size / 2.0)
            .round()
            .clamp(0.0, size - 1.0) as usize
    }

    fn bins(&self, hz: f64) -> usize {
        (hz / self.rate * self.window.len() as f64).ceil() as usize
    }

    /// Open a burst wherever a bin stands out that no open one explains.
    fn find(&mut self) {
        let (size, apart) = (self.window.len(), self.bins(APART_HZ));
        // what is known as noise splatters steadily, and its splatter is known as noise with it
        let out = |k: usize| {
            k.abs_diff(size / 2) > DC_BINS && self.power[k] > self.opens * self.noise[k]
        };
        // of the middle only what is keyed there splatters, and no more than stands there now
        let middle = &self.power[size / 2 - DC_BINS..=size / 2 + DC_BINS];
        let keyed = middle.iter().fold(0f32, |a, &p| a.max(p)).min(self.swing);
        let strongest = (0..size).filter(|&k| out(k)).fold(keyed, |a, k| a.max(self.power[k]));
        while self.open.len() < AT_ONCE {
            let mut best: Option<usize> = None;
            for k in 0..size {
                let p = self.power[k];
                if p > self.opens * self.noise[k]
                    && k.abs_diff(size / 2) > DC_BINS
                    && p > SPLATTER * strongest
                    && best.is_none_or(|b| p > self.power[b])
                    && self.open.iter().all(|o| self.bin(o.hz).abs_diff(k) > apart)
                {
                    best = Some(k);
                }
            }
            let Some(k) = best else { return };
            let hz = (k as f64 - (size / 2) as f64) * self.rate / size as f64;
            let mut o = self
                .spare
                .pop()
                .unwrap_or_else(|| Open::empty(self.longest));
            o.start(hz, self.rate, self.base);
            for frame in self.raw.chunks_exact(size) {
                o.take(frame, &mut self.mixed, self.down);
            }
            self.open.push(o);
            self.counts.opened += 1;
        }
    }

    /// Take the noise from the middle bin of the first frame that has any: the mean of noise is its
    /// median over ln 2.
    fn begin(&mut self) {
        if self.begins == 0 {
            return;
        }
        let mut sorted = self.power.clone();
        let mid = sorted.len() / 2;
        let (_, m, _) = sorted.select_nth_unstable_by(mid, f32::total_cmp);
        self.noise
            .fill((*m / core::f32::consts::LN_2).max(f32::MIN_POSITIVE));
        // the first frame after silence may be silence for the most part, so the next begins again
        self.begins = if self.silent() { 2 } else { self.begins - 1 };
    }

    /// Nothing at all came in: a radio that is starting or pausing, or samples that were none.
    fn silent(&self) -> bool {
        self.power.iter().all(|&p| p == 0.0)
    }

    /// Each bin's noise follows its power, and only creeps up under what stands on it: between its
    /// pulses a burst is weak, not absent, and would teach a noise that hides the rest of it.
    /// Silence teaches nothing: from there the noise would creep for minutes to where it was, and
    /// every bin would stand out of it until then.
    fn learn(&mut self) {
        self.frames = self.frames.saturating_add(1);
        if self.silent() {
            return;
        }
        let apart = self.bins(APART_HZ);
        for k in 0..self.noise.len() {
            let (n, p) = (self.noise[k], self.power[k]);
            let held = p > self.opens * n
                || self
                    .open
                    .iter()
                    .any(|o| self.bin(o.hz).abs_diff(k) <= apart);
            self.noise[k] = if held {
                n * self.grows
            } else {
                (n + (p - n) / 64.0).max(f32::MIN_POSITIVE)
            };
        }
    }
}

impl Open {
    fn empty(longest: usize) -> Self {
        Self {
            hz: 0.0,
            nco: Nco::new(0.0, 1.0),
            sum: C32::default(),
            summed: 0,
            steps: [C32::default(); AVERAGE],
            means: [C32::default(); AVERAGE],
            at: 0,
            before: C32::default(),
            turn: C32::default(),
            amplitude: Vec::with_capacity(longest + 1),
            from: 0,
            quiet: 0,
        }
    }

    fn start(&mut self, hz: f64, rate: f64, from: i64) {
        let amplitude = core::mem::take(&mut self.amplitude);
        *self = Self {
            hz,
            nco: Nco::new(hz, rate),
            from,
            amplitude,
            ..Self::empty(0)
        };
    }

    /// Mix a frame to zero and keep its amplitude.
    fn take(&mut self, frame: &[C32], mixed: &mut [C32], down: usize) {
        mixed.copy_from_slice(frame);
        self.nco.mix(mixed);
        let mean = |of: &[C32; AVERAGE]| {
            let s = of.iter().fold(C32::default(), |a, &b| a + b);
            C32::new(s.re / AVERAGE as f32, s.im / AVERAGE as f32)
        };
        for &x in mixed.iter() {
            self.sum += x;
            self.summed += 1;
            if self.summed < down {
                continue;
            }
            self.steps[self.at] = C32::new(self.sum.re / down as f32, self.sum.im / down as f32);
            self.means[self.at] = mean(&self.steps);
            let z = mean(&self.means);
            self.at = (self.at + 1) % AVERAGE;
            (self.sum, self.summed) = (C32::default(), 0);
            self.turn += z * self.before.conj();
            self.before = z;
            self.amplitude.push(z.norm_sqr().sqrt());
        }
    }

    /// The burst it was, if it kept to two levels.
    fn burst(&self, rate: f64, down: usize, cut: bool) -> Option<Burst> {
        let (low, high) = levels(&self.amplitude)?;
        let step_us = (down as f64 / rate * 1e6) as f32;
        let (first, runs) = runs(&self.amplitude, low, high, step_us);
        if runs.len() < FEWEST_RUNS {
            return None;
        }
        let turned = f64::from(self.turn.arg()) / core::f64::consts::TAU;
        Some(Burst {
            at: (self.from as f64 + (f64::from(first) + 1.0 - DELAY) * down as f64) / rate,
            hz: self.hz + turned * rate / down as f64,
            level_db: 20.0 * high.log10(),
            snr_db: 20.0 * (high / low.max(f32::MIN_POSITIVE)).log10().min(10.0),
            cut,
            runs,
        })
    }
}

/// `db` as a ratio of powers.
fn power_of(db: f64) -> f32 {
    10f64.powf(db / 10.0) as f32
}

/// The two levels an amplitude keeps to: the means of what lies under and over their middle.
fn levels(a: &[f32]) -> Option<(f32, f32)> {
    let (mut low, mut high) = (0.0, a.iter().fold(0f32, |m, &v| m.max(v)));
    for _ in 0..12 {
        let mid = (low + high) / 2.0;
        let (mut s, mut n) = ([0f64; 2], [0usize; 2]);
        for &v in a {
            let up = usize::from(v > mid);
            s[up] += f64::from(v);
            n[up] += 1;
        }
        if n[0] == 0 || n[1] == 0 {
            return None;
        }
        (low, high) = ((s[0] / n[0] as f64) as f32, (s[1] / n[1] as f64) as f32);
    }
    (high > CONTRAST * low).then_some((low, high))
}

/// Where the first pulse begins, in samples, and the pulses and gaps in microseconds.
fn runs(a: &[f32], low: f32, high: f32, step_us: f32) -> (f32, Vec<f32>) {
    let mid = (low + high) / 2.0;
    let (up, down) = (
        mid + DEAD_ZONE * (high - low),
        mid - DEAD_ZONE * (high - low),
    );
    // the crossings of the middle that led out of the dead zone
    let mut edges: Vec<f64> = Vec::new();
    let (mut on, mut crossed) = (false, 0f64);
    for i in 1..a.len() {
        let (p, v) = (a[i - 1], a[i]);
        if (p > mid) != (v > mid) {
            crossed = (i - 1) as f64 + f64::from((mid - p) / (v - p));
        }
        if (!on && v > up) || (on && v < down) {
            on = !on;
            edges.push(crossed);
        }
    }
    if on {
        edges.pop(); // the last pulse has no end
    }
    // one that was already on when the record began has no beginning
    let whole = if edges.first().is_some_and(|&e| e < 2.0 * AVERAGE as f64) {
        2
    } else {
        0
    };
    edges.drain(..whole.min(edges.len()));
    let mut out: Vec<f32> = Vec::with_capacity(edges.len());
    let mut first = edges.first().map_or(0.0, |&e| e as f32);
    let mut joins = false;
    for (i, w) in edges.windows(2).enumerate() {
        let us = (w[1] - w[0]) as f32 * step_us;
        if joins {
            // what followed a splinter goes on with what came before it
            *out.last_mut().expect("a splinter joins only what is there") += us;
            joins = false;
        } else if us >= SPLINTER_US {
            if out.is_empty() {
                if i % 2 == 1 {
                    continue; // a gap before the first pulse
                }
                first = w[0] as f32;
            }
            out.push(us);
        } else if let Some(last) = out.last_mut() {
            *last += us;
            joins = true;
        }
    }
    if out.len() % 2 == 0 {
        out.pop();
    }
    (first, out)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::dsp::synth::{Keyer, Keyers};

    const RATE: u32 = 2_000_000;

    /// Twelve rows of a thermometer: a pulse of 500 µs, then 1, 2 or 4 ms of gap.
    fn thermometer() -> Vec<f32> {
        let bits = 0x5_A9F_F4F_3Fu64;
        let mut runs = Vec::new();
        for _ in 0..12 {
            runs.extend([500.0, 4_000.0]);
            for k in (0..36).rev() {
                runs.extend([500.0, if bits >> k & 1 == 1 { 2_000.0 } else { 1_000.0 }]);
            }
        }
        runs.push(500.0);
        runs
    }

    /// Four rows of a door contact: units of 350 µs, 1:31 to start, 3:1 a one, 1:3 a zero.
    fn contact(unit: f32) -> Vec<f32> {
        let mut runs = Vec::new();
        for _ in 0..4 {
            runs.extend([unit, 31.0 * unit]);
            for k in (0..24).rev() {
                let one = 0x5A5A58u32 >> k & 1 == 1;
                runs.extend(if one {
                    [3.0 * unit, unit]
                } else {
                    [unit, 3.0 * unit]
                });
            }
        }
        runs.push(unit);
        runs
    }

    fn keyer(hz: f64, level_db: f64, first_s: f64, runs: Vec<f32>) -> Keyer {
        Keyer {
            hz,
            level_db,
            runs,
            first_s,
            every_s: 0.0,
        }
    }

    fn band(rate: u32, keyers: Vec<Keyer>, noise: f64, seconds: f64, seed: u64) -> Vec<C32> {
        let mut air = Keyers::new(f64::from(rate));
        for k in keyers {
            assert!(air.add(k));
        }
        air.set_noise(noise, seed);
        let mut iq = Vec::new();
        air.process((seconds * f64::from(rate)) as usize, &mut iq);
        iq
    }

    fn receive(rate: u32, iq: &[C32]) -> Vec<Burst> {
        let mut r = BurstReceiver::new(rate).unwrap();
        iq.chunks(65_536)
            .flat_map(|c| r.process(c).to_vec())
            .collect()
    }

    /// The worst run's error, in microseconds, or `None` when their number differs.
    fn worst(b: &Burst, sent: &[f32]) -> Option<f32> {
        (b.runs.len() == sent.len()).then(|| {
            b.runs
                .iter()
                .zip(sent)
                .fold(0f32, |m, (a, b)| m.max((a - b).abs()))
        })
    }

    #[test]
    fn a_burst_is_found_where_it_lies_with_every_pulse_as_long_as_it_was() {
        for rate in [250_000, 1_024_000, RATE, 2_400_000, 8_000_000] {
            let sent = contact(350.0);
            let hz = 0.3 * f64::from(rate).min(2e6) + 1_234.0;
            let hz = hz.min(f64::from(rate) / 2.0 - 30_000.0);
            let iq = band(
                rate,
                vec![keyer(hz, -20.0, 0.05, sent.clone())],
                -50.0,
                0.3,
                7,
            );
            let got = receive(rate, &iq);
            assert_eq!(got.len(), 1, "{rate}: {got:?}");
            let b = &got[0];
            assert!(
                worst(b, &sent).unwrap() < 8.0,
                "{rate}: {:?}",
                worst(b, &sent)
            );
            assert!((b.hz - hz).abs() < 60.0, "{rate}: {} for {hz}", b.hz);
            assert!((b.at - 0.05).abs() < 15e-6, "{rate}: {}", b.at);
            assert!((b.level_db + 20.0).abs() < 1.0, "{rate}: {}", b.level_db);
            assert!(!b.cut);
        }
    }

    #[test]
    fn a_stream_cut_into_pieces_gives_the_same_bursts() {
        let iq = band(
            RATE,
            vec![
                keyer(3e5, -25.0, 0.02, contact(300.0)),
                keyer(-5e5, -30.0, 0.04, thermometer()),
            ],
            -45.0,
            1.2,
            3,
        );
        let whole = receive(RATE, &iq);
        assert_eq!(whole.len(), 2);
        for piece in [1_000, 4_097, 50_001] {
            let mut r = BurstReceiver::new(RATE).unwrap();
            let got: Vec<Burst> = iq
                .chunks(piece)
                .flat_map(|c| r.process(c).to_vec())
                .collect();
            assert_eq!(got, whole, "{piece}");
            assert_eq!(r.counts().bursts, 2);
            assert!(r.counts().opened >= 2);
        }
    }

    #[test]
    fn several_send_at_once_and_each_is_read() {
        let (a, b) = (contact(250.0), thermometer());
        let iq = band(
            RATE,
            vec![
                keyer(-6e5, -15.0, 0.03, a.clone()),
                keyer(2e5, -40.0, 0.01, b.clone()),
                keyer(4e5, -20.0, 0.05, contact(500.0)),
            ],
            -50.0,
            1.2,
            11,
        );
        let mut got = receive(RATE, &iq);
        got.sort_by(|x, y| x.hz.total_cmp(&y.hz));
        assert_eq!(
            got.len(),
            3,
            "{:?}",
            got.iter().map(|g| (g.hz, g.runs.len())).collect::<Vec<_>>()
        );
        for (g, sent) in got.iter().zip([a, b, contact(500.0)]) {
            assert!(
                worst(g, &sent).unwrap() < 40.0,
                "{}: {:?}",
                g.hz,
                worst(g, &sent)
            );
        }
    }

    #[test]
    fn at_twelve_db_over_the_noise_of_its_channel_a_burst_is_still_read() {
        // the noise in the 45 kHz the amplitude is taken through
        let channel = 10.0 * (f64::from(RATE) / 45_000.0).log10();
        let (mut read, tries) = (0, 40);
        for seed in 0..tries {
            let sent = contact(350.0);
            let hz = -9e5 + 45_000.0 * seed as f64 + if seed == 20 { 20_000.0 } else { 0.0 };
            let iq = band(
                RATE,
                vec![keyer(hz, -40.0, 0.04, sent.clone())],
                -40.0 - 12.0 + channel,
                0.3,
                100 + seed,
            );
            // a decoder allows a quarter of a unit
            read += usize::from(
                receive(RATE, &iq)
                    .iter()
                    .any(|b| worst(b, &sent).is_some_and(|w| w < 87.0)),
            );
        }
        assert!(read * 100 >= 95 * tries as usize, "{read} of {tries}");
    }

    #[test]
    fn what_keeps_to_one_level_is_no_burst_and_noise_gives_none() {
        // a carrier, frequency keying, and nothing
        let steady = band(
            RATE,
            vec![keyer(2e5, -20.0, 0.02, vec![1.5e6])],
            -50.0,
            1.7,
            5,
        );
        assert_eq!(receive(RATE, &steady), vec![]);
        let fsk: Vec<C32> = (0..600_000)
            .scan(0f64, |ph, i| {
                let f = if (i / 400) % 3 == 0 {
                    215_000.0
                } else {
                    185_000.0
                };
                *ph = (*ph + f / f64::from(RATE)).fract();
                let (s, c) = (core::f64::consts::TAU * *ph).sin_cos();
                Some(C32::new(0.1 * c as f32, 0.1 * s as f32))
            })
            .collect();
        assert_eq!(receive(RATE, &fsk), vec![]);
        let quiet = band(RATE, vec![], -30.0, 3.0, 9);
        assert_eq!(receive(RATE, &quiet), vec![]);
    }

    #[test]
    fn a_carrier_that_stays_becomes_noise_and_a_burst_elsewhere_is_heard() {
        let iq = band(
            RATE,
            vec![
                keyer(2e5, -30.0, 0.0, vec![9e6]),
                keyer(-3e5, -30.0, 2.5, contact(350.0)),
            ],
            -60.0,
            2.8,
            5,
        );
        let got = receive(RATE, &iq);
        assert_eq!(got.len(), 1);
        assert!((got[0].hz + 3e5).abs() < 60.0);
    }

    /// Both stand 35 dB over the burst, more than a burst's own splatter may be under it.
    #[test]
    fn neither_the_radios_dc_nor_a_carrier_known_as_noise_hides_a_weak_burst() {
        let sent = contact(350.0);
        let mut iq = band(RATE, vec![keyer(3e5, -45.0, 0.1, sent.clone())], -60.0, 0.4, 3);
        for v in &mut iq {
            v.re += 0.316;
        }
        let got = receive(RATE, &iq);
        assert_eq!(got.len(), 1, "beside the DC: {got:?}");
        assert!(worst(&got[0], &sent).unwrap() < 25.0, "{:?}", worst(&got[0], &sent));

        // the noise under a carrier doubles in a second: after 20 s this one is known
        // (450 kHz away, where the amplitude's filter keeps it out as well)
        let rate = 1_000_000;
        let carrier = keyer(-3e5, -10.0, 0.0, vec![30e6]);
        let iq = band(rate, vec![carrier, keyer(1.5e5, -45.0, 20.0, sent.clone())], -60.0, 20.4, 3);
        let got: Vec<Burst> = receive(rate, &iq).into_iter().filter(|b| b.hz > 0.0).collect();
        assert_eq!(got.len(), 1, "beside the carrier: {got:?}");
        assert!(worst(&got[0], &sent).unwrap() < 25.0, "{:?}", worst(&got[0], &sent));
    }

    /// A channel tuned to its device has it at 0 Hz, where the radio's DC is: its splatter is still
    /// its own, with an offset beside it too, and one place is opened each time it is sent. The
    /// offset lies in the amplitude as well: near the device's own level the pulses no longer stand
    /// [`CONTRAST`] over the gaps, and then nothing is given, never something else.
    #[test]
    fn a_device_at_the_centre_is_heard_once_for_each_time_it_sends() {
        for rate in [400_000, RATE] {
            for (offset, hz) in [
                (0.0, 0.0),
                (0.03, 0.0),
                (0.316, 0.0),
                (0.0, 700.0),
                (0.03, 12_000.0),
                (0.316, 15_000.0),
                (0.03, -700.0),
                (0.316, -700.0),
            ] {
                let device = Keyer {
                    every_s: 0.5,
                    ..keyer(hz, -10.0, 0.05, contact(350.0))
                };
                let mut iq = band(rate, vec![device], -45.0, 1.0, 3);
                iq.iter_mut().for_each(|v| v.re += offset);
                let mut r = BurstReceiver::new(rate).unwrap();
                let got = r.process(&iq).to_vec();
                let heard = if offset < 0.1 { 2..=2 } else { 0..=2 };
                assert!(
                    heard.contains(&got.len()) && got.iter().all(|b| b.level_db > -20.0),
                    "{rate} S/s, {offset} beside {hz} Hz: {got:?}"
                );
                assert_eq!(r.counts().opened, 2, "{rate} S/s, {offset} beside {hz} Hz");
            }
        }
    }

    /// Neither an offset nor a carrier near the centre is a burst, and neither hides a weak one,
    /// from the first moment on.
    #[test]
    fn what_stands_still_at_the_centre_is_no_burst_and_hides_none() {
        let sent = contact(350.0);
        for hz in [0.0, 300.0] {
            let steady = keyer(hz, -10.0, 0.0, vec![1e6]);
            let alone = band(RATE, vec![steady.clone()], -60.0, 0.4, 3);
            assert_eq!(receive(RATE, &alone), vec![], "{hz}");
            let iq = band(RATE, vec![steady, keyer(3e5, -45.0, 0.1, sent.clone())], -60.0, 0.4, 3);
            let got = receive(RATE, &iq);
            assert_eq!(got.len(), 1, "beside a carrier at {hz}: {got:?}");
            assert!(worst(&got[0], &sent).unwrap() < 25.0);
        }
    }

    /// A gain step moves the offset once, and warmth moves it slowly. Neither is a burst; after the
    /// step the new offset may hide a weak burst until it has stood still for [`QUIET_S`].
    #[test]
    fn an_offset_that_jumps_or_drifts_is_no_burst_and_hides_one_no_longer_than_a_pause() {
        let sent = contact(350.0);
        type Offset = fn(f64) -> f32;
        let step: Offset = |t| if t < 0.1 { 0.03 } else { 0.316 };
        let down: Offset = |t| if t < 0.1 { 0.316 } else { 0.0 };
        let drift: Offset = |t| 0.316 * t as f32;
        let sway: Offset = |t| 0.2 + 0.1 * (core::f64::consts::TAU * 2.0 * t).sin() as f32;
        for rate in [400_000, RATE] {
            for (what, offset) in [("up", step), ("down", down), ("drift", drift), ("sway", sway)] {
                let with = |keyers| {
                    let mut iq = band(rate, keyers, -60.0, 0.6, 3);
                    let at = |(n, v): (usize, &mut C32)| v.re += offset(n as f64 / f64::from(rate));
                    iq.iter_mut().enumerate().for_each(at);
                    receive(rate, &iq)
                };
                assert_eq!(with(vec![]), vec![], "{what} at {rate} S/s");
                // at 400 kS/s the amplitude's filter lets through more of the offset than -45 dBFS
                if rate < RATE {
                    continue;
                }
                let first = 0.1 + QUIET_S + 0.005;
                let got = with(vec![keyer(3e5, -45.0, first, sent.clone())]);
                assert_eq!(got.len(), 1, "a weak burst beside: {what}: {got:?}");
                assert!(worst(&got[0], &sent).unwrap() < 25.0, "{what}");
            }
        }
    }

    /// A strong burst's keying spreads over the band; that is still not taken for others.
    #[test]
    fn a_strong_burst_opens_its_own_place_alone() {
        let iq = band(RATE, vec![keyer(3e5, -10.0, 0.1, contact(350.0))], -50.0, 0.4, 3);
        let mut r = BurstReceiver::new(RATE).unwrap();
        assert_eq!(r.process(&iq).len(), 1);
        assert_eq!(r.counts().opened, 1);
    }

    #[test]
    fn a_burst_without_end_is_given_in_parts() {
        let long: Vec<f32> = (0..4_001).map(|_| 400.0).collect();
        let got = receive(
            RATE,
            &band(RATE, vec![keyer(1e5, -20.0, 0.05, long)], -50.0, 1.75, 2),
        );
        assert!(
            got.len() >= 2 && got[0].cut && !got[got.len() - 1].cut,
            "{}",
            got.len()
        );
        assert!(got
            .iter()
            .all(|b| b.runs.iter().all(|r| (r - 400.0).abs() < 10.0)));
    }

    #[test]
    fn what_is_no_number_is_silence_and_other_rates_are_refused() {
        let mut iq = band(
            RATE,
            vec![keyer(3e5, -20.0, 0.05, contact(350.0))],
            -50.0,
            0.3,
            7,
        );
        for i in (0..iq.len()).step_by(977) {
            iq[i] = [C32::new(f32::NAN, 0.0), C32::new(0.0, f32::INFINITY)][i % 2];
        }
        assert_eq!(receive(RATE, &iq).len(), 1);
        assert!(BurstReceiver::new(RATES.0 - 1).is_none());
        assert!(BurstReceiver::new(RATES.1 + 1).is_none());
        assert!(BurstReceiver::new(RATES.0).unwrap().latency() < 25_000);
    }

    #[test]
    fn the_opening_decides_how_weak_a_burst_is_heard() {
        let iq = band(RATE, vec![keyer(3e5, -40.0, 0.05, contact(350.0))], -40.0, 0.3, 7);
        let with = |db: f64| {
            let mut r = BurstReceiver::new(RATE).unwrap();
            r.set_opening(db);
            r.process(&iq);
            r.counts()
        };
        let told = with(OPENS_DB);
        let mut untold = BurstReceiver::new(RATE).unwrap();
        untold.process(&iq);
        assert_eq!((told, told.bursts), (untold.counts(), 1));
        assert_eq!(with(35.0), Counts::default());
        // at 6 dB noise stands out in every frame: it takes every place there is, none falls quiet,
        // and the burst finds no place left
        assert_eq!(with(6.0), Counts { opened: AT_ONCE as u64, bursts: 0 });
    }

    #[test]
    fn what_is_watched_is_what_the_receiver_judges_and_changes_no_burst() {
        let (hz, sent) = (250_000.0, contact(350.0));
        let iq = band(RATE, vec![keyer(hz, -20.0, 0.05, sent.clone())], -45.0, 0.3, 7);
        let mut r = BurstReceiver::new(RATE).unwrap();
        assert_eq!(r.watched(), None);
        r.watch(hz);
        let got: Vec<Burst> = iq.chunks(50_001).flat_map(|c| r.process(c).to_vec()).collect();
        assert_eq!(got, receive(RATE, &iq));
        let w = r.watched().unwrap();
        assert_eq!(w.levels.len(), iq.len() / 512);
        assert_eq!((w.opens.len(), w.amplitude.len()), (w.levels.len(), w.levels.len() * 512 / 10));
        // no frame before the burst stands out, and those within its first pulse and row do
        let heard = |f: &usize| w.levels[*f] > w.opens[*f];
        let first = (0..w.levels.len()).find(heard).unwrap() as f64 * w.frame_s;
        assert!((first - 0.05).abs() < 2.0 * w.frame_s, "{first}");
        assert!(w.opens[..LEARNING as usize].iter().all(|o| o.is_infinite()) && w.opens[LEARNING as usize].is_finite());
        // a frame a carrier fills reads its level: the long pulses of the row fill some
        let top = w.levels.iter().fold(0f32, |m, &v| m.max(v));
        assert!((10.0 * top.log10() + 20.0).abs() < 0.5, "{top}");
        // the amplitude is high in the middle of each sent pulse and low in the middle of each gap
        let mut t = 0.05;
        for (i, us) in sent.iter().enumerate() {
            let mid = t + f64::from(*us) * 0.5e-6;
            let a = w.amplitude[((mid - w.from_s) / w.step_s).round() as usize];
            assert_eq!(a > 0.05, i % 2 == 0, "run {i}: {a}");
            t += f64::from(*us) * 1e-6;
        }
    }

    #[test]
    fn a_burst_is_out_within_the_latency_it_states() {
        let sent = contact(350.0);
        let end = 0.05 + f64::from(sent.iter().sum::<f32>()) * 1e-6;
        let iq = band(RATE, vec![keyer(3e5, -20.0, 0.05, sent)], -50.0, 0.4, 7);
        let mut r = BurstReceiver::new(RATE).unwrap();
        let by = (end * f64::from(RATE)) as usize + r.latency();
        assert_eq!(r.process(&iq[..by]).len(), 1);
        assert_eq!(r.bursts().len(), 1);
    }

    #[test]
    fn splinters_join_the_runs_about_them() {
        // 5 µs a step: a pulse with a notch, a gap with a spike, a spike before all
        let mut a = vec![0.0; 100];
        a[10..13].fill(1.0);
        a.resize(200, 0.0);
        a.extend(vec![1.0; 60]);
        a[230..233].fill(0.0);
        a.extend(vec![0.0; 60]);
        a[290..293].fill(1.0);
        a.extend(vec![1.0; 60]);
        a.extend(vec![0.0; 9]);
        let (first, runs) = runs(&a, 0.0, 1.0, 5.0);
        assert!((first - 199.5).abs() < 1e-3, "{first}");
        assert_eq!(runs, vec![300.0, 300.0, 300.0]);
    }

    #[test]
    #[ignore = "a measurement: cargo test --release -- --ignored throughput"]
    fn throughput() {
        let iq = band(
            RATE,
            vec![
                keyer(3e5, -30.0, 0.1, thermometer()),
                keyer(-3e5, -30.0, 0.2, contact(350.0)),
            ],
            -50.0,
            2.0,
            1,
        );
        let mut r = BurstReceiver::new(RATE).unwrap();
        let t = std::time::Instant::now();
        let n: usize = iq.chunks(20_000).map(|c| r.process(c).len()).sum();
        let took = t.elapsed().as_secs_f64();
        println!(
            "bursts: {n} read, {:.1} times real time at 2 MS/s",
            2.0 / took
        );
    }
}
