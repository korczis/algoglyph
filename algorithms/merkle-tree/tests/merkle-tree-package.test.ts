// The Merkle tree's package, run from its file, against the plate's kernel (its blocks, copy and
// log recorded as the kernel makes them), the plate's tree and chain functions, and an oracle
// written here over node:crypto's SHA-256; then its refusals and the lies its check must refuse.
import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { defaultParams, simulate } from '../../../src/engines/systems/sim';
import * as M from '../../../src/kernels/systems/_merkle';
import { kernel } from '../../../src/kernels/systems/merkle-tree';
import { checkFile, example, ints, runFile } from '../../../test/support/package';

const seen = vi.hoisted(() => ({ builds: [] as number[][][], log: [] as number[][] }));
vi.mock('../../../src/kernels/systems/_merkle', async (original) => {
  const m = await original<typeof import('../../../src/kernels/systems/_merkle')>();
  return {
    ...m,
    build(blocks: number[][]) {
      seen.builds.push(blocks.map((b) => b.map((w) => w >>> 0)));
      return m.build(blocks);
    },
    append(chain: M.Link[], payload: number[]) {
      seen.log.push([...payload]);
      m.append(chain, payload);
    },
  };
});

const NAME = 'merkle-tree';

interface Request {
  blocks: number[][]; copy: number[][]; log: number[][]; tamper: string; entry: number;
}
interface Output {
  root: string; copy_root: string; repaired_root: string; depth: number; compared: number;
  all_digests: number; transferred: number[]; proofs: string[][]; heads: string[];
  found_alone: number; found: number;
}

async function runChecked(req: Request): Promise<Output> {
  const { output, check } = await runFile(NAME, req);
  expect(check, 'its own check holds').toBe(true);
  return output as unknown as Output;
}

const hexOf = (d: ArrayLike<number>) => Array.from(d, (w) => w.toString(16).padStart(8, '0')).join('');

/** One run of the plate's kernel, with the data it drew. */
function plateRun(depth: number, changed: number, tamper: string, seed: number) {
  seen.builds.length = 0; seen.log.length = 0;
  const { result } = simulate(kernel, defaultParams(kernel, { depth, changed, tamper }), seed);
  return { result, blocks: seen.builds[0], copy: seen.builds[1], log: seen.log.map((e) => [...e]) };
}

// ---- the oracle: byte strings and node:crypto, by recursion over hexadecimal digests ----------

const words = (ws: number[]) => ws.map((w) => w.toString(16).padStart(8, '0')).join('');
const sha = (hex: string) => createHash('sha256').update(Buffer.from(hex, 'hex')).digest('hex');
const leafOf = (i: number, b: number[]) => sha(`6c656166${words([i, ...b])}`);
const pairOf = (l: string, r: string) => sha(l.slice(0, 32) + r.slice(0, 32));

function oracleRoot(blocks: number[][], lo = 0, hi = blocks.length): string {
  if (hi - lo === 1) return leafOf(lo, blocks[lo]);
  const mid = (lo + hi) / 2;
  return pairOf(oracleRoot(blocks, lo, mid), oracleRoot(blocks, mid, hi));
}

/** Digests compared by a recursive descent into every range whose words differ. */
function oracleCompared(a: number[][], b: number[][], lo = 0, hi = a.length): number {
  const equal = words(a.slice(lo, hi).flat()) === words(b.slice(lo, hi).flat());
  if (hi - lo === 1 || equal) return 1;
  const mid = (lo + hi) / 2;
  return 1 + oracleCompared(a, b, lo, mid) + oracleCompared(a, b, mid, hi);
}

function oracleHeads(log: number[][]): string[] {
  let prev = '0'.repeat(64);
  return log.map((e) => (prev = sha(prev.slice(0, 32) + words(e))));
}

function holdsToOracle(req: Request, out: Output) {
  const n = req.blocks.length;
  expect(out.root).toBe(oracleRoot(req.blocks));
  expect(out.copy_root).toBe(oracleRoot(req.copy));
  expect(out.repaired_root).toBe(out.root);
  expect(out.depth).toBe(Math.log2(n));
  expect(out.all_digests).toBe(2 * n - 1);
  expect(out.compared).toBe(oracleCompared(req.blocks, req.copy));
  const differing = req.blocks.flatMap((b, i) => (words(b) === words(req.copy[i]) ? [] : [i]));
  expect(out.transferred).toEqual(differing);
  expect(out.proofs.length).toBe(n);
  out.proofs.forEach((path, i) => {
    expect(path.length).toBe(out.depth);
    const top = path.reduce((d, s, l) => ((i >> l) & 1 ? pairOf(s, d) : pairOf(d, s)), leafOf(i, req.blocks[i]));
    expect(top, `the proof of block ${i}`).toBe(out.root);
  });
  expect(out.heads).toEqual(oracleHeads(req.log));
  expect(out.found_alone).toBe(req.tamper === 'edit' ? req.entry : -1);
  expect(out.found).toBe(req.tamper === 'none' ? -1 : req.entry);
}

