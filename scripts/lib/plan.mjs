// The plan the catalogue implies (ADR 0004, ADR 0020). Per wing, one milestone while any entry
// of it is planned or not yet backed by a Rhai package; its work is cut into batches of
// config/catalogue.yaml's size, each batch one issue with a disjoint scope, so mesh workers take
// them in parallel and never collide. Pure: the CLI (scripts/catalogue.mjs plan) writes it, the
// tests read it.
import { balancedBatches } from './shape.mjs';

const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const pad = (n) => String(n).padStart(2, '0');

/** The entries a Rhai package backs: a package whose meta() names it. */
export function rhaiBacked(model) {
  return new Set((model.capabilities ?? []).map((c) => c.rhai).filter(Boolean));
}

/** The entries backed on both sides (ADR 0020): a Rhai package and a Lean 4 file. */
export function fullyBacked(model) {
  const lean = new Set(model.lean ?? []);
  return new Set([...rhaiBacked(model)].filter((id) => lean.has(id)));
}

/**
 * `entries` (all of one wing) cut into batches: by engine while an engine's group fills a batch,
 * the groups smaller than `batch.min` pooled together, each list then balanced into batches of
 * at most `batch.max`. An engine with no live entry keeps its own batches; the first builds it.
 */
export function wingBatches(entries, batch, liveEngines) {
  const groups = new Map();
  for (const e of entries) groups.set(e.engine, [...(groups.get(e.engine) ?? []), e]);
  const out = [];
  const pool = [];
  for (const [engine, list] of groups) {
    if (list.length < batch.min && (engine === 'custom' || liveEngines.has(engine))) pool.push(...list);
    else for (const b of balancedBatches(list, batch.max)) out.push({ engine, entries: b });
  }
  for (const b of balancedBatches(pool, batch.max)) {
    const engines = [...new Set(b.map((e) => e.engine))];
    out.push({ engine: engines.length === 1 ? engines[0] : 'mixed', entries: b });
  }
  return out;
}

/** An entry's own file: algorithms/<id>/README.md once in its folder (ADR 0021), else its old one. */
export const entryFile = (model, id) => ((model.inFolder ?? []).includes(id)
  ? `algorithms/${id}/README.md` : `catalogue/entries/${id}.md`);

const scopeOf = (model) => (e) => [
  e.engine === 'custom' ? `src/plates/${e.id}` : `src/kernels/${e.engine}/${e.id}.ts`,
  `algorithms/${e.id}`,
  entryFile(model, e.id),
];
const RHAI_LEAN = 'Each has algorithms/<id>/algorithm.rhai (fn example, fn run, fn check; README derived by just algorithms readme) '
  + 'and algorithms/<id>/algorithm.lean, a Lean 4 statement of what fn check asserts, proved under the Lean gate (just lean: no sorry, admit or axiom; rule project.lean-proofs); '
  + 'both open in the IDE (#/ide/<id>) and the package is served on every interface (MCP, WebMCP, HTTP, CLI, WebAssembly).';

