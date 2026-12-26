//! # Euler tour
//!
//! Walk every edge of an undirected graph exactly once, by Hierholzer's algorithm with a stack:
//! from `start`, follow unused edges until stuck, which with every degree even happens only back
//! at the start of the current cycle; then back up, emitting vertices, and each back-up splices the
//! next cycle into the tour.
//!
//! Each vertex's edges are tried in the order they are listed, and every edge is walked once and
//! emitted once. `tour` lists the vertices and `edges` the edge indices between them, from the
//! start. When every degree is even and every edge is in the start's piece, the tour is closed and
//! uses every edge. With odd degrees there is no closed tour: the walk is one trail, an Euler path,
//! only from one of exactly two odd vertices, and `trail` says whether each edge joins the two
//! vertices around it. `odd` counts the vertices of odd degree, `scans` the edges examined. `steps`
//! tells the walk: each edge walked with the vertex it leads to, each vertex emitted with the edge
//! that had led to it (−1 for the start), and how many vertices the stack then holds.

fn example() {
    #{
        vertices: 7,
        start: 0,
        edges: [
            [0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 2], [4, 5], [5, 6], [6, 4],
        ],
    }
}

fn meta() {
    #{
        entry: "euler-tour",
        params: #{
            vertices: #{ min: 1, max: 200, help: "the vertices are 0 to n − 1" },
            start: #{ min: 0, max: 199, help: "the vertex the tour starts from" },
            edges: #{ max_items: 2000, help: "undirected edges [from, to]" },
        },
        examples: #{
            odd_degrees: #{
                vertices: 5,
                start: 1,
                edges: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 2], [0, 3]],
            },
        },
    }
}

