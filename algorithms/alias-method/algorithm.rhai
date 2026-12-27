//! # Alias method
//!
//! A loaded die of any number of sides thrown in one step, by a table of columns that hold a pair of entries each.
//!
//! Every weight is scaled so that they average to 1. An entry below 1 is poor, the others are rich. While there
//! is a poor one, it gets a column to itself: it fills the part it has, and a rich entry fills the rest and
//! has that much less, by which it may become poor. In the end every column is full and holds at most a pair
//! of entries: its own, up to `keep`, and the `alias` above it. To draw, one number from 0 to 1 picks a column
//! by its whole part, once multiplied by the count of columns, and by what is left it decides between the
//! two. `steps` holds the columns in the order they were filled, and `drawn` an entry for each of `uniforms`.

fn example() {
    #{ weights: [1.0, 2.0, 3.0, 4.0], uniforms: [0.05, 0.2, 0.3, 0.55, 0.7, 0.95] }
}

fn meta() {
    #{
        entry: "alias-method",
        params: #{
            weights: #{ max_items: 1024, help: "the weight of every entry, 1 to 1024 numbers from 0 to 1e9, not all 0; they need not add up to 1" },
            uniforms: #{ max_items: 4096, help: "one number from 0 to just under 1 for each draw, at most 4096" },
        },
        examples: #{
            // equal weights: every column is its own
            fair: #{ weights: [1.0, 1.0, 1.0], uniforms: [0.0, 0.4, 0.8] },
            // an entry without weight is never drawn
            never: #{ weights: [0.0, 5.0], uniforms: [0.0, 0.25, 0.75] },
        },
    }
}

fn run(input) {
    let count = input.weights.len();
    let sum = 0.0;
    for w in input.weights {
        sum += w;
    }
    if sum <= 0.0 {
        throw "the weights add up to nothing";
    }
    let left = [];
    let keep = [];
    let alias = [];
    let poor = [];
    let rich = [];
    for (w, i) in input.weights {
        let scaled = w * count / sum;
        left.push(scaled);
        keep.push(1.0);
        alias.push(i);
        if scaled < 1.0 { poor.push(i); } else { rich.push(i); }
    }
    let steps = [];
    while poor.len() > 0 && rich.len() > 0 {
        let s = poor.pop();
        let l = rich[rich.len() - 1];
        keep[s] = left[s];
        alias[s] = l;
        left[l] -= 1.0 - left[s];
        steps.push(#{ column: s, keep: keep[s], alias: l, left: left[l] });
        if left[l] < 1.0 {
            rich.pop();
            poor.push(l);
        }
    }
    // what is left has 1 but for the rounding, and fills its own column
    for i in poor + rich {
        steps.push(#{ column: i, keep: 1.0, alias: i, left: 0.0 });
    }
    let drawn = [];
    for u in input.uniforms {
        let place = u.to_float() * count;
        let column = min(place.floor().to_int(), count - 1);
        drawn.push(if (place - column - keep[column]).sign() < 0 { column } else { alias[column] });
    }
    #{ keep: keep, alias: alias, steps: steps, drawn: drawn }
}

// Apart from the construction: the columns are turned back into what every entry has of the table, and that
// must be its weight; every draw is looked up again.
fn check(input, output) {
    let count = input.weights.len();
    if output.keep.len() != count || output.alias.len() != count || output.steps.len() != count
        || output.drawn.len() != input.uniforms.len() {
        return false;
    }
    let sum = 0.0;
    for w in input.weights {
        sum += w;
    }
    let mass = [];
    mass.pad(count, 0.0);
    // what every entry still has to give, as the steps go on
    let owns = input.weights.map(|w| w * count / sum);
    let seen = [];
    seen.pad(count, false);
    for step in output.steps {
        let i = step.column;
        if i < 0 || i >= count || seen[i] || step.alias < 0 || step.alias >= count
            || step.keep < 0.0 || step.keep > 1.0 || step.keep != output.keep[i] || step.alias != output.alias[i] {
            return false;
        }
        seen[i] = true;
        if step.alias != i {
            owns[step.alias] -= 1.0 - step.keep;
        }
        if (step.left - if step.alias != i { owns[step.alias] } else { 0.0 }).abs() > 1e-9 * count || step.left < -1e-9 * count {
            return false;
        }
        mass[i] += step.keep;
        mass[step.alias] += 1.0 - step.keep;
    }
    for (w, i) in input.weights {
        // an entry without weight is never drawn, not even once in a very long while
        if (mass[i] - w * count / sum).abs() > 1e-9 * count || (w.sign() == 0 && mass[i].sign() != 0) {
            return false;
        }
    }
    for (u, k) in input.uniforms {
        let place = u.to_float() * count;
        let i = min(place.floor().to_int(), count - 1);
        let want = if (place - i - output.keep[i]).sign() < 0 { i } else { output.alias[i] };
        if output.drawn[k] != want {
            return false;
        }
    }
    true
}
