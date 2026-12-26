//! # Graham scan
//!
//! The convex hull of a set of points: sort them by angle around the lowest point, then walk them
//! with a stack, popping every point that would make a right turn or no turn at all.
//!
//! The anchor is the lowest point, the leftmost of those. Every other point lies at an angle in
//! [0, π) from it, so one orientation test orders two of them exactly, nearer first on a common
//! ray. The scan pushes each point in that order and pops the top while the last three do not
//! turn strictly left, so the stack is a convex chain at every step and keeps only corners.
//! `hull` lists the corners counter-clockwise from the anchor, `indices` their input positions.
//! Each point is pushed once and popped at most once: `pops` is n − h for h corners, and
//! `scan_tests`, the scan's orientation tests without the sort's, at most 2(n − 2). The points
//! are distinct integers `[x, y]`. `steps` has one row per point in angular order: how many points
//! it popped and how many the stack then holds.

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
        entry: "graham-scan",
        params: #{
            points: #{
                max_items: 1000,
                help: "distinct points [x, y], integers of at most 100 000 000 in size",
            },
        },
        views: [
            #{ kind: "readouts", keys: ["vertices", "pops", "scan_tests"] },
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

/// Whether point index x comes before y in angular order around o, nearer first on a ray.
fn before(pts, o, x, y) {
    let t = orient(pts[o], pts[x], pts[y]);
    if t != 0 {
        return t > 0;
    }
    dist2(pts[o], pts[x]) < dist2(pts[o], pts[y])
}

/// The indices other than o, in angular order around it, by a stable merge sort.
fn angular_order(pts, o) {
    let idx = [];
    for i in 0..pts.len() {
        if i != o {
            idx.push(i);
        }
    }
    let width = 1;
    let n = idx.len();
    while width < n {
        let merged = [];
        let lo = 0;
        while lo < n {
            let mid = if lo + width < n { lo + width } else { n };
            let hi = if lo + 2 * width < n { lo + 2 * width } else { n };
            let i = lo;
            let j = mid;
            while i < mid || j < hi {
                if j >= hi || (i < mid && !before(pts, o, idx[j], idx[i])) {
                    merged.push(idx[i]);
                    i += 1;
                } else {
                    merged.push(idx[j]);
                    j += 1;
                }
            }
            lo = hi;
        }
        idx = merged;
        width *= 2;
    }
    idx
}

fn run(input) {
    let pts = points_of(input);
    let o = 0;
    for i in 1..pts.len() {
        if pts[i][1] < pts[o][1] || (pts[i][1] == pts[o][1] && pts[i][0] < pts[o][0]) {
            o = i;
        }
    }
    let st = [o];
    let pops = 0;
    let tests = 0;
    let steps = [];
    for p in angular_order(pts, o) {
        let earlier = pops;
        while st.len() >= 2 {
            tests += 1;
            if orient(pts[st[st.len() - 2]], pts[st[st.len() - 1]], pts[p]) > 0 {
                break;
            }
            st.pop();
            pops += 1;
        }
        st.push(p);
        steps.push(#{ point: p, x: pts[p][0], y: pts[p][1], popped: pops - earlier, depth: st.len() });
    }
    let hull = [];
    for i in st {
        hull.push(pts[i]);
    }
    #{ hull: hull, indices: st, vertices: st.len(), pops: pops, scan_tests: tests, steps: steps }
}

// Judged first with no sort and no stack: the corners are distinct input points,
// starting at the lowest; every input point lies on or left of every hull edge, so the hull holds
// them all; and every corner is a strict left turn, so each is a true corner and the polygon is
// convex and counter-clockwise. A hull of two corners is allowed only when every point lies on
// the segment between them. Each point was pushed once, so the pops are n − h, and the scan's
// tests stay within 2(n − 2). Only then is the scan replayed against its steps.
fn check(input, output) {
    let pts = input.points;
    let n = pts.len();
    let idx = output.indices;
    let h = idx.len();
    if h < 2 || output.hull.len() != h || output.vertices != h || output.pops != n - h {
        return false;
    }
    if output.scan_tests > 2 * (n - 2) {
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
    // the scan, told again: the points in angular order, each popping exactly what makes no left turn
    if output.steps.len() != n - 1 {
        return false;
    }
    let st = [low];
    let tests = 0;
    for k in 0..n - 1 {
        let s = output.steps[k];
        let p = s.point;
        if p < 0 || p >= n || p == low || (k > 0 && !before(pts, low, output.steps[k - 1].point, p)) {
            return false;
        }
        let popped = 0;
        while st.len() >= 2 && orient(pts[st[st.len() - 2]], pts[st[st.len() - 1]], pts[p]) <= 0 {
            st.pop();
            popped += 1;
        }
        tests += popped + if st.len() >= 2 { 1 } else { 0 };
        st.push(p);
        if s != #{ point: p, x: pts[p][0], y: pts[p][1], popped: popped, depth: st.len() } {
            return false;
        }
    }
    st == idx && tests == output.scan_tests
}
