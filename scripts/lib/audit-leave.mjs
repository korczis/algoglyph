// Leaving a three.js plate where no graphics card draws (issue #217). Its drawing calls return at once
// and the software renderer works them off later: a plate that sends frames faster than that leaves
// some unfinished, and the browser finishes them (it reads each back into the 2D canvas) before it
// opens the next page. Counted behind a fence of the check's own, so the plate's word is not taken: at
// most one frame may be unfinished, from the first one on, running and paused, and the reader is away
// within LEAVE_MS more than a blank page takes at the same moment. A reader who leaves as soon as the
// plate is there leaves its first frame, which compiles the shaders, and the physical material's took
// most of that: no such shader may be made here. EARLY_MS only stands behind that, with room.
// `ask` bounds a question to the page and throws where it does not answer.

import { flush } from './v8-coverage.mjs';

/**
 * Milliseconds a reader may wait for the next page beyond what a blank page takes to leave: one frame's
 * time with room. A frame took 0.2 to 0.8 s on an 18-core machine loaded to 100.
 */
export const LEAVE_MS = 5000;
/**
 * The same for a reader who leaves within the plate's first second, while the page itself is still
 * painted: this long, or EARLY_TIMES what a flat plate takes to leave at the same moment, whichever is
 * more, for a busy machine slows both. In fresh browsers on one loaded to 70 and more: a flat plate 2 to
 * 7 s, this one 26 to 72 s before the repair of #217, 4 to 16 s after it.
 */
export const EARLY_MS = 20000;
export const EARLY_TIMES = 4;
const DRAWN_MS = 90000;
/** How long the plate runs on before it is left: frames pile up in the first of these seconds. */
const RUN_MS = 6000;

function countFrames() {
  const seen = window.__frames = { sent: 0, finished: 0, unfinished: 0, most: 0, physical: false };
  const { shaderSource } = WebGL2RenderingContext.prototype;
  WebGL2RenderingContext.prototype.shaderSource = function source(s, text) {
    // three.js's MeshStandardMaterial and MeshPhysicalMaterial
    seen.physical ||= /#define STANDARD\b/.test(text);
    return shaderSource.call(this, s, text);
  };
  const pending = [];
  const look = () => {
    while (pending.length && pending[0][0].getSyncParameter(pending[0][1], pending[0][0].SYNC_STATUS) !== pending[0][0].UNSIGNALED) {
      pending.shift();
      seen.finished++;
    }
    seen.unfinished = pending.length;
  };
  const { drawImage } = CanvasRenderingContext2D.prototype;
  CanvasRenderingContext2D.prototype.drawImage = function copied(source, ...rest) {
    drawImage.call(this, source, ...rest);
    // the picture of a view is a WebGL canvas of its own, beside the page
    const gl = source instanceof HTMLCanvasElement && !source.isConnected ? source.getContext('webgl2') : null;
    if (!gl) return;
    look();
    pending.push([gl, gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)]);
    gl.flush();
    seen.sent++;
    seen.unfinished = pending.length;
    seen.most = Math.max(seen.most, pending.length);
  };
  setInterval(look, 2);
}

