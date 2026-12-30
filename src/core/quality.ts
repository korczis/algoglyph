// How finely a three.js plate is drawn: lowered one level at a time while its frames take too long.
export interface Level { scale: number; bloom: boolean }

export const LEVELS: Level[] = [
  { scale: 1, bloom: true }, { scale: 0.7, bloom: true }, { scale: 0.5, bloom: true }, { scale: 0.5, bloom: false },
  { scale: 0.3, bloom: false },
];
/** Milliseconds a frame takes, averaged over WINDOW of them, that lower the level. */
export const SLOW_MS = 26;
export const WINDOW = 24;
/** Frames so slow that this many milliseconds have passed are judged without waiting for WINDOW. */
export const ENOUGH_MS = 2000;

export class Quality {
  private at = 0;
  private sum = 0;
  /** The first frames compile shaders and are not counted, unless they alone take ENOUGH_MS. */
  private n = -12;
  private warming = 0;
  private before = Infinity;
  private settled = false;

  /** `coarse` starts at the last level: where no graphics card draws, one fine frame takes seconds. */
  constructor(private readonly changed: (level: Level) => void = () => {}, coarse = false) {
    if (!coarse) return;
    this.at = LEVELS.length - 1;
    changed(this.level);
  }

  get level(): Level { return LEVELS[this.at]; }

  /** Report how long a frame took until it was finished (owed-frame.ts). */
  frame(ms: number): void {
    if (this.settled) return;
    if (this.n < 0) {
      this.warming += ms;
      this.n = this.warming < ENOUGH_MS ? this.n + 1 : 0;
      return;
    }
    this.n++;
    this.sum += ms;
    if (this.n < WINDOW && this.sum < ENOUGH_MS) return;
    const mean = this.sum / this.n;
    this.sum = this.n = 0;
    if (mean > this.before * 0.95) {
      // coarser was no faster: the display or the processor sets the pace, so draw finely again
      this.at--;
      this.settled = true;
    } else if (mean > SLOW_MS && this.at < LEVELS.length - 1) {
      this.before = mean;
      this.at++;
    } else {
      this.before = Infinity;
      return;
    }
    this.changed(this.level);
  }
}
