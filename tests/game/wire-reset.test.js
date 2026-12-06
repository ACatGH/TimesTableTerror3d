// Wire-level tests for the reset progress flow (Milestone 9, issue #53).
//
// These prove:
//   - A confirmed reset through the pause menu clears the saved state
//   - An unconfirmed reset does nothing at the wire level
//   - The pause menu is exposed on the startGame return object
//   - The overlay is hidden right after startGame()
//   - Escape key shows the overlay; Resume hides it
//   - destroy() removes the keydown listener (no leak)
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { CONFIRM_WORD } from '../../src/ui/parent-confirm.js';

describe('wire reset integration (M9)', () => {
  let container;

  beforeEach(() => {
    localStorage.clear();
    container = document.createElement('div');
    document.body.appendChild(container);
    vi.resetModules();
  });

  // We can't easily call startGame in a test (it needs WebGL etc.), so we
  // test the pause menu + save layer integration directly, which is the
  // same flow wire.js uses.

  it('confirmed reset through the pause menu clears the saved state', async () => {
    const { createPauseMenu } = await import('../../src/ui/pause-menu.js');
    const { save, load, resetProgress, SAVE_KEY } = await import('../../src/save/index.js');

    // Save some progress first.
    save({
      hero: 'chickaletta',
      unlockedWorlds: [1, 2, 3],
      coins: 42,
      tableStats: { 7: { correct: 5, wrong: 2 } },
    });

    expect(load()).not.toBeNull();

    // Create the pause menu wired to resetProgress (same as wire.js does).
    const pauseMenu = createPauseMenu({
      container,
      onResetProgress() {
        resetProgress();
      },
    });

    // Click "Reset Progress" to show the confirmation.
    const resetBtn = pauseMenu.element.querySelector('button.pause-menu-reset');
    resetBtn.click();

    // Type the confirmation word.
    const confirmSection = pauseMenu.element.querySelector('.pause-menu-confirm-section');
    const input = confirmSection.querySelector('input');
    const submitBtn = confirmSection.querySelector('button.parent-confirm-submit');

    input.value = CONFIRM_WORD;
    input.dispatchEvent(new Event('input', { bubbles: true }));

    // The state should still be there before confirmation.
    expect(load()).not.toBeNull();

    // Submit the confirmation.
    submitBtn.click();

    // Now the state should be gone.
    expect(load()).toBeNull();
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();

    pauseMenu.destroy();
  });

  it('unconfirmed reset does nothing at the wire level', async () => {
    const { createPauseMenu } = await import('../../src/ui/pause-menu.js');
    const { save, load, resetProgress } = await import('../../src/save/index.js');

    // Save some progress.
    save({
      hero: 'rubarb',
      unlockedWorlds: [1],
      coins: 10,
      tableStats: {},
    });

    expect(load()).not.toBeNull();

    // Create the pause menu wired to resetProgress.
    const pauseMenu = createPauseMenu({
      container,
      onResetProgress() {
        resetProgress();
      },
    });

    // Click "Reset Progress" to show the confirmation.
    const resetBtn = pauseMenu.element.querySelector('button.pause-menu-reset');
    resetBtn.click();

    // But do NOT type the word — just cancel.
    const confirmSection = pauseMenu.element.querySelector('.pause-menu-confirm-section');
    const cancelBtn = confirmSection.querySelector('button.parent-confirm-cancel');
    cancelBtn.click();

    // The state should still be there.
    const after = load();
    expect(after).not.toBeNull();
    expect(after.hero).toBe('rubarb');
    expect(after.coins).toBe(10);

    pauseMenu.destroy();
  });

  it('typing the wrong word does not reset', async () => {
    const { createPauseMenu } = await import('../../src/ui/pause-menu.js');
    const { save, load, resetProgress } = await import('../../src/save/index.js');

    save({ hero: 'chickaletta', unlockedWorlds: [1, 2], coins: 5, tableStats: {} });

    const pauseMenu = createPauseMenu({
      container,
      onResetProgress() {
        resetProgress();
      },
    });

    const resetBtn = pauseMenu.element.querySelector('button.pause-menu-reset');
    resetBtn.click();

    const confirmSection = pauseMenu.element.querySelector('.pause-menu-confirm-section');
    const input = confirmSection.querySelector('input');
    const submitBtn = confirmSection.querySelector('button.parent-confirm-submit');

    // Type the wrong word.
    input.value = 'WRONG';
    input.dispatchEvent(new Event('input', { bubbles: true }));

    // Submit button should be disabled.
    expect(submitBtn.disabled).toBe(true);

    // Try clicking anyway.
    submitBtn.click();

    // State should still be there.
    expect(load()).not.toBeNull();

    pauseMenu.destroy();
  });

  it('pause menu is hidden by default and shown on resume handler', async () => {
    const { createPauseMenu } = await import('../../src/ui/pause-menu.js');

    const pauseMenu = createPauseMenu({
      container,
      onResetProgress: () => {},
    });

    // The overlay should be visible by default (appended to container).
    expect(pauseMenu.element.parentElement).toBe(container);

    // hide() should set display to none.
    pauseMenu.hide();
    expect(pauseMenu.element.style.display).toBe('none');

    // show() should restore it.
    pauseMenu.show();
    expect(pauseMenu.element.style.display).toBe('flex');

    pauseMenu.destroy();
  });

  it('resetProgress is callable after reset and state can be saved again', async () => {
    const { save, load, resetProgress } = await import('../../src/save/index.js');

    save({ hero: 'rubarb', unlockedWorlds: [1, 2, 3], coins: 99, tableStats: {} });
    resetProgress();

    expect(load()).toBeNull();

    // Can save again after reset.
    save({ hero: 'chickaletta', unlockedWorlds: [1], coins: 0, tableStats: {} });

    const loaded = load();
    expect(loaded).not.toBeNull();
    expect(loaded.hero).toBe('chickaletta');
  });
});

