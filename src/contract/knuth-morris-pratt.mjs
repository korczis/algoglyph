// The knuth-morris-pratt entries of the contract registries (ADR 0032): the independent judge of
// algorithms/knuth-morris-pratt/algorithm.rhai. The matches are held to a naive scan of every
// shift; the prefix function to the longest proper border of every prefix, found by trying every
// length; each slide after a mismatch is replayed against the text and the pattern; and the
// comparisons are held to a reference KMP written here (0-based, with while loops) and to the
// documented bounds n ≤ search ≤ 2n and prefix ≤ 2m. Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

export const MAX_TEXT = 2048;
export const MAX_PATTERN = 64;

/** The declared types of the events the package emits in `slides`: one per slide after a mismatch. */
export const EVENTS = { slide: { at: 'integer', matched: 'integer', kept: 'integer' } };

/** The start of every occurrence of `pattern` in `text`, overlaps included, by trying every shift. */
export function naiveMatches(text, pattern) {
  const t = [...text];
  const p = [...pattern];
  const out = [];
  for (let s = 0; s + p.length <= t.length; s++) if (p.every((c, j) => t[s + j] === c)) out.push(s);
  return out;
}

/** pi[q]: the longest proper prefix of pattern[0..=q] that is also its suffix, by trying every length. */
export function borders(pattern) {
  const p = [...pattern];
  return p.map((_, q) => {
    let best = 0;
    for (let len = 1; len <= q; len++) if (p.slice(0, len).every((c, j) => c === p[q + 1 - len + j])) best = len;
    return best;
  });
}

/**
 * A reference Knuth–Morris–Pratt: the prefix function by matching the pattern against itself, then
 * the search; a comparison is one character of the pattern against one of the pattern or the text,
 * and every slide after a mismatch keeps pi of the characters matched.
 */
export function reference(text, pattern) {
  const t = [...text];
  const p = [...pattern];
  const n = t.length;
  const m = p.length;
  const pi = new Array(m).fill(0);
  let prefix = 0;
  for (let q = 1, k = 0; q < m; q++) {
    for (;;) {
      prefix++;
      if (p[k] === p[q]) { k++; break; }
      if (k === 0) break;
      k = pi[k - 1];
    }
    pi[q] = k;
  }
  const slides = [];
  const matches = [];
  let search = 0;
  for (let i = 0, q = 0; i < n; i++) {
    for (;;) {
      search++;
      if (p[q] === t[i]) { q++; break; }
      if (q === 0) break;
      slides.push({ at: i, matched: q, kept: pi[q - 1] });
      q = pi[q - 1];
    }
    if (q === m) { matches.push(i + 1 - m); q = pi[m - 1]; }
  }
  return { n, m, count: matches.length, comparisons: prefix + search, prefix_comparisons: prefix, search_comparisons: search, matches, pi, slides };
}

const length = (s) => [...s].length;

export const VALIDATORS = {
  'kmp-request': {
    title: 'a text of at most 2048 characters and a pattern of 1 to 64',
    check(input) {
      if (typeof input?.text !== 'string') return 'text must be a string';
      if (typeof input?.pattern !== 'string') return 'pattern must be a string';
      if (length(input.text) > MAX_TEXT) return `text has ${length(input.text)} characters, at most ${MAX_TEXT}`;
      const m = length(input.pattern);
      return m >= 1 && m <= MAX_PATTERN ? null : `pattern has ${m} characters, it needs 1 to ${MAX_PATTERN}`;
    },
  },
};

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isInt = (v) => typeof v === 'number' && Number.isInteger(v);

