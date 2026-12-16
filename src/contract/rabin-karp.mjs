// The rabin-karp entries of the contract registries (ADR 0032): the independent judge of
// algorithms/rabin-karp/algorithm.rhai. The matches are held to a naive scan of every shift; every
// window's hash and the pattern's are recomputed afresh by Horner's rule over BigInt (no rolling),
// so a wrong roll is caught; each hash hit is replayed against the text (its window's hash, whether
// it is a match, the characters compared until the first mismatch); and the hash updates are held to
// the closed form n + m. A character's value is its Unicode code point, as in the package.
// Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

export const MAX_TEXT = 2048;
export const MAX_PATTERN = 64;
const isInt = (v) => typeof v === 'number' && Number.isInteger(v);

/** The declared types of the events the package emits in `hits`: one per window whose hash equals the pattern's. */
export const EVENTS = { hit: { at: 'integer', hash: 'integer', comparisons: 'integer', matched: [true, false] } };

/** The code points of a string, one per character as the package reads it. */
export const codes = (s) => [...s].map((c) => c.codePointAt(0));

/** The start of every occurrence of `pattern` in `text`, overlaps included, by trying every shift. */
export function naiveMatches(text, pattern) {
  const t = [...text];
  const p = [...pattern];
  const out = [];
  for (let s = 0; s + p.length <= t.length; s++) if (p.every((c, j) => t[s + j] === c)) out.push(s);
  return out;
}

/** The hash of a list of code points as a base-`radix` number modulo `modulus`, by Horner's rule over BigInt. */
export function horner(values, radix, modulus) {
  const r = BigInt(radix);
  const q = BigInt(modulus);
  let h = 0n;
  for (const v of values) h = (h * r + BigInt(v)) % q;
  return Number(h);
}

/**
 * What Rabin–Karp must report for a request, computed without rolling: the pattern's hash, every
 * window's hash afresh, the hits (windows whose hash equals the pattern's) with the characters
 * compared until the first mismatch, the matches, and the hash updates by the closed form.
 */
export function reference({ text, pattern, radix, modulus }) {
  const t = codes(text);
  const p = codes(pattern);
  const n = t.length;
  const m = p.length;
  const hp = horner(p, radix, modulus);
  const windows = [];
  const hits = [];
  for (let s = 0; s + m <= n; s++) {
    const h = horner(t.slice(s, s + m), radix, modulus);
    windows.push(h);
    if (h !== hp) continue;
    let same = 0;
    while (same < m && t[s + same] === p[same]) same++;
    hits.push({ at: s, hash: h, comparisons: same === m ? m : same + 1, matched: same === m });
  }
  const matches = hits.filter((x) => x.matched).map((x) => x.at);
  return {
    n, m, count: matches.length, pattern_hash: hp, hash_updates: m <= n ? n + m : m, hash_hits: hits.length,
    spurious: hits.length - matches.length, comparisons: hits.reduce((a, x) => a + x.comparisons, 0),
    matches, hits, window_hashes: windows,
  };
}

const length = (s) => [...s].length;

