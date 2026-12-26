//! # Paths of a DAG, counted by the labels they pass
//!
//! Count the paths from a source to every vertex of a directed graph, sorted by which labels each
//! path passed. Each edge carries a label: a set of up to eight flags, written as a number from 0
//! to 255. A path's labels are the union of its edges' labels, so for every vertex the answer is a
//! short list of [labels, paths]: how many paths from the source arrive having passed exactly
//! those flags. Asking "does every path to v pass flag 1?" is then asking whether every entry of
//! v's list has bit 1.
//!
//! A depth-first search from the source, following each vertex's edges in the order they are
//! listed, gives the vertices the source reaches in topological order (the reverse of the order
//! in which they finish). An edge back to a vertex still on the search's path closes a cycle:
//! then a vertex can be reached by infinitely many paths, nothing is counted and `cycle` lists
//! the cycle's vertices in edge order. Otherwise every vertex, in that order, carries its list
//! along each edge out of it: each entry's labels joined with the edge's label, its paths added to
//! the entry of the same labels at the far end. The source starts with one path, the empty one,
//! with no labels. A count stops at 2^53 − 1, the largest whole number a JavaScript reader is
//! sure to keep exactly, and `saturated` says that some true count is larger. Vertices the source does not reach have an empty list.
//! Each row of `events` is one vertex placed in the order or one edge carrying a list.

fn example() {
    #{
        vertices: 9,
        source: 0,
        edges: [
            [0, 1, 0], [1, 2, 0], [2, 3, 0], [2, 4, 1], [2, 8, 4], [3, 8, 0], [4, 5, 0], [4, 6, 0],
            [5, 6, 2], [6, 7, 0], [5, 8, 0], [8, 7, 0],
        ],
    }
}

fn meta() {
    #{
        entry: "dag-path-labels",
        params: #{
            vertices: #{ min: 1, max: 200, help: "the vertices are 0 to n − 1" },
            source: #{ min: 0, max: 199, help: "where every path starts" },
            edges: #{ max_items: 1000, help: "directed edges [from, to, label], the label 0 to 255" },
        },
        examples: #{
            // 1 and 2 close a cycle the source reaches, so nothing is counted and the cycle is named
            cycle: #{ vertices: 4, source: 0, edges: [[0, 1, 0], [1, 2, 0], [2, 1, 4], [2, 3, 0]] },
        },
    }
}

// The largest integer a double holds exactly (2^53 - 1): counts saturate here, so a reader in
// JavaScript reads the same number. A function, not a constant: the engine runs each function
// without the script's top-level scope.
fn cap() {
    9007199254740991
}

