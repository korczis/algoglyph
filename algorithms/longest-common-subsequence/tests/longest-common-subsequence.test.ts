// The LCS package against brute force: the longest subsequence of a that is one of b.
import { describe, expect, it } from 'vitest';
import { run } from '../../../test/support/package';

const isSub = (s: string, t: string) => { let i = 0; for (const c of t) if (c === s[i]) i++; return i === s.length; };
const brute = (a: string, b: string) => {
  let best = 0;
  for (let m = 0; m < 1 << a.length; m++) {
    const s = [...a].filter((_, i) => m & (1 << i)).join('');
    if (s.length > best && isSub(s, b)) best = s.length;
  }
  return best;
};

describe('longest-common-subsequence (algorithm.rhai)', () => {
  it('has the length brute force finds, and returns a common subsequence of it', async () => {
    for (const [a, b] of [['ABCBDAB', 'BDCABA'], ['AGGTAB', 'GXTXAYB'], ['abc', 'def'], ['banana', 'atana']]) {
      const r = await run('longest-common-subsequence', { a, b });
      expect(r.length).toBe(brute(a, b));
      expect((r.lcs as string).length).toBe(r.length);
      expect(isSub(r.lcs as string, a) && isSub(r.lcs as string, b)).toBe(true);
    }
  });
});
