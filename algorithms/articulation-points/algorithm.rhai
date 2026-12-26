//! # Articulation points
//!
//! Find the vertices of an undirected graph whose removal splits their piece in two, and the
//! biconnected blocks between them: one depth-first search with low points, from `start` and then
//! from every vertex still unvisited.
//!
//! A vertex u that is not a root separates its child v's subtree when no back edge from that
//! subtree climbs above u, `low[v] >= disc[u]`; a root separates when it has two tree children or
//! more. The edges stacked since the tree edge from u to v then form one biconnected block, and
//! `block` gives each edge its block, in the order the blocks close; an edge from a vertex to
//! itself belongs to none and has −1. `cut` holds one flag per vertex, `points` the flagged
//! vertices; a block of one edge is a bridge, and `on_cycle` counts the cut vertices that lie in a
//! block of two edges or more, which holds a cycle through each of its vertices. `scans` counts the
//! edges examined.
//!
//! Each row of `events` is one step: a vertex entered, an edge met that climbs to a vertex entered
//! earlier (`back`), or a vertex finished, with `low` as known at that moment and the parent, or the
//! vertex climbed to, as `other`. `block` is the block a finish closes, −1 for none.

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
        entry: "articulation-points",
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
    let children = [];
    children.pad(n, 0);
    let is_root = [];
    is_root.pad(n, false);
    let cut = [];
    cut.pad(n, false);
    let block = [];
    block.pad(m, -1);
    let stacked = [];
    let blocks = 0;
    let clock = 0;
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
        is_root[root] = true;
        disc[root] = clock;
        low[root] = clock;
        clock += 1;
        events.push(#{ event: "enter", vertex: root, other: -1, low: disc[root], block: -1 });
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
                    stacked.push(e);
                    disc[v] = clock;
                    low[v] = clock;
                    clock += 1;
                    via[v] = e;
                    children[u] += 1;
                    su.push(v);
                    si.push(0);
                    events.push(#{ event: "enter", vertex: v, other: u, low: disc[v], block: -1 });
                } else if disc[v] < disc[u] {
                    stacked.push(e);
                    if disc[v] < low[u] {
                        low[u] = disc[v];
                    }
                    events.push(#{ event: "back", vertex: u, other: v, low: low[u], block: -1 });
                }
            } else {
                su.pop();
                si.pop();
                let above = -1;
                let closed = -1;
                if su.len() > 0 {
                    let p = su[su.len() - 1];
                    above = p;
                    if low[u] < low[p] {
                        low[p] = low[u];
                    }
                    if low[u] >= disc[p] {
                        if !is_root[p] {
                            cut[p] = true;
                        }
                        loop {
                            let f = stacked.pop();
                            block[f] = blocks;
                            if f == via[u] {
                                break;
                            }
                        }
                        closed = blocks;
                        blocks += 1;
                    }
                }
                events.push(#{ event: "finish", vertex: u, other: above, low: low[u], block: closed });
            }
        }
    }
    for v in 0..n {
        if is_root[v] && children[v] >= 2 {
            cut[v] = true;
        }
    }
    let size = [];
    size.pad(blocks, 0);
    for b in block {
        if b >= 0 {
            size[b] += 1;
        }
    }
    let cycle = [];
    cycle.pad(n, false);
    for i in 0..m {
        if block[i] >= 0 && size[block[i]] >= 2 {
            cycle[eu[i]] = true;
            cycle[ev[i]] = true;
        }
    }
    let points = [];
    let on_cycle = 0;
    for v in 0..n {
        if cut[v] {
            points.push(v);
            if cycle[v] {
                on_cycle += 1;
            }
        }
    }
    #{
        cut: cut,
        points: points,
        count: points.len(),
        block: block,
        blocks: blocks,
        on_cycle: on_cycle,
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

// One name for the pair of vertices, whichever comes first.
fn pair(a, b) {
    if a < b { `${a} ${b}` } else { `${b} ${a}` }
}

