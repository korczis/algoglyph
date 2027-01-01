//! # Wiener filter
//!
//! The weights whose answers come closest to a wanted signal, computed at once from what the two signals have in common.
//!
//! The filter weighs the last `taps` samples and adds them up. Of all weights it takes those with the smallest
//! squared error over the whole recording, with silence before and after it. Two short lists are enough to find
//! them: `own`, how alike the samples are to themselves so many places earlier, and `cross`, how alike the wanted
//! signal is to the samples so many places earlier. At the best weights the error has nothing in common with any
//! sample the filter holds; if it had, that part could still be taken away. This gives one equation for each
//! weight. Their table has the same number along every diagonal, so Levinson's recursion solves them one weight at
//! a time: from the best filter with some weights it makes the best with one more. Every step holds the two list
//! values it added, all `weights` so far and `left`, the squared error that remains; the last weights stand in
//! `weights` once more. Samples that are too predictable for so many weights are refused, because the equations
//! then hardly differ.

fn example() {
    #{ samples: [1.0, 2.0, -1.0, 0.0, 1.0, 1.0], wanted: [2.0, 5.0, 0.0, -1.0, 2.0, 3.0], taps: 2 }
}

fn meta() {
    #{
        entry: "wiener-filter",
        params: #{
            samples: #{ max_items: 2048, help: "the signal to be filtered, 1 to 2048 values within ±1000" },
            wanted: #{ max_items: 2048, help: "what should come out, as many values, within ±1000" },
            taps: #{ min: 1, max: 32, help: "how many of the last samples are weighed, 1 to 32" },
        },
        examples: #{
            // the wanted signal is the sample before: all weight goes to the second place
            late: #{ samples: [3.0, -1.0, 2.0, 0.0], wanted: [0.0, 3.0, -1.0, 2.0], taps: 2 },
            // a wanted signal that has nothing in common with the samples: nothing is let through
            unrelated: #{ samples: [1.0, 0.0, 1.0, 0.0], wanted: [1.0, 0.0, -1.0, 0.0], taps: 1 },
        },
    }
}

// The part of a sample's power that must remain once the samples before it have foretold what they can.
fn news() { 1e-6 }

fn run(input) {
    let count = input.samples.len();
    if input.wanted.len() != count {
        throw "one value is wanted for every sample";
    }
    let own = [];
    let cross = [];
    for lag in 0..input.taps {
        let alike = 0.0;
        let common = 0.0;
        for n in lag..count {
            alike += input.samples[n].to_float() * input.samples[n - lag];
            common += input.wanted[n].to_float() * input.samples[n - lag];
        }
        own.push(alike);
        cross.push(common);
    }
    if own[0] <= 1e-12 {
        throw "the samples are silent; no weights can make anything of them";
    }
    let left = 0.0;
    for d in input.wanted {
        left += d.to_float() * d;
    }
    // the best foretelling of a sample from those before it, and the power it leaves
    let foretold = [1.0];
    let power = own[0];
    let weights = [];
    let steps = [];
    for m in 0..input.taps {
        if m > 0 {
            let miss = 0.0;
            for j in 0..m {
                miss += foretold[j] * own[m - j];
            }
            let turn = miss / power;
            let next = [];
            for j in 0..(m + 1) {
                next.push((if j < m { foretold[j] } else { 0.0 }) - (if j > 0 { turn * foretold[m - j] } else { 0.0 }));
            }
            foretold = next;
            power *= 1.0 - turn * turn;
            if power <= news() * own[0] {
                throw "the samples are too predictable for so many weights; take fewer";
            }
        }
        let gap = cross[m];
        for j in 0..m {
            gap -= weights[j] * own[m - j];
        }
        let gain = gap / power;
        weights.push(0.0);
        for j in 0..(m + 1) {
            weights[j] += gain * foretold[m - j];
        }
        left -= gain * gap;
        steps.push(#{ n: m, own: own[m], cross: cross[m], weights: weights, left: left });
    }
    #{ weights: weights, steps: steps }
}

// Apart from the run, which solves the equations: here the answers are put into them. The last weights are also
// run over the samples, and what is then missing must have nothing in common with any sample held.
fn check(input, output) {
    let count = input.samples.len();
    if output.steps.len() != input.taps || output.weights.len() != input.taps {
        return false;
    }
    let energy = 0.0;
    for d in input.wanted {
        energy += d.to_float() * d;
    }
    let strength = 0.0;
    for x in input.samples {
        strength += x.to_float() * x;
    }
    let both = (strength * energy).sqrt();
    for (s, m) in output.steps {
        let alike = 0.0;
        let common = 0.0;
        for n in 0..max(0, count - m) {
            alike += input.samples[n].to_float() * input.samples[n + m];
            common += input.samples[n].to_float() * input.wanted[n + m];
        }
        if s.n != m || s.weights.len() != m + 1 || (s.own - alike).abs() > 1e-9 * strength || (s.cross - common).abs() > 1e-9 * both {
            return false;
        }
        let size = 0.0;
        let taken = 0.0;
        for (w, i) in s.weights {
            size += w.abs();
            taken += w * output.steps[i].cross;
        }
        if (s.left + taken - energy).abs() > 1e-9 * (energy + size * both) {
            return false;
        }
        for i in 0..(m + 1) {
            let answer = 0.0;
            for j in 0..(m + 1) {
                answer += s.weights[j] * output.steps[(i - j).abs()].own;
            }
            if (answer - output.steps[i].cross).abs() > 1e-9 * (both + size * strength) {
                return false;
            }
        }
    }
    let size = 0.0;
    for w in output.weights {
        size += w.abs();
    }
    let common = [];
    common.pad(input.taps, 0.0);
    let missed = 0.0;
    for n in 0..(count + input.taps - 1) {
        let from = max(0, n - count + 1);
        let error = if n < count { input.wanted[n].to_float() } else { 0.0 };
        for i in from..min(input.taps, n + 1) {
            error -= output.weights[i] * input.samples[n - i];
        }
        missed += error * error;
        for i in from..min(input.taps, n + 1) {
            common[i] += error * input.samples[n - i];
        }
    }
    // weights of nothing at all would leave the whole of what is wanted
    missed <= energy * (1.0 + 1e-6) && common.all(|c| c.abs() <= 1e-9 * (both + size * strength))
}
