//! # Additive congruential generator
//!
//! The lagged Fibonacci generator x_n = (x_{n−24} + x_{n−55}) mod 2^30, kept in a circular
//! table of the last 55 words: each new number is the sum of the words 24 and 55 places back,
//! written over the oldest.
//!
//! The table starts from the seed as the plate fills it: 55 draws of the mulberry32 generator,
//! each scaled to [0, 2^30), with the first word made odd so that the lowest bits never all
//! vanish. Their lowest bits obey b_n = b_{n−24} ⊕ b_{n−55}, a linear feedback shift register over
//! the trinomial x^55 + x^24 + 1, because the lowest bit of a sum ignores every carry;
//! `bit_relation_held` counts the outputs where it holds, which is every one. `chi_square` is
//! Pearson's χ² of the numbers scaled to [0, 1) over 16 equal bins (15 degrees of freedom) and
//! `serial_correlation` their lag-one correlation, in double precision. `steps` shows the first 24
//! numbers with the two words each is the sum of, and whether the sum passed 2^30.

fn example() {
    // the plate's default seed and its 4,096 numbers
    #{ seed: 4242, count: 4096 }
}

fn meta() {
    #{
        entry: "additive-congruential",
        params: #{
            seed: #{ min: 0, max: 2147483647, help: "seeds the 55-word table" },
            count: #{ min: 2, max: 65536, help: "numbers drawn" },
        },
        examples: #{
            seed_1: #{ seed: 1, count: 4096 },
            short: #{ seed: 7, count: 64 },
            // one pair of numbers, too few for a correlation
            two_numbers: #{ seed: 7, count: 2 },
        },
    }
}

fn run(input) {
    let count = input.count;
    if count < 2 || count > 65536 || input.seed < 0 || input.seed > 4294967295 {
        throw "2 to 65,536 numbers from a seed in 0 to 2^32 − 1";
    }
    let table = seed_table(input.seed);
    let t = table;
    let j = 0;
    let values = [];
    let steps = [];
    for i in 0..count {
        // t[j] is x_{n−55} and t[(j + 31) mod 55] is x_{n−24}
        let sum = t[j] + t[(j + 31) % 55];
        let v = sum % 1073741824;
        if i < 24 {
            steps.push(#{ back_55: t[j], back_24: t[(j + 31) % 55], outcome: if sum == v { "fits" } else { "wraps" }, value: v });
        }
        t[j] = v;
        j = (j + 1) % 55;
        values.push(v);
    }
    let xs = table + values;
    let held = 0;
    for n in 55..xs.len() {
        if (xs[n] & 1) == ((xs[n - 24] ^ xs[n - 55]) & 1) {
            held += 1;
        }
    }
    #{
        table: table,
        values: values,
        bit_relation_held: held,
        chi_square: chi_square(values),
        serial_correlation: serial(values),
        steps: steps,
    }
}

// (x·y) mod 2^32 for 0 ≤ x, y < 2^32, in 16-bit halves so that nothing passes 2^63.
fn mul32(x, y) {
    let lo = x * (y & 65535);
    let hi = ((x * (y >> 16)) & 65535) << 16;
    (lo + hi) & 4294967295
}

// The plate's table: mulberry32 from the seed, each draw u in [0, 1) scaled to ⌊u·2^30⌋, which is
// the 32-bit draw shifted right by two; the first word made odd.
fn seed_table(seed) {
    let a = seed & 4294967295;
    let t = [];
    for i in 0..55 {
        a = (a + 1831565813) & 4294967295;
        let z = a;
        z = mul32(z ^ (z >> 15), z | 1);
        z = z ^ ((z + mul32(z ^ (z >> 7), z | 61)) & 4294967295);
        z = z ^ (z >> 14);
        t.push(z >> 2);
    }
    t[0] = t[0] | 1;
    t
}

