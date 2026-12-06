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

  // -------------------------------------------------------------------------
  // The parent progress report sits behind the same parent check (issue #54).
  // -------------------------------------------------------------------------

  describe('progress report behind the parent check (issue #54)', () => {
    it('has no Progress Report button when no callback is given', () => {
      const { element } = createPauseMenu({
        container,
        onResetProgress: () => {},
      });

      expect(element.querySelector('button.pause-menu-progress')).toBeNull();
    });

    it('throws when onShowProgressReport is not a function', () => {
      expect(() =>
        createPauseMenu({
          container,
          onResetProgress: () => {},
          onShowProgressReport: 'nope',
        }),
      ).toThrow(TypeError);
    });

    it('clicking Progress Report does NOT reveal the report on its own', () => {
      const onShowProgressReport = vi.fn();
      const { element } = createPauseMenu({
        container,
        onResetProgress: () => {},
        onShowProgressReport,
      });

      const progressBtn = element.querySelector('button.pause-menu-progress');
      expect(progressBtn).not.toBeNull();

      progressBtn.click();

      // The child must not get the report just by pressing the button: the
      // parent check has to be completed first.
      expect(onShowProgressReport).not.toHaveBeenCalled();

      // Instead the same typed-word confirmation appears.
      const confirmSection = element.querySelector('.pause-menu-confirm-section');
      expect(confirmSection.style.display).toBe('flex');
      expect(confirmSection.querySelector('button.parent-confirm-submit').disabled).toBe(true);
    });

    it('reveals the report only after the typed word is confirmed', () => {
      const onShowProgressReport = vi.fn();
      const { element } = createPauseMenu({
        container,
        onResetProgress: () => {},
        onShowProgressReport,
      });

      element.querySelector('button.pause-menu-progress').click();

      const confirmSection = element.querySelector('.pause-menu-confirm-section');
      const input = confirmSection.querySelector('input');
      const submitBtn = confirmSection.querySelector('button.parent-confirm-submit');

      // Type the wrong word: still locked.
      input.value = 'nope';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      expect(submitBtn.disabled).toBe(true);
      submitBtn.click();
      expect(onShowProgressReport).not.toHaveBeenCalled();

      // Type the confirmation word: now the report is revealed.
      input.value = CONFIRM_WORD;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      expect(submitBtn.disabled).toBe(false);
      submitBtn.click();

      expect(onShowProgressReport).toHaveBeenCalledTimes(1);
    });

    it('a confirmed Progress Report does not reset the save', () => {
      const onResetProgress = vi.fn();
      const onShowProgressReport = vi.fn();
      const { element } = createPauseMenu({
        container,
        onResetProgress,
        onShowProgressReport,
      });

      element.querySelector('button.pause-menu-progress').click();

      const confirmSection = element.querySelector('.pause-menu-confirm-section');
      const input = confirmSection.querySelector('input');
      input.value = CONFIRM_WORD;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      confirmSection.querySelector('button.parent-confirm-submit').click();

      // The report was revealed, and the reset was NOT performed.
      expect(onShowProgressReport).toHaveBeenCalledTimes(1);
      expect(onResetProgress).not.toHaveBeenCalled();
    });

    it('a confirmed Reset does not reveal the report', () => {
      const onShowProgressReport = vi.fn();
      const { element } = createPauseMenu({
        container,
        onResetProgress: () => {},
        onShowProgressReport,
      });

      element.querySelector('button.pause-menu-reset').click();

      const confirmSection = element.querySelector('.pause-menu-confirm-section');
      const input = confirmSection.querySelector('input');
      input.value = CONFIRM_WORD;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      confirmSection.querySelector('button.parent-confirm-submit').click();

      expect(onShowProgressReport).not.toHaveBeenCalled();
    });

    it('the confirmation wording matches the action, not just the reset', () => {
      const { element } = createPauseMenu({
        container,
        onResetProgress: () => {},
        onShowProgressReport: () => {},
      });

      const confirmSection = element.querySelector('.pause-menu-confirm-section');

      // Reset: the wording promises a reset.
      element.querySelector('button.pause-menu-reset').click();
      expect(confirmSection.querySelector('p').textContent).toMatch(/reset progress/i);
      expect(confirmSection.querySelector('button.parent-confirm-submit').textContent).toBe(
        'Reset Progress',
      );

      // Report: the wording promises the report, so a parent is never misled.
      element.querySelector('button.pause-menu-progress').click();
      expect(confirmSection.querySelector('p').textContent).toMatch(/progress report/i);
      expect(confirmSection.querySelector('p').textContent).not.toMatch(/reset progress/i);
      expect(confirmSection.querySelector('button.parent-confirm-submit').textContent).toBe(
        'Show Progress Report',
      );
    });

    it('both buttons ask for the same confirmation word', () => {
      const { element } = createPauseMenu({
        container,
        onResetProgress: () => {},
        onShowProgressReport: () => {},
      });

      const confirmSection = element.querySelector('.pause-menu-confirm-section');

      element.querySelector('button.pause-menu-progress').click();
      const reportInput = confirmSection.querySelector('input');
      expect(reportInput.getAttribute('aria-label')).toMatch(/RESET/);
      reportInput.value = 'RESET';
      reportInput.dispatchEvent(new Event('input', { bubbles: true }));
      expect(confirmSection.querySelector('button.parent-confirm-submit').disabled).toBe(false);
    });
  });

  // -------------------------------------------------------------------------
  // Audio controls: mute toggle and volume slider (M10, issue #55)
  // -------------------------------------------------------------------------

  describe('audio controls (M10, issue #55)', () => {
    /** Build a mock audio manager. */
    function makeAudioManager() {
      let muted = false;
      let volume = 0.8;
      return {
        setMuted: vi.fn((m) => { muted = m; }),
        isMuted: () => muted,
        setVolume: vi.fn((v) => { volume = v; }),
        getVolume: () => volume,
      };
    }

    it('has no mute/volume controls when audioManager is not provided', () => {
      const { element } = createPauseMenu({
        container,
        onResetProgress: () => {},
      });

      expect(element.querySelector('.pause-menu-mute-btn')).toBeNull();
      expect(element.querySelector('.pause-menu-volume-slider')).toBeNull();
    });

    it('has mute and volume controls when audioManager is provided', () => {
      const audioManager = makeAudioManager();
      const { element } = createPauseMenu({
        container,
        onResetProgress: () => {},
        audioManager,
      });

      const muteBtn = element.querySelector('button.pause-menu-mute-btn');
      const slider = element.querySelector('input.pause-menu-volume-slider');
      expect(muteBtn).not.toBeNull();
      expect(slider).not.toBeNull();
    });

    it('mute button shows "Mute" when not muted', () => {
      const audioManager = makeAudioManager();
      const { element } = createPauseMenu({
        container,
        onResetProgress: () => {},
        audioManager,
      });

      const muteBtn = element.querySelector('button.pause-menu-mute-btn');
      expect(muteBtn.textContent).toBe('Mute');
    });

    it('toggling mute calls audioManager.setMuted(true)', () => {
      const audioManager = makeAudioManager();
      const { element } = createPauseMenu({
        container,
        onResetProgress: () => {},
        audioManager,
      });

      const muteBtn = element.querySelector('button.pause-menu-mute-btn');
      muteBtn.click();

      expect(audioManager.setMuted).toHaveBeenCalledWith(true);
    });

    it('toggling mute again calls audioManager.setMuted(false)', () => {
      let muted = false;
      const audioManager = {
        setMuted: vi.fn((m) => { muted = m; }),
        isMuted: () => muted,
        setVolume: vi.fn(),
        getVolume: () => 1,
      };
      const { element } = createPauseMenu({
        container,
        onResetProgress: () => {},
        audioManager,
      });

      const muteBtn = element.querySelector('button.pause-menu-mute-btn');
      muteBtn.click(); // mute
      expect(audioManager.setMuted).toHaveBeenCalledWith(true);

      // After the first click, isMuted() returns true (the mock updates muted).
      muteBtn.click(); // unmute
      expect(audioManager.setMuted).toHaveBeenCalledWith(false);
    });

    it('mute button label updates after toggling', () => {
      let muted = false;
      const audioManager = {
        setMuted: vi.fn((m) => { muted = m; }),
        isMuted: () => muted,
        setVolume: vi.fn(),
        getVolume: () => 1,
      };
      const { element } = createPauseMenu({
        container,
        onResetProgress: () => {},
        audioManager,
      });

      const muteBtn = element.querySelector('button.pause-menu-mute-btn');
      expect(muteBtn.textContent).toBe('Mute');

      muteBtn.click();
      expect(muteBtn.textContent).toBe('Unmute');

      muteBtn.click();
      expect(muteBtn.textContent).toBe('Mute');
    });

    it('volume slider reflects the initial volume', () => {
      const audioManager = makeAudioManager(); // volume = 0.8
      const { element } = createPauseMenu({
        container,
        onResetProgress: () => {},
        audioManager,
      });

      const slider = element.querySelector('input.pause-menu-volume-slider');
      expect(slider.value).toBe('80');
    });

    it('changing the volume slider calls audioManager.setVolume', () => {
      const audioManager = makeAudioManager();
      const { element } = createPauseMenu({
        container,
        onResetProgress: () => {},
        audioManager,
      });

      const slider = element.querySelector('input.pause-menu-volume-slider');
      slider.value = '50';
      slider.dispatchEvent(new Event('input', { bubbles: true }));

      expect(audioManager.setVolume).toHaveBeenCalledWith(0.5);
    });

    it('mute button has aria-pressed attribute', () => {
      const audioManager = makeAudioManager();
      const { element } = createPauseMenu({
        container,
        onResetProgress: () => {},
        audioManager,
      });

      const muteBtn = element.querySelector('button.pause-menu-mute-btn');
      expect(muteBtn.getAttribute('aria-pressed')).toBe('false');
    });

    it('destroy() cleans up mute button listener', () => {
      const audioManager = makeAudioManager();
      const { element, destroy } = createPauseMenu({
        container,
        onResetProgress: () => {},
        audioManager,
      });

      const muteBtn = element.querySelector('button.pause-menu-mute-btn');
      destroy();

      // Clicking after destroy should not call setMuted.
      muteBtn.click();
      expect(audioManager.setMuted).not.toHaveBeenCalled();
    });
  });
});
