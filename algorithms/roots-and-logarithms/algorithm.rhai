//! # Roots and Logarithms by Hand
//!
//! √a and log₁₀ a from nothing but integer arithmetic: Newton's iteration, the secant method and
//! bisection on x² = a, against a reference root found by the pencil method, and Feynman's ladder
//! of square roots of 10, one bit of log₁₀ a a rung, against an atanh series.
//!
//! Every number is an integer scaled by S = 10^digits (fixed point), exactly as the plate holds
//! them, but in 64-bit integers, so `digits` is at most 8 where the plate carries 200 and 120:
//! the iterates are the plate's own at that precision. Roots: x² = a is X² = T for X = x·S and
//! T = a·S²; Newton runs X ← (X + T/X)/2 from S, the secant method from S and a·S, bisection keeps
//! the bracket [S, a·S] for `steps` halvings; the reference is ⌊√T⌋ by the pencil method, two
//! digits at a time, and `reference_holds` says r² ≤ T < (r + 1)². Correct digits are
//! log₁₀ r − log₁₀ |X − r|, capped at `digits`, in double precision; the ratios and rates are read
//! as the plate reads them. Ladder: rung k is ⌊√(r_{k−1}·S)⌋ from r_0 = 10·S, so r_k ≈ 10^(1/2^k);
//! each rung that fits beneath what is left of a divides it out and adds the bit 1/2^k;
//! `ladder_corrected` adds Feynman's δ/ln 10 with ln 10 ≈ 2^k(r_k − S) from the ladder itself.
//! `steps` sets Newton and the secant method side by side: each iterate with its correct digits.
//!
//! Correct digits, ratios and rates are rounded to nine decimals, so that a platform's last bit
//! of log₁₀ never changes a recorded result.
//!
//! At 8 digits the readings the plate takes deep into its 200 (bisection's rate over hundreds of
//! steps, the digit ratios short of the cap, the ln 10 error ratio at the last rung) saturate:
//! they are the plate's numbers at this precision, not its 200-digit readouts.

fn example() {
    #{ a: 2, digits: 8, iterations: 14, steps: 30, rungs: 24 }
}

fn meta() {
    #{
        entry: "roots-and-logarithms",
        params: #{
            a: #{ min: 2, max: 9, help: "the number whose root and logarithm are computed" },
            digits: #{ min: 2, max: 8, help: "decimal digits carried, S = 10^digits" },
            iterations: #{ min: 1, max: 30, help: "Newton and secant iterations" },
            steps: #{ min: 1, max: 400, help: "bisection steps" },
            rungs: #{ min: 2, max: 24, help: "rungs of the ladder, at most 3·digits" },
        },
        examples: #{
            seven: #{ a: 7, digits: 8, iterations: 14, steps: 400, rungs: 24 },
            three_short: #{ a: 3, digits: 4, iterations: 6, steps: 20, rungs: 12 },
            // too short a run to measure any rate: those answers are null
            least: #{ a: 2, digits: 2, iterations: 1, steps: 1, rungs: 2 },
        },
    }
}

fn run(input) {
    let a = input.a;
    let digits = input.digits;
    if a < 2 || a > 9 || digits < 2 || digits > 8 {
        throw "a in 2 to 9 and 2 to 8 digits";
    }
    if input.iterations < 1 || input.iterations > 30 || input.steps < 1 || input.steps > 400 {
        throw "1 to 30 iterations and 1 to 400 bisection steps";
    }
    if input.rungs < 2 || input.rungs > 3 * digits {
        throw "2 to 3·digits rungs";
    }
    let s = 1;
    for i in 0..digits {
        s *= 10;
    }
    let roots = roots(a, s, input.iterations, input.steps);
    let r = roots.reference;
    let dn = digits_of(roots.newton, r, digits);
    let ds = digits_of(roots.secant, r, digits);
    let db = digits_of(roots.bisection, r, digits);
    let bis = [];
    for k in 20..db.len() {
        bis.push([k.to_float(), db[k]]);
    }
    let lad = ladder(a, s, input.rungs);
    let d1 = digits_of(lad.sums, lad.reference, digits);
    let d2 = digits_of(lad.corrected, lad.reference, digits);
    let p1 = [];
    let p2 = [];
    for i in 4..lad.sums.len() {
        p1.push([(i + 1).to_float(), d1[i]]);
        p2.push([(i + 1).to_float(), d2[i]]);
    }
    let n = lad.ln10.len();
    let e_last = (lad.ln10[n - 1] - lad.ln10_reference).abs();
    let e_prev = (lad.ln10[n - 2] - lad.ln10_reference).abs();
    let t = a * s * s;
    let steps = [];
    for k in 0..=input.iterations {
        steps.push(#{
            k: k,
            newton: roots.newton[k],
            newton_digits: dn[k],
            secant: roots.secant[k],
            secant_digits: ds[k],
        });
    }
    #{
        scale: s,
        newton: roots.newton,
        secant: roots.secant,
        bisection: roots.bisection,
        reference: r,
        reference_holds: r * r <= t && (r + 1) * (r + 1) > t,
        digits_newton: dn,
        digits_secant: ds,
        digits_bisection: db,
        newton_ratio: ratio(dn, digits),
        secant_ratio: ratio(ds, digits),
        bisection_rate: slope(bis),
        ladder_rungs: lad.rungs,
        ladder_bits: lad.bits,
        ladder_sums: lad.sums,
        ladder_corrected: lad.corrected,
        ladder_ln10: lad.ln10,
        log10_reference: lad.reference,
        ln10_reference: lad.ln10_reference,
        digits_bits: d1,
        digits_corrected: d2,
        bits_rate: slope(p1),
        corrected_rate: slope(p2),
        ln10_error_ratio: if e_last == 0 { () } else { ((e_prev * 1_000_000) / e_last).to_float() / 1e6 },
        steps: steps,
    }
}