// Pearson's χ² of x/2^30 over 16 equal bins, summed bin by bin as the plate sums it.
fn chi_square(xs) {
    let counts = [];
    counts.pad(16, 0);
    for x in xs {
        counts[x >> 26] += 1;
    }
    let e = xs.len().to_float() / 16.0;
    let s = 0.0;
    for k in counts {
        let d = k.to_float() - e;
        s += d * d / e;
    }
    s
}

// The lag-one serial correlation of x/2^30, in the plate's order of summation.
fn serial(xs) {
    let n = xs.len() - 1;
    // one pair has no spread, so no correlation
    if n < 2 {
        return ();
    }
    let fm = 1073741824.0;
    let mx = 0.0;
    let my = 0.0;
    for i in 0..n {
        mx += xs[i].to_float() / fm;
        my += xs[i + 1].to_float() / fm;
    }
    mx /= n.to_float();
    my /= n.to_float();
    let sxy = 0.0;
    let sxx = 0.0;
    let syy = 0.0;
    for i in 0..n {
        let p = xs[i].to_float() / fm - mx;
        let q = xs[i + 1].to_float() / fm - my;
        sxy += p * q;
        sxx += p * p;
        syy += q * q;
    }
    sxy / (sxx * syy).sqrt()
}

// Independent of `run`'s circular table: the whole sequence, table then numbers, is read as one
// list, and every number must be the sum of the two 24 and 55 places before it mod 2^30, in
// [0, 2^30); the table has 55 words in range with an odd first one; the lowest-bit relation,
// tallied apart, holds for every number; χ² is recomputed from bins found by division, and the
// serial correlation from raw moments.
fn check(input, output) {
    let table = output.table;
    if table.len() != 55 || (table[0] & 1) != 1 || output.values.len() != input.count {
        return false;
    }
    let xs = table + output.values;
    for x in xs {
        if x < 0 || x >= 1073741824 {
            return false;
        }
    }
    let held = 0;
    for n in 55..xs.len() {
        if xs[n] != (xs[n - 24] + xs[n - 55]) % 1073741824 {
            return false;
        }
        if xs[n] % 2 == (xs[n - 24] % 2 + xs[n - 55] % 2) % 2 {
            held += 1;
        }
    }
    if held != input.count || output.bit_relation_held != held {
        return false;
    }
    // the rows of the trace, read off the same list
    let rows = [];
    for n in 55..min(xs.len(), 79) {
        let wraps = xs[n] < xs[n - 55];
        rows.push(#{ back_55: xs[n - 55], back_24: xs[n - 24], outcome: if wraps { "wraps" } else { "fits" }, value: xs[n] });
    }
    if output.steps != rows {
        return false;
    }
    let bins = [];
    bins.pad(16, 0);
    for x in output.values {
        bins[x / 67108864] += 1;
    }
    let e = input.count.to_float() / 16.0;
    let chi = 0.0;
    for k in bins {
        chi += (k.to_float() - e) * (k.to_float() - e) / e;
    }
    (chi - output.chi_square).abs() <= 1e-9 * (1.0 + chi)
        && serial_holds(output.values, 1073741824, output.serial_correlation)
}

// Whether r is the lag-one correlation of x/m, read from the raw moments with no mean taken off:
// r·√(D_u·D_v) = n·Σuv − Σu·Σv with D = n·Σu² − (Σu)². A stream that does not vary has none (0/0).
fn serial_holds(xs, m, r) {
    let n = (xs.len() - 1).to_float();
    let su = 0.0;
    let sv = 0.0;
    let suu = 0.0;
    let svv = 0.0;
    let suv = 0.0;
    for i in 1..xs.len() {
        let u = xs[i - 1].to_float() / m.to_float();
        let v = xs[i].to_float() / m.to_float();
        su += u;
        sv += v;
        suu += u * u;
        svv += v * v;
        suv += u * v;
    }
    let d = (max(0.0, n * suu - su * su) * max(0.0, n * svv - sv * sv)).sqrt();
    let slack = 1e-9 * n * n;
    if type_of(r) == "()" {
        return d <= slack;
    }
    d > 0.0 && (r * d - (n * suv - su * sv)).abs() <= slack
}
