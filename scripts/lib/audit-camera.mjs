// The browser gate's camera section (scripts/audit-ui.mjs --only camera, korczis/algoglyph#70): a
// plate that takes a camera frame into a declared input, judged in real Chromium.
//   - the plates are derived from their code: every algorithms/<id>/plate/*.ts that declares
//     `camera: { data: '<input>' ... }` (src/core/plate.ts CameraInput); none found is a failure;
//   - nothing asks for the camera before the reader's click;
//   - with Chromium's fake device and fake prompt (--use-fake-device-for-media-stream,
//     --use-fake-ui-for-media-stream) a click takes one frame: the card says so, the plate runs
//     on the derived spectrum, every track the page opened has ended, no video element is left,
//     and no request leaves the page's origin;
//   - in the dark desktop pass, the other states, each leaving the plate on its input: the reader's
//     no (a second Chromium whose fake prompt refuses, --use-fake-ui-for-media-stream=deny: the
//     browser's own NotAllowedError, not a stub), no camera (getUserMedia answers NotFoundError),
//     a page without the camera API, a black frame (a canvas stream), and a camera that sends no
//     frame;
//   - axe and overflow on the card after the frame.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const FAKE = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'];
const GL = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
/** How long a state may take to show: the no-frame case waits out src/core/camera.ts FRAME_MS. */
const STATE_MS = 30000;

/** The plates whose code takes a camera frame, with the input it fills: [{ id, data }]. */
export function cameraPlates(root = process.cwd()) {
  const out = [];
  for (const id of readdirSync(join(root, 'algorithms')).sort()) {
    let files = [];
    try { files = readdirSync(join(root, 'algorithms', id, 'plate')).filter((f) => f.endsWith('.ts')); } catch { continue; }
    for (const f of files) {
      const m = /\bcamera:\s*\{\s*data:\s*'([^']+)'/.exec(readFileSync(join(root, 'algorithms', id, 'plate', f), 'utf8'));
      if (m) out.push({ id, data: m[1] });
    }
  }
  return out;
}

/** Counts the page's getUserMedia calls and keeps the streams it got, before any script runs. */
function watchMedia() {
  window.__camera = { calls: 0, streams: [] };
  const md = navigator.mediaDevices;
  if (!md?.getUserMedia) return;
  const real = md.getUserMedia.bind(md);
  md.getUserMedia = async (c) => {
    window.__camera.calls++;
    const s = await real(c);
    window.__camera.streams.push(s);
    return s;
  };
}

/** The stubs of the states a fake device cannot give, installed before the page's scripts. */
const STUBS = {
  none: () => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Requested device not found', 'NotFoundError')); },
  unsupported: () => { Object.defineProperty(Navigator.prototype, 'mediaDevices', { get: () => undefined }); },
  black: () => {
    navigator.mediaDevices.getUserMedia = async () => {
      const c = document.createElement('canvas');
      c.width = 64; c.height = 48;
      const g = c.getContext('2d');
      const paint = () => { g.fillStyle = '#000'; g.fillRect(0, 0, 64, 48); requestAnimationFrame(paint); };
      paint();
      return c.captureStream(30);
    };
  },
  silent: () => { navigator.mediaDevices.getUserMedia = async () => new MediaStream(); },
};

/** The readout `Input` of the plate shown. */
const input = (p) => p.evaluate(() => [...document.querySelectorAll('#main dl > div')]
  .find((r) => r.querySelector('dt')?.textContent === 'Input')?.querySelector('dd')?.textContent ?? '');

