//! # Importance sampling
//!
//! An average over one distribution, found by drawing from another and weighing what comes.
//!
//! Each entry has a value, a weight in the distribution asked about, `target`, and one in the distribution
//! drawn from, `proposal`. Every number of `uniforms` draws an entry by the proposal. The entry counts with
//! its chance in the target over its chance in the proposal: what is drawn too often counts for less, what is
//! drawn too rarely for more. The mean of weight times value is `estimate`. `normalised` divides by the sum of
//! the weights instead of their number, which also works when the target's total is not known. `effective`
//! says how many draws of equal weight these are worth, and `error` is the standard error of the estimate.
//! `steps` holds for every draw the entry, its value and weight, and the estimate up to there.

fn example() {
    #{ values: [0.0, 0.0, 0.0, 1.0], target: [50.0, 30.0, 18.0, 2.0], proposal: [1.0, 1.0, 1.0, 1.0], uniforms: [0.1, 0.4, 0.6, 0.8, 0.9, 0.2, 0.7, 0.3] }
}

fn meta() {
    #{
        entry: "importance-sampling",
        params: #{
            values: #{ max_items: 1024, help: "the value of every entry, 1 to 1024 numbers within ±1e6" },
            target: #{ max_items: 1024, help: "the weight of every entry in the distribution asked about, 0 to 1e9, not all 0; they need not add up to 1" },
            proposal: #{ max_items: 1024, help: "its weight in the distribution drawn from; above 0 wherever the target is" },
            uniforms: #{ max_items: 4096, help: "one number from 0 to just under 1 for each draw, 1 to 4096" },
        },
        examples: #{
            // drawn from the target itself: every weight is 1, a plain mean
            plain: #{ values: [1.0, 2.0, 6.0], target: [1.0, 1.0, 1.0], proposal: [1.0, 1.0, 1.0], uniforms: [0.1, 0.5, 0.9] },
            // in proportion to target times value: every draw gives the answer
            perfect: #{ values: [1.0, 2.0, 5.0], target: [5.0, 3.0, 2.0], proposal: [5.0, 6.0, 10.0], uniforms: [0.1, 0.5, 0.9] },
        },
    }
}

fn total(list) {
    let sum = 0.0;
    for v in list {
        sum += v;
    }
    sum
}

fn run(input) {
    let count = input.values.len();
    if input.target.len() != count || input.proposal.len() != count {
        throw "values, target and proposal are not of one length";
    }
    let asked = total(input.target);
    let whole = total(input.proposal);
    if asked.sign() <= 0 || whole.sign() <= 0 {
        throw "the weights add up to nothing";
    }
    let last = 0;
    for (q, i) in input.proposal {
        if q.sign() > 0 { last = i; } else if input.target[i].sign() > 0 { throw "an entry of the target can never be drawn"; }
    }
    let steps = [];
    let sum = 0.0;
    let weights = 0.0;
    let squares = 0.0;
    for (u, n) in input.uniforms {
        // walk along the running sums to the entry the number falls on
        let entry = 0;
        let passed = input.proposal[0];
        while entry < last && (u * whole - passed).sign() >= 0 {
            entry += 1;
            passed += input.proposal[entry];
        }
        let weight = (input.target[entry] / asked) / (input.proposal[entry] / whole);
        sum += weight * input.values[entry];
        weights += weight;
        squares += weight * weight;
        steps.push(#{ entry: entry, value: input.values[entry], weight: weight, estimate: sum / (n + 1) });
    }
    let draws = steps.len();
    if draws == 0 {
        throw "nothing is drawn";
    }
    let estimate = sum / draws;
    let spread = 0.0;
    for s in steps {
        let off = s.weight * s.value - estimate;
        spread += off * off;
    }
    #{
        estimate: estimate,
        normalised: if weights.sign() > 0 { sum / weights } else { 0.0 },
        effective: if squares.sign() > 0 { weights * weights / squares } else { 0.0 },
        error: if draws > 1 { (spread / (draws - 1) / draws).sqrt() } else { 0.0 },
        steps: steps,
    }
}

// Apart from the run: the draws are counted by entry, and every sum is taken over the entries, not the draws.
fn check(input, output) {
    let draws = input.uniforms.len();
    let count = input.values.len();
    if output.steps.len() != draws {
        return false;
    }
    let asked = total(input.target);
    let whole = total(input.proposal);
    let times = [];
    times.pad(count, 0);
    let before = 0.0;
    let size = 0.0;
    let last = 0;
    for (q, i) in input.proposal {
        if q.sign() > 0 { last = i; }
    }
    for (s, n) in output.steps {
        let j = s.entry;
        if j < 0 || j >= count || input.proposal[j].sign() <= 0 || s.value != input.values[j] {
            return false;
        }
        let below = 0.0;
        for k in 0..j { below += input.proposal[k]; }
        let spot = input.uniforms[n] * whole;
        // a number on the border belongs to the entry that begins there
        if (spot - below).sign() < 0 || (j != last && (spot - below - input.proposal[j]).sign() >= 0) {
            return false;
        }
        if (s.weight * input.proposal[j] * asked - input.target[j] * whole).abs() > 1e-9 * asked * whole {
            return false;
        }
        times[j] += 1;
        before += s.weight * s.value;
        size = max(size, (s.weight * s.value).abs());
        if (s.estimate * (n + 1) - before).abs() > 1e-9 * size * (n + 1) {
            return false;
        }
    }
    let sum = 0.0;
    let weights = 0.0;
    let squares = 0.0;
    let second = 0.0;
    for (t, j) in times {
        if t > 0 {
            let w = input.target[j] * whole / (asked * input.proposal[j]);
            sum += t * w * input.values[j];
            weights += t * w;
            squares += t * w * w;
        }
    }
    let estimate = sum / draws;
    for (t, j) in times {
        if t > 0 {
            let off = input.target[j] * whole / (asked * input.proposal[j]) * input.values[j] - estimate;
            second += t * off * off;
        }
    }
    let error = if draws > 1 { (second / (draws - 1) / draws).sqrt() } else { 0.0 };
    (output.estimate - estimate).abs() <= 1e-9 * size
        && (output.normalised * weights - sum).abs() <= 1e-9 * size * draws
        && (output.effective * squares - weights * weights).abs() <= 1e-9 * draws * squares
        && (output.error - error).abs() <= 1e-9 * size
        && (weights.sign() > 0 || (output.normalised == 0.0 && output.effective == 0.0))
}
