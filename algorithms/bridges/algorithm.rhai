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
                } else if disc[v] < disc[u] && disc[v] < low[u] {
                    low[u] = disc[v];
                }
            } else {
                su.pop();
                si.pop();
                if su.len() > 0 {
                    let p = su[su.len() - 1];
                    if low[u] < low[p] {
                        low[p] = low[u];
                    }
                    if low[u] > disc[p] {
                        bridge[via[u]] = true;
                    }
                }
            }
        }
    }
    let bridges = [];
    for i in 0..m {
        if bridge[i] {
            bridges.push(i);
        }
    }
    #{ bridge: bridge, bridges: bridges, count: bridges.len(), roots: roots, scans: scans }
}

// Independent of `run`, by the definition and no search: delete each edge in turn and ask
// union-find whether its two ends are still joined. An edge is a bridge exactly when they are not.
// `roots` is the number of union-find classes of the whole graph.
fn check(input, output) {
    let n = input.vertices;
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
    for skip in -1..m {
        let root = [];
        for v in 0..n {
            root.push(v);
        }
        let classes = n;
        for i in 0..m {
            if i == skip {
                continue;
            }
            let a = input.edges[i][0];
            while root[a] != a {
                a = root[a];
            }
            let b = input.edges[i][1];
            while root[b] != b {
                b = root[b];
            }
            if a != b {
                root[a] = b;
                classes -= 1;
            }
        }
        if skip < 0 {
            if classes != output.roots {
                return false;
            }
            continue;
        }
        let a = input.edges[skip][0];
        while root[a] != a {
            a = root[a];
        }
        let b = input.edges[skip][1];
        while root[b] != b {
            b = root[b];
        }
        if (a != b) != output.bridge[skip] {
            return false;
        }
    }
    true
}
