// BFS's package against a breadth-first search written here on the same grid: the same distance
// to every cell it measures, and a path of that length from start to goal.
import { describe, expect, it } from 'vitest';
import { run } from '../../../test/support/package';

function distances(w: number, h: number, walls: number[][], [sx, sy]: number[]): number[][] {
  const wall = new Set(walls.map(([x, y]) => y * w + x));
  const d = Array.from({ length: h }, () => new Array<number>(w).fill(-1));
  d[sy][sx] = 0;
  const q = [[sx, sy]];
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx; const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || wall.has(ny * w + nx) || d[ny][nx] >= 0) continue;
      d[ny][nx] = d[y][x] + 1;
      q.push([nx, ny]);
    }
  }
  return d;
}

describe('breadth-first-search (algorithm.rhai)', () => {
  it('measures each cell as a second search does, and its path is that long', async () => {
    const grid = { width: 21, height: 13, walls: Array.from({ length: 13 }, (_, y) => [10, y]).filter(([, y]) => y !== 2) };
    const r = await run('breadth-first-search', { grid, start: [2, 6], goal: [18, 6] });
    const d = distances(21, 13, grid.walls, [2, 6]);
    // it stops at the goal: every cell it measured has the second search's distance, and every
    // cell nearer than the goal was measured
    const got = r.distances as number[][];
    expect(r.cost).toBe(d[6][18]);
    for (let y = 0; y < 13; y++) for (let x = 0; x < 21; x++) {
      if (got[y][x] >= 0 || (d[y][x] >= 0 && d[y][x] < d[6][18])) expect(got[y][x], `${x},${y}`).toBe(d[y][x]);
    }
    expect((r.path as number[][]).length).toBe(d[6][18] + 1);
  });
});
