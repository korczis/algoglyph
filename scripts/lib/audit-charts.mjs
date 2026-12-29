// The layout section's walk of what a plate's pictures say beside its charts, in a real browser:
//   - a chart keeps its panel when its title changes: another modulation (a title that names it) and a
//     measured slope (a title that carries it) leave one panel, whose title is the present one;
//   - a panel goes with its run: a sort's rounds have a chart of their own at the default size and are on
//     the work chart at the smallest one, which leaves one panel;
//   - a chart of one run shows it: the first point of a reader's own runs is drawn, not an empty grid;
//   - no text a plate writes on its canvas is cut by the canvas's edge, in the family whose caption is
//     the longest.
// Unit tests: test/chart-panels.test.ts, test/charts.test.ts and the modulation plate's own.

const WAIT_MS = 60_000;

/**
 * Pause the plate as a reader does. A software renderer (every CI runner has one) presents a few
 * frames a second and one read of a canvas then waits for all of them, a second and more; behind a
 * plate that keeps drawing, a read or a navigation can wait past any bound.
 */
export async function rest(p) {
  const paused = await p.waitForFunction(() => {
    const b = [...document.querySelectorAll('button.btn-primary')].find((x) => x.getAttribute('@click') === 'togglePause()' && x.getClientRects().length);
    if (!b) return false;
    // the word of a paused plate, in the page's own language
    const word = /paused \? '([^']+)'/.exec(b.querySelector('[x-text]')?.getAttribute('x-text') ?? '')?.[1];
    if (b.textContent.trim() === word) return true;
    b.click();
    return false;
  }, null, { timeout: WAIT_MS, polling: 500 }).then(() => true, () => false);
  if (!paused) throw new Error('the plate has no Pause that holds');
}

/** Keep each text the stage's canvas is asked to write past its own edge, in canvas pixels. */
function watchText() {
  window.__cut = [];
  const write = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function fillText(text, x, y, ...rest) {
    if (this.canvas.closest?.('#stage')) {
      const m = this.getTransform();
      const box = this.measureText(text);
      const left = m.a * (x - box.actualBoundingBoxLeft) + m.e;
      const right = m.a * (x + box.actualBoundingBoxRight) + m.e;
      if (left < -1 || right > this.canvas.width + 1) window.__cut.push(`"${text}" ${Math.round(left)}..${Math.round(right)} of ${this.canvas.width}`);
    }
    return write.call(this, text, x, y, ...rest);
  };
}

export async function auditCharts({ context, base, label, page, fail, log }) {
  const p = await page(context, `${label} charts`);
  await p.addInitScript(watchText);
  const titles = () => p.evaluate(() => [...document.querySelectorAll('#charts .chart-panel h2')].map((h) => h.textContent));
  /** The chart whose title matches is there; then it is the only one. */
  const single = async (where, pattern) => {
    const came = await p.waitForFunction((re) => [...document.querySelectorAll('#charts .chart-panel h2')].some((h) => new RegExp(re).test(h.textContent)),
      pattern, { timeout: WAIT_MS, polling: 200 }).then(() => true, () => false);
    const now = await titles();
    if (!came) fail(where, `no chart is titled /${pattern}/ (${now.join('; ') || 'none'})`);
    else if (now.length !== 1) fail(where, `${now.length} charts for one measurement: ${now.join('; ')}`);
  };

  const modem = `${label} charts #/p/modulation-and-demodulation`;
  log(modem);
  await p.goto(`${base}#/p/modulation-and-demodulation?seed=4242`, { waitUntil: 'load' });
  await p.waitForSelector('#param-family', { timeout: WAIT_MS });
  await single(modem, 'QAM: symbol error rate');
  await p.selectOption('#param-family', 'analogue-amplitude');
  await single(modem, 'SINAD over the noise');
  await p.selectOption('#param-family', 'phase-shift');
  await single(modem, 'PSK: symbol error rate');
  // the radar family writes the longest caption of the plate
  await p.evaluate(() => { window.__cut = []; });
  await p.selectOption('#param-family', 'radar');
  const answered = await p.waitForSelector('[data-readout="Farthest"]', { timeout: WAIT_MS }).then(() => true, () => false);
  if (!answered) fail(modem, 'the radar family gave no answer');
  await p.waitForTimeout(500);
  const cut = await p.evaluate(() => [...new Set(window.__cut)]);
  if (cut.length) fail(modem, `the canvas cuts ${cut.length} text(s), first ${cut[0]}`);

  const hull = `${label} charts #/p/graham-scan`;
  log(hull);
  await p.goto(`${base}#/p/graham-scan?seed=4242`, { waitUntil: 'load' });
  await single(hull, 'as n grows \\(slope');
  // the slope is measured anew with each size: a few of them, and still one chart
  await p.waitForTimeout(4000);
  await single(hull, 'as n grows \\(slope');

  const rounds = `${label} charts #/p/introselect`;
  log(rounds);
  await p.goto(`${base}#/p/introselect?seed=4242`, { waitUntil: 'load' });
  const two = await p.waitForFunction(() => document.querySelectorAll('#charts .chart-panel').length === 2, null, { timeout: WAIT_MS, polling: 200 }).then(() => true, () => false);
  if (!two) fail(rounds, `the run's rounds have no chart of their own (${(await titles()).join('; ')})`);
  await p.fill('#param-n', '8');
  await p.waitForFunction(() => document.querySelectorAll('#charts .chart-panel').length === 1, null, { timeout: 10_000, polling: 200 }).catch(() => {});
  await single(rounds, '^Work so far$');

  // one run, one point: the chart's own ink is on it (its first series' colour, far from the text's)
  const burst = `${label} charts #/p/on-off-keyed-bursts`;
  log(burst);
  await p.goto(`${base}#/p/on-off-keyed-bursts?seed=4242`, { waitUntil: 'load' });
  await single(burst, 'Your runs of this burst');
  await rest(p);
  const inked = await p.waitForFunction(() => {
    const c = document.querySelector('#charts [data-chart] canvas');
    if (!c?.width) return false;
    // under the legend, whose key has the colour as well: a mark 8 px across
    const top = Math.round(36 * window.devicePixelRatio);
    const { data } = c.getContext('2d').getImageData(0, top, c.width, c.height - top);
    let n = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 200 && data[i + 2] - data[i] > 100) n++;
    return n > 20;
  }, null, { timeout: WAIT_MS, polling: 1000 }).then(() => true, () => false);
  if (!inked) fail(burst, 'the first run of the reader is not drawn on its chart');
  await p.close();
}
