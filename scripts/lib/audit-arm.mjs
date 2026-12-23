// The browser gate's live-arm section (scripts/audit-ui.mjs --only arm, ADR 0037, korczis/algoglyph#72
// and #71): a plate that reads the reader's arm from the camera, judged in real Chromium.
//   - the plates are derived from their code: every algorithms/<id>/plate/*.ts that declares
//     `param: 'input', value: 'camera'` (src/core/pose/arm.ts ArmInput); none found is a failure;
//   - Chromium plays a clip as its camera that this file draws (a Y4M in the temp folder, deleted
//     after): a person holds the left elbow at each angle of POSES, then leaves the picture. Three
//     squares in the clip's corner say which pose a frame shows, so a reading is judged against the
//     true angle however slow the machine is: nothing here waits for a rate;
//   - before the press no file of the model is asked for and no camera; after it exactly the files
//     of src/core/pose/files.json, by GET, from the site; the button names their derived size;
//   - the angles read keep to the clip's (MAX_ERROR) and span its range, and an empty scene reads none;
//   - every track has ended after Stop, after leaving the plate, after the tab is hidden and after
//     each failure, and the plate is back on its own input; no point enters the link;
//   - denied, missing, unsupported, silent, frozen, unplugged and a model that does not start: each
//     its own state, said as an alert;
//   - axe, overflow and 44 px targets with the camera on.
// The full walk runs in the dark desktop pass; the other passes start, read, look and stop.
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const GL = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const ALLOW = '--use-fake-ui-for-media-stream';
const DEVICE = '--use-fake-device-for-media-stream';
/** How long a state may take on a busy runner. */
const STATE_MS = 120000;
/** How long the clip's poses may take to be read: several rounds of the clip. */
const CLIP_MS = 300000;
const W = 640;
const H = 480;
const FPS = 5;
/** Seconds each pose is held: many readings even at a second each. */
const HOLD_S = 6;
/** The elbow's true angles in the clip (degrees), then nobody in the picture. */
export const POSES = [50, 80, 110, 140, 165, null];
/** The furthest a reading may be from the clip's angle (degrees). */
export const MAX_ERROR = 15;
/** Readings of one pose before its angle counts: the crop has settled on it. */
const SETTLED = 4;