// ⌊√n⌋ by the pencil method: two decimal digits of n at a time, one digit of the root.
fn pencil(n) {
    let s = n.to_string();
    if s.len() % 2 == 1 {
        s = "0" + s;
    }
    let root = 0;
    let rem = 0;
    let i = 0;
    while i < s.len() {
        rem = rem * 100 + s.sub_string(i, 2).parse_int();
        let d = 9;
        while (20 * root + d) * d > rem {
            d -= 1;
        }
        rem -= (20 * root + d) * d;
        root = root * 10 + d;
        i += 2;
    }
    root
}

// The plate's three root finders on X² = T, T = a·S², in the plate's order and rounding.
fn roots(a, s, iterations, steps) {
    let big_a = a * s;
    let t = big_a * s;
    let newton = [s];
    for k in 0..iterations {
        let x = newton[k];
        newton.push((x + t / x) / 2);
    }
    let secant = [s, big_a];
    while secant.len() < iterations + 1 {
        let x0 = secant[secant.len() - 2];
        let x1 = secant[secant.len() - 1];
        let d = (x1 * x1 - t) - (x0 * x0 - t);
        secant.push(if d == 0 { x1 } else { x1 - mul_div(x1 * x1 - t, x1 - x0, d) });
    }
    let lo = s;
    let hi = big_a;
    let bisection = [lo];
    for k in 0..steps {
        let m = (lo + hi) / 2;
        if m * m <= t {
            lo = m;
        } else {
            hi = m;
        }
        bisection.push(lo);
    }
    #{ newton: newton, secant: secant, bisection: bisection, reference: pencil(t) }
}

// p·q/d rounded toward zero, as BigInt divides, without forming p·q: the product is built bit by
// bit of |q| as a quotient and a remainder below |d|.
fn mul_div(p, q, d) {
    let negative = (p < 0) != (q < 0) != (d < 0);
    let pp = p.abs();
    let qq = q.abs();
    let dd = d.abs();
    let pq = pp / dd;
    let pr = pp % dd;
    let quot = 0;
    let rem = 0;
    let bit = 62;
    while bit >= 0 {
        quot *= 2;
        if rem >= dd - rem {
            quot += 1;
            rem -= dd - rem;
        } else {
            rem *= 2;
        }
        if ((qq >> bit) & 1) == 1 {
            quot += pq;
            if rem >= dd - pr {
                quot += 1;
                rem -= dd - pr;
            } else {
                rem += pr;
            }
        }
        bit -= 1;
    }
    if negative { -quot } else { quot }
}

// 2·atanh(num/den) in fixed point, |num/den| ≤ 1/3, by the series 2Σ y^(2j+1)/(2j + 1).
fn atanh2(num, den, s) {
    let y = (num * s) / den;
    let y2 = (y * y) / s;
    let term = y;
    let sum = 0;
    let j = 1;
    while term != 0 {
        sum += term / j;
        term = (term * y2) / s;
        j += 2;
    }
    2 * sum
}

