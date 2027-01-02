//! Signal processing for software-defined radio, written once here and used natively and as
//! wasm32: the receiver blocks a radio is built from, and the measures that prove it.
//!
//! Every block keeps its state between calls, so a stream cut into blocks of any size gives the
//! same output as the whole stream at once (each block's tests hold it to that). No block
//! allocates while it processes, after its first call at a given block size.
//!
//! - [`window`] and [`fir`]: Kaiser-window FIR design to an attenuation and a transition band;
//!   the Blackman-Harris window.
//! - [`decim`]: polyphase FIR decimation, real or complex, computing only the kept outputs.
//! - [`resample`]: rational polyphase resampling (up `L`, down `M`).
//! - [`nco`]: a phase-continuous numerically controlled oscillator and mixer.
//! - [`fm`]: the polar discriminator, de-emphasis, and [`fm::WfmReceiver`], a broadcast FM
//!   receiver from wideband IQ to 48 kHz audio, planned in stages for the input rate.
//! - [`dc`]: takes the constant a carrier beside the dial leaves out of the sound.
//! - [`blend`]: high blend, the treble cut a weak FM station's noise asks for.
//! - [`stereo`]: the pilot's phase-locked loop, the L-R channel and how much of it to mix in.
//! - [`rds`]: the Radio Data System: biphase BPSK at 1187.5 bit/s, blocks, station name, text.
//! - [`narrow`]: narrowband FM and AM receivers, from wideband IQ to 48 kHz audio.
//! - [`afc`]: a carrier's offset, and a channel that follows it by rules or a [`afc::Tuner`];
//! - [`ctcss`]: the low tone under a voice that names whom it calls;
//! - [`squelch`]: silence while nobody transmits, by the noise above the voice, with a
//!   [`squelch::Gate`] anyone may replace.
//! - [`mode_s`]: a receiver of the squitters aircraft send on 1090 MHz, and [`squitter`]: what they
//!   say (address, callsign, altitude, position in the air and on the ground, velocity, squawk,
//!   flight status, emergency) and the parity that guards it.
//! - [`burst`]: on-off keyed bursts anywhere in a band, as remotes and thermometers send them: where
//!   each lies and the lengths of its pulses and gaps.
//! - [`modem`]: modulation and demodulation as parametric families over shared layers.
//! - [`fft`]: the planned in-place FFT, in `f32` or `f64`.
//! - [`spectrum`]: [`spectrum::SpectrumAnalyzer`], a stream's averaged power spectrum in dBFS at a
//!   display's bins, its noise floor and its peaks.
//! - [`floor`]: the noise floor as a curve along the band ([`floor::LocalFloor`]), the level noise
//!   exceeds with a chosen probability, and [`floor::Floor`], the place to plug in another.
//! - [`even_row`]: the steady, narrow lines of a spectrum and the evenly spaced rows among them.
//! - [`measure`]: tone power and SINAD.
//! - [`synth`]: test signals: tones, pre-emphasis, the FM stereo multiplex, FM and AM, and
//!   [`synth::Transmitter`], a station streamed block by block (pilot, L-R, RDS, noise), and
//!   [`synth::Keyers`], transmitters that send bursts.
//! - [`abi`] (feature `dsp-abi`): the streaming C ABI, for wasm32 and for native hosts.
//! - [`capability`] (feature `dsp-capability`): the capabilities `algoglyph.dsp.fm-receive`,
//!   `algoglyph.dsp.fir-design` and `algoglyph.dsp.spectrum`, JSON in and out, served by the
//!   runtime's registry.
//!
//! Taken alone with `default-features = false, features = ["dsp"]`: no dependency, no export.

pub mod afc;
pub mod blend;
pub mod burst;
pub mod ctcss;
pub mod dc;
pub mod decim;
pub mod even_row;
pub mod fft;
pub mod fir;
pub mod floor;
pub mod fm;
pub mod measure;
pub mod mode_s;
pub mod modem;
pub mod narrow;
pub mod nco;
pub mod rds;
pub mod resample;
pub mod spectrum;
pub mod squelch;
pub mod squitter;
pub mod stereo;
pub mod synth;
pub mod window;

#[cfg(test)]
mod bad_samples;

#[cfg(feature = "dsp-abi")]
pub mod abi;
#[cfg(feature = "dsp-capability")]
pub mod capability;

use core::ops::{Add, AddAssign, Mul, Sub};

/// A complex sample, single precision: the IQ a radio gives.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
#[repr(C)]
pub struct C32 {
    pub re: f32,
    pub im: f32,
}

/// The largest part a sample may have, full scale being 1. Past it a power, or the product of two
/// samples through a filter, comes near the largest `f32`, and infinity less infinity is no number.
pub const MAX_SAMPLE: f32 = 1e15;

impl C32 {
    pub const fn new(re: f32, im: f32) -> Self {
        Self { re, im }
    }
    /// The sample, or silence for one that is none: a part past [`MAX_SAMPLE`], or not a number.
    /// Every receiver takes its samples through this. What averages (a carrier's level, a loop, a
    /// mean) would keep one NaN for good.
    #[inline]
    pub(crate) fn or_silence(self) -> Self {
        // false for NaN too
        let good = (self.re.abs() <= MAX_SAMPLE) & (self.im.abs() <= MAX_SAMPLE);
        if good { self } else { Self::default() }
    }
    /// The complex conjugate.
    pub fn conj(self) -> Self {
        Self::new(self.re, -self.im)
    }
    /// The squared magnitude.
    pub fn norm_sqr(self) -> f32 {
        self.re * self.re + self.im * self.im
    }
    /// The argument in (-pi, pi].
    pub fn arg(self) -> f32 {
        self.im.atan2(self.re)
    }
}

impl Add for C32 {
    type Output = Self;
    fn add(self, o: Self) -> Self {
        Self::new(self.re + o.re, self.im + o.im)
    }
}

impl AddAssign for C32 {
    fn add_assign(&mut self, o: Self) {
        self.re += o.re;
        self.im += o.im;
    }
}

impl Sub for C32 {
    type Output = Self;
    fn sub(self, o: Self) -> Self {
        Self::new(self.re - o.re, self.im - o.im)
    }
}

impl Mul for C32 {
    type Output = Self;
    fn mul(self, o: Self) -> Self {
        Self::new(
            self.re * o.re - self.im * o.im,
            self.re * o.im + self.im * o.re,
        )
    }
}

/// A sample a real FIR filter can weigh and sum: `f32` and [`C32`].
pub trait Sample: Copy + Default + AddAssign {
    /// The sample scaled by a real tap.
    fn scale(self, k: f32) -> Self;
}

impl Sample for f32 {
    #[inline]
    fn scale(self, k: f32) -> Self {
        self * k
    }
}

impl Sample for C32 {
    #[inline]
    fn scale(self, k: f32) -> Self {
        Self::new(self.re * k, self.im * k)
    }
}
