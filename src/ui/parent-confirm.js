// Parent confirmation overlay (Milestone 9, issues #53, #54).
//
// A typed-word check that prevents a child from accidentally taking a
// destructive or grown-up-only action. The user must type a specific word
// (e.g. "RESET") into a text input before the submit button becomes enabled.
// This is harder to trigger accidentally than a simple yes/no button.
//
// The same check guards both the reset (issue #53) and the parent progress
// report (issue #54); `message` and `actionLabel` let the wording match the
// action while the word stays the same.
//
// API:
//   createParentConfirm({ container, word, onConfirm }) -> { element, destroy }

/**
 * The word the user must type to confirm the action.
 * Exported so tests can reference it.
 */
export const CONFIRM_WORD = 'RESET';

/**
 * Create a parent confirmation overlay.
 *
 * @param {object} options
 * @param {HTMLElement} options.container  Element to append the overlay into.
 * @param {string} [options.word]          The word to type (defaults to CONFIRM_WORD).
 * @param {string} [options.message]       Instruction shown above the input;
 *   defaults to the reset-progress wording.
 * @param {string} [options.actionLabel]   Label on the submit button; defaults
 *   to "Reset Progress".
 * @param {() => void} options.onConfirm   Called when the word is typed and submitted.
 * @returns {{ element: HTMLElement, destroy: () => void }}
 */
export function createParentConfirm({
  container,
  word = CONFIRM_WORD,
  message,
  actionLabel,
  onConfirm,
} = {}) {
  if (!container) {
    throw new TypeError('createParentConfirm: { container, onConfirm } are required');
  }
  if (typeof onConfirm !== 'function') {
    throw new TypeError('createParentConfirm: onConfirm must be a function');
  }

  let destroyed = false;

  // --- Overlay ---
  const overlay = document.createElement('div');
  overlay.className = 'parent-confirm-overlay';
  Object.assign(overlay.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '200',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(10, 10, 30, 0.95)',
    gap: '24px',
  });

  // --- Heading ---
  const heading = document.createElement('h2');
  heading.textContent = 'Parent Confirmation';
  heading.style.cssText = [
    'color: #fff',
    'font-size: 32px',
    'font-weight: 700',
    'margin: 0',
    'user-select: none',
  ].join(';');
  overlay.appendChild(heading);

  // --- Instruction ---
  const instruction = document.createElement('p');
  instruction.textContent =
    message ?? `Type "${word}" to confirm you are a parent and want to reset progress.`;
  instruction.style.cssText = [
    'color: #ccc',
    'font-size: 20px',
    'margin: 0',
    'text-align: center',
    'max-width: 400px',
    'user-select: none',
  ].join(';');
  overlay.appendChild(instruction);

  // --- Input ---
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'parent-confirm-input';
  input.setAttribute('aria-label', `Type ${word} to confirm`);
  input.setAttribute('autocomplete', 'off');
  input.style.cssText = [
    'font-size: 24px',
    'padding: 12px 16px',
    'border: 3px solid rgba(255,255,255,0.3)',
    'border-radius: 8px',
    'background: rgba(255,255,255,0.1)',
    'color: #fff',
    'text-align: center',
    'width: 200px',
    'outline: none',
  ].join(';');
  overlay.appendChild(input);

  // --- Submit button ---
  const submitBtn = document.createElement('button');
  submitBtn.type = 'button';
  submitBtn.className = 'parent-confirm-submit';
  submitBtn.textContent = actionLabel ?? 'Reset Progress';
  submitBtn.disabled = true;
  submitBtn.style.cssText = [
    'font-size: 24px',
    'font-weight: 700',
    'padding: 14px 32px',
    'border: 3px solid rgba(255,255,255,0.3)',
    'border-radius: 12px',
    'background: rgba(255, 80, 80, 0.3)',
    'color: #fff',
    'cursor: pointer',
    'transition: background 0.15s, border-color 0.15s',
    'user-select: none',
  ].join(';');
  overlay.appendChild(submitBtn);

  // --- Cancel button ---
  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'parent-confirm-cancel';
  cancelBtn.textContent = 'Cancel';
  cancelBtn.style.cssText = [
    'font-size: 18px',
    'padding: 10px 24px',
    'border: 2px solid rgba(255,255,255,0.2)',
    'border-radius: 8px',
    'background: transparent',
    'color: #aaa',
    'cursor: pointer',
    'user-select: none',
  ].join(';');
  overlay.appendChild(cancelBtn);

  // --- Cancel handler ---
  let onCancel = null;

  const setCancelHandler = (fn) => {
    onCancel = fn;
  };

  cancelBtn.addEventListener('click', () => {
    if (!destroyed && onCancel) {
      onCancel();
    }
  });

  // --- Input validation ---
  const updateSubmitState = () => {
    if (destroyed) return;
    const typed = input.value.trim().toUpperCase();
    const expected = word.toUpperCase();
    submitBtn.disabled = typed !== expected;
  };

  input.addEventListener('input', updateSubmitState);

  // --- Submit handler ---
  const handleSubmit = () => {
    if (destroyed) return;
    const typed = input.value.trim().toUpperCase();
    const expected = word.toUpperCase();
    if (typed === expected) {
      onConfirm();
    }
  };

  submitBtn.addEventListener('click', handleSubmit);

  // Allow Enter key to submit when the word matches.
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !submitBtn.disabled) {
      e.preventDefault();
      handleSubmit();
    }
  });

  // --- Focus the input on mount ---
  // Use a microtask so the element is in the DOM first.
  Promise.resolve().then(() => {
    if (!destroyed) {
      input.focus();
    }
  });

  // --- Append overlay ---
  container.appendChild(overlay);

  // --- Destroy ---
  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    overlay.remove();
  };

  return {
    element: overlay,
    destroy,
    /** Internal: set the cancel handler (used by pause-menu). */
    _setCancelHandler: setCancelHandler,
  };
}
