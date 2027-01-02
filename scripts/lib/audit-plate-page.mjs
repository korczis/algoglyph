// A plate's page in a real browser (ADR 0055, rule project.one-control-one-code-block). On a phone one
// row of controls stands above the picture and its More menu holds the rest, by touch and by keys; on
// a desktop something always stands beside the picture: its chart, or the readouts of a plate without one.
// Plates of different kinds, in both languages; the sections of scripts/audit-ui.mjs run it in
// both themes.
const WAIT = 60000;

/** The kinds: a bespoke plate in 3D, one of the array engine, one of the graph engine, one that is a field. */
const PLATES = ['path-tracing', 'heapsort', 'dijkstra', 'gray-scott'];
const LANGS = ['', 'cs/'];

/** A plate's link of `kind` (mcp, docs, ide, paper) where the reader finds it: in the bar, or on a phone in More. */
export async function plateLink(p, kind) {
  const bar = p.locator(`[data-code-docs] [data-code-docs-link="${kind}"]`).first();
  const more = p.locator('[data-more-button]');
  await bar.waitFor({ state: 'attached', timeout: WAIT });
  if (await bar.isVisible() || !(await more.isVisible())) return bar;
  if (await more.getAttribute('aria-expanded') !== 'true') await more.click();
  return p.locator(`[data-more-link="${kind}"]`).first();
}

/** The plate is up: its own canvas, sized, and the bar of this plate. */
async function open(p, base, lang, id) {
  await p.goto(`${base}${lang}#/p/${id}?seed=4242`, { waitUntil: 'load' });
  await p.waitForFunction((i) => document.querySelector('[data-code-docs] [data-code-docs-link="ide"]')?.getAttribute('href') === `#/ide/${i}`
    && document.querySelector('#stage canvas')?.getBoundingClientRect().height > 0, id, { timeout: WAIT });
  await p.waitForTimeout(500);
}

/** Every control between the title and the picture: its rows, and how far the picture is below them. */
export const rows = () => {
  const title = document.getElementById('plate-title').getBoundingClientRect();
  const stage = document.getElementById('stage').getBoundingClientRect();
  const seen = [...document.querySelectorAll('#main a, #main button')].map((e) => e.getBoundingClientRect())
    .filter((r) => r.width > 1 && r.height > 1 && r.top >= title.bottom - 1 && r.bottom <= stage.top + 1);
  const middles = [...new Set(seen.map((r) => Math.round((r.top + r.bottom) / 8)))];
  return { controls: seen.length, rows: middles.length, gap: Math.round(stage.top - Math.max(title.bottom, ...seen.map((r) => r.bottom))),
    over: document.documentElement.scrollWidth - document.documentElement.clientWidth };
};

/** What a phone's page is refused for. */
export function judgeRows(m) {
  const out = [];
  if (!m.controls) out.push('no control stands above the picture');
  if (m.rows > 1) out.push(`${m.rows} rows of controls stand above the picture, not one`);
  if (m.gap > 40) out.push(`the picture starts ${m.gap} px under the controls`);
  if (m.over > 1) out.push(`the page scrolls sideways by ${m.over} px`);
  return out;
}

const focused = (p) => p.evaluate(() => ({ role: document.activeElement?.getAttribute('role'), more: !!document.activeElement?.closest('[data-more-button]'),
  at: [...document.querySelectorAll('#plate-more [role="menuitem"]')].filter((e) => e.offsetParent).indexOf(document.activeElement) }));
const expanded = (p) => p.getAttribute('[data-more-button]', 'aria-expanded');

/** The open menu has given item `at` the focus; it comes with the frame that shows the menu. */
const entered = (p, at) => p.waitForFunction((i) => [...document.querySelectorAll('#plate-more [role="menuitem"]')].filter((e) => e.offsetParent)[i] === document.activeElement, at, { timeout: 5000 }).catch(() => {});

/** The menu by keys: opened, walked round, closed by Escape with the focus back; the page's own keys stay out. */
async function keys(p, where, fail) {
  const hash = () => p.evaluate(() => location.hash.split('?')[0]);
  const before = await hash();
  await p.focus('[data-more-button]');
  await p.keyboard.press('Enter');
  await p.waitForSelector('#plate-more', { state: 'visible', timeout: 5000 });
  if (await expanded(p) !== 'true') fail(where, 'the open menu is not aria-expanded');
  const n = await p.locator('#plate-more [role="menuitem"]:visible').count();
  for (const [key, want] of [['', 0], ['ArrowDown', 1], ['ArrowUp', 0], ['ArrowUp', n - 1], ['ArrowDown', 0], ['End', n - 1], ['Home', 0], ['ArrowRight', 0]]) {
    if (key) await p.keyboard.press(key); else await entered(p, 0);
    const f = await focused(p);
    if (f.at !== want) fail(where, `${key || 'opening'} put the focus on item ${f.at}, not ${want}`);
  }
  if (await hash() !== before) fail(where, `the menu's arrows left the plate for ${await hash()}`);
  await p.keyboard.press('Escape');
  if (await expanded(p) !== 'false' || !(await focused(p)).more) fail(where, 'Escape did not close the menu and return the focus to its button');
  await p.keyboard.press('ArrowUp');
  await entered(p, n - 1);
  if ((await focused(p)).at !== n - 1) fail(where, 'Up on the button did not open the menu at its last item');
  await p.keyboard.press('Tab');
  if (await expanded(p) !== 'false') fail(where, 'Tab left the menu open');
  await p.click('[data-more-button]');
  await p.waitForSelector('#plate-more', { state: 'visible', timeout: 5000 });
  await p.click('#plate-title');
  if (await expanded(p) !== 'false') fail(where, 'a press outside left the menu open');
}

