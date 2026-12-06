// Answer feedback flow (Milestone 4, issue #37).
//
// Takes a question and a submitted answer, checks it via the shared question
// engine, and drives the celebrate / oops feedback hooks. On a wrong answer
// the correct answer is shown for 2 seconds before the next question appears.
//
// No new runtime dependencies. Pure module: no Three.js, no audio — sound and
// animation are wired in later milestones via the stub callbacks.
//
// API (spec signature):
//   createAnswerFlow({ container, rng, options? }) -> { element, destroy, submit }
//
// `options` may contain:
//   celebrate   — called with (question, value) on a correct answer
//   oops        — called with (question, value) on a wrong answer
//   onNextQuestion — called with the new question after each advance
//   setTimeout  — injectable timer (for fake-timer tests)
//   clearTimeout — injectable timer clear
//
// For convenience, `celebrate`, `oops`, `onCorrect`, `onWrong`,
// `onNextQuestion`, `setTimeout` and `clearTimeout` may also be passed as
// top-level arguments (flat form). Top-level args take precedence over
// `options` so existing callers keep working.

import { generateQuestion, checkAnswer } from '../engine/questions.js';

/** Minimum question font size in px (issue #37: at least 48 px). */
export const MIN_QUESTION_FONT_SIZE = 48;

/** How long the correct answer is shown after a wrong answer, in ms. */
export const ANSWER_DISPLAY_MS = 2000;

/**
 * Resolve a hook value, preferring the top-level arg over the options object.
 *
 * @param {*} flat   top-level argument (may be undefined)
 * @param {*} opts   value from the options object (may be undefined)
 * @param {*} fallback  default when neither is provided
 * @returns {*}
 */
function resolve(flat, opts, fallback) {
  if (flat !== undefined) return flat;
  if (opts !== undefined) return opts;
  return fallback;
}

/**
 * Create the answer feedback flow.
 *
 * Draws the first question immediately. Call `submit(value)` to check an
 * answer. On a correct answer the `celebrate` hook fires and the next question
 * is drawn immediately. On a wrong answer the `oops` hook fires, the correct
 * answer is shown for 2 seconds, then the next question is drawn.
 *
 * While the answer is showing (wrong path pending), `submit()` is a no-op.
 *
 * Spec signature:
 *   createAnswerFlow({ container, rng, options? })
 *
 * Flat form (also accepted):
 *   createAnswerFlow({ container, rng, celebrate?, oops?, onNextQuestion?, setTimeout?, clearTimeout? })
 *
 * `onCorrect` / `onWrong` are accepted as aliases for `celebrate` / `oops`.
 *
 * @param {object} args
 * @param {HTMLElement} args.container   Element to append the UI into.
 * @param {() => number} args.rng        Seeded RNG for generateQuestion().
 * @param {object} [args.options]        Spec options object.
 * @param {(question: object, value: number) => void} [args.celebrate]
 *   Called with (question, value) when the answer is correct (spec hook name).
 * @param {(question: object, value: number) => void} [args.oops]
 *   Called with (question, value) when the answer is wrong (spec hook name).
 * @param {(question: object, value: number) => void} [args.onCorrect]
 *   Alias for celebrate (flat form).
 * @param {(question: object, value: number) => void} [args.onWrong]
 *   Alias for oops (flat form).
 * @param {(question: object) => void} [args.onNextQuestion]
 *   Called with the new question after each advance.
 * @param {(fn: Function, ms: number) => ReturnType<typeof setTimeout>} [args.setTimeout]
 *   Injectable timer (for fake-timer tests). Defaults to globalThis.setTimeout.
 * @param {(id: ReturnType<typeof setTimeout>) => void} [args.clearTimeout]
 *   Injectable timer clear (for fake-timer tests). Defaults to globalThis.clearTimeout.
 * @returns {{ element: HTMLElement, destroy: () => void, submit: (value: number) => void }}
 */
export function createAnswerFlow({
  container,
  rng,
  options = {},
  celebrate: flatCelebrate,
  oops: flatOops,
  onCorrect: flatOnCorrect,
  onWrong: flatOnWrong,
  onNextQuestion: flatOnNextQuestion,
  setTimeout: flatSetTimer,
  clearTimeout: flatClearTimer,
} = {}) {
  if (!container) {
    throw new TypeError('createAnswerFlow: { container, rng } are required');
  }
  if (typeof rng !== 'function') {
    throw new TypeError('createAnswerFlow: { container, rng } are required');
  }

  // Resolve hooks: top-level args take precedence over options, which take
  // precedence over defaults. onCorrect/onWrong are aliases for celebrate/oops.
  const celebrate = resolve(
    flatCelebrate ?? flatOnCorrect,
    options.celebrate ?? options.onCorrect,
    () => {},
  );
  const oops = resolve(
    flatOops ?? flatOnWrong,
    options.oops ?? options.onWrong,
    () => {},
  );
  const onNextQuestion = resolve(flatOnNextQuestion, options.onNextQuestion, () => {});
  const setTimer = resolve(
    flatSetTimer,
    options.setTimeout,
    (fn, ms) => globalThis.setTimeout(fn, ms),
  );
  const clearTimer = resolve(
    flatClearTimer,
    options.clearTimeout,
    (id) => globalThis.clearTimeout(id),
  );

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
      celebrate(q, value);
      advance();
    } else {
      oops(q, value);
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
