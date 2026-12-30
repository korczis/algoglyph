// Version 1 links stay readable (docs/rfc/0002-flowlink-v2.md §2). The fixture holds the link of
// every example exactly as the editor wrote it before version 2 existed. A fixture that stops
// opening is a broken promise to everyone who saved a link: a node type, port or parameter it
// names was removed. The remedy is a migration in src/flow/graph.ts, never a regenerated fixture.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseRoute } from '../src/core/route';
import { b64url, decodeGraph, parseGraph, serialiseGraph } from '../src/flow/graph';
import { REGISTRY } from '../src/flow/nodes';
import { PRESETS } from '../src/flow/presets';

interface V1Fixture { preset: string; document: string; token: string }
const V1: { written: string; links: V1Fixture[] } = JSON.parse(readFileSync('test/fixtures/flow/v1-links.json', 'utf8'));

describe('version 1 links stay readable (fixtures frozen before version 2 existed)', () => {
  it.each(V1.links)('$preset: the frozen token opens to the frozen document', (f) => {
    const r = decodeGraph(f.token, REGISTRY);
    expect(r.ok).toBe(true);
    const frozen = parseGraph(f.document, REGISTRY);
    expect(frozen.ok).toBe(true);
    if (r.ok && frozen.ok) expect(serialiseGraph(r.doc)).toBe(serialiseGraph(frozen.doc));
  });

  it('every example of that time is still offered; a later one has no version 1 link', () => {
    const now = PRESETS.map((p) => p.id);
    expect(V1.links.map((f) => f.preset).filter((id) => !now.includes(id))).toEqual([]);
    expect(now.filter((id) => !V1.links.some((f) => f.preset === id))).toEqual(['function']);
  });

  it.each(V1.links)('$preset: export and import give the document back', (f) => {
    const r = parseGraph(f.document, REGISTRY);
    expect(r.ok).toBe(true);
    if (r.ok) expect(parseGraph(serialiseGraph(r.doc), REGISTRY)).toEqual(r);
  });

  it('malformed version 1 tokens are refused', () => {
    for (const t of ['%%%', btoa('not json'), 'AAAA', b64url(new TextEncoder().encode('{"schema":"algoglyph.graph/v9"}')), `${V1.links[0].token.slice(0, 40)}`]) {
      expect(decodeGraph(t, REGISTRY).ok, t).toBe(false);
    }
  });

  it('the route hands the link to the editor untouched; a plate route is not a flow route', () => {
    const q = `g=${V1.links[0].token}`;
    expect(parseRoute(`#/flow?${q}`)).toMatchObject({ view: 'flow', query: q });
    expect(parseRoute(`#/p/quicksort?seed=7&${q}`)).toMatchObject({ view: 'plate', id: 'quicksort', seed: 7 });
  });
});
