//! The geometry against its source's bits, a reference table, known lengths and its own invariants.
//!
//! The trigonometric reference values are hard-coded (computed once with a correctly rounding
//! libm), so no test compares against the platform it runs on.

use super::domain::METRES_PER_DEGREE;
use super::plane::ray_crosses;
use super::point::{EARTH_RADIUS_M, LAT_MAX_E7, LON_MAX_E7};
use super::trig::{asin, atan, atan2, cos, sin, MAX_ERROR};
use super::*;

// --- the bits of the original ---------------------------------------------------------------

const FIXTURE: &str = include_str!("../../fixtures/geo/reference.json");

/// One row of the fixture. The file keeps one row on a line and no nested list in it, so that this
/// feature needs no JSON parser.
struct Row<'a> {
    f: &'a str,
    ints: Vec<i64>,
    bits: Vec<f64>,
    want_bits: Vec<u64>,
    want: Vec<i64>,
}

impl<'a> Row<'a> {
    fn parse(line: &'a str) -> Self {
        let after = |key: &str| {
            let at = line.find(&format!("\"{key}\":")).unwrap_or_else(|| panic!("no {key}: {line}"));
            &line[at + key.len() + 3..]
        };
        let list = |key: &str| {
            let s = after(key).strip_prefix('[').expect("a list");
            s[..s.find(']').expect("a closed list")].split(',').filter(|v| !v.is_empty())
        };
        let hex = |v: &str| u64::from_str_radix(v.trim_matches('"'), 16).expect("hexadecimal bits");
        let int = |v: &str| v.parse().expect("an integer");
        let f = &after("f")[1..];
        Self {
            f: &f[..f.find('"').expect("a closed name")],
            ints: list("in").map(int).collect(),
            bits: list("in_bits").map(|v| f64::from_bits(hex(v))).collect(),
            want_bits: list("out_bits").map(hex).collect(),
            want: list("out").map(int).collect(),
        }
    }

    /// What this kernel answers: bits and integers, laid out as the fixture's.
    fn compute(&self) -> (Vec<f64>, Vec<i64>) {
        let (i, x) = (&self.ints, &self.bits);
        let pt = |k: usize| Point::new(i[k], i[k + 1]);
        let pts = |from: usize, n: usize| (0..n).map(|k| pt(from + 2 * k)).collect::<Vec<_>>();
        let last = || pt(i.len() - 2);
        let margin = |m: f64| (vec![m], vec![whole_m(m)]);
        match self.f {
            "sin" => (vec![sin(x[0])], vec![]),
            "cos" => (vec![cos(x[0])], vec![]),
            "atan" => (vec![atan(x[0])], vec![]),
            "asin" => (vec![asin(x[0])], vec![]),
            "atan2" => (vec![atan2(x[0], x[1])], vec![]),
            "distance" => (
                vec![distance_m(&pt(0), &pt(2))],
                vec![distance_whole_m(&pt(0), &pt(2)), dlon_e7(&pt(0), &pt(2))],
            ),
            "frame" => {
                let f = Frame::at(pt(0));
                let (east, north) = f.to_xy(&pt(2));
                let back = f.from_xy(east, north);
                (vec![east, north], vec![back.lat_e7, back.lon_e7])
            }
            "from_xy" => {
                let p = Frame::at(pt(0)).from_xy(x[0], x[1]);
                (vec![], vec![p.lat_e7, p.lon_e7])
            }
            "segment" => (vec![segment_distance((x[0], x[1]), (x[2], x[3]), (x[4], x[5]))], vec![]),
            "circle" => margin(circle_margin_m(&pt(0), i[2] as u32, &last())),
            "polygon" => {
                let n = i[0] as usize;
                let mut at = 1 + n;
                let mut rings = Vec::new();
                for &len in &i[1..1 + n] {
                    rings.push(pts(at, len as usize));
                    at += 2 * len as usize;
                }
                let m = polygon_margin_m(&rings, &last());
                assert_eq!(polygon_contains(&rings, &last()), m.is_sign_positive(), "containment and margin disagree");
                margin(m)
            }
            "corridor" => margin(corridor_margin_m(&pts(2, i[1] as usize), i[0] as u32, &last())),
            "classify" => {
                let side = match classify(x[0], i[0] as u32, i[1] as u32) {
                    Side::Inside => 1,
                    Side::Outside => -1,
                    Side::Unknown => 0,
                };
                (vec![], vec![side])
            }
            "whole" => (vec![], vec![whole_m(x[0])]),
            other => panic!("the fixture has an unknown function: {other}"),
        }
    }
}

