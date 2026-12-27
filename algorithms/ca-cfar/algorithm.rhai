//! # Cell-averaging CFAR detection
//!
//! Finds what stands out of noise of unknown and changing strength, with the rate of false alarms chosen beforehand.
//!
//! Every power is compared with its own neighbours. `guard` cells to either side are left out, because a target
//! spills into them; the `train` cells beyond are averaged and give the noise of the place. The mean is
//! multiplied by a factor and is the threshold. In noise with exponentially distributed power the factor
//! `m · (rate ^ (-1 / m) - 1)` for `m` neighbours lets a quiet cell through with the probability
//! `false_alarm`, whatever the noise's strength. Near an end there are fewer neighbours, and the factor is
//! taken for as many as there are. `steps` holds for every cell the mean `noise`, the count of `cells` in it,
//! the `threshold` and whether the cell is a `hit`; `hits` lists the hits.

fn example() {
    #{ powers: [1.0, 2.0, 1.0, 1.0, 40.0, 3.0, 1.0, 2.0, 1.0, 1.0], guard: 1, train: 2, false_alarm: 0.05 }
}

fn meta() {
    #{
        entry: "ca-cfar",
        params: #{
            powers: #{ max_items: 4096, help: "the power in every cell, 2 to 4096 values from 0 to 1e12, not in decibels" },
            guard: #{ min: 0, max: 64, help: "cells left out to either side, 0 to 64; there must be at least twice as many powers and two more" },
            train: #{ min: 1, max: 32, help: "cells averaged to either side beyond the guard, 1 to 32" },
            false_alarm: #{ min: 1e-9, max: 0.5, help: "the share of quiet cells that may pass, 1e-9 to 0.5" },
        },
        examples: #{
            // the same target in noise a hundred times as strong: the same hit
            loud: #{ powers: [100.0, 200.0, 100.0, 100.0, 4000.0, 300.0, 100.0, 200.0, 100.0, 100.0], guard: 1, train: 2, false_alarm: 0.05 },
            // without a guard the target's own skirt raises the threshold
            no_guard: #{ powers: [1.0, 1.0, 1.0, 12.0, 40.0, 12.0, 1.0, 1.0, 1.0], guard: 0, train: 2, false_alarm: 0.05 },
        },
    }
}

fn run(input) {
    let count = input.powers.len();
    if count < 2 * input.guard + 2 {
        throw "the guard leaves a cell without neighbours";
    }
    // the factor on the sum for every count of neighbours; none is needed for 0
    let factors = [0.0];
    for m in 1..=2 * input.train {
        factors.push(input.false_alarm.to_float() ** (-1.0 / m) - 1.0);
    }
    let steps = [];
    let hits = [];
    for (x, n) in input.powers {
        let sum = 0.0;
        let cells = 0;
        for d in input.guard + 1..=input.guard + input.train {
            if n >= d {
                sum += input.powers[n - d];
                cells += 1;
            }
            if n + d < count {
                sum += input.powers[n + d];
                cells += 1;
            }
        }
        let threshold = factors[cells] * sum;
        let hit = x > threshold;
        if hit {
            hits.push(n);
        }
        steps.push(#{ n: n, noise: sum / cells, cells: cells, threshold: threshold, hit: hit });
    }
    #{ steps: steps, hits: hits }
}

// Apart from the run: the sums are read off one running total of all powers, the factor is held against the
// law it comes from, and the hits are counted over.
fn check(input, output) {
    let count = input.powers.len();
    if output.steps.len() != count {
        return false;
    }
    let upto = [0.0];
    let all = 0.0;
    for x in input.powers {
        all += x;
        upto.push(all);
    }
    let found = 0;
    for (s, n) in output.steps {
        let left = max(0, n - input.guard);
        let right = min(count, n + input.guard + 1);
        let first = max(0, left - input.train);
        let last = min(count, right + input.train);
        let cells = left - first + last - right;
        let sum = upto[left] - upto[first] + upto[last] - upto[right];
        if s.n != n || s.cells != cells || (s.noise * cells - sum).abs() > 1e-9 * all {
            return false;
        }
        if s.threshold < 0.0 {
            return false;
        }
        if s.noise > 0.0 {
            let law = (1.0 + s.threshold / (s.noise * cells)) ** cells * input.false_alarm;
            if (law - 1.0).abs() > 1e-13 * (1 + cells) {
                return false;
            }
        } else if s.threshold != 0.0 {
            return false;
        }
        if s.hit != (input.powers[n] > s.threshold) {
            return false;
        }
        if s.hit {
            if found >= output.hits.len() || output.hits[found] != n {
                return false;
            }
            found += 1;
        }
    }
    found == output.hits.len()
}
