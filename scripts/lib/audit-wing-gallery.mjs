// The browser gate's wing gallery checks (src/ui/wing-gallery.ts, src/ui/wing-viewer.ts, ADR 0029),
// shared by the landing section (scripts/lib/audit-landing.mjs): in a real browser, at the theme
// and width the pass is given, the home page shows one card for every wing the catalogue derives,
// all of them at once and none cut off by the viewport's edge, each linking where it says (its wing,
// its plate, its full view) and carrying its derived live/total count; nothing moves until the
// reader acts (no canvas, no carousel, whatever the time); focusing a card runs its plate, the
// arrow keys move between cards, Space runs or pauses that card only, hovering runs it and leaving
// stops it, the Run button toggles it; Expand opens the full view (a dialog with the plate running,
// its own controls and its links), whose address is the state: Escape closes it and returns the
// home address, and a reload on the address opens it again. With `reduced` (the reader asked for
// reduced motion) a card mounts paused until the reader runs it.

const STATE = (p, key) => p.getAttribute(`[data-wing-card="${key}"]`, 'data-live');

/** The wings the catalogue derives: key, live and total counts, and the first live plate. */
export function derive(model) {
  return model.roots.map((key) => {
    const all = model.entries.filter((e) => e.path[0] === key);
    const live = all.filter((e) => e.status === 'live');
    return { key, live: live.length, total: all.length, ids: new Set(live.map((e) => e.id)) };
  });
}

/** Two pictures of a card's live canvas, `gap` ms apart, differ: the plate is running. */
async function animating(p, key, tries = 8, gap = 900) {
  const shot = async () => {
    const r = await p.evaluate((k) => {
      const b = document.querySelector(`[data-wing-card="${k}"] [data-wing-live]`)?.getBoundingClientRect();
      return b && b.width > 0 ? { x: b.x, y: b.y, width: b.width, height: b.height } : null;
    }, key);
    return r ? p.screenshot({ clip: r, animations: 'allow', timeout: 30000 }).catch(() => null) : null;
  };
  for (let t = 0; t < tries; t++) {
    const a = await shot();
    await p.waitForTimeout(gap);
    const b = await shot();
    if (a && b && !a.equals(b)) return null;
  }
  return `the canvas of ${key} did not change over ${tries} pairs of frames ${gap} ms apart`;
}

const waitState = (p, key, want, timeout = 120000) => p.waitForFunction(([k, w]) => document.querySelector(`[data-wing-card="${k}"]`)?.getAttribute('data-live') === w
  && (w === '' || document.querySelector(`[data-wing-card="${k}"] [data-wing-live] canvas`)), [key, want], { timeout }).then(() => true, () => false);

/**
 * The hero's plate (index.html data-hero-stage, src/landing/wings.ts heroCards): it offers the
 * fullest wings that have a plate, most live first, and shows the first; its picture is drawn and
 * nothing moves before the reader acts; Run runs it (pausing again on a second press), and a
 * gallery card that starts stops it, so one plate runs on the page; picking another wing shows
 * that wing's plate, stopped. Under reduced motion pointing at it mounts it paused.
 */
