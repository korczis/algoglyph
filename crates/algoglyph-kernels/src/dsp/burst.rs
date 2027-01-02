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
//! stays becomes part of the noise its bin is known by: that noise at most doubles in a second,
//! unless the noise about it is judged risen.
//!
//! Noise itself may rise at once: a stream may begin with something quieter than the band that
//! follows, and a gain may be turned up. Where most bins stand over their noise and none stands out
//! of the rest, frame after frame, it is taken for noise that rose, and it is learnt anew within
//! [`SETTLED_S`]: each bin there then has at least the level of those about it, and no bin is raised
//! higher than that. Noise that looks so only now and then is followed as it was before. The edges of
//! a strong sender lift the whole band too; that is told by its coming at a few moments of a frame.
//! A signal as flat and steady as noise over 90 kHz or more is not told from it, and is taken for
//! it, one 170 kHz wide after 50 ms.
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
/// From this long after the noise rose, in seconds, bursts are received as they were before, and the
/// risen noise is taken for none. It holds for noise that shows it rose in two of three of its
/// first frames, which are three times as many as `RISES_S` is long in whole frames, rounded up: over
/// half the bins about a place over twice their noise, and none over ten times the rest. Where no
/// two such frames follow one another it is not learnt anew, but followed as it was before. Frames
/// that are silent, or in which someone is heard there, count as neither: they are left out of all
/// this, and the time they take comes on top.
pub const SETTLED_S: f64 = 0.2;

/// For how long noise that rose is watched before it is learnt anew, in seconds.
const RISES_S: f64 = 0.05;
/// With the first neighbourhood that is sure of it, those are learnt anew that showed it in at least this
/// many frames more than not: in one it may be chance, and noise that falls back in every other frame
/// never has two.
const WITH_IT: usize = 2;
/// A bin that is this many times its noise may be one whose noise rose; of steady noise one in seven is.
const RISEN: f32 = 2.0;
/// What is this many times the noise about it, in one frame, is no noise. Of noise it is one bin in
/// twenty thousand. It is less than [`OPENS_DB`]: the noise of a single frame is known less well.
const PEAK: f32 = 10.0;

/// How many bins apart two are compared for [`BurstReceiver::edges`]: from the third the noise of a
/// Hann window agrees no more, and at the eighth edges as near as 32 µs still do.
const EDGE_STEPS: core::ops::RangeInclusive<usize> = 3..=8;
/// How much of it must turn alike to have come at a few moments. Two edges in a frame give about 0.6, a
/// dozen 0.4, and noise over a hundred bins 0.15.
const EDGY: f32 = 0.4;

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
    /// The power at which that bin stands out in that frame, as the receiver judged it; infinite while
    /// the noise is still learnt. Standing out opens a burst only where no stronger bin splatters, no
    /// open place is near and one is free.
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

