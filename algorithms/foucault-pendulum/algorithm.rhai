//! # Foucault's Rosette
//!
//! A small swing on the turning Earth, in the floor's own frame, by the classical fourth-order
//! Runge–Kutta method, with every state it computes in the answer.
//!
//! With x east, y north, ω₀ the swing's rate and Ωz the vertical part of the Earth's turning, the
//! bob obeys x″ = −ω₀²x + 2Ωz y′ and y″ = −ω₀²y − 2Ωz x′. `start` is [x, y, x′, y′], and each step
//! of length `h` takes four derivatives. `states` holds the start and the state after every step,
//! each with its time, its energy ½(x′² + y′²) + ½ω₀²(x² + y²) and its J = xy′ − yx′ + Ωz(x² + y²),
//! the two quantities the equations keep. `turning_points` names the states farther out than the
//! one before and the one after. Only sums, differences and products are used, and one division,
//! by 6, in an order that is written down, each rounded as IEEE 754 says, so every machine gets
//! the same digits.

fn example() {
    #{ start: [0.2, 0.0, 0.0, 0.0], omega0: 2.6, omega_z: 0.165, h: 0.1, steps: 40 }
}

fn meta() {
    #{
        entry: "foucault-pendulum",
        params: #{
            start: #{ max_items: 4, help: "the bob's place and velocity [x, y, x′, y′] on the floor, x and y at most 1 rope length, x′ and y′ at most 10 a second" },
            omega0: #{ min: 0.1, max: 10, help: "ω₀, the rate of the swing in these equations when Ωz is 0, in radians a second" },
            omega_z: #{ min: -10, max: 10, help: "Ωz = Ω·sin(latitude), the Earth's turning about the vertical there, in radians a second" },
            h: #{ min: 0.0001, max: 0.1, help: "the length of one step in seconds" },
            steps: #{ min: 1, max: 400, help: "how many steps are taken" },
        },
        examples: #{
            // no turning about the vertical: the swing stays on its line, and y stays 0
            equator: #{ start: [0.2, 0.0, 0.0, 0.0], omega0: 2.6, omega_z: 0.0, h: 0.1, steps: 30 },
            // pushed off sideways by just −Ωz·x: J is 0 and the bob passes through the middle
            through_the_middle: #{ start: [0.2, 0.0, 0.0, -0.033], omega0: 2.6, omega_z: 0.165, h: 0.05, steps: 60 },
        },
    }
}

// a < b, exactly. Rhai's own comparison calls two floats equal when they differ by less than
// 2.2e-16 of the larger one, and calls a float 0 when it is smaller than 2.2e-16.
fn below(a, b) {
    (a - b).sign() < 0
}

fn refuse_bad_start(start) {
    if start.len() != 4 {
        throw "start is [x, y, x′, y′], four numbers";
    }
    for i in 0..4 {
        let most = if i < 2 { 1.0 } else { 10.0 };
        if below(most, start[i].to_float().abs()) {
            throw `start[${i}] is ${start[i]}, beyond ${most}`;
        }
    }
}

// The time derivative of [x, y, x′, y′].
fn derivative(s, w0, wz) {
    [
        s[2],
        s[3],
        -w0 * w0 * s[0] + 2.0 * wz * s[3],
        -w0 * w0 * s[1] - 2.0 * wz * s[2],
    ]
}

// a + b·t, coordinate by coordinate.
fn moved(a, b, t) {
    [a[0] + b[0] * t, a[1] + b[1] * t, a[2] + b[2] * t, a[3] + b[3] * t]
}

// One step of the classical Runge–Kutta method.
fn rk4(s, h, w0, wz) {
    let k1 = derivative(s, w0, wz);
    let k2 = derivative(moved(s, k1, h / 2.0), w0, wz);
    let k3 = derivative(moved(s, k2, h / 2.0), w0, wz);
    let k4 = derivative(moved(s, k3, h), w0, wz);
    let next = [];
    for i in 0..4 {
        next.push(s[i] + h / 6.0 * (k1[i] + 2.0 * k2[i] + 2.0 * k3[i] + k4[i]));
    }
    next
}

fn square_distance(s) {
    s[0] * s[0] + s[1] * s[1]
}

fn row(k, h, s, w0, wz) {
    let r2 = square_distance(s);
    #{
        k: k, t: k.to_float() * h, x: s[0], y: s[1], vx: s[2], vy: s[3],
        energy: 0.5 * (s[2] * s[2] + s[3] * s[3]) + 0.5 * w0 * w0 * r2,
        j: s[0] * s[3] - s[1] * s[2] + wz * r2,
    }
}

