// Per-world theme data (Milestone 7, issue #46).
//
// Pure module: no DOM, no Three.js, no runtime dependencies.
//
// WORLD_THEMES: a record keyed by world id (1–6), each value containing:
//   ground  — hex color number for the ground plane
//   sky     — hex color number for the sky background and fog
//   props   — array of block-style prop descriptors (type, color, size hints)
//
// getThemeForWorld(worldId): returns the theme for a given world id,
//   or null for an unknown id. This is the world selector hook.

/**
 * The six world themes, keyed by world id.
 *
 * Each theme has:
 *   ground  {number}   hex color for the ground plane
 *   sky     {number}   hex color for the sky background and fog
 *   props   {Array}    block-style prop descriptors for the level builder
 *
 * Props are data-only descriptors; the actual Three.js mesh construction
 * lives in the level builder (src/world/level.js).
 *
 * @type {Record<number, {
 *   ground: number,
 *   sky: number,
 *   props: Array<{
 *     type: string,
 *     color: number,
 *     accent?: number,
 *     width?: number,
 *     height?: number,
 *     depth?: number,
 *     count?: number,
 *     collider?: 'circle' | 'box' | 'none',
 *   }>,
 * }>}
 */
export const WORLD_THEMES = {
  1: {
    ground: 0x6abf4b, // meadow green
    sky: 0x87ceeb, // sky blue
    props: [
      { type: 'tree', color: 0x8b5a2b, accent: 0x2e8b3a, width: 0.6, height: 2, depth: 0.6, count: 40, collider: 'circle' },
      { type: 'stone', color: 0x8d99ae, width: 1.8, height: 1.2, depth: 1.8, count: 5, collider: 'box' },
    ],
  },
  2: {
    ground: 0x4a7c3f, // dark forest green
    sky: 0x6b8e9f, // gray-blue
    props: [
      { type: 'tree', color: 0x5c3a1a, accent: 0x1e6b2a, width: 0.7, height: 3, depth: 0.7, count: 50, collider: 'circle' },
      { type: 'bush', color: 0x2d5a1e, width: 1.2, height: 0.8, depth: 1.2, count: 15, collider: 'circle' },
    ],
  },
  3: {
    ground: 0xdecba4, // sand
    sky: 0xf4a460, // sandy sky
    props: [
      { type: 'cactus', color: 0x2e8b57, width: 0.6, height: 2.5, depth: 0.6, count: 25, collider: 'circle' },
      { type: 'rock', color: 0xa0876c, width: 1.5, height: 1.0, depth: 1.5, count: 10, collider: 'box' },
    ],
  },
  4: {
    ground: 0xd4e6f1, // pale ice blue
    sky: 0xb0c4de, // light steel
    props: [
      { type: 'ice_block', color: 0xa8d8ea, width: 1.5, height: 2, depth: 1.5, count: 20, collider: 'box' },
      { type: 'ice_spike', color: 0xc8e6f5, width: 0.5, height: 3, depth: 0.5, count: 15, collider: 'circle' },
    ],
  },
  5: {
    ground: 0x5c4033, // dark volcanic brown
    sky: 0x8b0000, // dark red
    props: [
      { type: 'lava_rock', color: 0x3c2010, accent: 0xff4500, width: 1.5, height: 1.5, depth: 1.5, count: 20, collider: 'box' },
      { type: 'obsidian', color: 0x1a1a2e, width: 1.0, height: 2.5, depth: 1.0, count: 10, collider: 'circle' },
    ],
  },
  6: {
    ground: 0xf5f5f5, // cloud white
    sky: 0x87ceeb, // bright sky
    props: [
      { type: 'cloud', color: 0xffffff, width: 3, height: 1, depth: 2, count: 12, collider: 'none' },
      { type: 'castle_wall', color: 0x808080, width: 2, height: 4, depth: 1, count: 8, collider: 'box' },
    ],
  },
};

/**
 * Get the theme for a given world id.
 *
 * @param {number} worldId  the world identifier (1–6)
 * @returns {{ ground: number, sky: number, props: Array } | null}
 *   the theme, or null if the world id is unknown
 */
export function getThemeForWorld(worldId) {
  return WORLD_THEMES[worldId] ?? null;
}