/** Leave the plate `id` in its first second, then running, then paused; `where` names the pass in a finding. */
export async function auditLeaveFrames({ context, base, id, flat, page, fail, log, where, ask }) {
  for (const how of ['early', 'running', 'paused']) {
    const paused = how === 'paused';
    const at = `${where} ${how}`;
    const p = await page(context, at);
    await p.addInitScript(countFrames);
    const frames = () => ask(p.evaluate(() => ({ ...window.__frames })));
    // the page's own navigation: goto would first take the coverage, inside the time measured and
    // while the owed frames are finished (scripts/lib/v8-coverage.mjs)
    const leave = async (to) => {
      const start = performance.now();
      await ask(p.evaluate((u) => { location.href = u; }, to));
      const gone = await p.waitForURL(to, { waitUntil: 'commit', timeout: DRAWN_MS }).then(() => true, () => false);
      return gone ? performance.now() - start : Infinity;
    };
    await p.goto(`${base}robots.txt?before`, { waitUntil: 'load' });
    const nothing = await leave(`${base}robots.txt?blank`);
    const early = async (plate) => {
      await p.goto(`${base}#/p/${plate}?seed=7`, { waitUntil: 'load' });
      await p.waitForFunction(() => document.querySelector('#stage canvas'), null, { timeout: DRAWN_MS, polling: 20 });
      await p.waitForTimeout(700);
      return leave(`${base}robots.txt?after-${plate}`);
    };
    if (how === 'early') {
      const other = await early(flat);
      const took = await early(id);
      if (took > Math.max(EARLY_MS, EARLY_TIMES * other)) fail(at, `leaving ${id} in its first second took ${Math.round(took)} ms, ${flat} ${Math.round(other)} ms`);
      log(`${at}: left in ${Math.round(took)} ms (${flat} ${Math.round(other)} ms, a blank page ${Math.round(nothing)} ms)`);
      await ask(p.close());
      continue;
    }
    await p.goto(`${base}#/p/${id}?seed=7`, { waitUntil: 'load' });
    if (!(await p.waitForFunction(() => window.__frames.finished > 0, null, { timeout: DRAWN_MS, polling: 100 }).then(() => true, () => false))) {
      fail(at, `${id} finished no frame in ${DRAWN_MS} ms`);
    } else {
      if (paused) {
        // that Space pauses this plate: at most the frame owed is still drawn, then none; and it goes on
        await p.keyboard.press('Space');
        await p.waitForFunction(() => window.__frames.unfinished === 0, null, { timeout: DRAWN_MS, polling: 20 });
        const still = (await frames()).sent;
        await p.waitForTimeout(1500);
        const more = (await frames()).sent - still;
        if (more > 1) fail(at, `Space did not pause ${id}: ${more} frames in the 1.5 s after it`);
        await p.keyboard.press('Space');
      }
      await p.waitForTimeout(RUN_MS);
      await ask(flush(p));
      // taking the coverage let the owed frames be finished: they pile up again
      const taken = (await frames()).sent;
      await p.waitForFunction((n) => window.__frames.sent >= n + 3, taken, { timeout: DRAWN_MS, polling: 20 }).catch(() => fail(at, `${id} draws no more frames`));
      if (paused) await p.keyboard.press('Space');
      const { sent, most, unfinished, physical } = await frames();
      const took = await leave(`${base}robots.txt?after`);
      if (physical) fail(at, `${id} compiles the physical material's shaders where no graphics card draws`);
      if (most > 1) fail(at, `${id} had ${most} frames unfinished at once (${sent} sent)`);
      if (took > nothing + LEAVE_MS) fail(at, `leaving ${id} took ${Math.round(took)} ms, a blank page ${Math.round(nothing)} ms`);
      log(`${at}: ${sent} frames, at most ${most} unfinished, ${unfinished} on leaving; left in ${Math.round(took)} ms (a blank page ${Math.round(nothing)} ms)`);
    }
    await ask(p.close());
  }
}

/** The page is told a graphics card's name for its renderer (UNMASKED_RENDERER_WEBGL). */
function nameCard() {
  const gl = WebGL2RenderingContext.prototype;
  const { getParameter } = gl;
  gl.getParameter = function named(k) { return k === 0x9246 ? 'ANGLE (a graphics card, for the gate)' : getParameter.call(this, k); };
}

/**
 * The picture a reader with a graphics card sees, drawn once: under the gate's own renderer the plate
 * would start coarse, without shadows, bloom or multisampling, and a broken one of these would pass. The
 * page is told a card's name for its renderer; the plate itself has no switch for it.
 */
export async function auditFullPicture({ context, base, id, page, fail, log, where, ask }) {
  const at = `${where} full picture`;
  const p = await page(context, at);
  await p.addInitScript(countFrames);
  await p.addInitScript(nameCard);
  await p.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype;
    const { blitFramebuffer, shaderSource } = gl;
    const seen = window.__full = { resolved: 0, shadows: false, bloom: false, width: 0 };
    gl.blitFramebuffer = function resolve(...a) { seen.resolved++; seen.width ||= this.canvas.width; return blitFramebuffer.apply(this, a); };
    gl.shaderSource = function source(s, text) {
      seen.shadows ||= /#define USE_SHADOWMAP\b/.test(text);
      seen.bloom ||= /bloomTintColors/.test(text);
      return shaderSource.call(this, s, text);
    };
  });
  await p.goto(`${base}#/p/${id}?seed=7`, { waitUntil: 'load' });
  if (!(await p.waitForFunction(() => document.querySelector('#stage canvas')?.dataset.drawn === 'yes', null, { timeout: DRAWN_MS, polling: 100 }).then(() => true, () => false))) {
    fail(at, `${id} finished no full frame in ${DRAWN_MS} ms`);
  } else {
    const { seen, width, deviation } = await ask(p.evaluate(() => {
      const c = document.querySelector('#stage canvas');
      const d = c.getContext('2d').getImageData(0, 0, c.width, Math.round(c.height * 0.7)).data;
      let [sum, sq] = [0, 0];
      for (let i = 0; i < d.length; i += 4) { const v = d[i] + d[i + 1] + d[i + 2]; sum += v; sq += v * v; }
      return { seen: { ...window.__full, physical: window.__frames.physical }, width: c.width, deviation: Math.sqrt(sq / (d.length / 4) - (sum / (d.length / 4)) ** 2) };
    }));
    if (seen.width !== width) fail(at, `${id} first drew ${seen.width} px for a canvas of ${width}`);
    for (const [what, there] of [['physical materials', seen.physical], ['multisampling', seen.resolved], ['shadows', seen.shadows], ['bloom', seen.bloom]]) if (!there) fail(at, `${id} draws no ${what} on a graphics card`);
    if (deviation < 4) fail(at, `${id}'s picture is flat (deviation ${deviation.toFixed(1)})`);
    log(`${at}: ${seen.width} px, deviation ${deviation.toFixed(1)}`);
  }
  await ask(p.close());
}

