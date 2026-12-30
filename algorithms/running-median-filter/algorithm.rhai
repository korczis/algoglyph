//! # Running median
//!
//! Every sample replaced by the middle one of its neighbours, so that clicks go and edges stay.
//!
//! Around each sample lies a window of `width` samples, half of them before it and half after; beyond the
//! ends the first and the last sample are repeated. The value is the one in the middle once the window is
//! sorted. A click shorter than half the window is outvoted whatever its height, where a mean would
//! smear it. The window is kept sorted from one sample to the next: the oldest value is found by halving
//! and taken out, the newest is found its place and put in. `steps` holds, for every sample, the value
//! that left and the one that came, the lowest and highest of the window and the median. `changed` is how many
//! samples the filter altered, `moved` how many values were shifted to keep the window sorted.

fn example() {
    // a step up with a click before it and one after
    #{ samples: [1.0, 2.0, 30.0, 1.0, 2.0, 9.0, 10.0, -20.0, 9.0, 10.0], width: 3 }
}

fn meta() {
    #{
        entry: "running-median-filter",
        params: #{
            samples: #{ max_items: 1024, help: "the signal, 1 to 1024 values within ±1e9" },
            width: #{ min: 1, max: 63, help: "how many samples the window holds, an odd number from 1 to 63" },
        },
        examples: #{
            // two clicks side by side are half of a window of four, and less than half of one of five
            "two-in-a-row": #{ samples: [0.0, 0.0, 0.0, 7.0, 7.0, 0.0, 0.0, 0.0], width: 5 },
            // a ramp comes out as it went in
            ramp: #{ samples: [1.0, 2.0, 3.0, 4.0, 5.0, 6.0], width: 5 },
        },
    }
}

// The first place in the sorted window whose value is not below v.
fn place(window, v) {
    let low = 0;
    let high = window.len();
    while low < high {
        let mid = (low + high) / 2;
        if (window[mid] - v).sign() < 0 { low = mid + 1; } else { high = mid; }
    }
    low
}

fn run(input) {
    let samples = input.samples.map(|v| v.to_float());
    let count = samples.len();
    if count == 0 {
        throw "there are no samples";
    }
    if input.width % 2 == 0 {
        throw "the window needs an odd width, or it has no middle";
    }
    let half = input.width / 2;
    // the window around a sample before the first: all of it the first sample
    let window = [];
    for i in 0..input.width {
        window.push(samples[0]);
    }
    for i in 0..half {
        let came = samples[min(i, count - 1)];
        window.remove(place(window, samples[0]));
        window.insert(place(window, came), came);
    }
    let steps = [];
    let changed = 0;
    let moved = 0;
    for n in 0..count {
        let left = samples[max(0, n - half - 1)];
        let came = samples[min(count - 1, n + half)];
        let from = place(window, left);
        window.remove(from);
        let to = place(window, came);
        window.insert(to, came);
        moved += (from - to).abs();
        let value = window[half];
        // the sign of the difference: == and < take numbers a hair apart for the same
        if (value - samples[n]).sign() != 0 {
            changed += 1;
        }
        steps.push(#{ n: n, left: left, came: came, low: window[0], high: window[input.width - 1], value: value });
    }
    #{ changed: changed, moved: moved, steps: steps }
}

// Apart from the sorted window: each value is one of its neighbours, with no more than half of them on either side.
fn check(input, output) {
    let samples = input.samples.map(|v| v.to_float());
    let count = samples.len();
    let half = input.width / 2;
    if output.steps.len() != count {
        return false;
    }
    // the samples with the first and the last repeated beyond the ends
    let wide = [];
    wide.pad(half, samples[0]);
    wide += samples;
    wide.pad(count + 2 * half, samples[count - 1]);
    let changed = 0;
    let moved = 0;
    for (step, n) in output.steps {
        let below = 0;
        let above = 0;
        let same = 0;
        let left = 0;
        let came = 0;
        let low = samples[n];
        let high = samples[n];
        for v in wide.extract(n, input.width) {
            let side = (v - step.value).sign();
            if side < 0 { below += 1; } else if side > 0 { above += 1; } else { same += 1; }
            if (v - step.left).sign() < 0 { left += 1; }
            if (v - step.came).sign() < 0 { came += 1; }
            low = min(low, v);
            high = max(high, v);
        }
        if step.n != n || same == 0 || below > half || above > half || (step.low - low).sign() != 0 || (step.high - high).sign() != 0
            || (step.left - samples[max(0, n - half - 1)]).sign() != 0 || (step.came - samples[min(count - 1, n + half)]).sign() != 0 {
            return false;
        }
        // the one that came is not among those the one that left stood beside
        let beside = if (step.came - step.left).sign() < 0 { 1 } else { 0 };
        moved += (left - beside - came).abs();
        if (step.value - samples[n]).sign() != 0 {
            changed += 1;
        }
    }
    output.changed == changed && output.moved == moved
}
