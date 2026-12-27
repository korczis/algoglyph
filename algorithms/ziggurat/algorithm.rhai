//! # Ziggurat algorithm
//!
//! Normal or exponential numbers for the price of one product: the curve is covered by layers of one area.
//!
//! The falling half of the curve is cut into `layers` flat layers that all have the same area; the lowest one
//! also holds the endless tail. Its outer end `r` is found by halving: with the right one the last layer
//! closes just at the top of the curve. To draw, one number picks a layer (and the side, for the normal), a
//! second a place in it. If the place lies left of where the next layer ends, it is under the curve for
//! certain and is taken at once. If not, a third number picks a height, and the curve itself decides. In the
//! lowest layer the place lies in the tail, and is drawn there by logarithms. The numbers are taken from
//! `uniforms` one after another; a draw for which they do not suffice is dropped. `edges` holds the ends of
//! the layers from the foot to the top, `area` the area of each, `steps` every try and `drawn` what was taken.

fn example() {
    #{ shape: "normal", layers: 8, uniforms: [0.3, 0.5, 0.95, 0.2, 0.3, 0.95, 0.6, 0.9, 0.03, 0.99, 0.4, 0.3, 0.65, 0.1] }
}

fn meta() {
    #{
        entry: "ziggurat",
        params: #{
            shape: #{ options: ["normal", "exponential"], help: "the curve: normal, e^(-x²/2) on both sides, or exponential, e^(-x) from 0 on" },
            layers: #{ min: 4, max: 256, help: "how many layers of one area, 4 to 256" },
            uniforms: #{ max_items: 4096, help: "the even numbers the draws are made of, from 0 to just under 1, at most 4096; most draws take two" },
        },
        examples: #{
            exponential: #{ shape: "exponential", layers: 8, uniforms: [0.0, 0.99, 0.5, 0.4, 0.3, 0.9, 0.98, 0.5] },
            // the table alone
            table: #{ shape: "normal", layers: 128, uniforms: [] },
        },
    }
}

fn height(normal, x) {
    if normal { (-x * x / 2.0).exp() } else { (-x).exp() }
}

fn place_of(normal, y) {
    if normal { (-2.0 * y.ln()).sqrt() } else { -y.ln() }
}

// The area under the curve beyond r; for the normal by its continued fraction.
fn beyond(normal, r) {
    if !normal {
        return (-r).exp();
    }
    let below = r;
    for k in 0..60 {
        below = r + (60 - k) / below;
    }
    height(true, r) / below
}

// The layers for the outer end r. `over` says whether they reach above the top of the curve.
fn stack(normal, layers, r) {
    let area = r * height(normal, r) + beyond(normal, r);
    let edges = [area / height(normal, r), r];
    let top = height(normal, r);
    let x = r;
    for i in 2..layers {
        top += area / x;
        if top >= 1.0 {
            return #{ over: true };
        }
        x = place_of(normal, top);
        edges.push(x);
    }
    edges.push(0.0);
    #{ over: top + area / x > 1.0, area: area, edges: edges }
}

fn to_places(v) {
    (v * 1e12).round() / 1e12
}

fn run(input) {
    let normal = input.shape == "normal";
    let low = 1.0;
    let high = 12.0;
    for k in 0..52 {
        let middle = (low + high) / 2.0;
        if stack(normal, input.layers, middle).over { low = middle; } else { high = middle; }
    }
    let table = stack(normal, input.layers, high);
    // to twelve places: beyond them exp and ln differ from one machine to the next, and the answer must not
    let edges = table.edges.map(|e| to_places(e));
    let sides = if normal { 2 } else { 1 };
    let u = input.uniforms;
    let count = u.len();
    let steps = [];
    let drawn = [];
    let at = 0;
    while at + 2 <= count {
        let pick = min((u[at].to_float() * input.layers * sides).floor().to_int(), input.layers * sides - 1);
        let layer = pick / sides;
        let x = u[at + 1] * edges[layer];
        let used = 2;
        let how = "inside";
        if x >= edges[layer + 1] {
            if layer > 0 {
                if at + 3 > count { break; }
                let foot = height(normal, edges[layer]);
                let y = foot + u[at + 2] * (height(normal, edges[layer + 1]) - foot);
                used = 3;
                how = if y < height(normal, x) { "edge" } else { "missed" };
            } else {
                how = "tail";
                let found = false;
                while !found && at + used + sides <= count {
                    let a = -(1.0 - u[at + used]).ln();
                    if normal {
                        a /= edges[1];
                        found = -2.0 * (1.0 - u[at + used + 1]).ln() >= a * a;
                    } else {
                        found = true;
                    }
                    used += sides;
                    x = to_places(edges[1] + a);
                }
                if !found { break; }
            }
        }
        if pick % sides == 1 { x = -x; }
        steps.push(#{ layer: layer, x: x, how: how, used: used });
        if how != "missed" { drawn.push(x); }
        at += used;
    }
    #{ area: to_places(table.area), edges: edges, steps: steps, drawn: drawn }
}

// Apart from the search: every layer is measured, and every try is looked at again from what it says of
// itself; the numbers used must follow each other without a gap.
fn check(input, output) {
    let normal = input.shape == "normal";
    let e = output.edges;
    if e.len() != input.layers + 1 || e[input.layers] != 0.0 {
        return false;
    }
    let foot = height(normal, e[1]);
    if (e[0] * foot - output.area).abs() > 1e-9 || (e[1] * foot + beyond(normal, e[1]) - output.area).abs() > 1e-9 {
        return false;
    }
    for i in 1..input.layers {
        if e[i + 1] >= e[i] || (e[i] * (height(normal, e[i + 1]) - height(normal, e[i])) - output.area).abs() > 1e-9 {
            return false;
        }
    }
    let sides = if normal { 2 } else { 1 };
    let at = 0;
    let taken = 0;
    for s in output.steps {
        if s.layer < 0 || s.layer >= input.layers || s.used < 2 || at + s.used > input.uniforms.len() {
            return false;
        }
        let place = input.uniforms[at].to_float() * input.layers;
        let left = normal && ((place - s.layer) >= 0.5);
        let size = if left { -s.x } else { s.x };
        let across = input.uniforms[at + 1] * e[s.layer];
        let fits = switch s.how {
            "inside" => across < e[s.layer + 1] && s.used == 2,
            "edge" | "missed" => s.layer > 0 && across >= e[s.layer + 1] && s.used == 3
                && (height(normal, e[s.layer]) + input.uniforms[at + 2] * (height(normal, e[s.layer + 1]) - height(normal, e[s.layer])) < height(normal, across)) == (s.how == "edge"),
            "tail" => s.layer == 0 && across >= e[1] && size >= e[1] && (s.used - 2) % sides == 0,
            _ => false,
        };
        if !fits || place.floor().to_int() != s.layer || (s.how != "tail" && size != across) {
            return false;
        }
        if s.how != "missed" {
            if taken >= output.drawn.len() || output.drawn[taken] != s.x {
                return false;
            }
            taken += 1;
        }
        at += s.used;
    }
    taken == output.drawn.len()
}
