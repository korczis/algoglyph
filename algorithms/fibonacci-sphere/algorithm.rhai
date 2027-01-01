//! # Fibonacci sphere layout
//!
//! A home on the sphere for every vertex of a graph: points spread evenly by the golden angle, taken
//! by the vertices in breadth-first order, and a measure of what that order is worth.
//!
//! Point i of n lies at height y = 1 − (2i + 1)/n and is turned by i golden angles π(3 − √5) about
//! the axis. The heights are the middles of n bands of equal height, and bands of equal height have
//! equal area (Archimedes); the turn never comes back to a meridian it has used. `placed` lists the
//! vertices in the order of the points, each with the vertex it was met `from` (−1 where a search
//! starts); after a search ends, the next one starts from the smallest vertex left. An edge given
//! twice counts twice.
//!
//! `mean_edge_chord` is the mean straight distance between the ends of the edges; a loop joins a
//! vertex with itself in every order, so it is left out. `mean_pair_chord` is the mean over all
//! pairs of points: what the edges would measure on average if the vertices took the points in a
//! random order. A layout that keeps neighbours together stays below it. The angle is reduced in
//! whole numbers and its cosine and sine summed from their series, with + − · / and the square root
//! only, so every machine gets the same bits; a coordinate is within 5e-16 of the true one for every
//! size allowed here.

fn example() {
    #{
        vertices: 12,
        start: 0,
        edges: [
            [0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [4, 5], [5, 6], [6, 4], [2, 7], [7, 8],
            [9, 10], [10, 11], [11, 9],
        ],
    }
}

fn meta() {
    #{
        entry: "fibonacci-sphere",
        params: #{
            vertices: #{ min: 2, max: 400, help: "how many points; the vertices are 0 to n − 1" },
            start: #{ min: 0, max: 399, help: "the vertex that takes the first point, the highest of all" },
            edges: #{ max_items: 4000, help: "undirected edges [from, to], at least one of them between two different vertices" },
        },
    }
}

fn refuse_bad_graph(input) {
    let n = input.vertices;
    if input.start >= n {
        throw "start is not a vertex";
    }
    for e in input.edges {
        if type_of(e) != "array" || e.len() != 2 {
            throw "an edge is [from, to]";
        }
        for v in e {
            if type_of(v) != "i64" || v < 0 || v >= n {
                throw "an edge joins two of the vertices";
            }
        }
    }
    if input.edges.all(|e| e[0] == e[1]) {
        throw "without an edge between two vertices there is no distance to measure";
    }
}

// The golden angle is the share (3 − √5)/2 of a turn. In units of 2^−43 turn that is this whole
// number and this rest; functions, because a Rhai function sees no global constant.
fn golden() { 3_359_808_566_278 }
fn golden_rest() { -0.3276471860936106 }
fn quarter_turn() { 2_199_023_255_552 }

// [cos, sin] of i golden angles. The quarter turns are taken out in whole numbers, exactly, and what
// is left lies within an eighth of a turn; then the series of sin and cos to the 19th and 20th
// powers, whose next terms are below 1e-19.
fn direction(i) {
    let turned = i * golden();
    let quarters = (turned + quarter_turn() / 2) / quarter_turn();
    let rest = (turned - quarters * quarter_turn()).to_float() + i.to_float() * golden_rest();
    let r = rest * (3.141592653589793 / 4398046511104.0);
    let r2 = r * r;
    let s = r;
    let term = r;
    for m in 1..10 {
        term = -term * r2 / (2 * m * (2 * m + 1)).to_float();
        s += term;
    }
    let c = 1.0;
    term = 1.0;
    for m in 1..11 {
        term = -term * r2 / ((2 * m - 1) * (2 * m)).to_float();
        c += term;
    }
    switch quarters % 4 {
        0 => [c, s],
        1 => [-s, c],
        2 => [-c, -s],
        _ => [s, -c],
    }
}

// Point i of n. The square of the radius, 1 − y², is (2i + 1)(2n − 2i − 1)/n², whole above the line.
fn point(i, n) {
    let d = direction(i);
    let r = ((2 * i + 1) * (2 * n - 2 * i - 1)).to_float().sqrt() / n.to_float();
    [r * d[0], (n - 1 - 2 * i).to_float() / n.to_float(), r * d[1]]
}

