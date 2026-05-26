/**
 * Pulse-based time scaling. `pulse(scale, durationSec)` starts a slow-mo window;
 * `factor()` returns the current multiplier (defaults to 1.0). The window decays
 * via `tick(dt)`. A new pulse replaces any in-flight one.
 */
class TimeScaleManager {
  private pulseScale = 1;
  private pulseRemaining = 0;

  pulse(scale: number, durationSec: number): void {
    this.pulseScale = scale;
    this.pulseRemaining = durationSec;
  }

  factor(): number {
    return this.pulseRemaining > 0 ? this.pulseScale : 1;
  }

  tick(dt: number): void {
    if (this.pulseRemaining <= 0) return;
    this.pulseRemaining -= dt;
    if (this.pulseRemaining <= 0) {
      this.pulseRemaining = 0;
      this.pulseScale = 1;
    }
  }

  reset(): void {
    this.pulseScale = 1;
    this.pulseRemaining = 0;
  }
}

export const TimeScale = new TimeScaleManager();
