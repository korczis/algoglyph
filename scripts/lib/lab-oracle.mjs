// The judge of the labs' answers (algoglyph.lab.<id>, ADR 0038), written apart from the kernels:
// it imports nothing of algoglyph. A sorting lab's counts are held to what theory says of a named
// sort (an insertion sort shifts once per inversion, a selection sort compares every pair); a
// search lab's are held to a breadth-first and a recursive depth-first search written here.
// scripts/mcp-proof.mjs judges the native server and the page's worker with it.

const isWork = (r) => r.measures.comparisons + r.measures.writes + 2 * r.measures.swaps + r.measures.aux_writes;

/** Per key after the first, how many keys before it are greater: an insertion's shifts. */
const greaterBefore = (keys) => keys.map((k, i) => keys.slice(0, i).filter((x) => x > k).length);

/** What theory says of a sort's counts on these keys: entry -> [measure, expected]. */
const THEORY = {
  'insertion-sort': (keys, g) => [
    ['comparisons', g.reduce((s, x, i) => s + x + (x < i ? 1 : 0), 0)],
    ['writes', g.reduce((s, x) => s + x + (x ? 1 : 0), 0)]],
  'selection-sort': (keys) => [['comparisons', (keys.length * (keys.length - 1)) / 2]],
  'bubble-sort': (keys, g) => [['swaps', g.reduce((s, x) => s + x, 0)]],
  'shaker-sort': (keys, g) => [['swaps', g.reduce((s, x) => s + x, 0)]],
  'odd-even-sort': (keys, g) => [['swaps', g.reduce((s, x) => s + x, 0)]],
};

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** The envelope's own promises: a run per entry, and the finished ones ranked by work. */
function envelope(lab, out, bad) {
  if (out.lab !== lab) bad.push(`the answer is of the lab ${out.lab}`);
  const done = out.runs.filter((r) => r.status === 'finished').map((r) => [r.work, r.entry]);
  done.sort((a, b) => a[0] - b[0]);
  if (!same(out.ranking, done.map((d) => d[1]))) bad.push('the ranking is not the finished runs by work');
  for (const r of out.runs) if (r.counts_as_plate === Boolean(r.differs)) bad.push(`${r.entry}: counts_as_plate and differs disagree`);
}

function sorting(req, out) {
  const bad = [];
  envelope('sorting', out, bad);
  const g = greaterBefore(req.keys);
  if (!same(out.input.sorted, [...req.keys].sort((a, b) => a - b))) bad.push('the sorted keys are not the input in order');
  if (out.input.inversions !== g.reduce((s, x) => s + x, 0)) bad.push(`${out.input.inversions} inversions reported`);
  if (req.entries && !same(out.runs.map((r) => r.entry).sort(), [...req.entries].sort())) bad.push('the runs are not the entries asked for');
  for (const r of out.runs) {
    if (r.status !== 'finished' && r.status !== 'unsupported') bad.push(`${r.entry}: ${r.status}`);
    if (r.work !== isWork(r)) bad.push(`${r.entry}: work ${r.work} is not the sum of its counts`);
    for (const [what, want] of THEORY[r.entry]?.(req.keys, g) ?? []) {
      if (r.measures[what] !== want) bad.push(`${r.entry}: ${r.measures[what]} ${what}, theory says ${want}`);
    }
  }
  return bad;
}

const ORDER = [[1, 0], [0, 1], [-1, 0], [0, -1]];

function search(req, out) {
  const bad = [];
  envelope('graph-search', out, bad);
  const { width, height, walls } = req.grid;
  const wall = new Set(walls.map(String));
  const open = ([x, y]) => x >= 0 && y >= 0 && x < width && y < height && !wall.has(`${x},${y}`);
  const next = ([x, y]) => ORDER.map(([dx, dy]) => [x + dx, y + dy]).filter(open);
  // breadth first: every distance from the start
  const dist = new Map([[String(req.start), 0]]);
  for (const q = [req.start]; q.length;) {
    const c = q.shift();
    for (const n of next(c)) if (!dist.has(String(n))) { dist.set(String(n), dist.get(String(c)) + 1); q.push(n); }
  }
  // depth first, by recursion, in the order the lab states, until the goal is entered
  const entered = new Set();
  const walk = (c) => {
    entered.add(String(c));
    if (String(c) === String(req.goal)) return [c];
    for (const n of next(c)) if (!entered.has(String(n))) { const rest = walk(n); if (rest) return [c, ...rest]; }
    return null;
  };
  const deep = walk(req.start);
  const cells = width * height - wall.size;
  if (!same([out.input.cells, out.input.reachable], [cells, dist.size])) bad.push(`${out.input.cells} cells and ${out.input.reachable} reachable, not ${cells} and ${dist.size}`);
  const goal = dist.get(String(req.goal));
  const [b, d] = ['breadth-first-search', 'depth-first-search'].map((e) => out.runs.find((r) => r.entry === e));
  for (const r of [b, d]) {
    const p = r.measures.path;
    if (r.measures.found !== (goal !== undefined)) bad.push(`${r.entry}: found is ${r.measures.found}`);
    if (goal === undefined) { if (r.work !== dist.size || p.length) bad.push(`${r.entry}: no path, yet ${r.work} cells and ${p.length} on a path`); continue; }
    if (!same([p[0], p.at(-1)], [req.start, req.goal]) || p.length - 1 !== r.measures.path_length) bad.push(`${r.entry}: the path's ends or length are wrong`);
    if (p.some((c, i) => !open(c) || (i && !next(p[i - 1]).some((n) => same(n, c))))) bad.push(`${r.entry}: the path leaves the open cells`);
  }
  if (goal === undefined) return bad;
  if (b.measures.path_length !== goal) bad.push(`breadth-first-search: ${b.measures.path_length} moves, the shortest is ${goal}`);
  // it takes every nearer cell first, and none farther than the goal
  const within = (k) => [...dist.values()].filter((x) => x <= k).length;
  if (b.work <= within(goal - 1) || b.work > within(goal)) bad.push(`breadth-first-search: ${b.work} cells taken`);
  if (!same([d.work, d.measures.path], [entered.size, deep])) bad.push(`depth-first-search: ${d.work} cells entered, the recursive walk enters ${entered.size}`);
  return bad;
}

const wall = (gap) => Array.from({ length: 13 }, (_, y) => [10, y]).filter(([, y]) => y !== gap);
const grid = (gap) => ({ grid: { width: 21, height: 13, walls: wall(gap) }, start: [2, 6], goal: [18, 6] });
const KEYS = [22, 7, 41, 7, 63, 18, 35, 2, 50, 29, 11, 47, 5, 38, 26, 14];

/** Per lab tool: a valid request, the same with one thing changed, one it must refuse, and the judge. */
export const LAB_CASES = {
  algoglyph_lab_sorting: {
    valid: { keys: KEYS }, changed: { keys: [...KEYS].reverse() },
    invalid: { keys: Array(513).fill(1) }, refusal: ['limit_exceeded', 'too_many_keys'], judge: sorting,
  },
  'algoglyph_lab_graph-search': {
    valid: grid(2), changed: grid(12),
    invalid: { grid: { width: 43, height: 7, walls: [] }, start: [0, 0], goal: [1, 0] }, refusal: ['limit_exceeded', 'too_many_cells'], judge: search,
  },
};
