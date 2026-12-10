// The certified labs' model (ADR 0027): the state a link carries, one evaluation of a lab (the
// tool's answer, its certificate, the lie a Lie toggle forges) and what each certificate shows.
// Pure: no DOM; the page (./mount.ts), the evidence run and the tests share it. The checkers are
// CERTIFIED's (scripts/lib/mcp-certificates.mjs); nothing here judges an answer by itself.
import {
  BOUNDS, boundPoints, MEASURES as MEASURES_REF, forge, presetRequest, reasonOf, traceDijkstra, traceState,
  type Evidence, type Kind, type Lab, type LabPreset,
} from '../../../scripts/lib/certified-labs.mjs';
import { bellmanFord, CERTIFIED, vertices } from '../../../scripts/lib/mcp-certificates-core.mjs';
import type { Chart } from '../../core/plate';
import type { GraphView } from '../../core/charts';

import { PARAMS, type LabsData } from './links';

export type { Evidence, Kind, Lab, LabPreset, LabsData };

/** The part of a lab a link carries. */
export interface LabState { lab: string; preset: string; seed: number | null; lie: boolean; step: number; max: boolean }

/** The state a query names, every part defaulted and every unknown id refused to its default. */
export function parseState(query: string, labs: readonly Lab[]): LabState | null {
  const q = new URLSearchParams(query.replace(/^\?/, ''));
  const lab = labs.find((l) => l.id === q.get(PARAMS.lab));
  if (!lab) return null;
  const preset = lab.presets.find((p) => p.id === q.get(PARAMS.preset)) ?? lab.presets[0];
  const seed = Number(q.get(PARAMS.seed));
  const step = Number(q.get(PARAMS.step));
  return {
    lab: lab.id, preset: preset.id,
    seed: preset.seed !== undefined && Number.isInteger(seed) && seed >= 1 && seed <= 1e9 && q.has(PARAMS.seed) ? seed : null,
    lie: q.get(PARAMS.lie) === '1',
    step: q.has(PARAMS.step) && Number.isInteger(step) && step >= 0 ? step : -1,
    max: q.get(PARAMS.max) === '1',
  };
}

/** The query that names a state; the defaults are left out, so the first lab is `cert=<id>` alone. */
export function stateQuery(s: LabState, labs: readonly Lab[]): string {
  const lab = labs.find((l) => l.id === s.lab);
  const q = new URLSearchParams({ [PARAMS.lab]: s.lab });
  if (lab && s.preset !== lab.presets[0].id) q.set(PARAMS.preset, s.preset);
  if (s.seed !== null) q.set(PARAMS.seed, String(s.seed));
  if (s.lie) q.set(PARAMS.lie, '1');
  if (s.step >= 0) q.set(PARAMS.step, String(s.step));
  if (s.max) q.set(PARAMS.max, '1');
  return q.toString();
}

/** A call of a tool: the kernel's own text, and whether it refused. */
export type Call = (tool: string, args: unknown) => Promise<{ text: string; isError: boolean }>;

export interface Evaluation {
  lab: Lab;
  preset: LabPreset;
  request: unknown;
  /** The kernel's text as it answered (a refusal's JSON when it refused). */
  text: string;
  /** The kernel refused the request: its reason, and no answer to certify. */
  refusal: string | null;
  /** The answer the page judges: the kernel's, or the forged one when the Lie toggle is on. */
  answer: any;
  /** The text the wire shows for the response (the forged answer's when lying). */
  shownText: string;
  forged: { name: string } | null;
  verdict: { ok: boolean; reasons: string[]; bezout?: [bigint, bigint] } | null;
}

/** One evaluation: call the tool, judge the answer by its certificate, forge a lie when asked. */
export async function evaluate(lab: Lab, s: LabState, call: Call): Promise<Evaluation> {
  const preset = lab.presets.find((p) => p.id === s.preset) ?? lab.presets[0];
  const request = presetRequest(lab, preset, s.seed ?? preset.seed);
  const r = await call(lab.tool, request);
  const base = { lab, preset, request, text: r.text };
  if (r.isError) return { ...base, refusal: reasonOf(r.text), answer: null, shownText: r.text, forged: null, verdict: null };
  const real = JSON.parse(r.text);
  const lie = s.lie ? forge(lab, request, real) : null;
  const answer = lie ? lie.answer : real;
  return {
    ...base, refusal: null, answer, forged: lie ? { name: lie.name } : null,
    shownText: lie ? JSON.stringify(answer) : r.text,
    verdict: CERTIFIED[lab.tool].certify(request, answer),
  };
}

