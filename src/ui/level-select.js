// Level select map (Milestone 10, issue #55).
//
// A full-screen overlay showing the six worlds as a grid of cards. Unlocked
// worlds have a "Play" button; locked worlds show a lock icon and their
// button is disabled. Clicking a locked world does nothing.
//
// Pure DOM module: no Three.js, no audio. No new runtime dependencies.
//
// API:
//   createLevelSelect({ container, worldState, onWorldSelect })
//     -> { element, destroy }

import { WORLD_DEFS } from '../levels/worlds.js';

/**
 * Build an SVG lock icon (a padlock shape, not an emoji).
 *
 * @param {number} size  width and height in px
 * @returns {SVGElement}
 */
function buildLockIcon(size) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.display = 'block';

  // Lock body (rectangle).
  const body = document.createElementNS(NS, 'rect');
  body.setAttribute('x', '5');
  body.setAttribute('y', '11');
  body.setAttribute('width', '14');
  body.setAttribute('height', '11');
  body.setAttribute('rx', '2');
  body.setAttribute('fill', '#888');
  body.setAttribute('stroke', '#666');
  body.setAttribute('stroke-width', '1.5');
  svg.appendChild(body);

  // Shackle (arc).
  const shackle = document.createElementNS(NS, 'path');
  shackle.setAttribute('d', 'M8 11V7a4 4 0 0 1 8 0v4');
  shackle.setAttribute('fill', 'none');
  shackle.setAttribute('stroke', '#888');
  shackle.setAttribute('stroke-width', '2.5');
  shackle.setAttribute('stroke-linecap', 'round');
  svg.appendChild(shackle);

  // Keyhole.
  const hole = document.createElementNS(NS, 'circle');
  hole.setAttribute('cx', '12');
  hole.setAttribute('cy', '16');
  hole.setAttribute('r', '2');
  hole.setAttribute('fill', '#555');
  svg.appendChild(hole);

  return svg;
}

/**
 * Create the level select overlay.
 *
 * @param {object} options
 * @param {HTMLElement} options.container            Element to append the overlay into.
 * @param {{ isUnlocked: (worldId: number) => boolean }} options.worldState
 *   World state object with an isUnlocked method.
 * @param {(worldId: number) => void} options.onWorldSelect
 *   Called with the world id when the player selects an unlocked world.
 * @returns {{ element: HTMLElement, destroy: () => void }}
 * @throws {TypeError} when required options are missing or invalid
 */
