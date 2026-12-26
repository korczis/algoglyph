//! Airborne velocity: a ground speed in two components, or an airspeed beside a heading, and the
//! climb.

use super::field;

/// What a velocity message measures.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SpeedKind {
    Ground,
    Indicated,
    True,
}

/// An airborne velocity.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Velocity {
    pub kind: SpeedKind,
    /// Knots.
    pub speed_kt: Option<f64>,
    /// Degrees clockwise from north: the track over ground, or the heading beside an airspeed.
    pub track_deg: Option<f64>,
    /// Feet per minute, up positive.
    pub vertical_fpm: Option<f64>,
    /// The climb is measured by satellite, not by air pressure; absent without a climb.
    pub vertical_gnss: Option<bool>,
    /// How far the height by satellite lies above the one by air pressure, feet.
    pub gnss_above_ft: Option<f64>,
}

pub(super) fn velocity(f: &[u8]) -> Option<Velocity> {
    let subtype = field(f, 37, 3);
    if !(1..=4).contains(&subtype) {
        return None;
    }
    // supersonic aircraft count in steps of 4 knots; a field of 0 says there is no value
    let step = if subtype % 2 == 0 { 4.0 } else { 1.0 };
    let value = |from, len| match field(f, from, len) {
        0 => None,
        v => Some(f64::from(v - 1)),
    };
    let signed = |sign, v: f64| if field(f, sign, 1) == 1 { -v } else { v };
    let vertical_fpm = value(69, 9).map(|v| signed(68, 64.0 * v));
    let vertical_gnss = vertical_fpm.map(|_| field(f, 67, 1) == 0);
    // all ones say no more than all zeros
    let gnss_above_ft = value(81, 7).filter(|&v| v < 126.0).map(|v| signed(80, 25.0 * v));
    if subtype > 2 {
        return Some(Velocity {
            kind: if field(f, 56, 1) == 1 {
                SpeedKind::True
            } else {
                SpeedKind::Indicated
            },
            speed_kt: value(57, 10).map(|v| step * v),
            track_deg: (field(f, 45, 1) == 1).then(|| f64::from(field(f, 46, 10)) * 360.0 / 1024.0),
            vertical_fpm,
            vertical_gnss,
            gnss_above_ft,
        });
    }
    let ground = value(46, 10).zip(value(57, 10)).map(|(ew, ns)| {
        let (east, north) = (signed(45, step * ew), signed(56, step * ns));
        let track = east.atan2(north).to_degrees().rem_euclid(360.0);
        (east.hypot(north), track)
    });
    Some(Velocity {
        kind: SpeedKind::Ground,
        speed_kt: ground.map(|g| g.0),
        // a hovering helicopter goes nowhere
        track_deg: ground.filter(|g| g.0 > 0.0).map(|g| g.1),
        vertical_fpm,
        vertical_gnss,
        gnss_above_ft,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::dsp::squitter::tests::hex;

    #[test]
    fn a_value_that_is_not_there_is_none() {
        let mut f = hex("8D485020994409940838175B284F");
        // no east-west value: no speed, no track; the climb is still there
        f[5] &= 0xFC;
        f[6] = 0;
        let v = velocity(&f).unwrap();
        assert_eq!((v.speed_kt, v.track_deg, v.vertical_fpm), (None, None, Some(-832.0)));
        f[4] = 19 << 3;
        assert_eq!(velocity(&f), None);
    }

    #[test]
    fn supersonic_aircraft_count_in_fours_and_an_airspeed_names_its_kind() {
        let mut f = hex("8D485020994409940838175B284F");
        let slow = velocity(&f).unwrap();
        f[4] += 1;
        let fast = velocity(&f).unwrap();
        assert!((fast.speed_kt.unwrap() - 4.0 * slow.speed_kt.unwrap()).abs() < 1e-9);
        assert_eq!((fast.kind, fast.track_deg), (SpeedKind::Ground, slow.track_deg));
        let mut f = hex("8DA05F219B06B6AF189400CBC33F");
        assert_eq!(velocity(&f).map(|v| (v.kind, v.speed_kt)), Some((SpeedKind::True, Some(375.0))));
        f[4] += 1;
        f[7] &= 0x7F;
        assert_eq!(velocity(&f).map(|v| (v.kind, v.speed_kt)), Some((SpeedKind::Indicated, Some(1500.0))));
    }

    #[test]
    fn a_climb_names_its_source_and_the_two_heights_their_difference() {
        // the two published examples
        let ground = velocity(&hex("8D485020994409940838175B284F")).unwrap();
        assert_eq!((ground.vertical_gnss, ground.gnss_above_ft), (Some(true), Some(550.0)));
        let mut f = hex("8DA05F219B06B6AF189400CBC33F");
        let air = velocity(&f).unwrap();
        assert_eq!((air.vertical_gnss, air.gnss_above_ft), (Some(false), None));
        f[10] = 0x80 | 2;
        assert_eq!(velocity(&f).unwrap().gnss_above_ft, Some(-25.0));
        f[10] = 0x7F;
        assert_eq!(velocity(&f).unwrap().gnss_above_ft, None);
        // no climb, no source of it
        (f[8], f[9]) = (f[8] & 0xF8, 0);
        assert_eq!((velocity(&f).unwrap().vertical_fpm, velocity(&f).unwrap().vertical_gnss), (None, None));
    }
}
