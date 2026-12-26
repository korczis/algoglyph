//! A radio's own faults taken out of its IQ, blindly: the constant it adds (DC) and the mirror
//! image a mismatch of its I and Q paths puts on the other side of the centre.
//!
//! A radio whose Q path is `g` times as strong as I and `p` off the right angle gives not `x` but
//! `a x + b x*` (and a constant): every station gets a weak copy at minus its frequency. With
//! `w = b / a*` the copy goes away again, for every signal: `y - w y*` holds no `x*`
//! (`algorithms/iq-correction/algorithm.lean` proves it).
//!
//! **How `w` is found.** From the samples alone, frequency by frequency. A station at bin `k`
//! alone gives `Y(k) Y(-k) = w |Y(k)|^2`, whatever it sends. [`IqBalance`] averages that product
//! and both powers for every pair of bins, and [`IqRules`] trusts a pair only where
//!
//! - one side is much stronger than the other: a signal that lies on both sides, or around the
//!   centre, is none of the radio's doing and must not be "corrected";
//! - the two sides move together: another station on the mirror frequency has a phase of its own,
//!   and its product with this one averages away. Of two independent bins over `m` frames the
//!   coherence passes `c` with probability `(1 - c)^(m - 1)`;
//! - it is not at the centre, where the constant and slow drift live.
//!
//! Where no pair can be trusted the last correction stays. The constant is taken away only while
//! the middle bin holds still, so a station that is really there is not notched out.
//!
//! **Where it fails.** With no station away from the centre there is nothing to learn from: the
//! correction stays what it was. A steady carrier within a few hertz of the centre is the same thing
//! as a constant and goes with it. Two steady carriers at exactly opposite frequencies look like a
//! station and its image. A mismatch that changes along the band has no single `w`: the strongest
//! station decides, and [`Fit::spread_db`] says how far the others disagree. Copies at other
//! multiples of a station's frequency come from distortion, not from the mismatch, and stay.
//!
//! **Measured** (`just dsp-bench`): with noise at -50 dBFS over 1 MHz and Q 0.5 dB and 2 degrees out,
//! the image falls from -29.5 dB beside its station to -81.5 with the station at -10 dBFS, -61.4 at
//! -30 and -55.4 at -40; at -50 the image lies under the noise and stays. One sample costs 1.2 ns.
//!
//! Nothing here is the only way to do it: [`Judge`] decides what is corrected, a closure is one,
//! and it may ask [`IqRules`] first. See it work:
//! `cargo run -p algoglyph-kernels --example iq_correction`.
//!
//! ```
//! use algoglyph_kernels::dsp::iq::{Correction, IqBalance, IqRules, IqSettings, Judge, Seen};
//! use algoglyph_kernels::dsp::synth::{am, unbalance};
//!
//! // a station 100 kHz above the centre, through a radio 1 dB and 3 degrees out, with some DC
//! let mut iq = am(&vec![0.0; 1 << 19], 1e6, 100_000.0, 0.0, -10.0);
//! unbalance(&mut iq, 1.0, 3.0, 0.02, -0.01);
//!
//! let mut balance = IqBalance::new(IqSettings::default(), IqRules::default()).unwrap();
//! balance.process(&mut iq);
//! let found = balance.correction();
//! assert!((found.gain_db() - 1.0).abs() < 0.01 && (found.phase_deg() - 3.0).abs() < 0.05);
//! assert!((found.dc.re - 0.02).abs() < 1e-4);
//!
//! // intercept it: the usual rules for the image, but never touch the constant
//! let mut usual = IqRules::default();
//! let mut mine = |seen: &Seen, now: Correction| Correction {
//!     dc: Default::default(),
//!     ..usual.judge(seen, now)
//! };
//! balance.process_by(&mut iq, &mut mine);
//! assert_eq!(balance.correction().dc.re, 0.0);
//! ```

use super::fft::Fft;
use super::window::blackman_harris;
use super::C32;

/// The largest sample a frame may hold, full scale being 1: one beyond it, or one that is no number,
/// leaves its frame out of the averages.
pub const LARGEST: f32 = 1e4;

/// What is taken out of the samples: a constant, and `mirror` times their conjugate.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Correction {
    /// The constant the radio adds.
    pub dc: C32,
    /// `w`: how strong the image is beside its station, and in which phase. Below 1.
    pub mirror: C32,
}

