// Tests for the audio controls UI (Milestone 8, issue #49).
//
// Acceptance criteria proven here:
//   - The mute button and volume slider are present in the container.
//   - Clicking the mute button calls audioManager.setMuted.
//   - Changing the slider calls audioManager.setVolume.
//   - destroy() removes the element.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createAudioControls } from '../../src/ui/audio-controls.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeContainer() {
  const el = document.createElement('div');
  document.body.appendChild(el);
  return el;
}

function makeFakeManager() {
  let muted = false;
  let volume = 1.0;
  return {
    setMuted: vi.fn((m) => { muted = m; }),
    setVolume: vi.fn((v) => { volume = v; }),
    isMuted: () => muted,
    getVolume: () => volume,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('createAudioControls', () => {
  let container;
  let manager;

  beforeEach(() => {
    container = makeContainer();
    manager = makeFakeManager();
  });

  afterEach(() => {
    container.remove();
  });

  // --- Presence ---

  it('the mute button is present in the container', () => {
    createAudioControls({ container, audioManager: manager });
    const btn = container.querySelector('.audio-mute-btn');
    expect(btn).not.toBeNull();
    expect(btn.tagName).toBe('BUTTON');
  });

  it('the volume slider is present in the container', () => {
    createAudioControls({ container, audioManager: manager });
    const slider = container.querySelector('.audio-volume-slider');
    expect(slider).not.toBeNull();
    expect(slider.tagName).toBe('INPUT');
    expect(slider.type).toBe('range');
  });

  it('the controls bar is present in the container', () => {
    createAudioControls({ container, audioManager: manager });
    const bar = container.querySelector('.audio-controls');
    expect(bar).not.toBeNull();
  });

  // --- Mute button ---

  it('clicking the mute button calls audioManager.setMuted', () => {
    const { element } = createAudioControls({ container, audioManager: manager });
    const btn = element.querySelector('.audio-mute-btn');
    btn.click();
    expect(manager.setMuted).toHaveBeenCalledOnce();
    expect(manager.setMuted).toHaveBeenCalledWith(true);
  });

  it('clicking the mute button twice toggles mute on and off', () => {
    const { element } = createAudioControls({ container, audioManager: manager });
    const btn = element.querySelector('.audio-mute-btn');
    btn.click(); // mute
    btn.click(); // unmute
    expect(manager.setMuted).toHaveBeenCalledTimes(2);
    expect(manager.setMuted).toHaveBeenNthCalledWith(1, true);
    expect(manager.setMuted).toHaveBeenNthCalledWith(2, false);
  });

  // --- Volume slider ---

  it('changing the slider calls audioManager.setVolume with the correct value', () => {
    const { element } = createAudioControls({ container, audioManager: manager });
    const slider = element.querySelector('.audio-volume-slider');
    slider.value = '50';
    slider.dispatchEvent(new Event('input'));
    expect(manager.setVolume).toHaveBeenCalledOnce();
    expect(manager.setVolume).toHaveBeenCalledWith(0.5);
  });

  it('slider value 0 calls setVolume(0)', () => {
    const { element } = createAudioControls({ container, audioManager: manager });
    const slider = element.querySelector('.audio-volume-slider');
    slider.value = '0';
    slider.dispatchEvent(new Event('input'));
    expect(manager.setVolume).toHaveBeenCalledWith(0);
  });

  it('slider value 100 calls setVolume(1)', () => {
    const { element } = createAudioControls({ container, audioManager: manager });
    const slider = element.querySelector('.audio-volume-slider');
    slider.value = '100';
    slider.dispatchEvent(new Event('input'));
    expect(manager.setVolume).toHaveBeenCalledWith(1);
  });

  // --- destroy() ---

  it('destroy() removes the element from the DOM', () => {
    const { destroy } = createAudioControls({ container, audioManager: manager });
    expect(container.querySelector('.audio-controls')).not.toBeNull();
    destroy();
    expect(container.querySelector('.audio-controls')).toBeNull();
  });

  it('destroy() is idempotent', () => {
    const { destroy } = createAudioControls({ container, audioManager: manager });
    destroy();
    destroy(); // should not throw
  });

  it('clicking the mute button after destroy() does not call setMuted', () => {
    const { element, destroy } = createAudioControls({ container, audioManager: manager });
    const btn = element.querySelector('.audio-mute-btn');
    destroy();
    // Re-attach to test that the handler is removed.
    container.appendChild(element);
    btn.click();
    expect(manager.setMuted).not.toHaveBeenCalled();
  });

  // --- Throws on missing args ---

  it('throws when container is missing', () => {
    expect(() => createAudioControls({ audioManager: manager })).toThrow();
  });

  it('throws when audioManager is missing', () => {
    expect(() => createAudioControls({ container })).toThrow();
  });
});