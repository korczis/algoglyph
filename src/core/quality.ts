// How finely a three.js plate is drawn: lowered one level at a time while the reader sees too few
// frames, and raised again once that no longer holds. Two times are judged. What the reader sees is the
// time from one frame to the next, and a display shows them in whole ticks: a frame of 20 ms on a 60 Hz
// display comes every 33 ms. Whether another level helps is the frame's own time, which no tick rounds.
export interface Level { scale: number; bloom: boolean }

export const LEVELS: Level[] = [
  { scale: 1, bloom: true }, { scale: 0.7, bloom: true }, { scale: 0.5, bloom: true }, { scale: 0.5, bloom: false },
  { scale: 0.3, bloom: false },
];
/** Milliseconds between two frames, the median of a window of them, that lower the level. */
export const SLOW_MS = 26;
/** The frames of a window; the median keeps one stall (a shader compiled late) from deciding. */
export const WINDOW = 24;
/** Frames so slow that a window has taken this many milliseconds are judged from FEW of them on. */
export const ENOUGH_MS = 2000;
export const FEW = 5;
/** Good windows before a finer level is tried; doubled each time the finer one was too slow again. */
export const PATIENCE = 25;
/** A finer level that failed is tried again only if its frames would now take less than this. */
export const QUICK_MS = 14;

const median = (a: number[]): number => [...a].sort((x, y) => x - y)[a.length >> 1];

export class Quality {
  private at = 0;
  private took: number[] = [];
  private shown: number[] = [];
  /** The first frames compile shaders and are not counted, unless they alone take ENOUGH_MS. */
  private warm = 12;
  private spent = 0;
  /** Of the level that was left for a coarser one: its frame's time, and the first one here after it. */
  private left: { fine: number; here: number; failed: boolean }[] = [];
  private good = 0;
  private patience = PATIENCE;
  /** The level last tried again, and the windows judged since the level changed. */
  private tried = -1;
  private age = 0;
  /**
   * Windows to stay fine because a coarser level was no faster: the processor sets the pace, or a load
   * rose just then, so it is tried again later, each time after twice as long.
   */
  private rest = 0;
  private pause = PATIENCE;

  /** `coarse`: no graphics card draws. The last level then, for good: one fine frame can take seconds. */
  constructor(private readonly changed: (level: Level) => void = () => {}, readonly coarse = false) {
    if (!coarse) return;
    this.at = LEVELS.length - 1;
    changed(this.level);
  }

  get level(): Level { return LEVELS[this.at]; }

  /** Report a frame: how long it took until it was finished, and how long after it the next one began. */
  frame(took: number, shown = took): void {
    if (this.coarse) return;
    this.spent += shown;
    if (this.warm > 0) {
      this.warm = this.spent < ENOUGH_MS ? this.warm - 1 : 0;
      if (!this.warm) this.spent = 0;
      return;
    }
    this.took.push(took);
    this.shown.push(shown);
    if (this.took.length < WINDOW && (this.took.length < FEW || this.spent < ENOUGH_MS)) return;
    const [own, seen] = [median(this.took), median(this.shown)];
    this.took = [];
    this.shown = [];
    this.spent = 0;
    this.judge(own, seen);
  }

  private judge(own: number, seen: number): void {
    this.age++;
    if (this.rest > 0) {
      this.rest--;
      return;
    }
    const past = this.left.at(-1);
    if (past && !past.here) {
      past.here = own;
      if (own > past.fine * 0.95) {
        // coarser was no faster, so draw finely again
        this.rest = this.pause;
        this.pause *= 2;
        this.left.pop();
        this.to(this.at - 1);
        return;
      }
    }
    if (seen > SLOW_MS) {
      this.good = 0;
      if (this.at === LEVELS.length - 1) return;
      const again = this.tried === this.at;
      if (again) this.patience *= 2;
      // too slow again soon after it was tried: this level itself is, not what else ran beside it
      this.left.push({ fine: own, here: 0, failed: again && this.age <= PATIENCE });
      this.to(this.at + 1);
      return;
    }
    if (!past || ++this.good < this.patience) return;
    if (past.failed && past.fine * own / past.here > QUICK_MS) return;
    this.good = 0;
    this.left.pop();
    this.tried = this.at - 1;
    this.to(this.at - 1);
  }

  private to(at: number): void {
    this.at = at;
    this.age = 0;
    this.changed(this.level);
  }
}
