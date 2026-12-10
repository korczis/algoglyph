// A flow block inferred from a result schema whose leaves are nullable (scripts/lib/algo.mjs):
// the runtime's describe() writes a scalar leaf as its type or null, because one reference output
// cannot show that a field is never absent. The flow reads such a leaf as its non-null type, so
// a package keeps its readouts and series ports; an unconstrained item ({}) carries no number and
// gives no series port.
import { describe, expect, it } from 'vitest';
// @ts-expect-error -- plain ESM shared with the node tooling
import * as algo from '../scripts/lib/algo.mjs';

const cap = (output: Record<string, unknown>) => ({
  id: 'algoglyph.x', contract_version: 1,
  input_schema: { properties: { keys: { type: 'array', items: { type: 'integer' } } }, required: ['keys'] },
  output_schema: { properties: output },
  cell: { params: [], views: [], origin: { kind: 'rhai', path: 'algorithms/x/algorithm.rhai', entry: 'x', digest: 'd', check: true }, contract_digest: 'c' },
});

describe('a flow block from nullable result leaves', () => {
  it('reads ["integer", "null"] and ["number", "null"] as numbers: readouts and series ports', () => {
    const f = algo.inferFlow(cap({
      comparisons: { type: ['integer', 'null'] },
      mean: { type: ['number', 'null'] },
      sorted: { type: 'array', items: { type: ['integer', 'null'] } },
      label: { type: ['string', 'null'] },
    }));
    expect(f.block).toBe(true);
    expect(f.outputs).toEqual([
      { id: 'readouts', label: 'Readouts', kind: 'record', fields: ['comparisons', 'mean'] },
      { id: 'sorted', label: 'Sorted', kind: 'series', unit: '1', index: '1' },
    ]);
  });
  it('gives no port for a null-only leaf, an unconstrained leaf or a list of unconstrained items', () => {
    const f = algo.inferFlow(cap({ cost: {}, gone: { type: ['null'] }, events: { type: 'array', items: {} }, n: { type: ['integer', 'null'] } }));
    expect(f.outputs).toEqual([{ id: 'readouts', label: 'Readouts', kind: 'record', fields: ['n'] }]);
    expect(algo.inferFlow(cap({ cost: {}, events: { type: 'array', items: {} } }))).toEqual({ block: false, reason: 'the result has no numeric field for a port' });
  });
});
