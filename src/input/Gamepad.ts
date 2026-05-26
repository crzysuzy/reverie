import { Vec2 } from '../util/Vec2';

const DEADZONE = 0.15;

export function applyDeadzone(value: number, deadzone = DEADZONE): number {
  if (Math.abs(value) <= deadzone) return 0;
  const sign = value < 0 ? -1 : 1;
  const scaled = (Math.abs(value) - deadzone) / (1 - deadzone);
  return sign * Math.min(1, scaled);
}

export function blendAxis(keyboard: number, stick: number): number {
  if (stick !== 0) return stick;
  return keyboard;
}

export interface GamepadSnapshot {
  connected: boolean;
  leftStick: Vec2;
  rightStick: Vec2;
  buttonA: boolean;
  buttonB: boolean;
  rightTrigger: boolean;
  buttonStart: boolean;
  id: string;
}

// Disambiguate from our local export name: the DOM lib's `Gamepad` interface
// would otherwise be shadowed by our singleton below. `globalThis.Gamepad`
// reliably resolves to the browser type at compile time.
type BrowserGamepad = globalThis.Gamepad;

class GamepadManager {
  private snap: GamepadSnapshot = {
    connected: false,
    leftStick: new Vec2(0, 0),
    rightStick: new Vec2(0, 0),
    buttonA: false,
    buttonB: false,
    rightTrigger: false,
    buttonStart: false,
    id: '',
  };

  private aPressedEdge = false;
  private bPressedEdge = false;
  private startPressedEdge = false;
  private prevA = false;
  private prevB = false;
  private prevStart = false;

  poll(): void {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) {
      this.snap = { ...this.snap, connected: false };
      return;
    }
    const pads = navigator.getGamepads();
    let active: BrowserGamepad | null = null;
    for (const p of pads) {
      if (p && p.connected) {
        active = p;
        break;
      }
    }
    if (!active) {
      this.snap = { ...this.snap, connected: false };
      this.prevA = this.prevB = this.prevStart = false;
      return;
    }

    const lx = applyDeadzone(active.axes[0] ?? 0);
    const ly = applyDeadzone(active.axes[1] ?? 0);
    const rx = applyDeadzone(active.axes[2] ?? 0);
    const ry = applyDeadzone(active.axes[3] ?? 0);

    const a = active.buttons[0]?.pressed ?? false;
    const b = active.buttons[1]?.pressed ?? false;
    const rt = (active.buttons[7]?.value ?? 0) > 0.5;
    const start = active.buttons[9]?.pressed ?? false;

    if (a && !this.prevA) this.aPressedEdge = true;
    if (b && !this.prevB) this.bPressedEdge = true;
    if (start && !this.prevStart) this.startPressedEdge = true;
    this.prevA = a;
    this.prevB = b;
    this.prevStart = start;

    this.snap = {
      connected: true,
      leftStick: new Vec2(lx, ly),
      rightStick: new Vec2(rx, ry),
      buttonA: a,
      buttonB: b,
      rightTrigger: rt,
      buttonStart: start,
      id: active.id,
    };
  }

  state(): GamepadSnapshot {
    return this.snap;
  }

  wasPressedA(): boolean {
    if (this.aPressedEdge) {
      this.aPressedEdge = false;
      return true;
    }
    return false;
  }

  wasPressedB(): boolean {
    if (this.bPressedEdge) {
      this.bPressedEdge = false;
      return true;
    }
    return false;
  }

  wasPressedStart(): boolean {
    if (this.startPressedEdge) {
      this.startPressedEdge = false;
      return true;
    }
    return false;
  }

  controllerType(): 'xbox' | 'ps' | 'generic' | 'none' {
    if (!this.snap.connected) return 'none';
    const id = this.snap.id.toLowerCase();
    if (id.includes('xbox') || id.includes('xinput')) return 'xbox';
    if (id.includes('playstation') || id.includes('dualshock') || id.includes('dualsense') || id.includes('054c')) return 'ps';
    return 'generic';
  }
}

export const Gamepad = new GamepadManager();