impl Correction {
    /// The correction of a radio whose Q path is `gain_db` stronger than I and `phase_deg` off the
    /// right angle, with no constant: `w = (1 - r) / (1 + r)`, `r = g e^(-j p)`.
    ///
    /// ```
    /// use algoglyph_kernels::dsp::iq::Correction;
    /// let c = Correction::of(1.0, 3.0);
    /// assert!((c.gain_db() - 1.0).abs() < 1e-5 && (c.phase_deg() - 3.0).abs() < 1e-5);
    /// // such a radio puts the image 24 dB under the station
    /// assert!((c.image_db() + 24.0).abs() < 0.1);
    /// ```
    pub fn of(gain_db: f64, phase_deg: f64) -> Self {
        let (s, c) = (-phase_deg.to_radians()).sin_cos();
        let g = 10f64.powf(gain_db / 20.0);
        let (re, im) = mobius(g * c, g * s);
        Self {
            dc: C32::default(),
            mirror: C32::new(re as f32, im as f32),
        }
    }

    /// `r`, the inverse of what [`Correction::of`] does: the same map again.
    fn ratio(&self) -> (f64, f64) {
        mobius(self.mirror.re.into(), self.mirror.im.into())
    }

    /// How much stronger the Q path is than I, dB.
    pub fn gain_db(&self) -> f64 {
        let (re, im) = self.ratio();
        20.0 * re.hypot(im).log10()
    }

    /// How far Q is off the right angle, degrees.
    pub fn phase_deg(&self) -> f64 {
        let (re, im) = self.ratio();
        -im.atan2(re).to_degrees()
    }

    /// The image this correction takes out, in dB beside its station.
    pub fn image_db(&self) -> f64 {
        10.0 * (f64::from(self.mirror.norm_sqr()) + 1e-20).log10()
    }

    /// Whether it can be applied: numbers, and an image weaker than its station.
    pub fn is_sound(&self) -> bool {
        self.dc.norm_sqr() <= LARGEST * LARGEST && self.mirror.norm_sqr() < 1.0
    }

    /// One sample corrected; the scale gives the station back its strength.
    pub fn apply(&self, y: C32) -> C32 {
        Terms::from(*self).apply(y)
    }
}

/// `(1 - z) / (1 + z)`, its own inverse.
fn mobius(re: f64, im: f64) -> (f64, f64) {
    let d = (1.0 + re).powi(2) + im * im;
    ((1.0 - re * re - im * im) / d, -2.0 * im / d)
}

/// A correction as the four real factors and two constants that one sample needs.
#[derive(Clone, Copy, Debug)]
struct Terms([f32; 5]);

impl From<Correction> for Terms {
    fn from(c: Correction) -> Self {
        let (dc, w) = (c.dc, c.mirror);
        let scale = 1.0 / (1.0 - w.norm_sqr());
        // z = y - w y*, y = i + j q: re = (1 - wr) i - wi q, im = (1 + wr) q - wi i
        let (ii, x, qq) = ((1.0 - w.re) * scale, -w.im * scale, (1.0 + w.re) * scale);
        let (re, im) = (-(ii * dc.re + x * dc.im), -(x * dc.re + qq * dc.im));
        Self([ii, x, qq, re, im])
    }
}

impl Terms {
    #[inline(always)]
    fn apply(&self, y: C32) -> C32 {
        let [ii, x, qq, re, im] = self.0;
        C32::new(ii * y.re + x * y.im + re, x * y.re + qq * y.im + im)
    }

    /// The part `t` of the way from `self` to `to`.
    #[inline(always)]
    fn towards(&self, to: &Self, t: f32) -> Self {
        let mut v = self.0;
        for (a, b) in v.iter_mut().zip(to.0) {
            *a += (b - *a) * t;
        }
        Self(v)
    }
}

/// How the samples are looked at.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct IqSettings {
    /// The samples in a frame: a power of two, [`SIZES`].
    pub size: usize,
    /// One frame in this many is looked at, 2 to 1024: the mismatch does not hurry. The gaps vary
    /// about that, so that no carrier turns by whole turns from one look to the next and seems
    /// to stand still.
    pub every: usize,
    /// The frames remembered, 8 to 65536: each measurement is their average.
    pub memory: u32,
}

/// The frame sizes [`IqBalance`] may have.
pub const SIZES: (usize, usize) = (64, 16_384);

impl Default for IqSettings {
    fn default() -> Self {
        Self {
            size: 1024,
            every: 8,
            memory: 64,
        }
    }
}

/// What has been seen of two bins at opposite frequencies, averaged over the frames.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
#[repr(C)]
pub struct Pair {
    /// The power above the centre and the power below it.
    pub upper: f32,
    pub lower: f32,
    /// The product of the two bins, as complex numbers.
    pub cross: C32,
}

/// What a [`Judge`] decides from.
#[derive(Clone, Copy, Debug)]
pub struct Seen<'a> {
    /// The frames in the averages, up to [`IqSettings::memory`].
    pub frames: u32,
    /// The mean of the middle bin, and of its power: a constant alone gives `|mean|^2 = power`.
    pub mean: C32,
    pub power: f32,
    /// The pairs of bins, from one bin beside the centre outwards.
    pub pairs: &'a [Pair],
}

