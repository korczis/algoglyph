//! # The One Euro filter, step by step
//!
//! Smooth a recording of up to 8 channels with a low-pass whose cutoff rises with speed, and
//! show for every sample the speed, the cutoff and the weight that made the output.
//!
//! For a sample x a time dt after the last one, with y the last output: the speed (x − y)/dt goes
//! through a low-pass at `d_cutoff`; the cutoff is `min_cutoff` + `beta`·|speed|; the output moves
//! towards x by the weight α = 1/(1 + τ/dt), where τ = 1/(2π·cutoff) and dt is in seconds.
//!
//! The first sample passes through (a missing one reads as 0). A sample listed in `missing`, as
//! [channel, sample], and a sample whose time does not advance repeat the last output; a missing
//! sample still moves the clock. `channels[c][k]` is channel c at `t_ms[k]`, and `filtered` has
//! the same layout.
//!
//! The arithmetic is that of the capability algoglyph.filter.one-euro, in 64-bit floats
//! throughout: the kernel rounds values to 32-bit floats on the way in and out, takes 256
//! channels of 4096 samples, and takes a missing value as null.

fn example() {
    #{
        min_cutoff: 1.0,
        beta: 0.05,
        d_cutoff: 1.0,
        t_ms: [0.0, 20.0, 40.0, 60.0, 80.0, 80.0, 100.0, 120.0, 140.0, 160.0],
        channels: [
            [0.0, 1.5, -1.0, 0.5, 12.0, 50.0, 24.0, 36.0, 48.0, 48.5],
            [5.0, 4.0, 5.5, 4.5, 5.0, 5.0, 4.0, 6.0, 5.0, 4.5],
        ],
        missing: [[1, 3]],
    }
}

fn meta() {
    #{
        entry: "one-euro-filter",
        params: #{
            min_cutoff: #{ min: 0.000001, max: 1_000_000, unit: "Hz", help: "the cutoff at rest, in Hz: lower is steadier and later" },
            beta: #{ min: 0, max: 1_000_000, help: "how much the cutoff rises with speed, in Hz per (unit per second); 0 is a plain low-pass" },
            d_cutoff: #{ min: 0.000001, max: 1_000_000, unit: "Hz", help: "the cutoff of the speed's own low-pass, in Hz" },
            t_ms: #{ max_items: 512, help: "each sample's time in milliseconds, at most 1e15 either side of 0; a step forward is at least 0.0005 ms" },
            channels: #{ max_items: 8, help: "one list of values per channel, each as long as t_ms" },
            missing: #{ max_items: 4096, help: "the samples without a value, as [channel, sample] counted from 0; what stands there is not read" },
        },
        examples: #{
            // beta = 0: a plain first-order low-pass
            plain: #{
                min_cutoff: 1.0, beta: 0.0, d_cutoff: 1.0,
                t_ms: [0.0, 20.0, 40.0, 60.0], channels: [[0.0, 10.0, 10.0, 10.0]], missing: [],
            },
            // a position every 15 seconds or so, in metres east and north of a start: resting, then walking
            sparse_fixes: #{
                min_cutoff: 0.005, beta: 0.0001, d_cutoff: 0.05,
                t_ms: [0.0, 15000.0, 30200.0, 44900.0, 60000.0, 75100.0, 90000.0, 105300.0],
                channels: [
                    [0.0, 4.0, -3.0, 2.0, 21.0, 42.0, 60.0, 82.0],
                    [0.0, -5.0, 2.0, 1.0, 9.0, 22.0, 30.0, 41.0],
                ],
                missing: [[0, 5], [1, 5]],
            },
        },
    }
}

// Functions, because a Rhai function sees no global constant.
fn pi() { 3.141592653589793 }
fn max_value() { 340282346638528860000000000000000000000.0 }

// a < b, exactly. Rhai's own comparison calls two floats equal when they differ by less than
// 2.2e-16 (relative above 1), which would lose a channel of tiny values or a short step in time.
fn below(a, b) {
    (a - b).to_float().sign() < 0
}

