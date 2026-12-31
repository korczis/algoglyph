// The words of a chart in a real browser: no name, number or legend entry is drawn past the edge of its
// chart, where the canvas cuts it, no legend is paged or cuts a name, and every series is named where a
// reader finds it, on the chart or in the list of buttons below it. The widths are the narrow ones, a
// phone's column and the column beside the picture at 1280 px. The plates have long names at the ends of
// their lines, four of them, a legend of many, and an axis with a long name, and are judged in both
// languages; so is every comparison lab and certified lab, in one language in the dark passes and in the
// other in the light ones, since a theme moves no word. Unit tests: test/chart-words.test.ts.
import { loadLabs } from './certified-labs-data.mjs';

const WAIT_MS = 60_000;
/** How long after its readouts a lab may take to publish its chart. */
const BARE_MS = 10_000;
const PLATES = ['joint-angle', 'heapsort', 'modulation-and-demodulation', 'spectra'];
/** A finger's size, on a phone (rule project.one-control-one-code-block). */
const TAP = 44;

/** Keep what each chart's canvas shows now, with the pixels a text passes its edge, or its clip, by. */
function watchCharts() {
  const shown = window.__chartWords = new Map();
  const proto = CanvasRenderingContext2D.prototype;
  const { fillText, clearRect, rect, clip, save, restore } = proto;
  const chart = (c) => !!c.closest?.('[data-chart],[data-lab-chart]');
  const clips = new WeakMap(); // of each context: the clip now, those saved, and the last rectangle of its path
  const of = (g) => { if (!clips.has(g)) clips.set(g, { now: null, kept: [], path: null }); return clips.get(g); };
  const place = (m, x, y) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f];
  proto.save = function keep() { const s = of(this); s.kept.push(s.now); return save.call(this); };
  proto.restore = function back() { const s = of(this); if (s.kept.length) s.now = s.kept.pop(); return restore.call(this); };
  proto.rect = function box(x, y, w, h) {
    const m = this.getTransform();
    const [a, b] = [place(m, x, y), place(m, x + w, y + h)];
    of(this).path = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])];
    return rect.call(this, x, y, w, h);
  };
  proto.clip = function cut(...how) { const s = of(this); s.now = s.path; return clip.apply(this, how); };
  proto.clearRect = function clear(x, y, w, h) {
    if (chart(this.canvas) && x <= 0 && y <= 0 && w * h >= this.canvas.width * this.canvas.height * 0.2) shown.set(this.canvas, []);
    return clearRect.call(this, x, y, w, h);
  };
  proto.fillText = function write(text, x, y, ...rest) {
    if (chart(this.canvas) && String(text).trim()) {
      const m = this.getTransform();
      const b = this.measureText(text);
      const past = ([left, top, right, bottom]) => {
        let out = 0;
        for (const dx of [-b.actualBoundingBoxLeft, b.actualBoundingBoxRight]) for (const dy of [-b.actualBoundingBoxAscent, b.actualBoundingBoxDescent]) {
          const [px, py] = place(m, x + dx, y + dy);
          out = Math.max(out, left - px, top - py, px - right, py - bottom);
        }
        return Math.round(out / (window.devicePixelRatio || 1));
      };
      const inside = of(this).now;
      if (!shown.has(this.canvas)) shown.set(this.canvas, []);
      shown.get(this.canvas).push({ text: String(text), out: past([0, 0, this.canvas.width, this.canvas.height]), cut: inside ? past(inside) : 0 });
    }
    return fillText.call(this, text, x, y, ...rest);
  };
}

/** What a reader sees of each chart on the page: its texts, its list of names, and the series of its table. */
const read = (p) => p.evaluate(() => {
  const seen = [...window.__chartWords.keys()].filter((c) => c.isConnected && c.getClientRects().length);
  const charts = [...new Set(seen.map((c) => c.closest('[data-chart],[data-lab-chart]')))];
  return charts.map((el) => ({
    texts: seen.filter((c) => el.contains(c)).flatMap((c) => window.__chartWords.get(c)),
    names: [...el.parentElement.querySelectorAll('[data-series-names] button')].filter((b) => b.getClientRects().length).map((b) => {
      const r = b.getBoundingClientRect();
      return { text: b.textContent, width: r.width, height: r.height, cut: b.scrollWidth > b.clientWidth + 1 || r.left < 0 || r.right > innerWidth, pressed: b.getAttribute('aria-pressed') };
    }),
    series: [...new Set([...el.parentElement.querySelectorAll('table tbody td:first-child')].map((t) => t.textContent))],
  }));
});

