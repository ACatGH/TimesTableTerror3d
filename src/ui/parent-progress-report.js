// Parent progress report screen (Milestone 9, issue #54).
//
// A full-screen overlay listing the tables the child gets wrong most, so a
// parent can see at a glance which multiplication tables need practice. The
// list is sorted worst-table-first by wrong-answer rate (see
// rankTablesByWrongRate in src/game/tableStats.js).
//
// Each row carries the numbers as plain text ("7 x — 2 wrong of 7 answers")
// and a text bar whose length is proportional to the wrong-answer rate. The
// numbers and the bar say the same thing, so colour is never the only signal.
//
// The rows are rebuilt from the statistics every time the screen is shown, so
// a parent always sees the current counts rather than a snapshot taken when
// the game started.
//
// The screen is only ever shown after the same parent check the reset flow
// uses (the typed word from src/ui/parent-confirm.js): src/ui/pause-menu.js
// reveals it through a confirmed "Progress report" button, so a child cannot
// reach it by accident. Nothing in this module performs the check itself.
//
// Pure DOM module: no Three.js, no audio, no new runtime dependencies.
//
// API:
//   createParentProgressReport({ container, tableStats, tables? })
//     -> { element, show, hide, destroy }

import { rankTablesByWrongRate } from '../game/tableStats.js';

/** Minimum heading font size in px (matching levelComplete.js convention). */
export const MIN_HEADING_FONT_SIZE = 40;

/** Minimum row label font size in px for readability at arm's length. */
export const MIN_LABEL_FONT_SIZE = 24;

/** Length of the text bar when the wrong-answer rate is 100%. */
export const MAX_BAR_UNITS = 20;

/**
 * Format a wrong-answer rate as a whole-number percentage, e.g. 0.29 -> "29%".
 *
 * @param {number} rate  a fraction between 0 and 1
 * @returns {string}
 */
function formatPercent(rate) {
  return `${Math.round(rate * 100)}%`;
}

/**
 * Build the text bar for one row: a run of '#' whose length is proportional to
 * the wrong-answer rate, padded with '-' to the full width so the bar's shape
 * is readable even for a low rate.
 *
 * @param {number} rate  a fraction between 0 and 1
 * @returns {string}
 */
function buildBar(rate) {
  const filled = Math.round(Math.max(0, Math.min(1, rate)) * MAX_BAR_UNITS);
  return '#'.repeat(filled) + '-'.repeat(MAX_BAR_UNITS - filled);
}

/**
 * Build one row: the plain-text numbers plus the text bar.
 *
 * @param {{ table: number, correct: number, wrong: number, attempts: number, wrongRate: number }} row
 * @returns {HTMLElement}
 */
function buildRow(row) {
  const rowEl = document.createElement('div');
  rowEl.className = 'parent-progress-row';
  rowEl.setAttribute('role', 'listitem');
  rowEl.tabIndex = 0;
  // Colour is not the only signal: the plain-text numbers and the bar carry
  // the same information as the colour.
  rowEl.setAttribute(
    'aria-label',
    `Table ${row.table}: ${row.wrong} wrong of ${row.attempts} answers, ${formatPercent(row.wrongRate)}`,
  );
  rowEl.style.cssText = [
    'display: flex',
    'flex-direction: column',
    'gap: 4px',
    'padding: 10px 14px',
    'border: 2px solid rgba(255,255,255,0.2)',
    'border-radius: 10px',
    'background: rgba(255,255,255,0.06)',
    'outline: none',
  ].join(';');

  // Plain-text numbers, e.g. "7 x — 2 wrong of 7 answers (29%)".
  const label = document.createElement('span');
  label.className = 'parent-progress-label';
  label.textContent = `${row.table} x — ${row.wrong} wrong of ${row.attempts} answers (${formatPercent(row.wrongRate)})`;
  label.style.cssText = [
    'color: #fff',
    `font-size: ${MIN_LABEL_FONT_SIZE}px`,
    'font-weight: 700',
    'user-select: none',
  ].join(';');
  rowEl.appendChild(label);

  // Text bar: '#' for the wrong share, '-' for the rest of the width.
  const bar = document.createElement('span');
  bar.className = 'parent-progress-bar';
  bar.textContent = buildBar(row.wrongRate);
  bar.setAttribute('aria-hidden', 'true');
  bar.style.cssText = [
    'font-family: monospace',
    `font-size: ${MIN_LABEL_FONT_SIZE}px`,
    'letter-spacing: 2px',
    'color: #ffd700',
    'user-select: none',
  ].join(';');
  rowEl.appendChild(bar);

  return rowEl;
}

