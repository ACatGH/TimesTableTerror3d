// Tests for background music per world and boss (Milestone 8, issue #51).
//
// Acceptance criteria proven here:
//   - Each world (1–6) has a non-empty musicKey and bossMusicKey.
//   - getMusicKeyForWorld(1) returns 'meadow' through getMusicKeyForWorld(6)
//     returns 'skycastle'.
//   - createMusicPlayer().playWorld('meadow') sets getCurrentKey() to 'meadow'.
//   - createMusicPlayer().playBoss() sets getCurrentKey() to 'boss'.
//   - createMusicPlayer().stop() sets getCurrentKey() to null.
//   - When the audio manager is muted, playWorld and playBoss start no
//     oscillators (no sound).
//   - No audio file is added to the repository.

import { describe, it, expect, beforeEach } from 'vitest';
import { MUSIC_KEYS, getMusicKeyForWorld, createMusicPlayer } from '../../src/audio/music.js';
import { LEVELS } from '../../src/levels/data.js';
import { createAudioManager } from '../../src/audio/manager.js';

// ---------------------------------------------------------------------------
// Fake AudioContext (same pattern as tests/audio/manager.test.js)
// ---------------------------------------------------------------------------

function createFakeAudioContext() {
  const nodes = [];
  const started = [];

  const gainNode = {
    gain: { value: 1.0, setValueAtTime() {}, linearRampToValueAtTime() {} },
    connect: () => {},
    disconnect: () => {},
  };

  const ctx = {
    state: 'running',
    currentTime: 0,
    destination: {},
    createGain: () => {
      nodes.push(gainNode);
      return gainNode;
    },
    createOscillator: () => {
      const osc = {
        frequency: { value: 440 },
        type: 'sine',
        connect: () => {},
        start: () => {
          started.push('oscillator');
        },
        stop: () => {},
      };
      nodes.push(osc);
      return osc;
    },
    createBufferSource: () => {
      const src = {
        buffer: null,
        connect: () => {},
        start: () => {
          started.push('bufferSource');
        },
      };
      nodes.push(src);
      return src;
    },
    close: () => {
      ctx.state = 'closed';
    },
    _nodes: nodes,
    _started: started,
  };

  return ctx;
}

// ---------------------------------------------------------------------------
// Level data: musicKey and bossMusicKey per world
// ---------------------------------------------------------------------------

describe('level data — music keys', () => {
  it('has six worlds', () => {
    expect(LEVELS).toHaveLength(6);
  });

  it('each world has a non-empty musicKey string', () => {
    for (const level of LEVELS) {
      expect(typeof level.musicKey).toBe('string');
      expect(level.musicKey.length).toBeGreaterThan(0);
    }
  });

  it('each world has a non-empty bossMusicKey string', () => {
    for (const level of LEVELS) {
      expect(typeof level.bossMusicKey).toBe('string');
      expect(level.bossMusicKey.length).toBeGreaterThan(0);
    }
  });

  it('world 1 musicKey is "meadow"', () => {
    expect(LEVELS[0].musicKey).toBe('meadow');
  });

  it('world 2 musicKey is "forest"', () => {
    expect(LEVELS[1].musicKey).toBe('forest');
  });

  it('world 3 musicKey is "desert"', () => {
    expect(LEVELS[2].musicKey).toBe('desert');
  });

  it('world 4 musicKey is "ice"', () => {
    expect(LEVELS[3].musicKey).toBe('ice');
  });

  it('world 5 musicKey is "volcano"', () => {
    expect(LEVELS[4].musicKey).toBe('volcano');
  });

  it('world 6 musicKey is "skycastle"', () => {
    expect(LEVELS[5].musicKey).toBe('skycastle');
  });

  it('every world has bossMusicKey "boss"', () => {
    for (const level of LEVELS) {
      expect(level.bossMusicKey).toBe('boss');
    }
  });
});

// ---------------------------------------------------------------------------
// MUSIC_KEYS descriptor map
// ---------------------------------------------------------------------------

describe('MUSIC_KEYS', () => {
  it('has a descriptor for each world musicKey', () => {
    for (const level of LEVELS) {
      expect(Object.hasOwn(MUSIC_KEYS, level.musicKey)).toBe(true);
    }
  });

  it('has a "boss" descriptor', () => {
    expect(Object.hasOwn(MUSIC_KEYS, 'boss')).toBe(true);
  });

  it('every descriptor has type, frequency, oscillatorType and duration', () => {
    for (const desc of Object.values(MUSIC_KEYS)) {
      expect(desc.type).toBe('oscillator');
      expect(typeof desc.frequency).toBe('number');
      expect(desc.frequency).toBeGreaterThan(0);
      expect(typeof desc.oscillatorType).toBe('string');
      expect(typeof desc.duration).toBe('number');
      expect(desc.duration).toBeGreaterThan(0);
    }
  });
});

