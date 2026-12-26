// The merkle-tree entries of the contract registries (ADR 0032): the independent judge of
// algorithms/merkle-tree/algorithm.rhai. Its SHA-256 derives the constants from the roots of the
// first primes, as the standard defines them, instead of listing them; the tampered log is audited
// for real, where the package's check() knows the answer from the kind of tampering. It never calls
// that check(). Discovered by src/contract/modules.generated.mjs (npm run contract).
import { eventError, judgeWith } from './_judge.mjs';

/** The declared bounds of the package's request (meta().params). */
const MOST = 64;

const primes = [];
for (let n = 2; primes.length < 64; n++) if (primes.every((p) => n % p)) primes.push(n);
/** The first 32 bits of the fractional part of the root of p, by bisection over BigInt. */
const rootBits = (p, power) => {
  const target = BigInt(p) << BigInt(32 * power);
  let low = 0n, high = BigInt(p) << 32n;
  while (high - low > 1n) {
    const mid = (low + high) >> 1n;
    if (mid ** BigInt(power) <= target) low = mid; else high = mid;
  }
  return Number(low & 0xffffffffn);
};
const K = primes.map((p) => rootBits(p, 3)), START = primes.slice(0, 8).map((p) => rootBits(p, 2));
const turn = (x, n) => (x >>> n) | (x << (32 - n));