export async function auditCamera({ chromium, channel, base, label, page, fail, axe, overflow, log, theme, viewport, full, readoutMs }) {
  const plates = cameraPlates();
  if (!plates.length) { fail(`${label} camera`, 'no plate declares a camera input (camera: { data }) in its code'); return; }
  const launch = (args) => chromium.launch({ ...(channel ? { channel } : {}), headless: true, args: [...GL, ...args] });
  const contextOf = async (browser, init) => {
    const c = await browser.newContext({ viewport, colorScheme: theme, reducedMotion: 'no-preference', serviceWorkers: 'block' });
    await c.addInitScript((t) => localStorage.setItem('color-theme', t), theme);
    if (init) await c.addInitScript(init);
    await c.addInitScript(watchMedia);
    return c;
  };
  /** Open the plate, click the camera button, wait for `state`; the page, or null after a failure. */
  const take = async (context, where, id, state) => {
    const p = await page(context, where);
    const away = [];
    p.on('request', (r) => {
      const u = r.url();
      if (!u.startsWith(base) && !u.startsWith('data:') && !u.startsWith('blob:')) away.push(`${r.method()} ${u}`);
    });
    await p.goto(`${base}#/p/${id}?seed=4242`, { waitUntil: 'load' });
    // the plate's own input, read once its readouts are published: what a refused camera must keep
    await p.waitForFunction(() => [...document.querySelectorAll('#main dl > div')]
      .some((r) => r.querySelector('dt')?.textContent === 'Input' && r.querySelector('dd')?.textContent), null, { timeout: readoutMs, polling: 200 }).catch(() => {});
    const button = p.locator('[data-camera-take]');
    if (!(await button.isVisible().catch(() => false))) { fail(where, 'no camera button on the plate\'s data card'); return { p, away, ok: false }; }
    if ((await p.evaluate(() => window.__camera.calls)) !== 0) fail(where, 'the camera was asked for before the reader clicked');
    const before = await input(p);
    if (!before) fail(where, 'the plate published no Input readout before the click');
    await button.click();
    const shown = await p.waitForSelector(`[data-camera-state="${state}"]`, { state: 'visible', timeout: STATE_MS }).then(() => true, () => false);
    if (!shown) {
      const now = await p.evaluate(() => document.querySelector('[data-camera-state]')?.getAttribute('data-camera-state') ?? 'none shown');
      fail(where, `the card did not reach the state ${state} (it shows ${now})`);
    }
    return { p, away, ok: shown, before };
  };
  /** After a frame or a refusal: the camera is off and nothing left the page. */
  const settled = async (p, away, where) => {
    const left = await p.evaluate(() => ({
      live: window.__camera.streams.flatMap((s) => s.getTracks()).filter((t) => t.readyState !== 'ended').length,
      videos: document.querySelectorAll('video').length,
    }));
    if (left.live) fail(where, `${left.live} camera track(s) still live after the frame`);
    if (left.videos) fail(where, `${left.videos} video element(s) left in the page`);
    for (const r of away) fail(where, `a request left the page while it held a camera frame: ${r}`);
  };

  const fake = await launch(FAKE);
  try {
    for (const { id } of plates) {
      // the fake device: a frame taken, the plate on its spectrum, the camera off again
      const where = `${label} camera ${id}`;
      log(where);
      const context = await contextOf(fake);
      const { p, away, ok } = await take(context, where, id, 'taken');
      if (ok) {
        const text = await p.locator('[data-camera-state]').textContent();
        if (!/mean colour #[0-9a-f]{6}/.test(text ?? '')) fail(where, `the card does not name the frame's mean colour: ${text}`);
        const ran = await p.waitForFunction(() => [...document.querySelectorAll('#main dl > div')]
          .some((r) => r.querySelector('dt')?.textContent === 'Input' && /^your data/.test(r.querySelector('dd')?.textContent ?? '')),
        null, { timeout: readoutMs, polling: 200 }).then(() => true, () => false);
        if (!ran) fail(where, 'the plate did not run on the camera\'s spectrum');
        const loaded = await p.locator('[data-data-loaded]').textContent();
        if (!/from a camera frame of \d+×\d+ pixels/.test(loaded ?? '')) fail(where, `the data card does not say the data came from a camera frame: ${loaded}`);
        if ((await p.evaluate(() => window.__camera.calls)) !== 1) fail(where, 'one click did not ask for the camera exactly once');
        await settled(p, away, where);
        await overflow(p, where);
        await p.locator('[data-camera]').scrollIntoViewIfNeeded();
        await axe(p, where);
      }
      await context.close();
      if (!full) continue;
      // the states a fake device cannot give: each says so and leaves the plate on its input
      for (const [state, stub, why] of [['none', STUBS.none, /No camera was found/], ['unsupported', STUBS.unsupported, /offers no camera/],
        ['failed', STUBS.black, /too dark/], ['failed', STUBS.silent, /sent no frame/]]) {
        const w = `${where} ${stub.name}`;
        log(w);
        const c = await contextOf(fake, stub);
        const r = await take(c, w, id, state);
        if (r.ok) {
          const text = await r.p.locator('[data-camera-state]').textContent();
          if (!why.test(text ?? '')) fail(w, `the card says "${text}", not ${why}`);
          if ((await input(r.p)) !== r.before) fail(w, `the plate left its input after a camera that gave no frame: ${JSON.stringify([r.before, await input(r.p)])}`);
          if ((await r.p.locator('[data-camera-state]').getAttribute('role')) !== 'alert') fail(w, 'a camera that gave no frame is not announced as an alert');
          await settled(r.p, r.away, w);
        }
        await c.close();
      }
    }
  } finally {
    await fake.close();
  }
  if (!full) return;
  // the reader's no: a Chromium with a camera whose prompt is answered no (headless Chromium shows
  // no prompt of its own: without a fake one it answers NotSupportedError, granted or not)
  const real = await launch(['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream=deny']);
  try {
    for (const { id } of plates) {
      const where = `${label} camera ${id} denied`;
      log(where);
      const context = await contextOf(real);
      const r = await take(context, where, id, 'denied');
      if (r.ok) {
        if ((await input(r.p)) !== r.before) fail(where, `the plate left its input after the camera was refused: ${JSON.stringify([r.before, await input(r.p)])}`);
        await settled(r.p, r.away, where);
        await axe(r.p, where);
      }
      await context.close();
    }
  } finally {
    await real.close();
  }
}