/**
 * How finely the plate draws on graphics cards of several speeds, by a virtual clock in the page: nothing
 * is drawn, and a frame's fence is signalled once the time the check gives a frame of that size is over.
 * The widths the picture is drawn at tell the level (src/core/quality.ts).
 */
export async function auditQuality({ context, base, id, page, fail, log, where, ask }) {
  const at = `${where} quality`;
  const p = await page(context, at);
  // paused before the page is there: an installed clock runs on in real time between two calls of
  // runFor, and the gate's own processor time would be judged as the card's
  await p.clock.install({ time: 0 });
  await p.clock.pauseAt(1000);
  const run = async (ms) => { for (let t = 0; t < ms; t += 250) await ask(p.clock.runFor(250)); };
  await p.addInitScript(nameCard);
  await p.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype;
    for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'blitFramebuffer']) gl[k] = () => undefined;
    const { drawImage } = CanvasRenderingContext2D.prototype;
    CanvasRenderingContext2D.prototype.drawImage = function copied(source, ...rest) {
      if (source.isConnected !== false) drawImage.call(this, source, ...rest);
    };
    // a card's time goes with the pixels; `flat` is a processor's, which no size changes
    const card = window.__card = { ms: 8, flat: false, widths: [] };
    let full = 0;
    gl.fenceSync = function fence() {
      const w = this.canvas.width;
      full ||= w;
      if (card.widths.at(-1) !== w) card.widths.push(w);
      return { until: performance.now() + card.ms * (card.flat ? 1 : (w / full) ** 2) };
    };
    gl.getSyncParameter = (f) => (performance.now() >= f.until ? 0x9119 : 0x9118);
    gl.deleteSync = () => undefined;
  });
  await p.goto(`${base}#/p/${id}?size=5&map=none&seed=7`, { waitUntil: 'load' });
  // its files come in real time, its timers and frames only by the clock
  const until = performance.now() + DRAWN_MS;
  let sent = 0;
  while (!sent && performance.now() < until) {
    await ask(p.clock.runFor(50));
    await p.waitForTimeout(20);
    sent = await ask(p.evaluate(() => window.__card.widths.length));
  }
  if (!sent) {
    fail(at, `${id} sent no frame`);
  } else {
    const start = performance.now();
    const [full] = await ask(p.evaluate(() => window.__card.widths));
    const steps = [
      ['a card that keeps up', { ms: 8, flat: false }, 3000, ['fine']],
      ['a card that misses every second tick', { ms: 20, flat: false }, 14000, ['fine', 'coarse', 'fine', 'coarse']],
      ['the same once nothing else holds it', { ms: 3, flat: false }, 22000, ['coarse', 'fine']],
      ['a slow processor', { ms: 40, flat: true }, 4000, ['fine', 'coarse', 'fine']],
    ];
    for (const [what, card, ms, want] of steps) {
      await ask(p.evaluate((c) => { Object.assign(window.__card, c); window.__card.widths = window.__card.widths.slice(-1); }, card));
      await run(ms);
      const seen = (await ask(p.evaluate(() => window.__card.widths))).map((w) => (w === full ? 'fine' : 'coarse'));
      if (seen.join() !== want.join()) fail(at, `${what}: ${id} was drawn ${seen.join(', ')}, not ${want.join(', ')}`);
    }
    log(`${at}: ${steps.length} cards in ${Math.round((performance.now() - start) / 1000)} s`);
  }
  await ask(p.close());
}
