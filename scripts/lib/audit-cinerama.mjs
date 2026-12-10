// The browser gate's cinerama checks (src/ui/cinerama.ts, ADR 0023), shared by the landing section
// (scripts/lib/audit-landing.mjs) and the wings section (scripts/audit-ui.mjs): in a real browser,
// at the theme and width the pass is given, the strip shows three or more screens turned on a
// curve, every screen is a link to its plate, the caption links the plate, its code and its MCP
// tools, what it shows is what the catalogue model derives (one live plate per wing in the wings'
// order, or every live plate of a node, each with its wing's live/total fraction), the centre
// screen's canvas is animating (its pixels change between two frames), the arrow keys move it and
// Enter opens it, the full view fills the viewport and Escape gives it back, a click opens the
// plate, and on the plate's page the strip runs nothing.

const counter = (p, sel) => p.locator(`${sel} [data-cinerama-counter]`).textContent()
  .then((t) => { const m = /^(\d+) \/ (\d+)$/.exec(t?.trim() ?? ''); return m ? { i: Number(m[1]), n: Number(m[2]) } : null; });
const centre = (p, sel) => p.evaluate((s) => document.querySelector(`${s} [data-slide][data-offset="0"]`)?.getAttribute('data-slide') ?? null, sel);
const caption = (p, sel) => p.evaluate((s) => {
  const c = document.querySelector(`${s} [data-cinerama-caption]`);
  return {
    wing: c?.querySelector('[data-cinerama-wing]')?.getAttribute('data-cinerama-wing') ?? null,
    fraction: c?.querySelector('[data-cinerama-fraction]')?.getAttribute('data-cinerama-fraction') ?? null,
    links: [...(c?.querySelectorAll('[data-cinerama-link]') ?? [])].map((a) => ({ kind: a.getAttribute('data-cinerama-link'), href: a.getAttribute('href') })),
  };
}, sel);

/** Move by a key and wait until the centre is `want` (the strip re-poses on the next frame). */
async function moveTo(p, sel, key, want) {
  await p.keyboard.press(key);
  return p.waitForFunction(([s, w]) => document.querySelector(`${s} [data-slide][data-offset="0"]`)?.getAttribute('data-slide') === w,
    [sel, want], { timeout: 30000 }).then(() => true, () => false);
}

/** Two pictures of the centre's live canvas, `gap` ms apart, differ: the plate is running. */
async function animating(p, sel, tries = 6, gap = 1200) {
  // a clipped picture of the page where the canvas is: a locator's screenshot waits for the
  // element to hold still, which a running canvas under load may never do (light 1440 px, 2026-12-09)
  const shot = async () => {
    const r = await p.evaluate((s) => {
      const b = document.querySelector(`${s} [data-cinerama-live]`)?.getBoundingClientRect();
      return b && b.width > 0 ? { x: b.x, y: b.y, width: b.width, height: b.height } : null;
    }, sel);
    return r ? p.screenshot({ clip: r, animations: 'allow', timeout: 30000 }).catch(() => null) : null;
  };
  const ok = await p.waitForFunction((s) => document.querySelector(`${s} [data-cinerama-live] canvas`)
    && document.querySelector(`${s} [data-cinerama-live]`)?.getAttribute('data-running') === 'true', sel, { timeout: 120000 })
    .then(() => true, () => false);
  if (!ok) return 'the centre screen never started its plate';
  await p.locator(`${sel} [data-cinerama-live]`).scrollIntoViewIfNeeded();
  for (let t = 0; t < tries; t++) {
    const a = await shot();
    await p.waitForTimeout(gap);
    const b = await shot();
    if (a && b && !a.equals(b)) return null;
  }
  return `the centre screen's canvas did not change over ${tries} pairs of frames ${gap} ms apart`;
}

/**
 * Judge one cinerama on page `p`. `kind` 'landing' expects one live plate per wing in the wings'
 * order; 'node' expects every live plate under `nodeKey`. `walk` steps through every slide (the
 * landing's are few); otherwise the derivation is judged on the slides the keys reach.
 */
