// Sound effects (Milestone 8, issue #50).
//
// Generates all game sound effects using Web Audio oscillators — no audio
// files, no external services. Each sound is registered with the audio
// manager under a key from SFX_KEYS and can be played by event name.
//
// API:
//   SFX_KEYS — frozen object mapping event names to sound keys
//   createSfxManager({ audioManager }) -> { play(eventName), destroy() }
//
// The SFX manager delegates to the audio manager's play() method, which
// already handles mute/volume. When the audio manager is muted, no sound
// plays (the audio manager short-circuits before creating any nodes).
//
// No new runtime dependencies. Pure module: no Three.js, no DOM.

/**
 * The seven sound-effect event names, frozen so they cannot be mutated.
 * Each maps to the sound key registered with the audio manager.
 */
export const SFX_KEYS = Object.freeze({
  FOOTSTEP: 'footstep',
  BUTTON_PRESS: 'buttonPress',
  CORRECT: 'correct',
  WRONG: 'wrong',
  BOSS_HIT: 'bossHit',
  COIN_PICKUP: 'coinPickup',
  LEVEL_COMPLETE: 'levelComplete',
});

/**
 * Sound descriptors for each event. Each is an oscillator descriptor that
 * the audio manager uses to create a Web Audio node on play().
 *
 * Frequencies and waveforms are chosen to feel right for a kids' math game:
 *   - footstep: low square thud (ground impact)
 *   - buttonPress: mid sine click (UI feedback)
 *   - correct: rising sine chime (positive reinforcement)
 *   - wrong: low sawtooth buzz (gentle error feedback)
 *   - bossHit: punchy square impact (combat feedback)
 *   - coinPickup: high sine ping (reward)
 *   - levelComplete: longer sine fanfare (celebration)
 */
const SFX_DESCRIPTORS = Object.freeze({
  [SFX_KEYS.FOOTSTEP]: {
    type: 'oscillator',
    frequency: 80,
    oscillatorType: 'square',
    duration: 0.08,
    gain: 0.06,
    minIntervalMs: 300, // issue #85: footsteps fire per frame; throttle them
  },
  [SFX_KEYS.BUTTON_PRESS]: {
    type: 'oscillator',
    frequency: 440,
    oscillatorType: 'sine',
    duration: 0.1,
    gain: 0.2,
  },
  [SFX_KEYS.CORRECT]: {
    type: 'oscillator',
    frequency: 523,
    oscillatorType: 'sine',
    duration: 0.2,
    gain: 0.2,
  },
  [SFX_KEYS.WRONG]: {
    type: 'oscillator',
    frequency: 200,
    oscillatorType: 'sawtooth',
    duration: 0.3,
    gain: 0.12,
  },
  [SFX_KEYS.BOSS_HIT]: {
    type: 'oscillator',
    frequency: 120,
    oscillatorType: 'square',
    duration: 0.15,
    gain: 0.12,
  },
  [SFX_KEYS.COIN_PICKUP]: {
    type: 'oscillator',
    frequency: 880,
    oscillatorType: 'sine',
    duration: 0.12,
    gain: 0.2,
  },
  [SFX_KEYS.LEVEL_COMPLETE]: {
    type: 'oscillator',
    frequency: 660,
    oscillatorType: 'sine',
    duration: 0.4,
    gain: 0.2,
  },
});

/** Per-sound gain for each event, read from the descriptors above. */
export const SFX_GAINS = Object.freeze(
  Object.fromEntries(Object.entries(SFX_DESCRIPTORS).map(([k, d]) => [k, d.gain])),
);

/**
 * Create the SFX manager.
 *
 * Registers all seven sound effects with the provided audio manager and
 * exposes a play(eventName) method that delegates to audioManager.play(key).
 * When the audio manager is muted, no sound plays (the manager handles that).
 *
 * @param {object} options
 * @param {object} options.audioManager  The audio manager to register sounds with.
 * @returns {{
 *   play: (eventName: string) => void,
 *   destroy: () => void,
 * }}
 */
export function createSfxManager({ audioManager, now = () => Date.now() } = {}) {
  if (!audioManager) {
    throw new TypeError('createSfxManager: { audioManager } is required');
  }

  // Register all seven sounds with the audio manager.
  for (const [key, descriptor] of Object.entries(SFX_DESCRIPTORS)) {
    audioManager.register(key, descriptor);
  }

  let destroyed = false;
  const lastPlayed = new Map(); // key -> time of last play, for minIntervalMs

  return {
    /**
     * Play the sound for the given event name.
     *
     * Delegates to audioManager.play(), which handles mute/volume.
     * No-op when destroyed, when the event name is unknown, or when muted.
     *
     * @param {string} eventName  One of the SFX_KEYS values.
     */
    play(eventName) {
      if (destroyed) return;
      // Only play known keys; unknown event names are a graceful no-op.
      if (!Object.values(SFX_KEYS).includes(eventName)) return;
      const minInterval = SFX_DESCRIPTORS[eventName].minIntervalMs || 0;
      const t = now();
      if (minInterval && lastPlayed.has(eventName) && t - lastPlayed.get(eventName) < minInterval)
        return;
      // Start the throttle window only when a sound actually played (muted or
      // unavailable audio returns false and does not block the next event).
      if (audioManager.play(eventName)) lastPlayed.set(eventName, t);
    },

    /**
     * Clean up. Idempotent.
     */
    destroy() {
      if (destroyed) return;
      destroyed = true;
    },
  };
}
