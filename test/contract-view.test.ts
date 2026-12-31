import { describe, expect, it } from 'vitest';
import { ADAPTERS } from '../src/contract/registry.mjs';
import { caption, probeSvg } from '../src/contract/probe-view';
import { captionOf, drawn, genericView, viewFor, VIEWS } from '../src/contract/views';

const steps = [
  { probe: 1, lo: 0, hi: 6, mid: 3, value: 7, went: 'right' },
  { probe: 2, lo: 4, hi: 6, mid: 5, value: 13, went: 'found' },
];
const frames = ADAPTERS['probe-interval'].frames(steps);
const keys = [2, 3, 5, 7, 11, 13, 17];

describe('the probe map', () => {
  it('draws the keys, the key line and one row per shown probe', () => {
    const svg = probeSvg({ keys, key: 13, frames, upto: 2 });
    expect(svg).toContain('data-contract-frames="2" data-contract-shown="2"');
    expect(svg.match(/data-key="/g)).toHaveLength(7);
    expect(svg.match(/data-probe="/g)).toHaveLength(2);
    expect(svg).toContain('data-went="found"');
    expect(svg).toContain('data-key-line="13"');
  });
  it('shows only the probes up to the step, and none before the first', () => {
    expect(probeSvg({ keys, key: 13, frames, upto: 1 })).toContain('data-contract-shown="1"');
    expect(probeSvg({ keys, key: 13, frames, upto: 0 })).not.toContain('data-probe=');
    expect(probeSvg({ keys, key: 13, frames, upto: 99 })).toContain('data-contract-shown="2"');
  });
  it('draws an empty list and an empty trace without failing', () => {
    expect(probeSvg({ keys: [], key: 1, frames: [], upto: 0 })).toContain('data-contract-frames="0"');
  });
  it('captions each step in words', () => {
    expect(caption(frames, 0)).toMatch(/Before the first probe/);
    expect(caption(frames, 1)).toMatch(/continue right/);
    expect(caption(frames, 2)).toMatch(/found the key/);
    expect(caption([{ ...frames[0], went: 'left' }], 1)).toMatch(/continue left/);
    expect(caption([], 0)).toMatch(/no probes/);
  });
  it('the adapter refuses a trace that is not a list of probes', () => {
    expect(() => ADAPTERS['probe-interval'].frames(undefined)).toThrow(/not a list/);
    expect(() => ADAPTERS['probe-interval'].frames([{ probe: 1 }])).toThrow(/lo is not an integer/);
    expect(() => ADAPTERS['probe-interval'].frames([{ ...steps[0], went: 'up' }])).toThrow(/went/);
  });
});

describe('the generic trace view (an adapter with no view of its own)', () => {
  const trace = [{ a: 1 }, { a: 2 }, { a: 3 }];
  it('names the step shown in Step, in the contract\'s own word for one', () => {
    expect(genericView.caption(trace, 2, 'step', 'Placement')).toBe('Placement 2 of 3 in the trace the script emitted.');
    expect(genericView.caption(trace, 9, 'step', 'Iterate')).toMatch(/^Iterate 3 of 3 /);
    expect(genericView.caption(trace, 1, 'step')).toMatch(/^Step 1 of 3 /);
  });
  it('sets its columns apart: every header and cell padded, in a table that scrolls in its own box', () => {
    const html = genericView.svg(null, [{ step: 1, diagnosticity: 0.5 }, { step: 2, lead: '<b>' }], 2);
    const cells = [...html.matchAll(/<t[hd]\b([^>]*)>/g)];
    expect(cells).toHaveLength(3 + 2 * 3);
    for (const [, attributes] of cells) expect(attributes).toMatch(/\bpx-3\b/);
    expect(html).toMatch(/^<div class="overflow-x-auto" tabindex="0"/);
    expect(html).not.toContain('<b>');
    expect(genericView.svg(null, [], 0)).toContain('No steps yet');
  });
  it('gives the trace\'s length outside Step', () => {
    expect(genericView.caption(trace, 2, 'run', 'Placement')).toBe('3 steps in the trace the script emitted.');
    expect(genericView.caption([{ a: 1 }], 0, 'live')).toBe('1 step in the trace the script emitted.');
  });
});

describe('the selection map', () => {
  const view = viewFor('selection-bands');
  const input = { keys: [1, 4, 2, 4], k: 2 };
  const bands = ADAPTERS['selection-bands'].frames([
    { phase: 'direct', lo: 0, hi: 3, lt: 1, gt: 1, pivot: 2 },
    { phase: '<bad>', lo: 2, hi: 3, lt: 2, gt: 3, pivot: 4 },
  ]);

  it('draws the inclusive equal band and the centre of the requested cell', () => {
    const svg = view.svg(input, bands, 2);
    expect(svg).toContain('M400 0V48');
    expect(svg).toContain('x="320" y="25" width="320" height="18"');
    expect(svg).toContain('data-contract-generic-trace');
    expect(svg).toContain('tabular-nums');
    expect(svg).not.toContain('<bad>');
    expect(view.caption(bands, 0, 'run')).toContain('2–3 equal the pivot 4');
  });

  it('hides future partitions and describes the last visible one', () => {
    expect(view.svg(input, bands, 1)).not.toContain('data-partition="2"');
    expect(view.caption(bands, 1, 'step')).toContain('Partition 1 of 2 spans 0–3');
    expect(view.caption(bands, 0, 'step')).toMatch(/No partition/);
    expect(view.svg({ keys: [1], k: 0 }, [], 0)).toContain('No steps yet');
  });
});

describe('the caption under the picture', () => {
  const clamps = { svg: () => '', caption: (f: readonly unknown[], at: number, mode: string) => (mode !== 'step' ? `${f.length} rows` : f.length ? `Row ${Math.max(1, at)} of ${f.length}` : 'No row yet.') };
  it('does not tell step 1 before the first step', () => {
    expect(captionOf(clamps, [1, 2, 3], 0, 'step')).toBe('No row yet.');
    expect(captionOf(clamps, [1, 2, 3], 1, 'step')).toBe('Row 1 of 3');
    expect(captionOf(clamps, [1, 2, 3], 3, 'step')).toBe('Row 3 of 3');
    expect(captionOf(clamps, [1, 2, 3], 0, 'run')).toBe('3 rows');
    expect(captionOf(clamps, [], 0, 'step')).toBe('No row yet.');
  });
  it('keeps what a view says itself before the first step', () => {
    expect(captionOf({ svg: () => '', caption } as never, frames, 0, 'step')).toBe('Before the first probe: the key may be anywhere in 0..6.');
    expect(captionOf(genericView, [{ a: 1 }], 0, 'step', 'Turn')).toBe('Turn 0 of 1 in the trace the script emitted.');
  });
  it.each(Object.entries(VIEWS))('%s has words for a run without steps', (_adapter, view) => {
    expect(view.caption([], 0, 'step', 'Step')).toMatch(/^(No|Nothing|Before|The run emitted no) .*\.$/);
  });
});

describe('the picture of a run', () => {
  const view = { svg: (input: unknown, f: readonly unknown[], upto: number) => `${JSON.stringify(input)} ${f.length} ${upto}`, caption: () => 'told' };
  const run = { input: { n: 1 }, frames: [1, 2], frameError: null };
  it('is drawn with the request it was computed from', () => expect(drawn(view, run, 1, 1, 'step')).toEqual({ svg: '{"n":1} 2 1', caption: 'told' }));
  it('says why there is none: a trace the adapter refused, a view that throws', () => {
    expect(drawn(view, { ...run, frameError: 'row 2 has no key' }, 1, 1, 'step')).toEqual({ error: 'row 2 has no key' });
    expect(drawn({ ...view, svg: () => { throw new TypeError('no such body'); } }, run, 1, 1, 'step')).toEqual({ error: 'no such body' });
    expect(drawn({ ...view, caption: () => { throw 'a word'; } }, run, 1, 1, 'step')).toEqual({ error: 'a word' });
  });
});

describe('metropolis-hastings, when another example is chosen while a run stands', () => {
  const six = { weights: [1, 2, 3, 4, 5, 6] };
  const three = { weights: [1, 1, 1] };
  const frames = [{ from: 3, to: 4, chance: 1, taken: true }, { from: 4, to: 5, chance: 1, taken: true }];
  const ring = viewFor('steps-around-the-ring');

  it('is drawn with the request of its own run, so every bar has a height', () => {
    const picture = drawn(ring, { input: six, frames, frameError: null }, 2, 2, 'step') as { svg: string };
    expect(picture.svg).toContain('data-state="5"');
    expect(picture.svg).not.toContain('NaN');
  });

  it('has no picture under the newly chosen ring: the walk stands on states it does not have', () => {
    expect(ring.svg(three, frames, 2)).toContain('NaN');
  });
});
