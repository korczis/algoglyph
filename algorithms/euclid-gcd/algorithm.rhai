//! # Euclid's algorithm
//!
//! The greatest common divisor of two positive integers by repeated remainder: replace the pair
//! (a, b) with (b, a mod b) until the remainder is zero; the last divisor is the answer.
//!
//! Each row of `steps` is one division, a = q·b + r. The count of divisions grows with the number
//! of digits, not with the numbers: consecutive Fibonacci numbers are the slowest pairs (Lamé).

fn example() {
    #{ a: 1071, b: 462 }
}

fn meta() {
    #{
        entry: "euclid-gcd",
        params: #{
            a: #{ min: 1, max: 1_000_000_000_000 },
            b: #{ min: 1, max: 1_000_000_000_000 },
        },
        examples: #{
            // consecutive Fibonacci numbers, F59 and F58: the slowest pair below the bound (Lamé)
            fibonacci: #{ a: 956_722_026_041, b: 591_286_729_879 },
            // two primes: the cofactors are as large as the numbers
            primes: #{ a: 100_000_007, b: 100_000_037 },
        },
    }
}

fn run(input) {
    let a = input.a;
    let b = input.b;
    let steps = [];
    while b != 0 {
        let q = a / b;
        let r = a % b;
        steps.push(#{ a: a, b: b, q: q, r: r });
        a = b;
        b = r;
    }
    #{ gcd: a, divisions: steps.len(), steps: steps }
}

// Independent of `run`: the answer divides both numbers, and a Bézout certificate shows that no
// larger number does. With x = a/g and y = b/g, an s with s·x ≡ 1 (mod y) means every common
// divisor of x and y divides 1. Finding s takes O(log y) steps and checking it O(log y) more, so
// the check stays within the operation limit at the declared maximum. The divisions are multiplied
// out: each starts from the divisor and the remainder of the one before, and the last leaves none.
fn check(input, output) {
    let g = output.gcd;
    if g <= 0 || input.a % g != 0 || input.b % g != 0 || output.divisions != output.steps.len() {
        return false;
    }
    let a = input.a;
    let b = input.b;
    for s in output.steps {
        if s.a != a || s.b != b || s.r < 0 || s.r >= b || s.q * b + s.r != a {
            return false;
        }
        a = b;
        b = s.r;
    }
    if b != 0 || a != g {
        return false;
    }
    let x = input.a / g;
    let y = input.b / g;
    if y == 1 {
        return true;
    }
    mul_mod(inverse_candidate(x % y, y), x % y, y) == 1
}

// The s in [0, m) with s·x ≡ gcd(x, m) (mod m), by the extended remainder sequence. Its claim to
// be an inverse is not trusted: `check` multiplies it out.
fn inverse_candidate(x, m) {
    let r0 = m;
    let r1 = x;
    let s0 = 0;
    let s1 = 1;
    while r1 != 0 {
        let q = r0 / r1;
        let r2 = r0 - q * r1;
        r0 = r1;
        r1 = r2;
        let s2 = s0 - q * s1;
        s0 = s1;
        s1 = s2;
    }
    ((s0 % m) + m) % m
}

// (u·v) mod m by doubling: every intermediate stays below 2·m, so nothing overflows 64 bits.
fn mul_mod(u, v, m) {
    let r = 0;
    let u = u % m;
    while v > 0 {
        if v % 2 == 1 {
            r = (r + u) % m;
        }
        u = (u * 2) % m;
        v /= 2;
    }
    r
}