/**
 * Create the parent progress report overlay.
 *
 * @param {object} options
 * @param {HTMLElement} options.container  element to append the overlay into
 * @param {object|Function} options.tableStats
 *   the per-table statistics: the saved shape ({ [table]: { correct, wrong } })
 *   or a createTableStats() tracker
 * @param {number[]} [options.tables]
 *   the tables to list (needed for a tracker, which keeps its list private);
 *   defaults to the statistics object's own keys
 * @returns {{ element: HTMLElement, show: () => void, hide: () => void, destroy: () => void }}
 */
export function createParentProgressReport({ container, tableStats, tables } = {}) {
  if (!container) {
    throw new TypeError('createParentProgressReport: { container, tableStats } are required');
  }
  if (!tableStats || typeof tableStats !== 'object') {
    throw new TypeError('createParentProgressReport: tableStats must be an object or tracker');
  }

  let destroyed = false;

  // --- Overlay ---
  const element = document.createElement('div');
  element.className = 'parent-progress-report';
  Object.assign(element.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '200',
    display: 'none', // hidden until the parent check passes
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(10, 10, 30, 0.95)',
    gap: '16px',
    padding: '24px',
    overflowY: 'auto',
    userSelect: 'none',
  });

  // --- Heading ---
  const heading = document.createElement('h2');
  heading.textContent = 'Tables to practise';
  heading.style.cssText = [
    'color: #fff',
    `font-size: ${MIN_HEADING_FONT_SIZE}px`,
    'font-weight: 900',
    'margin: 0',
    'user-select: none',
  ].join(';');
  element.appendChild(heading);

  // --- Subtitle: explain what the numbers mean ---
  const subtitle = document.createElement('p');
  subtitle.textContent = 'Sorted by the share of answers that were wrong.';
  subtitle.style.cssText = [
    'color: #ccc',
    `font-size: ${MIN_LABEL_FONT_SIZE}px`,
    'margin: 0',
    'text-align: center',
    'user-select: none',
  ].join(';');
  element.appendChild(subtitle);

  // --- Body: rebuilt from the current stats on every show() ---
  const body = document.createElement('div');
  body.className = 'parent-progress-body';
  body.style.cssText = [
    'display: flex',
    'flex-direction: column',
    'align-items: center',
    'gap: 16px',
    'width: 100%',
  ].join(';');
  element.appendChild(body);

  /**
   * Draw the current ranking into the body. The rows come straight from
   * rankTablesByWrongRate(), so the screen and the ranking can never disagree.
   */
  const render = () => {
    body.textContent = '';

    const ranked = rankTablesByWrongRate(tableStats, { tables });

    if (ranked.length === 0) {
      // Friendly empty state rather than a blank list.
      const empty = document.createElement('p');
      empty.className = 'parent-progress-empty';
      empty.textContent = 'No answers yet — play a level and come back!';
      empty.style.cssText = [
        'color: #ccc',
        `font-size: ${MIN_LABEL_FONT_SIZE}px`,
        'margin: 0',
        'text-align: center',
        'user-select: none',
      ].join(';');
      body.appendChild(empty);
      return;
    }

    const list = document.createElement('div');
    list.className = 'parent-progress-list';
    list.setAttribute('role', 'list');
    list.setAttribute('aria-label', 'Tables sorted by wrong-answer rate, worst first');
    list.style.cssText = [
      'display: flex',
      'flex-direction: column',
      'gap: 10px',
      'width: 100%',
      'max-width: 560px',
    ].join(';');

    for (const row of ranked) {
      list.appendChild(buildRow(row));
    }

    body.appendChild(list);
  };

  render();

  // --- Append overlay ---
  container.appendChild(element);

  /**
   * Show the report, rebuilt from the current statistics. Only the confirmed
   * parent check calls this.
   */
  const show = () => {
    if (destroyed) return;
    render();
    element.style.display = 'flex';
  };

  /** Hide the report. */
  const hide = () => {
    if (!destroyed) {
      element.style.display = 'none';
    }
  };

  /** Remove the report from the DOM. */
  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    element.remove();
  };

  return { element, show, hide, destroy };
}
