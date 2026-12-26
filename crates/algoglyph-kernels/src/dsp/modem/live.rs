//! The rows a receiver can follow live, and what each may be told while it does. A row stands here
//! only once the C ABI has a stream for it, and a setting only when it changes what comes out.

/// How a setting is chosen. Its value is a number in every case, so one form carries all of them.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Choice {
    /// From `min` to `max` in steps of `step`.
    Range { min: f64, max: f64, step: f64 },
    /// One of these, each with its name.
    Of(&'static [(f64, &'static str)]),
    /// 0 for off, 1 for on.
    Switch,
}

impl Choice {
    /// Whether `v` may be chosen. A step is for a control to offer; between two steps is allowed.
    pub fn takes(&self, v: f64) -> bool {
        match *self {
            Self::Range { min, max, .. } => (min..=max).contains(&v),
            Self::Of(values) => values.iter().any(|x| x.0 == v),
            Self::Switch => v == 0.0 || v == 1.0,
        }
    }
}

/// Something a live receiver may be told.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Setting {
    pub id: &'static str,
    pub label: &'static str,
    /// What it does to what is heard or read, in a sentence.
    pub about: &'static str,
    /// The unit, or nothing for a plain number.
    pub unit: &'static str,
    pub choice: Choice,
    pub default: f64,
}

/// A row with a live receiver.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Live {
    /// The id in [`super::variants::VARIANTS`].
    pub id: &'static str,
    pub settings: &'static [Setting],
}

const fn range(min: f64, max: f64, step: f64) -> Choice {
    Choice::Range { min, max, step }
}
const fn setting(id: &'static str, label: &'static str, about: &'static str, unit: &'static str, choice: Choice, default: f64) -> Setting {
    Setting { id, label, about, unit, choice, default }
}
const fn width(min: f64, max: f64, step: f64, default: f64) -> Setting {
    setting("width", "Channel width", "How much of the band is let in: narrower keeps a neighbour out, wider keeps the sound whole.", "Hz", range(min, max, step), default)
}

const WFM: &[Setting] = &[
    width(100_000.0, 260_000.0, 10_000.0, 220_000.0),
    setting("deemphasis", "De-emphasis", "Takes back the treble the station raised: 50 us in Europe, 75 us in America and Korea.", "us",
        Choice::Of(&[(50.0, "50 us"), (75.0, "75 us")]), 50.0),
    setting("stereo", "Stereo", "Left and right apart while the station sends its pilot.", "", Choice::Switch, 0.0),
    setting("blend", "Quieter treble", "Takes treble away from a weak station, and its hiss with it.", "", Choice::Switch, 1.0),
];
const NFM: &[Setting] = &[
    width(4_000.0, 16_000.0, 500.0, 12_000.0),
    setting("deviation", "Deviation", "How far the loudest sound moves the carrier; the wrong one sounds too quiet or too loud.", "Hz",
        Choice::Of(&[(2_500.0, "2.5 kHz"), (5_000.0, "5 kHz")]), 2_500.0),
    setting("audio", "Highest tone", "Sound above it is cut, and the hiss there with it.", "Hz", range(2_000.0, 5_000.0, 100.0), 3_000.0),
];
const AM: &[Setting] = &[width(2_000.0, 16_000.0, 500.0, 10_000.0)];
const SSB: &[Setting] = &[width(1_200.0, 4_000.0, 100.0, 2_800.0)];
const POINTS: &[Setting] = &[
    setting("symbol-rate", "Symbol rate", "Symbols a second, as the sender has it; the receiver follows one per cent either way.", "Bd",
        range(1_000.0, 40_000.0, 1.0), 4_800.0),
    setting("rolloff", "Roll-off", "How much wider than its symbol rate the signal is; the sender's own gives the cleanest points.", "",
        range(0.1, 0.5, 0.01), 0.35),
    setting("carrier-loop", "Carrier loop", "How fast the carrier is followed: wide finds it sooner, narrow lets less noise through.", "%",
        range(0.2, 5.0, 0.1), 1.0),
];

