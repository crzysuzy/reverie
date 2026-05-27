import { Container, Graphics } from 'pixi.js';
import { Vec2 } from '../util/Vec2';

const EDGE_PADDING = 80;
const CHEVRON_SIZE = 22;
const COLOR = 0xf4d878; // pale yellow accent — matches boss energy
const ON_SCREEN_MARGIN = 180; // hide when boss center is well within viewport

/**
 * Off-screen indicator that points toward the boss when it's not visible.
 * Renders a small yellow chevron at the viewport edge, rotated to point at the boss.
 * Hidden when the boss is on-screen or null.
 */
export class BossIndicator {
  readonly container = new Container();
  private chevron: Graphics;

  constructor() {
    this.chevron = new Graphics();
    this.chevron
      .moveTo(0, -CHEVRON_SIZE)
      .lineTo(CHEVRON_SIZE * 0.7, CHEVRON_SIZE * 0.7)
      .lineTo(0, CHEVRON_SIZE * 0.25)
      .lineTo(-CHEVRON_SIZE * 0.7, CHEVRON_SIZE * 0.7)
      .closePath()
      .fill({ color: COLOR });
    this.container.addChild(this.chevron);
    this.container.visible = false;
  }

  /**
   * Update visibility + position. Pass null bossWorldPos to hide.
   * Coordinates are world-space; viewport math handles the screen edge projection.
   */
  update(
    bossWorldPos: Vec2 | null,
    playerWorldPos: Vec2,
    viewportWidth: number,
    viewportHeight: number,
  ): void {
    if (bossWorldPos === null) {
      this.container.visible = false;
      return;
    }

    const dx = bossWorldPos.x - playerWorldPos.x;
    const dy = bossWorldPos.y - playerWorldPos.y;
    const halfW = viewportWidth / 2 - EDGE_PADDING;
    const halfH = viewportHeight / 2 - EDGE_PADDING;

    if (Math.abs(dx) < halfW - ON_SCREEN_MARGIN && Math.abs(dy) < halfH - ON_SCREEN_MARGIN) {
      this.container.visible = false;
      return;
    }

    // Project the (dx,dy) direction onto the inset rectangle edge.
    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);
    const scaleX = absDx > 0 ? halfW / absDx : Infinity;
    const scaleY = absDy > 0 ? halfH / absDy : Infinity;
    const scale = Math.min(scaleX, scaleY);
    const screenX = viewportWidth / 2 + dx * scale;
    const screenY = viewportHeight / 2 + dy * scale;

    this.container.visible = true;
    this.container.position.set(screenX, screenY);
    // Chevron points up by default; rotate so the tip points toward the boss.
    this.container.rotation = Math.atan2(dy, dx) + Math.PI / 2;
    // Subtle pulse so the eye catches it.
    const t = Date.now() / 1000;
    this.container.alpha = 0.65 + 0.35 * Math.sin(t * 4);
  }
}
