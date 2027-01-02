// Every live plate's record of what it takes from its reader (catalogue/inputs.json, korczis/
// algoglyph#69) is what running the plate says: an input declared and ignored, one taken and left
// out, a control renamed or gone, each is refused by the plate's file. `npm run inputs` runs this
// file with INPUTS_WRITE=1 and writes the records instead. The refusals are proven on plates built
// to disagree, and on the entries' sentences.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { afterAll, describe, expect, it } from 'vitest';
import { ENTRIES } from '../src/core/catalogue';
import { INPUT_KINDS, keyNames, saidInputs, shortInputs, spoken, type Inputs } from '../src/core/inputs';
import type { ParamDef, PlateCode, Sim } from '../src/core/plate';
import { loadPlate } from '../src/registry';
import { deriveInputs, publishesChart, unreadControls } from './support/inputs';
// @ts-expect-error -- plain ESM shared with scripts/catalogue.mjs
import { inputErrors, INPUTS_FILE, inputsText, namedControls, readInputs, sentenceErrors, silent } from '../scripts/lib/inputs.mjs';

const WRITE = process.env.INPUTS_WRITE === '1';
const records = readInputs(process.cwd()) as Record<string, Inputs>;
const LIVE = ENTRIES.filter((e) => e.status === 'live');

/** The file a refusal names: the entry's plate, its kernel, or the sidecar's adapter. */
const codeOf = (id: string, engine: string): string => [`algorithms/${id}/plate/plate.ts`, `src/plates/${id}/plate.ts`, `src/kernels/${engine}/${id}.ts`]
  .find((f) => existsSync(f)) ?? `src/engines/${engine}/index.ts (${id})`;

