//! Modulation and demodulation, both directions, as parametric families over shared layers.
//!
//! A layer uses only the layers above it here:
//!
//! - [`bits`]: bits to symbols and back, the Gray code, differential coding modulo `M`.
//! - [`map`]: constellations (ASK, PSK, square and cross QAM, APSK), the nearest point and the
//!   soft bits.
//! - [`pulse`]: the shape of a symbol, and [`metrics`]: errors, their interval, the error vector.
//! - [`linear`]: linear modulation both ways: ASK, PSK, OQPSK, QAM, APSK, and differential phase.
//! - [`cpm`]: continuous-phase modulation both ways: M-FSK, CPFSK, MSK, GFSK, GMSK.
//! - [`ofdm`]: OFDM with a cyclic prefix and DFT-s-OFDM; [`code`], which makes it COFDM.
//! - [`spread`]: DSSS, FHSS and CSS. [`navigation`]: BOC, CBOC and AltBOC. [`radar`]: chirp, pulse
//!   train and FMCW, whose receivers estimate. [`subcarrier`]: AFSK in its outer modulation.
//! - [`sync`]: the level, the symbol instants and the carrier of a linear signal, and a known word.
//! - [`analog`]: AM, SSB, ISB, VSB, FM and PM. [`keying`]: PAM, PWM and PPM.
//!
//! Conventions, the same in every layer: the first bit of a symbol is its most significant; a
//! constellation has mean energy 1; a soft bit is positive when the bit is more likely 0.

pub mod analog;
pub mod bits;
pub mod code;
pub mod cpm;
pub mod keying;
pub mod linear;
pub mod map;
pub mod metrics;
pub mod navigation;
pub mod ofdm;
pub mod pulse;
pub mod radar;
pub mod spread;
pub mod subcarrier;
pub mod sync;
