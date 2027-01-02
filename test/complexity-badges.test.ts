// The gallery card's complexity badges (src/ui/complexity.ts) read the catalogue's prose.
import { describe, expect, it } from 'vitest';
import { ENTRIES } from '../src/core/catalogue';
import { complexityBadges } from '../src/ui/complexity';

const short = (text: string) => complexityBadges(text).map((b) => `${b.case}:${b.bound}`);

describe('complexity badges', () => {
  it('reads best, average and worst with the extra space', () => {
    expect(short('n log n best, n log n average, n² worst; extra space log n'))
      .toEqual(['best:n log n', 'average:n log n', 'worst:n²', 'space:log n']);
  });

  it('splits a bound shared by two cases', () => {
    expect(short('n best, n log n average and worst; extra space 1'))
      .toEqual(['best:n', 'average:n log n', 'worst:n log n', 'space:1']);
    expect(short('n best and average, n² worst')).toEqual(['best:n', 'average:n', 'worst:n²']);
  });

  it('reads every case and a worst case', () => {
    expect(short('n log n in every case; extra space n')).toEqual(['every:n log n', 'space:n']);
    expect(short('n²/2 compares worst case')).toEqual(['worst:n²/2 compares']);
    expect(short('n²/2 compares average')).toEqual(['average:n²/2 compares']);
    expect(short('n lg n compares on average, O(n²) in the worst case')).toEqual(['average:n lg n compares', 'worst:O(n²)']);
  });

  it('keeps a clause that names no case as one note, word for word', () => {
    expect(complexityBadges('O(V + E)')).toEqual([{ case: 'note', label: '', bound: 'O(V + E)' }]);
    expect(short('n on uniformly spread keys, n² worst; extra space n'))
      .toEqual(['note:n on uniformly spread keys, n² worst', 'space:n']);
    expect(complexityBadges('')).toEqual([]);
  });

  it('drops no word of any catalogued complexity line', () => {
    const words = (s: string) => s.replace(/[;,]/g, ' ').split(/\s+/).filter(Boolean);
    for (const e of ENTRIES.filter((x) => x.complexity)) {
      const shown = complexityBadges(e.complexity).flatMap((b) => [...words(b.bound), ...words(b.label)]);
      for (const w of words(e.complexity.replace('on average', 'average').replace('in the worst', 'worst')).filter((w) => !['and', 'in', 'every', 'case', 'extra'].includes(w))) {
        expect(shown, `${e.id}: "${e.complexity}"`).toContain(w === 'space' ? 'space' : w);
      }
    }
  });
});
