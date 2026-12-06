// Reward celebration overlay (Milestone 6, issue #44).
//
// A brief DOM overlay shown when the player finishes a villager mini-challenge.
// Displays the reward type and a short celebratory line, then auto-hides after
// a short delay or on click/tap.
//
// Pure DOM module: no Three.js, no audio. No new runtime dependencies.
//
// API:
//   createRewardOverlay({ container })
//     -> { element, show(reward), hide, destroy }

/** Duration in ms before the overlay auto-hides. */
export const REWARD_DISPLAY_MS = 3000;

/** Minimum font size for the reward message (matching answer.js convention). */
export const MIN_MESSAGE_FONT_SIZE = 48;

/**
 * Create the reward celebration overlay.
 *
 * @param {object} options
 * @param {HTMLElement} options.container  element to append the overlay into
 * @returns {{ element: HTMLElement, show: (reward: { type: string, amount: number }) => void, hide: () => void, destroy: () => void }}
 */
export function createRewardOverlay({ container } = {}) {
  if (!container) {
    throw new TypeError('createRewardOverlay: { container } is required');
  }

  let destroyed = false;
  let timerId = null;

  // --- Overlay element ---
  const element = document.createElement('div');
  element.className = 'reward-overlay';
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
    gap: '16px',
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    zIndex: '1000',
    userSelect: 'none',
    cursor: 'pointer',
  });

  // --- Reward message ---
  const message = document.createElement('div');
  message.className = 'reward-message';
  Object.assign(message.style, {
    fontSize: `${MIN_MESSAGE_FONT_SIZE}px`,
    fontWeight: '700',
    color: '#ffd700',
    textAlign: 'center',
    textShadow: '2px 2px 4px rgba(0,0,0,0.8)',
    lineHeight: '1.3',
    whiteSpace: 'pre-line',
  });
  element.appendChild(message);

  container.appendChild(element);

  // --- Helpers ---

  /** Build the celebratory text for a reward type. */
  const rewardText = (reward) => {
    switch (reward.type) {
      case 'coins':
        return `You got ${reward.amount} coins!\nNice work!`;
      case 'heartRefill':
        return 'Hearts refilled!\nGreat job!';
      case 'hintToken':
        return 'Hint token earned!\nWell done!';
      default:
        return 'Reward earned!\nNice work!';
    }
  };

  /** Auto-hide after the configured delay. */
  const scheduleHide = () => {
    if (timerId !== null) {
      clearTimeout(timerId);
    }
    timerId = globalThis.setTimeout(() => {
      timerId = null;
      if (!destroyed) {
        hide();
      }
    }, REWARD_DISPLAY_MS);
  };

  /** Click/tap handler to dismiss the overlay. */
  const handleClick = () => {
    if (destroyed) return;
    hide();
  };

  element.addEventListener('click', handleClick);

  // --- Keyboard: Enter or Space dismisses the overlay (issue #58) ---
  // Only fires when the overlay is visible, so that Enter presses while the
  // overlay is hidden do not preventDefault unrelated keystrokes.
  const onKeyDown = (e) => {
    if (destroyed || element.style.display !== 'flex') return;
    if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      hide();
    }
  };
  document.addEventListener('keydown', onKeyDown);

  // --- Public API ---

  /**
   * Show the reward overlay with the given reward.
   *
   * @param {{ type: string, amount: number }} reward  the reward to display
   */
  const show = (reward) => {
    if (destroyed) return;
    message.textContent = rewardText(reward);
    element.style.display = 'flex';
    scheduleHide();
  };

  /** Hide the reward overlay. */
  const hide = () => {
    if (destroyed) return;
    element.style.display = 'none';
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
  };

  /** Remove the element and clean up listeners. */
  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
    element.removeEventListener('click', handleClick);
    document.removeEventListener('keydown', onKeyDown);
    element.remove();
  };

  return { element, show, hide, destroy };
}