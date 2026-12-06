// Retry screen UI (Milestone 5, issue #41).
//
// A gentle "try again" overlay shown when the hero loses all hearts. It does
// NOT end the game — the player clicks "Try Again" and the boss fight restarts
// with hearts refilled. Progress is never lost.
//
// Pure-DOM module: no Three.js, no audio. Uses inline styles matching the
// pattern in src/ui/answer.js and src/ui/numberpad.js.
//
// API:
//   createRetryScreen({ container, onRetry })
//     -> { element, show, hide, destroy }

/** Minimum message font size in px (matching answer.js convention). */
export const MIN_MESSAGE_FONT_SIZE = 48;

/** Minimum button size in px (matching numberpad.js convention). */
export const MIN_BUTTON_SIZE = 64;

/**
 * Create the retry screen overlay.
 *
 * @param {object} options
 * @param {HTMLElement} options.container  element to append the overlay into
 * @param {() => void} [options.onRetry]   called when "Try Again" is pressed
 * @returns {{ element: HTMLElement, show: () => void, hide: () => void, destroy: () => void }}
 */
export function createRetryScreen({ container, onRetry } = {}) {
  if (!container) {
    throw new TypeError('createRetryScreen: { container } is required');
  }

  // --- DOM ---
  const element = document.createElement('div');
  element.className = 'retry-screen';
  Object.assign(element.style, {
    position: 'fixed',
    top: '0',
    left: '0',
    width: '100%',
    height: '100%',
    display: 'none', // hidden by default
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '24px',
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    zIndex: '1000',
    userSelect: 'none',
  });

  // Message
  const message = document.createElement('div');
  message.className = 'retry-message';
  message.textContent = 'You can try again!';
  Object.assign(message.style, {
    fontSize: `${MIN_MESSAGE_FONT_SIZE}px`,
    fontWeight: '700',
    color: '#fff',
    textAlign: 'center',
    textShadow: '2px 2px 4px rgba(0,0,0,0.8)',
  });
  element.appendChild(message);

  // "Try Again" button
  const button = document.createElement('button');
  button.className = 'retry-button';
  button.type = 'button';
  button.textContent = 'Try Again';
  Object.assign(button.style, {
    minWidth: `${MIN_BUTTON_SIZE}px`,
    minHeight: `${MIN_BUTTON_SIZE}px`,
    fontSize: `${MIN_BUTTON_SIZE / 2}px`,
    fontWeight: '700',
    cursor: 'pointer',
    backgroundColor: '#2c6fad',
    color: '#fff',
    border: 'none',
    borderRadius: '8px',
    padding: '16px 32px',
  });
  element.appendChild(button);

  container.appendChild(element);

  // --- State ---
  let destroyed = false;

  // --- Button handler ---
  const handleRetry = () => {
    if (destroyed) return;
    if (onRetry) onRetry();
  };

  // pointerdown fires for touch and mouse; click fires for keyboard-activated
  // buttons. De-duplicate like numberpad.js does.
  let suppressClick = false;

  const onPointerDown = (e) => {
    if (destroyed) return;
    e.preventDefault();
    suppressClick = true;
    handleRetry();
  };

  const onClick = (e) => {
    if (destroyed) return;
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    if (e.detail === 0) {
      handleRetry();
    }
  };

  button.addEventListener('pointerdown', onPointerDown);
  button.addEventListener('click', onClick);

  // --- Keyboard: Enter or Space fires the retry button (issue #58) ---
  // Only fires when the overlay is visible, so that Enter presses while the
  // screen is hidden (e.g. submitting a number-pad answer) do not refill
  // hearts or reset the boss.
  const onKeyDown = (e) => {
    if (destroyed || element.style.display !== 'flex') return;
    if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      handleRetry();
    }
  };
  document.addEventListener('keydown', onKeyDown);

  // --- Public API ---

  /** Show the retry screen overlay. */
  const show = () => {
    if (destroyed) return;
    element.style.display = 'flex';
  };

  /** Hide the retry screen overlay. */
  const hide = () => {
    if (destroyed) return;
    element.style.display = 'none';
  };

  /** Remove the element and clean up listeners. */
  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    button.removeEventListener('pointerdown', onPointerDown);
    button.removeEventListener('click', onClick);
    document.removeEventListener('keydown', onKeyDown);
    element.remove();
  };

  return { element, show, hide, destroy };
}