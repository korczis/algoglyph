//! # Comb filter
//!
//! A sound and its own echo: evenly spaced pitches grow and the ones between them vanish.
//!
//! A line of `delay` samples holds what was fed in. For every sample its end is taken. `back` of that end is
//! added to the sample and fed in at the front; `forward` of it is added to what goes out. With `forward`
//! alone there is one echo, and the pitches that fit half a turn too many into the line are cancelled. With
//! `back` alone the echo echoes, and the pitches that make whole turns ring. With `forward` the opposite of
//! `back` the two undo each other and the signal passes as it came. `steps` holds, for every sample, the end
//! of the line, what is fed in and the value that goes out; `peak` is the largest value in size.

fn example() {
    #{ samples: [16.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0], forward: 0.0, back: 0.5, delay: 2 }
}

fn meta() {
    #{
        entry: "comb-filter",
        params: #{
            samples: #{ max_items: 4096, help: "the signal, 1 to 4096 values within ±1e6" },
            forward: #{ min: -1.0, max: 1.0, help: "how much of the line's end is added to what goes out, -1 to 1" },
            back: #{ min: -0.999, max: 0.999, help: "how much of the line's end is fed in again, -0.999 to 0.999" },
            delay: #{ min: 1, max: 1024, help: "the length of the line in samples, 1 to 1024" },
        },
        examples: #{
            // one echo, turned round: a constant is cancelled once the echo is there
            notch: #{ samples: [1.0, 1.0, 1.0, 1.0, 1.0], forward: -1.0, back: 0.0, delay: 2 },
            // the two gains undo each other
            undone: #{ samples: [1.0, 2.0, 3.0, 4.0], forward: -0.5, back: 0.5, delay: 1 },
        },
    }
}

fn run(input) {
    let line = [];
    line.pad(input.delay, 0.0);
    let steps = [];
    let peak = 0.0;
    for (x, n) in input.samples {
        let place = n % input.delay;
        let end = line[place];
        let fed = x + input.back * end;
        line[place] = fed;
        let value = fed + input.forward * end;
        peak = max(peak, value.abs());
        steps.push(#{ n: n, end: end, fed: fed, value: value });
    }
    #{ steps: steps, peak: peak }
}

// Apart from the run: no line is kept; every value obeys the recursion between what came in and what went out.
fn check(input, output) {
    if output.steps.len() != input.samples.len() {
        return false;
    }
    let peak = 0.0;
    for (s, n) in output.steps {
        let x = input.samples[n].to_float();
        peak = max(peak, s.value.abs());
        let early = n < input.delay;
        let past = if early { 0.0 } else { input.forward * input.samples[n - input.delay] + input.back * output.steps[n - input.delay].value };
        let end = if early { 0.0 } else { output.steps[n - input.delay].fed };
        // what a number may be off by is a part of the numbers it is made of
        let size = 1e-12 * (x.abs() + (input.forward.to_float().abs() + input.back.to_float().abs()) * end.abs());
        if s.n != n || (s.value - x - past).abs() > size
            || s.end != end || (s.fed - x - input.back * end).abs() > size {
            return false;
        }
    }
    output.peak == peak
}
