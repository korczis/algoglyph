// The JSON views' model (src/ui/json-model.ts) and its paths in a CodeMirror document
// (src/ui/json-paths.ts): formatting, JSON inside strings, paths, values at paths, search, the
// remembered global mode, and the cursor's path and a path's range, with negative cases.
import { json } from '@codemirror/lang-json';
import { EditorState } from '@codemirror/state';
import { describe, expect, it } from 'vitest';
import {
  children, countNodes, DEFAULT_MODE, embedded, EMBED, EMPTY, formatJson, formatPath, isBranch, MODE_EVENT, MODES, openingMode, parseJson, parseMode,
  prettyJson, sameValue, searchJson, segKey, setGlobalMode, STORE_KEY, storedMode, valueAt,
} from '../src/ui/json-model';
import { pathAt, rangeOfPath } from '../src/ui/json-paths';

const mcp = { jsonrpc: '2.0', id: 3, result: { content: [{ type: 'text', text: '{"gcd":21,"steps":[{"a":1071,"b":462}]}' }], isError: false } };

describe('prettyJson and formatJson', () => {
  it('keeps a short container on one line and breaks a long one', () => {
    expect(prettyJson({ a: 1, b: [1, 2] })).toBe('{"a":1,"b":[1,2]}');
    const long = { name: 'x'.repeat(40), list: Array.from({ length: 30 }, (_, i) => i) };
    const text = prettyJson(long);
    expect(text.split('\n')[0]).toBe('{');
    expect(text).toContain('\n  "name": "');
    expect(JSON.parse(text)).toEqual(long);
  });
  it('nests with two spaces and round-trips every value', () => {
    const v = { deep: { deeper: { list: Array.from({ length: 12 }, (_, i) => ({ id: i, label: `item ${i}` })) } }, empty: {}, none: [], n: null };
    const text = prettyJson(v, 40);
    expect(text).toMatch(/\n {4}"deeper": \{/);
    expect(JSON.parse(text)).toEqual(v);
  });
  it('writes empty containers, primitives and what JSON drops as JSON.stringify does', () => {
    expect(prettyJson([])).toBe('[]');
    expect(prettyJson({}, 0)).toBe('{}');
    expect(prettyJson([], 0)).toBe('[]');
    expect(prettyJson('s')).toBe('"s"');
    expect(prettyJson(undefined)).toBe('null');
    expect(prettyJson({ a: undefined, f: () => 1, b: 2 }, 0)).toBe('{\n  "b": 2\n}');
    expect(prettyJson([undefined, 1], 0)).toBe('[\n  null,\n  1\n]');
  });
  it('Compact is one line; Pretty and Tree write the pretty text', () => {
    const v = { a: Array.from({ length: 40 }, (_, i) => i) };
    expect(formatJson(v, 'compact')).toBe(JSON.stringify(v));
    expect(formatJson(v, 'pretty')).toContain('\n');
    expect(formatJson(v, 'tree')).toBe(formatJson(v, 'pretty'));
    expect(formatJson(undefined, 'compact')).toBe('null');
  });
});

describe('JSON inside a string', () => {
  it('parses a string that holds an object or an array', () => {
    expect(embedded('{"a":1}')).toEqual({ a: 1 });
    expect(embedded('  [1,2]')).toEqual([1, 2]);
  });
  it('refuses what is not a container held as JSON', () => {
    for (const v of ['1', '"x"', 'null', '{not json', '{', '', 'hello', 42, null, { a: 1 }, ['[1]']]) expect(embedded(v)).toBeUndefined();
  });
  it('is a branch with one child, the parsed value, behind the ⟨JSON⟩ step', () => {
    const text = mcp.result.content[0].text;
    expect(isBranch(text)).toBe(true);
    expect(children(text)).toEqual([[EMBED, { gcd: 21, steps: [{ a: 1071, b: 462 }] }]]);
  });
});

describe('paths', () => {
  it('formats a path as a reader copies it', () => {
    expect(formatPath([])).toBe('$');
    expect(formatPath(['result', 'content', 0, 'text', EMBED, 'gcd'])).toBe('$.result.content[0].text⟨JSON⟩.gcd');
    expect(formatPath(['odd key', '$ok', '_x', '1st'])).toBe('$["odd key"].$ok._x["1st"]');
    expect(formatPath(['quo"te'])).toBe('$["quo\\"te"]');
  });
  it('keys a path as one string, ⟨JSON⟩ included', () => {
    expect(segKey(['a', 0, EMBED])).toBe('["a",0,"⟨JSON⟩"]');
    expect(segKey([])).toBe('[]');
  });
  it('finds the value at a path, through a string that holds JSON', () => {
    expect(valueAt(mcp, ['result', 'content', 0, 'text', EMBED, 'steps', 0, 'b'])).toBe(462);
    expect(valueAt(mcp, [])).toBe(mcp);
    expect(valueAt({ a: null }, ['a'])).toBeNull();
  });
  it('gives undefined for a path that leads nowhere', () => {
    expect(valueAt(mcp, ['result', 'nope'])).toBeUndefined();
    expect(valueAt(mcp, ['id', 'deeper'])).toBeUndefined();
    expect(valueAt(mcp, ['jsonrpc', EMBED])).toBeUndefined();
    expect(valueAt([1, 2], [5])).toBeUndefined();
    expect(valueAt({}, ['toString'])).toBeUndefined();
    expect(valueAt(null, ['a'])).toBeUndefined();
  });
});

describe('the tree model', () => {
  it('lists children of arrays, objects and JSON strings, none of a primitive', () => {
    expect(children([5, 6])).toEqual([[0, 5], [1, 6]]);
    expect(children({ k: 1 })).toEqual([['k', 1]]);
    for (const v of [1, 'x', null, true]) expect(children(v)).toEqual([]);
  });
  it('opens only non-empty containers and JSON strings', () => {
    expect(isBranch({ a: 1 })).toBe(true);
    expect(isBranch([0])).toBe(true);
    for (const v of [{}, [], 'plain', 3, null, false]) expect(isBranch(v)).toBe(false);
  });
  it('counts every node, a string\'s JSON included', () => {
    expect(countNodes(1)).toBe(1);
    expect(countNodes({ a: [1, 2] })).toBe(4);
    expect(countNodes(mcp)).toBe(15);
  });
});

describe('searchJson', () => {
  it('finds keys and primitive values case-insensitively, inside JSON strings too', () => {
    const found = searchJson(mcp, 'GCD').map(formatPath);
    expect(found).toEqual(['$.result.content[0].text⟨JSON⟩.gcd']);
    expect(searchJson(mcp, '462').map(formatPath)).toEqual(['$.result.content[0].text⟨JSON⟩.steps[0].b']);
    expect(searchJson({ flag: false, v: null }, 'null').map(formatPath)).toEqual(['$.v']);
  });
  it('never matches the string that holds JSON itself, nor the root', () => {
    expect(searchJson(mcp, 'steps').map(formatPath)).toEqual(['$.result.content[0].text⟨JSON⟩.steps']);
    expect(searchJson('needle', 'needle')).toEqual([]);
  });
  it('finds nothing for a blank query and stops at the limit', () => {
    expect(searchJson(mcp, '')).toEqual([]);
    expect(searchJson(mcp, '   ')).toEqual([]);
    expect(searchJson(mcp, 'absent-word')).toEqual([]);
    const many = Array.from({ length: 50 }, (_, i) => `x${i}`);
    expect(searchJson(many, 'x', 7)).toHaveLength(7);
  });
});

describe('parsing and the global mode', () => {
  it('parses JSON, names a failure and calls a blank document empty', () => {
    expect(parseJson('{"a":1}')).toEqual({ ok: true, value: { a: 1 } });
    const bad = parseJson('{ not json');
    expect(bad.ok).toBe(false);
    expect(!bad.ok && bad.error).toMatch(/JSON|token|property/i);
    expect(parseJson('  \n')).toEqual({ ok: false, error: EMPTY });
  });
  it('reads a mode word, refusing any other', () => {
    for (const m of MODES) expect(parseMode(m)).toBe(m);
    for (const v of ['Pretty', 'raw', '', null, undefined, 2]) expect(parseMode(v)).toBeNull();
  });
  it('remembers the global mode and tells every view', () => {
    const kept = new Map<string, string>();
    const store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } };
    expect(storedMode(store)).toBe(DEFAULT_MODE);
    const target = new EventTarget();
    const told: unknown[] = [];
    target.addEventListener(MODE_EVENT, (e) => told.push((e as CustomEvent).detail));
    setGlobalMode('tree', store, target);
    expect(kept.get(STORE_KEY)).toBe('tree');
    expect(storedMode(store)).toBe('tree');
    expect(told).toEqual(['tree']);
  });
  it('falls back to the default when the store is missing, refuses or holds nonsense', () => {
    expect(storedMode(null)).toBe(DEFAULT_MODE);
    expect(storedMode({ getItem: () => 'sideways' })).toBe(DEFAULT_MODE);
    expect(storedMode({ getItem: () => { throw new Error('denied'); } })).toBe(DEFAULT_MODE);
    const target = new EventTarget();
    let told = 0;
    target.addEventListener(MODE_EVENT, () => told++);
    setGlobalMode('compact', { setItem: () => { throw new Error('quota'); } }, target);
    setGlobalMode('pretty', null, target);
    expect(told).toBe(2);
  });
});

