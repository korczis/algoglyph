//! # Strassen's matrix multiplication
//!
//! C = A·B for two n × n integer matrices, n a power of two, by Strassen's seven products of
//! quadrant sums in place of the eight quadrant products, applied recursively down to single
//! entries with no cutoff.
//!
//! The seven products: M1 = (A11 + A22)(B11 + B22), M2 = (A21 + A22) B11, M3 = A11 (B12 − B22),
//! M4 = A22 (B21 − B11), M5 = (A11 + A12) B22, M6 = (A21 − A11)(B11 + B12),
//! M7 = (A12 − A22)(B21 + B22); then C11 = M1 + M4 − M5 + M7, C12 = M3 + M5, C21 = M2 + M4 and
//! C22 = M1 − M2 + M3 + M6.
//!
//! For n = 2^k that is exactly 7^k scalar multiplications, against n³ for the triple loop, and
//! 6(7^k − 4^k) additions and subtractions: each level forms ten operand sums and eight combining
//! sums of half-size quadrants, as the plate's meter counts them. The arithmetic is exact
//! integer arithmetic, so `c` equals the triple loop's product entry by entry. `steps` has one row per
//! depth of the recursion: 7 times as many calls each time, on blocks of half the side.

fn example() {
    // the plate's two operands at its default seed, at 4 × 4
    #{
        a: [[1, -4, 8, 0], [3, -4, -5, -2], [-3, 2, 4, 5], [2, 9, -3, 5]],
        b: [[7, -6, 3, -7], [-6, -5, -7, -6], [-7, -6, -1, -1], [1, 0, 8, -3]],
    }
}

fn meta() {
    #{
        entry: "strassen",
        params: #{
            a: #{ max_items: 32, help: "a square matrix as its rows, its side a power of two; every entry within ±1,000,000" },
            b: #{ max_items: 32, help: "a square matrix of the same side as its rows; every entry within ±1,000,000" },
        },
        examples: #{
            // 2 × 2: the seven products once, 7 multiplications and 18 additions
            two: #{ a: [[1, 2], [3, 4]], b: [[5, 6], [7, 8]] },
            // the identity leaves B unchanged at 8 × 8: 7³ = 343 multiplications against 512
            identity_8: #{
                a: [[1, 0, 0, 0, 0, 0, 0, 0], [0, 1, 0, 0, 0, 0, 0, 0], [0, 0, 1, 0, 0, 0, 0, 0], [0, 0, 0, 1, 0, 0, 0, 0],
                    [0, 0, 0, 0, 1, 0, 0, 0], [0, 0, 0, 0, 0, 1, 0, 0], [0, 0, 0, 0, 0, 0, 1, 0], [0, 0, 0, 0, 0, 0, 0, 1]],
                b: [[1, 2, 3, 4, 5, 6, 7, 8], [2, 3, 4, 5, 6, 7, 8, 9], [3, 4, 5, 6, 7, 8, 9, 1], [4, 5, 6, 7, 8, 9, 1, 2],
                    [5, 6, 7, 8, 9, 1, 2, 3], [6, 7, 8, 9, 1, 2, 3, 4], [7, 8, 9, 1, 2, 3, 4, 5], [8, 9, 1, 2, 3, 4, 5, 6]],
            },
        },
    }
}

fn run(input) {
    let a = input.a;
    let b = input.b;
    let n = a.len();
    if n < 1 || n > 32 || (n & (n - 1)) != 0 || b.len() != n {
        throw "square n × n operands with n a power of two up to 32";
    }
    for row in a + b {
        if type_of(row) != "array" || row.len() != n {
            throw "square n × n operands with n a power of two up to 32";
        }
        for v in row {
            if type_of(v) != "i64" || v < -1_000_000 || v > 1_000_000 {
                throw "every entry is an integer within ±1,000,000";
            }
        }
    }
    let k = 0;
    while (1 << k) < n {
        k += 1;
    }
    let r = strassen(a, b);
    #{ n: n, levels: k, c: r.c, multiplications: r.mul, additions: r.add, triple_loop: n * n * n,
        steps: depth_rows(n, r.calls) }
}

