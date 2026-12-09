// The browser gate's landing section (scripts/audit-ui.mjs --only landing): in a real browser, at
// the width and theme it is given, the home page's hero copies the install line for the site it
// was served from (installLine, src/mcp/manifest.ts) and says so, the secondary call to action
// opens the live demo plate, the carousel (src/landing/carousel.ts) moves by its buttons, its dots
// and the arrow keys, pauses and plays, draws the shown plate, and does not play for a reader who
// asked for reduced motion; the demo's answer is the text the kernel's committed fixture gives,
// printed as the MCP server prints it; the delivery chain (src/landing/chain.ts) shows its four
// stages in order with the values this repository gives and links Chrome's WebMCP documentation.
// axe and overflow on the home page.
// The shown slide runs its plate live (src/core/wall.ts): its canvas changes between two samples
// a second apart, the next slide's plate replaces it (never two at once), the slide opens its
// plate, and under reduced motion the slide is a still frame until Run live is pressed.
import { readFileSync } from 'node:fs';
import { installLine } from '../../src/mcp/manifest.ts';
import { CERTIFIED } from './mcp-certificates.mjs';
import { chainStages, checkChain, STAGE_TITLES } from '../../src/landing/chain.ts';
import { CARD_FILE, MCP_ENDPOINT, TOOLS_DIR, TOOLS_FILE } from '../../src/mcp-routes/routes.ts';
import { REPO } from '../../src/landing/proof.ts';
import { chainFacts } from './chain-facts.mjs';

/** The plates the carousel runs now (window.__carousel, the wall of src/main.ts runSlide). */
const running = (p) => p.evaluate(() => window.__carousel?.running ?? []);
/** The id of the slide shown. */
const current = (p) => p.locator('[data-carousel-landing] [data-slide]').evaluateAll((els) => els
  .find((el) => el.checkVisibility())?.getAttribute('data-slide') ?? '');
/** Wait until the shown slide `id` runs alone, with a canvas in its host. */
const runsAlone = (p, id) => p.waitForFunction((x) => {
  const r = window.__carousel?.running ?? [];
  return r.length === 1 && r[0] === x
    && document.querySelector(`[data-carousel-landing] [data-slide="${CSS.escape(x)}"] [data-live] canvas`);
}, id, { timeout: 60000 }).then(() => true, () => false);

/** Two pictures of the running slide a second apart: a plate that runs draws different frames. */
async function moves(p, id) {
  const host = p.locator(`[data-carousel-landing] [data-slide="${id}"] [data-live]`);
  const a = await host.screenshot();
  await p.waitForTimeout(1000);
  const b = await host.screenshot();
  return !a.equals(b);
}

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
const shown = (p) => p.locator('[data-carousel-landing] [data-slide]').evaluateAll((els) => els
  .filter((el) => el.checkVisibility()).map((el) => el.getAttribute('aria-label')));

