// A gallery thumbnail keeps only its last frame. A WebGL plate that painted the frames before it
// took up to 15 s a card, so the 3D section (#/3d) stood empty for most of a minute: every WebGL
// plate steps through an unseen frame without painting it, and paints the one that is kept.
import { describe, expect, it } from 'vitest';
import { CATALOGUE } from '../src/core/catalogue';
import { GROUNDS, palette as lookupPalette } from '../src/core/palette';
import { defaults, type Plate } from '../src/core/plate';
import { mulberry32 } from '../src/core/random';
import { loadPlate } from '../src/registry';
import { installBrowserStubs, p5Stub } from './support/p5-stub';

installBrowserStubs();

const WEBGL = CATALOGUE.entries.filter((e) => e.status === 'live' && e.mode === 'webgl').map((e) => e.id);

describe('a thumbnail frame nobody sees', () => {
  it('has WebGL plates to judge', () => expect(WEBGL.length).toBeGreaterThan(0));

  it.each(WEBGL)('%s paints only the frame that is kept', async (id) => {
    const plate = (await loadPlate(id)) as Plate;
    const params = defaults(plate);
    let unseen = true;
    let painted = 0;
    const p = new Proxy(p5Stub() as object, {
      get: (t, key) => (key === 'background' ? () => { painted++; } : Reflect.get(t, key)),
    });
    const sim = plate.create(p as never, {
      width: 400, height: 250, params, seed: 4242, rnd: mulberry32(4242), theme: 'dark',
      ...GROUNDS.dark, thumbnail: true, unseen: () => unseen,
      palette: () => lookupPalette(String(params.palette ?? 'ember')), stats() {}, chart() {},
    });
    sim.setup();
    for (let k = 0; k < 3; k++) sim.draw();
    expect(painted).toBe(0);
    unseen = false;
    sim.draw();
    expect(painted).toBe(1);
  });
});
