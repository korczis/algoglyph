// Leaving a three.js plate where no graphics card draws (issue #217). Its drawing calls return at once
// and the software renderer works them off later: a plate that sends frames faster than that leaves
// some unfinished, and the browser finishes them (it reads each back into the 2D canvas) before it
// opens the next page. Counted behind a fence of the check's own, so the plate's word is not taken: at
// most one frame may be unfinished, from the first one on, running and paused. Once the first frame is
// finished (it compiles the shaders, which no plate can hurry) the reader is away within LEAVE_MS more
// than a blank page takes at the same moment.

/**
 * Milliseconds a reader may wait for the next page beyond what a blank page takes to leave: one frame's
 * time with room. A frame took 0.2 to 0.8 s on an 18-core machine loaded to 100.
 */
export const LEAVE_MS = 5000;
const DRAWN_MS = 90000;
/** How long the plate runs on before it is left: frames pile up in the first of these seconds. */
const RUN_MS = 6000;

function countFrames() {
  const seen = window.__frames = { sent: 0, finished: 0, unfinished: 0, most: 0 };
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

/** Leave the plate `id` once running and once paused; `where` names the pass in a finding. */
export async function auditLeaveFrames({ context, base, id, page, fail, log, where }) {
  for (const paused of [false, true]) {
    const at = `${where} ${paused ? 'paused' : 'running'}`;
    const p = await page(context, at);
    await p.addInitScript(countFrames);
    const blank = `${base}robots.txt`;
    const leave = async () => {
      const start = performance.now();
      const gone = await p.goto(blank, { waitUntil: 'commit', timeout: DRAWN_MS }).then(() => true, () => false);
      return gone ? performance.now() - start : Infinity;
    };
    await p.goto(`${base}robots.txt?before`, { waitUntil: 'load' });
    const nothing = await leave();
    await p.goto(`${base}#/p/${id}?seed=7`, { waitUntil: 'load' });
    if (!(await p.waitForFunction(() => window.__frames.finished > 0, null, { timeout: DRAWN_MS, polling: 100 }).then(() => true, () => false))) {
      fail(at, `${id} finished no frame in ${DRAWN_MS} ms`);
    } else {
      await p.waitForTimeout(RUN_MS);
      if (paused) await p.keyboard.press('Space');
      const { sent, most, unfinished } = await p.evaluate(() => window.__frames);
      const took = await leave();
      if (most > 1) fail(at, `${id} had ${most} frames unfinished at once (${sent} sent)`);
      if (took > nothing + LEAVE_MS) fail(at, `leaving ${id} took ${Math.round(took)} ms, a blank page ${Math.round(nothing)} ms`);
      log(`${at}: ${sent} frames, at most ${most} unfinished, ${unfinished} on leaving; left in ${Math.round(took)} ms (a blank page ${Math.round(nothing)} ms)`);
    }
    await p.close();
  }
}
