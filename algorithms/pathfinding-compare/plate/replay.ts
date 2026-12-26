// One search's trace, replayed a step at a time. A step applies the next processed cell (and any
// stale entries skipped before it) and then the cells that processing pushed onto the queue, so a
// shared step moves every unfinished replay by at most one processed cell. A replay that has
// reached the end of its trace stays in its final state.
import type { Event, Run } from './engine';

export const UNSEEN = 0;
export const FRONTIER = 1;
export const PROCESSED = 2;

export class Replay {
  /** Per cell: UNSEEN, FRONTIER (in the queue, not yet processed) or PROCESSED. */
  readonly state: Uint8Array;
  processed = 0;
  skipped = 0;
  frontier = 0;
  private at = 0;
  private readonly events: Event[];

  constructor(readonly run: Run, readonly width: number, height: number) {
    this.events = run.trace ?? [];
    this.state = new Uint8Array(width * height);
    // the start's push comes before any processing: the frontier the replay opens with
    while (this.at < this.events.length && this.events[this.at].type === 'open') this.apply(this.events[this.at++]);
  }

  get done(): boolean {
    return this.at >= this.events.length;
  }

  private apply(e: Event): void {
    const i = e.cell[1] * this.width + e.cell[0];
    if (e.type === 'skip') { this.skipped++; return; }
    if (e.type === 'process') {
      if (this.state[i] === FRONTIER) this.frontier--;
      this.state[i] = PROCESSED;
      this.processed++;
      return;
    }
    if (this.state[i] === UNSEEN) { this.state[i] = FRONTIER; this.frontier++; }
  }

  /** One step; false when the replay had already ended. */
  step(): boolean {
    if (this.done) return false;
    let processedOne = false;
    while (!this.done) {
      const e = this.events[this.at];
      if (processedOne && e.type !== 'open') break;
      this.apply(e);
      this.at++;
      if (e.type === 'process') processedOne = true;
    }
    return true;
  }

  /** Steps the whole trace takes from the start, counted by replaying it. */
  static length(run: Run, width: number, height: number): number {
    const r = new Replay(run, width, height);
    let steps = 0;
    while (r.step()) steps++;
    return steps;
  }
}
