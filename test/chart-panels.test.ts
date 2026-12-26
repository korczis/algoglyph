// A chart keeps its panel while its title changes (src/core/chart-panels.ts). Keyed by the title, the
// modulation plate opened a panel for every modulation tried and left the first beside the picture,
// and a geometry plate one for every measured slope.
import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MAIN, panelOf, putPanel } from '../src/core/chart-panels';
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
