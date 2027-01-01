//! # Farrow variable fractional delay
//!
//! A delay that may change at every sample and need not be whole: a cubic through four samples, read where the delay falls.
//!
//! For sample n the delay is cut into whole samples and a `part` from 0 to just under 1. The value wanted lies
//! between the sample `from` = n - whole and the one before it. A cubic is laid through these two and one more on
//! either side. Four small filters with fixed factors give its coefficients, `c0` to `c3`; none of them
//! knows the delay. Only the last line does: value = ((c3 part + c2) part + c1) part + c0, Horner's rule.
//! So a new delay costs nothing but another `part`, where a filter with its factors worked out for one delay
//! would need new ones. Before the first sample there is silence. The delay is 1 at least, because the
//! cubic also takes the sample after `from`.

fn example() {
    #{ samples: [0.0, 6.0, 12.0, 6.0, 0.0, -6.0], delays: [1.0, 1.0, 1.25, 1.5, 1.75, 2.0] }
}

fn meta() {
    #{
        entry: "farrow-interpolator",
        params: #{
            samples: #{ max_items: 4096, help: "the signal, 1 to 4096 values within ±1e6" },
            delays: #{ max_items: 4096, help: "the delay at every sample, in samples from 1 to 2048; as many as samples" },
        },
        examples: #{
            // half a sample late: a click is spread over four samples
            half: #{ samples: [16.0, 0.0, 0.0, 0.0, 0.0], delays: [1.5, 1.5, 1.5, 1.5, 1.5] },
            // a delay that shrinks by half a sample each time reads the ramp at one and a half times its speed
            catching_up: #{ samples: [0.0, 1.0, 2.0, 3.0, 4.0, 5.0, 6.0], delays: [4.0, 3.5, 3.0, 2.5, 2.0, 1.5, 1.0] },
        },
    }
}

fn sample_at(samples, k) {
    if k < 0 { 0.0 } else { samples[k].to_float() }
}

fn run(input) {
    let count = input.samples.len();
    if count == 0 {
        throw "there are no samples";
    }
    if input.delays.len() != count {
        throw "every sample needs a delay of its own";
    }
    let steps = [];
    for n in 0..count {
        let delay = input.delays[n].to_float();
        if delay < 1.0 || delay > 2048.0 {
            throw "a delay lies between 1 and 2048 samples";
        }
        let whole = delay.floor().to_int();
        let part = delay - whole;
        let at = n - whole;
        // one sample after the place, the two it lies between, and one before
        let after = sample_at(input.samples, at + 1);
        let near = sample_at(input.samples, at);
        let far = sample_at(input.samples, at - 1);
        let before = sample_at(input.samples, at - 2);
        // the four fixed filters
        let c0 = near;
        let c1 = far - after / 3.0 - near / 2.0 - before / 6.0;
        let c2 = (after + far) / 2.0 - near;
        let c3 = (before - after) / 6.0 + (near - far) / 2.0;
        // and the only line that knows the delay
        let value = ((c3 * part + c2) * part + c1) * part + c0;
        steps.push(#{ n: n, from: at, part: part, c0: c0, c1: c1, c2: c2, c3: c3, value: value });
    }
    #{ steps: steps }
}

// Apart from the run: the delay is put together again from its two pieces, the cubic of the four coefficients
// must go through the four samples, and the value is reached from the nearest sample by differences.
fn check(input, output) {
    let count = input.samples.len();
    if output.steps.len() != count {
        return false;
    }
    for (s, n) in output.steps {
        if s.n != n || s.part < 0.0 || s.part >= 1.0 || (n - s.from + s.part - input.delays[n]).abs() > 1e-9 {
            return false;
        }
        let four = [1, 0, -1, -2].map(|k| sample_at(input.samples, s.from + k));
        let size = four.reduce(|most, v| max(most, v.abs()), 0.0);
        for k in 0..4 {
            let x = k - 1.0;
            if (s.c0 + s.c1 * x + s.c2 * x * x + s.c3 * x * x * x - four[k]).abs() > 1e-9 * size {
                return false;
            }
        }
        let first = four[1] - four[0];
        let second = four[2] - 2.0 * four[1] + four[0];
        let third = four[3] - 3.0 * four[2] + 3.0 * four[1] - four[0];
        let u = s.part + 1.0;
        let value = four[0] + u * (first + (u - 1.0) / 2.0 * (second + (u - 2.0) / 3.0 * third));
        if (s.value - value).abs() > 1e-9 * size {
            return false;
        }
    }
    true
}