/** A chart that takes longer than a probe runs is still in the plate's own code. */
const chartsIn = (file: string): boolean => existsSync(file) && /\bctx\.chart\(/.test(readFileSync(file, 'utf8'));

describe('every live plate takes what its record says', () => {
  const derived: Record<string, Inputs> = {};
  it.each(LIVE.map((e) => [e.id, e.engine] as const))('%s', async (id, engine) => {
    const plate = (await loadPlate(id))!;
    const unanswered = new Set<string>();
    const file = codeOf(id, engine);
    derived[id] = { ...(chartsIn(file) || publishesChart(plate) ? { chart: true as const } : {}), ...deriveInputs(plate, unanswered) };
    expect([...unanswered], `${file} handles a gesture that changes nothing anywhere: a dead handler, or one this probe cannot reach`).toEqual([]);
    if (!WRITE) expect(derived[id], `${file} takes otherwise than ${INPUTS_FILE} says; run \`npm run inputs\``).toEqual(records[id]);
    // a three.js scene needs WebGL to draw, which no headless run has, so what it alone reads is not seen here
    if (plate.mode !== 'three') expect(unreadControls(plate), `${file} declares controls that none of its code reads`).toEqual([]);
  });
  afterAll(() => {
    if (WRITE && Object.keys(derived).length === LIVE.length) writeFileSync(INPUTS_FILE, inputsText(derived));
  });
  it('the file is as it is written', () => {
    if (!WRITE) expect(readFileSync(INPUTS_FILE, 'utf8')).toBe(inputsText(records));
  });
});

const mode: ParamDef = { kind: 'select', key: 'mode', label: 'Mode', options: [{ value: 'a', label: 'Still' }, { value: 'b', label: 'By hand' }], value: 'a' };
const level: ParamDef = { kind: 'range', key: 'level', label: 'Level', min: 0, max: 4, step: 1, value: 1 };
/** A plate of one square, `over` its sim, that reads both its controls. */
const plate = (over: (at: { x: number }, mode: () => boolean) => Partial<Sim>, params: ParamDef[] = [mode, level]): PlateCode => ({
  id: 'fixture', mode: '2d', aspect: 1.5, params,
  create(p, ctx) {
    const at = { x: Number(ctx.params.level ?? 0) };
    return { setup() {}, draw() { p.rect(at.x, 0, 9, 9); }, ...over(at, () => ctx.params.mode === 'b') };
  },
});

describe('the derivation reads behaviour, not handlers', () => {
  it('a plate that answers nothing takes nothing, whatever handlers it has', () => {
    const still = deriveInputs(plate(() => ({})));
    expect(still).toEqual({ controls: [{ key: 'mode', label: 'Mode', kind: 'select' }, { key: 'level', label: 'Level', kind: 'range' }], takes: [] });
    const dead = new Set<string>();
    expect(deriveInputs(plate(() => ({ pressed() {}, dragged() {} })), dead).takes).toEqual([]);
    expect([...dead]).toEqual(['press', 'drag']);
  });
  it('finds a handle smaller than the first look\'s spacing (a charge to be caught)', () => {
    const unanswered = new Set<string>();
    const got = deriveInputs(plate((at) => {
      let held = false;
      return { pressed(x, y) { held = Math.hypot(x - 77, y - 77) < 7; }, dragged(x) { if (held) at.x = x; } };
    }), unanswered);
    expect(got.takes).toEqual(['drag']);
    // and says where it caught it, which is where the browser's walk aims
    const [x, y] = got.handle!.drag!;
    expect(Math.hypot(x * 320 - 77, y * (320 / 1.5) - 77)).toBeLessThan(7);
    // a press that only takes hold is part of the drag, not an input of its own
    expect([...unanswered]).toEqual([]);
  });
  it('finds such a handle too where only a readout tells', () => {
    const got = deriveInputs({ ...plate(() => ({})), create(p, ctx) {
      let held = false;
      let pulled = 0;
      return { setup() {}, draw() { p.rect(0, 0, 9, 9); ctx.stats([{ label: 'pulled', value: String(pulled) }]); },
        pressed(x, y) { held = Math.hypot(x - 77, y - 77) < 7; }, dragged() { if (held) pulled++; } };
    } });
    const [x, y] = got.handle!.drag!;
    expect(Math.hypot(x * 320 - 77, y * (320 / 1.5) - 77)).toBeLessThan(7);
  });
  it('looks no closer for a press that nothing answered once a drag is found', () => {
    let frames = 0;
    const count = (over: Parameters<typeof plate>[0]) => { frames = 0; const got = deriveInputs(plate((at, hand) => ({ draw() { frames++; }, ...over(at, hand) }))); return { takes: got.takes, frames }; };
    const none = count(() => ({ pressed() {} }));
    let drawn = 0;
    const drag = deriveInputs({ ...plate(() => ({})), create(p) { let x = 0; return { setup() {}, draw() { drawn++; p.rect(x, 0, 1, 1); }, pressed() {}, dragged(at) { x = at; } }; } });
    expect(drag.takes).toEqual(['drag']);
    // a plate that says it takes a press is believed
    expect(deriveInputs({ ...plate((at) => ({ pressed() {}, dragged(x) { at.x = x; } })), press: true }).takes).toEqual(['press', 'drag']);
    expect(none.takes).toEqual([]);
    expect(drawn).toBeLessThan(none.frames / 10);
  });
  it('tells a press from a drag, and a press that only starts a drag from one that acts', () => {
    expect(deriveInputs(plate((at) => ({ pressed(x) { at.x = x; } }))).takes).toEqual(['press']);
    expect(deriveInputs(plate((at) => ({ pressed(x) { at.x = x; }, dragged(x) { at.x = x; } }))).takes).toEqual(['press', 'drag']);
    expect(deriveInputs(plate((at) => { let from = 0; return { pressed(x) { from = x; }, dragged(x) { at.x += x - from; } }; })).takes).toEqual(['drag']);
  });
  it('names the setting an input needs, and an input that answers only later in the run', () => {
    const inMode = deriveInputs(plate((at, hand) => ({ pressed(x) { if (hand()) at.x = x; } })));
    expect(inMode).toMatchObject({ takes: ['press'], at: { press: { set: { mode: 'b' }, says: 'Mode: By hand' } } });
    const late = deriveInputs(plate((at) => { let n = 0; return { draw() { n++; }, pressed() { if (n > 300) at.x++; }, step() {} }; }));
    expect(late.takes).toEqual([]);
    const seen = deriveInputs({ ...plate(() => ({})), create(p) { let n = 0; let x = 0; return { setup() {}, draw() { n++; p.rect(x, 0, 1, 1); }, pressed() { if (n > 300) x++; } }; } });
    expect(seen).toMatchObject({ takes: ['press'], later: ['press'] });
  });
  it('finds an input that needs two settings at once', () => {
    const other: ParamDef = { ...mode, key: 'other', label: 'Other' } as ParamDef;
    const both = { ...plate(() => ({}), [mode, other]), create: ((p, ctx) => {
      let x = 0;
      return { setup() {}, draw() { p.rect(x, 0, 1, 1); }, pressed() { if (ctx.params.mode === 'b' && ctx.params.other === 'b') x++; } };
    }) as PlateCode['create'] };
    expect(deriveInputs(both).at?.press?.set).toEqual({ mode: 'b', other: 'b' });
  });
  it('hears a plate\'s own listeners: the keys it keeps, a passing pointer, a gamepad, the microphone', () => {
    const own = { ...plate(() => ({})), create: ((p) => {
      let x = 0;
      return {
        setup() {
          const c = (p.drawingContext as CanvasRenderingContext2D).canvas;
          c.addEventListener('pointermove', (e) => { x = e.clientX; });
          c.addEventListener('keydown', (e) => { if (e.key === 'ArrowUp' || e.code === 'KeyW') e.preventDefault(); });
          void navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => {});
        },
        draw() { navigator.getGamepads(); p.orbitControl(); p.rect(x, 0, 1, 1); },
      };
    }) as PlateCode['create'], camera: { data: 'spectrum', frame: () => ({ ok: false, reason: '' }) } } as PlateCode;
    const got = deriveInputs(own);
    expect(got.takes).toEqual(['drag', 'orbit', 'move', 'keys', 'gamepad', 'microphone', 'camera']);
    expect(got.keys).toEqual(['KeyW', 'ArrowUp']);
    expect(got.camera).toBe('spectrum');
  });
  it('refuses to judge a plate whose runs are not repeatable', () => {
    expect(() => deriveInputs(plate((at) => ({ pressed() { at.x = Math.random(); }, draw() { at.x = 0; } })))).not.toThrow();
    const loose = { ...plate(() => ({})), create: ((p) => ({ setup() {}, draw() { p.rect(Math.random(), 0, 1, 1); }, pressed() {} })) as PlateCode['create'] };
    expect(() => deriveInputs(loose)).toThrow('two runs of seed');
  });
  it('names a control no code reads, and none that some code does', () => {
    expect(unreadControls(plate((_at, hand) => ({ pressed() { hand(); } })))).toEqual([]);
    expect(unreadControls(plate(() => ({})))).toEqual(['mode']);
  });
});