#[test]
fn every_result_has_the_bits_of_the_original() {
    let mut seen = std::collections::BTreeMap::new();
    for line in FIXTURE.lines().filter(|l| l.starts_with("{\"f\"")) {
        let row = Row::parse(line);
        let (bits, ints) = row.compute();
        let bits: Vec<u64> = bits.iter().map(|v| v.to_bits()).collect();
        assert_eq!((&bits, &ints), (&row.want_bits, &row.want), "{line}");
        *seen.entry(row.f).or_insert(0u32) += 1;
    }
    // every function of the kernel has rows, so a fixture cut short cannot pass
    let names: Vec<&str> = seen.keys().copied().collect();
    let want =
        ["asin", "atan", "atan2", "circle", "classify", "corridor", "cos", "distance", "frame", "from_xy", "polygon", "segment", "sin", "whole"];
    assert_eq!(names, want);
    assert_eq!(seen.values().sum::<u32>(), 1509, "{seen:?}");
}

// --- trigonometry ---------------------------------------------------------------------------

fn close(got: f64, want: f64, what: &str) {
    assert!(
        (got - want).abs() <= MAX_ERROR,
        "{what}: got {got:e}, want {want:e}, error {:e}",
        (got - want).abs()
    );
}

#[test]
fn sin_and_cos_match_the_reference_table() {
    let table: &[(f64, f64, f64)] = &[
        (0.0, 0.0, 1.0),
        (0.5, 0.479_425_538_604_203, 0.877_582_561_890_372_8),
        (1.0, 0.841_470_984_807_896_5, 0.540_302_305_868_139_8),
        (2.0, 0.909_297_426_825_681_7, -0.416_146_836_547_142_4),
        (3.0, 0.141_120_008_059_867_2, -0.989_992_496_600_445_4),
        (-1.2, -0.932_039_085_967_226_3, 0.362_357_754_476_673_6),
        (6.0, -0.279_415_498_198_925_86, 0.960_170_286_650_366),
        (10.0, -0.544_021_110_889_369_8, -0.839_071_529_076_452_4),
    ];
    for &(x, s, c) in table {
        close(sin(x), s, &format!("sin({x})"));
        close(cos(x), c, &format!("cos({x})"));
    }
}

#[test]
fn inverse_functions_match_the_reference_table() {
    for &(x, want) in &[
        (0.2, 0.197_395_559_849_880_78),
        (0.5, 0.463_647_609_000_806_15),
        (1.0, core::f64::consts::FRAC_PI_4),
        (2.0, 1.107_148_717_794_090_6),
        (-3.0, -1.249_045_772_398_254_4),
    ] {
        close(atan(x), want, &format!("atan({x})"));
    }
    for &(x, want) in &[
        (0.1, 0.100_167_421_161_559_8),
        (0.5, 0.523_598_775_598_298_8),
        (0.9, 1.119_769_514_998_634_2),
        (-0.7, -0.775_397_496_610_753),
        (1.0, core::f64::consts::FRAC_PI_2),
    ] {
        close(asin(x), want, &format!("asin({x})"));
    }
    close(atan2(1.0, -1.0), 2.356_194_490_192_345, "atan2(1, -1)");
    close(atan2(-1.0, -1.0), -2.356_194_490_192_345, "atan2(-1, -1)");
    close(atan2(1.0, 0.0), core::f64::consts::FRAC_PI_2, "atan2(1, 0)");
    close(
        atan2(-1.0, 0.0),
        -core::f64::consts::FRAC_PI_2,
        "atan2(-1, 0)",
    );
    close(atan2(0.0, 0.0), 0.0, "atan2(0, 0)");
    assert!(atan(f64::NAN).is_nan());
}

