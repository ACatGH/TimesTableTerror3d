// Tests for the on-screen question (issue #87).

import { describe, it, expect, beforeEach } from 'vitest';
import { createQuestionView, QUESTION_FONT_SIZE } from '../../src/ui/question-view.js';

describe('createQuestionView', () => {
  let container;
  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  it('requires a container', () => {
    expect(() => createQuestionView()).toThrow(TypeError);
  });

  it('is hidden until a question is shown, with text at least 48px', () => {
    const view = createQuestionView({ container });
    expect(view.element.style.display).toBe('none');
    expect(QUESTION_FONT_SIZE).toBeGreaterThanOrEqual(48);
  });

  it('shows the question text', () => {
    const view = createQuestionView({ container });
    view.show({ text: '7 x 8 = ?', answer: 56, kind: 'multiplication' });
    expect(view.element.textContent).toBe('7 x 8 = ?');
    expect(view.element.style.display).toBe('block');
  });

  it('shows the correct answer in place of the question, including missing-factor questions', () => {
    const view = createQuestionView({ container });
    view.showAnswer({ text: '7 x 8 = ?', answer: 56, kind: 'multiplication' });
    expect(view.element.textContent).toBe('7 x 8 = 56');
    view.showAnswer({ text: '6 x ? = 42', answer: 7, kind: 'missing' });
    expect(view.element.textContent).toBe('6 x 7 = 42');
  });

  it('hides and removes the question', () => {
    const view = createQuestionView({ container });
    view.show({ text: '2 x 3 = ?', answer: 6, kind: 'multiplication' });
    view.hide();
    expect(view.element.style.display).toBe('none');
    expect(view.element.textContent).toBe('');
    view.destroy();
    expect(container.contains(view.element)).toBe(false);
  });
});
