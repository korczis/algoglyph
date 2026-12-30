//! # Chebyshev filter
//!
//! A low-pass or high-pass filter that lets its gain wave within a set `ripple`, and falls the steeper for it.
//!
//! The gain at the frequency w, with the band's edge at 1, is 1/√(1 + e²·T(w)²), where T is the Chebyshev
//! polynomial of the `order` and e² = 10^(`ripple`/10) − 1. Within the band T swings between −1 and 1
//! and the gain between 1 and its lowest, `ripple` decibels down; beyond it no polynomial of that
//! degree grows faster. The poles lie on an ellipse, at the angles of the Butterworth filter's
//! circle; `width` = sinh(asinh(1/e)/`order`) is half its width. Each mirrored pair makes a section of
//! second order and an odd order leaves one of first order; the bilinear transform turns them into
//! equations between samples, with the edge taken as tan(π·`cutoff`/`sample_rate`). `sections` holds
//! the coefficients, with a0 divided out, the most damped first. `steps` holds, for every sample, the
//! value after the first section and the value after the last.

fn example() {
    // the ripple for which the ellipse is a half wide: every number below is a fraction
    #{ samples: [1.0, 1.0, 1.0, 1.0, 0.0, 0.0, 0.0, 0.0], sample_rate: 48000.0, cutoff: 12000.0, order: 3, ripple: 0.9691001300805642, highpass: false }
}

fn meta() {
    #{
        entry: "chebyshev-filter",
        params: #{
            samples: #{ max_items: 1024, help: "the signal, 1 to 1024 values within ±1e6" },
            sample_rate: #{ min: 1.0, max: 10000000.0, help: "samples a second, 1 to 1e7", unit: "Hz" },
            cutoff: #{ min: 0.001, max: 4990000.0, help: "the band's edge, where the gain leaves the ripple, from 0.001 to 0.499 of the sample rate", unit: "Hz" },
            order: #{ min: 1, max: 8, help: "the number of poles, 1 to 8" },
            ripple: #{ min: 0.01, max: 6.0, help: "how far the gain may dip within the band, 0.01 to 6", unit: "dB" },
            highpass: #{ help: "true keeps what lies above the edge, false what lies below" },
        },
        examples: #{
            // the same signal with only its edges left
            highpass: #{ samples: [1.0, 1.0, 1.0, 1.0, 0.0, 0.0, 0.0, 0.0], sample_rate: 48000.0, cutoff: 12000.0, order: 2, ripple: 1.0, highpass: true },
            // one click through eight poles
            click: #{ samples: [1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0], sample_rate: 48000.0, cutoff: 6000.0, order: 8, ripple: 0.5, highpass: false },
        },
    }
}

// The sine, the cosine, the logarithm and the power are worked out here, because a computer's own differ in the last digit from
// one system to another, and every copy of this script has to give the same digits.

// [sin x, cos x] for x from 0 to π/2: x less π/2 when that is nearer to 0, so that r lies within π/4 of 0,
// then the Taylor series of sin r and cos r to the 19th and 20th powers (the next terms are below 1e-19).
// π/2 is taken in two parts, which add up to it to about 2⁻¹⁰⁶.
fn sin_cos(x) {
    let turned = x > 0.7853981633974483;
    let r = if turned { (x - 1.5707963267948966) - 6.123233995736766e-17 } else { x };
    let s = r;
    let term = r;
    for m in 1..10 {
        term = -term * r * r / ((2 * m) * (2 * m + 1));
        s += term;
    }
    let c = 1.0;
    term = 1.0;
    for m in 1..11 {
        term = -term * r * r / ((2 * m - 1) * (2 * m));
        c += term;
    }
    if turned { [c, -s] } else { [s, c] }
}

// ln 2 in two parts: the first times a small whole number is exact.
fn ln2_hi() { 0.6931471803691238 }
fn ln2_lo() { 1.9082149292705877e-10 }

