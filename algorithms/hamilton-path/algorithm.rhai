//! # Hamilton path
//!
//! Find a path through every vertex of an undirected graph exactly once, by backtracking: extend
//! the path by a neighbour not on it, undo when stuck, from each start in turn until a path covers
//! every vertex or every possibility is exhausted.
//!
//! The neighbours are tried fewest onward choices first (ties by edge index). With `prune` on, two
//! cuts remove only branches that cannot succeed, so the search stays exhaustive: a path whose end
//! no longer reaches every vertex off the path is abandoned, and when a vertex of degree one exists
//! (it must be an end) only such vertices are tried as starts; three or more of them, or a vertex
//! with no edge, mean there is no path. The problem is NP-complete, so the search is bounded:
//! `status` is `found`, `none` when every branch was tried, or `stopped` when `max_steps` path
//! extensions and retreats ran out first. `steps` counts them, `path` lists the vertices and
//! `edges` the edge indices between them. `moves` tells the first 500 moves of the search: a start,
//! an extension or a retreat, the vertex it concerns and how long the path is after it.

fn example() {
    #{
        vertices: 16,
        prune: true,
        max_steps: 200000,
        edges: [
            [0, 1], [0, 4], [1, 2], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 8], [5, 6],
            [5, 9], [6, 7], [6, 10], [7, 11], [8, 9], [8, 12], [9, 10], [9, 13], [10, 11],
            [10, 14], [11, 15], [12, 13], [13, 14], [14, 15],
        ],
    }
}

fn meta() {
    #{
        entry: "hamilton-path",
        params: #{
            vertices: #{ min: 1, max: 36, help: "the vertices are 0 to n − 1" },
            prune: #{ help: "cut the branches that cannot succeed" },
            max_steps: #{ min: 1, max: 2000000, help: "path extensions and retreats before stopping" },
            edges: #{ max_items: 700, help: "undirected edges [from, to]" },
        },
        examples: #{
            star: #{
                vertices: 5,
                prune: true,
                max_steps: 200000,
                edges: [[0, 1], [0, 2], [0, 3], [0, 4]],
            },
        },
    }
}

// Whether every vertex off the path is reached from the path's end through vertices off it.
fn still_connected(out, eu, ev, on, end, left) {
    if left == 0 {
        return true;
    }
    let seen = [];
    seen.pad(on.len(), false);
    let count = 0;
    let stack = [end];
    while stack.len() > 0 {
        let u = stack.pop();
        for e in out[u] {
            let v = if eu[e] == u { ev[e] } else { eu[e] };
            if on[v] || seen[v] {
                continue;
            }
            seen[v] = true;
            count += 1;
            stack.push(v);
        }
    }
    count == left
}

// The edges out of v to vertices off the path, fewest onward choices first, ties by edge index.
fn choices(out, eu, ev, on, v) {
    let keys = [];
    let list = [];
    for e in out[v] {
        let w = if eu[e] == v { ev[e] } else { eu[e] };
        if on[w] {
            continue;
        }
        let free = 0;
        for f in out[w] {
            let x = if eu[f] == w { ev[f] } else { eu[f] };
            if !on[x] {
                free += 1;
            }
        }
        let i = list.len();
        while i > 0 && (keys[i - 1] > free || (keys[i - 1] == free && list[i - 1] > e)) {
            i -= 1;
        }
        keys.insert(i, free);
        list.insert(i, e);
    }
    list
}

fn run(input) {
    let n = input.vertices;
    let prune = input.prune;
    let budget = input.max_steps;
    if n < 1 {
        throw "a graph has at least one vertex";
    }
    let eu = [];
    let ev = [];
    let out = [];
    for v in 0..n {
        out.push([]);
    }
    let deg = [];
    deg.pad(n, 0);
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
        deg[e[0]] += 1;
        deg[e[1]] += 1;
    }
    let leaves = [];
    let isolated = false;
    for v in 0..n {
        if deg[v] == 1 {
            leaves.push(v);
        }
        if deg[v] == 0 {
            isolated = true;
        }
    }
    let steps = 0;
    let moves = [];
    if prune && n > 1 && (leaves.len() > 2 || isolated) {
        return #{ status: "none", path: [], edges: [], steps: steps, moves: moves };
    }
    let starts = [];
    if prune && leaves.len() > 0 {
        starts = leaves;
    } else {
        for v in 0..n {
            starts.push(v);
        }
    }
    let on = [];
    on.pad(n, false);
    for start in starts {
        let path = [start];
        let edges = [];
        on[start] = true;
        moves.tell("start", start, 1);
        let options = [];
        if !prune || still_connected(out, eu, ev, on, start, n - 1) {
            options.push(choices(out, eu, ev, on, start));
        } else {
            options.push([]);
        }
        while path.len() > 0 {
            if path.len() == n {
                return #{ status: "found", path: path, edges: edges, steps: steps, moves: moves };
            }
            if steps >= budget {
                return #{ status: "stopped", path: [], edges: [], steps: steps, moves: moves };
            }
            let top = options.len() - 1;
            if options[top].len() == 0 {
                let v = path.pop();
                options.pop();
                on[v] = false;
                if edges.len() > 0 {
                    edges.pop();
                }
                steps += 1;
                moves.tell("retreat", v, path.len());
                continue;
            }
            let e = options[top].shift();
            let u = path[path.len() - 1];
            let v = if eu[e] == u { ev[e] } else { eu[e] };
            on[v] = true;
            path.push(v);
            edges.push(e);
            steps += 1;
            moves.tell("extend", v, path.len());
            if !prune || still_connected(out, eu, ev, on, v, n - path.len()) {
                options.push(choices(out, eu, ev, on, v));
            } else {
                options.push([]);
            }
        }
    }
    #{ status: "none", path: [], edges: [], steps: steps, moves: moves }
}

