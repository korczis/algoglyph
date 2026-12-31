// The browser gate's browse pages (scripts/audit-ui.mjs --only browse): a node's page as a reader
// meets it, in a real browser at the width and theme it is given. The shelf is derived, never
// typed: the shelf with the most live entries that a lab compares. On it
//   - the page header's stat cards say the catalogue's counts (live, planned, labs; shelves where
//     the node has any) and its progress bar the live share;
//   - one lab spans the row, and its card opens the lab;
//   - every card names its complexity line as badges and drops no word of it;
//   - a live card runs its plate on the card when the pointer rests on its picture (data-live
//     running, a readout on the card), Run pauses it, and leaving it stops it; under the pointer on
//     a phone nothing hovers, so Run starts it;
//   - "Run all" opens the node's running view (#/c/<key>?view=running), whose cards draw live, and
//     "Show pictures" leaves it;
//   - a status with no entries is disabled, never a dead filter;
//   - in the sidebar no wing or shelf title is cut, and the page's colour scheme is the theme's,
//     so a light page never draws a dark scrollbar;
//   - axe and overflow on the page and on its running view.

import { showAll } from './audit-hands.mjs';
/** The shelf the audit opens: the leaf with the most live entries that a lab compares. */
export function browseShelf(model) {
  const live = new Set(model.entries.filter((e) => e.status === 'live').map((e) => e.id));
  const compared = new Set(model.labs.flatMap((l) => l.entries));
  const leaves = model.nodes.filter((n) => !model.nodes.some((m) => m.key.startsWith(`${n.key}/`)));
  const score = (n) => model.entries.filter((e) => e.taxonomy === n.key && live.has(e.id) && compared.has(e.id)).length;
  return leaves.filter((n) => score(n) > 0).sort((a, b) => score(b) - score(a) || a.key.localeCompare(b.key))[0];
}

const words = (s) => s.replace(/[;,]/g, ' ').split(/\s+/).filter(Boolean);
const FILLER = new Set(['and', 'in', 'every', 'case', 'extra']);

