// Game wiring: connects a hero name to the game loop and meadow (issues #27, #42).
//
// This module is the testable seam between the start screen and the game.
// It exports two functions:
//   - startGame(heroName, { container }) — builds the full game scene
//   - resolveHeroName(search, builders)  — parses ?hero= from a URL string
//
// Both are pure (no module-level side effects), so tests can import and call
// them directly. main.js is the only place that runs the boot sequence.
//
// Milestone 5 (issue #40): the meadow boss is built and placed in the scene
// with a health bar. The answer flow's celebrate callback calls
// applyAnswerResult to deal damage on correct answers; wrong answers do not
// damage the boss.
//
// Milestone 5 (issue #42): when the boss is defeated, the level-complete event
// fires, the next world is unlocked in the in-memory world state, and a
// level-complete overlay is shown. The returned object exposes worldState,
// isLevelComplete(), and continueToNextWorld() so the caller can wire the
// overlay's Continue button.
//
// Milestone 5 (issue #41): hearts, boss attack animation and kind retry.
// Wrong answers remove one heart and trigger the HURT animation. When hearts
// reach 0 the retry screen appears; clicking "Try Again" refills hearts and
// restarts the boss fight. Progress is never lost.
//
// Milestone 6 (issue #43): a villager NPC is placed in the meadow with a
// proximity trigger. Walking up to the villager starts a mini-challenge of
// 1–3 questions from the question engine.
//
// Milestone 6 (issue #44): completing the mini-challenge grants a reward
// (coins, heart refill or hint token) based on the villager's index, and
// shows a celebratory overlay. Each villager can only be rewarded once.
//
// The returned object exposes rewardState, rewardOverlay, and
// completeVillagerChallenge() so the caller can wire the reward flow.
//
// Milestone 9 (issue #53): a pause menu with a "Reset progress" option
// behind a parent confirmation (typed-word check). The pause menu is
// created and exposed on the returned object so tests and callers can
// verify the reset flow.
//
// Milestone 9 (issue #54): the same pause menu also carries a "Progress
// report" button, behind the same typed-word parent check, which reveals the
// parent screen listing the tables the child gets wrong most
// (src/ui/parent-progress-report.js). It is exposed on the returned object as
// parentProgressReport.
//
// Milestone 10 (issue #56): a global wrong-answer counter tracks all wrong
// answers across the entire boss fight (not reset on retry). When the boss
// is defeated, the victory screen shows 1–3 stars based on the mistake count
// using the thresholds from src/game/stars.js.

import * as THREE from 'three';
import { buildMeadow, buildWorldLevel } from '../world/level.js';
import { getThemeForWorld } from '../world/themes.js';
import { stepHero } from '../hero/movement.js';
import { createHeroFacing } from '../hero/facing.js';
import { createInput } from '../engine/input.js';
import { createJoystick } from '../ui/joystick.js';
import { createGameRenderer } from '../engine/renderer.js';
import { createGameLoop } from '../engine/loop.js';
import { createFollowCamera } from '../engine/follow-camera.js';
import { createAnimationController, ANIMATION_STATES } from '../hero/animation.js';
import { heroBuilderMap } from './heroes.js';
import { buildMeadowBoss } from '../boss/model.js';
import { createBossHealth, applyAnswerResult, applyAnswerResultWithHearts } from '../boss/health.js';
import { createHealthBar } from '../boss/healthbar.js';
import { createBossTimer } from '../boss/timer.js';
import { createTimerBar } from '../ui/timerbar.js';
import { placeVillager } from '../npc/placement.js';
import { generateMiniChallenge } from '../npc/proximity.js';
import { createSeededRng } from '../engine/rng.js';
import { WORLD_DEFS, createWorldState, createLevelCompleteEvent, getWorldTables } from '../levels/worlds.js';
import { loadLevel } from '../levels/loader.js';
import { createVictoryScreen } from '../ui/victory.js';
import { starsForMistakes } from './stars.js';
import { createTableStats } from './tableStats.js';
import { createHearts } from '../boss/hearts.js';
import { createRetryScreen } from '../ui/retry.js';
import { createRewardOverlay } from '../ui/reward.js';
import { createRewardState } from './rewards.js';
import { createWrongAnswerHandler, createCorrectAnswerHandler, createRetryHandler } from './m5-handlers.js';
import { createAudioManager } from '../audio/manager.js';
import { createMusicPlayer } from '../audio/music.js';
import { createAudioControls } from '../ui/audio-controls.js';
import { createSfxManager, SFX_KEYS } from '../audio/sfx.js';
import { createNumberPad } from '../ui/numberpad.js';
import { createPauseMenu } from '../ui/pause-menu.js';
import { createParentProgressReport } from '../ui/parent-progress-report.js';
import { resetProgress } from '../save/index.js';
import { createFrameCounter, isDebugEnabled } from '../engine/debug.js';
import { checkAnswer, generateQuestion } from '../engine/questions.js';
import { createQuestionView, ANSWER_REVEAL_SECONDS } from '../ui/question-view.js';
import { faceHero } from '../npc/facing.js';

