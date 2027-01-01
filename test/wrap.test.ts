import { describe, expect, it } from 'vitest';
import { wrapLines } from '../src/core/wrap';

const letters = (s: string) => s.length;

describe('text on a canvas', () => {
  it('breaks at spaces into lines that fit', () => {
    expect(wrapLines('the register, in turns, and the entry', 14, letters)).toEqual(['the register,', 'in turns, and', 'the entry']);
    expect(wrapLines('fits', 14, letters)).toEqual(['fits']);
    expect(wrapLines('', 14, letters)).toEqual(['']);
  });

  it('gives a word wider than the line a line of its own', () => {
    expect(wrapLines('a characteristically long word', 6, letters)).toEqual(['a', 'characteristically', 'long', 'word']);
  });

  it('keeps one line where nothing measures it', () => {
    expect(wrapLines('a b c', 1, () => NaN)).toEqual(['a b c']);
  });
});
