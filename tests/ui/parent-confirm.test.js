// Tests for the parent confirmation UI (Milestone 9, issues #53, #54).
//
// These prove:
//   - The submit button is disabled when the input is empty
//   - The submit button is disabled when the input does not match the expected word
//   - The submit button is enabled when the input matches (case-insensitive)
//   - onConfirm is NOT called when the word does not match
//   - onConfirm IS called when the word matches and is submitted
//   - The wording can match the action without changing the word (issue #54)
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createParentConfirm, CONFIRM_WORD } from '../../src/ui/parent-confirm.js';

describe('parent-confirm (M9)', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  // Cleanup is handled by the test environment (jsdom).

  it('throws when container is missing', () => {
    expect(() => createParentConfirm({ onConfirm: () => {} })).toThrow(TypeError);
  });

  it('throws when onConfirm is not a function', () => {
    expect(() => createParentConfirm({ container })).toThrow(TypeError);
  });

  it('renders the overlay with heading and instruction', () => {
    const { element } = createParentConfirm({
      container,
      onConfirm: () => {},
    });

    expect(element.className).toBe('parent-confirm-overlay');
    const heading = element.querySelector('h2');
    expect(heading).not.toBeNull();
    expect(heading.textContent).toBe('Parent Confirmation');
  });

  it('has a text input and a submit button', () => {
    const { element } = createParentConfirm({
      container,
      onConfirm: () => {},
    });

    const input = element.querySelector('input');
    const submitBtn = element.querySelector('button.parent-confirm-submit');
    expect(input).not.toBeNull();
    expect(submitBtn).not.toBeNull();
  });

  it('submit button is disabled when input is empty', () => {
    const { element } = createParentConfirm({
      container,
      onConfirm: () => {},
    });

    const submitBtn = element.querySelector('button.parent-confirm-submit');
    expect(submitBtn.disabled).toBe(true);
  });

  it('submit button is disabled when input does not match the word', () => {
    const { element } = createParentConfirm({
      container,
      onConfirm: () => {},
    });

    const input = element.querySelector('input');
    const submitBtn = element.querySelector('button.parent-confirm-submit');

    input.value = 'wrong';
    input.dispatchEvent(new Event('input', { bubbles: true }));

    expect(submitBtn.disabled).toBe(true);
  });

  it('submit button is enabled when input matches the word (exact case)', () => {
    const { element } = createParentConfirm({
      container,
      onConfirm: () => {},
    });

    const input = element.querySelector('input');
    const submitBtn = element.querySelector('button.parent-confirm-submit');

    input.value = CONFIRM_WORD;
    input.dispatchEvent(new Event('input', { bubbles: true }));

    expect(submitBtn.disabled).toBe(false);
  });

  it('submit button is enabled when input matches the word (lowercase)', () => {
    const { element } = createParentConfirm({
      container,
      onConfirm: () => {},
    });

    const input = element.querySelector('input');
    const submitBtn = element.querySelector('button.parent-confirm-submit');

    input.value = CONFIRM_WORD.toLowerCase();
    input.dispatchEvent(new Event('input', { bubbles: true }));

    expect(submitBtn.disabled).toBe(false);
  });

  it('submit button is enabled when input matches with surrounding whitespace', () => {
    const { element } = createParentConfirm({
      container,
      onConfirm: () => {},
    });

    const input = element.querySelector('input');
    const submitBtn = element.querySelector('button.parent-confirm-submit');

    input.value = `  ${CONFIRM_WORD}  `;
    input.dispatchEvent(new Event('input', { bubbles: true }));

    expect(submitBtn.disabled).toBe(false);
  });

  it('onConfirm is NOT called when clicking submit with wrong word', () => {
    const onConfirm = vi.fn();
    const { element } = createParentConfirm({
      container,
      onConfirm,
    });

    const input = element.querySelector('input');
    const submitBtn = element.querySelector('button.parent-confirm-submit');

    input.value = 'wrong';
    input.dispatchEvent(new Event('input', { bubbles: true }));

    submitBtn.click();

    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('onConfirm IS called when clicking submit with correct word', () => {
    const onConfirm = vi.fn();
    const { element } = createParentConfirm({
      container,
      onConfirm,
    });

    const input = element.querySelector('input');
    const submitBtn = element.querySelector('button.parent-confirm-submit');

    input.value = CONFIRM_WORD;
    input.dispatchEvent(new Event('input', { bubbles: true }));

    submitBtn.click();

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('onConfirm is NOT called when pressing Enter with wrong word', () => {
    const onConfirm = vi.fn();
    const { element } = createParentConfirm({
      container,
      onConfirm,
    });

    const input = element.querySelector('input');

    input.value = 'wrong';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));

    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('onConfirm IS called when pressing Enter with correct word', () => {
    const onConfirm = vi.fn();
    const { element } = createParentConfirm({
      container,
      onConfirm,
    });

    const input = element.querySelector('input');

    input.value = CONFIRM_WORD;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('destroy() removes the overlay from the DOM', () => {
    const { element, destroy } = createParentConfirm({
      container,
      onConfirm: () => {},
    });

    expect(container.contains(element)).toBe(true);
    destroy();
    expect(container.contains(element)).toBe(false);
  });

  it('uses a custom word when provided', () => {
    const onConfirm = vi.fn();
    const { element } = createParentConfirm({
      container,
      word: 'DELETE',
      onConfirm,
    });

    const input = element.querySelector('input');
    const submitBtn = element.querySelector('button.parent-confirm-submit');

    // Wrong word should not enable.
    input.value = 'RESET';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(submitBtn.disabled).toBe(true);

    // Correct custom word should enable.
    input.value = 'DELETE';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(submitBtn.disabled).toBe(false);

    submitBtn.click();
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  // -------------------------------------------------------------------------
  // Wording can match the action (issue #54): the same check guards the reset
  // and the parent progress report, but the text should not promise a reset.
  // -------------------------------------------------------------------------

  describe('custom wording', () => {
    it('defaults to the reset-progress wording', () => {
      const { element } = createParentConfirm({
        container,
        onConfirm: () => {},
      });

      expect(element.querySelector('p').textContent).toMatch(/reset progress/);
      expect(element.querySelector('button.parent-confirm-submit').textContent).toBe(
        'Reset Progress',
      );
    });

    it('shows a custom message and action label', () => {
      const { element } = createParentConfirm({
        container,
        word: CONFIRM_WORD,
        message: `Type "${CONFIRM_WORD}" to see the progress report.`,
        actionLabel: 'Show Progress Report',
        onConfirm: () => {},
      });

      expect(element.querySelector('p').textContent).toBe(
        `Type "${CONFIRM_WORD}" to see the progress report.`,
      );
      expect(element.querySelector('button.parent-confirm-submit').textContent).toBe(
        'Show Progress Report',
      );
    });

    it('still checks the same word regardless of the wording', () => {
      const onConfirm = vi.fn();
      const { element } = createParentConfirm({
        container,
        message: 'Type RESET to see the progress report.',
        actionLabel: 'Show Progress Report',
        onConfirm,
      });

      const input = element.querySelector('input');
      const submitBtn = element.querySelector('button.parent-confirm-submit');

      // The word is still the gate, whatever the button says.
      input.value = 'Show Progress Report';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      expect(submitBtn.disabled).toBe(true);

      input.value = CONFIRM_WORD;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      expect(submitBtn.disabled).toBe(false);

      submitBtn.click();
      expect(onConfirm).toHaveBeenCalledTimes(1);
    });
  });
});
