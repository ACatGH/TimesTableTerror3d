// Tests for the audio manager (Milestone 8, issue #49).
//
// Acceptance criteria proven here:
//   - setMuted(true) and setMuted(false) store and return the correct state.
//   - setVolume(0.5) stores and returns 0.5; values outside 0–1 are clamped.
//   - play() is a no-op when muted: no oscillation or buffer source is created.
//   - play() creates a sound when not muted and the key is registered.
//   - play() is a no-op for an unknown key.
//   - setMuted and setVolume are stored and applied (the gain node reflects
//     the volume).
//
// Uses a fake AudioContext so the tests run in jsdom (which has no Web Audio).

import { describe, it, expect, beforeEach } from 'vitest';
import { createAudioManager } from '../../src/audio/manager.js';

// ---------------------------------------------------------------------------
// Fake AudioContext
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
    // Expose internals for test assertions.
    _nodes: nodes,
    _started: started,
  };

  return ctx;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('createAudioManager', () => {
  let fakeCtx;

  beforeEach(() => {
    fakeCtx = createFakeAudioContext();
  });

  // --- Mute state ---

  it('isMuted() returns false by default', () => {
    const mgr = createAudioManager({ audioContext: fakeCtx });
    expect(mgr.isMuted()).toBe(false);
  });

  it('setMuted(true) stores and returns true via isMuted()', () => {
    const mgr = createAudioManager({ audioContext: fakeCtx });
    mgr.setMuted(true);
    expect(mgr.isMuted()).toBe(true);
  });

  it('setMuted(false) stores and returns false via isMuted()', () => {
    const mgr = createAudioManager({ audioContext: fakeCtx });
    mgr.setMuted(true);
    mgr.setMuted(false);
    expect(mgr.isMuted()).toBe(false);
  });

  // --- Volume state ---

  it('getVolume() returns the quiet default (0.4) (issue #85)', () => {
    const mgr = createAudioManager({ audioContext: fakeCtx });
    expect(mgr.getVolume()).toBe(0.4);
  });

  it('setVolume(0.5) stores and returns 0.5 via getVolume()', () => {
    const mgr = createAudioManager({ audioContext: fakeCtx });
    mgr.setVolume(0.5);
    expect(mgr.getVolume()).toBe(0.5);
  });

  it('setVolume clamps values above 1 to 1', () => {
    const mgr = createAudioManager({ audioContext: fakeCtx });
    mgr.setVolume(1.5);
    expect(mgr.getVolume()).toBe(1.0);
  });

  it('setVolume clamps values below 0 to 0', () => {
    const mgr = createAudioManager({ audioContext: fakeCtx });
    mgr.setVolume(-0.5);
    expect(mgr.getVolume()).toBe(0);
  });

  it('setVolume(0) stores 0', () => {
    const mgr = createAudioManager({ audioContext: fakeCtx });
    mgr.setVolume(0);
    expect(mgr.getVolume()).toBe(0);
  });

  it('setVolume(1) stores 1', () => {
    const mgr = createAudioManager({ audioContext: fakeCtx });
    mgr.setVolume(1);
    expect(mgr.getVolume()).toBe(1);
  });

  // --- play() is a no-op when muted ---

  it('play() is a no-op when muted: no oscillator is created', () => {
    const mgr = createAudioManager({ audioContext: fakeCtx });
    mgr.register('test', { type: 'oscillator', frequency: 440 });
    mgr.setMuted(true);
    mgr.play('test');
    expect(fakeCtx._started).toHaveLength(0);
  });

  it('play() is a no-op when muted: no buffer source is created', () => {
    const mgr = createAudioManager({ audioContext: fakeCtx });
    const fakeBuffer = {};
    mgr.register('test', { type: 'buffer', buffer: fakeBuffer });
    mgr.setMuted(true);
    mgr.play('test');
    expect(fakeCtx._started).toHaveLength(0);
  });

  // --- play() creates a sound when not muted ---

  it('play() creates an oscillator when not muted and key is registered', () => {
    const mgr = createAudioManager({ audioContext: fakeCtx });
    mgr.register('test', { type: 'oscillator', frequency: 440 });
    mgr.play('test');
    expect(fakeCtx._started).toContain('oscillator');
  });

  it('play() creates a buffer source when not muted and key is registered', () => {
    const mgr = createAudioManager({ audioContext: fakeCtx });
    const fakeBuffer = {};
    mgr.register('test', { type: 'buffer', buffer: fakeBuffer });
    mgr.play('test');
    expect(fakeCtx._started).toContain('bufferSource');
  });

  // --- play() is a no-op for an unknown key ---

  it('play() is a no-op for an unknown key', () => {
    const mgr = createAudioManager({ audioContext: fakeCtx });
    mgr.play('nonexistent');
    expect(fakeCtx._started).toHaveLength(0);
  });

  // --- Mute and volume are stored and applied to the gain node ---

  it('setMuted(true) sets the gain node to 0', () => {
    const mgr = createAudioManager({ audioContext: fakeCtx });
    // Trigger gain node creation by playing a sound first.
    mgr.register('test', { type: 'oscillator' });
    mgr.play('test');
    // Now the gain node exists.
    mgr.setMuted(true);
    // Find the gain node in the fake context.
    const gain = fakeCtx._nodes.find((n) => n.gain !== undefined);
    expect(gain.gain.value).toBe(0);
  });

  it('setMuted(false) restores the gain node to the current volume', () => {
    const mgr = createAudioManager({ audioContext: fakeCtx });
    mgr.register('test', { type: 'oscillator' });
    mgr.setVolume(0.7);
    mgr.play('test'); // creates gain node
    mgr.setMuted(true);
    mgr.setMuted(false);
    const gain = fakeCtx._nodes.find((n) => n.gain !== undefined);
    expect(gain.gain.value).toBe(0.7);
  });

  it('setVolume applies the volume to the gain node when not muted', () => {
    const mgr = createAudioManager({ audioContext: fakeCtx });
    mgr.register('test', { type: 'oscillator' });
    mgr.play('test'); // creates gain node
    mgr.setVolume(0.3);
    const gain = fakeCtx._nodes.find((n) => n.gain !== undefined);
    expect(gain.gain.value).toBe(0.3);
  });

  it('setVolume does not apply to the gain node when muted', () => {
    const mgr = createAudioManager({ audioContext: fakeCtx });
    mgr.register('test', { type: 'oscillator' });
    mgr.play('test'); // creates gain node
    mgr.setMuted(true);
    mgr.setVolume(0.3);
    const gain = fakeCtx._nodes.find((n) => n.gain !== undefined);
    // Gain should still be 0 (muted), not 0.3.
    expect(gain.gain.value).toBe(0);
  });

  // --- destroy() ---

  it('destroy() closes the AudioContext', () => {
    const mgr = createAudioManager({ audioContext: fakeCtx });
    mgr.destroy();
    expect(fakeCtx.state).toBe('closed');
  });

  it('destroy() is idempotent', () => {
    const mgr = createAudioManager({ audioContext: fakeCtx });
    mgr.destroy();
    mgr.destroy(); // should not throw
    expect(fakeCtx.state).toBe('closed');
  });

  it('play() is a no-op after destroy()', () => {
    const mgr = createAudioManager({ audioContext: fakeCtx });
    mgr.register('test', { type: 'oscillator' });
    mgr.destroy();
    mgr.play('test');
    expect(fakeCtx._started).toHaveLength(0);
  });
});
