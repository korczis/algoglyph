// The reference cases and their oracle verdicts (src/contract/cases-view.ts), for every contracted
// package alike: binary-search and dijkstra through the same code, on the real lab module, and a
// planted wrong case whose expectation the oracle refuses.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { caseLine, judgeCases, summarise, summaryLine } from '../src/contract/cases-view';
import type { CasesFile } from '../src/contract/load';
import { evaluate, type Contract } from '../src/contract/run';
// @ts-expect-error -- plain ESM shared with the node tooling
import { contractedIds } from '../scripts/lib/contract.mjs';
import { testClient } from './support/lab';

const ROOT = resolve(__dirname, '..');
const read = (p: string) => readFileSync(resolve(ROOT, p), 'utf8');
const lab = testClient();
// dijkstra's package lands on its own branch; its cases run here as soon as it is in the tree
const hasDijkstra = (contractedIds(ROOT) as string[]).includes('dijkstra');
const load = (id: string) => ({
  contract: JSON.parse(read(`algorithms/${id}/contract.json`)) as Contract,
  file: JSON.parse(read(`algorithms/${id}/cases.json`)) as CasesFile,
  source: read(`algorithms/${id}/algorithm.rhai`),
});

describe('every contracted package: its cases are certified and its run matches them', () => {
  const ids = contractedIds(ROOT) as string[];
  it('covers every contracted package through one code path', () => expect(ids).toEqual(expect.arrayContaining(['binary-search', 'euclid-gcd', 'quicksort', 'bayes-update'])));
  for (const id of ids) {
    it(id, async () => {
      const { contract, file, source } = load(id);
      const verdicts = await judgeCases(contract, file, (input) => evaluate(lab, contract, source, input));
      expect(verdicts.map((v) => v.id)).toEqual(file.cases.map((c) => c.id));
      for (const v of verdicts) expect(v, v.id).toMatchObject({ certified: null, run: null });
      const s = summarise(verdicts);
      expect(s).toEqual({ ok: true, held: file.cases.length, total: file.cases.length, refused: 0 });
      expect(summaryLine(s)).toBe(`${file.cases.length} of ${file.cases.length} reference cases hold`);
      expect(caseLine(verdicts[0])).toMatchObject({ state: 'ok', certified: 'ok' });
      expect(caseLine(verdicts[0]).text).toMatch(/case certified by the oracle; the run matches/);
    });
  }
});

describe('a planted wrong case is refused as written, and the run disagrees with it', () => {
  const plant = (id: string, edit: (c: CasesFile['cases'][number]) => void) => {
    const { contract, file, source } = load(id);
    const doctored = structuredClone(file);
    edit(doctored.cases[0]);
    return judgeCases(contract, doctored, (input) => evaluate(lab, contract, source, input));
  };
  it.skipIf(!hasDijkstra)('dijkstra: a cost the certificate contradicts', async () => {
    const [v] = await plant('dijkstra', (c) => { c.expect.cost = (c.expect.cost as number) + 1; });
    expect(v.certified).toMatch(/lower bound|sums to/);
    expect(v.run).toMatch(/cost/);
    const line = caseLine(v);
    expect(line).toMatchObject({ state: 'fail', certified: 'refused' });
    expect(line.text).toMatch(/^FAIL reference-graph: case refused by the oracle: .*; the run: cost/);
  });
  it('binary-search: a hit a linear scan contradicts', async () => {
    const { file } = load('binary-search');
    const i = file.cases.findIndex((c) => c.expect.found === true);
    const verdicts = await plant('binary-search', () => undefined);
    expect(verdicts[i].certified).toBeNull();
    const { contract, source } = load('binary-search');
    const doctored = structuredClone(file);
    doctored.cases[i].expect.found = false;
    const v = (await judgeCases(contract, doctored, (input) => evaluate(lab, contract, source, input)))[i];
    expect(v.certified).toMatch(/linear scan/);
    const s = summarise([v]);
    expect(s).toEqual({ ok: false, held: 0, total: 1, refused: 1 });
    expect(summaryLine(s)).toMatch(/the oracle refuses 1 as written/);
  });
  it.skipIf(!hasDijkstra)('a run that is refused before it starts is shown with its reason', async () => {
    const { contract, file } = load('dijkstra');
    const v = (await judgeCases(contract, file, (input) => evaluate(lab, contract, 'fn run(', input)))[0];
    expect(v.certified).toBeNull();
    expect(v.run).toMatch(/\w/);
    expect(caseLine(v).text).toMatch(/case certified by the oracle; the run: /);
  });
  it.skipIf(!hasDijkstra)('a run that breaks a property names it', async () => {
    const { contract, file, source } = load('dijkstra');
    const broken = source.replace('let improved = type_of(before) == "()" || via < before;', 'let improved = type_of(before) == "()" || via <= before;');
    const tie = file.cases.find((c) => c.id === 'ties-settle-in-push-order')!;
    const v = (await judgeCases(contract, { ...file, cases: [{ ...tie, expect: { ...tie.expect, path: ['S', 'B', 'T'], pushed: undefined } }] }, (input) => evaluate(lab, contract, broken, input)))[0];
    expect(v.run).toMatch(/counters-match-strategy/);
  });
});
