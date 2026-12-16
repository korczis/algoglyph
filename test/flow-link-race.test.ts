// A held-back flow link write must not undo a navigation (issue #112, Browser gate shard 1):
// after an edit the studio writes its link 300 ms later, and a reader who went to another
// address meanwhile owns it.
import { describe, expect, it } from 'vitest';
import { ownsFlowLink } from '../src/core/route';

describe('ownsFlowLink', () => {
  it('lets the studio rewrite its own link', () => {
    expect(ownsFlowLink('#/flow?preset=fit', 'preset=fit')).toBe(true);
    expect(ownsFlowLink('#/flow?g=ag2.abc&seed=4242', 'g=ag2.abc&seed=4242')).toBe(true);
    expect(ownsFlowLink('#/flow', '')).toBe(true);
  });
  it('refuses once the reader has gone to another flow link', () => {
    expect(ownsFlowLink('#/flow?preset=spectrum', 'g=ag2.abc&seed=4242')).toBe(false);
    expect(ownsFlowLink('#/flow?preset=spectrum', 'preset=fit')).toBe(false);
  });
  it('refuses once the reader has left the flow editor', () => {
    expect(ownsFlowLink('#/', 'preset=fit')).toBe(false);
    expect(ownsFlowLink('#/book', 'preset=fit')).toBe(false);
  });
});