/** SHA-256 of eight 32-bit words, as 64 hexadecimal digits. */
export function digestOf(words) {
  const w = [...words, 0x80000000, 0, 0, 0, 0, 0, 0, 256];
  for (let i = 16; i < 64; i++) {
    const x = w[i - 15], y = w[i - 2];
    w.push((w[i - 16] + w[i - 7] + (turn(x, 7) ^ turn(x, 18) ^ (x >>> 3)) + (turn(y, 17) ^ turn(y, 19) ^ (y >>> 10))) | 0);
  }
  let s = [...START];
  for (let i = 0; i < 64; i++) {
    const [a, b, c, d, e, f, g, h] = s;
    const t = (h + (turn(e, 6) ^ turn(e, 11) ^ turn(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
    s = [(t + (turn(a, 2) ^ turn(a, 13) ^ turn(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0, a, b, c, (d + t) | 0, e, f, g];
  }
  return s.map((v, i) => ((v + START[i]) >>> 0).toString(16).padStart(8, '0')).join('');
}

/** The first four words of a digest: what its parent or the next link hashes. */
const half = (hex) => [0, 8, 16, 24].map((i) => parseInt(hex.slice(i, i + 8), 16));
const pair = (l, r) => digestOf([...half(l), ...half(r)]);
const leaf = (block, i) => digestOf([0x6c656166, i, ...block]);

/** The rows of a tree, the leaves' digests first and the root last. */
export function treeOf(blocks) {
  const rows = [blocks.map(leaf)];
  while (rows.at(-1).length > 1) rows.push(rows.at(-1).flatMap((d, i, row) => (i % 2 ? [] : [pair(d, row[i + 1])])));
  return rows;
}

const ZERO = '0'.repeat(64);
/** The digests of a log's chain. */
export function chainOf(log) {
  const heads = [];
  for (const e of log) heads.push(digestOf([...half(heads.at(-1) ?? ZERO), ...e]));
  return heads;
}

/** The log as tampered with, audited on its own and against the heads anchored before. */
export function auditOf({ log, tamper, entry }) {
  const anchors = chainOf(log);
  const now = log.map((e, i) => (i === entry && tamper !== 'none' ? [(e[0] ^ 1) >>> 0, ...e.slice(1)] : e));
  const stored = tamper === 'rewrite' ? chainOf(now) : anchors;
  const broken = (i) => digestOf([...half(i ? stored[i - 1] : ZERO), ...now[i]]) !== stored[i];
  return { heads: anchors, found_alone: now.findIndex((_, i) => broken(i)), found: now.findIndex((_, i) => broken(i) || stored[i] !== anchors[i]) };
}

const text = (v) => JSON.stringify(v);
const same = (a, b) => text(a) === text(b);
const differing = ({ blocks, copy }) => blocks.flatMap((b, i) => (same(b, copy[i]) ? [] : [i]));

/** The rows of the descent: the root, then both children of every node that differs. */
export function descentOf({ blocks, copy }) {
  const a = treeOf(blocks), b = treeOf(copy), steps = [];
  let ask = [0];
  for (let level = a.length - 1; level >= 0; level--) {
    const below = [];
    for (const node of ask) {
      const found = a[level][node] === b[level][node] ? 'equal' : 'differs';
      steps.push({ level, node, a: a[level][node].slice(0, 8), b: b[level][node].slice(0, 8), found });
      if (found === 'differs') below.push(2 * node, 2 * node + 1);
    }
    ask = below;
  }
  return steps;
}

/** The declared type of a trace row (the informative schema of the trace). */
export const EVENTS = { digest: { level: 'integer', node: 'integer', a: 'string', b: 'string', found: ['equal', 'differs'] } };

const areWords = (rows, count) => Array.isArray(rows) && rows.every((x) => Array.isArray(x) && x.length === count && x.every((v) => Number.isInteger(v) && v >= 0 && v <= 0xffffffff));

/** null for a valid request, else what is wrong with it. */
function requestError(input) {
  const { blocks, copy, log, tamper, entry } = input ?? {};
  if (!areWords(blocks, 6) || !areWords(copy, 6)) return 'a block must be six integers from 0 to 4294967295';
  if (blocks.length < 1 || blocks.length > MOST || Number.isInteger(Math.log2(blocks.length)) === false) return `there must be a power of two of blocks, at most ${MOST}`;
  if (copy.length !== blocks.length) return 'the copy must have as many blocks as the original';
  if (!areWords(log, 4) || log.length < 1 || log.length > MOST) return `the log must hold 1 to ${MOST} entries of four integers from 0 to 4294967295`;
  if (!['edit', 'rewrite', 'none'].includes(tamper)) return 'tamper must be edit, rewrite or none';
  return Number.isInteger(entry) && entry >= 0 && entry < log.length ? null : `entry must number one of the log's ${log.length} entries from 0`;
}

export const VALIDATORS = {
  'replicas-and-a-log': {
    title: 'two replicas of a power of two of blocks, at most 64, and a log no longer than that with one entry to tamper with',
    check: (input) => requestError(input),
  },
};

/** null when the named fields of the output are those wanted, else the first that is not. */
const fieldError = (out, want) => {
  const off = Object.keys(want).find((k) => !same(out[k], want[k]));
  return off ? `${off} is ${text(out[off])}, not ${text(want[off])}` : null;
};

export const PROPERTIES = {
  'roots-rehashed': {
    title: 'the roots are those of the blocks hashed again, and the repaired copy has the root of the original',
    check(input, out) {
      const a = treeOf(input.blocks), root = a.at(-1)[0];
      return fieldError(out, { root, copy_root: treeOf(input.copy).at(-1)[0], repaired_root: root, depth: a.length - 1, all_digests: 2 * input.blocks.length - 1 });
    },
  },
  'repair-finds-the-differences': {
    title: 'exactly the blocks that differ are transferred, and the digests compared are the root and two below every node that differs',
    check(input, out) {
      const transferred = differing(input);
      let compared = 1;
      for (let size = 2; size <= input.blocks.length; size *= 2) compared += 2 * new Set(transferred.map((i) => Math.floor(i / size))).size;
      return fieldError(out, { transferred, compared });
    },
  },
  'proofs-climb-to-the-root': {
    title: 'each block has the digests of its siblings from the leaf up, and hashing along them gives the root',
    check(input, out) {
      const rows = treeOf(input.blocks);
      if (out.proofs?.length !== input.blocks.length) return `${out.proofs?.length ?? 'no'} proofs for ${input.blocks.length} blocks`;
      for (const [i, block] of input.blocks.entries()) {
        const path = out.proofs[i];
        if (!same(path, rows.slice(0, -1).map((row, l) => row[(i >> l) ^ 1]))) return `the proof of block ${i} is ${text(path)}, not its siblings`;
        const top = path.reduce((d, s, l) => ((i >> l) & 1 ? pair(s, d) : pair(d, s)), leaf(block, i));
        if (top !== out.root) return `the proof of block ${i} climbs to ${top}, not to the root`;
      }
      return null;
    },
  },
  'audit-finds-the-tampering': {
    title: 'the heads are those of the log before it was tampered with, and both audits stop where a real audit does',
    check: (input, out) => fieldError(out, auditOf(input)),
  },
  'descent-trace-replays': {
    title: 'the rows are the digests in the order they are compared, and children follow only a digest that differs',
    check(input, out) {
      const want = descentOf(input);
      if (out.steps?.length !== want.length) return `the trace has ${out.steps?.length ?? 'no'} rows, the replay ${want.length}`;
      const i = want.findIndex((s, k) => fieldError(out.steps[k], s));
      return i < 0 ? null : `row ${i + 1}: ${fieldError(out.steps[i], want[i])}`;
    },
  },
};

export const expected = (input) => {
  const { found_alone, found } = auditOf(input), rows = treeOf(input.blocks);
  return { root: rows.at(-1)[0], depth: rows.length - 1, transferred: differing(input), compared: descentOf(input).length, found_alone, found };
};

export const ORACLES = {
  'merkle-tree-reference': {
    title: 'the trees, the descent and the audits over a SHA-256 derived from the roots of primes, written apart from the package',
    judge: judgeWith(PROPERTIES),
    caseError(c) {
      const refused = requestError(c?.input);
      if (refused) return `the case is no valid request: ${refused}`;
      const bad = fieldError(c.expect ?? {}, expected(c.input));
      return bad ? `the expectation differs from the reference: ${bad}` : null;
    },
    matchesCase: (c, out) => fieldError(out, c.expect),
    contradict: (c) => ({ ...c, expect: { ...c.expect, compared: c.expect.compared + 1 } }),
  },
};

export const ADAPTERS = {
  'digests-compared': {
    title: 'one pair of digests per frame: the level above the leaves, the node, the start of both digests, and whether they are equal',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'digest', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { step: i + 1, level: s.level, node: s.node, a: s.a, b: s.b, found: s.found };
      });
    },
  },
};
