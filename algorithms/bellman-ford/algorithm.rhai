//! # Bellman–Ford
//!
//! Shortest distances from one source in a directed graph whose edge weights may be negative: in
//! rounds, relax every edge out of a reached vertex, lowering the distance at its head wherever
//! the edge offers a shorter way, until a round changes nothing.
//!
//! After round k every vertex whose shortest path has at most k edges has its final distance, so
//! with no negative cycle reachable V − 1 rounds always suffice and the rounds end early with one
//! that changes nothing. A V-th round that still lowers a distance reveals a negative cycle; it is
//! found by walking the parent edges back from the vertex that round lowered last, and `cycle`
//! lists it in edge order. Each row of `by_round` is one round: the edges relaxed, the vertices
//! reached for the first time, and the total decrease of the distances that were already finite.
//! `dist` is null where the source does not reach; `parent` is the vertex each distance came
//! from, −1 for the source and the unreached.

fn example() {
    #{
        vertices: 8,
        source: 0,
        edges: [
            [4, 5, 35], [5, 4, 35], [4, 7, 37], [5, 7, 28], [7, 5, 28], [5, 1, 32], [0, 4, 38],
            [0, 2, 26], [7, 3, 39], [1, 3, 29], [2, 7, 34], [6, 2, -120], [3, 6, 52], [6, 0, -140],
            [6, 4, -125],
        ],
    }
}

fn meta() {
    #{
        entry: "bellman-ford",
        params: #{
            vertices: #{ min: 1, max: 100, help: "the vertices are 0 to n − 1" },
            source: #{ min: 0, max: 99, help: "the vertex the distances are measured from" },
            edges: #{
                max_items: 2000,
                help: "directed edges [from, to, weight], |weight| ≤ 1,000,000",
            },
        },
        examples: #{
            negative_cycle: #{
                vertices: 8,
                source: 0,
                edges: [
                    [4, 5, 35], [5, 4, -66], [4, 7, 37], [5, 7, 28], [7, 5, 28], [5, 1, 32],
                    [0, 4, 38], [0, 2, 26], [7, 3, 39], [1, 3, 29], [2, 7, 34], [6, 2, 40],
                    [3, 6, 52], [6, 0, 58], [6, 4, 93],
                ],
            },
            // no edge enters vertex 2, so its distance is null
            unreachable: #{ vertices: 3, source: 0, edges: [[0, 1, 4], [2, 1, 1]] },
        },
    }
}

fn run(input) {
    let n = input.vertices;
    let s = input.source;
    if s >= n {
        throw "the source is one of the vertices 0 to vertices − 1";
    }
    for e in input.edges {
        if e.len() != 3 || e[0] < 0 || e[0] >= n || e[1] < 0 || e[1] >= n {
            throw "an edge is [from, to, weight] with both ends in 0 to vertices − 1";
        }
        if e[2] < -1_000_000 || e[2] > 1_000_000 {
            throw "an edge weight lies in −1,000,000 to 1,000,000";
        }
    }
    let none = ();
    let dist = [];
    dist.pad(n, none);
    let parent = [];
    parent.pad(n, -1);
    dist[s] = 0;
    let by_round = [];
    let checks = 0;
    let relaxations = 0;
    let last = -1;
    let negative = false;
    for round in 1..=n {
        let relaxed = 0;
        let reached = 0;
        let decrease = 0;
        for e in input.edges {
            let du = dist[e[0]];
            if type_of(du) == "()" {
                continue;
            }
            checks += 1;
            let old = dist[e[1]];
            let via = du + e[2];
            if type_of(old) == "()" {
                reached += 1;
            } else if via < old {
                decrease += old - via;
            } else {
                continue;
            }
            dist[e[1]] = via;
            parent[e[1]] = e[0];
            relaxed += 1;
            last = e[1];
        }
        relaxations += relaxed;
        by_round.push(#{ round: round, relaxed: relaxed, reached: reached, decrease: decrease });
        if relaxed == 0 {
            break;
        }
        if round == n {
            negative = true;
        }
    }
    let cycle = [];
    if negative {
        let x = last;
        for i in 0..n {
            x = parent[x];
            if x < 0 {
                throw "the parent walk left the graph; no cycle was found";
            }
        }
        let back = [x];
        let y = parent[x];
        while y != x {
            back.push(y);
            y = parent[y];
        }
        let k = back.len();
        while k > 0 {
            k -= 1;
            cycle.push(back[k]);
        }
    }
    let reached = 0;
    for d in dist {
        if type_of(d) != "()" {
            reached += 1;
        }
    }
    let decrease_by_round = [];
    for r in by_round {
        decrease_by_round.push(r.decrease);
    }
    #{
        status: if negative { "negative_cycle" } else { "ok" },
        rounds: by_round.len(),
        reached: reached,
        edge_checks: checks,
        relaxations: relaxations,
        dist: dist,
        parent: parent,
        cycle: cycle,
        decrease_by_round: decrease_by_round,
        by_round: by_round,
    }
}

