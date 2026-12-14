// The poisson-grid entries of the contract registries (ADR 0032): the independent judge of
// algorithms/poisson-grid/algorithm.rhai, a numerical package. The discrete problem is solved again
// by Gauss–Seidel sweeps (no conjugate gradients, no preconditioner), the residual is recomputed
// from the answer's own potential, and the two potentials are compared within the bound the
// operator's least eigenvalue gives, ‖φ − φ*‖ ≤ ‖ρ − Aφ‖ / λ_min; none of it calls the package's
// check(). Discovered by src/contract/modules.generated.mjs.
import { judgeWith } from './_judge.mjs';

const isInt = (v) => typeof v === 'number' && Number.isInteger(v);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const inRange = (v, lo, hi) => isNum(v) && v >= lo && v <= hi;

/** The grid of a request: n nodes a side, h², the held potentials (a later electrode wins), and ρ. */
export function grid(input) {
  const c = input.cells, n = c + 1, h2 = (1 / c) * (1 / c), held = new Map(), rho = new Float64Array(n * n);
  for (let k = 0; k < n; k++) for (const x of [k, (n - 1) * n + k, k * n, k * n + n - 1]) held.set(x, 0);
  for (const e of input.electrodes) for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) if (i >= e.i0 && i <= e.i1 && j >= e.j0 && j <= e.j1) held.set(j * n + i, e.v);
  for (const q of input.charges) rho[q.j * n + q.i] += q.q / h2;
  return { n, h2, held, rho };
}

/** ‖ρ − Aφ‖ and ‖b‖ over the free nodes, for a potential given as a flat array. */
export function residualNorms(g, phi) {
  const { n, h2, held, rho } = g;
  let res = 0, b = 0;
  for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
    const k = j * n + i;
    if (held.has(k)) continue;
    const s = (4 * phi[k] - phi[k - 1] - phi[k + 1] - phi[k - n] - phi[k + n]) / h2;
    const f = -((held.get(k - 1) ?? 0) + (held.get(k + 1) ?? 0) + (held.get(k - n) ?? 0) + (held.get(k + n) ?? 0)) / h2;
    res += (rho[k] - s) ** 2;
    b += (rho[k] - f) ** 2;
  }
  return { res: Math.sqrt(res), b: Math.sqrt(b) };
}

/** The least eigenvalue of the grounded five-point operator, 8 sin²(πh/2) / h²; held electrodes only raise it (interlacing). */
export const lambdaMin = (cells) => (8 * Math.sin(Math.PI / (2 * cells)) ** 2) * cells * cells;

/** The discrete problem solved by Gauss–Seidel sweeps from zero until the relative residual is 1e-13 or 40,000 sweeps. */
export function gaussSeidel(input) {
  const g = grid(input), { n, h2, held, rho } = g, phi = new Float64Array(n * n);
  for (const [k, v] of held) phi[k] = v;
  for (let sweep = 0; sweep < 40000; sweep++) {
    for (let k = n + 1; k < n * n - n - 1; k++) if (!held.has(k)) phi[k] = (rho[k] * h2 + phi[k - 1] + phi[k + 1] + phi[k - n] + phi[k + n]) / 4;
    if (sweep % 50 === 49) { const r = residualNorms(g, phi); if (r.res <= 1e-13 * (r.b || 1)) break; }
  }
  return phi;
}

/** The answer's potential as a flat array, or null when it is not an n × n grid of numbers. */
const flat = (out, n) => (Array.isArray(out.phi) && out.phi.length === n && out.phi.every((row) => Array.isArray(row) && row.length === n && row.every(isNum)) ? out.phi.flat() : null);

export const VALIDATORS = {
  'grid-and-solver-in-range': {
    title: 'cells is an integer 2..32, tol a number 1e-10..0.01 and max_iterations an integer 1..5000',
    check(input) {
      if (!isInt(input?.cells) || input.cells < 2 || input.cells > 32) return 'cells must be an integer from 2 to 32';
      if (!inRange(input.tol, 1e-10, 0.01)) return 'tol must be a number from 1e-10 to 0.01';
      return isInt(input.max_iterations) && input.max_iterations >= 1 && input.max_iterations <= 5000 ? null : 'max_iterations must be an integer from 1 to 5000';
    },
  },
  'charges-inside-the-box': {
    title: 'at most 16 charges, each at an interior node (i and j from 1 to cells − 1) with q within ±1e6',
    check(input) {
      const q = input?.charges;
      if (!Array.isArray(q) || q.length > 16) return 'charges must be a list of at most 16';
      return q.every((x) => isInt(x?.i) && isInt(x.j) && x.i >= 1 && x.j >= 1 && x.i <= input.cells - 1 && x.j <= input.cells - 1 && inRange(x.q, -1e6, 1e6)) ? null : 'every charge sits at an interior node with q within ±1e6';
    },
  },
  'electrodes-in-range': {
    title: 'at most 8 electrodes, each with integer corners i0, j0, i1, j1 and a potential v within ±1e6',
    check(input) {
      const e = input?.electrodes;
      if (!Array.isArray(e) || e.length > 8) return 'electrodes must be a list of at most 8';
      return e.every((x) => ['i0', 'j0', 'i1', 'j1'].every((k) => isInt(x?.[k])) && inRange(x.v, -1e6, 1e6)) ? null : 'every electrode has integer corners and v within ±1e6';
    },
  },
};

