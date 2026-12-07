// Distinct sound effects (issue #94: all sound effects sound tinny and identical).
//
// Proves:
//   - each of the seven sfx has its own (frequency sequence, waveform, envelope)
//   - correct is a rising two-note chime, wrong falls (pitch direction)
//   - gains stay within the safe range from issue #85

import { describe, it, expect } from 'vitest';
import { SFX_KEYS, SFX_DESCRIPTORS, SFX_GAINS } from '../../src/audio/sfx.js';
import { MAX_SOUND_GAIN } from '../../src/audio/manager.js';

const sig = (d) => JSON.stringify([d.notes || [d.frequency], d.oscillatorType, d.envelope || null]);

describe('each sound effect is distinct (issue #94)', () => {
  it('every sfx has a unique frequency sequence, waveform and envelope', () => {
    const sigs = Object.values(SFX_KEYS).map((k) => sig(SFX_DESCRIPTORS[k]));
    expect(new Set(sigs).size).toBe(Object.values(SFX_KEYS).length);
  });

  it('every sfx has an envelope with attack and release', () => {
    for (const key of Object.values(SFX_KEYS)) {
      const env = SFX_DESCRIPTORS[key].envelope;
      expect(env, `envelope for ${key}`).toBeTruthy();
      expect(env.attack, `attack for ${key}`).toBeGreaterThan(0);
      expect(env.release, `release for ${key}`).toBeGreaterThan(0);
    }
  });

  it('correct rises and wrong falls in pitch', () => {
    const c = SFX_DESCRIPTORS[SFX_KEYS.CORRECT].notes;
    const w = SFX_DESCRIPTORS[SFX_KEYS.WRONG].notes;
    expect(c.length).toBeGreaterThanOrEqual(2);
    expect(w.length).toBeGreaterThanOrEqual(2);
    expect(c[c.length - 1]).toBeGreaterThan(c[0] * 1.1);
    expect(w[w.length - 1]).toBeLessThan(w[0] * 0.9);
  });

  it('wrong is low (below 300 Hz) and soft (not sawtooth)', () => {
    const w = SFX_DESCRIPTORS[SFX_KEYS.WRONG];
    expect(Math.max(...(w.notes || [w.frequency]))).toBeLessThan(300);
    expect(w.oscillatorType).not.toBe('sawtooth');
  });

  it('gains stay within the #85 safe range', () => {
    for (const key of Object.values(SFX_KEYS)) {
      expect(SFX_GAINS[key]).toBeGreaterThan(0);
      expect(SFX_GAINS[key]).toBeLessThanOrEqual(MAX_SOUND_GAIN);
    }
  });
});
