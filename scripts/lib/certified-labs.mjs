// The certified labs (ADR 0027, rule project.certified-labs-on-landing): the declarative spec
// (config/certified-labs.yaml) resolved against the served tools, and everything a lab, the
// evidence run, the README figure and the browser gate compute alike. Pure: no DOM, no Node API,
// so the page (src/landing/labs), scripts/lab-evidence.mjs and the tests share one copy.
// Every tool's checker, generator, prediction and lies come from CERTIFIED
// (scripts/lib/mcp-certificates.mjs, ADR 0026); nothing here judges an answer by itself.
import { toolTargets } from './algorithm-tools.mjs';
import { asGraphRequest, bellmanFord, CERTIFIED, vertices } from './mcp-certificates-core.mjs';

/** How a certificate is drawn: one renderer each in src/landing/labs/kinds.ts. */
export const KINDS = ['lp-dual', 'order-or-cycle', 'division-trace'];

/** The rule and ADRs every certified lab rests on (repository paths). */
export const RESTS_ON = {
  rule: '.ai/repo/rules/project/mcp-answers-certified.v1.md',
  labsRule: '.ai/repo/rules/project/certified-labs-on-landing.v1.md',
  adr: '.ai/repo/adrs/0026-mcp-answers-carry-checkable-certificates.md',
  labsAdr: '.ai/repo/adrs/0027-certified-labs-on-the-landing-page.md',
  library: 'scripts/lib/mcp-certificates.mjs',
  evidence: 'docs/evidence/certified-labs.json',
  generator: 'scripts/lab-evidence.mjs',
  spec: 'config/certified-labs.yaml',
};

/** A shortest-path request as edges, start and target: a projection of the one normaliser, asGraphRequest. */
export const shortestPath = (req) => {
  const g = asGraphRequest(req);
  return { edges: g.input.graph.edges, start: g.params.start, target: g.params.target };
};

/** What a chart can plot: one number (or a category) from a request and its answer. */
export const MEASURES = {
  edges: (req) => (req?.input?.graph ? req.input.graph.edges : req.edges ?? []).length,
  vertices: (req) => (Number.isInteger(req.vertices) ? req.vertices : vertices(shortestPath(req).edges).length),
  expansions: (_req, a) => a.expansions,
  pushed: (_req, a) => a.pushed,
  divisions: (_req, a) => a.divisions,
  smaller: (req) => Math.min(req.a, req.b),
  acyclic: (_req, a) => (a.acyclic ? 'acyclic' : 'cyclic'),
};

const PHI = (1 + Math.sqrt(5)) / 2;
/** Curves drawn over a chart, sampled over [lo, hi] (log-spaced on a log axis). */
export const BOUNDS = {
  // Lamé (1844): at most 5 × the decimal digits of min(a, b) divisions, one more when a < b
  lame: { label: 'Lamé: 5 × digits + 1', at: (x) => 5 * String(Math.floor(x)).length + 1, step: true },
  // the Fibonacci neighbours attain it: log_φ(√5 · n), the golden-ratio growth
  golden: { label: 'log_φ(√5 · n)', at: (x) => Math.log(Math.sqrt(5) * x) / Math.log(PHI), step: false },
};

/** Points of a bound between lo and hi. */
export function boundPoints(name, lo, hi, log, n = 64) {
  const b = BOUNDS[name];
  const xs = Array.from({ length: n }, (_, i) => (log ? lo * (hi / lo) ** (i / (n - 1)) : lo + ((hi - lo) * i) / (n - 1)));
  return xs.map((x) => [x, +b.at(x).toFixed(4)]);
}

/** The catalogue entry a capability computes, as the registry names it, or null; a similar name is no link. */
export const plateOf = (capability) => toolTargets(capability)[0]?.id ?? null;
/** A tool's name from a capability id: dots as underscores (ADR 0016). */
export const toolOf = (capabilityId) => capabilityId.replaceAll('.', '_');

/**
 * Findings for a spec against the served capabilities and the live catalogue: every lab names a
 * certified tool and a known kind, every preset is one of example, request or seed (with the
 * example the capability has), every chart measure and bound exists, ids are unique words.
 */