/** The plates whose code reads an arm from the live camera. */
export function armPlates(root = process.cwd()) {
  return readdirSync(join(root, 'algorithms')).sort().filter((id) => {
    let files = [];
    try { files = readdirSync(join(root, 'algorithms', id, 'plate')).filter((f) => f.endsWith('.ts')); } catch { return false; }
    return files.some((f) => /ArmInput = \{\s*param: 'input', value: 'camera'/.test(readFileSync(join(root, 'algorithms', id, 'plate', f), 'utf8')));
  });
}

/** What the angles read against the clip's true ones say: findings, none when they agree. */
export function judgeAngles(read, poses = POSES) {
  const out = [];
  poses.forEach((truth, i) => {
    const v = read[i];
    if (truth === null) {
      if (v !== null) out.push(`an empty scene read an angle of ${v}°`);
    } else if (typeof v !== 'number') out.push(`no angle was read while the elbow stood at ${truth}°`);
    else if (Math.abs(v - truth) > MAX_ERROR) out.push(`${v}° was read while the elbow stood at ${truth}°`);
  });
  const got = read.filter((v) => typeof v === 'number');
  const span = (l) => Math.max(...l) - Math.min(...l);
  const want = span(poses.filter((t) => t !== null));
  if (!got.length || span(got) < 0.8 * want) out.push(`the angles read span ${got.length ? span(got).toFixed(0) : 0}°, the clip's ${want}°`);
  return out;
}

/** What the requests after the press say: only GETs to the site, and exactly the model's files. */
export function judgeRequests(sent, base, files) {
  const out = sent.filter((r) => r.method !== 'GET' || !(r.url.startsWith(base) || /^(data|blob):/.test(r.url))).map((r) => `a request left the page: ${r.method} ${r.url.slice(0, 120)}`);
  const got = new Set(sent.filter((r) => r.url.startsWith(`${base}pose/`)).map((r) => r.url.slice(`${base}pose/`.length)));
  for (const f of files) if (!got.delete(f)) out.push(`the press did not load ${f}`);
  for (const f of got) out.push(`the press loaded ${f}, which src/core/pose/files.json does not count`);
  return out;
}

/** Runs in a page: one frame of the clip as planes Y, U, V in one base64 string. */
function drawFrame([w, h, truth, code]) {
  const c = new OffscreenCanvas(w, h);
  const g = c.getContext('2d');
  g.fillStyle = 'rgb(206,204,196)'; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgb(150,130,110)'; g.fillRect(0, 430, w, 50);
  const [skin, shirt, hair] = ['rgb(214,164,132)', 'rgb(48,84,140)', 'rgb(60,40,28)'];
  // a limb: two circles and the band between them
  const limb = (a, b, r1, r2, colour) => {
    const t = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const n = [-Math.sin(t), Math.cos(t)];
    g.fillStyle = colour;
    g.beginPath();
    g.moveTo(a[0] + n[0] * r1, a[1] + n[1] * r1); g.lineTo(b[0] + n[0] * r2, b[1] + n[1] * r2);
    g.lineTo(b[0] - n[0] * r2, b[1] - n[1] * r2); g.lineTo(a[0] - n[0] * r1, a[1] - n[1] * r1);
    g.fill();
    for (const [q, r] of [[a, r1], [b, r2]]) { g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.fill(); }
  };
  const arm = (x, sign, angle) => {
    const s = [x, 170];
    const u = (65 * Math.PI) / 180;
    const e = [s[0] + sign * 85 * Math.cos(u), s[1] + 85 * Math.sin(u)];
    const f = Math.atan2(s[1] - e[1], s[0] - e[0]) + sign * (angle * Math.PI) / 180;
    const at = (r) => [e[0] + r * Math.cos(f), e[1] + r * Math.sin(f)];
    limb(s, e, 20, 15, shirt); limb(e, at(80), 14, 8, skin);
    // a hand wider than the wrist, with fingers and a thumb: a stump has no wrist for the model
    limb(at(88), at(100), 11, 12, skin);
    const n = [-Math.sin(f), Math.cos(f)];
    const off = (r, d) => { const q = at(r); return [q[0] + d * n[0], q[1] + d * n[1]]; };
    for (const d of [-9, -3, 3, 9]) limb(off(104, d), off(126 - Math.abs(d), d * 1.2), 3, 2.5, skin);
    limb(off(90, -sign * 9), off(106, -sign * 19), 4, 3, skin);
  };
  if (truth !== null) {
    for (const x of [292, 348]) limb([x, 330], [x, 470], 24, 20, 'rgb(50,50,60)');
    g.fillStyle = shirt; g.beginPath(); g.roundRect(262, 150, 116, 190, 30); g.fill();
    limb([320, 125], [320, 155], 16, 20, skin);
    g.fillStyle = 'rgb(235,235,235)'; g.fillRect(318, 172, 4, 165);
    for (let y = 190; y < 330; y += 28) { g.beginPath(); g.arc(320, y, 4, 0, 7); g.fill(); }
    g.fillStyle = skin; g.beginPath(); g.ellipse(320, 90, 34, 45, 0, 0, 7); g.fill();
    g.fillStyle = hair; g.beginPath(); g.ellipse(320, 84, 38, 46, 0, Math.PI, 0); g.fill();
    for (const x of [306, 334]) {
      g.fillStyle = 'white'; g.beginPath(); g.ellipse(x, 89.5, 5, 3.5, 0, 0, 7); g.fill();
      g.fillStyle = 'rgb(30,30,30)'; g.beginPath(); g.arc(x, 89.5, 3, 0, 7); g.fill();
      g.fillStyle = hair; g.fillRect(x - 8, 78, 16, 3);
    }
    g.fillStyle = 'rgb(180,126,98)'; g.fillRect(318, 92, 4, 16);
    g.strokeStyle = 'rgb(170,70,70)'; g.lineWidth = 3; g.beginPath(); g.arc(320, 108, 13, 0.4, 2.7); g.stroke();
    // the person's right arm hangs; the left one, on the picture's right, holds the angle
    arm(272, -1, 165); arm(368, 1, truth);
  }
  // which pose this is, as three black or white squares
  for (let b = 0; b < 3; b++) { g.fillStyle = (code >> b) & 1 ? 'white' : 'black'; g.fillRect(b * 32, h - 32, 32, 32); }
  const px = g.getImageData(0, 0, w, h).data;
  const n = w * h;
  const out = new Uint8Array((n * 3) / 2);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const [r, gr, bl] = [px[i], px[i + 1], px[i + 2]];
      out[y * w + x] = 16 + (65.7 * r + 129.1 * gr + 25.1 * bl) / 256;
      if (y % 2 || x % 2) continue;
      const q = (y / 2) * (w / 2) + x / 2;
      out[n + q] = 128 + (-37.9 * r - 74.5 * gr + 112.4 * bl) / 256;
      out[n + n / 4 + q] = 128 + (112.4 * r - 94.2 * gr - 18.3 * bl) / 256;
    }
  }
  let s = '';
  for (let i = 0; i < out.length; i += 32768) s += String.fromCharCode(...out.subarray(i, i + 32768));
  return btoa(s);
}

