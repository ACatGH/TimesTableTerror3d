// Victory screen overlay (Milestone 10, issue #56).
//
// A full-screen DOM overlay shown when the player beats a boss. Displays the
// world name, a star rating (1–3 stars drawn as SVG block shapes), and a
// "Continue" button.
//
// Stars are drawn as inline SVG `<polygon>` elements — real block shapes, not
// text stand-ins. Colour is never the only signal: filled stars are gold with
// a solid fill; empty stars are grey with a dashed stroke and a visible
// outline difference.
//
// Pure DOM module: no Three.js, no audio. No new runtime dependencies.
//
// API:
//   createVictoryScreen({ container, worldName, stars, onContinue })
//     -> { element, destroy }

/** Minimum font size for the heading (matching levelComplete.js convention). */
const MIN_HEADING_FONT_SIZE = 56;

/** Minimum font size for the star label. */
const MIN_LABEL_FONT_SIZE = 32;

/** Minimum button size in px (matching numberpad.js convention). */
const MIN_BUTTON_SIZE = 64;

/**
 * Build an SVG star element (a 5-pointed star polygon).
 *
 * @param {boolean} filled  true for a gold filled star, false for a grey empty star
 * @param {number} size     the SVG width and height in px
 * @returns {SVGElement}
 */
function buildStar(filled, size) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.display = 'block';

  // 5-pointed star polygon points (centred in a 24×24 viewBox).
  const points = '12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26';

  const polygon = document.createElementNS(NS, 'polygon');
  polygon.setAttribute('points', points);

  if (filled) {
    polygon.setAttribute('fill', '#ffd700');
    polygon.setAttribute('stroke', '#b8860b');
    polygon.setAttribute('stroke-width', '1.5');
  } else {
    polygon.setAttribute('fill', 'none');
    polygon.setAttribute('stroke', '#888888');
    polygon.setAttribute('stroke-width', '2');
    polygon.setAttribute('stroke-dasharray', '3,2');
  }

  svg.appendChild(polygon);
  return svg;
}

/**
 * Create the victory screen overlay.
 *
 * @param {object} options
 * @param {HTMLElement} options.container   element to append the overlay into
 * @param {string} options.worldName        the name of the completed world
 * @param {1|2|3} options.stars             the star count to display (1, 2 or 3)
 * @param {() => void} options.onContinue   called when the player clicks Continue
 * @returns {{ element: HTMLElement, destroy: () => void }}
 * @throws {TypeError} when required options are missing or invalid
 */
export function createVictoryScreen({ container, worldName, stars, onContinue } = {}) {
  if (!container) {
    throw new TypeError('createVictoryScreen: { container, worldName, stars, onContinue } are required');
  }
  if (typeof worldName !== 'string') {
    throw new TypeError('createVictoryScreen: worldName must be a string');
  }
  if (!Number.isInteger(stars) || stars < 1 || stars > 3) {
    throw new TypeError('createVictoryScreen: stars must be an integer 1, 2 or 3');
  }
  if (typeof onContinue !== 'function') {
    throw new TypeError('createVictoryScreen: onContinue must be a function');
  }

  let destroyed = false;

  // --- Overlay ---
  const overlay = document.createElement('div');
  overlay.className = 'victory-screen';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-label', 'Level complete');
  Object.assign(overlay.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '200',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(10, 10, 30, 0.92)',
    gap: '24px',
  });

  // --- Heading ---
  const heading = document.createElement('h1');
  heading.textContent = 'Level Complete!';
  heading.style.cssText = [
    `color: #ffd700`,
    `font-size: ${MIN_HEADING_FONT_SIZE}px`,
    'font-weight: 900',
    'margin: 0',
    'letter-spacing: 2px',
    'text-shadow: 0 4px 12px #000a',
    'user-select: none',
  ].join(';');
  overlay.appendChild(heading);

  // --- World name ---
  const worldLabel = document.createElement('p');
  worldLabel.textContent = `${worldName} conquered!`;
  worldLabel.style.cssText = [
    'color: #ccc',
    'font-size: 28px',
    'margin: 0',
    'user-select: none',
  ].join(';');
  overlay.appendChild(worldLabel);

  // --- Star row ---
  const starRow = document.createElement('div');
  starRow.className = 'victory-stars';
  starRow.setAttribute('aria-label', `${stars} star${stars !== 1 ? 's' : ''} earned`);
  Object.assign(starRow.style, {
    display: 'flex',
    gap: '16px',
    alignItems: 'center',
    justifyContent: 'center',
  });

  const STAR_SIZE = 64;
  for (let i = 1; i <= 3; i++) {
    const star = buildStar(i <= stars, STAR_SIZE);
    star.dataset.starIndex = String(i);
    star.dataset.filled = String(i <= stars);
    starRow.appendChild(star);
  }
  overlay.appendChild(starRow);

  // --- Star label (text signal — colour is never the only signal) ---
  const starLabel = document.createElement('p');
  starLabel.className = 'victory-star-label';
  starLabel.textContent = stars === 1 ? '1 star' : `${stars} stars!`;
  starLabel.style.cssText = [
    'color: #fff',
    `font-size: ${MIN_LABEL_FONT_SIZE}px`,
    'font-weight: 700',
    'margin: 0',
    'user-select: none',
  ].join(';');
  overlay.appendChild(starLabel);

  // --- Continue button ---
  const btn = document.createElement('button');
  btn.className = 'victory-continue-btn';
  btn.type = 'button';
  btn.textContent = 'Continue';
  btn.setAttribute('aria-label', 'Continue to the next world');
  btn.style.cssText = [
    `min-width: ${MIN_BUTTON_SIZE}px`,
    `min-height: ${MIN_BUTTON_SIZE / 2}px`,
    'padding: 16px 48px',
    'background: rgba(255,255,255,0.12)',
    'border: 3px solid rgba(255,255,255,0.4)',
    'border-radius: 16px',
    'color: #fff',
    'font-size: 32px',
    'font-weight: 700',
    'cursor: pointer',
    'user-select: none',
    'transition: background 0.15s, border-color 0.15s',
  ].join(';');

  const handleContinue = () => {
    if (destroyed) return;
    onContinue();
  };

  btn.addEventListener('click', handleContinue);

  // Keyboard: Enter or Space fires the button.
  const onKeyDown = (e) => {
    if (destroyed) return;
    if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      handleContinue();
    }
  };
  document.addEventListener('keydown', onKeyDown);

  // Hover effect.
  btn.addEventListener('mouseenter', () => {
    if (!destroyed) {
      btn.style.background = 'rgba(255,255,255,0.22)';
      btn.style.borderColor = 'rgba(255,255,255,0.7)';
    }
  });
  btn.addEventListener('mouseleave', () => {
    if (!destroyed) {
      btn.style.background = 'rgba(255,255,255,0.12)';
      btn.style.borderColor = 'rgba(255,255,255,0.4)';
    }
  });

  overlay.appendChild(btn);
  container.appendChild(overlay);

  // Focus the button so keyboard users can immediately press Enter/Space.
  btn.focus();

  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    document.removeEventListener('keydown', onKeyDown);
    overlay.remove();
  };

  return { element: overlay, destroy };
}