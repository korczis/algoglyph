// What a finger does on a canvas (src/core/touch.ts), and the plate in full screen where the browser
// has none (src/core/full-screen.ts).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { keepTouch, touchFor } from '../src/core/touch';

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

describe('touchFor', () => {
  const press = () => {};
  it('leaves the finger to the page where the picture takes none', () => {
    expect(touchFor({ mode: '2d' }, {})).toBe('auto');
    expect(touchFor({ mode: 'webgl' }, { pressed: press }, false)).toBe('auto');
  });
  it('keeps up and down for the page where the picture is pressed, dragged or turned', () => {
    expect(touchFor({ mode: '2d' }, { pressed: press })).toBe('pan-y');
    expect(touchFor({ mode: '2d' }, { dragged: press })).toBe('pan-y');
    expect(touchFor({ mode: 'webgl' }, {})).toBe('pan-y');
  });
});

describe('keepTouch', () => {
  it('gives every canvas back what it had when p5 has written over it, and lets the other hooks run', async () => {
    const canvases = ['pan-y', 'none', ''].map((touchAction) => ({ style: { touchAction } }));
    vi.stubGlobal('document', { querySelectorAll: () => canvases });
    const ran: string[] = [];
    const p = { touchActionsDisabled: false, seen: 'mine', async _runLifecycleHook(name: string) { ran.push(`${name} ${this.seen}`); } };
    keepTouch(p as never);
    expect(p.touchActionsDisabled).toBe(true);
    for (const c of canvases) c.style.touchAction = 'none';
    await p._runLifecycleHook('predraw');
    expect(canvases.map((c) => c.style.touchAction)).toEqual(['none', 'none', 'none']);
    await p._runLifecycleHook('postsetup');
    expect(canvases.map((c) => c.style.touchAction)).toEqual(['pan-y', 'none', '']);
    expect(ran).toEqual(['predraw mine', 'postsetup mine']);
  });
});