/** Draws the clip into `file` (Y4M). */
async function writeClip(context, file) {
  const p = await context.newPage();
  const parts = [Buffer.from(`YUV4MPEG2 W${W} H${H} F${FPS}:1 Ip A1:1 C420mpeg2\n`)];
  for (const [i, truth] of POSES.entries()) {
    const frame = Buffer.concat([Buffer.from('FRAME\n'), Buffer.from(await p.evaluate(drawFrame, [W, H, truth, i + 1]), 'base64')]);
    for (let k = 0; k < FPS * HOLD_S; k++) parts.push(frame);
  }
  writeFileSync(file, Buffer.concat(parts));
  await p.close();
}

/** Counts the page's getUserMedia calls and keeps the streams it got, before any script runs. */
function watchMedia() {
  window.__arm = { calls: 0, streams: [] };
  const md = navigator.mediaDevices;
  if (!md?.getUserMedia) return;
  const real = md.getUserMedia.bind(md);
  md.getUserMedia = async (c) => {
    window.__arm.calls++;
    const s = await real(c);
    window.__arm.streams.push(s);
    return s;
  };
}

/** The cameras a fake device cannot be, installed before the page's scripts. */
const STUBS = {
  none: () => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Requested device not found', 'NotFoundError')); },
  unsupported: () => { Object.defineProperty(Navigator.prototype, 'mediaDevices', { get: () => undefined }); },
  silent: () => { navigator.mediaDevices.getUserMedia = async () => new MediaStream(); },
  // a camera that stops sending pictures once the page reads it
  frozen: () => {
    navigator.mediaDevices.getUserMedia = async () => {
      const c = document.createElement('canvas');
      c.width = 64; c.height = 48;
      const g = c.getContext('2d');
      let n = 0;
      const paint = () => {
        if (document.querySelector('[data-arm-state="on"]')) return;
        g.fillStyle = n++ % 2 ? '#444' : '#555'; g.fillRect(0, 0, 64, 48); requestAnimationFrame(paint);
      };
      paint();
      return c.captureStream(30);
    };
  },
};

/** A readout's text on the plate shown. */
const readout = (p, label) => p.evaluate((l) => document.querySelector(`#main dl [data-readout="${l}"] dd`)?.textContent?.trim() ?? '', label);
const until = (p, test, arg, ms = STATE_MS) => p.waitForFunction(test, arg, { timeout: ms, polling: 100 }).then(() => true, () => false);

/**
 * Runs in the page: the angle read at each pose, taken once SETTLED frames were read since the
 * clip's squares changed; null for no angle. Ends when every pose was read or the time is up.
 */
async function readPoses([poses, settled, ms, w, h]) {
  const video = document.querySelector('[data-arm-video]');
  const g = new OffscreenCanvas(96, 32).getContext('2d', { willReadFrequently: true });
  const text = (l) => document.querySelector(`#main dl [data-readout="${l}"] dd`)?.textContent ?? '';
  const out = Array(poses).fill(undefined);
  const end = performance.now() + ms;
  let code = 0; let since = 0;
  while (performance.now() < end && out.includes(undefined)) {
    await new Promise((r) => setTimeout(r, 50));
    if (!video.videoWidth) continue;
    g.drawImage(video, 0, h - 32, 96, 32, 0, 0, 96, 32);
    const px = g.getImageData(0, 0, 96, 32).data;
    const now = [0, 1, 2].reduce((c, b) => c | (px[(16 * 96 + b * 32 + 16) * 4] > 128 ? 1 << b : 0), 0);
    const frames = Number(text('Frames read'));
    if (now !== code) { code = now; since = frames; continue; }
    // the readouts are written together, so the frames and the angle are of one moment
    if (code < 1 || code > poses || frames - since < settled || out[code - 1] !== undefined) continue;
    const angle = text('Angle in the picture');
    out[code - 1] = angle === '—' ? null : parseFloat(angle);
  }
  return out;
}

