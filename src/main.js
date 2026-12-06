// Entry point: shows the title screen, then the level select map, then the
// hero select, then starts the game. The ?hero= URL parameter (issue #24) is
// kept as a fallback for direct URL access and skips all screens.
//
// Milestone 10 (issue #55): the title screen leads to the level select map,
// which leads to the hero select. The onContinue callback is wired so the
// victory screen's Continue button reloads the page.

import { createTitleScreen } from './ui/title-screen.js';
import { createLevelSelect } from './ui/level-select.js';
import { createStartScreen } from './ui/start.js';
import { startGame, resolveHeroName } from './game/wire.js';
import { heroBuilderMap } from './game/heroes.js';
import { createWorldState } from './levels/worlds.js';

const builders = heroBuilderMap();

/**
 * Wire the onContinue callback for the victory overlay.
 *
 * For now, reloading the page is the fallback. A future milestone will
 * replace this with proper world navigation.
 */
function onLevelComplete() {
  window.location.reload();
}

/**
 * Show the hero select screen and start the game with the chosen hero
 * and world.
 *
 * @param {number} worldId  the world to load
 */
function showHeroSelect(worldId) {
  const screen = createStartScreen({
    container: document.getElementById('game'),
    onSelect(heroName) {
      screen.destroy();
      startGame(heroName, {
        container: document.getElementById('game'),
        heroBuilders: builders,
        onContinue: onLevelComplete,
        worldId,
      });
    },
  });
}

/**
 * Show the level select map. When the player picks a world, show the
 * hero select.
 *
 * @param {object} worldState  the world state
 */
function showLevelSelect(worldState) {
  const levelSelect = createLevelSelect({
    container: document.getElementById('game'),
    worldState,
    onWorldSelect(worldId) {
      levelSelect.destroy();
      showHeroSelect(worldId);
    },
  });
}

// Check the ?hero= URL parameter first (issue #24 fallback).
const heroFromUrl = resolveHeroName(window.location.search, builders);
if (heroFromUrl) {
  // ?hero= was present and valid — skip all screens entirely.
  startGame(heroFromUrl, {
    container: document.getElementById('game'),
    heroBuilders: builders,
    onContinue: onLevelComplete,
  });
} else {
  // No ?hero= parameter: show the title screen first.
  const worldState = createWorldState();

  const titleScreen = createTitleScreen({
    container: document.getElementById('game'),
    onStart() {
      titleScreen.destroy();
      showLevelSelect(worldState);
    },
  });
}