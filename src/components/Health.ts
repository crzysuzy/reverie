export class Health {
  current: number;

  constructor(public readonly max: number) {
    this.current = max;
  }

  damage(amount: number): void {
    this.current = Math.max(0, this.current - amount);
  }

  heal(amount: number): void {
    this.current = Math.min(this.max, this.current + amount);
  }

  isDead(): boolean {
    return this.current <= 0;
  }

  /** Returns 0..1 — useful for HP bars. */
  fraction(): number {
    return this.current / this.max;
  }
}
