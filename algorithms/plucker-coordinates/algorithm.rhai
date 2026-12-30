//! # Plücker line coordinates
//!
//! Six numbers for a line in space, and from them how two lines pass each other: one sum of six
//! products, the side product, with no intersection computed and no division.
//!
//! A line is `[x1, y1, z1, x2, y2, z2]`, directed from its first point a to its second point b, on
//! integer coordinates of at most 50 000 in size. Its coordinates are the direction b − a and the
//! moment a × b. The side product of two lines is the direction of each times the moment of the
//! other. It is positive when the second line passes counterclockwise around the first, seen with
//! the first pointing at the viewer, and negative when it passes clockwise. It is zero exactly when
//! the lines share a plane: they `meet` in one point, are `parallel`, or are the `same` line, and
//! which of the three is read from the same six numbers. Every number stays below 2^53, so nothing
//! is rounded here or in a program that reads the answer as doubles.

fn example() {
    #{
        lines: [
            [0, 0, -5, 0, 0, 5], [2, -3, 0, 2, 3, 1], [-2, -3, 1, -2, 3, 0], [-4, 0, 0, 4, 0, 0],
            [3, 1, 0, 3, 1, 7], [0, 0, 9, 0, 0, 2],
        ],
    }
}

fn meta() {
    #{
        entry: "plucker-coordinates",
        params: #{
            lines: #{
                max_items: 60,
                help: "lines [x1, y1, z1, x2, y2, z2] through two points on integers of at most 50 000 in size",
            },
        },
    }
}

fn lines_of(input) {
    let lines = input.lines;
    if lines.len() < 2 {
        throw "at least two lines";
    }
    for l in lines {
        if type_of(l) != "array" || l.len() != 6 {
            throw "a line is [x1, y1, z1, x2, y2, z2]";
        }
        for v in l {
            if type_of(v) != "i64" || v > 50_000 || v < -50_000 {
                throw "a coordinate is an integer of at most 50 000 in size";
            }
        }
        if l[0] == l[3] && l[1] == l[4] && l[2] == l[5] {
            throw "a line needs two distinct points";
        }
    }
    lines
}

/// The direction b − a, then the moment a × b.
fn coordinates(l) {
    [
        l[3] - l[0], l[4] - l[1], l[5] - l[2],
        l[1] * l[5] - l[2] * l[4], l[2] * l[3] - l[0] * l[5], l[0] * l[4] - l[1] * l[3],
    ]
}

/// The direction of each line times the moment of the other.
fn side_product(p, q) {
    p[0] * q[3] + p[1] * q[4] + p[2] * q[5] + q[0] * p[3] + q[1] * p[4] + q[2] * p[5]
}

/// Whether three coordinates of p and q, from the given place on, are in the ratio of their
/// coordinates k. All six products are taken, whatever the first ones say.
fn proportional(p, q, k, from) {
    let apart = 0;
    for t in from..(from + 3) {
        if p[t] * q[k] != q[t] * p[k] {
            apart += 1;
        }
    }
    apart == 0
}

fn run(input) {
    let coords = lines_of(input).map(|l| coordinates(l));
    let n = coords.len();
    let multiplications = 6 * n;
    let coplanar = 0;
    let pairs = [];
    for i in 0..n {
        let p = coords[i];
        // a coordinate of the direction that is not zero: some is, the two points are distinct
        let k = if p[0] != 0 { 0 } else if p[1] != 0 { 1 } else { 2 };
        for j in (i + 1)..n {
            let q = coords[j];
            let side = side_product(p, q);
            multiplications += 6;
            let relation = if side > 0 { "counterclockwise" } else { "clockwise" };
            if side == 0 {
                coplanar += 1;
                multiplications += 6;
                relation = "meet";
                if proportional(p, q, k, 0) {
                    multiplications += 6;
                    let one = proportional(p, q, k, 3);
                    relation = if one { "same" } else { "parallel" };
                }
            }
            pairs.push(#{ i: i, j: j, side: side, relation: relation });
        }
    }
    #{
        coordinates: coords,
        pairs: pairs,
        side_products: pairs.len(),
        passing: pairs.len() - coplanar,
        coplanar: coplanar,
        multiplications: multiplications,
    }
}

/// u × v.
fn cross(u, v) {
    [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
}

fn minus(p, q) {
    [p[0] - q[0], p[1] - q[1], p[2] - q[2]]
}

// Independent of `run`: from the points, never from the six numbers. A line's moment is taken at
// its other point, b × (b − a), which is the same for every point of the line. The side product of
// the lines ab and cd is six times the signed volume of the tetrahedron abcd, (b − a) · ((c − a) ×
// (d − a)). A flat tetrahedron leaves three cases: the directions are not parallel and the lines
// meet; they are, and c is on the line ab or it is not.
fn check(input, output) {
    let zero = [0, 0, 0];
    let coords = [];
    let pairs = [];
    let flat = 0;
    let aligned = 0;
    let n = input.lines.len();
    for i in 0..n {
        let l = input.lines[i];
        let a = l.extract(0, 3);
        let b = l.extract(3, 3);
        let u = minus(b, a);
        coords.push(u + cross(b, u));
        for j in (i + 1)..n {
            let m = input.lines[j];
            let c = minus(m.extract(0, 3), a);
            let d = minus(m.extract(3, 3), a);
            let w = cross(c, d);
            let volume = u[0] * w[0] + u[1] * w[1] + u[2] * w[2];
            let relation = if volume > 0 { "counterclockwise" } else { "clockwise" };
            if volume == 0 {
                flat += 1;
                let parallel = cross(u, minus(d, c)) == zero;
                if parallel {
                    aligned += 1;
                }
                let on = cross(u, c) == zero;
                relation = if !parallel { "meet" } else if on { "same" } else { "parallel" };
            }
            pairs.push(#{ i: i, j: j, side: volume, relation: relation });
        }
    }
    let tested = n * (n - 1) / 2;
    output == #{
        coordinates: coords,
        pairs: pairs,
        side_products: tested,
        passing: tested - flat,
        coplanar: flat,
        multiplications: 6 * n + 6 * tested + 6 * flat + 6 * aligned,
    }
}
