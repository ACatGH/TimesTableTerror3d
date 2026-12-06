// Contrast tests for the M10 accessibility pass (issue #58).
//
// Proves that every foreground/background pair used in UI text meets the WCAG
// AA threshold of 4.5:1 for normal text. The dark overlay background is
// effectively #0a0a1e (rgba(10,10,30,0.92–0.95) over a dark scene).

import { describe, it, expect } from 'vitest';
import {
  hexToRgb,
  relativeLuminance,
  contrastRatio,
  meetsWcagAA,
  meetsWcagAALarge,
} from '../../src/ui/contrast.js';

// The effective background of the dark overlay used across all full-screen
// overlays: rgba(10,10,30,0.92–0.95) composited over a dark 3D scene.
const OVERLAY_BG = '#0a0a1e';

describe('contrast utility', () => {
  it('hexToRgb parses #rrggbb', () => {
    expect(hexToRgb('#ff0000')).toEqual({ r: 255, g: 0, b: 0 });
    expect(hexToRgb('#00ff00')).toEqual({ r: 0, g: 255, b: 0 });
    expect(hexToRgb('#0000ff')).toEqual({ r: 0, g: 0, b: 255 });
  });

  it('hexToRgb parses #rgb shorthand', () => {
    expect(hexToRgb('#f00')).toEqual({ r: 255, g: 0, b: 0 });
    expect(hexToRgb('#0f0')).toEqual({ r: 0, g: 255, b: 0 });
  });

  it('hexToRgb parses without #', () => {
    expect(hexToRgb('ff0000')).toEqual({ r: 255, g: 0, b: 0 });
  });

  it('hexToRgb throws on invalid input', () => {
    expect(() => hexToRgb('not-a-color')).toThrow();
    expect(() => hexToRgb('#gg0000')).toThrow();
  });

  it('relativeLuminance of white is 1', () => {
    expect(relativeLuminance(255, 255, 255)).toBeCloseTo(1, 4);
  });

  it('relativeLuminance of black is 0', () => {
    expect(relativeLuminance(0, 0, 0)).toBeCloseTo(0, 4);
  });

  it('contrastRatio of black on white is 21', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 0);
  });

  it('contrastRatio of same colour is 1', () => {
    expect(contrastRatio('#ff0000', '#ff0000')).toBeCloseTo(1, 4);
  });

  it('meetsWcagAA returns true for ratio >= 4.5', () => {
    expect(meetsWcagAA(4.5)).toBe(true);
    expect(meetsWcagAA(5)).toBe(true);
  });

  it('meetsWcagAA returns false for ratio < 4.5', () => {
    expect(meetsWcagAA(4.49)).toBe(false);
    expect(meetsWcagAA(3)).toBe(false);
  });

  it('meetsWcagAALarge returns true for ratio >= 3', () => {
    expect(meetsWcagAALarge(3)).toBe(true);
    expect(meetsWcagAALarge(4.5)).toBe(true);
  });

  it('meetsWcagAALarge returns false for ratio < 3', () => {
    expect(meetsWcagAALarge(2.99)).toBe(false);
  });
});

describe('UI text contrast meets WCAG AA (4.5:1)', () => {
  // Every foreground colour used in UI text, tested against the effective
  // overlay background #0a0a1e.

  const textPairs = [
    ['#fff', OVERLAY_BG, 'white text on dark overlay (headings, labels)'],
    ['#ffd700', OVERLAY_BG, 'gold text on dark overlay (titles, headings)'],
    ['#ccc', OVERLAY_BG, 'light grey text on dark overlay (subtitles)'],
    ['#aaa', OVERLAY_BG, 'medium grey text on dark overlay (world numbers)'],
    ['#888', OVERLAY_BG, 'grey text on dark overlay (locked labels)'],
    ['#999', OVERLAY_BG, 'grey text on dark overlay (locked play buttons)'],
    ['#ff8888', OVERLAY_BG, 'pink text on dark overlay (reset progress button)'],
    ['#a0d9d4', OVERLAY_BG, 'teal text on dark overlay (timer time-up message)'],
    ['#fff', '#333', 'white text on dark gray (audio mute button)'],
    ['#ffd700', '#333', 'gold text on dark gray (reward message)'],
  ];

  for (const [fg, bg, label] of textPairs) {
    it(`${label}: ${fg} on ${bg} >= 4.5:1`, () => {
      const ratio = contrastRatio(fg, bg);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
      expect(meetsWcagAA(ratio)).toBe(true);
    });
  }

  it('locked play button text (#999) meets 4.5:1 on overlay', () => {
    // Was #666 (3.40:1), fixed to #999 in issue #58.
    const ratio = contrastRatio('#999', OVERLAY_BG);
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });

  it('Enter button text (#fff) on blue (#2c6fad) meets 4.5:1', () => {
    // Was #fff on #4a90d9 (3.34:1), fixed to #2c6fad in issue #58.
    const ratio = contrastRatio('#fff', '#2c6fad');
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });

  it('retry button text (#fff) on blue (#2c6fad) meets 4.5:1', () => {
    const ratio = contrastRatio('#fff', '#2c6fad');
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });
});