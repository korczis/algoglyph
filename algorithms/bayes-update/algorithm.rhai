//! # Bayesian updating on a grid
//!
//! The rate of an event, learnt from what was seen: start from a Beta(a, b) prior over a grid of
//! rates, multiply every cell by the likelihood of each observation (the rate for a 1, one minus it
//! for a 0) and renormalise.
//!
//! The grid's posterior mean is checked against the closed form of the conjugate prior,
//! (a + events) / (a + b + observations). Only the four arithmetic operations are used, and IEEE 754
//! rounds each of them correctly, so the numbers are the same on every machine; no transcendental
//! function is called. A weight too small for a float keeps its size in a count of its own, so a rate
//! that a long run of one outcome made all but impossible can still win later. `mean_by_step` is the posterior mean after each observation.

fn example() {
    #{ a: 2, b: 2, cells: 101, observations: [1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0] }
}

fn meta() {
    #{
        entry: "bayes-update",
        params: #{
            a: #{ min: 1, max: 50 },
            b: #{ min: 1, max: 50 },
            cells: #{ min: 3, max: 1001 },
            observations: #{ max_items: 2000 },
        },
    }
}

// 2^-512: a weight below it is held 2^512 times larger, once for every step counted in `down`.
fn step_down() {
    let s = 1.0;
    for k in 0..512 {
        s *= 0.5;
    }
    s
}

fn mean_of(rates, weights) {
    let m = 0.0;
    for i in 0..rates.len() {
        m += rates[i] * weights[i];
    }
    m
}

fn run(input) {
    let n = input.cells;
    let rates = [];
    let misses = [];          // 1 - rate
    let weights = [];
    for i in 0..n {
        let x = i.to_float() / (n - 1).to_float();
        let p = 1.0;
        for k in 1..input.a {
            p *= x;
        }
        for k in 1..input.b {
            p *= 1.0 - x;
        }
        rates.push(x);
        misses.push(1.0 - x);
        weights.push(p);
    }
    let total = 0.0;
    for p in weights {
        total += p;
    }
    for i in 0..n {
        weights[i] /= total;
    }
    let small = step_down();
    // how many times 2^512 each weight is held above its size; 0 for all that a sum can notice
    let down = [];
    down.pad(n, 0);
    let held = false;
    let events = 0;
    let by_step = [];
    let mean = mean_of(rates, weights);
    for o in input.observations {
        if o != 0 && o != 1 {
            throw "an observation is 0 or 1";
        }
        if o == 1 {
            events += 1;
        }
        let sum = 0.0;
        let i = 0;
        for x in if o == 1 { rates } else { misses } {
            let w = weights[i] * x;
            weights[i] = w;
            if !held || down[i] == 0 {
                sum += w;
            }
            i += 1;
        }
        // A rate is at least 1/1000 or 0, so 16 observations shrink a weight 2^160 times at most:
        // looking that often is soon enough. At once when what was counted has all but vanished.
        // The signs of differences, because Rhai's own `<` takes fractions within 2e-16 for equal.
        if by_step.len() % 16 == 15 || (held && (sum - 1e-20).sign() < 0) {
            let least = ();
            for i in 0..n {
                if weights[i].sign() == 0 {
                    continue;
                }
                if (weights[i] - small).sign() < 0 {
                    weights[i] /= small;
                    down[i] += 1;
                } else if down[i] > 0 && weights[i] > 1.0 {
                    weights[i] *= small;
                    down[i] -= 1;
                }
                if least == () || down[i] < least {
                    least = down[i];
                }
            }
            // the weights held up least are the largest and set the scale
            sum = 0.0;
            held = false;
            for i in 0..n {
                if weights[i].sign() == 0 {
                    down[i] = 0;
                    continue;
                }
                down[i] -= least;
                if down[i] == 0 {
                    sum += weights[i];
                } else {
                    held = true;
                }
            }
        }
        mean = 0.0;
        i = 0;
        for x in rates {
            let w = weights[i] / sum;
            weights[i] = w;
            if !held || down[i] == 0 {
                mean += x * w;
            }
            i += 1;
        }
        by_step.push(mean);
    }
    for i in 0..n {
        // at its own size again; held up twice or more it is 0 to a float
        if down[i] > 0 {
            weights[i] = if down[i] == 1 { weights[i] * small } else { 0.0 };
        }
    }
    let seen = input.observations.len();
    #{
        events: events,
        seen: seen,
        mean: mean,
        closed_form_mean: (input.a + events).to_float() / (input.a + input.b + seen).to_float(),
        mean_by_step: by_step,
        posterior: weights,
    }
}

// Independent of the grid: the closed form of the conjugate prior, within the grid's resolution,
// after every observation and not only the last. The events are counted again, and the mean is
// read back from the posterior reported.
fn check(input, output) {
    let seen = input.observations.len();
    if output.seen != seen || output.mean_by_step.len() != seen || output.posterior.len() != input.cells {
        return false;
    }
    let resolution = 2.0 / input.cells.to_float();
    let events = 0;
    for k in 0..seen {
        events += input.observations[k];
        let closed = (input.a + events).to_float() / (input.a + input.b + k + 1).to_float();
        if (output.mean_by_step[k] - closed).abs() >= resolution {
            return false;
        }
    }
    if seen > 0 && output.mean_by_step[seen - 1] != output.mean {
        return false;
    }
    let total = 0.0;
    let moment = 0.0;
    for i in 0..input.cells {
        total += output.posterior[i];
        moment += i * output.posterior[i];
    }
    let closed = (input.a + events).to_float() / (input.a + input.b + seen).to_float();
    output.events == events && (output.closed_form_mean - closed).abs() < 1e-12
        && (total - 1.0).abs() < 1e-9 && (moment / (input.cells - 1) - output.mean).abs() < 1e-9
        && (output.mean - closed).abs() < resolution
}
