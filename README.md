# Times Table Terror 3D

A 3D math adventure game for grade 5 students. Walk a blocky 3D world and beat
bosses by answering multiplication questions (tables 1 to 11) on an on-screen
number pad. Built with [Three.js](https://threejs.org/) and
[Vite](https://vite.dev/); it runs in a web browser with no installs, accounts
or internet needed after the first load.

## Requirements

- Node.js 20.19 or newer (check with `node --version`; ESLint 10 needs it)
- npm (ships with Node.js)

## Getting started

From a clean checkout of the repository:

```sh
npm install
```

## Commands

| Command           | What it does                                                                                                        |
| ----------------- | ------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`     | Starts the Vite dev server with hot reload. Open the URL it prints (usually http://localhost:5173) in your browser. |
| `npm test`        | Runs the test suite once with [Vitest](https://vitest.dev/) and prints the results.                                 |
| `npm run lint`    | Checks code style with [ESLint](https://eslint.org/) and reports any problems.                                      |
| `npm run format`  | Formats all code with [Prettier](https://prettier.io/) so the style stays consistent.                               |
| `npm run build`   | Builds the production bundle into `dist/`.                                                                          |
| `npm run preview` | Serves the built `dist/` bundle locally so you can check the production build.                                      |

## Controls

- **Move:** WASD or the arrow keys.
- **Touch devices:** an on-screen joystick appears in the bottom-left corner
  and holds the same movement actions as the keyboard; it stays hidden on
  devices without a touchscreen.

## Project layout

```
src/
  engine/   Fixed-timestep game loop, input handling, renderer wrapper, asset
            loading, voxel model building, the seeded RNG and the shared
            question engine, and other shared engine helpers
  world/    World building: ground, paths, obstacles and ground-plane collision
  hero/     Hero movement and (later) hero models and animation
  ui/       On-screen UI: touch joystick, number pad, HUD, menus, reward overlay
  audio/    Music and sound effects
  save/     Progress saving in the browser
  levels/   Level definitions and progression
  npc/      Villager NPC model, placement and proximity triggers
  game/     Game wiring, hero list, reward state, M5 handlers, per-table stats
  main.js   Entry point: game content and the game loop, rendered through
            engine/renderer.js
tests/      Vitest test files, one folder per src/ topic (engine/, world/,
            hero/, ui/, audio/, save/) plus setup.js for the test environment
index.html  Page that loads the game
```

Tests run in a simulated browser (jsdom) so DOM-dependent code can be tested;
`tests/setup.js` makes `localStorage` work inside the test environment.

## Notes

- The question engine (`src/engine/questions.js`) now generates every question
  and checks every answer from one shared, tested place, using the seeded RNG
  (`src/engine/rng.js`) so questions are reproducible; boss logic and level
  content arrive in later milestones. The world is the walkable meadow with
  collision against trees and blocks and a third-person follow camera that
  eases toward the hero and pulls in around obstacles (Milestone 2).
- **Adaptive practice (Milestone 7):** tables the player gets wrong show up more
  often. The game tracks per-table correct and wrong counts (`src/game/tableStats.js`)
  and weights the question picker so tables with more wrong answers are drawn more
  often, with a floor to ensure every table still appears. Missing-factor questions
  (e.g. "6 x ? = 42") appear from World 4 onward.
- **Villager rewards (Milestone 6):** finishing a villager's mini-challenge grants
  a reward — coins, a heart refill or a hint token — chosen so each villager has
  one reward type (`src/game/rewards.js`). The reward is shown on screen with a
  short celebratory line (`src/ui/reward.js`). Each villager can only be rewarded
  once per play session.
- **Parent screen (Milestone 9):** the pause menu carries a "Progress report"
  button that lists the tables the child gets wrong most, worst first
  (`src/ui/parent-progress-report.js`). Every row shows the numbers as plain
  text plus a text bar, so colour is never the only signal. The screen sits
  behind the same parent check as reset — the typed-word confirmation from
  `src/ui/parent-confirm.js` — so a child cannot reach it by accident.
- Continuous integration (`.github/workflows/ci.yml`) runs lint, tests and a
  production build on every pull request and on `main`.
- No data leaves your device: the game has no analytics, accounts or network
  calls beyond loading the page itself.