/// Every row with a live receiver.
pub const LIVE: &[Live] = &[
    Live { id: "am", settings: AM },
    Live { id: "usb", settings: SSB },
    Live { id: "lsb", settings: SSB },
    Live { id: "nfm", settings: NFM },
    Live { id: "wfm", settings: WFM },
    Live { id: "bpsk", settings: POINTS },
    Live { id: "bpsk-pi2", settings: POINTS },
    Live { id: "qpsk", settings: POINTS },
    Live { id: "psk-8", settings: POINTS },
    Live { id: "psk-8-3pi8", settings: POINTS },
    Live { id: "dbpsk", settings: POINTS },
    Live { id: "dqpsk", settings: POINTS },
    Live { id: "dqpsk-pi4", settings: POINTS },
    Live { id: "d8psk", settings: POINTS },
    Live { id: "qam-4", settings: POINTS },
    Live { id: "qam-16", settings: POINTS },
    Live { id: "qam-32", settings: POINTS },
    Live { id: "qam-64", settings: POINTS },
    Live { id: "apsk-16", settings: POINTS },
    Live { id: "apsk-32", settings: POINTS },
];

/// The live receiver of a row.
pub fn find(id: &str) -> Option<&'static Live> {
    LIVE.iter().find(|l| l.id == id)
}

/// What is wrong with a list, if anything: a row that does not exist or stands twice, a setting
/// twice, without words, or with a default it does not take.
pub fn fault(list: &[Live], rows: &[&str]) -> Option<String> {
    for (i, l) in list.iter().enumerate() {
        if !rows.contains(&l.id) || list[..i].iter().any(|o| o.id == l.id) {
            return Some(format!("{} is no row, or stands twice", l.id));
        }
        for (k, s) in l.settings.iter().enumerate() {
            let words = !(s.id.is_empty() || s.label.is_empty() || s.about.is_empty());
            let once = l.settings[..k].iter().all(|o| o.id != s.id);
            let steps = !matches!(s.choice, Choice::Range { step, .. } if step.is_nan() || step <= 0.0);
            if !(words && once && steps && s.choice.takes(s.default)) {
                return Some(format!("{}: the setting {:?}", l.id, s.id));
            }
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use super::super::variants::VARIANTS;
    use super::*;

    const WIDTH: Setting = Setting {
        id: "width",
        label: "Channel width",
        about: "What the receiver lets in.",
        unit: "Hz",
        choice: Choice::Range { min: 1000.0, max: 9000.0, step: 500.0 },
        default: 6000.0,
    };

    #[test]
    fn a_choice_takes_what_it_offers() {
        assert!(WIDTH.choice.takes(1000.0) && WIDTH.choice.takes(1234.5));
        assert!(!WIDTH.choice.takes(999.0) && !WIDTH.choice.takes(f64::NAN));
        let tau = Choice::Of(&[(50.0, "50 us"), (75.0, "75 us")]);
        assert!(tau.takes(75.0) && !tau.takes(60.0));
        assert!(Choice::Switch.takes(1.0) && !Choice::Switch.takes(0.5));
    }

    #[test]
    fn the_list_is_sound_and_a_fault_is_found() {
        let rows: Vec<&str> = VARIANTS.iter().map(|v| v.id).collect();
        assert_eq!(fault(LIVE, &rows), None);
        assert_eq!(find("no-such-row"), None);
        const GOOD: &[Setting] = &[WIDTH];
        const TWICE: &[Setting] = &[WIDTH, WIDTH];
        const OUTSIDE: &[Setting] = &[Setting { default: 1.0, ..WIDTH }];
        const STILL: &[Setting] = &[Setting { choice: Choice::Range { min: 0.0, max: 9000.0, step: 0.0 }, ..WIDTH }];
        const MUTE: &[Setting] = &[Setting { about: "", ..WIDTH }];
        let am = |settings| Live { id: "am", settings };
        assert_eq!(fault(&[am(GOOD)], &rows), None);
        for bad in [TWICE, OUTSIDE, STILL, MUTE] {
            assert!(fault(&[am(bad)], &rows).unwrap().contains("setting"));
        }
        assert!(fault(&[am(GOOD), am(GOOD)], &rows).unwrap().contains("twice"));
        assert!(fault(&[Live { id: "none", settings: &[] }], &rows).is_some());
    }

    /// The list is built when the program is; here its makers run.
    #[test]
    fn the_makers_of_settings_make_what_they_say() {
        let am = find("am").unwrap().settings[0];
        assert_eq!(width(2_000.0, 16_000.0, 500.0, 10_000.0), am);
        assert_eq!(setting(am.id, am.label, am.about, am.unit, range(2_000.0, 16_000.0, 500.0), am.default), am);
    }
}
