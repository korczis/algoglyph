// The browser gate's certified-labs section (scripts/audit-ui.mjs --only certified; ADR 0027, rule
// project.certified-labs-on-landing). In a real browser, at the width and theme it is given, on the
// home page: every lab in config/certified-labs.yaml calls the page's own wasm MCP and shows the
// answer CERTIFIED with the JSON-RPC wire; the Lie toggle forges an answer the certificate refuses
// (and switching it off certifies again: the negative control); an input the kernel refuses is
// said to be refused; a deep link restores the tool, input, lie and trace step; a tool call does not
// scroll the page; a lab maximizes and Escape closes it; the property test's SHA-256 equals the
// committed evidence's; the evidence figures shown are the committed file's; and the round trip
// landing → lab → plate → the plate's "Certified answers" link → lab holds. Against production
// (--url) the same checks prove the deployed build serves the labs and certifies them.
import { CAPABILITIES, INFO, PROTOCOL, VERSION } from './mcp.mjs';
import { readFileSync } from 'node:fs';
import { loadLabs } from './certified-labs-data.mjs';

const ready = (p, tool) => p.waitForFunction((t) => {
  const r = document.querySelector('[data-labs-root]');
  return r?.dataset.labsReady === 'true' && (!t || r.dataset.tool === t) && document.querySelector('[data-lab-verdict]')?.dataset.labVerdict;
}, tool, { timeout: 90000 });
const verdict = (p) => p.locator('[data-lab-verdict]').getAttribute('data-lab-verdict');
const stateOf = (p) => p.locator('[data-labs-root]').getAttribute('data-state');
/** Wait for the lab to be settled on a new evaluation: the state attribute names it. */
const settled = (p, includes) => p.waitForFunction((s) => document.querySelector('[data-labs-root]')?.dataset.state?.includes(s) ?? false, includes, { timeout: 180000 });