/** A table the certificate shows: one row per thing it checks. */
export interface CertTable { caption: string; head: string[]; rows: { cells: string[]; state: 'ok' | 'bad' | 'tight' }[]; more: number }
/** What a lab draws for its certificate. */
export interface CertView {
  facts: [string, string][];
  tables: CertTable[];
  graph: GraphView | null;
  /** Dijkstra's trace: how many events there are (the stepper's range), else 0. */
  events: number;
  /** The event the stepper shows, as text. */
  event: string;
}

const ROWS = 40;
const num = (v: number) => (v === Infinity ? '∞' : String(v));
const clip = <T,>(xs: T[]): [T[], number] => [xs.slice(0, ROWS), Math.max(0, xs.length - ROWS)];
const ring = (ids: string[]) => ids.map((id, i) => ({ id, x: 100 * Math.cos((2 * Math.PI * i) / Math.max(1, ids.length) - Math.PI / 2), y: 100 * Math.sin((2 * Math.PI * i) / Math.max(1, ids.length) - Math.PI / 2) }));

const VIEWS: Record<Kind, (e: Evaluation, step: number) => CertView> = {
  // potentials d, the slack of every edge, the path against the bound; the trace the kernel's strategy takes
  'lp-dual': (e, step) => {
    const req = e.request as { input: { graph: { edges: { from: string; to: string; cost: number }[] } }; params: { start: string; target: string } };
    const edges = req.input.graph.edges, { start, target } = req.params;
    const d = bellmanFord(edges, start), a = e.answer;
    const onPath = new Set<string>();
    for (let i = 0; a && i + 1 < (a.path?.length ?? 0); i++) onPath.add(`${a.path[i]}→${a.path[i + 1]}`);
    const [shown, more] = clip(edges.map((x) => {
      const slack = d.get(x.from)! === Infinity ? Infinity : d.get(x.from)! + x.cost - d.get(x.to)!;
      return { cells: [`${x.from} → ${x.to}`, num(x.cost), num(d.get(x.from)!), num(d.get(x.to)!), num(slack)],
        state: (slack < 0 ? 'bad' : onPath.has(`${x.from}→${x.to}`) && slack === 0 ? 'tight' : 'ok') as 'ok' | 'bad' | 'tight' };
    }));
    const trace = e.refusal ? null : traceDijkstra(req);
    const at = trace ? traceState(trace.events, step) : null;
    const ev = trace && at ? trace.events[at.k] : null;
    const vs = vertices(edges);
    return {
      facts: [['start → target', `${start} → ${target}`], ['lower bound d(target)', num(d.get(target)!)],
        ['claimed cost', a ? (a.cost === null ? 'no path' : String(a.cost)) : ''], ['status', a?.status ?? '']],
      tables: [{ caption: 'Potentials: every edge needs d(u) + w − d(v) ≥ 0; tight edges on the path are 0', head: ['edge', 'w', 'd(u)', 'd(v)', 'slack'], rows: shown, more }],
      graph: {
        title: 'Graph and Dijkstra trace',
        nodes: ring(vs).map((n) => ({ ...n, state: !at ? 'idle' : n.id === at.current ? 'current' : at.settled.has(n.id) ? 'settled' : at.frontier.has(n.id) ? 'frontier' : 'idle' })),
        edges: edges.map((x, i) => ({ from: x.from, to: x.to, label: String(x.cost), curve: 0.12 + (i % 3) * 0.04, state: onPath.has(`${x.from}→${x.to}`) && (step < 0 || (at !== null && at.k >= (trace?.events.length ?? 0) - 1)) ? 'path' : 'idle' })),
      },
      events: trace?.events.length ?? 0,
      event: ev ? `${ev.op} ${ev.v}${ev.op === 'push' && ev.via ? ` via ${ev.via}` : ''} at d = ${ev.d}` : '',
    };
  },
  // an order every edge respects, or the cycle's real edges
  'order-or-cycle': (e) => {
    const req = e.request as { edges: [number, number][]; vertices: number }, a = e.answer;
    const has = new Set(req.edges.map(([u, v]) => `${u},${v}`));
    const ids = Array.from({ length: req.vertices }, (_, i) => String(i));
    let rows: CertTable['rows'], head: string[], caption: string;
    if (a.acyclic) {
      const pos = new Map<number, number>((a.order as number[]).map((v, i) => [v, i]));
      caption = 'Every edge must point forward in the order'; head = ['edge', 'place(u)', 'place(v)'];
      rows = req.edges.map(([u, v]) => ({ cells: [`${u} → ${v}`, String(pos.get(u)), String(pos.get(v))], state: pos.get(u)! < pos.get(v)! ? 'ok' : 'bad' }));
    } else {
      caption = 'Every step of the cycle must be a real edge'; head = ['step', 'edge in the input'];
      rows = (a.cycle as number[]).map((u, i, c) => ({ cells: [`${u} → ${c[(i + 1) % c.length]}`, has.has(`${u},${c[(i + 1) % c.length]}`) ? 'yes' : 'no'], state: has.has(`${u},${c[(i + 1) % c.length]}`) ? 'ok' : 'bad' }));
    }
    const [shown, more] = clip(rows);
    const cyc = new Set<string>((a.cycle as number[]).map((u, i, c) => `${u},${c[(i + 1) % c.length]}`));
    const place = a.acyclic ? new Map<number, number>((a.order as number[]).map((v, i) => [v, i])) : null;
    const nodes = place
      ? ids.map((id) => ({ id, x: place.get(Number(id))! * (200 / Math.max(1, req.vertices - 1)) - 100, y: 0, state: 'good' as const }))
      : ring(ids).map((n) => ({ ...n, state: ((a.cycle as number[]).includes(Number(n.id)) ? 'bad' : 'idle') as 'bad' | 'idle' }));
    return {
      facts: [['verdict of the answer', a.acyclic ? 'acyclic' : 'has a cycle'], [a.acyclic ? 'order' : 'cycle', ((a.acyclic ? a.order : a.cycle) as number[]).join(' ') || '(empty)']],
      tables: [{ caption, head, rows: shown, more }],
      graph: { title: a.acyclic ? 'Vertices in topological order' : 'The graph and its cycle', nodes,
        edges: req.edges.map(([u, v]) => ({ from: String(u), to: String(v), curve: a.acyclic ? 0.35 : 0.1,
          state: place ? (place.get(u)! < place.get(v)! ? 'idle' : 'bad') : cyc.has(`${u},${v}`) ? 'path' : 'idle' })) },
      events: 0, event: '',
    };
  },
  // a = q·b + r at every step, Bézout, Lamé's bound
  'division-trace': (e) => {
    const req = e.request as { a: number; b: number }, a = e.answer;
    const [shown, more] = clip((a.steps as { a: number; q: number; b: number; r: number }[]).map((s, i, S) => ({
      cells: [String(i + 1), `${s.a} = ${s.q} · ${s.b} + ${s.r}`],
      state: (BigInt(s.a) === BigInt(s.q) * BigInt(s.b) + BigInt(s.r) && s.r >= 0 && s.r < s.b && (!i || (s.a === S[i - 1].b && s.b === S[i - 1].r)) ? 'ok' : 'bad') as 'ok' | 'bad',
    })));
    const [x, y] = e.verdict?.bezout ?? [0n, 0n];
    const bound = 5 * String(Math.min(req.a, req.b)).length + (req.a < req.b ? 1 : 0);
    return {
      facts: [['gcd', String(a.gcd)], ['Bézout', `${req.a} · ${x} + ${req.b} · ${y} = ${BigInt(req.a) * x + BigInt(req.b) * y}`],
        ['divisions', `${a.divisions} (Lamé's bound ${bound})`]],
      tables: [{ caption: 'Every step: a = q·b + r with 0 ≤ r < b, each chained to the last; the last remainder is 0', head: ['step', 'division'], rows: shown, more }],
      graph: null, events: 0, event: '',
    };
  },
};

