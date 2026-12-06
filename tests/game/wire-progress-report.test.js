// Wire-level tests for the parent progress report (Milestone 9, issue #54).
//
// These prove the acceptance criteria at the same seam the reset flow is
// tested at (tests/game/wire-reset.test.js):
//   - startGame() exposes the report and it is hidden right after start
//   - the pause menu carries a Progress Report button
//   - pressing it does NOT reveal the report; the typed-word parent check is
//     required first
//   - confirming the word reveals the report
//   - the report lists the tables the child gets wrong most, worst first
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { CONFIRM_WORD } from '../../src/ui/parent-confirm.js';

describe('startGame — parent progress report (M9, issue #54)', () => {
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

  it('exposes the report, hidden right after startGame()', async () => {
    const { game } = await setupGame();

    expect(game.parentProgressReport).toBeDefined();
    expect(game.parentProgressReport.element.className).toBe('parent-progress-report');
    // Hidden until the confirmed parent check reveals it.
    expect(game.parentProgressReport.element.style.display).toBe('none');

    game.destroy();
  });

  it('the pause menu carries a Progress Report button', async () => {
    const { game } = await setupGame();

    const progressBtn = game.pauseMenu.element.querySelector('button.pause-menu-progress');
    expect(progressBtn).not.toBeNull();
    expect(progressBtn.textContent).toBe('Progress Report');

    game.destroy();
  });

  it('pressing Progress Report does not reveal the report without the check', async () => {
    const { game } = await setupGame();

    game.pauseMenu.show();
    game.pauseMenu.element.querySelector('button.pause-menu-progress').click();

    // The report must stay hidden: the parent check comes first.
    expect(game.parentProgressReport.element.style.display).toBe('none');

    // And the same typed-word confirmation the reset uses is shown.
    const confirmSection = game.pauseMenu.element.querySelector('.pause-menu-confirm-section');
    expect(confirmSection.style.display).toBe('flex');
    expect(confirmSection.querySelector('button.parent-confirm-submit').disabled).toBe(true);

    game.destroy();
  });

  it('conferring the word reveals the report', async () => {
    const { game } = await setupGame();

    game.pauseMenu.show();
    game.pauseMenu.element.querySelector('button.pause-menu-progress').click();

    const confirmSection = game.pauseMenu.element.querySelector('.pause-menu-confirm-section');
    const input = confirmSection.querySelector('input');
    input.value = CONFIRM_WORD;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    confirmSection.querySelector('button.parent-confirm-submit').click();

    expect(game.parentProgressReport.element.style.display).toBe('flex');

    game.destroy();
  });

  it('lists the tables the child gets wrong most, worst first', async () => {
    const { game } = await setupGame();

    // World 1 practices tables 1, 2, 5 and 10. Record answers so table 2 is
    // clearly the worst and table 10 is perfect.
    const stats = game.tableStats;
    stats.recordWrong(2);
    stats.recordWrong(2);
    stats.recordWrong(2);
    stats.recordCorrect(2);
    stats.recordWrong(5);
    stats.recordCorrect(5);
    stats.recordCorrect(1);
    stats.recordCorrect(10);
    stats.recordCorrect(10);

    // Rebuild the report from the stats that now exist.
    const { createParentProgressReport } = await import('../../src/ui/parent-progress-report.js');
    const reportContainer = document.createElement('div');
    const report = createParentProgressReport({
      container: reportContainer,
      tableStats: stats,
      tables: [1, 2, 5, 10],
    });
    report.show();

    const rows = Array.from(reportContainer.querySelectorAll('.parent-progress-row'));
    const tables = rows.map((row) =>
      Number(row.querySelector('.parent-progress-label').textContent.split(' ')[0]),
    );

    // Table 2 (3 wrong of 4) is worst, then table 5, then the untouched tables
    // ordered by table number.
    expect(tables).toEqual([2, 5, 1, 10]);

    report.destroy();
    game.destroy();
  });

  it('the report is part of the game and stays hidden after destroy()', async () => {
    const { game } = await setupGame();

    // The report is exposed on the game and appended to the game container.
    expect(game.parentProgressReport.element.parentElement).not.toBeNull();

    game.destroy();

    // Whatever the caller does, the report must never be left visible.
    expect(game.parentProgressReport.element.style.display).toBe('none');
  });
});
