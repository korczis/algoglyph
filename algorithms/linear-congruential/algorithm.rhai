//! # Linear congruential generator
//!
//! x ← (a·x + c) mod m from a seed, with the measurements the plate reads: the period by Brent's
//! cycle detection, the spectral test for pairs and triples, and the uniformity of the stream.
//!
//! The start is the seed reduced mod m and, for a multiplicative generator (c = 0), made odd, as
//! the plate does; a must be prime to m, so the map is a permutation and every seed lies on a
//! cycle. `values` are the next `count` numbers. `period` is the length of that cycle, or `()`
//! when Brent's search passes 2^20 steps. The spectral test works on the dual lattice of the
//! consecutive tuples: `nu2_squared` is the squared length of the shortest nonzero (u1, u2) with
//! u1 + a·u2 ≡ 0 (mod m′), by Gauss reduction, and `nu3_squared` that of the shortest (u1, u2, u3)
//! with u1 + a·u2 + a²·u3 ≡ 0 (mod m′), by search over |ui| ≤ 40 (`()` past it), `normal` its
//! vector; m′ is m, or m/4 for a multiplicative generator with a power-of-two modulus (Knuth).
//! Lines of pairs lie 1/ν₂ apart and planes of triples 1/ν₃. `chi_square` is Pearson's χ² of the
//! numbers scaled to [0, 1) over 16 equal bins and `serial_correlation` their lag-one correlation,
//! in double precision, or `()` for numbers that do not vary. `steps` shows the first 24 draws: the
//! number before, how many times m was taken off a·x + c, and the number left.

fn example() {
    // Hull–Dobell at 2^16: c = 1 and a − 1 = 1,364 = 4 · 341, so the period is the full 65,536
    #{ a: 1365, c: 1, m: 65536, seed: 4242, count: 4096 }
}

fn meta() {
    #{
        entry: "linear-congruential",
        params: #{
            a: #{ min: 1, max: 2147483647, help: "the multiplier, prime to m" },
            c: #{ min: 0, max: 2147483647, help: "the increment, below m" },
            m: #{ min: 2, max: 2147483648, help: "the modulus, at most 2^31" },
            seed: #{ min: 0, max: 2147483647 },
            count: #{ min: 2, max: 65536, help: "numbers drawn" },
        },
        examples: #{
            // Hull–Dobell: c = 187 prime to 256 and 4 | a − 1 = 136, so the period is the full 256
            toy: #{ a: 137, c: 187, m: 256, seed: 4242, count: 256 },
            // a = 1 and c = 0 never move, so there is no correlation to tell
            constant: #{ a: 1, c: 0, m: 10, seed: 1, count: 4 },
            // RANDU, whose cycle is longer than the search for the period
            randu: #{ a: 65539, c: 0, m: 2147483648, seed: 4242, count: 4096 },
            // a prime modulus of 2^31 − 1 and no short spectral vector, yet the numbers repeat after
            // 331: a^331 ≡ 1 (mod m). One example without a period is enough, for finding none
            // takes 2^20 steps and every example runs when the package is loaded
            short_cycle: #{ a: 1761855083, c: 0, m: 2147483647, seed: 4242, count: 4096 },
        },
    }
}

fn run(input) {
    let a = input.a;
    let c = input.c;
    let m = input.m;
    if m < 2 || m > 2147483648 || a < 1 || a >= m || c < 0 || c >= m {
        throw "2 ≤ m ≤ 2^31, 1 ≤ a < m and 0 ≤ c < m";
    }
    if gcd(a, m) != 1 {
        throw "a must be prime to m";
    }
    if input.count < 2 || input.count > 65536 || input.seed < 0 {
        throw "2 to 65,536 numbers from a seed of at least 0";
    }
    let x0 = input.seed % m;
    if c == 0 {
        x0 = x0 | 1;
        if x0 >= m {
            x0 = 1;
        }
    }
    let values = [];
    let steps = [];
    let x = x0;
    for i in 0..input.count {
        let y = a * x + c;
        if i < 24 {
            steps.push(#{ before: x, taken_off: y / m, value: y % m });
        }
        x = y % m;
        values.push(x);
    }
    let t = test_modulus(a, c, m);
    let s2 = spectral2(a % t, t);
    let s3 = spectral3(a, t, 40);
    #{
        start: x0,
        values: values,
        period: brent(a, c, m, x0, 1 << 20),
        test_modulus: t,
        nu2_squared: s2.len2,
        pair_vector: s2.u,
        nu3_squared: s3.len2,
        normal: s3.u,
        chi_square: chi_square(values, m),
        // the map is a permutation, so numbers that repeat at once never vary and have no correlation;
        // without the guard the rounding of their mean would make one up
        serial_correlation: if values[0] == values[1] { () } else { serial(values, m) },
        steps: steps,
    }
}

