// The browser gate's landing section (scripts/audit-ui.mjs --only landing): in a real browser, at
// the width and theme it is given, the home page's hero copies the install line for the site it
// was served from (installLine, src/mcp/manifest.ts) and says so, the secondary call to action
// opens the live demo plate, the cinerama (src/ui/cinerama.ts, ADR 0023) shows one live plate per
// wing as the catalogue derives it, runs the centre plate, links every screen to its plate and
// moves by its buttons, its dots and the arrow keys (scripts/lib/audit-cinerama.mjs), pauses and
// plays, and neither plays nor runs its centre for a reader who asked for reduced motion; the
// demo's answer is the text the kernel's committed fixture gives, printed as the MCP server
// prints it; the delivery chain (src/landing/chain.ts) shows its four stages in order with the
// values this repository gives and links Chrome's WebMCP documentation. axe and overflow on the
// home page.
import { readFileSync } from 'node:fs';
import { installLine } from '../../src/mcp/manifest.ts';
import { CERTIFIED } from './mcp-certificates.mjs';
import { chainStages, checkChain, STAGE_TITLES } from '../../src/landing/chain.ts';
import { CARD_FILE, MCP_ENDPOINT, TOOLS_DIR, TOOLS_FILE } from '../../src/mcp-routes/routes.ts';
import { REPO } from '../../src/landing/proof.ts';
import { chainFacts } from './chain-facts.mjs';

import { auditCinerama } from './audit-cinerama.mjs';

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
const LANDING = '[data-cinerama="landing"]';
const centreOf = (p) => p.evaluate((s) => document.querySelector(`${s} [data-slide][data-offset="0"]`)?.getAttribute('data-slide'), LANDING);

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
      text: el.textContent.replace(/^\$/, ''), clipped: el.scrollWidth > el.clientWidth + 1,
      visible: el.checkVisibility() }));
    if (!box.visible || box.text !== want) fail(where, `the hero code box shows "${box.text}", not "${want}"`);
    if (box.clipped) fail(where, 'the hero install line is clipped: it does not wrap in its box');
    await p.evaluate(() => navigator.clipboard.writeText(''));
    await p.click('[data-landing-copy="hero"]');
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

    // the cinerama: derived, live, linked, keyed, maximised (scripts/lib/audit-cinerama.mjs)
    const n = await auditCinerama({ p, kind: 'landing', model, where: `${where} cinerama`, fail, walk: true, width });
    // its buttons and dots move it, wrapping at both ends; the clock is paused by auditCinerama
    const expectCentre = async (id, why) => {
      const ok = await p.waitForFunction(([s, w]) => document.querySelector(`${s} [data-slide][data-offset="0"]`)?.getAttribute('data-slide') === w,
        [LANDING, id], { timeout: 30000 }).then(() => true, () => false);
      if (!ok) fail(where, `${why}: ${await centreOf(p)} in the centre, not ${id}`);
    };
    const dots = p.locator(`${LANDING} [data-carousel-dot]`);
    if ((await dots.count()) !== n) fail(where, `the cinerama has ${await dots.count()} dots for ${n} slides`);
    await dots.nth(0).click();
    const first = await centreOf(p);
    const right = await p.evaluate((s) => document.querySelector(`${s} [data-slide][data-offset="1"]`)?.getAttribute('data-slide'), LANDING);
    const last = await p.evaluate((s) => document.querySelector(`${s} [data-slide][data-offset="-1"]`)?.getAttribute('data-slide'), LANDING);
    await p.click(`${LANDING} [data-carousel-step="1"]`);
    await expectCentre(right, 'the next button');
    await p.click(`${LANDING} [data-carousel-step="-1"]`);
    await expectCentre(first, 'the previous button');
    await p.click(`${LANDING} [data-carousel-step="-1"]`);
    await expectCentre(last, 'the previous button from the first slide');
    await dots.nth(0).click();
    await expectCentre(first, 'the first dot');
    if ((await p.locator(`${LANDING} [data-carousel-dot][aria-current="true"]`).count()) !== 1) fail(where, 'not exactly one dot is current');
    if ((await p.getAttribute(`${LANDING} [data-carousel-play]`, 'aria-label')) !== 'Play the carousel') fail(where, 'the pause button does not pause');
    await p.click(`${LANDING} [data-carousel-play]`);
    if ((await p.getAttribute(`${LANDING} [data-carousel-play]`, 'aria-label')) !== 'Pause the carousel') fail(where, 'the play button does not play');
    await p.click(`${LANDING} [data-carousel-play]`);

    // the demo: the answer the server prints for the kernel's reference request
    const envelope = JSON.parse(readFileSync('crates/algoglyph-kernels/fixtures/pathfinding/reference.summary.json', 'utf8'));
    await p.click('[data-landing-result] summary');
    if ((await p.textContent('[data-landing-result-text]')) !== serde(envelope.result)) fail(where, 'the demo\'s answer is not the fixture\'s text');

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
      if (!href?.endsWith('mcp-answers-certified.v1.md')) fail(where, `the certified card leads to ${href}, not the rule`);
    }
    if (shots) await p.locator('[data-landing-hero]').screenshot({ path: `${shots}/landing-${theme}-${width}.png` });

    // the secondary call to action opens the live demo plate
    const demo = await p.getAttribute('[data-landing-cta="demo"]', 'href');
    if (!demo?.startsWith('#/p/')) fail(where, `the demo button leads to ${demo}`);
    await p.click('[data-landing-cta="demo"]');
    await p.waitForFunction((h) => location.hash === h || location.hash.startsWith(`${h}?`), demo, { timeout: 30000 })
      .catch(() => fail(where, 'the demo button did not open the plate'));
    log(`${where}: hero copy, the cinerama's ${n} live slides, controls, keys, demo answer, the delivery chain and the demo plate checked`);
  } catch (e) {
    fail(where, `stopped: ${e.message.split('\n')[0]}`);
  }
  await p.close();

  // a reader who asked for reduced motion: the carousel does not play until they press play
  const still = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: 'reduce', serviceWorkers: 'block' });
  await still.addInitScript((t) => localStorage.setItem('color-theme', t), theme);
  const q = await page(still, `${where} reduced motion`);
  try {
    await q.goto(base);
    await q.waitForSelector(`${LANDING} [data-carousel-play]`);
    if ((await q.getAttribute(`${LANDING} [data-carousel-play]`, 'aria-label')) !== 'Play the carousel') fail(where, 'the carousel plays under reduced motion');
    // the centre screen mounts its plate paused: its first frame, never a running loop
    await q.waitForSelector(`${LANDING} [data-cinerama-live] canvas`, { timeout: 120000 });
    await q.waitForTimeout(500);
    const running = await q.getAttribute(`${LANDING} [data-cinerama-live]`, 'data-running');
    if (running !== 'false') fail(where, `the centre screen runs (${running}) under reduced motion`);
  } catch (e) {
    fail(where, `reduced motion stopped: ${e.message.split('\n')[0]}`);
  }
  await still.close();
}
