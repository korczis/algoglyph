//! An aircraft on the ground: how fast it rolls, where to, and its position report. The layout and
//! the steps of the speed are ported from dump1090 (Copyright 2012 Salvatore Sanfilippo, BSD
//! 3-clause; NOTICE.md), with two differences: a speed keeps its fraction of a knot, and the codes
//! 125 to 127, which are reserved, give none.

use super::{field, Cpr};

/// A surface position message, type codes 5 to 8.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Surface {
    /// Knots over ground: the lower end of the step it lies in; 0 below 1/8, 175 for all above.
    pub speed_kt: Option<f64>,
    /// Degrees clockwise from north, in steps of 360/128.
    pub track_deg: Option<f64>,
    /// Its report. A zone is a quarter as wide as in the air, so this is not [`super::Message::cpr`]:
    /// [`super::surface_position`] reads it.
    pub report: Cpr,
}

/// The speed a movement field gives.
fn movement(code: u32) -> Option<f64> {
    // the first code of each range, its speed, and the step
    const RANGES: [(u32, f64, f64); 7] = [
        (124, 175.0, 0.0), (109, 100.0, 5.0), (94, 70.0, 2.0), (39, 15.0, 1.0),
        (13, 2.0, 0.5), (9, 1.0, 0.25), (2, 0.125, 0.125),
    ];
    match code {
        0 | 125.. => None,
        1 => Some(0.0),
        _ => RANGES.iter().find(|r| code >= r.0).map(|r| r.1 + r.2 * f64::from(code - r.0)),
    }
}

pub(super) fn surface(f: &[u8]) -> Surface {
    Surface {
        speed_kt: movement(field(f, 37, 7)),
        track_deg: (field(f, 44, 1) == 1).then(|| f64::from(field(f, 45, 7)) * 360.0 / 128.0),
        report: Cpr::read(f),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_steps_of_the_speed_meet_at_the_published_ends() {
        let ends = [(1, 0.0), (2, 0.125), (8, 0.875), (9, 1.0), (12, 1.75), (13, 2.0), (38, 14.5),
            (39, 15.0), (93, 69.0), (94, 70.0), (108, 98.0), (109, 100.0), (123, 170.0), (124, 175.0)];
        for (code, kt) in ends {
            assert_eq!(movement(code), Some(kt), "{code}");
        }
        assert_eq!([0, 125, 126, 127].map(movement), [None; 4]);
        assert!((1..124).all(|c| movement(c) < movement(c + 1)));
    }

    #[test]
    fn a_track_that_is_not_valid_is_none() {
        let mut f = [0; 14];
        f[5] = 0x0F;
        f[6] = 0xF0;
        assert_eq!((surface(&f).track_deg, surface(&f).speed_kt), (Some(357.1875), None));
        f[5] = 0x07;
        assert_eq!(surface(&f).track_deg, None);
    }
}
