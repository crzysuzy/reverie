import { Vec2 } from '../util/Vec2';
import {
  EnemyType,
  eligibleEnemyTypes,
  currentSpawnInterval,
  isSpawnWindowOpen,
} from '../content/waveSchedule';

export interface SpawnContext {
  time: number;
  playerPos: Vec2;
  /** Half-diagonal of the viewport — spawn at this distance from the player. */
  viewportRadius: number;
  /** Called once per (type, position) the SpawnSystem decides to spawn. */
  spawn: (type: EnemyType, pos: Vec2) => void;
}

const SPAWN_DISTANCE_PADDING = 60; // offset beyond viewport radius so spawn is just off-screen
const INITIAL_SPAWN_DELAY = 3.0;   // matches base interval — first spawn waits this long

/**
 * Wave director. Calls `ctx.spawn(type, pos)` at the cadence dictated by the
 * wave schedule. The scene owns the pools and handles actual entity acquisition.
 */
export class SpawnSystem {
  private timeUntilNext = INITIAL_SPAWN_DELAY;

  /** Advance by dt seconds at the given context. May fire 0+ spawns. */
  update(dt: number, ctx: SpawnContext): void {
    if (!isSpawnWindowOpen(ctx.time)) return;
    this.timeUntilNext -= dt;

    // It's possible the dt is large enough to fire multiple intervals.
    let safety = 0;
    while (this.timeUntilNext <= 0 && isSpawnWindowOpen(ctx.time) && safety < 32) {
      const types = eligibleEnemyTypes(ctx.time);
      if (types.length === 0) break;
      const type = types[Math.floor(Math.random() * types.length)]!;
      const pos = this.pickSpawnPosition(ctx);
      ctx.spawn(type, pos);
      this.timeUntilNext += currentSpawnInterval(ctx.time);
      safety++;
    }
  }

  private pickSpawnPosition(ctx: SpawnContext): Vec2 {
    const angle = Math.random() * Math.PI * 2;
    const dist = ctx.viewportRadius + SPAWN_DISTANCE_PADDING;
    return new Vec2(
      ctx.playerPos.x + Math.cos(angle) * dist,
      ctx.playerPos.y + Math.sin(angle) * dist,
    );
  }

  reset(): void {
    this.timeUntilNext = INITIAL_SPAWN_DELAY;
  }
}
