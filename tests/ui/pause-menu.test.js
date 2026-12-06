// Tests for the pause menu (Milestone 9, issue #53).
//
// These prove:
//   - "Reset progress" button is present
//   - Clicking "Reset progress" shows the parent confirmation UI
//   - onResetProgress is NOT called without completing the confirmation
//   - onResetProgress IS called after a confirmed reset
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createPauseMenu } from '../../src/ui/pause-menu.js';
import { CONFIRM_WORD } from '../../src/ui/parent-confirm.js';

describe('pause-menu (M9)', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  it('throws when container is missing', () => {
    expect(() => createPauseMenu({ onResetProgress: () => {} })).toThrow(TypeError);
  });

  it('throws when onResetProgress is not a function', () => {
    expect(() => createPauseMenu({ container })).toThrow(TypeError);
  });

  it('renders the overlay with a "Paused" heading', () => {
    const { element } = createPauseMenu({
      container,
      onResetProgress: () => {},
    });

    expect(element.className).toBe('pause-menu-overlay');
    const heading = element.querySelector('h2');
    expect(heading).not.toBeNull();
    expect(heading.textContent).toBe('Paused');
  });

  it('has a Resume button and a Reset Progress button', () => {
    const { element } = createPauseMenu({
      container,
      onResetProgress: () => {},
    });

    const resumeBtn = element.querySelector('button.pause-menu-resume');
    const resetBtn = element.querySelector('button.pause-menu-reset');
    expect(resumeBtn).not.toBeNull();
    expect(resumeBtn.textContent).toBe('Resume');
    expect(resetBtn).not.toBeNull();
    expect(resetBtn.textContent).toBe('Reset Progress');
  });

  it('clicking "Reset Progress" shows the parent confirmation UI', () => {
    const { element } = createPauseMenu({
      container,
      onResetProgress: () => {},
    });

    const resetBtn = element.querySelector('button.pause-menu-reset');
    resetBtn.click();

    const confirmSection = element.querySelector('.pause-menu-confirm-section');
    expect(confirmSection).not.toBeNull();
    expect(confirmSection.style.display).toBe('flex');

    // The confirmation overlay should be inside the section.
    const confirmOverlay = confirmSection.querySelector('.parent-confirm-overlay');
    expect(confirmOverlay).not.toBeNull();
  });

  it('onResetProgress is NOT called without completing the confirmation', () => {
    const onResetProgress = vi.fn();
    const { element } = createPauseMenu({
      container,
      onResetProgress,
    });

    const resetBtn = element.querySelector('button.pause-menu-reset');
    resetBtn.click();

    // The confirm section is shown but the word has not been typed.
    const confirmSection = element.querySelector('.pause-menu-confirm-section');
    const submitBtn = confirmSection.querySelector('button.parent-confirm-submit');

    // Submit button should be disabled.
    expect(submitBtn.disabled).toBe(true);

    // Try clicking submit anyway.
    submitBtn.click();

    expect(onResetProgress).not.toHaveBeenCalled();
  });

  it('onResetProgress is NOT called when typing the wrong word', () => {
    const onResetProgress = vi.fn();
    const { element } = createPauseMenu({
      container,
      onResetProgress,
    });

    const resetBtn = element.querySelector('button.pause-menu-reset');
    resetBtn.click();

    const confirmSection = element.querySelector('.pause-menu-confirm-section');
    const input = confirmSection.querySelector('input');
    const submitBtn = confirmSection.querySelector('button.parent-confirm-submit');

    input.value = 'wrong';
    input.dispatchEvent(new Event('input', { bubbles: true }));

    // Submit button should still be disabled.
    expect(submitBtn.disabled).toBe(true);

    submitBtn.click();
    expect(onResetProgress).not.toHaveBeenCalled();
  });

  it('onResetProgress IS called after a confirmed reset', () => {
    const onResetProgress = vi.fn();
    const { element } = createPauseMenu({
      container,
      onResetProgress,
    });

    const resetBtn = element.querySelector('button.pause-menu-reset');
    resetBtn.click();

    const confirmSection = element.querySelector('.pause-menu-confirm-section');
    const input = confirmSection.querySelector('input');
    const submitBtn = confirmSection.querySelector('button.parent-confirm-submit');

    input.value = CONFIRM_WORD;
    input.dispatchEvent(new Event('input', { bubbles: true }));

    expect(submitBtn.disabled).toBe(false);

    submitBtn.click();

    expect(onResetProgress).toHaveBeenCalledTimes(1);
  });

  it('onResetProgress IS called when pressing Enter with correct word', () => {
    const onResetProgress = vi.fn();
    const { element } = createPauseMenu({
      container,
      onResetProgress,
    });

    const resetBtn = element.querySelector('button.pause-menu-reset');
    resetBtn.click();

    const confirmSection = element.querySelector('.pause-menu-confirm-section');
    const input = confirmSection.querySelector('input');

    input.value = CONFIRM_WORD;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));

    expect(onResetProgress).toHaveBeenCalledTimes(1);
  });

  it('cancel button hides the confirmation section', () => {
    const { element } = createPauseMenu({
      container,
      onResetProgress: () => {},
    });

    const resetBtn = element.querySelector('button.pause-menu-reset');
    resetBtn.click();

    const confirmSection = element.querySelector('.pause-menu-confirm-section');
    const cancelBtn = confirmSection.querySelector('button.parent-confirm-cancel');

    expect(confirmSection.style.display).toBe('flex');

    cancelBtn.click();

    expect(confirmSection.style.display).toBe('none');
  });

  it('hide() removes the overlay display', () => {
    const { element, hide } = createPauseMenu({
      container,
      onResetProgress: () => {},
    });

    expect(element.style.display).not.toBe('none');
    hide();
    expect(element.style.display).toBe('none');
  });

  it('show() restores the overlay display', () => {
    const { element, show, hide } = createPauseMenu({
      container,
      onResetProgress: () => {},
    });

    hide();
    expect(element.style.display).toBe('none');
    show();
    expect(element.style.display).toBe('flex');
  });

  it('destroy() removes the overlay from the DOM', () => {
    const { element, destroy } = createPauseMenu({
      container,
      onResetProgress: () => {},
    });

    expect(container.contains(element)).toBe(true);
    destroy();
    expect(container.contains(element)).toBe(false);
  });
});