// How the contract panel types a request field (src/ide/input-field.ts): a list of numbers is
// comma separated; a list of records (a graph's edges) or a record round-trips as JSON; a text is itself.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fieldText, fieldValue, typedAsNumbers } from '../src/ide/input-field';

describe('a request field typed in the contract panel', () => {
  it('a list of numbers is comma separated, both ways', () => {
    expect(typedAsNumbers([2, 3, 5])).toBe(true);
    expect(fieldText([2, 3, 5], [2, 3, 5])).toBe('2, 3, 5');
    expect(fieldValue([2], '7, 11 ,13')).toEqual([7, 11, 13]);
    expect(fieldValue([2], '  ')).toEqual([]);
    expect(fieldValue([2], '1,,2')).toEqual([1, Number.NaN, 2]);
  });
  it('a list of records round-trips as JSON, never as numbers', () => {
    const edges = [{ from: 'A', to: 'B', cost: 1 }, { from: 'B', to: 'C', cost: 0.25 }];
    expect(typedAsNumbers(edges)).toBe(false);
    const text = fieldText(edges, edges);
    expect(text).not.toContain('[object Object]');
    expect(fieldValue(edges, text)).toEqual(edges);
    expect(typedAsNumbers([])).toBe(true);
    expect(typedAsNumbers([1, 'x'])).toBe(false);
  });
  it('a number, a name and a record keep their kinds', () => {
    expect(fieldValue(31, '7')).toBe(7);
    expect(fieldValue(31, '')).toBeNaN();
    expect(fieldText('A', 'A')).toBe('A');
    expect(fieldValue('A', 'A')).toBe('A');
    expect(fieldText({ a: 1 }, { a: 1 })).toBe('{"a":1}');
    expect(fieldValue({ a: 1 }, '{"a":2}')).toEqual({ a: 2 });
  });
  it('a text is taken as typed: bits are no number, and quotes, brackets and names of JSON stay', () => {
    for (const s of ['1010010001100101', '0101', '12e3', 'true', 'null', '"B"', '[1, 2]', '{}', '', ' a ']) expect(fieldValue('A', fieldText('A', s))).toBe(s);
  });
  it('every text of every reference case comes back from its field unchanged', () => {
    let texts = 0;
    for (const id of readdirSync('algorithms')) {
      const file = `algorithms/${id}/cases.json`;
      if (!existsSync(file)) continue;
      for (const c of JSON.parse(readFileSync(file, 'utf8')).cases as { id: string; input: Record<string, unknown> }[]) {
        for (const [name, v] of Object.entries(c.input)) if (typeof v === 'string') { texts++; expect(fieldValue(v, fieldText(v, v)), `${id} ${c.id} ${name}`).toBe(v); }
      }
    }
    expect(texts).toBeGreaterThan(0);
  });
});
