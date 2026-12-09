// The browser gate's checks of Types & Components (docs/design/flow/README.md, ref-06), called
// from auditFlowStudio in both themes at 390 and 1440 px, against the command line's registry
// (`flow nodes`) and checker (`flow check`): the Types tab lists every kind a port carries with
// the blocks whose outputs make it and whose inputs take it; choosing a kind marks exactly its
// ports on the canvas, and Escape clears the marks; a block's type schema is its declared inputs
// and the outputs the checker resolved; a connection the checker refuses is an alert with the
// checker's own reason, adds no edge, and Escape cancels it.
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export async function auditFlowTypes({ p, base, where, fail, desktop, axe, cli, registry, settled, says, pageDoc, select, closeAll, shown }) {
  const nodes = registry();
  const openTypes = async () => {
    if ((await p.getAttribute('#flow-library', 'data-open')) !== 'true') await p.click('[data-flow-pane-toggle="library"]');
    await p.click('#flow-lib-types-tab');
  };
  // the page writes its link 300 ms after a change: the document it holds is the canvas's only once
  // the link names every node on the canvas, so a read waits for that
  const canvasDoc = async () => {
    let doc = null;
    for (let i = 0; i < 40; i++) {
      doc = await pageDoc(p);
      const ids = await p.evaluate(() => [...document.querySelectorAll('[data-flow] [data-node]')].map((x) => x.dataset.node).sort().join());
      if (doc && doc.nodes.map((x) => x.id).sort().join() === ids) return doc;
      await p.waitForTimeout(150);
    }
    return doc;
  };
  await p.goto(`${base}#/flow?preset=fit`, { waitUntil: 'load' });
  await p.reload({ waitUntil: 'load' });
  if (!(await settled(p))) { fail(where, 'the fit example did not settle'); return; }

  // ---- the kinds, and the blocks that make and take each, are the registry's --------------------
  await openTypes();
  if (!(await shown(p, '#flow-lib-types')) || await shown(p, '#flow-lib-blocks')) fail(where, 'the Types tab did not show the types');
  const kinds = await p.$$eval('[data-flow-kind]', (xs) => xs.map((x) => x.dataset.flowKind));
  const used = [...new Set(nodes.flatMap((n) => [...n.inputs, ...n.outputs].map((q) => q.kind)))];
  for (const k of used) if (!kinds.includes(k)) fail(where, `the Types tab lists ${kinds.join()}, not the registry's kind ${k}`);
  for (const k of kinds) {
    const makes = nodes.filter((n) => n.outputs.some((q) => q.kind === k)).map((n) => n.type);
    const takes = nodes.filter((n) => n.inputs.some((q) => q.kind === k)).map((n) => n.type);
    await p.click(`[data-flow-kind="${k}"]`);
    const page = await p.evaluate((kind) => {
      const row = document.querySelector(`[data-flow-kind-row="${kind}"]`);
      const list = (key) => [...row.querySelectorAll(`[data-flow-kind-blocks="${key}"] [data-flow-kind-add]`)].map((b) => b.dataset.flowKindAdd);
      return { makes: list('makes'), takes: list('takes'), count: row.querySelector('[data-flow-kind-count]')?.textContent, pressed: row.querySelector('[data-flow-kind]')?.getAttribute('aria-pressed') };
    }, k);
    if (page.makes.join() !== makes.join() || page.takes.join() !== takes.join()) {
      fail(where, `${k}: the Types tab says made by ${page.makes.join()} and taken by ${page.takes.join()}; the registry, ${makes.join()} and ${takes.join()}`);
    }
    if (page.count !== `${makes.length} make it · ${takes.length} take it` || page.pressed !== 'true') fail(where, `${k}: the row says "${page.count}", pressed ${page.pressed}`);
  }

  // ---- a chosen kind marks exactly its ports on the canvas --------------------------------------
  const kind = 'points';
  if ((await p.getAttribute(`[data-flow-kind="${kind}"]`, 'aria-pressed')) !== 'true') await p.click(`[data-flow-kind="${kind}"]`);
  const marks = await p.evaluate((k) => [...document.querySelectorAll('[data-flow] [data-node] [data-port]')]
    .map((x) => ({ port: `${x.dataset.port}/${x.dataset.dir}`, kind: x.dataset.kind, marked: x.dataset.marked === 'true' })), kind);
  const wrong = marks.filter((m) => m.marked !== (m.kind === kind));
  const n = marks.filter((m) => m.kind === kind).length;
  if (!n || wrong.length) fail(where, `choosing ${kind} marked ${wrong.map((m) => `${m.port} (${m.kind}, ${m.marked ? 'marked' : 'not marked'})`).join(', ') || 'no port'}`);
  if (!(await says(p, new RegExp(`^${n} Points port\\(s\\) marked on the canvas\\.$`)))) fail(where, `marking said: ${await p.textContent('[data-flow-status]')}`);
  await axe(p, `${where} types`);
  // add a block from the kind's list, then take it away
  const count0 = await p.evaluate(() => document.querySelectorAll('[data-flow] [data-node]').length);
  const first = await p.getAttribute(`[data-flow-kind-row="${kind}"] [data-flow-kind-add]`, 'data-flow-kind-add');
  await p.click(`[data-flow-kind-row="${kind}"] [data-flow-kind-add="${first}"]`);
  const added = await p.evaluate(() => document.querySelector('[data-flow] [data-node][data-selected="true"]')?.dataset.node);
  if ((await p.evaluate(() => document.querySelectorAll('[data-flow] [data-node]').length)) !== count0 + 1 || !added?.startsWith(first)) fail(where, `adding ${first} from the Types tab added ${added}`);
  else {
    if (!desktop) await closeAll();
    await select(added);
    await p.click('[data-flow-remove]');
  }
  if (!desktop) await closeAll();
  if (!(await p.$(`[data-flow] [data-port][data-marked]`))) fail(where, 'the port marks did not outlive adding a block');
  await p.locator('[data-flow-canvas]').focus();
  await p.keyboard.press('Escape');
  if (await p.$('[data-flow] [data-port][data-marked]')) fail(where, 'Escape did not clear the port marks');

  // ---- a block's type schema: its inputs, and the outputs the checker resolved ----------------------
  const doc = await canvasDoc();
  const checked = cli(['check', '-'], JSON.stringify(doc));
  const fit = nodes.find((x) => x.type === 'fit');
  const expected = [
    'fit',
    `  inputs : (${fit.inputs.map((q) => `${q.id}: ${q.type}`).join(', ')})`,
    `  outputs: (${fit.outputs.map((q) => `${q.id}: ${checked?.types?.fit?.[q.id] ?? q.type}`).join(', ')})`,
    ...(fit.params.length ? [`  params : ${fit.params.map((q) => q.key).join(', ')}`] : []),
  ].join('\n');
  await select('fit');
  await p.click('#flow-insp-info-tab');
  const sig = await p.textContent('[data-flow-signature="fit"]').catch(() => null);
  if (sig !== expected) fail(where, `fit's type schema reads ${JSON.stringify(sig)}; the checker, ${JSON.stringify(expected)}`);
  await p.click('#flow-insp-params-tab');
  if (!desktop) await closeAll();

  // ---- a connection the checker refuses is an alert with its reason, and adds nothing ----------------
  const from = nodes.find((x) => x.type === 'fit').outputs.find((q) => q.kind === 'points');
  const sink = nodes.find((x) => x.inputs.length && x.inputs.every((q) => q.kind !== 'points'));
  if (!from || !sink) { fail(where, 'the registry has no points output and no block without a points input'); return; }
  if ((await p.getAttribute('#flow-library', 'data-open')) !== 'true') await p.click('[data-flow-pane-toggle="library"]');
  await p.click('#flow-lib-blocks-tab');
  await p.click(`[data-flow-add="${sink.type}"]`);
  const to = await p.evaluate(() => document.querySelector('[data-flow] [data-node][data-selected="true"]')?.dataset.node);
  if (!desktop) await closeAll();
  const before = await canvasDoc();
  if (!before?.nodes.some((x) => x.id === to)) { fail(where, `the page's link never held the added ${to}`); return; }
  const edge = { from: { node: 'fit', port: from.id }, to: { node: to, port: sink.inputs[0].id } };
  const dir = mkdtempSync(join(tmpdir(), 'audit-flow-types-'));
  writeFileSync(join(dir, 'with.json'), JSON.stringify({ ...before, edges: [...before.edges, edge] }));
  const known = new Set((cli(['check', '-'], JSON.stringify(before))?.errors ?? []));
  const why = (cli(['check', join(dir, 'with.json')])?.errors ?? []).find((e) => !known.has(e));
  await p.click(`[data-port="fit.${from.id}"][data-dir="out"]`);
  await p.click(`[data-port="${to}.${edge.to.port}"][data-dir="in"]`);
  const alert = await p.evaluate(() => {
    const a = document.querySelector('[data-flow-connect-refused]');
    return a && { role: a.getAttribute('role'), reason: a.querySelector('[data-flow-connect-reason]')?.textContent, types: a.querySelector('[data-flow-connect-types]')?.textContent };
  });
  const want = `Expected: ${sink.inputs[0].type}. Got: ${checked?.types?.fit?.[from.id] ?? from.type}.`;
  if (!why) fail(where, `the checker accepted fit.${from.id} → ${to}.${edge.to.port}`);
  else if (!alert || alert.role !== 'alert' || alert.reason !== why || alert.types !== want) {
    fail(where, `the refused connection showed ${JSON.stringify(alert)}; the checker says ${JSON.stringify(why)} and ${want}`);
  }
  if (JSON.stringify((await pageDoc(p))?.edges) !== JSON.stringify(before.edges)) fail(where, 'a refused connection changed the edges');
  await axe(p, `${where} refused connection`);
  await p.keyboard.press('Escape');
  if (await p.$('[data-flow-connect-refused]')) fail(where, 'Escape did not dismiss the refused connection');
  await select(to);
  await p.click('[data-flow-remove]');
  if (!desktop) await closeAll();
}
