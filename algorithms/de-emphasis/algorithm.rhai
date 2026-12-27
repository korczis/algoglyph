//! # De-emphasis
//!
//! The treble a station raised before it sent it, brought down again, and the noise of the way with it.
//!
//! An FM station adds to its audio `tau` microseconds of its slope, x = y + tau·y′, which raises
//! everything above the `corner` 1/(2π·tau). The receiver solves the same equation for y. Between
//! samples the slope is a difference: with d = `tau` · `sample_rate`, x = y + d·(y − y before), so each
//! output is (x + d · the output before) / (1 + d). It keeps the share `keep` = d/(1 + d) of the
//! output before and takes the rest from the sample. Where `boost` is true the station's side is
//! run. One undoes the other exactly, but the noise that came in between is only brought down.
//! `steps` holds, for every sample, what changed since the output before and the value.

fn example() {
    #{ samples: [1.0, 1.0, 1.0, 1.0, 0.0, 0.0, 0.0, 0.0], sample_rate: 60000.0, tau: 50.0, boost: false }
}

fn meta() {
    #{
        entry: "de-emphasis",
        params: #{
            samples: #{ max_items: 1024, help: "the signal, 1 to 1024 values within ±1e6" },
            sample_rate: #{ min: 1000.0, max: 10000000.0, help: "samples a second, 1000 to 1e7", unit: "Hz" },
            tau: #{ min: 1.0, max: 1000.0, help: "the time constant: 50 in Europe, 75 in America", unit: "µs" },
            boost: #{ help: "true for what the station does, false for what the receiver does" },
        },
        examples: #{
            // the station's side: a step gets a peak at its edge
            station: #{ samples: [0.0, 1.0, 1.0, 1.0, 0.0, 0.0], sample_rate: 60000.0, tau: 50.0, boost: true },
            // and the receiver's makes the step again
            receiver: #{ samples: [0.0, 4.0, 1.0, 1.0, -3.0, 0.0], sample_rate: 60000.0, tau: 50.0, boost: false },
        },
    }
}

fn run(input) {
    if input.samples.len() == 0 {
        throw "there are no samples";
    }
    let d = input.tau * input.sample_rate / 1000000.0;
    let steps = [];
    let before = 0.0;
    let last = 0.0;
    for (x, n) in input.samples {
        let value = if input.boost {
            x + d * (x - last)
        } else {
            (x + d * before) / (1.0 + d)
        };
        steps.push(#{ n: n, change: value - before, value: value });
        last = x.to_float();
        before = value;
    }
    #{
        keep: d / (1.0 + d),
        corner: 1000000.0 / (2.0 * PI() * input.tau),
        steps: steps,
    }
}

// Apart from the recursion: every value put back into the equation of the two sides, in the direction
// it was not computed in. What it may be off by is a part of the numbers in that one equation.
fn check(input, output) {
    let d = input.tau * input.sample_rate / 1000000.0;
    if output.steps.len() != input.samples.len()
        || (output.keep * (1.0 + d) - d).abs() > 1e-12 * d
        || (output.corner * output.keep - input.sample_rate * (1.0 - output.keep) / (2.0 * PI())).abs() > 1e-9 * output.corner {
        return false;
    }
    let before = 0.0;
    let last = 0.0;
    for (step, n) in output.steps {
        let x = input.samples[n].to_float();
        if step.n != n || (step.change - (step.value - before)).abs() > 1e-12 * (step.value.abs() + before.abs()) {
            return false;
        }
        let gap = if input.boost {
            step.value - (1.0 + d) * x + d * last
        } else {
            (1.0 + d) * step.value - d * before - x
        };
        let terms = if input.boost {
            step.value.abs() + (1.0 + d) * x.abs() + d * last.abs()
        } else {
            (1.0 + d) * step.value.abs() + d * before.abs() + x.abs()
        };
        if gap.abs() > 1e-12 * terms {
            return false;
        }
        before = step.value;
        last = x;
    }
    true
}
