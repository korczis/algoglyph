// A plate under a thumb (rule project.one-control-one-code-block, ADR 0055), on one live plate of
// every wing: one finger on the picture scrolls the page, unless the plate says it draws with it; what
// changes the picture stands within a screen of it; a reading note shows no mark of its Markdown; the
// picture grows in full screen and the way out is in it, in the browser's own and, where that is
// missing, in the page's; at 360 px the stage is as high as its picture; and from 360 to 1024 px
// nothing in the top bar lies under another. Then the pages a phone reads (`PAGES`): the search is one
// press away and finds, a list is a few screens long, an answer in JSON and a document in the IDE have
// room, the first row of a JSON view stays one row in both languages and in a wider font, a paper starts with its title and breaks no name, and at 768 px every control still takes a
// finger. What a picture writes stands inside it and not on itself (`DRAWN`), and what is read is 16 px.
// Each judge is pure and refused a planted defect first.
import { config as targets, judge as judgeTargets, sizes } from './audit-targets.mjs';

/** The plates that move under the finger by design: their pointer draws or plays. */
export const DRAWS = ['fourier-epicycles', 'one-euro-filter'];

/** The pictures whose captions ran into one another or off the edge of a phone. crystal-diffraction joins with its proof, which its plate waits for (project.lean-debt-is-paid). */
export const DRAWN = ['#/p/knuth-morris-pratt', '#/lab/sorting', '#/lab/string-search'];

/** The words of one frame of a canvas `w` by `h` that are cut at its edge or lie on others. */
export function judgeWords({ words, w, h }) {
  const out = words.filter((t) => t.left < -1 || t.top < -1 || t.right > w + 1 || t.bottom > h + 1).map((t) => `"${t.name}" is cut at the edge of the picture`);
  return [...out, ...overlaps(words).map((o) => `the picture writes ${o}`)];
}

/** What is read, not scanned: at least this many words in one run, and the least size it has on a phone. */
export const READ = { words: 8, px: 16 };
export const judgeRead = (texts) => texts.filter((t) => t.words >= READ.words && t.px < READ.px).map((t) => `"${t.text}" is read at ${t.px} px, less than ${READ.px}`);

/** What is wrong with one plate's measurements on a phone, one line a finding. */
export function judgePlate(m, view = m.view) {
  const out = [];
  if (!m.draws && m.scrolled < 60) out.push(`a finger moved 150 px up on the picture scrolls the page by ${m.scrolled} px`);
  if (m.controls === null) out.push('no Parameters were found');
  else if (m.controls - m.pictureBottom > view) out.push(`the controls begin ${m.controls - m.pictureBottom} px under the picture, more than a screen of ${view} px`);
  if (m.marks.length) out.push(`a reading note shows its Markdown: ${m.marks.slice(0, 3).join(' ')}`);
  if (Math.abs(m.stage - m.picture) > 1) out.push(`the stage is ${m.stage} px high and its picture ${m.picture} px`);
  return out;
}

/** What is wrong with a full screen: `way` is whose it is. */
export function judgeFull(m, way) {
  if (!m.entered) return [`${way}: the button did not lead to full screen`];
  const out = [];
  if (m.full < m.before * 1.5) out.push(`${way}: the picture is ${m.full} px high in full screen and ${m.before} px outside it`);
  if (!(m.exit?.width >= 43.5 && m.exit.height >= 43.5)) out.push(`${way}: no control of 44 px leads out`);
  else if (!m.reached) out.push(`${way}: something lies over the way out`);
  if (!m.left) out.push(`${way}: the way out did not lead out`);
  return out;
}

/** The least room a reader gets: px of a JSON answer and of a diagram's words, the share of the screen of the IDE's document. */
export const ROOM = { json: 224, document: 0.5, screens: 30, title: 0.6, diagram: 13.5 };

