//! # CIC decimation filter
//!
//! A sample rate brought down by `down` with additions alone: `stages` running sums, one value kept in
//! every `down`, and `stages` differences over `delay` kept values.
//!
//! A running sum less itself some samples ago is the sum of the samples between. So every stage is a
//! moving sum of `down`·`delay` samples, and the filter is `stages` of them, one after the other; the
//! differences are taken after the values are thrown away, where they need only `delay` registers.
//! The running sums grow without bound and overflow. That does no harm: the registers have `bits` bits
//! and wrap round, every addition is right but for a multiple of 2^`bits`, and where the answer fits a
//! register it is exact. The answer is at most `gain` = (`down`·`delay`)^`stages` times the largest
//! sample, and `needed` is the bits that takes. `wraps` counts the additions that went past the
//! register's end, and `fits` says whether `bits` is at least `needed`. `steps` holds, for every
//! output, the last running sum when it was kept and the value; divide the value by `gain` for
//! the size of the samples.

fn example() {
    #{ samples: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], down: 4, stages: 2, delay: 1, bits: 6 }
}

fn meta() {
    #{
        entry: "cic-decimator",
        params: #{
            samples: #{ max_items: 1024, help: "the signal, 1 to 1024 whole numbers that fit a register" },
            down: #{ min: 1, max: 64, help: "how many samples go into one, R" },
            stages: #{ min: 1, max: 6, help: "running sums, and as many differences, N" },
            delay: #{ min: 1, max: 2, help: "kept values a difference reaches back over, M" },
            bits: #{ min: 2, max: 48, help: "bits of every register, its sign included" },
        },
        examples: #{
            // one bit too few: a constant comes out negative
            "too-narrow": #{ samples: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], down: 4, stages: 2, delay: 1, bits: 5 },
            // a tone at the new rate: every moving sum of it is zero
            "a-null": #{ samples: [5, 0, -5, 0, 5, 0, -5, 0, 5, 0, -5, 0, 5, 0, -5, 0], down: 4, stages: 1, delay: 1, bits: 8 },
        },
    }
}

fn run(input) {
    let down = input.down;
    let delay = input.delay;
    let stages = input.stages;
    if input.samples.len() == 0 {
        throw "there are no samples";
    }
    let size = 1 << input.bits;
    let half = size / 2;
    let largest = 0;
    for x in input.samples {
        if x >= half || x < -half {
            throw "a sample does not fit the register";
        }
        largest = max(largest, x.abs());
    }
    let gain = (down * delay) ** stages;
    if gain > 1 << 40 {
        throw "the gain is above 2^40";
    }
    // past this the product below would run over a whole number of 64 bits
    if largest > ((1 << 62) - 1) / gain {
        throw "the gain times the largest sample is not below 2^62";
    }
    let needed = 1;
    while (1 << (needed - 1)) <= largest * gain {
        needed += 1;
    }
    let sums = [];
    sums.pad(stages, 0);
    let kept = [];
    for s in 0..stages {
        let line = [];
        line.pad(delay, 0);
        kept.push(line);
    }
    let wraps = 0;
    let steps = [];
    for (x, n) in input.samples {
        let value = x;
        for s in 0..stages {
            value += sums[s];
            if value >= half {
                value -= size;
                wraps += 1;
            } else if value < -half {
                value += size;
                wraps += 1;
            }
            sums[s] = value;
        }
        if (n + 1) % down != 0 {
            continue;
        }
        let sum = value;
        for s in 0..stages {
            let before = kept[s].remove(0);
            kept[s].push(value);
            value -= before;
            if value >= half {
                value -= size;
                wraps += 1;
            } else if value < -half {
                value += size;
                wraps += 1;
            }
        }
        steps.push(#{ m: steps.len(), sum: sum, value: value });
    }
    #{
        gain: gain,
        needed: needed,
        fits: input.bits >= needed,
        wraps: wraps,
        steps: steps,
    }
}

// Apart from the running sums: the moving sums really taken, stage after stage at the full rate, and
// each output held against them, exactly where the register is wide enough and else to a multiple of it.
// The last running sum is held, to a multiple of the register, against the samples added up `stages` times.
fn check(input, output) {
    let length = input.down * input.delay;
    let size = 1 << input.bits;
    let row = input.samples;
    let largest = 0;
    for x in row {
        largest = max(largest, x.abs());
    }
    let gain = 1;
    for s in 0..input.stages {
        gain *= length;
        let next = [];
        for n in 0..row.len() {
            let sum = 0;
            for i in max(0, n - length + 1)..(n + 1) {
                sum += row[i];
            }
            next.push(sum);
        }
        row = next;
    }
    let total = input.samples;
    for s in 0..input.stages {
        let sum = 0;
        let next = [];
        for v in total {
            sum = (sum + v) % size;
            next.push(sum);
        }
        total = next;
    }
    if output.gain != gain || output.steps.len() != row.len() / input.down
        || output.fits != (input.bits >= output.needed) || output.wraps < 0
        || (1 << (output.needed - 1)) <= largest * gain
        || (output.needed > 1 && (1 << (output.needed - 2)) > largest * gain) {
        return false;
    }
    for (step, m) in output.steps {
        let at = (m + 1) * input.down - 1;
        let apart = step.value - row[at];
        if step.m != m || step.value >= size / 2 || step.value < -size / 2 || apart % size != 0
            || (output.fits && apart != 0) || step.sum >= size / 2 || step.sum < -size / 2
            || (step.sum - total[at]) % size != 0 {
            return false;
        }
    }
    true
}