// The weight a first-order low-pass of this cutoff (Hz) gives a sample dt seconds later.
fn weight(cutoff, dt) {
    let tau = 1.0 / (2.0 * pi() * cutoff);
    1.0 / (1.0 + tau / dt)
}

// The cutoff a filtered speed opens.
fn open_cutoff(min_cutoff, beta, speed) {
    min_cutoff + beta * speed.abs()
}

// Which samples are missing, as a table of booleans: gone[c][k].
fn missing_table(input) {
    let width = input.channels.len();
    let n = input.t_ms.len();
    let row = [];
    row.pad(n, false);
    let gone = [];
    gone.pad(width, row);
    for m in input.missing {
        if m.len() != 2 || m[0] < 0 || m[0] >= width || m[1] < 0 || m[1] >= n {
            throw `missing names ${m}, which is not a [channel, sample] of the recording`;
        }
        gone[m[0]][m[1]] = true;
    }
    gone
}

// What the schema cannot say: the lists agree in length, and times and values are in range.
fn refuse_bad_recording(input) {
    let n = input.t_ms.len();
    if n == 0 || input.channels.len() == 0 {
        throw "a recording needs at least one sample of one channel";
    }
    for ch in input.channels {
        if ch.len() != n {
            throw `a channel has ${ch.len()} values for ${n} times`;
        }
        for v in ch {
            if below(max_value(), v.to_float().abs()) {
                throw `the value ${v} does not fit a 32-bit float`;
            }
        }
    }
    let clock = input.t_ms[0].to_float();
    for at in input.t_ms {
        let t = at.to_float();
        if below(1000000000000000.0, t.abs()) {
            throw `the time ${t} ms lies beyond 1e15 ms`;
        }
        if below(clock, t) {
            if below(t - clock, 0.0005) {
                throw `time advances by ${t - clock} ms; at least 0.0005, or not at all`;
            }
            clock = t;
        }
    }
}

fn run(input) {
    refuse_bad_recording(input);
    let gone = missing_table(input);
    let min_cutoff = input.min_cutoff.to_float();
    let beta = input.beta.to_float();
    let d_cutoff = input.d_cutoff.to_float();
    let width = input.channels.len();
    let n = input.t_ms.len();

    // the state: one clock for all channels, and per channel the last output and the filtered speed
    let clock = input.t_ms[0].to_float();
    let y = [];
    y.pad(width, 0.0);
    let speed = [];
    speed.pad(width, 0.0);

    let filtered = [];
    filtered.pad(width, []);
    let steps = [];
    for k in 0..n {
        let dt = (input.t_ms[k].to_float() - clock) / 1000.0;
        let moved = below(0.0, dt);
        if moved {
            clock = input.t_ms[k].to_float();
        } else {
            dt = 0.0;
        }
        for c in 0..width {
            let x = input.channels[c][k].to_float();
            let alpha = 0.0;
            let action = "filter";
            if k == 0 {
                if gone[c][k] {
                    action = "start-missing";
                } else {
                    action = "start";
                    alpha = 1.0;
                    y[c] = x;
                }
            } else if !moved {
                action = "hold-clock";
            } else if gone[c][k] {
                action = "hold-missing";
            } else {
                let d = (x - y[c]) / dt;
                speed[c] += weight(d_cutoff, dt) * (d - speed[c]);
                alpha = weight(open_cutoff(min_cutoff, beta, speed[c]), dt);
                y[c] += alpha * (x - y[c]);
            }
            filtered[c].push(y[c]);
            steps.push(#{
                sample: k, channel: c, action: action, dt: dt, x: x, speed: speed[c],
                cutoff: open_cutoff(min_cutoff, beta, speed[c]), alpha: alpha, y: y[c],
            });
        }
    }
    #{ samples: n, filtered: filtered, steps: steps }
}