fn run(input) {
    refuse_bad_graph(input);
    let n = input.vertices;
    let beside = [];
    beside.pad(n, []);
    for e in input.edges {
        beside[e[0]].push(e[1]);
        if e[0] != e[1] {
            beside[e[1]].push(e[0]);
        }
    }

    // breadth first: a vertex takes the next place when it is met, and is asked for its edges later
    let slot = [];
    slot.pad(n, -1);
    let queue = [];
    let from = [];
    let searches = 0;
    let edges_examined = 0;
    let taken = 0;
    for root in -1..n {
        let first = if root < 0 { input.start } else { root };
        if slot[first] >= 0 {
            continue;
        }
        searches += 1;
        slot[first] = queue.len();
        queue.push(first);
        from.push(-1);
        while taken < queue.len() {
            let u = queue[taken];
            taken += 1;
            for v in beside[u] {
                edges_examined += 1;
                if slot[v] < 0 {
                    slot[v] = queue.len();
                    queue.push(v);
                    from.push(u);
                }
            }
        }
    }

    let placed = [];
    let xs = [];
    let ys = [];
    let zs = [];
    for i in 0..n {
        let p = point(i, n);
        xs.push(p[0]);
        ys.push(p[1]);
        zs.push(p[2]);
        placed.push(#{ vertex: queue[i], from: from[i], x: p[0], y: p[1], z: p[2] });
    }

    let edge_sum = 0.0;
    let joined = 0;
    for e in input.edges {
        if e[0] == e[1] {
            continue;
        }
        joined += 1;
        let i = slot[e[0]];
        let j = slot[e[1]];
        let dx = xs[i] - xs[j];
        let dy = ys[i] - ys[j];
        let dz = zs[i] - zs[j];
        edge_sum += (dx * dx + dy * dy + dz * dz).sqrt();
    }
    // a sum for each point, then their sum: short sums, so little is lost to rounding
    let pair_sum = 0.0;
    for i in 1..n {
        let row = 0.0;
        for j in 0..i {
            let dx = xs[i] - xs[j];
            let dy = ys[i] - ys[j];
            let dz = zs[i] - zs[j];
            row += (dx * dx + dy * dy + dz * dz).sqrt();
        }
        pair_sum += row;
    }
    #{
        placed: placed,
        searches: searches,
        edges_examined: edges_examined,
        mean_edge_chord: edge_sum / joined.to_float(),
        mean_pair_chord: pair_sum / (n * (n - 1) / 2).to_float(),
    }
}

// Independent of `run`: no search is made and no angle is reduced. The directions are the powers of
// one, found by halving the golden angle six times and squaring back; a distance follows from two
// heights and the turn between them. How far the two ways may differ is counted, not chosen. The order is judged by what only a breadth-first order does.
fn check(input, output) {
    let n = input.vertices;
    let placed = output.placed;
    if placed.len() != n {
        return false;
    }
    let slot = [];
    slot.pad(n, -1);
    for (p, k) in placed {
        if p.vertex < 0 || p.vertex >= n || slot[p.vertex] >= 0 {
            return false;
        }
        slot[p.vertex] = k;
    }
    let turns = powers(n);
    let slack = 470.0 * n.to_float() * rounding();
    for (p, i) in placed {
        let y = 1.0 - (2 * i + 1).to_float() / n.to_float();
        let r = (1.0 - y * y).sqrt();
        if apart(p.y, y, slack) || apart(p.x, r * turns[i][0], slack) || apart(p.z, r * turns[i][1], slack) {
            return false;
        }
    }
    let loops = 0;
    let edge_sum = 0.0;
    for e in input.edges {
        if e[0] == e[1] {
            loops += 1;
        } else {
            edge_sum += distance(slot[e[0]], slot[e[1]], n, turns);
        }
    }
    let m = input.edges.len();
    let pair_sum = 0.0;
    for i in 1..n {
        for j in 0..i {
            pair_sum += distance(i, j, n, turns);
        }
    }
    if apart(output.mean_edge_chord, edge_sum / (m - loops).to_float(), mean_slack(n, m))
        || apart(output.mean_pair_chord, 2.0 * pair_sum / (n * (n - 1)).to_float(), mean_slack(n, n * (n - 1) / 2)) {
        return false;
    }
    let searches = searches_in(input, placed, slot);
    searches > 0 && output.searches == searches && output.edges_examined == 2 * m - loops
}

