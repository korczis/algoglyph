// How finely a three.js plate is drawn: lowered one level at a time while frames come too slowly.
export interface Level { scale: number; bloom: boolean }

export const LEVELS: Level[] = [
  { scale: 1, bloom: true }, { scale: 0.7, bloom: true }, { scale: 0.5, bloom: true }, { scale: 0.5, bloom: false },
  { scale: 0.3, bloom: false },
];
/** Milliseconds between frames, averaged over WINDOW of them, that lower the level. */
export const SLOW_MS = 26;
export const WINDOW = 24;

export class Quality {
  private at = 0;
  private sum = 0;
  /** The first frames compile shaders and are not counted. */
  private n = -12;
  private before = Infinity;
  private settled = false;

  constructor(private readonly changed: (level: Level) => void = () => {}) {}

  get level(): Level { return LEVELS[this.at]; }

  /** Report the time since the last frame. A pause (over a second) is not a slow frame. */
  frame(ms: number): void {
    if (ms > 1000 || this.settled) return;
    if (this.n++ < 0) return;
    this.sum += ms;
    if (this.n < WINDOW) return;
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