/** What is wrong with the pages of a phone, by what was measured on each. */
export function judgePages({ search, list, json, ide, diagram, paper, view }) {
  const out = [];
  if (!search.focused) out.push('the search in the top bar does not open to the caret');
  else if (!search.found) out.push('the search in the top bar finds nothing');
  if (list.height > ROOM.screens * view) out.push(`the collection is ${list.height} px long, more than ${ROOM.screens} screens`);
  if (list.field > view) out.push(`the collection's own search is ${list.field} px down, past the first screen`);
  if (json < ROOM.json) out.push(`the answer in JSON has ${json} px, less than ${ROOM.json}`);
  if (ide < ROOM.document * view) out.push(`the IDE's document has ${ide} px of ${view}`);
  if (!(diagram >= ROOM.diagram)) out.push(`a diagram's words are ${diagram} px high, less than ${ROOM.diagram}`);
  if (paper.title > ROOM.title * view) out.push(`a paper's title is ${paper.title} px down`);
  if (paper.broken.length) out.push(`a paper breaks the name ${paper.broken.join(', ')}`);
  return out;
}

/** How much wider than here a font of another system may be: a Linux runner set More on a row of its own. */
export const WIDER = [1, 1.08];

/** What is wrong with the first row of a JSON view on a phone: the modes and More stand on one row, 44 px each, no word cut. */
export function judgeJsonBar(seen, font) {
  const at = font === 1 ? '' : `, its font ${font} times as wide`;
  if (seen.length !== 4) return [`the JSON view's first row has ${seen.length} buttons, not the three modes and More${at}`];
  const out = []; const mid = (b) => (b.top + b.bottom) / 2;
  const off = seen.filter((b) => Math.abs(mid(b) - mid(seen[0])) > 2);
  if (off.length) out.push(`${off.map((b) => `"${b.name}"`).join(', ')} is not on the row of "${seen[0].name}"${at}`);
  for (const b of seen) {
    if (b.cut > 0) out.push(`"${b.name}" is ${b.cut} px wider than its button${at}`);
    if (b.right - b.left < 43.5 || b.bottom - b.top < 43.5) out.push(`"${b.name}" is ${Math.round(b.right - b.left)}x${Math.round(b.bottom - b.top)} px, less than 44${at}`);
  }
  return [...out, ...overlaps(seen).map((o) => `the JSON view's buttons lie on one another: ${o}${at}`)];
}

/** The first row of one JSON view, its font made `font` times as wide. The words are measured, not the box: a flex button never scrolls. */
const jsonBar = (view, font) => view.evaluate((root, k) => {
  const own = [...root.querySelectorAll('[data-json-mode-btn], [data-json-act="more"]')].filter((e) => e.checkVisibility());
  const was = own.map((e) => parseFloat(getComputedStyle(e).fontSize));
  own.forEach((e, i) => { e.style.fontSize = `${was[i] * k}px`; });
  const seen = own.map((e) => {
    const { left, right, top, bottom } = e.getBoundingClientRect(); const r = document.createRange(); r.selectNodeContents(e);
    const words = r.getBoundingClientRect();
    return { name: e.textContent.trim(), left, right, top, bottom, cut: Math.ceil(Math.max(left - words.left, words.right - right, 0)) };
  });
  own.forEach((e) => { e.style.fontSize = ''; });
  return seen;
}, font);

