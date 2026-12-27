//! # Normalised LMS
//!
//! The LMS filter with its step divided by the power it holds, so that it learns as fast from a whisper as from a shout.
//!
//! The filter holds the last `taps` samples, the newest first, and guesses their weighted sum, `guess`. The
//! `error` is the wanted value less the guess, and every weight moves along the sample it stood at. The plain
//! LMS rule moves by a fixed rate times the error times the sample: twice as loud a signal then moves the weights
//! four times as far, and what suits a soft one makes them run away on a loud one. Here the move is divided by
//! `power`, the sum of the squared samples held. What is left is a share of the error, `rate`, and it is the same
//! for every loudness: with a rate of 1 the filter would have been right about this very sample, with a half it
//! would be half as wrong. `after` is that error, asked again after the move. `small` is added to the power, so
//! that a pause with a little hiss in it does not throw the weights about; it should lie far below the power of
//! the signal. The weights start at 0, and `weights` holds them at the end.

fn example() {
    #{ samples: [10.0, 0.0, -10.0, 20.0, 10.0, -10.0], wanted: [20.0, 10.0, -20.0, 30.0, 40.0, -10.0], taps: 2, rate: 0.5, small: 0.0 }
}

fn meta() {
    #{
        entry: "nlms-adaptive-filter",
        params: #{
            samples: #{ max_items: 2048, help: "the input, 1 to 2048 values within ±1000" },
            wanted: #{ max_items: 2048, help: "the value wanted at every sample, as many, within ±1000" },
            taps: #{ min: 1, max: 32, help: "how many of the last samples are weighed, 1 to 32" },
            rate: #{ min: 0.0, max: 2.0, help: "the share of the error a move takes away, 0 to 2; at 1 all of it" },
            small: #{ min: 0.0, max: 1000.0, help: "added to the power before the division, 0 to 1000" },
        },
        examples: #{
            // the same path at two loudnesses: the same weights at the end
            soft: #{ samples: [1.0, 0.0, -1.0, 2.0], wanted: [2.0, 1.0, -2.0, 3.0], taps: 2, rate: 0.5, small: 0.0 },
            loud: #{ samples: [100.0, 0.0, -100.0, 200.0], wanted: [200.0, 100.0, -200.0, 300.0], taps: 2, rate: 0.5, small: 0.0 },
        },
    }
}

// Below this power there is nothing to learn from, and nothing is divided by it.
fn silence() { 1e-12 }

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
        let step = if power > silence() { input.rate / (input.small + power) } else { 0.0 };
        let again = 0.0;
        for i in 0..input.taps {
            weights[i] += step * error * held[i];
            again += weights[i] * held[i];
        }
        steps.push(#{ n: n, guess: guess, error: error, after: input.wanted[n] - again, power: power });
    }
    #{ weights: weights, steps: steps }
}

// Apart from the run, backwards: the last weights must give the last error asked again; with the last move
// taken back they must give the last guess, and so on to the first sample, before which they were all 0.
fn check(input, output) {
    let count = input.samples.len();
    if output.steps.len() != count || output.weights.len() != input.taps {
        return false;
    }
    let weights = output.weights;
    let loudest = 0.0;
    let highest = 0.0;
    let widest = 0.0;
    let off = 0.0;
    for back in 0..count {
        let n = count - 1 - back;
        let s = output.steps[n];
        let wanted = input.wanted[n].to_float();
        let power = 0.0;
        let again = 0.0;
        for i in 0..min(input.taps, n + 1) {
            let x = input.samples[n - i].to_float();
            power += x * x;
            again += weights[i] * x;
            loudest = max(loudest, x.abs());
        }
        if s.n != n || (s.power - power).abs() > 1e-9 * power {
            return false;
        }
        let part = if power > silence() { input.rate / (input.small + power) } else { 0.0 };
        let guess = 0.0;
        for i in 0..min(input.taps, n + 1) {
            let x = input.samples[n - i].to_float();
            widest = max(widest, weights[i].abs());
            weights[i] -= part * s.error * x;
            guess += weights[i] * x;
        }
        highest = max(highest, wanted.abs());
        off = max(off, max((s.after + again - wanted).abs(), max((s.guess - guess).abs(), (s.guess + s.error - wanted).abs())));
    }
    let start = 0.0;
    for w in weights {
        start = max(start, w.abs());
    }
    // taking the moves back only adds numbers up, so what is left is the rounding of the largest
    off <= 1e-12 * (highest + input.taps * widest * loudest) && start <= 1e-12 * widest
}
