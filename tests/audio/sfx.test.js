// Tests for the sound effects system (Milestone 8, issue #50).
//
// Acceptance criteria proven here:
//   - SFX_KEYS has all 7 expected keys: footstep, buttonPress, correct,
//     wrong, bossHit, coinPickup, levelComplete.
//   - createSfxManager({ audioManager }) registers all 7 sounds.
//   - Each game event (footstep, buttonPress, correct, wrong, bossHit,
//     coinPickup, levelComplete) plays its sound through the audio manager.
//   - No sound plays when the audio manager is muted.
//   - play() is a no-op for unknown event names.
//   - destroy() is idempotent and prevents further plays.
//
// Uses a fake AudioContext so the tests run in jsdom (which has no Web Audio).

import { describe, it, expect, beforeEach } from 'vitest';
import { SFX_KEYS, createSfxManager } from '../../src/audio/sfx.js';
import { createAudioManager } from '../../src/audio/manager.js';

// ---------------------------------------------------------------------------
// Fake AudioContext (same pattern as manager.test.js)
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
// Tests
// ---------------------------------------------------------------------------

describe('SFX_KEYS', () => {
  it('has all 7 expected keys', () => {
    expect(SFX_KEYS).toEqual({
      FOOTSTEP: 'footstep',
      BUTTON_PRESS: 'buttonPress',
      CORRECT: 'correct',
      WRONG: 'wrong',
      BOSS_HIT: 'bossHit',
      COIN_PICKUP: 'coinPickup',
      LEVEL_COMPLETE: 'levelComplete',
    });
  });

  it('is frozen (cannot be mutated)', () => {
    expect(Object.isFrozen(SFX_KEYS)).toBe(true);
  });
});

describe('createSfxManager', () => {
  let fakeCtx;
  let audioManager;

  beforeEach(() => {
    fakeCtx = createFakeAudioContext();
    audioManager = createAudioManager({ audioContext: fakeCtx });
  });

  // --- Registration ---

  it('throws if audioManager is not provided', () => {
    expect(() => createSfxManager()).toThrow(TypeError);
    expect(() => createSfxManager({})).toThrow(TypeError);
  });

  it('registers all 7 sounds with the audio manager', () => {
    // The audio manager's registry is internal, so we prove registration
    // by playing each key and checking that the oscillator is created.
    const sfx = createSfxManager({ audioManager });
    const keys = Object.values(SFX_KEYS);
    for (const key of keys) {
      fakeCtx._started.length = 0; // reset
      sfx.play(key);
      expect(fakeCtx._started).toContain('oscillator');
    }
    sfx.destroy();
  });

  // --- Each event plays its sound ---

  it('plays footstep sound', () => {
    const sfx = createSfxManager({ audioManager });
    sfx.play(SFX_KEYS.FOOTSTEP);
    expect(fakeCtx._started).toContain('oscillator');
    sfx.destroy();
  });

  it('plays buttonPress sound', () => {
    const sfx = createSfxManager({ audioManager });
    sfx.play(SFX_KEYS.BUTTON_PRESS);
    expect(fakeCtx._started).toContain('oscillator');
    sfx.destroy();
  });

  it('plays correct sound', () => {
    const sfx = createSfxManager({ audioManager });
    sfx.play(SFX_KEYS.CORRECT);
    expect(fakeCtx._started).toContain('oscillator');
    sfx.destroy();
  });

  it('plays wrong sound', () => {
    const sfx = createSfxManager({ audioManager });
    sfx.play(SFX_KEYS.WRONG);
    expect(fakeCtx._started).toContain('oscillator');
    sfx.destroy();
  });

  it('plays bossHit sound', () => {
    const sfx = createSfxManager({ audioManager });
    sfx.play(SFX_KEYS.BOSS_HIT);
    expect(fakeCtx._started).toContain('oscillator');
    sfx.destroy();
  });

  it('plays coinPickup sound', () => {
    const sfx = createSfxManager({ audioManager });
    sfx.play(SFX_KEYS.COIN_PICKUP);
    expect(fakeCtx._started).toContain('oscillator');
    sfx.destroy();
  });

  it('plays levelComplete sound', () => {
    const sfx = createSfxManager({ audioManager });
    sfx.play(SFX_KEYS.LEVEL_COMPLETE);
    expect(fakeCtx._started).toContain('oscillator');
    sfx.destroy();
  });

  // --- No sound when muted ---

  it('does not play any sound when the audio manager is muted', () => {
    audioManager.setMuted(true);
    const sfx = createSfxManager({ audioManager });
    const keys = Object.values(SFX_KEYS);
    for (const key of keys) {
      fakeCtx._started.length = 0; // reset
      sfx.play(key);
      expect(fakeCtx._started).toHaveLength(0);
    }
    sfx.destroy();
  });

  it('does not play footstep when muted', () => {
    audioManager.setMuted(true);
    const sfx = createSfxManager({ audioManager });
    sfx.play(SFX_KEYS.FOOTSTEP);
    expect(fakeCtx._started).toHaveLength(0);
    sfx.destroy();
  });

  it('does not play correct when muted', () => {
    audioManager.setMuted(true);
    const sfx = createSfxManager({ audioManager });
    sfx.play(SFX_KEYS.CORRECT);
    expect(fakeCtx._started).toHaveLength(0);
    sfx.destroy();
  });

  it('does not play levelComplete when muted', () => {
    audioManager.setMuted(true);
    const sfx = createSfxManager({ audioManager });
    sfx.play(SFX_KEYS.LEVEL_COMPLETE);
    expect(fakeCtx._started).toHaveLength(0);
    sfx.destroy();
  });

  // --- Unmuted plays resume ---

  it('plays sounds again after unmuting', () => {
    audioManager.setMuted(true);
    const sfx = createSfxManager({ audioManager });
    sfx.play(SFX_KEYS.FOOTSTEP);
    expect(fakeCtx._started).toHaveLength(0);

    audioManager.setMuted(false);
    sfx.play(SFX_KEYS.FOOTSTEP);
    expect(fakeCtx._started).toContain('oscillator');
    sfx.destroy();
  });

  // --- Unknown event names are a no-op ---

  it('play() is a no-op for an unknown event name', () => {
    const sfx = createSfxManager({ audioManager });
    sfx.play('nonexistent');
    expect(fakeCtx._started).toHaveLength(0);
    sfx.destroy();
  });

  // --- destroy() ---

  it('destroy() is idempotent', () => {
    const sfx = createSfxManager({ audioManager });
    sfx.destroy();
    sfx.destroy(); // should not throw
  });

  it('play() is a no-op after destroy()', () => {
    const sfx = createSfxManager({ audioManager });
    sfx.destroy();
    sfx.play(SFX_KEYS.FOOTSTEP);
    expect(fakeCtx._started).toHaveLength(0);
  });
});