/// What a frame says of the noise about one place.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Says {
    /// Most bins are at it.
    Same,
    /// Something stands out there, so nothing can be said.
    Sent,
    /// It is lifted, by no more than the strongest sender may splatter.
    Under,
    Risen,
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
    /// It was more than a click once, and the frames since it last was. A click, one sample alone,
    /// lifts every bin alike and none out of the rest: what is heard in clicks only is no one sending,
    /// and clicks that go on after a burst do not draw it out.
    stood: bool,
    clicks: usize,
    /// A click opened it.
    clicked: bool,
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
    /// The mean power of each bin over the last frames, up to 64 of them, whatever stands on it.
    lately: Vec<f32>,
    /// What the frame says of each neighbourhood, the bins of those a sender may have lifted, and the
    /// strongest that stood out a frame ago.
    says: Vec<Says>,
    under: Vec<bool>,
    loudest: f32,
    meant: f32,
    /// For each neighbourhood, the frames that showed its noise risen less those that did not; where
    /// something stood out of it a frame is neither.
    risen: Vec<usize>,
    /// How many of the bins below each stand over their noise in this frame.
    over: Vec<usize>,
    /// The frames after which it is learnt anew, and room for one neighbourhood's powers.
    rises: usize,
    beside: Vec<f32>,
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
            lately: vec![0.0; size],
            meant: 0.0,
            says: vec![Says::Same; size],
            under: vec![false; size],
            loudest: 0.0,
            risen: vec![0; size],
            over: vec![0; size + 1],
            rises: (RISES_S / frame_s).ceil() as usize,
            beside: Vec::with_capacity(size),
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
        self.begin();
        self.settle();
        self.see();
        for i in (0..self.open.len()).rev() {
            let hz = self.open[i].hz;
            let heard = self.heard(hz, APART_HZ / 4.0, self.opens);
            // one a click opened needs a peak of its own: what is sent elsewhere is no proof of it
            let stood = self.open[i].stood;
            let stands = heard && (self.peaks(hz, APART_HZ / 4.0) || (stood && self.sent()));
            let o = &mut self.open[i];
            o.stood |= stands;
            o.clicks = if stands { 0 } else { o.clicks + 1 };
            o.quiet = if heard { 0 } else { o.quiet + 1 };
            o.take(&self.raw[BEFORE * size..], &mut self.mixed, self.down);
            let full = o.amplitude.len() >= self.longest;
            if full || o.quiet >= self.quiet || o.clicks >= 2 * self.quiet {
                let mut o = self.open.swap_remove(i);
                // past the band's edge lies nothing: there the other edge is heard again
                let edge = self.rate / 2.0 + self.rate / size as f64;
                if let Some(b) = o.burst(self.rate, self.down, full).filter(|b| b.hz.abs() <= edge) {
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

    /// What someone keying in the middle of the band sends there now: of the middle only what is keyed
    /// splatters, and no more than stands there.
    fn keyed(&self) -> f32 {
        let middle = self.power.len() / 2;
        let now = &self.power[middle - DC_BINS..=middle + DC_BINS];
        now.iter().fold(0f32, |a, &p| a.max(p)).min(self.swing)
    }

    /// The watched frequency's part of the frame, as the bins about it are judged below.
    fn see(&mut self) {
        let Some(mut w) = self.watch.take() else { return };
        let size = self.window.len();
        let out = |k: &usize| self.power[*k] / self.noise[*k].max(f32::MIN_POSITIVE);
        let k = self
            .about(w.open.hz, APART_HZ / 4.0)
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
        self.give_way();
        // what is known as noise splatters steadily, and its splatter is known as noise with it
        let strongest = self.strongest();
        while self.open.len() < AT_ONCE {
            let mut best: Option<usize> = None;
            for k in 0..size {
                let p = self.power[k];
                if self.out(k)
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
            o.stood = self.peaks(hz, 0.0) || self.sent();
            o.clicked = !o.stood;
            for frame in self.raw.chunks_exact(size) {
                o.take(frame, &mut self.mixed, self.down);
            }
            self.open.push(o);
            self.counts.opened += 1;
        }
    }

    /// A place only clicks were heard in gives way to what stands out of the band beside it.
    fn give_way(&mut self) {
        if self.open.iter().all(|o| o.stood) {
            return;
        }
        let (middle, apart) = (self.power.len() / 2, self.bins(APART_HZ));
        let free = |k: &usize| {
            self.power[*k] > self.opens * self.noise[*k]
                && k.abs_diff(middle) > DC_BINS
                && self.open.iter().all(|o| !o.stood || self.bin(o.hz).abs_diff(*k) > apart)
        };
        let best = (0..self.power.len()).filter(free).max_by(|a, b| self.power[*a].total_cmp(&self.power[*b]));
        let Some(k) = best else { return };
        if self.power[k] <= PEAK.min(self.opens / 2.0) * self.beside(k) {
            return;
        }
        for i in (0..self.open.len()).rev() {
            let near = self.bin(self.open[i].hz).abs_diff(k) <= apart;
            if !self.open[i].stood && (near || self.open.len() == AT_ONCE) {
                let mut o = self.open.swap_remove(i);
                o.amplitude.clear();
                self.spare.push(o);
            }
        }
    }

    /// Take the noise from the middle bin of the first frame that has any: the mean of noise is its
    /// median over ln 2.
    fn begin(&mut self) {
        if self.begins == 0 {
            return;
        }
        let m = median(&mut self.power.clone());
        self.noise
            .fill((m / core::f32::consts::LN_2).max(f32::MIN_POSITIVE));
        // the first frame after silence may be silence for the most part, so the next begins again
        self.begins = if self.silent() { 2 } else { self.begins - 1 };
    }

    /// The bins no further than `reach` Hz from `hz`.
    fn about(&self, hz: f64, reach: f64) -> core::ops::RangeInclusive<usize> {
        let (bin, reach) = (self.bin(hz), self.bins(reach));
        bin.saturating_sub(reach)..=(bin + reach).min(self.power.len() - 1)
    }

    /// The bins a place in the band holds, those as near to `bin` as [`APART_HZ`].
    fn neighbours(&self, bin: usize) -> core::ops::RangeInclusive<usize> {
        let apart = self.bins(APART_HZ);
        bin.saturating_sub(apart)..=(bin + apart).min(self.power.len() - 1)
    }

    /// The noise about `bin` in this frame alone, without the middle of the band.
    fn beside(&mut self, bin: usize) -> f32 {
        let (about, middle) = (self.neighbours(bin), self.power.len() / 2);
        self.beside.clear();
        self.beside.extend(about.filter(|k| k.abs_diff(middle) > DC_BINS).map(|k| self.power[k]));
        median(&mut self.beside) / core::f32::consts::LN_2
    }

    /// The power of a bin in this frame. What stands still in the middle is no one sending, and would
    /// keep a burst from ending: there it is how far it moved.
    fn at(&self, k: usize) -> f32 {
        let first = self.power.len() / 2 - DC_BINS;
        *self.moved.get(k.wrapping_sub(first)).unwrap_or(&self.power[k])
    }

    /// Whether a bin no further than `reach` Hz from `hz` is over `times` its noise.
    fn heard(&self, hz: f64, reach: f64, times: f32) -> bool {
        self.about(hz, reach).any(|k| self.at(k) > times * self.noise[k])
    }

    /// Whether a bin there stands out of those beside it in this frame.
    fn peaks(&mut self, hz: f64, reach: f64) -> bool {
        let most = self.about(hz, reach).fold(0f32, |a, k| a.max(self.at(k)));
        most > PEAK.min(self.opens / 2.0) * self.beside(self.bin(hz))
    }

    /// Something in the band stands out of the rest of it in this frame: by more than one bin alone
    /// must, for of thousands the strongest stands out further.
    fn sent(&mut self) -> bool {
        let middle = self.power.len() / 2;
        self.beside.clear();
        self.beside.extend(self.power.iter().enumerate().filter(|(k, _)| k.abs_diff(middle) > DC_BINS).map(|(_, p)| *p));
        let most = self.beside.iter().fold(self.keyed(), |a, &p| a.max(p));
        most > self.opens.min(2.0 * PEAK) * median(&mut self.beside) / core::f32::consts::LN_2
    }

    /// Learn the noise anew where it rose. A bin under which the noise rose looks like one someone
    /// sends on, and is held as such. A place that stands out holds its neighbourhood, so that is what
    /// is judged as a whole: where most of its bins are lifted, none stands out of the rest, and it is
    /// not the splatter of a sender elsewhere, the noise rose.
    fn settle(&mut self) {
        if self.silent() {
            return;
        }
        self.meant = (self.meant + 1.0).min(64.0);
        for (l, p) in self.lately.iter_mut().zip(&self.power) {
            *l += (p - *l) / self.meant;
        }
        for (k, (p, n)) in self.power.iter().zip(&self.noise).enumerate() {
            self.over[k + 1] = self.over[k] + usize::from(*p > RISEN * n);
        }
        // a pulse that ends as the frame begins is hardly in it, and its edge is
        let strongest = self.strongest();
        let splatter = SPLATTER * strongest.max(self.loudest);
        self.loudest = strongest;
        let step = (self.bins(APART_HZ) / 4).max(1);
        let places = (0..self.power.len()).step_by(step).enumerate();
        self.under.fill(false);
        for (i, bin) in places.clone() {
            self.says[i] = self.say(bin, splatter);
            if self.says[i] == Says::Under {
                let about = self.neighbours(bin);
                self.under[about].fill(true);
            }
        }
        let edges = self.says.contains(&Says::Under) && self.edges();
        let mut anew = false;
        for (i, _) in places.clone() {
            let n = self.risen[i];
            self.risen[i] = match self.says[i] {
                Says::Risen => n + 1,
                Says::Under if !edges => n + 1,
                Says::Sent => n,
                Says::Under | Says::Same => n.saturating_sub(1),
            };
            anew |= self.risen[i] >= self.rises;
        }
        if !anew {
            return;
        }
        // with the first that is sure go all that showed it in more than one frame: left alone, what they
        // do not share with it would be too little to show anything, and where someone sends most of the
        // time his own neighbourhood is the last to be sure
        for (i, bin) in places {
            if self.risen[i] >= WITH_IT {
                self.risen[i] = 0;
                let about = self.neighbours(bin);
                self.beside.clear();
                self.beside.extend_from_slice(&self.lately[about.clone()]);
                let level = median(&mut self.beside);
                self.noise[about].iter_mut().for_each(|n| *n = n.max(level));
            }
        }
    }

    /// What this frame says of the noise about `bin`, where a sender elsewhere may splatter as much as
    /// `splatter`.
    fn say(&mut self, bin: usize, splatter: f32) -> Says {
        let about = self.neighbours(bin);
        let over = self.over[about.end() + 1] - self.over[*about.start()];
        if 2 * over <= about.count() {
            return Says::Same;
        }
        let level = self.beside(bin);
        if self.beside.iter().any(|&p| p > PEAK * level) {
            Says::Sent
        } else if level <= splatter {
            Says::Under
        } else {
            Says::Risen
        }
    }

    /// Whether what lifts the bins [`BurstReceiver::settle`] marked came at a few moments of the frame,
    /// as the edges of a keyed signal do, and not all through it as noise. What comes at one moment turns
    /// from bin to bin by one angle; noise through this window does not from the third bin on.
    fn edges(&self) -> bool {
        let size = self.power.len();
        EDGE_STEPS.into_iter().any(|step| {
            let (mut sum, mut pairs) = (C32::default(), 0f32);
            for k in (0..size - step).filter(|&k| self.under[k] && self.under[k + step]) {
                let (a, b) = ((k + size / 2) % size, (k + step + size / 2) % size);
                let (x, y) = (C32::new(self.re[a], self.im[a]), C32::new(self.re[b], self.im[b]));
                let share = 2.0 / (self.power[k] + self.power[k + step]).max(f32::MIN_POSITIVE);
                let turn = y * x.conj();
                sum += C32::new(turn.re * share, turn.im * share);
                pairs += 1.0;
            }
            sum.norm_sqr() > (EDGY * pairs) * (EDGY * pairs)
        })
    }

    /// The strongest that stands out of its noise, or is keyed in the middle of the band.
    fn strongest(&self) -> f32 {
        let size = self.power.len();
        (0..size).filter(|&k| self.out(k)).fold(self.keyed(), |a, k| a.max(self.power[k]))
    }

    /// A bin outside the middle of the band stands out of its noise.
    fn out(&self, k: usize) -> bool {
        k.abs_diff(self.power.len() / 2) > DC_BINS && self.power[k] > self.opens * self.noise[k]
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
            stood: false,
            clicks: 0,
            clicked: false,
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

    /// The burst it was, if it kept to two levels and was more than clicks, whose amplitude has two
    /// levels as well.
    fn burst(&self, rate: f64, down: usize, cut: bool) -> Option<Burst> {
        if !self.stood {
            return None;
        }
        let (low, high) = levels(&self.amplitude)?;
        let step_us = (down as f64 / rate * 1e6) as f32;
        let (first, runs) = runs(&self.amplitude, low, high, step_us);
        // no gap of a burst is longer than the quiet that ends one; between clicks there are such
        let longest = runs.iter().skip(1).step_by(2).fold(0f32, |a, &us| a.max(us));
        let clicks = self.clicked && f64::from(longest) > 2e6 * QUIET_S;
        if clicks || runs.len() < FEWEST_RUNS {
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

/// The middle one of `v`, which it puts out of order.
fn median(v: &mut [f32]) -> f32 {
    let mid = v.len() / 2;
    *v.select_nth_unstable_by(mid, f32::total_cmp).1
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
    use crate::dsp::synth::{quantise_int8, Keyer, Keyers};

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

    /// What a receiver gives after `lead`: a burst of 49 runs every half second from `first` s on in
    /// `seconds` of noise, which `heard` may change. How many bursts came whole, and the others.
    fn after(rate: u32, lead: &[C32], noise: f64, first: f64, seconds: usize, heard: fn(&mut [C32])) -> (usize, Vec<f64>) {
        let (hz, mut air) = (0.15 * f64::from(rate), Keyers::new(f64::from(rate)));
        let runs: Vec<f32> = [500.0, 1_000.0].repeat(24).into_iter().chain([500.0]).collect();
        assert!(air.add(Keyer { every_s: 0.5, ..keyer(hz, -20.0, first, runs) }));
        air.set_noise(noise, 5);
        let mut r = BurstReceiver::new(rate).unwrap();
        let mut got = r.process(lead).to_vec();
        for _ in 0..2 * seconds {
            let mut iq = Vec::new();
            air.process(rate as usize / 2, &mut iq);
            heard(&mut iq);
            got.extend_from_slice(r.process(&iq));
        }
        let began = lead.len() as f64 / f64::from(rate);
        let whole = |b: &Burst| {
            let late = (b.at - began - first).rem_euclid(0.5);
            b.runs.len() == 49 && (b.hz - hz).abs() < 200.0 && late.min(0.5 - late) < 1e-4
        };
        let others = got.iter().filter(|b| !whole(b)).map(|b| b.at - began).collect();
        (got.iter().filter(|b| whole(b)).count(), others)
    }

    /// Two seconds of noise at `db`.
    fn quieter(rate: u32, db: f64) -> Vec<C32> {
        band(rate, vec![], db, 2.0, 9)
    }

    /// All forty bursts of 20 s, the first of them [`SETTLED_S`] after the lead-in ended, and no other
    /// from then on; at the higher rates those of a shorter time.
    fn all_forty_after(lead: fn(u32) -> Vec<C32>) {
        for (rate, seconds) in [(250_000, 20), (1_000_000, 4), (2_000_000, 2)] {
            let (whole, others) = after(rate, &lead(rate), -50.0, SETTLED_S, seconds, |_| ());
            let late: Vec<&f64> = others.iter().filter(|&&at| at > SETTLED_S).collect();
            assert!(whole == 2 * seconds && late.is_empty(), "{rate} S/s: {whole} of {}, and {late:?}", 2 * seconds);
        }
    }

    #[test]
    fn after_nothing_or_silence_every_burst_is_received() {
        all_forty_after(|_| vec![]);
        all_forty_after(|rate| vec![C32::default(); 2 * rate as usize]);
    }

    #[test]
    fn after_noise_thirty_db_lower_every_burst_is_received() {
        all_forty_after(|rate| quieter(rate, -80.0));
    }

    #[test]
    fn after_noise_sixty_db_lower_every_burst_is_received() {
        all_forty_after(|rate| quieter(rate, -110.0));
    }

    #[test]
    fn after_a_constant_every_burst_is_received() {
        all_forty_after(|rate| vec![C32::new(-1.0 / 128.0, -1.0 / 128.0); 2 * rate as usize]);
    }

    /// Steps of the noise from just over what is learnt frame by frame to one that lifts every bin.
    #[test]
    fn noise_that_rises_by_any_step_is_taken_for_no_burst() {
        for (rate, db) in [(250_000, -55.0), (250_000, -56.0), (250_000, -58.0), (250_000, -65.0), (1_000_000, -60.0), (1_000_000, -70.0), (8_000_000, -75.0)] {
            assert_eq!(after(rate, &quieter(rate, db), -50.0, SETTLED_S, 1, |_| ()), (2, vec![]), "{rate} S/s, {db} dBFS");
        }
    }

    /// Of noise this weak, eight bits keep a unit here and there and zeros between.
    #[test]
    fn eight_bit_noise_that_is_mostly_zeros_is_no_burst_and_hides_none() {
        for rate in [250_000, RATE] {
            for db in [-56.0, -58.0, -60.0] {
                let mut iq = band(rate, vec![], db, 3.0, 5);
                quantise_int8(&mut iq);
                assert_eq!(receive(rate, &iq), vec![], "{rate} S/s, {db} dBFS");
            }
            // so few units come that they are learnt in most of a second: the four bursts after it count
            let whole = after(rate, &[], -56.0, SETTLED_S, 3, quantise_int8).0;
            assert!(whole >= 4, "{rate} S/s: {whole} of 6");
        }
    }

    /// Steps of one 8-bit unit, `each` samples apart in the mean, put into `iq`.
    fn stepped(iq: &mut [C32], each: u64) {
        let mut s = 88_172_645_463_325_252u64;
        for v in iq {
            s ^= s << 13;
            s ^= s >> 7;
            s ^= s << 17;
            if (s >> 20) % each == 0 {
                let unit = if s & 1 == 0 { 1.0 / 127.0 } else { -1.0 / 127.0 };
                *(if s & 2 == 0 { &mut v.re } else { &mut v.im }) += unit;
            }
        }
    }

    /// The same shape without one exact zero: noise far under a unit, and a unit now and then. Where
    /// units come in every other frame some are still taken for a burst: a limit, held here.
    #[test]
    fn single_steps_over_weak_noise_are_seldom_a_burst_and_hide_few() {
        for (rate, each, most) in [(250_000, 2_500, 0), (250_000, 125, 2), (RATE, 20_000, 0), (RATE, 1_000, 2)] {
            let mut iq = band(rate, vec![], -110.0, 3.0, 5);
            stepped(&mut iq, each);
            let got = receive(rate, &iq).len();
            assert!(got <= most, "{rate} S/s, one in {each}: {got}");
        }
        let whole = after(RATE, &[], -110.0, SETTLED_S, 4, |iq| stepped(iq, 20_000)).0;
        assert!(whole >= 6, "{whole} of 8");
    }

    /// Frames of a click each, as high as `each` says, over what `under` gives.
    fn clicked(each: impl Iterator<Item = f32>, under: impl Fn(usize) -> C32) -> Vec<C32> {
        let mut s = 88_172_645_463_325_252u64;
        let frame = |a: f32| {
            s ^= s << 13;
            s ^= s >> 7;
            s ^= s << 17;
            let mut f: Vec<C32> = (0..64).map(&under).collect();
            f[32].im += if s & 1 == 0 { a } else { -a };
            f
        };
        each.flat_map(frame).collect()
    }

    /// A carrier that does not stand out of the noise about it is no peak: when that noise is learnt
    /// anew its bin rises with the others, to their level and no higher. An offset hinders nothing.
    #[test]
    fn noise_learnt_anew_raises_a_carrier_to_the_level_about_it_and_no_higher() {
        let under = |n: usize| {
            let (re, im) = [(1.0, 0.0), (0.0, 1.0), (-1.0, 0.0), (0.0, -1.0)][n % 4];
            C32 { re: 0.125 + re / 64.0, im: im / 64.0 }
        };
        let iq = clicked([1.0 / 64.0; 16].into_iter().chain([0.25; 196]), under);
        let mut r = BurstReceiver::new(250_000).unwrap();
        let (last, k) = (iq.len() - 64, 48);
        r.process(&iq[..last]);
        let before = r.noise[k];
        r.process(&iq[last..]);
        let mut about = r.lately[r.neighbours(k)].to_vec();
        let level = median(&mut about);
        assert!(r.noise[k] > 100.0 * before, "{before} to {}", r.noise[k]);
        assert!((r.noise[k] / level - 1.0).abs() < 2e-3, "{} of {level}", r.noise[k]);
        assert!(r.power[k] > 4.0 * r.noise[k]);
    }

    /// Where no two frames after one another show the noise risen, it is not learnt anew.
    #[test]
    fn noise_that_falls_back_in_every_other_frame_is_not_learnt_anew() {
        let high = (0..782).map(|i| if i % 2 == 0 { 0.25 } else { 3.0 / 128.0 });
        let iq = clicked([1.0 / 64.0; 16].into_iter().chain(high), |_| C32::default());
        let mut r = BurstReceiver::new(250_000).unwrap();
        let (mut most, mut was) = (1f32, f32::INFINITY);
        for frame in iq.chunks(64) {
            r.process(frame);
            most = most.max(r.noise[48] / was);
            was = r.noise[48];
        }
        // in no frame more than the noise's own way to what it follows
        assert!(most < 1.5, "{most}");
        assert!(r.risen.iter().all(|&n| n <= 1));
    }

    /// Silence between the frames that show it is no falling back: the noise is learnt anew at the
    /// last of as many as it takes, here the 196th. Of three frames one may fall back, and it is
    /// learnt within three times as many.
    #[test]
    fn silence_or_one_frame_of_three_does_not_keep_noise_from_being_learnt_anew() {
        let learnt_at = |rest: &[f32]| {
            let later = rest.iter().copied().cycle().take(800);
            let iq = clicked([1.0 / 64.0; 16].into_iter().chain(later), |_| C32::default());
            let mut r = BurstReceiver::new(250_000).unwrap();
            assert_eq!(r.rises, 196);
            iq.chunks(64).position(|frame| {
                let was = r.noise[48];
                r.process(frame);
                was > 0.0 && r.noise[48] > 20.0 * was
            })
        };
        assert_eq!(learnt_at(&[0.25, 0.0]), Some(16 + 2 * 195));
        let third = learnt_at(&[0.25, 0.25, 3.0 / 128.0]).unwrap();
        assert!((16 + 196..16 + 3 * 196).contains(&third), "{third}");
    }

    /// Three times the frames it takes last less than the time stated, at every rate.
    #[test]
    fn noise_shown_in_two_of_three_frames_is_learnt_anew_in_the_time_stated() {
        for rate in (RATES.0..=RATES.1).step_by(50_000) {
            let r = BurstReceiver::new(rate).unwrap();
            let long = (3 * r.rises * r.window.len()) as f64 / f64::from(rate);
            assert!(long <= 0.153 && long < SETTLED_S, "{rate}: {long}");
        }
    }

    /// The level that is watched is the one the frame was judged by, also where that frame taught it:
    /// here the noise begins afresh in the second frame after silence.
    #[test]
    fn the_level_watched_is_the_one_a_burst_would_have_opened_at() {
        let iq = clicked([0.0; 16].into_iter().chain([1.0 / 64.0, 0.25]), |_| C32::default());
        let mut r = BurstReceiver::new(250_000).unwrap();
        r.watch(62_500.0);
        r.process(&iq);
        let w = r.watched().unwrap();
        assert_eq!((w.levels.len(), r.counts().opened), (18, 0));
        assert!(w.levels[17] > 0.0 && w.levels[17] < w.opens[17], "{} of {}", w.levels[17], w.opens[17]);
    }

    /// The noise known under a carrier at most doubles in a second, whether the carrier came with the
    /// stream or after a quieter beginning, and it stands out for as long as that takes.
    #[test]
    fn a_sender_that_stays_is_learnt_no_faster_than_twofold_in_a_second() {
        let rate = 500_000;
        let steady = || band(rate, vec![keyer(1e5, -40.0, 0.0, vec![1e7])], -70.0, 7.0, 5);
        for lead in [vec![], quieter(rate, -100.0)] {
            let mut r = BurstReceiver::new(rate).unwrap();
            r.process(&lead);
            r.watch(1e5);
            assert_eq!(r.process(&steady()), []);
            let w = r.watched().unwrap();
            let at = |s: f64| (s / w.frame_s) as usize;
            let known = w.opens[at(SETTLED_S)];
            for s in 1..=6 {
                let grew = w.opens[at(SETTLED_S + f64::from(s))] / known;
                assert!(grew < 2.02f32.powi(s), "{grew} times in {s} s");
            }
            // 30 dB over noise of which its bin holds a hundredth, it opens at 13: some 11 s are left it
            assert!(w.levels[at(6.5)] > 4.0 * w.opens[at(6.5)]);
        }
    }

    /// What the receiver gave before it learnt risen noise anew, for bands whose noise keeps its level:
    /// places opened, and of each burst its time in s, its frequency in Hz, its level and its height over
    /// the gaps in dB, how many runs it has, and how long they are together in µs. Two it placed beyond
    /// the first band, where each of its transmitters is heard at the other edge, are left out.
    const BEFORE_IT_LEARNT: [(u64, &[[f64; 6]]); 9] = [
        (5, &[
            [0.050007, 89_994.9, -10.065, 40.165, 201.0, 179_549.63],
            [0.400007, -109_962.5, -15.503, 25.019, 2_001.0, 200_099.86],
        ]),
        (2, &[
            [0.050008, -69_905.3, -25.057, 25.997, 201.0, 179_549.97],
        ]),
        (3, &[
            [0.050007, 641.6, -14.640, 15.979, 201.0, 179_551.13],
            [0.400005, -21_716.1, -24.097, 18.586, 2_001.0, 200_103.82],
        ]),
        (5, &[
            [0.072401, 90_596.4, -37.654, 23.731, 183.0, 157_158.68],
            [0.050005, 89_998.0, -10.095, 45.088, 201.0, 179_550.13],
            [0.400005, -109_941.0, -15.623, 24.558, 2_001.0, 200_100.33],
        ]),
        (2, &[
            [0.050008, -69_120.2, -25.074, 19.337, 201.0, 179_548.39],
        ]),
        (3, &[
            [0.050004, -120.0, -15.286, 16.552, 201.0, 179_552.03],
            [0.400000, -23_167.1, -26.570, 22.948, 2_001.0, 200_109.11],
        ]),
        (2, &[
            [0.100006, -149_761.3, -5.969, 20.230, 3_751.0, 300_080.44],
            [0.403007, 170_036.5, -56.158, 28.147, 201.0, 179_547.78],
        ]),
        (2, &[
            [0.100006, -149_761.3, -5.969, 20.231, 3_751.0, 300_080.44],
            [0.410007, 170_037.8, -56.155, 28.142, 201.0, 179_548.31],
        ]),
        (2, &[
            [0.100006, -149_761.3, -5.969, 20.231, 3_751.0, 300_080.44],
            [0.420006, 170_038.9, -56.155, 28.089, 201.0, 179_549.73],
        ]),
    ];

    /// It still gives that, also where a strong sender splatters for longer than noise takes to be learnt.
    #[test]
    fn a_stream_whose_noise_keeps_its_level_gives_what_it_gave_before() {
        let mut bands = vec![];
        for rate in [250_000, RATE] {
            for (hz, level, noise, offset) in [(9e4, -10.0, -60.0, 0.0), (-7e4, -25.0, -45.0, 0.1), (0.0, -15.0, -50.0, 0.03)] {
                let fast = (0..2_001).map(|i| [60.0, 120.0, 180.0][i * i % 3]).collect();
                let sent = vec![
                    keyer(hz, level, 0.05, contact(350.0)),
                    keyer(-hz - 2e4, level - 5.0, 0.4, fast),
                    keyer(4e4, -30.0, 0.1, vec![1e7]),
                ];
                let mut iq = band(rate, sent, noise, 1.0, 21);
                iq.iter_mut().for_each(|v| v.re += offset);
                bands.push((rate, iq));
            }
        }
        for after_s in [0.003, 0.010, 0.020] {
            bands.push((500_000, band(500_000, strong_then_weak(80.0, after_s), -72.0, 0.75, 1)));
        }
        let gave: Vec<(u64, Vec<[f64; 6]>)> = bands
            .iter()
            .map(|(rate, iq)| {
                let mut r = BurstReceiver::new(*rate).unwrap();
                let row = |b: &Burst| {
                    let long = b.runs.iter().map(|&us| f64::from(us)).sum();
                    [b.at, b.hz, f64::from(b.level_db), f64::from(b.snr_db), b.runs.len() as f64, long]
                };
                let bursts = r.process(iq).iter().map(row).collect();
                (r.counts().opened, bursts)
            })
            .collect();
        for (i, (now, before)) in gave.iter().zip(&BEFORE_IT_LEARNT).enumerate() {
            assert_eq!((now.0, now.1.len()), (before.0, before.1.len()), "band {i}: {gave:?}");
            for (a, b) in now.1.iter().zip(before.1) {
                let near = a.iter().zip(b).zip([1e-5, 1.0, 0.01, 0.01, 0.0, 0.5]).all(|((a, b), by)| (a - b).abs() <= by);
                assert!(near, "band {i}: {a:?}, not {b:?}");
            }
        }
    }

    /// A strong sender keyed without a pause from 0.1 to 0.4 s, and `after_s` later a weak one elsewhere.
    fn strong_then_weak(unit: f32, after_s: f64) -> Vec<Keyer> {
        let fast = vec![unit; 2 * (150_000.0 / unit) as usize + 1];
        vec![keyer(-150e3, -5.0, 0.1, fast), keyer(170e3, -56.0, 0.4 + after_s, contact(350.0))]
    }

    /// In each frame it splatters over the band, which then lies lifted and flat; that is no noise that
    /// rose, and whoever sends after it is heard as before. So it is with edges at the same places of
    /// every frame.
    #[test]
    fn the_splatter_of_a_strong_sender_is_not_learnt_as_noise() {
        for (unit, after_s) in [(80.0, 0.003), (80.0, 0.010), (80.0, 0.020), (128.0, 0.003), (50.0, 0.003), (120.0, 0.003)] {
            for seed in 1..=2 {
                let got = receive(500_000, &band(500_000, strong_then_weak(unit, after_s), -72.0, 0.75, seed));
                let whole = got.iter().filter(|b| (b.hz - 170e3).abs() < 3e3 && b.runs.len() == 201).count();
                assert_eq!(whole, 1, "{unit} µs, {after_s} s after, seed {seed}");
            }
        }
    }

    /// Where someone sends most of the time, the noise is learnt from what is left: each burst is received
    /// whole, from the second at the latest, and what else is given begins before the noise was learnt.
    #[test]
    fn a_sender_on_most_of_the_time_is_received_soon_after_the_noise_rose() {
        let runs: Vec<f32> = [1_500.0, 500.0].repeat(60).into_iter().chain([1_500.0]).collect();
        for rate in [250_000, 1_000_000] {
            let sender = Keyer { every_s: 0.16, ..keyer(37.5e3, -20.0, 0.0, runs.clone()) };
            let mut r = BurstReceiver::new(rate).unwrap();
            let mut got = r.process(&quieter(rate, -80.0)).to_vec();
            got.extend_from_slice(r.process(&band(rate, vec![sender], -50.0, 3.0, 5)));
            let (whole, others): (Vec<&Burst>, Vec<&Burst>) =
                got.iter().partition(|b| b.runs.len() == 121 && (b.hz - 37.5e3).abs() < 1.5e3);
            let (whole, others) = (whole.iter().map(|b| b.at), others.iter().map(|b| b.at));
            assert!(whole.len() >= 17, "{rate}: {whole:?} whole, {others:?} not");
            assert!(others.clone().all(|at| at < 2.0 + 0.06), "{rate}: {others:?}");
        }
    }

    /// What lies near one edge of the band is heard at the other too, and would be placed beyond it.
    #[test]
    fn no_burst_is_placed_beyond_the_band() {
        let sent = contact(350.0);
        let got = receive(250_000, &band(250_000, vec![keyer(100e3, -12.0, 0.05, sent)], -50.0, 0.45, 3));
        assert_eq!(got.len(), 1, "{:?}", got.iter().map(|b| b.hz).collect::<Vec<_>>());
        assert!((got[0].hz - 100e3).abs() < 500.0);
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