// ln x for x ≥ 1 in fixed point: x = 2^m·u, u in [1, 2), each logarithm by the atanh series.
fn ln_fixed(x, s) {
    let ln2 = atanh2(1, 3, s);
    let m = 0;
    let u = x;
    while u >= 2 * s {
        u /= 2;
        m += 1;
    }
    m * ln2 + atanh2(u - s, u + s, s)
}

// Feynman's ladder for log₁₀ a, the plate's arithmetic at scale s.
fn ladder(a, s, rungs) {
    let ln10 = ln_fixed(10 * s, s);
    let reference = (ln_fixed(a * s, s) * s) / ln10;
    let r = 10 * s;
    let x = a * s;
    let sum = 0;
    let out = #{ rungs: [], bits: [], sums: [], corrected: [], ln10: [], reference: reference, ln10_reference: ln10 };
    for k in 1..=rungs {
        r = pencil(r * s);
        if r <= s {
            throw "the rungs ran past the digits carried";
        }
        let bit = if x >= r { 1 } else { 0 };
        if bit == 1 {
            x = (x * s) / r;
            sum += s / (1 << k);
        }
        let l = (1 << k) * (r - s);
        out.rungs.push(r);
        out.bits.push(bit);
        out.sums.push(sum);
        out.corrected.push(sum + ((x - s) * s) / l);
        out.ln10.push(l);
    }
    out
}

// Correct significant digits of each value against `reference`, capped at `cap`.
fn digits_of(xs, reference, cap) {
    let out = [];
    let lr = reference.to_float().log();
    for x in xs {
        let e = (x - reference).abs();
        if e == 0 {
            out.push(cap.to_float());
        } else {
            out.push(round9(max(0.0, min(cap.to_float(), lr - e.to_float().log()))));
        }
    }
    out
}

// The ratio of correct digits from one iterate to the next, at the last pair past 5 digits and
// short of 90% of the cap; () when there is none.
fn ratio(d, cap) {
    let r = ();
    for k in 0..(d.len() - 1) {
        if d[k] >= 5.0 && d[k + 1] <= 0.9 * cap.to_float() {
            r = round9(d[k + 1] / d[k]);
        }
    }
    r
}

// A double rounded to nine decimals: log₁₀ may differ in its last bit between platforms, and a
// recorded result must not.
fn round9(x) {
    (x * 1e9).round() / 1e9
}

// The least-squares slope of y against x, no two x equal; () with fewer than two points.
fn slope(pts) {
    if pts.len() < 2 {
        return ();
    }
    let mx = 0.0;
    let my = 0.0;
    for p in pts {
        mx += p[0];
        my += p[1];
    }
    mx /= pts.len().to_float();
    my /= pts.len().to_float();
    let sxy = 0.0;
    let sxx = 0.0;
    for p in pts {
        sxy += (p[0] - mx) * (p[1] - my);
        sxx += (p[0] - mx) * (p[0] - mx);
    }
    round9(sxy / sxx)
}

