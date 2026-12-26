//! # Kepler's equation by Newton's method
//!
//! Where a body on an ellipse is at a given time: solve Kepler's equation M = E − e·sin E for the
//! eccentric anomaly E by Newton's method, then read the true anomaly ν (the angle from
//! perihelion seen from the focus) and the distance r = 1 − e·cos E in units of the semimajor
//! axis.
//!
//! Newton starts at E₀ = M when e < 0.8 and at E₀ = π otherwise, steps E ← E − f(E)/f′(E) with
//! f(E) = E − e·sin E − M and f′(E) = 1 − e·cos E, and stops once |f(E)| ≤ `tol` (at most 50
//! steps). `steps` holds every iterate with its f; `iterations` counts the Newton steps taken.
//! ν = 2·atan2(√(1 + e)·sin(E/2), √(1 − e)·cos(E/2)), taken in [0, 2π). The sine, cosine and
//! arctangent are computed here from their series after an exact range reduction, with only the
//! four arithmetic operations and the square root, so every machine gets the same bits.

fn example() {
    #{ eccentricity: 0.5, mean_anomaly: 1.25, tol: 0.000000000001 }
}

fn meta() {
    #{
        entry: "kepler-orbits",
        params: #{
            eccentricity: #{ min: 0, max: 0.99, help: "the orbit's eccentricity e, from 0 (a circle) to 0.99" },
            mean_anomaly: #{ min: 0, max: 6.283185307179586, help: "the mean anomaly M in radians, 2π·(time since perihelion)/period" },
            tol: #{ min: 0.000000000001, max: 0.001, help: "the largest |E − e·sin E − M| accepted" },
        },
        examples: #{
            // Earth's orbit a quarter of a year after perihelion
            earth: #{ eccentricity: 0.0167, mean_anomaly: 1.5707963267948966, tol: 0.000000000001 },
            // Halley's comet near perihelion: Newton starts at π and still converges
            halley: #{ eccentricity: 0.967, mean_anomaly: 0.1, tol: 0.000000000001 },
        },
    }
}

// π, and π/2 split for an exact reduction (Cody and Waite): half_pi_hi() + half_pi_lo() is π/2
// to about 2⁻¹⁰⁶. A function, because a Rhai function sees no global constant.
fn pi() { 3.141592653589793 }
fn half_pi_hi() { 1.5707963267948966 }
fn half_pi_lo() { 6.123233995736766e-17 }

// [sin x, cos x]: x reduced to r in [−π/4, π/4] by the nearest multiple of π/2, then the Taylor
// series of sin r and cos r to the 19th and 20th powers (the next terms are below 1e-19).
fn sin_cos(x) {
    let k = (x / half_pi_hi() + 0.5).floor();
    let r = (x - k * half_pi_hi()) - k * half_pi_lo();
    let r2 = r * r;
    let s = r;
    let term = r;
    for m in 1..10 {
        term = -term * r2 / ((2 * m) * (2 * m + 1));
        s += term;
    }
    let c = 1.0;
    term = 1.0;
    for m in 1..11 {
        term = -term * r2 / ((2 * m - 1) * (2 * m));
        c += term;
    }
    let q = ((k.to_int() % 4) + 4) % 4;
    if q == 0 {
        [s, c]
    } else if q == 1 {
        [c, -s]
    } else if q == 2 {
        [-s, -c]
    } else {
        [-c, s]
    }
}

// atan t for t ≥ 0: past 1 by π/2 − atan(1/t); then two halvings, atan t = 2·atan(t/(1 + √(1 + t²))),
// bring t below tan(π/16) < 0.2, where the series to the 27th power is exact to 1e-20.
fn atan_pos(t) {
    if t > 1.0 {
        return half_pi_hi() - atan_pos(1.0 / t);
    }
    let u = t / (1.0 + (1.0 + t * t).sqrt());
    u = u / (1.0 + (1.0 + u * u).sqrt());
    let u2 = u * u;
    let sum = u;
    let power = u;
    for m in 1..14 {
        power = -power * u2;
        sum += power / (2 * m + 1);
    }
    4.0 * sum
}

// atan2(y, x) in [−π, π], by the symmetry atan2(−y, x) = −atan2(y, x) from the upper half. Never
// asked at (0, 0): y and x are a sine and a cosine of one angle, each times a positive factor.
fn atan2(y, x) {
    if y < 0.0 {
        return 0.0 - atan2(0.0 - y, x);
    }
    if x > 0.0 {
        atan_pos(y / x)
    } else if x < 0.0 {
        pi() - atan_pos(y / (0.0 - x))
    } else {
        half_pi_hi()
    }
}

fn run(input) {
    let e = input.eccentricity.to_float();
    let m = input.mean_anomaly.to_float();
    let big_e = if e < 0.8 { m } else { pi() };
    let sc = sin_cos(big_e);
    let f = big_e - e * sc[0] - m;
    let steps = [#{ k: 0, e_anomaly: big_e, f: f }];
    let iterations = 0;
    while f.abs() > input.tol && iterations < 50 {
        let fp = 1.0 - e * sc[1];
        big_e = big_e - f / fp;
        iterations += 1;
        sc = sin_cos(big_e);
        f = big_e - e * sc[0] - m;
        steps.push(#{ k: iterations, e_anomaly: big_e, f: f });
    }
    if f.abs() > input.tol {
        throw "Newton's method did not reach the tolerance in 50 steps";
    }
    let half = sin_cos(big_e / 2.0);
    // in (−2π, 2π], then in [0, 2π): an E a rounding past 2π is a ν just past perihelion
    let nu = 2.0 * atan2((1.0 + e).sqrt() * half[0], (1.0 - e).sqrt() * half[1]);
    if nu < 0.0 {
        nu += 2.0 * pi();
    }
    if nu >= 2.0 * pi() {
        nu -= 2.0 * pi();
    }
    #{
        eccentric_anomaly: big_e,
        true_anomaly: nu,
        radius: 1.0 - e * sc[1],
        residual: f,
        iterations: iterations,
        steps: steps,
    }
}

// Independent of the Newton loop: the answer satisfies Kepler's equation within the tolerance,
// the radius is 1 − e·cos E, and ν agrees with E through tan(ν/2) = √((1 + e)/(1 − e))·tan(E/2),
// checked without a division as sin(ν/2)·√(1 − e)·cos(E/2) = cos(ν/2)·√(1 + e)·sin(E/2).
// The residual reported is the one found again here, and the iterations are the steps after the first.
fn check(input, output) {
    let e = input.eccentricity.to_float();
    let big_e = output.eccentric_anomaly;
    let sc = sin_cos(big_e);
    let kepler = (big_e - e * sc[0] - input.mean_anomaly.to_float()).abs();
    if (output.residual.abs() - kepler).abs() > 1e-12 || output.iterations != output.steps.len() - 1 {
        return false;
    }
    let half_e = sin_cos(big_e / 2.0);
    let half_nu = sin_cos(output.true_anomaly / 2.0);
    let cross = half_nu[0] * (1.0 - e).sqrt() * half_e[1] - half_nu[1] * (1.0 + e).sqrt() * half_e[0];
    kepler <= input.tol && (output.radius - (1.0 - e * sc[1])).abs() <= 1e-12 && cross.abs() <= 1e-12
        && output.true_anomaly >= 0.0 && output.true_anomaly < 2.0 * pi()
}
