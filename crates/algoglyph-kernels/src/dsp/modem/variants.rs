//! Every modulation and waveform this module makes and reads, one row each. What a page, an API or
//! another program lists is read from here; a new order of a family is a new row.

use core::f64::consts::PI;

use super::analog::Sidebands;
use super::cpm::FrequencyPulse;
use super::keying::PulseKind;
use super::map::{Constellation, Levels, MapError};
use super::navigation::Subcarrier;

/// What a row belongs to.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Family {
    AnalogueAmplitude,
    AnalogueAngle,
    AmplitudeShift,
    FrequencyShift,
    PhaseShift,
    DifferentialPhase,
    Quadrature,
    AmplitudePhase,
    Pulse,
    Multicarrier,
    Spread,
    Navigation,
    AudioSubcarrier,
    Radar,
}

impl Family {
    pub const ALL: [Self; 14] = [
        Self::AnalogueAmplitude, Self::AnalogueAngle, Self::AmplitudeShift, Self::FrequencyShift,
        Self::PhaseShift, Self::DifferentialPhase, Self::Quadrature, Self::AmplitudePhase, Self::Pulse,
        Self::Multicarrier, Self::Spread, Self::Navigation, Self::AudioSubcarrier, Self::Radar,
    ];

    /// Its name for a machine and for a reader.
    pub fn names(self) -> (&'static str, &'static str) {
        match self {
            Self::AnalogueAmplitude => ("analogue-amplitude", "Analogue amplitude"),
            Self::AnalogueAngle => ("analogue-angle", "Analogue angle"),
            Self::AmplitudeShift => ("amplitude-shift", "Amplitude-shift keying"),
            Self::FrequencyShift => ("frequency-shift", "Frequency-shift keying"),
            Self::PhaseShift => ("phase-shift", "Phase-shift keying"),
            Self::DifferentialPhase => ("differential-phase", "Differential phase-shift keying"),
            Self::Quadrature => ("quadrature", "Quadrature amplitude modulation"),
            Self::AmplitudePhase => ("amplitude-phase", "Amplitude and phase-shift keying"),
            Self::Pulse => ("pulse", "Pulse modulation"),
            Self::Multicarrier => ("multicarrier", "Multicarrier"),
            Self::Spread => ("spread", "Spread spectrum"),
            Self::Navigation => ("navigation", "Navigation subcarriers"),
            Self::AudioSubcarrier => ("audio-subcarrier", "Audio subcarrier"),
            Self::Radar => ("radar", "Radar"),
        }
    }

    /// A waveform is made of modulations; it is not one itself.
    pub fn is_waveform(self) -> bool {
        matches!(self, Self::Multicarrier | Self::Spread | Self::Navigation | Self::AudioSubcarrier | Self::Radar)
    }
}

/// A table of points.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Map {
    Ask(u32, Levels),
    /// The points of phase-shift keying, the first at this angle.
    Psk(u32, f64),
    Qam(u32),
    /// Of DVB-S2 or S2X at a code rate.
    Apsk(u32, &'static str),
}

impl Map {
    pub fn points(self) -> Result<Constellation, MapError> {
        match self {
            Self::Ask(m, levels) => Constellation::ask(m, levels),
            Self::Psk(m, phase) => Constellation::psk(m, phase),
            Self::Qam(m) => Constellation::qam(m),
            Self::Apsk(m, code) => super::dvb::apsk(m, code),
        }
    }
}

/// What carries an audio subcarrier.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Carrier {
    Fm,
    Am,
    Usb,
}

/// How a row is made and read.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Recipe {
    /// A point a symbol; `turn` radians more each symbol.
    Linear { map: Map, offset: bool, turn: f64 },
    /// A step of the phase a symbol, `turn` radians more each.
    Steps { m: u32, turn: f64 },
    /// `m` tones, the index `p / q`.
    Tones { m: u32, p: u32, q: u32, pulse: FrequencyPulse },
    /// `m` values of a pulse.
    Pulse { kind: PulseKind, m: u32 },
    /// Carriers with 16-QAM.
    Carriers { prefix: usize, spread: bool },
    /// Carriers with 4-QAM under a code and an interleaver.
    CodedCarriers,
    /// 2-PSK under a GPS code.
    Code,
    /// 4-FSK whose carrier hops.
    Hops,
    /// Chirps of 2^factor places.
    Chirps { factor: u32 },
    Subcarrier(Subcarrier),
    AltBoc,
    Audio(Carrier),
    Amplitude { sidebands: Sidebands, carrier: f64, edge: f64 },
    /// Radians, or Hz at a sample rate, of deviation.
    Phase { deviation: f64 },
    Frequency { deviation: f64, rate: f64 },
    /// Chirps without a pause.
    Fmcw,
    /// One chirp, or some, and silence after each.
    Pulses { count: usize },
}