/** The plan the catalogue implies: a milestone per unfinished wing, an issue per batch. */
export function derivePlan(model) {
  const batch = model.shape?.batch ?? { min: 10, max: 20 };
  const backed = fullyBacked(model);
  const order = new Map(model.nodes.map((n, i) => [n.key, i]));
  const shelfOrder = (a, b) => (order.get(a.path.join('/')) ?? 0) - (order.get(b.path.join('/')) ?? 0)
    || a.id.localeCompare(b.id);
  const liveEngines = new Set(model.entries.filter((e) => e.status === 'live').map((e) => e.engine));
  const node = (k) => model.nodes.find((n) => n.key === k);
  const milestones = [];
  const issues = [];
  const builtBy = new Map();
  model.roots.forEach((wingKey, wi) => {
    const wing = node(wingKey);
    const mine = model.entries.filter((e) => e.path[0] === wingKey).sort(shelfOrder);
    const planned = mine.filter((e) => e.status === 'planned');
    const unbacked = mine.filter((e) => e.status === 'live' && !backed.has(e.id));
    if (!planned.length && !unbacked.length) return;
    const mid = `MC-${wingKey}`;
    milestones.push({
      id: mid,
      title: `${wing.title}: every catalogued algorithm runs, Rhai- and Lean-backed`,
      slug: slug(`${wing.title} every catalogued algorithm runs`),
      order: 100 + wi,
      priority: 'p2',
      // no count here: a number in a stored file is a copy; the list is derived where it is read
      problem: `Algorithms of the ${wing.title} wing are catalogued and not yet running, or run without a Rhai package and a Lean 4 file: `
        + `npm run catalogue -- list --under ${wingKey} --status planned, npm run catalogue -- unbacked --under ${wingKey}.`,
      outcome: `Every entry under ${wingKey}/ is live, tested by its engine's harness and in the browser gate, `
        + 'and backed by its Rhai package and Lean 4 file (algorithms/<id>/algorithm.rhai and algorithm.lean: IDE, MCP, WebMCP, WebAssembly, CLI).',
      acceptance_criteria: [
        `npm run catalogue -- list --under ${wingKey} --status planned prints nothing.`,
        `npm run catalogue -- unbacked --under ${wingKey} prints nothing.`,
      ],
      validation: ['npm run catalogue -- --check', 'npm run verify'],
      evidence_required: ['milestone_verified'],
    });
    wingBatches(planned, batch, liveEngines).forEach((b, i) => {
      const engine = b.engine;
      const id = `IC-${wingKey}-${engine}-${pad(i + 1)}`;
      // the first batch of an engine with no live entry builds it (and its harness test); the
      // others only add kernels to it, so every issue's scope is disjoint from every other's
      const builds = !['custom', 'mixed'].includes(engine) && !liveEngines.has(engine) && !builtBy.has(engine);
      if (builds) builtBy.set(engine, id);
      const owned = builds ? [`src/engines/${engine}`, `test/kernels-${engine}.test.ts`] : [];
      issues.push({
        id,
        milestone: mid,
        title: `${wing.title}: batch ${i + 1}, the ${engine === 'custom' ? 'bespoke' : engine} plates`,
        slug: slug(`${wing.title} batch ${i + 1} ${engine} plates`),
        priority: 'p2',
        profile: 'implementation',
        objective: `${builds ? `Build the ${engine} engine and its harness test, then make` : 'Make'} live, `
          + `each with its Rhai package: ${b.entries.map((e) => e.id).join(', ')}.`,
        why: 'Derived from the catalogue (ADR 0004, ADR 0020): these entries are planned in this wing.',
        scope: [...owned, ...b.entries.flatMap(scopeOf(model))],
        depends_on: !builds && builtBy.has(engine) ? [builtBy.get(engine)] : [],
        acceptance_criteria: [
          'Every entry named in the objective has status live, and its kernel or plate exists.',
          'Its readouts are counted from its own run and its harness tests compare with an independent reference.',
          RHAI_LEAN,
          'Its front matter cites real sources and reaches the documented maturity profile (ADR 0006 §4).',
          'npm run verify passes.',
        ],
        validation: ['npm run catalogue -- --check', 'just algorithms readme --check', 'npm run verify'],
        evidence_required: ['verified'],
        parallel_safe: true,
      });
    });
    balancedBatches(unbacked, batch.max).forEach((b, i) => {
      issues.push({
        id: `IR-${wingKey}-${pad(i + 1)}`,
        milestone: mid,
        title: `${wing.title}: Rhai and Lean, batch ${i + 1}`,
        slug: slug(`${wing.title} rhai packages batch ${i + 1}`),
        priority: 'p2',
        profile: 'implementation',
        objective: `Back each live entry with its Rhai package and its Lean 4 file: ${b.map((e) => e.id).join(', ')}.`,
        why: 'Derived from the catalogue (ADR 0020): every live entry is one capability on every interface (ADR 0015).',
        scope: b.flatMap((e) => [`algorithms/${e.id}`, entryFile(model, e.id)]),
        depends_on: [],
        acceptance_criteria: [
          RHAI_LEAN,
          'Its result agrees with the entry\'s kernel or plate on the reference request.',
          'just algorithms readme --check and the capabilities export --check pass.',
        ],
        validation: ['just algorithms readme --check', 'npm run catalogue -- --check', 'npm run verify'],
        evidence_required: ['verified'],
        parallel_safe: true,
      });
    });
  });
  return { milestones, issues };
}
