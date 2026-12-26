//! # Breadth-first search on a grid
//!
//! The fewest moves from start to goal on a 4-connected grid of open cells and walls: visit the
//! cells in rings of equal distance, from a first-in first-out queue, and remember where each cell
//! was first reached from.
//!
//! With every move costing one, the first time the goal leaves the queue its distance is the
//! cheapest cost, the same number Dijkstra and A* report on the same grid. `distances` holds every
//! cell's distance from the start, -1 where it was never reached; `processed` counts the cells
//! taken from the queue. The request has the shape `algoglyph.pathfinding.compare` reads, so one
//! grid feeds both. Each row of `events` is one step: a cell reached and put in the queue (`reach`)
//! or taken from it (`take`), with its distance and the number of cells waiting after the step.

fn example() {
    #{
        grid: #{
            width: 21,
            height: 13,
            walls: [
                [10, 0], [10, 1], [10, 3], [10, 4], [10, 5], [10, 6], [10, 7], [10, 8],
                [10, 9], [10, 10], [10, 11], [10, 12],
            ],
        },
        start: [2, 6],
        goal: [18, 6],
    }
}

fn meta() {
    #{
        entry: "breadth-first-search",
        params: #{
            "grid.width": #{ min: 1, max: 64 },
            "grid.height": #{ min: 1, max: 64 },
            "grid.walls": #{ max_items: 4096 },
        },
    }
}

// The sizes, not the grid: Rhai passes an argument by value, and a copy of the walls for every cell asked
// about would make the search quadratic in them.
fn inside(width, height, cell) {
    cell.len() == 2 && cell[0] >= 0 && cell[1] >= 0 && cell[0] < width && cell[1] < height
}

fn run(input) {
    let g = input.grid;
    let w = g.width;
    let h = g.height;
    if !inside(w, h, input.start) {
        throw "start is outside the grid";
    }
    if !inside(w, h, input.goal) {
        throw "goal is outside the grid";
    }
    let blocked = [];
    blocked.pad(w * h, false);
    for c in g.walls {
        if !inside(w, h, c) {
            throw "a wall is outside the grid";
        }
        blocked[c[1] * w + c[0]] = true;
    }
    let s = input.start[1] * w + input.start[0];
    let t = input.goal[1] * w + input.goal[0];
    if blocked[s] || blocked[t] {
        throw "the start or the goal is a wall";
    }
    let dist = [];
    dist.pad(w * h, -1);
    let from = [];
    from.pad(w * h, -1);
    let queue = [s];
    let head = 0;
    let processed = 0;
    dist[s] = 0;
    let events = [#{ event: "reach", x: s % w, y: s / w, distance: 0, queue: 1 }];
    while head < queue.len() {
        let u = queue[head];
        head += 1;
        processed += 1;
        events.push(#{ event: "take", x: u % w, y: u / w, distance: dist[u], queue: queue.len() - head });
        if u == t {
            break;
        }
        let x = u % w;
        let y = u / w;
        for d in [[1, 0], [0, 1], [-1, 0], [0, -1]] {
            let nx = x + d[0];
            let ny = y + d[1];
            if nx >= 0 && ny >= 0 && nx < w && ny < h {
                let v = ny * w + nx;
                if !blocked[v] && dist[v] < 0 {
                    dist[v] = dist[u] + 1;
                    from[v] = u;
                    queue.push(v);
                    events.push(#{ event: "reach", x: nx, y: ny, distance: dist[v], queue: queue.len() - head });
                }
            }
        }
    }
    let path = [];
    if dist[t] >= 0 {
        let at = t;
        while at >= 0 {
            path.insert(0, [at % w, at / w]);
            at = from[at];
        }
    }
    let rows = [];
    for y in 0..h {
        rows.push(dist.extract(y * w, w));
    }
    #{
        status: if dist[t] >= 0 { "found" } else { "no_path" },
        cost: dist[t],
        processed: processed,
        path: path,
        distances: rows,
        events: events,
    }
}

// Independent of `run`. The path starts and ends where asked, each move is one step onto an open
// cell, and its length is the reported cost. That no path is shorter follows from the distances
// alone: the start has 0, and every open neighbour of a cell nearer than the goal has a distance at
// most one more, so k moves never lead past distance k. With no path the same rule holds for every
// cell reached, so the cells reached are all there are. The steps are replayed as a queue: the k-th
// cell taken is the k-th reached, and each cell is reached once, from the cell just taken.
fn check(input, output) {
    let g = input.grid;
    let w = g.width;
    let h = g.height;
    let far = output.distances;
    let blocked = [];
    blocked.pad(w * h, false);
    for c in g.walls {
        blocked[c[1] * w + c[0]] = true;
    }
    let s = input.start;
    let t = input.goal;
    if far.len() != h || far.some(|row| row.len() != w) {
        return false;
    }
    if far[s[1]][s[0]] != 0 || far[t[1]][t[0]] != output.cost {
        return false;
    }
    let found = output.status == "found";
    for y in 0..h {
        for x in 0..w {
            let d = far[y][x];
            if d < 0 || (found && d >= output.cost) {
                continue;
            }
            for m in [[1, 0], [0, 1], [-1, 0], [0, -1]] {
                let a = x + m[0];
                let b = y + m[1];
                if !inside(w, h, [a, b]) || blocked[b * w + a] {
                    continue;
                }
                if far[b][a] < 0 || far[b][a] > d + 1 {
                    return false;
                }
            }
        }
    }
    let reached = 0;
    for row in far {
        for d in row {
            if d != -1 {
                reached += 1;
            }
        }
    }
    let queue = [];
    let head = 0;
    let met = [];
    met.pad(w * h, false);
    let from = [];
    from.pad(w * h, s);
    for e in output.events {
        let c = [e.x, e.y];
        if !inside(w, h, c) || e.distance != far[e.y][e.x] {
            return false;
        }
        if e.event == "take" {
            if head >= queue.len() || queue[head] != c {
                return false;
            }
            head += 1;
        } else {
            let k = e.y * w + e.x;
            if e.event != "reach" || met[k] || blocked[k] {
                return false;
            }
            // the start comes first; every other cell is beside the one just taken, and one farther
            let follows = c == s;
            if queue.len() > 0 && head > 0 {
                let u = queue[head - 1];
                let apart = (e.x - u[0]).abs() + (e.y - u[1]).abs();
                follows = apart == 1 && e.distance == far[u[1]][u[0]] + 1;
                from[k] = u;
            }
            if !follows {
                return false;
            }
            met[k] = true;
            queue.push(c);
        }
        if e.queue != queue.len() - head {
            return false;
        }
    }
    // the search ends when the goal is taken, or with nothing left to take
    let ended = if found { head > 0 && queue[head - 1] == t } else { head == reached };
    if queue.len() != reached || head != output.processed || !ended {
        return false;
    }
    let p = output.path;
    if !found {
        return output.status == "no_path" && p.len() == 0 && output.cost == -1;
    }
    if p.len() != output.cost + 1 || p[0] != s || p[p.len() - 1] != t {
        return false;
    }
    for i in 1..p.len() {
        let step = (p[i][0] - p[i - 1][0]).abs() + (p[i][1] - p[i - 1][1]).abs();
        if step != 1 || !inside(w, h, p[i]) || blocked[p[i][1] * w + p[i][0]] {
            return false;
        }
        // of several shortest paths, the one the steps found
        if from[p[i][1] * w + p[i][0]] != p[i - 1] {
            return false;
        }
    }
    true
}