export function checkSpec(spec, capabilities, live = null) {
  const findings = [];
  const labs = spec?.labs;
  if (!Array.isArray(labs) || !labs.length) return ['the spec has no labs'];
  const ids = new Set();
  for (const [i, lab] of labs.entries()) {
    const at = `lab ${lab?.id ?? i}`;
    if (!/^[a-z][a-z0-9-]*$/.test(lab?.id ?? '')) findings.push(`${at}: the id is not one lowercase word`);
    if (ids.has(lab.id)) findings.push(`${at}: the id is used twice`);
    ids.add(lab.id);
    if (!CERTIFIED[lab.tool]) findings.push(`${at}: ${lab.tool} is not in CERTIFIED`);
    const cap = capabilities.find((c) => toolOf(c.id) === lab.tool);
    if (!cap) findings.push(`${at}: ${lab.tool} is not served`);
    if (!KINDS.includes(lab.kind)) findings.push(`${at}: unknown kind ${lab.kind}`);
    for (const k of ['title', 'claim', 'lie']) if (typeof lab[k] !== 'string' || !lab[k].trim()) findings.push(`${at}: no ${k}`);
    if (!lab.chart || !MEASURES[lab.chart.x] || !MEASURES[lab.chart.y]) findings.push(`${at}: the chart's x and y must be measures`);
    if (lab.chart?.series && !MEASURES[lab.chart.series]) findings.push(`${at}: unknown series measure ${lab.chart.series}`);
    for (const b of lab.chart?.bounds ?? []) if (!BOUNDS[b]) findings.push(`${at}: unknown bound ${b}`);
    if (cap && !plateOf(cap)) findings.push(`${at}: ${cap.id} names no catalogue entry`);
    else if (cap && live && !live.has(plateOf(cap))) findings.push(`${at}: no live plate ${plateOf(cap)} for ${cap.id}`);
    if (!Array.isArray(lab.presets) || !lab.presets.length) { findings.push(`${at}: no presets`); continue; }
    const pids = new Set();
    for (const p of lab.presets) {
      const where = `${at} preset ${p.id}`;
      if (!/^[a-z][a-z0-9-]*$/.test(p.id ?? '')) findings.push(`${where}: the id is not one lowercase word`);
      if (pids.has(p.id)) findings.push(`${where}: the id is used twice`);
      pids.add(p.id);
      if (!p.label) findings.push(`${where}: no label`);
      const forms = ['example', 'request', 'seed'].filter((k) => p[k] !== undefined);
      if (forms.length !== 1) findings.push(`${where}: give exactly one of example, request or seed`);
      if (p.example !== undefined && cap && !cap.examples.some((e) => e.name === p.example)) findings.push(`${where}: ${cap.id} has no example ${p.example}`);
      if (p.seed !== undefined && !(Number.isInteger(p.seed) && p.seed > 0)) findings.push(`${where}: the seed is not a positive integer`);
      if (p.with !== undefined && p.example === undefined) findings.push(`${where}: with replaces fields of an example only`);
    }
    if (lab.presets[0].refused) findings.push(`${at}: the default preset must be answered, not refused`);
  }
  return findings;
}

/**
 * The labs as the page and the evidence use them: each preset's request resolved (an example
 * from the capability, `with` laid over it; a seed stays a seed, for CERTIFIED[tool].gen), and the
 * links each lab rests on, derived from the capability.
 */
export function resolveLabs(spec, capabilities, opts = {}) {
  const findings = checkSpec(spec, capabilities, opts.live ?? null);
  if (findings.length) throw new Error(`config/certified-labs.yaml: ${findings.join('; ')}`);
  return spec.labs.map((lab) => {
    const cap = capabilities.find((c) => toolOf(c.id) === lab.tool);
    const plate = plateOf(cap);
    return {
      id: lab.id, tool: lab.tool, kind: lab.kind, title: lab.title, claim: lab.claim.trim(), lie: lab.lie,
      capability: cap.id, capabilityTitle: cap.title,
      chart: { x: lab.chart.x, y: lab.chart.y, xlog: !!lab.chart.xlog, ylog: !!lab.chart.ylog, series: lab.chart.series ?? null,
        title: lab.chart.title ?? `${lab.chart.y} against ${lab.chart.x}`, bounds: lab.chart.bounds ?? [] },
      plate,
      algorithm: opts.algorithms?.has(plate) ? plate : null,
      presets: lab.presets.map((p) => ({
        id: p.id, label: p.label, refused: p.refused ?? null,
        ...(p.seed !== undefined ? { seed: p.seed }
          : { request: p.example !== undefined
            ? { ...structuredClone(cap.examples.find((e) => e.name === p.example).input), ...(p.with ?? {}) }
            : structuredClone(p.request) }),
      })),
    };
  });
}

