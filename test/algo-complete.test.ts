// What an algorithm owes and the list that only shrinks (scripts/lib/algo-complete.mjs, rule
// project.algorithm-complete), on throwaway folders with a part missing at a time.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
// @ts-expect-error -- plain ESM shared with the node tooling
import { judge, measureLines, owedText, owes, OWED, PARTS, readOwed, shrink } from '../scripts/lib/algo-complete.mjs';

const put = (root: string, rel: string, text: string) => {
  mkdirSync(dirname(join(root, rel)), { recursive: true });
  writeFileSync(join(root, rel), text);
};
const LEAN = 'theorem holds : 1 = 1 := rfl\n';
const covered = { missed: [], unjudged: [], has_check: true };

/** A folder with every part but the docs, which a real package lends. */
function folder(lean = LEAN): string {
  const root = mkdtempSync(join(tmpdir(), 'complete-'));
  put(root, 'algorithms/a/tests/a.test.ts', '');
  put(root, 'algorithms/a/benches/a.bench.ts', '');
  put(root, 'algorithms/a/algorithm.rhai', '');
  put(root, 'algorithms/a/algorithm.lean', lean);
  put(root, 'algorithms/a/contract.json', '{}');
  return root;
}
const gaps = (root: string, c: unknown = covered) => owes(root, 'a', { a: c }) as Record<string, string>;

describe('what an algorithm owes', () => {
  it('is every part when it has no folder', () => {
    expect(Object.keys(owes(mkdtempSync(join(tmpdir(), 'complete-')), 'a', {})).sort()).toEqual([...PARTS].sort());
  });
  it('is only what is missing', () => {
    expect(gaps(folder())).toEqual({ docs: 'no i18n/' });
    const root = folder();
    put(root, 'public/capabilities.json', '{"capabilities":[]}');
    put(root, 'algorithms/a/README.md', '---\nid: a\n---\n\nWords.\n');
    put(root, 'algorithms/a/i18n/en.md', 'nothing the gate accepts');
    expect(gaps(root).docs).toMatch(/defect/);
  });
  it('is nothing about the docs of a package whose docs are whole', () => {
    expect(owes(process.cwd(), 'heapsort', { heapsort: covered })).toEqual({});
  });
  it('names the lines no request runs and the fields check does not judge', () => {
    const c = gaps(folder(), { ...covered, missed: [3, 9], unjudged: ['size'] });
    expect(c.lines).toContain('3, 9');
    expect(c.judged).toContain('size');
    expect(gaps(folder(), { ...covered, has_check: false }).judged).toContain('no fn check');
    expect(gaps(folder(), { error: 'does not compile' }).lines).toContain('does not compile');
    expect(owes(folder(), 'a', {}).lines).toContain('does not report it');
  });
  it('is the proof when it proves nothing or leaves a goal open', () => {
    expect(gaps(folder('def x := 1\n')).lean).toContain('no theorem');
    expect(gaps(folder('theorem t : 1 = 1 := by sorry\n')).lean).toContain('open goal');
    const root = folder();
    put(root, 'config/lean-open-goals.yaml', 'open:\n  - algorithm: a\n');
    expect(gaps(root).lean).toContain('open goal');
  });
});

describe('the list', () => {
  const list = (owed: object, exempt: object = {}) => ({ owed, exempt });
  const errors = (root: string, listed: unknown) => judge(root, ['a'], { a: covered }, listed).errors as string[];
  it('lets through what it names and refuses what it does not', () => {
    const v = judge(folder(), ['a'], { a: covered }, list({ a: ['docs'] }));
    expect(v).toMatchObject({ errors: [], live: 1, complete: 0, found: { a: ['docs'] }, count: { docs: 1, lean: 0 } });
    expect(errors(folder(), list({}))).toEqual(['a: docs: no i18n/']);
  });
  it('refuses an entry that is not owed, not a part or not an algorithm', () => {
    expect(errors(folder(), list({ a: ['docs', 'lean'] })).join()).toContain('no longer owes lean');
    expect(errors(folder(), list({ a: ['docs', 'luck'] })).join()).toContain('luck, which is not a part');
    expect(errors(folder(), list({ a: ['docs'], b: ['lean'] })).join()).toContain('b is not a live algorithm');
  });
  it('takes an exemption with a reason, only while it is needed', () => {
    const why = 'this one is a table of facts, which has no words to translate';
    expect(judge(folder(), ['a'], { a: covered }, list({}, { a: { docs: why } }))).toMatchObject({ errors: [], complete: 1 });
    expect(errors(folder(), list({}, { a: { docs: 'no' } })).join()).toContain('without a reason');
    expect(errors(folder(), list({ a: ['docs'] }, { a: { lean: why } })).join()).toContain('take its exemption out');
    expect(errors(folder(), list({ a: ['docs'] }, { a: { luck: why } })).join()).toContain('exempts luck');
  });
  it('is refused when there is none, seeded once, and then only shrinks', () => {
    const root = folder();
    expect(judge(root, ['a'], { a: covered }).errors[0]).toBe(`no ${OWED}`);
    expect(shrink(null, { a: ['docs'] })).toEqual(list({ a: ['docs'] }));
    expect(shrink(list({ a: ['docs', 'lean'], b: ['lean'] }), { a: ['docs', 'bench'] })).toEqual(list({ a: ['docs'] }));
  });
  it('is written as it is read', () => {
    const root = folder();
    const listed = list({ b: ['lean'], a: ['docs', 'bench'] }, { c: { lean: 'a "quoted" reason: long enough' } });
    put(root, OWED, owedText(listed));
    expect(readOwed(root)).toEqual(listed);
    expect(parse(owedText(list({})))).toEqual(list({}));
    put(root, OWED, '');
    expect(readOwed(root)).toEqual(list({}));
  });
});

it('the coverage tool that cannot report is an error, not a pass', () => {
  const root = mkdtempSync(join(tmpdir(), 'complete-'));
  expect(() => measureLines(root)).toThrow('did not report');
  rmSync(root, { recursive: true });
});
