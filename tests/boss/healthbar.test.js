// Tests for boss health bar UI (Milestone 5, issue #40).
//
// These prove:
//   - the health bar element is created and appended to the container
//   - setHealth updates the fill width proportionally
//   - setHealth updates the text label
//   - the fill width reflects the health ratio (colour-independent)
//   - health is clamped to 0..maxHealth
//   - destroy() removes the element
//   - validation rejects invalid inputs
import { describe, it, expect, beforeEach } from 'vitest';
import { createHealthBar } from '../../src/boss/healthbar.js';

describe('createHealthBar', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
  });

  describe('validation', () => {
    it('throws when container is missing', () => {
      expect(() => createHealthBar({ maxHealth: 100 })).toThrow(/required/);
    });

    it('throws when maxHealth is missing', () => {
      expect(() => createHealthBar({ container })).toThrow(/positive integer/);
    });

    it('throws when maxHealth is zero', () => {
      expect(() => createHealthBar({ container, maxHealth: 0 })).toThrow(/positive integer/);
    });

    it('throws when maxHealth is negative', () => {
      expect(() => createHealthBar({ container, maxHealth: -10 })).toThrow(/positive integer/);
    });

    it('throws when maxHealth is not an integer', () => {
      expect(() => createHealthBar({ container, maxHealth: 50.5 })).toThrow(/positive integer/);
    });
  });

  describe('initial state', () => {
    it('creates an element and appends it to the container', () => {
      const bar = createHealthBar({ container, maxHealth: 100 });
      expect(bar.element).toBeDefined();
      expect(container.contains(bar.element)).toBe(true);
    });

    it('element has the boss-health-bar class', () => {
      const bar = createHealthBar({ container, maxHealth: 100 });
      expect(bar.element.className).toBe('boss-health-bar');
    });

    it('starts at full health (fill width 100%)', () => {
      const bar = createHealthBar({ container, maxHealth: 100 });
      const fill = bar.element.querySelector('.boss-health-fill');
      expect(fill).not.toBeNull();
      expect(fill.style.width).toBe('100%');
    });

    it('starts with the correct label text', () => {
      const bar = createHealthBar({ container, maxHealth: 100 });
      const label = bar.element.querySelector('.boss-health-label');
      expect(label).not.toBeNull();
      expect(label.textContent).toBe('HP: 100/100');
    });

    it('has a track and fill element', () => {
      const bar = createHealthBar({ container, maxHealth: 100 });
      const track = bar.element.querySelector('.boss-health-track');
      const fill = bar.element.querySelector('.boss-health-fill');
      expect(track).not.toBeNull();
      expect(fill).not.toBeNull();
    });
  });

  describe('setHealth', () => {
    it('updates the fill width to reflect the health ratio', () => {
      const bar = createHealthBar({ container, maxHealth: 100 });
      const fill = bar.element.querySelector('.boss-health-fill');

      bar.setHealth(50);
      expect(fill.style.width).toBe('50%');

      bar.setHealth(25);
      expect(fill.style.width).toBe('25%');

      bar.setHealth(75);
      expect(fill.style.width).toBe('75%');
    });

    it('updates the label text to reflect the health value', () => {
      const bar = createHealthBar({ container, maxHealth: 100 });
      const label = bar.element.querySelector('.boss-health-label');

      bar.setHealth(50);
      expect(label.textContent).toBe('HP: 50/100');

      bar.setHealth(0);
      expect(label.textContent).toBe('HP: 0/100');

      bar.setHealth(100);
      expect(label.textContent).toBe('HP: 100/100');
    });

    it('fill width is 0% when health is 0', () => {
      const bar = createHealthBar({ container, maxHealth: 100 });
      const fill = bar.element.querySelector('.boss-health-fill');

      bar.setHealth(0);
      expect(fill.style.width).toBe('0%');
    });

    it('fill width is 100% when health equals maxHealth', () => {
      const bar = createHealthBar({ container, maxHealth: 80 });
      const fill = bar.element.querySelector('.boss-health-fill');

      bar.setHealth(80);
      expect(fill.style.width).toBe('100%');
    });

    it('clamps health to 0 when negative', () => {
      const bar = createHealthBar({ container, maxHealth: 100 });
      const fill = bar.element.querySelector('.boss-health-fill');
      const label = bar.element.querySelector('.boss-health-label');

      bar.setHealth(-10);
      expect(fill.style.width).toBe('0%');
      expect(label.textContent).toBe('HP: 0/100');
    });

    it('clamps health to maxHealth when above', () => {
      const bar = createHealthBar({ container, maxHealth: 100 });
      const fill = bar.element.querySelector('.boss-health-fill');
      const label = bar.element.querySelector('.boss-health-label');

      bar.setHealth(150);
      expect(fill.style.width).toBe('100%');
      expect(label.textContent).toBe('HP: 100/100');
    });

    it('works with different maxHealth values', () => {
      const bar = createHealthBar({ container, maxHealth: 50 });
      const fill = bar.element.querySelector('.boss-health-fill');

      bar.setHealth(25);
      expect(fill.style.width).toBe('50%');

      bar.setHealth(10);
      expect(fill.style.width).toBe('20%');
    });

    it('fill width is proportional (colour-independent)', () => {
      // The fill width is determined by the health ratio, not by a specific
      // color. This proves the bar reflects the health value regardless of
      // colour (accessibility requirement).
      const bar = createHealthBar({ container, maxHealth: 100 });
      const fill = bar.element.querySelector('.boss-health-fill');

      bar.setHealth(33);
      expect(fill.style.width).toBe('33%');

      bar.setHealth(67);
      expect(fill.style.width).toBe('67%');
    });
  });

  describe('destroy', () => {
    it('removes the element from the container', () => {
      const bar = createHealthBar({ container, maxHealth: 100 });
      expect(container.contains(bar.element)).toBe(true);
      bar.destroy();
      expect(container.contains(bar.element)).toBe(false);
    });

    it('can be called multiple times without error', () => {
      const bar = createHealthBar({ container, maxHealth: 100 });
      bar.destroy();
      expect(() => bar.destroy()).not.toThrow();
    });
  });
});