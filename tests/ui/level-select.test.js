// Tests for the level select map (Milestone 10, issue #55).
//
// These prove:
// - The level select renders 6 world cards.
// - Locked worlds show a lock indicator and their Play button is disabled.
// - Clicking a locked world's button does NOT call onWorldSelect.
// - Clicking an unlocked world calls onWorldSelect with the correct worldId.
// - Keyboard navigation works (arrow keys + Enter/Space).
// - destroy() is idempotent and removes the overlay.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createLevelSelect } from '../../src/ui/level-select.js';
import { createWorldState } from '../../src/levels/worlds.js';

describe('level-select (M10)', () => {
  let container;
  let worldState;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    worldState = createWorldState();
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  // -------------------------------------------------------------------------
  // Module shape
  // -------------------------------------------------------------------------

  it('throws TypeError when container is missing', () => {
    expect(() =>
      createLevelSelect({ worldState, onWorldSelect: () => {} }),
    ).toThrow(TypeError);
  });

  it('throws TypeError when worldState is missing', () => {
    expect(() =>
      createLevelSelect({ container, onWorldSelect: () => {} }),
    ).toThrow(TypeError);
  });

  it('throws TypeError when onWorldSelect is not a function', () => {
    expect(() =>
      createLevelSelect({ container, worldState }),
    ).toThrow(TypeError);
  });

  // -------------------------------------------------------------------------
  // DOM structure
  // -------------------------------------------------------------------------

  it('renders 6 world cards', () => {
    const { element } = createLevelSelect({
      container,
      worldState,
      onWorldSelect: () => {},
    });

    const cards = element.querySelectorAll('.level-world-card');
    expect(cards.length).toBe(6);
  });

  it('each card has a data-world attribute matching the world id', () => {
    const { element } = createLevelSelect({
      container,
      worldState,
      onWorldSelect: () => {},
    });

    const cards = element.querySelectorAll('.level-world-card');
    const ids = [...cards].map((c) => Number(c.dataset.world));
    expect(ids).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('each card shows the world name', () => {
    const { element } = createLevelSelect({
      container,
      worldState,
      onWorldSelect: () => {},
    });

    const cards = element.querySelectorAll('.level-world-card');
    // World 1 is "Meadow" — check the name is visible.
    const meadowCard = cards[0];
    expect(meadowCard.textContent).toContain('Meadow');
  });

  // -------------------------------------------------------------------------
  // Locked worlds
  // -------------------------------------------------------------------------

  it('locked worlds have a Play button that is disabled', () => {
    const { element } = createLevelSelect({
      container,
      worldState,
      onWorldSelect: () => {},
    });

    // Only world 1 is unlocked; worlds 2–6 are locked.
    const cards = element.querySelectorAll('.level-world-card');
    for (let i = 1; i < 6; i++) {
      const playBtn = cards[i].querySelector('button.level-play-btn');
      expect(playBtn).not.toBeNull();
      expect(playBtn.disabled).toBe(true);
    }
  });

  it('locked worlds show a lock icon (SVG, not emoji)', () => {
    const { element } = createLevelSelect({
      container,
      worldState,
      onWorldSelect: () => {},
    });

    const cards = element.querySelectorAll('.level-world-card');
    // World 2 (locked) should have an SVG lock icon.
    const lockedCard = cards[1];
    const svg = lockedCard.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg.tagName.toLowerCase()).toBe('svg');
  });

  it('locked worlds show a "Locked" label', () => {
    const { element } = createLevelSelect({
      container,
      worldState,
      onWorldSelect: () => {},
    });

    const cards = element.querySelectorAll('.level-world-card');
    const lockedCard = cards[1]; // World 2
    expect(lockedCard.textContent).toContain('Locked');
  });

  it('clicking a locked world does NOT call onWorldSelect', () => {
    const onWorldSelect = vi.fn();
    const { element } = createLevelSelect({
      container,
      worldState,
      onWorldSelect,
    });

    const cards = element.querySelectorAll('.level-world-card');
    // Click on a locked world card.
    cards[1].click(); // World 2 is locked.

    expect(onWorldSelect).not.toHaveBeenCalled();
  });

  it('keyboard-selecting a locked world does NOT call onWorldSelect', () => {
    const onWorldSelect = vi.fn();
    createLevelSelect({
      container,
      worldState,
      onWorldSelect,
    });

    // Navigate to world 2 (locked) using ArrowRight, then press Enter.
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowRight', bubbles: true }));
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', bubbles: true }));

    expect(onWorldSelect).not.toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // Unlocked worlds
  // -------------------------------------------------------------------------

  it('unlocked world 1 has a Play button', () => {
    const { element } = createLevelSelect({
      container,
      worldState,
      onWorldSelect: () => {},
    });

    const cards = element.querySelectorAll('.level-world-card');
    const playBtn = cards[0].querySelector('button.level-play-btn');
    expect(playBtn).not.toBeNull();
    expect(playBtn.textContent).toBe('Play');
  });

  it('clicking an unlocked world calls onWorldSelect with the correct worldId', () => {
    const onWorldSelect = vi.fn();
    const { element } = createLevelSelect({
      container,
      worldState,
      onWorldSelect,
    });

    const cards = element.querySelectorAll('.level-world-card');
    cards[0].click(); // World 1 is unlocked.

    expect(onWorldSelect).toHaveBeenCalledTimes(1);
    expect(onWorldSelect).toHaveBeenCalledWith(1);
  });

  it('clicking the Play button on an unlocked world calls onWorldSelect', () => {
    const onWorldSelect = vi.fn();
    const { element } = createLevelSelect({
      container,
      worldState,
      onWorldSelect,
    });

    const cards = element.querySelectorAll('.level-world-card');
    const playBtn = cards[0].querySelector('button.level-play-btn');
    playBtn.click();

    expect(onWorldSelect).toHaveBeenCalledTimes(1);
    expect(onWorldSelect).toHaveBeenCalledWith(1);
  });

  it('after unlocking world 2, clicking it calls onWorldSelect with 2', () => {
    const onWorldSelect = vi.fn();
    worldState.unlockWorld(2);

    const { element } = createLevelSelect({
      container,
      worldState,
      onWorldSelect,
    });

    const cards = element.querySelectorAll('.level-world-card');
    // World 2 is now unlocked — it should have a Play button.
    const playBtn = cards[1].querySelector('button.level-play-btn');
    expect(playBtn).not.toBeNull();

    cards[1].click();
    expect(onWorldSelect).toHaveBeenCalledTimes(1);
    expect(onWorldSelect).toHaveBeenCalledWith(2);
  });

  it('keyboard Enter on an unlocked world calls onWorldSelect', () => {
    const onWorldSelect = vi.fn();
    createLevelSelect({
      container,
      worldState,
      onWorldSelect,
    });

    // World 1 is focused by default; press Enter.
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', bubbles: true }));

    expect(onWorldSelect).toHaveBeenCalledTimes(1);
    expect(onWorldSelect).toHaveBeenCalledWith(1);
  });

  it('keyboard Space on an unlocked world calls onWorldSelect', () => {
    const onWorldSelect = vi.fn();
    createLevelSelect({
      container,
      worldState,
      onWorldSelect,
    });

    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true }));

    expect(onWorldSelect).toHaveBeenCalledTimes(1);
    expect(onWorldSelect).toHaveBeenCalledWith(1);
  });

  // -------------------------------------------------------------------------
  // Keyboard navigation
  // -------------------------------------------------------------------------

  it('ArrowRight moves focus to the next card', () => {
    const { element } = createLevelSelect({
      container,
      worldState,
      onWorldSelect: () => {},
    });

    const cards = element.querySelectorAll('.level-world-card');
    // First card should have focus outline initially.
    expect(cards[0].style.outline).not.toBe('');

    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowRight', bubbles: true }));

    // Second card should now have focus outline.
    expect(cards[1].style.outline).not.toBe('');
    expect(cards[0].style.outline).toBe('');
  });

  it('ArrowLeft wraps from first to last card', () => {
    const { element } = createLevelSelect({
      container,
      worldState,
      onWorldSelect: () => {},
    });

    const cards = element.querySelectorAll('.level-world-card');

    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowLeft', bubbles: true }));

    // Last card (world 6) should be focused.
    expect(cards[5].style.outline).not.toBe('');
  });

  // -------------------------------------------------------------------------
  // destroy()
  // -------------------------------------------------------------------------

  it('destroy() removes the overlay from the DOM', () => {
    const { element, destroy } = createLevelSelect({
      container,
      worldState,
      onWorldSelect: () => {},
    });

    expect(container.contains(element)).toBe(true);
    destroy();
    expect(container.contains(element)).toBe(false);
  });

  it('destroy() is idempotent', () => {
    const { destroy } = createLevelSelect({
      container,
      worldState,
      onWorldSelect: () => {},
    });

    destroy();
    expect(() => destroy()).not.toThrow();
  });

  it('clicking a card after destroy does NOT call onWorldSelect', () => {
    const onWorldSelect = vi.fn();
    const { element, destroy } = createLevelSelect({
      container,
      worldState,
      onWorldSelect,
    });

    const cards = element.querySelectorAll('.level-world-card');
    destroy();

    cards[0].click();
    expect(onWorldSelect).not.toHaveBeenCalled();
  });
});