const takes = (kinds: Inputs['takes'], rest: Partial<Inputs> = {}): Inputs => ({ controls: [{ key: 'n', label: 'Keys', kind: 'range' }, { key: 'shape', label: 'Input', kind: 'select' }], takes: kinds, ...rest });

describe('a sentence that disagrees with its plate is refused', () => {
  it('asks for a sentence where the plate takes an input, and for each input it takes', () => {
    expect(sentenceErrors('', takes(['press']))).toEqual([expect.stringContaining('its plate takes press (click or tap the picture), and interaction is empty')]);
    // a drag begins with a press: a sentence that names either says what the pointer does
    expect(sentenceErrors('Drag the edge.', takes(['press', 'drag']))).toEqual([]);
    expect(sentenceErrors('Press on the curve.', takes(['press', 'drag']))).toEqual([]);
    expect(sentenceErrors('The Input menu picks the order.', takes(['press', 'drag']))).toHaveLength(2);
    expect(sentenceErrors('Click to add a point, drag to move it.', takes(['press', 'drag']))).toEqual([]);
    expect(sentenceErrors('', takes([]))).toEqual([]);
  });
  it('refuses the pointer, the keys and the devices a plate ignores', () => {
    expect(sentenceErrors("The table's two taps are outlined.", takes([]))).toEqual([]);
    expect(sentenceErrors('Tap a vertex to start from it.', takes([]))).toEqual(['interaction says "Tap", but its plate takes no press']);
    expect(sentenceErrors('Drag to orbit, scroll to zoom.', takes(['orbit']))).toEqual([]);
    expect(sentenceErrors('Drag to orbit, scroll to zoom.', takes([]))).toHaveLength(2);
    expect(sentenceErrors('Click a cell, or use the arrows.', takes(['press']))).toEqual(['interaction says "the arrows", but its plate takes no keys']);
  });
  it('tells the live camera from one camera frame', () => {
    const says = 'Or press "Use your camera" and bend your elbow.';
    expect(sentenceErrors(says, takes(['arm']))).toEqual([]);
    expect(sentenceErrors(says, takes([]))).toEqual(['interaction says "Use your camera", but its plate takes no arm']);
    expect(sentenceErrors('The Input menu picks the order.', takes(['arm']))).toEqual([expect.stringContaining('its plate takes arm (your arm, from your press until you stop it)')]);
  });
  it('refuses a control the plate does not have, and one of another kind', () => {
    expect(namedControls('The Input menu picks the order; the Keys slider sets how many.').map((c: { label: string; kind: string }) => [c.label, c.kind])).toEqual([['Input', 'select'], ['Keys', 'range']]);
    expect(sentenceErrors('The Depth slider sets the depth.', takes([]))).toEqual([expect.stringContaining('names the Depth slider, and its plate has no such control (it has Keys, Input)')]);
    expect(sentenceErrors('The Input slider sets it.', takes([]))).toEqual(['interaction calls Input a slider, and it is a select']);
  });
  it('names the file: an entry without a record, a record without an entry', () => {
    const e = (id: string, over = {}) => ({ id, status: 'live', interaction: '', file: `algorithms/${id}/README.md`, ...over });
    expect(inputErrors([e('a'), e('b', { status: 'planned' })], { b: takes([]) })).toEqual([
      expect.stringMatching(/^algorithms\/a\/README\.md: catalogue\/inputs\.json has no record/), expect.stringContaining('b is no live entry')]);
    expect(inputErrors([e('a')], { a: takes(['press']) })[0]).toMatch(/^algorithms\/a\/README\.md: its plate takes press/);
    expect(silent([e('a'), e('b', { interaction: 'Click.' }), e('c', { status: 'planned' })])).toEqual(['a']);
  });
  it('holds for this catalogue', () => expect(inputErrors(LIVE.map((e) => ({ ...e, file: e.id })), records)).toEqual([]));
  it('an empty tree has no records', () => expect(readInputs('/nonexistent')).toEqual({}));
});