// Independent of `run`: the reference root r satisfies r² ≤ T < (r + 1)², so it is ⌊√T⌋; every
// Newton iterate after the start is at least r and none rises except from r to r + 1, as the integer iteration's
// arithmetic–geometric mean bound says; bisection keeps lo² ≤ T and never moves down; each rung
// satisfies r_k² ≤ r_{k−1}·S < (r_k + 1)²; the sums are the bits times S/2^k, the ln 10 estimates
// are 2^k(r_k − S), both references are the library's logarithms and the sums end within the last
// rung of log₁₀ a; every digit count, raised back to a power of ten, gives its value's error; a digit
// ratio takes one count to the next, a rate leaves residuals that no longer lean on the step, and the
// steps are the iterates and their digits again.
fn check(input, output) {
    let s = output.scale;
    let t = input.a * s * s;
    let r = output.reference;
    if !(r * r <= t && (r + 1) * (r + 1) > t) || !output.reference_holds {
        return false;
    }
    let nw = output.newton;
    if nw[0] != s || nw.len() != input.iterations + 1 {
        return false;
    }
    for k in 1..nw.len() {
        // above the root an iterate only falls; it may step from r to r + 1 when T + 1 is a square
        if nw[k] < r || (k > 1 && nw[k] > nw[k - 1] && !(nw[k - 1] == r && nw[k] == r + 1)) {
            return false;
        }
    }
    let bs = output.bisection;
    if bs[0] != s || bs.len() != input.steps + 1 {
        return false;
    }
    for k in 1..bs.len() {
        if bs[k] * bs[k] > t || bs[k] < bs[k - 1] {
            return false;
        }
    }
    if output.ladder_rungs.len() != input.rungs {
        return false;
    }
    let prev = 10 * s;
    let sum = 0;
    for i in 0..output.ladder_rungs.len() {
        let k = i + 1;
        let q = output.ladder_rungs[i];
        if q * q > prev * s || (q + 1) * (q + 1) <= prev * s {
            return false;
        }
        let bit = output.ladder_bits[i];
        if bit != 0 && bit != 1 {
            return false;
        }
        sum += bit * (s / (1 << k));
        if output.ladder_sums[i] != sum || output.ladder_ln10[i] != (1 << k) * (q - s) {
            return false;
        }
        prev = q;
    }
    // truncation costs the series a few units of the last place: at most 30 of ln 10, 2 of log₁₀ a
    let scale = s.to_float();
    let exact = input.a.to_float().log() * scale;
    if (output.ln10_reference.to_float() - 10.0.ln() * scale).abs() > 40.0
        || (output.log10_reference.to_float() - exact).abs() > 4.0
        || (sum.to_float() - exact).abs() > scale / (1 << input.rungs).to_float() + 4.0 {
        return false;
    }
    let lg = output.log10_reference;
    digits_hold(output.digits_newton, nw, r, input.digits)
        && digits_hold(output.digits_secant, output.secant, r, input.digits)
        && digits_hold(output.digits_bisection, bs, r, input.digits)
        && digits_hold(output.digits_bits, output.ladder_sums, lg, input.digits)
        && digits_hold(output.digits_corrected, output.ladder_corrected, lg, input.digits)
        && ratio_holds(output.newton_ratio, output.digits_newton, input.digits)
        && ratio_holds(output.secant_ratio, output.digits_secant, input.digits)
        && rate_holds(output.bisection_rate, output.digits_bisection, 20)
        && rate_holds(output.bits_rate, output.digits_bits, 4)
        && rate_holds(output.corrected_rate, output.digits_corrected, 4)
        && ln10_ratio_holds(output) && steps_hold(input, output)
}

// Whether the ratio takes the digits of the last pair past 5 and short of 90 % of the cap from one to
// the next, and is missing when there is no such pair.
fn ratio_holds(ratio, d, cap) {
    let k = d.len() - 2;
    while k >= 0 && (d[k] < 5.0 || d[k + 1] > 0.9 * cap) {
        k -= 1;
    }
    (k < 0 && type_of(ratio) == "()") || (k >= 0 && (ratio * d[k] - d[k + 1]).abs() < 1e-6)
}

// Whether the rate is the least-squares slope of the digits from place `from` on: what is left after
// taking the line away is uncorrelated with the step. Missing with fewer than two points.
fn rate_holds(rate, d, from) {
    let n = d.len() - from;
    if n < 2 {
        return type_of(rate) == "()";
    }
    let middle = (n - 1) / 2.0;
    let lean = 0.0;
    let spread = 0.0;
    for i in 0..n {
        lean += (i - middle) * (d[from + i] - rate * i);
        spread += (i - middle) * (i - middle);
    }
    lean.abs() < 1e-6 * spread
}

// Whether the last two errors of ln 10 from the ladder stand in the ratio told, six decimals kept.
fn ln10_ratio_holds(output) {
    let l = output.ladder_ln10;
    let last = (l[l.len() - 1] - output.ln10_reference).abs();
    let before = (l[l.len() - 2] - output.ln10_reference).abs();
    (output.ln10_error_ratio * last - before).abs() <= 2e-6 * last
}

// Whether the steps are the iterates of both methods with their digits, in order.
fn steps_hold(input, output) {
    if output.steps.len() != input.iterations + 1 {
        return false;
    }
    for k in 0..output.steps.len() {
        let row = #{
            k: k,
            newton: output.newton[k],
            newton_digits: output.digits_newton[k],
            secant: output.secant[k],
            secant_digits: output.digits_secant[k],
        };
        if output.steps[k] != row {
            return false;
        }
    }
    true
}

// Whether d correct digits say |x − r| = r/10^d of each x, with no logarithm taken: x may be nearer
// only where d is cut off at the cap, and farther only where it is cut off at 0.
fn digits_hold(ds, xs, r, cap) {
    if ds.len() != xs.len() {
        return false;
    }
    for i in 0..xs.len() {
        let d = ds[i];
        let part = (xs[i] - r).abs().to_float() * 10.0 ** d / r.to_float();
        if d < 0 || d > cap || (d > 0 && part > 1.000001) || (d < cap && part < 0.999999) {
            return false;
        }
    }
    true
}
