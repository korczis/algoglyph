//! # Critical path
//!
//! Schedule tasks that wait for each other: a forward pass gives every task its earliest start, a
//! backward pass the latest one that delays nothing, and the tasks for which the two agree decide how
//! long the project takes.
//!
//! An edge [a, b] says that task b starts only after task a has finished. The forward pass takes the
//! tasks in a topological order and starts each when its last predecessor finishes; `length` is the
//! latest finish. The backward pass goes the other way and lets each task finish when the first of its
//! successors has to start. `slack` is the time between the two starts, `critical` lists the tasks
//! without any, and `path` is one chain of them, back to back from the start of the project to its end.
//! Each row of `steps` is one task in one of the passes, with the start and the finish the pass gives it.

fn example() {
    #{
        durations: [3, 2, 4, 1, 5, 2, 3],
        edges: [[0, 2], [1, 2], [1, 3], [2, 4], [3, 4], [3, 5], [4, 6], [5, 6]],
    }
}

fn meta() {
    #{
        entry: "critical-path",
        params: #{
            durations: #{
                max_items: 300,
                help: "how long each task takes, 0 to 1,000,000; the tasks are numbered from 0",
            },
            edges: #{ max_items: 3000, help: "[a, b]: task b waits for task a; no cycle" },
        },
        examples: #{
            // nothing waits: the longest task alone is critical
            independent: #{ durations: [2, 5, 1], edges: [] },
        },
    }
}

fn run(input) {
    let d = input.durations;
    let n = d.len();
    if n == 0 {
        throw "a project has at least one task";
    }
    let next = [];
    for v in 0..n {
        if d[v] < 0 || d[v] > 1_000_000 {
            throw "a duration lies in 0 to 1,000,000";
        }
        next.push([]);
    }
    let waits = [];
    waits.pad(n, 0);
    for e in input.edges {
        if e.len() != 2 || e[0] < 0 || e[0] >= n || e[1] < 0 || e[1] >= n {
            throw "an edge is [before, after] with both ends among the tasks";
        }
        next[e[0]].push(e[1]);
        waits[e[1]] += 1;
    }
    let order = [];
    for v in 0..n {
        if waits[v] == 0 {
            order.push(v);
        }
    }
    let earliest = [];
    earliest.pad(n, 0);
    let before = []; // the predecessor each task waits for longest, −1 when it waits for none
    before.pad(n, -1);
    let length = 0;
    let last = -1;
    let steps = [];
    let taken = 0;
    while taken < order.len() {
        let u = order[taken];
        let finish = earliest[u] + d[u];
        steps.push(#{ pass: "forward", task: u, start: earliest[u], finish: finish });
        if last == -1 || finish > length {
            length = finish;
            last = u;
        }
        for w in next[u] {
            if before[w] == -1 || finish > earliest[w] {
                earliest[w] = finish;
                before[w] = u;
            }
            waits[w] -= 1;
            if waits[w] == 0 {
                order.push(w);
            }
        }
        taken += 1;
    }
    if order.len() < n {
        throw "the tasks wait for each other in a cycle, so none of them can start";
    }
    let latest = [];
    latest.pad(n, length);
    for i in 0..n {
        let u = order[n - 1 - i];
        for w in next[u] {
            let start = latest[w] - d[w];
            if start < latest[u] {
                latest[u] = start;
            }
        }
        steps.push(#{ pass: "backward", task: u, start: latest[u] - d[u], finish: latest[u] });
    }
    let slack = [];
    let critical = [];
    for v in 0..n {
        slack.push(latest[v] - d[v] - earliest[v]);
        if slack[v] == 0 {
            critical.push(v);
        }
    }
    let path = [];
    while last != -1 {
        path.insert(0, last);
        last = before[last];
    }
    #{
        tasks: n,
        length: length,
        earliest: earliest,
        latest: latest,
        slack: slack,
        critical: critical,
        path: path,
        steps: steps,
    }
}

// Independent of `run`: the schedule keeps every wait and the path is a chain of waiting tasks whose
// durations add up to the length, so no schedule is shorter. An earliest start is 0 or the finish of
// a predecessor, a latest finish the length or the latest start of a successor, and no edge asks for
// more, which leaves one value for each. The steps hold every task once per pass, the forward ones
// after all they wait for and the backward ones in the opposite order.
fn check(input, output) {
    let d = input.durations;
    let n = d.len();
    let es = output.earliest;
    let lf = output.latest;
    if output.tasks != n || es.len() != n || lf.len() != n || output.slack.len() != n
        || output.steps.len() != 2 * n {
        return false;
    }
    let place = [];
    place.pad(n, -1);
    for i in 0..n {
        let f = output.steps[i];
        let v = f.task;
        if v < 0 || v >= n || place[v] != -1
            || f != #{ pass: "forward", task: v, start: es[v], finish: es[v] + d[v] }
        || output.steps[2 * n - 1 - i]
        != #{ pass: "backward", task: v, start: lf[v] - d[v], finish: lf[v] } {
            return false;
        }
        place[v] = i;
    }
    let starts = [];
    starts.pad(n, 0);
    let ends = [];
    ends.pad(n, output.length);
    let free = []; // the place of the last task each waits for
    free.pad(n, -1);
    for e in input.edges {
        let a = e[0];
        let b = e[1];
        if place[a] >= place[b] {
            return false;
        }
        starts[b] = max(starts[b], es[a] + d[a]);
        ends[a] = min(ends[a], lf[b] - d[b]);
        free[b] = max(free[b], place[a]);
    }
    let length = 0;
    let critical = [];
    for v in 0..n {
        length = max(length, es[v] + d[v]);
        if es[v] != starts[v] || lf[v] != ends[v] || output.slack[v] != lf[v] - d[v] - es[v] {
            return false;
        }
        if output.slack[v] == 0 {
            critical.push(v);
        }
    }
    for i in 1..n {
        let a = output.steps[i - 1].task;
        let b = output.steps[i].task;
        if free[a] > free[b] || (free[b] == -1 && a > b) {
            return false;
        }
    }
    let at = 0;
    let previous = -1;
    for v in output.path {
        if v < 0 || v >= n || es[v] != at || (previous != -1 && !input.edges.contains([previous, v])) {
            return false;
        }
        at += d[v];
        previous = v;
    }
    output.path.len() > 0 && at == length && output.length == length && output.critical == critical
}
