// The browser gate's landing section (scripts/audit-ui.mjs --only landing): in a real browser, at
// the width and theme it is given, the home page's hero copies the install line for the site it
// was served from (installLine, src/mcp/manifest.ts) and says so, the secondary call to action
// opens the live demo plate, the wing gallery (src/ui/wing-gallery.ts, ADR 0029) shows every wing as
// the catalogue derives it, moves nothing until the reader acts, runs a card's plate on focus,
// pointer or Run, and opens a wing's full view (scripts/lib/audit-wing-gallery.mjs), also for a
// reader who asked for reduced motion; the demo's answer is the text the kernel's committed
// fixture gives, printed as the MCP server prints it; the delivery chain (src/landing/chain.ts)
// shows its four stages in order with the values this repository gives and links Chrome's WebMCP
// documentation. axe and overflow on the home page.
import { readFileSync } from 'node:fs';
import { installLine } from '../../src/mcp/manifest.ts';
import { CERTIFIED } from './mcp-certificates.mjs';
import { chainStages, checkChain, STAGE_TITLES } from '../../src/landing/chain.ts';
import { CARD_FILE, MCP_ENDPOINT, TOOLS_DIR, TOOLS_FILE } from '../../src/mcp-routes/routes.ts';
import { REPO } from '../../src/landing/proof.ts';
import { chainFacts } from './chain-facts.mjs';

import { auditHero, auditWingGallery } from './audit-wing-gallery.mjs';

