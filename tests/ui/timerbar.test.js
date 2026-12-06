// Tests for the timer bar UI (Milestone 7, issue #48).
//
// These prove the acceptance criteria:
//   - the timer bar element exists with the correct structure
//   - setRemaining() updates the fill width and label
//   - show()/hide() control visibility
//   - destroy() removes the element
//   - the "time's up" message appears when time reaches 0
//   - the bar uses a calm teal color (not red or orange)

import { describe, it, expect, beforeEach } from 'vitest';
import { createTimerBar } from '../../src/ui/timerbar.js';

describe('createTimerBar', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
  });

  describe('validation', () => {
    it('throws when container is missing', () => {
      expect(() => createTimerBar({ durationSeconds: 120 })).toThrow(/container.*required/);
    });

    it('throws when durationSeconds is missing', () => {
      expect(() => createTimerBar({ container })).toThrow(/durationSeconds must be a positive number/);
    });

    it('throws when durationSeconds is zero', () => {
      expect(() => createTimerBar({ container, durationSeconds: 0 })).toThrow(/durationSeconds must be a positive number/);
    });

    it('throws when durationSeconds is negative', () => {
      expect(() => createTimerBar({ container, durationSeconds: -10 })).toThrow(/durationSeconds must be a positive number/);
    });
  });

  describe('DOM structure', () => {
    it('appends the timer bar element to the container', () => {
      createTimerBar({ container, durationSeconds: 120 });
      const bar = container.querySelector('.boss-timer-bar');
      expect(bar).not.toBeNull();
    });

    it('has a label element', () => {
      createTimerBar({ container, durationSeconds: 120 });
      const label = container.querySelector('.boss-timer-label');
      expect(label).not.toBeNull();
    });

    it('has a track element', () => {
      createTimerBar({ container, durationSeconds: 120 });
      const track = container.querySelector('.boss-timer-track');
      expect(track).not.toBeNull();
    });

    it('has a fill element inside the track', () => {
      createTimerBar({ container, durationSeconds: 120 });
      const fill = container.querySelector('.boss-timer-fill');
      expect(fill).not.toBeNull();
    });

    it('has a time-up message element', () => {
      createTimerBar({ container, durationSeconds: 120 });
      const msg = container.querySelector('.boss-timer-timesup-message');
      expect(msg).not.toBeNull();
    });

    it('the time-up message is hidden initially', () => {
      createTimerBar({ container, durationSeconds: 120 });
      const msg = container.querySelector('.boss-timer-timesup-message');
      expect(msg.style.display).toBe('none');
    });

    it('the time-up message contains the gentle hint text', () => {
      createTimerBar({ container, durationSeconds: 120 });
      const msg = container.querySelector('.boss-timer-timesup-message');
      expect(msg.textContent).toContain("Time's up");
      expect(msg.textContent).toContain('keep going');
    });
  });

  describe('initial state', () => {
    it('fill width is 100% initially', () => {
      createTimerBar({ container, durationSeconds: 120 });
      const fill = container.querySelector('.boss-timer-fill');
      expect(fill.style.width).toBe('100%');
    });

    it('label shows "Time" initially', () => {
      createTimerBar({ container, durationSeconds: 120 });
      const label = container.querySelector('.boss-timer-label');
      expect(label.textContent).toBe('Time');
    });

    it('fill uses a calm teal color (not red or orange)', () => {
      createTimerBar({ container, durationSeconds: 120 });
      const fill = container.querySelector('.boss-timer-fill');
      // Teal is #5bbfb5 — not red (#ff0000) or orange (#ff8800).
      expect(fill.style.backgroundColor).toBe('rgb(91, 191, 181)');
    });
  });

  describe('setRemaining', () => {
    it('updates fill width proportionally', () => {
      const { setRemaining } = createTimerBar({ container, durationSeconds: 120 });
      setRemaining(60);
      const fill = container.querySelector('.boss-timer-fill');
      expect(fill.style.width).toBe('50%');
    });

    it('clamps to 0 when remaining is negative', () => {
      const { setRemaining } = createTimerBar({ container, durationSeconds: 120 });
      setRemaining(-10);
      const fill = container.querySelector('.boss-timer-fill');
      expect(fill.style.width).toBe('0%');
    });

    it('clamps to durationSeconds when remaining exceeds it', () => {
      const { setRemaining } = createTimerBar({ container, durationSeconds: 120 });
      setRemaining(200);
      const fill = container.querySelector('.boss-timer-fill');
      expect(fill.style.width).toBe('100%');
    });

    it('shows the time-up message when remaining is 0', () => {
      const { setRemaining } = createTimerBar({ container, durationSeconds: 120 });
      setRemaining(0);
      const msg = container.querySelector('.boss-timer-timesup-message');
      expect(msg.style.display).toBe('block');
    });

    it('hides the time-up message when remaining is above 0', () => {
      const { setRemaining } = createTimerBar({ container, durationSeconds: 120 });
      setRemaining(0);
      setRemaining(60);
      const msg = container.querySelector('.boss-timer-timesup-message');
      expect(msg.style.display).toBe('none');
    });

    it('label always shows "Time" (not a numeric countdown)', () => {
      const { setRemaining } = createTimerBar({ container, durationSeconds: 120 });
      setRemaining(60);
      const label = container.querySelector('.boss-timer-label');
      expect(label.textContent).toBe('Time');
      expect(label.textContent).not.toContain('60');
    });
  });

  describe('show and hide', () => {
    it('hide() sets display to none', () => {
      const { hide } = createTimerBar({ container, durationSeconds: 120 });
      hide();
      const bar = container.querySelector('.boss-timer-bar');
      expect(bar.style.display).toBe('none');
    });

    it('show() sets display to flex', () => {
      const { hide, show } = createTimerBar({ container, durationSeconds: 120 });
      hide();
      show();
      const bar = container.querySelector('.boss-timer-bar');
      expect(bar.style.display).toBe('flex');
    });
  });

  describe('destroy', () => {
    it('removes the element from the container', () => {
      const { destroy } = createTimerBar({ container, durationSeconds: 120 });
      destroy();
      const bar = container.querySelector('.boss-timer-bar');
      expect(bar).toBeNull();
    });
  });
});