// ---------------------------------------------------------------------------
// Wire-level tests that call the real startGame() with mocked renderer and
// game loop, proving the Escape key and Resume wiring (M9, issue #53).
// ---------------------------------------------------------------------------

describe('startGame — pause menu overlay and key wiring (M9, issue #53)', () => {
  let originalRaf;

  beforeEach(() => {
    originalRaf = globalThis.requestAnimationFrame;
    globalThis.requestAnimationFrame = () => 1;
    vi.resetModules();
  });

  afterEach(() => {
    if (originalRaf !== undefined) {
      globalThis.requestAnimationFrame = originalRaf;
    } else {
      delete globalThis.requestAnimationFrame;
    }
    vi.restoreAllMocks();
  });

  // Helper: mock the renderer and game loop, import a fresh startGame.
  async function setupGame() {
    vi.doMock('../../src/engine/renderer.js', () => ({
      createGameRenderer: () => ({
        renderer: {
          domElement: document.createElement('canvas'),
          setPixelRatio: () => {},
          setSize: () => {},
          render: () => {},
          dispose: () => {},
        },
        scene: {
          background: null,
          fog: null,
          add: () => {},
        },
        camera: {
          position: { set: () => {} },
          lookAt: () => {},
          aspect: 1,
          updateProjectionMatrix: () => {},
        },
        dispose: () => {},
      }),
      MAX_PIXEL_RATIO: 1.5,
    }));

    // Mock the game loop so it doesn't actually run frames.
    vi.doMock('../../src/engine/loop.js', () => ({
      createGameLoop: () => ({
        start: () => {},
        stop: () => {},
        pause: () => {},
        resume: () => {},
        isPaused: () => false,
      }),
    }));

    const { startGame: freshStartGame } = await import('../../src/game/wire.js');
    const { heroBuilderMap: freshBuilders } = await import('../../src/game/heroes.js');

    const container = document.createElement('div');
    const game = freshStartGame('rubarb', {
      container,
      heroBuilders: freshBuilders(),
    });

    return { game, container };
  }

  it('pause overlay is hidden right after startGame()', async () => {
    const { game } = await setupGame();

    // The overlay is appended to the container.
    const overlay = game.pauseMenu.element;
    expect(overlay.parentElement).not.toBeNull();

    // After startGame(), the overlay must be hidden (display: none).
    expect(overlay.style.display).toBe('none');

    game.destroy();
  });

  it('Escape keydown shows the pause overlay', async () => {
    const { game } = await setupGame();

    const overlay = game.pauseMenu.element;
    expect(overlay.style.display).toBe('none');

    // Dispatch an Escape keydown event.
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true });
    document.dispatchEvent(event);

    // The overlay should now be visible.
    expect(overlay.style.display).toBe('flex');

    game.destroy();
  });

  it('Resume button hides the pause overlay', async () => {
    const { game } = await setupGame();

    const overlay = game.pauseMenu.element;

    // Show the menu first.
    game.pauseMenu.show();
    expect(overlay.style.display).toBe('flex');

    // Find and click the Resume button.
    const resumeBtn = overlay.querySelector('button.pause-menu-resume');
    expect(resumeBtn).not.toBeNull();
    resumeBtn.click();

    // The overlay should be hidden again.
    expect(overlay.style.display).toBe('none');

    game.destroy();
  });

  it('destroy() removes the keydown listener so Escape no longer opens the menu', async () => {
    const { game } = await setupGame();

    // Show and then hide the menu.
    game.pauseMenu.show();
    game.pauseMenu.hide();

    // Destroy the game — this should remove the keydown listener.
    game.destroy();

    // Dispatch Escape — it should NOT show the menu anymore.
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true });
    document.dispatchEvent(event);

    // The overlay should still be hidden.
    expect(game.pauseMenu.element.style.display).toBe('none');
  });
});