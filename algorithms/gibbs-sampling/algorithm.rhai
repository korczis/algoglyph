//! # Gibbs sampling
//!
//! Draw one coordinate at a time from what the others leave open, and the walk visits the whole table by weight.
//!
//! `table` holds a weight for every row and column; the weights need not add up to 1. The walk begins on the cell
//! in `row` and `col`. The first of `uniforms` draws the column anew: only the row it stands in is looked at, and a
//! cell of it is taken with its share of that row. The second draws the row anew from the column, the third the
//! column again, and so on in turn. No draw is ever refused and the sum of the table is never needed. `steps`
//! holds, for every draw, whose turn it was, the cell it led to and the `share` that cell had of its line; `visits`
//! counts for every cell how often a draw ended there.

fn example() {
    #{ table: [[4.0, 1.0, 0.0], [1.0, 2.0, 2.0], [0.0, 1.0, 5.0]], row: 0, col: 0, uniforms: [0.875, 0.5, 0.75, 0.625, 0.25, 0.125] }
}

fn meta() {
    #{
        entry: "gibbs-sampling",
        params: #{
            table: #{ max_items: 64, help: "rows of weights, 1 to 64 rows of 1 to 64 numbers each, every one 0 or from 1e-6 to 1e6" },
            row: #{ min: 0, max: 63, help: "the row the walk begins in, counted from 0" },
            col: #{ min: 0, max: 63, help: "the column it begins in, counted from 0; the cell has a weight above 0" },
            uniforms: #{ max_items: 1024, help: "one number from 0 to just under 1 for each draw, the first for a column; at most 1024" },
        },
        examples: #{
            // rows and columns that know nothing of each other: every draw is as good as a fresh one
            apart: #{ table: [[1.0, 3.0], [2.0, 6.0]], row: 0, col: 0, uniforms: [0.5, 0.5, 0.125, 0.25] },
            // two cells that share no line: the walk can never leave the one it began on
            stuck: #{ table: [[1.0, 0.0], [0.0, 1.0]], row: 0, col: 0, uniforms: [0.0, 0.5, 0.875, 0.75] },
        },
    }
}

fn run(input) {
    let table = input.table;
    let wide = table[0].len();
    if table.some(|line| line.len() != wide) {
        throw "every row must have as many columns as the first";
    }
    let row = input.row;
    let col = input.col;
    if row >= table.len() || col >= wide || table[row][col] <= 0 {
        throw "the walk must start on a cell with a weight above 0";
    }
    let visits = [];
    for line in table {
        let none = [];
        none.pad(wide, 0);
        visits.push(none);
    }
    let steps = [];
    for (u, k) in input.uniforms {
        let across = k % 2 == 0;
        let line = if across { table[row] } else { table.map(|r| r[col]) };
        let sum = 0.0;
        for w in line {
            sum += w;
        }
        let target = u * sum;
        let picked = 0;
        let below = 0.0;
        for (w, i) in line {
            if w > 0 {
                picked = i;
                below += w;
                if (target - below).sign() < 0 {
                    break;
                }
            }
        }
        if across { col = picked; } else { row = picked; }
        visits[row][col] += 1;
        steps.push(#{ turn: if across { "column" } else { "row" }, row: row, col: col, share: line[picked] / sum });
    }
    #{ steps: steps, visits: visits }
}

// Apart from the run: the cell drawn is given, and the number must lie between what the line weighs before it and
// what it weighs up to it; the visits are taken off again until none is left.
fn check(input, output) {
    if output.steps.len() != input.uniforms.len() || output.visits.len() != input.table.len()
        || output.visits.some(|line| line.len() != input.table[0].len()) {
        return false;
    }
    let left = output.visits;
    let row = input.row;
    let col = input.col;
    for (s, k) in output.steps {
        let across = k % 2 == 0;
        if s.turn != (if across { "column" } else { "row" }) || (if across { s.row != row } else { s.col != col })
            || s.row < 0 || s.row >= input.table.len() || s.col < 0 || s.col >= input.table[0].len() {
            return false;
        }
        let place = if across { s.col } else { s.row };
        let before = 0.0;
        let beyond = 0.0;
        for i in 0..(if across { input.table[0].len() } else { input.table.len() }) {
            let w = if across { input.table[row][i] } else { input.table[i][col] };
            if i < place { before += w; }
            if i > place { beyond += w; }
        }
        let own = input.table[s.row][s.col];
        let sum = before + own + beyond;
        let target = input.uniforms[k] * sum;
        if own <= 0 || (target - before).sign() < 0 || (beyond > 0 && (target - before - own).sign() >= 0) || (s.share * sum - own).abs() > 1e-9 * sum {
            return false;
        }
        row = s.row;
        col = s.col;
        left[row][col] -= 1;
    }
    left.all(|line| line.all(|v| v == 0))
}
