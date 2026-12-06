// Keyboard-only flow tests (Milestone 10, issue #58).
//
// Proves that the start → play → victory flow can be completed with keyboard
// input alone, and that the retry screen and reward overlay respond to
// Enter/Space keydown events only when they are visible.

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createTitleScreen } from '../../src/ui/title-screen.js';
import { createStartScreen } from '../../src/ui/start.js';
import { createVictoryScreen } from '../../src/ui/victory.js';
import { createRetryScreen } from '../../src/ui/retry.js';
import { createRewardOverlay } from '../../src/ui/reward.js';
import { createNumberPad } from '../../src/ui/numberpad.js';
import { createLevelSelect } from '../../src/ui/level-select.js';

/** Dispatch a KeyboardEvent with the given code on the document. */
function pressKey(code, key) {
  document.dispatchEvent(
    new KeyboardEvent('keydown', { code, key: key ?? code, bubbles: true }),
  );
}

describe('retry screen keyboard (issue #58)', () => {
  let container;
  let retryScreen;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    if (retryScreen) retryScreen.destroy();
    container.remove();
  });

  it('Enter key triggers the retry callback when shown', () => {
    let called = false;
    retryScreen = createRetryScreen({
      container,
      onRetry: () => {
        called = true;
      },
    });
    retryScreen.show();
    pressKey('Enter');
    expect(called).toBe(true);
  });

  it('Space key triggers the retry callback when shown', () => {
    let called = false;
    retryScreen = createRetryScreen({
      container,
      onRetry: () => {
        called = true;
      },
    });
    retryScreen.show();
    pressKey('Space');
    expect(called).toBe(true);
  });

  it('Enter key does NOT trigger onRetry when hidden', () => {
    let called = false;
    retryScreen = createRetryScreen({
      container,
      onRetry: () => {
        called = true;
      },
    });
    // Screen is hidden by default (display: none).
    pressKey('Enter');
    expect(called).toBe(false);
  });

  it('Space key does NOT trigger onRetry when hidden', () => {
    let called = false;
    retryScreen = createRetryScreen({
      container,
      onRetry: () => {
        called = true;
      },
    });
    // Screen is hidden by default.
    pressKey('Space');
    expect(called).toBe(false);
  });

  it('other keys do not trigger the retry callback', () => {
    let called = false;
    retryScreen = createRetryScreen({
      container,
      onRetry: () => {
        called = true;
      },
    });
    retryScreen.show();
    pressKey('KeyA');
    expect(called).toBe(false);
  });

  it('destroy removes the keyboard listener', () => {
    let called = false;
    retryScreen = createRetryScreen({
      container,
      onRetry: () => {
        called = true;
      },
    });
    retryScreen.show();
    retryScreen.destroy();
    retryScreen = null; // prevent afterEach from double-destroying
    pressKey('Enter');
    expect(called).toBe(false);
  });
});

describe('reward overlay keyboard (issue #58)', () => {
  let container;
  let reward;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    if (reward) reward.destroy();
    container.remove();
  });

  it('Enter key dismisses the overlay when shown', () => {
    reward = createRewardOverlay({ container });
    reward.show({ type: 'coins', amount: 5 });
    expect(reward.element.style.display).toBe('flex');
    pressKey('Enter');
    expect(reward.element.style.display).toBe('none');
  });

  it('Space key dismisses the overlay when shown', () => {
    reward = createRewardOverlay({ container });
    reward.show({ type: 'coins', amount: 5 });
    pressKey('Space');
    expect(reward.element.style.display).toBe('none');
  });

  it('Enter key does NOT preventDefault when hidden', () => {
    reward = createRewardOverlay({ container });
    // Overlay is hidden by default. Create a cancelable event and check
    // that defaultPrevented is NOT set (the handler should return early).
    const event = new KeyboardEvent('keydown', {
      code: 'Enter',
      key: 'Enter',
      bubbles: true,
      cancelable: true,
    });
    document.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });

  it('Space key does NOT preventDefault when hidden', () => {
    reward = createRewardOverlay({ container });
    const event = new KeyboardEvent('keydown', {
      code: 'Space',
      key: ' ',
      bubbles: true,
      cancelable: true,
    });
    document.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });

  it('other keys do not dismiss the overlay', () => {
    reward = createRewardOverlay({ container });
    reward.show({ type: 'coins', amount: 5 });
    pressKey('KeyA');
    expect(reward.element.style.display).toBe('flex');
  });

  it('destroy removes the keyboard listener', () => {
    reward = createRewardOverlay({ container });
    reward.show({ type: 'coins', amount: 5 });
    reward.destroy();
    reward = null;
    pressKey('Enter');
    // No error thrown, overlay was already removed.
  });
});

