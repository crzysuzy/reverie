export type UpdateFn = (dt: number) => void;
export type RenderFn = (alpha: number) => void;

export class GameLoop {
  private accumulator = 0;

  constructor(
    private update: UpdateFn,
    private render: RenderFn,
    private fixedDt: number = 1 / 60,
  ) {}

  /** Advance the loop by `frameTime` seconds. Calls update 0+ times, then render once. */
  tick(frameTime: number): void {
    // clamp to avoid spiral of death on tab refocus
    this.accumulator += Math.min(frameTime, 0.25);

    while (this.accumulator >= this.fixedDt) {
      this.update(this.fixedDt);
      this.accumulator -= this.fixedDt;
    }

    const alpha = this.accumulator / this.fixedDt;
    this.render(alpha);
  }
}
