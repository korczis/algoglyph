// What the players press: one keyboard shared by three, a gamepad each, or a finger (or the mouse)
// dragged on one's own view. The plate reads `drives()` every step.
import type { Drive, Rect } from './game';

type Action = 'up' | 'down' | 'left' | 'right' | 'hint';

/** Physical keys (KeyboardEvent.code), so every keyboard layout plays alike. */
export const KEYS: Record<Action, string>[] = [
  { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', hint: 'KeyQ' },
  { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', hint: 'Slash' },
  { up: 'KeyI', down: 'KeyK', left: 'KeyJ', right: 'KeyL', hint: 'KeyU' },
];
export const KEY_TEXT = ['W A S D, hint Q', 'arrows, hint /', 'I J K L, hint U'];
/** Pixels a finger moves for full speed. */
const REACH = 48;
/** Pixels of the hint button's radius, and of its centre from the view's corner. */
export const HINT_R = 16;
export const HINT_IN = 26;

const limit = (v: number) => Math.max(-1, Math.min(1, v));
const dead = (v: number) => (Math.abs(v) < 0.2 ? 0 : v);

export interface Hooks {
  /** A press that starts the race, or after one opens the next maze (`enter`). */
  begin(enter: boolean): void;
  hint(player: number): void;
  /** True during a race: a key beside the game's must not leave the page or change the maze. */
  playing(): boolean;
  /** The players' views as they are drawn now. */
  views(): Rect[];
}

export class Input {
  private held = new Set<string>();
  private drags = new Map<number, { player: number; x0: number; y0: number; x: number; y: number }>();
  private padHeld: boolean[] = [];
  private readonly off = new AbortController();

  constructor(private readonly players: number, private readonly hooks: Hooks) {}

  /** The player and action of a key; alone, a player has the arrows too. */
  action(code: string): { player: number; action: Action } | null {
    for (let k = 0; k < (this.players === 1 ? 2 : this.players); k++) {
      const action = (Object.keys(KEYS[k]) as Action[]).find((a) => KEYS[k][a] === code);
      if (action) return { player: this.players === 1 ? 0 : k, action };
    }
    return null;
  }

  /** A key went down; true when it is the game's. */
  down(code: string, repeat = false): boolean {
    const a = this.action(code);
    if (!a) return false;
    this.held.add(code);
    if (repeat) return true;
    if (a.action === 'hint') this.hooks.hint(a.player);
    else this.hooks.begin(false);
    return true;
  }

  up(code: string): void { this.held.delete(code); }

  pointerDown(id: number, x: number, y: number): void {
    const views = this.hooks.views();
    const player = views.findIndex((r) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h);
    const r = views[player];
    if (r && Math.hypot(x - (r.x + r.w - HINT_IN), y - (r.y + r.h - HINT_IN)) <= HINT_R + 6) {
      this.hooks.hint(player);
      return;
    }
    if (player >= 0) this.drags.set(id, { player, x0: x, y0: y, x, y });
    this.hooks.begin(true);
  }

  pointerMove(id: number, x: number, y: number): void {
    const d = this.drags.get(id);
    if (d) { d.x = x; d.y = y; }
  }

  pointerUp(id: number): void { this.drags.delete(id); }

  /** Let go of everything (the page lost the keyboard). */
  release(): void { this.held.clear(); this.drags.clear(); }

  drives(pads: readonly (Gamepad | null)[] = []): Drive[] {
    return Array.from({ length: this.players }, (_, i) => {
      let go = 0;
      let turn = 0;
      for (const code of this.held) {
        const a = this.action(code);
        if (a?.player !== i) continue;
        if (a.action === 'up') go++;
        else if (a.action === 'down') go--;
        else if (a.action === 'right') turn++;
        else if (a.action === 'left') turn--;
      }
      for (const d of this.drags.values()) {
        if (d.player !== i) continue;
        go += dead(limit((d.y0 - d.y) / REACH));
        turn += dead(limit((d.x - d.x0) / REACH));
      }
      const pad = pads[i];
      if (pad) {
        const on = (b: number) => (pad.buttons[b]?.pressed ? 1 : 0);
        const pg = on(12) - on(13) - dead(pad.axes[1] ?? 0);
        const pt = on(15) - on(14) + dead(pad.axes[0] ?? 0);
        go += pg;
        turn += pt;
        const press = on(0) === 1;
        if (press && !this.padHeld[i]) { this.hooks.hint(i); this.hooks.begin(true); } else if (pg || pt) this.hooks.begin(false);
        this.padHeld[i] = press;
      }
      return { go: limit(go), turn: limit(turn) };
    });
  }

  /**
   * Listen on the page. The game's keys are taken before the shell's shortcuts (S, D and the
   * arrows mean something else there), except while a form control or a modifier has them.
   */
  attach(canvas: HTMLCanvasElement): void {
    const signal = this.off.signal;
    window.addEventListener('keydown', (e) => {
      const t = e.target instanceof Element ? e.target : null;
      if (e.metaKey || e.ctrlKey || e.altKey || t?.closest('input, select, textarea, [contenteditable]')) return;
      const enter = e.code === 'Enter' && !t?.closest('a, button');
      if (enter) this.hooks.begin(true);
      if (enter || this.down(e.code, e.repeat)) { e.preventDefault(); e.stopPropagation(); }
      // F (full screen) and Space (pause) stay the shell's
      else if (this.hooks.playing() && /^(Key[^F]|Arrow.*|Period|Slash)$/.test(e.code)) e.stopPropagation();
    }, { signal, capture: true });
    window.addEventListener('keyup', (e) => this.up(e.code), { signal });
    window.addEventListener('blur', () => this.release(), { signal });
    const at = (e: PointerEvent): [number, number] => {
      const r = canvas.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    canvas.addEventListener('pointerdown', (e) => {
      // a select keeps the keyboard after a choice: a press on the game gives it back
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      canvas.setPointerCapture(e.pointerId);
      this.pointerDown(e.pointerId, ...at(e));
    }, { signal });
    canvas.addEventListener('pointermove', (e) => this.pointerMove(e.pointerId, ...at(e)), { signal });
    for (const end of ['pointerup', 'pointercancel'] as const) {
      canvas.addEventListener(end, (e) => this.pointerUp(e.pointerId), { signal });
    }
  }

  detach(): void { this.off.abort(); }
}
