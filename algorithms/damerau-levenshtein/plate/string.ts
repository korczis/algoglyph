import { S, type StringKernel } from '../../../src/engines/string/trace';

// d[i][j] is the distance between the first i characters of a and the first j of b: the cheapest of
// deleting, inserting, keeping or replacing, as in the plain edit table, and of a swap. The swap
// joins a[i-1] with the last place of the same character in b, and b[j-1] with its last place in a;
// what lies between is deleted and inserted around it. The restricted variant allows a swap only
// where nothing lies between. The package's algorithm.rhai fills the same table in the same order.
export const kernel: StringKernel<'slips', { distance: number; plain: number; script: string[] }> = {
  input: 'slips',
  counters: { cell: 'Cells written', compare: 'Character comparisons', crossing: 'Swaps considered' },
  params: [{
    kind: 'select', key: 'variant', label: 'Edits between swapped letters', value: 'unrestricted', rebuild: true,
    options: [{ value: 'unrestricted', label: 'allowed (unrestricted)' }, { value: 'restricted', label: 'not allowed (restricted)' }],
  }, { kind: 'range', key: 'swaps', label: 'Letters swapped', min: 0, max: 4, step: 1, value: 2, rebuild: true }],
  // a generator, a row of the table per step
  *run(ops, { a, b }, params) {
    const free = params.variant !== 'restricted';
    const n = a.length; const m = b.length;
    ops.table('d', n + 1, m + 1, { label: 'Edit table', rowHead: ['', ...a], colHead: ['', ...b] });
    const d: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
    const from: ([number, number] | null)[][] = Array.from({ length: n + 1 }, () => new Array<[number, number] | null>(m + 1).fill(null));
    for (let i = 0; i <= n; i++) { d[i][0] = i; ops.tick('cell'); ops.put('d', i, 0, String(i)); }
    for (let j = 1; j <= m; j++) { d[0][j] = j; ops.tick('cell'); ops.put('d', 0, j, String(j)); }
    // the distance that knows no swap, kept beside the table as the measure of what swaps save
    let plain = d[0].slice();
    const above = new Array<number>(m + 1).fill(0);
    for (let i = 1; i <= n; i++) {
      let left = 0;
      const row = [i];
      for (let j = 1; j <= m; j++) {
        const same = ops.eq('compare', a[i - 1], b[j - 1]);
        let least = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (same ? 0 : 1));
        row.push(Math.min(plain[j] + 1, row[j - 1] + 1, plain[j - 1] + (same ? 0 : 1)));
        const k = above[j];
        if (k && left && (free || (k === i - 1 && left === j - 1))) {
          ops.tick('crossing');
          const swapped = d[k - 1][left - 1] + (i - k) + (j - left) - 1;
          if (swapped < least) { least = swapped; from[i][j] = [k - 1, left - 1]; }
        }
        d[i][j] = least;
        ops.tick('cell');
        ops.put('d', i, j, String(least));
        ops.heat('d', i * (m + 1) + j, Math.min(1, least / Math.max(1, n, m)) * 0.8);
        if (from[i][j]) ops.markCell('d', i, j, S.alt);
        if (same) { left = j; above[j] = i; }
      }
      plain = row;
      ops.note(`row ${i}: '${a[i - 1]}' against every prefix of the second string`);
      yield null;
    }
    const script: string[] = [];
    let i = n; let j = m; let swaps = 0;
    ops.markCell('d', i, j, S.done);
    while (i > 0 || j > 0) {
      const back = from[i][j];
      if (back) {
        script.push(`×${a.slice(back[0], i)}→${b.slice(back[1], j)}`);
        [i, j] = back;
        swaps++;
      } else if (i > 0 && j > 0 && d[i][j] === d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) {
        script.push(a[i - 1] === b[j - 1] ? `=${a[i - 1]}` : `~${a[i - 1]}→${b[j - 1]}`);
        i--; j--;
      } else if (i > 0 && d[i][j] === d[i - 1][j] + 1) { script.push(`-${a[i - 1]}`); i--; } else { script.push(`+${b[j - 1]}`); j--; }
      ops.markCell('d', i, j, S.done);
    }
    script.reverse();
    const STATE: Record<string, (typeof S)[keyof typeof S]> = { '=': S.none, '~': S.alt, '-': S.miss, '+': S.hit, '×': S.focus };
    ops.list('script', script.map((s) => ('~×'.includes(s[0]) ? s.slice(1) : s)), { label: 'Edit script', lines: 2 });
    script.forEach((s, k) => ops.mark('script', k, STATE[s[0]]));
    ops.note(`distance ${d[n][m]}, ${swaps} by a swap; without swaps it would be ${plain[m]}`);
    ops.stat('Distance', String(d[n][m]));
    ops.stat('Distance without swaps', String(plain[m]));
    ops.stat('Swaps in the script', String(swaps));
    return { distance: d[n][m], plain: plain[m], script };
  },
};
