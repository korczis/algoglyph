//! The gate of the burst receivers: a band looked at in frames of about a quarter of a millisecond,
//! the noise of every bin, and the bins that stand out of it.
//!
//! What stays (a carrier, the radio's own DC) becomes the noise its bin is known by. The frames are
//! counted from the stream's first sample, so a stream cut into pieces of any length is judged the
//! same.

use super::fft::Fft;
use super::C32;

/// The sample rates a receiver takes, in Hz.
pub const RATES: (u32, u32) = (250_000, 24_000_000);
/// The most bursts followed at once.
pub const AT_ONCE: usize = 8;
/// How far a bin must stand out of its noise, in dB, unless a receiver is told otherwise: here
/// noise alone opens one about once in two minutes at 2 MS/s.
pub const OPENS_DB: f64 = 13.0;
/// The frames that teach the noise before a bin may open a burst.
pub(super) const LEARNING: u32 = 16;

/// A bin this far under the strongest that stands out in the frame is that one's own splatter.
const SPLATTER: f32 = 1e-3;
/// The bins about 0 Hz that hold the radio's own DC.
const DC_BINS: usize = 2;
/// A sample past this, or not a number, counts as silence.
const MAX_SAMPLE: f32 = 1e15;

/// What a receiver has met since it was made.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Counts {
    /// Places in the band that stood out.
    pub opened: u64,
    /// Those that were bursts.
    pub bursts: u64,
}

/// The watch over a band.
#[derive(Clone, Debug)]
pub(super) struct Gate {
    pub rate: f64,
    fft: Fft<f32>,
    window: Vec<f32>,
    /// The last frames, `before` of them old, then the one being filled.
    raw: Vec<C32>,
    before: usize,
    filled: usize,
    re: Vec<f32>,
    im: Vec<f32>,
    /// The frame's power and the noise of each bin, lowest frequency first.
    pub power: Vec<f32>,
    pub noise: Vec<f32>,
    pub frames: u32,
    /// How a bin's noise grows in one frame while something stands on it: twofold in a second.
    grows: f32,
    /// The stream's sample at `raw[0]`.
    pub base: i64,
    /// How many times its noise a bin's power must be to open a burst.
    pub opens: f32,
}

impl Gate {
    /// A gate for a stream at `rate`, within [`RATES`], that keeps `before` frames older than the
    /// one it judges. `None` for another rate.
    pub fn new(rate: u32, before: usize) -> Option<Self> {
        if !(RATES.0..=RATES.1).contains(&rate) {
            return None;
        }
        let fs = f64::from(rate);
        let size = ((fs * 256e-6) as usize).next_power_of_two().max(64);
        let window = (0..size)
            .map(|i| {
                let w = core::f64::consts::TAU * (i as f64 + 0.5) / size as f64;
                (0.5 - 0.5 * w.cos()) as f32
            })
            .collect();
        Some(Self {
            rate: fs,
            fft: Fft::new(size)?,
            window,
            raw: vec![C32::default(); (before + 1) * size],
            before,
            filled: 0,
            re: vec![0.0; size],
            im: vec![0.0; size],
            power: vec![0.0; size],
            noise: vec![0.0; size],
            frames: 0,
            grows: 2f64.powf(size as f64 / fs) as f32,
            base: -((before * size) as i64),
            opens: power_of(OPENS_DB),
        })
    }

    /// The samples of a frame, which is also the number of bins.
    pub fn size(&self) -> usize {
        self.window.len()
    }

    /// Seconds between two frames.
    pub fn frame_s(&self) -> f64 {
        self.size() as f64 / self.rate
    }

    /// The stream's sample at which the frame being filled begins.
    pub fn now(&self) -> i64 {
        self.base + (self.before * self.size()) as i64
    }

