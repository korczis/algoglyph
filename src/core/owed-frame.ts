// The one frame a WebGL plate may owe. Drawing calls return at once and the graphics process works
// them off later; where that is slower than the page sends them, unfinished frames pile up and hold
// the page, a navigation away from it included (issue #217). A fence behind each frame tells when it
// is really finished: until then the plate sends no other, and the time it took judges the quality.

/** What the watch asks of a WebGL 2 context. */
export type Fences = Pick<WebGL2RenderingContext, 'fenceSync' | 'getSyncParameter' | 'deleteSync' | 'flush'
  | 'SYNC_GPU_COMMANDS_COMPLETE' | 'SYNC_STATUS' | 'UNSIGNALED'>;

/** Milliseconds between two looks at the fence; a look costs nothing measurable. */
export const LOOK_MS = 4;

export class OwedFrame {
  private fence: WebGLSync | null = null;
  private since = 0;
  /** The page was hidden meanwhile: its timers are slowed, so the time says nothing. */
  private unseen = false;
  private timer: ReturnType<typeof setTimeout> | undefined;

  /** `finished` hears how long a frame took from its first call, or null where that is unknown. */
  constructor(private readonly gl: Fences, private readonly finished: (ms: number | null) => void,
    private readonly hidden: () => boolean = () => document.hidden) {}

  /** A frame was sent that is not finished yet. */
  get busy(): boolean { return this.fence !== null; }

  /** The frame begun at `since` (performance.now) is sent whole. */
  sent(since: number): void {
    this.drop();
    // a lost context gives no fence, and owes nothing
    this.fence = this.gl.fenceSync(this.gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!this.fence) return;
    this.gl.flush();
    this.since = since;
    this.unseen = this.hidden();
    this.look();
  }

  private look(): void {
    this.timer = setTimeout(() => {
      this.unseen ||= this.hidden();
      if (this.gl.getSyncParameter(this.fence!, this.gl.SYNC_STATUS) === this.gl.UNSIGNALED) {
        this.look();
        return;
      }
      this.drop();
      this.finished(this.unseen ? null : performance.now() - this.since);
    }, LOOK_MS);
  }

  /** Stop watching. */
  drop(): void {
    clearTimeout(this.timer);
    if (this.fence) this.gl.deleteSync(this.fence);
    this.fence = null;
  }
}
