// On-screen question (issue #87): the large question text ("7 x 8 = ?") that
// the number pad answers, and the correct answer shown after a wrong answer.
//
// A pure-DOM module: no Three.js, no timers. The game loop owns the 2-second
// reveal timing (see ANSWER_REVEAL_SECONDS).
//
// API:
//   createQuestionView({ container }) -> { element, entryElement, show, showAnswer,
//     setEntry, hide, destroy }
//
// The digits the child has typed so far sit under the question in a separate
// answer display (issue #93), so the child can see what the pad is doing.

/** How long the correct answer stays on screen after a wrong answer, in seconds. */
export const ANSWER_REVEAL_SECONDS = 2;

/** Question text size in px (the vision asks for at least 48px). */
export const QUESTION_FONT_SIZE = 64;

/**
 * @param {{ container: HTMLElement }} options
 */
export function createQuestionView({ container } = {}) {
  if (!container) {
    throw new TypeError('createQuestionView: { container } is required');
  }

  const element = document.createElement('div');
  element.className = 'question-view';
  element.setAttribute('role', 'status');
  element.setAttribute('aria-live', 'polite');
  Object.assign(element.style, {
    position: 'absolute',
    top: '6%',
    left: '50%',
    transform: 'translateX(-50%)',
    padding: '12px 28px',
    borderRadius: '16px',
    background: 'rgba(20, 20, 40, 0.85)',
    color: '#ffffff',
    fontFamily: 'system-ui, sans-serif',
    fontSize: `${QUESTION_FONT_SIZE}px`,
    fontWeight: '700',
    textAlign: 'center',
    pointerEvents: 'none',
    display: 'none',
  });
  container.appendChild(element);

  const entryElement = document.createElement('div');
  entryElement.className = 'answer-display';
  Object.assign(entryElement.style, {
    marginTop: '8px',
    minHeight: '1.2em',
    fontSize: '40px',
    fontWeight: '700',
    color: '#ffd166',
  });
  element.appendChild(entryElement);

  return {
    element,
    entryElement,

    /** Show a question from the question engine, e.g. { text: '7 x 8 = ?' }. */
    show(question) {
      element.textContent = question.text;
      element.appendChild(entryElement);
      entryElement.textContent = '';
      element.style.display = 'block';
    },

    /** Show the correct answer in place of the question, e.g. "7 x 8 = 56". */
    showAnswer(question) {
      element.textContent = question.text.replace('?', String(question.answer));
      element.appendChild(entryElement);
      entryElement.textContent = '';
      element.style.display = 'block';
    },

    /** Show the digits typed so far, e.g. "42". Empty text shows nothing. */
    setEntry(text) {
      entryElement.textContent = text;
    },

    /** Hide the question. */
    hide() {
      element.textContent = '';
      element.style.display = 'none';
    },

    /** Remove the question from the page. */
    destroy() {
      element.remove();
    },
  };
}
