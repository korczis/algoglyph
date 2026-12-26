//! # Horner's rule
//!
//! Evaluate p(x) = a0 + a1·x + … + an·x^n at every point by nesting it from the highest
//! coefficient: b_n = a_n, b_k = b_{k+1}·x + a_k, and p(x) = b_0. That is n multiplications and
//! n additions an evaluation, against 2n − 1 multiplications when the powers are carried along and
//! n(n + 1)/2 when every power is computed from scratch; all three spend n additions.
//!
//! Coefficients and points are integers, so every method is exact and they agree to the last
//! digit; the request is refused when a value could pass 2^53, beyond which a JSON reader in
//! double precision would round it. `values` holds p at each point, `nested` the values
//! b_n … b_0 at each point, and the counts are those of one evaluation and of all of them.

fn example() {
    // degree 9 at the 49 integer points −24 … 24, as the plate evaluates 49 points
    let points = [];
    for x in -24..25 {
        points.push(x);
    }
    #{ coefficients: [3, -1, 4, -1, 5, -9, 2, -6, 5, 1], points: points }
}

fn meta() {
    #{
        entry: "horner-evaluation",
        params: #{
            coefficients: #{ max_items: 17, help: "a0 … an, lowest power first, degree up to 16" },
            points: #{ max_items: 256, help: "integer points x to evaluate p at" },
        },
        examples: #{
            // degree 16, the plate's top: 16 multiplications against 136 from scratch
            degree_16: #{ coefficients: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], points: [-2, -1, 0, 1, 2] },
            // (x − 1)(x − 2)(x − 3) = x³ − 6x² + 11x − 6 vanishes at its roots
            roots: #{ coefficients: [-6, 11, -6, 1], points: [0, 1, 2, 3, 4] },
        },
    }
}

// 2^53: past it a JSON reader in double precision rounds an integer.
fn limit() {
    9_007_199_254_740_992
}

fn run(input) {
    let a = input.coefficients;
    let points = input.points;
    if a.len() < 1 || a.len() > 17 || points.len() < 1 {
        throw "one to 17 coefficients and at least one point";
    }
    let total = 0;
    for v in a {
        if type_of(v) != "i64" {
            throw "every coefficient is an integer";
        }
        total += v.abs();
        if total > limit() {
            throw "the coefficients' sum of magnitudes passes 2^53";
        }
    }
    let n = a.len() - 1;
    let values = [];
    let nested = [];
    let counts = #{ hm: 0, ha: 0, rm: 0, ra: 0, sm: 0, sa: 0 };
    let largest = 0;
    for x in points {
        if type_of(x) != "i64" {
            throw "every point is an integer";
        }
        // Σ|a_k|·|x|^k ≤ (Σ|a_k|)·max(1, |x|)^n bounds every partial value of every method
        let q = max(1, x.abs());
        let bound = total;
        for k in 0..n {
            if bound > limit() / q {
                throw "a value would pass 2^53";
            }
            bound *= q;
        }
        let h = horner(a, x);
        let r = running(a, x);
        let s = scratch(a, x);
        values.push(h.value);
        nested.push(h.nested);
        counts.hm = h.mul;
        counts.ha = h.add;
        counts.rm = r.mul;
        counts.ra = r.add;
        counts.sm = s.mul;
        counts.sa = s.add;
        largest = max(largest, max((h.value - s.value).abs(), (h.value - r.value).abs()));
    }
    let m = points.len();
    #{
        degree: n,
        values: values,
        nested: nested,
        horner_multiplications: counts.hm,
        horner_additions: counts.ha,
        running_multiplications: counts.rm,
        scratch_multiplications: counts.sm,
        additions_each: counts.sa,
        total_horner_multiplications: m * counts.hm,
        total_running_multiplications: m * counts.rm,
        total_scratch_multiplications: m * counts.sm,
        largest_difference: largest,
    }
}

// Horner's rule: n multiplications and n additions, and the nested values b_n … b_0.
fn horner(a, x) {
    let v = a[a.len() - 1];
    let nested = [v];
    let mul = 0;
    let add = 0;
    let k = a.len() - 2;
    while k >= 0 {
        v = v * x + a[k];
        mul += 1;
        add += 1;
        nested.push(v);
        k -= 1;
    }
    #{ value: v, nested: nested, mul: mul, add: add }
}

// The powers carried along: x^k from x^(k − 1), then a_k·x^k; 2n − 1 multiplications.
fn running(a, x) {
    let s = a[0];
    let p = 1;
    let mul = 0;
    let add = 0;
    for k in 1..a.len() {
        if k == 1 {
            p = x;
        } else {
            p *= x;
            mul += 1;
        }
        s += a[k] * p;
        mul += 1;
        add += 1;
    }
    #{ value: s, mul: mul, add: add }
}

// Every power from scratch: x^k costs k − 1 multiplications, then one for a_k; n(n + 1)/2.
fn scratch(a, x) {
    let s = a[0];
    let mul = 0;
    let add = 0;
    for k in 1..a.len() {
        let p = x;
        for j in 1..k {
            p *= x;
            mul += 1;
        }
        s += a[k] * p;
        mul += 1;
        add += 1;
    }
    #{ value: s, mul: mul, add: add }
}

// Independent of `run`: each value is the sum Σ a_k·x^k, its powers built by repeated
// multiplication from the lowest; the nested values start at a_n and end at p(x); and the counts
// are n, 2n − 1 and n(n + 1)/2 multiplications and n additions, as the closed forms say.
fn check(input, output) {
    let a = input.coefficients;
    let n = a.len() - 1;
    let points = input.points;
    if output.degree != n || output.values.len() != points.len() || output.nested.len() != points.len() {
        return false;
    }
    for i in 0..points.len() {
        let x = points[i];
        let sum = 0;
        let power = 1;
        for k in 0..a.len() {
            sum += a[k] * power;
            if k < n {
                power *= x;
            }
        }
        let b = output.nested[i];
        if output.values[i] != sum || b.len() != n + 1 || b[0] != a[n] || b[n] != sum {
            return false;
        }
        for j in 1..n {
            if b[j] - a[n - j] != b[j - 1] * x {
                return false;
            }
        }
    }
    let running = if n == 0 { 0 } else { 2 * n - 1 };
    let m = points.len();
    output.horner_multiplications == n && output.horner_additions == n && output.additions_each == n
        && output.running_multiplications == running && output.scratch_multiplications == n * (n + 1) / 2
        && output.total_horner_multiplications == m * n
        && output.total_running_multiplications == m * running
        && output.total_scratch_multiplications == m * n * (n + 1) / 2
        && output.largest_difference == 0
}