fn gcd(x, y) {
    while y != 0 {
        let r = x % y;
        x = y;
        y = r;
    }
    x
}

fn test_modulus(a, c, m) {
    if c == 0 && (m & (m - 1)) == 0 && m >= 8 { m / 4 } else { m }
}

// The cycle length from x0 by Brent's method, the plate's cap; () past it. The tortoise waits while
// the hare takes 1, 2, 4, … steps, so a step costs one comparison and no counter to keep beside it.
fn brent(a, c, m, x0, cap) {
    let hare = x0;
    let power = 1;
    while power < cap {
        let tortoise = hare;
        for lam in 1..=power {
            hare = (a * hare + c) % m;
            if hare == tortoise {
                return lam;
            }
        }
        power *= 2;
    }
    ()
}

// Math.round(p / q) for q > 0 in exact integers: the nearest integer, halves upward.
fn round_div(p, q) {
    let f = p / q;
    if p % q != 0 && p < 0 {
        f -= 1;
    }
    let r = p - f * q;
    if r >= q - r { f + 1 } else { f }
}

// The shortest nonzero (u1, u2) with u1 + a·u2 ≡ 0 (mod t), by Gauss reduction from the basis
// (t, 0), (−a, 1), the longer first: a < t, so a² + 1 ≤ t².
fn spectral2(a, t) {
    let u = [t, 0];
    let v = [-a, 1];
    loop {
        let nv = v[0] * v[0] + v[1] * v[1];
        let mu = round_div(u[0] * v[0] + u[1] * v[1], nv);
        let w = [u[0] - mu * v[0], u[1] - mu * v[1]];
        if w[0] * w[0] + w[1] * w[1] >= nv {
            return #{ len2: nv, u: v };
        }
        u = v;
        v = w;
    }
}

// The shortest nonzero (u1, u2, u3) with u1 + a·u2 + a²·u3 ≡ 0 (mod t) among |ui| ≤ bound, in the
// plate's order (u3 from 0, u2 from −bound, u1 ascending; the first of equal lengths); () past it.
fn spectral3(a, t, bound) {
    let a2 = ((a % t) * (a % t)) % t;
    let best = -1;
    let u = [0, 0, 1];
    for u3 in 0..=bound {
        for u2 in range(-bound, bound + 1) {
            if u3 == 0 && u2 < 0 {
                continue;
            }
            let r = ((((a % t) * u2 + a2 * u3) % t) + t) % t;
            let u1 = -r;
            while u1 < -bound {
                u1 += t;
            }
            while u1 <= bound {
                if u1 != 0 || u2 != 0 || u3 != 0 {
                    let n2 = u1 * u1 + u2 * u2 + u3 * u3;
                    if best < 0 || n2 < best {
                        best = n2;
                        u = [u1, u2, u3];
                    }
                }
                u1 += t;
            }
        }
    }
    if best < 0 || best > bound * bound {
        return #{ len2: (), u: () };
    }
    #{ len2: best, u: u }
}

// Pearson's χ² of x/m over 16 equal bins, summed bin by bin as the plate sums it.
fn chi_square(xs, m) {
    let counts = [];
    counts.pad(16, 0);
    for x in xs {
        counts[(x * 16) / m] += 1;
    }
    let e = xs.len().to_float() / 16.0;
    let s = 0.0;
    for k in counts {
        let d = k.to_float() - e;
        s += d * d / e;
    }
    s
}

