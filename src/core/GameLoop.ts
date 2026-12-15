export interface LoopCallbacks {
  /** Called once per rendered frame, before the simulation steps (e.g. to poll input). */
  readonly beginFrame: () => void;
  /** Fixed simulation step. */
  readonly update: (dt: number) => void;
  /**
   * Rendering, once per frame, with the real elapsed time (scaled) and `alpha` ∈ [0, 1): how far
   * the frame is between the last two simulation steps. Drawing the state interpolated by `alpha`
   * removes the judder of a fixed timestep (a frame with 0 steps, the next with 2).
   */
  readonly render: (frameDt: number, alpha: number) => void;
}

export interface LoopOptions {
  readonly step?: number;
  /** Maximum number of catch-up steps per frame (avoids a spiral of death after a stall). */
  readonly maxSteps?: number;
  /** Development / test speed-up. */
  readonly timeScale?: number;
  readonly requestFrame?: (callback: FrameRequestCallback) => number;
  readonly cancelFrame?: (handle: number) => void;
}

/** Fixed-timestep game loop (1/60 s logic), rendering on every animation frame. */
export class GameLoop {
  private readonly step: number;
  private readonly maxSteps: number;
  private readonly timeScale: number;
  private readonly requestFrame: (callback: FrameRequestCallback) => number;
  private readonly cancelFrame: (handle: number) => void;
  private handle: number | null = null;
  private last: number | null = null;
  private accumulator = 0;

  constructor(
    private readonly callbacks: LoopCallbacks,
    options: LoopOptions = {},
  ) {
    this.step = options.step ?? 1 / 60;
    this.maxSteps = options.maxSteps ?? 5;
    this.timeScale = options.timeScale ?? 1;
    this.requestFrame = options.requestFrame ?? ((cb) => requestAnimationFrame(cb));
    this.cancelFrame = options.cancelFrame ?? ((h) => cancelAnimationFrame(h));
  }

  start(): void {
    if (this.handle !== null) return;
    this.last = null;
    this.handle = this.requestFrame(this.tick);
  }

  stop(): void {
    if (this.handle !== null) this.cancelFrame(this.handle);
    this.handle = null;
  }

  private readonly tick = (now: number): void => {
    this.handle = this.requestFrame(this.tick);
    const frameDt = this.last === null ? this.step : Math.min(0.25, (now - this.last) / 1000) * this.timeScale;
    this.last = now;

    this.callbacks.beginFrame();
    this.accumulator = Math.min(this.accumulator + frameDt, this.step * this.maxSteps);
    while (this.accumulator >= this.step) {
      this.callbacks.update(this.step);
      this.accumulator -= this.step;
    }
    this.callbacks.render(frameDt, this.accumulator / this.step);
  };
}
