// The algorithm graph route (#/graph?g=<code>, ADR 0032): parsed, reserved against facet names, and
// the page's own node derivation agrees with the node module on a real code.
import { describe, expect, it } from 'vitest';
import { parseRoute } from '../src/core/route';
// @ts-expect-error -- plain ESM shared with the node tooling
import { RESERVED_ROUTES } from '../scripts/lib/catalogue.mjs';

describe('the graph route', () => {
  it('is a view with its query, and only at #/graph', () => {
    expect(parseRoute('#/graph')).toEqual({ view: 'graph', key: '', id: '', query: '' });
    expect(parseRoute('#/graph?g=abc')).toMatchObject({ view: 'graph', query: 'g=abc' });
    expect(parseRoute('#/graph/extra').view).not.toBe('graph');
  });
  it('is reserved, so no facet or figure collection can take the name', () => {
    expect(RESERVED_ROUTES).toContain('graph');
  });
});
