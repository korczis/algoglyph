//! # Strong components (Kosaraju)
//!
//! Split the vertices of a directed graph into its strong components, the largest sets in which
//! every vertex reaches every other, by two plain searches: one against the edges to find an order,
//! one along them to collect the components.
//!
//! The first search is depth first over the reversed edges and writes down each vertex when it is
//! finished. The second takes the vertices in the opposite order, the last finished first; whatever
//! it reaches along the edges from a vertex not yet placed is one component. `component` gives each
//! vertex the number of its component in the order they are found, and no edge leads into a component
//! found later. Each row of `steps` is one vertex: finished in the first pass (component −1), then
//! taken in the second with its component. Both passes look at every edge once, so `edge_checks` is
//! twice the number of edges.

fn example() {
    #{
        vertices: 9,
        edges: [
            [0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 3], [5, 4], [5, 6], [6, 7], [7, 5], [1, 6],
            [8, 8],
        ],
    }
}

fn meta() {
    #{
        entry: "kosaraju-scc",
        params: #{
            vertices: #{ min: 1, max: 300, help: "the vertices are 0 to n − 1" },
            edges: #{ max_items: 3000, help: "directed edges [from, to]" },
        },
        examples: #{
            // no cycle: every vertex is a component of its own
            acyclic: #{ vertices: 4, edges: [[0, 1], [0, 2], [1, 3], [2, 3]] },
        },
    }
}

fn run(input) {
    let n = input.vertices;
    let along = [];
    let against = [];
    for v in 0..n {
        along.push([]);
        against.push([]);
    }
    for e in input.edges {
        if e.len() != 2 || e[0] < 0 || e[0] >= n || e[1] < 0 || e[1] >= n {
            throw "an edge is [from, to] with both ends in 0 to vertices − 1";
        }
        along[e[0]].push(e[1]);
        against[e[1]].push(e[0]);
    }
    let edge_checks = 0;
    let steps = [];
    let met = [];
    met.pad(n, false);
    let finished = [];
    for s in 0..n {
        if met[s] {
            continue;
        }
        met[s] = true;
        // the search's path, each vertex with the number of its edges looked at
        let path = [[s, 0]];
        while path.len() > 0 {
            let top = path.len() - 1;
            let u = path[top][0];
            let k = path[top][1];
            if k == against[u].len() {
                path.pop();
                finished.push(u);
                steps.push(#{ pass: "against", vertex: u, component: -1 });
                continue;
            }
            path[top][1] = k + 1;
            edge_checks += 1;
            let w = against[u][k];
            if !met[w] {
                met[w] = true;
                path.push([w, 0]);
            }
        }
    }
    let component = [];
    component.pad(n, -1);
    let components = [];
    for i in 0..n {
        let root = finished[n - 1 - i];
        if component[root] != -1 {
            continue;
        }
        let number = components.len();
        component[root] = number;
        let members = [];
        let waiting = [root];
        while waiting.len() > 0 {
            let u = waiting.pop();
            members.push(u);
            steps.push(#{ pass: "along", vertex: u, component: number });
            for w in along[u] {
                edge_checks += 1;
                if component[w] == -1 {
                    component[w] = number;
                    waiting.push(w);
                }
            }
        }
        members.sort();
        components.push(members);
    }
    let largest = 0;
    for c in components {
        largest = max(largest, c.len());
    }
    #{
        vertices: n,
        count: components.len(),
        largest: largest,
        edge_checks: edge_checks,
        component: component,
        components: components,
        finished: finished,
        steps: steps,
    }
}

// How many vertices of `root`'s component a search from `root` meets without leaving it.
fn met_inside(root, component, next) {
    let seen = [root];
    let i = 0;
    while i < seen.len() {
        for w in next[seen[i]] {
            if component[w] == component[root] && !seen.contains(w) {
                seen.push(w);
            }
        }
        i += 1;
    }
    seen.len()
}

// Independent of `run`: no edge leads into a component with a greater number, so two components never
// reach each other, and inside each one vertex reaches every other and is reached from every other. The
// steps finish every vertex once, then take every vertex once, component by component, and each
// component starts at the vertex finished last of those not yet taken.
fn check(input, output) {
    let n = input.vertices;
    let component = output.component;
    if output.vertices != n || component.len() != n || output.finished.len() != n
        || output.steps.len() != 2 * n || output.count != output.components.len()
        || output.edge_checks != 2 * input.edges.len() {
        return false;
    }
    let along = [];
    let against = [];
    let place = [];
    for v in 0..n {
        along.push([]);
        against.push([]);
        place.push(-1);
    }
    for e in input.edges {
        if component[e[1]] > component[e[0]] {
            return false;
        }
        along[e[0]].push(e[1]);
        against[e[1]].push(e[0]);
    }
    for i in 0..n {
        let v = output.finished[i];
        if v < 0 || v >= n || place[v] != -1
            || output.steps[i] != #{ pass: "against", vertex: v, component: -1 } {
            return false;
        }
        place[v] = i;
    }
    let next = n; // where the taken vertices of the next component begin among the steps
    let last = n - 1; // the vertex finished last of those not yet taken stands here or before
    let largest = 0;
    for c in 0..output.count {
        let members = output.components[c];
        let size = members.len();
        if size == 0 || next + size > 2 * n {
            return false;
        }
        while last >= 0 && component[output.finished[last]] < c {
            last -= 1;
        }
        let taken = [];
        for i in next..(next + size) {
            let s = output.steps[i];
            if s != #{ pass: "along", vertex: s.vertex, component: c } {
                return false;
            }
            taken.push(s.vertex);
        }
        let root = taken[0];
        taken.sort();
        if taken != members || last < 0 || root != output.finished[last] {
            return false;
        }
        let before = -1;
        for v in members {
            if v <= before || v >= n || component[v] != c {
                return false;
            }
            before = v;
        }
        if met_inside(root, component, along) != size || met_inside(root, component, against) != size {
            return false;
        }
        largest = max(largest, size);
        next += size;
    }
    next == 2 * n && output.largest == largest
}
