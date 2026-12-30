// The browser gate's full screen (scripts/lib/audit-fullscreen.mjs) on a page that enters late, drops
// out by itself, refuses to leave or stays: each is a finding, and none ends the gate.
import { afterEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error -- plain ESM without types
import { enterFull, leaveFull, proveDropOut } from '../scripts/lib/audit-fullscreen.mjs';

/** A page whose F toggles full screen, and whose functions run here. */
function page(exit: 'leaves' | 'stays' | 'refuses' = 'leaves', key = true) {
  const doc = {
    fullscreenElement: null as { id: string } | null,
    exitFullscreen: () => {
      if (exit === 'refuses' || !doc.fullscreenElement) return Promise.reject(new Error('Document not active'));
      if (exit === 'leaves') doc.fullscreenElement = null;
      return Promise.resolve();
    },
  };
  vi.stubGlobal('document', doc);
  const p = {
    keyboard: { press: async () => { if (key) doc.fullscreenElement = doc.fullscreenElement ? null : { id: 'plate-view' }; } },
    evaluate: async (f: () => unknown) => f(),
    waitForFunction: async (f: (a: unknown) => unknown, arg: unknown) => { if (!f(arg)) throw new Error('timeout'); },
  };
  return { p, doc };
}
afterEach(() => { vi.unstubAllGlobals(); });

describe('full screen in the browser gate', () => {
  it('is entered by the key and left', async () => {
    const { p, doc } = page();
    expect(await enterFull(p, 'plate-view', 10)).toBe(true);
    expect(await leaveFull(p)).toBeNull();
    expect(doc.fullscreenElement).toBeNull();
  });
  it('says when the key brings none', async () => {
    const { p } = page('leaves', false);
    expect(await enterFull(p, 'plate-view', 10)).toBe(false);
    expect(await proveDropOut(p, 'plate-view', 10)).toBe('negative control: F did not enter full screen');
  });
  it('reports a page that dropped out, where the old step crashed', async () => {
    const { p, doc } = page();
    await enterFull(p, 'plate-view', 10);
    doc.fullscreenElement = null;
    await expect(doc.exitFullscreen()).rejects.toThrow('Document not active');
    expect(await leaveFull(p)).toBe('the page dropped out of full screen by itself');
    expect(await proveDropOut(p, 'plate-view', 10)).toBeNull();
  });
  it('reports a page that refuses to leave, and one that stays', async () => {
    for (const [kind, says] of [['refuses', 'did not leave full screen (refused: Document not active)'], ['stays', 'is still in full screen']] as const) {
      const { p } = page(kind);
      await enterFull(p, 'plate-view', 10);
      expect(await leaveFull(p)).toContain(says);
    }
  });
});
