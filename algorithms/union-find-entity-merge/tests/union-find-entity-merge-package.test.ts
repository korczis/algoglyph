// The Rhai package of union-find-entity-merge (algorithm.rhai, IR-strings-09), run from its file,
// against the plate's kernel on the plate's own records and against an oracle written here: the
// clusters by a flood of smallest labels over the matches until nothing changes, and each merging
// match found by asking that flood whether the pairs taken before it already joined its records.
// Neither uses a union-find.
import { describe, expect, it } from 'vitest';
import { makeGraph, type Graph } from '../../../src/engines/graph/graph';
import { defaultParams, E, OP, trace } from '../../../src/engines/graph/trace';
import { kernel } from '../../../src/kernels/graph/union-find-entity-merge';
import { checkFile, example, ints, runFile } from '../../../test/support/package';

const ID = 'union-find-entity-merge';
const PLATE = { n: 14, seed: 4242, threshold: 0.45 };

type Pair = [number, number];
interface Request { entities: number[]; pairs: Pair[]; similarity: number[]; threshold: number }
interface Output {
  comp: number[]; resolved: number; merges: number[]; matches: number; scans: number;
  together: number; alike: number; both: number; precision: number; recall: number;
}

const requestOf = (g: Graph, threshold: number): Request => ({
  entities: g.truth, pairs: g.eu.map((a, e): Pair => [a, g.ev[e]]), similarity: g.w, threshold,
});

async function runs(request: Request): Promise<Output> {
  const { output, check } = await runFile(ID, request);
  expect(check, 'its own check').toBe(true);
  return output as unknown as Output;
}

/** The kernel on the same records: its result, its scans and its merging matches in order. */
function kernelRun(g: Graph, threshold: number, seed: number) {
  const t = trace(kernel, g, { s: g.s, t: g.t, p: { ...defaultParams(kernel), threshold } }, seed);
  expect(t.truncated).toBe(false);
  const merges: number[] = [];
  for (let k = 0; k < t.length; k++) {
    if (t.events[5 * k] === OP.edge && t.events[5 * k + 2] === E.tree) merges.push(t.events[5 * k + 1]);
  }
  return { result: t.result!, scans: t.counts.scans, merges };
}

/** Each record's smallest reachable record: labels lowered across the pairs until none moves. */
function flood(n: number, pairs: readonly Pair[]): number[] {
  const label = Array.from({ length: n }, (_, v) => v);
  for (let moved = true; moved;) {
    moved = false;
    for (const [a, b] of pairs) {
      const low = Math.min(label[a], label[b]);
      if (label[a] !== low || label[b] !== low) { label[a] = low; label[b] = low; moved = true; }
    }
  }
  return label;
}

function oracle({ entities, pairs, similarity, threshold }: Request) {
  const n = entities.length;
  const taken = pairs.map((p, i) => ({ p, i, w: similarity[i] })).filter((x) => x.w >= threshold)
    .sort((x, y) => y.w - x.w || x.i - y.i);
  const merges = taken.filter(({ p: [a, b] }, k) => {
    const label = flood(n, taken.slice(0, k).map((x) => x.p));
    return label[a] !== label[b];
  }).map((x) => x.i);
  const label = flood(n, taken.map((x) => x.p));
  let together = 0; let alike = 0; let both = 0;
  for (let b = 0; b < n; b++) {
    for (let a = 0; a < b; a++) {
      together += Number(label[a] === label[b]);
      alike += Number(entities[a] === entities[b]);
      both += Number(label[a] === label[b] && entities[a] === entities[b]);
    }
  }
  return { label, merges, matches: taken.length, together, alike, both };
}

/** Every cluster renamed by its smallest record, so two namings of one partition are equal. */
const canonical = (comp: number[]) => comp.map((c) => comp.indexOf(c));

function agreesWithOracle(out: Output, request: Request): void {
  const { label, ...counts } = oracle(request);
  expect(canonical(out.comp)).toEqual(label);
  expect(out).toMatchObject(counts);
  expect(out.resolved).toBe(new Set(label).size);
  expect(out.precision).toBe(counts.together ? counts.both / counts.together : 1);
  expect(out.recall).toBe(counts.alike ? counts.both / counts.alike : 1);
}

