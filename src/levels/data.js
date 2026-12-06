// Level data format and world definitions (Milestone 7, issue #45).
//
// Pure module: no DOM, no Three.js, no runtime dependencies.
//
// LEVELS is the single source of truth for all six worlds. Each entry is a
// plain data object describing one world. This module owns the data format;
// the loader (src/levels/loader.js) reads and validates it.
//
// Fields per world:
//   id            {number}       world identifier (1–6)
//   name          {string}       display name
//   nextId        {number|null}  id of the next world; null for the last world
//   tables        {number[]}     multiplication tables to practice (each 1–11)
//   bossHealth    {number}       max health for the world's boss (positive integer)
//   theme         {object}       { ground: number, sky: number } hex colors
//   musicKey      {string}       key for the world's background music track
//   bossMusicKey  {string}       key for the boss fight music track

/**
 * The six worlds in order, each described as a plain data object.
 *
 * Table sets follow the difficulty curve from VISION.md:
 *   World 1 (Meadow):     tables 1, 2, 5, 10
 *   World 2 (Forest):     tables 3, 4
 *   World 3 (Desert):     tables 6, 7
 *   World 4 (Ice):        tables 8, 9
 *   World 5 (Volcano):    table 11 plus review of 1–10
 *   World 6 (Sky Castle): all tables 1–11 mixed
 *
 * @type {Array<{
 *   id: number,
 *   name: string,
 *   nextId: number|null,
 *   tables: number[],
 *   bossHealth: number,
 *   theme: { ground: number, sky: number },
 *   musicKey: string,
 *   bossMusicKey: string,
 * }>}
 */
export const LEVELS = [
  {
    id: 1,
    name: 'Meadow',
    nextId: 2,
    tables: [1, 2, 5, 10],
    bossHealth: 100,
    theme: { ground: 0x6abf4b, sky: 0x87ceeb },
    musicKey: 'meadow',
    bossMusicKey: 'boss',
  },
  {
    id: 2,
    name: 'Forest',
    nextId: 3,
    tables: [3, 4],
    bossHealth: 120,
    theme: { ground: 0x4a7c3f, sky: 0x6b8e9f },
    musicKey: 'forest',
    bossMusicKey: 'boss',
  },
  {
    id: 3,
    name: 'Desert',
    nextId: 4,
    tables: [6, 7],
    bossHealth: 140,
    theme: { ground: 0xdecba4, sky: 0xf4a460 },
    musicKey: 'desert',
    bossMusicKey: 'boss',
  },
  {
    id: 4,
    name: 'Ice',
    nextId: 5,
    tables: [8, 9],
    bossHealth: 160,
    theme: { ground: 0xd4e6f1, sky: 0xb0c4de },
    musicKey: 'ice',
    bossMusicKey: 'boss',
  },
  {
    id: 5,
    name: 'Volcano',
    nextId: 6,
    tables: [11, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    bossHealth: 180,
    theme: { ground: 0x5c4033, sky: 0x8b0000 },
    musicKey: 'volcano',
    bossMusicKey: 'boss',
  },
  {
    id: 6,
    name: 'Sky Castle',
    nextId: null,
    tables: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    bossHealth: 200,
    theme: { ground: 0xf5f5f5, sky: 0x87ceeb },
    musicKey: 'skycastle',
    bossMusicKey: 'boss',
  },
];