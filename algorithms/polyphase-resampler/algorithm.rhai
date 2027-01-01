//! # Polyphase rational resampling
//!
//! A signal brought from one sample rate to another in the ratio `up`/`down`, by a filter split into
//! `up` phases, so that no zero is ever multiplied.
//!
//! In principle `up` − 1 zeros go after every sample, the filter runs over the lot, and every
//! `down`-th value is kept. All but one in `up` of those products are with a zero, and all but one in
//! `down` of the values are thrown away. Output m lies at place m·`down` of the fast rate: the place
//! divided by `up` is the newest sample it needs, and the remainder is the phase, the coefficient
//! of the `filter` to start at; from there every `up`-th coefficient meets one sample. `filter` is
//! given at the fast rate, and its cut-off must lie below half of the slower of the two rates.
//! `gains` holds the sum of every phase: where all are 1, a constant comes out as it went in.
//! `multiplications` counts the products formed and `stuffed` what the filter over all the zeros
//! would form. `steps` holds, for every output, its newest sample, its phase and its value.

fn example() {
    #{ samples: [0.0, 3.0, 6.0, 3.0, 0.0, -3.0, -6.0, -3.0], up: 3, down: 2, filter: [1.0, 2.0, 3.0, 2.0, 1.0] }
}

fn meta() {
    #{
        entry: "polyphase-resampler",
        params: #{
            samples: #{ max_items: 512, help: "the signal, 1 to 512 values within ±1e6" },
            up: #{ min: 1, max: 64, help: "how many times the rate goes up, L" },
            down: #{ min: 1, max: 64, help: "how many times it goes down after that, M" },
            filter: #{ max_items: 1024, help: "the low-pass filter at the fast rate, 1 to 1024 coefficients that add up to about up" },
        },
        examples: #{
            // 48 kHz from 80 kHz, what the narrowband receivers of waveglass do, with a short filter
            slower: #{ samples: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0], up: 3, down: 5, filter: [0.2, 0.4, 0.6, 0.6, 0.6, 0.4, 0.2] },
            // every sample twice: a filter of ones holds the last value
            hold: #{ samples: [5.0, -2.0, 7.0], up: 2, down: 1, filter: [1.0, 1.0] },
        },
    }
}

fn run(input) {
    let x = input.samples;
    let h = input.filter;
    let up = input.up;
    let down = input.down;
    if x.len() == 0 || h.len() == 0 {
        throw "the signal and the filter each need at least one value";
    }
    if (x.len() * up + down - 1) / down > 4096 {
        throw "more than 4096 values would come out";
    }
    let gains = [];
    for r in 0..up {
        let sum = 0.0;
        let j = r;
        while j < h.len() {
            sum += h[j];
            j += up;
        }
        gains.push(sum);
    }
    let multiplications = 0;
    let steps = [];
    let place = 0;
    while place < x.len() * up {
        let newest = place / up;
        let phase = place % up;
        let sum = 0.0;
        let j = phase;
        let k = newest;
        while j < h.len() && k >= 0 {
            sum += h[j].to_float() * x[k];
            multiplications += 1;
            j += up;
            k -= 1;
        }
        steps.push(#{ m: steps.len(), newest: newest, phase: phase, value: sum });
        place += down;
    }
    #{
        gains: gains,
        multiplications: multiplications,
        stuffed: x.len() * up * h.len(),
        steps: steps,
    }
}

// Apart from the phases: the zeros really written, and the whole filter laid over them at every kept
// place, from the oldest value to the newest.
fn check(input, output) {
    let up = input.up;
    let h = input.filter;
    let wide = [];
    for x in input.samples {
        wide.push(x.to_float());
        for z in 1..up {
            wide.push(0.0);
        }
    }
    let gains = [];
    gains.pad(up, 0.0);
    // what a sum may be off by is a part of its own terms, not of the largest there are
    let sizes = [];
    sizes.pad(up, 0.0);
    for (c, j) in h {
        gains[j % up] += c;
        sizes[j % up] += c.to_float().abs();
    }
    if output.steps.len() != (wide.len() + input.down - 1) / input.down
        || output.stuffed != wide.len() * h.len()
        || output.gains.len() != up {
        return false;
    }
    for r in 0..up {
        if (output.gains[r] - gains[r]).abs() > 1e-12 * sizes[r] {
            return false;
        }
    }
    let met = 0;
    for (step, m) in output.steps {
        let place = m * input.down;
        let sum = 0.0;
        let size = 0.0;
        for i in max(0, place - h.len() + 1)..(place + 1) {
            let term = h[place - i] * wide[i];
            sum += term;
            size += term.abs();
            if i % up == 0 {
                met += 1;
            }
        }
        if step.m != m || step.newest != place / up || step.phase != place % up
            || (step.value - sum).abs() > 1e-12 * size {
            return false;
        }
    }
    output.multiplications == met
}
