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

// Quiet by default (issue #85): a master volume of 1.0 let full-amplitude
// oscillators clip and grind. Per-sound gains are capped at MAX_SOUND_GAIN.
export const DEFAULT_VOLUME = 0.4;
export const MAX_SOUND_GAIN = 0.3;

/**
 * Create the audio manager.
 *
 * @param {object} [options]
 * @param {AudioContext} [options.audioContext]  Inject an AudioContext (for tests).
 * @returns {{
 *   play: (key: string) => boolean,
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
  let volume = DEFAULT_VOLUME;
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

  /**
   * Node for one sound: applies the descriptor's gain (capped at
   * MAX_SOUND_GAIN) before the master gain. Without a gain, returns master.
   */
  function soundGain(descriptor, master) {
    if (typeof descriptor.gain !== 'number') return master;
    const node = ctx.createGain();
    node.gain.value = Math.max(0, Math.min(MAX_SOUND_GAIN, descriptor.gain));
    node.connect(master);
    return node;
  }

  /**
   * Play an oscillator descriptor as a sequence of notes. Each note has its
   * own gain envelope (attack, sustain, release) so the sound fades in and
   * out instead of clicking on and off. Peak gain is capped at MAX_SOUND_GAIN.
   */
  function playNotes(descriptor, master) {
    const notes = descriptor.notes || [descriptor.frequency || 440];
    const noteLen = descriptor.noteDuration || descriptor.duration || 0.2;
    const env = descriptor.envelope || { attack: 0.005, release: 0.02 };
    const peak = Math.max(0, Math.min(MAX_SOUND_GAIN, descriptor.gain ?? MAX_SOUND_GAIN));
    const t0 = ctx.currentTime;
    notes.forEach((hz, i) => {
      const start = t0 + i * noteLen;
      const end = start + noteLen;
      const osc = ctx.createOscillator();
      osc.frequency.value = hz;
      osc.type = descriptor.oscillatorType || 'sine';
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(peak, start + env.attack);
      g.gain.setValueAtTime(peak, Math.max(start + env.attack, end - env.release));
      g.gain.linearRampToValueAtTime(0, end);
      osc.connect(g);
      g.connect(master);
      osc.start(start);
      osc.stop(end);
    });
  }

  return {
    /**
     * Play the sound registered under `key`.
     * No-op when muted, when the key is unknown, or when the AudioContext
     * is unavailable.
     *
     * @param {string} key  Sound key from the registry.
     * @returns {boolean} true when a sound was started.
     */
    play(key) {
      if (destroyed || muted) return false;
      const descriptor = registry.get(key);
      if (!descriptor) return false; // unknown key: graceful no-op

      const gain = ensureContext();
      if (!gain) return false; // AudioContext unavailable

      if (descriptor.type === 'oscillator') {
        playNotes(descriptor, gain);
      } else if (descriptor.type === 'buffer' && descriptor.buffer) {
        const source = ctx.createBufferSource();
        source.buffer = descriptor.buffer;
        source.connect(soundGain(descriptor, gain));
        source.start();
      } else return false; // Other types (e.g. 'url') are future work.
      return true;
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
     * @param {{ type: string, url?: string, buffer?: AudioBuffer, frequency?: number, oscillatorType?: string, duration?: number, gain?: number }} descriptor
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
