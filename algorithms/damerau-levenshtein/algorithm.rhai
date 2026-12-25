//! # Damerau–Levenshtein distance
//!
//! The fewest edits that turn one string into another, where an edit replaces, inserts or deletes
//! one character or swaps two neighbours.
//!
//! The rows of `table` spell the first string and its columns the second, row and column 0 being
//! the empty prefix; a cell holds the distance of the two prefixes. It is the least of four: the
//! cell above and one deletion, the cell to the left and one insertion, the diagonal cell and a
//! replacement (nothing when the characters agree), and a swap. For the swap, look back in the
//! first string for the last place of the second string's character and in the second for the last
//! place of the first's; the characters between those places are deleted and inserted around it.
//!
//! `variant` says how often a character may be edited. `unrestricted` is Lowrance and Wagner's
//! distance: characters may be edited between the two that change places. `restricted`, also called
//! optimal string alignment, lets a swap stand only where nothing lies between them, so no part of
//! the string is edited twice; it is sometimes larger and is not a metric.
//!
//! `steps` reads one cheapest script back from the corner, in the order of the strings. On a tie it
//! takes the diagonal, then a swap, then a deletion, then an insertion. `cells` counts the cells that
//! were worked out, row 0 and column 0 left aside.

fn example() {
    #{ a: "recieve", b: "receive", variant: "unrestricted" }
}

fn meta() {
    #{
        entry: "damerau-levenshtein",
        params: #{
            a: #{ label: "First string", help: "the rows, at most 64 characters" },
            b: #{ label: "Second string", help: "the columns, at most 64 characters" },
            variant: #{
                options: ["unrestricted", "restricted"],
                help: "whether characters between two swapped ones may be edited too",
            },
        },
        examples: #{
            // one insertion between the two characters that change places
            edited_between: #{ a: "ca", b: "abc", variant: "unrestricted" },
            // the same pair when no part may be edited twice: one more edit
            not_edited_twice: #{ a: "ca", b: "abc", variant: "restricted" },
            // nothing in common: every character replaced, the rest inserted
            nothing_shared: #{ a: "abc", b: "uvwxy", variant: "unrestricted" },
            // from nothing: only insertions
            from_empty: #{ a: "", b: "word", variant: "restricted" },
        },
    }
}

/// The last places before (i, j) where the two characters of the cell stand crosswise, or zeros:
/// a[k] is b[j] and b[l] is a[i], counted from 1.
fn crossing(x, y, i, j, last_row, last_column, free) {
    if free {
        let k = last_row[y[j - 1].to_string()] ?? 0;
        return if k > 0 && last_column > 0 { [k, last_column] } else { [0, 0] };
    }
    if i > 1 && j > 1 && x[i - 2] == y[j - 1] && x[i - 1] == y[j - 2] { [i - 1, j - 1] } else { [0, 0] }
}

fn run(input) {
    let x = input.a.to_chars();
    let y = input.b.to_chars();
    let m = x.len();
    let n = y.len();
    if m > 64 || n > 64 {
        throw "each string has at most 64 characters";
    }
    let free = input.variant == "unrestricted";
    let table = [];
    for i in 0..=m {
        let row = [];
        row.pad(n + 1, 0);
        row[0] = i;
        table.push(row);
    }
    for j in 0..=n {
        table[0][j] = j;
    }
    // where each cell's swap starts, kept for the way back
    let crossings = [];
    // the last row above whose character is this one
    let last_row = #{};
    for i in 1..=m {
        let row = [];
        // the last column to the left whose character is this row's
        let last_column = 0;
        for j in 1..=n {
            let same = x[i - 1] == y[j - 1];
            let least = table[i - 1][j - 1] + if same { 0 } else { 1 };
            let deleted = table[i - 1][j] + 1;
            if deleted < least { least = deleted; }
            let inserted = table[i][j - 1] + 1;
            if inserted < least { least = inserted; }
            let c = crossing(x, y, i, j, last_row, last_column, free);
            if c[0] > 0 {
                let swapped = table[c[0] - 1][c[1] - 1] + (i - c[0]) + (j - c[1]) - 1;
                if swapped < least { least = swapped; }
            }
            row.push(c);
            table[i][j] = least;
            if same { last_column = j; }
        }
        last_row[x[i - 1].to_string()] = i;
        crossings.push(row);
    }
    let steps = [];
    let i = m;
    let j = n;
    let swaps = 0;
    while i > 0 || j > 0 {
        let here = table[i][j];
        let both = i > 0 && j > 0;
        let from_i = i;
        let from_j = j;
        let op = "";
        if both && here == table[i - 1][j - 1] + if x[i - 1] == y[j - 1] { 0 } else { 1 } {
            op = if x[i - 1] == y[j - 1] { "keep" } else { "replace" };
            from_i -= 1;
            from_j -= 1;
        } else {
            let c = if both { crossings[i - 1][j - 1] } else { [0, 0] };
            if c[0] > 0 && here == table[c[0] - 1][c[1] - 1] + (i - c[0]) + (j - c[1]) - 1 {
                op = "swap";
                from_i = c[0] - 1;
                from_j = c[1] - 1;
                swaps += 1;
            } else if i > 0 && here == table[i - 1][j] + 1 {
                op = "delete";
                from_i -= 1;
            } else {
                op = "insert";
                from_j -= 1;
            }
        }
        let from = "";
        for k in from_i..i { from += x[k]; }
        let to = "";
        for k in from_j..j { to += y[k]; }
        steps.push(#{
            op: op, from: from, to: to, row: i, column: j,
            cost: here - table[from_i][from_j], distance: here,
        });
        i = from_i;
        j = from_j;
    }
    steps.reverse();
    #{ distance: table[m][n], swaps: swaps, cells: m * n, steps: steps, table: table }
}

