//! # Topological sort
//!
//! Order the vertices of a directed acyclic graph so that every edge points forward: run a
//! depth-first search from every vertex not yet visited and take the reverse of the order in
//! which the vertices finish.
//!
//! A vertex finishes only after everything it points to, and the k-th to finish takes place
//! n − 1 − k, so the last places fill first and the root of the last search takes place 0. Each
//! row of `events` is one vertex entered or finished, with its depth and, on finishing, its place;
//! the searches start from the vertices in increasing order and follow each vertex's edges in
//! the order they are listed, so every edge is examined once. An edge to a vertex still on the
//! search's path closes a cycle: then there is no topological order, the search stops and `cycle`
//! lists that cycle's vertices in edge order. `backward` counts the edges that point backward in
//! the order: 0 on every acyclic graph.

fn example() {
    #{
        vertices: 13,
        edges: [
            [2, 3], [0, 6], [0, 1], [2, 0], [11, 12], [9, 12], [9, 10], [9, 11], [3, 5], [8, 7],
            [5, 4], [0, 5], [6, 4], [6, 9], [7, 6],
        ],
    }
}

fn meta() {
    #{
        entry: "topological-sort",
        params: #{
            vertices: #{ min: 1, max: 300, help: "the vertices are 0 to n − 1" },
            edges: #{ max_items: 3000, help: "directed edges [from, to]" },
        },
        examples: #{
            // 1, 2 and 3 close a cycle behind a tail, so there is no order
            cycle: #{ vertices: 5, edges: [[0, 1], [1, 2], [2, 3], [3, 1], [3, 4]] },
        },
    }
}

fn run(input) {
    let n = input.vertices;
    let adj = [];
    for v in 0..n {
        adj.push([]);
    }
    for e in input.edges {
        if e.len() != 2 || e[0] < 0 || e[0] >= n || e[1] < 0 || e[1] >= n {
            throw "an edge is [from, to] with both ends in 0 to vertices − 1";
        }
        adj[e[0]].push(e[1]);
    }
    // 0 not yet visited, 1 on the search's path, 2 finished
    let state = [];
    state.pad(n, 0);
    let place = [];
    place.pad(n, -1);
    let finished = 0;
    let examined = 0;
    let searches = 0;
    let events = [];
    let cycle = [];
    for s in 0..n {
        if state[s] != 0 || cycle.len() > 0 {
            continue;
        }
        searches += 1;
        state[s] = 1;
        events.push(#{ vertex: s, event: "enter", depth: 0, place: -1 });
        let stack = [[s, 0]];
        while stack.len() > 0 {
            let top = stack.len() - 1;
            let u = stack[top][0];
            let k = stack[top][1];
            if k < adj[u].len() {
                stack[top][1] = k + 1;
                let w = adj[u][k];
                examined += 1;
                if state[w] == 0 {
                    state[w] = 1;
                    stack.push([w, 0]);
                    events.push(#{ vertex: w, event: "enter", depth: top + 1, place: -1 });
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
                    break;
                }
            } else {
                stack.pop();
                state[u] = 2;
                place[u] = n - 1 - finished;
                finished += 1;
                events.push(#{ vertex: u, event: "finish", depth: top, place: place[u] });
            }
        }
    }
    let acyclic = cycle.len() == 0;
    let order = [];
    if acyclic {
        order.pad(n, 0);
        for v in 0..n {
            order[place[v]] = v;
        }
    }
    let backward = 0;
    if acyclic {
        for e in input.edges {
            if place[e[0]] >= place[e[1]] {
                backward += 1;
            }
        }
    }
    #{
        acyclic: acyclic,
        vertices: n,
        edges: input.edges.len(),
        edges_examined: examined,
        searches: searches,
        backward: backward,
        order: order,
        place: if acyclic { place } else { [] },
        cycle: cycle,
        events: events,
    }
}

// Whether `events` tells a depth-first search that ends in the reported order or cycle, with the path
// on a stack. A finished vertex has had all its edges examined, one still on the path when a cycle
// stops the search those up to the first that leads to the vertex after it, and the last of the path
// those up to the first that leads back to the cycle's first; every other edge examined led to a
// finished vertex. The order in which a vertex's edges are tried is not judged beyond that.
fn replays(input, output) {
    let n = input.vertices;
    if output.vertices != n || output.edges != input.edges.len() {
        return false;
    }
    let out = [];
    for v in 0..n {
        out.push([]);
    }
    for e in input.edges {
        out[e[0]].push(e[1]);
    }
    let path = [];
    let entered = [];
    entered.pad(n, false);
    let done = [];
    done.pad(n, false);
    let finished = 0;
    let searches = 0;
    let examined = 0;
    let first = 0;
    for e in output.events {
        let v = e.vertex;
        if v < 0 || v >= n {
            return false;
        }
        if e.event == "enter" {
            while first < n && entered[first] {
                first += 1;
            }
            if entered[v] || e.depth != path.len() || e.place != -1 {
                return false;
            }
            if path.len() == 0 {
                searches += 1;
            }
            // a search begins at the first vertex not entered, and goes on along an edge
            if if path.len() == 0 { v != first } else { !out[path[path.len() - 1]].contains(v) } {
                return false;
            }
            entered[v] = true;
            path.push(v);
        } else {
            if e.event != "finish" || path.len() == 0 || path.pop() != v || e.depth != path.len()
                || e.place != n - 1 - finished {
                return false;
            }
            if output.acyclic && output.place[v] != e.place {
                return false;
            }
            for w in out[v] {
                if !done[w] {
                    return false;
                }
            }
            done[v] = true;
            finished += 1;
            examined += out[v].len();
        }
    }
    let c = output.cycle;
    if output.acyclic {
        if finished != n {
            return false;
        }
    } else {
        // the cycle is the end of the path
        if path.len() < c.len() || path.extract(path.len() - c.len()) != c {
            return false;
        }
        path.push(c[0]);
        for i in 1..path.len() {
            let u = path[i - 1];
            let k = out[u].index_of(path[i]);
            for w in out[u].extract(0, k) {
                if !done[w] {
                    return false;
                }
            }
            examined += k + 1;
        }
    }
    searches == output.searches && examined == output.edges_examined
}

// Independent of `run`: an order is a permutation of the vertices in which every edge points
// forward, and `place` is its inverse; a reported cycle is made of edges of the graph, the last
// vertex leading back to the first. Either is a certificate: a graph with a cycle has no such order.
// `replays` judges the search.
fn check(input, output) {
    let n = input.vertices;
    if output.acyclic {
        let o = output.order;
        if o.len() != n || output.cycle.len() != 0 {
            return false;
        }
        let pos = [];
        pos.pad(n, -1);
        for i in 0..n {
            let v = o[i];
            if v < 0 || v >= n || pos[v] != -1 {
                return false;
            }
            pos[v] = i;
        }
        for e in input.edges {
            if pos[e[0]] >= pos[e[1]] {
                return false;
            }
        }
        return output.backward == 0 && output.place == pos && replays(input, output);
    }
    let c = output.cycle;
    if c.len() == 0 {
        return false;
    }
    for i in 0..c.len() {
        let from = c[i];
        let to = c[(i + 1) % c.len()];
        if !input.edges.contains([from, to]) {
            return false;
        }
    }
    output.backward == 0 && output.order.len() == 0 && output.place.len() == 0 && replays(input, output)
}
