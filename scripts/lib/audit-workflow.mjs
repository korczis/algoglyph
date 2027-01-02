// The browser gate's workflow section (scripts/audit-ui.mjs --only workflow): in a real browser,
// at the width and theme it is given, from the landing page to the workflow screen, both
// prefilled intents planned and run, every displayed node, binding and value compared with the
// exported plan and run, the plan identities compared with the native fixtures (the MCP server's
// outputs, crates/algoglyph-kernels/fixtures/workflow), a reader's CSV with a negative weight
// refused with its line and nothing sent off the page, a stale result cleared on an edit, and the
// route opened directly. Then the request edited as JSON, completed and checked by the plan tool's
// own input schema (scripts/lib/audit-schema-editor.mjs, #55). axe and overflow in every state shown.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { auditRequest } from './audit-schema-editor.mjs';

const FIX = 'crates/algoglyph-kernels/fixtures/workflow';
const native = (name) => JSON.parse(readFileSync(`${FIX}/${name}.json`, 'utf8')).result;

/** What the screen shows, read from the DOM. */
async function shown(p) {
  return p.evaluate(() => {
    const q = (s) => [...document.querySelectorAll(s)];
    return {
      phase: document.querySelector('[data-workflow]')?.dataset.wfPhase,
      nodes: q('[data-wf-node]').map((n) => ({ id: n.dataset.wfNode, state: n.dataset.wfState, label: n.querySelector('[data-wf-label]')?.textContent })),
      edges: q('[data-wf-edge]').map((e) => ({ key: e.getAttribute('data-wf-edge'), drawn: (e.getAttribute('d') ?? '').length > 0 })),
      bindings: q('[data-wf-binding]').map((b) => b.dataset.wfBinding),
      identity: document.querySelector('[data-wf-identity]')?.getAttribute('title') ?? '',
      renderer: document.querySelector('[data-wf-result]')?.dataset.wfRenderer ?? '',
      path: document.querySelector('[data-wf-path]')?.dataset.wfPath ?? null,
      fields: Object.fromEntries(q('[data-wf-field]').map((f) => [f.dataset.wfField, f.textContent])),
      rows: q('[data-wf-row]').map((r) => ({ node: r.dataset.wfRow, cells: Object.fromEntries([...r.querySelectorAll('[data-wf-cell]')].map((c) => [c.dataset.wfCell, c.firstChild?.textContent ?? ''])) })),
      notes: q('[data-wf-node-note]').map((n) => n.textContent),
      examples: Object.fromEntries(q('[data-wf-example]').map((b) => [b.dataset.wfExample, b.getAttribute('aria-pressed')])),
      error: document.querySelector('[data-wf-error]:not(.hidden)')?.textContent ?? '',
      runDisabled: document.getElementById('wf-run')?.disabled,
    };
  });
}

const phase = (p, want) => p.waitForFunction((w) => document.querySelector('[data-workflow]')?.dataset.wfPhase === w, want, { timeout: 30000 });

