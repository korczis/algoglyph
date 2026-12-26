//! # Dynamic time warping
//!
//! The warping distance between two series and the path that attains it: fill the accumulated
//! cost matrix column by column inside a Sakoe–Chiba band (each cell its own |a[i] − b[j]| plus
//! the least of its three predecessors), then trace the optimal path back from the last pair.
//!
//! A cell (i, j) is inside the band when |i − j·(M − 1)/(N − 1)| ≤ band, as on the plate. `cells`
//! counts the cells computed; `path` holds the pairs from (0, 0) to (M − 1, N − 1), each with its
//! own cost and the running total, and the traceback prefers the diagonal, then the step in `a`,
//! then the step in `b` when costs tie. `distance` is the last total and `per_step` the distance
//! over the path's length. Only addition, subtraction, absolute value, comparison and one
//! division are used, so the numbers are the same on every machine.

fn example() {
    #{
        a: [0.0, 1.5, 3.25, 4.0, 3.5, 1.25, 0.0],
        b: [0.0, 0.25, 1.5, 3.0, 4.0, 4.25, 3.5, 1.0, 0.5],
        band: 3,
    }
}

fn meta() {
    #{
        entry: "dynamic-time-warping",
        params: #{
            a: #{ max_items: 128, help: "the first series (the template), 2 to 128 values within ±1e6" },
            b: #{ max_items: 128, help: "the second series (the attempt), 2 to 128 values within ±1e6" },
            band: #{ min: 0, max: 256, help: "the Sakoe–Chiba radius: how far, in frames of a, the path may stray from the diagonal" },
        },
        examples: #{
            // the same shape at another tempo: the path pairs one frame with several
            slower: #{ a: [0.0, 2.0, 4.0, 2.0, 0.0], b: [0.0, 1.0, 2.0, 3.0, 4.0, 3.0, 2.0, 1.0, 0.0], band: 8 },
            // a band of radius zero on equal lengths: the path is the diagonal, frame for frame
            lockstep: #{ a: [1.0, 3.0, 2.0, 5.0], b: [2.0, 3.5, 1.0, 4.5], band: 0 },
        },
    }
}

fn in_band(i, j, m, n, r) {
    let d = i.to_float() - (j * (m - 1)).to_float() / (n - 1).to_float();
    d.abs() <= r.to_float()
}

fn run(input) {
    let a = input.a;
    let b = input.b;
    let m = a.len();
    let n = b.len();
    if m < 2 || n < 2 {
        throw "each series needs at least two values";
    }
    for x in a {
        if x.abs() > 1000000.0 {
            throw "a value of a lies outside ±1e6";
        }
    }
    for x in b {
        if x.abs() > 1000000.0 {
            throw "a value of b lies outside ±1e6";
        }
    }
    let r = input.band;
    // acc[i * n + j]: the accumulated cost, valid only where seen[i * n + j]
    let acc = [];
    let seen = [];
    acc.pad(m * n, 0.0);
    seen.pad(m * n, false);
    let cells = 0;
    for j in 0..n {
        for i in 0..m {
            if !in_band(i, j, m, n, r) {
                continue;
            }
            cells += 1;
            let c = (a[i] - b[j]).abs();
            let k = i * n + j;
            if i == 0 && j == 0 {
                acc[k] = c;
                seen[k] = true;
                continue;
            }
            let found = false;
            let best = 0.0;
            if i > 0 && seen[k - n] {
                best = acc[k - n];
                found = true;
            }
            if j > 0 && seen[k - 1] && (!found || acc[k - 1] < best) {
                best = acc[k - 1];
                found = true;
            }
            if i > 0 && j > 0 && seen[k - n - 1] && (!found || acc[k - n - 1] < best) {
                best = acc[k - n - 1];
                found = true;
            }
            if found {
                acc[k] = c + best;
                seen[k] = true;
            }
        }
    }
    if !seen[m * n - 1] {
        throw "the band leaves no path from the first pair to the last; widen it";
    }
    // the traceback: diagonal first, then a step back in a, then in b, on ties
    let back = [];
    let i = m - 1;
    let j = n - 1;
    back.push([i, j]);
    while i > 0 || j > 0 {
        let has_diag = i > 0 && j > 0 && seen[(i - 1) * n + j - 1];
        let has_up = i > 0 && seen[(i - 1) * n + j];
        let has_left = j > 0 && seen[i * n + j - 1];
        let diag = if has_diag { acc[(i - 1) * n + j - 1] } else { 0.0 };
        let up = if has_up { acc[(i - 1) * n + j] } else { 0.0 };
        let left = if has_left { acc[i * n + j - 1] } else { 0.0 };
        if has_diag && (!has_up || diag <= up) && (!has_left || diag <= left) {
            i -= 1;
            j -= 1;
        } else if has_up && (!has_left || up <= left) {
            i -= 1;
        } else {
            j -= 1;
        }
        back.push([i, j]);
    }
    let path = [];
    let total = 0.0;
    let s = back.len() - 1;
    while s >= 0 {
        let p = back[s];
        let c = (a[p[0]] - b[p[1]]).abs();
        total += c;
        path.push(#{ i: p[0], j: p[1], cost: c, total: total });
        s -= 1;
    }
    #{
        distance: total,
        steps: path.len(),
        per_step: total / path.len().to_float(),
        cells: cells,
        path: path,
    }
}

// Independent of `run`'s matrix: the path is a warping path (it starts at the first pair, ends at
// the last, and every step moves one frame forward in a, in b, or in both) that stays inside the
// band, each pair has its own cost and the running total, and the costs add up to the distance.
// The cells are counted from the band's edges, over integers. That no other path is cheaper is not
// judged here: only the whole matrix again would tell, and the contract's oracle has it.
fn check(input, output) {
    let p = output.path;
    let m = input.a.len();
    let n = input.b.len();
    if p.len() == 0 || p[0].i != 0 || p[0].j != 0 || p[p.len() - 1].i != m - 1 || p[p.len() - 1].j != n - 1 {
        return false;
    }
    // |i − j·(M − 1)/(N − 1)| ≤ band, times N − 1
    let reach = input.band * (n - 1);
    let total = 0.0;
    for k in 0..p.len() {
        if k > 0 {
            let di = p[k].i - p[k - 1].i;
            let dj = p[k].j - p[k - 1].j;
            if di < 0 || dj < 0 || di > 1 || dj > 1 || di + dj == 0 {
                return false;
            }
        }
        let cost = (input.a[p[k].i] - input.b[p[k].j]).abs();
        total += cost;
        if p[k].cost != cost || p[k].total != total || (p[k].i * (n - 1) - p[k].j * (m - 1)).abs() > reach {
            return false;
        }
    }
    let cells = 0;
    for j in 0..n {
        let centre = j * (m - 1);
        let first = if centre > reach { (centre - reach + n - 2) / (n - 1) } else { 0 };
        let last = min((centre + reach) / (n - 1), m - 1);
        cells += max(last - first + 1, 0);
    }
    total == output.distance && output.steps == p.len() && output.cells == cells
        && (output.per_step * p.len() - total).abs() <= 1e-12 * total
}
