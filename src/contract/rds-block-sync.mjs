// The rds-block-sync entries of the contract registries (ADR 0032): the independent judge of
// algorithms/rds-block-sync/algorithm.rhai. It never divides: the syndrome is added up from the check
// matrix, one row for every bit that is 1, and a burst is found by looking its syndrome up in a table of
// all of them. Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const BLOCK = 26;
/** What is added to the check bits of each block. */
export const WORDS = { A: 0x0fc, B: 0x198, C: 0x168, C2: 0x350, D: 0x1b4 };
const TURN = ['A', 'B', 'C', 'D'];
const plain = (b) => b[0];

/** Row k: what a 1 in place k of a block, the first 0, adds to the syndrome. */
const ROWS = (() => {
  const rows = [1];
  while (rows.length < BLOCK) { const r = rows[0] * 2; rows.unshift(r & 0x400 ? r ^ 0x5b9 : r); }
  return rows;
})();

export const syndromeOf = (word) => [...word].reduce((s, c, k) => (c === '1' ? s ^ ROWS[k] : s), 0);

/** syndrome -> the burst of up to `most` bits that leaves it, as its places. */
export function burstTable(most) {
  const table = new Map();
  for (let len = 1; len <= most; len++) {
    for (let first = 0; first + len <= BLOCK; first++) {
      for (let mid = 0; mid < 2 ** Math.max(0, len - 2); mid++) {
        const places = Array.from({ length: len }, (_, i) => i).filter((i) => i === 0 || i === len - 1 || (mid >> (i - 1)) & 1).map((i) => first + i);
        table.set(places.reduce((s, p) => s ^ ROWS[p], 0), places);
      }
    }
  }
  return table;
}

const wordNamed = (s) => Object.keys(WORDS).find((k) => WORDS[k] === s);
const follows = (a, b) => a !== undefined && b !== undefined && plain(b) === TURN[(TURN.indexOf(plain(a)) + 1) % 4];

/** The whole answer, worked out apart from the package. */
export function readStream({ bits, repair }) {
  const at = (p) => syndromeOf(bits.slice(p, p + BLOCK)), table = burstTable(repair);
  let start = -1;
  for (let p = 0; p + 2 * BLOCK <= bits.length && start < 0; p++) if (follows(wordNamed(at(p)), wordNamed(at(p + BLOCK)))) start = p;
  const steps = [], groups = [];
  if (start < 0) return { start, station: -1, name: '________', lost: 0, steps };
  let turn = TURN.indexOf(plain(wordNamed(at(start)))), group = {};
  for (let p = start; p + BLOCK <= bits.length; p += BLOCK, turn = (turn + 1) % 4) {
    const syndrome = at(p);
    let block = TURN[turn];
    // the group's second block says which of the two the third is, or where it was lost the syndrome
    if (block === 'C' && (group.B >= 0 ? (group.B >> 11) % 2 === 1 : syndrome === WORDS.C2)) block = 'C2';
    const wrong = syndrome ^ WORDS[block], word = [...bits.slice(p, p + BLOCK)], places = wrong ? table.get(wrong) : [];
    places?.forEach((k) => { word[k] = word[k] === '1' ? '0' : '1'; });
    const data = places ? parseInt(word.slice(0, 16).join(''), 2) : -1;
    steps.push({ at: p, block, syndrome, data, state: !wrong ? 'good' : places ? 'repaired' : 'lost' });
    if (turn === 0 || !groups.length) groups.push(group = {});
    group[plain(block)] = data;
  }
  const name = Array(8).fill('_'), letter = (c) => (c >= 32 && c <= 126 ? String.fromCharCode(c) : '?');
  for (const g of groups) if (g.B >= 0 && g.B < 0x1000 && g.D >= 0) { name[(g.B % 4) * 2] = letter(g.D >> 8); name[(g.B % 4) * 2 + 1] = letter(g.D % 256); }
  return { start, station: groups.map((g) => g.A ?? -1).find((a) => a >= 0) ?? -1, name: name.join(''), lost: steps.filter((s) => s.data < 0).length, steps };
}

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { block: { at: 'integer', block: ['A', 'B', 'C', 'C2', 'D'], syndrome: 'integer', data: 'integer', state: ['good', 'repaired', 'lost'] } };

export const VALIDATORS = {
  'stream-of-bits': {
    title: 'bits is a text of 26 to 4096 characters, every one 0 or 1',
    check: (input) => (typeof input?.bits === 'string' && /^[01]{26,4096}$/.test(input.bits) ? null : 'bits must be 26 to 4096 characters 0 or 1'),
  },
  'repair-up-to-five': {
    title: 'repair is a whole number from 0 to 5',
    check: (input) => (Number.isInteger(input?.repair) && input.repair >= 0 && input.repair <= 5 ? null : 'repair must be a whole number from 0 to 5'),
  },
};

