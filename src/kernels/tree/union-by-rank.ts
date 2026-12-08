import type { TreeKernel } from '../../engines/tree/trace';
import { find, unionFindParams } from './_union-find';

// Every root keeps a rank in a[n + i], an upper bound on its tree's height. A union hangs the
// lower-rank root under the higher one, and only a tie raises the surviving root's rank by one,
// so a root of rank r holds at least 2^r sites and no find climbs more than lg n links.
export const kernel: TreeKernel = {
  input: 'pairs',
  structure: 'union-find',
  view: 'parent',
  params: [
    ...unionFindParams(),
    {
      kind: 'select', key: 'compress', label: 'Find', value: '0', rebuild: true,
      options: [
        { value: '0', label: 'Plain (rank = height)' },
        { value: '1', label: 'With path compression' },
      ],
      hint: 'Compression flattens paths; a rank then only bounds the height from above.',
    },
  ],
  run(t) {
    const n = t.w.sites;
    const compress = (t.w.opts.compress ?? 0) === 1;
    t.size(n);
    for (let i = 0; i < n; i++) { t.set(i, i); t.set(n + i, 0); }
    for (const [p, q] of t.w.pairs) {
      t.begin('union', `union ${p} ${q}`);
      const i = find(t, p, compress);
      const j = find(t, q, compress);
      if (i === j) { t.found(`${p}-${q}`, true); continue; }
      t.found(`${p}-${q}`, false);
      const ri = t.get(n + i);
      const rj = t.get(n + j);
      if (ri < rj) t.set(i, j);
      else if (ri > rj) t.set(j, i);
      else { t.set(j, i); t.set(n + i, ri + 1); }
    }
  },
};
