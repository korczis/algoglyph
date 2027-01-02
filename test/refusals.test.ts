// A refused request names the precondition it breaks (issue #56, rule project.algorithm-contract):
// the link is derived (scripts/lib/refusals.mjs), embedded in the runtime, and judged here through
// the lab module, the one the page, the service worker and WebMCP answer with. The native server
// runs the same runtime (crates/algoglyph-runtime/src/refusals.rs has its tests).
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { CapabilityHost } from '../src/core/capability-host';
import { asked, derive, judgeAnswer, judgeRows, listed, matches, REFUSALS, refusalControls, refusalErrors, rowOf, thrown, UNNAMED, writeRefusals } from '../scripts/lib/refusals.mjs';
import type { AskedRequest } from '../scripts/lib/refusals.mjs';

const lab = new CapabilityHost((await WebAssembly.instantiate(readFileSync('src/wasm/algoglyph_lab.wasm'), {})).instance.exports);
const json = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const idsOfContract = (id: string): string[] => json(`algorithms/${id}/contract.json`).declarations.contract.preconditions.map((p: { id: string }) => p.id);
/** The preconditions a refusal names in its fixed form, `[precondition a or b: …]`. */
const named = (message: string): string[] => /\[precondition ([a-z0-9-]+(?: or [a-z0-9-]+)*): /.exec(message)?.[1].split(' or ') ?? [];
const ask = (id: string, input: unknown) => {
  const r = lab.call(`algoglyph_${id}`, input as Record<string, unknown>);
  return r.isError ? (JSON.parse(r.text) as { error: { reason: string; field: string | null; message: string } }).error : null;
};

describe('a refusal of a contracted package', () => {
  it('names the precondition a negative cost breaks, in the page as on the native server', () => {
    const e = ask('dijkstra', { edges: [{ from: 'A', to: 'B', cost: -1 }], start: 'A', target: 'B' })!;
    expect(e.reason).toBe('refused_by_algorithm');
    expect(named(e.message)).toEqual(['non-negative-costs']);
  });

  const packages = readdirSync('algorithms').filter((id) => existsSync(`algorithms/${id}/cases.json`) && existsSync(`algorithms/${id}/algorithm.rhai`));
  const waiting = listed('.', UNNAMED);

  it('names one the request really breaks, for every refused request the packages hold', () => {
    const wrong: string[] = [];
    let seen = 0;
    for (const id of packages) {
      const ids = idsOfContract(id), own = `algorithms/${id}/tests/requests.json`;
      const requests: AskedRequest[] = [...(json(`algorithms/${id}/cases.json`).refused ?? []),
        ...(existsSync(own) ? json(own).requests.filter((r: AskedRequest) => r.refused) : [])];
      for (const r of requests) {
        seen++;
        wrong.push(...judgeAnswer(r, ids, ask(id, asked(r)), waiting.includes(id)).map((w) => `${id} ${w}`));
      }
    }
    expect(wrong).toEqual([]);
    expect(seen).toBeGreaterThan(300);
  }, 120_000);

  it('is the package\'s own: an answer, a crash, another precondition and another text are each an error', () => {
    const ids = ['weighted-digraph', 'non-negative-costs'];
    const input = { edges: [{ from: 'A', to: 'B', cost: -1 }], start: 'A', target: 'B' };
    const e = (reason: string, message: string) => ({ reason, message });
    const by = { id: 'r', input, validator: 'non-negative-costs' }, text = { id: 'r', input, refused: 'low' };
    const names = (id: string) => e('refused_by_algorithm', `low [precondition ${id}: It holds.]`);
    const first = (r: object, answer: ReturnType<typeof e> | null, waits = false) => judgeAnswer(r as AskedRequest, ids, answer, waits)[0];
    expect([first(by, names('non-negative-costs')), first(text, names('weighted-digraph or non-negative-costs'))]).toEqual([undefined, undefined]);
    expect(first(by, null)).toContain('the package answers it');
    expect(first(by, e('script_error', 'Array index 0 out of bounds'))).toContain('the script crashes');
    expect(first(by, names('weighted-digraph'))).toContain('names weighted-digraph, breaks non-negative-costs');
    expect(first(text, e('refused_by_algorithm', 'low'))).toContain('names nothing');
    expect(first(text, e('wrong_type', 'expected number [precondition non-negative-costs: It holds.]'))).toContain('the file states "low"');
    expect(first({ ...text, schema: 'expected number' }, e('wrong_type', 'expected number [precondition non-negative-costs: It holds.]'))).toBeUndefined();
    // a package on its way may name nothing yet, and still has to refuse
    expect([first(by, e('wrong_type', 'm'), true), first(by, null, true)]).toEqual([undefined, 'r: the package answers it']);
    // no precondition speaks of the operation limit
    expect(first({ ...text, refused: 'too long' }, e('operation_limit', 'too long'))).toBeUndefined();
  });

  it('names nothing for a field the request may not have', () => {
    const e = ask('dijkstra', { edges: [], start: 'A', target: 'A', colour: 1 })!;
    expect([e.reason, named(e.message)]).toEqual(['unknown_field', []]);
  });
});

describe('the derived link', () => {
  it('reads every thrown text, its interpolations as placeholders, and no comment', () => {
    const source = '// throw "not this";\nthrow "a \\"b\\"";\nthrow `two ${x} of ${m[i]}`;\nthrow "a \\"b\\"";';
    expect(thrown(source)).toEqual(['a "b"', 'two ${} of ${}']);
    expect(thrown('throw `n is ${x}, not ${ #{a: 1}.a }`;')).toEqual(['n is ${}, not ${}']);
  });

  it('matches a message by the fixed parts of its text, in order', () => {
    expect([matches('a', 'a'), matches('a', 'ab'), matches('${} of ${}', '1 of 2'), matches('x ${} y ${} z', 'x 1 z'), matches('x ${}', 'y 1'), matches('a${}a', 'a')])
      .toEqual([true, false, true, false, false, false]);
  });

  it('fills a repeated list as the coverage tool does', () => {
    expect(asked({ input: { a: { b: [1, 2] } }, repeat: { '/a/b': 5 } })).toEqual({ a: { b: [1, 2, 1, 2, 1] } });
    expect(asked({ input: { a: 1 } })).toEqual({ a: 1 });
  });

  it('gives a package with one precondition no row, unless a throw refuses what the contract allows', () => {
    const input = { edges: [{ from: 'A', to: 'B', cost: 1 }], start: 'A', target: 'B' };
    const bad = { ...input, edges: [{ from: 'A', to: 'B', cost: -1 }] };
    expect(rowOf(['non-negative-costs'], 'throw "low";', input, [{ input: bad, refused: 'low' }]).row).toBeNull();
    expect(rowOf(['non-negative-costs'], 'throw "low";', input, [{ input, refused: 'low' }]).row).toEqual({ throws: { low: [] } });
    expect(rowOf(['weighted-digraph', 'non-negative-costs'], 'throw "low"; throw "gone";', input, [{ input: bad, refused: 'low' }]).errors.join())
      .toContain('reaches the throw "gone"');
  });

  it('is what the committed rows say, and each planted defect is refused', () => {
    expect(refusalErrors('.')).toEqual([]);
    for (const c of refusalControls('.')) expect(c.refused, `${c.name}: ${c.errors.join(' | ')}`).toBe(true);
  });

  it('lets a package on its way wait for its row, and no other', () => {
    const tree = { rows: { p: { fields: { a: 'x' } } }, errors: ['p: no request reaches it'] };
    expect(judgeRows(tree, {}, ['p', 'not-here-yet'])).toEqual([]);
    expect(judgeRows(tree, {}, [])).toHaveLength(2);
  });
});

describe('npm run contract', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ag-refusals-'));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it('writes the rows and takes a package that has one out of the waiting list', () => {
    for (const d of ['algorithms', 'config', 'crates/algoglyph-runtime/src']) mkdirSync(join(dir, d), { recursive: true });
    cpSync('algorithms/dijkstra', join(dir, 'algorithms/dijkstra'), { recursive: true });
    writeFileSync(join(dir, UNNAMED), '# why\ndijkstra\nnot-here-yet # later\n');
    const { rows, pruned, errors } = writeRefusals(dir);
    expect([Object.keys(rows), pruned, errors]).toEqual([['dijkstra'], ['dijkstra'], []]);
    expect(readFileSync(join(dir, UNNAMED), 'utf8')).toBe('# why\nnot-here-yet # later\n');
    expect(json(join(dir, REFUSALS))).toEqual({ dijkstra: derive('.').rows.dijkstra });
    expect(writeRefusals(dir).pruned).toEqual([]);
    expect(refusalErrors(dir)).toEqual([]);
  });
});