/** What a lab shows for its certificate; nothing for a refusal (the refusal is the page's to say). */
export function certView(e: Evaluation, step: number): CertView | null {
  return e.refusal === null ? VIEWS[e.lab.kind](e, step) : null;
}

/** The evidence chart: every seeded answer as a point, the bounds over them, this request marked. */
export function evidenceChart(lab: Lab, ev: Evidence | null, e: Evaluation | null): Chart | null {
  const t = ev?.tools[lab.id];
  if (!t) return null;
  const pts = t.points as (number | string)[][];
  const names = lab.chart.series ? [...new Set(pts.map((p) => String(p[2])))] : [''];
  const xs = pts.map((p) => Number(p[0]));
  const lo = Math.max(1, Math.min(...xs)), hi = Math.max(...xs, lo + 1);
  const series: Chart['series'] = names.map((n) => ({
    name: lab.chart.series ? n : 'every seed 1..' + t.seeds, kind: 'scatter' as const,
    points: pts.filter((p) => !lab.chart.series || String(p[2]) === n).map((p) => [Number(p[0]), Number(p[1])] as [number, number]),
  }));
  for (const b of lab.chart.bounds) series.push({ name: BOUNDS[b].label, points: boundPoints(b, lo, hi, lab.chart.xlog), step: BOUNDS[b].step });
  if (e?.answer) {
    const m = (n: string) => (MEASURES_REF[n] as (r: unknown, a: unknown) => number)(e.request, e.answer);
    series.push({ name: 'this request', kind: 'scatter', size: 14, points: [[m(lab.chart.x), m(lab.chart.y)]] });
  }
  return { title: lab.chart.title, x: { label: lab.chart.x, log: lab.chart.xlog }, y: { label: lab.chart.y, log: lab.chart.ylog }, series };
}