export async function auditBrowse({ page, context, base, label, fail, axe, overflow, log, shots, theme, width, model }) {
  const where = `${label} browse`;
  const desktop = width >= 1024;
  const shelf = browseShelf(model);
  if (!shelf) { fail(where, 'no shelf has a live entry a lab compares'); return; }
  const entries = model.entries.filter((e) => e.taxonomy === shelf.key || e.taxonomy.startsWith(`${shelf.key}/`));
  const liveN = entries.filter((e) => e.status === 'live').length;
  const plannedN = entries.length - liveN;
  const ids = new Set(entries.map((e) => e.id));
  const labsN = model.labs.filter((l) => l.entries.some((id) => ids.has(id))).length;
  const p = await page(context, where);
  await p.goto(`${base}#/c/${shelf.key}`, { waitUntil: 'load' });
  await p.waitForSelector('[data-browse-header] #browse-title');

  // the header's stat cards and progress, from the catalogue
  const stats = await p.locator('[data-browse-stat]').evaluateAll((els) => Object.fromEntries(els
    .filter((el) => el.checkVisibility()).map((el) => [el.dataset.browseStat, el.textContent.trim()])));
  const want = { live: String(liveN), planned: String(plannedN), labs: String(labsN) };
  for (const [k, v] of Object.entries(want)) if (stats[k] !== v) fail(where, `the ${k} stat says ${stats[k]}, the catalogue ${v}`);
  if ('shelves' in stats) fail(where, `a leaf shelf shows a shelves stat (${stats.shelves})`);
  const pct = entries.length ? Math.round((100 * liveN) / entries.length) : 0;
  const bar = await p.locator('[data-browse-progress]').getAttribute('aria-label');
  if (!bar?.startsWith(`${pct}%`)) fail(where, `the progress bar says "${bar}", the live share is ${pct}%`);

  // one lab spans the row; its card opens the lab
  const labCards = p.locator('[data-browse-labcard]');
  if (labsN === 1 && desktop) {
    const [row, card] = await Promise.all([
      p.locator('[data-browse-labs]').evaluate((el) => el.getBoundingClientRect().width),
      labCards.first().evaluate((el) => el.getBoundingClientRect().width)]);
    if (card < row - 1) fail(where, `the one lab card is ${Math.round(card)}px of a ${Math.round(row)}px row`);
  }

  // its words have the card's width, the button stands below them: beside it they had 140px
  const narrow = await labCards.evaluateAll((els) => els.map((el) => {
    const [card, words] = [el, el.querySelector('[x-text="l.summary"]')].map((x) => x.getBoundingClientRect().width);
    return { id: el.getAttribute('href'), card, words };
  }).filter((c) => c.words < 0.6 * c.card));
  for (const c of narrow) fail(where, `the lab card ${c.id} gives its words ${Math.round(c.words)}px of ${Math.round(c.card)}px`);

  // the list opens on what runs; All brings the planned entries, a line each
  const opens = await p.locator('main [data-gallery-card]').evaluateAll((els) => els.map((el) => el.dataset.galleryCard));
  const strays = opens.filter((id) => entries.find((e) => e.id === id)?.status !== 'live');
  if (strays.length || !opens.length) fail(where, `the list opens with ${opens.length} entries, ${strays.length} of them not live`);
  await showAll(p, { planned: true });

  // every card's complexity badges keep every word of its line
  const cards = await p.locator('[data-gallery-card]').evaluateAll((els) => els.map((el) => ({
    id: el.dataset.galleryCard,
    badges: [...el.querySelectorAll('[data-complexity] li > span')].map((sp) => sp.textContent.trim()).join(' '),
  })));
  if (cards.length !== entries.length) fail(where, `${cards.length} card(s) for ${entries.length} entries`);
  for (const c of cards) {
    const e = entries.find((x) => x.id === c.id);
    if (!e?.complexity || e.status !== 'live') continue;
    const shown = new Set(words(c.badges));
    const lost = words(e.complexity).filter((w) => !FILLER.has(w) && !shown.has(w));
    if (lost.length) fail(where, `${c.id}'s badges drop "${lost.join(' ')}" of "${e.complexity}"`);
  }

  await p.goto(`${base}#/`, { waitUntil: 'load' });
  await p.goto(`${base}#/c/${shelf.key}`, { waitUntil: 'load' });
  await p.waitForSelector('[data-browse-header] #browse-title');

  // a live card runs on its picture under the pointer and stops when the pointer leaves (desktop);
  // Run starts it and Run again pauses it (every width)
  const card = p.locator('[data-gallery-card][data-wing-card]').first();
  const id = await card.getAttribute('data-gallery-card');
  await card.scrollIntoViewIfNeeded();
  const state = () => card.getAttribute('data-live');
  const waitState = (s) => p.waitForFunction(([cid, want]) => document.querySelector(`[data-gallery-card="${cid}"]`)
    ?.getAttribute('data-live') === want, [id, s], { timeout: 30000 }).then(() => true, () => false);
  if (desktop) {
    await card.locator('[data-wing-peek]').hover();
    if (!(await waitState('running'))) fail(where, `${id} does not run under the pointer (${await state()})`);
    const stat = await p.waitForFunction((cid) => document.querySelector(`[data-gallery-card="${cid}"] [data-wing-stat]`)
      ?.textContent.trim(), id, { timeout: 30000 }).then(() => true, () => false);
    if (!stat) fail(where, `${id} runs but shows no readout`);
    await p.locator('#browse-title').hover();
    if (!(await waitState(''))) fail(where, `${id} still runs after the pointer left (${await state()})`);
  }
  await card.locator('[data-wing-run]').click();
  if (!(await waitState('running'))) fail(where, `${id} does not run on Run (${await state()})`);
  await card.locator('[data-wing-run]').click();
  if (!(await waitState('paused'))) fail(where, `${id}: Run again does not pause it (${await state()})`);

  // a status with no entries is disabled
  const dead = await p.locator('[aria-label="Filter by status"] button').evaluateAll((els) => els
    .filter((b) => / · 0$/.test(b.textContent.trim()) && !b.disabled).map((b) => b.textContent.trim()));
  if (dead.length) fail(where, `the status filter offers ${dead.join(', ')} enabled`);

  // the sidebar cuts no title (desktop: the sidebar is on the page) and the scheme follows the theme
  if (desktop) {
    const cut = await p.locator('#sidebar [data-sidebar-title]').evaluateAll((els) => els
      .filter((el) => el.checkVisibility() && el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent.trim()));
    if (cut.length) fail(where, `the sidebar cuts ${cut.join(', ')}`);
  }
  const scheme = await p.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
  if (scheme !== theme) fail(where, `the page's colour scheme is "${scheme}" in the ${theme} theme`);
  await overflow(p, where);
  await axe(p, where);
  if (shots) await p.screenshot({ path: `${shots}/browse-${theme}-${width}.png` });

  // Run all: the node's running view, its cards drawing live, then back to the pictures
  await p.click('[data-browse-run-all]');
  const running = `${where} running`;
  const there = await p.waitForFunction((k) => location.hash === `#/c/${k}?view=running`, shelf.key, { timeout: 30000 })
    .then(() => true, () => false);
  if (!there) fail(running, `Run all opened ${await p.evaluate(() => location.hash)}`);
  const drawn = await p.waitForFunction(() => document.querySelectorAll('main [data-live]:not([data-gallery-card]) canvas').length > 0,
    null, { timeout: 60000 }).then(() => true, () => false);
  if (!drawn) fail(running, 'no card draws its plate in the running view');
  if (await p.locator('[data-wing-peek]').count()) fail(running, 'the running view still offers a card to run on its own');
  await overflow(p, running);
  await axe(p, running);
  await p.click('[data-browse-run-all]');
  const back = await p.waitForFunction((k) => location.hash === `#/c/${k}`, shelf.key, { timeout: 30000 }).then(() => true, () => false);
  if (!back) fail(running, `Show pictures opened ${await p.evaluate(() => location.hash)}`);
  log(`${where}: ${shelf.key}, ${cards.length} card(s), ${labsN} lab(s); ${id} ran on its card; the running view drew`);
  await p.close();
}