const reference = () => requestOf(makeGraph('records', PLATE.n, PLATE.seed), PLATE.threshold);

describe('union-find-entity-merge (algorithm.rhai)', () => {
  it('its reference request is the plate\'s 14 records, resolved as the kernel resolves them', async () => {
    expect(await example(ID)).toEqual(reference());
    const out = await runs(reference());
    // read off the names: pradrari / prdarari (0.38) and quizen / quiezn (0.27) stay apart
    expect(out.comp).toEqual([0, 1, 2, 3, 4, 0, 0, 0, 2, 0, 10, 4, 0, 13]);
    expect(out).toMatchObject({ resolved: 7, matches: 8, scans: 20, together: 17, alike: 20, both: 17 });
    expect(out.precision).toBe(1);
    expect(out.recall).toBe(0.85);
    const k = kernelRun(makeGraph('records', PLATE.n, PLATE.seed), PLATE.threshold, PLATE.seed);
    expect(out).toMatchObject({ ...k.result, scans: k.scans, merges: k.merges });
  });

  it('agrees with the kernel and the oracle on the plate\'s records at every size and threshold', async () => {
    for (const n of [4, 14, 36, 160]) {
      for (const seed of [4242, 7]) {
        const g = makeGraph('records', n, seed);
        for (const threshold of [0.2, 0.3, 0.45, 0.9]) {
          const request = requestOf(g, threshold);
          const out = await runs(request);
          const k = kernelRun(g, threshold, seed);
          expect(out, `n ${n} seed ${seed} threshold ${threshold}`)
            .toMatchObject({ ...k.result, scans: k.scans, merges: k.merges });
          agreesWithOracle(out, request);
        }
      }
    }
  });

  it('agrees with the oracle on random pairs with ties, repeats and either order', async () => {
    let skipped = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const n = 12;
      const r = ints(3 * 24 + n, 1 << 20, seed).map((x) => x >> 4);
      const pairs = Array.from({ length: 24 }, (_, i): Pair => {
        const a = r[3 * i] % n;
        return [a, (a + 1 + (r[3 * i + 1] % (n - 1))) % n];
      });
      const similarity = pairs.map((_, i) => (r[3 * i + 2] % 5) / 4);
      const request = { entities: r.slice(72).map((x) => x % 4), pairs, similarity, threshold: 0.5 };
      const out = await runs(request);
      skipped += out.matches - out.merges.length;
      agreesWithOracle(out, request);
    }
    expect(skipped, 'some matches fell inside a cluster').toBeGreaterThan(0);
  });

  it('chains two entities through a record that resembles both, and a higher threshold does not', async () => {
    const request: Request = {
      entities: [0, 0, 1], pairs: [[0, 1], [1, 2], [0, 2]], similarity: [0.9, 0.5, 0.1], threshold: 0.5,
    };
    expect(await runs(request)).toMatchObject({ comp: [0, 0, 0], merges: [0, 1], precision: 1 / 3, recall: 1 });
    expect(await runs({ ...request, threshold: 0.51 }))
      .toMatchObject({ comp: [0, 0, 2], merges: [0], precision: 1, recall: 1 });
  });

  it('leaves every record alone with no pairs, and one record is one entity', async () => {
    expect(await runs({ entities: [5, 5, 6], pairs: [], similarity: [], threshold: 0.45 }))
      .toMatchObject({ comp: [0, 1, 2], resolved: 3, merges: [], precision: 1, recall: 0 });
    expect(await runs({ entities: [9], pairs: [], similarity: [], threshold: 0 }))
      .toMatchObject({ comp: [0], resolved: 1, precision: 1, recall: 1 });
  });

  it('resolves 200 records from 4,000 pairs, the most it accepts, within the engine\'s limits', async () => {
    const r = ints(12_200, 1 << 20, 3).map((x) => x >> 4);
    const pairs = Array.from({ length: 4000 }, (_, i): Pair => {
      const a = r[3 * i] % 200;
      return [a, (a + 1 + (r[3 * i + 1] % 199)) % 200];
    });
    const similarity = pairs.map((_, i) => (r[3 * i + 2] % 101) / 100);
    const request = { entities: r.slice(12_000).map((x) => x % 60), pairs, similarity, threshold: 0.97 };
    const out = await runs(request);
    expect(out.merges.length).toBeGreaterThan(50);
    agreesWithOracle(out, request);
    // every pair a match: the check's own walk over the merging forest at its longest
    const all = await runs({ ...request, threshold: 0 });
    expect(all).toMatchObject({ matches: 4000, resolved: new Set(flood(200, pairs)).size });
  });

  it('refuses no records, a bad entity, a bad pair, similarity or threshold, each by its reason', async () => {
    const ok: Request = { entities: [0, 0, 1], pairs: [[0, 1]], similarity: [0.9], threshold: 0.5 };
    await runs(ok);
    const refused: [Partial<Record<keyof Request, unknown>>, RegExp][] = [
      [{ entities: [], pairs: [], similarity: [] }, /at least one record/],
      [{ entities: [0, 0.5, 1] }, /expected integer/],
      [{ pairs: [[0, 3]] }, /two different records/],
      [{ pairs: [[-1, 1]] }, /two different records/],
      [{ pairs: [[1, 1]] }, /two different records/],
      [{ pairs: [[0]] }, /two different records/],
      [{ pairs: [[0, 1.5]] }, /expected integer/],
      [{ similarity: [] }, /every pair has one similarity/],
      [{ similarity: [1.5] }, /similarity is from 0 to 1/],
      [{ similarity: [-0.1] }, /similarity is from 0 to 1/],
      [{ threshold: 1.5 }, /above the maximum 1/],
      [{ threshold: -0.5 }, /below the minimum 0/],
    ];
    for (const [change, reason] of refused) {
      await expect(runFile(ID, { ...ok, ...change }), JSON.stringify(change)).rejects.toThrow(reason);
    }
  });

  it('its check refuses every planted lie', async () => {
    const request = reference();
    const out = await runs(request);
    expect(await checkFile(ID, request, out)).toBe(true);
    const at = (list: number[], i: number, v: number) => list.map((x, j) => (j === i ? v : x));
    // pairs 1 (0-6) and 0 (0-5) tie at 0.55 and 5-6 is certain: only the earlier one merges
    expect(out.merges).toContain(0);
    expect(out.merges).not.toContain(1);
    const lies: Record<string, Partial<Output>> = {
      'a record moved to another cluster': { comp: at(out.comp, 13, 2) },
      'a record split from its cluster': { comp: at(out.comp, 12, 12) },
      'two clusters under one name': { comp: out.comp.map((c) => (c === 4 ? 2 : c)) },
      'a cluster named by a record outside it': { comp: out.comp.map((c) => (c === 4 ? 13 : c)) },
      'a name that is no record': { comp: out.comp.map((c) => (c === 4 ? 14 : c)) },
      'a record missing': { comp: out.comp.slice(1) },
      'one cluster too few': { resolved: out.resolved - 1 },
      'a merge left out': { merges: out.merges.slice(1) },
      'the later of two tied matches as the merge': { merges: out.merges.map((i) => (i === 0 ? 1 : i)) },
      'the merges out of order': { merges: [...out.merges].reverse() },
      'a merge below the threshold': { merges: [...out.merges.slice(0, -1), 7] },
      'a merge that is no pair': { merges: [...out.merges.slice(0, -1), 20] },
      'a match too many': { matches: out.matches + 1 },
      'a pair not examined': { scans: out.scans - 1 },
      'a wrong count together': { together: out.together + 1 },
      'a wrong count alike': { alike: out.alike - 1 },
      'a wrong count of both': { both: out.both - 1 },
      'a flattered precision': { precision: 0.99 },
      'a flattered recall': { recall: 1 },
    };
    for (const [what, lie] of Object.entries(lies)) {
      expect(await checkFile(ID, request, { ...out, ...lie }), what).toBe(false);
    }
  });
});
