//! The radio's signal processing as capabilities: JSON in, JSON out, through the same contract
//! every capability shares ([`crate::contract`]).
//!
//! - [`fm_receive`]: `algoglyph.dsp.fm-receive`, a broadcast FM station synthesised by
//!   [`super::synth::Transmitter`], received by [`super::fm::WfmReceiver`] and measured.
//! - [`fir_design`]: `algoglyph.dsp.fir-design`, a Kaiser-window low-pass by [`super::fir`] and
//!   its measured response.
//! - [`mode_s`]: `algoglyph.dsp.mode-s`, aircraft on 1090 MHz put on the air by
//!   [`super::synth::Squitters`] and received by [`super::mode_s::ModeSReceiver`], or their frames
//!   read as they stand.
//! - [`ook_bursts`]: `algoglyph.dsp.ook-bursts`, remotes and thermometers put on the air by
//!   [`super::synth::Keyers`], their pulses and gaps received by [`super::burst::BurstReceiver`].
//! - [`modulation`]: `algoglyph.dsp.modulations`, every modulation and waveform of [`super::modem`], and
//!   `algoglyph.dsp.modem-symbols`, `-audio` and `-echo`, which send, disturb and receive any of them.
//! - [`spectrum`]: `algoglyph.dsp.spectrum`, the averaged spectrum of IQ, its noise floor and its
//!   peaks, by [`super::spectrum::SpectrumAnalyzer`].
//!
//! The kernels use the platform's sine, cosine, arctangent and logarithm, which may differ in
//! the last bit between machines (and between a native build and wasm32). Every number a result
//! reports is therefore rounded to a stated step ([`round`]), far coarser than those differences,
//! so the same request reads the same on every machine; the rules of each contract name its steps.
pub mod fir_design;
pub mod fm_receive;
pub mod mode_s;
pub mod ook_bursts;
pub mod modulation;
pub mod spectrum;

/// `x` to the nearest multiple of `1/per`: `round(x, 100.0)` keeps two decimals. The value is
/// held within ±`limit` first (an infinity reads as ±`limit`, NaN as 0), so every result is a
/// JSON number.
pub(crate) fn round(x: f64, per: f64, limit: f64) -> f64 {
    if !x.is_finite() {
        return if x.is_nan() { 0.0 } else { limit.copysign(x) };
    }
    // + 0.0 turns a negative zero into zero: JSON reads the same either way, text does not
    (x.clamp(-limit, limit) * per).round() / per + 0.0
}

#[cfg(test)]
mod tests {
    use super::round;

    #[test]
    fn rounding_keeps_the_step_and_bounds_the_value() {
        assert_eq!(round(12.345_6, 100.0, 300.0), 12.35);
        assert!(round(-0.004, 100.0, 300.0).is_sign_positive());
        assert_eq!(round(f64::NEG_INFINITY, 100.0, 300.0), -300.0);
        assert_eq!(round(f64::INFINITY, 100.0, 300.0), 300.0);
        assert_eq!(round(f64::NAN, 100.0, 300.0), 0.0);
        assert_eq!(round(1e9, 100.0, 300.0), 300.0);
    }
}
