import { Vec2 } from '../util/Vec2';

const TELEGRAPH_RANGE = 280;  // distance at which telegraph can trigger
const TELEGRAPH_TIME = 1.5;
const CHARGE_TIME = 0.6;
const CHASE_COOLDOWN = 1.5;   // after charge, must chase this long before next telegraph

export type ChargerState = 'chase' | 'telegraph' | 'charge';

/**
 * State machine for an Effigy-like enemy. Holds timers and the locked charge
 * direction; the host entity owns position and visual representation.
 */
export class ChargerAI {
  state: ChargerState = 'chase';
  /** Time remaining in the current state. */
  timer = 0;
  /** Direction locked at the start of telegraph and used during charge. */
  chargeDirection = new Vec2(1, 0);
  /** Time since last charge ended; gates re-telegraph. */
  cooldown = CHASE_COOLDOWN;

  constructor(
    public chaseSpeed: number,
    public chargeSpeed: number,
  ) {}

  /** Advance the state machine. Returns the velocity the host should apply this tick. */
  update(dt: number, self: Vec2, target: Vec2): Vec2 {
    this.cooldown += dt;

    if (this.state === 'telegraph') {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.state = 'charge';
        this.timer = CHARGE_TIME;
      }
      return new Vec2(0, 0);
    }

    if (this.state === 'charge') {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.state = 'chase';
        this.cooldown = 0;
      }
      return this.chargeDirection.scale(this.chargeSpeed);
    }

    // CHASING
    const delta = target.sub(self);
    const dist = delta.len();
    if (this.cooldown >= CHASE_COOLDOWN && dist <= TELEGRAPH_RANGE && dist > 0) {
      this.state = 'telegraph';
      this.timer = TELEGRAPH_TIME;
      // Lock charge direction at telegraph start so the visualized line points
      // where the charge will go (gives player time to sidestep).
      this.chargeDirection = delta.normalize();
      return new Vec2(0, 0);
    }

    if (dist === 0) return new Vec2(0, 0);
    return delta.normalize().scale(this.chaseSpeed);
  }

  reset(): void {
    this.state = 'chase';
    this.timer = 0;
    this.cooldown = CHASE_COOLDOWN;
    this.chargeDirection = new Vec2(1, 0);
  }
}
