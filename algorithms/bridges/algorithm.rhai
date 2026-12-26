//! # Bridges
//!
//! Find the edges of an undirected graph whose removal disconnects it: one depth-first search
//! with low points, from `start` and then from every vertex still unvisited.
//!
//! `low[v]` is the earliest discovery time reachable from v's subtree by tree edges down and one
//! back edge up. The tree edge from u to its child v is a bridge exactly when nothing in v's
//! subtree reaches u or above it, `low[v] > disc[u]`; an edge off the tree lies on a cycle and is
//! never one. A second edge between the same two vertices is a back edge, so neither copy is a
//! bridge, and an edge from a vertex to itself is none. `bridge` holds one flag per edge in input
//! order, `bridges` the indices of the flagged edges; `roots` counts the depth-first trees, one per
//! component, so the forest has `vertices − roots` edges. `scans` counts the edges examined.
//!
//! Each row of `events` is one step: a vertex entered, an edge met that climbs to a vertex entered
//! earlier (`back`), or a vertex finished, with `low` as known at that moment and the parent, or the
//! vertex climbed to, as `other`. `edge` is the edge entered by, the edge met, or at a finish the
//! bridge just found, −1 for none.

fn example() {
    #{
        vertices: 10,
        start: 0,
        edges: [
            [0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3], [5, 6], [7, 8],
        ],
    }
}

