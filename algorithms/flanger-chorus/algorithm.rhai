//! # Flanger and chorus
//!
//! A sound beside a copy of itself whose delay is never still.
//!
//! What was fed in is kept in a line. For every sample the line is read `late` samples back, a place that
//! moves in a triangle from `delay` to `delay + sweep` and back in every `period`; between two samples the
//! reading is their weighted mean. `mix` of the reading is added to the sample and goes out, and `feedback` of
//! it is added to the sample and fed in. With a delay of a few samples the sound and its copy cancel at evenly
//! spaced pitches that sweep up and down: a flanger. With a delay of some hundredths of a second the ear hears
//! a second voice, a little out of tune because the delay moves: a chorus. `steps` holds, for every sample,
//! the delay, the reading, what is fed in and the value that goes out; `longest` is the longest delay met.

fn example() {
    #{ samples: [8.0, 0.0, 0.0, 0.0, 8.0, 0.0, 0.0, 0.0], delay: 1.0, sweep: 2.0, period: 8, mix: 1.0, feedback: 0.0 }
}

fn meta() {
    #{
        entry: "flanger-chorus",
        params: #{
            samples: #{ max_items: 4096, help: "the sound, 1 to 4096 values within ±1e6" },
            delay: #{ min: 1.0, max: 1024.0, help: "the shortest delay in samples, 1 to 1024" },
            sweep: #{ min: 0.0, max: 1024.0, help: "how many samples longer the delay grows, 0 to 1024" },
            period: #{ min: 2, max: 1000000, help: "the samples of one way up and down, 2 to 1000000" },
            mix: #{ min: -1.0, max: 1.0, help: "how much of the copy is added to the sound, -1 to 1" },
            feedback: #{ min: -0.95, max: 0.95, help: "how much of the copy is fed in again, -0.95 to 0.95" },
        },
        examples: #{
            // the delay stands still: one echo
            still: #{ samples: [1.0, 2.0, 3.0, 4.0], delay: 2.0, sweep: 0.0, period: 4, mix: 0.5, feedback: 0.0 },
            // the copy is fed in again and turned round
            deep: #{ samples: [4.0, 0.0, 0.0, 0.0, 0.0], delay: 1.0, sweep: 1.0, period: 4, mix: -1.0, feedback: 0.5 },
        },
    }
}

fn run(input) {
    let period = input.period;
    let line = [];
    let steps = [];
    let longest = 0.0;
    for (x, n) in input.samples {
        let p = n % period;
        let up = if 2 * p <= period { p } else { period - p };
        let late = input.delay + input.sweep * (2.0 * up / period);
        let whole = late.floor().to_int();
        let part = late - whole;
        let near = if whole <= n { line[n - whole] } else { 0.0 };
        let far = if whole < n { line[n - whole - 1] } else { 0.0 };
        let copy = (1.0 - part) * near + part * far;
        let fed = x + input.feedback * copy;
        line.push(fed);
        longest = max(longest, late);
        steps.push(#{ n: n, late: late, copy: copy, fed: fed, value: x + input.mix * copy });
    }
    #{ steps: steps, longest: longest }
}

// Apart from the run: the delay may only step by the slope of the triangle and must turn where it turns, the
// reading is the point on the straight line between its two neighbours, and both sums must hold.
fn check(input, output) {
    if output.steps.len() != input.samples.len() {
        return false;
    }
    let slope = 2.0 * input.sweep / input.period;
    let longest = 0.0;
    let loud = 0.0;
    for (s, n) in output.steps {
        let x = input.samples[n].to_float();
        loud = max(loud, max(x.abs(), s.fed.abs()));
        longest = max(longest, s.late);
        let turned = n % input.period - input.period / 2.0;
        let want = input.delay + input.sweep - slope * turned.abs();
        let before = n - s.late.to_float();
        let left = before.floor().to_int();
        let a = if left >= 0 { output.steps[left].fed } else { 0.0 };
        let b = if left + 1 >= 0 && left + 1 < n { output.steps[left + 1].fed } else { 0.0 };
        let read = a + (b - a) * (before - left);
        if s.n != n || (s.late - want).abs() > 1e-9 * (1.0 + want) || (s.copy - read).abs() > 1e-7 * loud
            || (s.fed - x - input.feedback * s.copy).abs() > 1e-9 * loud
            || (s.value - x - input.mix * s.copy).abs() > 1e-9 * loud {
            return false;
        }
    }
    output.longest == longest
}