/// A seeded linear congruential generator: deterministic, no dependency.
struct Lcg(u64);

impl Lcg {
    fn unit(&mut self) -> f64 {
        self.0 = self.0.wrapping_mul(6_364_136_223_846_793_005).wrapping_add(1_442_695_040_888_963_407);
        (self.0 >> 11) as f64 / (1u64 << 53) as f64
    }

    fn point(&mut self) -> Point {
        let lat = (self.unit() * 2.0 - 1.0) * 850_000_000.0;
        let lon = (self.unit() * 2.0 - 1.0) * 1_800_000_000.0;
        Point::new(lat as i64, lon as i64)
    }
}

#[test]
fn sin_squared_plus_cos_squared_is_one() {
    let mut rng = Lcg(0x5eed);
    for _ in 0..10_000 {
        let x = rng.unit() * 200.0 - 100.0;
        let (s, c) = (sin(x), cos(x));
        assert!((s * s + c * c - 1.0).abs() < 4.0 * MAX_ERROR, "x = {x}");
    }
}

#[test]
fn distance_is_zero_to_itself_symmetric_and_obeys_the_triangle_inequality() {
    let mut rng = Lcg(42);
    for _ in 0..5_000 {
        let (a, b, c) = (rng.point(), rng.point(), rng.point());
        assert!(a.in_range() && b.in_range() && c.in_range());
        assert_eq!(distance_m(&a, &a), 0.0, "{a:?}");
        assert_eq!(distance_m(&a, &b), distance_m(&b, &a), "{a:?} {b:?}");
        let (ab, bc, ac) = (distance_m(&a, &b), distance_m(&b, &c), distance_m(&a, &c));
        assert!(ac <= ab + bc + 1e-6, "{a:?} {b:?} {c:?}");
    }
}

#[test]
fn distance_matches_known_lengths() {
    // One degree of latitude on the mean sphere: 2πR/360 = 111 195.08 m.
    let one_degree = distance_m(&Point::new(0, 0), &Point::new(10_000_000, 0));
    assert!((one_degree - 111_195.08).abs() < 0.01, "{one_degree}");
    // Pole to pole is half the circumference.
    let half = distance_m(&Point::new(-900_000_000, 0), &Point::new(900_000_000, 0));
    assert!(
        (half - core::f64::consts::PI * 6_371_008.8).abs() < 1e-6,
        "{half}"
    );
    // Across the antimeridian the short way: 0.2° of longitude on the equator.
    let across = distance_m(
        &Point::new(0, 1_799_000_000),
        &Point::new(0, -1_799_000_000),
    );
    assert!((across - 22_239.02).abs() < 0.01, "{across}");
    assert_eq!(
        distance_whole_m(&Point::new(0, 0), &Point::new(10_000_000, 0)),
        111_195
    );
    assert!(!Point::new(900_000_001, 0).in_range());
    assert!(!Point::new(0, -1_800_000_001).in_range());
}

#[test]
fn the_constants_are_what_they_say() {
    assert!((METRES_PER_DEGREE - 2.0 * core::f64::consts::PI * EARTH_RADIUS_M / 360.0).abs() < 1e-9);
    assert!(Point::new(LAT_MAX_E7, -LON_MAX_E7).in_range());
    assert!(!Point::new(i64::MIN, 0).in_range(), "the smallest integer has no absolute value");
}

#[test]
fn a_longitude_difference_takes_the_short_way() {
    let d = |a: i64, b: i64| dlon_e7(&Point::new(0, a), &Point::new(0, b));
    assert_eq!(d(0, 0), 0);
    assert_eq!(d(1_799_999_999, -1_799_999_999), 2);
    assert_eq!(d(-1_799_999_999, 1_799_999_999), -2);
    // half the circle is +180° from either side
    assert_eq!(d(0, 1_800_000_000), 1_800_000_000);
    assert_eq!(d(0, -1_800_000_000), 1_800_000_000);
    assert_eq!(d(-1_800_000_000, 1_800_000_000), 0);
}