describe('what a reader is told', () => {
  it('says each input with the setting it needs, and says so when there is none', () => {
    expect(saidInputs(takes([]))[0].text).toContain('takes no pointer, key, microphone or camera');
    const said = saidInputs(takes(['keys', 'press'], { keys: ['KeyW', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Slash'], at: { keys: { set: { input: 'pointer' }, says: 'Input: Your pointer' } }, later: ['press'] }));
    expect(said.map((s) => s.text)).toEqual(['click or tap the picture, once the run has gone on', 'the arrows, W, /, with Input: Your pointer']);
    expect(keyNames(['ArrowUp', 'Digit1'])).toBe('Up, 1');
    for (const k of INPUT_KINDS) expect(saidInputs(takes([k]))[0].label).not.toBe('');
  });
  it('says it to a finger in the finger\'s words', () => {
    const said = (kind: 'keys' | 'orbit' | 'press' | 'gamepad') => saidInputs(takes([kind], { keys: ['KeyW'] }), [], true)[0].text;
    expect([said('orbit'), said('press'), said('keys'), said('gamepad')]).toEqual(['drag sideways to turn the view, pinch to zoom', 'tap the picture', 'a connected keyboard, W', 'a connected gamepad']);
    expect([spoken('Drag to orbit, scroll to zoom.'), spoken('Drag to orbit, scroll to zoom. Press a key.')]).toEqual([true, false]);
  });
  it('says it short for a list', () => {
    expect(shortInputs(takes([]))).toBe('no input on the picture, 2 controls');
    expect(shortInputs({ takes: ['press', 'drag'], controls: [{ key: 'n', label: 'N', kind: 'range' }] })).toBe('press, drag, 1 control');
    expect(shortInputs({ takes: ['press'] }, ['Your curve'])).toBe('press, your data, 0 controls');
    expect(saidInputs(takes([]), ['Your curve', 'Your points']).map((s) => s.text)[1]).toBe('Your curve, Your points');
  });
});
