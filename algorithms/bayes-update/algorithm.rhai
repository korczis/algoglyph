//! # Bayesian updating on a grid
//!
//! The rate of an event, learnt from what was seen: start from a Beta(a, b) prior over a grid of
//! rates, multiply every cell by the likelihood of each observation (the rate for a 1, one minus it
//! for a 0) and renormalise.
//!
//! The grid's posterior mean is checked against the closed form of the conjugate prior,
//! (a + events) / (a + b + observations). Only the four arithmetic operations are used, and IEEE 754
//! rounds each of them correctly, so the numbers are the same on every machine; no transcendental
//! function is called. `mean_by_step` is the posterior mean after each observation.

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
        weights.push(p);
    }
    let total = 0.0;
    for p in weights {
        total += p;
    }
    for i in 0..n {
        weights[i] /= total;
    }
    let events = 0;
    let by_step = [];
    for o in input.observations {
        if o != 0 && o != 1 {
            throw "an observation is 0 or 1";
        }
        if o == 1 {
            events += 1;
        }
        let sum = 0.0;
        for i in 0..n {
            weights[i] *= if o == 1 { rates[i] } else { 1.0 - rates[i] };
            sum += weights[i];
        }
        for i in 0..n {
            weights[i] /= sum;
        }
        by_step.push(mean_of(rates, weights));
    }
    let seen = input.observations.len();
    #{
        events: events,
        seen: seen,
        mean: mean_of(rates, weights),
        closed_form_mean: (input.a + events).to_float() / (input.a + input.b + seen).to_float(),
        mean_by_step: by_step,
        posterior: weights,
    }
}

// Independent of the grid: the closed form of the conjugate prior, within the grid's resolution.
fn check(input, output) {
    let total = 0.0;
    for p in output.posterior {
        total += p;
    }
    (total - 1.0).abs() < 1e-9 && (output.mean - output.closed_form_mean).abs() < 2.0 / input.cells.to_float()
}