// One rounding is off by at most this share, 2^−53.
fn rounding() { 1.0 / 9007199254740992.0 }

// The bounds, in roundings. The golden angle is off by 14 (π, √5 and the difference 3 − √5), so i of
// them by 14i. One turn starts 4 off, doubles its error and adds 3 in each of six squarings, which
// makes 4 · 64 + 3 · 63 = 445, and each multiplication adds 3: i turns are off by 448i. That is 462(n − 1)
// for the last point, and the radius, the height and the other way's own error fit in the 8n left of 470n.
//
// A chord d comes from d², which is off by at most 2 · 470n, so d is off by that over 2d. No two points
// are nearer than 2.6/√n, which makes at most 181 n√n. A sum of k chords, none above 2, loses 2k in each
// of the two ways; 190 and 40 leave room for the roots, the divisions and the other way's chords.
fn mean_slack(n, k) {
    (190.0 * n.to_float() * n.to_float().sqrt() + 4.0 * k.to_float() + 40.0) * rounding()
}

fn apart(a, b, slack) {
    (a - b).abs() > slack
}

// [cos, sin] of 0 to n − 1 golden angles.
fn powers(n) {
    let a = 3.141592653589793 * (3.0 - (5.0).sqrt()) / 64.0;
    let q = a * a;
    let c = 1.0 - q / 2.0 * (1.0 - q / 12.0 * (1.0 - q / 30.0));
    let s = a * (1.0 - q / 6.0 * (1.0 - q / 20.0 * (1.0 - q / 42.0)));
    for k in 0..6 {
        let next = c * c - s * s;
        s = 2.0 * c * s;
        c = next;
    }
    let out = [[1.0, 0.0]];
    for i in 1..n {
        let d = out[i - 1];
        out.push([d[0] * c - d[1] * s, d[0] * s + d[1] * c]);
    }
    out
}

// The chord of points i and j: d² = 2 − 2(y y′ + r r′ cos of the turn between them).
fn distance(i, j, n, turns) {
    let y = 1.0 - (2 * i + 1).to_float() / n.to_float();
    let v = 1.0 - (2 * j + 1).to_float() / n.to_float();
    let along = ((1.0 - y * y) * (1.0 - v * v)).sqrt() * turns[(i - j).abs()][0];
    (2.0 - 2.0 * (y * v + along)).sqrt()
}

// How many searches the order `placed` is made of, or 0 when it is no breadth-first order. The key
// of a vertex is the place of its first neighbour and the row of the edge to it. Within a search the
// keys must rise and name the vertex it was met from. A vertex with no earlier neighbour starts a
// search: the first is `start`, a later one the smallest vertex left, and no edge crosses its start.
fn searches_in(input, placed, slot) {
    let n = placed.len();
    let place = [];
    place.pad(n, n);
    let row = [];
    row.pad(n, 0);
    let reach = [];
    reach.pad(n, 0);
    for (e, k) in input.edges {
        let a = min(slot[e[0]], slot[e[1]]);
        let b = max(slot[e[0]], slot[e[1]]);
        if a < place[b] && a != b {
            place[b] = a;
            row[b] = k;
        }
        reach[a] = max(reach[a], b);
    }
    let count = 0;
    let open = 0;
    let smallest = 0;
    for k in 0..n {
        let p = placed[k];
        if place[k] == n {
            while slot[smallest] < k {
                smallest += 1;
            }
            let expected = if k == 0 { input.start } else { smallest };
            if p.from != -1 || p.vertex != expected || (k > 0 && open >= k) {
                return 0;
            }
            count += 1;
        } else {
            let before = place[k - 1];
            let rises = before == n || before < place[k] || (before == place[k] && row[k - 1] < row[k]);
            if p.from != placed[place[k]].vertex || !rises {
                return 0;
            }
        }
        open = max(open, reach[k]);
    }
    count
}