// One call: C = X·Y for two s × s matrices, with the multiplications and additions it and its
// calls made.
fn strassen(x, y) {
    let s = x.len();
    if s == 1 {
        return #{ c: [[x[0][0] * y[0][0]]], mul: 1, add: 0, calls: [1] };
    }
    let h = s / 2;
    let a11 = quad(x, 0, 0, h);
    let a12 = quad(x, 0, h, h);
    let a21 = quad(x, h, 0, h);
    let a22 = quad(x, h, h, h);
    let b11 = quad(y, 0, 0, h);
    let b12 = quad(y, 0, h, h);
    let b21 = quad(y, h, 0, h);
    let b22 = quad(y, h, h, h);
    let m1 = strassen(plus(a11, a22, 1), plus(b11, b22, 1));
    let m2 = strassen(plus(a21, a22, 1), b11);
    let m3 = strassen(a11, plus(b12, b22, -1));
    let m4 = strassen(a22, plus(b21, b11, -1));
    let m5 = strassen(plus(a11, a12, 1), b22);
    let m6 = strassen(plus(a21, a11, -1), plus(b11, b12, 1));
    let m7 = strassen(plus(a12, a22, -1), plus(b21, b22, 1));
    let c11 = plus(plus(plus(m1.c, m4.c, 1), m5.c, -1), m7.c, 1);
    let c12 = plus(m3.c, m5.c, 1);
    let c21 = plus(m2.c, m4.c, 1);
    let c22 = plus(plus(plus(m1.c, m2.c, -1), m3.c, 1), m6.c, 1);
    let c = [];
    for i in 0..h {
        c.push(c11[i] + c12[i]);
    }
    for i in 0..h {
        c.push(c21[i] + c22[i]);
    }
    let mul = m1.mul + m2.mul + m3.mul + m4.mul + m5.mul + m6.mul + m7.mul;
    let add = m1.add + m2.add + m3.add + m4.add + m5.add + m6.add + m7.add + 18 * h * h;
    #{ c: c, mul: mul, add: add,
        calls: count_calls([m1.calls, m2.calls, m3.calls, m4.calls, m5.calls, m6.calls, m7.calls]) }
}

// One row per depth of the recursion: the size of its calls, how many there were and what they cost
// on their own, the multiplication of a single entry or the additions that combine the products.
fn depth_rows(n, calls) {
    let rows = [];
    let s = n;
    for d in 0..calls.len() {
        let c = calls[d];
        rows.push(#{ depth: d, size: s, calls: c, multiplications: if s == 1 { c } else { 0 }, additions: if s == 1 { 0 } else { c * (18 * (s / 2) * (s / 2)) } });
        s /= 2;
    }
    rows
}

// The calls of `strassen` below one call, by depth: itself, then the sums of its calls'.
fn count_calls(below) {
    let calls = [1];
    for d in 0..below[0].len() {
        let c = 0;
        for b in below {
            c += b[d];
        }
        calls.push(c);
    }
    calls
}

// The h × h block of `m` whose top left entry is at row r, column c.
fn quad(m, r, c, h) {
    let q = [];
    for i in 0..h {
        q.push(m[r + i].extract(c, h));
    }
    q
}

// P + sign·Q, entry by entry.
fn plus(p, q, sign) {
    let out = [];
    for i in 0..p.len() {
        let row = [];
        for j in 0..p.len() {
            row.push(if sign > 0 { p[i][j] + q[i][j] } else { p[i][j] - q[i][j] });
        }
        out.push(row);
    }
    out
}

// Independent of `run`: the triple loop gives the same matrix entry by entry, and the counts are
// the closed forms 7^k and 6(7^k − 4^k) of M(n) = 7M(n/2) and A(n) = 7A(n/2) + 18(n/2)², with
// M(1) = 1 and A(1) = 0.
fn check(input, output) {
    let a = input.a;
    let b = input.b;
    let n = a.len();
    if output.n != n || output.c.len() != n || (1 << output.levels) != n {
        return false;
    }
    for i in 0..n {
        let row = output.c[i];
        if row.len() != n {
            return false;
        }
        for j in 0..n {
            let s = 0;
            for t in 0..n {
                s += a[i][t] * b[t][j];
            }
            if row[j] != s {
                return false;
            }
        }
    }
    let calls = 1;
    let size = output.n;
    let added = 0;
    if output.steps.len() != output.levels + 1 {
        return false;
    }
    for d in 0..output.steps.len() {
        let row = output.steps[d];
        let own = if size == 1 { 0 } else { calls * (18 * (size / 2) * (size / 2)) };
        if row != #{ depth: d, size: size, calls: calls, multiplications: if size == 1 { calls } else { 0 }, additions: own } {
            return false;
        }
        added += own;
        calls *= 7;
        size /= 2;
    }
    if added != output.additions {
        return false;
    }
    let p7 = 1;
    let p4 = 1;
    for i in 0..output.levels {
        p7 *= 7;
        p4 *= 4;
    }
    output.multiplications == p7 && output.additions == 6 * (p7 - p4) && output.triple_loop == n * n * n
}
