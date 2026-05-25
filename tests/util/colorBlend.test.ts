import { describe, it, expect } from 'vitest';
import { blendColors } from '../../src/util/colorBlend';

describe('blendColors', () => {
  it('returns the single color when only one is provided', () => {
    expect(blendColors([0xff0000])).toBe(0xff0000);
  });

  it('averages two colors channel-by-channel', () => {
    // red + blue → 0x7f007f (half-red, no green, half-blue after floor)
    expect(blendColors([0xff0000, 0x0000ff])).toBe(0x7f007f);
  });

  it('averages three colors', () => {
    // red + green + blue → 0x555555 (each channel: floor(255/3) = 85 = 0x55)
    expect(blendColors([0xff0000, 0x00ff00, 0x0000ff])).toBe(0x555555);
  });

  it('handles empty list with a fallback yellow', () => {
    expect(blendColors([])).toBe(0xffe066);
  });

  it('handles white + black = mid grey', () => {
    expect(blendColors([0xffffff, 0x000000])).toBe(0x7f7f7f);
  });
});
