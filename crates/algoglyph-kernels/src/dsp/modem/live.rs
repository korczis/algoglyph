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

/// Every row with a live receiver.
pub const LIVE: &[Live] = &[];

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
}
