//! # Longest common subsequence
//!
//! The longest sequence of characters both strings contain in the same order, not necessarily
//! side by side: fill a table over every pair of prefixes, then read one such sequence back from
//! its corner.
//!
//! The rows of `table` spell the first string and its columns the second, row and column 0 being
//! the empty prefix. A cell holds the length of the longest common subsequence of the two
//! prefixes: one more than its diagonal neighbour when the characters match, otherwise the larger
//! of the cells above and to the left. The traceback starts in the bottom-right corner: a diagonal
//! step takes the matching character, any other step moves towards the larger neighbour (up on a
//! tie); `path` lists the cells it visits as [row, column]. The characters collected, in reverse,
//! are one longest common subsequence; there may be others of the same length. The same table
//! with costs instead of lengths is edit distance and global alignment.

fn example() {
    #{ a: "ABCBDAB", b: "BDCABA" }
}

fn meta() {
    #{
        entry: "longest-common-subsequence",
        params: #{
            a: #{ label: "First string", help: "the rows, at most 64 characters" },
            b: #{ label: "Second string", help: "the columns, at most 64 characters" },
        },
    }
}

fn run(input) {
    let x = input.a.to_chars();
    let y = input.b.to_chars();
    let m = x.len();
    let n = y.len();
    if m > 64 || n > 64 {
        throw "each string has at most 64 characters";
    }
    let table = [];
    for i in 0..=m {
        let row = [];
        row.pad(n + 1, 0);
        table.push(row);
    }
    let matches = 0;
    for i in 1..=m {
        for j in 1..=n {
            if x[i - 1] == y[j - 1] {
                table[i][j] = table[i - 1][j - 1] + 1;
                matches += 1;
            } else {
                let up = table[i - 1][j];
                let left = table[i][j - 1];
                table[i][j] = if up >= left { up } else { left };
            }
        }
    }
    let i = m;
    let j = n;
    let path = [[i, j]];
    let rev = [];
    while i > 0 && j > 0 {
        if x[i - 1] == y[j - 1] {
            rev.push(x[i - 1]);
            i -= 1;
            j -= 1;
        } else if table[i - 1][j] >= table[i][j - 1] {
            i -= 1;
        } else {
            j -= 1;
        }
        path.push([i, j]);
    }
    let lcs = "";
    let k = rev.len();
    while k > 0 {
        k -= 1;
        lcs += rev[k];
    }
    #{
        length: table[m][n],
        lcs: lcs,
        cells: m * n,
        matching_cells: matches,
        table: table,
        path: path,
    }
}

// Independent of `run`: the witness is a subsequence of both strings and as long as reported;
// when the shorter string has at most 12 characters, every subset of it is tried and none longer
// is common to both (a brute force over 2^12 subsets at most). `traced` judges the table, the
// path and the counts.
fn check(input, output) {
    let x = input.a.to_chars();
    let y = input.b.to_chars();
    let w = output.lcs.to_chars();
    if w.len() != output.length {
        return false;
    }
    for s in [x, y] {
        let k = 0;
        for c in s {
            if k < w.len() && c == w[k] {
                k += 1;
            }
        }
        if k != w.len() {
            return false;
        }
    }
    let short = if x.len() <= y.len() { x } else { y };
    let long = if x.len() <= y.len() { y } else { x };
    let k = short.len();
    if k > 12 {
        return traced(x, y, output);
    }
    let best = 0;
    for mask in 0..(1 << k) {
        let size = 0;
        for b in 0..k {
            if ((mask >> b) & 1) == 1 {
                size += 1;
            }
        }
        if size <= best {
            continue;
        }
        // greedy: is this subset of the short string, in order, a subsequence of the long one?
        let b = 0;
        let ok = true;
        for c in long {
            while b < k && ((mask >> b) & 1) == 0 {
                b += 1;
            }
            if b == k {
                break;
            }
            if c == short[b] {
                b += 1;
            }
        }
        while b < k && ((mask >> b) & 1) == 0 {
            b += 1;
        }
        if b == k {
            best = size;
        }
    }
    best == output.length && traced(x, y, output)
}

// Whether every cell of the table is the largest its three neighbours allow, which by induction
// fixes them all; the path walks back from the corner by those cells and spells the witness; and
// the matching cells are, for each character, its count in one string times that in the other.
fn traced(x, y, output) {
    let m = x.len();
    let n = y.len();
    let t = output.table;
    if t.len() != m + 1 || output.cells != m * n || output.length != t[m][n] {
        return false;
    }
    for i in 0..=m {
        if t[i].len() != n + 1 {
            return false;
        }
        for j in 0..=n {
            let most = 0;
            if i > 0 && j > 0 {
                most = max(max(t[i - 1][j], t[i][j - 1]), t[i - 1][j - 1] + if x[i - 1] == y[j - 1] { 1 } else { 0 });
            }
            if t[i][j] != most {
                return false;
            }
        }
    }
    let i = m;
    let j = n;
    let taken = "";
    for k in 0..output.path.len() {
        let to = output.path[k];
        if k > 0 {
            if i == 0 || j == 0 {
                return false;
            }
            if x[i - 1] == y[j - 1] {
                taken = x[i - 1] + taken;
                i -= 1;
                j -= 1;
            } else if t[i - 1][j] == t[i][j] {
                // a cell without a match equals its larger neighbour, and up goes first
                i -= 1;
            } else {
                j -= 1;
            }
        }
        if to != [i, j] {
            return false;
        }
    }
    let count = #{};
    for c in y {
        let c = c.to_string();
        count[c] = (count[c] ?? 0) + 1;
    }
    let matching = 0;
    for c in x {
        matching += count[c.to_string()] ?? 0;
    }
    (i == 0 || j == 0) && taken == output.lcs && matching == output.matching_cells
}
