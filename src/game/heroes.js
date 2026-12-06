// Single source of truth for the hero list (issue #27).
//
// Both the start screen (src/ui/start.js) and the game wiring
// (src/game/wire.js) import from here so the hero names, labels and builders
// can never drift apart.

import { buildRubarb } from '../hero/rubarb.js';
import { buildChickaletta } from '../hero/chickaletta.js';

/**
 * The default hero list, in display order.
 *
 * Each entry has:
 *   name   — the hero key used in URLs and onSelect callbacks
 *   build  — a factory that returns the voxel model { group, dispose }
 *   label  — the human-readable display name
 *
 * @type {Array<{ name: string, build: () => object, label: string }>}
 */
export const HEROES = [
  { name: 'rubarb', build: buildRubarb, label: 'Rubarb' },
  { name: 'chickaletta', build: buildChickaletta, label: 'Chickaletta' },
];

/**
 * Build a lookup map from hero name to builder, derived from HEROES.
 *
 * @returns {Record<string, { build: () => object, label: string }>}
 */
export function heroBuilderMap() {
  const map = {};
  for (const hero of HEROES) {
    map[hero.name] = { build: hero.build, label: hero.label };
  }
  return map;
}