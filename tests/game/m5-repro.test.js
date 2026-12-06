// Tests for the M5 follow-up fixes (issue #67, PR #62 review):
//   1. handleCorrectAnswer records correct answers in the table stats the same
//      way wrong answers are recorded, so adaptive practice (#47) learns from
//      correct answers in the running game.
//   2. The boss-defeat latch fires exactly once per fight, and retry
//      (boss.reset()) re-arms it so the defeat event fires once more after a
//      retry.
//
// The mounted-flow tests drive the REAL answer flow as mounted in startGame
// (src/game/wire.js) and the real handlers from src/game/m5-handlers.js — not
// copies or mocks.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createBossHealth } from '../../src/boss/health.js';
import { createTableStats } from '../../src/game/tableStats.js';
import { createCorrectAnswerHandler } from '../../src/game/m5-handlers.js';

describe('issue #67: handleCorrectAnswer records correct answers (handlers)', () => {
  it('records the correct answer in the table stats on a correct answer', () => {
    const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
    const stats = createTableStats({ tables: [1, 2, 5, 10] });

    const handleCorrectAnswer = createCorrectAnswerHandler(boss, stats);
    handleCorrectAnswer({ text: '2 x 3 = ?', answer: 6, kind: 'multiplication' }, 6);

    expect(stats.getCorrectCount(2)).toBe(1);
    expect(stats.getWrongCount(2)).toBe(0);
  });

  it('does not record on a wrong answer', () => {
    const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
    const stats = createTableStats({ tables: [1, 2, 5, 10] });

    const handleCorrectAnswer = createCorrectAnswerHandler(boss, stats);
    handleCorrectAnswer({ text: '2 x 3 = ?', answer: 6, kind: 'multiplication' }, 7);

    expect(stats.getCorrectCount(2)).toBe(0);
    expect(stats.getWrongCount(2)).toBe(0);
  });

  it('records each correct answer (counts accumulate)', () => {
    const boss = createBossHealth({ maxHealth: 1000, chunk: 25 });
    const stats = createTableStats({ tables: [1, 2, 5, 10] });

    const handleCorrectAnswer = createCorrectAnswerHandler(boss, stats);
    handleCorrectAnswer({ text: '5 x 6 = ?', answer: 30 }, 30);
    handleCorrectAnswer({ text: '5 x 2 = ?', answer: 10 }, 10);
    handleCorrectAnswer({ text: '5 x 7 = ?', answer: 35 }, 35);

    expect(stats.getCorrectCount(5)).toBe(3);
  });

  it('ignores untracked tables', () => {
    const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
    const stats = createTableStats({ tables: [1, 2, 5, 10] });

    const handleCorrectAnswer = createCorrectAnswerHandler(boss, stats);
    handleCorrectAnswer({ text: '7 x 8 = ?', answer: 56 }, 56); // table 7 not tracked

    expect(stats.getCorrectCount(7)).toBe(0);
    // Boss still took damage (the handler always deals damage).
    expect(boss.getHealth()).toBe(75);
  });

  it('ignores question text without a table number', () => {
    const boss = createBossHealth({ maxHealth: 100, chunk: 25 });
    const stats = createTableStats({ tables: [1, 2, 5, 10] });

    const handleCorrectAnswer = createCorrectAnswerHandler(boss, stats);
    // Correct answer but no table number in the text: must not throw.
    expect(() => handleCorrectAnswer({ text: '6 x ? = 42', answer: 7 }, 7)).not.toThrow();
    expect(boss.getHealth()).toBe(75); // damage still applied
  });

  it('works without a stats tracker (damage only)', () => {
    const boss = createBossHealth({ maxHealth: 100, chunk: 25 });

    const handleCorrectAnswer = createCorrectAnswerHandler(boss);
    handleCorrectAnswer({ text: '5 x 5 = ?', answer: 25 }, 25);

    expect(boss.getHealth()).toBe(75);
  });
});

describe('issue #67: boss-defeat latch fires once per fight and retry re-arms it', () => {
  it('onDefeated does not fire again on extra damage within a fight', () => {
    const onDefeated = vi.fn();
    const boss = createBossHealth({ maxHealth: 100, chunk: 25, onDefeated });

    for (let i = 0; i < 4; i++) boss.takeDamage();
    expect(onDefeated).toHaveBeenCalledOnce();

    // Extra damage while already defeated must not re-fire.
    boss.takeDamage();
    boss.takeDamage();
    expect(onDefeated).toHaveBeenCalledOnce();
  });

  it('reset() re-arms the latch so a refought boss can be defeated again', () => {
    const onDefeated = vi.fn();
    const boss = createBossHealth({ maxHealth: 50, chunk: 25, onDefeated });

    // Fight 1: defeat the boss.
    boss.takeDamage();
    boss.takeDamage();
    expect(onDefeated).toHaveBeenCalledOnce();

    // Retry: reset the boss health. The latch must re-arm.
    boss.reset();
    expect(boss.isDefeated()).toBe(false);

    // Fight 2: defeat the boss again — the event must fire once more.
    boss.takeDamage();
    boss.takeDamage();
    expect(onDefeated).toHaveBeenCalledTimes(2);
  });

  it('reset() does not fire onDefeated by itself', () => {
    const onDefeated = vi.fn();
    const boss = createBossHealth({ maxHealth: 50, chunk: 25, onDefeated });

    boss.reset(); // never fought
    expect(onDefeated).not.toHaveBeenCalled();

    boss.takeDamage();
    boss.takeDamage();
    expect(onDefeated).toHaveBeenCalledOnce();

    boss.reset(); // retry after defeat
    expect(onDefeated).toHaveBeenCalledOnce(); // reset alone does not fire
  });
});