export const PROPERTIES = {
  'kmp-matches-naive': {
    title: 'the matches are exactly the shifts a naive scan of every position finds, overlaps included',
    check(input, out) {
      const want = naiveMatches(input.text, input.pattern);
      if (!same(out.matches, want)) return `matches ${JSON.stringify(out.matches)}, a naive scan finds ${JSON.stringify(want)}`;
      return out.count === want.length ? null : `count ${out.count}, there are ${want.length} matches`;
    },
  },
  'kmp-prefix-function-is-borders': {
    title: 'each pi[q] is the length of the longest proper prefix of pattern[0..=q] that is also its suffix, found by trying every length',
    check(input, out) {
      const want = borders(input.pattern);
      if (!Array.isArray(out.pi) || out.pi.length !== want.length) return `pi has ${out.pi?.length} entries, the pattern ${want.length} characters`;
      const at = want.findIndex((b, q) => b !== out.pi[q]);
      return at < 0 ? null : `pi[${at}] = ${out.pi[at]}, the longest proper border is ${want[at]}`;
    },
  },
  'kmp-slides-replay': {
    title: 'one typed row per slide, in order: after matched characters that do match the text a mismatch at that text position, keeping pi of them; the rows are those of a reference search',
    check(input, out) {
      const rows = out.slides;
      if (!Array.isArray(rows)) return 'the output has no slides';
      const t = [...input.text];
      const p = [...input.pattern];
      const pi = borders(input.pattern);
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const at = i + 1;
        const bad = eventError(EVENTS, 'slide', r, `row ${at}`);
        if (bad) return bad;
        if (r.at < 0 || r.at >= t.length) return `row ${at}: text position ${r.at} is outside the text`;
        if (r.matched < 1 || r.matched >= p.length || r.matched > r.at) return `row ${at}: ${r.matched} characters matched cannot slide at text position ${r.at}`;
        for (let j = 0; j < r.matched; j++) if (t[r.at - r.matched + j] !== p[j]) return `row ${at}: the ${r.matched} characters before position ${r.at} do not match the pattern`;
        if (t[r.at] === p[r.matched]) return `row ${at}: text position ${r.at} matches pattern[${r.matched}], there is no mismatch to slide on`;
        if (r.kept !== pi[r.matched - 1]) return `row ${at}: kept ${r.kept}, pi[${r.matched - 1}] is ${pi[r.matched - 1]}`;
        if (i > 0 && r.at < rows[i - 1].at) return `row ${at}: position ${r.at} is before the previous slide's ${rows[i - 1].at}: KMP never moves back in the text`;
      }
      const ref = reference(input.text, input.pattern).slides;
      if (rows.length !== ref.length) return `${rows.length} slides, the reference search makes ${ref.length}`;
      const k = ref.findIndex((r, i) => !same(r, { at: rows[i].at, matched: rows[i].matched, kept: rows[i].kept }));
      return k < 0 ? null : `row ${k + 1}: ${JSON.stringify(rows[k])}, the reference search slides ${JSON.stringify(ref[k])}`;
    },
  },
  'kmp-comparisons-match-reference': {
    title: 'the comparisons of the prefix function and of the search equal those of a reference KMP written apart from the package, and sum to the total',
    check(input, out) {
      const ref = reference(input.text, input.pattern);
      if (out.prefix_comparisons !== ref.prefix_comparisons) return `${out.prefix_comparisons} prefix-function comparisons, the reference makes ${ref.prefix_comparisons}`;
      if (out.search_comparisons !== ref.search_comparisons) return `${out.search_comparisons} search comparisons, the reference makes ${ref.search_comparisons}`;
      return out.comparisons === out.prefix_comparisons + out.search_comparisons ? null : `comparisons ${out.comparisons}, the two phases sum to ${out.prefix_comparisons + out.search_comparisons}`;
    },
  },
  'kmp-comparisons-within-bounds': {
    title: 'the search compares between n and 2n times and the prefix function at most 2m times: O(n + m)',
    check(input, out) {
      const n = length(input.text);
      const m = length(input.pattern);
      if (out.n !== n || out.m !== m) return `n = ${out.n} and m = ${out.m}, the request has ${n} and ${m} characters`;
      if (!isInt(out.search_comparisons) || out.search_comparisons < n || out.search_comparisons > 2 * n) return `${out.search_comparisons} search comparisons, outside n = ${n} to 2n = ${2 * n}`;
      return isInt(out.prefix_comparisons) && out.prefix_comparisons <= 2 * m ? null : `${out.prefix_comparisons} prefix-function comparisons exceed 2m = ${2 * m}`;
    },
  },
};

const COUNTS = ['count', 'comparisons', 'prefix_comparisons', 'search_comparisons'];

export const ORACLES = {
  'kmp-reference': {
    title: 'a naive scan of every shift, every border tried by length, the slides replayed and a reference KMP, written apart from the package',
    judge: judgeWith(PROPERTIES),
    caseError(c) {
      if (VALIDATORS['kmp-request'].check(c?.input)) return 'the case has no valid request';
      const want = naiveMatches(c.input.text, c.input.pattern);
      if (!same(c.expect?.matches, want)) return `expects matches ${JSON.stringify(c.expect?.matches)}, a naive scan finds ${JSON.stringify(want)}`;
      if (c.expect.pi !== undefined && !same(c.expect.pi, borders(c.input.pattern))) return `expects pi ${JSON.stringify(c.expect.pi)}, the borders are ${JSON.stringify(borders(c.input.pattern))}`;
      const ref = reference(c.input.text, c.input.pattern);
      for (const k of COUNTS) if (c.expect[k] !== undefined && c.expect[k] !== ref[k]) return `expects ${k} ${c.expect[k]}, the reference gives ${ref[k]}`;
      return null;
    },
    matchesCase(c, out) {
      if (!same(out.matches, c.expect.matches)) return `matches ${JSON.stringify(out.matches)}, expected ${JSON.stringify(c.expect.matches)}`;
      if (c.expect.pi !== undefined && !same(out.pi, c.expect.pi)) return `pi ${JSON.stringify(out.pi)}, expected ${JSON.stringify(c.expect.pi)}`;
      for (const k of COUNTS) if (c.expect[k] !== undefined && out[k] !== c.expect[k]) return `${k} ${out[k]}, expected ${c.expect[k]}`;
      return null;
    },
    // a planted contradiction: a match at a shift past the end of the text
    contradict(c) { return { ...c, expect: { ...c.expect, matches: [...c.expect.matches, MAX_TEXT + 1] } }; },
  },
};

export const ADAPTERS = {
  'kmp-slides': {
    title: 'one slide per frame: the text position of the mismatch, the characters matched before it and the pi of them kept',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'slide', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { step: i + 1, at: s.at, matched: s.matched, kept: s.kept };
      });
    },
  },
};
