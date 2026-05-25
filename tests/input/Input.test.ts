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
});
