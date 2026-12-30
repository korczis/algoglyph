//! # Butterworth filter
//!
//! A low-pass or high-pass filter whose gain stays as level as an order allows, and falls without a ripple.
//!
//! The gain at the frequency w, with the cut-off at 1, is 1/√(1 + w^(2·`order`)): level at zero, √½ at the
//! cut-off for every order, and the steeper beyond it the higher the order. Its poles lie evenly on
//! half a circle. Two that mirror each other make a section of second order, with the damping
//! 2·sin(π(2k + 1)/(2·`order`)); an odd order leaves one of first order. The bilinear transform makes
//! each an equation between samples, and bends the frequencies so that half the sample rate stands
//! for infinity; taking tan(π·`cutoff`/`sample_rate`) as the cut-off puts it back where it was
//! asked for. `sections` holds the coefficients, with a0 divided out, the most damped first. The signal
//! goes through one section after another. `steps` holds, for every sample, the value after the
//! first section and the value after the last.

fn example() {
    #{ samples: [1.0, 1.0, 1.0, 1.0, 0.0, 0.0, 0.0, 0.0], sample_rate: 48000.0, cutoff: 12000.0, order: 3, highpass: false }
}

fn meta() {
    #{
        entry: "butterworth-filter",
        params: #{
            samples: #{ max_items: 1024, help: "the signal, 1 to 1024 values within ±1e6" },
            sample_rate: #{ min: 1.0, max: 10000000.0, help: "samples a second, 1 to 1e7", unit: "Hz" },
            cutoff: #{ min: 0.001, max: 4990000.0, help: "where the gain is the root of a half, from 0.001 to 0.499 of the sample rate", unit: "Hz" },
            order: #{ min: 1, max: 8, help: "the number of poles, 1 to 8: 6 dB an octave each" },
            highpass: #{ help: "true keeps what lies above the cut-off, false what lies below" },
        },
        examples: #{
            // the same signal with only its edges left
            highpass: #{ samples: [1.0, 1.0, 1.0, 1.0, 0.0, 0.0, 0.0, 0.0], sample_rate: 48000.0, cutoff: 12000.0, order: 2, highpass: true },
            // one click through eight poles
            click: #{ samples: [1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0], sample_rate: 48000.0, cutoff: 6000.0, order: 8, highpass: false },
        },
    }
}

// The sine and the cosine are worked out here, because a computer's own differ in the last digit from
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

fn design(input) {
    let edge = sin_cos(PI() * input.cutoff / input.sample_rate);
    let k = edge[0] / edge[1];
    let high = input.highpass;
    let sections = [];
    if input.order % 2 == 1 {
        let a0 = 1.0 + k;
        let b = if high { 1.0 } else { k };
        sections.push(#{ b0: b / a0, b1: (if high { -b } else { b }) / a0, b2: 0.0, a1: (k - 1.0) / a0, a2: 0.0 });
    }
    for back in 0..input.order / 2 {
        // from the pair farthest from the axis to the one nearest it, which rings the most
        let i = input.order / 2 - 1 - back;
        let damping = 2.0 * sin_cos(PI() * (2 * i + 1) / (2 * input.order))[0];
        let a0 = 1.0 + damping * k + k * k;
        let b = if high { 1.0 } else { k * k };
        sections.push(#{
            b0: b / a0,
            b1: (if high { -2.0 } else { 2.0 }) * b / a0,
            b2: b / a0,
            a1: 2.0 * (k * k - 1.0) / a0,
            a2: (1.0 - damping * k + k * k) / a0,
        });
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
    #{ sections: sections, steps: steps }
}

// Apart from the design: the squared gain of the sections at frequencies up to half the rate against the law,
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
        if (gain * (1.0 + ratio ** (2 * input.order)) - 1.0).abs() > 0.000001 {
            return false;
        }
    }
    // every section by itself: the zeros where they belong, and no loss and no turned sign at the steady end of its band
    let turn = if input.highpass { -1.0 } else { 1.0 };
    for (s, i) in output.sections {
        let pair = input.order % 2 == 0 || i > 0;
        let want = (1.0 + turn * s.a1 + s.a2);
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
    output.sections.len() > 1 || output.steps.all(|s| s.value == s.first)
}
