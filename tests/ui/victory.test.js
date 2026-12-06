// Tests for the victory screen overlay (Milestone 10, issue #56).
//
// These prove the acceptance criteria by importing and driving the real
// production code from src/ui/victory.js, not copies or mocks.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createVictoryScreen } from '../../src/ui/victory.js';

describe('createVictoryScreen', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
  });

  describe('validation', () => {
    it('throws when container is missing', () => {
      expect(() =>
        createVictoryScreen({ worldName: 'Meadow', stars: 3, onContinue: () => {} }),
      ).toThrow(/required/);
    });

    it('throws when worldName is missing', () => {
      expect(() =>
        createVictoryScreen({ container, stars: 3, onContinue: () => {} }),
      ).toThrow(/required|worldName/);
    });

    it('throws when worldName is not a string', () => {
      expect(() =>
        createVictoryScreen({ container, worldName: 42, stars: 3, onContinue: () => {} }),
      ).toThrow(/worldName must be a string/);
    });

    it('throws when stars is missing', () => {
      expect(() =>
        createVictoryScreen({ container, worldName: 'Meadow', onContinue: () => {} }),
      ).toThrow(/required|stars/);
    });

    it('throws when stars is 0', () => {
      expect(() =>
        createVictoryScreen({ container, worldName: 'Meadow', stars: 0, onContinue: () => {} }),
      ).toThrow(/stars must be an integer/);
    });

    it('throws when stars is 4', () => {
      expect(() =>
        createVictoryScreen({ container, worldName: 'Meadow', stars: 4, onContinue: () => {} }),
      ).toThrow(/stars must be an integer/);
    });

    it('throws when stars is not an integer', () => {
      expect(() =>
        createVictoryScreen({ container, worldName: 'Meadow', stars: 2.5, onContinue: () => {} }),
      ).toThrow(/stars must be an integer/);
    });

    it('throws when onContinue is missing', () => {
      expect(() =>
        createVictoryScreen({ container, worldName: 'Meadow', stars: 3 }),
      ).toThrow(/required|onContinue/);
    });

    it('throws when onContinue is not a function', () => {
      expect(() =>
        createVictoryScreen({ container, worldName: 'Meadow', stars: 3, onContinue: 'not a function' }),
      ).toThrow(/onContinue must be a function/);
    });
  });

  describe('DOM structure', () => {
    it('appends the overlay to the container', () => {
      createVictoryScreen({ container, worldName: 'Meadow', stars: 3, onContinue: () => {} });
      expect(container.querySelector('.victory-screen')).not.toBeNull();
    });

    it('shows the "Level Complete!" heading', () => {
      createVictoryScreen({ container, worldName: 'Meadow', stars: 3, onContinue: () => {} });
      const heading = container.querySelector('h1');
      expect(heading).not.toBeNull();
      expect(heading.textContent).toBe('Level Complete!');
    });

    it('shows the world name', () => {
      createVictoryScreen({ container, worldName: 'Forest', stars: 2, onContinue: () => {} });
      const text = container.textContent;
      expect(text).toContain('Forest');
    });

    it('has a Continue button', () => {
      createVictoryScreen({ container, worldName: 'Meadow', stars: 3, onContinue: () => {} });
      const btn = container.querySelector('.victory-continue-btn');
      expect(btn).not.toBeNull();
      expect(btn.textContent).toBe('Continue');
    });

    it('has a star row with 3 star slots', () => {
      createVictoryScreen({ container, worldName: 'Meadow', stars: 3, onContinue: () => {} });
      const starRow = container.querySelector('.victory-stars');
      expect(starRow).not.toBeNull();
      expect(starRow.querySelectorAll('svg').length).toBe(3);
    });

    it('has a star label', () => {
      createVictoryScreen({ container, worldName: 'Meadow', stars: 2, onContinue: () => {} });
      const label = container.querySelector('.victory-star-label');
      expect(label).not.toBeNull();
      expect(label.textContent).toBe('2 stars!');
    });

    it('star label says "1 star" (singular) for 1 star', () => {
      createVictoryScreen({ container, worldName: 'Meadow', stars: 1, onContinue: () => {} });
      const label = container.querySelector('.victory-star-label');
      expect(label.textContent).toBe('1 star');
    });

    it('star label says "3 stars!" for 3 stars', () => {
      createVictoryScreen({ container, worldName: 'Meadow', stars: 3, onContinue: () => {} });
      const label = container.querySelector('.victory-star-label');
      expect(label.textContent).toBe('3 stars!');
    });
  });

  describe('star rendering', () => {
    it('shows 3 filled stars when stars=3', () => {
      createVictoryScreen({ container, worldName: 'Meadow', stars: 3, onContinue: () => {} });
      const filled = container.querySelectorAll('.victory-stars svg[data-filled="true"]');
      expect(filled.length).toBe(3);
    });

    it('shows 2 filled and 1 empty when stars=2', () => {
      createVictoryScreen({ container, worldName: 'Meadow', stars: 2, onContinue: () => {} });
      const filled = container.querySelectorAll('.victory-stars svg[data-filled="true"]');
      const empty = container.querySelectorAll('.victory-stars svg[data-filled="false"]');
      expect(filled.length).toBe(2);
      expect(empty.length).toBe(1);
    });

    it('shows 1 filled and 2 empty when stars=1', () => {
      createVictoryScreen({ container, worldName: 'Meadow', stars: 1, onContinue: () => {} });
      const filled = container.querySelectorAll('.victory-stars svg[data-filled="true"]');
      const empty = container.querySelectorAll('.victory-stars svg[data-filled="false"]');
      expect(filled.length).toBe(1);
      expect(empty.length).toBe(2);
    });

    it('filled stars have gold fill (colour is not the only signal)', () => {
      createVictoryScreen({ container, worldName: 'Meadow', stars: 3, onContinue: () => {} });
      const filledStars = container.querySelectorAll('.victory-stars svg[data-filled="true"] polygon');
      for (const polygon of filledStars) {
        expect(polygon.getAttribute('fill')).toBe('#ffd700');
      }
    });

    it('empty stars have no fill and a dashed stroke (shape differs from filled)', () => {
      createVictoryScreen({ container, worldName: 'Meadow', stars: 1, onContinue: () => {} });
      const emptyStars = container.querySelectorAll('.victory-stars svg[data-filled="false"] polygon');
      for (const polygon of emptyStars) {
        expect(polygon.getAttribute('fill')).toBe('none');
        expect(polygon.getAttribute('stroke-dasharray')).toBeTruthy();
      }
    });

    it('star row has an aria-label describing the star count', () => {
      createVictoryScreen({ container, worldName: 'Meadow', stars: 2, onContinue: () => {} });
      const starRow = container.querySelector('.victory-stars');
      expect(starRow.getAttribute('aria-label')).toBe('2 stars earned');
    });
  });

  describe('interactions', () => {
    it('clicking the Continue button calls onContinue', () => {
      const onContinue = vi.fn();
      createVictoryScreen({ container, worldName: 'Meadow', stars: 3, onContinue });
      const btn = container.querySelector('.victory-continue-btn');
      btn.click();
      expect(onContinue).toHaveBeenCalledOnce();
    });

    it('pressing Enter calls onContinue', () => {
      const onContinue = vi.fn();
      createVictoryScreen({ container, worldName: 'Meadow', stars: 3, onContinue });
      const event = new KeyboardEvent('keydown', { code: 'Enter', bubbles: true });
      document.dispatchEvent(event);
      expect(onContinue).toHaveBeenCalledOnce();
    });

    it('pressing Space calls onContinue', () => {
      const onContinue = vi.fn();
      createVictoryScreen({ container, worldName: 'Meadow', stars: 3, onContinue });
      const event = new KeyboardEvent('keydown', { code: 'Space', bubbles: true });
      document.dispatchEvent(event);
      expect(onContinue).toHaveBeenCalledOnce();
    });

    it('onContinue is not called after destroy', () => {
      const onContinue = vi.fn();
      const { destroy } = createVictoryScreen({
        container,
        worldName: 'Meadow',
        stars: 3,
        onContinue,
      });
      destroy();
      const event = new KeyboardEvent('keydown', { code: 'Enter', bubbles: true });
      document.dispatchEvent(event);
      expect(onContinue).not.toHaveBeenCalled();
    });
  });

  describe('destroy', () => {
    it('removes the overlay from the DOM', () => {
      const { destroy } = createVictoryScreen({
        container,
        worldName: 'Meadow',
        stars: 3,
        onContinue: () => {},
      });
      expect(container.querySelector('.victory-screen')).not.toBeNull();
      destroy();
      expect(container.querySelector('.victory-screen')).toBeNull();
    });

    it('destroy is idempotent', () => {
      const { destroy } = createVictoryScreen({
        container,
        worldName: 'Meadow',
        stars: 3,
        onContinue: () => {},
      });
      destroy();
      expect(() => destroy()).not.toThrow();
    });
  });
});