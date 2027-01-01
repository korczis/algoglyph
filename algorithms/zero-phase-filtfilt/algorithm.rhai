//! # Forward-backward zero-phase filtering
//!
//! A recording filtered once from its start and once from its end, so that nothing in it comes late.
//!
//! Every filter that runs in time delays what it lets through, some pitches more than others. A recording can
//! be filtered twice: the second pass takes the result of the first from its last sample to its first, and
//! delays it the other way by as much. What is left is the strength alone, squared. The filter is a row of
//! `sections` of five numbers, b0, b1, b2, a1 and a2: y = b0 x + b1 x' + b2 x'' - a1 y' - a2 y''. The way back
//! goes through each section turned over: what was summed is spread, what was spread is summed. A recording
//! does not start from silence. With `settled` the first value is taken off, and what the filter makes of a
//! constant of that size is given back: as if the first value had been there for ever. The same is done with
//! the last value before the way back. `steps` holds both passes; `energy` is that of the first.

fn example() {
    #{ samples: [0.0, 0.0, 0.0, 8.0, 0.0, 0.0, 0.0], sections: [[0.5, 0.0, 0.0, -0.5, 0.0]], settled: true }
}

fn meta() {
    #{
        entry: "zero-phase-filtfilt",
        params: #{
            samples: #{ max_items: 4096, help: "the recording, 1 to 4096 values within ±1e6" },
            sections: #{ max_items: 8, help: "1 to 8 sections of five numbers, b0, b1, b2, a1, a2; each must settle" },
            settled: #{ help: "whether the first and the last value count as having been there for ever" },
        },
        examples: #{
            // a constant passes whole, up to its very ends
            constant: #{ samples: [3.0, 3.0, 3.0, 3.0], sections: [[0.5, 0.0, 0.0, -0.5, 0.0]], settled: true },
            // the same from silence: both ends sag
            from_silence: #{ samples: [3.0, 3.0, 3.0, 3.0], sections: [[0.5, 0.0, 0.0, -0.5, 0.0]], settled: false },
        },
    }
}

// What the whole row makes of a constant of one.
fn gain_of(sections) {
    let gain = 1.0;
    for s in sections {
        gain *= (s[0].to_float() + s[1] + s[2]) / (1.0 + s[3] + s[4]);
    }
    gain
}

fn run(input) {
    let count = input.samples.len();
    if count == 0 {
        throw "there are no samples";
    }
    for s in input.sections {
        if s.len() != 5 {
            throw "a section has five numbers: b0, b1, b2, a1 and a2";
        }
        if s[4].to_float().abs() >= 1.0 || s[3].to_float().abs() >= 1.0 + s[4] {
            throw "a section does not settle";
        }
    }
    let gain = gain_of(input.sections);
    let line = input.samples.map(|v| v.to_float());
    // there: every section remembers what it has fed itself
    let base = if input.settled { line[0] } else { 0.0 };
    for n in 0..count {
        line[n] -= base;
    }
    for s in input.sections {
        let one = 0.0;
        let two = 0.0;
        for n in 0..count {
            let fed = line[n] - s[3] * one - s[4] * two;
            line[n] = s[0] * fed + s[1] * one + s[2] * two;
            two = one;
            one = fed;
        }
    }
    let forward = [];
    let energy = 0.0;
    for n in 0..count {
        let v = line[n] + gain * base;
        forward.push(v);
        energy += v * v;
    }
    // back: the last section first, the last sample first, and the memory holds what is still to be given out
    let base = if input.settled { forward[count - 1] } else { 0.0 };
    for n in 0..count {
        line[n] = forward[n] - base;
    }
    for i in 0..input.sections.len() {
        let s = input.sections[input.sections.len() - 1 - i];
        let one = 0.0;
        let two = 0.0;
        for m in 0..count {
            let n = count - 1 - m;
            let y = line[n];
            let z = s[0] * y + one;
            one = s[1] * y - s[3] * z + two;
            two = s[2] * y - s[4] * z;
            line[n] = z;
        }
    }
    let steps = [];
    for n in 0..count {
        steps.push(#{ n: n, forward: forward[n], value: line[n] + gain * base });
    }
    #{ steps: steps, energy: energy }
}

// Apart from the run: each pass once more in the plain form, with the last two inputs and outputs remembered
// and no value taken off; a settled start writes its constant into that memory. From silence the recording
// against its filtered self must moreover be the energy of the first pass. How far rounding may put a value off is
// worked out: what each section adds up, times the most that a slip there can come to at the end of the row within
// 256 samples.
fn check(input, output) {
    let count = input.samples.len();
    if output.steps.len() != count {
        return false;
    }
    let energy = 0.0;
    let against = 0.0;
    let heard = 0.0;
    for (s, n) in output.steps {
        if s.n != n {
            return false;
        }
        energy += s.forward * s.forward;
        against += input.samples[n] * s.value;
        heard += input.samples[n].to_float().abs();
    }
    let reach = min(count, 256);
    let rest = [1.0];
    rest.pad(reach, 0.0);
    let each = [];
    for i in 0..input.sections.len() {
        let s = input.sections[input.sections.len() - 1 - i];
        let one = 0.0;
        let two = 0.0;
        let sum = 0.0;
        for n in 0..reach {
            let slip = rest[n] - s[3] * one - s[4] * two;
            rest[n] = s[0] * slip + s[1] * one + s[2] * two;
            two = one;
            one = slip;
            sum += slip.abs();
        }
        each.insert(0, sum);
    }
    let slack = 0.0;
    for pass in 0..2 {
        let line = if pass == 0 { input.samples.map(|v| v.to_float()) } else { output.steps.map(|s| s.forward) };
        if pass == 1 {
            line.reverse();
        }
        slack = 0.0;
        let into = 0.0;
        for v in line {
            into = max(into, v.abs());
        }
        for (s, k) in input.sections {
            let was = if input.settled { line[0] } else { 0.0 };
            let gave = was * (s[0].to_float() + s[1] + s[2]) / (1.0 + s[3] + s[4]);
            let x = [was, was];
            let y = [gave, gave];
            let from = gave.abs();
            for n in 0..count {
                let v = s[0] * line[n] + s[1] * x[0] + s[2] * x[1] - s[3] * y[0] - s[4] * y[1];
                from = max(from, v.abs());
                x = [line[n], x[0]];
                y = [v, y[0]];
                line[n] = v;
            }
            let taken = s[0].to_float().abs() + s[1].to_float().abs() + s[2].to_float().abs();
            slack += 1e-12 * each[k] * (taken * into + (1.0 + s[3].to_float().abs() + s[4].to_float().abs()) * from);
            into = from;
        }
        if pass == 1 {
            line.reverse();
        }
        for (s, n) in output.steps {
            let said = if pass == 0 { s.forward } else { s.value };
            if (said - line[n]).abs() > slack {
                return false;
            }
        }
    }
    (output.energy - energy).abs() <= 1e-9 * energy
        && (input.settled || (against - energy).abs() <= 1e-9 * energy + 2.0 * slack * heard)
}
