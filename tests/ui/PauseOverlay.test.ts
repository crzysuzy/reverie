import { describe, it, expect } from 'vitest';
import { PauseOverlay } from '../../src/ui/PauseOverlay';

describe('PauseOverlay button hit-test', () => {
  it('hitTest returns null when no button is hit', () => {
    const p = new PauseOverlay();
    p.open(800, 600);
    expect(p.hitTest(0, 0)).toBeNull();
  });

  it('hitTest returns "resume" when resume button is clicked', () => {
    const p = new PauseOverlay();
    p.open(800, 600);
    const rect = p.getButtonRect('resume');
    expect(p.hitTest(rect.x + rect.w / 2, rect.y + rect.h / 2)).toBe('resume');
  });

  it('hitTest returns "restart" when restart button is clicked', () => {
    const p = new PauseOverlay();
    p.open(800, 600);
    const rect = p.getButtonRect('restart');
    expect(p.hitTest(rect.x + rect.w / 2, rect.y + rect.h / 2)).toBe('restart');
  });

  it('hitTest returns "quit" when quit button is clicked', () => {
    const p = new PauseOverlay();
    p.open(800, 600);
    const rect = p.getButtonRect('quit');
    expect(p.hitTest(rect.x + rect.w / 2, rect.y + rect.h / 2)).toBe('quit');
  });

  it('hitTest returns null when overlay is closed', () => {
    const p = new PauseOverlay();
    p.open(800, 600);
    p.close();
    const rect = p.getButtonRect('resume');
    expect(p.hitTest(rect.x + rect.w / 2, rect.y + rect.h / 2)).toBeNull();
  });
});