/** A value printed as serde_json prints a `Value`: compact, every object's keys in byte order. */
function serde(v) {
  if (Array.isArray(v)) return `[${v.map(serde).join(',')}]`;
  if (v && typeof v === 'object') {
    const keys = Object.keys(v).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${keys.map((k) => `${JSON.stringify(k)}:${serde(v[k])}`).join(',')}}`;
  }
  return JSON.stringify(v);
}

const clipboard = (p) => p.evaluate(() => navigator.clipboard.readText());

export async function auditLanding({ browser, context, base, label, page, fail, axe, overflow, log, shots, theme, width, model }) {
  const where = `${label} landing`;
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(base).origin });
  const p = await page(context, where);
  try {
    await p.goto(base);
    await p.waitForSelector('[data-landing-hero]');
    const want = installLine(base);
    if ((await p.inputValue('#install-hero')) !== want) fail(where, `the hero shows "${await p.inputValue('#install-hero')}", not "${want}"`);
    await p.click('[data-landing-cta="install"]');
    await p.waitForFunction(() => document.querySelector('[data-landing-status]')?.textContent?.startsWith('Copied'), null, { timeout: 30000 })
      .catch(() => fail(where, 'the hero does not say the line was copied'));
    if ((await clipboard(p)) !== want) fail(where, `the hero copied "${await clipboard(p)}", not the line`);
    // the line is shown whole at every width (wrapped, never clipped) and has a copy button of its own
    const box = await p.locator('[data-landing-install-code]').evaluate((el) => ({
      text: el.textContent, clipped: el.scrollWidth > el.clientWidth + 1,
      visible: el.checkVisibility() }));
    if (!box.visible || box.text !== want) fail(where, `the hero code box shows "${box.text}", not "${want}"`);
    if (box.clipped) fail(where, 'the hero install line is clipped: it does not wrap in its box');
    await p.evaluate(() => navigator.clipboard.writeText(''));
    await p.locator('[data-shell-block]', { has: p.locator('[data-landing-install-code]') }).locator('[data-shell-copy]').click();
    if ((await clipboard(p)) !== want) fail(where, `the code box's copy button copied "${await clipboard(p)}", not the line`);

    // the sidebar: every wing drawn like the links above it, a ring derived from its live share and a count chip
    const wings = await p.locator('[data-sidebar-wing]').evaluateAll((els) => els.map((el) => ({
      title: el.textContent.trim().replace(/\s+/g, ' ').slice(0, 40),
      ring: el.querySelector('[data-sidebar-ring] [stroke-dasharray]')?.getAttribute('stroke-dasharray') ?? null })));
    if (!wings.length) fail(where, 'the sidebar lists no wing');
    for (const w of wings) if (!/^\d+ 100$/.test(w.ring ?? '')) fail(where, `the sidebar wing "${w.title}" has no derived ring (${w.ring})`);
    // every count chip (the collection, each wing, each shelf) says live / catalogued, never a bare number
    const counts = await p.locator('[data-sidebar-count]').evaluateAll((els) => els.map((el) => el.textContent.trim()));
    if (counts.length <= wings.length) fail(where, `the sidebar has ${counts.length} count chip(s) for ${wings.length} wing(s)`);
    for (const c of counts) {
      const m = /^(\d+) \/ (\d+)$/.exec(c);
      if (!m || +m[1] > +m[2]) fail(where, `a sidebar count chip says "${c}", not live / catalogued`);
    }

    // the callable and the complete figure: each its facet's members of the live entries, leading to their page
    const live = model.entries.filter((e) => e.status === 'live').length;
    for (const [key, from] of [['callable', 'served-tools'], ['complete', 'complete']]) {
      const facet = model.facets.find((f) => f.from === from);
      const fact = p.locator(`[data-fact="${key}"]`);
      const shown = (await fact.innerText()).replace(/\s+/g, ' ');
      if (!shown.includes(`${facet.entries.length} `) || !shown.includes(`of ${live} live`)) fail(where, `the ${key} card says "${shown}", not ${facet.entries.length} of ${live}`);
      const to = await fact.locator('a').getAttribute('href');
      if (to !== `#/${facet.id}`) fail(where, `the ${key} card opens ${to}, not #/${facet.id}`);
    }

    // the wing gallery: every wing at once, nothing moving unprompted, keys, pointer, full view
    // (scripts/lib/audit-wing-gallery.mjs)
    const n = await auditWingGallery({ p, model, where: `${where} wing gallery`, fail, axe, overflow, base });
    await auditHero({ p, model, where: `${where} hero plate`, fail });
    await p.waitForSelector('[data-landing-result] summary');
    if (shots) await p.locator('[data-landing-wings]').screenshot({ path: `${shots}/wings-${theme}-${width}.png` });

    // the demo: the answer the server prints for the kernel's reference request
    const envelope = JSON.parse(readFileSync('crates/algoglyph-kernels/fixtures/pathfinding/reference.summary.json', 'utf8'));
    // the demo: its answer is a JSON view mounted when the panel opens; in Compact it is the
    // server's bytes, whatever mode the reader keeps for the rest
    await p.click('[data-landing-result] summary');
    const view = p.locator('[data-landing-result-text]');
    await view.waitFor({ state: 'visible', timeout: 30000 }).catch(() => fail(where, 'the demo\'s answer opened no JSON view'));
    if (serde(JSON.parse((await view.getAttribute('data-json')) ?? 'null')) !== serde(envelope.result)) fail(where, 'the demo\'s answer is not the fixture\'s value');
    await view.locator('[data-json-mode-btn="compact"]').click();
    if ((await view.locator('.cm-content').textContent()) !== serde(envelope.result)) fail(where, 'the demo\'s answer in Compact is not the fixture\'s text');

    // the delivery chain: Rust → WebAssembly → derived Pages (MCP) → GitHub Pages, as the repository says
    await p.locator('[data-landing-chain]').scrollIntoViewIfNeeded();
    const stages = chainStages(chainFacts(process.cwd()), { manifest: 'capabilities.json', card: CARD_FILE,
      tools: TOOLS_FILE, toolsDir: TOOLS_DIR, endpoint: MCP_ENDPOINT }, '', REPO);
    const got = await p.locator('[data-landing-chain]').evaluate((el) => ({
      visible: el.checkVisibility(),
      stages: [...el.querySelectorAll('[data-chain-stage]')].map((li) => ({ key: li.dataset.chainStage,
        title: li.querySelector('[data-chain-title]')?.textContent, value: li.querySelector('[data-chain-value]')?.textContent })),
      text: `${el.innerText} ${el.querySelector('[data-chain-webmcp]')?.href ?? ''}` }));
    if (!got.visible) fail(where, 'the delivery chain is not shown');
    const show = (xs) => JSON.stringify(xs.map((x) => [x.key, x.title, x.value]));
    if (show(got.stages) !== show(stages)) fail(where, `the chain shows ${show(got.stages)}, not ${show(stages)}`);
    for (const f of checkChain(got.text, STAGE_TITLES)) fail(where, `the chain section: ${f}`);

    await axe(p, where);
    await overflow(p, where);
    // the proof shows the certified MCP tools as scripts/lib/mcp-certificates.mjs counts them (ADR 0026)
    const cert = p.locator('[data-proof="certified"]');
    if (!(await cert.count())) fail(where, 'the proof has no certified-tools card');
    else {
      const text = await cert.innerText();
      if (!text.includes(String(Object.keys(CERTIFIED).length))) fail(where, `the certified card says "${text.replace(/\s+/g, ' ')}", not ${Object.keys(CERTIFIED).length}`);
      const href = await cert.locator('a').first().getAttribute('href').catch(() => null);
      // with the certified labs on the page the card leads to the first lab (ADR 0027), whose page links the rule
      if (!/#\/\?cert=[a-z][a-z0-9-]*$/.test(href ?? '') && !href?.endsWith('mcp-answers-certified.v1.md')) fail(where, `the certified card leads to ${href}, not a lab or the rule`);
    }
    if (shots) await p.locator('[data-landing-hero]').screenshot({ path: `${shots}/landing-${theme}-${width}.png` });

    // the secondary call to action opens the live demo plate
    const demo = await p.getAttribute('[data-landing-cta="demo"]', 'href');
    if (!demo?.startsWith('#/p/')) fail(where, `the demo button leads to ${demo}`);
    await p.click('[data-landing-cta="demo"]');
    await p.waitForFunction((h) => location.hash === h || location.hash.startsWith(`${h}?`), demo, { timeout: 30000 })
      .catch(() => fail(where, 'the demo button did not open the plate'));
    log(`${where}: hero copy, the ${n} wing cards, keys, full view, demo answer, the delivery chain and the demo plate checked`);
  } catch (e) {
    fail(where, `stopped: ${e.message.split('\n')[0]}`);
  }
  await p.close();

  // a reader who asked for reduced motion: a card mounts its plate paused until they run it
  const still = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: 'reduce', serviceWorkers: 'block' });
  await still.addInitScript((t) => localStorage.setItem('color-theme', t), theme);
  const q = await page(still, `${where} reduced motion`);
  try {
    await q.goto(base);
    await auditWingGallery({ p: q, model, where: `${where} reduced motion`, fail, axe, overflow, base, reduced: true });
    await auditHero({ p: q, model, where: `${where} reduced motion hero`, fail, reduced: true });
  } catch (e) {
    fail(where, `reduced motion stopped: ${e.message.split('\n').slice(0, 3).join(' ')}`);
  }
  await still.close();
}