fn meta() {
    #{
        entry: "bridges",
        params: #{
            vertices: #{ min: 1, max: 300, help: "the vertices are 0 to n − 1" },
            start: #{ min: 0, max: 299, help: "the vertex the first search starts from" },
            edges: #{ max_items: 600, help: "undirected edges [from, to]" },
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
    }
    let disc = [];
    disc.pad(n, -1);
    let low = [];
    low.pad(n, -1);
    let via = [];
    via.pad(n, -1);
    let bridge = [];
    bridge.pad(m, false);
    let clock = 0;
    let roots = 0;
    let scans = 0;
    let events = [];
    let order = [s];
    for v in 0..n {
        if v != s {
            order.push(v);
        }
    }
    for root in order {
        if disc[root] >= 0 {
            continue;
        }
        roots += 1;
        disc[root] = clock;
        low[root] = clock;
        clock += 1;
        events.push(#{ event: "enter", vertex: root, other: -1, low: disc[root], edge: -1 });
        let su = [root];
        let si = [0];
        while su.len() > 0 {
            let top = su.len() - 1;
            let u = su[top];
            if si[top] < out[u].len() {
                let e = out[u][si[top]];
                si[top] += 1;
                if e == via[u] {
                    continue;
                }
                let v = if eu[e] == u { ev[e] } else { eu[e] };
                scans += 1;
                if disc[v] < 0 {
                    disc[v] = clock;
                    low[v] = clock;
                    clock += 1;
                    via[v] = e;
                    su.push(v);
                    si.push(0);
                    events.push(#{ event: "enter", vertex: v, other: u, low: disc[v], edge: e });
                } else if disc[v] < disc[u] {
                    if disc[v] < low[u] {
                        low[u] = disc[v];
                    }
                    events.push(#{ event: "back", vertex: u, other: v, low: low[u], edge: e });
                }
            } else {
                su.pop();
                si.pop();
                let above = -1;
                let found = -1;
                if su.len() > 0 {
                    let p = su[su.len() - 1];
                    above = p;
                    if low[u] < low[p] {
                        low[p] = low[u];
                    }
                    if low[u] > disc[p] {
                        bridge[via[u]] = true;
                        found = via[u];
                    }
                }
                events.push(#{ event: "finish", vertex: u, other: above, low: low[u], edge: found });
            }
        }
    }
    let bridges = [];
    for i in 0..m {
        if bridge[i] {
            bridges.push(i);
        }
    }
    #{
        bridge: bridge,
        bridges: bridges,
        count: bridges.len(),
        roots: roots,
        scans: scans,
        events: events,
    }
}

// A spanning forest grown in rings, with no low points: each vertex's parent, the edge that joined
// it and its depth, and the vertices no other was joined from (`roots`).
fn forest(input) {
    let n = input.vertices;
    let at = [];
    for v in 0..n {
        at.push([]);
    }
    for i in 0..input.edges.len() {
        let e = input.edges[i];
        at[e[0]].push([i, e[1]]);
        at[e[1]].push([i, e[0]]);
    }
    let parent = [];
    parent.pad(n, -1);
    let via = [];
    via.pad(n, -1);
    let depth = [];
    depth.pad(n, -1);
    let roots = 0;
    for s in 0..n {
        if depth[s] >= 0 {
            continue;
        }
        roots += 1;
        depth[s] = 0;
        let ring = [s];
        while ring.len() > 0 {
            let next = [];
            for u in ring {
                for link in at[u] {
                    let v = link[1];
                    if depth[v] < 0 {
                        depth[v] = depth[u] + 1;
                        parent[v] = u;
                        via[v] = link[0];
                        next.push(v);
                    }
                }
            }
            ring = next;
        }
    }
    #{ parent: parent, via: via, depth: depth, roots: roots }
}

// The forest edges on the way between two vertices of one tree: with an edge off the forest that
// joins the two, they close a cycle.
fn way(f, a, b) {
    let edges = [];
    while a != b {
        if f.depth[a] >= f.depth[b] {
            edges.push(f.via[a]);
            a = f.parent[a];
        } else {
            edges.push(f.via[b]);
            b = f.parent[b];
        }
    }
    edges
}

// Whether `events` tells a depth-first search of this graph: the open vertices are kept on a stack,
// and each edge between two vertices is used by exactly one step, to enter a vertex or to climb to an
// open one. That makes `scans` exact: an edge is met from both its ends, a loop once, and the edge a
// vertex was entered by is not met again from below. The order in which a vertex's edges are tried is
// not judged.
fn replays(input, output) {
    let n = input.vertices;
    let m = input.edges.len();
    let joins = 0;
    for e in input.edges {
        if e[0] != e[1] {
            joins += 1;
        }
    }
    if output.scans != joins + m - (n - output.roots) {
        return false;
    }
    let taken = [];
    taken.pad(m, false);
    let entered = [];
    entered.pad(n, -1);
    let low = [];
    low.pad(n, -1);
    let by = [];
    by.pad(n, -1);
    let open = [];
    let is_open = [];
    is_open.pad(n, false);
    let clock = 0;
    let first = 0;
    let used = 0;
    for e in output.events {
        let v = e.vertex;
        let u = e.other;
        if v < 0 || v >= n {
            return false;
        }
        let top = if open.len() > 0 { open[open.len() - 1] } else { -1 };
        if e.event == "finish" {
            open.pop();
            let under = if open.len() > 0 { open[open.len() - 1] } else { -1 };
            if v != top || u != under {
                return false;
            }
            is_open[v] = false;
            let found = -1;
            if u != -1 {
                low[u] = min(low[u], low[v]);
                if low[v] > entered[u] {
                    found = by[v];
                }
            }
            if e.edge != found {
                return false;
            }
        } else {
            if u != -1 {
                if e.edge < 0 || e.edge >= m || taken[e.edge] {
                    return false;
                }
                let ends = input.edges[e.edge];
                if u == v || !((ends[0] == u && ends[1] == v) || (ends[0] == v && ends[1] == u)) {
                    return false;
                }
                taken[e.edge] = true;
                used += 1;
            }
            if e.event == "enter" {
                while first < n && entered[first] >= 0 {
                    first += 1;
                }
                // a search begins at the start, and later ones at the first vertex not entered
                let root = if clock == 0 { input.start } else { first };
                if entered[v] >= 0 || u != top || (u == -1 && (v != root || e.edge != -1)) {
                    return false;
                }
                entered[v] = clock;
                low[v] = clock;
                clock += 1;
                by[v] = e.edge;
                open.push(v);
                is_open[v] = true;
            } else {
                if e.event != "back" || v != top || u == -1 || !is_open[u] {
                    return false;
                }
                low[v] = min(low[v], entered[u]);
            }
        }
        if e.low != low[v] {
            return false;
        }
    }
    clock == n && open.len() == 0 && used == joins
}

// Independent of `run`, with no low points: an edge is a bridge exactly when it lies on no cycle.
// Every cycle is made of the ones that single edges off a spanning forest close, so the edges on
// those are marked and the rest are the bridges. `roots` is the number of trees of the forest, and
// `replays` judges the search itself.
fn check(input, output) {
    let m = input.edges.len();
    if output.bridge.len() != m || output.count != output.bridges.len() {
        return false;
    }
    let listed = 0;
    for i in 0..m {
        if output.bridge[i] {
            if listed >= output.bridges.len() || output.bridges[listed] != i {
                return false;
            }
            listed += 1;
        }
    }
    if listed != output.bridges.len() {
        return false;
    }
    let f = forest(input);
    let on_cycle = [];
    on_cycle.pad(m, true);
    for e in f.via {
        if e >= 0 {
            on_cycle[e] = false;
        }
    }
    for i in 0..m {
        let e = input.edges[i];
        if f.via[e[0]] != i && f.via[e[1]] != i {
            for x in way(f, e[0], e[1]) {
                on_cycle[x] = true;
            }
        }
    }
    for i in 0..m {
        if output.bridge[i] == on_cycle[i] {
            return false;
        }
    }
    output.roots == f.roots && replays(input, output)
}