// The rows of `by_round` and the totals over them. Which vertices a round reaches first, and so how
// many edges it looks at, depends on the order of the edges and not on their weights: it is counted
// again exactly, without distances. How many edges a round relaxed and by how much it lowered the
// distances is known only to the rounds themselves, so those two are held between bounds. In a round,
// each relaxation reaches a vertex or takes at least 1 off a distance. Over all rounds, the decrease
// is what the first distances were above the last ones, and a first distance is the weight of the
// edge plus its tail's distance then: at most the tail's first, at least its last.
fn rounds_add_up(input, output) {
    let n = input.vertices;
    let d = output.dist;
    let rows = output.by_round;
    let negative = output.status == "negative_cycle";
    if rows.len() != output.rounds || output.decrease_by_round.len() != rows.len()
        || rows.len() > n || (negative && rows.len() != n) {
        return false;
    }
    // most[v]: the weight of the way v was first reached by, the most its first distance can be
    let most = [];
    most.pad(n, ());
    most[input.source] = 0;
    let above = -d[input.source];
    let below = above;
    let met = 1;
    let from_all = 0;
    for e in input.edges {
        if type_of(d[e[0]]) != "()" {
            from_all += 1;
        }
    }
    let checks = 0;
    let relaxed = 0;
    let decrease = 0;
    for k in 0..rows.len() {
        let row = rows[k];
        let fresh = 0;
        let looked = 0;
        if met == output.reached {
            looked = from_all;
        } else {
            for e in input.edges {
                if type_of(most[e[0]]) == "()" {
                    continue;
                }
                looked += 1;
                if type_of(most[e[1]]) == "()" {
                    most[e[1]] = most[e[0]] + e[2];
                    above += most[e[1]] - d[e[1]];
                    below += d[e[0]] + e[2] - d[e[1]];
                    fresh += 1;
                }
            }
        }
        met += fresh;
        checks += looked;
        relaxed += row.relaxed;
        decrease += row.decrease;
        let lowered = row.relaxed - fresh;
        // only the round that ends the search changes nothing, and with a negative cycle none does
        let ends = !negative && k == rows.len() - 1;
        if row.round != k + 1 || row.reached != fresh || row.decrease != output.decrease_by_round[k]
            || lowered < 0 || row.relaxed > looked || (row.relaxed == 0) != ends
            || row.decrease < lowered || (lowered == 0 && row.decrease != 0) {
            return false;
        }
    }
    met == output.reached && checks == output.edge_checks && relaxed == output.relaxations
        && decrease >= below && decrease <= above
}

// Independent of `run`. The vertices with a distance are exactly those a graph search from the
// source reaches. Without a negative cycle: the source is at 0, no edge can still relax, and
// every other distance is its parent's plus a real edge's weight, along parents that lead back to
// the source. With one: the reported cycle is made of edges of the graph, reachable from the
// source, and its weight is negative. `rounds_add_up` judges the rows of the rounds.
fn check(input, output) {
    let n = input.vertices;
    let s = input.source;
    let out = [];
    for v in 0..n {
        out.push([]);
    }
    for e in input.edges {
        out[e[0]].push(e);
    }
    let seen = [];
    seen.pad(n, false);
    seen[s] = true;
    let todo = [s];
    while todo.len() > 0 {
        let u = todo.pop();
        for e in out[u] {
            if !seen[e[1]] {
                seen[e[1]] = true;
                todo.push(e[1]);
            }
        }
    }
    let d = output.dist;
    if d.len() != n || output.parent.len() != n {
        return false;
    }
    let reached = 0;
    for v in 0..n {
        if seen[v] == (type_of(d[v]) == "()") {
            return false;
        }
        if seen[v] {
            reached += 1;
        }
    }
    if output.reached != reached || !rounds_add_up(input, output) {
        return false;
    }
    if output.status == "negative_cycle" {
        let c = output.cycle;
        if c.len() == 0 || !seen[c[0]] {
            return false;
        }
        let weight = 0;
        for i in 0..c.len() {
            let from = c[i];
            let to = c[(i + 1) % c.len()];
            let best = ();
            for e in out[from] {
                if e[1] == to && (type_of(best) == "()" || e[2] < best) {
                    best = e[2];
                }
            }
            if type_of(best) == "()" {
                return false;
            }
            weight += best;
        }
        if weight >= 0 {
            return false;
        }
        // the cycle was read off the parents, and a distance was its parent's plus the edge's weight
        // when it was set; the parent's may have fallen since
        for i in 0..c.len() {
            if output.parent[c[(i + 1) % c.len()]] != c[i] {
                return false;
            }
        }
        for v in 0..n {
            let p = output.parent[v];
            if p == -1 && (v == s || !seen[v]) {
                continue;
            }
            if p < 0 || p >= n || !seen[p] {
                return false;
            }
            let led = false;
            for e in out[p] {
                if e[1] == v && d[p] + e[2] <= d[v] {
                    led = true;
                }
            }
            if !led {
                return false;
            }
        }
        return true;
    }
    if output.status != "ok" || d[s] != 0 || output.cycle.len() != 0 {
        return false;
    }
    for e in input.edges {
        if seen[e[0]] && d[e[0]] + e[2] < d[e[1]] {
            return false;
        }
    }
    for v in 0..n {
        if v == s || !seen[v] {
            if output.parent[v] != -1 {
                return false;
            }
            continue;
        }
        let p = output.parent[v];
        if p < 0 || p >= n || !seen[p] {
            return false;
        }
        let tight = false;
        for e in out[p] {
            if e[1] == v && d[p] + e[2] == d[v] {
                tight = true;
            }
        }
        if !tight {
            return false;
        }
        // the parents lead back to the source, so the distance is a real path's weight
        let x = v;
        let steps = 0;
        while x != s && x >= 0 && steps < n {
            x = output.parent[x];
            steps += 1;
        }
        if x != s {
            return false;
        }
    }
    true
}
