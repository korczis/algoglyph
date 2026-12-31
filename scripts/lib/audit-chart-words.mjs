// The words of a chart in a real browser: no name, number or legend entry is drawn past the edge of its
// chart, where the canvas cuts it. The widths are the narrow ones, a phone's column and the column beside
// the picture at 1280 px, in both languages. The plates have long names at the ends of their lines, four
// of them, a legend of many, and an axis with a long name. Unit tests: test/charts.test.ts.
const WAIT_MS = 60_000;
const PLATES = ['joint-angle', 'heapsort', 'modulation-and-demodulation', 'spectra'];

/** Keep what each chart's canvas shows now, with the pixels a text passes its edge by. */
function watchCharts() {
  const shown = window.__chartWords = new Map();
  const proto = CanvasRenderingContext2D.prototype;
  const { fillText, clearRect } = proto;
  const chart = (c) => !!c.closest?.('[data-chart]');
  proto.clearRect = function clear(x, y, w, h) {
    if (chart(this.canvas) && x <= 0 && y <= 0 && w * h >= this.canvas.width * this.canvas.height * 0.2) shown.set(this.canvas, []);
    return clearRect.call(this, x, y, w, h);
  };
  proto.fillText = function write(text, x, y, ...rest) {
    if (chart(this.canvas) && String(text).trim()) {
      const m = this.getTransform();
      const b = this.measureText(text);
      let out = 0;
      for (const dx of [-b.actualBoundingBoxLeft, b.actualBoundingBoxRight]) for (const dy of [-b.actualBoundingBoxAscent, b.actualBoundingBoxDescent]) {
        const px = m.a * (x + dx) + m.c * (y + dy) + m.e;
        const py = m.b * (x + dx) + m.d * (y + dy) + m.f;
        out = Math.max(out, -px, -py, px - this.canvas.width, py - this.canvas.height);
      }
      if (!shown.has(this.canvas)) shown.set(this.canvas, []);
      shown.get(this.canvas).push({ text: String(text), out: Math.round(out / (window.devicePixelRatio || 1)) });
    }
    return fillText.call(this, text, x, y, ...rest);
  };
}

/** The texts now on the page's charts: how many, and those past an edge. */
const read = (p) => p.evaluate(() => {
  const texts = [...window.__chartWords].filter(([c]) => c.isConnected && c.getClientRects().length).flatMap(([, t]) => t);
  return { count: texts.length, past: [...new Set(texts.filter((t) => t.out > 1).map((t) => `"${t.text}" by ${t.out} px`))] };
});

export async function auditChartWords({ context, base, label, page, fail, log, desktop }) {
  const p = await page(context, `${label} chart words`);
  await p.addInitScript(watchCharts);
  if (desktop) await p.setViewportSize({ width: 1280, height: 900 });
  for (const lang of ['', 'cs/']) for (const id of PLATES) {
    const where = `${label} chart words ${lang}#/p/${id}`;
    log(where);
    await p.goto(`${base}${lang}#/p/${id}?seed=4242`, { waitUntil: 'load' });
    const drawn = await p.waitForFunction(() => [...window.__chartWords].some(([c, t]) => c.isConnected && c.getClientRects().length && t.length > 3), null, { timeout: WAIT_MS, polling: 200 }).then(() => true, () => false);
    if (!drawn) { fail(where, 'no chart is seen with its words'); continue; }
    await p.waitForTimeout(1500);
    const { count, past } = await read(p);
    if (!count) fail(where, 'the chart went before its words were judged');
    if (past.length) fail(where, `the chart cuts ${past.length} text(s) at its edge: ${past.join(', ')}`);
  }
  // negative control: a name written across the edge of the last chart must be seen
  const planted = await p.evaluate(() => {
    const c = [...window.__chartWords.keys()].find((x) => x.isConnected && x.getClientRects().length);
    if (!c) return false;
    const g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillText('planted past the edge', c.width - 20, 40);
    return true;
  });
  if (!planted || !(await read(p)).past.some((t) => t.includes('planted'))) fail(`${label} chart words`, 'negative control: a name past the edge of a chart was not seen');
  await p.close();
}
