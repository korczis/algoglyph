//! # Metropolis–Hastings algorithm
//!
//! A walk that asks at every step whether to go or to stay, and so visits each place as often as it weighs.
//!
//! The states stand in a ring, each with its weight in `weights`; the weights need not add up to 1. A step takes
//! two of `uniforms`. The first proposes the neighbour: the right one if it is below `right`, else the left one.
//! Then the walk compares two flows: the weight here times the chance to propose this step, and the weight there
//! times the chance to propose the way back. If the flow back is the larger, the step is taken. If not, it is
//! taken with the ratio of the two as its `chance`, which the second number decides. A step not taken counts as
//! one more visit here. `steps` holds each proposal with its chance and whether it was taken, `visits` how often
//! the walk stood on every state after a step, and `moves` how many steps were taken.

fn example() {
    #{
        weights: [1.0, 2.0, 4.0, 1.0], right: 0.5, start: 0,
        uniforms: [0.25, 0.5, 0.25, 0.75, 0.25, 0.5, 0.75, 0.25, 0.75, 0.75, 0.25, 0.125],
    }
}

fn meta() {
    #{
        entry: "metropolis-hastings",
        params: #{
            weights: #{ max_items: 1024, help: "the weight of every state around the ring, 2 to 1024 numbers, each 0 or from 1e-6 to 1e6" },
            right: #{ min: 0.01, max: 0.99, help: "the chance to propose the right neighbour, 0.01 to 0.99; else it is the left one" },
            start: #{ min: 0, max: 1023, help: "the state the walk begins on, counted from 0; its weight is above 0" },
            uniforms: #{ max_items: 8192, help: "two numbers from 0 to just under 1 for each step, an even count of at most 8192" },
        },
        examples: #{
            // all states alike and both ways alike: every step is taken
            level: #{ weights: [1.0, 1.0, 1.0], right: 0.5, start: 1, uniforms: [0.25, 0.875, 0.75, 0.875] },
            // the walk is pushed to the right three times in four; the steps with the push are taken only one time in three
            pushed: #{ weights: [1.0, 1.0, 1.0], right: 0.75, start: 0, uniforms: [0.5, 0.25, 0.5, 0.5, 0.875, 0.875] },
        },
    }
}

fn run(input) {
    let count = input.weights.len();
    if input.start >= count || input.weights[input.start] <= 0 {
        throw "the walk must start on a state with a weight above 0";
    }
    let visits = [];
    visits.pad(count, 0);
    let steps = [];
    let moves = 0;
    let here = input.start;
    for k in 0..input.uniforms.len() / 2 {
        let rightward = input.uniforms[2 * k] < input.right;
        let there = if rightward { (here + 1) % count } else { (here + count - 1) % count };
        let forth = if rightward { input.right } else { 1.0 - input.right };
        let flow = input.weights[here] * forth;
        let back = input.weights[there] * if rightward { 1.0 - input.right } else { input.right };
        let chance = if back < flow { back / flow } else { 1.0 };
        let taken = (input.uniforms[2 * k + 1] - chance).sign() < 0;
        steps.push(#{ from: here, to: there, chance: chance, taken: taken });
        if taken {
            here = there;
            moves += 1;
        }
        visits[here] += 1;
    }
    #{ steps: steps, visits: visits, moves: moves }
}

// Apart from the run: nothing is divided. What a proposal lets through must be the smaller of the two flows, a
// step is taken where the second number is below the chance and never at a tie, and the visits are taken off again until none is left.
fn check(input, output) {
    let count = input.weights.len();
    if output.steps.len() * 2 != input.uniforms.len() || output.visits.len() != count {
        return false;
    }
    let left = output.visits;
    let here = input.start;
    let moves = 0;
    for (s, k) in output.steps {
        let ahead = input.uniforms[2 * k] < input.right;
        let apart = if ahead { s.to - s.from } else { s.from - s.to };
        if s.from != here || s.to < 0 || s.to >= count || (apart - 1) % count != 0 {
            return false;
        }
        let flow = input.weights[s.from] * if ahead { input.right } else { 1.0 - input.right };
        let back = input.weights[s.to] * if ahead { 1.0 - input.right } else { input.right };
        if (s.taken && back <= 0.0) || (s.chance * flow - min(flow, back)).abs() > 1e-15 * flow || s.taken != ((input.uniforms[2 * k + 1] - s.chance).sign() < 0) {
            return false;
        }
        if s.taken {
            here = s.to;
            moves += 1;
        }
        left[here] -= 1;
    }
    moves == output.moves && left.all(|v| v == 0)
}
