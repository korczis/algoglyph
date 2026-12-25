// The package as a reader's page runs it, on graphs whose distances can be said without a search:
// a ring and a square lattice.
import { describe, expect, it } from 'vitest';
import { run } from '../../../test/support/package';

const BETA = 24;

describe('direction-optimizing-bfs (algorithm.rhai)', () => {
  for (const alpha of [0, 14, 1000]) {
    it(`goes round a one-way ring one link at a time, alpha ${alpha}`, async () => {
      const n = 30;
      const r = await run('direction-optimizing-bfs', { links: Array.from({ length: n }, (_, v) => [(v + 1) % n]), source: 4, alpha, beta: BETA });
      expect(r.distance).toEqual(Array.from({ length: n }, (_, v) => (v - 4 + n) % n));
      expect([r.farthest, r.reachable]).toEqual([n - 1, n]);
    });

    it(`counts steps along and across on a lattice, alpha ${alpha}`, async () => {
      const [w, h] = [9, 7];
      const links = Array.from({ length: w * h }, (_, i) => {
        const [x, y] = [i % w, Math.floor(i / w)];
        return [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < w && b < h).map(([a, b]) => b * w + a);
      });
      const r = await run('direction-optimizing-bfs', { links, source: 3 * w + 4, alpha, beta: BETA });
      expect(r.distance).toEqual(links.map((_, i) => Math.abs((i % w) - 4) + Math.abs(Math.floor(i / w) - 3)));
    });
  }
});