/** The JSON views a phone shows, in both languages: an answer of the landing and the request of a livebook cell. */
export async function jsonBars({ context, base, label, page, fail, tool }) {
  const p = await page(context, `${label} phone JSON`);
  for (const lang of ['', 'cs/']) {
    for (const [route, sel] of [['#/', '[data-lab-wire] [data-json-view]:visible'], [`#/book/cell/${tool}`, '[data-json-view]:visible']]) {
      const where = `${label} phone ${lang}${route} JSON`;
      await p.goto(`${base}${lang}${route}`, { waitUntil: 'load' });
      if (route === '#/') await p.locator('#certified-labs').scrollIntoViewIfNeeded();
      const view = p.locator(sel).first();
      await view.waitFor({ timeout: 60000 });
      for (const k of WIDER) {
        // a cell draws its view again when it has run: a view taken off the page shows no button
        let seen = await jsonBar(view, k);
        for (let i = 0; i < 20 && !seen.length; i++) { await p.waitForTimeout(250); seen = await jsonBar(view, k); }
        for (const f of judgeJsonBar(seen, k)) fail(where, f);
      }
    }
  }
  // the control: the row as it was, free to wrap, in a font that fills it
  await p.addStyleTag({ content: '.ag-json-bar { display: flex !important; }' });
  if (!judgeJsonBar(await jsonBar(p.locator('[data-json-view]:visible').first(), 1.5), 1.5).some((f) => f.includes('not on the row'))) fail('phone negative control', 'a More on a row of its own was not refused');
  await p.close();
}

/** The controls of a bar that lie on one another. */
export function overlaps(boxes) {
  const out = [];
  boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
    const wide = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    if (wide > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) out.push(`"${a.name}" and "${b.name}" by ${Math.round(wide)} px`);
  }));
  return out;
}

/** One finger, 150 px up from a point, as a hand moves it; what the page scrolled. */
export async function swipe(p, cdp, x, y) {
  const from = await p.evaluate(() => scrollY);
  const touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at === null ? [] : [{ x, y: at }] });
  await touch('touchStart', y);
  for (let i = 1; i <= 10; i++) { await touch('touchMove', y - i * 15); await p.waitForTimeout(16); }
  await touch('touchEnd', null);
  await p.waitForTimeout(400);
  return (await p.evaluate(() => Math.round(scrollY))) - from;
}

/** Whether a finger on a canvas that p5 has shut is told from one on a canvas that is open. */
async function control(p, cdp, fail) {
  const page = (action) => `<!doctype html><meta name=viewport content="width=device-width"><body style="margin:0;height:3000px"><canvas style="width:300px;height:300px;touch-action:${action}"></canvas></body>`;
  await p.setContent(page('none'));
  if (await swipe(p, cdp, 150, 250) !== 0) fail('phone negative control', 'a canvas that takes the finger let the page scroll');
  await p.setContent(page('pan-y'));
  if (await swipe(p, cdp, 150, 250) < 60) fail('phone negative control', 'the page did not scroll under a finger on an open canvas');
}

const height = (p) => p.evaluate(() => Math.round(document.querySelector('#stage canvas')?.getBoundingClientRect().height ?? 0));

async function fullOnce(p, ms) {
  const before = await height(p);
  await p.locator('[data-plate-tools] [data-full-enter]').tap();
  const inside = () => (document.fullscreenElement ?? document.querySelector('.plate-full'))?.id === 'plate-view';
  const entered = await p.waitForFunction(inside, null, { timeout: ms }).then(() => true, () => false);
  if (!entered) return { entered };
  // the stage is mounted again once its new size has settled
  await p.waitForFunction((h) => (document.querySelector('#stage canvas')?.getBoundingClientRect().height ?? 0) >= h * 1.5, before, { timeout: ms }).catch(() => {});
  const full = await height(p);
  const { exit, reached } = await p.evaluate(() => {
    const e = document.querySelector('[data-full-exit]');
    const r = e?.getBoundingClientRect();
    return { exit: r && { width: r.width, height: r.height }, reached: !!r && e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) };
  });
  await p.locator('[data-full-exit]').tap({ timeout: ms }).catch(() => {});
  const left = await p.waitForFunction(() => !document.fullscreenElement && !document.querySelector('.plate-full, main[inert]'), null, { timeout: ms }).then(() => true, () => false);
  return { entered, before, full, exit, reached, left };
}

