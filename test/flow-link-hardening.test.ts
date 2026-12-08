// What the review of FlowLink v2 found (docs/rfc/0002-flowlink-v2.md §8): the whole query is
// bounded, not only each part; nothing a link says is dropped or changed without the reader
// being told; a version 1 link takes explicit overrides like a version 2 link; and a payload has
// exactly one token.
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { b64url, encodeGraph, LIMITS, parseGraph, serialiseGraph, type GraphDoc } from '../src/flow/graph';
import { decodeLink, encodeLink, QUERY_LIMIT } from '../src/flow/link';
import { REGISTRY } from '../src/flow/nodes';
import { PRESETS } from '../src/flow/presets';

const preset = (id: string): GraphDoc => PRESETS.find((p) => p.id === id)!.build(REGISTRY);
const sorting = () => encodeLink(preset('sorting'), REGISTRY, { codecs: ['j'] } as never).query.replace(/&h=[0-9a-f]+/, '');
const param = (query: string, node: string, key: string) => {
  const r = decodeLink(query, REGISTRY);
  if (!r.ok) throw new Error(`${r.code}: ${r.errors.join('; ')}`);
  return r.doc.nodes.find((n) => n.id === node)?.params[key];
};

/**
 * The decoder's only reader of a query is URLSearchParams. This stands in for it and counts: how
 * many were built, and how many entries were handed out by iteration. Boundedness is judged by
 * these counts, never by a clock (test/suite-contract.test.ts).
 */
function counted<T>(run: () => T): { result: T; built: number; stepped: number; lookups: number } {
  const Real = globalThis.URLSearchParams;
  const n = { built: 0, stepped: 0, lookups: 0 };
  class Counting extends Real {
    constructor(init?: string) { super(init); n.built++; }
    override get(k: string) { n.lookups++; return super.get(k); }
    override getAll(k: string) { n.lookups++; return super.getAll(k); }
    override* [Symbol.iterator](): URLSearchParamsIterator<[string, string]> {
      for (const e of super[Symbol.iterator]()) { n.stepped++; yield e; }
    }
  }
  vi.stubGlobal('URLSearchParams', Counting);
  try {
    return { result: run(), ...n };
  } finally {
    vi.unstubAllGlobals();
  }
}

