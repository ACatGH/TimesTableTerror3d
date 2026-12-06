// Tests for the answer feedback flow (Milestone 4, issue #37).
//
// Acceptance criteria proven here:
//   - Correct path: celebrate hook called once, next question drawn.
//   - Wrong path: oops hook called once, correct answer visible for 2 s
//     (both injected timer and vi.useFakeTimers), then next question drawn.
//   - Guard: submit() is a no-op while the answer is still showing.
//   - Question text font-size ≥ 48 px.
//   - destroy() clears any pending timer.
//   - Spec signature (options object) and flat form both work.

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
 * Create an answer flow with mock timers and recording callbacks (flat form).
 * Returns the flow plus the mock timer controls and callback spies.
 */
function setupFlat(overrides = {}) {
  const container = makeContainer();
  const rng = createSeededRng(42);
  const celebrate = vi.fn();
  const oops = vi.fn();
  const onNextQuestion = vi.fn();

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
    celebrate,
    oops,
    onNextQuestion,
    setTimeout: setTimer,
    clearTimeout: clearTimer,
    ...overrides,
  });

  return {
    container,
    flow,
    celebrate,
    oops,
    onNextQuestion,
    setTimer,
    clearTimer,
    fireTimer: () => {
      if (pendingCallback) {
        const cb = pendingCallback;
        pendingCallback = null;
        cb();
      }
    },
    getPendingMs: () => pendingMs,
  };
}

/**
 * Create an answer flow using the spec signature: hooks and timer injection
 * passed inside an `options` object.
 */
function setupSpec(overrides = {}) {
  const container = makeContainer();
  const rng = createSeededRng(42);
  const celebrate = vi.fn();
  const oops = vi.fn();
  const onNextQuestion = vi.fn();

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
    options: {
      celebrate,
      oops,
      onNextQuestion,
      setTimeout: setTimer,
      clearTimeout: clearTimer,
      ...overrides,
    },
  });

  return {
    container,
    flow,
    celebrate,
    oops,
    onNextQuestion,
    setTimer,
    clearTimer,
    fireTimer: () => {
      if (pendingCallback) {
        const cb = pendingCallback;
        pendingCallback = null;
        cb();
      }
    },
    getPendingMs: () => pendingMs,
  };
}

/** Parse the question text from the flow's DOM and return { t, m, answer }. */
function parseQuestion(flow) {
  const text = flow.element.querySelector('.answer-question').textContent;
  const match = text.match(/^(\d+) x (\d+) = \?$/);
  if (!match) throw new Error(`Unexpected question text: ${text}`);
  const t = Number(match[1]);
  const m = Number(match[2]);
  return { t, m, answer: t * m, text };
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
    ctx = setupFlat();
    expect(ctx.container.contains(ctx.flow.element)).toBe(true);
  });

  it('contains a .answer-question div', () => {
    ctx = setupFlat();
    const q = ctx.flow.element.querySelector('.answer-question');
    expect(q).not.toBeNull();
    expect(q.textContent).toMatch(/^\d+ x \d+ = \?$/);
  });

  it('question text font-size is at least 48 px', () => {
    ctx = setupFlat();
    const q = ctx.flow.element.querySelector('.answer-question');
    const fontSize = parseFloat(q.style.fontSize);
    expect(fontSize).toBeGreaterThanOrEqual(MIN_QUESTION_FONT_SIZE);
  });

  it('renders the first question immediately on creation', () => {
    ctx = setupFlat();
    const q = ctx.flow.element.querySelector('.answer-question');
    expect(q.textContent).toMatch(/^\d+ x \d+ = \?$/);
  });
});

// ---------------------------------------------------------------------------
// Spec signature: options object with celebrate / oops
// ---------------------------------------------------------------------------