/** What is wrong with the words of one chart, as `read` gives them; `phone`: a finger points here. */
export function judgeWords({ texts, names, series }, phone) {
  const wrong = [];
  const some = (list) => [...new Set(list)].join(', ');
  const past = texts.filter((t) => t.out > 1);
  if (past.length) wrong.push(`the chart cuts ${past.length} text(s) at its edge: ${some(past.map((t) => `"${t.text}" by ${t.out} px`))}`);
  const pager = texts.find((t) => /^\d+\/\d+$/.test(t.text));
  if (pager) wrong.push(`the legend is paged (${pager.text})`);
  const cut = texts.filter((t) => t.out <= 1 && t.cut > 1);
  if (cut.length) wrong.push(`the legend cuts ${cut.length} name(s): ${some(cut.map((t) => `"${t.text}" by ${t.cut} px`))}`);
  const said = texts.map((t) => t.text).join(' ');
  const lost = series.filter((s) => !said.includes(s) && !names.some((n) => n.text === s));
  if (lost.length) wrong.push(`${lost.length} series named neither on the chart nor below it: ${some(lost)}`);
  const bad = names.filter((n) => n.cut || !/^(?:true|false)$/.test(n.pressed ?? '') || (phone && Math.min(n.width, n.height) < TAP));
  if (bad.length) wrong.push(`${bad.length} name(s) below the chart are cut, without a state or under ${TAP} px: ${some(bad.map((n) => `"${n.text}" ${Math.round(n.width)}x${Math.round(n.height)}`))}`);
  return wrong;
}

/** Point at both sides of the first chart: its tooltip stays between the chart's own edges. */
async function points(p, where, fail) {
  const canvas = p.locator('[data-chart] canvas').first();
  await canvas.scrollIntoViewIfNeeded();
  let shown = 0;
  for (const at of [0.3, 0.75]) {
    const r = await canvas.boundingBox();
    await p.mouse.move(r.x + r.width * at, r.y + r.height / 2);
    await p.waitForTimeout(500);
    const tip = await p.evaluate(() => {
      const el = document.querySelector('[data-chart]');
      const t = [...el.children].find((d) => !d.querySelector('canvas') && d.textContent && getComputedStyle(d).visibility === 'visible');
      const [a, b] = [t?.getBoundingClientRect(), el.getBoundingClientRect()];
      return t && { left: Math.round(a.left - b.left), right: Math.round(b.right - a.right), over: t.scrollWidth - t.clientWidth };
    });
    if (!tip) continue;
    shown++;
    if (Math.min(tip.left, tip.right) < -1 || tip.over > 1) fail(where, `the tooltip leaves its chart, ${tip.left} px from its left edge, ${tip.right} px from its right one, ${tip.over} px of it cut`);
  }
  if (!shown) fail(where, 'no tooltip came where the chart was pointed at');
}

/** A name of the list, by the keyboard: its series goes and comes back, and the chart keeps its height. */
async function toggles(p, where, fail) {
  const button = p.locator('[data-series-names] button').first();
  const state = () => p.evaluate(() => {
    const b = document.querySelector('[data-series-names] button');
    return { pressed: b.getAttribute('aria-pressed'), focus: document.activeElement === b, height: b.parentElement.previousElementSibling.getBoundingClientRect().height };
  });
  await button.focus();
  const was = await state();
  const states = [];
  for (const key of ['Enter', 'Space']) { await p.keyboard.press(key); await p.waitForTimeout(300); states.push(await state()); }
  const [off, on] = states;
  if (was.pressed !== 'true' || off.pressed !== 'false' || on.pressed !== 'true') fail(where, `a name says pressed=${was.pressed}, then ${off.pressed} after Enter and ${on.pressed} after Space`);
  if (!off.focus || !on.focus) fail(where, 'a name loses the focus when it is pressed');
  if (off.height !== was.height || on.height !== was.height) fail(where, `the chart's height changes with its names: ${was.height}, ${off.height}, ${on.height}`);
}