// The natural logarithm of x > 0: x = m · 2^e with m within √2 of 1, and ln m = 2 (z + z³/3 + z⁵/5 + …)
// for z = (m − 1) / (m + 1), to the 23rd power (what is left out is below 1e-20).
fn ln(x) {
    let m = x;
    let e = 0;
    while m > 1.4142135623730951 {
        m /= 2.0;
        e += 1;
    }
    while m < 0.7071067811865476 {
        m *= 2.0;
        e -= 1;
    }
    let z = (m - 1.0) / (m + 1.0);
    let sum = 0.0;
    for k in 0..12 {
        sum = sum * z * z + 1.0 / (23 - 2 * k);
    }
    e * ln2_hi() + (2.0 * z * sum + e * ln2_lo())
}

// e^t: t = k ln 2 + r with r within half of ln 2, by the series of e^r to the 14th power (what is left out
// is below 1e-18).
fn exp_of(t) {
    let k = (t / (ln2_hi() + ln2_lo()) + 0.5).floor();
    let r = (t - k * ln2_hi()) - k * ln2_lo();
    let sum = 1.0;
    for m in 0..14 {
        sum = 1.0 + sum * r / (14 - m);
    }
    sum * 2.0 ** k.to_int()
}

// Half the width of the ellipse on which the poles lie.
fn half_width(order, ripple) {
    let e = sqrt(exp_of(ln(10.0) * ripple / 10.0) - 1.0);
    // sinh(asinh(1/e)/order), by the exponential
    let grown = exp_of(ln(1.0 / e + sqrt(1.0 / (e * e) + 1.0)) / order);
    (grown - 1.0 / grown) / 2.0
}

fn design(input) {
    let edge = sin_cos(PI() * input.cutoff / input.sample_rate);
    let k = edge[0] / edge[1];
    let high = input.highpass;
    let width = half_width(input.order, input.ripple);
    let sections = [];
    if input.order % 2 == 1 {
        let a0 = if high { k + width } else { 1.0 + width * k };
        let b = (if high { width } else { width * k }) / a0;
        let a1 = (if high { k - width } else { width * k - 1.0 }) / a0;
        sections.push(#{ b0: b, b1: if high { -b } else { b }, b2: 0.0, a1: a1, a2: 0.0 });
    }
    for back in 0..input.order / 2 {
        // from the pair farthest from the axis to the one nearest it, which rings the most
        let i = input.order / 2 - 1 - back;
        let angle = PI() * (2 * i + 1) / (2 * input.order);
        let at = sin_cos(angle);
        let damping = 2.0 * width * at[0];
        // the pole's distance from zero, squared
        let far = width * width + at[1] * at[1];
        // the terms of s^2, s and 1 once s is put between samples; a high-pass has the frequencies turned over
        let square = if high { k * k } else { 1.0 };
        let level = if high { far } else { far * k * k };
        let a0 = square + damping * k + level;
        let sum = level / a0;
        sections.push(#{
            b0: sum,
            b1: (if high { -2.0 } else { 2.0 }) * sum,
            b2: sum,
            a1: (if high { 2.0 * (square - level) } else { 2.0 * (level - square) }) / a0,
            a2: (square - damping * k + level) / a0,
        });
    }
    if input.order % 2 == 0 {
        // an even order starts at the bottom of a wave
        let down = exp_of(-ln(10.0) * input.ripple / 20.0);
        sections[0].b0 *= down;
        sections[0].b1 *= down;
        sections[0].b2 *= down;
    }
    sections
}