describe('the whole query is bounded before anything is parsed', () => {
  const junk = (n: number) => Array.from({ length: n }, (_, i) => `k${i}=1`).join('&');

  it('a query past the limit is refused by size before it is parsed: no query object is built', () => {
    for (const n of [40_000, 120_000, 400_000]) {
      const q = `${sorting()}&${junk(n)}`;
      expect(q.length).toBeGreaterThan(QUERY_LIMIT);
      const c = counted(() => decodeLink(q, REGISTRY));
      expect(c.result).toMatchObject({ ok: false, code: 'size' });
      if (!c.result.ok) expect(c.result.errors[0]).toBe(`the link is ${q.length} characters; a link is at most ${QUERY_LIMIT}`);
      expect([c.built, c.stepped, c.lookups], `${n} keys`).toEqual([0, 0, 0]);
    }
  });

  it('the same holds for a version 1 link', () => {
    const c = counted(() => decodeLink(`g=${encodeGraph(preset('sorting'))}&${junk(120_000)}`, REGISTRY));
    expect(c.result).toMatchObject({ ok: false, code: 'size' });
    expect(c.built).toBe(0);
  });

  it('the limit is derived from the part limit: three parts at their cap fit, with room for overrides', () => {
    const partChars = Math.ceil((LIMITS.bytes * 4) / 3);
    expect(QUERY_LIMIT).toBeGreaterThan(3 * partChars);
    expect(QUERY_LIMIT).toBeLessThan(4 * partChars);
  });

  it('the largest accepted query is read in one pass: each entry once, a fixed number of lookups', () => {
    const lookups = (extra: string) => counted(() => decodeLink(`${sorting()}${extra}`, REGISTRY));
    const plain = lookups('');
    const entries = (q: string) => [...new URLSearchParams(q)].length;
    expect(plain.built).toBe(1);
    expect(plain.stepped).toBe(entries(sorting()));

    const many = Math.floor((QUERY_LIMIT - sorting().length - 12) / 9);
    const tail = `&${Array.from({ length: many }, (_, i) => `k${String(i).padStart(5, '0')}=1`).join('&')}&k00000=2`;
    expect(`${sorting()}${tail}`.length).toBeLessThanOrEqual(QUERY_LIMIT);
    const full = lookups(tail);
    expect(full.result.ok && full.result.ignored.length).toBe(many);
    expect(full.result.ok && new Set(full.result.ignored).size).toBe(many);
    // one query object, every entry handed out exactly once, and no lookup per unread key
    expect(full.built).toBe(1);
    expect(full.stepped).toBe(entries(sorting()) + many + 1);
    expect(full.lookups).toBe(plain.lookups);
  });

  it('unread keys are collected in a set, not searched in a list', () => {
    // the quadratic form was `ignored.includes(k)` per key (review finding B1)
    const src = readFileSync('src/flow/link.ts', 'utf8');
    expect(src).not.toMatch(/ignored\.includes\(/);
    expect(src).toMatch(/const ignored = new Set<string>\(\)/);
  });
});

describe('nothing a link says is dropped or changed silently', () => {
  it('a key this build does not read is reported, a mistyped override among them', () => {
    const r = decodeLink(`${sorting()}&sett.keys.n=256&utm=x&utm=y`, REGISTRY);
    expect(r.ok && r.ignored).toEqual(['sett.keys.n', 'utm']);
    expect(param(`${sorting()}&sett.keys.n=256`, 'keys', 'n')).toBe(64);
  });

  it('a version 1 link takes explicit overrides, validated like any other', () => {
    const v1 = `g=${encodeGraph(preset('sorting'))}`;
    expect(param(v1, 'keys', 'n')).toBe(64);
    expect(param(`${v1}&set.keys.n=256&set.sort.kernel=mergesort-top-down`, 'keys', 'n')).toBe(256);
    expect(param(`${v1}&set.keys.n=256&set.sort.kernel=mergesort-top-down`, 'sort', 'kernel')).toBe('mergesort-top-down');
    const out = decodeLink(`${v1}&set.keys.n=4096`, REGISTRY);
    expect(out).toMatchObject({ ok: false, code: 'graph' });
    const ghost = decodeLink(`${v1}&set.ghost.n=1`, REGISTRY);
    expect(ghost).toMatchObject({ ok: false, code: 'graph' });
    const shape = decodeLink(`${v1}&set.keys=1`, REGISTRY);
    expect(shape).toMatchObject({ ok: false, code: 'syntax' });
    const other = decodeLink(`${v1}&seed=100&nope=1`, REGISTRY);
    expect(other.ok && [other.version, other.doc.seed, other.ignored]).toEqual([1, 4242, ['seed', 'nope']]);
  });

  it('a frozen version 1 link without overrides opens to the same document, byte for byte', () => {
    const { links } = JSON.parse(readFileSync('test/fixtures/flow/v1-links.json', 'utf8')) as { links: { token: string; document: string }[] };
    for (const l of links) {
      const r = decodeLink(`g=${l.token}`, REGISTRY);
      const frozen = parseGraph(l.document, REGISTRY);
      expect(r.ok && frozen.ok && serialiseGraph(r.doc)).toBe(frozen.ok && serialiseGraph(frozen.doc));
    }
  });

  it('an override that is not a value of its control is refused, not snapped', () => {
    for (const q of [`${sorting()}&set.keys.n=63.6`, `g=${encodeGraph(preset('sorting'))}&set.keys.n=63.6`]) {
      const r = decodeLink(q, REGISTRY);
      expect(r).toMatchObject({ ok: false, code: 'graph' });
      if (!r.ok) expect(r.errors[0]).toBe('set.keys.n=63.6 is not a value of that control; the nearest is 64');
    }
    expect(param(`${sorting()}&set.keys.n=64.0`, 'keys', 'n')).toBe(64);
    expect(param(`${sorting()}&set.keys.n=1.28e2`, 'keys', 'n')).toBe(128);
  });
});

describe('a payload has exactly one token', () => {
  const swap = (key: string, f: (payload: string) => string) => {
    const q = new URLSearchParams(sorting());
    const v = q.get(key)!;
    const cut = v.lastIndexOf('.') + 1;
    q.set(key, v.slice(0, cut) + f(v.slice(cut)));
    return q.toString();
  };
  const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

  it('non-zero trailing bits are refused: the same bytes cannot be written twice', () => {
    let tried = 0;
    for (const key of ['g', 'p', 'ui']) {
      const q = swap(key, (t) => {
        if (t.length % 4 === 0) return t;
        const last = ALPHABET.indexOf(t[t.length - 1]);
        return t.slice(0, -1) + ALPHABET[last + 1];
      });
      if (q === new URLSearchParams(sorting()).toString()) continue;
      tried++;
      const r = decodeLink(q, REGISTRY);
      expect(r, key).toMatchObject({ ok: false, code: 'encoding' });
      if (!r.ok) expect(r.errors[0]).toMatch(/is not the canonical base64url of its bytes/);
    }
    expect(tried).toBeGreaterThan(0);
  });

  it('a byte order mark before the JSON is refused', () => {
    const q = new URLSearchParams(sorting());
    const p = q.get('p')!;
    const bytes = Uint8Array.from(atob(p.slice(2).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    q.set('p', `j.${b64url(Uint8Array.from([0xef, 0xbb, 0xbf, ...bytes]))}`);
    expect(decodeLink(q.toString(), REGISTRY)).toMatchObject({ ok: false, code: 'json' });
  });
});
