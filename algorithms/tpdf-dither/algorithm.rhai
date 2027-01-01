//! # TPDF dither
//!
//! Noise added before rounding, so that the error no longer follows the signal: neither its mean nor its power.
//!
//! Rounding to whole steps leaves an error that depends on where the sample lies between two of them. A quiet
//! tone comes out bent, or not at all. The remedy is to add a little noise first. For every sample there are two of
//! `uniforms`. With `kind` "even" the noise is the first of them less a half, one step wide. With "triangle"
//! it is the sum of both less one, two steps wide, and most often near nought: its density is a triangle, which
//! gave TPDF its name. With "none" nothing is added. `steps` holds the noise in steps, the `level` rounded to, a half
//! going up, its `value` and the `error`, which is the value less the sample as it came. `mean` is the mean of
//! the errors and `power` that of their squares.

fn example() {
    #{
        samples: [0.25, 0.25, 0.25, 0.25], step: 1.0, kind: "triangle",
        uniforms: [0.875, 0.625, 0.25, 0.5, 0.5, 0.625, 0.125, 0.0],
    }
}

fn meta() {
    #{
        entry: "tpdf-dither",
        params: #{
            samples: #{ max_items: 4096, help: "the signal, 1 to 4096 values, none beyond a million steps" },
            step: #{ help: "the height of one step, from 1e-9 to 1e6" },
            kind: #{ help: "what is added before rounding: none, even or triangle" },
            uniforms: #{ max_items: 8192, help: "two numbers from 0 to just under 1 for every sample" },
        },
        examples: #{
            // a tone lower than half a step: without noise nothing of it is left
            lost: #{ samples: [0.0, 0.25, 0.375, 0.25, 0.0, -0.25, -0.375, -0.25], step: 1.0, kind: "none", uniforms: [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0] },
            // a quarter above a level, and four evenly spread numbers: one in four goes up, so the mean is right
            one_in_four: #{ samples: [0.25, 0.25, 0.25, 0.25], step: 1.0, kind: "even", uniforms: [0.125, 0.0, 0.375, 0.0, 0.625, 0.0, 0.875, 0.0] },
        },
    }
}

fn run(input) {
    let count = input.samples.len();
    if count == 0 {
        throw "there are no samples";
    }
    if input.step <= 0.0 {
        throw "a step must be higher than nought";
    }
    if input.uniforms.len() != 2 * count {
        throw "every sample needs two numbers";
    }
    if input.kind != "none" && input.kind != "even" && input.kind != "triangle" {
        throw "the dither is none, even or triangle";
    }
    let steps = [];
    let sum = 0.0;
    let squares = 0.0;
    for n in 0..count {
        let sample = input.samples[n].to_float();
        let one = input.uniforms[2 * n].to_float();
        let two = input.uniforms[2 * n + 1];
        let dither = 0.0;
        if input.kind == "even" { dither = one - 0.5; }
        if input.kind == "triangle" { dither = one + two - 1.0; }
        let level = (sample / input.step + dither + 0.5).floor().to_int();
        let value = level * input.step;
        let error = value - sample;
        sum += error;
        squares += error * error;
        steps.push(#{ n: n, dither: dither, level: level, value: value, error: error });
    }
    #{ steps: steps, mean: sum / count, power: squares / count }
}

// Apart from the run: no rounding. The level must be no further than half a step from the sample with its noise,
// the noise is taken from the numbers again, and the two means are added up from the samples and the values.
fn check(input, output) {
    let count = input.samples.len();
    let step = input.step.to_float();
    if output.steps.len() != count {
        return false;
    }
    let sum = 0.0;
    let squares = 0.0;
    for (s, n) in output.steps {
        let noise = switch input.kind {
            "none" => 0.0,
            "even" => input.uniforms[2 * n] - 0.5,
            _ => (input.uniforms[2 * n] - 0.5) + (input.uniforms[2 * n + 1] - 0.5),
        };
        let place = input.samples[n].to_float() / step;
        // the sum of the three numbers is rounded, and nothing else is
        let room = 1e-15 * (place.abs() + 2.0);
        if s.n != n || type_of(s.level) != "i64" || (s.dither - noise).abs() > 1e-8 || (s.level - place - noise).abs() > 0.5 + room {
            return false;
        }
        if (s.value / step - s.level).abs() > 1e-8 || (s.error / step - s.level + place).abs() > 1e-8 {
            return false;
        }
        sum += s.level - place;
        squares += (s.level - place) * (s.level - place);
    }
    (output.mean / step - sum / count).abs() <= 1e-8
        && (output.power / step / step - squares / count).abs() <= 1e-8
}