    /// Take what the frame has room for: whether it is whole now, and what is left of `iq`.
    pub fn fill<'a>(&mut self, iq: &'a [C32]) -> (bool, &'a [C32]) {
        let size = self.size();
        let (now, later) = iq.split_at(iq.len().min(size - self.filled));
        let at = self.before * size + self.filled;
        for (to, x) in self.raw[at..].iter_mut().zip(now) {
            // false for NaN too
            let good = (x.re.abs() <= MAX_SAMPLE) & (x.im.abs() <= MAX_SAMPLE);
            *to = if good { *x } else { C32::default() };
        }
        self.filled += now.len();
        (self.filled == size, later)
    }

    /// The whole frame.
    pub fn frame(&self) -> &[C32] {
        &self.raw[self.before * self.size()..]
    }

    /// The whole frame and those before it, the oldest first.
    pub fn record(&self) -> &[C32] {
        &self.raw
    }

    /// The whole frame's power, bin by bin.
    pub fn look(&mut self) {
        let size = self.size();
        let frame = &self.raw[self.before * size..];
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

    pub fn bin(&self, hz: f64) -> usize {
        let size = self.size() as f64;
        (hz / self.rate * size + size / 2.0)
            .round()
            .clamp(0.0, size - 1.0) as usize
    }

    pub fn bins(&self, hz: f64) -> usize {
        (hz / self.rate * self.size() as f64).ceil() as usize
    }

    /// The bins no further than `reach` Hz from `hz`.
    pub fn about(&self, hz: f64, reach: f64) -> core::ops::RangeInclusive<usize> {
        let (bin, reach) = (self.bin(hz), self.bins(reach));
        bin.saturating_sub(reach)..=(bin + reach).min(self.size() - 1)
    }

    /// Whether a bin no further than `reach` Hz from `hz` is `times` its noise or more.
    pub fn heard(&self, hz: f64, reach: f64, times: f32) -> bool {
        self.about(hz, reach).any(|k| self.power[k] > times * self.noise[k])
    }

    /// The frequency of the strongest bin that stands out further than `apart` Hz from every
    /// place already followed.
    pub fn find(&self, places: impl Iterator<Item = f64> + Clone, apart: f64) -> Option<f64> {
        if self.frames < LEARNING {
            return None;
        }
        let (size, apart) = (self.size(), self.bins(apart));
        // what is known as noise splatters steadily, and its splatter is known as noise with it
        let out = |k: usize| {
            k.abs_diff(size / 2) > DC_BINS && self.power[k] > self.opens * self.noise[k]
        };
        let strongest = (0..size).filter(|&k| out(k)).fold(0f32, |a, k| a.max(self.power[k]));
        let mut best: Option<usize> = None;
        for k in 0..size {
            let p = self.power[k];
            if out(k)
                && p > SPLATTER * strongest
                && best.is_none_or(|b| p > self.power[b])
                && places.clone().all(|hz| self.bin(hz).abs_diff(k) > apart)
            {
                best = Some(k);
            }
        }
        best.map(|k| (k as f64 - (size / 2) as f64) * self.rate / size as f64)
    }

    /// Learn the frame's noise and make room for the next. Each bin's noise follows its power, and
    /// only creeps up under what stands on it: between its pulses a burst is weak, not absent, and
    /// would teach a noise that hides the rest of it.
    pub fn learn(&mut self, places: impl Iterator<Item = f64> + Clone, apart: f64) {
        if self.frames == 0 {
            // begin from the middle bin: the mean of noise is its median over ln 2
            let mut sorted = self.power.clone();
            let mid = sorted.len() / 2;
            let (_, m, _) = sorted.select_nth_unstable_by(mid, f32::total_cmp);
            self.noise
                .fill((*m / core::f32::consts::LN_2).max(f32::MIN_POSITIVE));
        }
        self.frames = self.frames.saturating_add(1);
        let apart = self.bins(apart);
        for k in 0..self.noise.len() {
            let (n, p) = (self.noise[k], self.power[k]);
            let held =
                p > self.opens * n || places.clone().any(|hz| self.bin(hz).abs_diff(k) <= apart);
            self.noise[k] = if held {
                n * self.grows
            } else {
                (n + (p - n) / 64.0).max(f32::MIN_POSITIVE)
            };
        }
        let size = self.size();
        self.raw.copy_within(size.., 0);
        self.base += size as i64;
        self.filled = 0;
    }
}

/// `db` as a ratio of powers.
pub(super) fn power_of(db: f64) -> f32 {
    10f64.powf(db / 10.0) as f32
}
