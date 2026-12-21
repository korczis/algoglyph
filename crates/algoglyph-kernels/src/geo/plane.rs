//! The local planar frame, and the planar primitives the margins are built from: the distance
//! from a point to a segment, and even-odd containment over an outline with holes.
//!
//! The frame is equirectangular: metres east are scaled by the cosine of the origin's latitude. It
//! is accurate for shapes of geofence size and not across the antimeridian or near a pole;
//! [`super::domain`] refuses shapes that reach either.

use super::point::{dlon_e7, Point, DEG, E7, EARTH_RADIUS_M};
use super::trig::cos;

/// A local planar frame: metres east (`x`) and north (`y`) of an origin.
#[derive(Debug, Clone, Copy)]
pub struct Frame {
    origin: Point,
    cos_lat: f64,
}

impl Frame {
    pub fn at(origin: Point) -> Self {
        Self { origin, cos_lat: cos(origin.lat_rad()) }
    }

    pub fn origin(&self) -> Point {
        self.origin
    }

    /// Metres east and north of the origin.
    pub fn to_xy(&self, p: &Point) -> (f64, f64) {
        let x = dlon_e7(&self.origin, p) as f64 / E7 * DEG * EARTH_RADIUS_M * self.cos_lat;
        let y = (p.lat_e7 - self.origin.lat_e7) as f64 / E7 * DEG * EARTH_RADIUS_M;
        (x, y)
    }

    /// The position `x` metres east and `y` metres north of the origin, rounded to 10^-7 degrees.
    /// The result is not wrapped: past the antimeridian it is out of range.
    pub fn from_xy(&self, x: f64, y: f64) -> Point {
        let round = |v: f64| (v + 0.5).floor() as i64;
        let dlat = round(y / (DEG * EARTH_RADIUS_M) * E7);
        let dlon = round(x / (DEG * EARTH_RADIUS_M * self.cos_lat) * E7);
        Point::new(self.origin.lat_e7 + dlat, self.origin.lon_e7 + dlon)
    }
}

/// Distance from `p` to the segment `a`–`b` in the plane; a segment whose ends coincide is a point.
pub fn segment_distance(p: (f64, f64), a: (f64, f64), b: (f64, f64)) -> f64 {
    let (dx, dy) = (b.0 - a.0, b.1 - a.1);
    let len2 = dx * dx + dy * dy;
    let t = if len2 == 0.0 {
        0.0
    } else {
        (((p.0 - a.0) * dx + (p.1 - a.1) * dy) / len2).clamp(0.0, 1.0)
    };
    let (cx, cy) = (a.0 + t * dx - p.0, a.1 + t * dy - p.1);
    (cx * cx + cy * cy).sqrt()
}

/// Whether the ray from `q` to the east crosses the edge `a`–`b`. An edge counts when one end is
/// strictly north of the ray and the other is not, so a vertex on the ray counts once and an edge
/// along the ray never.
pub(super) fn ray_crosses(q: (f64, f64), a: (f64, f64), b: (f64, f64)) -> bool {
    (a.1 > q.1) != (b.1 > q.1) && {
        let x = a.0 + (q.1 - a.1) * (b.0 - a.0) / (b.1 - a.1);
        q.0 < x
    }
}

/// The points of a ring without a closing point equal to the first.
pub fn open_ring(ring: &[Point]) -> &[Point] {
    match ring {
        [first, .., last] if first == last => &ring[..ring.len() - 1],
        _ => ring,
    }
}

/// The centre of a ring's bounding box: a frame origin that does not depend on where the ring
/// starts or which way it runs. `None` for a ring without points.
pub fn bbox_centre(ring: &[Point]) -> Option<Point> {
    let first = ring.first()?;
    let (mut lat0, mut lat1, mut lon0, mut lon1) = (first.lat_e7, first.lat_e7, first.lon_e7, first.lon_e7);
    for p in ring {
        lat0 = lat0.min(p.lat_e7);
        lat1 = lat1.max(p.lat_e7);
        lon0 = lon0.min(p.lon_e7);
        lon1 = lon1.max(p.lon_e7);
    }
    Some(Point::new(lat0 + (lat1 - lat0) / 2, lon0 + (lon1 - lon0) / 2))
}

/// Calls `f` on every edge of every ring in the frame, the closing edge of each ring last.
pub(super) fn for_each_edge<R: AsRef<[Point]>>(rings: &[R], frame: &Frame, mut f: impl FnMut((f64, f64), (f64, f64))) {
    for ring in rings {
        let pts = open_ring(ring.as_ref());
        let Some(first) = pts.first() else { continue };
        let first = frame.to_xy(first);
        let mut a = first;
        for v in &pts[1..] {
            let b = frame.to_xy(v);
            f(a, b);
            a = b;
        }
        f(a, first);
    }
}

/// Even-odd containment in a polygon: the first ring is the outline, every later ring a hole, in
/// the frame centred on the outline's bounding box. Rings are open; a closing point equal to the
/// first is ignored. Which side a point exactly on an edge falls is decided by the ray's half-open
/// rule and rounding, and promised to nobody: the margin there is 0 up to rounding, so any band
/// makes it unknown. False without an outline.
pub fn polygon_contains<R: AsRef<[Point]>>(rings: &[R], p: &Point) -> bool {
    let Some(centre) = rings.first().and_then(|r| bbox_centre(open_ring(r.as_ref()))) else {
        return false;
    };
    let frame = Frame::at(centre);
    let q = frame.to_xy(p);
    let mut inside = false;
    for_each_edge(rings, &frame, |a, b| inside ^= ray_crosses(q, a, b));
    inside
}