/// What a receiver of a row answers.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Answer {
    Symbols,
    Audio,
    Estimate,
}

impl Recipe {
    pub fn answer(&self) -> Answer {
        match self {
            Self::Amplitude { .. } | Self::Phase { .. } | Self::Frequency { .. } => Answer::Audio,
            Self::Fmcw | Self::Pulses { .. } => Answer::Estimate,
            _ => Answer::Symbols,
        }
    }

    /// How many symbols there are; 0 where there are none.
    pub fn order(&self) -> u32 {
        match *self {
            Self::Linear { map: Map::Ask(m, _) | Map::Psk(m, _) | Map::Qam(m) | Map::Apsk(m, _), .. } => m,
            Self::Steps { m, .. } | Self::Tones { m, .. } | Self::Pulse { m, .. } => m,
            Self::Carriers { .. } | Self::AltBoc => 16,
            Self::CodedCarriers | Self::Code | Self::Subcarrier(_) | Self::Audio(_) => 2,
            Self::Hops => 4,
            Self::Chirps { factor } => 1 << factor,
            Self::Amplitude { .. } | Self::Phase { .. } | Self::Frequency { .. } | Self::Fmcw | Self::Pulses { .. } => 0,
        }
    }
}

/// A row.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Variant {
    pub id: &'static str,
    pub name: &'static str,
    pub family: Family,
    /// Other names that lead here.
    pub aliases: &'static [&'static str],
    pub recipe: Recipe,
    /// Where its definition stands.
    pub source: &'static str,
}

/// The row of an id, a name or another name, in any case of letters.
pub fn find(name: &str) -> Option<&'static Variant> {
    let is = |s: &str| s.eq_ignore_ascii_case(name);
    VARIANTS.iter().find(|v| is(v.id)).or_else(|| VARIANTS.iter().find(|v| is(v.name) || v.aliases.iter().any(|a| is(a))))
}

const RADIO: &str = "ITU Radio Regulations, Appendix 1 (classification of emissions)";
const BOOK: &str = "Proakis and Salehi, Digital Communications, 5th ed., chapters 3 and 4";
const NR: &str = "ETSI TS 138 211, clause 5.1 (modulation mapper)";
const TETRA: &str = "ETSI TS 100 392-2, clause 5 (modulation)";
const EDGE: &str = "ETSI TS 145 004 (modulation of GSM and EDGE)";
const DVB1: &str = "ETSI EN 302 307-1 V1.4.1, clause 5.4";
const DVB2: &str = "ETSI EN 302 307-2 V1.4.1, clause 5.4";
const CROSS: &str = "Smith, Odd-bit quadrature amplitude-shift keying, IEEE Trans. Commun. 23, 1975";
const CPM: &str = "Anderson, Aulin and Sundberg, Digital Phase Modulation, 1986";
const GALILEO: &str = "Galileo Open Service Signal in Space ICD";
const SKOLNIK: &str = "Skolnik, Radar Handbook, 3rd ed., chapter 8 (pulse compression radar)";

const fn row(id: &'static str, name: &'static str, family: Family, aliases: &'static [&'static str], recipe: Recipe, source: &'static str) -> Variant {
    Variant { id, name, family, aliases, recipe, source }
}
const fn am(sidebands: Sidebands, carrier: f64) -> Recipe {
    Recipe::Amplitude { sidebands, carrier, edge: 300.0 }
}
const fn point(map: Map) -> Recipe {
    Recipe::Linear { map, offset: false, turn: 0.0 }
}
const fn ask(m: u32) -> Recipe {
    point(Map::Ask(m, Levels::Unipolar))
}
const fn psk(m: u32) -> Recipe {
    point(Map::Psk(m, 0.0))
}
const fn qam(m: u32) -> Recipe {
    point(Map::Qam(m))
}
const fn apsk(m: u32, code: &'static str) -> Recipe {
    point(Map::Apsk(m, code))
}
const fn step(m: u32, turn: f64) -> Recipe {
    Recipe::Steps { m, turn }
}
const fn tones(m: u32, p: u32, q: u32) -> Recipe {
    Recipe::Tones { m, p, q, pulse: FrequencyPulse::Rect }
}
const fn smooth(bt: f64, span: u32) -> Recipe {
    Recipe::Tones { m: 2, p: 1, q: 2, pulse: FrequencyPulse::Gaussian { bt, span } }
}