export const VALIDATORS = {
  'rabin-karp-request': {
    title: 'a text of at most 2048 characters, a pattern of 1 to 64, an integer radix from 2 to 1024 and an integer modulus from 2 to 1000003',
    check(input) {
      if (typeof input?.text !== 'string') return 'text must be a string';
      if (typeof input?.pattern !== 'string') return 'pattern must be a string';
      if (!isInt(input?.radix) || input.radix < 2 || input.radix > 1024) return 'radix must be an integer from 2 to 1024';
      if (!isInt(input?.modulus) || input.modulus < 2 || input.modulus > 1000003) return 'modulus must be an integer from 2 to 1000003';
      if (length(input.text) > MAX_TEXT) return `text has ${length(input.text)} characters, at most ${MAX_TEXT}`;
      const m = length(input.pattern);
      return m >= 1 && m <= MAX_PATTERN ? null : `pattern has ${m} characters, it needs 1 to ${MAX_PATTERN}`;
    },
  },
};

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export const PROPERTIES = {
  'rabin-karp-matches-naive': {
    title: 'the matches are exactly the shifts a naive scan of every position finds, overlaps included',
    check(input, out) {
      const want = naiveMatches(input.text, input.pattern);
      if (!same(out.matches, want)) return `matches ${JSON.stringify(out.matches)}, a naive scan finds ${JSON.stringify(want)}`;
      return out.count === want.length ? null : `count ${out.count}, there are ${want.length} matches`;
    },
  },
  'rabin-karp-hashes-are-horner': {
    title: 'the pattern\'s hash and every window\'s hash equal the base-R number of its characters modulo q, recomputed by Horner\'s rule without rolling',
    check(input, out) {
      const ref = reference(input);
      if (out.pattern_hash !== ref.pattern_hash) return `pattern hash ${out.pattern_hash}, Horner's rule gives ${ref.pattern_hash}`;
      const w = out.window_hashes;
      if (!Array.isArray(w) || w.length !== ref.window_hashes.length) return `${w?.length} window hashes, the text has ${ref.window_hashes.length} windows`;
      const at = ref.window_hashes.findIndex((h, i) => h !== w[i]);
      return at < 0 ? null : `window ${at}: hash ${w[at]}, Horner's rule gives ${ref.window_hashes[at]}`;
    },
  },
  'rabin-karp-hits-replay': {
    title: 'one typed row per window whose hash equals the pattern\'s, in order, each replayed against the text (match or spurious, characters compared), and the rows sum to the totals',
    check(input, out) {
      const rows = out.hits;
      if (!Array.isArray(rows)) return 'the output has no hits';
      const ref = reference(input);
      for (let i = 0; i < rows.length; i++) {
        const bad = eventError(EVENTS, 'hit', rows[i], `row ${i + 1}`);
        if (bad) return bad;
      }
      if (rows.length !== ref.hits.length) return `${rows.length} hash hits, ${ref.hits.length} windows hash like the pattern`;
      for (let i = 0; i < rows.length; i++) {
        const [r, w] = [rows[i], ref.hits[i]];
        if (r.at !== w.at) return `row ${i + 1}: window ${r.at}, the hit is at ${w.at}`;
        if (r.hash !== w.hash) return `row ${i + 1}: hash ${r.hash}, the window hashes to ${w.hash}`;
        if (r.matched !== w.matched) return `row ${i + 1}: matched ${r.matched}, the characters say ${w.matched}`;
        if (r.comparisons !== w.comparisons) return `row ${i + 1}: ${r.comparisons} comparisons, the first mismatch needs ${w.comparisons}`;
      }
      if (out.hash_hits !== rows.length) return `hash_hits ${out.hash_hits}, there are ${rows.length} rows`;
      const spurious = rows.filter((r) => !r.matched).length;
      if (out.spurious !== spurious) return `spurious ${out.spurious}, ${spurious} rows are not matches`;
      const c = rows.reduce((a, r) => a + r.comparisons, 0);
      return out.comparisons === c ? null : `rows sum to ${c} comparisons, the total says ${out.comparisons}`;
    },
  },
  'rabin-karp-updates-are-n-plus-m': {
    title: 'the pattern and the first window take m hash updates each and every slide one more: n + m in all, m when the pattern is longer than the text',
    check(input, out) {
      const ref = reference(input);
      if (out.n !== ref.n || out.m !== ref.m) return `n = ${out.n} and m = ${out.m}, the request has ${ref.n} and ${ref.m} characters`;
      return out.hash_updates === ref.hash_updates ? null : `${out.hash_updates} hash updates, the closed form gives ${ref.hash_updates}`;
    },
  },
};

const COUNTS = ['count', 'hash_hits', 'spurious', 'comparisons', 'hash_updates', 'pattern_hash'];

export const ORACLES = {
  'rabin-karp-reference': {
    title: 'a naive scan of every shift, every hash recomputed by Horner\'s rule over BigInt, the hits replayed and the n + m update count, written apart from the package',
    judge: judgeWith(PROPERTIES),
    caseError(c) {
      if (VALIDATORS['rabin-karp-request'].check(c?.input)) return 'the case has no valid request';
      const ref = reference(c.input);
      if (!same(c.expect?.matches, ref.matches)) return `expects matches ${JSON.stringify(c.expect?.matches)}, a naive scan finds ${JSON.stringify(ref.matches)}`;
      for (const k of COUNTS) if (c.expect[k] !== undefined && c.expect[k] !== ref[k]) return `expects ${k} ${c.expect[k]}, the reference gives ${ref[k]}`;
      return null;
    },
    matchesCase(c, out) {
      if (!same(out.matches, c.expect.matches)) return `matches ${JSON.stringify(out.matches)}, expected ${JSON.stringify(c.expect.matches)}`;
      for (const k of COUNTS) if (c.expect[k] !== undefined && out[k] !== c.expect[k]) return `${k} ${out[k]}, expected ${c.expect[k]}`;
      return null;
    },
    // a planted contradiction: a match at a shift past the end of the text
    contradict(c) { return { ...c, expect: { ...c.expect, matches: [...c.expect.matches, MAX_TEXT + 1] } }; },
  },
};

export const ADAPTERS = {
  'rabin-karp-hits': {
    title: 'one hash hit per frame: the window, its hash, the characters compared and whether it was a match or spurious',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'hit', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { step: i + 1, at: s.at, hash: s.hash, comparisons: s.comparisons, matched: s.matched };
      });
    },
  },
};