// Whether `events` tells a depth-first search of this graph that ends in the reported blocks: the
// open vertices are kept on a stack, each edge between two vertices is used by exactly one step, to
// enter a vertex or to climb to an open one, and blocks are numbered as they close. That makes
// `scans` exact: an edge is met from both its ends, a loop once, and the edge a vertex was entered
// by is not met again from below. The order in which a vertex's edges are tried is not judged.
fn replays(input, output, roots) {
    let n = input.vertices;
    let between = #{};
    let joins = 0;
    for i in 0..input.edges.len() {
        let e = input.edges[i];
        if e[0] == e[1] {
            continue;
        }
        joins += 1;
        let key = pair(e[0], e[1]);
        if key in between {
            between[key].unused += 1;
        } else {
            between[key] = #{ unused: 1, block: output.block[i] };
        }
    }
    if output.scans != joins + input.edges.len() - (n - roots) {
        return false;
    }
    let entered = [];
    entered.pad(n, -1);
    let low = [];
    low.pad(n, -1);
    let open = [];
    let is_open = [];
    is_open.pad(n, false);
    let clock = 0;
    let first = 0;
    let used = 0;
    let closed = 0;
    for e in output.events {
        let v = e.vertex;
        let u = e.other;
        if v < 0 || v >= n {
            return false;
        }
        let top = if open.len() > 0 { open[open.len() - 1] } else { -1 };
        let block = -1;
        if e.event == "finish" {
            open.pop();
            let under = if open.len() > 0 { open[open.len() - 1] } else { -1 };
            if v != top || u != under {
                return false;
            }
            is_open[v] = false;
            if u != -1 {
                low[u] = min(low[u], low[v]);
                if low[v] >= entered[u] {
                    block = closed;
                    closed += 1;
                    if between[pair(u, v)].block != block {
                        return false;
                    }
                }
            }
        } else {
            if u != -1 {
                let key = pair(u, v);
                if !(key in between) || between[key].unused == 0 {
                    return false;
                }
                between[key].unused -= 1;
                used += 1;
            }
            if e.event == "enter" {
                while first < n && entered[first] >= 0 {
                    first += 1;
                }
                // a search begins at the start, and later ones at the first vertex not entered
                let root = if clock == 0 { input.start } else { first };
                if entered[v] >= 0 || u != top || (u == -1 && v != root) {
                    return false;
                }
                entered[v] = clock;
                low[v] = clock;
                clock += 1;
                open.push(v);
                is_open[v] = true;
            } else {
                if e.event != "back" || v != top || u == -1 || !is_open[u] {
                    return false;
                }
                low[v] = min(low[v], entered[u]);
            }
        }
        if e.low != low[v] || e.block != block {
            return false;
        }
    }
    clock == n && open.len() == 0 && used == joins
}

// Independent of `run`, with no low points. Two edges belong to one block exactly when a chain of
// cycles joins them, and the cycles that single edges off a spanning forest close are enough: each
// one's edges are put in one set. The output's blocks must be those sets, each label used, a loop in
// none; a vertex is a cut vertex exactly when its edges lie in two blocks or more; and `on_cycle`
// counts the cut vertices that lie in a block of two edges or more. `replays` judges the search itself.
fn check(input, output) {
    let n = input.vertices;
    let m = input.edges.len();
    if output.cut.len() != n || output.block.len() != m || output.count != output.points.len() {
        return false;
    }
    let f = forest(input);
    let set = [];
    for i in 0..m {
        set.push(i);
    }
    let sets = 0;
    for i in 0..m {
        let e = input.edges[i];
        if e[0] == e[1] {
            continue;
        }
        sets += 1;
        if f.via[e[0]] == i || f.via[e[1]] == i {
            continue;
        }
        let a = i;
        for x in way(f, e[0], e[1]) {
            let b = x;
            while set[b] != b {
                set[b] = set[set[b]];
                b = set[b];
            }
            if a != b {
                set[b] = a;
                sets -= 1;
            }
        }
    }
    if sets != output.blocks {
        return false;
    }
    let label = [];
    label.pad(m, -1);
    let size = [];
    size.pad(output.blocks, 0);
    let first = [];
    first.pad(n, -1);
    let many = [];
    many.pad(n, false);
    for i in 0..m {
        let e = input.edges[i];
        let b = output.block[i];
        if e[0] == e[1] {
            if b != -1 {
                return false;
            }
            continue;
        }
        if b < 0 || b >= output.blocks {
            return false;
        }
        let a = i;
        while set[a] != a {
            a = set[a];
        }
        if label[a] < 0 {
            // a set's first edge: its label must be new, so two sets never share one
            if size[b] > 0 {
                return false;
            }
            label[a] = b;
        }
        if label[a] != b {
            return false;
        }
        size[b] += 1;
        for v in [e[0], e[1]] {
            if first[v] < 0 {
                first[v] = b;
            } else if first[v] != b {
                many[v] = true;
            }
        }
    }
    let wide = [];
    wide.pad(n, false);
    for i in 0..m {
        if output.block[i] >= 0 && size[output.block[i]] >= 2 {
            for v in [input.edges[i][0], input.edges[i][1]] {
                wide[v] = true;
            }
        }
    }
    let listed = 0;
    let on_cycle = 0;
    for v in 0..n {
        if output.cut[v] != many[v] {
            return false;
        }
        if many[v] {
            if listed >= output.points.len() || output.points[listed] != v {
                return false;
            }
            listed += 1;
            if wide[v] {
                on_cycle += 1;
            }
        }
    }
    listed == output.points.len() && on_cycle == output.on_cycle && replays(input, output, f.roots)
}
