import type { ArrayOps } from '../../engines/array/trace';

// Closed intervals throughout. The unclassified strip [i, gt] shrinks on every comparison
// with a key. Returning the whole equal band lets a single pass settle every tied rank.
export function split(a: ArrayOps, lo: number, hi: number, pivot: number, phase: string) {
  a.range(lo, hi);
  a.phase(phase);
  a.round();
  let lt = lo;
  let gt = hi;
  let i = lo;
  while (i <= gt) {
    const x = a.get(i);
    if (a.less(x, pivot)) {
      if (i !== lt) a.swap(i, lt);
      i++;
      lt++;
    } else if (a.less(pivot, x)) {
      if (i !== gt) a.swap(i, gt);
      gt--;
    } else {
      i++;
    }
  }
  return { lt, gt };
}

// Move one median per group to the front, then *select* the middle rank of those medians.
// Repeated grouping alone would compute a different pivot.
export function deterministic(a: ArrayOps, lo: number, hi: number, k: number): void {
  while (lo < hi) {
    a.phase('Collect medians');
    let end = lo;
    for (let start = lo; start <= hi; start += 5) {
      const last = Math.min(start + 4, hi);
      a.range(start, last);
      for (let i = start + 1; i <= last; i++) {
        for (let j = i; j > start && a.lessAt(j, j - 1); j--) a.swap(j, j - 1);
      }
      const mid = Math.floor((start + last) / 2);
      if (mid !== end) a.swap(mid, end);
      end++;
    }
    const rank = Math.floor((lo + end - 1) / 2);
    deterministic(a, lo, end - 1, rank);
    const { lt, gt } = split(a, lo, hi, a.get(rank), 'Median of medians');
    if (k < lt) hi = lt - 1;
    else if (k > gt) lo = gt + 1;
    else return;
  }
}