/** A preset's request: written, from the capability, or generated from its seed. */
export function presetRequest(lab, preset, seed = preset.seed) {
  return preset.seed !== undefined ? CERTIFIED[lab.tool].gen(seed) : structuredClone(preset.request);
}

/**
 * The lie a lab forges for an answer: its declared mutant when the answer admits it, else the
 * first the checker's library makes for that answer; null for a refusal (nothing to lie about).
 */
export function forge(lab, req, answer, kind = lab.lie) {
  const all = CERTIFIED[lab.tool].mutants(answer, req);
  const names = Object.keys(all);
  if (!names.length) return null;
  const name = all[kind] ? kind : names[0];
  return { name, answer: all[name], names };
}

/**
 * The documented strategy replayed event by event (a binary heap with lazy deletion, adjacency in
 * input order, a push only on strict improvement, stop when the target is popped): the trace a
 * lab steps through. Its counters are predictDijkstra's, which test/certified-labs.test.ts holds.
 */
export function traceDijkstra(req) {
  const { edges, start: s, target: t } = shortestPath(req);
  const adj = new Map(vertices(edges).map((v) => [v, []]));
  for (const e of edges) adj.get(e.from).push(e);
  const dist = new Map([[s, 0]]), done = new Set(), heap = [], events = [];
  const less = (x, y) => x[0] < y[0] || (x[0] === y[0] && x[1] < y[1]);
  const up = (i) => { while (i > 0) { const p = (i - 1) >> 1; if (!less(heap[i], heap[p])) break; [heap[i], heap[p]] = [heap[p], heap[i]]; i = p; } };
  const down = (i) => {
    for (;;) {
      const l = 2 * i + 1, r = l + 1; let m = i;
      if (l < heap.length && less(heap[l], heap[m])) m = l;
      if (r < heap.length && less(heap[r], heap[m])) m = r;
      if (m === i) return;
      [heap[i], heap[m]] = [heap[m], heap[i]]; i = m;
    }
  };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; down(0); } return top; };
  let seq = 0, pushed = 1, expansions = 0, stale = 0;
  heap.push([0, seq++, s]);
  events.push({ op: 'push', v: s, d: 0, via: null });
  while (heap.length) {
    const [d, , u] = pop();
    if (done.has(u) || d > dist.get(u)) { stale++; events.push({ op: 'stale', v: u, d, via: null }); continue; }
    done.add(u); expansions++;
    events.push({ op: 'expand', v: u, d, via: null });
    if (u === t) break;
    for (const e of adj.get(u)) {
      if (!dist.has(e.to) || d + e.cost < dist.get(e.to)) {
        dist.set(e.to, d + e.cost);
        heap.push([d + e.cost, seq++, e.to]); up(heap.length - 1);
        pushed++;
        events.push({ op: 'push', v: e.to, d: d + e.cost, via: u });
      }
    }
  }
  return { events, expansions, pushed, stale_skipped: stale };
}

/** The state a trace reaches after `step` events (all of them when step < 0). */
export function traceState(events, step) {
  const k = step < 0 ? events.length - 1 : Math.min(step, events.length - 1);
  const settled = new Set(), frontier = new Set();
  for (let i = 0; i <= k; i++) {
    const e = events[i];
    if (e.op === 'push') frontier.add(e.v);
    if (e.op === 'expand') { settled.add(e.v); frontier.delete(e.v); }
  }
  return { settled, frontier, current: step >= 0 ? events[k]?.v ?? null : null, k };
}

/**
 * The certificate of a shortest-path answer, as a lab draws it: the potentials d (Bellman-Ford, a
 * different algorithm from the one judged) and each edge's slack d(u) + w − d(v); a tight edge
 * (slack 0) can lie on a shortest path.
 */
