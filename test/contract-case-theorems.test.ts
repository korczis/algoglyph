// The case-theorem statements (scripts/lib/contract.mjs): a reference case's values become Lean
// terms in the declared template, a list as a list literal item by item, so a package whose input
// is a list of intervals states its cases to Lean as well as one whose input is two numbers.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error -- plain ESM shared with the node tooling
import { caseLemma, casesProvedBy, caseTheoremsSource, fill, leanTerm } from '../scripts/lib/contract.mjs';

describe('case theorem statements', () => {
  it('renders a scalar as its text and a list as a Lean list literal, nested', () => {
    expect(leanTerm(7)).toBe('7');
    expect(leanTerm(-3)).toBe('-3');
    expect(leanTerm(false)).toBe('false');
    expect(leanTerm([])).toBe('[]');
    expect(leanTerm([[0, 4], [-3, 2]])).toBe('[[0, 4], [-3, 2]]');
    expect(leanTerm([true, false])).toBe('[true, false]');
  });

  it('fills a template from the input, then from the expectation', () => {
    const c = { input: { lo: -5, hi: 5, intervals: [[-10, 10]] }, expect: { answers: [true], reach: 10 } };
    expect(fill('answers ({lo}) ({hi}) (pairs {intervals}) = {answers} ∧ r = ({reach})', c))
      .toBe('answers (-5) (5) (pairs [[-10, 10]]) = [true] ∧ r = (10)');
    expect(fill('euclid {a} {b} = {gcd}', { input: { a: 1071, b: 462 }, expect: { gcd: 21 } })).toBe('euclid 1071 462 = 21');
  });

  it('reads a nested field, and refuses a field the case does not state', () => {
    expect(fill('f {grid.width} = {found}', { id: 'a', input: { grid: { width: 3 } }, expect: { found: false } })).toBe('f 3 = false');
    expect(() => fill('search {keys} = {index}', { id: 'any-duplicate', input: { keys: [1] }, expect: { found: true } }))
      .toThrow('case any-duplicate states no index');
  });

  it('quotes a text once, whether or not the template quotes it', () => {
    const c = { id: 'a', input: { text: 'uzel-č', names: ['A', 'B'] }, expect: {} };
    expect(fill('f "{text}" = {names}', c)).toBe('f "uzel-č" = ["A", "B"]');
    expect(fill('f {text}', c)).toBe('f "uzel-č"');
  });

  it('writes records as tuples of the named fields, and refuses a record without one', () => {
    const c = { id: 'a', input: { edges: [{ from: 'S', to: 'B', cost: 0.25 }] }, expect: {} };
    expect(fill('g {edges[from,to,cost]}', c)).toBe('g [("S", "B", 0.25)]');
    expect(() => fill('g {edges[from,weight]}', c)).toThrow('case a states no edges.weight');
    expect(() => fill('g {edges}', c)).toThrow('no Lean term for');
  });

  it('writes a value a case may leave out as some or none', () => {
    expect(fill('r {cost?}', { id: 'a', input: {}, expect: { cost: 12 } })).toBe('r (some 12)');
    expect(fill('r {cost?}', { id: 'a', input: {}, expect: {} })).toBe('r none');
  });

  it('writes one theorem per case into the derived file', () => {
    const ct = { namespace: 'Algoglyph.IntervalCover', title: 'T', statement: 'answers ({lo}) ({hi}) (pairs {intervals}) = {answers}', proof: 'by decide' };
    const text = caseTheoremsSource('interval-cover', ct, [
      { id: 'touching', input: { lo: 0, hi: 10, intervals: [[5, 10], [0, 5]] }, expect: { answers: [false, true] } },
      { id: 'nothing-yet', input: { lo: 3, hi: 4, intervals: [] }, expect: { answers: [] } },
    ]);
    expect(text).toContain('theorem case_touching : answers (0) (10) (pairs [[5, 10], [0, 5]]) = [false, true] := by decide');
    expect(text).toContain('theorem case_nothing_yet : answers (3) (4) (pairs []) = [] := by decide');
    expect(text).toContain('\nEach reference case is stated to Lean and decided by computation, which the kernel checks for\nthat one input.\n');
  });

  it('says what proves the cases: the kernel alone, or a theorem of the model first', () => {
    for (const proof of ['by decide', 'by decide +kernel', 'by unfold Answers Fits; decide +kernel']) expect(caseLemma(proof), proof).toBeNull();
    for (const [proof, lemma] of [
      ['accepts_sound (24 * 10 ^ 13) 70 (by decide +kernel)', 'accepts_sound'], ['acceptsIn_sound {path?} (by decide +kernel)', 'acceptsIn_sound'],
      ['by rw [euclid_eq_gcd]; decide', 'euclid_eq_gcd'], ['by apply shellsortKnuth_eq_of <;> decide +kernel', 'shellsortKnuth_eq_of'],
    ]) {
      expect(caseLemma(proof), proof).toBe(lemma);
      expect(casesProvedBy(proof).join(' ')).toBe(`Each reference case is stated to Lean. \`${lemma}\` of algorithm.lean reduces it to a condition that is decided by computation, which the kernel checks for that one input.`);
    }
    expect(casesProvedBy('by exact sound')).toEqual(['Each reference case is stated to Lean and proved by `by exact sound`.']);
  });

  it('names, in every package, a theorem that its own proof file holds', () => {
    let named = 0;
    for (const id of readdirSync('algorithms')) {
      const file = `algorithms/${id}/cases.lean`;
      if (!existsSync(file)) continue;
      const lemma = /^Each reference case is stated to Lean\. `(.+)` of algorithm\.lean/m.exec(readFileSync(file, 'utf8'))?.[1];
      if (!lemma) continue;
      named++;
      expect(readFileSync(`algorithms/${id}/algorithm.lean`, 'utf8'), `${id}: ${lemma}`).toMatch(new RegExp(`^\\s*(?:protected )?(?:theorem|lemma) ${lemma}\\b`, 'm'));
    }
    expect(named).toBeGreaterThan(0);
  });
});