export async function auditHero({ p, model, where, fail, reduced = false }) {
  const want = derive(model).map((w, i) => ({ ...w, i })).filter((w) => w.live)
    .sort((a, b) => b.live - a.live || a.i - b.i).slice(0, 4);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForSelector('[data-hero-stage] [data-wing-peek]', { timeout: 60000 });
  const picks = await p.locator('[data-hero-pick]').evaluateAll((els) => els.map((el) => el.getAttribute('data-hero-pick')));
  if (picks.join() !== want.map((w) => w.key).join()) fail(where, `the hero offers ${picks.join()}, not the fullest wings ${want.map((w) => w.key).join()}`);
  const shown = await p.getAttribute('[data-hero-stage] [data-wing-card]', 'data-hero-wing');
  const peek = await p.getAttribute('[data-hero-stage] [data-wing-peek]', 'data-wing-peek');
  if (shown !== want[0]?.key || !want[0]?.ids.has(peek)) fail(where, `the hero shows ${shown} (${peek}), not a live plate of ${want[0]?.key}`);
  if ((await p.getAttribute('[data-hero-stage] [data-hero-open]', 'href')) !== `#/p/${peek}`) fail(where, 'the hero\'s Open does not lead to its plate');
  await p.waitForFunction(() => /^(blob|data):/.test(document.querySelector('[data-hero-stage] img')?.getAttribute('src') ?? ''), null, { timeout: 120000 })
    .catch(() => fail(where, 'the hero never drew its plate\'s picture'));
  await p.mouse.move(3, 3);
  if ((await p.locator('[data-hero-stage] canvas').count()) || (await p.getAttribute('[data-hero-stage] [data-wing-card]', 'data-live'))) fail(where, 'the hero moves before the reader acts');

  if (reduced) {
    await p.locator('[data-hero-stage] [data-wing-peek]').hover();
    if (!(await waitState(p, 'hero', 'paused'))) fail(where, 'pointing at the hero under reduced motion did not mount its plate paused');
    await p.mouse.move(3, 3);
    if (!(await waitState(p, 'hero', '', 30000))) fail(where, 'leaving the hero left its plate mounted');
    return;
  }
  await p.click('[data-hero-stage] [data-wing-run]');
  if (!(await waitState(p, 'hero', 'running'))) fail(where, 'Run did not run the hero\'s plate');
  const still = await animating(p, 'hero');
  if (still) fail(where, still);
  if ((await p.textContent('[data-hero-stage] [data-wing-run-label]')) !== 'Pause') fail(where, 'the hero\'s Run button does not offer Pause while it runs');
  await p.click('[data-hero-stage] [data-wing-run]');
  if (!(await waitState(p, 'hero', 'paused'))) fail(where, 'a second press of Run did not pause the hero');
  await p.click('[data-hero-stage] [data-wing-run]');
  // one plate on the page: a gallery card that starts stops the hero's
  const card = derive(model).find((w) => w.live);
  await p.locator(`[data-wing-card="${card.key}"] [data-wing-run]`).click();
  if (!(await waitState(p, card.key, 'running'))) fail(where, `Run did not run the ${card.key} card`);
  if (!(await waitState(p, 'hero', '', 30000))) fail(where, 'a gallery card started while the hero\'s plate kept running');
  await p.locator(`[data-wing-card="${card.key}"] [data-wing-run]`).click();
  await p.evaluate(() => window.scrollTo(0, 0));
  // another wing: its own plate, stopped, and its picture drawn
  if (want[1]) {
    await p.click('[data-hero-stage] [data-wing-run]');
    await waitState(p, 'hero', 'running');
    await p.click(`[data-hero-pick="${want[1].key}"]`);
    await p.waitForFunction((k) => document.querySelector('[data-hero-stage] [data-wing-card]')?.getAttribute('data-hero-wing') === k, want[1].key, { timeout: 30000 })
      .catch(() => fail(where, `picking ${want[1].key} did not show that wing in the hero`));
    const next = await p.getAttribute('[data-hero-stage] [data-wing-peek]', 'data-wing-peek');
    if (!want[1].ids.has(next)) fail(where, `the hero shows ${next}, not a live plate of ${want[1].key}`);
    if ((await p.getAttribute(`[data-hero-pick="${want[1].key}"]`, 'aria-pressed')) !== 'true') fail(where, 'the picked wing\'s chip does not say it is pressed');
    if (await p.evaluate(() => document.querySelectorAll('[data-wing-live] canvas').length)) fail(where, 'a plate still runs after another wing was picked');
    await p.click(`[data-hero-pick="${want[0].key}"]`);
  }
}