// Apart from `run`: nothing is minimised again. The script must spell both strings and cost what is
// claimed, so the distance is not smaller; and no cell may lie above a neighbour plus the edit that
// leads from there, so the corner is not larger than any script costs. Every cell must also equal one
// of those offers, which settles the cells no script passes through. Looking at the last crosswise
// places is enough, for an earlier one is never cheaper: its swap costs the characters in between
// more, and the cell it starts from is smaller by at most as many.
fn check(input, output) {
    let x = input.a.to_chars();
    let y = input.b.to_chars();
    let free = input.variant == "unrestricted";
    let t = output.table;
    let a = "";
    let b = "";
    let cost = 0;
    let swaps = 0;
    for s in output.steps {
        let u = s.from.to_chars();
        let v = s.to.to_chars();
        let p = u.len();
        let q = v.len();
        let lawful = switch s.op {
            "keep" => p == 1 && s.from == s.to && s.cost == 0,
            "replace" => p == 1 && q == 1 && s.from != s.to && s.cost == 1,
            "delete" => p == 1 && q == 0 && s.cost == 1,
            "insert" => p == 0 && q == 1 && s.cost == 1,
            "swap" => p > 1 && q > 1 && u[0] == v[q - 1] && v[0] == u[p - 1]
                && s.cost == p + q - 3 && (free || p + q == 4),
            _ => false,
        };
        if !lawful {
            return false;
        }
        a += s.from;
        b += s.to;
        cost += s.cost;
        if s.op == "swap" { swaps += 1; }
        if s.distance != cost || s.row != a.len() || s.column != b.len() {
            return false;
        }
    }
    if a != input.a || b != input.b || cost != output.distance || swaps != output.swaps {
        return false;
    }
    if t.len() != x.len() + 1 || t[0][0] != 0 || t[x.len()][y.len()] != cost || output.cells != x.len() * y.len() {
        return false;
    }
    // for each column, the last row above that holds its character
    let above = [];
    above.pad(y.len(), 0);
    for i in 0..=x.len() {
        if t[i].len() != y.len() + 1 {
            return false;
        }
        let left = 0;
        for j in 0..=y.len() {
            let here = t[i][j];
            if (i > 0 && here > t[i - 1][j] + 1) || (j > 0 && here > t[i][j - 1] + 1) {
                return false;
            }
            // whether some offer gives the cell its value; the first cell has none and is 0
            let met = i + j == 0 || (i > 0 && here == t[i - 1][j] + 1) || (j > 0 && here == t[i][j - 1] + 1);
            if i > 0 && j > 0 {
                let same = x[i - 1] == y[j - 1];
                let diagonal = t[i - 1][j - 1] + if same { 0 } else { 1 };
                if here > diagonal {
                    return false;
                }
                if here == diagonal { met = true; }
                let k = above[j - 1];
                if k > 0 && left > 0 && (free || (k == i - 1 && left == j - 1)) {
                    let swapped = t[k - 1][left - 1] + (i - k) + (j - left) - 1;
                    if here > swapped {
                        return false;
                    }
                    if here == swapped { met = true; }
                }
                if same {
                    left = j;
                    above[j - 1] = i;
                }
            }
            if !met {
                return false;
            }
        }
    }
    true
}
