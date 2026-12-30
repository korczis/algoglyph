//! # Rejection sampling
//!
//! Darts thrown evenly at a box, and only those under the curve are kept: their places follow the curve.
//!
//! The curve runs in straight pieces through `heights`, evenly apart from `low` to `high`, and the box over it is
//! `bound` high. Each try takes two of `uniforms`. The first gives a place `x`, the second a height `y` in the
//! box. If `y` is below the curve at that place, the place is drawn, else the try is thrown away. High parts
//! of the curve keep many of their tries and low parts few, in just the wanted measure. The curve need not have
//! an area of 1. `steps` holds every try with the height of the curve there, `drawn` the places kept, and
//! `chance` the share of the box under the curve, which is the chance of a try to be kept.

fn example() {
    #{
        heights: [0.0, 2.0, 1.0], bound: 2.0, low: 0.0, high: 4.0,
        uniforms: [0.25, 0.25, 0.125, 0.75, 0.5, 0.875, 0.75, 0.5, 0.875, 0.875],
    }
}

fn meta() {
    #{
        entry: "rejection-sampling",
        params: #{
            heights: #{ max_items: 1024, help: "the heights of the curve, evenly apart from low to high, 2 to 1024 numbers from 0 to 1e6, not all 0" },
            bound: #{ help: "the height of the box, no less than any of the heights, at most 1e7" },
            low: #{ help: "where the curve begins, within ±1e6" },
            high: #{ help: "where it ends, above low and within ±1e6" },
            uniforms: #{ max_items: 8192, help: "two numbers from 0 to just under 1 for each try, an even count of at most 8192" },
        },
        examples: #{
            // a flat curve as high as the box: nothing is thrown away
            all_kept: #{ heights: [1.0, 1.0], bound: 1.0, low: 0.0, high: 1.0, uniforms: [0.25, 0.5, 0.75, 0.875] },
            // a box four times too high keeps the same places less often
            loose: #{ heights: [1.0, 1.0], bound: 4.0, low: 0.0, high: 1.0, uniforms: [0.25, 0.125, 0.5, 0.5, 0.75, 0.875] },
        },
    }
}

fn curve(heights, share) {
    let z = share * (heights.len() - 1);
    let i = min(z.floor().to_int(), heights.len() - 2);
    heights[i] + (z - i) * (heights[i + 1] - heights[i])
}

fn run(input) {
    let last = input.heights.len() - 1;
    let area = 0.0;
    for (h, i) in input.heights {
        if (h - input.bound).sign() > 0 {
            throw "the curve rises above the bound";
        }
        area += if i == 0 || i == last { h / 2.0 } else { h };
    }
    if area.sign() <= 0 {
        throw "there is nothing under the curve";
    }
    let steps = [];
    let drawn = [];
    for k in 0..input.uniforms.len() / 2 {
        let share = input.uniforms[2 * k].to_float();
        let x = input.low + share * (input.high - input.low);
        let y = input.uniforms[2 * k + 1] * input.bound;
        let top = curve(input.heights, share);
        let kept = (y - top).sign() < 0;
        steps.push(#{ x: x, y: y, top: top, kept: kept });
        if kept { drawn.push(x); }
    }
    #{ steps: steps, drawn: drawn, chance: area / (last * input.bound) }
}

// Apart from the run: every try is placed in the box again, its height is held against the straight piece over it
// by the turn from the piece's left end, and what is drawn is what was kept, in order.
fn check(input, output) {
    let count = input.heights.len();
    if output.steps.len() * 2 != input.uniforms.len() {
        return false;
    }
    let area = 0.0;
    for i in 1..count {
        area += (input.heights[i - 1] + input.heights[i]) / 2.0;
    }
    if (output.chance * input.bound * (count - 1) - area).abs() > 1e-9 * area {
        return false;
    }
    let next = 0;
    let wide = input.high - input.low;
    for (step, k) in output.steps {
        let share = input.uniforms[2 * k].to_float();
        if (step.x - (input.low + share * wide)).abs() > 1e-14 * (input.low.abs() + input.high.abs())
            || (step.y - input.uniforms[2 * k + 1] * input.bound).abs() > 1e-14 * input.bound {
            return false;
        }
        let i = min((share * (count - 1)).floor().to_int(), count - 2);
        let along = share * (count - 1) - i;
        let turn = (input.heights[i + 1] - input.heights[i]) * along - (step.y - input.heights[i]);
        // a try on the curve itself is not under it
        if ((step.top - step.y).sign() > 0) != step.kept || (step.top - step.y - turn).abs() > 1e-14 * input.bound {
            return false;
        }
        if step.kept {
            if next >= output.drawn.len() || (output.drawn[next] - step.x).sign() != 0 {
                return false;
            }
            next += 1;
        }
    }
    next == output.drawn.len()
}
