// A chart keeps its panel while its title changes (src/core/chart-panels.ts). Keyed by the title, the
// modulation plate opened a panel for every modulation tried and left the first beside the picture,
// and a geometry plate one for every measured slope.
import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { chartFrames, dropPanels, MAIN, panelOf, putPanel } from '../src/core/chart-panels';
import type { Chart } from '../src/core/plate';

const chart = (title: string, id?: string): Chart => ({ title, x: { label: 'x' }, y: { label: 'y' }, series: [], ...(id ? { id } : {}) });

describe('a chart\'s panel', () => {
  it('is the same one when only the title changed', () => {
    const panels: Chart[] = [];
    expect(putPanel(panels, chart('AM: SINAD over the noise'))).toEqual({ at: 0, added: true });
    expect(putPanel(panels, chart('BPSK: symbol error rate over the noise'))).toEqual({ at: 0, added: false });
    for (const slope of ['', ' (slope 1.31)', ' (slope 1.25)']) putPanel(panels, chart(`Measured orientation tests as n grows${slope}`));
    expect(panels.map((c) => c.title)).toEqual(['Measured orientation tests as n grows (slope 1.25)']);
  });

  it('is another one for a chart that names it', () => {
    const panels: Chart[] = [];
    putPanel(panels, chart('Work so far'));
    expect(putPanel(panels, chart('Rounds so far', 'rounds'))).toEqual({ at: 1, added: true });
    expect(putPanel(panels, chart('Passes so far', 'rounds'))).toEqual({ at: 1, added: false });
    expect(panels.map(panelOf)).toEqual([MAIN, 'rounds']);
  });
});

describe('the panels of a run', () => {
  const full = (title: string, id?: string): Chart => ({ ...chart(title, id), series: [{ name: 's', points: [[1, 1]] }] });
  /** The page's panels, and a run that draws into them; `ready` is the stage's throttle. */
  const page = (panels: Chart[] = [], ready: (panel: string) => boolean = () => true) => ({
    panels, run: chartFrames({ ready, draw: (c) => { putPanel(panels, c); }, keep: (keep) => { dropPanels(panels, keep); } }),
  });
  const frame = (run: ReturnType<typeof chartFrames>, ...charts: Chart[]) => { charts.forEach((c) => run.chart(c)); run.end(); };
  const titles = (panels: Chart[]) => panels.map((c) => c.title);

  it('are those of its charts: one it does not draw goes, one whose title changed stays in its place', () => {
    const { panels, run } = page();
    frame(run, full('Work so far'), full('Rounds so far', 'rounds'), full('Lanes', 'lanes'));
    frame(page(panels).run, full('Work so far'), full('Lanes of the next run', 'lanes'));
    expect(titles(panels)).toEqual(['Work so far', 'Lanes of the next run']);
    expect(dropPanels(panels, new Set(['lanes']))).toEqual([MAIN]);
    expect(titles(panels)).toEqual(['Lanes of the next run']);
  });

  it('stay while a chart waits for the throttle, and through a frame without a chart', () => {
    const { panels, run } = page([], () => true);
    frame(run, full('Work so far'), full('Rounds so far', 'rounds'));
    const held = page(panels, (panel) => panel === MAIN).run;
    frame(held, full('Work so far'), full('Rounds so far', 'rounds'));
    held.end();
    expect(titles(panels)).toEqual(['Work so far', 'Rounds so far']);
  });

  it('stay while the next run has measured nothing yet, and go when it says it has no chart', () => {
    const { panels, run } = page();
    frame(run, full('Measured work'), full('Measured rounds', 'rounds'));
    const next = page(panels).run;
    frame(next, chart('Measured work'));
    expect(titles(panels)).toEqual(['Measured work', 'Measured rounds']);
    next.none();
    next.end();
    expect(panels).toEqual([]);
  });
});

/** The bodies of the plates in a source: from each `create(` to the next. */
const plates = (source: string): string[] => source.split(/\bcreate\s*\(/).slice(1);
/** The charts a plate publishes without naming a panel: two would take turns in one. */
const unnamed = (body: string): number => body.split(/\.chart\(/).slice(1).filter((call) => !/^\{\s*id:/.test(call)).length;

describe('every publisher of charts', () => {
  const files = globSync(['src/engines/*/index.ts', 'src/plates/**/*.ts', 'algorithms/*/plate/*.ts']);

  it('leaves at most one chart of a plate without a panel of its own', () => {
    const publishers = files.filter((f) => /\.chart\(/.test(readFileSync(f, 'utf8')));
    expect(publishers.length).toBeGreaterThan(20);
    const taking = publishers.filter((f) => plates(readFileSync(f, 'utf8')).some((b) => unnamed(b) > 1));
    expect(taking).toEqual([]);
  });

  it('would be refused with two', () => {
    const source = (second: string) => `create(p, ctx) { ctx.chart({ title: 'a' }); ctx.chart({ ${second} title: 'b' }); }`;
    expect(plates(source('')).map(unnamed)).toEqual([2]);
    expect(plates(source("id: 'b',")).map(unnamed)).toEqual([1]);
  });
});
