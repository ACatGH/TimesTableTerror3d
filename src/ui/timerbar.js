// Timer bar UI for boss fights (Milestone 7, issue #48).
//
// A calm horizontal bar that shrinks as time passes. Shown only for World 4
// and later. The bar uses a calm blue/teal color — not red or orange — and
// shows the label "Time" rather than a numeric countdown. When time runs out,
// the bar shows a gentle message: "Time's up — keep going! You can still win."
//
// Uses inline styles matching the pattern in src/boss/healthbar.js.
// No Three.js, no audio.

/**
 * Create a timer bar element.
 *
 * @param {object} options
 * @param {HTMLElement} options.container        element to append the timer bar into
 * @param {number} options.durationSeconds       total time in seconds (positive number)
 * @returns {{ element: HTMLElement, setRemaining: (seconds: number) => void, show: () => void, hide: () => void, destroy: () => void }}
 */
export function createTimerBar({ container, durationSeconds } = {}) {
  if (!container) {
    throw new TypeError('createTimerBar: { container, durationSeconds } are required');
  }
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    throw new Error(
      `createTimerBar: durationSeconds must be a positive number, got ${durationSeconds}`,
    );
  }

  // --- DOM structure ---
  const element = document.createElement('div');
  element.className = 'boss-timer-bar';
  Object.assign(element.style, {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '4px',
    userSelect: 'none',
  });

  // Text label above the bar.
  const label = document.createElement('div');
  label.className = 'boss-timer-label';
  Object.assign(label.style, {
    fontSize: '24px',
    fontWeight: '700',
    color: '#fff',
    textAlign: 'center',
    textShadow: '1px 1px 2px rgba(0,0,0,0.8)',
  });
  element.appendChild(label);

  // Background track (the "empty" part of the bar).
  const track = document.createElement('div');
  track.className = 'boss-timer-track';
  Object.assign(track.style, {
    width: '200px',
    height: '20px',
    backgroundColor: '#333',
    borderRadius: '4px',
    overflow: 'hidden',
    border: '2px solid #555',
  });

  // Foreground fill (the "remaining time" part).
  const fill = document.createElement('div');
  fill.className = 'boss-timer-fill';
  Object.assign(fill.style, {
    width: '100%',
    height: '100%',
    backgroundColor: '#5bbfb5', // calm teal
    transition: 'width 0.3s ease',
  });
  track.appendChild(fill);
  element.appendChild(track);

  // Gentle "time's up" message (hidden by default).
  const timeUpMessage = document.createElement('div');
  timeUpMessage.className = 'boss-timer-timesup-message';
  Object.assign(timeUpMessage.style, {
    fontSize: '18px',
    fontWeight: '600',
    color: '#a0d9d4', // calm teal
    textAlign: 'center',
    textShadow: '1px 1px 2px rgba(0,0,0,0.8)',
    display: 'none',
  });
  timeUpMessage.textContent = "Time's up — keep going! You can still win.";
  element.appendChild(timeUpMessage);

  container.appendChild(element);

  /**
   * Update the fill width and label to reflect the remaining time.
   *
   * @param {number} seconds  the remaining time (clamped to 0..durationSeconds)
   */
  const setRemaining = (seconds) => {
    const clamped = Math.max(0, Math.min(durationSeconds, seconds));
    const ratio = durationSeconds > 0 ? clamped / durationSeconds : 0;
    fill.style.width = `${ratio * 100}%`;
    label.textContent = 'Time';

    if (clamped === 0) {
      timeUpMessage.style.display = 'block';
    } else {
      timeUpMessage.style.display = 'none';
    }
  };

  /** Show the timer bar. */
  const show = () => {
    element.style.display = 'flex';
  };

  /** Hide the timer bar. */
  const hide = () => {
    element.style.display = 'none';
  };

  // Initialise to full time.
  setRemaining(durationSeconds);

  const destroy = () => {
    element.remove();
  };

  return { element, setRemaining, show, hide, destroy };
}
