// Audio controls UI (Milestone 8, issue #49).
//
// A fixed-position bar in the top-right corner with a mute/unmute toggle
// button and a volume slider. Always visible (not hidden behind a menu).
//
// API:
//   createAudioControls({ container, audioManager }) -> { element, destroy }
//
// Pure DOM module: no Three.js, no external services. No new runtime deps.

/**
 * Create the audio controls bar.
 *
 * @param {object} options
 * @param {HTMLElement} options.container  Element to append the controls into.
 * @param {{ setMuted: (bool) => void, setVolume: (number) => void, isMuted: () => boolean, getVolume: () => number }} options.audioManager
 * @returns {{ element: HTMLElement, destroy: () => void }}
 */
export function createAudioControls({ container, audioManager } = {}) {
  if (!container) {
    throw new TypeError('createAudioControls: { container, audioManager } are required');
  }
  if (!audioManager || typeof audioManager.setMuted !== 'function') {
    throw new TypeError('createAudioControls: { container, audioManager } are required');
  }

  let destroyed = false;

  // --- DOM ---
  const element = document.createElement('div');
  element.className = 'audio-controls';
  Object.assign(element.style, {
    position: 'fixed',
    top: '16px',
    right: '16px',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    zIndex: '1000',
    userSelect: 'none',
  });

  // --- Mute/unmute button ---
  const muteBtn = document.createElement('button');
  muteBtn.className = 'audio-mute-btn';
  muteBtn.type = 'button';
  muteBtn.setAttribute('aria-label', 'Toggle mute');
  Object.assign(muteBtn.style, {
    minWidth: '44px',
    minHeight: '44px',
    fontSize: '20px',
    cursor: 'pointer',
    background: '#333',
    color: '#fff',
    border: '2px solid #fff',
    borderRadius: '6px',
    padding: '4px 8px',
    fontWeight: '700',
  });

  /** Update the mute button label based on current state. */
  function updateMuteLabel() {
    muteBtn.textContent = audioManager.isMuted() ? '🔇' : '🔊';
    muteBtn.setAttribute('aria-pressed', String(audioManager.isMuted()));
  }

  updateMuteLabel();

  const handleMuteToggle = () => {
    if (destroyed) return;
    audioManager.setMuted(!audioManager.isMuted());
    updateMuteLabel();
  };

  muteBtn.addEventListener('click', handleMuteToggle);
  element.appendChild(muteBtn);

  // --- Volume slider ---
  const slider = document.createElement('input');
  slider.className = 'audio-volume-slider';
  slider.type = 'range';
  slider.min = '0';
  slider.max = '100';
  slider.value = String(Math.round(audioManager.getVolume() * 100));
  slider.setAttribute('aria-label', 'Volume');
  Object.assign(slider.style, {
    width: '100px',
    cursor: 'pointer',
    accentColor: '#4a90d9',
  });

  const handleVolumeChange = () => {
    if (destroyed) return;
    const value = parseInt(slider.value, 10) / 100;
    audioManager.setVolume(value);
  };

  slider.addEventListener('input', handleVolumeChange);
  element.appendChild(slider);

  // --- Append to container ---
  container.appendChild(element);

  // --- Destroy ---
  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    muteBtn.removeEventListener('click', handleMuteToggle);
    slider.removeEventListener('input', handleVolumeChange);
    element.remove();
  };

  return { element, destroy };
}