describe('issue #67: mounted answer flow in the running game (startGame wiring)', () => {
  let originalRaf;

  beforeEach(() => {
    // Stub requestAnimationFrame so the game loop's start() doesn't throw.
    originalRaf = globalThis.requestAnimationFrame;
    globalThis.requestAnimationFrame = () => 1;
  });

  afterEach(() => {
    if (originalRaf !== undefined) {
      globalThis.requestAnimationFrame = originalRaf;
    } else {
      delete globalThis.requestAnimationFrame;
    }
  });

  // Import startGame with the renderer mocked (jsdom has no WebGL).
  async function setupGame(options = {}) {
    vi.resetModules();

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

    const { startGame } = await import('../../src/game/wire.js');
    const { heroBuilderMap } = await import('../../src/game/heroes.js');

    const container = document.createElement('div');
    const game = startGame('rubarb', {
      container,
      heroBuilders: heroBuilderMap(),
      ...options,
    });

    return { game, container };
  }

  it('a correct answer in the running game increments the table correct count', async () => {
    const { game } = await setupGame();

    // World 1 (Meadow) tracks tables [1, 2, 5, 10].
    expect(game.tableStats.getCorrectCount(2)).toBe(0);

    // Answer a table-2 question correctly through the mounted handler.
    const question = { text: '2 x 3 = ?', answer: 6, kind: 'multiplication' };
    game.handleCorrectAnswer(question, 6);

    expect(game.tableStats.getCorrectCount(2)).toBe(1);
    expect(game.tableStats.getWrongCount(2)).toBe(0);
  });

  it('records correct and wrong answers through the same two paths', async () => {
    const { game } = await setupGame();

    // Correct answer through handleCorrectAnswer: correct count goes up.
    game.handleCorrectAnswer({ text: '5 x 6 = ?', answer: 30 }, 30);
    expect(game.tableStats.getCorrectCount(5)).toBe(1);
    expect(game.tableStats.getWrongCount(5)).toBe(0);

    // Wrong answer through the applyAnswerResult path: wrong count goes up,
    // correct stays.
    game.applyAnswerResult({ text: '5 x 6 = ?', answer: 30 }, 31);
    expect(game.tableStats.getCorrectCount(5)).toBe(1);
    expect(game.tableStats.getWrongCount(5)).toBe(1);
  });

  it('boss defeat fires once per fight, and once more after a retry', async () => {
    const { game, container } = await setupGame();

    const question = { text: '5 x 5 = ?', answer: 25, kind: 'multiplication' };

    // --- Fight 1: 4 correct answers x 25 damage = 100 health ---
    expect(game.bossHealth.getHealth()).toBe(100);
    game.handleCorrectAnswer(question, 25);
    expect(game.isLevelComplete()).toBe(false);
    game.handleCorrectAnswer(question, 25);
    game.handleCorrectAnswer(question, 25);
    expect(game.isLevelComplete()).toBe(false);
    game.handleCorrectAnswer(question, 25); // health = 0

    expect(game.bossHealth.isDefeated()).toBe(true);
    expect(game.isLevelComplete()).toBe(true);
    // World 2 unlocked on defeat.
    expect(game.worldState.isUnlocked(2)).toBe(true);

    // The victory screen appears exactly once per defeat.
    const overlaysAfterFirstDefeat = container.querySelectorAll('.victory-screen');
    expect(overlaysAfterFirstDefeat).toHaveLength(1);

    // --- Retry: hearts refill, boss health resets, retry screen hides ---
    game.handleRetry();
    expect(game.bossHealth.getHealth()).toBe(100);
    expect(game.hearts.getHearts()).toBe(3);

    // --- Fight 2: the boss must be defeatable again ---
    game.handleCorrectAnswer(question, 25);
    game.handleCorrectAnswer(question, 25);
    game.handleCorrectAnswer(question, 25);
    game.handleCorrectAnswer(question, 25);

    // The defeat event must fire once more after the retry: the victory
    // screen for the second fight must exist. If the latch is not re-armed
    // on retry, the second defeat produces no overlay and this fails.
    const overlaysAfterSecondDefeat = container.querySelectorAll('.victory-screen');
    expect(overlaysAfterSecondDefeat).toHaveLength(1);
  });
});