// --- margins --------------------------------------------------------------------------------

/// A fictional centre near 0.1° N 0.1° E (open sea, no address).
const C: Point = Point::new(1_000_000, 1_000_000);

fn square(half_e7: i64) -> Vec<Point> {
    vec![
        Point::new(C.lat_e7 - half_e7, C.lon_e7 - half_e7),
        Point::new(C.lat_e7 - half_e7, C.lon_e7 + half_e7),
        Point::new(C.lat_e7 + half_e7, C.lon_e7 + half_e7),
        Point::new(C.lat_e7 + half_e7, C.lon_e7 - half_e7),
    ]
}

/// `x` metres east and `y` metres north of the centre.
fn at(x: f64, y: f64) -> Point {
    Frame::at(C).from_xy(x, y)
}

/// The side and the whole-metre margin, with the hysteresis of 15 m the cases use.
fn decide(margin: f64, accuracy_m: u32) -> (Side, i64) {
    (classify(margin, 15, accuracy_m), whole_m(margin))
}

#[test]
fn a_circle_decides_by_great_circle_distance() {
    let m = |y: f64| circle_margin_m(&C, 100, &at(0.0, y));
    assert_eq!(decide(m(50.0), 10), (Side::Inside, 50));
    assert_eq!(decide(m(160.0), 10), (Side::Outside, -60));
    // 20 m from the edge with 10 m accuracy and 15 m hysteresis: within the 25 m band
    assert_eq!(decide(m(80.0), 10).0, Side::Unknown);
    assert_eq!(decide(m(120.0), 10).0, Side::Unknown);
}

#[test]
fn a_radius_and_a_half_width_hold_at_zero_and_at_their_maximum() {
    assert_eq!(circle_margin_m(&C, 0, &C), 0.0);
    assert!(circle_margin_m(&C, 0, &at(0.0, 1.0)) < 0.0);
    let antipode = Point::new(-C.lat_e7, C.lon_e7 - LON_MAX_E7);
    let half_way_round = core::f64::consts::PI * EARTH_RADIUS_M;
    let m = circle_margin_m(&C, u32::MAX, &antipode);
    assert!((m - (f64::from(u32::MAX) - half_way_round)).abs() < 1e-3, "{m}");
    let path = [C, at(500.0, 0.0)];
    assert_eq!(corridor_margin_m(&path, 0, &C), 0.0);
    assert_eq!(corridor_margin_m(&path, u32::MAX, &C), f64::from(u32::MAX));
    // the margin grows by exactly what the width grows by
    let p = at(250.0, 40.0);
    assert!(corridor_margin_m(&path, 41, &p) > corridor_margin_m(&path, 40, &p));
}

#[test]
fn a_hole_is_outside_and_the_ring_around_it_inside() {
    // outline ±0.005° (about 556 m), hole ±0.001° (about 111 m)
    let rings = [square(50_000), square(10_000)];
    let (side, m) = decide(polygon_margin_m(&rings, &C), 5);
    assert_eq!(side, Side::Outside, "the centre is in the hole ({m} m)");
    assert!((-112..=-110).contains(&m), "{m}");
    assert_eq!(decide(polygon_margin_m(&rings, &at(0.0, 333.0)), 5).0, Side::Inside);
    assert_eq!(decide(polygon_margin_m(&rings, &at(0.0, 900.0)), 5).0, Side::Outside);
    assert!(!polygon_contains(&rings, &C) && polygon_contains(&rings[..1], &C));
}

#[test]
fn on_an_edge_or_a_vertex_the_margin_is_zero_up_to_rounding() {
    let rings = [square(50_000), square(10_000)];
    let on = |dlat: i64, dlon: i64| Point::new(C.lat_e7 + dlat, C.lon_e7 + dlon);
    let edges = [on(50_000, 0), on(-50_000, 0), on(0, 50_000), on(0, -50_000), on(10_000, 3), on(-7, -10_000)];
    for p in edges.iter().chain(rings.iter().flatten()) {
        let m = polygon_margin_m(&rings, p);
        assert!(m.abs() < 1e-9, "{p:?}: {m:e}");
        // so any band at all makes it unknown; without one, rounding may pick a side
        assert_eq!(classify(m, 1, 0), Side::Unknown);
        assert_eq!(classify(m, 0, 1), Side::Unknown);
    }
}