fn run(input) {
    let n = input.vertices;
    let s = input.source;
    if s < 0 || s >= n {
        throw "the source is one of the vertices, 0 to vertices − 1";
    }
    let out = [];
    for v in 0..n {
        out.push([]);
    }
    let k = 0;
    for e in input.edges {
        if e.len() != 3 || e[0] < 0 || e[0] >= n || e[1] < 0 || e[1] >= n || e[2] < 0 || e[2] > 255 {
            throw "an edge is [from, to, label] with both ends in 0 to vertices − 1 and the label in 0 to 255";
        }
        out[e[0]].push(k);
        k += 1;
    }

    // 1. the vertices the source reaches, in topological order, or a cycle
    let state = [];
    state.pad(n, 0);
    let finished = [];
    let cycle = [];
    let examined = 0;
    let events = [];
    state[s] = 1;
    let stack = [[s, 0]];
    while stack.len() > 0 && cycle.len() == 0 {
        let top = stack.len() - 1;
        let u = stack[top][0];
        let i = stack[top][1];
        if i < out[u].len() {
            stack[top][1] = i + 1;
            let w = input.edges[out[u][i]][1];
            examined += 1;
            if state[w] == 0 {
                state[w] = 1;
                stack.push([w, 0]);
            } else if state[w] == 1 {
                let on = false;
                for f in stack {
                    if f[0] == w {
                        on = true;
                    }
                    if on {
                        cycle.push(f[0]);
                    }
                }
            }
        } else {
            stack.pop();
            state[u] = 2;
            finished.push(u);
        }
    }
    let acyclic = cycle.len() == 0;
    let order = [];
    if acyclic {
        let i = finished.len();
        while i > 0 {
            i -= 1;
            order.push(finished[i]);
            events.push(#{ event: "place", vertex: finished[i], place: order.len() - 1 });
        }
    }

    // 2. each vertex's paths by labels, carried forward in that order
    let count = [];
    for v in 0..n {
        count.push([]);
    }
    let saturated = false;
    let carried = 0;
    if acyclic {
        for v in order {
            count[v].pad(256, 0);
        }
        count[s][0] = 1;
        for u in order {
            for j in out[u] {
                let e = input.edges[j];
                let w = e[1];
                let masks = 0;
                for f in 0..256 {
                    let c = count[u][f];
                    if c > 0 {
                        let g = f | e[2];
                        let sum = count[w][g] + c;
                        if sum > cap() {
                            sum = cap();
                            saturated = true;
                        }
                        count[w][g] = sum;
                        masks += 1;
                    }
                }
                carried += masks;
                events.push(#{ event: "carry", from: u, to: w, label: e[2], masks: masks });
            }
        }
    }
    let paths = [];
    let total = [];
    for v in 0..n {
        let list = [];
        let t = 0;
        if count[v].len() > 0 {
            for f in 0..256 {
                if count[v][f] > 0 {
                    list.push([f, count[v][f]]);
                    t += count[v][f];
                    if t > cap() {
                        t = cap();
                    }
                }
            }
        }
        paths.push(list);
        total.push(t);
    }
    #{
        acyclic: acyclic,
        vertices: n,
        source: s,
        edges: input.edges.len(),
        edges_examined: examined,
        reachable: order.len(),
        carried: carried,
        saturated: saturated,
        order: order,
        paths: paths,
        total: total,
        cycle: cycle,
        events: events,
    }
}

// Independent of `run`. On a DAG answer: `order` starts at the source, lists distinct vertices,
// and every edge out of a listed vertex points forward to a listed vertex, so it holds every
// vertex the source reaches and no cycle among them; then each vertex's list is what its
// incoming edges bring (the source also has its empty path), which on an acyclic graph has one
// solution, so every count is the number of paths. A cycle answer must be made of edges of the
// graph and reached from the source.
fn check(input, output) {
    let n = input.vertices;
    let s = input.source;
    if output.vertices != n || output.source != s || output.edges != input.edges.len()
        || output.paths.len() != n || output.total.len() != n {
        return false;
    }
    if !output.acyclic {
        let c = output.cycle;
        if c.len() == 0 || output.order.len() != 0 {
            return false;
        }
        for i in 0..c.len() {
            let found = false;
            for e in input.edges {
                if e[0] == c[i] && e[1] == c[(i + 1) % c.len()] {
                    found = true;
                }
            }
            if !found {
                return false;
            }
        }
        // far[v]: the fewest edges from the source to v
        let far = [];
        far.pad(n, -1);
        far[s] = 0;
        let queue = [s];
        let head = 0;
        let most = 0;
        while head < queue.len() {
            let u = queue[head];
            head += 1;
            for e in input.edges {
                if e[0] == u {
                    most += 1;
                    if far[e[1]] == -1 {
                        far[e[1]] = far[u] + 1;
                        queue.push(e[1]);
                    }
                }
            }
        }
        // how soon the search met the cycle only the search can tell: it examined at least the edges
        // of the cycle and of a way to it, and at most every edge out of a vertex the source reaches
        if far[c[0]] == -1 || output.edges_examined < far[c[0]] + c.len() || output.edges_examined > most {
            return false;
        }
        let met = [];
        met.pad(n, false);
        for v in c {
            if met[v] {
                return false;
            }
            met[v] = true;
        }
        // and nothing is counted
        for v in 0..n {
            if output.paths[v].len() != 0 || output.total[v] != 0 {
                return false;
            }
        }
        return output.reachable == 0 && output.carried == 0 && !output.saturated && output.events.len() == 0;
    }
    let o = output.order;
    if o.len() == 0 || o[0] != s || output.cycle.len() != 0 {
        return false;
    }
    let pos = [];
    pos.pad(n, -1);
    for i in 0..o.len() {
        if o[i] < 0 || o[i] >= n || pos[o[i]] != -1 {
            return false;
        }
        pos[o[i]] = i;
    }
    let want = [];
    for v in 0..n {
        let row = [];
        row.pad(256, 0);
        want.push(row);
    }
    want[s][0] = 1;
    let sat = false;
    for e in input.edges {
        if pos[e[0]] == -1 {
            continue;
        }
        if pos[e[1]] <= pos[e[0]] {
            return false;
        }
        for p in output.paths[e[0]] {
            let g = p[0] | e[2];
            let sum = want[e[1]][g] + p[1];
            if sum > cap() {
                sum = cap();
                sat = true;
            }
            want[e[1]][g] = sum;
        }
    }
    for v in 0..n {
        let got = [];
        got.pad(256, 0);
        let last = -1;
        let sum = 0;
        for p in output.paths[v] {
            if p[0] <= last || p[0] > 255 || p[1] <= 0 {
                return false;
            }
            last = p[0];
            got[p[0]] = p[1];
            sum = min(sum + p[1], cap());
        }
        if output.total[v] != sum {
            return false;
        }
        if pos[v] == -1 {
            if output.paths[v].len() != 0 {
                return false;
            }
            continue;
        }
        // a listed vertex is reached: at least one path arrives there
        if output.paths[v].len() == 0 {
            return false;
        }
        if got != want[v] {
            return false;
        }
    }
    if output.saturated != sat {
        return false;
    }
    // the steps are the order, then each vertex of it carrying its list along its edges as listed
    let out = [];
    for v in 0..n {
        out.push([]);
    }
    let examined = 0;
    for e in input.edges {
        out[e[0]].push(e);
        if pos[e[0]] != -1 {
            examined += 1;
        }
    }
    let ev = output.events;
    if output.edges_examined != examined || output.reachable != o.len() || ev.len() != o.len() + examined {
        return false;
    }
    let k = 0;
    for v in o {
        if ev[k].event != "place" || ev[k].vertex != v || ev[k].place != k {
            return false;
        }
        k += 1;
    }
    let carried = 0;
    for u in o {
        let masks = output.paths[u].len();
        for e in out[u] {
            let s = ev[k];
            if s.event != "carry" || s.from != u || s.to != e[1] || s.label != e[2] || s.masks != masks {
                return false;
            }
            carried += masks;
            k += 1;
        }
    }
    carried == output.carried
}
