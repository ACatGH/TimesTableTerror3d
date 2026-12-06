// Answer feedback flow (Milestone 4, issue #37).
//
// Takes a question and a submitted answer, checks it via the shared question
// engine, and drives the celebrate / oops feedback hooks. On a wrong answer
// the correct answer is shown for 2 seconds before the next question appears.
//
// No new runtime dependencies. Pure module: no Three.js, no audio — sound and
// animation are wired in later milestones via the stub callbacks.
//
// API:
//   createAnswerFlow({ container, rng, options? }) -> { element, destroy, submit }

import { generateQuestion, checkAnswer } from '../engine/questions.js';

/** Minimum question font size in px (issue #37: at least 48 px). */
export const MIN_QUESTION_FONT_SIZE = 48;

/** How long the correct answer is shown after a wrong answer, in ms. */
export const ANSWER_DISPLAY_MS = 2000;

/**
 * Create the answer feedback flow.
 *
 * Draws the first question immediately. Call `submit(value)` to check an
 * answer. On a correct answer the `onCorrect` hook fires and the next question
 * is drawn immediately. On a wrong answer the `onWrong` hook fires, the correct
 * answer is shown for 2 seconds, then the next question is drawn.
 *
 * While the answer is showing (wrong path pending), `submit()` is a no-op.
 *
 * @param {object} options
 * @param {HTMLElement} options.container  Element to append the UI into.
 * @param {() => number} options.rng       Seeded RNG for generateQuestion().
 * @param {object} [opts]
 * @param {(question: object, value: number) => void} [opts.onCorrect]
 *   Called with (question, value) when the answer is correct.
 * @param {(question: object, value: number) => void} [opts.onWrong]
 *   Called with (question, value) when the answer is wrong.
 * @param {(question: object) => void} [opts.onNextQuestion]
 *   Called with the new question after each advance.
 * @param {ReturnType<typeof setTimeout>} [opts.setTimeout]
 *   Injectable timer (for fake-timer tests). Defaults to globalThis.setTimeout.
 * @param {ReturnType<typeof clearTimeout>} [opts.clearTimeout]
 *   Injectable timer clear (for fake-timer tests). Defaults to globalThis.clearTimeout.
 * @returns {{ element: HTMLElement, destroy: () => void, submit: (value: number) => void }}
 */
export function createAnswerFlow({
  container,
  rng,
  onCorrect = () => {},
  onWrong = () => {},
  onNextQuestion = () => {},
  setTimeout: setTimer = (fn, ms) => globalThis.setTimeout(fn, ms),
  clearTimeout: clearTimer = (id) => globalThis.clearTimeout(id),
} = {}) {
  if (!container) {
    throw new TypeError('createAnswerFlow: { container, rng } are required');
  }
  if (typeof rng !== 'function') {
    throw new TypeError('createAnswerFlow: { container, rng } are required');
  }

  let destroyed = false;
  let timerId = null;
  let showingAnswer = false; // true while the correct answer is displayed

  // --- DOM ---
  const element = document.createElement('div');
  element.className = 'answer-flow';
  Object.assign(element.style, {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '16px',
    userSelect: 'none',
  });

  const questionEl = document.createElement('div');
  questionEl.className = 'answer-question';
  Object.assign(questionEl.style, {
    fontSize: `${MIN_QUESTION_FONT_SIZE}px`,
    fontWeight: '700',
    color: '#fff',
    textAlign: 'center',
    letterSpacing: '2px',
  });
  element.appendChild(questionEl);

  const feedbackEl = document.createElement('div');
  feedbackEl.className = 'answer-feedback';
  Object.assign(feedbackEl.style, {
    fontSize: `${MIN_QUESTION_FONT_SIZE}px`,
    fontWeight: '700',
    color: '#ffd700',
    textAlign: 'center',
    minHeight: `${MIN_QUESTION_FONT_SIZE}px`,
  });
  element.appendChild(feedbackEl);

  container.appendChild(element);

  // --- State ---
  let currentQuestion = null;

  // --- Internal helpers ---
  const drawQuestion = (q) => {
    currentQuestion = q;
    questionEl.textContent = q.text;
    feedbackEl.textContent = '';
    showingAnswer = false;
  };

  const advance = () => {
    const next = generateQuestion(rng);
    drawQuestion(next);
    onNextQuestion(next);
  };

  const showAnswerAndAdvance = (q) => {
    showingAnswer = true;
    feedbackEl.textContent = `${q.text.replace('= ?', `= ${q.answer}`)}`;
    timerId = setTimer(() => {
      timerId = null;
      if (destroyed) return;
      advance();
    }, ANSWER_DISPLAY_MS);
  };

  // --- Public API ---
  const submit = (value) => {
    if (destroyed || showingAnswer) return; // guard: no answer while showing
    const q = currentQuestion;
    if (checkAnswer(q, value)) {
      onCorrect(q, value);
      advance();
    } else {
      onWrong(q, value);
      showAnswerAndAdvance(q);
    }
  };

  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    if (timerId !== null) {
      clearTimer(timerId);
      timerId = null;
    }
    element.remove();
  };

  // Draw the first question immediately.
  drawQuestion(generateQuestion(rng));

  return { element, destroy, submit };
}
