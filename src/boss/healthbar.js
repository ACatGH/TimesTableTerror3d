// Boss health bar UI (Milestone 5, issue #40).
//
// A DOM health bar drawn above the boss with a text label and a
// colour-independent fill level. The fill width is proportional to
// currentHealth / maxHealth, so the bar reflects the health value regardless
// of colour (accessibility: colour is never the only signal).
//
// Uses inline styles matching the pattern in src/ui/answer.js and
// src/ui/numberpad.js. No Three.js, no audio.

/**
 * Create a boss health bar element.
 *
 * @param {object} options
 * @param {HTMLElement} options.container  element to append the health bar into
 * @param {number} options.maxHealth       the boss's maximum health
 * @returns {{ element: HTMLElement, setHealth: (current: number) => void, destroy: () => void }}
 */
export function createHealthBar({ container, maxHealth } = {}) {
  if (!container) {
    throw new TypeError('createHealthBar: { container, maxHealth } are required');
  }
  if (!Number.isInteger(maxHealth) || maxHealth <= 0) {
    throw new Error(
      `createHealthBar: maxHealth must be a positive integer, got ${maxHealth}`,
    );
  }

  // --- DOM structure ---
  const element = document.createElement('div');
  element.className = 'boss-health-bar';
  Object.assign(element.style, {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '4px',
    userSelect: 'none',
  });

  // Text label above the bar.
  const label = document.createElement('div');
  label.className = 'boss-health-label';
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
  track.className = 'boss-health-track';
  Object.assign(track.style, {
    width: '200px',
    height: '20px',
    backgroundColor: '#333',
    borderRadius: '4px',
    overflow: 'hidden',
    border: '2px solid #555',
  });

  // Foreground fill (the "remaining health" part).
  const fill = document.createElement('div');
  fill.className = 'boss-health-fill';
  Object.assign(fill.style, {
    width: '100%',
    height: '100%',
    backgroundColor: '#4ade80',
    transition: 'width 0.3s ease',
  });
  track.appendChild(fill);
  element.appendChild(track);

  container.appendChild(element);

  /**
   * Update the fill width and label to reflect the current health.
   *
   * @param {number} current  the current health value (clamped to 0..maxHealth)
   */
  const setHealth = (current) => {
    const clamped = Math.max(0, Math.min(maxHealth, current));
    const ratio = maxHealth > 0 ? clamped / maxHealth : 0;
    fill.style.width = `${ratio * 100}%`;
    label.textContent = `HP: ${clamped}/${maxHealth}`;
  };

  // Initialise to full health.
  setHealth(maxHealth);

  const destroy = () => {
    element.remove();
  };

  return { element, setHealth, destroy };
}