// One more row of the trace, while it has fewer than 500.
fn tell(action, vertex, length) {
    if this.len() < 500 {
        this.push(#{ action: action, vertex: vertex, length: length });
    }
}

// The moves followed one by one: a start with no path, an extension along an edge to a vertex off the
// path, a retreat from its end, each leaving a path as long as told. A trace that was not cut short
// makes as many moves as steps were counted and leaves the path reported.
fn moves_hold(input, output) {
    let path = [];
    let counted = 0;
    for m in output.moves {
        let end = path.len() - 1;
        let right = switch m.action {
            "start" => end < 0,
            "extend" => end >= 0 && !path.contains(m.vertex) && joined(input.edges, path[end], m.vertex),
            _ => m.action == "retreat" && end >= 0 && path[end] == m.vertex,
        };
        if !right {
            return false;
        }
        if m.action == "retreat" {
            path.pop();
        } else {
            path.push(m.vertex);
        }
        if m.action != "start" {
            counted += 1;
        }
        if m.length != path.len() {
            return false;
        }
    }
    if output.moves.len() >= 500 {
        return output.moves.len() == 500 && counted <= output.steps;
    }
    counted == output.steps && (output.status == "stopped" || path == output.path)
}

fn joined(edges, u, v) {
    edges.some(|e| (e[0] == u && e[1] == v) || (e[0] == v && e[1] == u))
}

// What the number of steps must satisfy. A start given up took one retreat more than extensions, an
// odd number of steps; the start of a path found took n − 1 extensions more than retreats. So the
// starts tried give the least number of steps and whether it is even. How often the search went
// wrong in between only the search can tell, up to the budget.
fn steps_add_up(input, output) {
    let n = input.vertices;
    let deg = [];
    deg.pad(n, 0);
    for e in input.edges {
        deg[e[0]] += 1;
        deg[e[1]] += 1;
    }
    let leaves = deg.filter(|d| d == 1).len();
    let found = output.status == "found";
    if input.prune && n > 1 && (leaves > 2 || deg.contains(0)) {
        // no start is tried
        return !found && output.steps == 0;
    }
    let least = 0;
    for v in 0..n {
        if found && v == output.path[0] {
            least += n - 1;
            break;
        }
        if !input.prune || leaves == 0 || deg[v] == 1 {
            least += 1;
        }
    }
    output.steps >= least && output.steps <= input.max_steps && (output.steps - least) % 2 == 0
}

// Independent of `run`. A path found is checked directly: every vertex once, each edge joining
// the two vertices around it. A verdict of none is checked, on graphs of up to 14 vertices, by a
// dynamic programme over vertex sets (Held–Karp reachability, no search order): no set of all the
// vertices has a path ending anywhere. Above 14 vertices a verdict of none is not re-derived here.
// A search stopped only when it had used every step it was given. Otherwise `steps` is held to what
// `steps_add_up` proves of it. The moves are followed last.
fn check(input, output) {
    let n = input.vertices;
    if output.status == "stopped" {
        return output.path.len() == 0 && output.edges.len() == 0 && output.steps == input.max_steps
            && moves_hold(input, output);
    }
    if output.status == "found" {
        let p = output.path;
        if p.len() != n || output.edges.len() != n - 1 {
            return false;
        }
        let seen = [];
        seen.pad(n, false);
        for v in p {
            if v < 0 || v >= n || seen[v] {
                return false;
            }
            seen[v] = true;
        }
        for i in 0..(n - 1) {
            let e = input.edges[output.edges[i]];
            if !((e[0] == p[i] && e[1] == p[i + 1]) || (e[1] == p[i] && e[0] == p[i + 1])) {
                return false;
            }
        }
        return steps_add_up(input, output) && moves_hold(input, output);
    }
    if output.status != "none" || output.path.len() != 0 || output.edges.len() != 0 {
        return false;
    }
    if !steps_add_up(input, output) {
        return false;
    }
    if n > 14 {
        return moves_hold(input, output);
    }
    let adj = [];
    adj.pad(n, 0);
    for e in input.edges {
        if e[0] != e[1] {
            adj[e[0]] = adj[e[0]] | (1 << e[1]);
            adj[e[1]] = adj[e[1]] | (1 << e[0]);
        }
    }
    let full = (1 << n) - 1;
    // ends[set]: the vertices a path through exactly `set` can end at
    let ends = [];
    ends.pad(full + 1, 0);
    for v in 0..n {
        ends[1 << v] = 1 << v;
    }
    for set in 1..(full + 1) {
        let at = ends[set];
        if at == 0 {
            continue;
        }
        for v in 0..n {
            if ((at >> v) & 1) == 1 {
                let grow = adj[v] & (full ^ set);
                for w in 0..n {
                    if ((grow >> w) & 1) == 1 {
                        ends[set | (1 << w)] = ends[set | (1 << w)] | (1 << w);
                    }
                }
            }
        }
    }
    ends[full] == 0 && moves_hold(input, output)
}
