class TimeManager {
  /** Multiplier applied to all gameplay time. 1 = real time, 0.15 = slow-mo. */
  scale = 1;
  /** Real seconds since game start. Unscaled. */
  elapsed = 0;

  advance(realDt: number): number {
    this.elapsed += realDt;
    return realDt * this.scale;
  }
}

export const Time = new TimeManager();
