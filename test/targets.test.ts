// The arithmetic of the phone check (scripts/lib/audit-targets.mjs, rule
// project.one-control-one-code-block): kinds are derived from addresses, a finding names its control,
// and the list only ever covers what it says. The browser half proves itself on planted pages.
import { describe, expect, it } from 'vitest';
import { type Allowed, config, judge, kindOf, onePerKind } from '../scripts/lib/audit-targets.mjs';

const low = (role: string) => ({ role, size: '80x28', says: 'Go' });
const none = { small: [], text: [], over: 0 };

describe('the kinds of a site\'s pages', () => {
  it('leaves the ids out of an address', () => {
    expect(['#/', '#/flow?g=1', '#/p/dijkstra?seed=1', '#/feynman/III/01', 'papers/', 'papers/quicksort/', 'p/heapsort/'].map(kindOf))
      .toEqual(['#/', '#/flow', '#/p/*', '#/feynman/*/*', 'papers', 'papers/*', 'p/*']);
  });
  it('takes the first page of each kind', () => {
    expect(onePerKind(['#/', '#/p/heapsort', '#/p/quicksort', '#/c/sorting', '#/c/sorting/quicksort'])).toEqual(['#/', '#/p/heapsort', '#/c/sorting', '#/c/sorting/quicksort']);
  });
});

describe('what the phone check refuses', () => {
  it('names a low control, a small text and a sideways scroll', () => {
    expect(judge({ small: [low('button.x'), low('button.x')], text: [{ role: 'input.y', size: '14px', says: 'q' }], over: 12 }, '#/', []))
      .toEqual(['2 button.x under 44 px: 80x28 "Go", 80x28 "Go"', 'input.y types at 14px, under 16 px: "q"', 'the page scrolls sideways by 12 px']);
    expect(judge(none, '#/', [])).toEqual([]);
  });
  it('allows what the list says, on that kind of page, and no more', () => {
    const allowed: Allowed[] = [{ kind: '#/flow', role: 'button.port', max: 1, because: 'x' }];
    const used = new Set<Allowed>();
    expect(judge({ ...none, small: [low('button.port')] }, '#/flow', allowed, used)).toEqual([]);
    expect([...used]).toEqual(allowed);
    expect(judge({ ...none, small: [low('button.port'), low('button.port')] }, '#/flow', allowed)[0]).toContain('2 button.port under 44 px, and the list allows 1');
    expect(judge({ ...none, small: [low('button.port')] }, '#/p/*', allowed)).toHaveLength(1);
  });
  it('keeps a reason beside every allowance', () => {
    for (const a of config.allowed) expect(a.because.length, `${a.kind} ${a.role}`).toBeGreaterThan(20);
  });
});
