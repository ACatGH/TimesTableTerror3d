// Wire-level tests for pause/resume loop integration (Milestone 10, issue #55).
//
// These prove:
//   - Escape key shows the pause menu AND pauses the game loop
//   - Resume button resumes the game loop AND hides the pause menu
//   - The pause menu carries mute/volume controls when audioManager is provided

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

describe('startGame — pause/resume loop wiring (M10, issue #55)', () => {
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

  // Helper: mock the renderer, game loop (with pause/resume tracking), and
  // audio, then import a fresh startGame.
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

    // Track pause/resume calls on the game loop.
    const loopState = { paused: false, pauseCalls: 0, resumeCalls: 0 };
    vi.doMock('../../src/engine/loop.js', () => ({
      createGameLoop: () => ({
        start: () => {},
        stop: () => {},
        pause: () => {
          loopState.paused = true;
          loopState.pauseCalls++;
        },
        resume: () => {
          loopState.paused = false;
          loopState.resumeCalls++;
        },
        isPaused: () => loopState.paused,
      }),
    }));

    const { startGame: freshStartGame } = await import('../../src/game/wire.js');
    const { heroBuilderMap: freshBuilders } = await import('../../src/game/heroes.js');

    const container = document.createElement('div');
    const game = freshStartGame('rubarb', {
      container,
      heroBuilders: freshBuilders(),
    });

    return { game, container, loopState };
  }

  it('Escape key pauses the game loop', async () => {
    const { game, loopState } = await setupGame();

    expect(loopState.paused).toBe(false);

    // Dispatch Escape.
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true });
    document.dispatchEvent(event);

    expect(loopState.paused).toBe(true);
    expect(loopState.pauseCalls).toBe(1);

    game.destroy();
  });

  it('Resume button resumes the game loop', async () => {
    const { game, loopState } = await setupGame();

    // Show the menu (pauses the loop).
    game.pauseMenu.show();
    // Manually trigger the pause via Escape to match the real flow.
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true });
    document.dispatchEvent(event);

    expect(loopState.paused).toBe(true);

    // Click Resume.
    const resumeBtn = game.pauseMenu.element.querySelector('button.pause-menu-resume');
    resumeBtn.click();

    expect(loopState.paused).toBe(false);
    expect(loopState.resumeCalls).toBe(1);

    game.destroy();
  });

  it('pause menu is hidden after Resume', async () => {
    const { game } = await setupGame();

    // Show via Escape.
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true });
    document.dispatchEvent(event);

    expect(game.pauseMenu.element.style.display).toBe('flex');

    // Resume.
    const resumeBtn = game.pauseMenu.element.querySelector('button.pause-menu-resume');
    resumeBtn.click();

    expect(game.pauseMenu.element.style.display).toBe('none');

    game.destroy();
  });

  it('pause menu carries audio controls when audioManager is available', async () => {
    // The audio manager is created internally by startGame, so the pause menu
    // should have mute/volume controls.
    const { game } = await setupGame();

    const muteBtn = game.pauseMenu.element.querySelector('button.pause-menu-mute-btn');
    const slider = game.pauseMenu.element.querySelector('input.pause-menu-volume-slider');

    expect(muteBtn).not.toBeNull();
    expect(slider).not.toBeNull();

    game.destroy();
  });

  it('toggle mute in pause menu calls audioManager.setMuted', async () => {
    const { game } = await setupGame();

    const muteBtn = game.pauseMenu.element.querySelector('button.pause-menu-mute-btn');
    expect(muteBtn).not.toBeNull();

    const initialMuted = game.audioManager.isMuted();
    muteBtn.click();

    expect(game.audioManager.isMuted()).toBe(!initialMuted);

    game.destroy();
  });
});