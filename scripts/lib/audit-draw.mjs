// The browser gate's draw section (scripts/audit-ui.mjs --only draw, #73): a reader's own input
// made on the canvas, the way a reader makes it, in both themes at 390 and 1440 px.
//   - fourier-epicycles: the canvas is a named, focusable target of at least 24 px; a stroke drawn
//     with the mouse (desktop) or a finger (phone, CDP touch events) runs as "your data", is picked
//     in the Curve control, shown in the data card as text and carried by the link; Tab reaches the
//     canvas with a visible focus ring; Delete returns to the default curve; the keys draw a path
//     point by point (arrows, Shift, Enter, Space, Backspace, Home) while the page's own shortcuts
//     wait (an arrow does not leave the plate, Space does not pause); the text edited in the data
//     card and used again runs; the link, opened in a new document, restores the drawing; Remove
//     your data returns to the default curve. axe and no overflow while the canvas has the keys.
//   - fft-butterfly (the dark desktop pass): Chromium's fake audio device plays a known tone
//     (its own Chromium's --use-file-for-fake-audio-capture, written by toneWav); a link that picks
//     the microphone waits for a key, as the browser's autoplay rule asks, then listens, and the
//     measured peak is the tone to within one bin; leaving the option stops it.
// Each check is a failure by name; on a build without the feature every one of them fails.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** The fake microphone's tone, Hz, and its file's rate. */
export const TONE = 1000;
const WAV_RATE = 48000;

