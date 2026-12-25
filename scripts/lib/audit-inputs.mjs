// The browser gate's inputs section (scripts/audit-ui.mjs --only inputs, korczis/algoglyph#69):
// what catalogue/inputs.json says a plate takes, done by a real pointer and real keys in the built
// page. The plates are read from the records, never listed:
//   - every plate that takes an input on its picture or from a device, each input in the setting it
//     needs: a press or a drag at points all over the picture, a drag that turns a view (its wheel zoom is not tried),
//     a passing pointer, the keys it keeps (which must not leave the plate), a gamepad (the page's
//     own answer to navigator.getGamepads: a machine has none), the microphone (the page asks for
//     it; the draw section plays it a tone), a camera (its button is offered; the camera section
//     takes the frame);
//   - for each engine, one plate that takes nothing: one of its controls of each kind changes the
//     run, and, the negative control, pressing and dragging its picture changes nothing.
// Nothing is timed. A page is opened paused (reduced motion), its clock is a counter, and a run
// advances only by the Step button, so the same steps give the same picture on any machine: a page
// is judged after a number of steps, never after a number of seconds. What a plate asks of a worker
// comes back in its own time, so a step ends when every request is answered. Two untouched runs must agree
// before an input is judged by its difference from them; a plate where they do not is a failure.
import { INPUT_KINDS } from '../../src/core/inputs.ts';

/** Where a picture is pressed, as shares of its size. */
const POINTS = [0.15, 0.32, 0.5, 0.68, 0.85].flatMap((y) => [0.08, 0.22, 0.36, 0.5, 0.64, 0.78, 0.92].map((x) => [x, y]));
/** Steps before an input and after it; a run whose input answers only later is taken further. */
const BEFORE = 2;
const AFTER = 3;
const LATER = 120;
/** The most keys pressed on one plate: the record holds them all, and one that acts is enough. */
const KEYS = 6;

/** The plates that take an input, then for each engine the plate without one with most kinds of control. */
export function inputPlates(entries) {
  const live = entries.filter((e) => e.status === 'live' && e.inputs);
  const direct = live.filter((e) => e.inputs.takes.length);
  const kinds = (e) => new Set(controlsOf(e).map((c) => c.kind)).size;
  const quiet = [...new Set(live.map((e) => e.engine))].flatMap((g) => live
    .filter((e) => e.engine === g && !e.inputs.takes.length && !e.tags.includes('experiment'))
    .sort((a, b) => kinds(b) - kinds(a)).slice(0, 1));
  return { direct, quiet };
}
/** The controls that shape a run: not its pace, its repeats or its colours. */
const controlsOf = (e) => e.inputs.controls.filter((c) => !['pace', 'loop', 'palette', 'runs'].includes(c.key));

/** Before any script of the page: a clock that only steps move, and what the page asks devices for. */
function still() {
  let t = 1000;
  performance.now = () => { t += 0.001; return t; };
  window.__tick = () => { t = Math.ceil(t) + 1000; };
  window.__asked = [];
  // the requests no worker has answered yet; each of the site's workers answers by its `id` or `job`
  const open = window.__open = new Set();
  const sent = new WeakMap();
  const { postMessage, terminate } = Worker.prototype;
  const drop = (w) => { for (const token of sent.get(w)?.values() ?? []) open.delete(token); };
  Worker.prototype.postMessage = function (msg, ...rest) {
    const key = msg?.id ?? msg?.job;
    if (key !== undefined) {
      if (!sent.has(this)) {
        sent.set(this, new Map());
        this.addEventListener('message', (ev) => { open.delete(sent.get(this).get(ev.data?.id ?? ev.data?.job)); });
        this.addEventListener('error', () => drop(this));
      }
      const token = {};
      sent.get(this).set(key, token);
      open.add(token);
    }
    return postMessage.call(this, msg, ...rest);
  };
  Worker.prototype.terminate = function () { drop(this); return terminate.call(this); };
  const md = navigator.mediaDevices;
  if (md) md.getUserMedia = async (c) => { window.__asked.push(c?.audio ? 'microphone' : 'camera'); throw new DOMException('no device', 'NotFoundError'); };
}

