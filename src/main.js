// Entry point: shows the start screen, then starts the game with the chosen
// hero. The hero is selected on the start screen (issue #27); the ?hero= URL
// parameter (issue #24) is kept as a fallback for direct URL access and skips
// the start screen entirely.
//
// Milestone 5 (issue #42): the onContinue callback is wired so the
// level-complete overlay's Continue button reloads the page. M9 will replace
// the reload with proper world navigation.

import { createStartScreen } from './ui/start.js';
import { startGame, resolveHeroName } from './game/wire.js';
import { heroBuilderMap } from './game/heroes.js';

const builders = heroBuilderMap();

/**
 * Wire the onContinue callback for the level-complete overlay.
 *
 * For now, reloading the page is the fallback. M9 will replace this with
 * proper world navigation (level select, save/load, etc.).
 */
function onLevelComplete() {
  window.location.reload();
}

// Check the ?hero= URL parameter first (issue #24 fallback).
const heroFromUrl = resolveHeroName(window.location.search, builders);
if (heroFromUrl) {
  // ?hero= was present and valid — skip the start screen entirely.
  startGame(heroFromUrl, {
    container: document.getElementById('game'),
    heroBuilders: builders,
    onContinue: onLevelComplete,
  });
} else {
  // No ?hero= parameter: show the start screen.
  const screen = createStartScreen({
    onSelect(heroName) {
      screen.destroy();
      startGame(heroName, {
        container: document.getElementById('game'),
        heroBuilders: builders,
        onContinue: onLevelComplete,
      });
    },
  });
}