const DEFAULT_FALLBACK = 0xffe066;

/**
 * Average a list of 24-bit hex colors channel-by-channel. Empty list returns
 * the project's default sodium yellow.
 */
export function blendColors(colors: number[]): number {
  if (colors.length === 0) return DEFAULT_FALLBACK;
  if (colors.length === 1) return colors[0]!;
  let r = 0;
  let g = 0;
  let b = 0;
  for (const c of colors) {
    r += (c >> 16) & 0xff;
    g += (c >> 8) & 0xff;
    b += c & 0xff;
  }
  const n = colors.length;
  return ((Math.floor(r / n) & 0xff) << 16) | ((Math.floor(g / n) & 0xff) << 8) | (Math.floor(b / n) & 0xff);
}