/**
 * Space goes to what has the focus: it presses Step and the theme button and leaves the plate's run as it
 * is, and with the focus on nothing that takes it, after a press on the canvas, it still pauses the plate.
 */
async function space(p, where, fail) {
  const state = () => p.evaluate(() => ({ paused: Alpine.$data(document.body).paused, dark: document.documentElement.classList.contains('dark'), y: scrollY }));
  const press = async () => { await p.keyboard.press('Space'); await p.waitForTimeout(150); return state(); };
  await p.evaluate(() => { const d = Alpine.$data(document.body); if (!d.paused) d.togglePause(); });
  for (const [name, at] of [['Step', p.locator('[data-plate-tools] > button:visible').nth(1)], ['the theme button', p.locator('#theme-toggle')]]) {
    await at.focus();
    await at.evaluate((b) => { window.pressed = 0; b.addEventListener('click', () => { window.pressed++; }, { once: true }); });
    const before = await state();
    const after = await press();
    if (await p.evaluate(() => window.pressed) !== 1) fail(where, `Space on ${name} did not press it`);
    if (!after.paused) fail(where, `Space on ${name} started the plate`);
    if (name !== 'Step') {
      if (after.dark === before.dark) fail(where, `Space on ${name} left the theme`);
      await press();
    }
  }
  // Step brings the stage into view with a smooth scroll, which a busy machine starts late: it ends first
  await p.evaluate(() => new Promise((done) => {
    let y = scrollY; let same = 0;
    const look = () => { same = scrollY === y ? same + 1 : 0; y = scrollY; if (same > 30) done(); else requestAnimationFrame(look); };
    look();
  }));
  // where the canvas is on top: the reader may have put the charts over it
  const at = await p.evaluate(() => {
    const c = document.querySelector('#stage canvas');
    c.scrollIntoView({ block: 'center', behavior: 'instant' });
    const r = c.getBoundingClientRect();
    for (const y of [0.5, 0.9, 0.1]) for (const x of [0.5, 0.1, 0.9]) {
      const q = [r.left + x * r.width, r.top + y * r.height];
      if (document.elementFromPoint(...q) === c) return q;
    }
    return null;
  });
  if (!at) { fail(where, 'no part of the canvas can be pressed'); return; }
  await p.mouse.click(...at);
  const before = await state();
  const after = await press();
  if (after.paused === before.paused) fail(where, 'Space after a press on the canvas did not pause or start the plate');
  if (after.y !== before.y) fail(where, 'Space after a press on the canvas scrolled the page');
}

/** From a phone to a tablet, at the widths where the toolbar takes on its words: still one row. */
async function between(p, fail, lang, id) {
  const from = p.viewportSize();
  for (const width of [640, 768]) {
    await p.setViewportSize({ width, height: 900 });
    await p.waitForTimeout(300);
    const m = await p.evaluate(beside);
    if (m.rows > 1) fail(`${width} px ${lang}#/p/${id}`, `the toolbar breaks into ${m.rows} rows`);
    if (m.over > 1) fail(`${width} px ${lang}#/p/${id}`, `the page scrolls sideways by ${m.over} px`);
  }
  await p.setViewportSize(from);
  await p.waitForTimeout(300);
}

