// A lab draws one small picture per algorithm, its name above it: on a phone a name longer than its
// pane ran over the name beside it, in English and more so in Czech.
import { afterEach, describe, expect, it } from 'vitest';
import type { Params, PlateContext } from '../src/core/plate';
import { GROUNDS, palette } from '../src/core/palette';
import { Say, setPage } from '../src/core/say';
import { loadLab } from '../src/registry';
import { installBrowserStubs } from './support/p5-stub';
import { textRecorder } from './support/text-recorder';

installBrowserStubs();
afterEach(() => setPage(null));

/** The names of the first row at a width, once every pane is built. */
async function names(W: number, H: number) {
  const lab = (await loadLab('sorting'))!;
  const params: Params = Object.fromEntries(lab.params.map((d) => [d.key, d.value]));
  const { p, written } = textRecorder();
  const sim = lab.create(p, { width: W, height: H, seed: 4242, params, thumbnail: true, pointer: { inside: false, down: false, x: 0, y: 0 },
    bg: GROUNDS.dark.bg, fg: GROUNDS.dark.fg, palette: () => palette('spectral'), stats() {}, chart() {}, data: () => null } as unknown as PlateContext);
  sim.setup?.();
  sim.draw();
  return written.filter((w) => w.y === written[0].y).slice(0, 5);
}

describe('the names of a lab', () => {
  it.each([[358, 268], [545, 408]])('stand clear of each other at %i px', async (W, H) => {
    const row = await names(W, H);
    expect(row.length).toBeGreaterThan(2);
    row.slice(1).forEach((w, i) => expect(row[i].right, `"${row[i].text}" before "${w.text}"`).toBeLessThanOrEqual(w.left));
    expect(row.at(-1)!.right).toBeLessThanOrEqual(W);
  });
  it('stand in three columns on a phone, over a picture taller than wide', async () => {
    const lab = (await loadLab('sorting'))!;
    expect([lab.aspectAt!(356), lab.aspectAt!(700)]).toEqual([3 / 5, 4 / 3]);
    expect(await names(356, 593)).toHaveLength(3);
  });
  it('are cut in the page\'s language', async () => {
    const [first] = await names(240, 400);
    expect(first.text).toMatch(/…$/);
    const english = (await names(4000, 3000))[0].text;
    setPage(new Say({ [english]: 'Zcela jiné a hodně dlouhé jméno' }));
    expect((await names(240, 400))[0].text).toMatch(/^Zcela.*…$/);
  });
});