export const PROPERTIES = {
  'starts-at-the-first-pair': {
    title: 'start is the first place from which two blocks without errors follow each other, or -1',
    check(input, out) {
      const { start } = readStream(input);
      return out.start === start ? null : `start ${out.start}, the first pair begins at ${start}`;
    },
  },
  'a-block-every-26-bits': {
    title: 'there is one step a whole block from the start on, in turn, with the syndrome of the bits that came in',
    check(input, out) {
      const S = out.steps, { steps } = readStream(input);
      if (!Array.isArray(S) || S.length !== steps.length) return `${S?.length} blocks, the stream holds ${steps.length}`;
      for (let k = 0; k < S.length; k++) {
        const bad = eventError(EVENTS, 'block', S[k], `step ${k}`);
        if (bad) return bad;
        const w = steps[k];
        if (S[k].at !== w.at || S[k].block !== w.block || S[k].syndrome !== w.syndrome) return `step ${k}: block ${S[k].block} at ${S[k].at} with the syndrome ${S[k].syndrome}, not ${w.block} at ${w.at} with ${w.syndrome}`;
      }
      return null;
    },
  },
  'only-short-bursts-repaired': {
    title: 'a block is good without errors, repaired where one burst of up to repair bits explains its syndrome, and lost otherwise',
    check(input, out) {
      const { steps } = readStream(input), at = steps.findIndex((w, k) => out.steps?.[k]?.state !== w.state || out.steps[k].data !== w.data);
      return at < 0 ? null : `step ${at}: ${out.steps?.[at]?.state} with the data ${out.steps?.[at]?.data}, not ${steps[at].state} with ${steps[at].data}`;
    },
  },
  'station-name-and-losses': {
    title: 'station, name and lost are read off the blocks that came through',
    check(input, out) {
      const w = readStream(input);
      return out.station === w.station && out.name === w.name && out.lost === w.lost ? null : `station ${out.station} "${out.name}", ${out.lost} lost, not ${w.station} "${w.name}", ${w.lost}`;
    },
  },
};

const KINDS = ['A', 'B', 'C', 'C2', 'D'];

/** Whether an answer names, mends and spells as a case says. */
const sameRun = (o, e) => `${o.steps.map((s) => KINDS.indexOf(s.block))}` === `${e.kinds}` && `${o.steps.map((s) => s.data)}` === `${e.datas}` && `${[o.station, o.lost]}` === `${e.told}` && o.name === String.fromCharCode(...e.name ?? []);

export const ORACLES = {
  'rows-of-the-check-matrix': {
    title: 'every syndrome added up from the check matrix and every burst looked up in a table, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const e = c.expect ?? {}, w = readStream(c.input);
      if (e.ones?.join('') !== c.input.bits) return 'ones are not the bits of the input';
      const data = w.steps.map((s) => parseInt(c.input.bits.slice(s.at, s.at + 16), 2));
      return e.start === w.start && `${e.at}` === `${w.steps.map((s) => s.at)}` && `${e.syndromes}` === `${w.steps.map((s) => s.syndrome)}` && `${e.words}` === `${data}` && e.repair_of === c.input.repair && sameRun(w, e)
        ? null : `expects blocks at ${e.at} with the syndromes ${e.syndromes}, the check matrix gives ${w.steps.map((s) => s.syndrome)}`;
    },
    matchesCase(c, out) {
      const good = out.steps.every((s, k) => s.at === c.expect.at[k] && s.syndrome === c.expect.syndromes[k] && s.state === (c.expect.datas[k] < 0 ? 'lost' : s.syndrome === WORDS[KINDS[c.expect.kinds[k]]] ? 'good' : 'repaired')) && sameRun(out, c.expect);
      return out.start === c.expect.start && out.steps.length === c.expect.at.length && good ? null : `start ${out.start} and the syndromes ${out.steps.map((s) => s.syndrome)}, expected ${c.expect.start} and ${c.expect.syndromes}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, start: c.expect.start + 1 } }; },
  },
};

export const ADAPTERS = {
  'blocks-read': {
    title: 'one block per frame: its place, the word expected, the syndrome found, the data and what became of it',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, k) => {
        const bad = eventError(EVENTS, 'block', s, `trace step ${k}`);
        if (bad) throw new Error(bad);
        return { at: s.at, block: s.block, syndrome: s.syndrome, data: s.data, state: s.state };
      });
    },
  },
};
