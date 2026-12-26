//! # The Goertzel algorithm
//!
//! How much of one frequency a block of samples holds, without a whole Fourier transform: a
//! two-term recursion runs over the samples, and its last two values give |X(ω)|².
//!
//! With ω = 2π·`frequency`/`sample_rate` and c = 2·cos ω, every sample takes one multiplication:
//! s[n] = x[n] + c·s[n−1] − s[n−2], from rest. After the last one, `power` = s₁² + s₂² − c·s₁·s₂,
//! which is |Σ x[n]·e^(−jωn)|² at exactly this frequency, on a bin of the block's transform or
//! between two. `amplitude` = 2·√power/N is the height of a sine at that frequency, and `share` =
//! 2·power/(N·Σx²) the part of the block's energy it holds: 1 for that sine alone over whole
//! periods. `steps` holds every s[n]. The cosine is computed here from its series after an exact
//! range reduction, with the four arithmetic operations only, so every machine gets the same bits.

fn example() {
    #{ samples: [0.0, 7.0, 10.0, 7.0, 0.0, -7.0, -10.0, -7.0, 0.0, 7.0, 10.0, 7.0, 0.0, -7.0, -10.0, -7.0], sample_rate: 8000.0, frequency: 1000.0 }
}

fn meta() {
    #{
        entry: "goertzel-algorithm",
        params: #{
            samples: #{ max_items: 512, help: "the block, 2 to 512 values within ±1e6" },
            sample_rate: #{ min: 1, max: 1000000000, help: "samples a second" },
            frequency: #{ min: 0.000001, max: 500000000, help: "the frequency asked about, in Hz, above 0 and below half the sample rate" },
        },
        examples: #{
            // the same block asked about a frequency it does not hold, one bin of 500 Hz further
            absent: #{ samples: [0.0, 7.0, 10.0, 7.0, 0.0, -7.0, -10.0, -7.0, 0.0, 7.0, 10.0, 7.0, 0.0, -7.0, -10.0, -7.0], sample_rate: 8000.0, frequency: 1500.0 },
            // a frequency between two bins: the recursion needs no bin
            between: #{ samples: [3.0, 1.0, -4.0, 1.0, 5.0, -9.0, 2.0, 6.0], sample_rate: 8000.0, frequency: 1234.5 },
        },
    }
}

// π/2 split for an exact reduction (Cody and Waite): the two add up to π/2 to about 2⁻¹⁰⁶.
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
    let q = k.to_int() % 4;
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

fn omega(input) {
    4.0 * half_pi_hi() * input.frequency.to_float() / input.sample_rate.to_float()
}

fn run(input) {
    if input.samples.len() < 2 {
        throw "the block needs at least two samples";
    }
    if input.frequency.to_float() * 2.0 >= input.sample_rate.to_float() {
        throw "the frequency must lie below half the sample rate";
    }
    let c = 2.0 * sin_cos(omega(input))[1];
    let s1 = 0.0;
    let s2 = 0.0;
    let energy = 0.0;
    let steps = [];
    for (sample, n) in input.samples {
        let x = sample.to_float();
        if x.abs() > 1000000.0 {
            throw "a sample lies outside ±1e6";
        }
        let s = x + c * s1 - s2;
        s2 = s1;
        s1 = s;
        energy += x * x;
        steps.push(#{ n: n, x: x, s: s });
    }
    let count = input.samples.len().to_float();
    // a square, but for rounding
    let power = max(s1 * s1 + s2 * s2 - c * s1 * s2, 0.0);
    #{
        coefficient: c,
        power: power,
        amplitude: 2.0 * power.sqrt() / count,
        share: if energy > 0.0 { 2.0 * power / (count * energy) } else { 0.0 },
        steps: steps,
    }
}

// Independent of the recursion: the transform at ω summed by its definition, a sine and a cosine
// for every sample, and every step held to the recurrence.
fn check(input, output) {
    let w = omega(input);
    let count = input.samples.len();
    if output.steps.len() != count {
        return false;
    }
    let re = 0.0;
    let im = 0.0;
    let energy = 0.0;
    let before = 0.0;
    let last = 0.0;
    for (sample, n) in input.samples {
        let x = sample.to_float();
        let sc = sin_cos(w * n);
        re += x * sc[1];
        im -= x * sc[0];
        energy += x * x;
        let step = output.steps[n];
        if step.n != n || step.x != x || step.s != x + output.coefficient * last - before {
            return false;
        }
        before = last;
        last = step.s;
    }
    let direct = re * re + im * im;
    let most = count.to_float() * energy;
    // what rounding may do: |X|² is at most N·Σx²
    let slack = 1e-9 * most + 1e-30;
    (output.coefficient - 2.0 * sin_cos(w)[1]).abs() <= 1e-15
        && (output.power - direct).abs() <= slack
        && output.power >= 0.0
        && (output.amplitude * output.amplitude * count * count / 4.0 - output.power).abs() <= slack
        && output.amplitude >= 0.0
        && (output.share * most / 2.0 - output.power).abs() <= slack
        && (energy > 0.0 || output.share == 0.0)
}
