//! Compact position reporting: 17 bits of latitude and of longitude within a zone, and the
//! position an even and an odd report give together.

/// A compact position report: 17 bits of latitude and of longitude within a zone.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Cpr {
    pub odd: bool,
    pub lat: u32,
    pub lon: u32,
}

/// The number of longitude zones at a latitude, 1 to 59.
pub fn longitude_zones(lat: f64) -> u32 {
    let a = lat.abs();
    if a >= 87.0 {
        return if a > 87.0 { 1 } else { 2 };
    }
    let k = 1.0 - (core::f64::consts::PI / 30.0).cos();
    let c = 1.0 - k / a.to_radians().cos().powi(2);
    ((core::f64::consts::TAU / c.acos()).floor() as u32).min(59)
}

/// The position an even and an odd report give together, at the time of the odd one when
/// `newest_odd`: latitude and longitude in degrees. `None` where the two lie in latitudes with
/// different numbers of longitude zones, or at no latitude at all.
pub fn position(even: Cpr, odd: Cpr, newest_odd: bool) -> Option<(f64, f64)> {
    let part = |v: u32| f64::from(v) / f64::from(1 << 17);
    let (le, lo) = (part(even.lat), part(odd.lat));
    let j = (59.0 * le - 60.0 * lo + 0.5).floor();
    let wrap = |lat: f64| if lat >= 270.0 { lat - 360.0 } else { lat };
    let lat_even = wrap(6.0 * (j.rem_euclid(60.0) + le));
    let lat_odd = wrap(360.0 / 59.0 * (j.rem_euclid(59.0) + lo));
    let zones = longitude_zones(lat_even);
    if zones != longitude_zones(lat_odd) {
        return None;
    }
    let lat = if newest_odd { lat_odd } else { lat_even };
    if lat.abs() > 90.0 {
        return None;
    }
    let (ge, go) = (part(even.lon), part(odd.lon));
    let nl = f64::from(zones);
    let m = (ge * (nl - 1.0) - go * nl + 0.5).floor();
    let n = (nl - f64::from(u8::from(newest_odd))).max(1.0);
    let lon = 360.0 / n * (m.rem_euclid(n) + if newest_odd { go } else { ge });
    Some((lat, if lon >= 180.0 { lon - 360.0 } else { lon }))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::dsp::squitter::tests::VECTORS;

    #[test]
    fn published_pairs_and_zones_give_the_published_values() {
        let rows = |key: &str| -> Vec<Vec<f64>> {
            let numbers = |l: &str| l.split(' ').skip(1).map(|v| v.parse().unwrap()).collect();
            VECTORS.lines().filter(|l| l.starts_with(key)).map(numbers).collect()
        };
        for r in rows("pair ") {
            let cpr = |odd, k: usize| Cpr { odd, lat: r[k] as u32, lon: r[k + 1] as u32 };
            let (lat, lon) = position(cpr(false, 0), cpr(true, 2), r[4] == 1.0).unwrap();
            assert!((lat - r[5]).abs() < 1e-5 && (lon - r[6]).abs() < 1e-5, "{lat} {lon} {r:?}");
        }
        for r in rows("zones ") {
            assert_eq!(longitude_zones(r[0]), r[1] as u32, "{r:?}");
            assert_eq!(longitude_zones(-r[0]), r[1] as u32, "{r:?}");
        }
    }
}