/** Run the plan shown, export it, and compare what is displayed with the export. */
async function runAndCompare(p, where, fail, name, expect) {
  await p.click('#wf-run');
  await phase(p, 'done');
  // the edges are drawn on the next frame after layout
  await p.waitForFunction(() => [...document.querySelectorAll('[data-wf-edge]')].every((e) => e.getAttribute('d')), null, { timeout: 5000 }).catch(() => {});
  const s = await shown(p);
  const [download] = await Promise.all([p.waitForEvent('download'), p.click('#wf-export')]);
  const doc = JSON.parse(readFileSync(await download.path(), 'utf8'));
  const plan = doc.request.plan;
  const out = doc.output;
  const keys = plan.edges.map((e) => `${e.from.node}.${e.from.port}>${e.to.node}.${e.to.port}`);
  if (doc.format !== 'algoglyph.workflow-export/v1') fail(where, `export format ${doc.format}`);
  if (s.identity !== plan.identity || out.plan_identity !== plan.identity) fail(where, `shown plan ${s.identity} is not the exported ${plan.identity}`);
  if (plan.identity !== native(`${name}.plan`).identity) fail(where, `plan identity ${plan.identity} is not the native (MCP) one`);
  if (JSON.stringify(out) !== JSON.stringify(native(`${name}.run`))) fail(where, 'the exported run is not the native (MCP) run');
  if (JSON.stringify(s.bindings) !== JSON.stringify(keys)) fail(where, `listed bindings ${s.bindings} are not the plan's ${keys}`);
  if (JSON.stringify(s.edges.map((e) => e.key)) !== JSON.stringify(keys)) fail(where, `drawn edges ${s.edges.map((e) => e.key)} are not the plan's`);
  if (s.edges.some((e) => !e.drawn)) fail(where, 'an edge has no path drawn');
  const labels = ['input', ...plan.order].map((id) => s.nodes.find((n) => n.id === id)?.label);
  if (labels.slice(1).join('|') !== plan.order.map((id) => plan.nodes.find((n) => n.id === id).label).join('|')) fail(where, `node labels ${labels} are not the plan's`);
  if (s.nodes.length !== plan.nodes.length + 1) fail(where, `${s.nodes.length} nodes drawn for ${plan.nodes.length} steps and the input`);
  if (s.nodes.some((n) => n.id !== 'input' && n.state !== 'done')) fail(where, `node states ${s.nodes.map((n) => `${n.id}:${n.state}`)}`);
  if (s.renderer !== expect.renderer) fail(where, `renderer ${s.renderer}, not ${expect.renderer}`);
  if (s.nodes.length - 1 !== expect.steps || keys.length !== expect.edges) fail(where, `${s.nodes.length - 1} steps and ${keys.length} bindings, not ${expect.steps} and ${expect.edges}`);
  const r = out.result;
  if (out.result_type === 'PathResult') {
    if (s.path !== r.path.join('>')) fail(where, `path ${s.path}, the run's ${r.path}`);
    if (s.fields.cost !== String(r.cost) || s.fields.expansions !== String(r.expansions)) fail(where, `shown ${JSON.stringify(s.fields)}, the run's cost ${r.cost}, expansions ${r.expansions}`);
  } else {
    const want = r.runs.map((x) => ({ node: x.node, cells: { label: x.label, cost: String(x.cost), expansions: String(x.expansions) } }));
    if (JSON.stringify(s.rows) !== JSON.stringify(want)) fail(where, `table ${JSON.stringify(s.rows)}, the run's ${JSON.stringify(want)}`);
    if (s.path !== r.runs[0].path.join('>')) fail(where, `path ${s.path}`);
  }
  return { s, plan, out };
}

/** A result of a type this page has no view for is shown by the fields its type declares. The worker's answers are changed on their way. */
async function unknownRenderer(p, base, where, fail) {
  await p.addInitScript(() => {
    window.Worker = class extends Worker {
      set onmessage(f) { super.onmessage = (ev) => f({ data: JSON.parse(JSON.stringify(ev.data).replaceAll('"renderer":"path"', '"renderer":"none"')) }); }
    };
  });
  await p.goto(`${base}#/workflow`, { waitUntil: 'load' });
  await phase(p, 'planned');
  await p.click('#wf-run');
  await phase(p, 'done');
  const s = await shown(p);
  if (s.renderer !== 'generic' || s.fields.cost !== String(native('path.run').result.cost)) fail(where, `a type without a view is shown as ${s.renderer}: ${JSON.stringify(s.fields)}`);
  await p.close();
}