use Family::*;

pub const VARIANTS: &[Variant] = &[
    row("am", "AM (DSB-FC)", AnalogueAmplitude, &["dsb-fc", "a3e", "dsb"], am(Sidebands::Both, 1.0), RADIO),
    row("dsb-rc", "DSB-RC", AnalogueAmplitude, &[], am(Sidebands::Both, 0.25), RADIO),
    row("dsb-sc", "DSB-SC", AnalogueAmplitude, &[], am(Sidebands::Both, 0.0), RADIO),
    row("usb", "SSB, upper, suppressed carrier", AnalogueAmplitude, &["ssb", "ssb-sc", "j3e", "usb-sc"], am(Sidebands::Upper, 0.0), RADIO),
    row("usb-rc", "SSB, upper, reduced carrier", AnalogueAmplitude, &["ssb-rc", "r3e"], am(Sidebands::Upper, 0.25), RADIO),
    row("usb-fc", "SSB, upper, full carrier", AnalogueAmplitude, &["ssb-fc", "h3e"], am(Sidebands::Upper, 1.0), RADIO),
    row("lsb", "SSB, lower, suppressed carrier", AnalogueAmplitude, &["lsb-sc"], am(Sidebands::Lower, 0.0), RADIO),
    row("lsb-rc", "SSB, lower, reduced carrier", AnalogueAmplitude, &[], am(Sidebands::Lower, 0.25), RADIO),
    row("lsb-fc", "SSB, lower, full carrier", AnalogueAmplitude, &[], am(Sidebands::Lower, 1.0), RADIO),
    row("isb", "ISB", AnalogueAmplitude, &["b8e"], am(Sidebands::Independent, 0.0), RADIO),
    row("vsb", "VSB", AnalogueAmplitude, &["c3f"], Recipe::Amplitude { sidebands: Sidebands::Upper, carrier: 0.25, edge: 1500.0 }, RADIO),
    row("nfm", "FM, narrow", AnalogueAngle, &["f3e"], Recipe::Frequency { deviation: 2500.0, rate: 48_000.0 }, RADIO),
    row("wfm", "FM, wide", AnalogueAngle, &["fm", "f8e"], Recipe::Frequency { deviation: 75_000.0, rate: 384_000.0 }, RADIO),
    row("pm", "PM", AnalogueAngle, &["g3e"], Recipe::Phase { deviation: 1.5 }, RADIO),

    row("ook", "OOK", AmplitudeShift, &["ask-2", "2-ask", "cw", "a1a"], ask(2), BOOK),
    row("ask-4", "4-ASK", AmplitudeShift, &[], ask(4), BOOK),
    row("ask-8", "8-ASK", AmplitudeShift, &[], ask(8), BOOK),
    row("ask-16", "16-ASK", AmplitudeShift, &[], ask(16), BOOK),
    row("ask-32", "32-ASK", AmplitudeShift, &[], ask(32), BOOK),
    row("ask-64", "64-ASK", AmplitudeShift, &[], ask(64), BOOK),
    row("ask-4-bipolar", "4-ASK, both signs", AmplitudeShift, &[], point(Map::Ask(4, Levels::Bipolar)), BOOK),
    row("ask-8-bipolar", "8-ASK, both signs", AmplitudeShift, &[], point(Map::Ask(8, Levels::Bipolar)), BOOK),

    row("fsk-2", "2-FSK", FrequencyShift, &["bfsk", "fsk"], tones(2, 1, 1), BOOK),
    row("fsk-4", "4-FSK", FrequencyShift, &[], tones(4, 1, 1), BOOK),
    row("fsk-8", "8-FSK", FrequencyShift, &[], tones(8, 1, 1), BOOK),
    row("fsk-16", "16-FSK", FrequencyShift, &[], tones(16, 1, 1), BOOK),
    row("fsk-32", "32-FSK", FrequencyShift, &[], tones(32, 1, 1), BOOK),
    row("fsk-64", "64-FSK", FrequencyShift, &[], tones(64, 1, 1), BOOK),
    row("cpfsk", "CPFSK, index 7/10", FrequencyShift, &[], tones(2, 7, 10), CPM),
    row("msk", "MSK", FrequencyShift, &[], tones(2, 1, 2), CPM),
    row("gfsk", "GFSK, BT 0.5", FrequencyShift, &[], smooth(0.5, 3), CPM),
    row("gmsk", "GMSK, BT 0.3", FrequencyShift, &[], smooth(0.3, 4), EDGE),

    row("bpsk", "BPSK", PhaseShift, &["psk-2", "2-psk"], psk(2), BOOK),
    row("bpsk-pi2", "\u{3c0}/2-BPSK", PhaseShift, &["pi/2-bpsk"], Recipe::Linear { map: Map::Psk(2, 0.0), offset: false, turn: PI / 2.0 }, NR),
    row("qpsk", "QPSK", PhaseShift, &["psk-4", "4-psk"], point(Map::Psk(4, PI / 4.0)), BOOK),
    row("oqpsk", "OQPSK", PhaseShift, &["sqpsk"], Recipe::Linear { map: Map::Qam(4), offset: true, turn: 0.0 }, BOOK),
    row("psk-8", "8-PSK", PhaseShift, &["8psk"], psk(8), BOOK),
    row("psk-8-3pi8", "3\u{3c0}/8-8-PSK", PhaseShift, &["3pi/8-8psk"], Recipe::Linear { map: Map::Psk(8, 0.0), offset: false, turn: 3.0 * PI / 8.0 }, EDGE),
    row("psk-16", "16-PSK", PhaseShift, &[], psk(16), BOOK),
    row("psk-32", "32-PSK", PhaseShift, &[], psk(32), BOOK),
    row("psk-64", "64-PSK", PhaseShift, &[], psk(64), BOOK),

    row("dbpsk", "DBPSK", DifferentialPhase, &["dpsk", "2-dpsk"], step(2, 0.0), BOOK),
    row("dqpsk", "DQPSK", DifferentialPhase, &["4-dpsk"], step(4, 0.0), BOOK),
    row("dqpsk-pi4", "\u{3c0}/4-DQPSK", DifferentialPhase, &["pi/4-dqpsk"], step(4, PI / 4.0), TETRA),
    row("d8psk", "D8PSK", DifferentialPhase, &["8-dpsk"], step(8, 0.0), BOOK),
    row("d8psk-pi8", "\u{3c0}/8-D8PSK", DifferentialPhase, &["pi/8-d8psk"], step(8, PI / 8.0), TETRA),
    row("d16psk", "D16PSK", DifferentialPhase, &["16-dpsk"], step(16, 0.0), BOOK),
    row("d32psk", "D32PSK", DifferentialPhase, &["32-dpsk"], step(32, 0.0), BOOK),
    row("d64psk", "D64PSK", DifferentialPhase, &["64-dpsk"], step(64, 0.0), BOOK),

    row("qam-4", "4-QAM", Quadrature, &[], qam(4), NR),
    row("qam-16", "16-QAM", Quadrature, &["16qam"], qam(16), NR),
    row("qam-32", "32-QAM", Quadrature, &["32qam"], qam(32), CROSS),
    row("qam-64", "64-QAM", Quadrature, &["64qam"], qam(64), NR),
    row("qam-128", "128-QAM", Quadrature, &["128qam"], qam(128), CROSS),
    row("qam-256", "256-QAM", Quadrature, &["256qam"], qam(256), NR),
    row("qam-512", "512-QAM", Quadrature, &["512qam"], qam(512), CROSS),
    row("qam-1024", "1024-QAM", Quadrature, &["1024qam"], qam(1024), NR),
    row("qam-2048", "2048-QAM", Quadrature, &["2048qam"], qam(2048), CROSS),
    row("qam-4096", "4096-QAM", Quadrature, &["4096qam"], qam(4096), BOOK),

    row("apsk-16", "16-APSK, rate 2/3", AmplitudePhase, &["16apsk"], apsk(16, "2/3"), DVB1),
    row("apsk-32", "32-APSK, rate 3/4", AmplitudePhase, &["32apsk"], apsk(32, "3/4"), DVB1),
    row("apsk-64", "64-APSK, rate 7/9", AmplitudePhase, &["64apsk"], apsk(64, "7/9"), DVB2),
    row("apsk-128", "128-APSK, rate 135/180", AmplitudePhase, &["128apsk"], apsk(128, "135/180"), DVB2),
    row("apsk-256", "256-APSK, rate 116/180", AmplitudePhase, &["256apsk"], apsk(256, "116/180"), DVB2),

    row("pam", "PAM", Pulse, &["pam-4"], Recipe::Pulse { kind: PulseKind::Amplitude, m: 4 }, RADIO),
    row("pwm", "PWM", Pulse, &["pdm"], Recipe::Pulse { kind: PulseKind::Width { least: 0.1, most: 0.9 }, m: 4 }, RADIO),
    row("ppm", "PPM", Pulse, &[], Recipe::Pulse { kind: PulseKind::Position { width: 0.25 }, m: 4 }, RADIO),

    row("ofdm", "OFDM", Multicarrier, &[], Recipe::Carriers { prefix: 0, spread: false }, BOOK),
    row("cp-ofdm", "CP-OFDM", Multicarrier, &[], Recipe::Carriers { prefix: 16, spread: false }, NR),
    row("dft-s-ofdm", "DFT-s-OFDM", Multicarrier, &["sc-fdma"], Recipe::Carriers { prefix: 16, spread: true }, NR),
    row("cofdm", "COFDM", Multicarrier, &[], Recipe::CodedCarriers, "ETSI EN 300 744, clause 4.3 (inner coding)"),

    row("dsss", "DSSS", Spread, &["cdma"], Recipe::Code, "IS-GPS-200, section 3.3 (coarse acquisition code)"),
    row("fhss", "FHSS", Spread, &[], Recipe::Hops, BOOK),
    row("css", "CSS, factor 7", Spread, &[], Recipe::Chirps { factor: 7 }, "Vangelista, Frequency shift chirp modulation, IEEE Signal Process. Lett. 24, 2017"),

    row("boc", "BOC(1,1)", Navigation, &["boc-1-1"], Recipe::Subcarrier(Subcarrier::Boc { ratio: 1 }), GALILEO),
    row("cboc", "CBOC(6,1,1/11)", Navigation, &[], Recipe::Subcarrier(Subcarrier::Cboc { pilot: false }), GALILEO),
    row("altboc", "AltBOC(15,10)", Navigation, &[], Recipe::AltBoc, GALILEO),

    row("afsk-fm", "AFSK over FM", AudioSubcarrier, &["afsk-nfm", "f2d"], Recipe::Audio(Carrier::Fm), RADIO),
    row("afsk-am", "AFSK over AM", AudioSubcarrier, &["a2d"], Recipe::Audio(Carrier::Am), RADIO),
    row("afsk-usb", "AFSK over SSB", AudioSubcarrier, &["j2d", "afsk-ssb"], Recipe::Audio(Carrier::Usb), RADIO),

    row("fmcw", "FMCW", Radar, &[], Recipe::Fmcw, SKOLNIK),
    row("chirp", "Chirp", Radar, &["lfm"], Recipe::Pulses { count: 1 }, SKOLNIK),
    row("pulse-train", "Pulse train", Radar, &[], Recipe::Pulses { count: 8 }, SKOLNIK),
];

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_name_leads_to_one_row() {
        let mut names: Vec<String> = Vec::new();
        for v in VARIANTS {
            assert!(v.id.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-'), "{}", v.id);
            assert!(!v.source.is_empty());
            let mut own: Vec<String> = [v.id, v.name].iter().chain(v.aliases).map(|s| s.to_ascii_lowercase()).collect();
            for n in &own {
                assert_eq!(find(&n.to_ascii_uppercase()).map(|f| f.id), Some(v.id), "{n}");
            }
            own.sort();
            own.dedup();
            names.extend(own);
        }
        let all = names.len();
        names.sort();
        names.dedup();
        assert_eq!(names.len(), all, "a name leads to two rows");
        assert_eq!(find("afsk"), None, "without what carries it, it is refused");
        assert_eq!(find("qam-8"), None, "no one shape is meant");
    }

    #[test]
    fn every_family_has_rows_and_every_table_its_order() {
        for f in Family::ALL {
            assert!(VARIANTS.iter().any(|v| v.family == f), "{f:?}");
            assert!(!f.names().0.contains(' ') && !f.names().1.is_empty());
        }
        assert!(Family::Radar.is_waveform() && !Family::Quadrature.is_waveform());
        for v in VARIANTS {
            if let Recipe::Linear { map, .. } = v.recipe {
                assert_eq!(map.points().unwrap().points().len() as u32, v.recipe.order(), "{}", v.id);
            }
            assert_eq!(v.recipe.order() == 0, v.recipe.answer() != Answer::Symbols, "{}", v.id);
        }
    }

    /// The table is built when the program is; here its makers run.
    #[test]
    fn the_makers_of_rows_make_what_they_say() {
        let made = [
            ("dsb-sc", am(Sidebands::Both, 0.0)), ("ask-8", ask(8)), ("psk-16", psk(16)), ("qam-64", qam(64)),
            ("apsk-16", apsk(16, "2/3")), ("dqpsk", step(4, 0.0)), ("msk", tones(2, 1, 2)), ("gfsk", smooth(0.5, 3)),
        ];
        for (id, recipe) in made {
            let v = find(id).unwrap();
            assert_eq!(row(v.id, v.name, v.family, v.aliases, recipe, v.source), *v);
        }
    }
}