// Independent of the speed and the cutoff `run` found: each filtered output lies between the last
// output and the sample, and has covered at least the share of that distance which the weight at
// rest, 2πf·dt/(1 + 2πf·dt) with f = min_cutoff, gives (exactly that share when beta is 0). The
// first sample passes through; a missing sample and a clock that stands still repeat the output.
// algorithm.lean proves that the model of the filter satisfies this (check_holds, check_exact).
// `explained` judges the steps, which say how each output came about.
fn check(input, output) {
    let gone = missing_table(input);
    let n = input.t_ms.len();
    if output.samples != n || output.filtered.len() != input.channels.len() {
        return false;
    }
    for c in 0..input.channels.len() {
        let ch = input.channels[c];
        let out = output.filtered[c];
        if out.len() != n || (out[0] - if gone[c][0] { 0.0 } else { ch[0].to_float() }).sign() != 0 {
            return false;
        }
        let largest = 0.0;
        for v in ch {
            largest = if below(largest, v.to_float().abs()) { v.to_float().abs() } else { largest };
        }
        let slack = 0.000000000001 * largest;
        let clock = input.t_ms[0].to_float();
        for k in 1..n {
            let dt = (input.t_ms[k].to_float() - clock) / 1000.0;
            if below(0.0, dt) {
                clock = input.t_ms[k].to_float();
            }
            let covered = out[k] - out[k - 1];
            if !below(0.0, dt) || gone[c][k] {
                if covered.sign() != 0 {
                    return false;
                }
                continue;
            }
            let distance = ch[k].to_float() - out[k - 1];
            if below(distance, 0.0) {
                distance = -distance;
                covered = -covered;
            }
            let turns = 2.0 * pi() * input.min_cutoff.to_float() * dt;
            let at_rest = turns / (1.0 + turns) * distance;
            if below(covered, at_rest - slack) || below(distance + slack, covered) {
                return false;
            }
            if input.beta.to_float().sign() == 0 && below(at_rest + slack, covered) {
                return false;
            }
        }
    }
    explained(input, output, gone)
}

// Whether the steps account for the outputs: one for each channel of each sample, in that order,
// with what the recording says and the output returned. A filtered step obeys the equations with
// the divisions cleared: a low-pass of cutoff f that moves by the share w of a distance has
// w·(1 + 2πf·dt) = 2πf·dt. Any other step leaves the speed and has no weight, but for the first.
fn explained(input, output, gone) {
    let width = input.channels.len();
    let n = input.t_ms.len();
    if output.steps.len() != n * width {
        return false;
    }
    let turn = 2.0 * pi();
    let clock = input.t_ms[0].to_float();
    for k in 0..n {
        let now = input.t_ms[k].to_float();
        let dt = if below(clock, now) { (now - clock) / 1000.0 } else { 0.0 };
        clock = if below(clock, now) { now } else { clock };
        for c in 0..width {
            let s = output.steps[k * width + c];
            let x = input.channels[c][k].to_float();
            let action = if k == 0 { if gone[c][k] { "start-missing" } else { "start" } }
            else if dt.sign() == 0 { "hold-clock" } else if gone[c][k] { "hold-missing" } else { "filter" };
            let cutoff = input.min_cutoff + input.beta * s.speed.abs();
            if s.sample != k || s.channel != c || s.action != action || !near(s.dt, dt, dt) || !near(s.x, x, x)
                || !near(s.y, output.filtered[c][k], 0.0) || !near(s.cutoff, cutoff, cutoff) {
                return false;
            }
            let last = if k == 0 { 0.0 } else { output.steps[(k - 1) * width + c].speed };
            if action != "filter" {
                if !near(s.speed, last, 0.0) || !near(s.alpha, if action == "start" { 1.0 } else { 0.0 }, 0.0) {
                    return false;
                }
                continue;
            }
            let y = output.filtered[c][k - 1];
            let toward = (x - y) / dt;
            let f = turn * input.d_cutoff * dt;
            let g = turn * s.cutoff * dt;
            if !near((s.speed - last) * (1.0 + f), f * (toward - last), (1.0 + f) * (last.abs() + toward.abs()))
                || !near(s.alpha * (1.0 + g), g, g) || !near(s.y - y, s.alpha * (x - y), y.abs() + x.abs()) {
                return false;
            }
        }
    }
    true
}

// Whether two numbers differ by no more than rounding leaves of numbers of this size;
// the last term is for numbers so small that they have fewer digits.
fn near(a, b, size) {
    !below(0.000000000001 * size.abs() + 1e-300, (a - b).abs())
}