#[test]
fn a_ray_counts_a_vertex_once_and_an_edge_along_it_never() {
    let q = (0.0, 0.0);
    // a vertex on the ray: one edge comes from below, the next leaves upwards
    assert!(!ray_crosses(q, (1.0, -1.0), (1.0, 0.0)));
    assert!(ray_crosses(q, (1.0, 0.0), (1.0, 1.0)));
    // a spike that only touches the ray from below counts not at all, from above twice
    assert!(!ray_crosses(q, (1.0, 0.0), (2.0, -1.0)));
    assert!(ray_crosses(q, (2.0, 1.0), (1.0, 0.0)));
    assert!(!ray_crosses(q, (1.0, 0.0), (5.0, 0.0)), "an edge along the ray");
    assert!(!ray_crosses(q, (-1.0, -1.0), (-1.0, 1.0)), "behind the point");
}

#[test]
fn a_closing_point_changes_nothing() {
    let open = [square(50_000), square(10_000)];
    let closed = open.clone().map(|mut r| {
        r.push(r[0]);
        r
    });
    assert_eq!(open_ring(&closed[0]), &open[0][..]);
    let mut rng = Lcg(7);
    for _ in 0..500 {
        let p = at(rng.unit() * 1_500.0 - 750.0, rng.unit() * 1_500.0 - 750.0);
        assert_eq!(polygon_margin_m(&open, &p).to_bits(), polygon_margin_m(&closed, &p).to_bits());
    }
}

#[test]
fn a_segment_whose_ends_coincide_is_a_point() {
    assert_eq!(segment_distance((3.0, 4.0), (0.0, 0.0), (0.0, 0.0)), 5.0);
    assert_eq!(segment_distance((5.0, 3.0), (0.0, 0.0), (10.0, 0.0)), 3.0);
    assert_eq!(segment_distance((-3.0, 4.0), (0.0, 0.0), (10.0, 0.0)), 5.0);
    let p = at(30.0, 40.0);
    let m = corridor_margin_m(&[C, C], 60, &p);
    assert!((m - 10.0).abs() < 0.02, "{m}");
    // a repeated point inside a path adds nothing
    let path = [C, at(400.0, 0.0), at(400.0, 300.0)];
    let repeated = [path[0], path[1], path[1], path[2]];
    assert_eq!(corridor_margin_m(&path, 60, &p), corridor_margin_m(&repeated, 60, &p));
}

#[test]
fn a_shape_without_its_parts_is_infinitely_far() {
    let none: [Vec<Point>; 0] = [];
    for m in [
        polygon_margin_m(&none, &C),
        polygon_margin_m(&[Vec::new()], &C),
        corridor_margin_m(&[], u32::MAX, &C),
        corridor_margin_m(&[C], u32::MAX, &C),
    ] {
        assert_eq!(m, f64::NEG_INFINITY);
        assert_eq!(classify(m, u32::MAX, u32::MAX), Side::Outside);
    }
    assert!(!polygon_contains(&none, &C));
    assert_eq!(bbox_centre(&[]), None);
    // an empty hole is no hole
    assert_eq!(polygon_margin_m(&[square(50_000), Vec::new()], &C), polygon_margin_m(&[square(50_000)], &C));
}

#[test]
fn a_corridor_is_its_half_width_around_the_path() {
    let path = [C, at(2_000.0, 0.0)];
    let m = |x: f64, y: f64| corridor_margin_m(&path, 60, &at(x, y));
    assert_eq!(decide(m(1_000.0, 10.0), 5), (Side::Inside, 50));
    assert_eq!(decide(m(1_000.0, 130.0), 5), (Side::Outside, -70));
    assert_eq!(decide(m(1_000.0, 55.0), 5).0, Side::Unknown);
    // beyond the end of the path the distance is to the end point
    assert_eq!(decide(m(2_100.0, 0.0), 5), (Side::Outside, -40));
}

