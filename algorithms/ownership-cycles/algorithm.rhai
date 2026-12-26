//! # Ownership cycles
//!
//! Find circular ownership in a directed graph of holdings, each edge a holding of `from` in `to`:
//! a depth-first search that colours each vertex white (unseen), grey (on the stack) or black
//! (finished), from every vertex still white in increasing order.
//!
//! An edge into a grey vertex closes a cycle, which is read off the stack, and a graph has a cycle
//! exactly when such an edge exists. Each vertex's edges are tried in the order they are listed.
//! `cycles` lists each cycle closed, its vertices in edge order from the vertex the closing edge
//! enters; `edges` the matching edge indices, the i-th running from the i-th vertex to the next,
//! the last back to the first. `acyclic` is true when no cycle was closed; `on_cycle` lists the
//! vertices of the cycles found. `steps` has one row per holding in the order they are examined, with
//! the colour of the company it leads to at that moment. A third number in an edge, a share, is
//! accepted and not used.

fn example() {
    #{
        vertices: 8,
        edges: [
            [0, 1], [1, 2], [2, 3], [3, 1], [2, 4], [4, 5], [5, 6], [6, 4], [6, 7], [0, 7],
        ],
    }
}

fn meta() {
    #{
        entry: "ownership-cycles",
        params: #{
            vertices: #{ min: 1, max: 240, help: "the companies are 0 to n − 1" },
            edges: #{ max_items: 2400, help: "holdings [owner, owned] or [owner, owned, share]" },
        },
        examples: #{
            acyclic: #{
                vertices: 6,
                edges: [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [4, 5]],
            },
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
    }
    let colour = [];
    colour.pad(n, 0);
    let via = [];
    via.pad(n, -1);
    let cycles = [];
    let cycle_edges = [];
    let on = [];
    on.pad(n, false);
    let scans = 0;
    let steps = [];
    for root in 0..n {
        if colour[root] != 0 {
            continue;
        }
        colour[root] = 1;
        let su = [root];
        let si = [0];
        while su.len() > 0 {
            let top = su.len() - 1;
            let u = su[top];
            if si[top] < out[u].len() {
                let e = out[u][si[top]];
                si[top] += 1;
                scans += 1;
                let v = ev[e];
                steps.push(#{ holding: e, from: u, to: v, colour: ["white", "grey", "black"][colour[v]] });
                if colour[v] == 0 {
                    colour[v] = 1;
                    via[v] = e;
                    su.push(v);
                    si.push(0);
                } else if colour[v] == 1 {
                    let cyc = [];
                    let es = [e];
                    let w = u;
                    while w != v {
                        cyc.push(w);
                        es.push(via[w]);
                        w = eu[via[w]];
                    }
                    cyc.push(v);
                    cyc.reverse();
                    es.reverse();
                    for x in cyc {
                        on[x] = true;
                    }
                    cycles.push(cyc);
                    cycle_edges.push(es);
                }
            } else {
                su.pop();
                si.pop();
                colour[u] = 2;
            }
        }
    }
    let on_cycle = [];
    for v in 0..n {
        if on[v] {
            on_cycle.push(v);
        }
    }
    #{
        cycles: cycles,
        edges: cycle_edges,
        count: cycles.len(),
        acyclic: cycles.len() == 0,
        on_cycle: on_cycle,
        scans: scans,
        steps: steps,
    }
}

// The search, followed along its own rows with no search made: a row whose owner is not on top of the
// stack finishes the companies above it, which must have no holding left; with the stack empty it
// starts at the first company still white. Each row is then the owner's next holding, its colour is
// the one the rows so far give, and a grey one is the holding that closes the next cycle listed.
fn search_replays(input, output) {
    let n = input.vertices;
    if output.steps.len() != input.edges.len() {
        return false;
    }
    let holdings = [];
    for v in 0..n {
        holdings.push([]);
    }
    for i in 0..input.edges.len() {
        holdings[input.edges[i][0]].push(i);
    }
    let next = [];
    next.pad(n, 0);
    let colour = [];
    colour.pad(n, "white");
    let stack = [];
    let root = 0;
    let closed = 0;
    for s in output.steps {
        while stack.len() > 0 && stack[stack.len() - 1] != s.from {
            let u = stack.pop();
            if next[u] != holdings[u].len() {
                return false;
            }
            colour[u] = "black";
        }
        if stack.len() == 0 {
            while root < n && (colour[root] != "white" || holdings[root].len() == 0) {
                // a company that holds nothing is finished as soon as it is met
                colour[root] = "black";
                root += 1;
            }
            if root != s.from {
                return false;
            }
            colour[root] = "grey";
            stack.push(root);
        }
        let u = s.from;
        if next[u] == holdings[u].len() {
            return false;
        }
        let e = holdings[u][next[u]];
        let v = input.edges[e][1];
        next[u] += 1;
        if s != #{ holding: e, from: u, to: v, colour: colour[v] } {
            return false;
        }
        if colour[v] == "white" {
            colour[v] = "grey";
            stack.push(v);
        } else if colour[v] == "grey" {
            if closed == output.count || output.edges[closed][output.edges[closed].len() - 1] != e {
                return false;
            }
            closed += 1;
        }
    }
    closed == output.count
}

// Independent of `run`: Kahn's algorithm, peeling vertices with no holding left into them, decides
// whether any cycle exists, with no search; the verdict must agree. Every reported cycle is a real
// closed walk on distinct vertices: its i-th edge runs from its i-th vertex to the next, the last
// back to the first. Last, the rows of the search are followed.
fn check(input, output) {
    let n = input.vertices;
    let indeg = [];
    indeg.pad(n, 0);
    let out = [];
    for v in 0..n {
        out.push([]);
    }
    for e in input.edges {
        indeg[e[1]] += 1;
        out[e[0]].push(e[1]);
    }
    let ready = [];
    for v in 0..n {
        if indeg[v] == 0 {
            ready.push(v);
        }
    }
    let peeled = 0;
    while ready.len() > 0 {
        let u = ready.pop();
        peeled += 1;
        for v in out[u] {
            indeg[v] -= 1;
            if indeg[v] == 0 {
                ready.push(v);
            }
        }
    }
    let acyclic = peeled == n;
    if acyclic != output.acyclic || acyclic != (output.cycles.len() == 0) {
        return false;
    }
    if output.edges.len() != output.cycles.len() || output.count != output.cycles.len() {
        return false;
    }
    let on = [];
    on.pad(n, false);
    for k in 0..output.cycles.len() {
        let c = output.cycles[k];
        let es = output.edges[k];
        if c.len() == 0 || es.len() != c.len() {
            return false;
        }
        let seen = [];
        seen.pad(n, false);
        for i in 0..c.len() {
            if seen[c[i]] {
                return false;
            }
            seen[c[i]] = true;
            on[c[i]] = true;
            let e = input.edges[es[i]];
            if e[0] != c[i] || e[1] != c[(i + 1) % c.len()] {
                return false;
            }
        }
    }
    let listed = [];
    for v in 0..n {
        if on[v] {
            listed.push(v);
        }
    }
    // every company is searched once, and each of its holdings examined then
    listed == output.on_cycle && output.scans == input.edges.len() && search_replays(input, output)
}