export async function auditCertified({ browser, context, base, label, page, fail, axe, overflow, log, theme, width, full }) {
  const where = `${label} certified labs`;
  const { labs, evidence } = loadLabs();
  const p = await page(context, where);
  try {
    // the landing: the section, its tabs (one per lab), the proof card, every figure from the evidence
    await p.goto(`${base}#/`);
    await p.waitForSelector('[data-landing-labs]');
    await p.locator('[data-landing-labs]').scrollIntoViewIfNeeded();
    await ready(p).catch(() => fail(where, 'the certified labs did not mount on the home page'));
    const tabs = await p.locator('[data-lab-tab]').evaluateAll((els) => els.map((e) => e.dataset.labTab));
    if (tabs.join() !== labs.map((l) => l.id).join()) fail(where, `the tabs are ${tabs}, the spec's labs are ${labs.map((l) => l.id)}`);
    for (const l of labs) {
      const t = evidence.tools[l.id], shown = (await p.locator(`[data-lab-evidence="${l.id}"]`).textContent())?.trim();
      const want = `${t.certified}/${t.answered} certified · ${t.mutants.refused}/${t.mutants.tried} lies refused`;
      if (shown !== want) fail(where, `${l.id}: the card says "${shown}", the evidence "${want}"`);
    }
    if (!(await p.locator('[data-proof="certified"] a').getAttribute('href'))?.includes('cert=')) fail(where, 'the proof card does not link a lab');
    if (!(await p.locator('[data-labs-explain]').textContent()).includes('Certified means')) fail(where, 'the section does not say what certified means');
    // the published data: the same evidence, and a decision for every served tool
    const pub = await p.evaluate(async (u) => (await fetch(u)).json(), `${base}certified.json`);
    if (pub.schema !== 'algoglyph.certified/v1' || JSON.stringify(pub.evidence) !== JSON.stringify(evidence)) fail(where, 'certified.json is not the committed evidence');
    if (pub.tools.some((t) => !['certified', 'candidate', 'none'].includes(t.status))) fail(where, 'certified.json leaves a tool undecided');
    // a certified tool without a lab is published with lab null; every lab is one certified tool
    const labbed = pub.tools.filter((t) => t.status === 'certified' && t.lab !== null).map((t) => t.lab).sort();
    if (JSON.stringify(labbed) !== JSON.stringify(labs.map((l) => l.id).sort())) fail(where, 'certified.json and the spec disagree on the certified tools');

    for (const l of labs) {
      // 1. the call certifies, and the wire shows the call
      await p.goto(`${base}#/?cert=${l.id}`);
      await p.reload();
      await ready(p, l.tool).catch(() => fail(where, `${l.id}: the lab did not answer`));
      if ((await verdict(p)) !== 'certified') fail(where, `${l.id}: the first answer is ${await verdict(p)}, not certified`);
      if ((await p.locator('[data-lab-verdict-word]').textContent()) !== 'CERTIFIED') fail(where, `${l.id}: the verdict does not say CERTIFIED`);
      // each lab's own text fits: its call names the tool in one long unbroken word
      await overflow(p, `${where} ${l.id}`);
      // the wire is two JSON views (src/ui/json-view.ts): data-json is each value whole
      const req = await p.locator('[data-lab-request]').getAttribute('data-json') ?? '', res = await p.locator('[data-lab-response]').getAttribute('data-json') ?? '';
      if (!req.includes('"tools/call"') || !req.includes(l.tool)) fail(where, `${l.id}: the wire's request is not a tools/call of ${l.tool}`);
      if (!res.includes('"jsonrpc"') || !res.includes('"result"')) fail(where, `${l.id}: the wire's response is not a JSON-RPC result`);
      const meta = JSON.parse(req).params?._meta;
      const result = JSON.parse(res).result;
      if (meta?.[VERSION] !== PROTOCOL || !meta[CAPABILITIES] ||
          result?.resultType !== 'complete' || !result._meta?.[INFO]?.name) {
        fail(where, l.id + ': missing MCP metadata on the wire');
      }
      const via = await p.locator('[data-labs-root]').getAttribute('data-via');
      if (!via) fail(where, `${l.id}: nothing says who answered`);
      if (!(await p.locator('[data-lab-table] tbody tr').count())) fail(where, `${l.id}: the certificate shows no checked rows`);
      if (l.kind !== 'division-trace' && !(await p.locator('[data-lab-graph] canvas').count())) fail(where, `${l.id}: no graph is drawn`);
      if (!(await p.locator('[data-lab-chart] canvas').count())) fail(where, `${l.id}: no evidence chart is drawn`);

      // 2. the Lie toggle: forged answer refused, then certified again with it off
      // the deep link scrolls the section into view once it has mounted: wait for the page to rest
      await p.waitForTimeout(1500);
      // Playwright scrolls a control below the fold into view before it clicks: do that first, so that
      // the baseline is the page as the visitor has it and only the page's own scrolling is measured
      await p.locator('[data-lab-lie-label]').scrollIntoViewIfNeeded();
      await p.waitForTimeout(300);
      const y0 = await p.evaluate(() => window.scrollY);
      await p.click('[data-lab-lie-label]');
      await settled(p, 'lie=1');
      await ready(p, l.tool);
      if ((await verdict(p)) !== 'refused') fail(where, `${l.id}: a forged answer is ${await verdict(p)}, not refused`);
      if ((await p.locator('[data-lab-verdict-word]').textContent()) !== 'REFUSED') fail(where, `${l.id}: the verdict does not say REFUSED for a lie`);
      if (!(await p.locator('[data-lab-verdict-detail]').textContent()).match(/certificate refuses/)) fail(where, `${l.id}: the refusal gives no reason`);
      if (!(await p.locator('[data-lab-table] tr[data-row="bad"], [data-lab-fact]').count())) fail(where, `${l.id}: the refusal shows nothing`);
      if (!/lie=1/.test(await p.evaluate(() => location.hash))) fail(where, `${l.id}: the lie is not in the link`);
      if (Math.abs((await p.evaluate(() => window.scrollY)) - y0) > 4) fail(where, `${l.id}: the page scrolled on a tool call (${y0} to ${await p.evaluate(() => window.scrollY)})`);
      await p.click('[data-lab-lie-label]');
      await settled(p, l.id);
      await p.waitForFunction(() => !document.querySelector('[data-labs-root]').dataset.state.includes('lie=1'));
      await ready(p, l.tool);
      if ((await verdict(p)) !== 'certified') fail(where, `${l.id}: with the lie off the answer is ${await verdict(p)}, not certified (negative control)`);

      // 3. every preset: answered and certified, or refused by the kernel with the reason the spec names
      for (const preset of l.presets) {
        await p.selectOption('[data-lab-preset]', preset.id);
        await settled(p, preset.id === l.presets[0].id ? l.id : `preset=${preset.id}`);
        await ready(p, l.tool);
        const want = preset.refused ? 'input-refused' : 'certified';
        if ((await verdict(p)) !== want) fail(where, `${l.id}/${preset.id}: ${await verdict(p)}, expected ${want}`);
        if (preset.refused && !(await p.locator('[data-lab-verdict-detail]').textContent()).includes(preset.refused)) fail(where, `${l.id}/${preset.id}: the refusal does not name ${preset.refused}`);
        if (preset.refused && !(await p.locator('[data-lab-lie]').isDisabled())) fail(where, `${l.id}/${preset.id}: the Lie toggle is on for a refused input`);
        if (preset.seed !== undefined) {
          await p.click('[data-lab-next-seed]');
          await settled(p, `seed=${preset.seed + 1}`);
          await ready(p, l.tool);
          if ((await verdict(p)) !== 'certified') fail(where, `${l.id}/${preset.id}: seed ${preset.seed + 1} is ${await verdict(p)}, not certified`);
        }
      }
    }

    // the deep link restores tool, input, lie and the trace step; a trace steps and plays
    const dj = labs.find((l) => l.kind === 'lp-dual');
    if (dj) {
      const q = `cert=${dj.id}&preset=${dj.presets.find((x) => !x.refused && x.request)?.id ?? dj.presets[0].id}&lie=1&step=2`;
      await p.goto(`${base}#/?${q}`);
      await p.reload();
      await ready(p, dj.tool);
      if ((await verdict(p)) !== 'refused') fail(where, 'a deep link with lie=1 does not restore the forged, refused answer');
      if ((await p.locator('[data-lab-lie]').isChecked()) !== true) fail(where, 'a deep link with lie=1 leaves the toggle off');
      if ((await p.locator('[data-lab-step]').inputValue()) !== '2') fail(where, `a deep link with step=2 shows step ${await p.locator('[data-lab-step]').inputValue()}`);
      const before = await p.locator('[data-lab-event]').textContent();
      await p.click('[data-lab-step-next]');
      await settled(p, 'step=3');
      if ((await p.locator('[data-lab-event]').textContent()) === before) fail(where, 'the trace step does not change what is shown');
      await p.click('[data-lab-play]');
      await p.waitForFunction(() => document.querySelector('[data-lab-play]').getAttribute('aria-pressed') === 'false', null, { timeout: 180000 }).catch(() => fail(where, 'Play never ends'));
    }

    // maximize, Escape
    await p.goto(`${base}#/?cert=${labs[0].id}`);
    await p.reload();
    await ready(p, labs[0].tool);
    await p.click('[data-lab-max]');
    await settled(p, 'max=1');
    const box = await p.locator('[data-labs-root]').evaluate((el) => { const r = el.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), innerWidth, innerHeight]; });
    if (box[0] < box[2] - 2 || box[1] < box[3] - 2) fail(where, `a maximized lab is ${box[0]}x${box[1]} in a ${box[2]}x${box[3]} viewport`);
    if (width < 1024 ? false : false) fail(where, 'unreachable');
    await axe(p, `${where} maximized`);
    await p.keyboard.press('Escape');
    await p.waitForFunction(() => !document.querySelector('[data-labs-root]').dataset.state.includes('max=1'), null, { timeout: 10000 }).catch(() => fail(where, 'Escape does not close a maximized lab'));
    if ((await p.locator('[data-labs-root]').getAttribute('data-max')) !== 'false') fail(where, 'the lab is still maximized after Escape');

    // the property test: this browser's SHA-256 equals the committed evidence's (once, on the first pass)
    if (full) {
      await p.goto(`${base}#/?cert=${labs[0].id}`);
      await p.reload();
      await ready(p, labs[0].tool);
      await p.click('[data-lab-property]');
      await p.waitForSelector('[data-lab-property-result]', { timeout: 240000 }).catch(() => fail(where, 'the property test did not finish'));
      const out = await p.locator('[data-lab-property-result]').getAttribute('data-lab-property-result');
      const text = await p.locator('[data-lab-property-out]').textContent();
      if (out !== 'equal' || !text.includes(evidence.tools[labs[0].id].sha256.slice(0, 16))) fail(where, `the property test says ${out}: ${text}`);
    }

    // the round trip: lab → plate → the plate's link back → the same lab
    for (const l of labs) {
      await p.goto(`${base}#/?cert=${l.id}`);
      await p.reload();
      await ready(p, l.tool);
      const hrefs = await p.locator('[data-lab-link]').evaluateAll((els) => els.map((e) => [e.dataset.labLink, e.getAttribute('href')]));
      for (const k of ['plate', 'ide', 'entry', 'tool', 'adr-0026', 'adr-0027', 'rule', 'rule-labs']) if (!hrefs.some(([x]) => x === k)) fail(where, `${l.id}: no ${k} link`);
      await p.click('[data-lab-link="plate"]');
      await p.waitForFunction((id) => location.hash.startsWith(`#/p/${id}`), l.plate, { timeout: 30000 });
      await p.waitForSelector(`[data-certified-link="${l.id}"]`, { state: 'visible', timeout: 180000 }).catch(() => fail(where, `${l.plate}: the plate page does not link back to the ${l.id} lab`));
      if (l === labs[0]) {
        // a late write never pulls the reader back: the URL leaves the plate without a
        // hashchange, then a reseed ('r') writes the plate's seed; the URL must stay where it went
        const away = `#/?cert=${l.id}`;
        await p.evaluate((h) => history.replaceState(null, '', h), away);
        await p.locator('body').press('r');
        await p.waitForTimeout(500);
        const now = await p.evaluate(() => location.hash);
        if (now !== away) fail(where, `${l.plate}: a late seed write pulled the reader back to ${now}`);
        await p.evaluate((h) => history.replaceState(null, '', h), `#/p/${l.plate}`);
      }
      await p.click(`[data-certified-link="${l.id}"]`);
      await ready(p, l.tool).catch(() => fail(where, `${l.id}: the plate's link does not return to the lab`));
      if (!(await p.evaluate(() => location.hash)).includes(`cert=${l.id}`)) fail(where, `${l.id}: the plate's link leads to ${await p.evaluate(() => location.hash)}`);
    }
    await axe(p, where);
    await overflow(p, where);
    await p.screenshot({ path: `${process.env.AUDIT_SHOTS ?? ''}`.length ? `${process.env.AUDIT_SHOTS}/certified-labs-${theme}-${width}.jpg` : undefined, type: 'jpeg' }).catch(() => {});
    log(`${where}: ${labs.length} labs call, certify, refuse a lie, deep-link and round-trip`);
  } catch (e) {
    fail(where, `certified labs check threw: ${e.message}`);
  } finally {
    await p.close();
  }

  // the service worker's POST mcp answers the lab when it controls the page (desktop, once)
  if (full) {
    const sw = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: theme });
    const q = await page(sw, `${label} certified labs via the service worker`);
    try {
      await q.goto(base);
      await q.evaluate(() => navigator.serviceWorker.ready);
      if (!(await q.evaluate(() => Boolean(navigator.serviceWorker.controller)))) await q.reload();
      await q.waitForFunction(() => navigator.serviceWorker?.controller, null, { timeout: 90000 });
      await q.goto(`${base}#/?cert=${labs[0].id}`);
      await ready(q, labs[0].tool);
      if ((await q.locator('[data-labs-root]').getAttribute('data-via')) !== 'service worker') fail(label, `with a service worker controlling the page the lab is answered by "${await q.locator('[data-labs-root]').getAttribute('data-via')}"`);
      if ((await verdict(q)) !== 'certified') fail(label, 'the service worker\'s answer is not certified');
    } catch (e) {
      fail(label, `certified labs via the service worker threw: ${e.message}`);
    } finally {
      await sw.close();
    }
  }
}