/** What the plate's own functions compute on the same request. */
function plateFunctions(req: Request) {
  const tree = M.build(req.blocks);
  const chain: M.Link[] = [];
  for (const e of req.log) M.append(chain, [...e]);
  const heads = chain.map((x) => hexOf(x.hash));
  const anchors = new Map(chain.map((x, i) => [i, x.hash]));
  if (req.tamper !== 'none') chain[req.entry].payload[0] ^= 1;
  if (req.tamper === 'rewrite') {
    for (let i = req.entry; i < chain.length; i++) {
      chain[i].hash = M.linkHash(i ? chain[i - 1].hash : null, chain[i].payload);
    }
  }
  return {
    root: hexOf(M.root(tree)),
    copy_root: hexOf(M.root(M.build(req.copy))),
    proofs: req.blocks.map((_, i) => M.proof(tree, i).map(hexOf)),
    heads,
    found_alone: M.audit(chain),
    found: M.audit(chain, anchors),
  };
}

describe('merkle-tree (algorithm.rhai)', () => {
  it('the reference request is the plate\'s run at its default seed, and agrees with it', async () => {
    const req = await example(NAME) as unknown as Request;
    const plate = plateRun(3, 2, 'rewrite', 4242);
    expect(req.blocks).toEqual(plate.blocks);
    expect(req.copy).toEqual(plate.copy);
    expect(req.log).toEqual(plate.log.slice(0, 6));
    expect(req.entry).toBe(plate.result.tamperedAt);
    const out = await runChecked(req);
    expect(out.transferred).toEqual(plate.result.differing);
    expect(out.compared).toBe(plate.result.hashesCompared);
    expect(out.found).toBe(plate.result.detectedAt);
    expect(out).toMatchObject(plateFunctions(req));
    holdsToOracle(req, out);
  });

  it('agrees with the kernel on its own blocks, log and tampering', async () => {
    for (const [depth, changed, tamper, seed] of [
      [2, 0, 'edit', 1], [2, 4, 'rewrite', 2], [4, 3, 'edit', 4242], [4, 3, 'rewrite', 7],
      [5, 8, 'none', 3], [6, 3, 'rewrite', 5],
    ] as const) {
      const drawn = plateRun(depth, changed, tamper, seed);
      const entry = drawn.result.tamperedAt < 0 ? 0 : drawn.result.tamperedAt;
      const req = { blocks: drawn.blocks, copy: drawn.copy, log: drawn.log, tamper, entry };
      const out = await runChecked(req);
      expect(out.compared, `depth ${depth} seed ${seed}`).toBe(drawn.result.hashesCompared);
      expect(out.transferred).toEqual([...drawn.result.transferred].sort((a, b) => a - b));
      expect(out.found).toBe(drawn.result.detectedAt);
      expect(out).toMatchObject(plateFunctions(req));
      holdsToOracle(req, out);
    }
  });

  it('agrees with node:crypto at the edges: one block, extreme words, the first, a middle and the last entry', async () => {
    const max = 0xffffffff;
    const one = { blocks: [[0, 0, 0, 0, 0, 0]], copy: [[max, max, max, max, max, max]], log: [[max, 0, max, 0]], tamper: 'edit', entry: 0 };
    const out = await runChecked(one);
    expect(out).toMatchObject({ depth: 0, compared: 1, all_digests: 1, transferred: [0], proofs: [[]] });
    holdsToOracle(one, out);
    const w = ints(8 * 6 + 5 * 4, 2 ** 32, 11);
    const blocks = Array.from({ length: 8 }, (_, i) => w.slice(6 * i, 6 * i + 6));
    const log = Array.from({ length: 5 }, (_, i) => w.slice(48 + 4 * i, 52 + 4 * i));
    const copy = blocks.map((b, i) => (i % 3 ? b : b.map((x) => max - x)));
    for (const tamper of ['edit', 'rewrite', 'none']) {
      for (const entry of [0, 2, 4]) {
        const req = { blocks, copy, log, tamper, entry };
        holdsToOracle(req, await runChecked(req));
      }
    }
  });

  it('answers the largest request within the operation limit', async () => {
    const w = ints(64 * 10, 2 ** 32, 3);
    const blocks = Array.from({ length: 64 }, (_, i) => w.slice(6 * i, 6 * i + 6));
    const log = Array.from({ length: 64 }, (_, i) => w.slice(384 + 4 * i, 388 + 4 * i));
    const req = { blocks, copy: blocks.map((b) => b.map((x) => x ^ 1).map((x) => x >>> 0)), log, tamper: 'rewrite', entry: 0 };
    const out = await runChecked(req);
    expect(out.compared).toBe(127);
    holdsToOracle(req, out);
  });

  it('refuses what is not two equal trees, a log and one of its entries', async () => {
    const ok = await example(NAME) as unknown as Request;
    const refused: [Partial<Request>, RegExp][] = [
      [{ blocks: ok.blocks.slice(0, 6), copy: ok.copy.slice(0, 6) }, /power of two/],
      [{ blocks: [], copy: [] }, /power of two/],
      [{ copy: ok.copy.slice(0, 4) }, /as many blocks/],
      [{ blocks: [[1, 2, 3]], copy: [[1, 2, 3]] }, /six integers/],
      [{ copy: ok.copy.map((b) => b.map(() => 2 ** 32)) }, /six integers/],
      [{ blocks: ok.blocks.map((b) => b.map(() => -1)) }, /six integers/],
      [{ blocks: ok.blocks.map((b) => b.map(() => 0.5)) }, /wrong_type/],
      [{ log: [] }, /at least one entry/],
      [{ log: [[1, 2, 3, 4, 5]], entry: 0 }, /four integers/],
      [{ entry: 6 }, /one of the log's/],
      [{ entry: -1 }, /out_of_range/],
      [{ tamper: 'delete' }, /not_an_option/],
      [{ blocks: Array(128).fill(ok.blocks[0]), copy: Array(128).fill(ok.blocks[0]) }, /too_many_items/],
    ];
    for (const [change, why] of refused) {
      await expect(runFile(NAME, { ...ok, ...change }), String(why)).rejects.toThrow(why);
    }
  });

  it('its check refuses planted lies', async () => {
    const req = await example(NAME) as unknown as Request;
    const out = await runChecked(req);
    expect(await checkFile(NAME, req, out)).toBe(true);
    const flip = (s: string, at = 0) => s.slice(0, at) + (s[at] === '0' ? '1' : '0') + s.slice(at + 1);
    const proofs = (f: (p: string[][]) => void) => { const p = out.proofs.map((x) => [...x]); f(p); return { proofs: p }; };
    const lies: Record<string, Partial<Output>> = {
      'a root one digit off': { root: flip(out.root, 63) },
      'the copy\'s root given as the original\'s': { copy_root: out.root },
      'a repair that did not finish': { repaired_root: out.copy_root },
      'a differing block left out': { transferred: [2] },
      'an equal block sent': { transferred: [1, 2, 3] },
      'one digest fewer compared': { compared: out.compared - 1 },
      'a full comparison': { compared: out.all_digests },
      'a wrong depth': { depth: 4 },
      'a wrong size': { all_digests: 16 },
      'a forged sibling': proofs((p) => { p[5][1] = flip(p[5][1]); }),
      'a sibling forged in the half no parent reads': proofs((p) => { p[5][1] = flip(p[5][1], 40); }),
      'two proofs exchanged': proofs((p) => { [p[0], p[1]] = [p[1], p[0]]; }),
      'a proof cut short': proofs((p) => { p[7].pop(); }),
      'a sibling cut short': proofs((p) => { p[3][0] = p[3][0].slice(0, 32); }),
      'a proof left out': proofs((p) => { p.pop(); }),
      'a forged head': { heads: out.heads.map((h, i) => (i === 3 ? flip(h, 40) : h)) },
      'a head left out': { heads: out.heads.slice(1) },
      'a rewrite found with no anchor': { found_alone: req.entry },
      'the break found one entry late': { found: req.entry + 1 },
      'the tampering missed': { found: -1 },
    };
    for (const [what, lie] of Object.entries(lies)) {
      expect(await checkFile(NAME, req, { ...out, ...lie }), what).toBe(false);
    }
  });
});
