// Sample tests for the audio area (M0 milestone).
// src/audio/ has no modules yet. jsdom provides <audio> elements but no Web
// Audio API, so these tests pin down what the test environment does and does
// not support; replace them with tests of real audio modules as those arrive.
import { describe, it, expect } from 'vitest';

describe('audio elements in the test environment', () => {
  it('creates audio elements with settable sources', () => {
    const audio = document.createElement('audio');
    expect(audio.tagName).toBe('AUDIO');
    audio.src = 'sounds/footstep.ogg';
    expect(audio.getAttribute('src')).toBe('sounds/footstep.ogg');
  });

  it('has settable volume and muted flags', () => {
    const audio = document.createElement('audio');
    audio.volume = 0.5;
    audio.muted = true;
    expect(audio.volume).toBe(0.5);
    expect(audio.muted).toBe(true);
  });

  it('does not provide the Web Audio API', () => {
    // Documented jsdom limitation: music and sound effects built on
    // AudioContext cannot be tested here until a real implementation exists
    // or the environment gains support.
    expect(window.AudioContext).toBeUndefined();
    expect(window.webkitAudioContext).toBeUndefined();
  });
});
