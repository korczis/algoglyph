//! # Elliptic filter
//!
//! A low-pass or high-pass filter that waves on both sides of its edge, and so has the narrowest gap between what passes and what is stopped.
//!
//! Within the band the gain waves between one and `ripple` decibels less; from the place `stop` on it waves
//! between nothing and `loss` decibels less. No filter with as many poles gets from one to the other faster.
//! The gain at the frequency w, with the band's edge at 1, is 1/√(1 + e²·R(w)²), where R is a fraction of two
//! polynomials and e² = 10^(`ripple`/10) − 1. R waves between −1 and 1 within the band and, turned
//! over, once more beyond it. Its zeros and poles are values of Jacobi's elliptic functions, found by Landen's steps, which
//! turn them into sines a few steps away. `selectivity` is the edge over the start of the stop band,
//! as the bilinear transform bends them; `stop` is that start in hertz. Each mirrored pair of poles makes a
//! section of second order with a pair of zeros on the unit circle, and an odd `order` leaves a section of first order.
//! `sections` holds the coefficients, with a0 divided out, the most damped first. `steps` holds, for every
//! sample, the value after the first section and the value after the last.

fn example() {
    // half a decibel given away within the band, and forty decibels down beyond it
    #{ samples: [1.0, 1.0, 1.0, 1.0, 0.0, 0.0, 0.0, 0.0], sample_rate: 48000.0, cutoff: 12000.0, order: 3, ripple: 0.5, loss: 40.0, highpass: false }
}

fn meta() {
    #{
        entry: "elliptic-filter",
        params: #{
            samples: #{ max_items: 1024, help: "the signal, 1 to 1024 values within ±1e6" },
            sample_rate: #{ min: 1.0, max: 10000000.0, help: "samples a second, 1 to 1e7", unit: "Hz" },
            cutoff: #{ min: 0.001, max: 4990000.0, help: "the band's edge, where the gain leaves the ripple, from 0.001 to 0.499 of the sample rate", unit: "Hz" },
            order: #{ min: 1, max: 8, help: "the number of poles, 1 to 8" },
            ripple: #{ min: 0.01, max: 6.0, help: "how far the gain may dip within the band, 0.01 to 6", unit: "dB" },
            loss: #{ min: 20.0, max: 120.0, help: "how far down everything in the stop band must be, 20 to 120", unit: "dB" },
            highpass: #{ help: "true keeps what lies above the edge, false what lies below" },
        },
        examples: #{
            // the same signal with only its edges left
            highpass: #{ samples: [1.0, 1.0, 1.0, 1.0, 0.0, 0.0, 0.0, 0.0], sample_rate: 48000.0, cutoff: 12000.0, order: 2, ripple: 1.0, loss: 30.0, highpass: true },
            // one click through eight poles
            click: #{ samples: [1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0], sample_rate: 48000.0, cutoff: 6000.0, order: 8, ripple: 0.5, loss: 60.0, highpass: false },
        },
    }
}

// Landen's steps down: each modulus is about a quarter of the square of the one before.
fn landen(modulus) {
    let steps = [];
    for i in 0..7 {
        modulus = (modulus / (1.0 + sqrt((1.0 - modulus) * (1.0 + modulus)))) ** 2;
        steps.push(modulus);
    }
    steps
}

// Everything the ripple, the loss and the order fix: the selectivity, the lone pole's place on the axis and, for
// every pair, the square of the zero of R it belongs to.
fn shape(order, ripple, loss) {
    let e = sqrt(10.0 ** (ripple / 10.0) - 1.0);
    let depth = e / sqrt(10.0 ** (loss / 10.0) - 1.0);
    let small = landen(depth);
    // the nome of the two depths; one of the order-th root belongs to the selectivity
    let nome = (small[2] / 4.0) ** (0.25 / order);
    let over = 0.0;
    let under = 1.0;
    for m in 0..9 {
        over += nome ** (m * (m + 1));
        under += if m == 0 { 0.0 } else { 2.0 * nome ** (m * m) };
    }
    let selectivity = 4.0 * sqrt(nome) * (over / under) ** 2;
    // down to where the elliptic sine is a sine, an order-th part of the way, and up again
    let y = 1.0 / e;
    for v in small {
        y = 2.0 * y / (1.0 + v + sqrt((1.0 + v) ** 2 + 4.0 * v * y * y));
    }
    let part = (y + sqrt(y * y + 1.0)) ** (1.0 / order);
    let lone = (part - 1.0 / part) / 2.0;
    let moduli = landen(selectivity);
    moduli.reverse();
    for v in moduli {
        lone = (1.0 + v) * lone / (1.0 - v * lone * lone);
    }
    let zeros = [];
    for i in 0..order / 2 {
        let c = cos(PI() * (2 * i + 1) / (2 * order));
        for v in moduli {
            c = (1.0 + v) * c / (1.0 + v * c * c);
        }
        zeros.push(c * c);
    }
    #{ selectivity: selectivity, lone: lone, zeros: zeros }
}