describe('spec signature: options object', () => {
  let ctx;

  afterEach(() => {
    ctx?.flow?.destroy();
    document.body.innerHTML = '';
  });

  it('celebrate hook inside options is called on a correct answer', () => {
    ctx = setupSpec();
    const { answer } = parseQuestion(ctx.flow);
    ctx.flow.submit(answer);
    expect(ctx.celebrate).toHaveBeenCalledOnce();
  });

  it('oops hook inside options is called on a wrong answer', () => {
    ctx = setupSpec();
    const { answer } = parseQuestion(ctx.flow);
    ctx.flow.submit(answer + 1);
    expect(ctx.oops).toHaveBeenCalledOnce();
  });

  it('setTimeout inside options is used (timer is injected, not real)', () => {
    ctx = setupSpec();
    const { answer } = parseQuestion(ctx.flow);
    ctx.flow.submit(answer + 1);
    expect(ctx.setTimer).toHaveBeenCalledOnce();
    expect(ctx.getPendingMs()).toBe(ANSWER_DISPLAY_MS);
  });

  it('clearTimeout inside options is called on destroy while timer is pending', () => {
    ctx = setupSpec();
    const { answer } = parseQuestion(ctx.flow);
    ctx.flow.submit(answer + 1);
    ctx.flow.destroy();
    expect(ctx.clearTimer).toHaveBeenCalledOnce();
  });

  it('onNextQuestion inside options is called after advancing', () => {
    ctx = setupSpec();
    const { answer } = parseQuestion(ctx.flow);
    ctx.flow.submit(answer);
    expect(ctx.onNextQuestion).toHaveBeenCalledOnce();
  });

  it('onCorrect alias inside options works as celebrate', () => {
    const container = makeContainer();
    const onCorrect = vi.fn();
    const flow = createAnswerFlow({
      container,
      rng: createSeededRng(42),
      options: { onCorrect },
    });
    const { answer } = parseQuestion(flow);
    flow.submit(answer);
    expect(onCorrect).toHaveBeenCalledOnce();
    flow.destroy();
  });

  it('onWrong alias inside options works as oops', () => {
    const container = makeContainer();
    const onWrong = vi.fn();
    const flow = createAnswerFlow({
      container,
      rng: createSeededRng(42),
      options: { onWrong },
    });
    const { answer } = parseQuestion(flow);
    flow.submit(answer + 1);
    expect(onWrong).toHaveBeenCalledOnce();
    flow.destroy();
  });
});

// ---------------------------------------------------------------------------
// Flat form: hooks as top-level args (backwards-compatible)
// ---------------------------------------------------------------------------

