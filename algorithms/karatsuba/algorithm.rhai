//! # Polynomial multiplication by divide and conquer
//!
//! Karatsuba's product of two coefficient lists: split both factors in half, x = x0 + x1·t^h,
//! and recurse on three half-size products, x0·y0, x1·y1 and (x0 + x1)(y0 + y1), from which the
//! middle term follows by two subtractions; four would be the schoolbook method.
//!
//! Coefficients are listed lowest power first. Both factors are padded with zeros to the same
//! power of two n = 2^k, so the recursion reaches single coefficients after k levels and costs
//! exactly 3^k multiplications, against the schoolbook method's len(a)·len(b). A call on s
//! coefficients counts s additions to form the two operand sums and five per coefficient of its
//! s − 1 long sub-products when combining them, 6s − 5 in all, as the plate's meter does. With
//! decimal digits as coefficients (each 0 to 9) the product, carried, is the product of the two
//! integers they spell, `integer`, least significant digit first in the lists.
//! `steps` has one row per depth of the recursion, from the whole factors down to single
//! coefficients: 3 times as many calls each time, of half the size.

fn example() {
    // the plate's two factors of 8 digits at its default seed
    #{ a: [5, 2, 9, 5, 6, 2, 2, 4], b: [3, 5, 7, 7, 6, 9, 3, 7] }
}

fn meta() {
    #{
        entry: "karatsuba",
        params: #{
            a: #{ max_items: 256, help: "coefficients of the first factor, lowest power first, each within ±1,000,000" },
            b: #{ max_items: 256, help: "coefficients of the second factor, lowest power first, each within ±1,000,000" },
        },
        examples: #{
            // 2^5 coefficients each: 3^5 = 243 multiplications against 32² = 1,024
            ones_32: #{ a: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
                b: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
            // (1 + t)(1 − t) = 1 − t²: signed coefficients, factors of different lengths
            signed: #{ a: [1, 1], b: [1, 0, -1] },
        },
    }
}

fn run(input) {
    let a = input.a;
    let b = input.b;
    if a.len() < 1 || b.len() < 1 {
        throw "each factor has at least one coefficient";
    }
    let digits = true;
    for v in a + b {
        if type_of(v) != "i64" || v < -1_000_000 || v > 1_000_000 {
            throw "every coefficient is an integer within ±1,000,000";
        }
        if v < 0 || v > 9 {
            digits = false;
        }
    }
    let n = 1;
    let k = 0;
    while n < a.len() || n < b.len() {
        n *= 2;
        k += 1;
    }
    let x = a;
    x.pad(n, 0);
    let y = b;
    y.pad(n, 0);
    let r = kara(x, y);
    let product = r.out.extract(0, a.len() + b.len() - 1);
    #{
        n: n,
        levels: k,
        product: product,
        multiplications: r.mul,
        additions: r.add,
        schoolbook: a.len() * b.len(),
        integer: if digits { carry(product) } else { "" },
        steps: depth_rows(n, r.calls),
    }
}

// One call on two lists of s = 2^j coefficients: the product's 2s − 1 coefficients and the
// multiplications and additions it and its calls made.
fn kara(x, y) {
    let s = x.len();
    if s == 1 {
        return #{ out: [x[0] * y[0]], mul: 1, add: 0, calls: [1] };
    }
    let h = s / 2;
    let x0 = x.extract(0, h);
    let x1 = x.extract(h, h);
    let y0 = y.extract(0, h);
    let y1 = y.extract(h, h);
    let sx = [];
    let sy = [];
    for i in 0..h {
        sx.push(x0[i] + x1[i]);
        sy.push(y0[i] + y1[i]);
    }
    let p0 = kara(x0, y0);
    let p2 = kara(x1, y1);
    let p1 = kara(sx, sy);
    let q0 = p0.out;
    let q1 = p1.out;
    let q2 = p2.out;
    let out = [];
    out.pad(2 * s - 1, 0);
    for i in 0..(s - 1) {
        out[i] += q0[i];
        out[i + s] += q2[i];
        out[i + h] += q1[i] - q0[i] - q2[i];
    }
    #{ out: out, mul: p0.mul + p1.mul + p2.mul, add: p0.add + p1.add + p2.add + 6 * s - 5,
        calls: count_calls([p0.calls, p1.calls, p2.calls]) }
}