fn run(input) {
    if input.samples.len() == 0 {
        throw "there are no samples";
    }
    if input.cutoff < 0.001 * input.sample_rate || input.cutoff > 0.499 * input.sample_rate {
        throw "the cut-off must lie from 0.001 to 0.499 of the sample rate";
    }
    let sections = design(input);
    // two numbers kept between samples for every section
    let kept = [];
    for s in sections {
        kept.push([0.0, 0.0]);
    }
    let steps = [];
    for (x, n) in input.samples {
        let v = x.to_float();
        let first = 0.0;
        for (s, i) in sections {
            let y = s.b0 * v + kept[i][0];
            kept[i][0] = s.b1 * v - s.a1 * y + kept[i][1];
            kept[i][1] = s.b2 * v - s.a2 * y;
            v = y;
            if i == 0 {
                first = y;
            }
        }
        steps.push(#{ n: n, first: first, value: v });
    }
    #{ width: half_width(input.order, input.ripple), sections: sections, steps: steps }
}

// Apart from the design: the squared gain of the sections at frequencies up to half the rate against the polynomial, stepped
// up by its recursion,
// every section's poles within the unit circle, and the signal through them once more in the direct form,
// where `run` uses the transposed one.
fn check(input, output) {
    if output.steps.len() != input.samples.len() || output.sections.len() != (input.order + 1) / 2 {
        return false;
    }
    let loudest = 0.0;
    for (x, n) in input.samples {
        loudest = max(loudest, x.to_float().abs());
        if output.steps[n].n != n {
            return false;
        }
    }
    let k = tan(PI() * input.cutoff / input.sample_rate);
    for i in 0..10 {
        // w is the frequency over the cut-off; c the cosine of its angle between samples
        let w = 2.0 ** (i - 5);
        let t = w * k;
        let c = (1.0 - t * t) / (1.0 + t * t);
        let gain = 1.0;
        for s in output.sections {
            let top = (s.b0 + s.b1 * c + s.b2 * (2.0 * c * c - 1.0)) ** 2 + (1.0 - c * c) * (s.b1 + 2.0 * s.b2 * c) ** 2;
            let low = (1.0 + s.a1 * c + s.a2 * (2.0 * c * c - 1.0)) ** 2 + (1.0 - c * c) * (s.a1 + 2.0 * s.a2 * c) ** 2;
            gain *= top / low;
        }
        let ratio = if input.highpass { 1.0 / w } else { w };
        let before = 1.0;
        let wave = ratio;
        for n in 1..input.order {
            let next = 2.0 * ratio * wave - before;
            before = wave;
            wave = next;
        }
        if (gain * (1.0 + (10.0 ** (input.ripple / 10.0) - 1.0) * wave * wave) - 1.0).abs() > 0.000001 {
            return false;
        }
    }
    // every section by itself: the zeros where they belong, and no loss at the steady end of its band but the one of an even order
    let turn = if input.highpass { -1.0 } else { 1.0 };
    for (s, i) in output.sections {
        let pair = input.order % 2 == 0 || i > 0;
        let want = (1.0 + turn * s.a1 + s.a2) * if i == 0 && input.order % 2 == 0 { 10.0 ** (-input.ripple / 20.0) } else { 1.0 };
        if s.a2.abs() >= 1.0 || s.a1.abs() >= 1.0 + s.a2
            || (s.b1 - turn * s.b0 * if pair { 2.0 } else { 1.0 }).abs() > 1e-12 * s.b0.abs()
            || (s.b2 - if pair { s.b0 } else { 0.0 }).abs() > 1e-12 * s.b0.abs()
            || (s.b0 + turn * s.b1 + s.b2 - want).abs() > 1e-9 * want {
            return false;
        }
    }
    // the signal once more, each section by its equation with two inputs and two outputs remembered
    let line = input.samples.map(|v| v.to_float());
    for (s, i) in output.sections {
        let x = [0.0, 0.0];
        let y = [0.0, 0.0];
        for (v, n) in line {
            let sum = s.b0 * v + s.b1 * x[0] + s.b2 * x[1] - s.a1 * y[0] - s.a2 * y[1];
            x = [v, x[0]];
            y = [sum, y[0]];
            line[n] = sum;
        }
        for (step, n) in output.steps {
            let said = if i == 0 { step.first } else { step.value };
            if (i == 0 || i == output.sections.len() - 1) && (said - line[n]).abs() > 1e-8 * loudest {
                return false;
            }
        }
    }
    (output.width - half_width(input.order, input.ripple)).abs() < 1e-12
        && (output.sections.len() > 1 || output.steps.all(|s| s.value == s.first))
}