export async function auditWorkflow({ browser, context, base, label, desktop, theme, page, fail, axe, overflow, log, shots }) {
  const where = `${label} workflow`;
  log(where);
  const p = await page(context, where);
  const origin = new URL(base).origin;
  const away = [];
  p.on('request', (r) => { if (!r.url().startsWith(origin) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) away.push(r.url()); });

  // the screen, first open: the first example planned, nothing configured. Opened by its route:
  // the customer home page (#47) no longer links it, so a click on [data-landing-workflow]
  // waited 90 s for an element that is gone and failed browser gate 1 on every pull request.
  await p.goto(`${base}#/workflow`, { waitUntil: 'load' });
  await phase(p, 'planned');
  let s = await shown(p);
  if (s.examples['cheapest-path'] !== 'true') fail(where, `the first example is not active on first open: ${JSON.stringify(s.examples)}`);
  await axe(p, `${where} planned`);
  await overflow(p, `${where} planned`);

  // the first intent: one search over the CSV, the adapter in front
  await runAndCompare(p, `${where} cheapest path`, fail, 'path', { renderer: 'path', steps: 2, edges: 2 });
  await axe(p, `${where} path result`);
  await overflow(p, `${where} path result`);
  if (shots) await p.screenshot({ path: join(shots, `workflow-${theme}-${desktop ? 'desktop' : 'phone'}-path.png`), fullPage: true });

  // the second intent: the shared import, two branches and the comparison
  await p.click('[data-wf-example="compare"]');
  await phase(p, 'planned');
  s = await shown(p);
  if (s.examples.compare !== 'true' || s.examples['cheapest-path'] !== 'false') fail(where, `the active example is not derived: ${JSON.stringify(s.examples)}`);
  if (!s.notes.some((n) => n.includes('no coordinates') && n.includes('h = 0'))) fail(where, `no h = 0 reason at its node: ${s.notes}`);
  const { s: done } = await runAndCompare(p, `${where} compare`, fail, 'compare', { renderer: 'comparison', steps: 4, edges: 6 });
  if (done.rows.length !== 2) fail(where, `${done.rows.length} rows in the comparison`);
  await axe(p, `${where} compare result`);
  await overflow(p, `${where} compare result`);
  if (shots) await p.screenshot({ path: join(shots, `workflow-${theme}-${desktop ? 'desktop' : 'phone'}-compare.png`), fullPage: true });

  // a node inspected shows its real output
  await p.click('[data-wf-node="compare-expansions"]');
  // the output is a JSON view: its data-json is the value whole, never cut (src/ui/json-view.ts)
  const outputs = await p.getAttribute('[data-wf-inspect="outputs"]', 'data-json') ?? '';
  if (!outputs.includes('"fewest_expansions"')) fail(where, 'the inspector does not show the node\'s output');

  // the input is a node too: inspected, it shows what the plan reads
  await p.click('[data-wf-node="input"]');
  const read = await p.getAttribute('[data-wf-inspect="input"]', 'data-json') ?? '';
  if (!read.includes('"fixture"')) fail(where, `the inspector of the input shows ${read.slice(0, 80) || 'nothing'}`);

  // an edit makes the result stale: it is cleared, never left beside a new plan
  await p.fill('#wf-intent', 'Najdi nejlevnější cestu z A do F.');
  await phase(p, 'planned');
  s = await shown(p);
  if (s.path !== null) fail(where, 'a stale result stayed after the intent changed');

  // a reader's CSV with a negative weight: refused with its line, the text kept, nothing sent
  await p.selectOption('#wf-input', 'csv');
  await p.fill('#wf-csv', 'from,to,cost\nA,B,1\nB,F,-2\nA,F,9\n');
  await p.waitForFunction(() => document.querySelector('[data-wf-error]:not(.hidden)')?.textContent.includes('costs -2'), null, { timeout: 30000 })
    .catch(() => fail(where, 'no refusal of the negative weight was shown'));
  s = await shown(p);
  if (!s.error.includes('line 3 (B → F) costs -2')) fail(where, `the refusal does not cite the row: ${s.error}`);
  if (!s.runDisabled) fail(where, 'Run is enabled on a refused input');
  if ((await p.inputValue('#wf-intent')) !== 'Najdi nejlevnější cestu z A do F.') fail(where, 'the intent text was lost');
  if (away.length) fail(where, `requests left the page: ${away.slice(0, 3)}`);
  // over a reader's CSV the link names no vertex and repeats no intent (project.user-data-stays-local)
  const link = new URL(p.url()).hash;
  if (/text=|start=|target=/.test(link) || !link.includes('input=csv')) fail(where, `the link carries the reader's data: ${link}`);
  await axe(p, `${where} error`);
  await p.close();

  // the route opened directly, with the second intent in its link
  const d = await page(context, `${where} direct`);
  await d.goto(`${base}#/workflow?text=${encodeURIComponent('Porovnej Dijkstru a A* při hledání cesty z A do B.')}`, { waitUntil: 'load' });
  await phase(d, 'planned');
  await d.click('#wf-run');
  await phase(d, 'done');
  const direct = await shown(d);
  if (direct.renderer !== 'comparison' || direct.identity !== native('compare.plan').identity) fail(`${where} direct`, `opened directly: ${direct.renderer} ${direct.identity}`);
  await d.close();

  if (desktop) await unknownRenderer(await page(context, `${where} fields`), base, `${where} fields`, fail);

  // a phone's editor is driven by touch, in a context of its own
  const width = desktop ? 1440 : 390;
  const touch = desktop ? null : await browser.newContext({ viewport: { width, height: 844 }, colorScheme: theme, serviceWorkers: 'block', hasTouch: true });
  await touch?.addInitScript((t) => localStorage.setItem('color-theme', t), theme);
  try {
    await auditRequest({
      page: (at) => page(touch ?? context, at), base, where: `${where} request`, fail, axe, overflow, touch: !desktop, whole: desktop && theme === 'dark',
      shot: shots ? (q, name) => q.screenshot({ path: join(shots, `${name}-${theme}-${width}.png`) }) : null,
    });
  } finally {
    await touch?.close();
  }
}