/** Judge the gallery on the home page of `p`; returns the number of wings checked. */
export async function auditWingGallery({ p, model, where, fail, axe, overflow, base, reduced = false }) {
  const wings = derive(model);
  await p.waitForSelector('[data-wing-gallery] [data-wing-card]', { timeout: 60000 });
  const cards = p.locator('[data-wing-gallery] [data-wing-card]');
  if ((await cards.count()) !== wings.length) fail(where, `${await cards.count()} wing cards for ${wings.length} wings`);

  // every wing at once: visible, inside the viewport's width, linking where it says
  for (const w of wings) {
    const card = p.locator(`[data-wing-card="${w.key}"]`);
    await card.scrollIntoViewIfNeeded();
    const box = await card.evaluate((el) => {
      const b = el.getBoundingClientRect();
      return { visible: el.checkVisibility(), left: b.left, right: b.right, width: b.width, vw: window.innerWidth };
    });
    if (!box.visible || box.width < 100 || box.left < -1 || box.right > box.vw + 1) fail(where, `the ${w.key} card is cut off or hidden (${Math.round(box.left)}..${Math.round(box.right)} of ${box.vw})`);
    // nothing in the card is cut off by the card's own edge (it clips its overflow)
    const clipped = await card.evaluate((el) => {
      const b = el.getBoundingClientRect();
      return [...el.querySelectorAll('[data-wing-count], [data-wing-title], button, a')]
        .filter((c) => c.checkVisibility() && c.getBoundingClientRect().width > 0 && c.getBoundingClientRect().right > b.right + 1).length;
    });
    if (clipped) fail(where, `${clipped} control(s) of the ${w.key} card stick out of it`);
    const count = await card.locator('[data-wing-count]').getAttribute('data-wing-count');
    if (count !== `${w.live}/${w.total}`) fail(where, `the ${w.key} card says ${count}, the catalogue derives ${w.live}/${w.total}`);
    const title = await card.locator('[data-wing-title]').getAttribute('href');
    if (title !== `#/c/${w.key}`) fail(where, `the ${w.key} card's title leads to ${title}`);
    const peek = card.locator('[data-wing-peek]');
    if (w.live) {
      const id = await peek.getAttribute('data-wing-peek');
      if (!w.ids.has(id) || (await peek.getAttribute('href')) !== `#/p/${id}`) fail(where, `the ${w.key} card's plate ${id} is not one of its live plates`);
      if ((await card.locator('[data-wing-expand]').getAttribute('href')) !== `#/?wing=${w.key}`) fail(where, `the ${w.key} card's Expand does not carry its wing in the address`);
      if (!(await card.locator('[data-wing-run]').count())) fail(where, `the ${w.key} card has no Run button`);
    } else if (await peek.count()) fail(where, `the ${w.key} card shows a plate though nothing in it is live`);
  }

  // nothing moves on its own: no canvas, no carousel, whatever the time (the pointer rests outside
  // the cards: a card scrolled under a resting pointer is pointed at, which is an action)
  await p.mouse.move(2, 2);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.mouse.move(3, 3);
  await p.waitForTimeout(2500);
  const moving = await p.evaluate(() => ({
    canvases: document.querySelectorAll('[data-wing-gallery] canvas, [data-hero-stage] canvas').length,
    live: [...document.querySelectorAll('[data-wing-card]')].filter((c) => c.getAttribute('data-live')).length,
    carousel: document.querySelectorAll('[data-carousel-play], [data-carousel-step], [aria-roledescription="carousel"]').length,
  }));
  if (moving.canvases || moving.live) fail(where, `the gallery moves before the reader acts (${moving.canvases} canvas, ${moving.live} running)`);
  if (moving.carousel) fail(where, 'the home page still carries a carousel');

  const first = wings.find((w) => w.live);
  const second = wings.filter((w) => w.live)[1];
  if (!first || !second) return wings.length;
  const peekOf = (w) => p.locator(`[data-wing-card="${w.key}"] [data-wing-peek]`);

  // focus drives a card: it runs (paused under reduced motion), and only that card
  await peekOf(first).focus();
  if (!(await waitState(p, first.key, reduced ? 'paused' : 'running'))) fail(where, `focusing the ${first.key} card did not ${reduced ? 'mount its plate paused' : 'run its plate'} (${await STATE(p, first.key)})`);
  if (await STATE(p, second.key)) fail(where, `the ${second.key} card runs though only the ${first.key} card has focus`);
  // Space runs or pauses that card only
  await p.keyboard.press(' ');
  const afterSpace = reduced ? 'running' : 'paused';
  if (!(await waitState(p, first.key, afterSpace))) fail(where, `Space did not leave the ${first.key} card ${afterSpace} (${await STATE(p, first.key)})`);
  if (!reduced) await p.keyboard.press(' ');
  if (!(await waitState(p, first.key, 'running'))) fail(where, `the ${first.key} card does not run`);
  const still = await animating(p, first.key);
  if (still) fail(where, still);
  await p.keyboard.press(' ');
  if (!(await waitState(p, first.key, 'paused'))) fail(where, `Space did not pause the ${first.key} card`);
  // arrows move between cards; the one left stops, the one reached runs
  await p.keyboard.press('ArrowRight');
  const reached = await p.evaluate(() => document.activeElement?.closest('[data-wing-card]')?.getAttribute('data-wing-card'));
  if (!reached || reached === first.key) fail(where, 'ArrowRight did not move to another card');
  else if (!reduced && wings.find((w) => w.key === reached)?.live && !(await waitState(p, reached, 'running'))) fail(where, `the card reached by ArrowRight (${reached}) does not run`);
  await p.keyboard.press('ArrowLeft');
  const back = await p.evaluate(() => document.activeElement?.closest('[data-wing-card]')?.getAttribute('data-wing-card'));
  if (back !== first.key) fail(where, `ArrowLeft returned to ${back}, not ${first.key}`);
  if (!(await waitState(p, first.key, reduced ? 'paused' : 'running'))) fail(where, `ArrowLeft did not bring the ${first.key} card back`);
  if ((await p.evaluate(() => document.querySelectorAll('[data-wing-card][data-live]:not([data-live=""])').length)) !== 1) fail(where, 'more than one card runs at once');
  // Enter opens the plate
  await p.keyboard.press('Enter');
  const plate = await peekOf(first).getAttribute('href');
  await p.waitForFunction((h) => location.hash === h || location.hash.startsWith(`${h}?`), plate, { timeout: 30000 })
    .catch(() => fail(where, `Enter on the ${first.key} card did not open ${plate}`));
  await p.goto(`${base}#/`, { waitUntil: 'load' });
  await p.waitForSelector('[data-wing-card]', { timeout: 240000 }).catch(() => fail(where, 'the home page did not come back after the plate'));

  // the pointer drives a card the same way, and leaving stops it; Run toggles
  await peekOf(second).hover();
  if (!(await waitState(p, second.key, reduced ? 'paused' : 'running'))) fail(where, `hovering the ${second.key} card did not mount its plate`);
  await p.mouse.move(2, 2);
  if (!(await waitState(p, second.key, '', 30000))) fail(where, `leaving the ${second.key} card left its plate mounted`);
  await p.locator(`[data-wing-card="${first.key}"] [data-wing-run]`).click();
  if (!(await waitState(p, first.key, 'running'))) fail(where, `Run did not run the ${first.key} card`);
  if ((await p.getAttribute(`[data-wing-card="${first.key}"] [data-wing-run]`, 'aria-pressed')) !== 'true') fail(where, 'the Run button does not say it is pressed');
  await p.locator(`[data-wing-card="${first.key}"] [data-wing-run]`).click();
  if (!(await waitState(p, first.key, 'paused'))) fail(where, `a second press of Run did not pause the ${first.key} card`);
  await peekOf(second).evaluate((el) => el.blur());
  await p.locator('[data-landing-hero]').scrollIntoViewIfNeeded();

  // the full view: a dialog on the plate's own controls, whose address is its state
  await p.locator(`[data-wing-card="${first.key}"] [data-wing-expand]`).click();
  const dlg = `dialog[data-wing-dialog="${first.key}"][open]`;
  await p.waitForSelector(`${dlg} [data-wing-stage] canvas`, { timeout: 120000 });
  if (!(await p.evaluate(() => location.hash.startsWith('#/?wing=')))) fail(where, 'Expand did not put the wing in the address');
  const view = await p.evaluate((d) => {
    const dlgEl = document.querySelector(d);
    const b = dlgEl.getBoundingClientRect();
    return {
      params: dlgEl.querySelectorAll('[data-wing-param]').length,
      links: [...dlgEl.querySelectorAll('[data-wing-link]')].map((a) => a.getAttribute('data-wing-link')),
      inside: b.left >= -1 && b.right <= window.innerWidth + 1 && b.top >= -1 && b.bottom <= window.innerHeight + 1,
      modal: dlgEl.matches(':modal'),
      play: dlgEl.querySelector('[data-wing-play]')?.textContent,
    };
  }, dlg);
  for (const k of ['wing', 'plate', 'ide', 'wing-all']) if (!view.links.includes(k)) fail(where, `the full view has no ${k} link`);
  if (!view.links.some((k) => k.startsWith('mcp'))) fail(where, 'the full view has no MCP link');
  if (!view.inside || !view.modal) fail(where, `the full view is not a modal inside the viewport (${JSON.stringify(view)})`);
  if (!reduced && !(await p.waitForFunction((d) => document.querySelector(`${d} [data-wing-stage]`)?.getAttribute('data-running') === 'true', dlg, { timeout: 60000 }).then(() => true, () => false))) fail(where, 'the full view does not run the plate');
  if (reduced && view.play !== 'Play') fail(where, `the full view runs under reduced motion (${view.play})`);
  await p.click(`${dlg} [data-wing-play]`);
  await p.waitForFunction(([d, r]) => document.querySelector(`${d} [data-wing-stage]`)?.getAttribute('data-running') === String(r), [dlg, reduced], { timeout: 30000 })
    .catch(() => fail(where, 'Play / Pause in the full view does not change the plate'));
  await axe(p, `${where} full view`);
  await overflow(p, `${where} full view`);
  // the address is the state: a reload reopens it, Escape closes it and gives the home address back
  await p.reload({ waitUntil: 'load' });
  await p.waitForSelector(`${dlg} [data-wing-stage] canvas`, { timeout: 120000 }).catch(() => fail(where, 'a reload on #/?wing=… did not reopen the full view'));
  await p.keyboard.press('Escape');
  await p.waitForSelector('dialog[data-wing-dialog]', { state: 'detached', timeout: 30000 }).catch(() => fail(where, 'Escape did not close the full view'));
  await p.waitForFunction(() => location.hash === '#/' || location.hash === '', null, { timeout: 30000 })
    .catch(() => fail(where, `Escape left the address at ${new URL(p.url()).hash}`));
  if ((await p.evaluate(() => document.querySelectorAll('[data-wing-dialog] canvas, [data-wing-live] canvas').length))) fail(where, 'a plate still runs after the full view closed');
  await axe(p, where);
  await overflow(p, where);
  return wings.length;
}