export async function auditArm({ chromium, channel, base, label, page, fail, axe, overflow, log, theme, viewport, full, readoutMs, shots }) {
  const plates = armPlates();
  if (!plates.length) { fail(`${label} arm`, 'no plate declares an arm input (ArmInput) in its code'); return; }
  const files = JSON.parse(readFileSync(join(process.cwd(), 'src/core/pose/files.json'), 'utf8'));
  // Chromium has WebAssembly SIMD: the back end's other build stays on the server
  const wanted = files.filter((f) => f.path !== 'tfjs-backend-wasm.wasm');
  const size = `about ${Math.round(wanted.reduce((n, f) => n + f.gzip, 0) / 1e6)} MB`;
  const launch = (args) => chromium.launch({ ...(channel ? { channel } : {}), headless: true, args: [...GL, ...args] });
  const contextOf = async (browser, init) => {
    const c = await browser.newContext({ viewport, colorScheme: theme, reducedMotion: 'no-preference', serviceWorkers: 'block' });
    await c.addInitScript((t) => localStorage.setItem('color-theme', t), theme);
    if (init) await c.addInitScript(init);
    await c.addInitScript(watchMedia);
    return c;
  };
  // the plate down to its parameters: a phone's whole page is taller than the browser can paint
  const shot = async (p, name) => {
    if (!shots) return;
    await p.evaluate(() => scrollTo(0, 0));
    await p.screenshot({ path: join(shots, `arm-${name}-${theme}-${viewport.width}.png`), fullPage: true, clip: { x: 0, y: 0, width: viewport.width, height: 3200 } });
  };

  /** Every control of the camera that shows is at least 44 px on a side. */
  const targets = async (p, where) => {
    const boxes = await p.evaluate(() => [...document.querySelectorAll('[data-arm] button, [data-arm] select, [data-arm-sign] button')]
      .filter((e) => e.checkVisibility()).map((e) => [e.textContent.trim().slice(0, 30), e.getBoundingClientRect().toJSON()]));
    if (!boxes.length) fail(where, 'no control of the camera shows');
    for (const [what, box] of boxes) if (box.height < 44 || box.width < 44) fail(where, `"${what}" is ${box.width.toFixed(0)}×${box.height.toFixed(0)} px, under 44`);
  };

  /** The plate opened and settled on its own input, nothing asked for yet. */
  const open = async (context, where, id) => {
    const p = await page(context, where);
    const sent = [];
    p.on('request', (r) => sent.push({ method: r.method(), url: r.url() }));
    await p.goto(`${base}#/p/${id}?seed=4242`, { waitUntil: 'load' });
    if (!await until(p, () => document.querySelector('[data-arm-start]') && document.querySelectorAll('#main dl [data-readout]').length > 2, null, readoutMs)) {
      fail(where, 'the plate did not show its readouts and the camera button');
      return null;
    }
    if (sent.some((r) => r.url.includes('/pose/'))) fail(where, 'a file of the pose model was asked for before the press');
    if (await p.evaluate(() => window.__arm.calls)) fail(where, 'the camera was asked for before the press');
    const button = await p.locator('[data-arm-start]').textContent();
    if (!button.includes(size)) fail(where, `the button says "${button.trim()}", not the derived size (${size})`);
    await targets(p, where);
    sent.length = 0;
    const first = await p.evaluate(() => [...document.querySelectorAll('#main dl [data-readout]')].map((d) => d.dataset.readout).join());
    return { p, sent, first };
  };
  const press = async ({ p }, where, state) => {
    await p.locator('[data-arm-start]').click();
    const ok = await until(p, (s) => document.querySelector('[data-arm-state]')?.dataset.armState === s, state);
    if (!ok) fail(where, `the camera did not reach the state ${state}: ${await p.evaluate(() => { const e = document.querySelector('[data-arm-state]'); return `${e?.dataset.armState} "${e?.textContent}"`; })}`);
    return ok;
  };
  /** The camera is off: no live track, no picture, and the plate on its own input again. */
  const off = async ({ p, first }, where, here = true) => {
    // the tracks end at once; the page shows it a tick later
    if (!await until(p, () => !document.querySelector('[data-arm-sign]')?.checkVisibility())) fail(where, 'the page still says the camera is on');
    const left = await p.evaluate(() => ({
      live: window.__arm.streams.flatMap((s) => s.getTracks()).filter((t) => t.readyState !== 'ended').length,
      streams: window.__arm.streams.length,
      fed: [...document.querySelectorAll('video')].filter((v) => v.srcObject).length,
    }));
    if (left.live) fail(where, `${left.live} of ${left.streams} camera(s) still on`);
    if (left.fed) fail(where, 'the preview still holds the camera\'s stream');
    if (!here) return;
    if (!await until(p, (f) => [...document.querySelectorAll('#main dl [data-readout]')].map((d) => d.dataset.readout).join() === f, first, readoutMs)) fail(where, 'the plate is not back on its own input');
    if (!await until(p, () => !location.hash.includes('camera'))) fail(where, `the address still names the camera: ${await p.evaluate(() => location.hash)}`);
  };
  /** A state that ended the camera: announced as an alert, everything off. */
  const trouble = async (o, where, state) => {
    if (!await press(o, where, state)) return;
    if (await o.p.locator('[data-arm-state]').getAttribute('role') !== 'alert') fail(where, 'the state is not announced as an alert');
    await off(o, where);
    await axe(o.p, where);
    await overflow(o.p, where);
    await shot(o.p, `${where.split(' ').slice(-2).join('-')}`);
  };

  const dir = mkdtempSync(join(tmpdir(), 'algoglyph-arm-'));
  const clip = join(dir, 'arm.y4m');
  let fake;
  try {
    const drawer = await launch([]);
    try { await writeClip(await drawer.newContext(), clip); } finally { await drawer.close(); }
    fake = await launch([ALLOW, DEVICE, `--use-file-for-fake-video-capture=${clip}`]);
    for (const id of plates) {
      const where = `${label} arm ${id}`;
      const context = await contextOf(fake);
      const o = await open(context, where, id);
      if (o) {
        const { p, sent } = o;
        await shot(p, `${id}-before`);
        await p.selectOption('#arm-choice', 'left');
        if (await press(o, where, 'on')) {
          const live = await until(p, () => /, live$/.test(document.querySelector('#main dl [data-readout="Input"] dd')?.textContent ?? ''));
          if (!live) fail(where, `the plate does not read the camera (Input: "${await readout(p, 'Input')}")`);
          if (!await p.locator('[data-arm-sign]').isVisible()) fail(where, 'nothing by the picture says that the camera is on');
          for (const f of judgeRequests(sent, base, wanted.map((x) => x.path))) fail(where, f);
          const query = await p.evaluate(() => location.hash.split('?')[1] ?? '');
          if ([...new URLSearchParams(query).keys()].sort().join() !== 'input,seed') fail(where, `the address carries more than the seed and the input: ${query}`);
          if (id === 'joint-angle') {
            if (full) {
              const read = await p.evaluate(readPoses, [POSES.length, SETTLED, CLIP_MS, W, H]);
              for (const f of judgeAngles(read)) fail(where, f);
              log(`${where}: ${POSES.map((t, i) => `${t ?? 'nobody'}: ${read[i] === null ? 'no angle' : read[i] === undefined ? 'not read' : `${read[i]}°`}`).join(', ')}`);
              // negative control: the same readings against a clip in another order, or with a person
              // left standing in its last scene, must be refused
              if (!judgeAngles(read, [165, 140, 110, 80, 50, null]).length || !judgeAngles(read.with(-1, 90)).length) fail(where, 'negative control: angles that are not the clip\'s passed');
              if (judgeRequests([...sent, { method: 'POST', url: `${base}x` }, { method: 'GET', url: 'https://example.org/m.bin' }], base, wanted.map((x) => x.path)).length !== 2) fail(where, 'negative control: a request that leaves the page passed');
            } else if (!await until(p, () => /^\d+\.\d °$/.test(document.querySelector('#main dl [data-readout="Angle in the picture"] dd')?.textContent ?? ''))) fail(where, `no angle was read ("${await readout(p, 'Angle in the picture')}")`);
          } else if (!await until(p, () => Number(document.querySelector('#main dl [data-readout="Samples"] dd')?.textContent) >= 8)) fail(where, `the wrist gave ${await readout(p, 'Samples') || 'no'} samples`);
          await targets(p, where);
          // the camera and the readouts stay by the picture, above the text about it
          if (!await p.evaluate(() => {
            const top = (e) => e.getBoundingClientRect().top;
            const text = [...document.querySelectorAll('#plate-view h2')].find((h) => h.textContent === 'How to read it');
            return text && top(document.querySelector('[data-arm]')) < top(text) && top(document.querySelector('#main dl [data-readout]')) < top(text);
          })) fail(where, 'the text about the plate stands above its readouts or its camera');
          await axe(p, where);
          await overflow(p, where);
          await shot(p, `${id}-on`);
          if (id === 'joint-angle') {
            // the arm seen better, changed while the camera runs: an arm is still read, and named
            const from = Number(await readout(p, 'Frames read'));
            await p.selectOption('#arm-choice', 'auto');
            if (!await until(p, (n) => {
              const text = (l) => document.querySelector(`#main dl [data-readout="${l}"] dd`)?.textContent ?? '';
              return Number(text('Frames read')) > n && /^your (left|right)$/.test(text('Arm'));
            }, from + 2)) fail(where, `no arm was read with "the one seen better" (Arm: "${await readout(p, 'Arm')}")`);
          }
          await p.locator('[data-arm-sign] button').click();
          await off(o, `${where} stopped`);
          await shot(p, `${id}-stopped`);
          if (full) {
            // the tab hidden, the camera unplugged, another input picked, the plate left: each from a camera that is on
            await press(o, where, 'on');
            await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
            if (!await until(p, () => document.querySelector('[data-arm-state="hidden"]'))) fail(where, 'a hidden tab did not switch the camera off');
            await p.evaluate(() => { delete document.visibilityState; });
            await off(o, `${where} hidden`);
            await press(o, where, 'on');
            await p.evaluate(() => { const t = window.__arm.streams.at(-1).getTracks()[0]; t.stop(); t.dispatchEvent(new Event('ended')); });
            if (!await until(p, () => document.querySelector('[data-arm-state="lost"]'))) fail(where, 'an unplugged camera is not said');
            await off(o, `${where} unplugged`);
            await press(o, where, 'on');
            await p.selectOption('#param-input', { index: 0 });
            if (!await until(p, () => document.querySelector('[data-arm-state="off"]'))) fail(where, 'picking another input did not switch the camera off');
            await off(o, `${where} another input`);
            // the camera's input picked by hand asks for nothing: the plate waits for the press
            const asked = await p.evaluate(() => window.__arm.calls);
            await p.selectOption('#param-input', 'camera');
            if (!await until(p, () => /waiting for the camera/.test(document.querySelector('#main dl [data-readout="Input"] dd')?.textContent ?? ''))) fail(where, 'the camera input without a camera does not wait for the press');
            if (await p.evaluate(() => window.__arm.calls) !== asked) fail(where, 'picking the camera input asked for the camera');
            await shot(p, `${id}-waiting`);
            await press(o, where, 'on');
            await p.evaluate(() => { location.hash = '#/collection'; });
            await until(p, () => !document.querySelector('[data-arm]'));
            await off(o, `${where} left`, false);
          }
        }
      }
      await context.close();
      if (!full) continue;
      for (const [name, state, init] of [['none', 'none', STUBS.none], ['unsupported', 'unsupported', STUBS.unsupported], ['silent', 'silent', STUBS.silent], ['frozen', 'silent', STUBS.frozen], ['broken', 'failed', null]]) {
        const w = `${where} ${name}`;
        const c = await contextOf(fake, init);
        // a runtime that does not start, answered in place of the site's own
        if (name === 'broken') await c.route('**/pose/tf-core.min.js', (r) => r.fulfill({ contentType: 'text/javascript', body: 'throw new Error("planted")' }));
        const t = await open(c, w, id);
        if (t) {
          await trouble(t, w, state);
          if (state !== 'failed' && name !== 'frozen' && t.sent.some((r) => r.url.includes('/pose/'))) fail(w, 'the model was asked for without a camera that shows a picture');
        }
        await c.close();
      }
    }
  } finally {
    await fake?.close();
    rmSync(dir, { recursive: true, force: true });
  }
  if (!full) return;
  // the reader's no, given by Chromium's own prompt
  const refusing = await launch([DEVICE, `${ALLOW}=deny`]);
  try {
    for (const id of plates) {
      const w = `${label} arm ${id} denied`;
      const c = await contextOf(refusing);
      const t = await open(c, w, id);
      if (t) {
        await trouble(t, w, 'denied');
        if (t.sent.some((r) => r.url.includes('/pose/'))) fail(w, 'the model was asked for though the camera was refused');
      }
      await c.close();
    }
  } finally {
    await refusing.close();
  }
}
