//! What an aircraft says about its flight and its equipment beside where it is: the altitude and
//! heading its crew selected (type code 29) and how good its reports are (type code 31). dump1090
//! names these messages and does not read them; the layouts are RTCA DO-260B's.

use super::field;

/// A target state and status message of DO-260B, type code 29, subtype 1.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Target {
    /// The altitude selected, feet, in steps of 32.
    pub altitude_ft: Option<f64>,
    /// That altitude is the flight management system's, not the crew's on the control panel.
    pub managed: bool,
    /// The altimeter's setting, hPa.
    pub pressure_hpa: Option<f64>,
    /// The heading selected, degrees.
    pub heading_deg: Option<f64>,
    /// The autopilot's modes, where the aircraft tells them.
    pub autopilot: Option<Autopilot>,
    /// The collision avoidance system works.
    pub tcas: bool,
}

/// What is switched on.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Autopilot {
    pub engaged: bool,
    /// Vertical navigation.
    pub vnav: bool,
    pub altitude_hold: bool,
    pub approach: bool,
    /// Lateral navigation.
    pub lnav: bool,
}

/// `None` for another subtype: 0 is the layout of DO-260A, 2 and 3 are reserved.
pub(super) fn target(f: &[u8]) -> Option<Target> {
    let on = |at| field(f, at, 1) == 1;
    let value = |from, len| field(f, from, len).checked_sub(1).map(f64::from);
    (field(f, 37, 2) == 1).then(|| Target {
        altitude_ft: value(41, 11).map(|v| 32.0 * v),
        managed: on(40),
        pressure_hpa: value(52, 9).map(|v| 800.0 + 0.8 * v),
        heading_deg: on(61).then(|| f64::from(field(f, 62, 9)) * 360.0 / 512.0),
        autopilot: on(78).then(|| Autopilot {
            engaged: on(79),
            vnav: on(80),
            altitude_hold: on(81),
            approach: on(83),
            lnav: on(85),
        }),
        tcas: on(84),
    })
}

/// An operational status message, type code 31, subtype 0 (in the air) or 1 (on the ground).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Operation {
    /// The version of the standard it follows: 0 DO-260, 1 DO-260A, 2 DO-260B.
    pub version: u8,
    /// How good its positions are, which versions 1 and 2 tell.
    pub quality: Option<Quality>,
}

/// The quality of an aircraft's reports.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Quality {
    /// The bit A that beside the type code gives the integrity category of a position.
    pub nic_supplement: bool,
    /// The navigation accuracy category of a position, 0 (unknown) to 11 (within 3 m).
    pub nacp: u8,
    /// The integrity level, 0 (unknown) to 3 (wrong once in 10^7).
    pub sil: u8,
    /// Its headings are from magnetic north, not from true.
    pub magnetic: bool,
}

pub(super) fn operation(f: &[u8]) -> Option<Operation> {
    let version = field(f, 72, 3) as u8;
    (field(f, 37, 3) < 2).then(|| Operation {
        version,
        quality: matches!(version, 1 | 2).then(|| Quality {
            nic_supplement: field(f, 75, 1) == 1,
            nacp: field(f, 76, 4) as u8,
            sil: field(f, 82, 2) as u8,
            magnetic: field(f, 85, 1) == 1,
        }),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::dsp::squitter::Message;
    use crate::dsp::synth::extended_squitter;

    /// An invented aircraft's message: fields of so many bits, each with its value, in order.
    fn message(fields: &[(u32, u64)]) -> Message {
        assert_eq!(fields.iter().map(|f| f.0).sum::<u32>(), 56);
        let bits = fields.iter().fold(0, |v, &(len, x)| {
            assert!(x < 1 << len);
            v << len | x
        });
        Message::read(&extended_squitter(0xABCDEF, bits)).unwrap()
    }

    #[test]
    fn a_target_state_gives_what_the_crew_selected() {
        // code, subtype, SIL supplement, source, altitude, pressure, heading's status and value,
        // accuracy, integrity, modes told, autopilot, VNAV, hold, ADS-R, approach, TCAS, LNAV
        let state = |altitude, pressure, valid, told| message(&[(5, 29), (2, 1), (1, 0), (1, 1),
            (11, altitude), (9, pressure), (1, valid), (9, 384), (4, 9), (1, 1), (2, 3), (1, told),
            (1, 1), (1, 0), (1, 1), (1, 0), (1, 0), (1, 1), (1, 1), (2, 0)]).target.unwrap();
        let t = state(1126, 267, 1, 1);
        assert_eq!((t.altitude_ft, t.managed, t.heading_deg, t.tcas), (Some(36_000.0), true, Some(270.0), true));
        assert!((t.pressure_hpa.unwrap() - 1012.8).abs() < 1e-9);
        let modes = Autopilot { engaged: true, vnav: false, altitude_hold: true, approach: false, lnav: true };
        assert_eq!(t.autopilot, Some(modes));
        let t = state(0, 0, 0, 0);
        assert_eq!((t.altitude_ft, t.pressure_hpa, t.heading_deg, t.autopilot), (None, None, None, None));
        for subtype in [0, 2, 3] {
            assert_eq!(message(&[(5, 29), (2, subtype), (49, 0)]).target, None);
        }
    }

    #[test]
    fn an_operational_status_gives_its_version_and_the_quality_from_version_1_on() {
        // code, subtype, capabilities, modes, version, supplement, accuracy, GVA, integrity,
        // barometric integrity, magnetic, the rest
        let status = |subtype, version| message(&[(5, 31), (3, subtype), (16, 0), (16, 0),
            (3, version), (1, 1), (4, 10), (2, 2), (2, 3), (1, 0), (1, 1), (2, 0)]).operation;
        let quality = Some(Quality { nic_supplement: true, nacp: 10, sil: 3, magnetic: true });
        for version in [1, 2] {
            assert_eq!(status(0, version), Some(Operation { version: version as u8, quality }));
            assert_eq!(status(1, version), status(0, version));
        }
        for version in [0, 3] {
            assert_eq!(status(0, version), Some(Operation { version: version as u8, quality: None }));
        }
        assert_eq!(status(2, 2), None);
    }
}