export async function auditChartWords({ context, base, label, page, fail, log, theme, desktop, labs }) {
  const open = async () => {
    const p = await page(context, `${label} chart words`);
    await p.addInitScript(watchCharts);
    if (desktop) await p.setViewportSize({ width: 1280, height: 900 });
    return p;
  };
  /** Judge the charts of a route once they are drawn and settled; a lab may have no measurement yet, and is judged as it is. */
  const judge = async (p, { route, bare = false }) => {
    const where = `${label} chart words ${route}`;
    log(where);
    // a page of its own each time: a new hash alone would leave the last route's chart to be judged
    await p.goto(`${base}robots.txt`);
    await p.goto(`${base}${route}`, { waitUntil: 'load' });
    const words = () => [...window.__chartWords].some(([c, t]) => c.isConnected && c.getClientRects().length && t.length > 3);
    if (bare) await p.waitForSelector('[data-readout]', { timeout: WAIT_MS }).catch(() => fail(where, 'the lab gave no answer'));
    const drawn = await p.waitForFunction(words, null, { timeout: bare ? BARE_MS : WAIT_MS, polling: 200 }).then(() => true, () => false);
    if (!drawn && bare) log(`${where}: no measurement yet`);
    else if (!drawn) { fail(where, 'no chart is seen with its words'); return; }
    await p.waitForTimeout(1500);
    const charts = await read(p);
    if (drawn && !charts.some((c) => c.texts.length)) fail(where, 'the chart went before its words were judged');
    for (const c of charts) for (const wrong of judgeWords(c, !desktop)) fail(where, wrong);
  };
  const mine = theme === 'dark' ? '' : 'cs/';
  const routes = [...['', 'cs/'].flatMap((lang) => PLATES.map((id) => ({ route: `${lang}#/p/${id}?seed=4242` }))),
    ...loadLabs().labs.map((l) => ({ route: `${mine}#/?cert=${l.id}` })), ...labs.map((id) => ({ route: `${mine}#/lab/${id}?seed=4242`, bare: true }))];
  // two pages side by side: each waits for its charts most of the time
  await Promise.all([0, 1].map(async (half) => {
    const p = await open();
    for (const r of routes.filter((_, i) => i % 2 === half)) await judge(p, r);
    await p.close();
  }));
  const p = await open();
  // the narrowest phone, and the longest names
  if (!desktop) {
    const wide = p.viewportSize();
    await p.setViewportSize({ width: 360, height: 844 });
    await judge(p, { route: 'cs/#/p/joint-angle?seed=4242' });
    await points(p, `${label} chart words cs/#/p/joint-angle at 360 px`, fail);
    await p.setViewportSize(wide);
  }
  for (const lang of ['', 'cs/']) {
    // the lab of the most kernels, whose names no legend of a few rows can hold
    await judge(p, { route: `${lang}#/lab/sorting?seed=4242` });
    if (await p.locator('[data-series-names] button').count()) await toggles(p, `${label} chart words ${lang}#/lab/sorting`, fail);
    else fail(`${label} chart words ${lang}#/lab/sorting`, 'the chart has no list of its names');
  }
  // negative controls: a name across the edge, a paged legend that cuts one, and a name gone from the
  // list, as the lab's chart had them before the list, must be seen
  const planted = await p.evaluate(() => {
    const c = [...window.__chartWords.keys()].find((x) => x.isConnected && x.getClientRects().length);
    if (!c) return false;
    const g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillText('planted past the edge', c.width - 20, 40);
    g.save();
    g.beginPath(); g.rect(0, 0, 60, 40); g.clip();
    g.fillText('planted in a paged legend', 40, 20);
    g.restore();
    g.fillText('1/12', 80, 20);
    // the first series is measured first, so its table has it by now
    document.querySelector('[data-series-names] button')?.remove();
    return true;
  });
  const seen = planted ? (await read(p)).flatMap((c) => judgeWords(c, !desktop)).join('\n') : '';
  for (const [what, want] of [['a name past the edge of a chart', /at its edge: .*planted past/], ['a paged legend', /paged \(1\/12\)/],
    ['a name cut by its legend', /legend cuts .*planted in/], ['a series without its name', /named neither/]]) if (!want.test(seen)) fail(`${label} chart words`, `negative control: ${what} was not seen`);
  await p.close();
}
