// Tests for the level-complete overlay (Milestone 5, issue #42).
//
// These prove:
//   - the overlay element is created and appended to the container
//   - the heading text is "Level Complete!"
//   - the world name is shown
//   - the Continue button is present and clickable
//   - clicking the button calls onContinue
//   - pressing Enter or Space calls onContinue
//   - destroy() removes the element
//   - validation rejects invalid inputs

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createLevelCompleteOverlay } from '../../src/ui/levelComplete.js';

describe('createLevelCompleteOverlay', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
  });

  describe('validation', () => {
    it('throws when container is missing', () => {
      expect(() =>
        createLevelCompleteOverlay({ worldName: 'Meadow', onContinue: () => {} }),
      ).toThrow(/required/);
    });

    it('throws when worldName is missing', () => {
      expect(() =>
        createLevelCompleteOverlay({ container, onContinue: () => {} }),
      ).toThrow(/required|worldName/);
    });

    it('throws when worldName is not a string', () => {
      expect(() =>
        createLevelCompleteOverlay({ container, worldName: 42, onContinue: () => {} }),
      ).toThrow(/worldName must be a string/);
    });

    it('throws when onContinue is missing', () => {
      expect(() =>
        createLevelCompleteOverlay({ container, worldName: 'Meadow' }),
      ).toThrow(/required|onContinue/);
    });

    it('throws when onContinue is not a function', () => {
      expect(() =>
        createLevelCompleteOverlay({ container, worldName: 'Meadow', onContinue: 'not a function' }),
      ).toThrow(/onContinue must be a function/);
    });
  });

  describe('DOM structure', () => {
    it('appends the overlay to the container', () => {
      createLevelCompleteOverlay({ container, worldName: 'Meadow', onContinue: () => {} });
      expect(container.querySelector('.level-complete-overlay')).not.toBeNull();
    });

    it('shows the "Level Complete!" heading', () => {
      createLevelCompleteOverlay({ container, worldName: 'Meadow', onContinue: () => {} });
      const heading = container.querySelector('h1');
      expect(heading).not.toBeNull();
      expect(heading.textContent).toBe('Level Complete!');
    });

    it('shows the world name', () => {
      createLevelCompleteOverlay({ container, worldName: 'Forest', onContinue: () => {} });
      const text = container.textContent;
      expect(text).toContain('Forest');
    });

    it('has a Continue button', () => {
      createLevelCompleteOverlay({ container, worldName: 'Meadow', onContinue: () => {} });
      const btn = container.querySelector('.level-complete-continue-btn');
      expect(btn).not.toBeNull();
      expect(btn.textContent).toBe('Continue');
    });
  });

  describe('interactions', () => {
    it('clicking the Continue button calls onContinue', () => {
      const onContinue = vi.fn();
      createLevelCompleteOverlay({ container, worldName: 'Meadow', onContinue });
      const btn = container.querySelector('.level-complete-continue-btn');
      btn.click();
      expect(onContinue).toHaveBeenCalledOnce();
    });

    it('pressing Enter calls onContinue', () => {
      const onContinue = vi.fn();
      createLevelCompleteOverlay({ container, worldName: 'Meadow', onContinue });
      const event = new KeyboardEvent('keydown', { code: 'Enter', bubbles: true });
      document.dispatchEvent(event);
      expect(onContinue).toHaveBeenCalledOnce();
    });

    it('pressing Space calls onContinue', () => {
      const onContinue = vi.fn();
      createLevelCompleteOverlay({ container, worldName: 'Meadow', onContinue });
      const event = new KeyboardEvent('keydown', { code: 'Space', bubbles: true });
      document.dispatchEvent(event);
      expect(onContinue).toHaveBeenCalledOnce();
    });

    it('onContinue is not called after destroy', () => {
      const onContinue = vi.fn();
      const { destroy } = createLevelCompleteOverlay({
        container,
        worldName: 'Meadow',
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
      const { destroy } = createLevelCompleteOverlay({
        container,
        worldName: 'Meadow',
        onContinue: () => {},
      });
      expect(container.querySelector('.level-complete-overlay')).not.toBeNull();
      destroy();
      expect(container.querySelector('.level-complete-overlay')).toBeNull();
    });

    it('destroy is idempotent', () => {
      const { destroy } = createLevelCompleteOverlay({
        container,
        worldName: 'Meadow',
        onContinue: () => {},
      });
      destroy();
      expect(() => destroy()).not.toThrow();
    });
  });
});