// One row per depth of the recursion: the size of its calls, how many there were and what they cost
// on their own, the multiplication of a single entry or the additions that combine the products.
fn depth_rows(n, calls) {
    let rows = [];
    let s = n;
    for d in 0..calls.len() {
        let c = calls[d];
        rows.push(#{ depth: d, size: s, calls: c, multiplications: if s == 1 { c } else { 0 }, additions: if s == 1 { 0 } else { c * (6 * s - 5) } });
        s /= 2;
    }
    rows
}

// The calls of `kara` below one call, by depth: itself, then the sums of its calls'.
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

// Coefficients of powers of ten, lowest first, carried into a decimal string.
fn carry(c) {
    let d = [];
    let k = 0;
    let i = 0;
    while i < c.len() || k != 0 {
        let v = k;
        if i < c.len() {
            v += c[i];
        }
        d.push(v % 10);
        k = v / 10;
        i += 1;
    }
    while d.len() > 1 && d[d.len() - 1] == 0 {
        d.pop();
    }
    let s = "";
    for j in 0..d.len() {
        s += d[d.len() - 1 - j];
    }
    s
}

// Independent of `run`: the schoolbook convolution, every product a_i·b_j summed into place,
// gives the same coefficients; the counts are the closed forms 3^k and (19·3^k − 24n + 5)/2 of
// the recurrences M(n) = 3M(n/2), A(n) = 3A(n/2) + 6n − 5 with M(1) = 1, A(1) = 0; and the carried
// integer is checked modulo two primes against the factors' own integers, with no carrying.
fn check(input, output) {
    let a = input.a;
    let b = input.b;
    let c = [];
    c.pad(a.len() + b.len() - 1, 0);
    for i in 0..a.len() {
        for j in 0..b.len() {
            c[i + j] += a[i] * b[j];
        }
    }
    if output.product != c {
        return false;
    }
    let p3 = 1;
    for i in 0..output.levels {
        p3 *= 3;
    }
    let n = output.n;
    if (1 << output.levels) != n || n < a.len() || n < b.len() || (n > 1 && n / 2 >= a.len() && n / 2 >= b.len()) {
        return false;
    }
    if output.schoolbook != a.len() * b.len() {
        return false;
    }
    if output.multiplications != p3 || 2 * output.additions != 19 * p3 - 24 * n + 5 {
        return false;
    }
    let calls = 1;
    let size = output.n;
    if output.steps.len() != output.levels + 1 {
        return false;
    }
    for d in 0..output.steps.len() {
        let row = output.steps[d];
        let own = if size == 1 { 0 } else { calls * (6 * size - 5) };
        if row != #{ depth: d, size: size, calls: calls, multiplications: if size == 1 { calls } else { 0 }, additions: own } {
            return false;
        }
        calls *= 3;
        size /= 2;
    }
    let digits = true;
    for v in a + b {
        if v < 0 || v > 9 {
            digits = false;
        }
    }
    if output.integer == "" || !digits {
        return output.integer == "" && !digits;
    }
    let spelled = [];
    for ch in output.integer {
        spelled.push(ch.to_string().parse_int());
    }
    for p in [1_000_000_007, 998_244_353] {
        if residue(spelled, p, false) != (residue(a, p, true) * residue(b, p, true)) % p {
            return false;
        }
    }
    true
}

// The integer spelled by decimal digits, modulo p, by Horner's rule; `low_first` when the least
// significant digit comes first.
fn residue(d, p, low_first) {
    let r = 0;
    for j in 0..d.len() {
        let v = if low_first { d[d.len() - 1 - j] } else { d[j] };
        r = (r * 10 + v) % p;
    }
    r
}
