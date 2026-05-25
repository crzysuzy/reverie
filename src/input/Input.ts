import { Vec2 } from '../util/Vec2';

class InputManager {
  private held = new Set<string>();
  private justPressed = new Set<string>();
  private attached = false;

  attach(target: Window | HTMLElement = window): void {
    if (this.attached) return;
    this.attached = true;
    target.addEventListener('keydown', (e) => this._handleKeyDown((e as KeyboardEvent).code));
    target.addEventListener('keyup', (e) => this._handleKeyUp((e as KeyboardEvent).code));
  }

  // Underscore = internal/testing entry points; not part of public surface.
  _handleKeyDown(code: string): void {
    if (!this.held.has(code)) this.justPressed.add(code);
    this.held.add(code);
  }

  _handleKeyUp(code: string): void {
    this.held.delete(code);
  }

  reset(): void {
    this.held.clear();
    this.justPressed.clear();
  }

  isDown(code: string): boolean {
    return this.held.has(code);
  }

  /** Returns true once for each key press; subsequent calls until next press return false. */
  wasPressed(code: string): boolean {
    if (this.justPressed.has(code)) {
      this.justPressed.delete(code);
      return true;
    }
    return false;
  }

  /** Normalized movement vector. Y is negative when up is pressed (screen coords). */
  movement(): Vec2 {
    let x = 0;
    let y = 0;
    if (this.isDown('KeyW') || this.isDown('ArrowUp')) y -= 1;
    if (this.isDown('KeyS') || this.isDown('ArrowDown')) y += 1;
    if (this.isDown('KeyA') || this.isDown('ArrowLeft')) x -= 1;
    if (this.isDown('KeyD') || this.isDown('ArrowRight')) x += 1;
    if (x === 0 && y === 0) return new Vec2(0, 0);
    const len = Math.sqrt(x * x + y * y);
    return new Vec2(x / len, y / len);
  }
}

export const Input = new InputManager();