describe('flat form: top-level args', () => {
  let ctx;

  afterEach(() => {
    ctx?.flow?.destroy();
    document.body.innerHTML = '';
  });

  it('celebrate as a top-level arg is called on a correct answer', () => {
    ctx = setupFlat();
    const { answer } = parseQuestion(ctx.flow);
    ctx.flow.submit(answer);
    expect(ctx.celebrate).toHaveBeenCalledOnce();
  });

  it('oops as a top-level arg is called on a wrong answer', () => {
    ctx = setupFlat();
    const { answer } = parseQuestion(ctx.flow);
    ctx.flow.submit(answer + 1);
    expect(ctx.oops).toHaveBeenCalledOnce();
  });

  it('onCorrect as a top-level arg works as celebrate', () => {
    const container = makeContainer();
    const onCorrect = vi.fn();
    const flow = createAnswerFlow({
      container,
      rng: createSeededRng(42),
      onCorrect,
    });
    const { answer } = parseQuestion(flow);
    flow.submit(answer);
    expect(onCorrect).toHaveBeenCalledOnce();
    flow.destroy();
  });

  it('onWrong as a top-level arg works as oops', () => {
    const container = makeContainer();
    const onWrong = vi.fn();
    const flow = createAnswerFlow({
      container,
      rng: createSeededRng(42),
      onWrong,
    });
    const { answer } = parseQuestion(flow);
    flow.submit(answer + 1);
    expect(onWrong).toHaveBeenCalledOnce();
    flow.destroy();
  });

  it('top-level setTimeout takes precedence over options.setTimeout', () => {
    const container = makeContainer();
    const optionsSetTimer = vi.fn();
    const flatSetTimer = vi.fn(() => 'flat-id');
    const flow = createAnswerFlow({
      container,
      rng: createSeededRng(42),
      options: { setTimeout: optionsSetTimer },
      setTimeout: flatSetTimer,
    });
    const { answer } = parseQuestion(flow);
    flow.submit(answer + 1);
    expect(flatSetTimer).toHaveBeenCalledOnce();
    expect(optionsSetTimer).not.toHaveBeenCalled();
    flow.destroy();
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

  it('calls celebrate once when the answer is correct', () => {
    ctx = setupFlat();
    const { answer } = parseQuestion(ctx.flow);
    ctx.flow.submit(answer);
    expect(ctx.celebrate).toHaveBeenCalledOnce();
    expect(ctx.celebrate).toHaveBeenCalledWith(
      { text: expect.any(String), answer, kind: expect.any(String) },
      answer,
    );
  });

  it('does not call oops when the answer is correct', () => {
    ctx = setupFlat();
    const { answer } = parseQuestion(ctx.flow);
    ctx.flow.submit(answer);
    expect(ctx.oops).not.toHaveBeenCalled();
  });

  it('calls onNextQuestion once when the answer is correct', () => {
    ctx = setupFlat();
    const { answer } = parseQuestion(ctx.flow);
    ctx.flow.submit(answer);
    expect(ctx.onNextQuestion).toHaveBeenCalledOnce();
  });

  it('draws a new question after a correct answer', () => {
    ctx = setupFlat();
    const { answer } = parseQuestion(ctx.flow);
    ctx.flow.submit(answer);
    const newQ = ctx.flow.element.querySelector('.answer-question').textContent;
    expect(newQ).toMatch(/^\d+ x \d+ = \?$/);
    const feedback = ctx.flow.element.querySelector('.answer-feedback');
    expect(feedback.textContent).toBe('');
  });

  it('does not set a timer on a correct answer', () => {
    ctx = setupFlat();
    const { answer } = parseQuestion(ctx.flow);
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

  it('calls oops once when the answer is wrong', () => {
    ctx = setupFlat();
    const { answer } = parseQuestion(ctx.flow);
    const wrongAnswer = answer + 1;
    ctx.flow.submit(wrongAnswer);
    expect(ctx.oops).toHaveBeenCalledOnce();
    expect(ctx.oops).toHaveBeenCalledWith(
      { text: expect.any(String), answer, kind: expect.any(String) },
      wrongAnswer,
    );
  });

  it('does not call celebrate when the answer is wrong', () => {
    ctx = setupFlat();
    const { answer } = parseQuestion(ctx.flow);
    ctx.flow.submit(answer + 1);
    expect(ctx.celebrate).not.toHaveBeenCalled();
  });

  it('sets a timer for 2000 ms after a wrong answer', () => {
    ctx = setupFlat();
    const { answer } = parseQuestion(ctx.flow);
    ctx.flow.submit(answer + 1);
    expect(ctx.setTimer).toHaveBeenCalledOnce();
    expect(ctx.getPendingMs()).toBe(ANSWER_DISPLAY_MS);
  });

  it('shows the correct answer in the feedback area after a wrong answer', () => {
    ctx = setupFlat();
    const { t, m, answer } = parseQuestion(ctx.flow);
    ctx.flow.submit(answer + 1);
    const feedback = ctx.flow.element.querySelector('.answer-feedback');
    expect(feedback.textContent).toBe(`${t} x ${m} = ${answer}`);
  });

  it('does not call onNextQuestion before the timer fires', () => {
    ctx = setupFlat();
    const { answer } = parseQuestion(ctx.flow);
    ctx.flow.submit(answer + 1);
    expect(ctx.onNextQuestion).not.toHaveBeenCalled();
  });

  it('calls onNextQuestion and draws a new question after the timer fires', () => {
    ctx = setupFlat();
    const { answer } = parseQuestion(ctx.flow);
    ctx.flow.submit(answer + 1);
    ctx.fireTimer();
    expect(ctx.onNextQuestion).toHaveBeenCalledOnce();
    const newQ = ctx.flow.element.querySelector('.answer-question').textContent;
    expect(newQ).toMatch(/^\d+ x \d+ = \?$/);
    const feedback = ctx.flow.element.querySelector('.answer-feedback');
    expect(feedback.textContent).toBe('');
  });

  it('shows the answer for exactly 2 seconds before advancing (fake timers)', () => {
    vi.useFakeTimers();
    try {
      const container = makeContainer();
      const rng = createSeededRng(42);
      const onNextQuestion = vi.fn();
      const flow = createAnswerFlow({ container, rng, onNextQuestion });
      const { answer } = parseQuestion(flow);

      // Submit a wrong answer — arms the real (fake) timer.
      flow.submit(answer + 1);
      expect(onNextQuestion).not.toHaveBeenCalled();

      // Advance 1999 ms: the answer is still showing, no advance yet.
      vi.advanceTimersByTime(ANSWER_DISPLAY_MS - 1);
      expect(onNextQuestion).not.toHaveBeenCalled();

      // Advance 1 more ms: the timer fires and the next question is drawn.
      vi.advanceTimersByTime(1);
      expect(onNextQuestion).toHaveBeenCalledOnce();

      flow.destroy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows the answer for exactly 2 seconds before advancing (injected timer)', () => {
    ctx = setupFlat();
    const { answer } = parseQuestion(ctx.flow);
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
    ctx = setupFlat();
    const { answer } = parseQuestion(ctx.flow);
    ctx.flow.submit(answer + 1); // first wrong: sets the timer
    expect(ctx.oops).toHaveBeenCalledOnce();
    // Second submit while showing: must be ignored.
    ctx.flow.submit(answer);
    expect(ctx.celebrate).not.toHaveBeenCalled();
    expect(ctx.oops).toHaveBeenCalledOnce(); // still only once
  });

  it('submit() with a wrong value while showing does not call oops again', () => {
    ctx = setupFlat();
    const { answer } = parseQuestion(ctx.flow);
    ctx.flow.submit(answer + 1); // first wrong
    ctx.flow.submit(answer + 2); // second wrong while showing
    expect(ctx.oops).toHaveBeenCalledOnce();
  });

  it('submit() is accepted again after the timer fires', () => {
    ctx = setupFlat();
    const { answer } = parseQuestion(ctx.flow);
    ctx.flow.submit(answer + 1); // wrong, sets timer
    ctx.fireTimer(); // advance to next question
    // Now submit the correct answer for the new question.
    const { answer: newAnswer } = parseQuestion(ctx.flow);
    ctx.flow.submit(newAnswer);
    expect(ctx.celebrate).toHaveBeenCalledOnce();
  });
});

// ---------------------------------------------------------------------------
// destroy()
// ---------------------------------------------------------------------------

describe('destroy()', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('removes the element from the container', () => {
    const ctx = setupFlat();
    expect(ctx.container.contains(ctx.flow.element)).toBe(true);
    ctx.flow.destroy();
    expect(ctx.container.contains(ctx.flow.element)).toBe(false);
  });

  it('is idempotent (calling it twice does not throw)', () => {
    const ctx = setupFlat();
    ctx.flow.destroy();
    expect(() => ctx.flow.destroy()).not.toThrow();
  });

  it('clears the pending timer on destroy', () => {
    const ctx = setupFlat();
    const { answer } = parseQuestion(ctx.flow);
    ctx.flow.submit(answer + 1); // wrong, sets timer
    ctx.flow.destroy();
    expect(ctx.clearTimer).toHaveBeenCalledOnce();
  });

  it('submit() is a no-op after destroy', () => {
    const ctx = setupFlat();
    const { answer } = parseQuestion(ctx.flow);
    ctx.flow.destroy();
    ctx.flow.submit(answer);
    expect(ctx.celebrate).not.toHaveBeenCalled();
    expect(ctx.oops).not.toHaveBeenCalled();
  });
});
