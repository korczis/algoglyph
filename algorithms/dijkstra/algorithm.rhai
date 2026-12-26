//! # Dijkstra's algorithm
//!
//! The cheapest path from a start vertex to a target in a directed graph whose edge costs are
//! never negative: take the cheapest vertex off a priority queue, settle it, and relax every edge
//! out of it, lowering the tentative cost at the edge's head wherever the edge offers a cheaper way.
//!
//! The strategy is the one `algoglyph.graph.dijkstra` documents, so the counters are exact: a
//! binary heap of `[cost, sequence, vertex]` ordered by cost and then by insertion (ties settle
//! in the order they were pushed), adjacency in input order, a push only on a strict improvement,
//! lazy deletion (a popped entry for a vertex already settled, or dearer than its cost now, is
//! stale and skipped), and a stop as soon as the target is settled. `expansions` counts the
//! vertices settled, `pushed` the pushes (the start's included) and `stale_skipped` the stale
//! pops. `settled` lists every settled vertex with its final cost, in settlement order.
//!
//! The run refuses what the method cannot answer: an empty graph, a negative or non-finite cost,
//! and a start or target that is not a vertex. Each row of `events` is one operation the run
//! performed, in a typed envelope `{ step, kind, payload }`: `frontier` (a push onto the queue,
//! or a stale entry dropped from it), `visit` (a vertex settled at its final cost) and
//! `relaxation` (an edge out of the settled vertex examined, and whether it improved its head).
//! `size` is the number of entries left on the queue after the operation. No path is
//! `status: "no_path"` with `cost: ()` and an empty `path`, never a cost of 0. A cost is any number
//! (the reference request writes its first cost as `13.0`, so the inferred request schema takes
//! fractions); an integer cost reaches the script as a fraction, which sums exactly, and every cost
//! the run reports is a fraction, the start's 0.0 included.

fn example() {
    #{
        edges: [
            #{ from: "A", to: "B", cost: 13.0 }, #{ from: "A", to: "C", cost: 2 },
            #{ from: "A", to: "D", cost: 8 }, #{ from: "C", to: "D", cost: 3 },
            #{ from: "C", to: "E", cost: 9 }, #{ from: "D", to: "B", cost: 6 },
            #{ from: "D", to: "E", cost: 1 }, #{ from: "E", to: "B", cost: 4 },
            #{ from: "E", to: "F", cost: 5 }, #{ from: "F", to: "B", cost: 12 },
            #{ from: "B", to: "F", cost: 11 }, #{ from: "C", to: "A", cost: 7 },
            #{ from: "G", to: "B", cost: 10 },
        ],
        start: "A",
        target: "B",
    }
}

fn meta() {
    #{
        entry: "dijkstra",
        params: #{
            edges: #{
                max_items: 2000,
                help: "directed edges { from, to, cost }, 0 ≤ cost ≤ 1,000,000,000",
            },
            start: #{ help: "the vertex the path starts from" },
            target: #{ help: "the vertex the path must reach" },
        },
        examples: #{
            unreachable: #{
                edges: [
                    #{ from: "A", to: "B", cost: 1 }, #{ from: "B", to: "C", cost: 2 },
                    #{ from: "D", to: "A", cost: 1 },
                ],
                start: "A",
                target: "D",
            },
            ties: #{
                edges: [
                    #{ from: "S", to: "A", cost: 1 }, #{ from: "S", to: "B", cost: 1 },
                    #{ from: "A", to: "T", cost: 1 }, #{ from: "B", to: "T", cost: 1 },
                ],
                start: "S",
                target: "T",
            },
            zero_costs_and_a_loop: #{
                edges: [
                    #{ from: "S", to: "S", cost: 0 }, #{ from: "S", to: "A", cost: 0 },
                    #{ from: "A", to: "B", cost: 0.25 }, #{ from: "S", to: "B", cost: 0.5 },
                    #{ from: "S", to: "B", cost: 0.25 },
                ],
                start: "S",
                target: "B",
            },
        },
    }
}

