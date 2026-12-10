// The rabin-karp package against a naive scan that tries every shift, overlaps included.
import { describe, expect, it } from 'vitest';
import { run } from '../../../test/support/package';

const naive = (text: string, p: string) => Array.from({ length: Math.max(0, text.length - p.length + 1) }, (_, i) => i).filter((i) => text.startsWith(p, i));

describe('rabin-karp (algorithm.rhai)', () => {
  it('finds every match a naive scan finds', async () => {
    for (const [text, pattern] of [['abababcabababcababcababababc', 'ababc'], ['aaaaaa', 'aa'], ['the cat sat', 'dog'], ['abc', 'abc']]) {
      const r = await run('rabin-karp', { text, pattern, modulus: 101, radix: 256 });
      expect(r.matches).toEqual(naive(text, pattern));
      expect(r.count).toBe(naive(text, pattern).length);
    }
  });
});
