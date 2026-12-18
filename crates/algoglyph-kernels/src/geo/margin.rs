//! The signed margin to a geofence's boundary in metres, positive inside, and the side it decides.
//!
//! A circle uses the great-circle distance to its centre. A polygon tests even-odd containment
//! over all its rings, so a hole is outside, and takes the distance to the nearest edge in a local
//! planar frame centred on the outline's bounding box. A corridor takes, for each segment of its
//! path, the distance in a frame centred on that segment, and subtracts the nearest from the half
//! width.
//!
//! [`classify`] turns a margin into a side. A position is inside or outside only when it clears the
//! boundary by more than the hysteresis plus the fix's accuracy; within that band, its edges
//! included, it is [`Side::Unknown`].
//!
//! The circle holds anywhere on the sphere. The polygon and the corridor are planar: call
//! [`super::domain`]'s checks once per shape, which refuse one that spans the antimeridian or
//! touches a pole.

use super::plane::{bbox_centre, for_each_edge, open_ring, ray_crosses, segment_distance, Frame};
use super::point::{distance_m, dlon_e7, Point};

/// Where a position is, as far as its accuracy can tell.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum Side {
    Inside,
    Outside,
    Unknown,
}

/// The margin to a circle: the radius minus the great-circle distance to the centre. A radius of 0
/// is the centre alone, where the margin is 0.
pub fn circle_margin_m(centre: &Point, radius_m: u32, p: &Point) -> f64 {
    f64::from(radius_m) - distance_m(centre, p)
}

/// The margin to a polygon: the first ring is the outline, every later ring a hole. Rings are
/// open; a closing point equal to the first is ignored. Without an outline, or with an empty one,
/// every position is infinitely far outside.
pub fn polygon_margin_m<R: AsRef<[Point]>>(rings: &[R], p: &Point) -> f64 {
    let Some(centre) = rings.first().and_then(|r| bbox_centre(open_ring(r.as_ref()))) else {
        return f64::NEG_INFINITY;
    };
    let frame = Frame::at(centre);
    let q = frame.to_xy(p);
    let mut inside = false;
    let mut nearest = f64::INFINITY;
    for_each_edge(rings, &frame, |a, b| {
        inside ^= ray_crosses(q, a, b);
        nearest = nearest.min(segment_distance(q, a, b));
    });
    if inside {
        nearest
    } else {
        -nearest
    }
}

/// The margin to a corridor: the half width minus the distance to the nearest segment of the path.
/// A path of fewer than two points has no segment, and every position is infinitely far outside.
pub fn corridor_margin_m(path: &[Point], half_width_m: u32, p: &Point) -> f64 {
    let mut nearest = f64::INFINITY;
    for w in path.windows(2) {
        let (a, b) = (w[0], w[1]);
        let mid = Point::new(a.lat_e7 + (b.lat_e7 - a.lat_e7) / 2, a.lon_e7 + dlon_e7(&a, &b) / 2);
        let frame = Frame::at(mid);
        nearest = nearest.min(segment_distance(frame.to_xy(p), frame.to_xy(&a), frame.to_xy(&b)));
    }
    f64::from(half_width_m) - nearest
}

/// Inside or outside only beyond the band of hysteresis plus accuracy, in metres; within it, or
/// for a margin that is not a number, unknown.
pub fn classify(margin_m: f64, hysteresis_m: u32, accuracy_m: u32) -> Side {
    let band = f64::from(hysteresis_m) + f64::from(accuracy_m);
    if margin_m > band {
        Side::Inside
    } else if margin_m < -band {
        Side::Outside
    } else {
        Side::Unknown
    }
}

/// A margin in whole metres, rounded half away from zero; an infinity saturates and NaN reads as 0.
pub fn whole_m(margin_m: f64) -> i64 {
    if margin_m.is_nan() {
        return 0;
    }
    let r = if margin_m >= 0.0 {
        (margin_m + 0.5).floor()
    } else {
        -((-margin_m + 0.5).floor())
    };
    r.clamp(i64::MIN as f64, i64::MAX as f64) as i64
}
