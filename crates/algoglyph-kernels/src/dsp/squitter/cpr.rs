//! Compact position reporting: 17 bits of latitude and of longitude within a zone, and the
//! position an even and an odd report give together.
//!
//! On the ground the zones are a quarter as wide, so a pair fits eight places on Earth, 90 degrees
//! apart, and only a place nearby tells which: [`surface_position`]. Within 45 NM of a known place
//! one report is enough: [`surface_position_near`], ported from dump1090 (Copyright 2012 Salvatore
//! Sanfilippo, BSD 3-clause; NOTICE.md).

use super::field;

/// A compact position report: 17 bits of latitude and of longitude within a zone.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Cpr {
    pub odd: bool,
    pub lat: u32,
    pub lon: u32,
}

impl Cpr {
    /// The report of a position message, which stands at the same bits in the air and on the ground.
    pub(super) fn read(f: &[u8]) -> Self {
        Self {
            odd: field(f, 53, 1) == 1,
            lat: field(f, 54, 17),
            lon: field(f, 71, 17),
        }
    }
}

/// The parts a zone has: 17 bits.
const PARTS: i64 = 1 << 17;

/// The angle of `place` parts out of `whole` in a full turn, decided on the whole numbers: what lies at
/// `from` quarters of the turn or past it counts back from 0.
fn angle(place: i64, whole: i64, from: i64) -> f64 {
    let place = if 4 * place >= from * whole { place - whole } else { place };
    (360 * place) as f64 / whole as f64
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
/// `newest_odd`: latitude and longitude in degrees, the longitude from -180 up to but not 180. `None`
/// where the two lie in latitudes with different numbers of longitude zones, or either at no latitude.
pub fn position(even: Cpr, odd: Cpr, newest_odd: bool) -> Option<(f64, f64)> {
    let (lat, (place, whole)) = pair(even, odd, newest_odd, |place, whole| angle(place, whole, 3))?;
    Some((lat, angle(place, whole, 2)))
}

/// The same of two reports from the ground: of the places they fit, the one nearest to `near`,
/// which may lie some thousand kilometres off.
pub fn surface_position(even: Cpr, odd: Cpr, newest_odd: bool, near: (f64, f64)) -> Option<(f64, f64)> {
    // the zones cover the north; the south is the same 90 degrees lower
    let quarter = |place: i64, whole: i64| (90 * place) as f64 / whole as f64;
    let (lat, (place, whole)) = pair(even, odd, newest_odd, |place, whole| {
        let lat = quarter(place, whole);
        if near.0 < lat - 45.0 { lat - 90.0 } else { lat }
    })?;
    let lon = quarter(place, whole);
    Some((lat, east(lon + 90.0 * ((near.1 - lon) / 90.0).round())))
}

/// The position one report from the ground gives beside `near`, a place within 45 NM of it; from
/// further away the answer is wrong. `None` past a pole.
pub fn surface_position_near(report: Cpr, near: (f64, f64)) -> Option<(f64, f64)> {
    let odd = f64::from(u8::from(report.odd));
    // the zone whose place at this part lies nearest
    let nearest = |zone: f64, near: f64, part: f64| zone * ((near / zone - part).round() + part);
    let part = |v: u32| f64::from(v) / PARTS as f64;
    let lat = nearest(90.0 / (60.0 - odd), near.0, part(report.lat));
    if lat.abs() > 90.0 {
        return None;
    }
    let zones = (f64::from(longitude_zones(lat)) - odd).max(1.0);
    Some((lat, east(nearest(90.0 / zones, near.1, part(report.lon)))))
}

/// A longitude within -180 .. 180.
fn east(lon: f64) -> f64 {
    (lon + 180.0).rem_euclid(360.0) - 180.0
}

/// The position of a pair whose zones divide a turn, the whole one in the air and a quarter on the
/// ground: the latitude, and the longitude as parts out of a turn. `latitude` makes degrees on Earth of
/// such parts. None where either latitude lies past a pole: two places beside each other do not.
fn pair(even: Cpr, odd: Cpr, newest_odd: bool, latitude: impl Fn(i64, i64) -> f64) -> Option<(f64, (i64, i64))> {
    let index = |n: i64, a: u32, b: u32| ((n - 1) * i64::from(a) - n * i64::from(b) + PARTS / 2).div_euclid(PARTS);
    let place = |j: i64, n: i64, part: u32| (PARTS * j.rem_euclid(n) + i64::from(part), PARTS * n);
    let j = index(60, even.lat, odd.lat);
    let [lat_even, lat_odd] = [place(j, 60, even.lat), place(j, 59, odd.lat)].map(|(p, whole)| latitude(p, whole));
    let zones = longitude_zones(lat_even);
    if zones != longitude_zones(lat_odd) || lat_even.abs() > 90.0 || lat_odd.abs() > 90.0 {
        return None;
    }
    let zones = i64::from(zones);
    let m = index(zones, even.lon, odd.lon);
    Some(if newest_odd {
        (lat_odd, place(m, (zones - 1).max(1), odd.lon))
    } else {
        (lat_even, place(m, zones, even.lon))
    })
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

    #[test]
    fn the_published_pair_from_the_ground_gives_the_published_position() {
        let mut seen = 0;
        for l in VECTORS.lines().filter_map(|l| l.strip_prefix("surface ")) {
            let r: Vec<f64> = l.split(' ').map(|v| v.parse().unwrap()).collect();
            let cpr = |odd, k: usize| Cpr { odd, lat: r[k] as u32, lon: r[k + 1] as u32 };
            let (even, odd, newest_odd) = (cpr(false, 0), cpr(true, 2), r[4] == 1.0);
            let newest = if newest_odd { odd } else { even };
            for (lat, lon) in [
                surface_position(even, odd, newest_odd, (r[5], r[6])).unwrap(),
                surface_position_near(newest, (r[5], r[6])).unwrap(),
            ] {
                assert!((lat - r[7]).abs() < 1e-5 && (lon - r[8]).abs() < 1e-5, "{lat} {lon} {l}");
            }
            seen += 1;
        }
        assert_eq!(seen, 1);
    }

    /// The report from the ground at a place, by the standard's own formulas.
    fn from_the_ground(lat: f64, lon: f64, odd: bool) -> Cpr {
        let less = f64::from(u8::from(odd));
        let send = |angle: f64, zone: f64| {
            let y = (131_072.0 * angle.rem_euclid(zone) / zone + 0.5).floor();
            (y as u32 & 0x1_FFFF, zone * ((angle / zone).floor() + y / 131_072.0))
        };
        let (y, sent) = send(lat, 90.0 / (60.0 - less));
        let zones = (f64::from(longitude_zones(sent)) - less).max(1.0);
        Cpr { odd, lat: y, lon: send(lon, 90.0 / zones).0 }
    }

    #[test]
    fn a_pair_across_a_change_of_zones_or_past_a_pole_gives_no_position() {
        // 59 zones of longitude end at 10.47 degrees: the even report south of it, the odd north
        let across = [from_the_ground(10.4704, 20.0, false), from_the_ground(10.4706, 20.0, true)];
        assert_eq!((longitude_zones(10.4704), longitude_zones(10.4706)), (59, 58));
        for newest_odd in [false, true] {
            assert_eq!(surface_position(across[0], across[1], newest_odd, (10.0, 20.0)), None);
            // zone 30 of 60 begins at 180 degrees
            let [even, odd] = [(false, 0), (true, 1 << 16)].map(|(odd, lat)| Cpr { odd, lat, lon: 0 });
            assert_eq!(position(even, odd, newest_odd), None);
        }
    }

    #[test]
    fn half_a_turn_is_minus_180_and_both_latitudes_lie_on_earth() {
        // 39 zones: 19 and a half of them are half a turn; 360.0 / 39.0 * 19.5 comes out below 180
        let [even, odd] = [(false, 21_845, 65_536), (true, 4_005, 0)].map(|(odd, lat, lon)| Cpr { odd, lat, lon });
        for newest_odd in [false, true] {
            assert_eq!(position(even, odd, newest_odd).unwrap().1, -180.0);
        }
        // the south pole is the last quarter of the turn, for 59 zones too
        let south = [(false, 0), (true, 1 << 15)].map(|(odd, lat)| Cpr { odd, lat, lon: 0 });
        assert_eq!(position(south[0], south[1], false), Some((-90.0, 0.0)));
        assert_eq!(position(south[0], south[1], true), Some((-90.0, 0.0)));
        // one report past the north pole, the other before it
        let past = [(false, 200), (true, 98_304 - 100)].map(|(odd, lat)| Cpr { odd, lat, lon: 0 });
        for newest_odd in [false, true] {
            assert_eq!(position(past[0], past[1], newest_odd), None);
        }
    }

    #[test]
    fn airfields_all_over_earth_are_found_from_afar_and_from_nearby() {
        let mut seen = 0;
        for k in 0..20_000 {
            let k = f64::from(k);
            // golden steps spread the places
            let lat = 84.0 * (2.0 * (k * 0.618_034).fract() - 1.0);
            let lon = 360.0 * (k * 0.754_878).fract() - 180.0;
            let reports = [false, true].map(|odd| from_the_ground(lat, lon, odd));
            let off = |p: (f64, f64)| (p.0 - lat).abs().max((east(p.1 - lon)).abs() * lat.to_radians().cos());
            // some degrees away: enough for a pair
            let far = (lat + 6.0 * (k * 0.31).sin(), east(lon + 30.0 * (k * 0.7).sin()));
            // 40 NM away: enough for one
            let bearing = k * 0.9;
            let near = (lat + 0.66 * bearing.cos(), east(lon + 0.66 * bearing.sin() / lat.to_radians().cos()));
            for newest_odd in [false, true] {
                let one = surface_position_near(reports[usize::from(newest_odd)], near).unwrap();
                assert!(off(one) < 1e-5, "{lat} {lon} {near:?} {one:?}");
                // none across a change of zones
                let pair = surface_position(reports[0], reports[1], newest_odd, far);
                assert!(pair.is_none_or(|p| off(p) < 1e-5), "{lat} {lon} {far:?} {pair:?}");
                seen += usize::from(pair.is_some());
            }
        }
        assert!(seen > 39_800, "{seen}");
        assert_eq!(surface_position_near(Cpr { odd: false, lat: 40_000, lon: 0 }, (89.9, 0.0)), None);
    }
}
