//! # Allpass filter
//!
//! Every frequency passes as loud as it came, but not at the same time.
//!
//! A line of `delay` samples holds what was fed in. For every sample its end is taken; the sample and `gain`
//! times that end are fed in at the front, and what goes out is the end less `gain` times what was just fed.
//! The two uses of `gain` undo each other in every frequency's strength and leave only a shift in time that
//! depends on the frequency. A click comes out as a row of clicks that die away, with all the energy of the
//! one. `steps` holds, for every sample, the end of the line, what is fed in and the value that goes out;
//! `held` is the energy still under way in the line, the part that has come in and not yet gone out.

fn example() {
    #{ samples: [16.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0], gain: 0.5, delay: 2 }
}

fn meta() {
    #{
        entry: "allpass-filter",
        params: #{
            samples: #{ max_items: 4096, help: "the signal, 1 to 4096 values within ±1e6" },
            gain: #{ min: -0.999, max: 0.999, help: "how much of the line's end is fed back, -0.999 to 0.999; 0 is a plain delay" },
            delay: #{ min: 1, max: 1024, help: "the length of the line in samples, 1 to 1024" },
        },
        examples: #{
            // no feedback: the signal, two samples later
            delay_only: #{ samples: [1.0, 2.0, 3.0, 4.0], gain: 0.0, delay: 2 },
            // the shortest line, with the gain below zero
            first_order: #{ samples: [1.0, 1.0, 1.0, 1.0, 1.0], gain: -0.5, delay: 1 },
        },
    }
}

fn run(input) {
    let line = [];
    line.pad(input.delay, 0.0);
    let steps = [];
    for (x, n) in input.samples {
        let place = n % input.delay;
        let end = line[place];
        let fed = x + input.gain * end;
        line[place] = fed;
        steps.push(#{ n: n, end: end, fed: fed, value: end - input.gain * fed });
    }
    let held = 0.0;
    for v in line {
        held += v * v;
    }
    #{ steps: steps, held: (1.0 - input.gain * input.gain) * held }
}

// Apart from the run: no line is kept; every value obeys the recursion between what came in and what went out,
// and the energies of the two and of what is held balance.
fn check(input, output) {
    let count = input.samples.len();
    if output.steps.len() != count {
        return false;
    }
    let came = 0.0;
    let went = 0.0;
    for (s, n) in output.steps {
        let x = input.samples[n].to_float();
        came += x * x;
        went += s.value * s.value;
        let past = if n < input.delay { 0.0 } else { input.samples[n - input.delay] + input.gain * output.steps[n - input.delay].value };
        let end = if n < input.delay { 0.0 } else { output.steps[n - input.delay].fed };
        // what a number may be off by is a part of the numbers it is made of
        let size = 1e-12 * (x.abs() + end.abs());
        if s.n != n || (s.value + input.gain * x - past).abs() > size
            || s.end != end || (s.fed - x - input.gain * end).abs() > size {
            return false;
        }
    }
    // what the line holds is what was fed in last, one value for every place of it
    let kept = 0.0;
    for n in max(0, count - input.delay)..count {
        kept += output.steps[n].fed * output.steps[n].fed;
    }
    kept *= 1.0 - input.gain * input.gain;
    (output.held - kept).abs() <= 1e-12 * kept && (came - went - output.held).abs() <= 1e-9 * (came + output.held)
}
