// Calculator-style number pad (Milestone 4, issue #36).
//
// A pure-DOM module: no Three.js, no audio. The pad manages its own entry
// string (digits typed so far) and calls back into the game when a button is
// pressed or a physical key is hit.
//
// API:
//   createNumberPad({ container, onDigit, onBackspace, onClear, onSubmit, onChange })
//     -> { element, destroy }
//
// Callbacks:
//   onDigit(digit: 0–9)  — a digit was pressed (button or physical key)
//   onBackspace()        — Backspace was pressed (button or physical key)
//   onClear()            — Clear was pressed (button or physical key)
//   onSubmit(value)      — Enter was pressed with a non-empty entry; value is
//                          the current entry parsed as a number. Does nothing
//                          when the entry is empty.
//   onChange(entry)      — the entry string changed (digit, Backspace, Clear or
//                          submit); entry is '' after a submit.
//
// Physical keyboard: Digit0–Digit9, Numpad0–Numpad9, Backspace, Enter.
// The pad listens on `document` for keyboard events (same pattern as start.js).
//
// No new runtime dependencies.

/** Minimum button size in px (issue #36: at least 64px). */
export const MIN_BUTTON_SIZE = 64;

/** Minimum label font size in px for readability. */
export const MIN_LABEL_FONT_SIZE = 24;

/**
 * Create the number pad.
 *
 * @param {object} options
 * @param {HTMLElement} options.container  Element to append the pad into.
 * @param {(digit: number) => void} [options.onDigit]
 *   Called with the digit (0–9) when a digit button is pressed or a physical
 *   digit key is hit.
 * @param {() => void} [options.onBackspace]
 *   Called when Backspace button is pressed or physical Backspace key is hit.
 * @param {() => void} [options.onClear]
 *   Called when Clear button is pressed or physical Clear/Delete key is hit.
 * @param {(value: number) => void} [options.onSubmit]
 *   Called with the current entry as a number when Enter is pressed and the
 *   entry is non-empty. Does nothing when the entry is empty.
 * @param {(entry: string) => void} [options.onChange]
 *   Called with the digits typed so far after every change.
 * @returns {{ element: HTMLElement, destroy: () => void }}
 */