/** A 16-bit mono WAV of `seconds` of a TONE Hz sine at half scale, written into `dir`; its path. */
export function toneWav(dir, seconds = 4) {
  const n = WAV_RATE * seconds;
  const b = Buffer.alloc(44 + 2 * n);
  b.write('RIFF', 0); b.writeUInt32LE(36 + 2 * n, 4); b.write('WAVE', 8);
  b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(WAV_RATE, 24); b.writeUInt32LE(2 * WAV_RATE, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(2 * n, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(16383 * Math.sin((2 * Math.PI * TONE * i) / WAV_RATE)), 44 + 2 * i);
  const file = join(dir, 'tone.wav');
  writeFileSync(file, b);
  return file;
}

/** The value of the readout `label` on the page, or null. */
const stat = (p, l) => p.evaluate((l) => [...document.querySelectorAll('#main dl [data-readout]')]
  .find((r) => r.querySelector('dt')?.textContent === l)?.querySelector('dd')?.textContent ?? null, l);

/** Wait until the readout `label` matches `re` (absent: matches ''), true when it did. */
const statIs = (p, l, re, ms) => p.waitForFunction(([l, src, flags]) => new RegExp(src, flags).test([...document.querySelectorAll('#main dl [data-readout]')]
  .find((r) => r.querySelector('dt')?.textContent === l)?.querySelector('dd')?.textContent ?? ''), [l, re.source, re.flags],
{ timeout: ms, polling: 100 }).then(() => true, () => false);

/** The link's query as the page wrote it. */
const query = (p) => new URLSearchParams(new URL(p.url()).hash.split('?')[1] ?? '');

/** The drawn path a link carries, as its text, or ''. */
const carried = (p) => {
  const t = query(p).get('d.path') ?? '';
  return t && !t.startsWith('~') ? Buffer.from(t, 'base64url').toString('utf8') : '';
};

export async function auditDraw({ context, base, label, page, fail, axe, overflow, log, desktop, theme, readoutMs }) {
  const where = `${label} draw fourier-epicycles`;
  log(where);
  const p = await page(context, where);
  const url = `${base}#/p/fourier-epicycles?seed=4242`;
  await p.goto(url, { waitUntil: 'load' });
  if (!(await statIs(p, 'terms', /of/, readoutMs))) { fail(where, 'the plate published no readout'); return; }
  const canvas = p.locator('#stage canvas');
  await canvas.scrollIntoViewIfNeeded();

  // a named, focusable target of at least 24 px
  const info = await canvas.evaluate((c) => ({ tab: c.tabIndex, name: c.getAttribute('aria-label') ?? '', role: c.getAttribute('role'), w: c.getBoundingClientRect().width, h: c.getBoundingClientRect().height }));
  if (info.tab !== 0) fail(where, `the canvas is not in the tab order (tabIndex ${info.tab})`);
  if (!/arrows/.test(info.name) || !/Enter/.test(info.name)) fail(where, `the canvas does not say how to draw with the keys: "${info.name}"`);
  if (info.role !== 'application') fail(where, `the canvas's role is ${info.role}, not application`);
  if (info.w < 24 || info.h < 24) fail(where, `the canvas is ${info.w}x${info.h} px, under 24 px`);

  // a stroke: a circle of a quarter of the shorter side around the centre, by mouse or by finger
  const box = await canvas.boundingBox();
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const r = Math.min(box.width, box.height) / 4;
  const ring = Array.from({ length: 41 }, (_, i) => [cx + r * Math.cos((2 * Math.PI * i) / 40), cy + r * Math.sin((2 * Math.PI * i) / 40)]);
  if (desktop) {
    await p.mouse.move(...ring[0]);
    await p.mouse.down();
    for (const q of ring.slice(1)) await p.mouse.move(...q, { steps: 2 });
    await p.mouse.up();
  } else {
    const cdp = await context.newCDPSession(p);
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
    const touch = (type, [x, y]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    await touch('touchStart', ring[0]);
    for (const q of ring.slice(1)) await touch('touchMove', q);
    await touch('touchEnd', ring[40]);
    await cdp.detach();
  }
  const how = desktop ? 'a mouse stroke' : 'a finger stroke';
  if (!(await statIs(p, 'Input', /^your data, \d+ points$/, readoutMs))) {
    // nothing further can be judged on a plate that takes no drawing
    fail(where, `${how} did not run as the reader's data (Input: ${await stat(p, 'Input')})`);
    await p.close();
    return;
  }
  if (query(p).get('shape') !== 'data:path') fail(where, `${how} is not picked in the Curve control's link (shape=${query(p).get('shape')})`);
  const drawn = carried(p);
  const rows = drawn.split('\n').length - 1;
  if (!drawn.startsWith('x,y\n') || rows < 20 || rows > 64) fail(where, `${how}: the link carries ${rows} points, not the stroke thinned to at most 64`);
  if (!/from your drawing/.test(await p.locator('[data-data-loaded]').first().textContent({ timeout: 5000 }).catch(() => ''))) fail(where, 'the data card does not say the data is the drawing');
  if ((await p.inputValue('#data-paste-path', { timeout: 5000 }).catch(() => '')) !== drawn) fail(where, "the data card's text is not the drawn path");
  if (await p.locator('[data-data-travels]').isHidden()) fail(where, 'the page does not say that a copied link carries the drawing');

  // the keyboard: Tab from the control before the canvas reaches it, with a visible focus ring
  await p.evaluate(() => {
    const c = document.querySelector('#stage canvas');
    const all = [...document.querySelectorAll('a[href], button, input, select, textarea, [tabindex]')]
      .filter((e) => e.tabIndex >= 0 && !e.disabled && e.getClientRects().length);
    all[all.indexOf(c) - 1]?.focus();
  });
  await p.keyboard.press('Tab');
  const ring2 = await canvas.evaluate((c) => ({ focused: document.activeElement === c, visible: c.matches(':focus-visible'), outline: getComputedStyle(c).outlineStyle, width: parseFloat(getComputedStyle(c).outlineWidth) }));
  if (!ring2.focused) fail(where, 'Tab does not reach the canvas');
  if (!ring2.visible || ring2.outline === 'none' || ring2.width < 2) fail(where, `the focused canvas shows no focus ring (${ring2.outline} ${ring2.width}px)`);
  if (!(await statIs(p, 'Pen', /^\(/, readoutMs))) fail(where, 'the focused canvas does not show its pen');
  if (theme === 'dark' && desktop) { await axe(p, `${where} (keys)`); await overflow(p, `${where} (keys)`); }

  // Delete withdraws the drawing: the default curve, nothing in the link, the keys kept
  await p.keyboard.press('Delete');
  if (!(await statIs(p, 'Input', /^$/, readoutMs))) fail(where, 'Delete did not return to the default curve');
  if (query(p).has('d.path') || query(p).has('shape')) fail(where, `Delete left the drawing in the link: ${p.url()}`);
  if (!(await canvas.evaluate((c) => document.activeElement === c))) fail(where, 'Delete took the keys away from the canvas');

  // a path by keys: (0, 0), (0.25, 0), then (0.25, 0.25); the page's shortcuts wait meanwhile
  const press = async (...keys) => { for (const k of keys) await p.keyboard.press(k); };
  await press('Home', 'Enter', 'Shift+ArrowRight', 'Space');
  if (!(await statIs(p, 'Input', /^your points, 2: add 1 more for a curve$/, readoutMs))) fail(where, `two points by keys: Input is "${await stat(p, 'Input')}"`);
  if (!/^#\/p\/fourier-epicycles/.test(new URL(p.url()).hash)) fail(where, 'an arrow on the canvas left the plate');
  if (await p.locator('#stage canvas').count() === 0) fail(where, 'the stage lost its canvas');
  await press('ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');
  if (!(await statIs(p, 'Input', /^your data, 3 points$/, readoutMs))) fail(where, `three points by keys did not run (Input: ${await stat(p, 'Input')})`);
  if (carried(p) !== 'x,y\n0,0\n0.25,0\n0.25,0.25') fail(where, `the link does not carry the keyed path: ${JSON.stringify(carried(p))}`);
  if (!(await statIs(p, 'Pen', /^\(0\.25, 0\.25\)$/, readoutMs))) fail(where, `the pen is not where the keys put it: ${await stat(p, 'Pen')}`);
  const paused = await p.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.getAttribute('@click') === 'togglePause()' && b.getClientRects().length)?.textContent.trim() ?? null);
  await press('Backspace');
  if (!(await statIs(p, 'Input', /^your points, 2/, readoutMs))) fail(where, 'Backspace did not take the last point back');
  await press('Enter');
  if (!(await statIs(p, 'Input', /^your data, 3 points$/, readoutMs))) fail(where, 'Enter did not add the point back');
  if (paused === null) fail(where, 'no Play or Pause button to read the run state from');
  const pausedAfter = await p.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.getAttribute('@click') === 'togglePause()' && b.getClientRects().length)?.textContent.trim() ?? null);
  if (paused !== pausedAfter) fail(where, 'Space on the canvas toggled the page\'s pause');

  // the data card edits the same input as text
  await p.fill('#data-paste-path', 'x,y\n-1,-1\n1,-1\n1,1\n-1,1');
  await p.locator('[data-data-card]').first().getByRole('button', { name: 'Use pasted data' }).click();
  if (!(await statIs(p, 'Input', /^your data, 4 points$/, readoutMs))) fail(where, 'the edited text did not run');

  // the link restores it in a new document
  const reopen = `${base}?reopen=1${new URL(p.url()).hash}`;
  await p.goto(reopen, { waitUntil: 'load' });
  if (!(await statIs(p, 'Input', /^your data, 4 points$/, readoutMs))) fail(where, 'the link did not restore the drawing');

  // Remove your data: the default curve again
  await p.locator('[data-data-card]').first().getByRole('button', { name: 'Remove your data' }).click();
  if (!(await statIs(p, 'Input', /^$/, readoutMs))) fail(where, 'Remove your data did not return to the default curve');
  if (query(p).has('d.path')) fail(where, 'Remove your data left the drawing in the link');
  await p.close();
}

