//! Where the planar margins hold: a shape that spans the antimeridian or touches a pole is refused.
//!
//! The local frames of [`super::plane`] are not valid there. The limit is stated, not worked
//! around: check a shape once when it is made, and compute its margins afterwards. A shape of no
//! size (a radius or a half width of 0) is inside the domain; refusing it is the caller's policy.

use super::plane::open_ring;
use super::point::{Point, LAT_MAX_E7, LON_MAX_E7};
use super::trig::cos;

/// Metres per degree of latitude on the mean sphere (2πR/360).
pub const METRES_PER_DEGREE: f64 = 111_195.080_233_532_9;

/// Why a shape lies outside the domain.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum DomainError {
    /// A point beyond ±90° of latitude or ±180° of longitude.
    OutOfRange,
    /// A ring of fewer than three distinct points, a polygon without an outline, or a path of fewer
    /// than two distinct points.
    Degenerate,
    /// The shape touches a pole.
    Pole,
    /// The shape spans the antimeridian.
    Antimeridian,
}

impl core::fmt::Display for DomainError {
    fn fmt(&self, f: &mut core::fmt::Formatter<'_>) -> core::fmt::Result {
        f.write_str(match self {
            Self::OutOfRange => "a point lies outside ±90° latitude or ±180° longitude",
            Self::Degenerate => "a ring needs 3 distinct points, a path 2 and a polygon an outline",
            Self::Pole => "the shape touches a pole, which the local planar frames do not support",
            Self::Antimeridian => "the shape spans the antimeridian, which the local planar frames do not support",
        })
    }
}

impl std::error::Error for DomainError {}

/// Whether a list has at least `want` distinct points; `want` is 2 or 3.
fn distinct_at_least(points: &[Point], want: usize) -> bool {
    let Some(a) = points.first() else { return false };
    let Some(b) = points.iter().find(|p| *p != a) else { return false };
    want <= 2 || points.iter().any(|p| p != a && p != b)
}

/// Range, then poles, then a longitude span above 180°, which only a shape across the antimeridian has.
fn check_points(points: &[Point]) -> Result<(), DomainError> {
    if points.iter().any(|p| !p.in_range()) {
        return Err(DomainError::OutOfRange);
    }
    if points.iter().any(|p| p.lat_e7.abs() == LAT_MAX_E7) {
        return Err(DomainError::Pole);
    }
    let (min, max) = points.iter().fold((LON_MAX_E7, -LON_MAX_E7), |(lo, hi), p| (lo.min(p.lon_e7), hi.max(p.lon_e7)));
    if max - min > LON_MAX_E7 {
        return Err(DomainError::Antimeridian);
    }
    Ok(())
}

/// A band of `metres` around `p` stays clear of the poles and the antimeridian.
fn check_band(p: &Point, metres: f64) -> Result<(), DomainError> {
    let dlat_e7 = metres / METRES_PER_DEGREE * 1e7;
    if p.lat_e7.abs() as f64 + dlat_e7 >= LAT_MAX_E7 as f64 {
        return Err(DomainError::Pole);
    }
    let dlon_e7 = metres / (METRES_PER_DEGREE * cos(p.lat_rad())) * 1e7;
    if p.lon_e7.abs() as f64 + dlon_e7 > LON_MAX_E7 as f64 {
        return Err(DomainError::Antimeridian);
    }
    Ok(())
}

/// A circle whose whole disc stays clear of the poles and the antimeridian.
pub fn check_circle(centre: &Point, radius_m: u32) -> Result<(), DomainError> {
    check_points(core::slice::from_ref(centre))?;
    check_band(centre, f64::from(radius_m))
}

/// A polygon with an outline, at least three distinct points in every ring, no pole and no ring
/// across the antimeridian. Whether a ring crosses itself is not checked: even-odd containment is
/// defined either way.
pub fn check_polygon<R: AsRef<[Point]>>(rings: &[R]) -> Result<(), DomainError> {
    if rings.is_empty() {
        return Err(DomainError::Degenerate);
    }
    for ring in rings {
        if !distinct_at_least(open_ring(ring.as_ref()), 3) {
            return Err(DomainError::Degenerate);
        }
        check_points(ring.as_ref())?;
    }
    Ok(())
}

/// A path of at least two distinct points whose whole band stays clear of the poles and the
/// antimeridian.
pub fn check_corridor(path: &[Point], half_width_m: u32) -> Result<(), DomainError> {
    if !distinct_at_least(path, 2) {
        return Err(DomainError::Degenerate);
    }
    check_points(path)?;
    path.iter().try_for_each(|p| check_band(p, f64::from(half_width_m)))
}
