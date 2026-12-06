// Pause menu with reset progress (Milestone 9, issue #53).
//
// A full-screen overlay shown when the player pauses. Contains a "Reset
// progress" button that, when clicked, reveals a parent confirmation
// typed-word check. The reset is NOT performed until the confirmation is
// completed.
//
// API:
//   createPauseMenu({ container, onResetProgress }) -> { element, show, hide, destroy }

import { createParentConfirm, CONFIRM_WORD } from './parent-confirm.js';

/**
 * Create the pause menu overlay.
 *
 * @param {object} options
 * @param {HTMLElement} options.container         Element to append the overlay into.
 * @param {() => void} options.onResetProgress    Called when a confirmed reset should happen.
 * @returns {{ element: HTMLElement, show: () => void, hide: () => void, destroy: () => void }}
 */
export function createPauseMenu({ container, onResetProgress } = {}) {
  if (!container) {
    throw new TypeError('createPauseMenu: { container, onResetProgress } are required');
  }
  if (typeof onResetProgress !== 'function') {
    throw new TypeError('createPauseMenu: onResetProgress must be a function');
  }

  let destroyed = false;
  let confirmInstance = null;

  // --- Overlay ---
  const overlay = document.createElement('div');
  overlay.className = 'pause-menu-overlay';
  Object.assign(overlay.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '150',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(10, 10, 30, 0.92)',
    gap: '24px',
  });

  // --- Heading ---
  const heading = document.createElement('h2');
  heading.textContent = 'Paused';
  heading.style.cssText = [
    'color: #fff',
    'font-size: 36px',
    'font-weight: 900',
    'margin: 0',
    'user-select: none',
  ].join(';');
  overlay.appendChild(heading);

  // --- Resume button ---
  const resumeBtn = document.createElement('button');
  resumeBtn.type = 'button';
  resumeBtn.className = 'pause-menu-resume';
  resumeBtn.textContent = 'Resume';
  resumeBtn.style.cssText = [
    'font-size: 24px',
    'font-weight: 700',
    'padding: 14px 40px',
    'border: 3px solid rgba(255,255,255,0.3)',
    'border-radius: 12px',
    'background: rgba(80, 200, 120, 0.3)',
    'color: #fff',
    'cursor: pointer',
    'user-select: none',
  ].join(';');

  let onResume = null;
  resumeBtn.addEventListener('click', () => {
    if (!destroyed && onResume) onResume();
  });
  overlay.appendChild(resumeBtn);

  // --- Reset progress button ---
  const resetBtn = document.createElement('button');
  resetBtn.type = 'button';
  resetBtn.className = 'pause-menu-reset';
  resetBtn.textContent = 'Reset Progress';
  resetBtn.style.cssText = [
    'font-size: 20px',
    'padding: 12px 32px',
    'border: 3px solid rgba(255,80,80,0.4)',
    'border-radius: 12px',
    'background: rgba(255, 80, 80, 0.15)',
    'color: #ff8888',
    'cursor: pointer',
    'user-select: none',
  ].join(';');
  overlay.appendChild(resetBtn);

  // --- Confirmation section (hidden initially) ---
  const confirmSection = document.createElement('div');
  confirmSection.className = 'pause-menu-confirm-section';
  confirmSection.style.cssText = 'display: none;';
  overlay.appendChild(confirmSection);

  // --- Show the parent confirmation ---
  const showConfirm = () => {
    if (destroyed) return;
    // Remove any previous confirm instance.
    if (confirmInstance) {
      confirmInstance.destroy();
      confirmInstance = null;
    }
    confirmSection.style.display = 'flex';
    confirmSection.style.flexDirection = 'column';
    confirmSection.style.alignItems = 'center';
    confirmSection.style.gap = '16px';

    confirmInstance = createParentConfirm({
      container: confirmSection,
      word: CONFIRM_WORD,
      onConfirm() {
        if (destroyed) return;
        onResetProgress();
        hide();
      },
    });

    // Wire the cancel button to hide the confirm section.
    if (confirmInstance._setCancelHandler) {
      confirmInstance._setCancelHandler(() => {
        hideConfirm();
      });
    }
  };

  const hideConfirm = () => {
    if (confirmInstance) {
      confirmInstance.destroy();
      confirmInstance = null;
    }
    confirmSection.style.display = 'none';
  };

  resetBtn.addEventListener('click', () => {
    if (!destroyed) {
      showConfirm();
    }
  });

  // --- Append overlay ---
  container.appendChild(overlay);

  // --- Show / hide ---
  const show = () => {
    if (!destroyed) {
      overlay.style.display = 'flex';
    }
  };

  const hide = () => {
    if (!destroyed) {
      overlay.style.display = 'none';
      hideConfirm();
    }
  };

  // --- Destroy ---
  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    if (confirmInstance) {
      confirmInstance.destroy();
      confirmInstance = null;
    }
    overlay.remove();
  };

  return {
    element: overlay,
    show,
    hide,
    destroy,
    /** Internal: set the resume handler (used by tests and wire.js). */
    _setResumeHandler: (fn) => { onResume = fn; },
  };
}