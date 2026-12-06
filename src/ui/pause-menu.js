// Pause menu with reset progress and the parent progress report
// (Milestone 9, issues #53, #54).
//
// A full-screen overlay shown when the player pauses. Contains a "Reset
// progress" button that, when clicked, reveals a parent confirmation
// typed-word check. The reset is NOT performed until the confirmation is
// completed.
//
// The same confirmation guards the "Progress report" button (issue #54): the
// parent screen listing the tables the child gets wrong most is only revealed
// after the typed word is entered, so a child cannot reach it by accident.
//
// API:
//   createPauseMenu({ container, onResetProgress, onShowProgressReport })
//     -> { element, show, hide, destroy }

import { createParentConfirm, CONFIRM_WORD } from './parent-confirm.js';

/**
 * Create the pause menu overlay.
 *
 * @param {object} options
 * @param {HTMLElement} options.container         Element to append the overlay into.
 * @param {() => void} options.onResetProgress    Called when a confirmed reset should happen.
 * @param {() => void} [options.onShowProgressReport]
 *   Called when a confirmed request to show the parent progress report happens.
 * @returns {{ element: HTMLElement, show: () => void, hide: () => void, destroy: () => void }}
 */
export function createPauseMenu({ container, onResetProgress, onShowProgressReport } = {}) {
  if (!container) {
    throw new TypeError('createPauseMenu: { container, onResetProgress } are required');
  }
  if (typeof onResetProgress !== 'function') {
    throw new TypeError('createPauseMenu: onResetProgress must be a function');
  }
  if (onShowProgressReport !== undefined && typeof onShowProgressReport !== 'function') {
    throw new TypeError('createPauseMenu: onShowProgressReport must be a function');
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

  // --- Progress report button (issue #54) ---
  // Same parent confirmation guards this button as the reset.
  const progressBtn = document.createElement('button');
  progressBtn.type = 'button';
  progressBtn.className = 'pause-menu-progress';
  progressBtn.textContent = 'Progress Report';
  progressBtn.style.cssText = [
    'font-size: 20px',
    'padding: 12px 32px',
    'border: 3px solid rgba(255,215,0,0.4)',
    'border-radius: 12px',
    'background: rgba(255, 215, 0, 0.12)',
    'color: #ffd700',
    'cursor: pointer',
    'user-select: none',
  ].join(';');
  overlay.appendChild(progressBtn);

  // --- Confirmation section (hidden initially) ---
  const confirmSection = document.createElement('div');
  confirmSection.className = 'pause-menu-confirm-section';
  confirmSection.style.cssText = 'display: none;';
  overlay.appendChild(confirmSection);

  // --- Show the parent confirmation ---
  // `action` is which confirmed action to run: the reset or the report.
  const showConfirm = (action) => {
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

    // The same word guards both actions; only the wording matches the action,
    // so a parent is never told they are about to reset when they are not.
    const forReport = action === 'progress';

    confirmInstance = createParentConfirm({
      container: confirmSection,
      word: CONFIRM_WORD,
      message: forReport
        ? `Type "${CONFIRM_WORD}" to confirm you are a parent and want to see the progress report.`
        : undefined,
      actionLabel: forReport ? 'Show Progress Report' : undefined,
      onConfirm() {
        if (destroyed) return;
        if (forReport) {
          if (typeof onShowProgressReport === 'function') {
            onShowProgressReport();
          }
        } else {
          onResetProgress();
        }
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
      showConfirm('reset');
    }
  });

  // The report button needs the same parent check before anything happens.
  if (typeof onShowProgressReport === 'function') {
    progressBtn.addEventListener('click', () => {
      if (!destroyed) {
        showConfirm('progress');
      }
    });
  } else {
    progressBtn.remove();
  }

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
    _setResumeHandler: (fn) => {
      onResume = fn;
    },
  };
}
