//! # Strong components
//!
//! Split the vertices of a directed graph into its strong components, the largest sets in which
//! every vertex reaches every other along the edges: Tarjan's single depth-first search.
//!
//! Each vertex gets the next discovery number when the search enters it and waits on a second
//! stack. Its low link is the least discovery number met so far from its subtree through vertices
//! still waiting. A vertex left with its low link equal to its own number is the root of a
//! component, which is everything above it on the second stack and the root itself. The searches
//! start from the vertices in increasing order and follow each vertex's edges in the order they
//! are listed, so every edge is examined once.
//!
//! `component` gives each vertex the number of its component, counted in the order they are taken
//! off; `components` lists the members of each in increasing order. No edge leads into a component
//! taken off later, so the numbers read backward are a topological order of the components, and
//! `later` counts the edges that break this: 0 on every graph. `cyclic` lists the components that
//! hold a directed cycle: those of two or more vertices, and single vertices with an edge to
//! themselves. Each row of `events` is a vertex entered with its discovery number, a low link
//! lowered, or a vertex taken off with its component.

fn example() {
    #{
        vertices: 10,
        edges: [
            [0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 3], [1, 6], [6, 7], [7, 6],
            [7, 5], [8, 8], [8, 0], [9, 8],
        ],
    }
}

fn meta() {
    #{
        entry: "tarjan-scc",
        params: #{
            vertices: #{ min: 1, max: 300, help: "the vertices are 0 to n − 1" },
            edges: #{ max_items: 3000, help: "directed edges [from, to]" },
        },
        examples: #{
            // no cycle: every vertex is a component of its own
            acyclic: #{ vertices: 5, edges: [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4]] },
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
    let found = [];
    found.pad(n, -1);
    let low = [];
    low.pad(n, -1);
    // −1 until the vertex is taken off the waiting stack
    let component = [];
    component.pad(n, -1);
    let waiting = [];
    let clock = 0;
    let count = 0;
    let examined = 0;
    let searches = 0;
    let most_waiting = 0;
    let events = [];
    for s in 0..n {
        if found[s] != -1 {
            continue;
        }
        searches += 1;
        let path = [];
        let next = s;
        loop {
            if next != -1 {
                found[next] = clock;
                low[next] = clock;
                events.push(#{ vertex: next, event: "enter", depth: path.len(), value: clock });
                clock += 1;
                waiting.push(next);
                if waiting.len() > most_waiting {
                    most_waiting = waiting.len();
                }
                path.push([next, 0]);
                next = -1;
            }
            let top = path.len() - 1;
            let u = path[top][0];
            let k = path[top][1];
            if k < adj[u].len() {
                path[top][1] = k + 1;
                let w = adj[u][k];
                examined += 1;
                if found[w] == -1 {
                    next = w;
                } else if component[w] == -1 && found[w] < low[u] {
                    low[u] = found[w];
                    events.push(#{ vertex: u, event: "lower", depth: top, value: low[u] });
                }
                continue;
            }
            path.pop();
            if low[u] == found[u] {
                loop {
                    let w = waiting.pop();
                    component[w] = count;
                    events.push(#{ vertex: w, event: "take", depth: top, value: count });
                    if w == u {
                        break;
                    }
                }
                count += 1;
            }
            if top == 0 {
                break;
            }
            let parent = path[top - 1][0];
            if low[u] < low[parent] {
                low[parent] = low[u];
                events.push(#{ vertex: parent, event: "lower", depth: top - 1, value: low[u] });
            }
        }
    }
    let components = [];
    for c in 0..count {
        components.push([]);
    }
    for v in 0..n {
        components[component[v]].push(v);
    }
    let holds = [];
    holds.pad(count, false);
    let largest = 0;
    for c in 0..count {
        let size = components[c].len();
        if size > 1 {
            holds[c] = true;
        }
        if size > largest {
            largest = size;
        }
    }
    let between = 0;
    let later = 0;
    for e in input.edges {
        let a = component[e[0]];
        let b = component[e[1]];
        if a != b {
            between += 1;
        }
        if b > a {
            later += 1;
        }
        if e[0] == e[1] {
            holds[a] = true;
        }
    }
    let cyclic = [];
    for c in 0..count {
        if holds[c] {
            cyclic.push(c);
        }
    }
    #{
        vertices: n,
        edges: input.edges.len(),
        count: count,
        largest: largest,
        edges_examined: examined,
        searches: searches,
        most_waiting: most_waiting,
        between: between,
        later: later,
        component: component,
        components: components,
        cyclic: cyclic,
        events: events,
    }
}

// How many vertices of `root`'s component a search from `root` meets without leaving it.
fn met(root, component, next) {
    let seen = [];
    seen.pad(component.len(), false);
    seen[root] = true;
    let queue = [root];
    let i = 0;
    while i < queue.len() {
        for w in next[queue[i]] {
            if !seen[w] && component[w] == component[root] {
                seen[w] = true;
                queue.push(w);
            }
        }
        i += 1;
    }
    queue.len()
}

// Independent of `run`: no edge leads into a component with a greater number, so no path does and
// two components never reach each other; and inside each component one vertex reaches every other
// and is reached from every other, so all of them reach each other. The two together are what a
// strong component is.
fn check(input, output) {
    let n = input.vertices;
    let component = output.component;
    let k = output.components.len();
    if component.len() != n || output.count != k {
        return false;
    }
    let listed = 0;
    for c in 0..k {
        let last = -1;
        for v in output.components[c] {
            if v <= last || v >= n || component[v] != c {
                return false;
            }
            last = v;
            listed += 1;
        }
        if last == -1 {
            return false;
        }
    }
    if listed != n {
        return false;
    }
    let ahead = [];
    let back = [];
    let holds = [];
    for v in 0..n {
        ahead.push([]);
        back.push([]);
    }
    for c in 0..k {
        holds.push(output.components[c].len() > 1);
    }
    for e in input.edges {
        if component[e[1]] > component[e[0]] {
            return false;
        }
        ahead[e[0]].push(e[1]);
        back[e[1]].push(e[0]);
        if e[0] == e[1] {
            holds[component[e[0]]] = true;
        }
    }
    let cyclic = [];
    for c in 0..k {
        let members = output.components[c];
        if met(members[0], component, ahead) != members.len()
            || met(members[0], component, back) != members.len() {
            return false;
        }
        if holds[c] {
            cyclic.push(c);
        }
    }
    output.later == 0 && output.cyclic == cyclic
}
