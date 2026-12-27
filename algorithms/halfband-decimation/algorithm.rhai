//! # Half-band decimation filter
//!
//! A sample rate halved by a filter of which every second coefficient is zero and the middle one a half.
//!
//! `side` holds the coefficients on one side at the distances 1, 3, 5 and so on from the middle; those
//! at even distances are zero, and the other side is the mirror image. So an output takes half of
//! the middle sample and, for every coefficient, the two samples that lie its distance before and
//! after it, added before they are multiplied. With K coefficients in `side` the filter is 4K − 1
//! long and costs K + 1 `multiplications` an output; `whole` is what all its coefficients would cost.
//! An output is made after every second sample, and its middle lies 2K − 1 samples back. The gain at
//! a frequency f of the old rate and the gain at 1/2 − f, which folds onto it, add up to one:
//! `passes` is the gain of a constant, `stops` that of the fastest alternation, 1 − `passes`.
//! `steps` holds, for every output, the middle sample, what the pairs add and the value.

fn example() {
    #{ samples: [0.0, 1.0, 2.0, 3.0, 4.0, 5.0, 6.0, 7.0, 8.0, 7.0, 6.0, 5.0], side: [0.28125, -0.03125] }
}

fn meta() {
    #{
        entry: "halfband-decimation",
        params: #{
            samples: #{ max_items: 1024, help: "the signal, 1 to 1024 values within ±1e6" },
            side: #{ max_items: 64, help: "the coefficients at the distances 1, 3, 5 ... from the middle, 1 to 64 values; they add up to about a quarter" },
        },
        examples: #{
            // a constant and the fastest alternation: the one passes, the other is gone
            "constant-and-alternation": #{ samples: [3.0, 1.0, 3.0, 1.0, 3.0, 1.0, 3.0, 1.0, 3.0, 1.0, 3.0, 1.0], side: [0.28125, -0.03125] },
            // the shortest one: a quarter, a half, a quarter
            shortest: #{ samples: [4.0, 8.0, 12.0, 8.0, 4.0, 0.0], side: [0.25] },
        },
    }
}

fn run(input) {
    let x = input.samples;
    let side = input.side;
    if x.len() == 0 || side.len() == 0 {
        throw "the signal and the side each need at least one value";
    }
    let reach = 2 * side.len() - 1;
    let sum = 0.0;
    for c in side {
        sum += c;
    }
    let steps = [];
    let newest = 1;
    while newest < x.len() {
        let middle = newest - reach;
        let centre = if middle >= 0 { x[middle].to_float() } else { 0.0 };
        let pairs = 0.0;
        for (c, k) in side {
            let away = 2 * k + 1;
            let both = 0.0;
            if middle + away >= 0 {
                both += x[middle + away];
            }
            if middle - away >= 0 {
                both += x[middle - away];
            }
            pairs += c * both;
        }
        steps.push(#{ m: steps.len(), centre: centre, pairs: pairs, value: 0.5 * centre + pairs });
        newest += 2;
    }
    #{
        passes: 0.5 + 2.0 * sum,
        stops: 0.5 - 2.0 * sum,
        multiplications: side.len() + 1,
        whole: 4 * side.len() - 1,
        steps: steps,
    }
}

// Apart from the pairs: the filter written out in full with its zeros and laid over the samples one
// coefficient at a time, and the two gains read off it.
fn check(input, output) {
    let x = input.samples;
    let length = 4 * input.side.len() - 1;
    let filter = [];
    filter.pad(length, 0.0);
    filter[length / 2] = 0.5;
    let size = 0.5;
    for (c, k) in input.side {
        filter[length / 2 - 2 * k - 1] = c.to_float();
        filter[length / 2 + 2 * k + 1] = c.to_float();
        size += 2.0 * c.to_float().abs();
    }
    let passes = 0.0;
    let stops = 0.0;
    for (c, j) in filter {
        passes += c;
        stops += if j % 2 == 1 { c } else { -c };
    }
    if output.steps.len() != x.len() / 2 || output.whole != length
        || output.multiplications != (length + 1) / 4 + 1
        || (output.passes - passes).abs() > 1e-12 * size || (output.stops - stops).abs() > 1e-12 * size {
        return false;
    }
    for (step, m) in output.steps {
        let newest = 2 * m + 1;
        let sum = 0.0;
        // what the value may be off by is a part of its own terms
        let terms = 0.0;
        for i in max(0, newest - length + 1)..(newest + 1) {
            let term = filter[newest - i] * x[i];
            sum += term;
            terms += term.abs();
        }
        let middle = newest - length / 2;
        if step.m != m || step.centre != (if middle < 0 { 0.0 } else { x[middle].to_float() })
            || step.value != 0.5 * step.centre + step.pairs
            || (step.value - sum).abs() > 1e-12 * terms {
            return false;
        }
    }
    true
}
