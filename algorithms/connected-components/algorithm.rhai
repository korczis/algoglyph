//! # Connected components
//!
//! Split an undirected graph into its pieces: from every vertex not yet labelled, in increasing
//! order, search everything it reaches and give it the next label.
//!
//! Each search takes a vertex off a stack, labels its unlabelled neighbours and stacks them, each
//! vertex's edges in the order they are listed, so every vertex is labelled once and every edge
//! examined from both ends. `comp` is the label of each vertex, 0 for the piece holding vertex 0
//! and counting up in the order the pieces are first met; `sizes` is the number of vertices of each
//! label, `largest` the biggest of them. `scans` counts the edges examined.
//! Each row of `events` is one step: a piece met at its first vertex (`seed`), a vertex taken off the
//! stack (`take`), or a neighbour given the label (`label`), with the vertex it came from as `other`.

fn example() {
    #{
        vertices: 10,
        edges: [
            [0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3], [5, 6], [7, 8],
        ],
    }
}

fn meta() {
    #{
        entry: "connected-components",
        params: #{
            vertices: #{ min: 1, max: 400, help: "the vertices are 0 to n − 1" },
            edges: #{ max_items: 4000, help: "undirected edges [from, to]" },
        },
    }
}

fn run(input) {
    let n = input.vertices;
    if n < 1 {
        throw "a graph has at least one vertex";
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
    let comp = [];
    comp.pad(n, -1);
    let sizes = [];
    let k = 0;
    let scans = 0;
    let events = [];
    for root in 0..n {
        if comp[root] >= 0 {
            continue;
        }
        comp[root] = k;
        events.push(#{ event: "seed", vertex: root, other: -1, label: k });
        let size = 1;
        let stack = [root];
        while stack.len() > 0 {
            let u = stack.pop();
            events.push(#{ event: "take", vertex: u, other: -1, label: k });
            for e in out[u] {
                scans += 1;
                let v = if eu[e] == u { ev[e] } else { eu[e] };
                if comp[v] >= 0 {
                    continue;
                }
                comp[v] = k;
                events.push(#{ event: "label", vertex: v, other: u, label: k });
                size += 1;
                stack.push(v);
            }
        }
        sizes.push(size);
        k += 1;
    }
    let largest = 0;
    for z in sizes {
        if z > largest {
            largest = z;
        }
    }
    #{ comp: comp, count: k, sizes: sizes, largest: largest, scans: scans, events: events }
}

// Independent of `run`: union-find over the edges, with no search. Both ends of every edge carry
// one label, there are exactly as many labels as union-find classes (so a label is a class), the
// labels are numbered in the order their first vertex comes, and the sizes are the tallies. The
// steps are replayed on a stack.
fn check(input, output) {
    let n = input.vertices;
    let comp = output.comp;
    if comp.len() != n || output.sizes.len() != output.count {
        return false;
    }
    let root = [];
    for v in 0..n {
        root.push(v);
    }
    let classes = n;
    for e in input.edges {
        let a = e[0];
        while root[a] != a {
            root[a] = root[root[a]];
            a = root[a];
        }
        let b = e[1];
        while root[b] != b {
            root[b] = root[root[b]];
            b = root[b];
        }
        if a != b {
            root[a] = b;
            classes -= 1;
        }
        if comp[e[0]] != comp[e[1]] {
            return false;
        }
    }
    if classes != output.count {
        return false;
    }
    let next = 0;
    let heads = []; // the first vertex of each label
    let tally = [];
    tally.pad(output.count, 0);
    for v in 0..n {
        if comp[v] < 0 || comp[v] > next || comp[v] >= output.count {
            return false;
        }
        if comp[v] == next {
            next += 1;
            heads.push(v);
        }
        tally[comp[v]] += 1;
    }
    let largest = 0;
    for c in 0..output.count {
        if tally[c] != output.sizes[c] {
            return false;
        }
        if tally[c] > largest {
            largest = tally[c];
        }
    }
    if largest != output.largest {
        return false;
    }
    // the steps: a stack filled by `seed` and `label` and emptied by `take`; at[v] counts the vertices
    // taken before v, by[v] those taken up to the one that labelled it, 0 for a seed
    let stack = [];
    let at = [];
    at.pad(n, n);
    let by = [];
    by.pad(n, -1);
    let takes = 0;
    let seeds = 0;
    let now = -1;
    for e in output.events {
        let v = e.vertex;
        if v < 0 || v >= n || e.label != comp[v] {
            return false;
        }
        if e.event == "take" {
            if stack.len() == 0 || stack.pop() != v || e.other != -1 {
                return false;
            }
            now = v;
            at[v] = takes;
            takes += 1;
            continue;
        }
        if by[v] != -1 {
            return false;
        }
        if e.event == "seed" {
            if stack.len() != 0 || e.other != -1 || seeds >= output.count || v != heads[seeds] {
                return false;
            }
            seeds += 1;
            by[v] = 0;
        } else {
            if e.event != "label" || now == -1 || e.other != now {
                return false;
            }
            by[v] = takes;
        }
        stack.push(v);
    }
    // each edge is examined from both ends, a loop once
    let scans = 0;
    let soonest = [];
    soonest.pad(n, n);
    for e in input.edges {
        let a = e[0];
        let b = e[1];
        scans += if a == b { 1 } else { 2 };
        soonest[a] = min(soonest[a], at[b]);
        soonest[b] = min(soonest[b], at[a]);
    }
    // a vertex is labelled by the first of its neighbours to be taken, and no two are taken at once,
    // so the one named is that neighbour; the order of the labels of one take is not judged
    for v in 0..n {
        if by[v] > 0 && by[v] != soonest[v] + 1 {
            return false;
        }
    }
    takes == n && scans == output.scans
}