export async function auditLanding({ browser, context, base, label, page, fail, axe, overflow, log, shots, theme, width }) {
  const where = `${label} landing`;
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(base).origin });
  const p = await page(context, where);
  try {
    await p.goto(base);
    await p.waitForSelector('[data-landing-hero]');
    const want = installLine(base);
    if ((await p.inputValue('#install-hero')) !== want) fail(where, `the hero shows "${await p.inputValue('#install-hero')}", not "${want}"`);
    await p.click('[data-landing-cta="install"]');
    await p.waitForFunction(() => document.querySelector('[data-landing-status]')?.textContent?.startsWith('Copied'), null, { timeout: 10000 })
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

    // the carousel: one slide shown, moved by next, previous, a dot and the arrow keys
    const n = await p.locator('[data-carousel-landing] [data-slide]').count();
    if (n < 2) fail(where, `the carousel has ${n} slide(s)`);
    // pause first, so the clock never moves a slide under the checks
    if ((await p.getAttribute('[data-carousel-play]', 'aria-label')) === 'Pause the carousel') await p.click('[data-carousel-play]');
    if ((await p.getAttribute('[data-carousel-play]', 'aria-label')) !== 'Play the carousel') fail(where, 'the pause button does not pause');
    // a slide is shown once Alpine has rendered the move: wait for it rather than read at once
    const expectSlide = async (k, why) => {
      const ok = await p.waitForFunction((want) => {
        const on = [...document.querySelectorAll('[data-carousel-landing] [data-slide]')].filter((el) => el.checkVisibility());
        return on.length === 1 && on[0].getAttribute('aria-label')?.startsWith(want);
      }, `${k} of ${n}:`, { timeout: 5000 }).then(() => true, () => false);
      if (!ok) fail(where, `${why}: ${JSON.stringify(await shown(p))} shown, not slide ${k} of ${n}`);
    };
    await p.locator('[data-carousel-dot]').nth(0).click();
    await expectSlide(1, 'the first dot');
    await p.click('[data-carousel-step="1"]');
    await expectSlide(2, 'the next button');
    await p.click('[data-carousel-step="-1"]');
    await expectSlide(1, 'the previous button');
    await p.focus('[data-carousel-step="1"]');
    await p.keyboard.press('ArrowLeft');
    await expectSlide(n, 'the left arrow from the first slide');
    await p.keyboard.press('ArrowRight');
    await expectSlide(1, 'the right arrow from the last slide');
    await p.locator('[data-carousel-dot]').nth(1).click();
    await expectSlide(2, 'the second dot');
    if ((await p.locator('[data-carousel-dot][aria-current="true"]').count()) !== 1) fail(where, 'not exactly one dot is current');
    // the shown plate draws itself in the browser
    await p.waitForFunction(() => [...document.querySelectorAll('[data-carousel-landing] [data-thumb]')]
      .filter((t) => t.checkVisibility()).every((t) => t.querySelector('img')?.getAttribute('src')?.startsWith('data:image')),
    null, { timeout: 120000 }).catch(() => fail(where, 'the shown slide has no picture'));

    // the shown slide runs its plate live, alone; the next one replaces it; the caption says so
    const first = await current(p);
    if (!(await runsAlone(p, first))) fail(where, `the shown slide ${first} does not run its plate (running: ${JSON.stringify(await running(p))})`);
    else if (!(await moves(p, first))) fail(where, `the shown slide ${first} is a still picture: two samples a second apart are the same`);
    if (!(await p.textContent('[data-carousel-caption]'))?.startsWith('The plate shown runs live')) fail(where, 'the caption does not say the shown plate runs live');
    await p.click('[data-carousel-step="1"]');
    // Alpine shows the next slide after the click: wait for it rather than read at once
    const next = await p.waitForFunction((f) => {
      const on = [...document.querySelectorAll('[data-carousel-landing] [data-slide]')].find((el) => el.checkVisibility());
      const id = on?.getAttribute('data-slide');
      return id && id !== f ? id : null;
    }, first, { timeout: 30000 }).then((h) => h.jsonValue(), () => first);
    if (next === first) fail(where, 'the next button did not move the carousel');
    if (!(await runsAlone(p, next))) fail(where, `the next slide ${next} does not run alone (running: ${JSON.stringify(await running(p))})`);
    if (await p.locator(`[data-carousel-landing] [data-slide="${first}"] [data-live] canvas`).count()) fail(where, `the previous slide ${first} kept its plate`);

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
    await p.waitForFunction((h) => location.hash === h, demo, { timeout: 10000 })
      .catch(() => fail(where, 'the demo button did not open the plate'));
    // the shown slide is a link to its plate
    await p.goto(base);
    await p.waitForSelector('[data-carousel-landing] [data-slide]');
    const slideId = await current(p);
    await p.locator(`[data-carousel-landing] [data-slide="${slideId}"] a[href]`).click();
    await p.waitForFunction((h) => location.hash.startsWith(h), `#/p/${slideId}`, { timeout: 30000 })
      .catch(() => fail(where, `the shown slide did not open #/p/${slideId}`));
    const freed = await p.waitForFunction(() => (window.__carousel?.running ?? []).length === 0, null, { timeout: 30000 }).then(() => true, () => false);
    if (!freed) fail(where, `the carousel kept ${JSON.stringify(await running(p))} running after its page was left`);
    log(`${where}: hero copy, ${n} slides, controls, keys, the shown plate live and alone, demo answer, the delivery chain and plates checked`);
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
    await q.waitForSelector('[data-carousel-play]');
    if ((await q.getAttribute('[data-carousel-play]', 'aria-label')) !== 'Play the carousel') fail(where, 'the carousel plays under reduced motion');
    // a still frame, said to be one, until the reader presses Run live
    const id = await current(q);
    await q.waitForFunction((x) => document.querySelector(`[data-carousel-landing] [data-slide="${CSS.escape(x)}"] img`)?.getAttribute('src')?.startsWith('data:image'), id, { timeout: 120000 })
      .catch(() => fail(where, 'reduced motion: the shown slide has no still frame'));
    if ((await running(q)).length || await q.locator(`[data-slide="${id}"] [data-live] canvas`).count()) fail(where, 'reduced motion: the shown plate runs before the reader asks');
    if (!(await q.textContent('[data-carousel-caption]'))?.startsWith('Still frames')) fail(where, 'reduced motion: the caption does not say the slides are still frames');
    await q.click('[data-carousel-run]');
    if (!(await runsAlone(q, id))) fail(where, 'reduced motion: Run live did not start the shown plate');
  } catch (e) {
    fail(where, `reduced motion stopped: ${e.message.split('\n')[0]}`);
  }
  await still.close();
}
