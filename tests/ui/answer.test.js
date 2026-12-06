// Tests for the answer feedback flow (Milestone 4, issue #37).
//
// Acceptance criteria proven here:
//   - Correct path: onCorrect hook called once, next question drawn.
//   - Wrong path: onWrong hook called once, correct answer visible for 2 s
//     (fake timers), then next question drawn.
//   - Guard: submit() is a no-op while the answer is still showing.
//   - Question text font-size ≥ 48 px.
//   - destroy() clears any pending timer.

import { describe, it, expect, afterEach, vi } from 'vitest';
import {
  createAnswerFlow,
  MIN_QUESTION_FONT_SIZE,
  ANSWER_DISPLAY_MS,
} from '../../src/ui/answer.js';
import { createSeededRng } from '../../src/engine/rng.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeContainer() {
  const el = document.createElement('div');
  document.body.appendChild(el);
  return el;
}

/**
 * Create an answer flow with mock timers and recording callbacks.
 * Returns the flow plus the mock timer controls and callback spies.
 */
function setup(overrides = {}) {
  const container = makeContainer();
  const rng = createSeededRng(42);
  const onCorrect = vi.fn();
  const onWrong = vi.fn();
  const onNextQuestion = vi.fn();

  // Capture the timer callback so we can fire it manually (fake timers).
  let pendingCallback = null;
  let pendingMs = null;
  const setTimer = vi.fn((fn, ms) => {
    pendingCallback = fn;
    pendingMs = ms;
    return 'timer-id';
  });
  const clearTimer = vi.fn();

  const flow = createAnswerFlow({
    container,
    rng,
    onCorrect,
    onWrong,
    onNextQuestion,
    setTimeout: setTimer,
    clearTimeout: clearTimer,
    ...overrides,
  });

  return {
    container,
    flow,
    onCorrect,
    onWrong,
    onNextQuestion,
    setTimer,
    clearTimer,
    /** Fire the pending timer callback (simulates 2 s elapsing). */
    fireTimer: () => {
      if (pendingCallback) {
        const cb = pendingCallback;
        pendingCallback = null;
        cb();
      }
    },
    /** The ms value passed to setTimer. */
    getPendingMs: () => pendingMs,
  };
}

// ---------------------------------------------------------------------------
// Module shape
// ---------------------------------------------------------------------------

describe('module shape', () => {
  it('exports MIN_QUESTION_FONT_SIZE as a number >= 48', () => {
    expect(typeof MIN_QUESTION_FONT_SIZE).toBe('number');
    expect(MIN_QUESTION_FONT_SIZE).toBeGreaterThanOrEqual(48);
  });

  it('exports ANSWER_DISPLAY_MS as 2000', () => {
    expect(ANSWER_DISPLAY_MS).toBe(2000);
  });

  it('throws TypeError when container is missing', () => {
    expect(() => createAnswerFlow({ rng: createSeededRng(1) })).toThrow(TypeError);
  });

  it('throws TypeError when rng is missing', () => {
    const container = makeContainer();
    expect(() => createAnswerFlow({ container })).toThrow(TypeError);
  });
});

// ---------------------------------------------------------------------------
// DOM structure and question text
// ---------------------------------------------------------------------------

describe('DOM structure', () => {
  let ctx;

  afterEach(() => {
    ctx?.flow?.destroy();
    document.body.innerHTML = '';
  });

  it('appends the element to the container', () => {
    ctx = setup();
    expect(ctx.container.contains(ctx.flow.element)).toBe(true);
  });

  it('contains a .answer-question div', () => {
    ctx = setup();
    const q = ctx.flow.element.querySelector('.answer-question');
    expect(q).not.toBeNull();
    expect(q.textContent).toMatch(/^\d+ x \d+ = \?$/);
  });

  it('question text font-size is at least 48 px', () => {
    ctx = setup();
    const q = ctx.flow.element.querySelector('.answer-question');
    const fontSize = parseFloat(q.style.fontSize);
    expect(fontSize).toBeGreaterThanOrEqual(MIN_QUESTION_FONT_SIZE);
  });

  it('renders the first question immediately on creation', () => {
    ctx = setup();
    const q = ctx.flow.element.querySelector('.answer-question');
    expect(q.textContent).toMatch(/^\d+ x \d+ = \?$/);
  });
});

// ---------------------------------------------------------------------------
// Correct answer path
// ---------------------------------------------------------------------------

