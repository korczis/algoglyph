//! # Gift wrapping
//!
//! The convex hull of a set of points by walking around it (Jarvis's march): from the lowest
//! point, each step takes as the next corner the point that has every other point on its left.
//!
//! Each step scans every point and keeps a candidate, replacing it with any point strictly to its
//! right, or on its line and farther away: one orientation test per point, no angles and no
//! division. Among candidates on one line the farthest wins, so a point in the middle of a hull
//! edge is never taken as a corner. `hull` lists the corners counter-clockwise from the lowest
//! point (the leftmost of the lowest), `indices` their input positions. Every step tests every
//! point but its corner and its first candidate, so `orientation_tests` is h(n − 2) for h corners.
//! The points are distinct integers `[x, y]`. `steps` has one row per edge of the hull: the corner,
//! where it lies and the corner the march goes on to.

fn example() {
    #{
        points: [
            [3, 1], [0, 0], [4, 0], [8, 0], [10, 4], [8, 4], [8, 8], [4, 8], [0, 8], [0, 4],
            [4, 4], [2, 6], [6, 2],
        ],
    }
}

fn meta() {
    #{
        entry: "gift-wrapping",
        params: #{
            points: #{
                max_items: 1000,
                help: "distinct points [x, y], integers of at most 100 000 000 in size",
            },
        },
        views: [
            #{ kind: "readouts", keys: ["vertices", "orientation_tests"] },
            #{ kind: "points", key: "hull" },
        ],
    }
}

fn orient(a, b, c) {
    (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
}

fn dist2(a, b) {
    (a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1])
}

fn points_of(input) {
    let pts = input.points;
    if pts.len() < 3 {
        throw "at least three points";
    }
    let seen = #{};
    for p in pts {
        if type_of(p) != "array" || p.len() != 2 {
            throw "a point is [x, y]";
        }
        for v in p {
            if type_of(v) != "i64" || v > 100_000_000 || v < -100_000_000 {
                throw "a coordinate is an integer of at most 100 000 000 in size";
            }
        }
        let key = `${p[0]},${p[1]}`;
        if key in seen {
            throw "the points are distinct";
        }
        seen[key] = true;
    }
    pts
}

fn run(input) {
    let pts = points_of(input);
    let n = pts.len();
    let start = 0;
    for i in 1..n {
        if pts[i][1] < pts[start][1] || (pts[i][1] == pts[start][1] && pts[i][0] < pts[start][0]) {
            start = i;
        }
    }
    let indices = [];
    let tests = 0;
    let p = start;
    loop {
        indices.push(p);
        let q = if p == 0 { 1 } else { 0 };
        for r in 0..n {
            if r == p || r == q {
                continue;
            }
            let o = orient(pts[p], pts[q], pts[r]);
            tests += 1;
            if o < 0 || (o == 0 && dist2(pts[p], pts[r]) > dist2(pts[p], pts[q])) {
                q = r;
            }
        }
        p = q;
        if p == start {
            break;
        }
        if indices.len() > n {
            throw "gift wrapping did not close";
        }
    }
    let hull = [];
    let steps = [];
    for k in 0..indices.len() {
        let c = pts[indices[k]];
        hull.push(c);
        steps.push(#{ corner: indices[k], x: c[0], y: c[1], next: indices[(k + 1) % indices.len()] });
    }
    #{ hull: hull, indices: indices, vertices: indices.len(), orientation_tests: tests, steps: steps }
}

// Independent of `run`, with no march: the corners are distinct input points, starting at the
// lowest; every input point lies on or left of every hull edge, so the hull holds them all; and
// every corner is a strict left turn, so each is a true corner and the polygon is convex and
// counter-clockwise. A hull of two corners is allowed only when every point lies on the segment
// between them. The count of tests is the closed form h(n − 2).
fn check(input, output) {
    let pts = input.points;
    let n = pts.len();
    let idx = output.indices;
    let h = idx.len();
    if h < 2 || output.hull.len() != h || output.vertices != h || output.orientation_tests != h * (n - 2) {
        return false;
    }
    let low = 0;
    for i in 1..n {
        if pts[i][1] < pts[low][1] || (pts[i][1] == pts[low][1] && pts[i][0] < pts[low][0]) {
            low = i;
        }
    }
    if idx[0] != low {
        return false;
    }
    let used = [];
    used.pad(n, false);
    for k in 0..h {
        let v = idx[k];
        if v < 0 || v >= n || used[v] {
            return false;
        }
        used[v] = true;
        if output.hull[k][0] != pts[v][0] || output.hull[k][1] != pts[v][1] {
            return false;
        }
    }
    for k in 0..h {
        let a = pts[idx[k]];
        let b = pts[idx[(k + 1) % h]];
        if h >= 3 && orient(a, b, pts[idx[(k + 2) % h]]) <= 0 {
            return false;
        }
        for c in pts {
            if orient(a, b, c) < 0 {
                return false;
            }
            if h == 2 {
                let lo_x = if a[0] < b[0] { a[0] } else { b[0] };
                let hi_x = if a[0] < b[0] { b[0] } else { a[0] };
                let lo_y = if a[1] < b[1] { a[1] } else { b[1] };
                let hi_y = if a[1] < b[1] { b[1] } else { a[1] };
                if c[0] < lo_x || c[0] > hi_x || c[1] < lo_y || c[1] > hi_y {
                    return false;
                }
            }
        }
    }
    // the edges as told are those just judged
    let told = [];
    for k in 0..h {
        told.push(#{ corner: idx[k], x: pts[idx[k]][0], y: pts[idx[k]][1], next: idx[(k + 1) % h] });
    }
    output.steps == told
}
