import { describe, expect, it } from 'vitest';
import { factCards, facts, pick, prose, spread } from '../src/core/facts';
import { CATALOGUE } from '../src/core/catalogue';

describe('landing-page facts', () => {
  const f = facts(CATALOGUE);

  it('counts the catalogue by an independent loop', () => {
    let live = 0;
    let planned = 0;
    for (const e of CATALOGUE.entries) {
      if (e.status === 'live') live++;
      else planned++;
    }
    expect(f.live).toBe(live);
    expect(f.planned).toBe(planned);
    expect(f.wings).toBe(CATALOGUE.roots.length);
  });

  it('builds one card per fact with the catalogue values', () => {
    const cards = factCards(f);
    expect(cards.map((c) => c.key)).toEqual(['live', 'callable', 'complete', 'planned', 'wings', 'labs']);
    expect(cards[0].value).toBe(f.live);
  });

  it('counts the callable plates as the page that lists them does, and says what the figure means', () => {
    const page = CATALOGUE.facets.find((x) => x.from === 'served-tools');
    const card = factCards(f).find((c) => c.key === 'callable');
    expect(page?.entries.length).toBeGreaterThan(0);
    expect(card).toMatchObject({ value: page?.entries.length, href: `#/${page?.id}` });
    expect(card?.detail).toBe(`of ${f.live} live: a served tool answers the plate's own computation`);
    expect(facts({ ...CATALOGUE, facets: [] }).callable).toBe(0);
  });

  it('counts the complete algorithms as the page that lists them does', () => {
    const page = CATALOGUE.facets.find((x) => x.from === 'complete');
    expect(page?.entries.length).toBeGreaterThan(0);
    expect(factCards(f).find((c) => c.key === 'complete')).toMatchObject({ value: page?.entries.length, href: `#/${page?.id}` });
    expect(facts({ ...CATALOGUE, facets: [] }).complete).toBe(0);
  });

  it('makes every card a link into what it counts', () => {
    const lab = CATALOGUE.labs[0]?.id ?? '';
    const cards = factCards(f, lab);
    for (const c of cards) expect(c.href, c.key).toMatch(/^#\//);
    expect(cards.find((c) => c.key === 'live')?.href).toBe('#/collection?status=live');
    expect(cards.find((c) => c.key === 'planned')?.href).toBe('#/collection?status=planned');
    if (lab) expect(cards.find((c) => c.key === 'labs')?.href).toBe(`#/lab/${lab}`);
  });

  it('joins words as prose', () => {
    expect(prose([])).toBe('');
    expect(prose(['a'])).toBe('a');
    expect(prose(['a', 'b'])).toBe('a and b');
    expect(prose(['a', 'b', 'c'])).toBe('a, b and c');
  });

  it('spreads picks evenly, ends included, without repeats', () => {
    const xs = Array.from({ length: 19 }, (_, i) => i);
    expect(spread(xs, 9)).toEqual([0, 2, 5, 7, 9, 11, 14, 16, 18]);
    expect(spread(xs.slice(0, 4), 9)).toEqual([0, 1, 2, 3]);
    expect(new Set(spread(xs, 9)).size).toBe(9);
  });

  it('picks every element for some draw and never runs off the end', () => {
    const xs = ['a', 'b', 'c'];
    expect(pick(xs, () => 0)).toBe('a');
    expect(pick(xs, () => 0.5)).toBe('b');
    expect(pick(xs, () => 0.999999)).toBe('c');
    expect(pick([], () => 0.5)).toBeUndefined();
  });
});
