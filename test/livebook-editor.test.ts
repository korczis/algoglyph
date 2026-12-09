// The Rhai grammar of the cell editor, line by line, without a browser.
import { StringStream } from '@codemirror/language';
import { describe, expect, it } from 'vitest';
import { rhaiToken } from '../src/livebook/editor';

function tokens(lines: string[]): [string, string | null][] {
  const st = { comment: false, str: null as '"' | '`' | null };
  const out: [string, string | null][] = [];
  for (const line of lines) {
    const s = new StringStream(line, 4, 2);
    while (!s.eol()) {
      s.start = s.pos;
      const t = rhaiToken(s, st);
      if (s.current().trim()) out.push([s.current(), t]);
    }
  }
  return out;
}

describe('the Rhai grammar', () => {
  it('names keywords, calls, properties, numbers, strings, atoms and operators', () => {
    expect(tokens(['let d = search.dijkstra; #{ cost: d.cost, ok: true, f: 1.5e3 } // done'])).toEqual([
      ['let', 'keyword'], ['d', 'variableName'], ['=', 'operator'], ['search', 'variableName'], ['.', 'punctuation'],
      ['dijkstra', 'variableName'], [';', 'punctuation'], ['#{', 'bracket'], ['cost', 'propertyName'], [':', 'punctuation'],
      ['d', 'variableName'], ['.', 'punctuation'], ['cost', 'variableName'], [',', 'punctuation'], ['ok', 'propertyName'],
      [':', 'punctuation'], ['true', 'atom'], [',', 'punctuation'], ['f', 'propertyName'], [':', 'punctuation'],
      ['1.5e3', 'number'], ['}', 'bracket'], ['// done', 'comment'],
    ]);
    expect(tokens(['fn walks(p) { p.len() }'])).toContainEqual(['walks', 'variableName.function']);
    expect(tokens(["let c = 'x'; let h = 0xff;"])).toEqual(expect.arrayContaining([["'x'", 'string'], ['0xff', 'number']]));
  });

  it('carries a block comment and a string across lines, escapes included', () => {
    expect(tokens(['/* one', 'two */ x'])).toEqual([['/* one', 'comment'], ['two */', 'comment'], ['x', 'variableName']]);
    expect(tokens(['"a \\" b', 'c" y'])).toEqual([['"a \\" b', 'string'], ['c"', 'string'], ['y', 'variableName']]);
    expect(tokens(['`multi', 'line`'])).toEqual([['`multi', 'string'], ['line`', 'string']]);
  });
});
