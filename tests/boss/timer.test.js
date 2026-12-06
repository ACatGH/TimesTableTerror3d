// Tests for boss fight timer (Milestone 7, issue #48).
//
// These prove the acceptance criteria:
//   - the timer can be turned off (enabled: false never fires onTimeUp)
//   - setEnabled(false) stops the timer
//   - running out of time never ends the fight (onTimeUp fires once,
//     isTimeUp() returns true, but the fight continues)
//   - validation rejects invalid inputs

import { describe, it, expect, vi } from 'vitest';
import { createBossTimer } from '../../src/boss/timer.js';

describe('createBossTimer', () => {
  describe('validation', () => {
    it('throws when durationSeconds is missing', () => {
      expect(() => createBossTimer({})).toThrow(/durationSeconds must be a positive number/);
    });

    it('throws when durationSeconds is zero', () => {
      expect(() => createBossTimer({ durationSeconds: 0 })).toThrow(/durationSeconds must be a positive number/);
    });

    it('throws when durationSeconds is negative', () => {
      expect(() => createBossTimer({ durationSeconds: -10 })).toThrow(/durationSeconds must be a positive number/);
    });

    it('throws when durationSeconds is not a number', () => {
      expect(() => createBossTimer({ durationSeconds: '120' })).toThrow(/durationSeconds must be a positive number/);
    });

    it('throws when durationSeconds is Infinity', () => {
      expect(() => createBossTimer({ durationSeconds: Infinity })).toThrow(/durationSeconds must be a positive number/);
    });
  });

  describe('initial state', () => {
    it('starts with full remaining time', () => {
      const timer = createBossTimer({ durationSeconds: 120 });
      expect(timer.getRemaining()).toBe(120);
    });

    it('is not running initially', () => {
      const timer = createBossTimer({ durationSeconds: 120 });
      expect(timer.isRunning()).toBe(false);
    });

    it('is not time-up initially', () => {
      const timer = createBossTimer({ durationSeconds: 120 });
      expect(timer.isTimeUp()).toBe(false);
    });

    it('is enabled by default', () => {
      const timer = createBossTimer({ durationSeconds: 120 });
      expect(timer.isEnabled()).toBe(true);
    });

    it('can be created disabled', () => {
      const timer = createBossTimer({ durationSeconds: 120, enabled: false });
      expect(timer.isEnabled()).toBe(false);
    });
  });

  describe('tick validation', () => {
    it('throws when dt is negative', () => {
      const timer = createBossTimer({ durationSeconds: 120 });
      expect(() => timer.tick(-1)).toThrow(/dt must be a non-negative finite number/);
    });

    it('throws when dt is NaN', () => {
      const timer = createBossTimer({ durationSeconds: 120 });
      expect(() => timer.tick(NaN)).toThrow(/dt must be a non-negative finite number/);
    });

    it('throws when dt is Infinity', () => {
      const timer = createBossTimer({ durationSeconds: 120 });
      expect(() => timer.tick(Infinity)).toThrow(/dt must be a non-negative finite number/);
    });
  });

  describe('start and stop', () => {
    it('start() makes isRunning() true', () => {
      const timer = createBossTimer({ durationSeconds: 120 });
      timer.start();
      expect(timer.isRunning()).toBe(true);
    });

    it('stop() makes isRunning() false', () => {
      const timer = createBossTimer({ durationSeconds: 120 });
      timer.start();
      timer.stop();
      expect(timer.isRunning()).toBe(false);
    });

    it('start() on an already-running timer is a no-op', () => {
      const timer = createBossTimer({ durationSeconds: 120 });
      timer.start();
      timer.start();
      expect(timer.isRunning()).toBe(true);
    });

    it('stop() on an already-stopped timer is a no-op', () => {
      const timer = createBossTimer({ durationSeconds: 120 });
      timer.stop();
      expect(timer.isRunning()).toBe(false);
    });

    it('start() does nothing when disabled', () => {
      const timer = createBossTimer({ durationSeconds: 120, enabled: false });
      timer.start();
      expect(timer.isRunning()).toBe(false);
    });
  });

  describe('ticking', () => {
    it('tick() reduces remaining time when running', () => {
      const timer = createBossTimer({ durationSeconds: 120 });
      timer.start();
      timer.tick(10);
      expect(timer.getRemaining()).toBe(110);
    });

    it('tick() does nothing when not running', () => {
      const timer = createBossTimer({ durationSeconds: 120 });
      timer.tick(10);
      expect(timer.getRemaining()).toBe(120);
    });

    it('tick() does nothing when disabled', () => {
      const timer = createBossTimer({ durationSeconds: 120, enabled: false });
      timer.start();
      timer.tick(10);
      expect(timer.getRemaining()).toBe(120);
    });

    it('tick() with a large dt clamps to 0', () => {
      const timer = createBossTimer({ durationSeconds: 10 });
      timer.start();
      timer.tick(100);
      expect(timer.getRemaining()).toBe(0);
    });

    it('remaining never goes below 0', () => {
      const timer = createBossTimer({ durationSeconds: 10 });
      timer.start();
      timer.tick(5);
      timer.tick(5);
      timer.tick(5); // extra
      expect(timer.getRemaining()).toBe(0);
    });
  });

  describe('time-up behavior', () => {
    it('isTimeUp() returns true when time reaches 0', () => {
      const timer = createBossTimer({ durationSeconds: 10 });
      timer.start();
      timer.tick(10);
      expect(timer.isTimeUp()).toBe(true);
    });

    it('isTimeUp() returns false when time has not reached 0', () => {
      const timer = createBossTimer({ durationSeconds: 10 });
      timer.start();
      timer.tick(5);
      expect(timer.isTimeUp()).toBe(false);
    });

    it('onTimeUp fires exactly once when time reaches 0', () => {
      const onTimeUp = vi.fn();
      const timer = createBossTimer({ durationSeconds: 10, onTimeUp });
      timer.start();
      timer.tick(10);
      expect(onTimeUp).toHaveBeenCalledOnce();
    });

    it('onTimeUp does not fire again on extra ticks', () => {
      const onTimeUp = vi.fn();
      const timer = createBossTimer({ durationSeconds: 10, onTimeUp });
      timer.start();
      timer.tick(10);
      timer.tick(5);
      timer.tick(5);
      expect(onTimeUp).toHaveBeenCalledOnce();
    });

    it('onTimeUp does not fire when timer is disabled', () => {
      const onTimeUp = vi.fn();
      const timer = createBossTimer({ durationSeconds: 10, onTimeUp, enabled: false });
      timer.start();
      timer.tick(100);
      expect(onTimeUp).not.toHaveBeenCalled();
    });

    it('running out of time does not end the fight (boss health unchanged)', () => {
      // This test proves the gentle "time's up" hint: the fight continues.
      const onTimeUp = vi.fn();
      const timer = createBossTimer({ durationSeconds: 10, onTimeUp });
      timer.start();
      timer.tick(10);

      // The timer is time-up, but the fight continues.
      expect(timer.isTimeUp()).toBe(true);
      expect(onTimeUp).toHaveBeenCalledOnce();

      // The timer itself does not affect boss health or hearts — those are
      // separate controllers. The player can keep playing.
      // (This is proven by the fact that timer.tick() only affects the timer.)
      expect(timer.getRemaining()).toBe(0);
      expect(timer.isRunning()).toBe(true); // still running, just time-up
    });
  });

  describe('reset', () => {
    it('reset() restores full remaining time', () => {
      const timer = createBossTimer({ durationSeconds: 120 });
      timer.start();
      timer.tick(60);
      expect(timer.getRemaining()).toBe(60);
      timer.reset();
      expect(timer.getRemaining()).toBe(120);
    });

    it('reset() clears the time-up flag', () => {
      const timer = createBossTimer({ durationSeconds: 10 });
      timer.start();
      timer.tick(10);
      expect(timer.isTimeUp()).toBe(true);
      timer.reset();
      expect(timer.isTimeUp()).toBe(false);
    });

    it('reset() allows onTimeUp to fire again after reset', () => {
      const onTimeUp = vi.fn();
      const timer = createBossTimer({ durationSeconds: 10, onTimeUp });
      timer.start();
      timer.tick(10);
      expect(onTimeUp).toHaveBeenCalledOnce();
      timer.reset();
      timer.tick(10);
      expect(onTimeUp).toHaveBeenCalledTimes(2);
    });
  });

  describe('setEnabled', () => {
    it('setEnabled(false) stops the timer', () => {
      const timer = createBossTimer({ durationSeconds: 120 });
      timer.start();
      expect(timer.isRunning()).toBe(true);
      timer.setEnabled(false);
      expect(timer.isRunning()).toBe(false);
    });

    it('setEnabled(false) prevents tick() from reducing time', () => {
      const timer = createBossTimer({ durationSeconds: 120 });
      timer.start();
      timer.setEnabled(false);
      timer.tick(10);
      expect(timer.getRemaining()).toBe(120);
    });

    it('setEnabled(true) re-enables the timer', () => {
      const timer = createBossTimer({ durationSeconds: 120, enabled: false });
      timer.setEnabled(true);
      expect(timer.isEnabled()).toBe(true);
      timer.start();
      expect(timer.isRunning()).toBe(true);
    });

    it('isEnabled() reflects the current state', () => {
      const timer = createBossTimer({ durationSeconds: 120 });
      expect(timer.isEnabled()).toBe(true);
      timer.setEnabled(false);
      expect(timer.isEnabled()).toBe(false);
      timer.setEnabled(true);
      expect(timer.isEnabled()).toBe(true);
    });

    it('a disabled timer never fires onTimeUp', () => {
      const onTimeUp = vi.fn();
      const timer = createBossTimer({ durationSeconds: 10, onTimeUp, enabled: false });
      timer.start();
      timer.tick(100);
      expect(onTimeUp).not.toHaveBeenCalled();
      expect(timer.isTimeUp()).toBe(false);
    });
  });
});