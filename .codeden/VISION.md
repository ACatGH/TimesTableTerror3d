# Vision
 
A 3D math adventure game for a grade 5 student. The player walks a blocky 3D world as one of two heroes, meets friendly characters, and beats bosses by answering multiplication questions (tables 1 to 11) on an on-screen number pad. The game should feel like a real video game first, with math as the way you win. It runs in a web browser with no installs, no accounts and no internet needed after loading.
 
The factory scores every piece of work against this file. When in doubt, choose the option that makes the game more fun for a 10 year old while keeping the math correct.
 
## Goals
Build in this order. Do not start a later milestone until the earlier one is playable.
 
1. **Walkable world** - one small 3D level the player can walk around in (keyboard WASD/arrows, plus on-screen joystick for touch). Third-person camera that follows the hero.
2. **Heroes** - two playable heroes, chosen on a start screen:
   - **Chickaletta** - a small chicken.
   - **Rubarb** - a small red T-Rex.
   - Both are fully modeled 3D block-style characters (built from cubes, Minecraft/voxel style) with simple animations: idle, walk, jump, happy (correct answer), hurt (wrong answer), victory dance.
3. **Question and number pad** - when an encounter starts, the question appears large on screen (for example "7 x 8 = ?"). The player answers on a calculator-style number pad:
   - Buttons 0-9, Backspace, Clear and a big Enter button.
   - Physical keyboard digits, Backspace and Enter also work.
   - Correct answer: celebration sound and animation, damage to the boss.
   - Wrong answer: gentle "oops" sound, the hero loses one heart, and the correct answer is shown for 2 seconds so the player learns it. Then a new question appears.
4. **Boss fights** - each level ends with a block-style boss with a visible health bar. Each correct answer knocks off a chunk of health. The boss has an attack animation when the player gets one wrong. Beating the boss unlocks the next level.
5. **Friendly characters (NPCs)** - block-style villagers placed around each level. Walking up to one starts a short, friendly mini-challenge (1 to 3 questions) that rewards coins, a heart refill or a hint token.
6. **Levels with rising challenge** - 6 worlds, each with its own look, music and boss:
   - World 1 (Meadow): tables 1, 2, 5, 10
   - World 2 (Forest): tables 3, 4
   - World 3 (Desert): tables 6, 7
   - World 4 (Ice): tables 8, 9
   - World 5 (Volcano): table 11 plus review of everything so far
   - World 6 (Sky Castle): final boss, mixed questions from all tables 1 to 11
   - Later worlds mix in earlier tables. Bosses in later worlds have more health and a gentle optional timer. Missing-factor questions (for example "6 x ? = 42") appear from World 4 onward.
7. **Music and sound** - background music for each world and for boss fights, plus sound effects for footsteps, button presses, correct, wrong, boss hit, coin pickup, level complete. Mute button and volume slider always visible.
8. **Progress saving** - progress (unlocked worlds, coins, chosen hero) saves in the browser so the player can continue next time. A "Reset progress" option sits behind a parent confirmation.
9. **Polish** - title screen, character select, level select map, pause menu, victory screen with stars (1 to 3 based on mistakes).
 
## Target users
- **Primary player:** one grade 5 student (about 10 years old) practicing multiplication tables up to 11.
  - Needs: big readable text, big buttons, short instructions, quick rewards, never feeling punished or stuck.
- **Parent:** sets it up and checks progress.
  - Needs: opens in a browser with no install, no ads, no data leaving the device, a simple screen showing which tables the child gets wrong most.
- **Devices:** a laptop or Chromebook with keyboard, and a tablet with touch. Must run smoothly on an ordinary school Chromebook.
 
## Principles
- Small, well-tested changes
- Keep the public API stable
- Fun first: every change should make the game more engaging, clearer or more correct. Nothing that turns it into a worksheet.
- Simple world, rich characters: the 3D world stays simple (flat ground, a few blocks, trees, paths), but characters and bosses are fully modeled and animated.
- No emojis, no flat clip-art and no text stand-ins for characters, bosses, NPCs or game icons. Everything visible is a real 3D model or a properly drawn game graphic in the same block style.
- All characters, bosses and art are original designs. Do not copy the look of any character from TV, movies or other games.
- Math must always be correct. Every question and every answer check comes from one shared question engine, not from hard-coded answers scattered around the code.
- Kind feedback: wrong answers teach (show the right answer), they never shame. No "game over" that loses progress; the player just retries the boss.
- Adaptive practice: tables the player gets wrong show up a little more often.
- Works offline once loaded. No external services, no tracking, no analytics.
- Use one well-known 3D web library (Three.js) rather than building a custom engine.
- Accessibility: readable fonts, high contrast, colour is never the only signal, everything playable with keyboard alone or touch alone.
 
## Out of scope
- Online multiplayer, chat or messaging of any kind
- Accounts, logins, sign-ups or collecting any personal information
- Ads, in-app purchases, loot boxes or real-money anything
- Analytics, tracking or sending any data off the device
- Realistic or scary graphics, blood or gore. Boss fights are cartoon "bonk" style only.
- Large open worlds, crafting, building or inventory systems
- Other math topics (fractions, decimals, long division) for now
- Tables above 11
- Hard time pressure in Worlds 1 to 3
- Native mobile app store builds
 
## Quality bar
- Every behaviour change comes with tests
- CI is green before merge
- The question engine has tests proving every answer for tables 1 to 11 is correct, including missing-factor questions.
- Number pad tests: digits, Backspace, Clear, Enter, keyboard input, and that an empty answer cannot be submitted.
- Boss health, hearts and level unlocks have tests.
- Runs at a smooth frame rate (target 60 fps, never below 30 fps) on a mid-range Chromebook.
- First load under 10 seconds on a normal home connection.
- No console errors during a full playthrough of World 1.
- Text is readable at arm's length on a 13 inch screen (question text at least 48 px).
 
## Protected areas
Paths (globs in backticks) and topics that always need a human. The factory never merges
changes that touch them; they go to your inbox.
- `**/auth/**`
- `.github/workflows/**`
- `LICENSE`
- `**/assets/**/LICENSE*` and any credits file for art, music or sound
- payments
- licensing (adding any third-party art, music, sound or code library)
- anything that adds network calls, analytics, accounts or data collection
- the difficulty curve (which tables appear in which world) and the question engine's answer logic