describe('correct answer path', () => {
  let ctx;

  afterEach(() => {
    ctx?.flow?.destroy();
    document.body.innerHTML = '';
  });

  it('calls onCorrect once when the answer is correct', () => {
    ctx = setup();
    // Read the current question from the DOM to get its answer.
    const qText = ctx.flow.element.querySelector('.answer-question').textContent;
    // Parse "t x m = ?" to compute the answer.
    const match = qText.match(/^(\d+) x (\d+) = \?$/);
    expect(match).not.toBeNull();
    const answer = Number(match[1]) * Number(match[2]);

    ctx.flow.submit(answer);
    expect(ctx.onCorrect).toHaveBeenCalledOnce();
    expect(ctx.onCorrect).toHaveBeenCalledWith(
      { text: qText, answer, kind: expect.any(String) },
      answer,
    );
  });

  it('does not call onWrong when the answer is correct', () => {
    ctx = setup();
    const qText = ctx.flow.element.querySelector('.answer-question').textContent;
    const match = qText.match(/^(\d+) x (\d+) = \?$/);
    const answer = Number(match[1]) * Number(match[2]);
    ctx.flow.submit(answer);
    expect(ctx.onWrong).not.toHaveBeenCalled();
  });

  it('calls onNextQuestion once when the answer is correct', () => {
    ctx = setup();
    const qText = ctx.flow.element.querySelector('.answer-question').textContent;
    const match = qText.match(/^(\d+) x (\d+) = \?$/);
    const answer = Number(match[1]) * Number(match[2]);
    ctx.flow.submit(answer);
    expect(ctx.onNextQuestion).toHaveBeenCalledOnce();
  });

  it('draws a new question after a correct answer', () => {
    ctx = setup();
    const qText = ctx.flow.element.querySelector('.answer-question').textContent;
    const match = qText.match(/^(\d+) x (\d+) = \?$/);
    const answer = Number(match[1]) * Number(match[2]);
    ctx.flow.submit(answer);
    const newQ = ctx.flow.element.querySelector('.answer-question').textContent;
    // The new question must be a valid question string.
    expect(newQ).toMatch(/^\d+ x \d+ = \?$/);
    // The feedback area must be cleared.
    const feedback = ctx.flow.element.querySelector('.answer-feedback');
    expect(feedback.textContent).toBe('');
  });

  it('does not set a timer on a correct answer', () => {
    ctx = setup();
    const qText = ctx.flow.element.querySelector('.answer-question').textContent;
    const match = qText.match(/^(\d+) x (\d+) = \?$/);
    const answer = Number(match[1]) * Number(match[2]);
    ctx.flow.submit(answer);
    expect(ctx.setTimer).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// Wrong answer path
// ---------------------------------------------------------------------------

describe('wrong answer path', () => {
  let ctx;

  afterEach(() => {
    ctx?.flow?.destroy();
    document.body.innerHTML = '';
  });

  it('calls onWrong once when the answer is wrong', () => {
    ctx = setup();
    const qText = ctx.flow.element.querySelector('.answer-question').textContent;
    const match = qText.match(/^(\d+) x (\d+) = \?$/);
    const answer = Number(match[1]) * Number(match[2]);
    const wrongAnswer = answer + 1;
    ctx.flow.submit(wrongAnswer);
    expect(ctx.onWrong).toHaveBeenCalledOnce();
    expect(ctx.onWrong).toHaveBeenCalledWith(
      { text: qText, answer, kind: expect.any(String) },
      wrongAnswer,
    );
  });

  it('does not call onCorrect when the answer is wrong', () => {
    ctx = setup();
    const qText = ctx.flow.element.querySelector('.answer-question').textContent;
    const match = qText.match(/^(\d+) x (\d+) = \?$/);
    const answer = Number(match[1]) * Number(match[2]);
    ctx.flow.submit(answer + 1);
    expect(ctx.onCorrect).not.toHaveBeenCalled();
  });

  it('sets a timer for 2000 ms after a wrong answer', () => {
    ctx = setup();
    const qText = ctx.flow.element.querySelector('.answer-question').textContent;
    const match = qText.match(/^(\d+) x (\d+) = \?$/);
    const answer = Number(match[1]) * Number(match[2]);
    ctx.flow.submit(answer + 1);
    expect(ctx.setTimer).toHaveBeenCalledOnce();
    expect(ctx.getPendingMs()).toBe(ANSWER_DISPLAY_MS);
  });

  it('shows the correct answer in the feedback area after a wrong answer', () => {
    ctx = setup();
    const qText = ctx.flow.element.querySelector('.answer-question').textContent;
    const match = qText.match(/^(\d+) x (\d+) = \?$/);
    const t = Number(match[1]);
    const m = Number(match[2]);
    const answer = t * m;
    ctx.flow.submit(answer + 1);
    const feedback = ctx.flow.element.querySelector('.answer-feedback');
    expect(feedback.textContent).toBe(`${t} x ${m} = ${answer}`);
  });

  it('does not call onNextQuestion before the timer fires', () => {
    ctx = setup();
    const qText = ctx.flow.element.querySelector('.answer-question').textContent;
    const match = qText.match(/^(\d+) x (\d+) = \?$/);
    const answer = Number(match[1]) * Number(match[2]);
    ctx.flow.submit(answer + 1);
    expect(ctx.onNextQuestion).not.toHaveBeenCalled();
  });

  it('calls onNextQuestion and draws a new question after the timer fires', () => {
    ctx = setup();
    const qText = ctx.flow.element.querySelector('.answer-question').textContent;
    const match = qText.match(/^(\d+) x (\d+) = \?$/);
    const answer = Number(match[1]) * Number(match[2]);
    ctx.flow.submit(answer + 1);
    ctx.fireTimer();
    expect(ctx.onNextQuestion).toHaveBeenCalledOnce();
    const newQ = ctx.flow.element.querySelector('.answer-question').textContent;
    expect(newQ).toMatch(/^\d+ x \d+ = \?$/);
    // Feedback area is cleared after advancing.
    const feedback = ctx.flow.element.querySelector('.answer-feedback');
    expect(feedback.textContent).toBe('');
  });

  it('shows the answer for exactly 2 seconds before advancing', () => {
    ctx = setup();
    const qText = ctx.flow.element.querySelector('.answer-question').textContent;
    const match = qText.match(/^(\d+) x (\d+) = \?$/);
    const answer = Number(match[1]) * Number(match[2]);
    ctx.flow.submit(answer + 1);
    // Before timer: answer is shown, no advance.
    expect(ctx.onNextQuestion).not.toHaveBeenCalled();
    const feedbackBefore = ctx.flow.element.querySelector('.answer-feedback').textContent;
    expect(feedbackBefore).toMatch(/= \d+$/);
    // After timer: advance happens.
    ctx.fireTimer();
    expect(ctx.onNextQuestion).toHaveBeenCalledOnce();
  });
});

// ---------------------------------------------------------------------------
// Guard: no answer accepted while the answer is showing
// ---------------------------------------------------------------------------

describe('guard: no answer accepted while showing', () => {
  let ctx;

  afterEach(() => {
    ctx?.flow?.destroy();
    document.body.innerHTML = '';
  });

  it('submit() is a no-op while the answer is showing', () => {
    ctx = setup();
    const qText = ctx.flow.element.querySelector('.answer-question').textContent;
    const match = qText.match(/^(\d+) x (\d+) = \?$/);
    const answer = Number(match[1]) * Number(match[2]);
    // First wrong answer: sets the timer.
    ctx.flow.submit(answer + 1);
    expect(ctx.onWrong).toHaveBeenCalledOnce();
    // Second submit while showing: must be ignored.
    ctx.flow.submit(answer);
    expect(ctx.onCorrect).not.toHaveBeenCalled();
    expect(ctx.onWrong).toHaveBeenCalledOnce(); // still only once
  });

  it('submit() with a wrong value while showing does not call onWrong again', () => {
    ctx = setup();
    const qText = ctx.flow.element.querySelector('.answer-question').textContent;
    const match = qText.match(/^(\d+) x (\d+) = \?$/);
    const answer = Number(match[1]) * Number(match[2]);
    ctx.flow.submit(answer + 1); // first wrong
    ctx.flow.submit(answer + 2); // second wrong while showing
    expect(ctx.onWrong).toHaveBeenCalledOnce();
  });

  it('submit() is accepted again after the timer fires', () => {
    ctx = setup();
    const qText = ctx.flow.element.querySelector('.answer-question').textContent;
    const match = qText.match(/^(\d+) x (\d+) = \?$/);
    const answer = Number(match[1]) * Number(match[2]);
    ctx.flow.submit(answer + 1); // wrong, sets timer
    ctx.fireTimer(); // advance to next question
    // Now submit the correct answer for the new question.
    const newQ = ctx.flow.element.querySelector('.answer-question').textContent;
    const newMatch = newQ.match(/^(\d+) x (\d+) = \?$/);
    const newAnswer = Number(newMatch[1]) * Number(newMatch[2]);
    ctx.flow.submit(newAnswer);
    expect(ctx.onCorrect).toHaveBeenCalledOnce();
  });
});

// ---------------------------------------------------------------------------
// destroy()
// ---------------------------------------------------------------------------

describe('destroy()', () => {
  let ctx;

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('removes the element from the container', () => {
    ctx = setup();
    expect(ctx.container.contains(ctx.flow.element)).toBe(true);
    ctx.flow.destroy();
    expect(ctx.container.contains(ctx.flow.element)).toBe(false);
  });

  it('is idempotent (calling it twice does not throw)', () => {
    ctx = setup();
    ctx.flow.destroy();
    expect(() => ctx.flow.destroy()).not.toThrow();
  });

  it('clears the pending timer on destroy', () => {
    ctx = setup();
    const qText = ctx.flow.element.querySelector('.answer-question').textContent;
    const match = qText.match(/^(\d+) x (\d+) = \?$/);
    const answer = Number(match[1]) * Number(match[2]);
    ctx.flow.submit(answer + 1); // wrong, sets timer
    ctx.flow.destroy();
    expect(ctx.clearTimer).toHaveBeenCalledOnce();
  });

  it('submit() is a no-op after destroy', () => {
    ctx = setup();
    const qText = ctx.flow.element.querySelector('.answer-question').textContent;
    const match = qText.match(/^(\d+) x (\d+) = \?$/);
    const answer = Number(match[1]) * Number(match[2]);
    ctx.flow.destroy();
    ctx.flow.submit(answer);
    expect(ctx.onCorrect).not.toHaveBeenCalled();
    expect(ctx.onWrong).not.toHaveBeenCalled();
  });
});
