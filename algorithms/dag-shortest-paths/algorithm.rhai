//! # Shortest paths in a DAG
//!
//! Shortest distances from one source in a directed graph without cycles, whose edge weights may be
//! negative: put the vertices in a topological order, then relax the edges out of each reached
//! vertex once, in that order.
//!
//! Every edge points forward in the order, so when a vertex's turn comes nothing can lower its
//! distance any more, and one pass is enough. The order is Kahn's: the vertices no edge enters in
//! increasing order, then each vertex once its last predecessor has been taken. A graph with a
//! directed cycle has no such order and is refused. `dist` is null where the source does not reach;
//! `parent` is the vertex each distance came from, −1 for the source and the unreached. Each row of
//! `steps` is one reached vertex in its turn: its final distance, the edges out of it, and how many
//! of them offered a shorter way.

fn example() {
    #{
        vertices: 7,
        source: 1,
        edges: [
            [1, 4, 5], [1, 2, 3], [2, 4, -4], [2, 6, 7], [4, 3, 2], [6, 3, -6], [3, 5, 1], [4, 5, 9],
            [0, 2, 1],
        ],
    }
}

fn meta() {
    #{
        entry: "dag-shortest-paths",
        params: #{
            vertices: #{ min: 1, max: 300, help: "the vertices are 0 to n − 1" },
            source: #{ min: 0, max: 299, help: "the vertex the distances are measured from" },
            edges: #{
                max_items: 3000,
                help: "directed edges [from, to, weight], |weight| ≤ 1,000,000, without a cycle",
            },
        },
        examples: #{
            // the source is the last in the order: it reaches only itself
            sink: #{ vertices: 3, source: 2, edges: [[0, 1, 4], [1, 2, -1]] },
        },
    }
}

fn run(input) {
    let n = input.vertices;
    if input.source >= n {
        throw "the source is one of the vertices 0 to vertices − 1";
    }
    let out = [];
    for v in 0..n {
        out.push([]);
    }
    let entering = [];
    entering.pad(n, 0);
    for e in input.edges {
        if e.len() != 3 || e[0] < 0 || e[0] >= n || e[1] < 0 || e[1] >= n {
            throw "an edge is [from, to, weight] with both ends in 0 to vertices − 1";
        }
        if e[2] < -1_000_000 || e[2] > 1_000_000 {
            throw "an edge weight lies in −1,000,000 to 1,000,000";
        }
        out[e[0]].push(e);
        entering[e[1]] += 1;
    }
    let order = [];
    for v in 0..n {
        if entering[v] == 0 {
            order.push(v);
        }
    }
    let taken = 0;
    while taken < order.len() {
        for e in out[order[taken]] {
            entering[e[1]] -= 1;
            if entering[e[1]] == 0 {
                order.push(e[1]);
            }
        }
        taken += 1;
    }
    if order.len() < n {
        throw "the graph has a directed cycle, so its vertices have no topological order";
    }
    let none = ();
    let dist = [];
    dist.pad(n, none);
    dist[input.source] = 0;
    let parent = [];
    parent.pad(n, -1);
    let steps = [];
    let edge_checks = 0;
    let relaxations = 0;
    for u in order {
        if type_of(dist[u]) == "()" {
            continue;
        }
        let shorter = 0;
        for e in out[u] {
            let via = dist[u] + e[2];
            let old = dist[e[1]];
            if type_of(old) == "()" || via < old {
                dist[e[1]] = via;
                parent[e[1]] = u;
                shorter += 1;
            }
        }
        edge_checks += out[u].len();
        relaxations += shorter;
        steps.push(#{ vertex: u, distance: dist[u], edges: out[u].len(), shorter: shorter });
    }
    #{
        order: order,
        reached: steps.len(),
        edge_checks: edge_checks,
        relaxations: relaxations,
        dist: dist,
        parent: parent,
        steps: steps,
    }
}

// Independent of `run`: the order holds every vertex once and every edge points forward in it, and
// each vertex stands where its last predecessor lets it in. The distances are then judged backwards,
// each from the edges that enter its vertex: the least offer of a reached tail, none where no tail is
// reached, and the parent is the first in the order to make that offer. The steps are the reached
// vertices in order; an edge offered a shorter way when its offer is below every earlier one.
fn check(input, output) {
    let n = input.vertices;
    let s = input.source;
    let d = output.dist;
    if output.order.len() != n || d.len() != n || output.parent.len() != n || d[s] != 0 {
        return false;
    }
    let place = [];
    place.pad(n, -1);
    for i in 0..n {
        let v = output.order[i];
        if v < 0 || v >= n || place[v] != -1 {
            return false;
        }
        place[v] = i;
    }
    // the edges into each vertex as [place of the tail, offer], and the place of the last tail
    let into = [];
    let last = [];
    for v in 0..n {
        into.push([]);
        last.push(-1);
    }
    let leaving = [];
    leaving.pad(n, 0);
    for e in input.edges {
        if place[e[0]] >= place[e[1]] {
            return false;
        }
        last[e[1]] = max(last[e[1]], place[e[0]]);
        leaving[e[0]] += 1;
        if type_of(d[e[0]]) != "()" {
            into[e[1]].push([place[e[0]], d[e[0]] + e[2]]);
        }
    }
    for i in 1..n {
        let before = output.order[i - 1];
        let v = output.order[i];
        if last[before] > last[v] || (last[v] == -1 && before > v) {
            return false;
        }
    }
    let shorter = [];
    shorter.pad(n, 0);
    for v in 0..n {
        let offers = into[v];
        // stable by the place of the tail: edges of one tail keep the order they are listed in
        offers.sort(|a, b| a[0] - b[0]);
        let least = ();
        let from = -1;
        for o in offers {
            if type_of(least) == "()" || o[1] < least {
                least = o[1];
                from = output.order[o[0]];
                shorter[from] += 1;
            }
        }
        if output.parent[v] != from || (v != s && d[v] != least) || (v == s && from != -1) {
            return false;
        }
    }
    let rows = [];
    let edges = 0;
    let improved = 0;
    for v in output.order {
        if type_of(d[v]) != "()" {
            rows.push(#{ vertex: v, distance: d[v], edges: leaving[v], shorter: shorter[v] });
            edges += leaving[v];
            improved += shorter[v];
        }
    }
    output.steps == rows && output.reached == rows.len() && output.edge_checks == edges
        && output.relaxations == improved
}