fn run(input) {
    let edges = input.edges;
    let s = input.start;
    let t = input.target;
    if edges.len() == 0 {
        throw "a graph needs at least one edge";
    }
    let adj = #{};
    let names = [];
    for e in edges {
        if type_of(e.from) != "string" || type_of(e.to) != "string" || e.from == "" || e.to == "" {
            throw "an edge is { from, to, cost } with from and to non-empty vertex names";
        }
        let kind = type_of(e.cost);
        if kind != "i64" && kind != "f64" {
            throw "an edge cost is a number";
        }
        if !(e.cost >= 0 && e.cost <= 1_000_000_000) {
            throw "an edge cost lies in 0 to 1,000,000,000: Dijkstra's algorithm needs no negative cost";
        }
        for v in [e.from, e.to] {
            if !(v in adj) {
                adj[v] = [];
                names.push(v);
            }
        }
        adj[e.from].push(e);
    }
    if !(s in adj) {
        throw `the graph has no vertex '${s}'`;
    }
    if !(t in adj) {
        throw `the graph has no vertex '${t}'`;
    }

    let dist = #{};
    let parent = #{};
    let done = #{};
    let heap = [];
    let events = [];
    let settled = [];
    let seq = 0;
    let pushed = 0;
    let expansions = 0;
    let stale = 0;

    // push [cost, seq, vertex] and sift it up; ties go to the earlier push
    dist[s] = 0.0;
    heap.push([0.0, seq, s]);
    seq += 1;
    pushed += 1;
    events.push(#{ step: events.len() + 1, kind: "frontier",
        payload: #{ op: "push", vertex: s, cost: 0.0, size: heap.len() } });

    while heap.len() > 0 {
        // pop the least entry and sift the last one down from the root
        let top = heap[0];
        let last = heap.pop();
        if heap.len() > 0 {
            heap[0] = last;
            let i = 0;
            loop {
                let l = 2 * i + 1;
                let r = l + 1;
                let m = i;
                if l < heap.len() && (heap[l][0] < heap[m][0] || (heap[l][0] == heap[m][0] && heap[l][1] < heap[m][1])) {
                    m = l;
                }
                if r < heap.len() && (heap[r][0] < heap[m][0] || (heap[r][0] == heap[m][0] && heap[r][1] < heap[m][1])) {
                    m = r;
                }
                if m == i {
                    break;
                }
                let x = heap[i];
                heap[i] = heap[m];
                heap[m] = x;
                i = m;
            }
        }
        let d = top[0];
        let u = top[2];
        if u in done || d > dist[u] {
            stale += 1;
            events.push(#{ step: events.len() + 1, kind: "frontier",
                payload: #{ op: "stale", vertex: u, cost: d, size: heap.len() } });
            continue;
        }
        done[u] = true;
        expansions += 1;
        settled.push(#{ vertex: u, cost: d });
        events.push(#{ step: events.len() + 1, kind: "visit",
            payload: #{ vertex: u, cost: d, size: heap.len() } });
        if u == t {
            break;
        }
        for e in adj[u] {
            let via = d + e.cost;
            let before = if e.to in dist { dist[e.to] } else { () };
            let improved = type_of(before) == "()" || via < before;
            events.push(#{ step: events.len() + 1, kind: "relaxation",
                payload: #{ from: u, to: e.to, cost: e.cost, via: via, before: before, improved: improved } });
            if improved {
                dist[e.to] = via;
                parent[e.to] = u;
                heap.push([via, seq, e.to]);
                seq += 1;
                pushed += 1;
                let i = heap.len() - 1;
                while i > 0 {
                    let p = (i - 1) / 2;
                    if !(heap[i][0] < heap[p][0] || (heap[i][0] == heap[p][0] && heap[i][1] < heap[p][1])) {
                        break;
                    }
                    let x = heap[i];
                    heap[i] = heap[p];
                    heap[p] = x;
                    i = p;
                }
                events.push(#{ step: events.len() + 1, kind: "frontier",
                    payload: #{ op: "push", vertex: e.to, cost: via, size: heap.len() } });
            }
        }
    }

    let path = [];
    let found = t in done;
    if found {
        let back = [t];
        let x = t;
        while x != s {
            x = parent[x];
            back.push(x);
        }
        let k = back.len();
        while k > 0 {
            k -= 1;
            path.push(back[k]);
        }
    }
    #{
        status: if found { "found" } else { "no_path" },
        cost: if found { dist[t] } else { () },
        path: path,
        start: s,
        target: t,
        vertices: names.len(),
        expansions: expansions,
        pushed: pushed,
        stale_skipped: stale,
        settled: settled,
        events: events,
    }
}

// Whether `events` tells a run of the queue that settles vertices at the distances `d`. No heap is
// kept: the entries leave the queue in the order of (cost, push), so it is enough that each one taken
// comes after the one before and before all that are left. Of one vertex the entry pushed last is the
// cheapest, so `waiting[v]` is a stack of [cost, push], its top the next to go.
fn replays(input, output, d) {
    if type_of(output.events) != "array" {
        return false;
    }
    let out = #{};
    for e in input.edges {
        for v in [e.from, e.to] {
            if !(v in out) {
                out[v] = [];
            }
        }
        out[e.from].push(e);
    }
    let waiting = #{};
    let best = #{};
    let done = #{};
    let size = 0;
    let pushed = 0;
    let stale = 0;
    let settled = 0;
    let last = [0, -1];       // the entry taken last
    let at = ();              // the vertex settled last
    let next = 0;             // how many of its edges have been relaxed
    let due = [input.start, 0]; // a push that must come now
    for i in 0..output.events.len() {
        let e = output.events[i];
        let p = e.payload;
        if e.step != i + 1 || at == input.target {
            return false;
        }
        if e.kind == "relaxation" {
            if type_of(at) == "()" || type_of(due) != "()" || next >= out[at].len() {
                return false;
            }
            let edge = out[at][next];
            next += 1;
            let before = if edge.to in best { best[edge.to] } else { () };
            let via = best[at] + edge.cost;
            let better = type_of(before) == "()" || via < before;
            if p.from != at || p.to != edge.to || p.cost != edge.cost || p.via != via
                || p.before != before || p.improved != better {
                return false;
            }
            if better {
                due = [edge.to, via];
            }
            continue;
        }
        let v = p.vertex;
        if e.kind == "frontier" && p.op == "push" {
            if type_of(due) == "()" || v != due[0] || p.cost != due[1] {
                return false;
            }
            due = ();
            best[v] = p.cost;
            if !(v in waiting) {
                waiting[v] = [];
            }
            waiting[v].push([p.cost, pushed]);
            pushed += 1;
            size += 1;
        } else {
            // an entry is taken once the edges of the vertex before are all relaxed
            if type_of(due) != "()" || (type_of(at) != "()" && next != out[at].len())
                || !(v in waiting) || waiting[v].len() == 0 {
                return false;
            }
            let entry = waiting[v].pop();
            size -= 1;
            if p.cost != entry[0] || entry[0] < last[0] || (entry[0] == last[0] && entry[1] <= last[1]) {
                return false;
            }
            last = entry;
            if e.kind == "visit" {
                if v in done || settled >= output.settled.len() || p.cost != d[v]
                    || output.settled[settled].vertex != v || output.settled[settled].cost != p.cost {
                    return false;
                }
                done[v] = true;
                settled += 1;
                at = v;
                next = 0;
            } else {
                if e.kind != "frontier" || p.op != "stale" || !(v in done) {
                    return false;
                }
                stale += 1;
            }
        }
        if p.size != size {
            return false;
        }
    }
    // the run ends with the target settled, every entry left dearer or later, or with an empty queue
    if at == input.target {
        for v in waiting.keys() {
            let left = waiting[v];
            if left.len() > 0 {
                let entry = left[left.len() - 1];
                if entry[0] < last[0] || (entry[0] == last[0] && entry[1] < last[1]) {
                    return false;
                }
            }
        }
    } else if size != 0 || type_of(due) != "()" || next != out[at].len() {
        return false;
    }
    output.vertices == out.len() && output.pushed == pushed && output.stale_skipped == stale
        && output.expansions == settled && output.settled.len() == settled
}

// Independent of `run`: Bellman-Ford distances from the start, by rounds over the edges in a
// different order of work. A found path starts at the start, ends at the target, uses real edges
// whose cheapest costs sum to the reported cost, and that cost is the Bellman-Ford distance; a
// miss is real only when Bellman-Ford never reaches the target. `replays` holds the settled vertices,
// the steps and the counts to the same distances.
fn check(input, output) {
    let d = #{};
    d[input.start] = 0;
    let rounds = 0;
    let changed = true;
    while changed && rounds <= input.edges.len() {
        changed = false;
        rounds += 1;
        for e in input.edges {
            if e.from in d && (!(e.to in d) || d[e.from] + e.cost < d[e.to]) {
                d[e.to] = d[e.from] + e.cost;
                changed = true;
            }
        }
    }
    let t = input.target;
    if output.start != input.start || output.target != t || !replays(input, output, d) {
        return false;
    }
    if output.status == "no_path" {
        return !(t in d) && output.path.len() == 0 && type_of(output.cost) == "()";
    }
    let p = output.path;
    if p.len() == 0 || p[0] != input.start || p[p.len() - 1] != t || !(t in d) {
        return false;
    }
    let sum = 0;
    for i in 1..p.len() {
        let best = ();
        for e in input.edges {
            if e.from == p[i - 1] && e.to == p[i] && (type_of(best) == "()" || e.cost < best) {
                best = e.cost;
            }
        }
        if type_of(best) == "()" {
            return false;
        }
        sum += best;
    }
    output.status == "found" && sum == output.cost && output.cost == d[t]
}
