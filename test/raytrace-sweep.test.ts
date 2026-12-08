// The progressive sweep of the ray tracers (src/plates/_shared/raytrace/film.ts): a frame that
// renders pixels never also closes a pass, so the close (a repaint of the whole film) never lands
// on top of a full budget of work.
import { describe, expect, it } from 'vitest';
import { Film, Sweep } from '../src/plates/_shared/raytrace/film';

describe('Sweep', () => {
  it('closes each pass in a frame that renders no pixel, and renders every pixel of every pass', () => {
    const film = new Film(6, 4);
    const sweep = new Sweep();
    let work = 0;
    const frames: { pixels: number; closed: number }[] = [];
    let pixels = 0;
    let closed = 0;
    const seen = new Map<string, number>();
    for (let f = 0; f < 200 && film.pass < 3; f++) {
      pixels = 0;
      closed = 0;
      const changed = sweep.run(film, 3, 7, () => work, (x, y) => {
        work++;
        pixels++;
        seen.set(`${x},${y}`, (seen.get(`${x},${y}`) ?? 0) + 1);
      }, () => {}, () => { closed++; });
      expect(changed).toBe(true);
      frames.push({ pixels, closed });
    }
    expect(film.pass).toBe(3);
    expect(frames.filter((fr) => fr.closed)).toHaveLength(3);
    expect(frames.every((fr) => !(fr.closed && fr.pixels))).toBe(true);
    expect(frames.every((fr) => fr.pixels <= 7)).toBe(true);
    expect([...seen.values()].every((n) => n === 3)).toBe(true);
    expect(seen.size).toBe(24);
    // a finished film renders nothing more
    expect(sweep.run(film, 3, 7, () => work, () => { throw new Error('no pixel'); }, () => {}, () => {})).toBe(false);
  });
});
