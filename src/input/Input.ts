import { Vec2 } from '../util/Vec2';
import { Gamepad, blendAxis } from './Gamepad';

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

  poll(): void {
    Gamepad.poll();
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
    let kx = 0;
    let ky = 0;
    if (this.isDown('KeyW') || this.isDown('ArrowUp')) ky -= 1;
    if (this.isDown('KeyS') || this.isDown('ArrowDown')) ky += 1;
    if (this.isDown('KeyA') || this.isDown('ArrowLeft')) kx -= 1;
    if (this.isDown('KeyD') || this.isDown('ArrowRight')) kx += 1;
    if (kx !== 0 || ky !== 0) {
      const len = Math.sqrt(kx * kx + ky * ky);
      kx /= len;
      ky /= len;
    }
    const pad = Gamepad.state();
    const sx = pad.connected ? pad.leftStick.x : 0;
    const sy = pad.connected ? pad.leftStick.y : 0;
    const x = blendAxis(kx, sx);
    const y = blendAxis(ky, sy);
    if (x === 0 && y === 0) return new Vec2(0, 0);
    const len = Math.sqrt(x * x + y * y);
    if (len > 1) return new Vec2(x / len, y / len);
    return new Vec2(x, y);
  }

  aimVector(playerScreenPos: Vec2): Vec2 {
    const pad = Gamepad.state();
    if (pad.connected) {
      const len = Math.hypot(pad.rightStick.x, pad.rightStick.y);
      if (len > 0) {
        return new Vec2(pad.rightStick.x / len, pad.rightStick.y / len);
      }
    }
    const m = this.mousePos();
    const dx = m.x - playerScreenPos.x;
    const dy = m.y - playerScreenPos.y;
    const mlen = Math.hypot(dx, dy);
    if (mlen === 0) return new Vec2(1, 0);
    return new Vec2(dx / mlen, dy / mlen);
  }

  gamepadActive(): boolean {
    const pad = Gamepad.state();
    if (!pad.connected) return false;
    return Math.hypot(pad.rightStick.x, pad.rightStick.y) > 0 ||
           Math.hypot(pad.leftStick.x, pad.leftStick.y) > 0 ||
           pad.buttonA || pad.buttonB || pad.rightTrigger;
  }
}

export const Input = new InputManager();
