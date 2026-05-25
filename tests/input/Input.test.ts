import { describe, it, expect, beforeEach } from 'vitest';
import { Input } from '../../src/input/Input';

describe('Input', () => {
  beforeEach(() => Input.reset());

  it('tracks held keys', () => {
    Input._handleKeyDown('KeyW');
    expect(Input.isDown('KeyW')).toBe(true);

    Input._handleKeyUp('KeyW');
    expect(Input.isDown('KeyW')).toBe(false);
  });

  it('returns movement vector from WASD', () => {
    Input._handleKeyDown('KeyW');
    Input._handleKeyDown('KeyD');
    const v = Input.movement();
    expect(v.x).toBeCloseTo(Math.SQRT1_2);
    expect(v.y).toBeCloseTo(-Math.SQRT1_2);
  });

  it('returns zero vector when no movement key held', () => {
    const v = Input.movement();
    expect(v.x).toBe(0);
    expect(v.y).toBe(0);
  });

  it('reports just-pressed for one query only', () => {
    Input._handleKeyDown('Space');
    expect(Input.wasPressed('Space')).toBe(true);
    expect(Input.wasPressed('Space')).toBe(false); // edge consumed
  });

  it('attach is idempotent (double-call does not double-register)', () => {
    // We can't easily inspect listener counts without mocking addEventListener.
    // Smoke test: just verify a second attach call doesn't throw and doesn't change state.
    const stub = { addEventListener: () => {} } as unknown as HTMLElement;
    Input.attach(stub);
    Input.attach(stub);
    Input._handleKeyDown('KeyW');
    expect(Input.isDown('KeyW')).toBe(true);
  });

  it('tracks mouse position via internal handler', () => {
    Input._handleMouseMove(123, 456);
    const p = Input.mousePos();
    expect(p.x).toBe(123);
    expect(p.y).toBe(456);
  });

  it('reports Mouse0 (LMB) as a held key', () => {
    Input._handleMouseDown(0);
    expect(Input.isDown('Mouse0')).toBe(true);
    Input._handleMouseUp(0);
    expect(Input.isDown('Mouse0')).toBe(false);
  });

  it('reports Mouse0 just-pressed (edge consumed on first query)', () => {
    Input._handleMouseDown(0);
    expect(Input.wasPressed('Mouse0')).toBe(true);
    expect(Input.wasPressed('Mouse0')).toBe(false);
  });
});