export async function auditCinerama({ p, kind, nodeKey = '', model, where, fail, walk, width }) {
  const sel = `[data-cinerama="${kind}"]`;
  await p.waitForSelector(`${sel} [data-slide][data-offset="0"]`, { timeout: 60000 });
  // hold the clock first, so it never moves a screen under the checks
  const play = p.locator(`${sel} [data-carousel-play]`);
  if ((await play.count()) && (await play.getAttribute('aria-label')) === 'Pause the carousel') await play.click();

  // what the catalogue model derives
  const nodes = new Map(model.nodes.map((n) => [n.key, n]));
  const liveUnder = (key) => model.entries.filter((e) => e.status === 'live'
    && (e.taxonomy === key || e.taxonomy.startsWith(`${key}/`)));
  const expected = kind === 'landing'
    ? model.roots.filter((r) => liveUnder(r).length).map((r) => ({ wing: r, ids: liveUnder(r).map((e) => e.id) }))
    : liveUnder(nodeKey).map((e) => ({ wing: e.path[0], ids: [e.id] }));
  const fractionOf = (key) => { const n = nodes.get(key); return n ? `${n.live}/${n.live + n.planned}` : null; };

  const c = await counter(p, sel);
  if (!c) { fail(where, 'the cinerama has no "i / n" counter'); return; }
  if (c.n !== expected.length) fail(where, `the cinerama has ${c.n} slides, the catalogue derives ${expected.length}`);
  if (c.n < 3) { fail(where, `the cinerama has ${c.n} slide(s): too few for a strip`); return; }

  // the strip: three or more screens, the centre flat and its neighbours turned on the curve, each
  // a link to its plate
  const screens = await p.locator(`${sel} [data-slide]`).evaluateAll((els) => els.map((el) => ({
    id: el.getAttribute('data-slide'), offset: Number(el.getAttribute('data-offset')),
    href: el.querySelector('[data-cinerama-open]')?.getAttribute('href') ?? null,
    // the declared pose, not the computed one: a screen still in its transition from the centre
    // computes as a flat matrix for a frame (the landing's clock had just moved it)
    turned: /rotateY\((-?[1-9]\d*(\.\d+)?)deg\)/.test(el.style.transform),
  })));
  if (screens.length < 3) fail(where, `the strip shows ${screens.length} screen(s), not three or more`);
  for (const s of screens) {
    if (s.href !== `#/p/${s.id}`) fail(where, `screen ${s.id} links to ${s.href}, not its plate`);
    if (s.offset !== 0 && !s.turned) fail(where, `screen ${s.id} at ${s.offset} is not turned on the curve`);
  }
  const wide = width >= 640;
  if (wide && !screens.some((s) => Math.abs(s.offset) === 2)) fail(where, 'a wide strip shows no second neighbour');

  // the derivation, slide by slide: the centre, its wing badge, its fraction and its links
  await p.locator(sel).focus();
  const steps = walk ? c.n : Math.min(c.n, 3);
  for (let k = 0; k < steps; k++) {
    const want = expected[(c.i - 1 + k) % expected.length];
    const id = await centre(p, sel);
    const cap = await caption(p, sel);
    if (!want.ids.includes(id)) fail(where, `slide ${k + 1} shows ${id}, not one of the catalogue's ${want.ids.slice(0, 3).join(', ')}`);
    if (kind === 'node' && id !== want.ids[0]) fail(where, `slide ${k + 1} shows ${id}, not ${want.ids[0]} in catalogue order`);
    if (cap.wing !== want.wing) fail(where, `${id}'s badge names the wing ${cap.wing}, not ${want.wing}`);
    if (cap.fraction !== fractionOf(want.wing)) fail(where, `${id} shows ${cap.fraction} live, the catalogue ${fractionOf(want.wing)}`);
    const hrefs = Object.fromEntries(cap.links.map((l) => [l.kind, l.href]));
    if (hrefs.plate !== `#/p/${id}`) fail(where, `${id}'s caption opens ${hrefs.plate}`);
    if (hrefs.ide !== `#/ide/${encodeURIComponent(id)}`) fail(where, `${id}'s code link is ${hrefs.ide}`);
    const mcp = cap.links.filter((l) => l.kind === 'mcp');
    if (!mcp.length && !cap.links.some((l) => l.kind === 'mcp-none')) fail(where, `${id} neither links an MCP tool nor says none covers it`);
    for (const l of mcp) if (!/^#\/mcp\?tool=algoglyph_/.test(l.href ?? '')) fail(where, `${id}'s MCP link is ${l.href}`);
    if (k + 1 < steps) {
      const next = expected[(c.i + k) % expected.length];
      const nextId = kind === 'node' ? next.ids[0] : await p.evaluate((s) => document.querySelector(`${s} [data-slide][data-offset="1"]`)?.getAttribute('data-slide'), sel);
      if (!(await moveTo(p, sel, 'ArrowRight', nextId))) fail(where, `the right arrow did not bring ${nextId} to the centre`);
    }
  }
  // the left arrow comes back, wrapping past the first slide
  const here = await centre(p, sel);
  const left = await p.evaluate((s) => document.querySelector(`${s} [data-slide][data-offset="-1"]`)?.getAttribute('data-slide'), sel);
  if (!(await moveTo(p, sel, 'ArrowLeft', left))) fail(where, `the left arrow did not bring ${left} to the centre`);
  if (!(await moveTo(p, sel, 'ArrowRight', here))) fail(where, `the right arrow did not bring ${here} back`);

  // live: the centre screen runs its plate. A plate may rest at the end of its run (or be a still
  // plate by its pacing), so up to three neighbouring slides are tried; one moving canvas proves
  // the strip live, and the ids that held still are named if none moves
  const held = [];
  for (let k = 0; k < 3; k++) {
    const id = await centre(p, sel);
    const why = await animating(p, sel);
    if (!why) break;
    held.push(`${id} (${why})`);
    const next = await p.evaluate((s) => document.querySelector(`${s} [data-slide][data-offset="1"]`)?.getAttribute('data-slide'), sel);
    await p.locator(sel).focus();
    if (k < 2 && !(await moveTo(p, sel, 'ArrowRight', next))) { fail(where, `the right arrow did not bring ${next} to the centre`); break; }
  }
  if (held.length === 3) fail(where, `no centre screen ran: ${held.join('; ')}`);
  // the side screens show their pictures, rendered in this browser
  await p.waitForFunction((s) => [...document.querySelectorAll(`${s} [data-cinerama-thumb]`)]
    .every((i) => i.getAttribute('src')?.startsWith('data:image')), sel, { timeout: 180000, polling: 500 })
    .catch(() => fail(where, 'a side screen has no picture'));

  // the full view fills the viewport; Escape gives it back
  await p.click(`${sel} [data-cinerama-maximise]`);
  const full = await p.locator(sel).evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { w: r.width, h: r.height, vw: innerWidth, vh: innerHeight, pressed: el.querySelector('[data-cinerama-maximise]')?.getAttribute('aria-pressed') };
  });
  if (full.w < full.vw - 2 || full.h < full.vh - 2 || full.pressed !== 'true') fail(where, `the full view is ${full.w}x${full.h} in a ${full.vw}x${full.vh} viewport`);
  await p.keyboard.press('Escape');
  const back = await p.locator(sel).evaluate((el) => ({ fixed: getComputedStyle(el).position === 'fixed', pressed: el.querySelector('[data-cinerama-maximise]')?.getAttribute('aria-pressed') }));
  if (back.fixed || back.pressed !== 'false') fail(where, 'Escape did not leave the full view');

  // Enter on the strip opens the centre plate; the strip then runs nothing behind it
  const open = await centre(p, sel);
  await p.locator(sel).focus();
  await p.keyboard.press('Enter');
  await p.waitForFunction((h) => location.hash === h || location.hash.startsWith(`${h}?`), `#/p/${open}`, { timeout: 30000 })
    .catch(() => fail(where, `Enter on the strip did not open #/p/${open}`));
  await p.waitForFunction(() => !document.querySelector('[data-cinerama-live]'), null, { timeout: 30000 })
    .catch(() => fail(where, 'the strip still runs a plate behind the plate\'s page'));
  await p.goBack();
  await p.waitForSelector(`${sel} [data-slide][data-offset="0"]`);
  // a click on the centre screen opens its plate
  const clicked = await centre(p, sel);
  await p.click(`${sel} [data-slide][data-offset="0"] [data-cinerama-open]`);
  await p.waitForFunction((h) => location.hash === h || location.hash.startsWith(`${h}?`), `#/p/${clicked}`, { timeout: 30000 })
    .catch(() => fail(where, `a click on the centre screen did not open #/p/${clicked}`));
  await p.goBack();
  await p.waitForSelector(`${sel} [data-slide][data-offset="0"]`);
  return c.n;
}