export function potentials(req) {
  const { edges, start, target } = shortestPath(req), d = bellmanFord(edges, start);
  const of = (v) => (d.get(v) === Infinity ? null : d.get(v));
  return {
    d: Object.fromEntries([...d].map(([v, x]) => [v, x === Infinity ? null : x])),
    rows: edges.map((e) => {
      const du = of(e.from), dv = of(e.to);
      return { from: e.from, to: e.to, w: e.cost, du, dv, slack: du === null ? null : +(du + e.cost - (dv ?? Infinity)).toFixed(9) };
    }),
    lower: of(target),
  };
}

/** Layered positions for a drawing: layer = hops from the roots, rank = order within the layer. */
export function layers(nodes, links, roots) {
  const out = new Map(nodes.map((v) => [v, []]));
  for (const [u, v] of links) if (out.has(u) && out.has(v)) out.get(u).push(v);
  const layer = new Map();
  const queue = [];
  for (const r of roots) if (out.has(r) && !layer.has(r)) { layer.set(r, 0); queue.push(r); }
  for (let i = 0; i < queue.length; i++) {
    for (const v of out.get(queue[i])) if (!layer.has(v)) { layer.set(v, layer.get(queue[i]) + 1); queue.push(v); }
  }
  const deepest = Math.max(0, ...layer.values());
  for (const v of nodes) if (!layer.has(v)) layer.set(v, deepest + 1);
  const rank = new Map(), count = new Map();
  for (const v of nodes) { const l = layer.get(v); rank.set(v, count.get(l) ?? 0); count.set(l, (count.get(l) ?? 0) + 1); }
  return nodes.map((v) => ({ id: v, layer: layer.get(v), rank: rank.get(v), of: count.get(layer.get(v)) }));
}

/** The p-quantile of measured values (nearest rank), or null for none. */
export function quantile(xs, p) {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil(p * s.length) - 1))];
}

/** The texts one digest is taken over: seeds 1..n, joined by newlines. */
export const digestInput = (texts) => texts.join('\n');

/**
 * The evidence of one tool over seeds 1..n: answers, certificates, the exact prediction, the lies
 * refused (by kind), the chart's points, and the texts (for the digests and the byte comparison).
 * `call(tool, args)` gives the native server's result text and isError.
 */
export function measureTool(lab, call, n) {
  const tool = CERTIFIED[lab.tool];
  const ev = { calls: n, answered: 0, refused: 0, certified: 0, predicted: 0, mutants: { tried: 0, refused: 0, kinds: {} }, points: [], firstFailure: null };
  const texts = [];
  for (let seed = 1; seed <= n; seed++) {
    const req = tool.gen(seed);
    const r = call(lab.tool, req);
    texts.push(r.text);
    if (r.isError) { ev.refused++; ev.firstFailure ??= { seed, why: 'refused' }; continue; }
    const a = JSON.parse(r.text);
    ev.answered++;
    const v = tool.certify(req, a);
    if (v.ok) ev.certified++; else ev.firstFailure ??= { seed, why: v.reasons.join('; ') };
    if (tool.predict(req, a)) ev.predicted++; else ev.firstFailure ??= { seed, why: 'the documented strategy predicts otherwise' };
    const m = MEASURES;
    ev.points.push([m[lab.chart.x](req, a), m[lab.chart.y](req, a), ...(lab.chart.series ? [m[lab.chart.series](req, a)] : [])]);
    for (const [kind, lie] of Object.entries(tool.mutants(a, req))) {
      const caught = !tool.certify(req, lie).ok;
      ev.mutants.tried++;
      if (caught) ev.mutants.refused++;
      const k = (ev.mutants.kinds[kind] ??= { tried: 0, refused: 0 });
      k.tried++;
      if (caught) k.refused++;
    }
  }
  return { ev, texts };
}

/**
 * Where two evidence documents differ, path by path (a stale committed file against a fresh run),
 * at most `max` findings.
 */
export function diffEvidence(want, got, max = 12, at = '') {
  const out = [];
  const walk = (a, b, p) => {
    if (out.length >= max) return;
    if (a && b && typeof a === 'object' && typeof b === 'object') {
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[k], b[k], p ? `${p}.${k}` : k);
    } else if (JSON.stringify(a) !== JSON.stringify(b)) {
      out.push(`${p || '(root)'}: committed ${JSON.stringify(a)?.slice(0, 60)}, fresh ${JSON.stringify(b)?.slice(0, 60)}`);
    }
  };
  walk(want, got, at);
  return out;
}