describe('an editable view', () => {
  it('knows a document laid out anew from a changed one', () => {
    const v = { a: [1, 2], b: 'x' };
    expect(sameValue(formatJson(v, 'compact'), JSON.stringify(v, null, 4))).toBe(true);
    expect(sameValue('{"a":1}', '{"a":2}')).toBe(false);
    // on the way to JSON and back: each step is a change
    expect(sameValue('{"a":1}', '{"a":')).toBe(false);
    expect(sameValue('{"a":', '{"a":1}')).toBe(false);
    expect(sameValue('{', '{ ')).toBe(false);
  });
  it('opens as a text where the tree would hide what is written', () => {
    expect(openingMode('{"a": ', false, 'tree')).toBe('pretty');
    expect(openingMode('', false, 'tree')).toBe('pretty');
    expect(openingMode('{"a": 1}', true, 'tree')).toBe('pretty');
    expect(openingMode('{"a": 1}', false, 'tree')).toBeUndefined();
    expect(openingMode('{"a": ', true, 'compact')).toBeUndefined();
    expect(openingMode('{"a": ', false)).toBeUndefined();
  });
});

describe('paths in a CodeMirror document', () => {
  const doc = (text: string) => EditorState.create({ doc: text, extensions: [json()] });
  const text = prettyJson(mcp, 30);
  const st = doc(text);

  it('gives the path of the value under the cursor', () => {
    expect(formatPath(pathAt(st, text.indexOf('"2.0"') + 1))).toBe('$.jsonrpc');
    expect(formatPath(pathAt(st, text.indexOf('"{\\"gcd') + 2))).toBe('$.result.content[0].text');
    expect(formatPath(pathAt(st, text.indexOf('false')))).toBe('$.result.isError');
    expect(pathAt(st, 0)).toEqual([]);
    const arr = doc('[10, [20, 30], {"k": "v"}]');
    expect(pathAt(arr, '[10, [20, '.length + 1)).toEqual([1, 1]);
    expect(pathAt(arr, '[10, [20, 30], {"k": "'.length + 1)).toEqual([2, 'k']);
  });
  it('finds the range of the value at a path', () => {
    const r = rangeOfPath(st, ['result', 'isError'])!;
    expect(st.sliceDoc(r.from, r.to)).toBe('false');
    const c = rangeOfPath(st, ['result', 'content', 0, 'type'])!;
    expect(st.sliceDoc(c.from, c.to)).toBe('"text"');
    const whole = rangeOfPath(st, [])!;
    expect(whole).toEqual({ from: 0, to: text.length });
  });
  it('stops at a string holding JSON, and at the parent of a step that is not there', () => {
    const e = rangeOfPath(st, ['result', 'content', 0, 'text', EMBED, 'gcd'])!;
    expect(JSON.parse(st.sliceDoc(e.from, e.to))).toBe(mcp.result.content[0].text);
    const m = rangeOfPath(st, ['result', 'missing'])!;
    expect(JSON.parse(st.sliceDoc(m.from, m.to))).toEqual(mcp.result);
    const arr = doc('[1, 2]');
    expect(arr.sliceDoc(...Object.values(rangeOfPath(arr, [9])!) as [number, number])).toBe('[1, 2]');
    expect(rangeOfPath(doc(''), ['a'])).toBeNull();
  });
});
