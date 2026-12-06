// WCAG contrast ratio utility (Milestone 10, issue #58).
//
// A pure module: no DOM, no Three.js, no runtime dependencies. Provides the
// standard WCAG 2.x relative-luminance and contrast-ratio calculations so tests
// can prove that UI text colours meet the AA threshold (4.5:1 for normal text,
// 3:1 for large text).
//
// API:
//   hexToRgb(hex)          -> { r, g, b }
//   relativeLuminance(r, g, b) -> number
//   contrastRatio(fg, bg)  -> number
//   meetsWcagAA(ratio)     -> boolean

/**
 * Parse a CSS hex colour string into its RGB components.
 *
 * Accepts `#rgb`, `#rrggbb`, `rgb` or `rrggbb` (with or without the `#`).
 *
 * @param {string} hex  e.g. '#ff0000', 'ff0000', '#f00'
 * @returns {{ r: number, g: number, b: number }}
 * @throws {Error} when the string is not a valid hex colour
 */
export function hexToRgb(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3) {
    h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  }
  if (h.length !== 6 || !/^[0-9a-fA-F]{6}$/.test(h)) {
    throw new Error(`hexToRgb: invalid hex colour "${hex}"`);
  }
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
  };
}

/**
 * Compute the WCAG 2.x relative luminance of an sRGB colour.
 *
 * @param {number} r  red (0–255)
 * @param {number} g  green (0–255)
 * @param {number} b  blue (0–255)
 * @returns {number}  relative luminance (0–1)
 */
export function relativeLuminance(r, g, b) {
  const toLinear = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/**
 * Compute the WCAG contrast ratio between two hex colours.
 *
 * The ratio is always >= 1. A ratio of 21 means maximum contrast (black on
 * white); a ratio of 1 means no contrast (same colour).
 *
 * @param {string} fg  foreground colour (hex)
 * @param {string} bg  background colour (hex)
 * @returns {number}  the contrast ratio (1–21)
 */
export function contrastRatio(fg, bg) {
  const c1 = hexToRgb(fg);
  const c2 = hexToRgb(bg);
  const l1 = relativeLuminance(c1.r, c1.g, c1.b);
  const l2 = relativeLuminance(c2.r, c2.g, c2.b);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Returns true when the contrast ratio meets the WCAG AA threshold for normal
 * text (4.5:1). Large text (>= 18pt or >= 14pt bold) has a lower threshold
 * (3:1); use `meetsWcagAALarge(ratio)` for that.
 *
 * @param {number} ratio  a contrast ratio from contrastRatio()
 * @returns {boolean}
 */
export function meetsWcagAA(ratio) {
  return ratio >= 4.5;
}

/**
 * Returns true when the contrast ratio meets the WCAG AA threshold for large
 * text (3:1). Large text is >= 18pt (24px) or >= 14pt (18.67px) bold.
 *
 * @param {number} ratio  a contrast ratio from contrastRatio()
 * @returns {boolean}
 */
export function meetsWcagAALarge(ratio) {
  return ratio >= 3.0;
}