export function createNumberPad({
  container,
  onDigit,
  onBackspace,
  onClear,
  onSubmit,
  onChange,
} = {}) {
  if (!container) {
    throw new TypeError('createNumberPad: { container } is required');
  }

  // --- Internal state ---
  let entry = ''; // digits typed so far, e.g. "42"
  let destroyed = false;

  // --- DOM ---
  const element = document.createElement('div');
  element.className = 'number-pad';
  // Docked over the bottom-right of the game so it is on screen while a
  // question is showing (issue #93: a static block sat below the canvas).
  Object.assign(element.style, {
    position: 'absolute',
    right: '16px',
    bottom: '16px',
    zIndex: '10',
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '8px',
    padding: '16px',
    borderRadius: '16px',
    background: 'rgba(20, 20, 40, 0.85)',
    userSelect: 'none',
  });

  // --- Button creation helper ---
  /**
   * Create a button and wire it up.
   *
   * @param {string} label  The button text.
   * @param {() => void} handler  Called on press.
   * @param {object} [styleOverrides]  Additional styles.
   * @returns {HTMLButtonElement}
   */
  const makeButton = (label, handler, styleOverrides = {}) => {
    const btn = document.createElement('button');
    btn.className = 'number-pad-btn';
    btn.type = 'button';
    btn.textContent = label;
    Object.assign(btn.style, {
      minWidth: `${MIN_BUTTON_SIZE}px`,
      minHeight: `${MIN_BUTTON_SIZE}px`,
      fontSize: `${MIN_LABEL_FONT_SIZE}px`,
      fontWeight: '700',
      cursor: 'pointer',
      ...styleOverrides,
    });

    // pointerdown fires for touch and mouse; click fires for keyboard-activated
    // buttons (Enter/Space on a focused button) where detail === 0. A single
    // tap fires both pointerdown and click, so we de-duplicate: pointerdown
    // handles touch/mouse, click only handles keyboard activation (detail 0).
    let suppressClick = false;

    const onPointerDown = (e) => {
      if (destroyed) return;
      e.preventDefault();
      suppressClick = true;
      handler();
    };

    const onClick = (e) => {
      if (destroyed) return;
      // Only handle keyboard-activated clicks (detail === 0); suppress the
      // click that follows a pointerdown on touch/mouse.
      if (suppressClick) {
        suppressClick = false;
        return;
      }
      if (e.detail === 0) {
        handler();
      }
    };

    btn.addEventListener('pointerdown', onPointerDown);
    btn.addEventListener('click', onClick);

    return btn;
  };

  // --- Action handlers ---
  const notifyChange = () => {
    if (onChange) onChange(entry);
  };

  const handleDigit = (digit) => {
    if (destroyed) return;
    entry += String(digit);
    notifyChange();
    if (onDigit) onDigit(digit);
  };

  const handleBackspace = () => {
    if (destroyed) return;
    entry = entry.slice(0, -1);
    notifyChange();
    if (onBackspace) onBackspace();
  };

  const handleClear = () => {
    if (destroyed) return;
    entry = '';
    notifyChange();
    if (onClear) onClear();
  };

  const handleSubmit = () => {
    if (destroyed) return;
    if (entry === '') return; // empty entry cannot be submitted
    const value = parseInt(entry, 10);
    entry = ''; // clear after submit
    notifyChange();
    if (onSubmit) onSubmit(value);
  };

  // --- Build the grid ---
  // Row 1: 7 8 9
  // Row 2: 4 5 6
  // Row 3: 1 2 3
  // Row 4: C 0 ⌫
  // Row 5: Enter (spans all 3 columns)

  const digitOrder = [7, 8, 9, 4, 5, 6, 1, 2, 3];
  for (const digit of digitOrder) {
    const btn = makeButton(String(digit), () => handleDigit(digit));
    element.appendChild(btn);
  }

  // Clear button
  const clearBtn = makeButton('C', handleClear);
  element.appendChild(clearBtn);

  // 0 button
  const zeroBtn = makeButton('0', () => handleDigit(0));
  element.appendChild(zeroBtn);

  // Backspace button
  const backspaceBtn = makeButton('⌫', handleBackspace);
  element.appendChild(backspaceBtn);

  // Enter button (spans all 3 columns)
  const enterBtn = makeButton('Enter', handleSubmit, {
    gridColumn: 'span 3',
    background: '#2c6fad',
    color: '#fff',
  });
  element.appendChild(enterBtn);

  // --- Append to container ---
  container.appendChild(element);

  // --- Keyboard listeners ---
  const onKeyDown = (e) => {
    if (destroyed) return;

    // Digit keys: Digit0–Digit9
    if (e.code >= 'Digit0' && e.code <= 'Digit9') {
      const digit = parseInt(e.code.slice(5), 10);
      e.preventDefault();
      handleDigit(digit);
      return;
    }

    // Numpad keys: Numpad0–Numpad9
    if (e.code >= 'Numpad0' && e.code <= 'Numpad9') {
      const digit = parseInt(e.code.slice(6), 10);
      e.preventDefault();
      handleDigit(digit);
      return;
    }

    // Backspace
    if (e.code === 'Backspace') {
      e.preventDefault();
      handleBackspace();
      return;
    }

    // Clear: Delete or KeyC
    if (e.code === 'Delete' || e.code === 'KeyC') {
      e.preventDefault();
      handleClear();
      return;
    }

    // Enter
    if (e.code === 'Enter') {
      e.preventDefault();
      handleSubmit();
      return;
    }
  };

  document.addEventListener('keydown', onKeyDown);

  // --- Destroy ---
  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    document.removeEventListener('keydown', onKeyDown);
    element.remove();
  };

  return { element, destroy };
}