/// A bin this much weaker than the loudest, as powers, holds no station: the window's sidelobes
/// and the rounding of the transform lie there, 92 dB down.
const AUDIBLE: f32 = 1e-9;

/// A mirror image fitted to the pairs that can be trusted.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Fit {
    /// `w`, weighed by the stations' powers.
    pub mirror: C32,
    /// The pairs it stands on.
    pub pairs: u32,
    /// How far those pairs disagree with it, in dB beside a station: the image that stays because
    /// the mismatch is not the same along the band, or because of noise.
    pub spread_db: f32,
}

impl Seen<'_> {
    /// The image, from the pairs `rules` trust; `None` where there is none.
    pub fn fit(&self, rules: &IqRules) -> Option<Fit> {
        if self.frames < rules.frames {
            return None;
        }
        let contrast = 10f32.powf(rules.contrast_db / 10.0);
        let coherence = f64::from(rules.coherence);
        let loudest = self
            .pairs
            .iter()
            .fold(self.power, |m, p| m.max(p.upper).max(p.lower));
        let trusted = self.pairs.iter().skip(rules.guard).filter(|p| {
            let (strong, weak) = (p.upper.max(p.lower), p.upper.min(p.lower));
            // the product of four levels: too small for f32 where the band is quiet
            let (re, im) = (f64::from(p.cross.re), f64::from(p.cross.im));
            let together = re * re + im * im >= coherence * f64::from(strong) * f64::from(weak);
            weak > 0.0 && strong >= AUDIBLE * loudest && strong >= contrast * weak && together
        });
        let (mut n, mut strong, mut re, mut im) = (0u32, 0f64, 0f64, 0f64);
        for p in trusted.clone() {
            n += 1;
            strong += f64::from(p.upper.max(p.lower));
            re += f64::from(p.cross.re);
            im += f64::from(p.cross.im);
        }
        if n == 0 {
            return None;
        }
        let mirror = C32::new((re / strong) as f32, (im / strong) as f32);
        let off: f64 = trusted
            .map(|p| {
                let s = p.upper.max(p.lower);
                let e = C32::new(p.cross.re / s, p.cross.im / s) - mirror;
                f64::from(s) * f64::from(e.norm_sqr())
            })
            .sum();
        Some(Fit {
            mirror,
            pairs: n,
            spread_db: (10.0 * (off / strong + 1e-20).log10()) as f32,
        })
    }
}

/// What decides which correction is used from here on. A closure of the same arguments is one.
pub trait Judge {
    /// `seen` is what the frames say, `now` the correction in use. Asked after every frame looked
    /// at. An answer that is not sound ([`Correction::is_sound`]) changes nothing.
    fn judge(&mut self, seen: &Seen, now: Correction) -> Correction;
}

impl<F: FnMut(&Seen, Correction) -> Correction> Judge for F {
    fn judge(&mut self, seen: &Seen, now: Correction) -> Correction {
        self(seen, now)
    }
}

/// The usual [`Judge`]: which bins it believes.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct IqRules {
    /// The frames wanted before anything is corrected.
    pub frames: u32,
    /// This many bins beside the centre are not asked: the window spreads the centre over 4.
    pub guard: usize,
    /// How much stronger one side of a pair must be than the other, dB. A radio whose image is
    /// nearer than this is not corrected: it would be a worse one than any sold, and two
    /// stations facing each other at like levels are common.
    pub contrast_db: f32,
    /// How much of the weaker side must follow the stronger, 0 to 1.
    pub coherence: f32,
    /// How much of the middle bin must hold still to be a constant, 0 to 1; above 1 the constant
    /// is left alone.
    pub still: f32,
}

impl Default for IqRules {
    fn default() -> Self {
        Self {
            frames: 32,
            guard: 8,
            contrast_db: 20.0,
            coherence: 0.5,
            still: 0.5,
        }
    }
}

impl Judge for IqRules {
    fn judge(&mut self, seen: &Seen, now: Correction) -> Correction {
        let mut to = now;
        if let Some(fit) = seen.fit(self) {
            to.mirror = fit.mirror;
        }
        let steady = seen.mean.norm_sqr() >= self.still * seen.power;
        if seen.frames >= self.frames && steady {
            to.dc = seen.mean;
        }
        to
    }
}

/// Measures the mismatch and the constant of a stream, and takes them out as it passes. It
/// allocates only when it is made, and any cut of the stream gives the same samples.
#[derive(Clone, Debug)]
pub struct IqBalance {
    settings: IqSettings,
    rules: IqRules,
    fft: Fft<f32>,
    window: Vec<f32>,
    re: Vec<f32>,
    im: Vec<f32>,
    /// The samples in the frame being filled, and those to let pass before it.
    at: usize,
    skip: usize,
    /// The state of the generator the gaps come from.
    gaps: u32,
    /// The frame being filled holds a sample that is no number.
    spoilt: bool,
    frames: u32,
    mean: C32,
    power: f32,
    pairs: Vec<Pair>,
    held: bool,
    now: Correction,
    /// The terms in use, those they came from, and how many samples of the way are done.
    terms: Terms,
    from: Terms,
    done: usize,
}