/** `n` presses of the Step button, with no pointer. */
const steps = (p, n) => p.evaluate(async (k) => {
  const b = [...document.querySelectorAll('#main button')].find((x) => x.textContent.trim() === 'Step');
  // p5 draws a step after a promise: the next one waits for it, so the count of frames is exact
  const turn = (ms) => new Promise((r) => { setTimeout(r, ms); });
  for (let i = 0; i < k; i++) {
    window.__tick(); b.click(); await turn();
    // the next step draws what a worker answered to this one
    for (const until = Date.now() + 60_000; window.__open.size; await turn(5)) {
      if (Date.now() > until) throw new Error('a worker did not answer a request in 60 s');
    }
    await turn();
  }
}, n);

/**
 * What the page shows of its run: the picture, the readouts and, unless a control itself was moved,
 * the parameters (an input may set one).
 */
const mark = (p, params = true) => p.evaluate(async (params) => {
  await new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); });
  const text = `${document.querySelector('#stage canvas')?.toDataURL() ?? ''}|${[...document.querySelectorAll('#main dl [data-readout]')]
    .map((d) => `${d.dataset.readout}=${d.querySelector('dd')?.textContent}`).join('|')}|${params ? [...document.querySelectorAll('[id^="param-"]')].map((i) => (i.type === 'checkbox' ? i.checked : i.value)).join() : ''}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return `${(h >>> 0).toString(16)}:${text.length}`;
}, params);

/** Those points, and first the small handle the derivation caught, if it is one. */
const points = (inputs, kind) => [...(inputs.handle?.[kind] ? [inputs.handle[kind]] : []), ...POINTS];

/** What a reader does for each kind of input, over a paused picture at `box`. */
const DO = {
  async press(p, at, inputs) { for (const q of points(inputs, 'press')) await p.mouse.click(...at(q)); },
  async drag(p, at, inputs) {
    for (const [x, y] of points(inputs, 'drag')) {
      await p.mouse.move(...at([x, y]));
      await p.mouse.down();
      await p.mouse.move(...at([x + 0.05, y - 0.06]), { steps: 2 });
      await p.mouse.up();
    }
  },
  async orbit(p, at) {
    await p.mouse.move(...at([0.5, 0.5]));
    await p.mouse.down();
    await p.mouse.move(...at([0.62, 0.4]), { steps: 3 });
    await steps(p, 1);
    await p.mouse.up();
  },
  async move(p, at) { for (const q of POINTS) { await p.mouse.move(...at(q)); await steps(p, 1); } },
  async keys(p, _at, inputs) {
    await p.evaluate(() => document.querySelector('#stage canvas').focus({ preventScroll: true }));
    for (const [i, code] of inputs.keys.filter((k) => k !== 'Escape' && k !== 'Slash').slice(-KEYS).entries()) {
      // each a different number of times, so two that undo each other (Up, Down) leave a trace
      for (let k = 0; k <= i; k++) await p.keyboard.press(code);
    }
  },
  async gamepad(p) {
    await p.evaluate(() => { navigator.getGamepads = () => [{ buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === 0 })), axes: [0, -1] }]; });
    await steps(p, 1);
  },
};

export async function auditInputs({ browser, base, label, page, fail, log, entries, share, viewport, theme, readoutMs }) {
  const context = await browser.newContext({ viewport, colorScheme: theme, reducedMotion: 'reduce', serviceWorkers: 'block' });
  // a plate is opened from a blank page, which has no storage
  await context.addInitScript((t) => { if (location.protocol !== 'about:') localStorage.setItem('color-theme', t); }, theme);
  await context.addInitScript(still);
  const { direct, quiet } = inputPlates(entries);
  const mine = share([...direct, ...quiet]);
  const walked = {};
  const p = await page(context, `${label} inputs`);

  /** The plate opened anew, paused, in `set`; after `n` steps what `act` does, then its mark. */
  const run = async (e, set, n, act, params = true) => {
    const query = new URLSearchParams({ seed: '4242', ...Object.fromEntries(Object.entries(set).map(([k, v]) => [k, String(v)])) });
    await p.goto('about:blank');
    await p.goto(`${base}#/p/${e.id}?${query}`, { waitUntil: 'networkidle' });
    await p.waitForFunction(() => document.querySelector('#stage canvas')?.clientWidth > 0
      && document.querySelectorAll('#main dl [data-readout]').length > 0, null, { timeout: readoutMs, polling: 100 });
    await p.locator('#stage canvas').scrollIntoViewIfNeeded();
    await steps(p, n);
    const b = await p.locator('#stage canvas').boundingBox();
    if (act) await act(([x, y]) => [b.x + b.width * x, b.y + b.height * y]);
    await steps(p, AFTER);
    return mark(p, params);
  };
  /** An untouched run's mark, twice the same; '' when it is not, which is a failure by name. */
  const untouched = async (where, e, set, n) => {
    const a = await run(e, set, n);
    const b = await run(e, set, n);
    if (a === b) return a;
    fail(where, 'two untouched runs of one seed differ, so no input can be judged');
    return '';
  };

  try {
    for (const e of mine) {
      const where = `${label} inputs ${e.id}`;
      const { takes, at = {}, later = [], camera } = e.inputs;
      const plain = new Map();
      for (const kind of takes) {
        try {
          const set = at[kind]?.set ?? {};
          const n = later.includes(kind) ? LATER : BEFORE;
          if (kind === 'microphone') {
            await run(e, set, n);
            if (!(await p.evaluate(() => window.__asked)).includes('microphone')) fail(where, 'takes the microphone, and the page never asked for it');
          } else if (kind === 'camera') {
            await run(e, set, n);
            if (!(await p.locator('[data-camera] button').first().isVisible())) fail(where, `takes a camera frame for ${camera}, and no button offers it`);
          } else if (kind === 'arm') {
            await run(e, set, n);
            if (!(await p.locator('[data-arm-start]').isVisible())) fail(where, 'reads the live camera, and no button starts it');
          } else {
            const key = JSON.stringify([set, n]);
            if (!plain.has(key)) plain.set(key, await untouched(where, e, set, n));
            // a gamepad and an orbit take a step of their own, so their untouched run takes it too
            const own = { orbit: 1, move: POINTS.length, gamepad: 1 }[kind] ?? 0;
            const still0 = own ? await run(e, set, n + own) : plain.get(key);
            const got = await run(e, set, n, (to) => DO[kind](p, to, e.inputs));
            if (plain.get(key) && got === still0) fail(where, `declares ${kind}, and it changed neither the picture nor a readout`);
            if (!p.url().includes(`#/p/${e.id}?`)) fail(where, `${kind} left the plate for ${p.url().split('#')[1]}`);
          }
          walked[kind] = (walked[kind] ?? 0) + 1;
        } catch (err) { fail(where, `${kind} stopped: ${err.message.split('\n')[0]}`); }
      }
      if (takes.length) continue;
      try {
        const base0 = await untouched(where, e, {}, BEFORE);
        // the negative control: this walk sees no input where the record says there is none
        for (const kind of ['press', 'drag']) {
          if (base0 && await run(e, {}, BEFORE, (to) => DO[kind](p, to, e.inputs)) !== base0) fail(where, `declares no input, and a ${kind} on its picture changed it`);
        }
        // a control is judged by the picture and the readouts: its own value moves whatever it does
        const shown = await run(e, {}, BEFORE, undefined, false);
        for (const kind of ['range', 'select', 'toggle']) {
          const c = controlsOf(e).find((x) => x.kind === kind);
          if (!c) continue;
          const got = await run(e, {}, BEFORE, () => p.evaluate((key) => {
            const el = document.getElementById(`param-${key}`);
            if (el.type === 'checkbox') { el.click(); return; }
            if (el.tagName === 'SELECT') el.selectedIndex = (el.selectedIndex + 1) % el.options.length;
            else el.value = el.value === el.max ? el.min : el.max;
            for (const t of ['input', 'change']) el.dispatchEvent(new Event(t, { bubbles: true }));
          }, c.key), false);
          if (got === shown) fail(where, `its control ${c.label} changed neither the picture nor a readout`);
          walked[kind] = (walked[kind] ?? 0) + 1;
        }
      } catch (err) { fail(where, `stopped: ${err.message.split('\n')[0]}`); }
    }
  } finally { await context.close(); }
  const done = [...INPUT_KINDS, 'range', 'select', 'toggle'].filter((k) => walked[k]).map((k) => `${walked[k]} ${k}`).join(', ');
  log(`${label} inputs: ${mine.length} plate(s) of ${direct.length + quiet.length} here: ${done}; the other ${entries.filter((e) => e.status === 'live').length - direct.length - quiet.length} live plates take only controls, one per engine of which is walked`);
}
