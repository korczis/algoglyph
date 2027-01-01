//! # Allpass phaser
//!
//! A sound beside a copy of itself that is bent in phase and never weakened.
//!
//! Each sample passes `stages` allpass stages in a row. A stage keeps one value: `gain` times it is added to
//! what comes in and becomes the new value, and what leaves is the old value less `gain` times the new one.
//! Every pitch keeps its strength and is turned by up to half a turn a stage. `mix` of what leaves the last
//! stage is added to the sample. Where the chain has made half a turn, or one and a half, the two cancel and
//! leave a notch: one for every two stages. The gain moves in a triangle from `low` to `high` and back in every
//! `period`, and the notches sweep with it, unevenly spaced. `steps` holds, for every sample, the gain, what
//! leaves the chain and the value that goes out; `kept` is what every stage holds at the end.

fn example() {
    #{ samples: [8.0, 0.0, 0.0, 0.0, 0.0, 0.0], stages: 2, low: 0.0, high: 0.5, period: 4, mix: 1.0 }
}

fn meta() {
    #{
        entry: "allpass-phaser",
        params: #{
            samples: #{ max_items: 4096, help: "the sound, 1 to 4096 values within ±1e6" },
            stages: #{ min: 1, max: 12, help: "allpass stages in a row, 1 to 12; two make one notch" },
            low: #{ min: -0.95, max: 0.95, help: "the gain at the start of a period, -0.95 to 0.95" },
            high: #{ min: -0.95, max: 0.95, help: "the gain in the middle of a period, from low to 0.95" },
            period: #{ min: 2, max: 1000000, help: "the samples of one way up and down, 2 to 1000000" },
            mix: #{ min: -1.0, max: 1.0, help: "how much of the chain is added to the sound, -1 to 1" },
        },
        examples: #{
            // the gain stands still
            still: #{ samples: [4.0, 0.0, 0.0, 0.0], stages: 1, low: 0.5, high: 0.5, period: 2, mix: 1.0 },
            // the chain is taken off: the notches stand where the peaks were
            turned: #{ samples: [1.0, 1.0, 1.0, 1.0, 1.0], stages: 4, low: -0.5, high: 0.5, period: 4, mix: -1.0 },
        },
    }
}

fn run(input) {
    let kept = [];
    kept.pad(input.stages, 0.0);
    let steps = [];
    for (x, n) in input.samples {
        let p = n % input.period;
        let up = if 2 * p <= input.period { p } else { input.period - p };
        let gain = input.low + (input.high - input.low) * (2.0 * up / input.period);
        let v = x.to_float();
        for s in 0..input.stages {
            let old = kept[s];
            let now = v + gain * old;
            kept[s] = now;
            v = old - gain * now;
        }
        steps.push(#{ n: n, gain: gain, chain: v, value: x + input.mix * v });
    }
    #{ steps: steps, kept: kept }
}

// Apart from the run: the chain is walked backwards in time, from what it holds at the end. Every stage gives up
// what it took in, last stage first, and what comes out at the front must be the samples, with nothing held at
// the start.
fn check(input, output) {
    let count = input.samples.len();
    if output.steps.len() != count || output.kept.len() != input.stages {
        return false;
    }
    let slope = 2.0 * (input.high - input.low) / input.period;
    let loud = 0.0;
    for x in input.samples {
        loud = max(loud, x.to_float().abs());
    }
    for s in output.steps {
        loud = max(loud, s.chain.abs());
    }
    for v in output.kept {
        loud = max(loud, v.abs());
    }
    let kept = output.kept;
    for back in 1..=count {
        let n = count - back;
        let s = output.steps[n];
        let turned = n % input.period - input.period / 2.0;
        if s.n != n || (s.gain - input.high + slope * turned.abs()).abs() > 1e-9
            || (s.value - input.samples[n] - input.mix * s.chain).abs() > 1e-9 * loud {
            return false;
        }
        let v = s.chain;
        for k in 1..=input.stages {
            let now = kept[input.stages - k];
            let old = v + s.gain * now;
            kept[input.stages - k] = old;
            v = now - s.gain * old;
        }
        if (v - input.samples[n]).abs() > 1e-6 * loud {
            return false;
        }
    }
    kept.all(|v| v.abs() <= 1e-6 * loud)
}
