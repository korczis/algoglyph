//! # Floyd–Warshall
//!
//! The shortest distance between every pair of vertices of a directed graph with weighted edges,
//! negative weights allowed: enter the edges into a matrix, then in round k let every path pass
//! through vertex k, keeping d[i][k] + d[k][j] wherever it beats d[i][j].
//!
//! One round enters the edges and one follows for each of the n intermediate vertices, so the
//! rounds are n + 1. `dist[i][j]` is the distance from i to j, null where no path exists; each
//! row of `by_round` is one round, its intermediate vertex (−1 for the round that enters the
//! edges) and how many entries it improved. Negative weights do not break the method, only a
//! negative cycle does: it shows as a negative entry on the diagonal, and the rounds stop at the
//! first round that leaves one.

fn example() {
    #{
        vertices: 5,
        edges: [
            [0, 1, 3], [0, 2, 8], [0, 4, -4], [1, 3, 1], [1, 4, 7], [2, 1, 4], [3, 0, 2],
            [3, 2, -5], [4, 3, 6],
        ],
    }
}

fn meta() {
    #{
        entry: "floyd-warshall",
        params: #{
            vertices: #{ min: 1, max: 40, help: "the vertices are 0 to n − 1" },
            edges: #{
                max_items: 1600,
                help: "directed edges [from, to, weight], |weight| ≤ 1,000,000",
            },
        },
        examples: #{
            // the edges run one way, so no path leads back and those distances are null
            unreachable: #{ vertices: 3, edges: [[0, 1, 4], [1, 2, -1]] },
        },
    }
}

fn run(input) {
    let n = input.vertices;
    let none = ();
    let d = [];
    for i in 0..n {
        let row = [];
        row.pad(n, none);
        row[i] = 0;
        d.push(row);
    }
    let improved = 0;
    for e in input.edges {
        if e.len() != 3 || e[0] < 0 || e[0] >= n || e[1] < 0 || e[1] >= n {
            throw "an edge is [from, to, weight] with both ends in 0 to vertices − 1";
        }
        if e[2] < -1_000_000 || e[2] > 1_000_000 {
            throw "an edge weight lies in −1,000,000 to 1,000,000";
        }
        let old = d[e[0]][e[1]];
        if type_of(old) == "()" || e[2] < old {
            d[e[0]][e[1]] = e[2];
            improved += 1;
        }
    }
    let by_round = [#{ round: 0, via: -1, improved: improved }];
    let negative = false;
    for i in 0..n {
        if d[i][i] < 0 {
            negative = true;
        }
    }
    let k = 0;
    while k < n && !negative {
        let dk = d[k];
        let count = 0;
        for i in 0..n {
            let dik = d[i][k];
            if type_of(dik) == "()" {
                continue;
            }
            let row = d[i];
            for j in 0..n {
                let dkj = dk[j];
                if type_of(dkj) == "()" {
                    continue;
                }
                let through = dik + dkj;
                let old = row[j];
                if type_of(old) == "()" || through < old {
                    row[j] = through;
                    count += 1;
                }
            }
            d[i] = row;
            if i == k {
                dk = row;
            }
        }
        by_round.push(#{ round: k + 1, via: k, improved: count });
        for i in 0..n {
            if d[i][i] < 0 {
                negative = true;
            }
        }
        k += 1;
    }
    let finite = 0;
    for i in 0..n {
        for j in 0..n {
            if type_of(d[i][j]) != "()" {
                finite += 1;
            }
        }
    }
    let per_round = [];
    for r in by_round {
        per_round.push(r.improved);
    }
    #{
        vertices: n,
        rounds: by_round.len(),
        negative_cycle: negative,
        finite_pairs: finite,
        dist: d,
        improved_by_round: per_round,
        by_round: by_round,
    }
}

// Independent of `run`. Without a negative cycle: d(i, i) = 0, d(i, j) ≤ w(i, j) for every edge,
// the triangle inequality d(i, j) ≤ d(i, k) + d(k, j) over every triple with a null exactly
// where no path can be pieced together, and every finite d(i, j), i ≠ j, starts with an edge
// that is tight: d(i, j) = w(i, x) + d(x, j). With one: Bellman–Ford rounds from a virtual
// source over the edges still improve a distance after n rounds, which only a negative cycle
// allows.
fn check(input, output) {
    let n = input.vertices;
    let d = output.dist;
    if output.negative_cycle {
        let diagonal = false;
        for i in 0..n {
            if d[i][i] < 0 {
                diagonal = true;
            }
        }
        if !diagonal {
            return false;
        }
        let dist = [];
        dist.pad(n, 0);
        let changed = true;
        let rounds = 0;
        while changed && rounds <= n {
            changed = false;
            for e in input.edges {
                if dist[e[0]] + e[2] < dist[e[1]] {
                    dist[e[1]] = dist[e[0]] + e[2];
                    changed = true;
                }
            }
            rounds += 1;
        }
        return changed;
    }
    if d.len() != n {
        return false;
    }
    for i in 0..n {
        if d[i].len() != n || d[i][i] != 0 {
            return false;
        }
    }
    for e in input.edges {
        let x = d[e[0]][e[1]];
        if type_of(x) == "()" || x > e[2] {
            return false;
        }
    }
    for k in 0..n {
        for i in 0..n {
            let dik = d[i][k];
            if type_of(dik) == "()" {
                continue;
            }
            for j in 0..n {
                let dkj = d[k][j];
                if type_of(dkj) == "()" {
                    continue;
                }
                let dij = d[i][j];
                if type_of(dij) == "()" || dij > dik + dkj {
                    return false;
                }
            }
        }
    }
    let out = [];
    for i in 0..n {
        out.push([]);
    }
    for e in input.edges {
        out[e[0]].push(e);
    }
    for i in 0..n {
        for j in 0..n {
            let dij = d[i][j];
            if i == j || type_of(dij) == "()" {
                continue;
            }
            let tight = false;
            for e in out[i] {
                let rest = d[e[1]][j];
                if type_of(rest) != "()" && e[2] + rest == dij {
                    tight = true;
                    break;
                }
            }
            if !tight {
                return false;
            }
        }
    }
    true
}