fn design(input, form) {
    let k = tan(PI() * input.cutoff / input.sample_rate);
    let high = input.highpass;
    let lone = form.lone;
    let kk = form.selectivity * form.selectivity;
    let sections = [];
    if input.order % 2 == 1 {
        let a0 = if high { k + lone } else { 1.0 + lone * k };
        let b = (if high { lone } else { lone * k }) / a0;
        let a1 = (if high { k - lone } else { lone * k - 1.0 }) / a0;
        sections.push(#{ b0: b, b1: if high { -b } else { b }, b2: 0.0, a1: a1, a2: 0.0 });
    }
    for back in 0..input.order / 2 {
        // from the pair farthest from the axis to the one nearest it, which rings the most
        let z = form.zeros[input.order / 2 - 1 - back];
        let f = 1.0 + kk * z * lone * lone;
        let damping = 2.0 * lone * sqrt((1.0 - kk * z) * (1.0 - z)) / f;
        // the pole's distance from zero, squared
        let far = (z + lone * lone) / f;
        // the terms of s^2, s and 1 once s is put between samples; a high-pass has the frequencies turned over
        let square = if high { k * k } else { 1.0 };
        let level = if high { far } else { far * k * k };
        let a0 = square + damping * k + level;
        // the zeros lie where R has a pole, at one over the square root of kk times z
        let flat = level / a0;
        let notch = kk * z * far * square / a0;
        sections.push(#{
            b0: flat + notch,
            b1: (if high { -2.0 } else { 2.0 }) * (flat - notch),
            b2: flat + notch,
            a1: (if high { 2.0 * (square - level) } else { 2.0 * (level - square) }) / a0,
            a2: (square - damping * k + level) / a0,
        });
    }
    if input.order % 2 == 0 {
        // an even order starts at the bottom of a wave
        let down = 10.0 ** (-input.ripple / 20.0);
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
    let form = shape(input.order, input.ripple, input.loss);
    let sections = design(input, form);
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
    let k = tan(PI() * input.cutoff / input.sample_rate);
    let begins = if input.highpass { k * form.selectivity } else { k / form.selectivity };
    #{ selectivity: form.selectivity, stop: input.sample_rate * atan(begins) / PI(), sections: sections, steps: steps }
}

// The mean Gauss found between two numbers, by which the elliptic integrals are had.
fn mean(a, b) {
    for i in 0..8 {
        let next = (a + b) / 2.0;
        b = sqrt(a * b);
        a = next;
    }
    a
}

// The squared gain of the sections at the frequency whose half angle has the tangent t.
fn squared_gain(sections, t) {
    let gain = 1.0;
    for s in sections {
        let top = (s.b0 + s.b1 + s.b2 - (s.b0 - s.b1 + s.b2) * t * t) ** 2 + (2.0 * (s.b0 - s.b2) * t) ** 2;
        let low = (1.0 + s.a1 + s.a2 - (1.0 - s.a1 + s.a2) * t * t) ** 2 + (2.0 * (1.0 - s.a2) * t) ** 2;
        gain *= top / low;
    }
    gain
}

// Apart from the design, which is never repeated: the selectivity is the one the order allows, by Gauss's mean;
// with it the gain keeps to both its bounds, touches them at both edges, and beyond the edge is the band turned
// over. Then every pole within the unit circle, and the signal once more in the direct form, where `run`
// uses the transposed one.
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
    let ripple = 10.0 ** (input.ripple / 10.0) - 1.0;
    let loss = 10.0 ** (input.loss / 10.0) - 1.0;
    let narrow = output.selectivity;
    if !(narrow > 0.0 && narrow < 1.0) {
        return false;
    }
    let depth = ripple / loss;
    let ways = mean(1.0, sqrt(depth)) / mean(1.0, sqrt(1.0 - depth));
    let way = mean(1.0, narrow) / mean(1.0, sqrt((1.0 - narrow) * (1.0 + narrow)));
    if (input.order * ways / way - 1.0).abs() > 1e-9 {
        return false;
    }
    let k = tan(PI() * input.cutoff / input.sample_rate);
    let turn = PI() * output.stop / input.sample_rate;
    let off = if input.highpass { sin(turn) - k * narrow * cos(turn) } else { narrow * sin(turn) - k * cos(turn) };
    if off.abs() > 1e-9 * (narrow + k) {
        return false;
    }
    for i in 1..41 {
        // w is the frequency over the edge, and beyond is its image in the stop band
        let w = i / 40.0;
        let beyond = 1.0 / (narrow * w);
        let g = squared_gain(output.sections, if input.highpass { k / w } else { k * w });
        let h = squared_gain(output.sections, if input.highpass { k / beyond } else { k * beyond });
        let falls = 1.0 - g;
        if falls < -1e-6 * ripple || falls > ripple * g * 1.000001 || h * loss > (1.0 - h) * 1.000001
            || (falls * (1.0 - h) - ripple * loss * g * h).abs() > 1e-6 * ripple
            || (i == 40 && (g * (1.0 + ripple) - 1.0).abs() > 1e-6) {
            return false;
        }
    }
    for s in output.sections {
        if s.a2.abs() >= 1.0 || s.a1.abs() >= 1.0 + s.a2 {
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
    output.sections.len() > 1 || output.steps.all(|s| s.value == s.first)
}
