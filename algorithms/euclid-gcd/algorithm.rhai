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

// Independent of `run`: the answer divides both numbers, and no larger number does.
fn check(input, output) {
    let g = output.gcd;
    if g <= 0 || input.a % g != 0 || input.b % g != 0 {
        return false;
    }
    let x = input.a / g;
    let y = input.b / g;
    let d = 2;
    while d <= x && d <= y {
        if x % d == 0 && y % d == 0 {
            return false;
        }
        d += 1;
    }
    true
}
