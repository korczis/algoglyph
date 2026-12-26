//! # Poisson's equation on a grid by conjugate gradients
//!
//! The potential in a grounded square box with line charges and electrodes, as on the plate:
//! −∇²φ = ρ sampled at (cells + 1)² nodes with spacing h = 1/cells, the box's edge held at 0,
//! each electrode a rectangle of interior nodes held at its potential (a later electrode wins
//! where two overlap), and the free nodes solved
//! by conjugate gradients with a Jacobi preconditioner until the relative residual
//! ‖ρ − Aφ‖ / ‖b‖ is at most `tol`.
//!
//! A charge q at node (i, j) is a density q / h² there. (Aφ) at a node is the five-point
//! difference (4φ − the four neighbours) / h². `residuals` is the relative residual before the
//! first iteration and after each one, as the recurrence carries it; `iterations` counts them and
//! `converged` says whether the last one is within `tol`. `phi[j][i]` is the potential at node
//! (i, j). Only the four arithmetic operations and the square root are used, each rounded
//! correctly by IEEE 754, so the numbers are the same on every machine.

fn example() {
    #{
        cells: 8,
        charges: [#{ i: 3, j: 4, q: 1.5 }],
        electrodes: [#{ i0: 6, j0: 2, i1: 6, j1: 6, v: 0.25 }],
        tol: 0.0000000001,
        max_iterations: 500,
    }
}

fn meta() {
    #{
        entry: "poisson-grid",
        params: #{
            cells: #{ min: 2, max: 32, help: "grid cells across the box; the grid has cells + 1 nodes a side" },
            charges: #{ max_items: 16, help: "line charges at interior nodes: i and j from 1 to cells − 1, q within ±1e6" },
            electrodes: #{ max_items: 8, help: "rectangles of interior nodes, i0..i1 by j0..j1, held at potential v within ±1e6" },
            tol: #{ min: 0.0000000001, max: 0.01, help: "the relative residual the solve stops at" },
            max_iterations: #{ min: 1, max: 5000, help: "the most conjugate-gradient iterations run" },
        },
        examples: #{
            // one free node: the potential is q / 4 after one iteration
            single: #{ cells: 2, charges: [#{ i: 1, j: 1, q: 1.5 }], electrodes: [], tol: 0.0000000001, max_iterations: 10 },
            // a held plate beside a charge in the grounded box, like the plate's electrodes
            capacitor: #{ cells: 16, charges: [#{ i: 8, j: 8, q: 0.5 }], electrodes: [#{ i0: 3, j0: 3, i1: 5, j1: 13, v: 1.5 }], tol: 0.00000001, max_iterations: 1000 },
        },
    }
}

fn run(input) {
    let c = input.cells;
    let n = c + 1;
    let h = 1.0 / c.to_float();
    let h2 = h * h;
    let size = n * n;
    let phi = [];
    let rho = [];
    let fixed = [];
    phi.pad(size, 0.0);
    rho.pad(size, 0.0);
    fixed.pad(size, false);
    for k in 0..n {
        fixed[k] = true;
        fixed[(n - 1) * n + k] = true;
        fixed[k * n] = true;
        fixed[k * n + n - 1] = true;
    }
    for e in input.electrodes {
        if e.v.abs() > 1000000.0 {
            throw "an electrode's potential lies outside ±1e6";
        }
        for j in 1..(n - 1) {
            for i in 1..(n - 1) {
                if i >= e.i0 && i <= e.i1 && j >= e.j0 && j <= e.j1 {
                    let k = j * n + i;
                    fixed[k] = true;
                    phi[k] = e.v.to_float();
                }
            }
        }
    }
    for q in input.charges {
        if q.i < 1 || q.i > c - 1 || q.j < 1 || q.j > c - 1 {
            throw "a charge sits on the box's edge or outside it; i and j run from 1 to cells − 1";
        }
        if q.q.abs() > 1000000.0 {
            throw "a charge lies outside ±1e6";
        }
        rho[q.j * n + q.i] += q.q.to_float() / h2;
    }
    let free = [];
    for k in 0..size {
        if !fixed[k] {
            free.push(k);
        }
    }
    let diag = 4.0 / h2;
    let r = [];
    let z = [];
    let d = [];
    let w = [];
    r.pad(size, 0.0);
    z.pad(size, 0.0);
    d.pad(size, 0.0);
    w.pad(size, 0.0);
    let b2 = 0.0;
    for k in free {
        let p = phi[k];
        let ap = ((p - phi[k - 1]) + (p - phi[k + 1]) + (p - phi[k - n]) + (p - phi[k + n])) / h2;
        r[k] = rho[k] - ap;
        b2 += r[k] * r[k];
    }
    let norm = if b2 > 0.0 { b2.sqrt() } else { 1.0 };
    let rz = 0.0;
    for k in free {
        z[k] = r[k] / diag;
        d[k] = z[k];
        rz += r[k] * z[k];
    }
    let residual = b2.sqrt() / norm;
    let residuals = [residual];
    let iterations = 0;
    while iterations < input.max_iterations && residual > input.tol {
        let dq = 0.0;
        for k in free {
            let p = d[k];
            w[k] = ((p - d[k - 1]) + (p - d[k + 1]) + (p - d[k - n]) + (p - d[k + n])) / h2;
            dq += d[k] * w[k];
        }
        let alpha = rz / dq;
        let r2 = 0.0;
        let rz_next = 0.0;
        for k in free {
            phi[k] += alpha * d[k];
            r[k] -= alpha * w[k];
            z[k] = r[k] / diag;
            r2 += r[k] * r[k];
            rz_next += r[k] * z[k];
        }
        let beta = rz_next / rz;
        rz = rz_next;
        for k in free {
            d[k] = z[k] + beta * d[k];
        }
        iterations += 1;
        residual = r2.sqrt() / norm;
        residuals.push(residual);
    }
    let rows = [];
    for j in 0..n {
        let row = [];
        for i in 0..n {
            row.push(phi[j * n + i]);
        }
        rows.push(row);
    }
    #{
        nodes: n,
        free: free.len(),
        iterations: iterations,
        residual: residual,
        converged: residual <= input.tol,
        residuals: residuals,
        phi: rows,
    }
}

