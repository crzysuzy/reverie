import { Vec2 } from '../util/Vec2';

class InputManager {
  private held = new Set<string>();
  private justPressed = new Set<string>();
  private attached = false;
  private mouseX = 0;
  private mouseY = 0;

  attach(target: Window | HTMLElement = window): void {
    if (this.attached) return;
    this.attached = true;
    target.addEventListener('keydown', (e) => this._handleKeyDown((e as KeyboardEvent).code));
    target.addEventListener('keyup', (e) => this._handleKeyUp((e as KeyboardEvent).code));
    target.addEventListener('mousemove', (e) => {
      const me = e as MouseEvent;
      this._handleMouseMove(me.clientX, me.clientY);
    });
    target.addEventListener('mousedown', (e) => this._handleMouseDown((e as MouseEvent).button));
    target.addEventListener('mouseup', (e) => this._handleMouseUp((e as MouseEvent).button));
    // Block the browser context menu on right-click so RMB can be used in-game.
    target.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  _handleKeyDown(code: string): void {
    if (!this.held.has(code)) this.justPressed.add(code);
    this.held.add(code);
  }

  _handleKeyUp(code: string): void {
    this.held.delete(code);
  }

  _handleMouseMove(x: number, y: number): void {
    this.mouseX = x;
    this.mouseY = y;
  }

  _handleMouseDown(button: number): void {
    const code = `Mouse${button}`;
    if (!this.held.has(code)) this.justPressed.add(code);
    this.held.add(code);
  }

  _handleMouseUp(button: number): void {
    this.held.delete(`Mouse${button}`);
  }

  reset(): void {
    this.held.clear();
    this.justPressed.clear();
  }

  isDown(code: string): boolean {
    return this.held.has(code);
  }

  wasPressed(code: string): boolean {
    if (this.justPressed.has(code)) {
      this.justPressed.delete(code);
      return true;
    }
    return false;
  }

  mousePos(): Vec2 {
    return new Vec2(this.mouseX, this.mouseY);
  }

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
