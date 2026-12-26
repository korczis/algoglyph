//! # Eight queens by backtracking
//!
//! Place n queens on an n × n board so that none attacks another, row by row: in each row try
//! every column, take a square only if no queen above shares its column or either diagonal, and
//! when a row has no free square left take back the queen above it and move it on.
//!
//! The search keeps three sets of flags, the columns and the two diagonals, and does not stop at
//! the first solution: it runs to the end of the tree and counts every one, 92 for eight queens.
//! `tries` counts the squares tried, every column of a row once per visit to the row; `placed_on`
//! counts how often a queen was placed on each square and `placed_by_row` how many queens each row
//! took, which peaks in the rows just past the middle, since near the top there are few partial
//! boards to extend and near the bottom few of them survive. A backtrack is a row left with no free
//! square while a queen stands above it. `board` is the first solution found, 1 for a queen, and
//! `first` its column in each row.

fn example() {
    #{ n: 8 }
}

fn meta() {
    #{
        entry: "n-queens",
        params: #{ n: #{ min: 1, max: 9, label: "Board size n" } },
    }
}

fn run(input) {
    let n = input.n;
    let col = [];
    col.pad(n, -1);
    let used = [];
    used.pad(n, false);
    let down = [];
    down.pad(2 * n - 1, false);
    let up = [];
    up.pad(2 * n - 1, false);
    let placed_on = [];
    for r in 0..n {
        let row = [];
        row.pad(n, 0);
        placed_on.push(row);
    }
    let placed_by_row = [];
    placed_by_row.pad(n, 0);
    let solutions = 0;
    let tries = 0;
    let backtracks = 0;
    let first = [];
    let row = 0;
    while row >= 0 {
        let c = col[row];
        if c >= 0 {
            used[c] = false;
            down[row + c] = false;
            up[row - c + n - 1] = false;
        }
        c += 1;
        let free = false;
        while c < n {
            tries += 1;
            if !used[c] && !down[row + c] && !up[row - c + n - 1] {
                free = true;
                break;
            }
            c += 1;
        }
        if free {
            col[row] = c;
            used[c] = true;
            down[row + c] = true;
            up[row - c + n - 1] = true;
            placed_on[row][c] += 1;
            placed_by_row[row] += 1;
            if row == n - 1 {
                solutions += 1;
                if first.len() == 0 {
                    first = col;
                }
            } else {
                row += 1;
                col[row] = -1;
            }
        } else {
            col[row] = -1;
            if row > 0 {
                backtracks += 1;
            }
            row -= 1;
        }
    }
    let board = [];
    for r in 0..n {
        let line = [];
        line.pad(n, 0);
        if first.len() == n {
            line[first[r]] = 1;
        }
        board.push(line);
    }
    let placed = 0;
    for p in placed_by_row {
        placed += p;
    }
    #{
        n: n,
        solutions: solutions,
        placements: placed,
        tries: tries,
        backtracks: backtracks,
        first: first,
        board: board,
        placed_on: placed_on,
        placed_by_row: placed_by_row,
    }
}

// Independent of `run`: the first solution has one queen in every row and no two queens share a
// column or a diagonal, and the count is the published number of solutions for this n (OEIS
// A000170): none for 2 and 3, 92 for 8, 352 for 9.
fn check(input, output) {
    let n = input.n;
    let known = [1, 0, 0, 2, 10, 4, 40, 92, 352];
    if output.n != n || output.solutions != known[n - 1] || !counted(output) {
        return false;
    }
    let q = output.first;
    if q.len() != (if output.solutions == 0 { 0 } else { n }) || output.board.len() != n {
        return false;
    }
    for r in 0..n {
        let queens = 0;
        for c in 0..n {
            queens += output.board[r][c].abs();
        }
        if q.is_empty() {
            if queens != 0 {
                return false;
            }
            continue;
        }
        if queens != 1 || output.board[r][q[r]] != 1 {
            return false;
        }
        for s in 0..r {
            if q[s] == q[r] || (q[s] - q[r]).abs() == r - s {
                return false;
            }
        }
    }
    true
}

// Whether the counters fit each other. The row above sends the search into a row once for each
// queen placed there; every visit tries all n columns and, below the first row, ends in one
// backtrack; the last row takes the solutions. The first two rows are counted in closed form. In
// the rows between, only another search would tell the exact numbers: they are mirror images, as
// the boards are, and r queens attack at least r and at most 3r squares of the next row.
fn counted(output) {
    let n = output.n;
    if output.placed_by_row.len() != n || output.placed_on.len() != n {
        return false;
    }
    let above = 1;
    let visits = 0;
    let placed = 0;
    for r in 0..n {
        let row = output.placed_on[r];
        let sum = 0;
        for c in 0..n {
            sum += row[c];
            if row[c] < 0 || row[c] > above || row[c] != row[n - 1 - c] {
                return false;
            }
            if r == 0 && row[c] != 1 || r == 1 && row[c] != n - (if c == 0 || c == n - 1 { 2 } else { 3 }) {
                return false;
            }
        }
        if row.len() != n || sum != output.placed_by_row[r] || sum > (n - r) * above || sum < (n - 3 * r) * above {
            return false;
        }
        visits += above;
        placed += sum;
        above = sum;
    }
    above == output.solutions && output.placements == placed && output.tries == n * visits
        && output.backtracks == visits - 1
}
