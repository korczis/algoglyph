//! # Simple closed path
//!
//! Join a set of points into a polygon that never crosses itself: sort them by angle around the
//! lowest point and connect them in that order.
//!
//! The anchor is the lowest point, the leftmost of those. Every other point lies at an angle in
//! [0, π) from it, so one orientation test orders two of them, nearer first on a common ray. On
//! the last ray the points are taken farther first, or the closing edge back to the anchor would
//! run over them. `path` is the polygon, starting at the anchor, and `order` the input index of
//! each of its vertices. `steps` has one row per vertex with the number of its ray, counted from 1
//! by angle; the anchor has 0. The points are distinct integers `[x, y]`, not all on one line.

fn example() {
    #{
        points: [[6, 3], [1, 1], [3, 4], [7, 0], [3, 0], [-1, 2], [3, 2], [5, 0], [1, 3]],
    }
}

fn meta() {
    #{
        entry: "simple-closed-path",
        params: #{
            points: #{
                max_items: 400,
                help: "distinct points [x, y], integers of at most 100 000 000 in size",
            },
        },
        views: [#{ kind: "readouts", keys: ["vertices", "anchor"] }, #{ kind: "points", key: "path" }],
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

/// The lowest point, the leftmost of those.
fn anchor_of(pts) {
    let a = 0;
    for i in 1..pts.len() {
        if pts[i][1] < pts[a][1] || (pts[i][1] == pts[a][1] && pts[i][0] < pts[a][0]) {
            a = i;
        }
    }
    a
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
    let o = anchor_of(pts);
    let order = angular_order(pts, o);
    let last = order[order.len() - 1];
    let k = order.len() - 1;
    while k > 0 && orient(pts[o], pts[last], pts[order[k - 1]]) == 0 {
        k -= 1;
    }
    if k == 0 {
        throw "the points all lie on one line: no polygon joins them";
    }
    let idx = [o];
    for i in 0..k {
        idx.push(order[i]);
    }
    let i = order.len() - 1;
    while i >= k {
        idx.push(order[i]);
        i -= 1;
    }
    let path = [];
    let steps = [];
    let ray = 0;
    for i in 0..idx.len() {
        let v = idx[i];
        path.push(pts[v]);
        if i == 1 || (i > 1 && orient(pts[o], pts[idx[i - 1]], pts[v]) != 0) {
            ray += 1;
        }
        steps.push(#{ vertex: v, x: pts[v][0], y: pts[v][1], ray: ray });
    }
    #{ path: path, order: idx, vertices: idx.len(), anchor: o, steps: steps }
}

// Independent of `run`, with no sort: the path visits every input point once, and the closed
// path is simple, checked edge by edge. Two edges that are not neighbours share no point, decided
// by solving for the meeting point in exact integer fractions; two neighbours share only their
// common vertex, so they make a real turn there, or go straight on. That is the claim itself (a
// polygon that does not cross itself), whatever order made it. The anchor is where the path starts,
// and no point is lower, or as low and further left. Last, no vertex turns back around the anchor,
// and a new ray in `steps` starts exactly where the angle grows.
fn check(input, output) {
    let pts = input.points;
    let n = pts.len();
    let idx = output.order;
    if idx.len() != n || output.path.len() != n || output.vertices != n {
        return false;
    }
    let used = [];
    used.pad(n, false);
    for k in 0..n {
        let v = idx[k];
        if v < 0 || v >= n || used[v] {
            return false;
        }
        used[v] = true;
        if output.path[k][0] != pts[v][0] || output.path[k][1] != pts[v][1] {
            return false;
        }
    }
    if output.anchor != idx[0] {
        return false;
    }
    let low = pts[idx[0]];
    for p in pts {
        if p[1] < low[1] || (p[1] == low[1] && p[0] < low[0]) {
            return false;
        }
    }
    for i in 0..n {
        let a = pts[idx[i]];
        let b = pts[idx[(i + 1) % n]];
        let c = pts[idx[(i + 2) % n]];
        let t = orient(a, b, c);
        let ahead = (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]);
        if t == 0 && ahead <= 0 {
            return false;
        }
        for j in (i + 2)..n {
            if (j + 1) % n == i {
                continue;
            }
            if meets(a, b, pts[idx[j]], pts[idx[(j + 1) % n]]) {
                return false;
            }
        }
    }
    let told = [];
    let ray = 0;
    for k in 0..n {
        let turn = if k > 1 { orient(low, pts[idx[k - 1]], pts[idx[k]]) } else { k };
        if turn < 0 {
            return false;
        }
        if turn > 0 {
            ray += 1;
        }
        told.push(#{ vertex: idx[k], x: pts[idx[k]][0], y: pts[idx[k]][1], ray: ray });
    }
    output.steps == told
}

fn unit_fraction(num, den) {
    if den > 0 { 0 <= num && num <= den } else { den <= num && num <= 0 }
}

/// Whether the segments ab and cd share a point.
fn meets(a, b, c, d) {
    let rx = b[0] - a[0];
    let ry = b[1] - a[1];
    let sx = d[0] - c[0];
    let sy = d[1] - c[1];
    let qx = c[0] - a[0];
    let qy = c[1] - a[1];
    let den = rx * sy - ry * sx;
    if den != 0 {
        return unit_fraction(qx * sy - qy * sx, den) && unit_fraction(qx * ry - qy * rx, den);
    }
    if qx * ry - qy * rx != 0 {
        return false;
    }
    let rr = rx * rx + ry * ry;
    let p0 = qx * rx + qy * ry;
    let p1 = (d[0] - a[0]) * rx + (d[1] - a[1]) * ry;
    let lo = if p0 < p1 { p0 } else { p1 };
    let hi = if p0 < p1 { p1 } else { p0 };
    hi >= 0 && lo <= rr
}
