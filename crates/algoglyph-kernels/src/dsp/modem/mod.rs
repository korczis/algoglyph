//! Modulation and demodulation, both directions, as parametric families over shared layers.
//!
//! A layer uses only the layers above it here:
//!
//! - [`bits`]: bits to symbols and back, the Gray code, differential coding modulo `M`.
//! - [`map`]: constellations (ASK, PSK, square and cross QAM, APSK), the nearest point and the
//!   soft bits.
//! - [`dvb`]: the APSK tables of DVB-S2 and S2X. [`theory`]: the error rates to expect.
//! - [`pulse`]: the shape of a symbol, and [`metrics`]: errors, their interval, the error vector.
//! - [`linear`]: linear modulation both ways: ASK, PSK, OQPSK, QAM, APSK, and differential phase.
//! - [`cpm`]: continuous-phase modulation both ways: M-FSK, CPFSK, MSK, GFSK, GMSK.
//! - [`ofdm`]: OFDM with a cyclic prefix and DFT-s-OFDM; [`code`], which makes it COFDM.
//! - [`spread`]: DSSS, FHSS and CSS. [`navigation`]: BOC, CBOC and AltBOC. [`radar`]: chirp, pulse
//!   train and FMCW, whose receivers estimate. [`subcarrier`]: AFSK in its outer modulation.
//! - [`tones`] and [`clock`]: which of two tones sounds, and when each symbol is read, with neither the
//!   phase nor the instants known. [`hdlc`]: the frames in such symbols. [`ax25`]: the packets in those.
//! - [`sync`]: the level, the symbol instants and the carrier of a linear signal, and a known word.
//! - [`analog`]: AM, SSB, ISB, VSB, FM and PM. [`keying`]: PAM, PWM and PPM.
//! - [`variants`]: every modulation and waveform, a row each. [`trial`]: send, disturb, receive and
//!   measure any of them.
//! - [`live`]: the rows a stream can be received from, and their settings; [`stream`] receives them.
//!
//! Conventions, the same in every layer: the first bit of a symbol is its most significant; a
//! constellation has mean energy 1; a soft bit is positive when the bit is more likely 0,
//! but a soft tone ([`live::Domain::Bits`]) when it is more likely mark.

pub mod analog;
#[cfg(test)]
mod bench;
pub mod ax25;
pub mod bits;
pub mod clock;
pub mod code;
pub mod cpm;
pub mod dvb;
pub mod hdlc;
pub mod keying;
pub mod linear;
pub mod live;
pub mod map;
pub mod metrics;
pub mod navigation;
pub mod ofdm;
pub mod pulse;
pub mod radar;
pub mod spread;
pub mod stream;
pub mod subcarrier;
pub mod sync;
pub mod theory;
pub mod tones;
pub mod trial;
pub mod variants;

#[cfg(test)]
mod tests {
    /// From the lowest: a file uses only files that stand before it.
    const LAYERS: [(&str, &str); 26] = [
        ("bits", include_str!("bits.rs")),
        ("map", include_str!("map.rs")),
        ("dvb", include_str!("dvb.rs")),
        ("pulse", include_str!("pulse.rs")),
        ("metrics", include_str!("metrics.rs")),
        ("theory", include_str!("theory.rs")),
        ("linear", include_str!("linear.rs")),
        ("cpm", include_str!("cpm.rs")),
        ("analog", include_str!("analog.rs")),
        ("keying", include_str!("keying.rs")),
        ("sync", include_str!("sync.rs")),
        ("code", include_str!("code.rs")),
        ("ofdm", include_str!("ofdm.rs")),
        ("spread", include_str!("spread.rs")),
        ("navigation", include_str!("navigation.rs")),
        ("radar", include_str!("radar.rs")),
        ("clock", include_str!("clock.rs")),
        ("tones", include_str!("tones.rs")),
        ("hdlc", include_str!("hdlc.rs")),
        ("ax25", include_str!("ax25.rs")),
        ("subcarrier", include_str!("subcarrier.rs")),
        ("variants", include_str!("variants.rs")),
        ("trial", include_str!("trial.rs")),
        ("live", include_str!("live.rs")),
        ("stream", include_str!("stream.rs")),
        ("mod", include_str!("mod.rs")),
    ];

    /// The modules that `text` names after a `super::` that means this directory, its tests apart.
    fn used(text: &str) -> Vec<&'static str> {
        let code = text.split("#[cfg(test)]").next().unwrap_or("");
        let lines = code.lines().map(str::trim).filter(|l| !l.starts_with("//"));
        lines.flat_map(|l| {
            let names = l.replace("super::super::", "");
            LAYERS.iter().map(|x| x.0).filter(move |m| {
                names.contains(&format!("super::{m}::")) || (l.starts_with("use super::{") && l.contains(m))
            })
        }).collect()
    }

    #[test]
    fn a_layer_uses_only_the_layers_before_it() {
        for (i, (name, text)) in LAYERS.iter().enumerate() {
            for other in used(text) {
                let at = LAYERS.iter().position(|x| x.0 == other);
                assert!(at < Some(i), "{name} uses {other}");
            }
        }
        // the reading finds what it must refuse
        assert_eq!(used("use super::trial::Channel;\n"), ["trial"]);
        assert_eq!(used("// super::trial::x\nuse super::super::map::X;\n#[cfg(test)]\nuse super::trial::X;"), [""; 0]);
        // and every file is in the list
        let files = LAYERS[25].1.lines().filter_map(|l| l.strip_prefix("pub mod ")?.strip_suffix(';'));
        for f in files {
            assert!(LAYERS.iter().any(|x| x.0 == f), "{f} has no layer");
        }
    }
}