// ---------------------------------------------------------------- the evidence ---------------

/** Seeds 1..SEEDS per tool: the evidence run, and the property test the visitor's browser repeats. */
export const SEEDS = 500;

/** The text of a refusal's reason: the kernel's JSON error `reason`, else the text itself. */
export function reasonOf(text) {
  try { const j = JSON.parse(text); return j.error?.reason ?? j.reason ?? text; } catch { return text; }
}

/**
 * One tool's evidence over seeds 1..seeds, from `call(tool, request) → { text, isError }` (sync or
 * async: Node's lab module, the native binary, or the visitor's in-page worker alike) and
 * `sha256(string) → hex`. Only load-independent facts: counts, bytes and one digest of every answer
 * text in seed order; the chart's points are measures of request and answer. No time is recorded.
 */
export async function toolEvidence(lab, call, sha256, seeds = SEEDS, onSeed = null) {
  const c = CERTIFIED[lab.tool], x = MEASURES[lab.chart.x], y = MEASURES[lab.chart.y], s = lab.chart.series ? MEASURES[lab.chart.series] : null;
  const ev = { tool: lab.tool, seeds, answered: 0, refused: 0, certified: 0, predicted: 0, mutants: { tried: 0, refused: 0 }, bytes: 0, sha256: '', points: [] };
  let wire = '';
  for (let seed = 1; seed <= seeds; seed++) {
    const req = c.gen(seed), r = await call(lab.tool, req);
    onSeed?.(seed);
    wire += `${seed}\n${r.text}\n`;
    ev.bytes += new TextEncoder().encode(r.text).length;
    if (r.isError) { ev.refused++; continue; }
    const a = JSON.parse(r.text);
    ev.answered++;
    if (c.certify(req, a).ok) ev.certified++;
    if (c.predict(req, a)) ev.predicted++;
    for (const lie of Object.values(c.mutants(a, req))) { ev.mutants.tried++; if (!c.certify(req, lie).ok) ev.mutants.refused++; }
    ev.points.push(s ? [x(req, a), y(req, a), s(req, a)] : [x(req, a), y(req, a)]);
  }
  ev.sha256 = await sha256(wire);
  return ev;
}

/** What each preset of a lab does: answered and certified, or refused with the kernel's reason. */
export async function presetEvidence(lab, call) {
  const out = {};
  for (const p of lab.presets) {
    const req = presetRequest(lab, p), r = await call(lab.tool, req);
    out[p.id] = r.isError ? { refused: reasonOf(r.text) } : { certified: CERTIFIED[lab.tool].certify(req, JSON.parse(r.text)).ok };
  }
  return out;
}

/** The whole evidence file's content (docs/evidence/certified-labs.json), key order fixed. */
export async function buildEvidence(labs, call, sha256, seeds = SEEDS) {
  const tools = {};
  for (const lab of labs) tools[lab.id] = { ...(await toolEvidence(lab, call, sha256, seeds)), presets: await presetEvidence(lab, call) };
  return { version: 1, seeds, tools };
}

/** Findings of a committed evidence file against a fresh one, and against the claims it must hold. */
export function checkEvidence(committed, fresh, labs = []) {
  const findings = [];
  if (!committed) return ['docs/evidence/certified-labs.json is missing; run `node scripts/lab-evidence.mjs`'];
  for (const [id, f] of Object.entries(fresh.tools)) {
    const c = committed.tools?.[id];
    if (!c) { findings.push(`${id}: no evidence committed`); continue; }
    if (JSON.stringify(c) !== JSON.stringify(f)) findings.push(`${id}: the committed evidence is stale (run node scripts/lab-evidence.mjs and commit the file)`);
  }
  for (const id of Object.keys(committed.tools ?? {})) if (!fresh.tools[id]) findings.push(`${id}: evidence for a lab that is not in the spec`);
  for (const [id, f] of Object.entries(fresh.tools)) {
    if (f.certified !== f.answered) findings.push(`${id}: ${f.answered - f.certified} of ${f.answered} answers failed their certificate`);
    if (f.predicted !== f.answered) findings.push(`${id}: ${f.answered - f.predicted} answers differ from the documented strategy`);
    if (f.mutants.refused !== f.mutants.tried) findings.push(`${id}: ${f.mutants.tried - f.mutants.refused} lies passed the checker`);
    if (f.mutants.tried < f.answered) findings.push(`${id}: fewer lies than answers (${f.mutants.tried})`);
    const spec = labs.find((l) => l.id === id);
    for (const [pid, p] of Object.entries(f.presets)) {
      if (p.certified === false) findings.push(`${id}/${pid}: the preset's answer failed its certificate`);
      const want = spec?.presets.find((q) => q.id === pid)?.refused ?? null;
      if (want !== (p.refused ?? null)) findings.push(`${id}/${pid}: the kernel ${p.refused ? `refused with ${p.refused}` : 'answered'}, the spec expects ${want ? `a refusal (${want})` : 'an answer'}`);
    }
  }
  return findings;
}