#[test]
fn a_frame_round_trips_to_the_same_integer_position() {
    let mut rng = Lcg(3);
    for origin in [C, Point::new(700_000_000, -1_200_000_000), Point::new(-450_000_000, 1_700_000_000)] {
        let frame = Frame::at(origin);
        assert_eq!(frame.origin(), origin);
        for _ in 0..1_000 {
            let p = frame.from_xy(rng.unit() * 4_000.0 - 2_000.0, rng.unit() * 4_000.0 - 2_000.0);
            let (x, y) = frame.to_xy(&p);
            assert_eq!(frame.from_xy(x, y), p);
        }
    }
}

#[test]
fn containment_is_invariant_under_ring_rotation_and_reversal() {
    let mut rng = Lcg(11);
    for _ in 0..200 {
        // a random star-shaped ring of 5 to 12 points, 150 to 800 m from the centre
        let n = 5 + (rng.unit() * 8.0) as usize;
        let ring: Vec<Point> = (0..n)
            .map(|k| {
                let a = (k as f64 + rng.unit() * 0.8) * core::f64::consts::TAU / n as f64;
                let r = 150.0 + rng.unit() * 650.0;
                at(r * cos(a), r * sin(a))
            })
            .collect();
        let mut rotated = ring.clone();
        rotated.rotate_left(1 + (rng.unit() * (n - 1) as f64) as usize);
        let mut reversed = ring.clone();
        reversed.reverse();
        for _ in 0..50 {
            let p = at(rng.unit() * 1_800.0 - 900.0, rng.unit() * 1_800.0 - 900.0);
            let [a, b, c] = [&ring, &rotated, &reversed].map(|r| polygon_margin_m(&[r], &p));
            assert!((a - b).abs() < 1e-6 && (a - c).abs() < 1e-6, "{a} {b} {c}");
            if a.abs() > 0.01 {
                assert!((a > 0.0) == (b > 0.0) && (a > 0.0) == (c > 0.0), "{a} {b} {c}");
            }
        }
    }
}

// --- sides ----------------------------------------------------------------------------------

#[test]
fn a_straddling_fix_is_always_unknown() {
    let mut rng = Lcg(29);
    let ring = [square(20_000)];
    let path = [C, at(800.0, 600.0)];
    let mut unknown = 0;
    for _ in 0..3_000 {
        let p = at(rng.unit() * 1_200.0 - 300.0, rng.unit() * 1_200.0 - 300.0);
        let accuracy = (rng.unit() * 60.0) as u32;
        for m in [circle_margin_m(&C, 200, &p), polygon_margin_m(&ring, &p), corridor_margin_m(&path, 50, &p)] {
            let side = classify(m, 15, accuracy);
            if m.abs() <= f64::from(15 + accuracy) {
                assert_eq!(side, Side::Unknown, "margin {m}, accuracy {accuracy}");
                unknown += 1;
            } else {
                assert_eq!(side, if m > 0.0 { Side::Inside } else { Side::Outside });
            }
        }
    }
    assert!(unknown > 100, "the sample reached the band {unknown} times");
}

#[test]
fn hysteresis_and_accuracy_hold_at_zero_and_at_their_maximum() {
    // no band: only the boundary itself is unknown
    assert_eq!(classify(0.0, 0, 0), Side::Unknown);
    assert_eq!(classify(f64::MIN_POSITIVE, 0, 0), Side::Inside);
    assert_eq!(classify(-f64::MIN_POSITIVE, 0, 0), Side::Outside);
    // the two add, in either order, without overflow
    let most = 2.0 * f64::from(u32::MAX);
    assert_eq!(classify(most, u32::MAX, u32::MAX), Side::Unknown);
    assert_eq!(classify(most + 1.0, u32::MAX, u32::MAX), Side::Inside);
    assert_eq!(classify(-most - 1.0, u32::MAX, u32::MAX), Side::Outside);
    for (h, a) in [(25, 0), (0, 25), (15, 10)] {
        assert_eq!([25.0, 25.1, -25.0, -25.1].map(|m| classify(m, h, a)), [
            Side::Unknown,
            Side::Inside,
            Side::Unknown,
            Side::Outside
        ]);
    }
    assert_eq!(classify(f64::NAN, 0, 0), Side::Unknown);
}

