# STRIKEVECTOR — Repository & Collaboration Guide

This document is the architectural reference for both human engineers and AI coding agents working on **STRIKEVECTOR**. It maps the codebase layout, rendering and simulation architecture, persistence layers, packaging pipelines, and critical invariants.

---

## 1. High-Level Architecture

STRIKEVECTOR splits cleanly into two runtime layers inside a single Vite + Express application:

1. **Imperative Simulation & Renderer (`src/game/`)**:
   - Owns the fixed/variable-timestep `requestAnimationFrame` loop, PixiJS v8 WebGL2/WebGPU canvas scene graph, procedural inverse-kinematics (IK) character rigs, physics, AI, hitboxes, particles, Web Audio synthesizer, and gamepad polling.
   - Publishes throttled, read-only `HudSnapshot` and `GameState` events out to React via callbacks (`onHudUpdate`, `onStateChange`, `onGameOver`, `onDraftGamepadNav`).
   - **Rule of thumb**: High-frequency per-frame state (positions, animations, hitboxes, projectiles, timers) lives in `StickFighterEngine` (`src/game/engine.ts`), never in React state.

2. **Declarative UI Shell & Persistence (`src/App.tsx`, `src/components/`, `server.ts`, `src/db/`)**:
   - Renders the title menu, HUD overlays, boss bars, pause/game-over screens, daily challenges casino modal, boss avatar/stats modals, theme customizer, and online lobby.
   - Communicates user actions back to the engine via public methods on `StickFighterEngine` (`setPreviewAppearance`, `startRun`, `selectDraftChoice`, `togglePause`, `quitToTitle`, etc.).
   - Optional backend (`server.ts`) serves Vite dev middleware / static builds, WebSocket online co-op/PvP rooms, Drizzle + PostgreSQL global leaderboards, Firebase token verification, and release zip downloads (`/api/export/itch`).

---

## 2. Repository Directory Map

### Root Files
| File | Purpose |
| --- | --- |
| `server.ts` | Express + HTTP + WebSocket entry point (`port 3000`). Serves `/api/health`, `/api/rooms`, `/api/export/itch`, `/api/shutdown`, leaderboard/profile endpoints, and mounts Vite in dev or `dist/` in prod. |
| `package.json` | Scripts (`dev`, `build`, `build:server`, `lint`, `package:itch`, `package:win`, `package:exe`, `electron:preview`), dependencies, and targeted `overrides` keeping `npm install` warning- and vulnerability-free. |
| `AGENTS.md` | Developer & AI coding-agent playbook covering rules, invariants, extension checklists, and verification steps. |
| `CHANGELOG.md` | Date-stamped log of additions, changes, and bug fixes. |
| `README.md` | Player-facing overview, roster summary, controls, and quick-start commands. |
| `MAINTAINER.md` | Maintainer handbook covering workflows, conventions, and release packaging. |
| `DOCUMENTATION.md` | This engineering & architecture guide. |
| `electron-builder.json` | Windows Electron x64 Portable & NSIS Setup `.exe` build configuration (wired to tracked `electron/icon.ico`). |
| `electron/main.cjs`, `preload.cjs`, `icon.ico`, `icon.png` | Standalone Electron desktop window host (`F11` / `Alt+Enter` fullscreen, offline `dist-electron/` boot, multi-size `256`→`16`px `.ico` for `.exe`/NSIS, runtime `256×256` window icon). |
| `vite.config.ts` | Vite + React + Tailwind v4 build config (`base` uses `./` when `VITE_ITCH_STATIC=true`). |
| `firebase-applet-config.json` | Client Firebase project config for optional auth/leaderboard sign-in. |