fn run(input) {
    refuse_bad_start(input.start);
    let w0 = input.omega0.to_float();
    let wz = input.omega_z.to_float();
    let h = input.h.to_float();
    let s = [];
    for v in input.start {
        s.push(v.to_float());
    }
    let states = [row(0, h, s, w0, wz)];
    let turning_points = [];
    let r2 = square_distance(s);
    let rising = false;
    for k in 1..=input.steps {
        s = rk4(s, h, w0, wz);
        let next = square_distance(s);
        if rising && below(next, r2) {
            turning_points.push(k - 1);
        }
        rising = below(r2, next);
        r2 = next;
        states.push(row(k, h, s, w0, wz));
    }
    #{ derivatives: 4 * input.steps, turning_points: turning_points, states: states }
}

// Independent of the four stages: the equations are linear, s′ = As, and for them the method's step
// is the Taylor polynomial of degree 4, s + hA(s + hA/2(s + hA/3(s + hA/4 s))), taken here from the
// inside out. Each step is taken again from the state before it, and may miss by what rounding
// leaves of terms of this size, the same polynomial over absolute values (algorithm.lean proves the
// two forms equal in exact arithmetic).
fn check(input, output) {
    let w0 = input.omega0.to_float();
    let wz = input.omega_z.to_float();
    let h = input.h.to_float();
    let states = output.states;
    if states.len() != input.steps + 1 || output.derivatives != 4 * input.steps {
        return false;
    }
    let turns = [];
    for k in 0..states.len() {
        let now = states[k];
        let s = [now.x, now.y, now.vx, now.vy];
        let r2 = s[0] * s[0] + s[1] * s[1];
        let energy = (s[2] * s[2] + s[3] * s[3] + w0 * s[0] * (w0 * s[0]) + w0 * s[1] * (w0 * s[1])) / 2.0;
        // J as an angular momentum: the velocity seen from a frame that does not turn is v + Ωz ẑ × r
        let j = s[0] * (s[3] + wz * s[0]) - s[1] * (s[2] - wz * s[1]);
        let size = (s[0] * s[3]).abs() + (s[1] * s[2]).abs() + wz.abs() * r2;
        if now.k != k || !near(now.t, h * k, h * k) || !near(now.energy, energy, energy) || !near(now.j, j, size) {
            return false;
        }
        if k == 0 {
            for i in 0..4 {
                if (s[i] - input.start[i].to_float()).sign() != 0 {
                    return false;
                }
            }
            continue;
        }
        let last = states[k - 1];
        let from = [last.x, last.y, last.vx, last.vy];
        let want = taylor(from, h, w0, wz);
        let sizes = taylor_size(from, h, w0, wz);
        for i in 0..4 {
            if !near(s[i], want[i], sizes[i]) {
                return false;
            }
        }
        if k + 1 < states.len() {
            let next = states[k + 1];
            let before = last.x * last.x + last.y * last.y;
            if below(before, r2) && below(next.x * next.x + next.y * next.y, r2) {
                turns.push(k);
            }
        }
    }
    turns == output.turning_points
}

fn taylor(s, h, w0, wz) {
    let sum = s;
    for n in 0..4 {
        let part = h / (4 - n);
        sum = moved(s, [sum[2], sum[3], 2.0 * wz * sum[3] - w0 * (w0 * sum[0]), -2.0 * wz * sum[2] - w0 * (w0 * sum[1])], part);
    }
    sum
}

// The same polynomial with every term taken positive.
fn taylor_size(s, h, w0, wz) {
    let a = [s[0].abs(), s[1].abs(), s[2].abs(), s[3].abs()];
    let w = 2.0 * wz.abs();
    let sum = a;
    for n in 0..4 {
        let part = h / (4 - n);
        sum = moved(a, [sum[2], sum[3], w * sum[3] + w0 * w0 * sum[0], w * sum[2] + w0 * w0 * sum[1]], part);
    }
    sum
}

// Whether two numbers differ by no more than rounding leaves of numbers of this size: 1e-14 is 90
// roundings of 1.1e-16, and the two sides of a step do at most 19 and 18; the last term is for
// numbers too small to have all their digits.
fn near(a, b, size) {
    !below(0.00000000000001 * size + 1e-300, (a - b).abs())
}