export const PROPERTIES = {
  'held-nodes-held': {
    title: 'phi is (cells + 1) × (cells + 1), the box\'s edge is at 0 and every electrode node at its potential',
    check(input, out) {
      const g = grid(input), phi = flat(out, g.n);
      if (!phi) return `phi is not a ${g.n} × ${g.n} grid of numbers`;
      const bad = [...g.held].find(([k, v]) => phi[k] !== v);
      return bad ? `node (${bad[0] % g.n}, ${Math.floor(bad[0] / g.n)}) is at ${phi[bad[0]]}, held at ${bad[1]}` : null;
    },
  },
  'residual-recomputes': {
    title: 'the relative residual ‖ρ − Aφ‖ / ‖b‖, recomputed from phi, is within tol (a hundredth of it and 1e-13 to spare) when converged',
    check(input, out) {
      const g = grid(input), phi = flat(out, g.n);
      if (!phi) return 'phi is not a grid of numbers';
      const r = residualNorms(g, phi), rel = r.res / (r.b || 1);
      if (out.converged !== (out.residual <= input.tol)) return `converged is ${out.converged} for residual ${out.residual} and tol ${input.tol}`;
      return !out.converged || rel <= input.tol * 1.01 + 1e-13 ? null : `the recomputed relative residual is ${rel}, above tol ${input.tol}`;
    },
  },
  'potential-matches-gauss-seidel': {
    title: 'phi is within (the claimed residual + Gauss–Seidel\'s) / λ_min of the Gauss–Seidel solution, the bound the operator\'s least eigenvalue gives',
    check(input, out) {
      const g = grid(input), phi = flat(out, g.n);
      if (!phi) return 'phi is not a grid of numbers';
      // the residual the answer claims (tol when converged, else its last residual), never the one phi has
      const ref = gaussSeidel(input), b = residualNorms(g, ref).b || 1, claimed = ((out.converged ? input.tol : out.residual) * 1.01 + 1e-13) * b;
      const bound = (claimed + residualNorms(g, ref).res) / lambdaMin(input.cells) + 1e-12;
      const dist = Math.sqrt(phi.reduce((s, v, k) => s + (v - ref[k]) ** 2, 0));
      return dist <= bound ? null : `phi is ${dist} from the Gauss–Seidel solution, more than the bound ${bound}`;
    },
  },
  'solve-counts-follow': {
    title: 'iterations is the number of residuals after the first, residual the last of them, and nodes and free count the grid',
    check(input, out) {
      const g = grid(input), r = out.residuals;
      if (!Array.isArray(r) || out.iterations !== r.length - 1 || out.residual !== r.at(-1)) return `iterations ${out.iterations} and residual ${out.residual} do not follow from ${r?.length} residuals`;
      if (!out.converged && out.iterations !== input.max_iterations) return `not converged after ${out.iterations} of ${input.max_iterations} iterations`;
      return out.nodes === g.n && out.free === g.n * g.n - g.held.size ? null : `nodes ${out.nodes} and free ${out.free}; the grid has ${g.n} a side and ${g.n * g.n - g.held.size} free`;
    },
  },
};

export const ORACLES = {
  'poisson-gauss-seidel': {
    title: 'the discrete problem solved again by Gauss–Seidel, the residual recomputed from phi, and the eigenvalue bound between them, written apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when every expected node potential agrees with the Gauss–Seidel solution within the case's tolerance, else why not. */
    caseError(c) {
      if (['grid-and-solver-in-range', 'charges-inside-the-box', 'electrodes-in-range'].some((v) => VALIDATORS[v].check(c?.input))) return 'the case input breaks a precondition';
      const ref = gaussSeidel(c.input), n = c.input.cells + 1, pts = c.expect?.phi_at;
      if (!Array.isArray(pts) || !pts.length || !isNum(c.expect.tolerance)) return 'the case expects no node potentials with a tolerance';
      const bad = pts.find((p) => !(Math.abs(ref[p.j * n + p.i] - p.value) <= c.expect.tolerance));
      return bad ? `expects ${bad.value} at (${bad.i}, ${bad.j}), Gauss–Seidel gives ${ref[bad.j * n + bad.i]}` : null;
    },
    matchesCase(c, out) {
      const bad = c.expect.phi_at.find((p) => !(Math.abs(out.phi?.[p.j]?.[p.i] - p.value) <= c.expect.tolerance));
      if (bad) return `phi at (${bad.i}, ${bad.j}) is ${out.phi?.[bad.j]?.[bad.i]}, expected ${bad.value} within ${c.expect.tolerance}`;
      return c.expect.iterations === undefined || out.iterations === c.expect.iterations ? null : `${out.iterations} iterations, expected ${c.expect.iterations}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, phi_at: c.expect.phi_at.map((p) => ({ ...p, value: p.value + 1 })) } }; },
  },
};

export const ADAPTERS = {
  'cg-residuals': {
    title: 'one relative residual per frame: before the first conjugate-gradient iteration, then after each',
    events: { step: { residual: 'number' } },
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((r, k) => {
        if (!isNum(r)) throw new Error(`trace step ${k + 1}: ${JSON.stringify(r)} is not a number`);
        return { step: k, residual: r };
      });
    },
  },
};
