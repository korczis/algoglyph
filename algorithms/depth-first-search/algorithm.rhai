//! # Depth-first search
//!
//! Walk a graph as deep as it goes before backing up: enter a vertex, follow its first edge to a
//! vertex not yet entered, and back up only when a vertex has no edge left. Started from `start`,
//! then from every vertex still unvisited in increasing order, so the result is a forest.
//!
//! An explicit stack of (vertex, next edge) walks exactly as the recursive version would, each
//! vertex's edges in the order they are listed. `pre` is the time each vertex was entered and
//! `post` the time it was finished, both counted from 0; `parent` is the vertex each was entered
//! from, −1 for the root of each tree. An edge to a vertex still on the stack closes a cycle: it
//! is a back edge, and `back` counts them. With `directed` false each edge is walked either way and
//! the edge a vertex was entered by is not walked back. `scans` counts the edges examined. Each row
//! of `events` is one step: a vertex entered or finished, with its parent as `other`, or a back edge
//! met, with the open vertex it reaches; `depth` is how many vertices are open above the vertex.

fn example() {
    #{
        vertices: 8,
        directed: true,
        start: 0,
        edges: [
            [0, 1], [0, 2], [1, 3], [3, 0], [2, 3], [3, 4], [4, 5], [5, 6], [6, 4], [7, 5],
        ],
    }
}

fn meta() {
    #{
        entry: "depth-first-search",
        params: #{
            vertices: #{ min: 1, max: 300, help: "the vertices are 0 to n − 1" },
            start: #{ min: 0, max: 299, help: "the vertex the first tree grows from" },
            edges: #{ max_items: 3000, help: "edges [from, to]; both ways when not directed" },
        },
        examples: #{
            undirected: #{
                vertices: 10,
                directed: false,
                start: 0,
                edges: [
                    [0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3], [5, 6], [7, 8],
                ],
            },
        },
    }
}

