//! Integer positions and spherical distance.
//!
//! A position is `{lat_e7, lon_e7}`: degrees times 10^7 (about 1 cm), integers a caller can hash
//! and sign. Distance is the haversine great-circle distance on a sphere of the IUGG mean Earth
//! radius, using only [`super::trig`]. The sphere differs from the WGS 84 ellipsoid by up to about
//! 0.5 %.
//!
//! The functions expect positions that are [`Point::in_range`]; they do not check it.

use super::trig::{asin, cos, sin};

/// Degrees times this is the stored integer.
pub const E7: f64 = 10_000_000.0;
/// IUGG mean Earth radius, metres.
pub const EARTH_RADIUS_M: f64 = 6_371_008.8;
/// Radians per degree.
pub const DEG: f64 = core::f64::consts::PI / 180.0;
/// 90° in degrees times 10^7.
pub const LAT_MAX_E7: i64 = 900_000_000;
/// 180° in degrees times 10^7.
pub const LON_MAX_E7: i64 = 1_800_000_000;

/// A position: latitude and longitude in degrees times 10^7, north and east positive.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct Point {
    pub lat_e7: i64,
    pub lon_e7: i64,
}

impl Point {
    pub const fn new(lat_e7: i64, lon_e7: i64) -> Self {
        Self { lat_e7, lon_e7 }
    }

    /// Latitude within ±90° and longitude within ±180°, both ends included.
    pub fn in_range(&self) -> bool {
        (-LAT_MAX_E7..=LAT_MAX_E7).contains(&self.lat_e7) && (-LON_MAX_E7..=LON_MAX_E7).contains(&self.lon_e7)
    }

    /// The latitude in radians.
    pub fn lat_rad(&self) -> f64 {
        self.lat_e7 as f64 / E7 * DEG
    }
}

/// Longitude difference `b − a` in degrees times 10^7, wrapped into (−180°, 180°].
pub fn dlon_e7(a: &Point, b: &Point) -> i64 {
    let mut d = b.lon_e7 - a.lon_e7;
    while d > LON_MAX_E7 {
        d -= 2 * LON_MAX_E7;
    }
    while d <= -LON_MAX_E7 {
        d += 2 * LON_MAX_E7;
    }
    d
}

/// Great-circle distance in metres (haversine). It holds everywhere on the sphere, across the
/// antimeridian and at the poles too.
pub fn distance_m(a: &Point, b: &Point) -> f64 {
    let dlat = (b.lat_e7 - a.lat_e7) as f64 / E7 * DEG;
    let dlon = dlon_e7(a, b) as f64 / E7 * DEG;
    let s_lat = sin(dlat / 2.0);
    let s_lon = sin(dlon / 2.0);
    let h = s_lat * s_lat + cos(a.lat_rad()) * cos(b.lat_rad()) * s_lon * s_lon;
    2.0 * EARTH_RADIUS_M * asin(h.clamp(0.0, 1.0).sqrt())
}

/// [`distance_m`] rounded to whole metres, half up.
pub fn distance_whole_m(a: &Point, b: &Point) -> i64 {
    let d = distance_m(a, b);
    (d + 0.5).floor() as i64
}
