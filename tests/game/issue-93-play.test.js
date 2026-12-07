// Repro for issue #93: number pad / answer display not visible, digits do nothing.
import { describe, it, expect, vi, afterEach } from 'vitest';

const DT = 1 / 60;
let VILLAGER;
let plays = [];

async function mountGame() {
  vi.resetModules();
  const fakeInput = { x: 0, y: 0 };
  const added = [];
  let update = null;
  let render = null;
  vi.doMock('../../src/engine/input.js', async (importOriginal) => ({
    ...(await importOriginal()),
    createInput: () => ({ read: () => ({ ...fakeInput }), endFrame() {}, destroy() {} }),
  }));
  plays = [];
  vi.doMock('../../src/audio/manager.js', async (importOriginal) => {
    const orig = await importOriginal();
    return {
      ...orig,
      createAudioManager: () => {
        const m = orig.createAudioManager();
        m.play = (key) => {
          plays.push(key);
          return true;
        };
        return m;
      },
    };
  });
  vi.doMock('../../src/engine/renderer.js', () => ({
    MAX_PIXEL_RATIO: 1.5,
    createGameRenderer: () => ({
      renderer: { domElement: document.createElement('canvas'), setPixelRatio() {}, setSize() {}, render() {}, dispose() {} },
      scene: { background: null, fog: null, add: (obj) => added.push(obj) },
      camera: { position: { set() {} }, lookAt() {}, aspect: 1, updateProjectionMatrix() {} },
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
  const { startGame, VILLAGER_POSITION } = await import('../../src/game/wire.js');
  VILLAGER = VILLAGER_POSITION;
  const { heroBuilderMap } = await import('../../src/game/heroes.js');
  const container = document.createElement('div');
  document.body.appendChild(container);
  const game = startGame('rubarb', { container, heroBuilders: heroBuilderMap(), worldId: 1 });
  const lastLight = added.map((o) => o.isLight === true).lastIndexOf(true);
  const heroMesh = added.slice(lastLight + 1).filter((o) => o.isGroup === true)[1];
  const heroX = () => heroMesh.position.x;
  const heroZ = () => heroMesh.position.z;
  for (let i = 0; i < 1200 && Math.hypot(VILLAGER.x - heroX(), VILLAGER.z - heroZ()) >= 2.5; i += 1) {
    const toX = VILLAGER.x - heroX();
    const toZ = VILLAGER.z - heroZ();
    const n = Math.hypot(toX, toZ) || 1;
    fakeInput.x = toX / n;
    fakeInput.y = -toZ / n;
    update(DT);
    render();
  }
  fakeInput.x = 0;
  fakeInput.y = 0;
  return { game, container };
}

const shown = (c) => c.querySelector('.question-view').textContent;
const key = (code, k = code) => document.dispatchEvent(new KeyboardEvent('keydown', { code, key: k }));

describe('issue #93: number pad, answer display and Enter', () => {
  afterEach(() => {
    vi.doUnmock('../../src/engine/input.js');
    vi.doUnmock('../../src/audio/manager.js');
    vi.doUnmock('../../src/engine/renderer.js');
    vi.doUnmock('../../src/engine/loop.js');
  });

  const pad = (c) => c.querySelector('.number-pad');

  it('the pad is on screen and typed digits fill the answer display', async () => {
    const { game, container } = await mountGame();
    expect(game.getCurrentQuestion()).not.toBeNull();
    expect(pad(container).style.display).not.toBe('none');
    expect(pad(container).style.position).toBe('absolute');
    expect(container.querySelector('.boss-health-bar').style.position).toBe('absolute');

    key('Digit4', '4');
    key('Digit2', '2');
    expect(container.querySelector('.answer-display').textContent).toBe('42');
    key('Backspace');
    expect(container.querySelector('.answer-display').textContent).toBe('4');
    key('Delete');
    expect(container.querySelector('.answer-display').textContent).toBe('');
  });

  it('pad buttons work by pointer and fill the answer display', async () => {
    const { container } = await mountGame();
    const btn = (label) =>
      [...container.querySelectorAll('.number-pad-btn')].find((b) => b.textContent === label);
    btn('6').dispatchEvent(new Event('pointerdown', { bubbles: true, cancelable: true }));
    btn('0').dispatchEvent(new Event('pointerdown', { bubbles: true, cancelable: true }));
    expect(container.querySelector('.answer-display').textContent).toBe('60');
  });

  it('Enter with an empty answer does nothing and does not advance', async () => {
    const { game, container } = await mountGame();
    const q = game.getCurrentQuestion();
    const before = shown(container);
    key('Enter');
    key('Enter');
    expect(game.getCurrentQuestion()).toBe(q);
    expect(shown(container)).toBe(before);
  });

  it('Enter with a correct answer moves on, a wrong one reveals the right answer', async () => {
    const { game, container } = await mountGame();
    const q = game.getCurrentQuestion();
    for (const ch of String(q.answer)) key(`Digit${ch}`, ch);
    key('Enter');
    expect(game.getCurrentQuestion()).not.toBe(q);

    const q2 = game.getCurrentQuestion();
    const wrong = q2.answer + 1;
    for (const ch of String(wrong)) key(`Digit${ch}`, ch);
    key('Enter');
    expect(game.getCurrentQuestion()).toBeNull();
    expect(shown(container)).toContain(String(q2.answer));
  });
});

describe('issue #93: answers get sound feedback', () => {
  afterEach(() => {
    vi.doUnmock('../../src/engine/input.js');
    vi.doUnmock('../../src/audio/manager.js');
    vi.doUnmock('../../src/engine/renderer.js');
    vi.doUnmock('../../src/engine/loop.js');
  });

  it('a correct villager answer plays the correct sound', async () => {
    const { game } = await mountGame();
    const q = game.getCurrentQuestion();
    plays = [];
    for (const ch of String(q.answer)) key(`Digit${ch}`, ch);
    key('Enter');
    expect(plays).toContain('correct');
  });

  it('a wrong villager answer plays the wrong sound and shows the right answer', async () => {
    const { game, container } = await mountGame();
    const q = game.getCurrentQuestion();
    plays = [];
    for (const ch of String(q.answer + 1)) key(`Digit${ch}`, ch);
    key('Enter');
    expect(plays).toContain('wrong');
    expect(shown(container)).toContain(String(q.answer));
  });
});