#[test]
fn whole_metres_round_half_away_from_zero_and_saturate() {
    assert_eq!([2.5, -2.5, -0.4].map(whole_m), [3, -3, 0]);
    assert_eq!(whole_m(f64::NEG_INFINITY), i64::MIN);
    assert_eq!(whole_m(f64::INFINITY), i64::MAX);
    assert_eq!(whole_m(f64::NAN), 0);
}

// --- the domain -----------------------------------------------------------------------------

#[test]
fn a_shape_at_a_pole_or_across_the_antimeridian_is_refused() {
    use DomainError::*;
    let p = Point::new;
    assert_eq!(check_circle(&C, 0), Ok(()));
    assert_eq!(check_circle(&C, 5_000), Ok(()));
    assert_eq!(check_circle(&p(LAT_MAX_E7 + 1, 0), 1), Err(OutOfRange));
    assert_eq!(check_circle(&p(LAT_MAX_E7, 0), 0), Err(Pole));
    assert_eq!(check_circle(&p(899_999_000, 0), 100), Err(Pole));
    assert_eq!(check_circle(&p(0, LON_MAX_E7), 0), Ok(()), "a point on the antimeridian does not span it");
    assert_eq!(check_circle(&p(0, 1_799_999_000), 100), Err(Antimeridian));
    assert_eq!(check_circle(&C, u32::MAX), Err(Pole));

    let ring = square(50_000);
    assert_eq!(check_polygon(&[&ring[..], &square(10_000)]), Ok(()));
    assert_eq!(check_polygon::<Vec<Point>>(&[]), Err(Degenerate));
    assert_eq!(check_polygon(&[Vec::new()]), Err(Degenerate));
    assert_eq!(check_polygon(&[vec![C, C, C]]), Err(Degenerate));
    assert_eq!(check_polygon(&[vec![C, at(10.0, 0.0), C]]), Err(Degenerate), "two points and a closing one");
    assert_eq!(check_polygon(&[ring.clone(), vec![C, at(10.0, 0.0)]]), Err(Degenerate), "a hole counts too");
    assert_eq!(check_polygon(&[vec![p(0, 0), p(0, 10), p(LAT_MAX_E7, 5)]]), Err(Pole));
    assert_eq!(check_polygon(&[vec![p(0, 0), p(0, 10), p(5, LON_MAX_E7 + 1)]]), Err(OutOfRange));
    let across = vec![p(0, 1_799_000_000), p(0, -1_799_000_000), p(10_000_000, -1_799_000_000)];
    assert_eq!(check_polygon(&[across]), Err(Antimeridian));

    let path = [C, at(500.0, 0.0)];
    assert_eq!(check_corridor(&path, 0), Ok(()));
    assert_eq!(check_corridor(&path, 60), Ok(()));
    assert_eq!(check_corridor(&[], 60), Err(Degenerate));
    assert_eq!(check_corridor(&[C, C], 60), Err(Degenerate));
    assert_eq!(check_corridor(&[C, p(LAT_MAX_E7 + 1, 0)], 60), Err(OutOfRange));
    assert_eq!(check_corridor(&[C, p(LAT_MAX_E7, 0)], 0), Err(Pole));
    assert_eq!(check_corridor(&[p(0, 1_799_000_000), p(0, 1_799_999_000)], 100), Err(Antimeridian));
    assert_eq!(check_corridor(&path, u32::MAX), Err(Pole));
    for e in [OutOfRange, Degenerate, Pole, Antimeridian] {
        assert!(!e.to_string().is_empty());
    }
}
