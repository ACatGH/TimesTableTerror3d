// Loudness and idle-silence tests (issue #85: sound is loud, distorted, grinds).
//
// Proves:
//   - the default master volume and every per-sound gain stay well below clipping
//   - footsteps are throttled, so walking does not stack dozens of oscillators
//   - no sound plays when no event fires

import { describe, it, expect } from 'vitest';
import { createAudioManager } from '../../src/audio/manager.js';
import { createSfxManager, SFX_KEYS, SFX_GAINS } from '../../src/audio/sfx.js';
import { createMusicPlayer, MUSIC_KEYS } from '../../src/audio/music.js';

const SAFE_MAX_GAIN = 0.3;

function createFakeContext() {
  const oscillators = [];
  let time = 0;
  const ctx = {
    state: 'running',
    get currentTime() {
      return time;
    },
    destination: {},
    createGain: () => ({
      gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {} },
      connect() {},
      disconnect() {},
    }),
    createOscillator: () => {
      const osc = {
        frequency: { value: 440 },
        type: 'sine',
        connect() {},
        start() {},
        stop() {},
      };
      oscillators.push(osc);
      return osc;
    },
    close() {},
  };
  return {
    ctx,
    oscillators,
    setTime(t) {
      time = t;
    },
  };
}

describe('default loudness is safe (issue #85)', () => {
  it('default master volume is at most 0.5', () => {
    const mgr = createAudioManager({ audioContext: createFakeContext().ctx });
    expect(mgr.getVolume()).toBeLessThanOrEqual(0.5);
  });

  it('every sound effect has an explicit gain within the safe range', () => {
    for (const key of Object.values(SFX_KEYS)) {
      const gain = SFX_GAINS[key];
      expect(gain, `gain for ${key}`).toBeGreaterThan(0);
      expect(gain, `gain for ${key}`).toBeLessThanOrEqual(SAFE_MAX_GAIN);
    }
  });

  it('every music track has an explicit gain within the safe range', () => {
    for (const [key, descriptor] of Object.entries(MUSIC_KEYS)) {
      expect(descriptor.gain, `gain for ${key}`).toBeGreaterThan(0);
      expect(descriptor.gain, `gain for ${key}`).toBeLessThanOrEqual(SAFE_MAX_GAIN);
    }
  });
});

describe('footsteps are throttled (issue #85)', () => {
  it('60 footstep events in one second create only a few oscillators', () => {
    const fake = createFakeContext();
    const audio = createAudioManager({ audioContext: fake.ctx });
    let now = 0;
    const sfx = createSfxManager({ audioManager: audio, now: () => now });
    for (let i = 0; i < 60; i += 1) {
      now = i * (1000 / 60);
      fake.setTime(now / 1000);
      sfx.play(SFX_KEYS.FOOTSTEP);
    }
    expect(fake.oscillators.length).toBeLessThanOrEqual(4);
  });
});

describe('silence when idle (issue #85)', () => {
  it('no oscillator is created when no event fires', () => {
    const fake = createFakeContext();
    const audio = createAudioManager({ audioContext: fake.ctx });
    createSfxManager({ audioManager: audio, now: () => 0 });
    createMusicPlayer({ audioManager: audio });
    fake.setTime(10);
    expect(fake.oscillators.length).toBe(0);
  });

  it('starting world music creates one short sound, not a continuous loop', () => {
    const fake = createFakeContext();
    const audio = createAudioManager({ audioContext: fake.ctx });
    const music = createMusicPlayer({ audioManager: audio });
    music.playWorld('meadow');
    fake.setTime(60);
    expect(fake.oscillators.length).toBe(1);
  });
});
