//! Which segments share a point, exactly, on integer coordinates.
//!
//! The kernel of the package `algorithms/ccw-intersection`: the same four orientation tests per
//! pair, the same box on a zero test and the same order of pairs as its `algorithm.rhai`, so the
//! package's oracle, cases and Lean model speak for both. The cross products are taken in 128
//! bits, so a coordinate may be as large as [`MAX_COORDINATE`] and no answer is ever rounded. No
//! dependency and no export. Meant for Grand Finale (github.com/korczis/grand-finale, same author,
//! MIT), which asks whether the outline of a safety area crosses itself.

/// The largest coordinate, in size: differences then stay below 2^62 and a cross product, the
/// difference of two products of them, below 2^125.
pub const MAX_COORDINATE: i64 = 1 << 61;

/// `[x1, y1, x2, y2]`, as the package writes a segment.
pub type Segment = [i64; 4];

/// What [`meeting_pairs`] refuses; `index` counts from 0.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SegmentError {
    /// Both endpoints are the same point.
    Degenerate { index: usize },
    /// A coordinate beyond [`MAX_COORDINATE`].
    TooLarge { index: usize },
}

impl std::fmt::Display for SegmentError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::Degenerate { index } => {
                write!(f, "segment {} has two equal endpoints", index + 1)
            }
            Self::TooLarge { index } => write!(
                f,
                "segment {} has a coordinate beyond {MAX_COORDINATE} in size",
                index + 1
            ),
        }
    }
}

impl std::error::Error for SegmentError {}

/// The sign of (b − a) × (c − a): 1 when a, b, c turn counter-clockwise, 0 when collinear.
fn orient(a: (i64, i64), b: (i64, i64), c: (i64, i64)) -> i128 {
    let d = |p: i64, q: i64| i128::from(p) - i128::from(q);
    (d(b.0, a.0) * d(c.1, a.1) - d(b.1, a.1) * d(c.0, a.0)).signum()
}

/// Whether p lies in the bounding box of the segment s.
fn within(p: (i64, i64), s: &Segment) -> bool {
    s[0].min(s[2]) <= p.0 && p.0 <= s[0].max(s[2]) && s[1].min(s[3]) <= p.1 && p.1 <= s[1].max(s[3])
}

/// Whether two segments share a point; touching and overlapping count. For segments that
/// [`meeting_pairs`] would take.
pub fn meet(s: &Segment, t: &Segment) -> bool {
    let (a, b) = ((s[0], s[1]), (s[2], s[3]));
    let (c, d) = ((t[0], t[1]), (t[2], t[3]));
    let (o1, o2, o3, o4) = (
        orient(a, b, c),
        orient(a, b, d),
        orient(c, d, a),
        orient(c, d, b),
    );
    (o1 * o2 < 0 && o3 * o4 < 0)
        || (o1 == 0 && within(c, s))
        || (o2 == 0 && within(d, s))
        || (o3 == 0 && within(a, t))
        || (o4 == 0 && within(b, t))
}