/** Before a page's own scripts: what the stage's canvas writes, with the frame it was written in. */
const listen = () => {
  const kept = []; let frame = 0;
  const tick = () => { frame++; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  const was = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function (t, x, y, ...rest) {
    if (this.canvas.closest('#stage') && String(t).trim()) {
      const m = this.measureText(t); const at = this.getTransform(); const k = this.canvas.width / this.canvas.clientWidth;
      const put = (X, Y) => [(at.a * X + at.c * Y + at.e) / k, (at.b * X + at.d * Y + at.f) / k];
      const [left, top] = put(x - m.actualBoundingBoxLeft, y - m.actualBoundingBoxAscent);
      const [right, bottom] = put(x + m.actualBoundingBoxRight, y + m.actualBoundingBoxDescent);
      kept.push({ frame, name: String(t).slice(0, 40), left, top, right, bottom });
      if (kept.length > 4000) kept.splice(0, 2000);
    }
    return was.call(this, t, x, y, ...rest);
  };
  // the last frame that is whole: the one before the newest
  window.__drawn = () => { const last = kept.findLast((t) => t.frame < frame)?.frame; return kept.filter((t) => t.frame === last); };
};

/** Every run of text a reader is meant to read: no label, badge, code, button, table head or cut line. */
const readable = (p) => p.evaluate(() => [...document.querySelectorAll('main :is(p, li, dd, span, div, td)')].flatMap((e) => {
  const own = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join(' ').trim();
  if (!own || !e.checkVisibility({ visibilityProperty: true }) || e.closest('.sr-only, .font-mono, .uppercase, .truncate, pre, code, button, a, select, svg, .katex, .cm-editor, .ag-shell, [class*="rounded-full"], [class*="rounded-sm"], [class*="rounded-md"]')) return [];
  return [{ words: own.split(/\s+/).length, px: parseFloat(getComputedStyle(e).fontSize), text: own.slice(0, 50) }];
}));

/** The pages of a phone, measured as a reader opens them. */
async function reading({ context, base, label, page, fail, first }) {
  const p = await page(context, `${label} phone pages`);
  const go = async (route, sel) => { await p.goto(`${base}${route}`, { waitUntil: 'load' }); await p.locator(sel).first().waitFor({ state: 'visible', timeout: 60000 }); };
  const high = (sel) => p.locator(sel).first().evaluate((e) => Math.round(e.getBoundingClientRect().height));
  const m = { view: 844 };
  await go(`#/p/${first}`, '[data-search-open]');
  await p.locator('[data-search-open]').tap();
  m.search = { focused: await p.waitForFunction(() => document.activeElement?.id === 'topbar-search', null, { timeout: 5000 }).then(() => true, () => false) };
  if (m.search.focused) {
    await p.keyboard.type('dijkstra');
    m.search.found = await p.locator('main [data-gallery-card="dijkstra"]').waitFor({ timeout: 10000 }).then(() => true, () => false);
    await p.keyboard.press('Enter');
    await p.fill('#browse-search', '');
  }
  await go('#/collection', '[data-gallery-card]');
  m.list = await p.evaluate(() => ({ height: document.documentElement.scrollHeight, field: Math.round(document.querySelector('#browse-search').getBoundingClientRect().top + scrollY) }));
  await go('#/', '[data-landing-hero]');
  await p.locator('#certified-labs').scrollIntoViewIfNeeded();
  const answer = p.locator('[data-lab-wire] .cm-scroller:visible').first();
  await answer.waitFor({ timeout: 60000 });
  m.json = await high('[data-lab-wire] .cm-scroller:visible');
  await p.locator('[data-lab-links]').scrollIntoViewIfNeeded();
  for (const f of judgeTargets(await sizes(p), '#/', targets.allowed)) fail(`${label} phone #/ with its labs`, f);
  await go(`#/ide/${first}`, '[data-ide-loaded] .ag-ide-document');
  m.ide = await p.evaluate(() => Math.max(...['[data-ide-preview]', '[data-ide-editor]'].map((s) => Math.round(document.querySelector(s).getBoundingClientRect().height))));
  await go('#/ide/quicksort?file=algorithms%2Fquicksort%2FREADME.md', '[data-ide-preview] [data-mermaid="drawn"] svg');
  m.diagram = await p.locator('[data-ide-preview] [data-mermaid="drawn"] svg').first().evaluate((e) => Math.round(160 * e.getBoundingClientRect().width / e.viewBox.baseVal.width) / 10);
  await go('papers/dijkstra/', '[data-paper] h1');
  m.paper = await p.evaluate(() => ({ title: Math.round(document.querySelector('[data-paper] h1').getBoundingClientRect().top),
    broken: [...document.querySelectorAll('.ag-markdown td:first-child code')].filter((c) => c.getClientRects().length > 1).map((c) => c.textContent) }));
  for (const f of judgePages(m)) fail(`${label} phone pages`, f);
  // the paper has the app's own switch of light and dark, and the app keeps the choice
  const dark = () => p.evaluate(() => [document.documentElement.classList.contains('dark'), localStorage.getItem('color-theme'), document.querySelector('[data-theme-switch]')?.getAttribute('aria-pressed')]);
  const [was] = await dark();
  await p.locator('[data-theme-switch]').tap({ timeout: 5000 }).catch(() => {});
  const now = await dark();
  if (now.join() !== [!was, was ? 'light' : 'dark', String(!was)].join()) fail(`${label} phone papers/dijkstra/`, `the theme switch left ${now.join(', ')}`);
  else await p.locator('[data-theme-switch]').tap();
  await p.close();
}

export async function auditPhone({ browser, base, theme, label, page, fail, axe, entries, readout, log }) {
  const began = Date.now();
  const open = async (width, height_, init) => {
    const context = await browser.newContext({ viewport: { width, height: height_ }, colorScheme: theme, hasTouch: true, isMobile: true, reducedMotion: 'no-preference', serviceWorkers: 'block' });
    if (init) await context.addInitScript(init);
    return context;
  };
  const show = async (p, where, id) => {
    await p.goto(`${base}#/p/${id}?seed=4242`, { waitUntil: 'load' });
    await readout(p, where, p.url());
    return p.evaluate(() => !!document.querySelector('#stage canvas'));
  };
  const context = await open(390, 844);
  const p = await page(context, `${label} phone`);
  const cdp = await context.newCDPSession(p);
  await control(p, cdp, fail);
  for (const id of entries) {
    const where = `${label} phone #/p/${id}`;
    if (!(await show(p, where, id))) continue;
    const m = await p.evaluate(() => {
      const canvas = document.querySelector('#stage canvas').getBoundingClientRect();
      const top = document.querySelector('[data-params]')?.getBoundingClientRect().top;
      const words = [...document.querySelectorAll('[data-note]')].map((n) => { const c = n.cloneNode(true); for (const x of c.querySelectorAll('code')) x.remove(); return c.textContent; });
      return { pictureBottom: Math.round(canvas.bottom), controls: top === undefined ? null : Math.round(top), picture: Math.round(canvas.height), view: innerHeight,
        stage: Math.round(document.querySelector('#stage').getBoundingClientRect().height), marks: words.flatMap((t) => t.match(/\*\*|`|\]\(/g) ?? []), x: canvas.left + canvas.width / 2, y: Math.min(canvas.bottom - 10, innerHeight - 40) };
    });
    m.scrolled = await swipe(p, cdp, m.x, m.y);
    m.draws = DRAWS.includes(id);
    for (const f of judgePlate(m)) fail(where, f);
  }
  const [first] = entries;
  for (const [way, init] of [['the browser\'s full screen', null], ['the page\'s own full screen', () => { delete Element.prototype.requestFullscreen; }]]) {
    const c = await open(390, 844, init);
    const q = await page(c, `${label} full`);
    const where = `${label} full #/p/${first}`;
    if (await show(q, where, first)) for (const f of judgeFull(await fullOnce(q, 8000), way)) fail(where, f);
    if (init) {
      await q.locator('[data-full-enter]').tap();
      await axe(q, `${where} covered`);
      await q.keyboard.press('Escape');
      if (await q.evaluate(() => !!document.querySelector('.plate-full'))) fail(where, 'Escape did not leave the page\'s own full screen');
    }
    await c.close();
  }
  for (const width of [360, 768, 820, 1024]) {
    const c = await open(width, 800);
    const q = await page(c, `${label} ${width}`);
    const where = `${label} ${width}px #/p/${first}`;
    if (await show(q, where, first)) {
      const seen = await q.evaluate(() => {
        const box = (e) => { const { left, right, top, bottom } = e.getBoundingClientRect(); return { left, right, top, bottom, name: (e.getAttribute('aria-label') || e.textContent.trim() || e.id).slice(0, 24) }; };
        const bar = [...document.querySelectorAll('nav.fixed :is(a, button, input, select)')].filter((e) => e.checkVisibility({ visibilityProperty: true }) && e.getBoundingClientRect().width > 1);
        return { bar: bar.map(box), stage: document.querySelector('#stage').getBoundingClientRect().height, picture: document.querySelector('#stage canvas').getBoundingClientRect().height, over: document.documentElement.scrollWidth - innerWidth };
      });
      for (const o of overlaps(seen.bar)) fail(where, `the top bar's controls lie on one another: ${o}`);
      if (Math.abs(seen.stage - seen.picture) > 1) fail(where, `the stage is ${Math.round(seen.stage)} px high and its picture ${Math.round(seen.picture)} px`);
      if (seen.over > 1) fail(where, `the page scrolls sideways by ${seen.over} px`);
    }
    await c.close();
  }
  const drawn = await open(390, 844, listen);
  const d = await page(drawn, `${label} words`);
  for (const route of DRAWN) {
    await d.goto(`${base}${route}?seed=4242`, { waitUntil: 'load' });
    await readout(d, `${label} phone ${route}`, d.url());
    await d.waitForFunction(() => window.__drawn().length > 2, null, { timeout: 30000 });
    const seen = await d.evaluate(() => { const c = document.querySelector('#stage canvas'); return { words: window.__drawn(), w: c.clientWidth, h: c.clientHeight }; });
    for (const f of judgeWords(seen)) fail(`${label} phone ${route}`, f);
  }
  for (const route of ['#/', `#/p/${first}`, '#/collection', '#/sources', '#/mcp', '#/workflow', '#/book', `#/ide/${first}`, 'papers/', 'papers/quicksort/', 'blog/']) {
    await d.goto(`${base}${route}`, { waitUntil: 'load' });
    await d.waitForTimeout(2500);
    for (const f of judgeRead(await readable(d))) fail(`${label} phone ${route}`, f);
  }
  await drawn.close();
  await reading({ context, base, label, page, fail, first });
  await jsonBars({ context, base, label, page, fail, tool: 'algoglyph.dijkstra' });
  await context.close();
  const tablet = await open(768, 1024);
  const t = await page(tablet, `${label} tablet`);
  for (const route of ['#/', `#/p/${first}`, '#/collection', '#/sources', `#/ide/${first}`, '#/mcp', 'papers/', 'papers/quicksort/']) {
    await t.goto(`${base}${route}`, { waitUntil: 'load' });
    await t.waitForTimeout(2500);
    for (const f of judgeTargets(await sizes(t), route, targets.allowed)) fail(`${label} 768px ${route}`, f);
  }
  await tablet.close();
  log(`${label} phone: ${entries.length} plates under a finger, two full screens and four widths in ${((Date.now() - began) / 1000).toFixed(0)} s`);
}