// ---------------------------------------------------------------- the README's figure --------

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/**
 * The evidence as one SVG (GitLab and GitHub run no script in a README): per lab, every seeded
 * answer as a point of the lab's chart with its bounds, the counts under it. Deterministic, so
 * `node scripts/build-readme.mjs --check` can refuse a stale figure.
 */
export function evidenceSvg(labs, evidence) {
  const W = 300, H = 250, hue = ['#2a78d6', '#eb6834', '#1baf7a'], out = [];
  labs.forEach((lab, i) => {
    const t = evidence.tools[lab.id], ox = i * W, L = 44, R = W - 12, T = 34, B = H - 62;
    const pts = t.points.map((p) => [Number(p[0]), Number(p[1]), lab.chart.series ? String(p[2]) : '']);
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const lo = Math.max(1, Math.min(...xs)), hi = Math.max(...xs, lo + 1), ymax = Math.max(...ys, 1);
    const fx = (x) => L + ((lab.chart.xlog ? Math.log(x / lo) / Math.log(hi / lo) : (x - lo) / (hi - lo)) * (R - L));
    const fy = (y) => B - (y / ymax) * (B - T);
    const names = lab.chart.series ? [...new Set(pts.map((p) => p[2]))] : [''];
    out.push(`<g transform="translate(${ox} 0)">`,
      `<text x="${L}" y="18" font-size="13" font-weight="700" fill="#111827">${esc(lab.title)}</text>`,
      `<rect x="${L}" y="${T}" width="${R - L}" height="${B - T}" fill="none" stroke="#9ca3af"/>`);
    for (const p of pts) out.push(`<circle cx="${fx(p[0]).toFixed(1)}" cy="${fy(p[1]).toFixed(1)}" r="2" fill="${hue[names.indexOf(p[2]) % hue.length]}" fill-opacity=".5"/>`);
    for (const b of lab.chart.bounds) {
      const path = boundPoints(b, lo, hi, lab.chart.xlog).map(([x, y]) => `${fx(x).toFixed(1)},${fy(Math.min(y, ymax)).toFixed(1)}`).join(' ');
      out.push(`<polyline points="${path}" fill="none" stroke="#111827" stroke-width="1.2" stroke-dasharray="${b === 'lame' ? '' : '4 3'}"/>`);
    }
    out.push(`<text x="${(L + R) / 2}" y="${B + 14}" font-size="10" text-anchor="middle" fill="#4b5563">${esc(lab.chart.x)}${lab.chart.xlog ? ' (log)' : ''}</text>`,
      `<text x="10" y="${(T + B) / 2}" font-size="10" text-anchor="middle" fill="#4b5563" transform="rotate(-90 10 ${(T + B) / 2})">${esc(lab.chart.y)}</text>`,
      `<text x="${L}" y="${H - 30}" font-size="10.5" fill="#111827">${t.certified}/${t.answered} certified · ${t.mutants.refused}/${t.mutants.tried} lies refused</text>`,
      `<text x="${L}" y="${H - 15}" font-size="10" fill="#4b5563">SHA-256 ${t.sha256.slice(0, 16)}… over seeds 1..${t.seeds}</text></g>`);
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W * labs.length} ${H}" width="${W * labs.length}" height="${H}" role="img" font-family="Inter, system-ui, sans-serif">`
    + `<title>Certified answers: every seeded request of each lab as a point, the bounds, the counts</title><rect width="100%" height="100%" fill="#ffffff"/>${out.join('')}</svg>\n`;
}
