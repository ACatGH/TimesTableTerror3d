// Title screen overlay (Milestone 10, issue #55).
//
// The first screen the player sees: the game name and a "Start" button.
// Clicking Start (or pressing Enter/Space) calls onStart(), which leads to
// the level select map.
//
// Pure DOM module: no Three.js, no audio. No new runtime dependencies.
//
// API:
//   createTitleScreen({ container, onStart }) -> { element, destroy }

/**
 * Create the title screen overlay.
 *
 * @param {object} options
 * @param {HTMLElement} options.container  Element to append the overlay into.
 * @param {() => void} options.onStart     Called when the player clicks Start
 *   or presses Enter/Space.
 * @returns {{ element: HTMLElement, destroy: () => void }}
 * @throws {TypeError} when container or onStart is missing
 */
export function createTitleScreen({ container, onStart } = {}) {
  if (!container) {
    throw new TypeError('createTitleScreen: { container, onStart } are required');
  }
  if (typeof onStart !== 'function') {
    throw new TypeError('createTitleScreen: onStart must be a function');
  }

  let destroyed = false;

  // --- Overlay ---
  const overlay = document.createElement('div');
  overlay.className = 'title-screen';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-label', 'Title screen');
  Object.assign(overlay.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '300',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(10, 10, 30, 0.95)',
    gap: '40px',
  });

  // --- Title heading ---
  const heading = document.createElement('h1');
  heading.textContent = 'Times Table Terror 3D';
  heading.style.cssText = [
    'color: #ffd700',
    'font-size: 56px',
    'font-weight: 900',
    'margin: 0',
    'letter-spacing: 3px',
    'text-shadow: 0 4px 16px #000c',
    'user-select: none',
    'text-align: center',
  ].join(';');
  overlay.appendChild(heading);

  // --- Start button ---
  const btn = document.createElement('button');
  btn.className = 'title-start-btn';
  btn.type = 'button';
  btn.textContent = 'Start';
  btn.setAttribute('aria-label', 'Start the game');
  btn.style.cssText = [
    'min-width: 200px',
    'min-height: 64px',
    'padding: 16px 48px',
    'background: rgba(255, 215, 0, 0.2)',
    'border: 3px solid rgba(255, 215, 0, 0.6)',
    'border-radius: 16px',
    'color: #ffd700',
    'font-size: 32px',
    'font-weight: 700',
    'cursor: pointer',
    'user-select: none',
    'transition: background 0.15s, border-color 0.15s',
  ].join(';');

  const handleStart = () => {
    if (destroyed) return;
    onStart();
    destroy();
  };

  btn.addEventListener('click', handleStart);

  // Hover effect.
  btn.addEventListener('mouseenter', () => {
    if (!destroyed) {
      btn.style.background = 'rgba(255, 215, 0, 0.35)';
      btn.style.borderColor = 'rgba(255, 215, 0, 0.9)';
    }
  });
  btn.addEventListener('mouseleave', () => {
    if (!destroyed) {
      btn.style.background = 'rgba(255, 215, 0, 0.2)';
      btn.style.borderColor = 'rgba(255, 215, 0, 0.6)';
    }
  });

  overlay.appendChild(btn);

  // --- Keyboard: Enter or Space fires onStart ---
  const onKeyDown = (e) => {
    if (destroyed) return;
    if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      handleStart();
    }
  };
  document.addEventListener('keydown', onKeyDown);

  // --- Append to container ---
  container.appendChild(overlay);

  // Focus the button so keyboard users can immediately press Enter/Space.
  btn.focus();

  // --- Destroy ---
  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    document.removeEventListener('keydown', onKeyDown);
    overlay.remove();
  };

  return { element: overlay, destroy };
}