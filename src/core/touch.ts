// What a finger on a canvas does. p5 sets `touch-action: none` on every canvas of the page after each
// setup, a card's thumbnail included, so one finger on a picture moved nothing: neither the picture,
// where a plate takes no pointer, nor the page. Here a canvas keeps what it asked for.
import type p5 from './p5';
import type { Plate, Sim } from './plate';

/**
 * A picture without a pointer leaves the finger to the page. One that is pressed or dragged takes it
 * sideways and leaves the page its up and down; a plate that draws with the finger asks for more
 * itself (fourier-epicycles, one-euro-filter, a maze while it is played).
 */
export function touchFor(plate: Pick<Plate, 'mode'>, sim: Pick<Sim, 'pressed' | 'dragged'>, interactive = true): 'auto' | 'pan-y' {
  return interactive && (sim.pressed || sim.dragged || plate.mode === 'webgl') ? 'pan-y' : 'auto';
}

/** Called at the end of a p5 setup: every canvas gets back, once p5 has written, what it has now. */
export function keepTouch(p: p5): void {
  const kept = [...document.querySelectorAll('canvas')].map((c) => [c, c.style.touchAction] as const);
  const own = p as unknown as { touchActionsDisabled?: boolean; _runLifecycleHook(name: string): Promise<void> };
  own.touchActionsDisabled = true; // p5's orbitControl would write it again at the first frame
  const run = own._runLifecycleHook.bind(p);
  own._runLifecycleHook = (name) => {
    if (name === 'postsetup') for (const [c, action] of kept) c.style.touchAction = action;
    return run(name);
  };
}
