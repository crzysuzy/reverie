import { Graphics, Container } from 'pixi.js';
import { Vec2 } from '../util/Vec2';
import { Input } from '../input/Input';
import { Gamepad } from '../input/Gamepad';
import { Dodge } from '../abilities/Dodge';
import { PrimaryCast } from '../abilities/PrimaryCast';
import { Health } from '../components/Health';
import { Audio } from '../audio/AudioManager';

const PLAYER_SPEED = 240;
const PLAYER_RADIUS = 14;
const PLAYER_MAX_HP = 100;
const HIT_INVULN_TIME = 0.6;

export class Player {
  readonly view: Container;
  pos = new Vec2(0, 0);
  prevPos = new Vec2(0, 0);
  readonly dodge = new Dodge();
  readonly primary = new PrimaryCast();
  health = new Health(PLAYER_MAX_HP);
  readonly radius = PLAYER_RADIUS;
  private body: Graphics;
  private hitInvulnTimer = 0;

  constructor() {
    this.view = new Container();
    this.body = new Graphics().circle(0, 0, PLAYER_RADIUS).fill(0xffffff);
    this.body.tint = 0xffe066;
    this.view.addChild(this.body);
  }

  /** True if the player can't take damage right now (dodging or in post-hit mercy window). */
  isInvulnerable(): boolean {
    return this.dodge.isInvulnerable() || this.hitInvulnTimer > 0;
  }

  /** Apply damage unless invulnerable. Returns true if damage was applied. */
  damage(amount: number): boolean {
    if (this.isInvulnerable()) return false;
    if (this.health.isDead()) return false;
    this.health.damage(amount);
    this.hitInvulnTimer = HIT_INVULN_TIME;
    Audio.play('player-hurt', { volume: 0.7 });
    return true;
  }

  update(dt: number): void {
    this.prevPos = new Vec2(this.pos.x, this.pos.y);

    if (Input.wasPressed('Space') || Gamepad.wasPressedA() || Gamepad.wasPressedB()) {
      if (this.dodge.trigger(Input.movement())) {
        Audio.play('dodge', { volume: 0.5 });
      }
    }
    this.dodge.update(dt);
    this.primary.update(dt);
    if (this.hitInvulnTimer > 0) this.hitInvulnTimer -= dt;

    const moveInput = Input.movement().scale(PLAYER_SPEED);
    const dash = this.dodge.currentVelocity();
    const total = moveInput.add(dash).scale(dt);
    this.pos = this.pos.add(total);
  }

  render(alpha: number): void {
    const x = this.prevPos.x + (this.pos.x - this.prevPos.x) * alpha;
    const y = this.prevPos.y + (this.pos.y - this.prevPos.y) * alpha;
    this.view.position.set(x, y);
    // White during any i-frame state (dodge or post-hit mercy), yellow otherwise.
    this.body.tint = this.isInvulnerable() ? 0xffffff : 0xffe066;
  }
}
