// Tests for the parent progress report screen (Milestone 9, issue #54).
//
// These prove the acceptance criteria:
//   - the list is sorted by wrong-answer rate, worst table first
//   - each row shows the numbers as plain text and a text bar
//   - the bar length is proportional to the wrong-answer rate, so colour is
//     never the only signal
//   - with no stats the screen shows a friendly empty message
//   - the overlay is hidden by default; show()/hide()/destroy() behave
//   - the screen is not reachable without the parent check (see the pause-menu
//     tests in tests/ui/pause-menu.test.js)
import { describe, it, expect, beforeEach } from 'vitest';
import {
  createParentProgressReport,
  MAX_BAR_UNITS,
  MIN_HEADING_FONT_SIZE,
  MIN_LABEL_FONT_SIZE,
} from '../../src/ui/parent-progress-report.js';
import { rankTablesByWrongRate } from '../../src/game/tableStats.js';

describe('parent-progress-report (M9, issue #54)', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  // A mixed stats object: table 3 is by far the worst.
  const mixedStats = {
    7: { correct: 5, wrong: 2 }, // 28.6%
    3: { correct: 1, wrong: 4 }, // 80%
    8: { correct: 3, wrong: 0 }, // 0%
  };

  it('throws when container is missing', () => {
    expect(() => createParentProgressReport({ tableStats: mixedStats })).toThrow(TypeError);
  });

  it('throws when tableStats is missing or not an object', () => {
    expect(() => createParentProgressReport({ container })).toThrow(TypeError);
    expect(() => createParentProgressReport({ container, tableStats: null })).toThrow(TypeError);
  });

  it('appends the overlay to the container, hidden by default', () => {
    const { element } = createParentProgressReport({
      container,
      tableStats: mixedStats,
    });

    expect(element.className).toBe('parent-progress-report');
    expect(element.parentElement).toBe(container);
    // Hidden until the confirmed parent check reveals it.
    expect(element.style.display).toBe('none');
  });

  it('has a heading and explains what the numbers mean', () => {
    const { element } = createParentProgressReport({
      container,
      tableStats: mixedStats,
    });

    const heading = element.querySelector('h2');
    expect(heading).not.toBeNull();
    expect(heading.textContent).toBe('Tables to practise');

    const subtitle = element.querySelector('p');
    expect(subtitle).not.toBeNull();
    expect(subtitle.textContent).toMatch(/wrong/i);
  });

  it('renders one row per table, sorted by wrong-answer rate', () => {
    const { element } = createParentProgressReport({
      container,
      tableStats: mixedStats,
    });

    const rows = element.querySelectorAll('.parent-progress-row');
    expect(rows).toHaveLength(3);

    // The rows must be in the same order as the ranked list.
    const expected = rankTablesByWrongRate(mixedStats).map((r) => r.table);
    expect(expected).toEqual([3, 7, 8]);

    const rendered = Array.from(rows).map((row) =>
      Number(row.querySelector('.parent-progress-label').textContent.split(' ')[0]),
    );
    expect(rendered).toEqual([3, 7, 8]);
  });

  it('shows the numbers as plain text on every row', () => {
    const { element } = createParentProgressReport({
      container,
      tableStats: mixedStats,
    });

    const rows = Array.from(element.querySelectorAll('.parent-progress-row'));

    // Worst table first: "3 x — 4 wrong of 5 answers (80%)".
    expect(rows[0].querySelector('.parent-progress-label').textContent).toBe(
      '3 x — 4 wrong of 5 answers (80%)',
    );
    expect(rows[1].querySelector('.parent-progress-label').textContent).toBe(
      '7 x — 2 wrong of 7 answers (29%)',
    );
    expect(rows[2].querySelector('.parent-progress-label').textContent).toBe(
      '8 x — 0 wrong of 3 answers (0%)',
    );
  });

  it('draws a text bar whose length is proportional to the wrong-answer rate', () => {
    const { element } = createParentProgressReport({
      container,
      tableStats: mixedStats,
    });

    const bars = Array.from(element.querySelectorAll('.parent-progress-bar'));
    expect(bars).toHaveLength(3);

    // Every bar is the full width, filled with '#' in proportion to the rate.
    for (const bar of bars) {
      expect(bar.textContent).toHaveLength(MAX_BAR_UNITS);
    }

    // 80% -> 16 filled, 28.6% -> 6 filled, 0% -> none filled.
    expect(bars[0].textContent).toBe('#'.repeat(16) + '-'.repeat(4));
    expect(bars[1].textContent).toBe('#'.repeat(6) + '-'.repeat(14));
    expect(bars[2].textContent).toBe('-'.repeat(MAX_BAR_UNITS));
  });

  it('keeps the bar and the numbers in agreement (colour is not the only signal)', () => {
    const { element } = createParentProgressReport({
      container,
      tableStats: mixedStats,
    });

    const rows = Array.from(element.querySelectorAll('.parent-progress-row'));

    rows.forEach((row) => {
      const label = row.querySelector('.parent-progress-label').textContent;
      const bar = row.querySelector('.parent-progress-bar');
      const filled = (bar.textContent.match(/#/g) || []).length;

      // The percentage in the text and the filled part of the bar describe the
      // same rate, so neither signal depends on colour alone. The bar is wide
      // enough that rounding the percentage cannot disagree with the bar.
      const percent = Number(label.match(/\((\d+)%\)/)[1]);
      const barPercent = (filled / MAX_BAR_UNITS) * 100;
      expect(Math.abs(barPercent - percent)).toBeLessThan(100 / MAX_BAR_UNITS);
    });
  });

  it('labels the list for assistive technology', () => {
    const { element } = createParentProgressReport({
      container,
      tableStats: mixedStats,
    });

    const list = element.querySelector('.parent-progress-list');
    expect(list).not.toBeNull();
    expect(list.getAttribute('role')).toBe('list');

    const rows = element.querySelectorAll('.parent-progress-row');
    for (const row of rows) {
      expect(row.getAttribute('role')).toBe('listitem');
      expect(row.getAttribute('aria-label')).toMatch(/wrong of \d+ answers/);
    }
  });

  it('keeps the rows readable with the keyboard alone', () => {
    const { element } = createParentProgressReport({
      container,
      tableStats: mixedStats,
    });

    // A heading gives the screen a name; rows are focusable so a keyboard-only
    // user can step through them.
    expect(element.querySelector('h2')).not.toBeNull();
    const rows = element.querySelectorAll('.parent-progress-row');
    for (const row of rows) {
      expect(row.tabIndex).toBe(0);
    }
  });

  it('uses font sizes large enough to read at arm’s length', () => {
    const { element } = createParentProgressReport({
      container,
      tableStats: mixedStats,
    });

    const heading = element.querySelector('h2');
    expect(parseInt(heading.style.fontSize, 10)).toBeGreaterThanOrEqual(MIN_HEADING_FONT_SIZE);

    const label = element.querySelector('.parent-progress-label');
    expect(parseInt(label.style.fontSize, 10)).toBeGreaterThanOrEqual(MIN_LABEL_FONT_SIZE);
  });

  describe('empty stats', () => {
    it('shows a friendly message instead of rows', () => {
      const { element } = createParentProgressReport({
        container,
        tableStats: {},
      });

      expect(element.querySelectorAll('.parent-progress-row')).toHaveLength(0);

      const empty = element.querySelector('.parent-progress-empty');
      expect(empty).not.toBeNull();
      expect(empty.textContent).toMatch(/no answers yet/i);
    });

    it('shows the friendly message when the tracker has no counts yet', () => {
      const { element } = createParentProgressReport({
        container,
        tableStats: { tables: [] },
        tables: [],
      });

      expect(element.querySelector('.parent-progress-empty')).not.toBeNull();
    });
  });

  describe('show, hide and destroy', () => {
    it('show() rebuilds the rows from the current statistics', () => {
      // Start from the saved shape with nothing recorded yet.
      const stats = {};
      const report = createParentProgressReport({ container, tableStats: stats });

      expect(report.element.querySelectorAll('.parent-progress-row')).toHaveLength(0);
      expect(report.element.querySelector('.parent-progress-empty')).not.toBeNull();

      // The child then answers: table 3 wrong several times, table 7 perfectly.
      stats['3'] = { correct: 1, wrong: 4 };
      stats['7'] = { correct: 5, wrong: 0 };

      report.show();

      // The screen shows the current counts, worst table first.
      const labels = Array.from(report.element.querySelectorAll('.parent-progress-label')).map(
        (l) => l.textContent,
      );
      expect(labels[0]).toBe('3 x — 4 wrong of 5 answers (80%)');
      expect(labels[1]).toBe('7 x — 0 wrong of 5 answers (0%)');
      expect(report.element.querySelector('.parent-progress-empty')).toBeNull();
    });

    it('show() re-sorts when the worst table changes', () => {
      const stats = { 2: { correct: 4, wrong: 0 }, 5: { correct: 0, wrong: 1 } };
      const report = createParentProgressReport({ container, tableStats: stats });

      // Table 5 is the only table answered, and it is 100% wrong.
      report.show();
      expect(report.element.querySelector('.parent-progress-label').textContent).toMatch(/^5 x/);

      // Now table 2 becomes the worst one.
      stats['2'] = { correct: 0, wrong: 6 };
      report.show();

      expect(report.element.querySelector('.parent-progress-label').textContent).toMatch(/^2 x/);
    });

    it('show() makes the overlay visible and hide() hides it again', () => {
      const report = createParentProgressReport({
        container,
        tableStats: mixedStats,
      });

      expect(report.element.style.display).toBe('none');

      report.show();
      expect(report.element.style.display).toBe('flex');

      report.hide();
      expect(report.element.style.display).toBe('none');
    });

    it('show() after destroy() does nothing', () => {
      const report = createParentProgressReport({
        container,
        tableStats: mixedStats,
      });

      report.destroy();
      report.show();

      expect(report.element.parentElement).toBeNull();
    });

    it('destroy() removes the overlay from the container', () => {
      const report = createParentProgressReport({
        container,
        tableStats: mixedStats,
      });

      report.destroy();

      expect(report.element.parentElement).toBeNull();
      expect(container.querySelectorAll('.parent-progress-report')).toHaveLength(0);
    });

    it('destroy() is safe to call twice', () => {
      const report = createParentProgressReport({
        container,
        tableStats: mixedStats,
      });

      report.destroy();
      expect(() => report.destroy()).not.toThrow();
    });
  });
});