// The meadow boss's position in the world: far enough from the spawn to not
// block the player, but close enough to be visible. Placed off the dirt path
// (|z| >= 3) so it doesn't interfere with the path.
export const BOSS_POSITION = { x: 2, z: 7 };

// Walking within this distance of the boss starts the boss fight (issue #87).
const BOSS_TRIGGER_RANGE = 4;

// Boss damage per correct answer. The max health comes from the level data
// (src/levels/data.js) so it scales with world number (M7, issue #48).
const BOSS_DAMAGE_CHUNK = 25;

// Worlds 4 and later get an optional boss timer (M7, issue #48).
const TIMER_MIN_WORLD = 4;
const TIMER_DURATION_SECONDS = 120; // 2 minutes, gentle

// The villager's position in the world: off the dirt path (|z| >= 3), clear
// of the boss and the spawn, and clear of tree canopies so it is visible
// (issue #88). Placed to the west of the spawn so the player can discover it.
export const VILLAGER_POSITION = { x: -18, z: -6 };

// The villager's proximity trigger range.
const VILLAGER_RANGE = 3;

// The tables used for the villager's mini-challenge (World 1: tables 1, 2, 5, 10).
const VILLAGER_TABLES = [1, 2, 5, 10];

/**
 * Resolve the hero name from a URL query string, falling back to null.
 *
 * Used by main.js to check the ?hero= parameter (issue #24). Returns the
 * hero name if it matches a known builder, or null otherwise.
 *
 * @param {string} search  e.g. window.location.search
 * @param {Record<string, { build: () => object, label: string }>} builders
 * @returns {string|null}
 */
export function resolveHeroName(search, builders) {
  const requested = new URLSearchParams(search).get('hero');
  if (requested && Object.hasOwn(builders, requested)) {
    return requested;
  }
  return null;
}

/**
 * Start the game with the given hero.
 *
 * Builds the full scene: renderer, meadow, hero, boss, camera, input and game
 * loop. This is the function called when the player picks a hero on the start
 * screen, or immediately when ?hero= is present in the URL.
 *
 * The meadow boss is placed in the scene with a health bar. The returned
 * object exposes the boss health controller and the applyAnswerResult hook so
 * the answer flow can deal damage on correct answers.
 *
 * When the boss is defeated (health reaches 0), the level-complete event fires,
 * the next world is unlocked in the in-memory world state, and a level-complete
 * overlay is shown. The returned object exposes worldState, isLevelComplete(),
 * and continueToNextWorld() so the caller can wire the overlay's Continue button.
 *
 * @param {string} heroName  'rubarb' or 'chickaletta'
 * @param {object} [options]
 * @param {HTMLElement} [options.container]  element the canvas is appended to
 * @param {Record<string, { build: () => object, label: string }>} [options.heroBuilders]
 *   hero name → builder map; defaults to heroBuilderMap()
 * @param {() => void} [options.onContinue]  called when the player clicks Continue
 *   on the level-complete overlay; defaults to a no-op
 * @param {number} [options.worldId]  which world to load (1–6); defaults to 1
 * @param {number} [options.villagerIndex]  the villager's reward index (0-based);
 *   defaults to 0. Determines the reward type (index % 3).
 * @returns {{
 *   loop: object,
 *   renderer: object,
 *   scene: object,
 *   bossHealth: object,
 *   applyAnswerResult: function,
 *   worldState: object,
 *   isLevelComplete: () => boolean,
 *   continueToNextWorld: () => void,
 *   villager: object,
 *   getActiveChallenge: () => object|null,
 *   endVillagerChallenge: () => void,
 *   startVillagerChallenge: (questionCount: number) => void,
 *   rewardState: object,
 *   rewardOverlay: object,
 *   recordVillagerAnswer: () => void,
 *   pauseMenu: object,
 *   parentProgressReport: object,
 *   destroy: () => void,
 * }} for cleanup
 */