async function phone(p, { base, fail, axe }, lang, id) {
  const where = `phone ${lang}#/p/${id}`;
  await open(p, base, lang, id);
  for (const f of judgeRows(await p.evaluate(rows))) fail(where, f);
  await between(p, fail, lang, id);
  if (!(await p.locator('[data-more-button]').isVisible())) { fail(where, 'there is no More menu'); return; }
  const bar = await p.locator('[data-code-docs] [data-code-docs-link]').evaluateAll((ls) => ls.map((l) => [l.dataset.codeDocsLink, l.getAttribute('href')].join(' ')));
  await p.click('[data-more-button]');
  await p.waitForSelector('#plate-more', { state: 'visible', timeout: 5000 });
  const menu = await p.locator('#plate-more [role="menuitem"]:visible').evaluateAll((ls) => ls.map((l) => ({ text: l.textContent.trim(), link: l.dataset.moreLink && [l.dataset.moreLink, l.getAttribute('href')].join(' '), high: l.getBoundingClientRect().height, right: l.getBoundingClientRect().right, left: l.getBoundingClientRect().left })));
  const links = menu.map((m) => m.link).filter(Boolean);
  if (JSON.stringify([...links].sort()) !== JSON.stringify([...bar].sort())) fail(where, `More links ${links.join(', ')}, and the bar ${bar.join(', ')}`);
  for (const m of menu) if (m.high < 43.5 || m.left < 0 || m.right > 390) fail(where, `"${m.text}" is ${Math.round(m.high)} px high from ${Math.round(m.left)} to ${Math.round(m.right)}`);
  if (lang) for (const word of ['Nové semínko', 'Výchozí']) if (!menu.some((m) => m.text === word)) fail(where, `More does not say "${word}"`);
  await axe(p, `${where} with More open`);
  await p.keyboard.press('Escape');
  // where a tool answers for the plate, the page itself links it too
  const mcp = bar.filter((l) => l.startsWith('mcp ')).map((l) => l.slice(4));
  const page = await p.locator('[data-page-mcp]:visible').evaluateAll((ls) => ls.map((l) => l.getAttribute('href')));
  if (JSON.stringify(page) !== JSON.stringify(mcp)) fail(where, `the page links ${page.join(', ') || 'no tool'}, not ${mcp.join(', ') || 'none'}`);
  await keys(p, where, fail);
  await space(p, where, fail);
  // an item does its work and gives the focus back
  const seed = () => p.evaluate(() => new URLSearchParams(location.hash.split('?')[1]).get('seed'));
  const was = await seed();
  await p.click('[data-more-button]');
  await p.locator('#plate-more [role="menuitem"]').first().click();
  if (!(await p.waitForFunction((s) => new URLSearchParams(location.hash.split('?')[1]).get('seed') !== s, was, { timeout: 5000 }).then(() => true, () => false))) fail(where, 'Reseed in More left the seed');
  if (!(await focused(p)).more) fail(where, 'Reseed in More did not return the focus to its button');
  // Space on a link follows it, where a browser alone would scroll the page
  await p.keyboard.press('Enter');
  await entered(p, 0);
  await p.focus('#plate-more [data-more-link="ide"]');
  await p.keyboard.press('Space');
  if (!(await p.waitForFunction((h) => location.hash.startsWith(h), `#/ide/${id}`, { timeout: 5000 }).then(() => true, () => false))) fail(where, `Space on the IDE's link in More stayed at ${await p.evaluate(() => location.hash)}`);
}

/** What stands right of the picture at its height, and the picture's own width. */
const beside = () => {
  const c = document.querySelector('#stage canvas').getBoundingClientRect();
  const at = (q) => [...document.querySelectorAll(q)].map((e) => e.getBoundingClientRect())
    .some((r) => r.width > 200 && r.height > 60 && r.left >= c.right - 1 && r.top < c.top + 40 && r.bottom > c.top);
  const title = document.getElementById('plate-title').getBoundingClientRect();
  const tools = [...document.querySelectorAll('[data-plate-tools] > *')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0);
  return { rows: new Set(tools.map((r) => Math.round((r.top + r.bottom) / 8))).size, under: tools.every((r) => r.top >= title.bottom - 1), width: Math.round(c.width), chart: at('#charts .chart-panel'), readout: at('.plate-readout'),
    over: document.documentElement.scrollWidth - document.documentElement.clientWidth };
};

/** At 1280 px: the toolbar is one row, nothing beside the picture is an empty column, and every picture has the one width. */
async function desk(p, { base, fail }, seen, lang, id) {
  const where = `1280 px ${lang}#/p/${id}`;
  await open(p, base, lang, id);
  // a chart comes with the first readouts it is drawn from
  await p.waitForFunction(`(() => { const m = (${beside})(); return m.chart || m.readout; })()`, null, { timeout: 15000 }).catch(() => {});
  const m = await p.evaluate(beside);
  if (!m.chart && !m.readout) fail(where, 'the column beside the picture is empty');
  if (m.over > 1) fail(where, `the page scrolls sideways by ${m.over} px`);
  if (m.rows > 1) fail(where, `the toolbar breaks into ${m.rows} rows`);
  seen.widths.set(where, m.width);
  if (lang && m.under) seen.long++;
  await space(p, where, fail);
}

export async function auditPlatePage({ context, base, label, page, fail, log, axe, desktop }) {
  const out = (where, what) => fail(`${label} ${where}`, what);
  const p = await page(context, `${label} plate page`);
  if (!desktop) {
    for (const [i, id] of PLATES.entries()) for (const lang of LANGS) {
      log(`${label} plate page ${lang}${id}`);
      await phone(p, { base, fail: out, axe: i ? async () => {} : axe }, lang, id);
    }
  } else {
    await p.setViewportSize({ width: 1280, height: 900 });
    const seen = { widths: new Map(), long: 0 };
    for (const id of PLATES) for (const lang of LANGS) {
      log(`${label} plate page ${lang}${id}`);
      await desk(p, { base, fail: out }, seen, lang, id);
    }
    // the case the toolbar is judged for: a Czech title too long to share its row (Turingova zahrada)
    if (!seen.long) out('1280 px cs/', 'no title stands above its toolbar: the long title is not judged');
    if (new Set(seen.widths.values()).size > 1) out('1280 px', `the picture's width depends on the plate: ${[...seen.widths].map(([w, n]) => `${w} ${n}`).join(', ')}`);
  }
  await p.close();
}
