import { describe, it, expect, vi } from 'vitest';
import { GameLoop } from '../../src/core/GameLoop';

describe('GameLoop', () => {
  it('calls update at fixed timestep regardless of frame time', () => {
    const update = vi.fn();
    const render = vi.fn();
    const loop = new GameLoop(update, render, 1 / 60);

    // 0.0334s = just over 2 fixed steps (2 * 1/60 = 0.0333…)
    loop.tick(0.0334);

    expect(update).toHaveBeenCalledTimes(2);
    expect(render).toHaveBeenCalledTimes(1);
  });

  it('passes interpolation alpha to render', () => {
    const update = vi.fn();
    const render = vi.fn();
    const loop = new GameLoop(update, render, 1 / 60);

    // 1.5 fixed steps worth of time → 1 update, alpha = 0.5
    loop.tick(0.025);

    expect(update).toHaveBeenCalledTimes(1);
    expect(render).toHaveBeenCalledTimes(1);
    const alpha = render.mock.calls[0][0];
    expect(alpha).toBeCloseTo(0.5, 1);
  });
});