/** Run `fn` in every new document of page `p` before the site's own scripts. */
const before = (p, fn) => p.addInitScript(fn);

/**
 * The microphone in its own Chromium, whose fake device plays toneWav's file, so the gate's other
 * sections keep a browser without fake media.
 */
export async function auditMic({ chromium, channel, base, label, page, fail, log, readoutMs }) {
  const dir = mkdtempSync(join(tmpdir(), 'audit-tone-'));
  const own = await chromium.launch({
    ...(channel ? { channel } : {}),
    headless: true,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream', `--use-file-for-fake-audio-capture=${toneWav(dir)}`],
  });
  try {
    const context = await own.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark', serviceWorkers: 'block' });
    await hear({ context, base, label, page, fail, log, readoutMs });
  } finally {
    await own.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

async function hear({ context, base, label, page, fail, log, readoutMs }) {
  const where = `${label} microphone fft-butterfly`;
  log(where);
  await context.grantPermissions(['microphone'], { origin: new URL(base).origin });
  // at 8x: the run is paced in frames, and a software renderer (swiftshader, as in CI) draws few
  // of them, so at 1x the last stage, the only one that shows the peak, came minutes late
  const link = `${base}#/p/fft-butterfly?seed=4242&n=64&signal=mic&pace=8`;
  const p = await page(context, where);
  // the browser as a reader meets it: an answer that takes a moment, and sound held until a press
  // or a key (the autoplay rule, which headless Chromium never applies by itself); the device and
  // the AudioContext stay the browser's own. The answer waits until the gate has read "asking" (or
  // its bound ran out): a fixed delay passed unseen when a slow renderer recorded no view in it.
  await before(p, () => {
    const media = navigator.mediaDevices;
    const ask = media.getUserMedia.bind(media);
    media.getUserMedia = (c) => new Promise((r) => { window.__answerMic = r; }).then(() => ask(c));
    const Real = window.AudioContext;
    window.AudioContext = class extends Real {
      held = true;
      get state() { return this.held ? 'suspended' : super.state; }
      resume() { this.held = false; return super.resume(); }
    };
  });
  await p.goto(link, { waitUntil: 'load' });
  // the controls render once the plate has loaded: wait for the option, never read it at load
  const offered = await p.waitForSelector('#param-signal option[value="mic"]', { state: 'attached', timeout: readoutMs })
    .then(() => true, () => false);
  if (!offered) fail(where, 'the Signal control offers no microphone');
  await p.locator('#stage').scrollIntoViewIfNeeded();
  if (!(await statIs(p, 'Microphone', /^asking the browser/, readoutMs))) fail(where, `the plate did not say it is asking for the microphone (Microphone: ${await stat(p, 'Microphone')})`);
  await p.waitForFunction(() => typeof window.__answerMic === 'function', null, { timeout: readoutMs }).catch(() => undefined);
  await p.evaluate(() => window.__answerMic?.());
  if (!(await statIs(p, 'Microphone', /^waiting for a press or a key/, readoutMs))) fail(where, `held sound: the plate did not ask for a key (Microphone: ${await stat(p, 'Microphone')})`);
  await p.keyboard.press('Shift');
  if (!(await statIs(p, 'Microphone', /^live, \d+(\.\d+)? Hz/, readoutMs))) {
    fail(where, `the microphone is not live after a key (Microphone: ${await stat(p, 'Microphone')})`);
    await p.close();
    return;
  }
  const fs = Number(/^live, ([\d.]+) Hz/.exec(await stat(p, 'Microphone'))[1]);
  // the run on the microphone's samples: its spectrum is ready at the last stage, after the silent
  // run recorded while the browser was asking
  // The peak is shown only while the last stage is on screen, and the plate loops: the wait runs
  // in the page, every 100 ms, so a busy page cannot make it miss that view between two round
  // trips (a poll from here took 20 minutes to miss it on a loaded runner). The last value it saw
  // is kept for the failure.
  const hz = (raw) => (/kHz$/.test(raw) ? Number.parseFloat(raw) * 1000 : Number.parseFloat(raw));
  const bin = fs / 64;
  await p.waitForFunction(([tone, width]) => {
    const raw = [...document.querySelectorAll('#main dl [data-readout]')]
      .find((r) => r.querySelector('dt')?.textContent === 'Peak frequency (measured)')?.querySelector('dd')?.textContent ?? '';
    if (raw) window.__heardPeak = raw;
    const v = /kHz$/.test(raw) ? Number.parseFloat(raw) * 1000 : Number.parseFloat(raw);
    return Math.abs(v - tone) <= width;
  }, [TONE, bin], { timeout: readoutMs * 4, polling: 100 }).catch(() => undefined);
  const heard = await p.evaluate(() => window.__heardPeak ?? '');
  if (!(Math.abs(hz(heard) - TONE) <= bin)) fail(where, `the measured peak ${heard ? `last shown ${heard}` : 'never shown'} is not the fake device's ${TONE} Hz to within a bin (${bin} Hz at ${fs} Hz)`);
  else log(`${where}: peak ${heard} at ${fs} Hz, the device plays ${TONE} Hz`);
  await p.selectOption('#param-signal', 'tones');
  if (!(await statIs(p, 'Microphone', /^$/, readoutMs))) fail(where, 'leaving the microphone option did not stop it');
  await p.close();

  // a reader who refuses, and a browser without a microphone: said, and the plate keeps running
  for (const [what, plant, want] of [
    ['refused', () => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('refused by the reader', 'NotAllowedError')); }, /^refused \(NotAllowedError\)/],
    ['absent', () => { Object.defineProperty(navigator, 'mediaDevices', { value: undefined }); }, /^not available in this browser$/],
  ]) {
    const q = await page(context, `${where} ${what}`);
    await before(q, plant);
    await q.goto(link, { waitUntil: 'load' });
    if (!(await statIs(q, 'Microphone', want, readoutMs))) fail(where, `${what}: the plate said "${await stat(q, 'Microphone')}"`);
    await q.close();
  }
}