export function createLevelSelect({ container, worldState, onWorldSelect } = {}) {
  if (!container) {
    throw new TypeError('createLevelSelect: { container, worldState, onWorldSelect } are required');
  }
  if (!worldState || typeof worldState.isUnlocked !== 'function') {
    throw new TypeError('createLevelSelect: worldState must have an isUnlocked method');
  }
  if (typeof onWorldSelect !== 'function') {
    throw new TypeError('createLevelSelect: onWorldSelect must be a function');
  }

  let destroyed = false;

  // --- Overlay ---
  const overlay = document.createElement('div');
  overlay.className = 'level-select';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-label', 'Level select');
  Object.assign(overlay.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '250',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(10, 10, 30, 0.95)',
    gap: '32px',
  });

  // --- Heading ---
  const heading = document.createElement('h1');
  heading.textContent = 'Choose a World';
  heading.style.cssText = [
    'color: #fff',
    'font-size: 40px',
    'font-weight: 900',
    'margin: 0',
    'letter-spacing: 2px',
    'text-shadow: 0 4px 12px #000a',
    'user-select: none',
  ].join(';');
  overlay.appendChild(heading);

  // --- World grid ---
  const grid = document.createElement('div');
  grid.className = 'level-world-grid';
  Object.assign(grid.style, {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '20px',
    padding: '0 24px',
    maxWidth: '700px',
  });
  overlay.appendChild(grid);

  // Track focus index for keyboard navigation.
  let focusIndex = 0;
  const cards = [];

  const focusCard = (index) => {
    focusIndex = index;
    cards.forEach((card, i) => {
      if (i === index) {
        card.style.outline = '3px solid #ffd700';
        card.style.outlineOffset = '3px';
        card.setAttribute('aria-current', 'true');
      } else {
        card.style.removeProperty('outline');
        card.removeAttribute('aria-current');
      }
    });
    cards[index].focus();
  };

  const selectWorld = (worldId, isLocked) => {
    if (destroyed || isLocked) return;
    onWorldSelect(worldId);
    destroy();
  };

  for (let i = 0; i < WORLD_DEFS.length; i++) {
    const world = WORLD_DEFS[i];
    const unlocked = worldState.isUnlocked(world.id);

    // --- Card ---
    const card = document.createElement('div');
    card.className = 'level-world-card';
    card.dataset.world = String(world.id);
    card.setAttribute('tabindex', '0');
    card.setAttribute('role', 'button');
    card.setAttribute('aria-label', unlocked
      ? `Play ${world.name}`
      : `${world.name} — locked`);
    Object.assign(card.style, {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: '12px',
      padding: '20px',
      background: unlocked ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.03)',
      border: `3px solid ${unlocked ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.1)'}`,
      borderRadius: '16px',
      cursor: unlocked ? 'pointer' : 'not-allowed',
      opacity: unlocked ? '1' : '0.6',
      transition: 'background 0.15s, border-color 0.15s',
      userSelect: 'none',
      position: 'relative',
    });

    // World number label.
    const worldNum = document.createElement('span');
    worldNum.textContent = `World ${world.id}`;
    worldNum.style.cssText = [
      'color: #aaa',
      'font-size: 14px',
      'font-weight: 600',
      'text-transform: uppercase',
      'letter-spacing: 1px',
    ].join(';');
    card.appendChild(worldNum);

    // World name.
    const worldName = document.createElement('span');
    worldName.textContent = world.name;
    worldName.style.cssText = [
      'color: #fff',
      'font-size: 24px',
      'font-weight: 700',
    ].join(';');
    card.appendChild(worldName);

    // Play button — always rendered, disabled for locked worlds.
    const playBtn = document.createElement('button');
    playBtn.className = 'level-play-btn';
    playBtn.type = 'button';
    playBtn.textContent = 'Play';
    playBtn.setAttribute('aria-label', unlocked
      ? `Play ${world.name}`
      : `${world.name} — locked`);
    if (unlocked) {
      playBtn.style.cssText = [
        'min-width: 80px',
        'min-height: 40px',
        'padding: 8px 24px',
        'background: rgba(80, 200, 120, 0.3)',
        'border: 2px solid rgba(80, 200, 120, 0.6)',
        'border-radius: 8px',
        'color: #fff',
        'font-size: 18px',
        'font-weight: 700',
        'cursor: pointer',
        'user-select: none',
      ].join(';');

      playBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        selectWorld(world.id, false);
      });
    } else {
      // Disabled state for locked worlds.
      playBtn.disabled = true;
      playBtn.style.cssText = [
        'min-width: 80px',
        'min-height: 40px',
        'padding: 8px 24px',
        'background: rgba(255, 255, 255, 0.05)',
        'border: 2px solid rgba(255, 255, 255, 0.15)',
        'border-radius: 8px',
        'color: #999',
        'font-size: 18px',
        'font-weight: 700',
        'cursor: not-allowed',
        'user-select: none',
        'opacity: 0.5',
      ].join(';');
    }
    card.appendChild(playBtn);

    if (!unlocked) {
      // Lock icon overlay.
      const lockIcon = buildLockIcon(40);
      lockIcon.style.marginTop = '4px';
      card.appendChild(lockIcon);

      const lockLabel = document.createElement('span');
      lockLabel.textContent = 'Locked';
      lockLabel.style.cssText = [
        'color: #888',
        'font-size: 16px',
        'font-weight: 600',
      ].join(';');
      card.appendChild(lockLabel);
    }

    // Click on the card itself (not just the button).
    card.addEventListener('click', () => {
      if (!destroyed) selectWorld(world.id, !unlocked);
    });

    // Hover effect for unlocked cards.
    if (unlocked) {
      card.addEventListener('mouseenter', () => {
        if (!destroyed) {
          card.style.background = 'rgba(255,255,255,0.14)';
          card.style.borderColor = 'rgba(255,255,255,0.5)';
        }
      });
      card.addEventListener('mouseleave', () => {
        if (!destroyed) {
          card.style.background = 'rgba(255,255,255,0.08)';
          card.style.borderColor = 'rgba(255,255,255,0.3)';
        }
      });
    }

    cards.push(card);
    grid.appendChild(card);
  }

  // Set initial focus to the first card.
  focusCard(0);

  // --- Keyboard navigation ---
  const onKeyDown = (e) => {
    if (destroyed) return;
    const len = cards.length;

    if (e.code === 'ArrowRight' || e.code === 'ArrowDown') {
      e.preventDefault();
      focusCard((focusIndex + 1) % len);
    } else if (e.code === 'ArrowLeft' || e.code === 'ArrowUp') {
      e.preventDefault();
      focusCard((focusIndex - 1 + len) % len);
    } else if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      const world = WORLD_DEFS[focusIndex];
      const unlocked = worldState.isUnlocked(world.id);
      selectWorld(world.id, !unlocked);
    }
  };

  document.addEventListener('keydown', onKeyDown);

  // --- Append overlay ---
  container.appendChild(overlay);

  // --- Destroy ---
  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    document.removeEventListener('keydown', onKeyDown);
    overlay.remove();
  };

  return { element: overlay, destroy };
}