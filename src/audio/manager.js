// Audio manager (Milestone 8, issue #49).
//
// One audio manager that is always there, with mute and volume control.
// Uses the Web Audio API (no external services, no third-party assets).
//
// API:
//   createAudioManager({ audioContext? }) -> {
//     play(key),
//     setMuted(bool),
//     setVolume(0–1),
//     isMuted(),
//     getVolume(),
//     register(key, descriptor),
//     destroy()
//   }
//
// The AudioContext is lazily created on first play() (browsers require a user
// gesture to start audio). In tests, an AudioContext can be injected.
//
// The manager uses a GainNode for volume control. When muted, the gain is set
// to 0 AND play() short-circuits (no oscillation or buffer source is created).
//
// No new runtime dependencies. Pure module: no Three.js, no DOM.

/**
 * Create the audio manager.
 *
 * @param {object} [options]
 * @param {AudioContext} [options.audioContext]  Inject an AudioContext (for tests).
 * @returns {{
 *   play: (key: string) => void,
 *   setMuted: (muted: boolean) => void,
 *   setVolume: (volume: number) => void,
 *   isMuted: () => boolean,
 *   getVolume: () => number,
 *   register: (key: string, descriptor: object) => void,
 *   destroy: () => void,
 * }}
 */
export function createAudioManager({ audioContext } = {}) {
  // --- Internal state ---
  let ctx = audioContext || null;
  let gainNode = null;
  let muted = false;
  let volume = 1.0;
  let destroyed = false;

  // Sound registry: key -> descriptor { type, url?, buffer? }
  const registry = new Map();

  /**
   * Lazily create the AudioContext and gain node on first use.
   * Returns the gain node, or null if the AudioContext is unavailable.
   */
  function ensureContext() {
    if (destroyed) return null;
    if (!ctx) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (!gainNode) {
      gainNode = ctx.createGain();
      gainNode.gain.value = muted ? 0 : volume;
      gainNode.connect(ctx.destination);
    }
    return gainNode;
  }

  return {
    /**
     * Play the sound registered under `key`.
     * No-op when muted, when the key is unknown, or when the AudioContext
     * is unavailable.
     *
     * @param {string} key  Sound key from the registry.
     */
    play(key) {
      if (destroyed || muted) return;
      const descriptor = registry.get(key);
      if (!descriptor) return; // unknown key: graceful no-op

      const gain = ensureContext();
      if (!gain) return; // AudioContext unavailable

      if (descriptor.type === 'oscillator') {
        const osc = ctx.createOscillator();
        osc.frequency.value = descriptor.frequency || 440;
        osc.type = descriptor.oscillatorType || 'sine';
        osc.connect(gain);
        osc.start();
        const duration = descriptor.duration || 0.2;
        osc.stop(ctx.currentTime + duration);
      } else if (descriptor.type === 'buffer' && descriptor.buffer) {
        const source = ctx.createBufferSource();
        source.buffer = descriptor.buffer;
        source.connect(gain);
        source.start();
      }
      // Other types (e.g. 'url') are future work; silently ignored for now.
    },

    /**
     * Set the muted state. When muted, play() is a no-op and the gain node
     * is set to 0.
     *
     * @param {boolean} m
     */
    setMuted(m) {
      muted = Boolean(m);
      if (gainNode) {
        gainNode.gain.value = muted ? 0 : volume;
      }
    },

    /**
     * Set the volume (0 to 1). Values outside this range are clamped.
     *
     * @param {number} v
     */
    setVolume(v) {
      volume = Math.max(0, Math.min(1, Number(v) || 0));
      if (gainNode && !muted) {
        gainNode.gain.value = volume;
      }
    },

    /** @returns {boolean} Current muted state. */
    isMuted() {
      return muted;
    },

    /** @returns {number} Current volume (0 to 1). */
    getVolume() {
      return volume;
    },

    /**
     * Register a sound under `key`.
     *
     * @param {string} key
     * @param {{ type: string, url?: string, buffer?: AudioBuffer, frequency?: number, oscillatorType?: string, duration?: number }} descriptor
     */
    register(key, descriptor) {
      registry.set(key, descriptor);
    },

    /**
     * Close the AudioContext and clean up. Idempotent.
     */
    destroy() {
      if (destroyed) return;
      destroyed = true;
      if (ctx && ctx.state !== 'closed') {
        ctx.close();
      }
      ctx = null;
      gainNode = null;
      registry.clear();
    },
  };
}