// The lag-one serial correlation of x/m, in the plate's order of summation.
fn serial(xs, m) {
    let n = xs.len() - 1;
    // one pair has no spread, so no correlation
    if n < 2 {
        return ();
    }
    let fm = m.to_float();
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

// Independent of `run`: the numbers follow the recurrence and lie in [0, m); a finite period is
// the first return of the start (a is prime to m, so the start lies on its cycle), and no period
// means no return within 2^19 steps, which Brent's search would have found inside its cap; each
// spectral vector satisfies its congruence, and no shorter one exists, by a search of its own
// over every vector inside its length; χ² is recomputed from the sum of the squared counts, and the
// serial correlation from raw moments.
fn check(input, output) {
    let a = input.a;
    let c = input.c;
    let m = input.m;
    let x = output.start;
    if x < 0 || x >= m || output.values.len() != input.count {
        return false;
    }
    for v in output.values {
        if v != (a * x + c) % m || v < 0 || v >= m {
            return false;
        }
        x = v;
    }
    let x0 = output.start;
    // a row holds when putting m back gives a·x + c, with the numbers of `values` on both sides
    if output.steps.len() != min(input.count, 24) {
        return false;
    }
    for i in 0..output.steps.len() {
        let s = output.steps[i];
        let before = if i == 0 { x0 } else { output.values[i - 1] };
        if s.before != before || s.value != output.values[i] || s.taken_off * m + s.value != a * before + c {
            return false;
        }
    }
    let y = x0;
    let limit = if type_of(output.period) == "()" { 1 << 19 } else { output.period };
    for j in 1..=limit {
        y = (a * y + c) % m;
        if y == x0 && j < limit {
            return false;
        }
    }
    if type_of(output.period) != "()" && (output.period < 1 || y != x0) {
        return false;
    }
    let t = output.test_modulus;
    // m ≤ 2^31 is a power of two exactly when it divides 2^31
    let quartered = c == 0 && m >= 8 && 2147483648 % m == 0;
    if t * (if quartered { 4 } else { 1 }) != m {
        return false;
    }
    let u = output.pair_vector;
    if u[0] * u[0] + u[1] * u[1] != output.nu2_squared || (u[0] == 0 && u[1] == 0)
        || ((u[0] + (a % t) * u[1]) % t) != 0 {
        return false;
    }
    if shortest2(a % t, t, output.nu2_squared) < output.nu2_squared {
        return false;
    }
    let bound = if type_of(output.nu3_squared) == "()" { 1600 } else { output.nu3_squared };
    if type_of(output.nu3_squared) != "()" {
        let w = output.normal;
        let a2 = ((a % t) * (a % t)) % t;
        if w[0] * w[0] + w[1] * w[1] + w[2] * w[2] != bound
            || ((w[0] + (a % t) * w[1] + a2 * w[2]) % t) != 0 {
            return false;
        }
    } else if type_of(output.normal) != "()" {
        return false;
    }
    if shortest3(a % t, t, bound) < bound {
        return false;
    }
    chi_holds(output.values, m, output.chi_square) && serial_holds(output.values, m, output.serial_correlation)
}

// Whether chi is Pearson's χ² of x/m over 16 equal bins, as (16/N)·Σ count² − N.
fn chi_holds(xs, m, chi) {
    let bins = [];
    bins.pad(16, 0);
    // the squares grow by 2k + 1 when a bin of k numbers takes one more
    let squares = 0;
    for x in xs {
        let b = 16 * x / m;
        squares += 2 * bins[b] + 1;
        bins[b] += 1;
    }
    let n = xs.len().to_float();
    let exact = 16.0 * squares.to_float() / n - n;
    (exact - chi).abs() <= 1e-9 * (n + exact)
}

// Whether r is the lag-one correlation of x/m, read from the raw moments with no mean taken off:
// r·√(D_u·D_v) = n·Σuv − Σu·Σv with D = n·Σu² − (Σu)². A stream that does not vary has none (0/0).
fn serial_holds(xs, m, r) {
    if xs[0] == xs[1] {
        return type_of(r) == "()";
    }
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
    (r * d - (n * suv - su * sv)).abs() <= slack
}

// The least u1² + u2² over nonzero solutions with u2² < cap, u2 ≥ 0 (the negatives mirror them).
fn shortest2(a, t, cap) {
    let best = cap;
    let u2 = 0;
    while u2 * u2 < best {
        let r = (((-a * u2) % t) + t) % t;
        for u1 in near(r, t, best) {
            let n2 = u1 * u1 + u2 * u2;
            if (u1 != 0 || u2 != 0) && n2 < best {
                best = n2;
            }
        }
        u2 += 1;
    }
    best
}

// The least u1² + u2² + u3² over nonzero solutions inside the ball of squared radius `cap`, or cap.
fn shortest3(a, t, cap) {
    let best = cap;
    let r = 0;
    while (r + 1) * (r + 1) <= cap {
        r += 1;
    }
    let a2 = (a * a) % t;
    for u3 in range(-r, r + 1) {
        for u2 in range(-r, r + 1) {
            let s = (((-(a * u2) - a2 * u3) % t) + t) % t;
            for u1 in near(s, t, cap) {
                let n2 = u1 * u1 + u2 * u2 + u3 * u3;
                if (u1 != 0 || u2 != 0 || u3 != 0) && n2 < best {
                    best = n2;
                }
            }
        }
    }
    best
}

// Every u1 ≡ r (mod t), 0 ≤ r < t, with u1² ≤ cap: the two nearest zero, more when t is small.
fn near(r, t, cap) {
    let big = cap.to_float().sqrt().to_int();
    while big * big > cap {
        big -= 1;
    }
    while (big + 1) * (big + 1) <= cap {
        big += 1;
    }
    let out = [];
    let u1 = r - t;
    while u1 - t >= -big {
        u1 -= t;
    }
    while u1 <= big {
        if u1 >= -big {
            out.push(u1);
        }
        u1 += t;
    }
    out
}
