// The view of the `queue-events` trace adapter (breadth-first-search): the grid with each cell's
// distance, the cells waiting in the queue and the ones taken. Discovered by src/contract/views.ts.
// Numbers and fixed words only; a request out of range is said, never drawn.
import type { GridInput, QueueFrame } from '../breadth-first-search.mjs';
import { VALIDATORS } from '../registry.mjs';
import { applied, num, OUT_OF_RANGE, searchCaption } from '../search-view';
import type { ContractView } from '../views';

export const ADAPTER = 'queue-events';

const FILL = {
  wall: 'fill-gray-700 dark:fill-gray-400', open: 'fill-gray-100 dark:fill-gray-800',
  waiting: 'fill-primary-200 dark:fill-primary-900', taken: 'fill-green-200 dark:fill-green-900',
};

export const view: ContractView = {
  svg(input, all, upto) {
    if (VALIDATORS['grid-with-open-ends'].check(input)) return OUT_OF_RANGE;
    const { grid: g, start, goal } = input as GridInput;
    const frames = applied<QueueFrame>(all, upto);
    const walls = new Set(g.walls.map(String)), far = new Map<string, number>(), taken = new Set<string>();
    for (const f of frames) { const c = `${f.x},${f.y}`; if (f.event === 'take') taken.add(c); else far.set(c, f.distance); }
    const S = Math.min(640 / g.width, 340 / g.height, 40), w = S * g.width, h = S * g.height;
    const cells = Array.from({ length: g.width * g.height }, (_, i) => {
      const x = i % g.width, y = Math.floor(i / g.width), c = `${x},${y}`;
      const state = walls.has(c) ? 'wall' : taken.has(c) ? 'taken' : far.has(c) ? 'waiting' : 'open';
      const end = c === String(start) ? ', the start' : c === String(goal) ? ', the goal' : '';
      const distance = far.has(c) ? `, distance ${num(far.get(c))}` : '';
      const ring = end ? ' stroke-orange-600 dark:stroke-orange-400' : ' stroke-gray-300 dark:stroke-gray-600';
      const text = far.has(c) && S >= 14 ? `<text class="fill-gray-900 dark:fill-white" font-size="${num(S * 0.42)}" text-anchor="middle" dominant-baseline="central" x="${num((x + 0.5) * S)}" y="${num((y + 0.5) * S)}">${num(far.get(c))}</text>` : '';
      return `<rect class="${FILL[state]}${ring}" stroke-width="${end ? '2.5' : '0.5'}" data-cell="${c}" data-state="${state}" x="${num(x * S + 1)}" y="${num(y * S + 1)}" width="${num(Math.max(1, S - 2))}" height="${num(Math.max(1, S - 2))}"><title>cell ${x}, ${y}: ${state}${distance}${end}</title></rect>${text}`;
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Breadth-first search on a grid of ${g.width} by ${g.height} cells: ${far.size} cells reached, ${taken.size} taken, ${far.size - taken.size} waiting; ${frames.length} of ${all.length} events shown" viewBox="0 0 ${num(w)} ${num(h)}" class="w-full h-auto" data-contract-svg data-contract-frames="${all.length}" data-contract-shown="${frames.length}">${cells.join('')}</svg>`;
  },
  caption: (all, at, mode) => searchCaption<QueueFrame>(all, at, mode, 'no cell is reached', (f) => (f.event === 'reach'
    ? `reach cell ${num(f.x)}, ${num(f.y)} at distance ${num(f.distance)} and put it last in the queue; ${num(f.queue)} waiting`
    : `take cell ${num(f.x)}, ${num(f.y)}, the first in the queue, at distance ${num(f.distance)}; ${num(f.queue)} left waiting`)),
};