### Core Game Engine (`src/game/`)
| Module | Responsibility |
| --- | --- |
| `engine.ts` | `StickFighterEngine` class: arena rendering, Matrix digital rain, stage themes, player/enemy state machines, melee/ranged combat, hitstop/slow-mo/shake, boss decks & cinematics, spawn shields, pickups, perks, dynamic Surge labels (`Vector Surge` / `City Surge` / universe surges), and `HudSnapshot` emission. |
| `rig.ts` | Procedural character rendering on PixiJS `Graphics` + `VerletRagdoll`. Contains `updateRigAndDraw` (stick fighters, DBZ transformation aura/hair/orbs, Creator/Souls boss capes & accessories), `drawSouthParkCharacter`, and `drawThemedUniverseCharacter`. |
| `types.ts` | Shared game TypeScript contracts (`GameMode`, `ThemedUniverseId`, `NonStandardGameModeId`, `GameState`, `RunOptions`, `HudSnapshot`, `PlayerHudInfo`, `RunSummary`, `LocalRecords`, etc.). |
| `bosses.ts` | `CREATOR_BOSSES` (`52` YouTube/Twitch/Kick bosses), `DARK_SOULS_CHAPTERS` (`10` chapters across 30 floors with minions, mini-bosses, and 10 bosses on `3, 6, ..., 30`), `BossProfileDef`, and `BossAccessoryKind`. |
| `themedUniverses.ts` | Unified data specs (`THEMED_UNIVERSES`, `NON_STANDARD_MODE_OPTIONS`) across **19 themed universes** (9 core + 10 fandom expansions: `jujutsu_kaisen`, `demon_slayer`, `chainsaw_man`, `hazbin_hotel`, `hades`, `hollow_knight`, `jojo`, `bleach`, `arcane`, `doom`). |
| `southPark.ts` | `SOUTH_PARK_BOYS` (Stan, Kyle, Cartman, Kenny), `71` regular townsfolk/enemy specs, `25` Celebrity Mini-Bosses (`SOUTH_PARK_CELEBRITY_MINI_BOSSES`), `42` Bosses (`SOUTH_PARK_BOSSES`), and `10` South Park stages. |
| `bossCatalog.ts` | Unified **323-boss** catalog (`BOSS_CATALOG`), `localStorage` persistence (`strikevector_boss_compendium_v1`), kill tracking across all **24** `BossGameModeCategory` tabs, `getBossAvatarShoutLines`, and zero-spoiler `getModeBossStats` masking. |
| `weapons.ts` | Standard arsenal (`10` `MELEE_WEAPONS`, `8` `RANGED_WEAPONS`) and South Park episode weapons (`SOUTH_PARK_MELEE_WEAPONS`, `SOUTH_PARK_RANGED_WEAPONS`, `SOUTH_PARK_BOY_SIGNATURE_LOADOUTS`). |
| `combat.ts` | Frame data, hitboxes, knockback, and combo attack curves (`PLAYER_MOVES`). |
| `stages.ts` | Arena builders (`buildPvpStage`, `buildDarkSoulsStage`, `buildSouthParkStage`, `buildThemedUniverseStage`, Survival/Story stage palettes, `STAGE_THEMES`). |
| `transformations.ts` | 10-tier DBZ-style transformation definitions (`PLAYER_TRANSFORMATION_MODES`), spread-out main-game power pacing (`computePlayerPowerScore`), and VS-scaled power curve (`computeVsPlayerPowerScore`). |
| `perks.ts` | Roguelike/Story/Dark Souls perk database and draft card rollers (`rollDraftChoices`, `rollSoulsDraftChoices`). |
| `vampireSurvivorsData.ts` | 1:1 Vampire Survivors weapons (`VS_WEAPONS`), passives (`VS_PASSIVES`), stages (`VS_STAGES`), permanent PowerUps (`VS_META_POWERUPS`), dynamic cross-mode character/minion/mini-boss/323-boss pools, and Gold persistence. |
| `vampireSurvivorsEngine.ts` | Top-down Canvas 2D horde auto-battler engine (`VampireSurvivorsEngine`, `1.25x` world zoom): bouncing Slimes, furthest-perimeter spawning, enlarged `215`px magnet pickup pull, deterministic solid world obstacles, 20 per-stage Relics, scaled DBZ-style Ascension forms, paced swarm density with boosted XP gems, automatic firing/orbit/shield combat, braziers, Treasure Chest evolutions, boss rush triggers, and `VsHudSnapshot`/`VsMinimapSnapshot` emission. |
| `vsHelpers.ts` | Pure unit-tested Vampire Survivors math helpers (`computeFurthestOnScreenSpawn`, `stepMagnetPickup`, `computeVsSpawnDirector`, `rollVsSwarmEvent`, `VS_MAX_RUN_SECONDS = 900`). |
| `sideScrollLogic.ts` | Pure unit-tested side-scroller rules for `mega_sonic`: `MEGA_SONIC_HEROES` (Mega Striker & Sonic Dasher), Lv.1–8 Buster/Spin-Shoe upgrades, 323 longer procedurally generated boss-themed stages (6 chunk archetypes, elevated springs/boost strips, 3 arena layouts), `computeBossArenaCamera`, `stepDropMagnet`, `stepJumpAndFlight`, `rollMegaSonicDrops` (guaranteed multi-item boss drops), DBZ scaling, and speedrunner par/rank math. |
| `sideScrollEngine.ts` | Imperative Canvas 2D side-scrolling platformer & boss-rush engine (`SideScrollEngine`): bouncing Slimes, Hold-Jump flight/hover, Mega Buster/Sonic Spin-Stomp combat, paused cinematic centered boss-arena intro with dual far-left/far-right barriers, 323 boss AI encounters, boss entrance + per-boss theme music, auto-vacuumed boss drops, rings/coins tracking, highest level progression, DBZ aura transformations, Vault unlocks, and speedrun split emission. |
| `vectormonTypes.ts` & `vectormonLogic.ts` | Shared types and pure unit-tested battle rules for **Vectormon** (`ELEMENT_COLORS`, `getTypeEffectiveness`, `computeStat`, `calculateMoveDamage` with badge boost, `attemptCatch`, `grantXpToInstance`, `computeBadgeMultiplier`, `computeBlackoutMoneyLoss`, `STRUGGLE_MOVE`). |
| `vectormonData.ts` & `vectormonWorld.ts` | `VECTORMON_DEX` (all **323 bosses**), `VECTORMON_ITEMS`, `34` `VECTORMON_MOVES`, `STARTER_SPECIES` triangle, `VECTORMON_TOWNS` (10 themed towns & Gym Leaders), and `VECTORMON_MAPS` (`42` connected maps: bedroom, home downstairs, Prof. Mon's Lab, 10 towns, 9 routes, 10 V-Centers, 10 Gyms). |
| `vectormonEngine.ts` | Imperative `320×288` crisp pixel-art Canvas 2D handheld RPG engine (`VectormonEngine`): classic Red/Blue bedroom PC Potion start, Prof. Mon Route 1 interception, Rival Kai & trainer `!` alerts, PC Box Withdraw/Deposit, horizontal curtain-wipe battle transitions, sprite slide-ins, trainer ball counters, split `TYPE/PP/PWR` move panel, `STRUGGLE` recoil, animated HP drain & low-HP beep, Party Summary card, fast-travel Town Map, synthesized `RetroSfx`, and `localStorage` auto-save (`strikevector_vectormon_save_v1`). |
| `stats.ts` | Stat modifier aggregation (`StatBlock` with `flatAdd` / `percentAdd` / `mult`) and rarity colors. |
| `difficulty.ts` | `DIFFICULTY_CONFIGS`, Dark Souls control presets (`DEFAULT_DARK_SOULS_CONTROLS`), and Threat Tier scaling. |
| `dailyChallenges.ts` | Seeded daily mission generator, 60-day history archive, and 3-reel casino gacha reward payouts (`localStorage`). |
| `musicArrangements.ts` | 13 hardware/genre `MusicVoiceProfile` definitions, `midiToHz`/`phrase`/`chords` helpers, 20 drum groove masks (including `DRUM_ANIME_OP_ROCK` & `DRUM_PRIMUS_SLAP`), `VOICE_PROFILE_BY_MODE` (including `vectormon: 'nes_2a03'`), and 8-bar (`128`-step) `MODE_ARRANGEMENTS` (`melodyNotes`, `counterNotes`, `bassNotes`, `chordVoicings`, `sidechain`, `swing`). |
| `musicTracks.ts` & `musicFandoms.ts` | Track bank definitions (`THEMED_MUSIC_BANKS`): `9` 16-Bit Symphonic Rock tracks (`arcade_rock`), `8` Ironmouse Gothic Opera tracks, `8` Dragon Ball tracks, `7` South Park tracks, `7` Cyberpunk tracks, `5` Vectormon chiptune tracks, `40` tracks across the 10 new fandom modes, `CREATOR_BOSS_THEMES` (`52`), `DARK_SOULS_BOSS_THEMES` (`10`), and universal `getBossThemeTrack` covering **all 323 bosses**. |
| `audio.ts` | `AudioEngine`: Web Audio procedural SFX + 13-profile multi-bar step-sequencer (2-op FM, Primus slap bass, anime synth-brass & dual-osc guitar lead, music-box chime, sidechain ducking, swing, legato sustain lookahead, mode-specific drum kits, bar-4/8 fills, `setBossThemeOverride`, Cyberpunk/Dragon Ball/South Park loop auto-randomization). |
| `colors.ts` | `FIGHTER_COLORS` definitions (neon hex + name). |
| `gamepad.ts` | XInput / standard browser Gamepad API polling, deadzones, and slot mapping. |
| `menuTheme.ts` | Customizable menu background/border/CTA color themes (`localStorage`). |
| `mmtm.ts` | Audio-reactive MMTM background settings (`localStorage`). |
| `storage.ts` | General user preferences (`musicStyle`, `musicTrackIndex`, `themedHeroSelections`), per-mode best records (including `megaSonicBestLevel`, `vampireSurvivorsBestLevel`, `recordMegaSonicBestProgress`), and local run history with optional `difficulty`, `runTimeSec`, and `coinsCollected` fields (`localStorage`). |

### React UI Components (`src/`)
| Component / File | Responsibility |
| --- | --- |
| `App.tsx` | Top-level screen router (`TITLE_MENU`, active HUD, `PAUSED`, `LEVEL_UP_DRAFT`, `GAME_OVER`), `PlayerVitalCard`, mode configuration tabs, controller slot pickers, and online lobby UI. |
| `components/BossAvatarModal.tsx` | Unlocked boss model selector across all modes (never displays unkilled bosses). |
| `components/BossStatsModal.tsx` | Per-mode boss kill tracker showing `defeated / max` per mode with undefeated bosses masked as `???`. |
| `components/DailyChallengesModal.tsx` | Daily quests, 60-day unclaimed archive, and animated 3-reel gacha point bank. |
| `components/ArcadeRewardOverlay.tsx` | In-game milestone/jackpot/City Wok celebration slot overlay. |
| `components/LeaderboardModal.tsx` | Local-first run history (defaults to **Local** unless an online DB is explicitly configured) featuring dedicated **Mega & Sonic** (difficulty breakdown: speedrun time, act/level, coins, kills, score) and **Survivors** (kills, level, time survived, bosses, score) tabs, plus optional global leaderboard browser & Google sign-in sync. |
| `components/MenuThemeModal.tsx` | Menu palette customization modal. |
| `components/MmtmBackground.tsx` & `MmtmControlsPanel.tsx` | Audio-reactive visualizer canvas and settings controls. |
| `components/SideScrollShell.tsx` | Full-viewport side-scroller host (`SideScrollEngine`) with speedrunner timer & par split HUD, Hold-Jump flight meter, Stage Clear splits modal, Pause modal, and Run Summary modal. |
| `components/VectormonShell.tsx` | Full-viewport virtual handheld host (`VectormonEngine`) with switchable **Wide (Game Gear)** & **Classic (Game Boy Color)** shells, 4 shell finishes, tactile D-Pad/A/B/MAP/START buttons, live Next Objective panel, 10-Badge Case, and VectorDex summary. |
| `components/VampireSurvivorsShell.tsx` | Full layout-swapped Vampire Survivors menu (Heroes, Stages, PowerUps, Grimoire) and in-run XP/Equipment/Ascension/Draft/Chest/Pause/Summary HUD with Return to Stickfighter navigation. |
| `components/VsTacticalMap.tsx` | Escape/Pause menu circular tactical radar SVG showing live player coordinates, obstacles, tiered XP diamonds, Health `+` markers, Power-Ups/Chests, Bosses, rim-pinned Stage Relic compass arrows, and 4-relic checklist. |

### Networking, Database & Build Scripts
| Path | Responsibility |
| --- | --- |
| `src/server/multiplayer.ts` | Authoritative WebSocket room manager (`createRoom`, `joinRoom`, `startMatch`, tick relay). |
| `src/shared/multiplayer-types.ts` | Shared client/server WebSocket message & room state types. |
| `src/lib/multiplayer.ts` | Browser `OnlineClient` WebSocket wrapper. |
| `src/lib/gamepadMenuNav.ts` | Active-controller spatial menu navigation hook (`useGamepadMenuController`), `data-sv-menu-overlay="true"` topmost-overlay scoping, `Start`-as-`Escape` dispatching, and unit-tested focus/dropdown helpers (`gamepadMenuNav.test.ts`). |
| `src/lib/api.ts` | REST/Firestore client for `/api/health`, `/api/rooms`, `/api/leaderboard`, `/api/profile`, `/api/shutdown`; only treats Firestore as online leaderboard default when `VITE_ENABLE_GLOBAL_LEADERBOARD=true`. |
| `src/lib/firebase.ts` & `firebase-admin.ts` | Firebase client auth & server admin token verification. |
| `src/middleware/auth.ts` | Express middleware attaching authenticated Firebase UID to requests. |
| `src/db/schema.ts`, `index.ts`, `leaderboards.ts`, `drizzle.config.ts` | Drizzle ORM PostgreSQL schema and leaderboard query helpers. |
| `scripts/package-itch.mjs` | Builds static itch.io HTML5 bundle (`VITE_ITCH_STATIC=true`, `base=./`), prunes non-runtime assets, and outputs `release/strikevector-itch-html5.zip`. |
| `scripts/package-windows.mjs` | Packages standalone Windows Node self-host server under `release/strikevector-win/`. |
| `scripts/package-exe.mjs` | Builds `dist-electron/` and runs `electron-builder` (with tracked `electron/icon.ico`) to output Windows Electron `.exe` builds under `release/strikevector-exe/`. |
| `deploy/windows/start-server.bat`, `build-exe.bat` | One-click Windows batch scripts to launch the self-hosted server or build the Electron `.exe`. |

---

## 3. Key Architectural Invariants & Gotchas

Read these carefully before editing game rendering, bosses, modes, or UI:

1. **PixiJS v8 `Graphics` Path Chaining (`arc()` after `ellipse()` / `roundRect()`)**:
   - In PixiJS v8, `.arc()` appends to the active path using `_initNextPathLocation()`, which can draw an unintended straight line from `(0, 0)` or the previous subpath endpoint across the screen if not explicitly reset.
   - **Rule**: Always call `.beginPath()` immediately before standalone `.arc(...)` calls inside `rig.ts` and `engine.ts`.

2. **South Park Mode Visual & Feature Isolation**:
   - South Park Mode is intentionally stylized as clean construction-paper cutouts.
   - Keep **MMTM backgrounds**, **DBZ transformations**, **Dark Souls stamina/Estus**, and **neon sparks / laser windup lines** disabled in `south_park` mode.
   - Use white snowflake particles (`snowParticles` / `emitSnowBurst`) and matte paper weapon/projectile colors in South Park Mode.
   - HUD/Surge terminology in South Park Mode uses **City Surge** and the active boy's full name (or equipped Boss Avatar name).

3. **Boss Compendium Zero-Spoiler Contract (`bossCatalog.ts` & `BossStatsModal.tsx`)**:
   - Undefeated boss names must **never** appear in `BossAvatarModal` or `BossStatsModal`.
   - `getModeBossStats()` separates defeated slots (with `entry` populated) from undefeated slots (`entry: undefined`), so the UI renders `#N · ???` / `Undiscovered Boss` for locked slots. Keep any new stats views using `getModeBossStats()` rather than reading `BOSS_CATALOG` directly for locked items.
   - The **Boss Avatar** and **Boss Kill Stats** menu buttons must remain hidden while `unlockedBossCount === 0`.

4. **Randomized Boss Spawns Without Back-to-Back Repeats**:
   - `engine.ts` uses Fisher-Yates shuffled decks (`creatorBossDeck`, `southParkBossDeck`, `southParkMiniBossDeck`) instead of sequential modulo counters, ensuring immediate reshuffles swap out the previously spawned boss ID if it lands on top of the deck.
   - All newly added bosses must assign `catalogBossId` in `spawnEnemy` so `killEnemy` -> `recordBossDefeat(catalogBossId, this.mode)` unlocks them in `bossCatalog.ts`.

5. **Static itch.io Compatibility (`VITE_ITCH_STATIC=true`)**:
   - When `import.meta.env.VITE_ITCH_STATIC === 'true'`, `App.tsx` skips backend `/api/*` health checks and online room polling so the game runs cleanly offline on itch.io with zero network console spam. Keep any new server-backed features gated behind `IS_STATIC_ITCH` checks.

6. **Vampire Survivors, Side-Scroller & Vectormon Lifecycle Invariants**:
   - `VampireSurvivorsShell.tsx` isolates `new VampireSurvivorsEngine(...)` to `[inRun, runNonce]`, `SideScrollShell.tsx` isolates `new SideScrollEngine(...)` to `[runNonce, heroId, difficulty, startStage]`, and `VectormonShell.tsx` isolates `new VectormonEngine(...)` to `[]` via callback refs so unrelated `App.tsx` re-renders never tear down or reset active runs.
   - `getObstacleInCell()` inside `vampireSurvivorsEngine.ts` serves as the single deterministic source for both drawn scenery, sliding physics (`resolveWorldCollision`), Relic placement, and Escape radar obstacle dots.
   - In `mega_sonic` and `vectormon` modes, keep `App.tsx`'s native `sv-menu-themed` card styling, omit weapon dropdowns/Boss Avatar overrides, and keep pure logic/rules in `sideScrollLogic.ts` / `vectormonLogic.ts` covered by `node:test`.

---

## 4. Themed Game Mode Design Notes & Extension Guide

Non-standard / themed game modes are engineered around a single data-driven contract (`ThemedUniverseDef` in `src/game/themedUniverses.ts`) so additional universes can be plugged in cleanly without duplicating combat, boss deck, or menu boilerplate.

### Design Principles for Themed Modes
1. **UI Consolidation & Dynamic Main Menu Reskinning**:
   - All non-standard modes live inside the Main Menu **Non-Standard / Themed Modes** `<select>` dropdown (`NON_STANDARD_MODE_OPTIONS`) instead of cluttering the primary navigation strip.
   - Each universe defines `menuStyle` (`panelBg`, `borderColor`, `accentHex`, `secondaryHex`, `kickerLabel`, `titleText`, `description`, `heroSectionTitle`, `surgeLabel`, `surgeShoutouts`, `fontTone`). `App.tsx` computes `effectiveMenuTheme = getEffectiveMenuTheme(menuTab, menuTheme)` to override `.sv-menu-themed` CSS custom properties live while preserving readable contrast.
2. **Historical Console Exclusivity Rule (Console Modes)**:
   - For platform-branded modes (`playstation`, `nintendo`, `xbox`), **strictly exclude multi-platform third-party franchises**. Select playable heroes, minions, mini-bosses, and bosses that historically originated as platform-locked first-party or iconic platform-exclusive titles on that hardware generation.
3. **Visual Consistency & Rig Modularity**:
   - `UniverseCharacterSpec` (`src/game/themedUniverses.ts`) drives `drawThemedUniverseCharacter` (`src/game/rig.ts`) declaratively through composable traits: `silhouette` (`heroic_fighter`, `cartoon_round`, `armored_titan`, `mech_sentinel`), `headgear`, `hairStyle`, and `accessory`.
   - Reuse existing traits or add a new enum literal to `UniverseHeadgear` / `UniverseHairStyle` / `UniverseAccessory` + its draw branch in `src/game/rig.ts`. Always call `.beginPath()` before standalone `.arc()` calls.
4. **Fast 8-Bit & 16-Bit Multi-Track OST Architecture**:
   - Instead of writing bespoke audio loops inside `audio.ts`, every themed mode has its own array of `ArcadeTrackDef` entries inside `THEMED_MUSIC_BANKS` (`src/game/musicTracks.ts`) supporting `chiptune_8`, `chiptune_16`, `banjo_folk`, `synth_acid`, `orchestral`, and `opera` feels. Adding `3+` tracks automatically enables the Main Menu **Next Track** button for that mode.

### Step-by-Step Checklist: Adding a New Themed Mode (e.g., `'capcom'`)
1. **`src/game/types.ts`**: Append the new literal ID to `ThemedUniverseId` (which automatically updates `NonStandardGameModeId` and `GameMode`).
2. **`src/game/themedUniverses.ts`**:
   - Add an option entry to `NON_STANDARD_MODE_OPTIONS`.
   - Add the full `ThemedUniverseDef` under `THEMED_UNIVERSES[id]` with `menuStyle`, `stages`, `heroes`, `minions`, `miniBosses`, and `bosses` (give every boss a globally unique `id`).
3. **`src/game/musicTracks.ts`**: Add `3+` `ArcadeTrackDef` entries under `THEMED_MUSIC_BANKS[id]`.
4. **`src/game/bossCatalog.ts`**:
   - `THEMED_UNIVERSE_BOSS_ENTRIES` automatically maps every boss in `THEMED_UNIVERSES` into `BOSS_CATALOG`.
   - Add `{ id, label, description }` to `MODE_STATS_META` so Boss Kill Stats renders a dedicated progress tab with `???` zero-spoiler masking.
5. **Stages, Storage & Engine Wiring**:
   - `src/game/stages.ts`: `buildThemedUniverseStage` reads directly from `THEMED_UNIVERSES[id].stages`.
   - `src/game/storage.ts`: Update default `themedHeroSelections` / `themedBest*` maps if strict key initialization is checked.
   - `src/game/engine.ts` & `src/App.tsx`: Both already route via `isThemedUniverseMode(mode)` and `THEMED_UNIVERSES[id]`—check `getEffectiveMenuTheme` if you want bespoke menu palettes beyond `menuStyle`, and verify `npx tsc --noEmit` catches any exhaustive `Record<ThemedUniverseId, ...>` records!

---

## 5. Common Extension Playbooks

### Adding a New Boss
1. **Creator / Dark Souls Boss**: Add a `BossProfileDef` entry to `CREATOR_BOSSES` or `DARK_SOULS_CHAPTERS` in `src/game/bosses.ts` (and optionally a matching `accessory` branch in `src/game/rig.ts`).
2. **South Park Boss**: Add a `SouthParkCharacterSpec` entry to `SOUTH_PARK_BOSSES` in `src/game/southPark.ts`.
3. **Themed Universe Boss**: Add a `UniverseCharacterSpec` entry to `THEMED_UNIVERSES[id].bosses` in `src/game/themedUniverses.ts`.
4. **Catalog & Unlocks**: Because `src/game/bossCatalog.ts` maps directly from all four sources, the new boss is automatically registered in the **323-boss** `BOSS_CATALOG`, unlock tracking, playable Boss Avatars, **Vectormon** `VECTORMON_DEX`, and Boss Kill Stats totals (and `getBossThemeTrack` automatically provides a dedicated boss theme song).

### Adding a New Weapon
1. Add the weapon ID and stats definition in `src/game/weapons.ts` (either `MELEE_WEAPONS`/`RANGED_WEAPONS` or `SOUTH_PARK_MELEE_WEAPONS`/`SOUTH_PARK_RANGED_WEAPONS`).
2. Add the visual draw routine in `src/game/rig.ts` (`drawSouthParkWeapon` or standard stick weapon draw) and projectile/attack behavior in `src/game/engine.ts`.

### Updating & Exporting Builds
Always verify changes with TypeScript type-checking and Vite build before packaging:

```bash
npm run lint          # Runs tsc --noEmit (catches missing imports/types)
npm run build         # Builds production client bundle into dist/
npm run package:itch  # Rebuilds static HTML5 export -> release/strikevector-itch-html5.zip
npm run package:win   # Builds Windows self-hosted server -> release/strikevector-win/
npm run package:exe   # Builds Windows Electron .exe -> release/strikevector-exe/
```

When the dev/prod server (`server.ts`) is running, the built zip is downloadable directly at `/api/export/itch`.
