//! # Kahn's algorithm and parallel waves
//!
//! Remove every vertex without incoming edges at once, again and again: each round is a wave whose
//! vertices depend on nothing among themselves and can be done in parallel.
//!
//! An edge [from, to] says that `to` depends on `from`. The first wave is the vertices nothing leads
//! into. Removing a wave takes away the edges that leave it, and the vertices left without an
//! incoming edge are the next wave. The wave of a vertex is the number of edges on the longest chain
//! of dependencies that ends at it, so nothing can be done earlier than its wave and nothing in it
//! has to wait longer.
//!
//! A vertex on a directed cycle, or behind one, never loses its last incoming edge: its `wave` is −1
//! and it is listed in `left`. `cycle` then names one cycle, each vertex with an edge to the next and
//! the last with an edge to the first; it is found by walking back from the smallest vertex left,
//! each time along the first edge from another vertex left. `waves` lists the vertices of each wave in
//! increasing order, and `widest` is the size of the largest: the most that can run at once if each
//! takes one step. Each row of `events` is a vertex freed, its last incoming edge gone, or a vertex
//! taken in its wave.

fn example() {
    #{
        vertices: 10,
        edges: [
            [0, 2], [1, 2], [1, 3], [2, 4], [3, 4], [3, 5], [0, 6], [4, 7], [5, 7], [6, 7],
            [0, 7], [8, 5],
        ],
    }
}

fn meta() {
    #{
        entry: "kahn-waves",
        params: #{
            vertices: #{ min: 1, max: 300, help: "the vertices are 0 to n − 1" },
            edges: #{ max_items: 3000, help: "directed edges [from, to]: to depends on from" },
        },
        examples: #{
            // 1, 2 and 3 wait for one another, and 4 waits for them
            cycle: #{ vertices: 6, edges: [[0, 1], [1, 2], [2, 3], [3, 1], [3, 4], [0, 5]] },
        },
    }
}