impl IqBalance {
    /// `None` where `settings` are out of range.
    pub fn new(settings: IqSettings, rules: IqRules) -> Option<Self> {
        let IqSettings {
            size,
            every,
            memory,
        } = settings;
        let fits = (SIZES.0..=SIZES.1).contains(&size)
            && (2..=1024).contains(&every)
            && (8..=65_536).contains(&memory);
        let fft = Fft::new(size).filter(|_| fits)?;
        let terms = Terms::from(Correction::default());
        Some(Self {
            settings,
            rules,
            fft,
            window: blackman_harris(size).iter().map(|&v| v as f32).collect(),
            re: vec![0.0; size],
            im: vec![0.0; size],
            at: 0,
            skip: 0,
            gaps: 1,
            spoilt: false,
            frames: 0,
            mean: C32::default(),
            power: 0.0,
            pairs: vec![Pair::default(); size / 2 - 1],
            held: false,
            now: Correction::default(),
            terms,
            from: terms,
            done: size,
        })
    }

    /// The correction in use.
    pub fn correction(&self) -> Correction {
        self.now
    }

    /// What the frames say so far.
    pub fn seen(&self) -> Seen<'_> {
        Seen {
            frames: self.frames,
            mean: self.mean,
            power: self.power,
            pairs: &self.pairs,
        }
    }

    /// The image the usual rules read from it, whether or not it is in use.
    pub fn fit(&self) -> Option<Fit> {
        self.seen().fit(&self.rules)
    }

    /// Use `to` from here on, and hold it. False, and nothing changes, if it is not sound.
    pub fn set(&mut self, to: Correction) -> bool {
        let sound = to.is_sound();
        if sound {
            self.held = true;
            self.head_for(to);
        }
        sound
    }

    /// Keep the correction as it is (the frames are still looked at), or follow them again.
    pub fn hold(&mut self, on: bool) {
        self.held = on;
    }

    /// Forget the frames, not the correction: for a radio that was tuned elsewhere.
    pub fn forget(&mut self) {
        (self.at, self.frames, self.spoilt) = (0, 0, false);
    }

    /// Correct `iq` in place.
    pub fn process(&mut self, iq: &mut [C32]) {
        let mut rules = self.rules;
        self.process_by(iq, &mut rules);
    }

    /// [`Self::process`] with `judge` in the place of the usual rules.
    pub fn process_by(&mut self, mut iq: &mut [C32], judge: &mut dyn Judge) {
        let size = self.settings.size;
        while !iq.is_empty() {
            let passing = self.skip > 0;
            let left = if passing { self.skip } else { size - self.at };
            let (part, rest) = iq.split_at_mut(iq.len().min(left));
            if passing {
                self.skip -= part.len();
            } else {
                self.fill(part);
            }
            self.correct(part);
            if self.at == size {
                (self.at, self.skip) = (0, self.gap());
                self.look(judge);
            }
            iq = rest;
        }
    }

    /// Put `part` into the frame, under the window.
    fn fill(&mut self, part: &[C32]) {
        let at = self.at..self.at + part.len();
        let (re, im) = (&mut self.re[at.clone()], &mut self.im[at.clone()]);
        for (((x, w), re), im) in part.iter().zip(&self.window[at]).zip(re).zip(im) {
            // a comparison no NaN passes
            self.spoilt |= !(x.re.abs() <= LARGEST && x.im.abs() <= LARGEST);
            (*re, *im) = (x.re * w, x.im * w);
        }
        self.at += part.len();
    }

    /// The samples until the next frame: from none to twice the usual, all as likely.
    fn gap(&mut self) -> usize {
        self.gaps ^= self.gaps << 13;
        self.gaps ^= self.gaps >> 17;
        self.gaps ^= self.gaps << 5;
        let most = 2 * (self.settings.every - 1) * self.settings.size;
        ((u64::from(self.gaps) * (most as u64 + 1)) >> 32) as usize
    }

    /// Take the correction out of `x`, on the way to a new one while there is one.
    fn correct(&mut self, x: &mut [C32]) {
        let size = self.settings.size;
        let (moving, steady) = x.split_at_mut(x.len().min(size - self.done));
        for v in moving {
            self.done += 1;
            let t = self.done as f32 / size as f32;
            *v = self.from.towards(&self.terms, t).apply(*v);
        }
        let terms = self.terms;
        for v in steady {
            *v = terms.apply(*v);
        }
    }

    /// Go to `to` over the next frame's length, from wherever the terms are now.
    fn head_for(&mut self, to: Correction) {
        let t = self.done as f32 / self.settings.size as f32;
        self.from = self.from.towards(&self.terms, t);
        (self.now, self.terms, self.done) = (to, to.into(), 0);
    }

    /// Add the full frame to the averages and ask `judge`.
    fn look(&mut self, judge: &mut dyn Judge) {
        if core::mem::take(&mut self.spoilt) {
            return;
        }
        let Self { fft, re, im, .. } = self;
        fft.transform(re, im);
        self.frames = (self.frames + 1).min(self.settings.memory);
        // a plain average at first, then the oldest fade
        let (k, first) = (1.0 / self.frames as f32, self.frames == 1);
        let bin = |k: usize| {
            let i = self.fft.bin(k);
            C32::new(self.re[i], self.im[i])
        };
        let mix = |old: f32, new: f32| if first { new } else { old + (new - old) * k };
        let mix_c = |old: C32, new: C32| C32::new(mix(old.re, new.re), mix(old.im, new.im));
        let middle = bin(0);
        self.mean = mix_c(self.mean, middle);
        self.power = mix(self.power, middle.norm_sqr());
        let size = self.settings.size;
        for (i, p) in self.pairs.iter_mut().enumerate() {
            let (u, l) = (bin(i + 1), bin(size - 1 - i));
            p.upper = mix(p.upper, u.norm_sqr());
            p.lower = mix(p.lower, l.norm_sqr());
            p.cross = mix_c(p.cross, u * l);
        }
        if !self.held {
            let to = judge.judge(&self.seen(), self.now);
            if to != self.now && to.is_sound() {
                self.head_for(to);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::dsp::synth::{add_noise, am, fm, murmur, tones, unbalance};
    use core::f64::consts::TAU;

    const RATE: f64 = 1e6;

    /// A station sending a murmur of its own (`seed`) by FM, about `dev` Hz either way.
    fn station(n: usize, hz: f64, level: f64, seed: u64, dev: f64) -> Vec<C32> {
        fm(&murmur(n, RATE, 3_000.0, seed), RATE, hz, dev, level)
    }

    fn sum(parts: &[&[C32]]) -> Vec<C32> {
        let mut out = parts[0].to_vec();
        for p in &parts[1..] {
            out.iter_mut().zip(*p).for_each(|(a, b)| *a += *b);
        }
        out
    }

    /// How strong the image of `s` is in `y`, in dB beside the station itself: `y` held against the
    /// conjugate of what was sent and against what was sent. It knows nothing of the bins the
    /// corrector looks at.
    fn image_db(y: &[C32], s: &[C32]) -> f64 {
        let held = |turn: f32| {
            let (re, im) = y.iter().zip(s).fold((0f64, 0f64), |(re, im), (y, s)| {
                let v = *y * C32::new(s.re, turn * s.im);
                (re + f64::from(v.re), im + f64::from(v.im))
            });
            re.hypot(im)
        };
        20.0 * (held(1.0) / held(-1.0) + 1e-12).log10()
    }

    /// The difference of two streams, in dB beside the second.
    fn off_db(y: &[C32], x: &[C32]) -> f64 {
        let e: f64 = y
            .iter()
            .zip(x)
            .map(|(y, x)| f64::from((*y - *x).norm_sqr()))
            .sum();
        let p: f64 = x.iter().map(|x| f64::from(x.norm_sqr())).sum();
        10.0 * (e / p + 1e-20).log10()
    }

    fn usual() -> IqBalance {
        IqBalance::new(IqSettings::default(), IqRules::default()).unwrap()
    }

    /// `x` through a radio that is out by so much, then corrected; the tail, after it settled.
    fn settled(
        x: &[C32],
        gain: f64,
        phase: f64,
        dc: (f64, f64),
    ) -> (IqBalance, Vec<C32>, Vec<C32>) {
        let mut y = x.to_vec();
        unbalance(&mut y, gain, phase, dc.0, dc.1);
        let (tail, mut b) = (x.len() / 2, usual());
        let raw = y[tail..].to_vec();
        b.process(&mut y);
        (b, raw, y.split_off(tail))
    }

    const N: usize = 1 << 20;

    #[test]
    fn a_strong_stations_image_goes_and_the_mismatch_is_named() {
        let s = station(N, 120_000.0, -10.0, 9, 5_000.0);
        let mut x = s.clone();
        add_noise(&mut x, -50.0, 3);
        for (gain, phase) in [(0.1, 0.5), (0.5, -2.0), (-1.0, 3.0), (1.0, 6.0)] {
            let (b, raw, y) = settled(&x, gain, phase, (0.0, 0.0));
            let (before, after) = (image_db(&raw, &s[N / 2..]), image_db(&y, &s[N / 2..]));
            println!("{gain} dB {phase} deg: image {before:.1} -> {after:.1} dB");
            let c = b.correction();
            assert!(
                (before - Correction::of(gain, phase).image_db()).abs() < 0.3,
                "{before}"
            );
            assert!(
                after < -60.0 && after < before - 15.0,
                "{gain} {phase}: {before} {after}"
            );
            assert!(
                (c.gain_db() - gain).abs() < 0.02 && (c.phase_deg() - phase).abs() < 0.1,
                "{c:?}"
            );
            assert!(b.fit().unwrap().pairs > 0);
        }
    }

    #[test]
    fn a_station_that_is_really_on_the_mirror_frequency_stays() {
        // 24 dB under the strong one, as an image might be, but it says something else
        let s = station(N, 120_000.0, -10.0, 9, 5_000.0);
        let t = station(N, -120_000.0, -34.0, 11, 4_000.0);
        let x = sum(&[&s, &t]);
        let (b, _, y) = settled(&x, 0.0, 0.0, (0.0, 0.0));
        assert!(
            off_db(&y, &x[N / 2..]) < -60.0,
            "{} {:?}",
            off_db(&y, &x[N / 2..]),
            b.fit()
        );
        // and with a mismatch another station can tell, both keep their own and lose the image
        let other = station(N, 310_000.0, -20.0, 7, 3_000.0);
        let (_, raw, y) = settled(&sum(&[&x, &other]), 1.0, 3.0, (0.0, 0.0));
        let of = |v: &[C32]| image_db(v, &other[N / 2..]);
        assert!(
            of(&raw) > -25.0 && of(&y) < -40.0,
            "{} {}",
            of(&raw),
            of(&y)
        );
    }

    #[test]
    fn a_station_around_the_centre_is_not_touched() {
        // AM lies on both sides alike and its carrier may be anywhere near: not the radio's doing
        let voice = tones(&[700.0, 9_000.0], 0.4, RATE, N);
        let near = am(&voice, RATE, 37.0, 0.8, -10.0);
        let wide = station(N, 0.0, -10.0, 4, 75_000.0);
        for (name, x) in [("am", near), ("fm", wide)] {
            let (b, _, y) = settled(&x, 0.0, 0.0, (0.0, 0.0));
            let off = off_db(&y, &x[N / 2..]);
            println!(
                "{name}: changed by {off:.1} dB, {:?} {:?}",
                b.correction(),
                b.fit()
            );
            assert!(off < -40.0, "{name}: {off}");
        }
    }

    #[test]
    fn the_constant_goes_and_a_station_beside_it_keeps_its_own() {
        let s = station(N, 200_000.0, -20.0, 9, 5_000.0);
        let (b, _, y) = settled(&s, 0.0, 0.0, (0.03, -0.05));
        let c = b.correction().dc;
        assert!(
            (c.re - 0.03).abs() < 1e-4 && (c.im + 0.05).abs() < 1e-4,
            "{c:?}"
        );
        assert!(off_db(&y, &s[N / 2..]) < -50.0);
        // never asked to: the constant stays
        let rules = IqRules {
            still: 2.0,
            ..IqRules::default()
        };
        let mut b = IqBalance::new(IqSettings::default(), rules).unwrap();
        b.process(&mut vec![C32::new(0.1, 0.0); N / 2]);
        assert_eq!(b.correction(), Correction::default());
    }

    #[test]
    fn a_carrier_beside_the_centre_is_no_constant_wherever_it_stands() {
        // among them those that turn by whole turns over a frame or over eight of them
        for hz in [30.0, 122.0703125, 244.140625, 976.5625] {
            let x = am(&vec![0.0; N / 2], RATE, hz, 0.0, -10.0);
            let (b, _, y) = settled(&x, 0.0, 0.0, (0.0, 0.0));
            assert_eq!(b.correction(), Correction::default(), "{hz}");
            assert!(y == x[N / 4..]);
        }
    }

    /// The limits the documentation states: what no blind look can tell from the radio's faults.
    #[test]
    fn what_looks_like_a_fault_is_taken_for_one() {
        // a carrier on the centre
        let x = am(&vec![0.0; N], RATE, 0.0, 0.0, -20.0);
        let (_, _, y) = settled(&x, 0.0, 0.0, (0.0, 0.0));
        assert!(off_db(&y, &x[N / 2..]) > -0.1 && y.iter().all(|v| v.norm_sqr() < 1e-8));
        // two steady carriers facing each other: the weaker goes
        let carrier = |hz, level| am(&vec![0.0; N], RATE, hz, 0.0, level);
        let (a, b) = (carrier(150_000.0, -10.0), carrier(-150_000.0, -35.0));
        let (c, _, _) = settled(&sum(&[&a, &b]), 0.0, 0.0, (0.0, 0.0));
        assert!((c.correction().image_db() + 25.0).abs() < 0.1);
        // and a radio worse than the rules allow for is left alone, until they are told
        let mut y = station(N, 120_000.0, -10.0, 7, 5_000.0);
        unbalance(&mut y, 3.0, 10.0, 0.0, 0.0);
        let rules = IqRules {
            contrast_db: 12.0,
            ..IqRules::default()
        };
        let mut told = IqBalance::new(IqSettings::default(), rules).unwrap();
        told.process(&mut y.clone());
        assert!(
            (told.correction().gain_db() - 3.0).abs() < 0.02,
            "{:?}",
            told.correction()
        );
        let mut b = usual();
        b.process(&mut y);
        assert_eq!(b.correction().mirror, C32::default());
    }

    #[test]
    fn with_nothing_to_learn_from_nothing_changes() {
        let mut x = vec![C32::default(); N / 2];
        add_noise(&mut x, -20.0, 5);
        let mut y = x.clone();
        let mut b = usual();
        b.process(&mut y);
        assert_eq!((b.correction().mirror, b.fit()), (C32::default(), None));
        // silence too, and what was learnt before outlives it
        assert!(b.set(Correction::of(1.0, 2.0)));
        b.hold(false);
        b.process(&mut vec![C32::default(); N / 2]);
        assert_eq!(b.correction().mirror, Correction::of(1.0, 2.0).mirror);
    }

    /// The limit the documentation states: a mismatch that turns along the band.
    #[test]
    fn a_mismatch_that_changes_along_the_band_leaves_the_weaker_stations_image() {
        let a = station(N, 120_000.0, -10.0, 9, 5_000.0);
        let b = station(N, 350_000.0, -20.0, 7, 3_000.0);
        let (mut ya, mut yb) = (a.clone(), b.clone());
        unbalance(&mut ya, 0.5, 1.0, 0.0, 0.0);
        unbalance(&mut yb, 0.5, 5.0, 0.0, 0.0);
        let mut y = sum(&[&ya, &yb]);
        let mut c = usual();
        c.process(&mut y);
        let of = |s: &[C32]| image_db(&y[N / 2..], &s[N / 2..]);
        let spread = c.fit().unwrap().spread_db;
        println!(
            "strong {:.1}, weak {:.1}, spread {spread:.1}",
            of(&a),
            of(&b)
        );
        assert!(of(&a) < -45.0 && of(&b) > -35.0, "{} {}", of(&a), of(&b));
        assert!((-45.0..-30.0).contains(&spread), "{spread}");
    }

    #[test]
    fn any_cut_of_the_stream_gives_the_same_samples() {
        let mut x = station(200_000, 120_000.0, -10.0, 9, 5_000.0);
        unbalance(&mut x, 1.0, 3.0, 0.02, 0.0);
        let settings = IqSettings {
            size: 256,
            every: 3,
            memory: 40,
        };
        let make = || IqBalance::new(settings, IqRules::default()).unwrap();
        let mut whole = x.clone();
        make().process(&mut whole);
        for cut in [1, 255, 256, 1000, 4097] {
            let (mut y, mut b) = (x.clone(), make());
            y.chunks_mut(cut).for_each(|c| b.process(c));
            assert!(y == whole, "{cut}");
        }
    }

    #[test]
    fn a_new_correction_comes_without_a_step() {
        let mut b = usual();
        assert!(b.set(Correction {
            dc: C32::new(0.5, 0.0),
            ..Default::default()
        }));
        let mut y = vec![C32::new(0.5, 0.0); 700];
        b.process(&mut y);
        // halfway there it is sent back
        assert!(b.set(Correction::default()));
        let mut z = vec![C32::new(0.5, 0.0); 2000];
        b.process(&mut z);
        y.extend(z);
        let largest = y
            .windows(2)
            .map(|w| (w[1].re - w[0].re).abs())
            .fold(0.0, f32::max);
        assert!(largest < 1e-3, "{largest}");
        assert_eq!(y.last(), Some(&C32::new(0.5, 0.0)));
    }

    #[test]
    fn a_judge_of_ones_own_and_a_correction_given() {
        let mut x = station(N / 2, 120_000.0, -10.0, 9, 5_000.0);
        let mut asked = 0;
        let mut b = usual();
        b.process_by(&mut x, &mut |seen: &Seen, now: Correction| {
            asked += 1;
            assert_eq!(seen.pairs.len(), 511);
            // one that is not sound is refused, whatever a judge says
            Correction {
                mirror: C32::new(if asked > 9 { 2.0 } else { 0.1 }, 0.0),
                ..now
            }
        });
        let frames = b.seen().frames;
        assert!(
            (50..80).contains(&asked) && b.correction().mirror.re == 0.1,
            "{asked}"
        );
        assert!(!b.set(Correction {
            mirror: C32::new(f32::NAN, 0.0),
            ..Default::default()
        }));
        assert!(!b.set(Correction {
            dc: C32::new(f32::INFINITY, 0.0),
            ..Default::default()
        }));
        // held: the frames are looked at, nobody is asked
        b.hold(true);
        b.process_by(&mut x, &mut |_: &Seen, _: Correction| -> Correction {
            panic!("held")
        });
        assert!(b.correction().mirror.re == 0.1 && b.seen().frames >= frames);
        b.forget();
        assert_eq!(
            (b.correction().mirror.re, b.seen().frames, b.fit()),
            (0.1, 0, None)
        );
    }

    #[test]
    fn a_frame_with_a_sample_that_is_no_number_is_left_out() {
        let mut b = usual();
        let mut x = vec![C32::new(0.1, 0.0); 1024];
        x[5].im = f32::NAN;
        b.process(&mut x);
        assert_eq!(b.seen().frames, 0);
        b.process(&mut vec![C32::new(0.1, 0.0); 40 * 1024]);
        assert!(b.seen().frames > 0);
        assert!((b.seen().mean.re - 0.1).abs() < 1e-6);
    }

    #[test]
    fn settings_out_of_range_are_refused() {
        let ok = IqSettings::default();
        for s in [
            IqSettings { size: 32, ..ok },
            IqSettings { size: 1000, ..ok },
            IqSettings { size: 32_768, ..ok },
            IqSettings { every: 1, ..ok },
            IqSettings { every: 1025, ..ok },
            IqSettings { memory: 7, ..ok },
            IqSettings {
                memory: 65_537,
                ..ok
            },
        ] {
            assert!(IqBalance::new(s, IqRules::default()).is_none(), "{s:?}");
        }
    }

    #[test]
    fn a_correction_undoes_the_radio_it_describes() {
        let x = station(4096, 50_000.0, 0.0, 9, 5_000.0);
        for (gain, phase) in [(0.0, 0.0), (3.0, 0.0), (0.0, -20.0), (-2.0, 7.0)] {
            let mut y = x.clone();
            unbalance(&mut y, gain, phase, 0.1, -0.2);
            let c = Correction {
                dc: C32::new(0.1, -0.2),
                ..Correction::of(gain, phase)
            };
            y.iter_mut().for_each(|v| *v = c.apply(*v));
            // what is left is the station times a = (1 + g e^(jp)) / 2
            let g = 10f64.powf(gain / 20.0);
            let (s, k) = phase.to_radians().sin_cos();
            let a = C32::new(((1.0 + g * k) / 2.0) as f32, (g * s / 2.0) as f32);
            let want: Vec<C32> = x.iter().map(|v| a * *v).collect();
            assert!(
                off_db(&y, &want) < -110.0,
                "{gain} {phase}: {}",
                off_db(&y, &want)
            );
        }
    }

    /// Mirror suppression over mismatches and levels: the table of the documentation.
    #[test]
    #[ignore = "a measurement, not a check: just dsp-bench"]
    fn suppression() {
        println!("image beside its station, dB, before -> after; noise -50 dBFS over the band");
        for (gain, phase) in [(0.1, 0.5), (0.5, 2.0), (1.0, 6.0)] {
            for level in [-10.0, -20.0, -30.0, -40.0, -50.0] {
                let s = station(N, 120_000.0, level, 9, 5_000.0);
                let mut x = s.clone();
                add_noise(&mut x, -50.0, 3);
                let (_, raw, y) = settled(&x, gain, phase, (0.01, 0.01));
                let of = |v: &[C32]| image_db(v, &s[N / 2..]);
                println!(
                    "{gain} dB {phase} deg, station {level} dBFS: {:.1} -> {:.1}",
                    of(&raw),
                    of(&y)
                );
            }
        }
    }

    #[test]
    #[ignore = "a measurement, not a check: just dsp-bench"]
    fn throughput() {
        let x: Vec<C32> = (0..1 << 20)
            .map(|i| {
                let (s, c) = (TAU * 0.1 * i as f64).sin_cos();
                C32::new(c as f32 * 0.3, s as f32 * 0.3)
            })
            .collect();
        for every in [2, 8] {
            let mut b = IqBalance::new(
                IqSettings {
                    every,
                    ..Default::default()
                },
                IqRules::default(),
            )
            .unwrap();
            let mut y = x.clone();
            let mut best = f64::INFINITY;
            for _ in 0..50 {
                y.copy_from_slice(&x);
                let start = std::time::Instant::now();
                b.process(std::hint::black_box(&mut y));
                best = best.min(start.elapsed().as_secs_f64());
            }
            println!(
                "iq balance, one frame in {every}: {:.2} ns a sample",
                best * 1e9 / x.len() as f64
            );
        }
    }
}
