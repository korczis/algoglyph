// A ray-traced plate of the rendering wing mounted headless (drawing stubbed), run until its
// passes are done, its readouts returned by label.
import { GROUNDS, palette as lookupPalette } from '../../src/core/palette';
import { defaults, type Params, type Plate, type PlateContext, type Sim, type Stat } from '../../src/core/plate';
import { mulberry32 } from '../../src/core/random';
import { loadPlate } from '../../src/registry';
import { p5Stub } from './p5-stub';

export interface Mounted {
  sim: Sim;
  params: Params;
  rows(): Record<string, string>;
  /** Draw until the samples per pixel read "k of k", or `frames` run out. */
  finish(frames?: number): Record<string, string>;
}

export async function mount(id: string, over: Params, opts: { width?: number; height?: number; seed?: number;
  thumbnail?: boolean; theme?: 'dark' | 'light' } = {}): Promise<Mounted> {
  const plate = (await loadPlate(id)) as Plate;
  const params: Params = { ...defaults(plate), ...over };
  let rows: Stat[] = [];
  const seed = opts.seed ?? 4242;
  const ground = GROUNDS[opts.theme ?? 'dark'];
  const ctx: PlateContext = {
    width: opts.width ?? 400, height: opts.height ?? 250, params, seed, rnd: mulberry32(seed),
    theme: opts.theme ?? 'dark', bg: ground.bg, fg: ground.fg, thumbnail: opts.thumbnail ?? false,
    palette: () => lookupPalette(String(params.palette ?? 'ember')), stats(r) { rows = r; }, chart() {},
  };
  const sim = plate.create(p5Stub(), ctx);
  sim.setup();
  const read = () => Object.fromEntries(rows.map((r) => [r.label, r.value]));
  return {
    sim, params, rows: read,
    finish(frames = 20_000) {
      for (let f = 0; f < frames; f++) {
        sim.draw();
        if (/^(\d+) of \1$/.test(read()['samples per pixel'] ?? '')) break;
      }
      return read();
    },
  };
}

/** A readout's first number, thousands separators dropped. */
export const n = (text: string | undefined): number => Number.parseFloat(String(text).replace(/,/g, ''));