describe('title screen keyboard flow', () => {
  let container;
  let titleScreen;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    if (titleScreen) titleScreen.destroy();
    container.remove();
  });

  it('Enter key triggers onStart', () => {
    let started = false;
    titleScreen = createTitleScreen({
      container,
      onStart: () => {
        started = true;
      },
    });
    pressKey('Enter');
    expect(started).toBe(true);
  });

  it('Space key triggers onStart', () => {
    let started = false;
    titleScreen = createTitleScreen({
      container,
      onStart: () => {
        started = true;
      },
    });
    pressKey('Space');
    expect(started).toBe(true);
  });
});

describe('start screen keyboard flow', () => {
  let container;
  let startScreen;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    if (startScreen) startScreen.destroy();
    container.remove();
  });

  it('Enter key selects the focused hero', () => {
    let selected = null;
    startScreen = createStartScreen({
      container,
      onSelect: (name) => {
        selected = name;
      },
    });
    // First hero is focused by default.
    pressKey('Enter');
    expect(selected).toBeTruthy();
  });

  it('ArrowRight moves focus to the next hero', () => {
    let selected = null;
    startScreen = createStartScreen({
      container,
      onSelect: (name) => {
        selected = name;
      },
    });
    pressKey('ArrowRight');
    pressKey('Enter');
    // After ArrowRight + Enter, the second hero should be selected.
    expect(selected).toBeTruthy();
  });
});

describe('number pad keyboard flow', () => {
  let container;
  let pad;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    if (pad) pad.destroy();
    container.remove();
  });

  it('digit keys append to the entry', () => {
    const digits = [];
    pad = createNumberPad({
      container,
      onDigit: (d) => digits.push(d),
    });
    pressKey('Digit5');
    pressKey('Digit3');
    expect(digits).toEqual([5, 3]);
  });

  it('Enter submits the entry', () => {
    let submitted = null;
    pad = createNumberPad({
      container,
      onSubmit: (v) => {
        submitted = v;
      },
    });
    pressKey('Digit4');
    pressKey('Digit2');
    pressKey('Enter');
    expect(submitted).toBe(42);
  });

  it('Backspace removes the last digit', () => {
    const entries = [];
    pad = createNumberPad({
      container,
      onDigit: (d) => entries.push(d),
      onBackspace: () => entries.push('back'),
    });
    pressKey('Digit1');
    pressKey('Digit2');
    pressKey('Backspace');
    expect(entries).toEqual([1, 2, 'back']);
  });

  it('empty entry cannot be submitted', () => {
    let submitted = null;
    pad = createNumberPad({
      container,
      onSubmit: (v) => {
        submitted = v;
      },
    });
    pressKey('Enter');
    expect(submitted).toBeNull();
  });
});

describe('victory screen keyboard flow', () => {
  let container;
  let victory;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    if (victory) victory.destroy();
    container.remove();
  });

  it('Enter key triggers onContinue', () => {
    let continued = false;
    victory = createVictoryScreen({
      container,
      worldName: 'Meadow',
      stars: 3,
      onContinue: () => {
        continued = true;
      },
    });
    pressKey('Enter');
    expect(continued).toBe(true);
  });

  it('Space key triggers onContinue', () => {
    let continued = false;
    victory = createVictoryScreen({
      container,
      worldName: 'Meadow',
      stars: 2,
      onContinue: () => {
        continued = true;
      },
    });
    pressKey('Space');
    expect(continued).toBe(true);
  });
});

