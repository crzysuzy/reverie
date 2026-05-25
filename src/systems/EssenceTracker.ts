const DEFAULT_THRESHOLD = 5;

/**
 * Counts essence absorptions. When the threshold is hit, absorb() returns true
 * and resets the count. The owner (scene) uses that signal to trigger the
 * mutation picker.
 */
export class EssenceTracker {
  private count = 0;
  readonly threshold: number;

  constructor(threshold: number = DEFAULT_THRESHOLD) {
    this.threshold = threshold;
  }

  /** Returns true if this absorption triggered the threshold. */
  absorb(): boolean {
    this.count++;
    if (this.count >= this.threshold) {
      this.count = 0;
      return true;
    }
    return false;
  }

  getCount(): number {
    return this.count;
  }

  fraction(): number {
    return this.count / this.threshold;
  }
}