/// The pairs `(i, j)`, i < j, of segments that share a point, in the order the package tests them.
/// They are found one by one as the iterator is asked, so a caller that needs only the first, or
/// none of a certain kind, stops there and nothing is kept.
pub fn meeting_pairs(
    segments: &[Segment],
) -> Result<impl Iterator<Item = (usize, usize)> + '_, SegmentError> {
    for (index, s) in segments.iter().enumerate() {
        if s.iter()
            .any(|v| v.unsigned_abs() > MAX_COORDINATE.unsigned_abs())
        {
            return Err(SegmentError::TooLarge { index });
        }
        if s[0] == s[2] && s[1] == s[3] {
            return Err(SegmentError::Degenerate { index });
        }
    }
    Ok(segments.iter().enumerate().flat_map(move |(i, s)| {
        segments
            .iter()
            .enumerate()
            .skip(i + 1)
            .filter(move |(_, t)| meet(s, t))
            .map(move |(j, _)| (i, j))
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    type Case = (&'static str, &'static [Segment], &'static [(usize, usize)]);

    /// The reference cases of `algorithms/ccw-intersection/cases.json`, whose oracle is a
    /// separating line in BigInt.
    const CASES: &[Case] = &[
        (
            "reference-request",
            &[
                [0, 0, 4, 4],
                [0, 4, 4, 0],
                [4, 4, 6, 2],
                [2, 2, 3, 3],
                [5, 5, 7, 7],
                [1, -1, 1, 5],
            ],
            &[(0, 1), (0, 2), (0, 3), (0, 5), (1, 3), (1, 5)],
        ),
        ("plain-crossing", &[[0, 0, 2, 2], [0, 2, 2, 0]], &[(0, 1)]),
        (
            "lines-cross-segments-do-not",
            &[[0, 0, 1, 0], [5, -1, 5, 1]],
            &[],
        ),
        ("touch-at-an-end", &[[0, 0, 4, 0], [2, 0, 2, 3]], &[(0, 1)]),
        ("shared-endpoint", &[[0, 0, 3, 0], [3, 0, 3, 3]], &[(0, 1)]),
        (
            "collinear-overlap",
            &[[0, 0, 4, 0], [3, 0, 9, 0]],
            &[(0, 1)],
        ),
        (
            "collinear-one-point",
            &[[0, 0, 4, 0], [4, 0, 9, 0]],
            &[(0, 1)],
        ),
        ("collinear-apart", &[[0, 0, 4, 0], [5, 0, 9, 0]], &[]),
        ("parallel", &[[0, 0, 9, 3], [0, 1, 9, 4]], &[]),
        (
            "same-segment-twice",
            &[[1, 1, 5, 2], [5, 2, 1, 1]],
            &[(0, 1)],
        ),
        (
            "vertical-and-horizontal",
            &[[2, -5, 2, 5], [-5, 0, 5, 0]],
            &[(0, 1)],
        ),
        (
            "miss-by-one-at-the-bound",
            &[
                [-100_000_000, -100_000_000, 100_000_000, 99_999_999],
                [99_999_999, 99_999_999, 100_000_000, 100_000_000],
            ],
            &[],
        ),
        (
            "star-outline",
            &[
                [0, 10, 6, -8],
                [6, -8, -9, 3],
                [-9, 3, 9, 3],
                [9, 3, -6, -8],
                [-6, -8, 0, 10],
            ],
            &[
                (0, 1),
                (0, 2),
                (0, 3),
                (0, 4),
                (1, 2),
                (1, 3),
                (1, 4),
                (2, 3),
                (2, 4),
                (3, 4),
            ],
        ),
        (
            "square-outline",
            &[[0, 0, 4, 0], [4, 0, 4, 4], [4, 4, 0, 4], [0, 4, 0, 0]],
            &[(0, 1), (0, 3), (1, 2), (2, 3)],
        ),
    ];

    /// The definition, by another road: two segments are apart exactly when their shadows on the
    /// normal of one of them, or on their common direction, are apart.
    fn apart(s: &Segment, t: &Segment) -> bool {
        let dir = |q: &Segment| {
            (
                i128::from(q[2]) - i128::from(q[0]),
                i128::from(q[3]) - i128::from(q[1]),
            )
        };
        let ((rx, ry), (ux, uy)) = (dir(s), dir(t));
        [(-ry, rx), (-uy, ux), (rx, ry)].iter().any(|&(x, y)| {
            let at = |px: i64, py: i64| x * i128::from(px) + y * i128::from(py);
            let (p, q) = (at(s[0], s[1]), at(s[2], s[3]));
            let (u, v) = (at(t[0], t[1]), at(t[2], t[3]));
            p.max(q) < u.min(v) || u.max(v) < p.min(q)
        })
    }

    #[test]
    fn the_reference_cases_have_the_packages_pairs() {
        for (id, segments, want) in CASES {
            let pairs: Vec<_> = meeting_pairs(segments).unwrap().collect();
            assert_eq!(&pairs, want, "{id}");
        }
        assert_eq!(meeting_pairs(&[]).unwrap().count(), 0);
        assert_eq!(meeting_pairs(&CASES[0].1[..1]).unwrap().count(), 0);
    }

    #[test]
    fn agrees_with_shadows_on_every_pair_of_a_small_grid() {
        let points: Vec<(i64, i64)> = (0..16).map(|i| (i % 4, i / 4)).collect();
        let all: Vec<Segment> = points
            .iter()
            .flat_map(|a| points.iter().map(move |b| [a.0, a.1, b.0, b.1]))
            .filter(|s| s[0] != s[2] || s[1] != s[3])
            .collect();
        assert_eq!(all.len(), 240);
        let mut met = 0;
        for s in &all {
            for t in &all {
                assert_eq!(meet(s, t), !apart(s, t), "{s:?} {t:?}");
                met += usize::from(meet(s, t));
            }
        }
        assert!(met > 1000 && met < 240 * 240 - 1000, "{met}");
    }

    #[test]
    fn a_miss_by_one_at_the_largest_coordinates_is_still_a_miss() {
        let m = MAX_COORDINATE;
        let long = [-m, -m, m, m - 1];
        assert!(meet(&long, &[-m, m, m, -m]));
        assert!(meet(&long, &[m, m - 1, m, m]));
        assert!(!meet(&long, &[m - 1, m - 1, m, m]));
        assert!(!meet(&[-m, -m, m, -m], &[-m, m, m, m]));
    }

    #[test]
    fn refuses_what_it_cannot_answer_and_says_which() {
        let point = [[0, 0, 1, 1], [3, 3, 3, 3]];
        let e = meeting_pairs(&point).err().unwrap();
        assert_eq!(e, SegmentError::Degenerate { index: 1 });
        assert_eq!(e.to_string(), "segment 2 has two equal endpoints");
        for v in [MAX_COORDINATE + 1, i64::MIN, i64::MAX] {
            let e = meeting_pairs(&[[0, v, 1, 1]]).err().unwrap();
            assert_eq!(e, SegmentError::TooLarge { index: 0 });
            assert!(e
                .to_string()
                .starts_with("segment 1 has a coordinate beyond"));
        }
    }
}