fn run(input) {
    let n = input.vertices;
    let s = input.start;
    let directed = input.directed;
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
        if !directed && e[0] != e[1] {
            out[e[1]].push(i);
        }
    }
    let pre = [];
    pre.pad(n, -1);
    let post = [];
    post.pad(n, -1);
    let parent = [];
    parent.pad(n, -1);
    let via = [];
    via.pad(n, -1);
    let clock = 0;
    let finished = 0;
    let back = 0;
    let scans = 0;
    let trees = 0;
    let events = [];
    let order = [s];
    for v in 0..n {
        if v != s {
            order.push(v);
        }
    }
    for root in order {
        if pre[root] >= 0 {
            continue;
        }
        trees += 1;
        pre[root] = clock;
        clock += 1;
        events.push(#{ event: "enter", vertex: root, other: -1, depth: 0 });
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
                scans += 1;
                let v = if eu[e] == u { ev[e] } else { eu[e] };
                if pre[v] < 0 {
                    pre[v] = clock;
                    clock += 1;
                    parent[v] = u;
                    via[v] = e;
                    su.push(v);
                    si.push(0);
                    events.push(#{ event: "enter", vertex: v, other: u, depth: top + 1 });
                } else if post[v] < 0 {
                    back += 1;
                    events.push(#{ event: "back", vertex: u, other: v, depth: top });
                }
            } else {
                su.pop();
                si.pop();
                post[u] = finished;
                finished += 1;
                events.push(#{ event: "finish", vertex: u, other: parent[u], depth: top });
            }
        }
    }
    #{ pre: pre, post: post, parent: parent, back: back, trees: trees, scans: scans, events: events }
}

// Whether `events` tells the search that `pre`, `post` and `parent` report, with the open vertices on
// a stack: each vertex is entered and finished at its times, and each edge that closes a cycle is met
// once, from the vertex below. `scans` is exact too: directed, every edge is examined once;
// undirected, from both its ends, a loop once, and never back along the edge a vertex was entered by.
// The order in which a vertex's edges are tried is not judged.
fn replays(input, output) {
    let n = input.vertices;
    let pre = output.pre;
    let post = output.post;
    // the edges that close a cycle, by their ends, the vertex below first
    let closing = #{};
    let scans = 0;
    for e in input.edges {
        let u = e[0];
        let v = e[1];
        scans += if input.directed || u == v { 1 } else { 2 };
        if !input.directed && pre[u] < pre[v] {
            u = e[1];
            v = e[0];
        }
        if pre[v] <= pre[u] && post[u] <= post[v] {
            let key = `${u} ${v}`;
            closing[key] = if key in closing { closing[key] + 1 } else { 1 };
        }
    }
    if !input.directed {
        // one edge between a vertex and its parent is the tree's
        for v in 0..n {
            if output.parent[v] >= 0 {
                closing[`${v} ${output.parent[v]}`] -= 1;
                scans -= 1;
            }
        }
    }
    if scans != output.scans || output.events.len() != 2 * n + output.back {
        return false;
    }
    let open = [];
    let clock = 0;
    let finished = 0;
    let first = 0;
    for e in output.events {
        let v = e.vertex;
        let u = e.other;
        if v < 0 || v >= n {
            return false;
        }
        let top = if open.len() > 0 { open[open.len() - 1] } else { -1 };
        if e.event == "enter" {
            while first < n && pre[first] < clock {
                first += 1;
            }
            // a search begins at the start, and later ones at the first vertex not entered
            let root = if clock == 0 { input.start } else { first };
            if pre[v] != clock || output.parent[v] != u || u != top || e.depth != open.len()
                || (u == -1 && v != root) {
                return false;
            }
            open.push(v);
            clock += 1;
            continue;
        }
        if v != top || e.depth != open.len() - 1 {
            return false;
        }
        if e.event == "finish" {
            if post[v] != finished || u != output.parent[v] {
                return false;
            }
            open.pop();
            finished += 1;
        } else {
            let key = `${v} ${u}`;
            if e.event != "back" || !(key in closing) || closing[key] == 0 {
                return false;
            }
            closing[key] -= 1;
        }
    }
    clock == n && finished == n
}

// Independent of `run`, from the times alone: they are two orderings of the vertices; every tree
// edge nests the child's interval inside its parent's; and every edge either points to a vertex
// finished earlier or to an ancestor (a back edge, which `back` counts), so no edge was skipped.
// Undirected, every edge joins an ancestor and a descendant, and the edges off the forest are the
// back edges. `replays` holds the steps to these times.
fn check(input, output) {
    let n = input.vertices;
    let pre = output.pre;
    let post = output.post;
    let par = output.parent;
    if pre.len() != n || post.len() != n || par.len() != n || pre[input.start] != 0 {
        return false;
    }
    let seen_pre = [];
    seen_pre.pad(n, false);
    let seen_post = [];
    seen_post.pad(n, false);
    for v in 0..n {
        if pre[v] < 0 || pre[v] >= n || post[v] < 0 || post[v] >= n {
            return false;
        }
        if seen_pre[pre[v]] || seen_post[post[v]] {
            return false;
        }
        seen_pre[pre[v]] = true;
        seen_post[post[v]] = true;
    }
    let roots = 0;
    for v in 0..n {
        let p = par[v];
        if p < 0 {
            roots += 1;
            continue;
        }
        if !(pre[p] < pre[v] && post[v] < post[p]) {
            return false;
        }
        let joined = false;
        for e in input.edges {
            if (e[0] == p && e[1] == v) || (!input.directed && e[0] == v && e[1] == p) {
                joined = true;
                break;
            }
        }
        if !joined {
            return false;
        }
    }
    if roots != output.trees {
        return false;
    }
    let back = 0;
    for e in input.edges {
        let u = e[0];
        let v = e[1];
        let v_above_u = pre[v] <= pre[u] && post[u] <= post[v];
        let u_above_v = pre[u] <= pre[v] && post[v] <= post[u];
        if input.directed {
            if v_above_u {
                back += 1;
            } else if !(post[v] < post[u]) {
                return false;
            }
        } else if !(v_above_u || u_above_v) {
            return false;
        }
    }
    if !input.directed {
        back = input.edges.len() - (n - roots);
    }
    back == output.back && replays(input, output)
}
