// Tests for the reward celebration overlay (Milestone 6, issue #44).
//
// These prove the acceptance criteria:
//   - the overlay shows the correct celebratory line for each reward type
//   - the overlay can be shown, hidden and destroyed

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRewardOverlay, REWARD_DISPLAY_MS, MIN_MESSAGE_FONT_SIZE } from '../../src/ui/reward.js';

describe('createRewardOverlay', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('throws when container is missing', () => {
    expect(() => createRewardOverlay()).toThrow(/container/);
  });

  it('creates the overlay element', () => {
    const overlay = createRewardOverlay({ container });
    expect(overlay.element).toBeDefined();
    expect(overlay.element.className).toBe('reward-overlay');
    expect(container.querySelector('.reward-overlay')).toBe(overlay.element);
  });

  it('overlay is hidden by default', () => {
    const overlay = createRewardOverlay({ container });
    expect(overlay.element.style.display).toBe('none');
  });

  it('shows the overlay with coins reward', () => {
    const overlay = createRewardOverlay({ container });
    overlay.show({ type: 'coins', amount: 5 });

    expect(overlay.element.style.display).toBe('flex');
    expect(overlay.element.textContent).toContain('5 coins');
    expect(overlay.element.textContent).toContain('Nice work');
  });

  it('shows the overlay with heart refill reward', () => {
    const overlay = createRewardOverlay({ container });
    overlay.show({ type: 'heartRefill', amount: 1 });

    expect(overlay.element.style.display).toBe('flex');
    expect(overlay.element.textContent).toContain('Hearts refilled');
    expect(overlay.element.textContent).toContain('Great job');
  });

  it('shows the overlay with hint token reward', () => {
    const overlay = createRewardOverlay({ container });
    overlay.show({ type: 'hintToken', amount: 1 });

    expect(overlay.element.style.display).toBe('flex');
    expect(overlay.element.textContent).toContain('Hint token earned');
    expect(overlay.element.textContent).toContain('Well done');
  });

  it('shows the overlay with unknown reward type (fallback)', () => {
    const overlay = createRewardOverlay({ container });
    overlay.show({ type: 'unknown', amount: 1 });

    expect(overlay.element.style.display).toBe('flex');
    expect(overlay.element.textContent).toContain('Reward earned');
  });

  it('auto-hides after the configured delay', () => {
    const overlay = createRewardOverlay({ container });
    overlay.show({ type: 'coins', amount: 5 });

    expect(overlay.element.style.display).toBe('flex');

    vi.advanceTimersByTime(REWARD_DISPLAY_MS);

    expect(overlay.element.style.display).toBe('none');
  });

  it('can be hidden manually before the delay', () => {
    const overlay = createRewardOverlay({ container });
    overlay.show({ type: 'coins', amount: 5 });

    overlay.hide();

    expect(overlay.element.style.display).toBe('none');
  });

  it('hides on click', () => {
    const overlay = createRewardOverlay({ container });
    overlay.show({ type: 'coins', amount: 5 });

    overlay.element.click();

    expect(overlay.element.style.display).toBe('none');
  });

  it('destroy removes the element and cleans up', () => {
    const overlay = createRewardOverlay({ container });
    overlay.show({ type: 'coins', amount: 5 });

    overlay.destroy();

    expect(container.querySelector('.reward-overlay')).toBeNull();
  });

  it('show is a no-op after destroy', () => {
    const overlay = createRewardOverlay({ container });
    overlay.destroy();

    overlay.show({ type: 'coins', amount: 5 });
    // Should not throw or change anything
  });

  it('hide is a no-op after destroy', () => {
    const overlay = createRewardOverlay({ container });
    overlay.destroy();

    overlay.hide();
    // Should not throw
  });

  it('message uses the minimum font size', () => {
    const overlay = createRewardOverlay({ container });
    const message = overlay.element.querySelector('.reward-message');
    expect(message.style.fontSize).toBe(`${MIN_MESSAGE_FONT_SIZE}px`);
  });
});