// ---------------------------------------------------------------------------
// getMusicKeyForWorld
// ---------------------------------------------------------------------------

describe('getMusicKeyForWorld', () => {
  it('returns "meadow" for world 1', () => {
    expect(getMusicKeyForWorld(1)).toBe('meadow');
  });

  it('returns "forest" for world 2', () => {
    expect(getMusicKeyForWorld(2)).toBe('forest');
  });

  it('returns "desert" for world 3', () => {
    expect(getMusicKeyForWorld(3)).toBe('desert');
  });

  it('returns "ice" for world 4', () => {
    expect(getMusicKeyForWorld(4)).toBe('ice');
  });

  it('returns "volcano" for world 5', () => {
    expect(getMusicKeyForWorld(5)).toBe('volcano');
  });

  it('returns "skycastle" for world 6', () => {
    expect(getMusicKeyForWorld(6)).toBe('skycastle');
  });

  it('returns null for an unknown world id', () => {
    expect(getMusicKeyForWorld(7)).toBeNull();
    expect(getMusicKeyForWorld(0)).toBeNull();
    expect(getMusicKeyForWorld(-1)).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// createMusicPlayer
// ---------------------------------------------------------------------------

describe('createMusicPlayer', () => {
  let fakeCtx;
  let audioManager;

  beforeEach(() => {
    fakeCtx = createFakeAudioContext();
    audioManager = createAudioManager({ audioContext: fakeCtx });
  });

  it('throws when audioManager is missing', () => {
    expect(() => createMusicPlayer({})).toThrow(/audioManager/);
  });

  it('getCurrentKey() returns null before any play', () => {
    const player = createMusicPlayer({ audioManager });
    expect(player.getCurrentKey()).toBeNull();
  });

  it('playWorld("meadow") sets getCurrentKey() to "meadow"', () => {
    const player = createMusicPlayer({ audioManager });
    player.playWorld('meadow');
    expect(player.getCurrentKey()).toBe('meadow');
  });

  it('playWorld("forest") sets getCurrentKey() to "forest"', () => {
    const player = createMusicPlayer({ audioManager });
    player.playWorld('forest');
    expect(player.getCurrentKey()).toBe('forest');
  });

  it('playBoss() sets getCurrentKey() to "boss"', () => {
    const player = createMusicPlayer({ audioManager });
    player.playBoss();
    expect(player.getCurrentKey()).toBe('boss');
  });

  it('stop() sets getCurrentKey() to null', () => {
    const player = createMusicPlayer({ audioManager });
    player.playWorld('meadow');
    player.stop();
    expect(player.getCurrentKey()).toBeNull();
  });

  it('playWorld with an unknown key is a no-op', () => {
    const player = createMusicPlayer({ audioManager });
    player.playWorld('nonexistent');
    expect(player.getCurrentKey()).toBeNull();
  });

  it('playWorld starts an oscillator when not muted', () => {
    const player = createMusicPlayer({ audioManager });
    player.playWorld('meadow');
    expect(fakeCtx._started).toContain('oscillator');
  });

  it('playBoss starts an oscillator when not muted', () => {
    const player = createMusicPlayer({ audioManager });
    player.playBoss();
    expect(fakeCtx._started).toContain('oscillator');
  });

  it('playWorld is silent when the audio manager is muted (no oscillator)', () => {
    audioManager.setMuted(true);
    const player = createMusicPlayer({ audioManager });
    player.playWorld('meadow');
    expect(fakeCtx._started).toHaveLength(0);
  });

  it('playBoss is silent when the audio manager is muted (no oscillator)', () => {
    audioManager.setMuted(true);
    const player = createMusicPlayer({ audioManager });
    player.playBoss();
    expect(fakeCtx._started).toHaveLength(0);
  });

  it('destroy() is idempotent', () => {
    const player = createMusicPlayer({ audioManager });
    player.destroy();
    player.destroy(); // should not throw
  });

  it('playWorld is a no-op after destroy()', () => {
    const player = createMusicPlayer({ audioManager });
    player.destroy();
    player.playWorld('meadow');
    expect(player.getCurrentKey()).toBeNull();
  });

  it('playBoss is a no-op after destroy()', () => {
    const player = createMusicPlayer({ audioManager });
    player.destroy();
    player.playBoss();
    expect(player.getCurrentKey()).toBeNull();
  });

  it('switching worlds changes the current key', () => {
    const player = createMusicPlayer({ audioManager });
    player.playWorld('meadow');
    expect(player.getCurrentKey()).toBe('meadow');
    player.playWorld('forest');
    expect(player.getCurrentKey()).toBe('forest');
  });

  it('switching from world to boss changes the current key', () => {
    const player = createMusicPlayer({ audioManager });
    player.playWorld('meadow');
    player.playBoss();
    expect(player.getCurrentKey()).toBe('boss');
  });
});