fn run(input) {
    let n = input.vertices;
    let ahead = [];
    let back = [];
    for v in 0..n {
        ahead.push([]);
        back.push([]);
    }
    // the incoming edges not yet taken away
    let waits = [];
    waits.pad(n, 0);
    for e in input.edges {
        if e.len() != 2 || e[0] < 0 || e[0] >= n || e[1] < 0 || e[1] >= n {
            throw "an edge is [from, to] with both ends in 0 to vertices − 1";
        }
        ahead[e[0]].push(e[1]);
        back[e[1]].push(e[0]);
        waits[e[1]] += 1;
    }
    // −1 until the vertex is freed
    let wave = [];
    wave.pad(n, -1);
    let events = [];
    let current = [];
    for v in 0..n {
        if waits[v] == 0 {
            wave[v] = 0;
            current.push(v);
            events.push(#{ vertex: v, event: "free", wave: 0 });
        }
    }
    let waves = [];
    let removed = 0;
    let widest = 0;
    let examined = 0;
    while current.len() > 0 {
        let w = waves.len();
        let next = [];
        for u in current {
            events.push(#{ vertex: u, event: "take", wave: w });
            removed += 1;
            for v in ahead[u] {
                examined += 1;
                waits[v] -= 1;
                if waits[v] == 0 {
                    wave[v] = w + 1;
                    next.push(v);
                    events.push(#{ vertex: v, event: "free", wave: w + 1 });
                }
            }
        }
        if current.len() > widest {
            widest = current.len();
        }
        waves.push(current);
        next.sort();
        current = next;
    }
    let left = [];
    for v in 0..n {
        if wave[v] == -1 {
            left.push(v);
        }
    }
    let cycle = [];
    if left.len() > 0 {
        // every vertex left has an edge from another one left, so the walk back comes round
        let walked = [];
        let at = [];
        at.pad(n, -1);
        let v = left[0];
        while at[v] == -1 {
            at[v] = walked.len();
            walked.push(v);
            for u in back[v] {
                if wave[u] == -1 {
                    v = u;
                    break;
                }
            }
        }
        cycle.push(v);
        let i = walked.len() - 1;
        while i > at[v] {
            cycle.push(walked[i]);
            i -= 1;
        }
    }
    #{
        vertices: n,
        edges: input.edges.len(),
        acyclic: left.len() == 0,
        count: waves.len(),
        widest: widest,
        removed: removed,
        edges_examined: examined,
        wave: wave,
        waves: waves,
        left: left,
        cycle: cycle,
        events: events,
    }
}

// Whether `events` takes the vertices wave by wave, as `waves` lists them, and frees each one when the
// last of those it waits for is taken. An edge is examined when its tail is taken. The order in which
// one vertex frees several is not judged.
fn replays(input, output) {
    let n = input.vertices;
    let line = []; // the vertices in the order they are taken
    let turn = []; // turn[v]: how many are taken once v is, 0 for one never taken
    turn.pad(n, 0);
    for w in output.waves {
        for v in w {
            line.push(v);
            turn[v] = line.len();
        }
    }
    let ready = []; // how many are taken once v is free
    ready.pad(n, 0);
    let examined = 0;
    for e in input.edges {
        if turn[e[0]] > 0 {
            examined += 1;
        }
        ready[e[1]] = max(ready[e[1]], turn[e[0]]);
    }
    if output.vertices != n || output.edges != input.edges.len() || output.edges_examined != examined
        || output.events.len() != 2 * line.len() {
        return false;
    }
    let taken = 0;
    let freed = [];
    freed.pad(n, false);
    let last = -1;
    for e in output.events {
        let v = e.vertex;
        if v < 0 || v >= n || e.wave != output.wave[v] {
            return false;
        }
        if e.event == "take" {
            if taken >= line.len() || line[taken] != v || !freed[v] {
                return false;
            }
            taken += 1;
        } else {
            // the first wave is freed before anything is taken, in increasing order
            if e.event != "free" || freed[v] || ready[v] != taken || (taken == 0 && v < last) {
                return false;
            }
            freed[v] = true;
            last = v;
        }
    }
    taken == line.len()
}

// Independent of `run`: what a vertex's wave means, read off the edges once. Nothing leads into a
// vertex from its own wave, a later one or a vertex left; something leads into it from the wave
// before, unless it is in the first; and something left leads into every vertex left. algorithm.lean
// proves that these three make each wave the longest chain that ends at the vertex. `replays` holds the
// steps to those waves.
fn check(input, output) {
    let n = input.vertices;
    let wave = output.wave;
    let count = output.waves.len();
    if wave.len() != n || output.count != count || output.removed + output.left.len() != n
        || output.acyclic != (output.left.len() == 0) {
        return false;
    }
    let listed = 0;
    let widest = 0;
    for w in 0..count {
        let last = -1;
        for v in output.waves[w] {
            if v <= last || v >= n || wave[v] != w {
                return false;
            }
            last = v;
            listed += 1;
        }
        if last == -1 {
            return false;
        }
        if output.waves[w].len() > widest {
            widest = output.waves[w].len();
        }
    }
    if listed != output.removed || widest != output.widest {
        return false;
    }
    let last = -1;
    for v in output.left {
        if v <= last || v >= n || wave[v] != -1 {
            return false;
        }
        last = v;
    }
    let held = [];
    for v in 0..n {
        held.push(wave[v] == 0);
    }
    for e in input.edges {
        let a = wave[e[0]];
        let b = wave[e[1]];
        if b != -1 && (a == -1 || a >= b) {
            return false;
        }
        if (b == -1 && a == -1) || (b > 0 && a == b - 1) {
            held[e[1]] = true;
        }
    }
    for h in held {
        if !h {
            return false;
        }
    }
    let c = output.cycle;
    if (c.len() == 0) != output.acyclic {
        return false;
    }
    for i in 0..c.len() {
        let to = c[(i + 1) % c.len()];
        let found = false;
        for e in input.edges {
            if e[0] == c[i] && e[1] == to {
                found = true;
                break;
            }
        }
        if !found || c.index_of(c[i]) != i {
            return false;
        }
    }
    replays(input, output)
}
