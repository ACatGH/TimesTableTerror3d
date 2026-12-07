// Regression tests for issue #87: no way to start a question, NPC challenge or
// boss fight in play, and NPCs/boss never face the hero.
//
// Drives the REAL game loop from startGame (src/game/wire.js). Only the
// renderer, the game loop clock and the keyboard are replaced: the loop is
// stepped by hand and the keyboard is a fake whose input the test sets.

import { describe, it, expect, vi, afterEach } from 'vitest';
import { yawForDirection } from '../../src/hero/facing.js';

const DT = 1 / 60;

// The villager and boss positions live in wire.js (issues #87, #88).
let VILLAGER;
let BOSS;

async function mountGame() {
  vi.resetModules();
  const fakeInput = { x: 0, y: 0 };
  const added = [];
  let update = null;
  let render = null;

  vi.doMock('../../src/engine/input.js', async (importOriginal) => ({
    ...(await importOriginal()),
    createInput: () => ({
      read: () => ({ ...fakeInput }),
      endFrame() {},
      destroy() {},
    }),
  }));
  vi.doMock('../../src/engine/renderer.js', () => ({
    MAX_PIXEL_RATIO: 1.5,
    createGameRenderer: () => ({
      renderer: {
        domElement: document.createElement('canvas'),
        setPixelRatio() {},
        setSize() {},
        render() {},
        dispose() {},
      },
      scene: { background: null, fog: null, add: (obj) => added.push(obj) },
      camera: {
        position: { set() {} },
        lookAt() {},
        aspect: 1,
        updateProjectionMatrix() {},
      },
      dispose() {},
    }),
  }));
  vi.doMock('../../src/engine/loop.js', () => ({
    createGameLoop: (opts) => {
      update = opts.update;
      render = opts.render;
      return { start() {}, stop() {}, pause() {}, resume() {}, isPaused: () => false };
    },
  }));

  const { startGame, VILLAGER_POSITION, BOSS_POSITION } = await import('../../src/game/wire.js');
  VILLAGER = VILLAGER_POSITION;
  BOSS = BOSS_POSITION;
  const { heroBuilderMap } = await import('../../src/game/heroes.js');
  const container = document.createElement('div');
  document.body.appendChild(container);
  const game = startGame('rubarb', { container, heroBuilders: heroBuilderMap(), worldId: 1 });

  // The hero group is the second group added after the last light (the first
  // is the level group). wire.js adds lights, then the level, then the hero.
  const lastLight = added.map((o) => o.isLight === true).lastIndexOf(true);
  const heroMesh = added.slice(lastLight + 1).filter((o) => o.isGroup === true)[1];
  const heroX = () => heroMesh.position.x;
  const heroZ = () => heroMesh.position.z;

  // Walk the hero toward a target (world x/z) for up to `frames` frames, or
  // until `done()` is true. Input y is "forward", which is -z in the world.
  function walkTo(target, done, frames = 1200) {
    for (let i = 0; i < frames && !done(); i += 1) {
      const toX = target.x - heroX();
      const toZ = target.z - heroZ();
      const n = Math.hypot(toX, toZ) || 1;
      fakeInput.x = toX / n;
      fakeInput.y = -toZ / n;
      update(DT);
      render();
    }
    fakeInput.x = 0;
    fakeInput.y = 0;
  }

  return { game, container, added, walkTo, heroX, heroZ, update, render };
}

describe('issue #87: play must start encounters and NPCs must face the hero', () => {
  afterEach(() => {
    vi.doUnmock('../../src/engine/input.js');
    vi.doUnmock('../../src/engine/renderer.js');
    vi.doUnmock('../../src/engine/loop.js');
  });

  it('walking into a villager starts a challenge and puts a question on the pad', async () => {
    const { game, walkTo, heroX, heroZ } = await mountGame();
    expect(game.getCurrentQuestion()).toBeNull();

    walkTo(VILLAGER, () => Math.hypot(VILLAGER.x - heroX(), VILLAGER.z - heroZ()) < 2.5);
    expect(Math.hypot(VILLAGER.x - heroX(), VILLAGER.z - heroZ())).toBeLessThan(3);

    expect(game.getCurrentQuestion()).not.toBeNull();
  });

  it('walking up to the boss starts the boss fight with a question', async () => {
    const { game, walkTo, heroX, heroZ } = await mountGame();

    walkTo(BOSS, () => Math.hypot(BOSS.x - heroX(), BOSS.z - heroZ()) < 3);
    expect(Math.hypot(BOSS.x - heroX(), BOSS.z - heroZ())).toBeLessThan(4);

    expect(game.getCurrentQuestion()).not.toBeNull();
  });

  // Answer the on-screen question with the physical keyboard, as a child would.
  function typeAnswer(value) {
    for (const ch of String(value)) {
      document.dispatchEvent(new KeyboardEvent('keydown', { code: `Digit${ch}`, key: ch }));
    }
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', key: 'Enter' }));
  }

  it('a correct villager answer moves on to the next question of the challenge', async () => {
    const { game, walkTo, heroX, heroZ } = await mountGame();
    walkTo(VILLAGER, () => Math.hypot(VILLAGER.x - heroX(), VILLAGER.z - heroZ()) < 2.5);
    const first = game.getCurrentQuestion();
    expect(first).not.toBeNull();

    typeAnswer(first.answer);

    // The next question, or the reward when the challenge had only one.
    if (game.getCurrentQuestion() !== null) {
      expect(game.getCurrentQuestion()).not.toBe(first);
    }
  });

  it('a wrong boss answer shows the right answer, then asks a new boss question', async () => {
    const { game, walkTo, heroX, heroZ, update, render } = await mountGame();
    walkTo(BOSS, () => Math.hypot(BOSS.x - heroX(), BOSS.z - heroZ()) < 3);
    const question = game.getCurrentQuestion();
    expect(question).not.toBeNull();

    typeAnswer(question.answer + 1);
    expect(game.getCurrentQuestion()).toBeNull();
    expect(game.bossHealth.getHealth()).toBe(game.bossHealth.getMaxHealth());

    for (let i = 0; i < 130; i += 1) {
      update(DT);
      render();
    }
    expect(game.getCurrentQuestion()).not.toBeNull();
  });

  it('the villager turns to face the hero when the hero is near', async () => {
    const { walkTo, heroX, heroZ, added, update, render } = await mountGame();
    const villager = added.find((o) => o.position && o.position.x === VILLAGER.x && o.position.z === VILLAGER.z);
    expect(villager).toBeDefined();

    walkTo(VILLAGER, () => Math.hypot(VILLAGER.x - heroX(), VILLAGER.z - heroZ()) < 4, 1200);

    // The NPC turns with an ease, so let it settle while the hero stands still.
    for (let i = 0; i < 120; i += 1) {
      update(DT);
      render();
    }

    const expected = yawForDirection(heroX() - VILLAGER.x, heroZ() - VILLAGER.z);
    expect(villager.rotation.y).toBeCloseTo(expected, 1);
  });
});