// Independent of the recurrence: the box's edge is at 0, every electrode node at its potential,
// and the residual recomputed from phi itself, ‖ρ − Aφ‖ over the free nodes, is within the
// tolerance (with a hundredth of it to spare for the rounding between the two). The nodes and
// the free ones are counted again, and the residual reported is the last of the list, which holds
// one for each iteration and one before them.
fn check(input, output) {
    let c = input.cells;
    let n = c + 1;
    let h2 = (1.0 / c.to_float()) * (1.0 / c.to_float());
    let p = output.phi;
    if output.nodes != n || output.iterations != output.residuals.len() - 1
        || output.residual != output.residuals[output.iterations] {
        return false;
    }
    for k in 0..n {
        if p[0][k] != 0.0 || p[n - 1][k] != 0.0 || p[k][0] != 0.0 || p[k][n - 1] != 0.0 {
            return false;
        }
    }
    // where electrodes overlap, the later one holds the node
    let held = [];
    let volts = [];
    held.pad(n * n, false);
    volts.pad(n * n, 0.0);
    for e in input.electrodes {
        for j in 1..(n - 1) {
            for i in 1..(n - 1) {
                if i >= e.i0 && i <= e.i1 && j >= e.j0 && j <= e.j1 {
                    held[j * n + i] = true;
                    volts[j * n + i] = e.v.to_float();
                }
            }
        }
    }
    for k in 0..(n * n) {
        if held[k] && p[k / n][k % n] != volts[k] {
            return false;
        }
    }
    let rho = [];
    rho.pad(n * n, 0.0);
    for q in input.charges {
        rho[q.j * n + q.i] += q.q.to_float() / h2;
    }
    // ‖b‖: the residual of the starting potential (free nodes at zero)
    let res = 0.0;
    let free = 0;
    let b = 0.0;
    for j in 1..(n - 1) {
        for i in 1..(n - 1) {
            if held[j * n + i] {
                continue;
            }
            free += 1;
            let s = (4.0 * p[j][i] - p[j][i - 1] - p[j][i + 1] - p[j - 1][i] - p[j + 1][i]) / h2;
            let f = (0.0 - (if held[j * n + i - 1] { p[j][i - 1] } else { 0.0 }) - (if held[j * n + i + 1] { p[j][i + 1] } else { 0.0 })
                    - (if held[(j - 1) * n + i] { p[j - 1][i] } else { 0.0 }) - (if held[(j + 1) * n + i] { p[j + 1][i] } else { 0.0 })) / h2;
            res += (rho[j * n + i] - s) * (rho[j * n + i] - s);
            b += (rho[j * n + i] - f) * (rho[j * n + i] - f);
        }
    }
    if output.free != free {
        return false;
    }
    let norm = if b > 0.0 { b.sqrt() } else { 1.0 };
    if !output.converged {
        return output.iterations == input.max_iterations;
    }
    res.sqrt() / norm <= input.tol * 1.01 + 1e-13
}
