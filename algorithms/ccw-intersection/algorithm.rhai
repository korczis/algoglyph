//! # Orientation and segment intersection
//!
//! Whether three points turn left, and from that, which pairs of segments share a point: every
//! pair is tested with four orientation tests, each the sign of one cross product, with no slope
//! and no division.
//!
//! A segment is `[x1, y1, x2, y2]` on integer coordinates, where every test is exact. Two segments
//! cross when the endpoints of each lie strictly on opposite sides of the other's line; when a
//! test is zero, they touch exactly when that endpoint lies within the other segment's bounding
//! box. `pairs` lists the intersecting pairs `[i, j]`, i < j, in the order they are tested;
//! `pairs_tested` is n(n − 1)/2 and `orientation_tests` four per pair, 2n(n − 1).

fn example() {
    #{
        segments: [
            [0, 0, 4, 4], [0, 4, 4, 0], [4, 4, 6, 2], [2, 2, 3, 3], [5, 5, 7, 7], [1, -1, 1, 5],
        ],
    }
}

fn meta() {
    #{
        entry: "ccw-intersection",
        params: #{
            segments: #{
                max_items: 300,
                help: "segments [x1, y1, x2, y2] on integers of at most 100 000 000 in size",
            },
        },
        views: [#{ kind: "readouts", keys: ["count", "pairs_tested", "orientation_tests"] }],
    }
}

/// (b − a) × (c − a): positive when a, b, c turn counter-clockwise, zero when collinear.
fn orient(ax, ay, bx, by, cx, cy) {
    (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
}

fn sgn(v) {
    if v > 0 { 1 } else if v < 0 { -1 } else { 0 }
}

/// Whether (px, py) lies in the bounding box of the segment s.
fn within(px, py, s) {
    let lo_x = if s[0] < s[2] { s[0] } else { s[2] };
    let hi_x = if s[0] < s[2] { s[2] } else { s[0] };
    let lo_y = if s[1] < s[3] { s[1] } else { s[3] };
    let hi_y = if s[1] < s[3] { s[3] } else { s[1] };
    lo_x <= px && px <= hi_x && lo_y <= py && py <= hi_y
}

fn segments_of(input) {
    let segs = input.segments;
    if segs.len() < 2 {
        throw "at least two segments";
    }
    for s in segs {
        if type_of(s) != "array" || s.len() != 4 {
            throw "a segment is [x1, y1, x2, y2]";
        }
        for v in s {
            if type_of(v) != "i64" || v > 100_000_000 || v < -100_000_000 {
                throw "a coordinate is an integer of at most 100 000 000 in size";
            }
        }
        if s[0] == s[2] && s[1] == s[3] {
            throw "a segment has two distinct endpoints";
        }
    }
    segs
}

fn run(input) {
    let segs = segments_of(input);
    let n = segs.len();
    let pairs = [];
    let tests = 0;
    let tested = 0;
    for i in 0..n {
        let s = segs[i];
        for j in (i + 1)..n {
            let t = segs[j];
            tested += 1;
            let o1 = sgn(orient(s[0], s[1], s[2], s[3], t[0], t[1]));
            let o2 = sgn(orient(s[0], s[1], s[2], s[3], t[2], t[3]));
            let o3 = sgn(orient(t[0], t[1], t[2], t[3], s[0], s[1]));
            let o4 = sgn(orient(t[0], t[1], t[2], t[3], s[2], s[3]));
            tests += 4;
            let hit = (o1 * o2 < 0 && o3 * o4 < 0)
                || (o1 == 0 && within(t[0], t[1], s))
                || (o2 == 0 && within(t[2], t[3], s))
                || (o3 == 0 && within(s[0], s[1], t))
                || (o4 == 0 && within(s[2], s[3], t));
            if hit {
                pairs.push([i, j]);
            }
        }
    }
    #{ pairs: pairs, count: pairs.len(), pairs_tested: tested, orientation_tests: tests }
}

// Independent of `run`: each pair is decided by solving for the meeting point. With r = b − a and
// s = d − c, the lines meet at a + t·r = c + u·s; when r × s ≠ 0, t = ((c − a) × s) / (r × s) and
// u = ((c − a) × r) / (r × s), and the segments meet exactly when both lie in [0, 1], compared
// as exact integer fractions. When r × s = 0 they are parallel: they meet only on one line
// ((c − a) × r = 0) and when the projections onto r of c and d reach [0, r · r]. The listed pairs
// must be exactly the meeting ones, in order, and the counts the closed forms.
fn check(input, output) {
    let segs = input.segments;
    let n = segs.len();
    if output.pairs_tested != n * (n - 1) / 2 || output.orientation_tests != 2 * n * (n - 1) {
        return false;
    }
    let want = [];
    for i in 0..n {
        for j in (i + 1)..n {
            if meets(segs[i], segs[j]) {
                want.push([i, j]);
            }
        }
    }
    if want.len() != output.pairs.len() || output.count != want.len() {
        return false;
    }
    for k in 0..want.len() {
        let p = output.pairs[k];
        if p.len() != 2 || p[0] != want[k][0] || p[1] != want[k][1] {
            return false;
        }
    }
    true
}

/// Whether 0 ≤ num / den ≤ 1, for den ≠ 0, without dividing.
fn unit_fraction(num, den) {
    if den > 0 { 0 <= num && num <= den } else { den <= num && num <= 0 }
}

fn meets(s, t) {
    let rx = s[2] - s[0];
    let ry = s[3] - s[1];
    let sx = t[2] - t[0];
    let sy = t[3] - t[1];
    let qx = t[0] - s[0];
    let qy = t[1] - s[1];
    let den = rx * sy - ry * sx;
    if den != 0 {
        let tn = qx * sy - qy * sx;
        let un = qx * ry - qy * rx;
        return unit_fraction(tn, den) && unit_fraction(un, den);
    }
    if qx * ry - qy * rx != 0 {
        return false;
    }
    let rr = rx * rx + ry * ry;
    let p0 = qx * rx + qy * ry;
    let p1 = (t[2] - s[0]) * rx + (t[3] - s[1]) * ry;
    let lo = if p0 < p1 { p0 } else { p1 };
    let hi = if p0 < p1 { p1 } else { p0 };
    hi >= 0 && lo <= rr
}