export function startGame(heroName, {
  container = document.body,
  heroBuilders = heroBuilderMap(),
  onContinue,
  worldId = 1,
  villagerIndex = 0,
} = {}) {
  const builder = heroBuilders[heroName];
  if (!builder) {
    throw new Error(`startGame: unknown hero "${heroName}"`);
  }

  // Build the hero first — validates the hero name and gives us the model
  // before the expensive renderer setup.
  const hero = builder.build();

  // The renderer wrapper owns the renderer, scene, camera and canvas, and
  // keeps them in sync with window resizes (issue #9).
  const { renderer, scene, camera } = createGameRenderer({ container });

  // --- Milestone 10: Debug frame-time counter (issue #57) ---
  // Only created when ?debug=true is present. Zero overhead in production.
  const debugEnabled = isDebugEnabled(window.location.search);
  const frameCounter = debugEnabled
    ? createFrameCounter({
        container,
        getDrawCalls: () => renderer.info?.render?.calls ?? 0,
      })
    : null;

  // Use the theme for this world to set sky and fog colors.
  const theme = getThemeForWorld(worldId);
  const skyColor = theme ? theme.sky : 0x87ceeb;
  scene.background = new THREE.Color(skyColor);
  scene.fog = new THREE.Fog(skyColor, 25, 60);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x446644, 1.0));
  const sun = new THREE.DirectionalLight(0xffffff, 0.8);
  sun.position.set(10, 20, 10);
  scene.add(sun);

  // Build the level for the requested world. World 1 uses buildMeadow for
  // backward compatibility; other worlds use the generic themed builder.
  const level = worldId === 1 ? buildMeadow() : buildWorldLevel(worldId);
  scene.add(level.group);

  // Both heroes' feet sit at y = 0, so the group is placed exactly at the
  // hero's position on the ground plane.
  const heroMesh = hero.group;
  scene.add(heroMesh);
  const heroFacing = createHeroFacing(heroMesh); // issue #86

  // --- Milestone 5: Boss (issue #40) ---
  // Build the meadow boss and place it in the scene.
  const boss = buildMeadowBoss();
  boss.group.position.set(BOSS_POSITION.x, 0, BOSS_POSITION.z);
  scene.add(boss.group);

  // --- Milestone 5: World state and level-complete event (issue #42) ---
  // Create the in-memory world state and the level-complete event.
  const worldState = createWorldState();
  const levelCompleteEvent = createLevelCompleteEvent();

  // --- Milestone 7: Per-table adaptive tracking (issue #47) ---
  // Create per-table stats for the current world's tables.
  const currentWorldTables = getWorldTables(worldId);
  const tableStats = createTableStats({ tables: currentWorldTables });

  // Look up the world definition to find the next world id and boss health.
  const currentWorldDef = WORLD_DEFS.find((w) => w.id === worldId);
  const nextWorldId = currentWorldDef ? currentWorldDef.nextId : null;
  const worldLevelData = loadLevel(worldId);

  // --- Milestone 10: Global wrong-answer counter (issue #56) ---
  // Counts all wrong answers across the entire boss fight. NOT reset on
  // retry — it tracks the total mistake count for the star rating.
  let wrongAnswerCount = 0;

  // The victory screen overlay, created lazily when the boss is defeated.
  let victoryScreen = null;

  // Boss health controller: uses the per-world bossHealth from level data
  // (M7, issue #48) so health scales with world number. Damage chunk is 25.
  const bossHealth = createBossHealth({
    maxHealth: worldLevelData.bossHealth,
    chunk: BOSS_DAMAGE_CHUNK,
    onDefeated() {
      // Milestone 8 (issue #50): play level complete sound when boss is defeated.
      sfxManager.play(SFX_KEYS.LEVEL_COMPLETE);

      // Unlock the next world (no-op if this is the last world).
      if (nextWorldId !== null) {
        worldState.unlockWorld(nextWorldId);
      }

      // Fire the level-complete event.
      levelCompleteEvent.fire(worldId);

      // Milestone 10 (issue #56): show the victory screen with stars based
      // on the total wrong-answer count for this boss fight.
      if (!victoryScreen) {
        const worldName = currentWorldDef ? currentWorldDef.name : 'Meadow';
        const starCount = starsForMistakes(wrongAnswerCount);
        victoryScreen = createVictoryScreen({
          container,
          worldName,
          stars: starCount,
          onContinue() {
            if (typeof onContinue === 'function') {
              onContinue();
            }
            // Destroy the overlay after the callback fires.
            if (victoryScreen) {
              victoryScreen.destroy();
              victoryScreen = null;
            }
          },
        });
      }
    },
  });

  // Health bar DOM element appended to the container.
  const healthBar = createHealthBar({ container, maxHealth: worldLevelData.bossHealth });
  // Issue #93: the bar sat below the canvas (off screen). Dock it at the top.
  Object.assign(healthBar.element.style, {
    position: 'absolute',
    top: '72px',
    left: '16px',
    zIndex: '10',
  });

  // Update the health bar whenever health changes.
  const originalTakeDamage = bossHealth.takeDamage;
  bossHealth.takeDamage = (amount) => {
    originalTakeDamage(amount);
    healthBar.setHealth(bossHealth.getHealth());
  };

  // --- Milestone 7: Optional boss timer for World 4+ (issue #48) ---
  // The timer is enabled for worlds 4 and later. It can be turned off at any
  // time via setEnabled(false). When time runs out, onTimeUp fires once but
  // the fight does NOT end — the player can keep playing.
  const timerEnabled = worldId >= TIMER_MIN_WORLD;

  // --- Milestone 8: Audio manager and controls (issue #49) ---
  // Create the audio manager (Web Audio, no external services) and the
  // always-visible audio controls (mute button + volume slider).
  const audioManager = createAudioManager();
  const audioControls = createAudioControls({ container, audioManager });

  // --- Milestone 8: Background music per world and boss (issue #51) ---
  // Create the music player and start the world's background music.
  const musicPlayer = createMusicPlayer({ audioManager });
  const worldMusicKey = worldLevelData.musicKey;
  musicPlayer.playWorld(worldMusicKey);

  // --- Milestone 8: Sound effects (issue #50) ---
  // Register all seven sound effects with the audio manager and expose
  // a play(eventName) method for wiring game events to sounds.
  const sfxManager = createSfxManager({ audioManager });

  // --- Milestone 5: Answer flow handlers (issue #41) ---
  // Declared here so the number pad's onSubmit closure can reference them.
  // They are assigned after hearts, animation and retryScreen are created
  // (see below). Issue #83: the pad's onSubmit calls checkAnswer and routes
  // to these handlers, so the pad drives the answer flow in the running game.
  let handleWrongAnswer;
  let handleCorrectAnswer;

  // Milestone 8 (issue #50): wire the number pad's button-press callbacks
  // to the buttonPress sound effect. The pad is created here so its callbacks
  // have access to sfxManager.
  //
  // Issue #83: wire onSubmit to checkAnswer and the m5 handlers so the
  // number pad drives the answer flow in the running game.
  // --- Issue #87: questions in play ---
  // The on-screen question is shared by the villager challenge and the boss
  // fight. A correct answer moves on at once. A wrong answer shows the right
  // answer for ANSWER_REVEAL_SECONDS (no heart lost in a villager challenge),
  // then the same villager question or a new boss question appears.
  const questionView = createQuestionView({ container });
  let bossFightActive = false;
  let questionSeed = 1;
  // Set while the correct answer is on screen: { remaining, next }.
  let reveal = null;

  function showQuestion(question) {
    currentQuestion = question;
    questionView.show(question);
  }

  function clearQuestion() {
    currentQuestion = null;
    questionView.hide();
  }

  // The pad ignores answers (currentQuestion is null) until the reveal ends.
  function revealAnswer(question, next) {
    currentQuestion = null;
    questionView.showAnswer(question);
    reveal = { remaining: ANSWER_REVEAL_SECONDS, next };
  }

  function showNextBossQuestion() {
    questionSeed += 7919;
    showQuestion(generateQuestion(createSeededRng(questionSeed), {
      tables: currentWorldTables,
      weights: tableStats.getWeights(),
      missingFactor: worldId >= 4,
    }));
  }

  function startBossEncounter() {
    bossFightActive = true;
    showNextBossQuestion();
  }

  // Issue #93: every answer gets feedback: a sound and the hero's animation.
  // A correct answer plays the HAPPY animation; a wrong one plays the
  // wrong-answer sound (the HURT animation comes from handleWrongAnswer).
  function playCorrectFeedback() {
    sfxManager.play(SFX_KEYS.CORRECT);
    animation.setState(ANIMATION_STATES.HAPPY);
  }

  function answerBossQuestion(question, value) {
    if (checkAnswer(question, value)) {
      playCorrectFeedback();
      sfxManager.play(SFX_KEYS.BOSS_HIT);
      handleCorrectAnswer(question, value);
      if (bossHealth.isDefeated()) {
        bossFightActive = false;
        clearQuestion();
        return;
      }
      showNextBossQuestion();
      return;
    }
    sfxManager.play(SFX_KEYS.WRONG);
    handleWrongAnswer(question, value);
    revealAnswer(question, () => {
      if (bossFightActive && !hearts.isGameOver()) showNextBossQuestion();
    });
  }

  function answerVillagerQuestion(question, value) {
    const challenge = activeChallenge;
    if (checkAnswer(question, value)) {
      playCorrectFeedback();
      villagerHop = VILLAGER_HOP_CORRECT;
      challenge.index += 1;
      // On the last correct answer this fires onVillagerChallengeComplete.
      challenge.villagerTrigger.recordAnswer();
      if (activeChallenge === challenge) showQuestion(challenge.questions[challenge.index]);
      else clearQuestion();
      return;
    }
    sfxManager.play(SFX_KEYS.WRONG);
    animation.setState(ANIMATION_STATES.HURT);
    revealAnswer(question, () => {
      if (activeChallenge === challenge) showQuestion(challenge.questions[challenge.index]);
    });
  }

  const numberPad = createNumberPad({
    container,
    onDigit() {
      sfxManager.play(SFX_KEYS.BUTTON_PRESS);
    },
    onBackspace() {
      sfxManager.play(SFX_KEYS.BUTTON_PRESS);
    },
    onClear() {
      sfxManager.play(SFX_KEYS.BUTTON_PRESS);
    },
    // Issue #93: show the typed digits under the question.
    onChange(entry) {
      questionView.setEntry(entry);
    },
    onSubmit(value) {
      if (!currentQuestion) return;
      if (activeChallenge) answerVillagerQuestion(currentQuestion, value);
      else answerBossQuestion(currentQuestion, value);
    },
  });

  const bossTimer = createBossTimer({
    durationSeconds: TIMER_DURATION_SECONDS,
    enabled: timerEnabled,
    onTimeUp() {
      // Gentle hint: the timer bar shows "Time's up — keep going!"
      // The fight does not end. The player can keep playing.
      if (timerBar) {
        timerBar.setRemaining(0);
      }
    },
  });

  // Timer bar UI: shown only for worlds 4+, hidden for worlds 1–3.
  let timerBar = null;
  if (timerEnabled) {
    timerBar = createTimerBar({ container, durationSeconds: TIMER_DURATION_SECONDS });
    timerBar.hide(); // Hidden until the boss fight starts.
  }

  /**
   * Start the boss fight: resets the timer, begins it, and shows the timer
   * bar. Called when the game begins (or when the boss encounter starts,
   * e.g. on retry). For worlds 1–3 the timer is disabled, so this is a
   * no-op and the bar stays hidden.
   */
  function startBossFight() {
    if (bossTimer.isEnabled()) {
      bossTimer.reset();
      bossTimer.start();
      if (timerBar) {
        timerBar.show();
        timerBar.setRemaining(bossTimer.getRemaining());
      }
    }
  }

  // --- Milestone 5: Hearts and retry (issue #41) ---
  // Hearts controller: 3 hearts at start.
  const hearts = createHearts({ maxHearts: 3 });

  // Animation controller (issue #26): drives the hero's six animations.
  const animation = createAnimationController(hero);

  // Create the retry handler using a closure that will have access to retryScreen.
  const retryHandler = createRetryHandler(hearts, bossHealth, healthBar, {
    get element() { return retryScreen?.element; },
    show: () => retryScreen?.show(),
    hide: () => retryScreen?.hide(),
  });

  const retryScreen = createRetryScreen({
    container,
    onRetry() {
      retryHandler();
      if (bossFightActive) showNextBossQuestion();
    },
  });

  // Assign the answer flow handlers now that hearts, animation and retryScreen
  // are available. The number pad's onSubmit closure references these variables.
  // Issue #83: the pad's onSubmit calls checkAnswer and routes to these handlers.
  handleWrongAnswer = createWrongAnswerHandler(hearts, animation, retryScreen);
  // Issue #67: pass the per-table stats so a correct answer in the running
  // game is recorded for adaptive practice (#47), the same way wrong answers
  // are recorded through applyAnswerResult.
  handleCorrectAnswer = createCorrectAnswerHandler(bossHealth, tableStats);

  // Action map: game code asks for actions ("moveForward", "confirm"), never
  // for raw keys, so every control drives the same actions (issue #11).
  const inputController = createInput();
  // On-screen joystick for touch devices (issue #19).
  createJoystick({ container, input: inputController });

  // --- Milestone 6: Villager NPC (issues #43, #44) ---
  // Create the reward state tracker and the reward celebration overlay.
  const rewardState = createRewardState();
  const rewardOverlay = createRewardOverlay({ container });

  // The active villager mini-challenge, if any. Consumed by the answer flow.
  let activeChallenge = null;
  // Seconds left in the villager's celebration hop (issue #93).
  let villagerHop = 0;
  const VILLAGER_HOP_CORRECT = 1.2;
  const VILLAGER_HOP_REWARD = 2.4;

  // The question currently shown on screen (set by the answer flow or challenge).
  // Used by the number pad's submit to check the answer.
  let currentQuestion = null;

  // Called when all questions in the villager's challenge are answered correctly.
  // Grants the reward for this villager and shows the celebration overlay.
  function onVillagerChallengeComplete() {
    if (!activeChallenge) return;
    const reward = rewardState.grantReward(villagerIndex, hearts);
    villagerHop = VILLAGER_HOP_REWARD;
    if (reward) {
      // Milestone 8 (issue #50): play coin pickup sound when reward is granted.
      sfxManager.play(SFX_KEYS.COIN_PICKUP);
      rewardOverlay.show(reward);
    }
    // End the challenge so the trigger can re-fire later.
    activeChallenge.villagerTrigger.endChallenge();
    activeChallenge = null;
  }

  // Place the villager in the meadow and create a proximity trigger.
  // The onComplete callback fires when all challenge questions are answered.
  const villager = placeVillager(scene, {
    x: VILLAGER_POSITION.x,
    z: VILLAGER_POSITION.z,
    range: VILLAGER_RANGE,
    onComplete: onVillagerChallengeComplete,
  });

  // The hero's ground position lives in one mutable object so the follow
  // camera (below) can read it fresh every frame.
  const state = { x: level.spawn.x, z: level.spawn.z };

  // Third-person follow camera (issue #18).
  const FOLLOW_OFFSET = { x: 0, y: 6, z: 11 };
  const LOOK_HEIGHT = 2.5;
  const followCam = createFollowCamera({
    hero: state,
    obstacles: level.obstacles,
    offset: FOLLOW_OFFSET,
  });
  followCam.snap();

  // Fixed-timestep game loop (src/engine/loop.js).
  const loop = createGameLoop({
    update(dt) {
      const input = inputController.read();
      const next = stepHero(state, input, dt, level.obstacles);
      const wasMoving = Math.abs(next.x - state.x) > 0.01 || Math.abs(next.z - state.z) > 0.01;
      state.x = next.x;
      state.z = next.z;
      heroFacing.update(input, dt); // issue #86: face the way the hero walks

      // Issue #87: walking up to the boss starts the boss fight.
      if (
        !bossFightActive &&
        !activeChallenge &&
        !bossHealth.isDefeated() &&
        Math.hypot(BOSS_POSITION.x - state.x, BOSS_POSITION.z - state.z) <= BOSS_TRIGGER_RANGE
      ) {
        startBossEncounter();
      }
      if (reveal) {
        reveal.remaining -= dt;
        if (reveal.remaining <= 0) {
          const next = reveal.next;
          reveal = null;
          next();
        }
      }
      // Issue #87: villagers and the boss turn to face the hero when near.
      faceHero(villager.model.group, VILLAGER_POSITION, state, dt);
      // Issue #93: the villager hops to celebrate a correct answer or a reward.
      if (villagerHop > 0) {
        villagerHop = Math.max(0, villagerHop - dt);
        villager.model.group.position.y = Math.abs(Math.sin(villagerHop * Math.PI * 3)) * 0.6;
      } else {
        villager.model.group.position.y = 0;
      }
      faceHero(boss.group, BOSS_POSITION, state, dt);

      // Update animation state based on movement (issue #26).
      if (wasMoving) {
        animation.setState(ANIMATION_STATES.WALK);
        // Milestone 8 (issue #50): play footstep sound when moving.
        sfxManager.play(SFX_KEYS.FOOTSTEP);
      } else {
        animation.setState(ANIMATION_STATES.IDLE);
      }
      animation.update(dt);

      // --- Milestone 6: Villager proximity check (issue #43) ---
      // When the hero enters the villager's range and no challenge is running,
      // start a mini-challenge. The trigger suppresses re-triggering until the
      // challenge ends.
      if (!bossFightActive && villager.trigger.check(state)) {
        // Generate the mini-challenge questions (1–3 from the question engine).
        // The RNG is seeded deterministically so the challenge is reproducible.
        const challengeRng = createSeededRng(
          Math.floor(state.x * 1000 + state.z * 7919),
        );
        const questions = generateMiniChallenge(challengeRng, {
          minQuestions: 1,
          maxQuestions: 3,
          tables: VILLAGER_TABLES,
          weights: tableStats.getWeights(),
          missingFactor: worldId >= 4,
        });
        // Start the challenge with the question count so the trigger can
        // track how many have been answered and fire onComplete.
        villager.trigger.startChallenge({ questions: questions.length });
        // Store the active challenge on the returned object so the answer flow
        // can consume it.
        activeChallenge = { questions, index: 0, villagerTrigger: villager.trigger };
        showQuestion(questions[0]);
      }

      // --- Milestone 7: Boss timer tick (issue #48) ---
      // Advance the optional timer each frame. The timer only ticks when
      // it is enabled and running (i.e. the boss fight has started).
      bossTimer.tick(dt);

      followCam.update(dt);
    },
    render() {
      heroMesh.position.x = state.x;
      heroMesh.position.z = state.z;

      camera.position.set(followCam.position.x, followCam.position.y, followCam.position.z);
      camera.lookAt(state.x, LOOK_HEIGHT, state.z);

      renderer.render(scene, camera);
      if (frameCounter) frameCounter.tick();
      inputController.endFrame();
    },
  });

  // The active villager mini-challenge is declared above (before the game loop)
  // so the onVillagerChallengeComplete callback can close over it.

  loop.start();

  // --- Milestone 7: Start the boss fight timer (issue #48) ---
  // Begin the timer and show the timer bar when the game starts.
  // For worlds 1–3 the timer is disabled, so this is a no-op.
  startBossFight();

  // Note: handleWrongAnswer and handleCorrectAnswer are declared above
  // (before the number pad) so the pad's onSubmit can reference them.

  // --- Milestone 9: Parent progress report (issue #54) ---
  // The parent screen listing the tables the child gets wrong most. Built
  // here and hidden; the pause menu's confirmed "Progress report" button is
  // the only thing that reveals it, so it stays behind the same parent check
  // as reset.
  const parentProgressReport = createParentProgressReport({
    container,
    tableStats,
    tables: currentWorldTables,
  });
  parentProgressReport.hide();

  // --- Milestone 9: Pause menu with reset progress (issue #53) ---
  // Create the pause menu. The onResetProgress callback clears the saved
  // state through the save layer's resetProgress().
  //
  // Milestone 9 (issue #54): the same menu also carries a "Progress report"
  // button, guarded by the same typed-word parent check, which reveals the
  // parent screen listing the tables the child gets wrong most.
  //
  // Milestone 10 (issue #55): the pause menu now also carries mute toggle and
  // volume slider (when audioManager is provided), and the Resume button
  // calls loop.resume(). Showing the menu calls loop.pause().
  const pauseMenu = createPauseMenu({
    container,
    audioManager,
    onResetProgress() {
      resetProgress();
    },
    onShowProgressReport() {
      if (parentProgressReport) {
        parentProgressReport.show();
      }
    },
  });

  // Hide the overlay immediately so it does not block the game.
  pauseMenu.hide();

  // Wire the Resume button to resume the game loop and close the menu.
  pauseMenu._setResumeHandler(() => {
    loop.resume();
    pauseMenu.hide();
  });

  // Allow the caller to open the menu via Escape key or a pause button.
  // The input module is created earlier; we hook its key handler here.
  // If input already has a keydown listener we chain onto it.
  //
  // Milestone 10 (issue #55): showing the menu also pauses the game loop.
  const onGameKey = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      loop.pause();
      pauseMenu.show();
    }
  };
  document.addEventListener('keydown', onGameKey);

  /**
   * Clean up all event listeners and sub-systems created by startGame.
   * Call this when tearing down the game (e.g. navigating away).
   */
  function destroy() {
    document.removeEventListener('keydown', onGameKey);
    pauseMenu.destroy();
    if (frameCounter) frameCounter.destroy();
  }

  return {
    loop,
    renderer,
    scene,
    bossHealth,
    hearts,
    retryScreen,
    applyAnswerResult: (question, value) => {
      const correct = applyAnswerResult(bossHealth, question, value);
      // Milestone 8 (issue #50): play correct/wrong sound effect.
      sfxManager.play(correct ? SFX_KEYS.CORRECT : SFX_KEYS.WRONG);
      // Milestone 8 (issue #50): play boss hit sound on correct answer.
      if (correct) {
        sfxManager.play(SFX_KEYS.BOSS_HIT);
      }
      // Milestone 7 (issue #47): record the result in per-table stats.
      // Extract the table number from the question text (e.g. "7 x 8 = ?" -> 7).
      const match = question.text.match(/^(\d+) x/);
      if (match) {
        const table = Number(match[1]);
        if (correct) {
          tableStats.recordCorrect(table);
        } else {
          tableStats.recordWrong(table);
        }
      }
      // Milestone 10 (issue #56): track wrong answers for the star rating.
      if (!correct) {
        wrongAnswerCount += 1;
      }
      return correct;
    },
    applyAnswerResultWithHearts: (question, value) => {
      const result = applyAnswerResultWithHearts(bossHealth, hearts, question, value);
      // Milestone 8 (issue #50): play correct/wrong sound effect on the
      // hearts path (which deals damage and removes a heart).
      sfxManager.play(result.correct ? SFX_KEYS.CORRECT : SFX_KEYS.WRONG);
      // Milestone 8 (issue #50): play boss hit sound on correct answer.
      if (result.correct) {
        sfxManager.play(SFX_KEYS.BOSS_HIT);
      }
      // Milestone 10 (issue #56): track wrong answers for the star rating.
      if (!result.correct) {
        wrongAnswerCount += 1;
      }
      return result;
    },
    handleWrongAnswer,
    handleCorrectAnswer,
    handleRetry: retryHandler,
    // Milestone 5 (issue #42): world state and level-complete helpers.
    worldState,
    isLevelComplete: () => levelCompleteEvent.isActive(),
    continueToNextWorld: () => {
      if (victoryScreen) {
        victoryScreen.destroy();
        victoryScreen = null;
      }
      // Fallback: if no onContinue callback was provided, reload the page.
      // This ensures the game always progresses even when the caller forgets
      // to wire onContinue. M9 will replace this with proper navigation.
      if (typeof onContinue !== 'function') {
        window.location.reload();
      }
    },
    // Milestone 6 (issue #43): expose the villager system for testing and
    // future UI wiring.
    villager,
    getActiveChallenge: () => activeChallenge,
    endVillagerChallenge: () => {
      if (activeChallenge) {
        activeChallenge.villagerTrigger.endChallenge();
        activeChallenge = null;
      }
    },
    /**
     * Start a villager challenge with engine-generated questions.
     * This is the test seam: in real gameplay the game loop calls this
     * when the hero enters the villager's range, using generateMiniChallenge()
     * to produce questions from the shared question engine.
     *
     * @param {Array<{ text: string, answer: number, kind: string }>} questions
     *   engine-generated questions for the challenge
     */
    startVillagerChallenge: (questions) => {
      if (!Array.isArray(questions) || questions.length === 0) {
        throw new Error('startVillagerChallenge: questions must be a non-empty array');
      }
      villager.trigger.startChallenge({ questions: questions.length });
      activeChallenge = { questions, index: 0, villagerTrigger: villager.trigger };
      // Issue #83: set the first question as the current one for the number pad.
      showQuestion(questions[0]);
    },
    // Milestone 6 (issue #44): expose the reward system.
    rewardState,
    rewardOverlay,
    /**
     * Record that a villager challenge question was answered correctly.
     * When all questions are answered, the reward is granted automatically
     * via the onComplete callback on the proximity trigger.
     */
    recordVillagerAnswer: () => {
      if (activeChallenge) {
        activeChallenge.villagerTrigger.recordAnswer();
      }
    },
    // Milestone 7 (issue #47): expose per-table adaptive tracking.
    tableStats,
    // Milestone 7 (issue #48): expose the optional boss timer, timer bar,
    // and the function that starts the boss fight (timer + bar).
    bossTimer,
    timerBar,
    startBossFight,
    // Milestone 8 (issue #49): expose the audio manager and controls.
    audioManager,
    audioControls,
    // Milestone 8 (issue #51): expose the music player.
    musicPlayer,
    // Milestone 8 (issue #50): expose the sound effects manager.
    sfxManager,
    // Milestone 8 (issue #50): expose the number pad (wired with buttonPress SFX).
    numberPad,
    // Issue #83: expose the current question and a setter so the answer flow
    // (or tests) can drive the number pad's submit path.
    getCurrentQuestion: () => currentQuestion,
    setCurrentQuestion: (q) => { currentQuestion = q; },
    // Milestone 9 (issue #53): expose the pause menu (with reset progress).
    pauseMenu,
    // Milestone 9 (issue #54): expose the parent progress report (tables the
    // child gets wrong most). Hidden until the confirmed parent check reveals
    // it through the pause menu.
    parentProgressReport,
    // Milestone 9 (issue #53): clean up listeners and sub-systems.
    destroy,
    // Milestone 10 (issue #56): expose the wrong-answer counter for the star rating.
    getWrongAnswerCount: () => wrongAnswerCount,
    // Milestone 10 (issue #57): expose the debug frame counter (null when debug is off).
    frameCounter,
  };
}