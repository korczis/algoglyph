//! # Transitive closure
//!
//! Find out for every pair of vertices of a directed graph whether the first reaches the second:
//! enter the edges into a matrix, then in round k let every way pass through vertex k, so that
//! whoever reaches k also reaches everything k reaches (Warshall's algorithm).
//!
//! Every vertex reaches itself. One round enters the diagonal and the edges and one follows for
//! each of the n intermediate vertices, so the rounds are n + 1. `reaches[i]` lists in increasing
//! order the vertices that i reaches, and `pairs` counts them all. Each row of `by_round` is one
//! round: its intermediate vertex (−1 for the round that enters the edges) and the cells it filled.
//! A filled cell is never filled again, so the cells of all rounds add up to `pairs`.

fn example() {
    #{ vertices: 6, edges: [[0, 3], [3, 5], [5, 1], [1, 3], [2, 0], [4, 4]] }
}

fn meta() {
    #{
        entry: "transitive-closure",
        params: #{
            vertices: #{ min: 1, max: 64, help: "the vertices are 0 to n − 1" },
            edges: #{ max_items: 2000, help: "directed edges [from, to]" },
        },
        examples: #{
            // a path listed backwards: every pair in order, and no way back
            path: #{ vertices: 4, edges: [[2, 3], [1, 2], [0, 1]] },
        },
    }
}

fn run(input) {
    let n = input.vertices;
    let cells = [];
    for v in 0..n {
        let row = [];
        row.pad(n, false);
        row[v] = true;
        cells.push(row);
    }
    let filled = n;
    for e in input.edges {
        if e.len() != 2 || e[0] < 0 || e[0] >= n || e[1] < 0 || e[1] >= n {
            throw "an edge is [from, to] with both ends in 0 to vertices − 1";
        }
        if !cells[e[0]][e[1]] {
            cells[e[0]][e[1]] = true;
            filled += 1;
        }
    }
    let by_round = [#{ round: 0, via: -1, filled: filled }];
    let pairs = filled;
    for k in 0..n {
        let onward = cells[k];
        filled = 0;
        for i in 0..n {
            if !cells[i][k] {
                continue;
            }
            let row = cells[i];
            for j in 0..n {
                if onward[j] && !row[j] {
                    row[j] = true;
                    filled += 1;
                }
            }
            cells[i] = row;
        }
        pairs += filled;
        by_round.push(#{ round: k + 1, via: k, filled: filled });
    }
    let reaches = [];
    for i in 0..n {
        let row = [];
        for j in 0..n {
            if cells[i][j] {
                row.push(j);
            }
        }
        reaches.push(row);
    }
    #{ vertices: n, rounds: by_round.len(), pairs: pairs, reaches: reaches, by_round: by_round }
}

// Independent of `run`, with no matrix: from each vertex a search goes along the edges, but may only
// go on from a vertex once the round of that vertex has come. A vertex met while round k allows the
// vertices up to k is one the matrix fills in that round. The lists and every round's count follow.
fn check(input, output) {
    let n = input.vertices;
    if output.vertices != n || output.rounds != n + 1 || output.reaches.len() != n {
        return false;
    }
    let out = [];
    for v in 0..n {
        out.push([]);
    }
    for e in input.edges {
        out[e[0]].push(e[1]);
    }
    let filled = [];
    filled.pad(n + 1, 0);
    let pairs = 0;
    for s in 0..n {
        let met = [];
        met.pad(n, false);
        met[s] = true;
        filled[0] += 1;
        for w in out[s] {
            if !met[w] {
                met[w] = true;
                filled[0] += 1;
            }
        }
        for k in 0..n {
            let todo = if met[k] { [k] } else { [] };
            while todo.len() > 0 {
                for w in out[todo.pop()] {
                    if !met[w] {
                        met[w] = true;
                        filled[k + 1] += 1;
                        if w < k {
                            todo.push(w);
                        }
                    }
                }
            }
        }
        let list = [];
        for v in 0..n {
            if met[v] {
                list.push(v);
            }
        }
        if output.reaches[s] != list {
            return false;
        }
        pairs += list.len();
    }
    let rows = [];
    for k in 0..=n {
        rows.push(#{ round: k, via: k - 1, filled: filled[k] });
    }
    output.pairs == pairs && output.by_round == rows
}
