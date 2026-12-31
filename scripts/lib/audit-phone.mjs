// A plate under a thumb (rule project.one-control-one-code-block, ADR 0055), on one live plate of
// every wing: one finger on the picture scrolls the page, unless the plate says it draws with it; what
// changes the picture stands within a screen of it; a reading note shows no mark of its Markdown; the
// picture grows in full screen and the way out is in it, in the browser's own and, where that is
// missing, in the page's; at 360 px the stage is as high as its picture; and from 360 to 1024 px
// nothing in the top bar lies under another. Each judge is pure and refused a planted defect first.

/** The plates that move under the finger by design: their pointer draws or plays. */
export const DRAWS = ['fourier-epicycles', 'one-euro-filter'];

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
  await context.close();
  log(`${label} phone: ${entries.length} plates under a finger, two full screens and four widths in ${((Date.now() - began) / 1000).toFixed(0)} s`);
}
