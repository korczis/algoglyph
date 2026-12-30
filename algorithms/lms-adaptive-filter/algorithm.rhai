//! # LMS adaptive filter
//!
//! A filter that finds its own weights: after every sample it moves them a little towards less error.
//!
//! The filter holds the last `taps` samples, the newest first, and answers with their weighted sum, `guess`.
//! The wanted value then shows by how much that was wrong. Each weight moves by `rate` times the error times
//! the sample it stood at: a sample that was large and led the answer astray is trusted less next time. All
//! weights start at 0. If the wanted signal is an echo or a hum made from the input, the weights become the
//! path it took, and the error is what is left once it is taken away. With `normalised` the step is divided
//! by the power of the samples held, so that a loud input does not throw the weights about; `rate` is then
//! from 0 to 2 for any signal. `steps` holds the guess, the error and the power for every sample, `weights`
//! those at the end.

fn example() {
    #{ samples: [1.0, 0.0, -1.0, 2.0, 1.0, -1.0], wanted: [2.0, 1.0, -2.0, 3.0, 4.0, -1.0], taps: 2, rate: 0.25, normalised: false }
}

fn meta() {
    #{
        entry: "lms-adaptive-filter",
        params: #{
            samples: #{ max_items: 2048, help: "the input, 1 to 2048 values within ±1000" },
            wanted: #{ max_items: 2048, help: "the value wanted at every sample, as many, within ±1000" },
            taps: #{ min: 1, max: 32, help: "how many of the last samples are weighed, 1 to 32" },
            rate: #{ min: 0.0, max: 2.0, help: "the size of a step, 0 to 2; too large a one makes the weights run away" },
            normalised: #{ help: "whether the step is divided by the power of the samples held" },
        },
        examples: #{
            // the wanted signal is twice the input: one weight goes to 2
            gain: #{ samples: [1.0, 1.0, 1.0, 1.0], wanted: [2.0, 2.0, 2.0, 2.0], taps: 1, rate: 0.5, normalised: false },
            // a full normalised step answers the last question rightly at once
            at_once: #{ samples: [10.0, 10.0], wanted: [5.0, 5.0], taps: 1, rate: 1.0, normalised: true },
        },
    }
}

// Below this power there is nothing to learn from, and nothing is divided by it.
fn silence() { 1e-12 }

fn limit() { 1e100 }

fn run(input) {
    if input.wanted.len() != input.samples.len() {
        throw "one value is wanted for every sample";
    }
    let held = [];
    held.pad(input.taps, 0.0);
    let weights = [];
    weights.pad(input.taps, 0.0);
    let steps = [];
    for (x, n) in input.samples {
        held.insert(0, x.to_float());
        held.pop();
        let guess = 0.0;
        let power = 0.0;
        for i in 0..input.taps {
            guess += weights[i] * held[i];
            power += held[i] * held[i];
        }
        let error = input.wanted[n] - guess;
        if error.abs() > limit() {
            throw "the weights run away; take a smaller rate";
        }
        let step = if !input.normalised { input.rate } else if power > silence() { input.rate / power } else { 0.0 };
        for i in 0..input.taps {
            weights[i] += step * error * held[i];
        }
        steps.push(#{ n: n, guess: guess, error: error, power: power });
    }
    #{ weights: weights, steps: steps }
}

// Apart from the run: the weights at any time are the sum of all the moves before, so each guess can be told
// from the errors alone, by how alike the samples held then and now are.
fn check(input, output) {
    let count = input.samples.len();
    if output.steps.len() != count || output.weights.len() != input.taps {
        return false;
    }
    let sums = [];
    sums.pad(input.taps, 0.0);
    // the sizes of the moves added up: a sum can be no surer than they are
    let sizes = [];
    sizes.pad(input.taps, 0.0);
    for (s, n) in output.steps {
        let guess = 0.0;
        let power = 0.0;
        let size = input.wanted[n].to_float().abs();
        for i in 0..input.taps {
            let x = if n >= i { input.samples[n - i].to_float() } else { 0.0 };
            guess += sums[i] * x;
            size += sizes[i] * x.abs();
            power += x * x;
        }
        if s.n != n || (s.guess - guess).abs() > 1e-11 * size || (s.power - power).abs() > 1e-11 * power
            || (s.guess + s.error - input.wanted[n]).abs() > 1e-11 * size {
            return false;
        }
        let step = if !input.normalised { input.rate } else if power > silence() { input.rate / power } else { 0.0 };
        for i in 0..input.taps {
            if n >= i {
                sums[i] += step * s.error * input.samples[n - i];
                sizes[i] += (step * s.error * input.samples[n - i]).abs();
            }
        }
    }
    for (w, i) in output.weights {
        if (w - sums[i]).abs() > 1e-11 * sizes[i] {
            return false;
        }
    }
    true
}
