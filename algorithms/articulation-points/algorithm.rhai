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
//! block of two edges or more, which holds a cycle through each of its vertices.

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
                } else if disc[v] < disc[u] {
                    stacked.push(e);
                    if disc[v] < low[u] {
                        low[u] = disc[v];
                    }
                }
            } else {
                su.pop();
                si.pop();
                if su.len() > 0 {
                    let p = su[su.len() - 1];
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
                        blocks += 1;
                    }
                }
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
    }
}

// Union-find with no search: how many pieces the graph forms with the vertex `skip_vertex` and its
// edges deleted, or the edge `skip_edge` deleted (−1 deletes nothing).
fn pieces(input, skip_vertex, skip_edge) {
    let n = input.vertices;
    let root = [];
    for v in 0..n {
        root.push(v);
    }
    let classes = if skip_vertex >= 0 { n - 1 } else { n };
    let m = input.edges.len();
    for i in 0..m {
        let e = input.edges[i];
        if i == skip_edge || e[0] == skip_vertex || e[1] == skip_vertex {
            continue;
        }
        let a = e[0];
        while root[a] != a {
            a = root[a];
        }
        let b = e[1];
        while root[b] != b {
            b = root[b];
        }
        if a != b {
            root[a] = b;
            classes -= 1;
        }
    }
    classes
}

// Independent of `run`, by the definitions and no search. A vertex is a cut vertex exactly when
// deleting it leaves more pieces than the graph had (a vertex alone in its piece leaves one fewer).
// The blocks: every edge but a loop has one, every label is used, a vertex lies in two blocks or
// more exactly when it is a cut vertex, and a block of one edge is exactly a bridge, an edge whose
// deletion leaves more pieces.
fn check(input, output) {
    let n = input.vertices;
    let m = input.edges.len();
    if output.cut.len() != n || output.block.len() != m || output.count != output.points.len() {
        return false;
    }
    let whole = pieces(input, -1, -1);
    let listed = 0;
    for v in 0..n {
        if (pieces(input, v, -1) > whole) != output.cut[v] {
            return false;
        }
        if output.cut[v] {
            if listed >= output.points.len() || output.points[listed] != v {
                return false;
            }
            listed += 1;
        }
    }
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
        size[b] += 1;
        for v in [e[0], e[1]] {
            if first[v] < 0 {
                first[v] = b;
            } else if first[v] != b {
                many[v] = true;
            }
        }
    }
    for b in 0..output.blocks {
        if size[b] == 0 {
            return false;
        }
    }
    for v in 0..n {
        if many[v] != output.cut[v] {
            return false;
        }
    }
    for i in 0..m {
        let e = input.edges[i];
        if e[0] == e[1] {
            continue;
        }
        if (size[output.block[i]] == 1) != (pieces(input, -1, i) > whole) {
            return false;
        }
    }
    true
}
