//! # Inverse transform sampling
//!
//! Even numbers turned into any distribution, by asking where so much of its mass lies to the left.
//!
//! The distribution is a row of bars between `edges`, each with a weight. The running sums of the weights say how
//! much mass lies before each edge; they rise from 0 to the whole. A number from 0 to 1 is taken as a share of
//! the whole. A search by halves finds the bar in which the running sum passes it, and the place in the bar is
//! where the rest of it is used up. Where there is much mass the sums rise steeply, so many numbers fall there;
//! a bar without weight is stepped over. `sums` holds the mass before every edge, and `steps`, for each of
//! `uniforms`, the number, its bar, how far `within` the bar it lies, and the value drawn.

fn example() {
    #{ edges: [0.0, 1.0, 2.0, 4.0], weights: [1.0, 5.0, 2.0], uniforms: [0.0625, 0.25, 0.5, 0.75, 0.875] }
}

fn meta() {
    #{
        entry: "inverse-transform-sampling",
        params: #{
            edges: #{ max_items: 1025, help: "the edges of the bars from left to right, 2 to 1025 numbers within ±1e6, each at least 0.001 above the one before" },
            weights: #{ max_items: 1024, help: "the weight of every bar, one fewer than the edges, from 0 to 1e9, not all 0; they need not add up to 1" },
            uniforms: #{ max_items: 4096, help: "one number from 0 to just under 1 for each value to draw, at most 4096" },
        },
        examples: #{
            // one bar: the numbers are stretched and nothing else
            even: #{ edges: [-1.0, 1.0], weights: [1.0], uniforms: [0.0, 0.25, 0.5, 0.75] },
            // nothing is drawn from the bar in the middle
            gap: #{ edges: [0.0, 1.0, 2.0, 3.0], weights: [1.0, 0.0, 1.0], uniforms: [0.25, 0.5, 0.75] },
        },
    }
}

fn run(input) {
    let sums = [0.0];
    let whole = 0.0;
    let last = 0;
    for (w, i) in input.weights {
        whole += w;
        sums.push(whole);
        if w.sign() > 0 { last = i; }
    }
    if whole.sign() <= 0 {
        throw "the weights add up to nothing";
    }
    let steps = [];
    for u in input.uniforms {
        let part = u * whole;
        // the first bar whose upper edge has more than `part` before it
        let low = 0;
        let high = last;
        while low < high {
            let middle = (low + high) / 2;
            // by the sign of the difference: compared at once, two close numbers would count as equal
            if (sums[middle + 1] - part).sign() > 0 { high = middle; } else { low = middle + 1; }
        }
        let within = min((part - sums[low]) / input.weights[low], 1.0);
        let value = input.edges[low] + within * (input.edges[low + 1] - input.edges[low]);
        steps.push(#{ u: u, bar: low, within: within, value: value });
    }
    #{ sums: sums, steps: steps }
}

// Apart from the search: the sums are held against the weights, and the mass to the left of every value must be
// the number the value came from.
fn check(input, output) {
    let count = input.weights.len();
    if output.sums.len() != count + 1 || output.steps.len() != input.uniforms.len() || output.sums[0] != 0.0 {
        return false;
    }
    let whole = output.sums[count];
    let slack = 1e-9 * whole;
    for (w, i) in input.weights {
        if (output.sums[i + 1] - output.sums[i] - w).abs() > slack {
            return false;
        }
    }
    for (step, k) in output.steps {
        let i = step.bar;
        if step.u != input.uniforms[k] || i < 0 || i >= count || input.weights[i].sign() <= 0
            || step.value < input.edges[i] || step.value > input.edges[i + 1]
            || (step.value - input.edges[i] - step.within * (input.edges[i + 1] - input.edges[i])).abs() > 1e-9 * (1.0 + step.value.abs()) {
            return false;
        }
        // where a gap follows, the number belongs to the bar after it
        let part = step.u * whole;
        let later = false;
        for j in i + 1..count {
            later = later || input.weights[j].sign() > 0;
        }
        if (part - output.sums[i]).sign() < 0 || (later && (output.sums[i + 1] - part).sign() <= 0) {
            return false;
        }
        let left = output.sums[i] + input.weights[i] * step.within;
        if (left - step.u * whole).abs() > slack {
            return false;
        }
    }
    true
}