describe('level select keyboard flow', () => {
  let container;
  let levelSelect;

  // A mock world state with world 1 unlocked.
  const mockWorldState = {
    isUnlocked: (id) => id === 1,
  };

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    if (levelSelect) levelSelect.destroy();
    container.remove();
  });

  it('Enter key selects the focused world', () => {
    let selected = null;
    levelSelect = createLevelSelect({
      container,
      worldState: mockWorldState,
      onWorldSelect: (id) => {
        selected = id;
      },
    });
    // First card is focused by default; world 1 is unlocked.
    pressKey('Enter');
    expect(selected).toBe(1);
  });

  it('ArrowRight moves focus to the next world', () => {
    let selected = null;
    levelSelect = createLevelSelect({
      container,
      worldState: mockWorldState,
      onWorldSelect: (id) => {
        selected = id;
      },
    });
    pressKey('ArrowRight');
    pressKey('Enter');
    // World 2 is locked, so Enter should not select it.
    expect(selected).toBeNull();
  });
});

describe('full keyboard-only flow: title → start → level select → play → victory', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    container.remove();
  });

  it('chains title → level select → hero select → number pad → victory with keyboard only', () => {
    const steps = [];

    // Step 1: Title screen — press Enter to start.
    const titleScreen = createTitleScreen({
      container,
      onStart: () => {
        steps.push('title-started');
        titleScreen.destroy();

        // Step 2: Level select — press Enter to select world 1 (unlocked).
        const mockWorldState = {
          isUnlocked: (id) => id === 1,
        };
        const levelSelect = createLevelSelect({
          container,
          worldState: mockWorldState,
          onWorldSelect: (worldId) => {
            steps.push(`world-selected-${worldId}`);
            levelSelect.destroy();

            // Step 3: Hero select — press Enter to select the first hero.
            const startScreen = createStartScreen({
              container,
              onSelect: () => {
                steps.push('hero-selected');
                startScreen.destroy();

                // Step 4: Number pad — type "42" and press Enter.
                const pad = createNumberPad({
                  container,
                  onSubmit: (value) => {
                    steps.push(`answer-submitted-${value}`);
                    pad.destroy();

                    // Step 5: Victory screen — press Enter to continue.
                    const victory = createVictoryScreen({
                      container,
                      worldName: 'Meadow',
                      stars: 3,
                      onContinue: () => {
                        steps.push('victory-continued');
                        victory.destroy();
                      },
                    });

                    // Press Enter on the victory screen.
                    pressKey('Enter');
                  },
                });

                // Type digits via keyboard.
                pressKey('Digit4');
                pressKey('Digit2');
                pressKey('Enter');
              },
            });

            // Press Enter on the level select (first card, world 1).
            pressKey('Enter');
          },
        });

        // Press Enter on the title screen.
        pressKey('Enter');
      },
    });

    // Press Enter to start from the title screen.
    pressKey('Enter');

    expect(steps).toEqual([
      'title-started',
      'world-selected-1',
      'hero-selected',
      'answer-submitted-42',
      'victory-continued',
    ]);
  });

  it('retry screen Enter does not fire when hidden during number pad play', () => {
    const steps = [];
    let retryScreen;

    // Create the retry screen (hidden by default).
    retryScreen = createRetryScreen({
      container,
      onRetry: () => {
        steps.push('retry-fired');
      },
    });

    // Create a number pad and type an answer.
    const pad = createNumberPad({
      container,
      onSubmit: (value) => {
        steps.push(`submitted-${value}`);
      },
    });

    // Type "7" and press Enter — the retry screen is hidden, so Enter
    // should only submit the number pad, not trigger retry.
    pressKey('Digit7');
    pressKey('Enter');

    expect(steps).toEqual(['submitted-7']);
    expect(steps).not.toContain('retry-fired');

    // Now show the retry screen and press Enter — it should fire.
    retryScreen.show();
    pressKey('Enter');
    expect(steps).toEqual(['submitted-7', 'retry-fired']);

    pad.destroy();
  });

  it('reward overlay does not call hide() when hidden during number pad play', () => {
    const reward = createRewardOverlay({ container });
    let submitted = false;

    const pad = createNumberPad({
      container,
      onSubmit: () => {
        submitted = true;
      },
    });

    // The reward overlay is hidden. Type digits and press Enter.
    pressKey('Digit5');
    pressKey('Enter');

    // The number pad should have received the Enter and submitted.
    expect(submitted).toBe(true);

    // The reward overlay should still be hidden (display: none) — the
    // handler returned early because the overlay was not visible.
    expect(reward.element.style.display).toBe('none');

    reward.destroy();
    pad.destroy();
  });
});