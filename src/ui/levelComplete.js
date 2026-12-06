// Level-complete overlay (Milestone 5, issue #42).
//
// A full-screen DOM overlay shown when the player beats a boss. Displays a
// "Level Complete!" heading, the world name, and a "Continue" button.
//
// Pure DOM module: no Three.js, no audio. No new runtime dependencies.
//
// API:
//   createLevelCompleteOverlay({ container, worldName, onContinue })
//     -> { element, destroy }

/**
 * Create the level-complete overlay.
 *
 * @param {object} options
 * @param {HTMLElement} options.container  element to append the overlay into
 * @param {string} options.worldName       the name of the completed world
 * @param {() => void} options.onContinue  called when the player clicks Continue
 * @returns {{ element: HTMLElement, destroy: () => void }}
 */
export function createLevelCompleteOverlay({ container, worldName, onContinue } = {}) {
  if (!container) {
    throw new TypeError('createLevelCompleteOverlay: { container, worldName, onContinue } are required');
  }
  if (typeof worldName !== 'string') {
    throw new TypeError('createLevelCompleteOverlay: worldName must be a string');
  }
  if (typeof onContinue !== 'function') {
    throw new TypeError('createLevelCompleteOverlay: onContinue must be a function');
  }

  let destroyed = false;

  // --- Overlay ---
  const overlay = document.createElement('div');
  overlay.className = 'level-complete-overlay';
  Object.assign(overlay.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '200',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(10, 10, 30, 0.92)',
    gap: '24px',
  });

  // --- Heading ---
  const heading = document.createElement('h1');
  heading.textContent = 'Level Complete!';
  heading.style.cssText = [
    'color: #ffd700',
    'font-size: 56px',
    'font-weight: 900',
    'margin: 0',
    'letter-spacing: 2px',
    'text-shadow: 0 4px 12px #000a',
    'user-select: none',
  ].join(';');
  overlay.appendChild(heading);

  // --- World name ---
  const worldLabel = document.createElement('p');
  worldLabel.textContent = `${worldName} conquered!`;
  worldLabel.style.cssText = [
    'color: #ccc',
    'font-size: 28px',
    'margin: 0',
    'user-select: none',
  ].join(';');
  overlay.appendChild(worldLabel);

  // --- Continue button ---
  const btn = document.createElement('button');
  btn.className = 'level-complete-continue-btn';
  btn.type = 'button';
  btn.textContent = 'Continue';
  btn.setAttribute('aria-label', 'Continue to the next world');
  btn.style.cssText = [
    'padding: 16px 48px',
    'background: rgba(255,255,255,0.12)',
    'border: 3px solid rgba(255,255,255,0.4)',
    'border-radius: 16px',
    'color: #fff',
    'font-size: 32px',
    'font-weight: 700',
    'cursor: pointer',
    'user-select: none',
    'transition: background 0.15s, border-color 0.15s',
  ].join(';');

  const handleContinue = () => {
    if (destroyed) return;
    onContinue();
  };

  btn.addEventListener('click', handleContinue);

  // Keyboard: Enter or Space fires the button.
  const onKeyDown = (e) => {
    if (destroyed) return;
    if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      handleContinue();
    }
  };
  document.addEventListener('keydown', onKeyDown);

  // Hover effect.
  btn.addEventListener('mouseenter', () => {
    if (!destroyed) {
      btn.style.background = 'rgba(255,255,255,0.22)';
      btn.style.borderColor = 'rgba(255,255,255,0.7)';
    }
  });
  btn.addEventListener('mouseleave', () => {
    if (!destroyed) {
      btn.style.background = 'rgba(255,255,255,0.12)';
      btn.style.borderColor = 'rgba(255,255,255,0.4)';
    }
  });

  overlay.appendChild(btn);
  container.appendChild(overlay);

  // Focus the button so keyboard users can immediately press Enter/Space.
  btn.focus();

  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    document.removeEventListener('keydown', onKeyDown);
    overlay.remove();
  };

  return { element: overlay, destroy };
}