fn run(input) {
    let n = input.vertices;
    let s = input.start;
    if n < 1 {
        throw "a graph has at least one vertex";
    }
    if s < 0 || s >= n {
        throw "the start is one of the vertices 0 to vertices − 1";
    }
    let eu = [];
    let ev = [];
    let out = [];
    for v in 0..n {
        out.push([]);
    }
    let m = input.edges.len();
    let deg = [];
    deg.pad(n, 0);
    for i in 0..m {
        let e = input.edges[i];
        if e.len() < 2 || e.len() > 3 || e[0] < 0 || e[0] >= n || e[1] < 0 || e[1] >= n {
            throw "an edge is [from, to] with both ends in 0 to vertices − 1";
        }
        eu.push(e[0]);
        ev.push(e[1]);
        out[e[0]].push(i);
        if e[0] != e[1] {
            out[e[1]].push(i);
        }
        deg[e[0]] += 1;
        deg[e[1]] += 1;
    }
    let used = [];
    used.pad(m, false);
    let next = [];
    next.pad(n, 0);
    let stack = [s];
    let via = [-1];
    let tour = [];
    let edges = [];
    let scans = 0;
    let steps = [];
    while stack.len() > 0 {
        let v = stack[stack.len() - 1];
        let e = -1;
        while next[v] < out[v].len() {
            let f = out[v][next[v]];
            next[v] += 1;
            scans += 1;
            if !used[f] {
                e = f;
                break;
            }
        }
        if e >= 0 {
            used[e] = true;
            stack.push(if eu[e] == v { ev[e] } else { eu[e] });
            via.push(e);
            steps.push(#{ event: "walk", vertex: stack[stack.len() - 1], edge: e, depth: stack.len() });
        } else {
            stack.pop();
            let f = via.pop();
            tour.push(v);
            steps.push(#{ event: "emit", vertex: v, edge: f, depth: stack.len() });
            if f >= 0 {
                edges.push(f);
            }
        }
    }
    tour.reverse();
    edges.reverse();
    let trail = true;
    for i in 0..edges.len() {
        let a = tour[i];
        let b = tour[i + 1];
        let f = edges[i];
        if !((eu[f] == a && ev[f] == b) || (ev[f] == a && eu[f] == b)) {
            trail = false;
        }
    }
    let odd = 0;
    for d in deg {
        if d % 2 == 1 {
            odd += 1;
        }
    }
    #{
        tour: tour,
        edges: edges,
        closed: tour[0] == tour[tour.len() - 1],
        covers: edges.len() == m,
        trail: trail,
        odd: odd,
        scans: scans,
        steps: steps,
    }
}

// Independent of `run`: a search from the start, with no walk, finds the start's piece. The tour
// starts there; it emits each edge of that piece exactly once and no other edge; `trail` is
// whether each emitted edge joins the two vertices around it; and with every degree even, or with
// the start one of exactly two odd vertices, the walk is one trail through every edge of the piece
// (closed when every degree is even). The degree counts are tallied again.
fn check(input, output) {
    let n = input.vertices;
    let m = input.edges.len();
    let t = output.tour;
    let es = output.edges;
    if t.len() != es.len() + 1 || t[0] != input.start {
        return false;
    }
    let reach = [];
    reach.pad(n, false);
    reach[input.start] = true;
    let grew = true;
    while grew {
        grew = false;
        for e in input.edges {
            if reach[e[0]] != reach[e[1]] {
                reach[e[0]] = true;
                reach[e[1]] = true;
                grew = true;
            }
        }
    }
    let times = [];
    times.pad(m, 0);
    for f in es {
        if f < 0 || f >= m {
            return false;
        }
        times[f] += 1;
    }
    // a vertex is left for good only when its list is used up, so each edge of the piece is examined
    // from both its ends, a loop once
    let scans = 0;
    for i in 0..m {
        let e = input.edges[i];
        let inside = reach[e[0]];
        if inside {
            scans += if e[0] == e[1] { 1 } else { 2 };
        }
        if times[i] != (if inside { 1 } else { 0 }) {
            return false;
        }
    }
    if scans != output.scans {
        return false;
    }
    let trail = true;
    for i in 0..es.len() {
        let e = input.edges[es[i]];
        if !((e[0] == t[i] && e[1] == t[i + 1]) || (e[1] == t[i] && e[0] == t[i + 1])) {
            trail = false;
        }
        // broken or not, a vertex is emitted with the edge that led to it
        if t[i + 1] != e[0] && t[i + 1] != e[1] {
            return false;
        }
    }
    if trail != output.trail {
        return false;
    }
    // the walk, told again: an edge leads on from the top of the stack, and what is emitted is the
    // top of the stack, the tour from its end
    let at = [input.start];
    let via = [-1];
    let k = es.len();
    for s in output.steps {
        if s.event == "walk" {
            let e = input.edges[s.edge];
            let from = at[at.len() - 1];
            if s.vertex != (if e[0] == from { e[1] } else { e[0] }) || (e[0] != from && e[1] != from) {
                return false;
            }
            at.push(s.vertex);
            via.push(s.edge);
        } else {
            if k < 0 || s.vertex != t[k] || at.pop() != t[k] || via.pop() != s.edge || (k > 0 && s.edge != es[k - 1]) {
                return false;
            }
            k -= 1;
        }
        if s.depth != at.len() {
            return false;
        }
    }
    if k != -1 {
        return false;
    }
    let deg = [];
    deg.pad(n, 0);
    for e in input.edges {
        deg[e[0]] += 1;
        deg[e[1]] += 1;
    }
    let odd = 0;
    for d in deg {
        if d % 2 == 1 {
            odd += 1;
        }
    }
    if odd != output.odd || output.covers != (es.len() == m) {
        return false;
    }
    if output.closed != (t[0] == t[t.len() - 1]) {
        return false;
    }
    if odd == 0 && !(trail && output.closed) {
        return false;
    }
    if odd == 2 && deg[input.start] % 2 == 1 && !(trail && !output.closed) {
        return false;
    }
    true
}
