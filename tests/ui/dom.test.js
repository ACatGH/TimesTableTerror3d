// Sample tests for the UI area (M0 milestone).
// src/ui/ has no modules yet, so these tests pin down the DOM behaviours the
// future UI code (number pad, HUD, menus) will rely on in the jsdom test
// environment. They are real, fail-able assertions; replace them with tests of
// actual UI modules as those arrive.
import { describe, it, expect } from 'vitest';

describe('DOM events in the test environment', () => {
  it('dispatches click events that bubble to parents', () => {
    const parent = document.createElement('div');
    let clicks = 0;
    parent.addEventListener('click', () => clicks++);
    const button = document.createElement('button');
    parent.appendChild(button);
    button.click();
    expect(clicks).toBe(1);
  });

  it('updates textContent', () => {
    const el = document.createElement('span');
    el.textContent = '7 x 8 = ?';
    expect(el.textContent).toBe('7 x 8 = ?');
    el.textContent = '56';
    expect(el.textContent).toBe('56');
  });

  it('fires input events on text fields', () => {
    const field = document.createElement('input');
    document.body.appendChild(field);
    const seen = [];
    field.addEventListener('input', (e) => seen.push(e.target.value));
    field.value = '42';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    expect(seen).toEqual(['42']);
    document.body.removeChild(field);
  });

  it('removes elements from the document', () => {
    const el = document.createElement('div');
    document.body.appendChild(el);
    expect(document.body.contains(el)).toBe(true);
    el.remove();
    expect(document.body.contains(el)).toBe(false);
  });
});
