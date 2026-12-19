# AGENTS.md — STRIKEVECTOR Developer & Coding-Agent Guide

This file is the working manual for human engineers and AI coding agents modifying **STRIKEVECTOR**. Read it before editing engines, renderers, modes, bosses, soundtracks, or UI shells.

---

## 1. Architecture at a Glance

STRIKEVECTOR is a TypeScript + React 19 + Vite + Express application running four imperative game engines under a unified frontend shell and procedural Web Audio synthesizer:

1. **Core Stickfighter Engine (`src/game/engine.ts` + `src/game/rig.ts`)**
   - Rendered with **PixiJS v8** (WebGL2/WebGPU) using procedural inverse-kinematics (IK) stickfighters, South Park construction-paper cutouts, and 19 themed universe rigs.
   - Emits throttled read-only `HudSnapshot` and `GameState` updates up to `src/App.tsx`.
2. **Vampire Survivors Engine (`src/game/vampireSurvivorsEngine.ts` + `src/game/vampireSurvivorsData.ts` + `src/game/vsHelpers.ts`)**
   - Rendered on **HTML5 Canvas 2D** inside `src/components/VampireSurvivorsShell.tsx` (selected via *Vampire Survivors Mode* in the Main Menu dropdown).
   - Pulls playable characters from Core Stickfighters, South Park Boys, all 19 Themed Universes, and unlocked Compendium Boss Avatars; spawns enemies along the furthest on-screen perimeter (`computeFurthestOnScreenSpawn`) as bouncing Slimes alongside mini-bosses and all **323 bosses**, with 12 evolvable weapons, 13 passives, enlarged `215`px magnetic XP/item pickup pull (`stepMagnetPickup`), 20 per-stage Relics, and scaled DBZ-style Ascension forms.
3. **Mega & Sonic Side-Scroller Engine (`src/game/sideScrollEngine.ts` + `src/game/sideScrollLogic.ts`)**
   - Rendered on **HTML5 Canvas 2D** inside `src/components/SideScrollShell.tsx` (selected via *Mega & Sonic Boss Rush (Side-Scroller)* in the Main Menu dropdown while preserving STRIKEVECTOR's native `sv-menu-themed` UI styling and hiding weapon dropdowns).
   - Features Basic Player Select (*Mega Striker* Arm Buster vs *Sonic Dasher* Power Spin-Shoes), Hold-Jump short flight/hover, bouncing Slimes, guaranteed multi-item boss drops, 323 themed boss stages with base boss themes, DBZ transformations, and speedrunner split/PB tracking.
4. **Vectormon Handheld RPG Engine (`src/game/vectormonEngine.ts` + `src/game/vectormonData.ts` + `src/game/vectormonWorld.ts` + `src/game/vectormonLogic.ts`)**
   - Rendered on **HTML5 Canvas 2D** (`320×288` crisp pixel art) inside `src/components/VectormonShell.tsx` (Wide Game Gear & Classic Game Boy Color virtual shells, preserving STRIKEVECTOR menu styling and hiding weapon dropdowns).
   - Implements the classic Pokémon Red & Blue loop: bedroom PC Potion withdrawal → Mom → Prof. Mon Route 1 interception & starter triangle → Rival Kai → **42 connected maps** (10 towns, 9 routes, 10 V-Centers with healing/Mart/PC Box, 10 Gyms) → all **323 bosses** in `VECTORMON_DEX` → Hall of Fame, with `localStorage` auto-save.
5. **Procedural Web Audio & Music (`src/game/audio.ts` + `src/game/musicTracks.ts` + `src/game/musicFandoms.ts`)**
   - Synthesizes all SFX and multi-channel 8-bit/16-bit/Symphonic Rock/Gothic Opera/Vectormon loops plus universal per-boss `BOSS OST · ...` overrides for every boss in `BOSS_CATALOG`.
6. **Backend, Packaging & Desktop (`server.ts`, `src/server/`, `src/db/`, `electron/`, `scripts/`)**
   - Express + WebSocket multiplayer relay (`port 3000`), optional Drizzle PostgreSQL leaderboards + Firebase auth, plus export scripts for itch.io HTML5 (`package:itch`), Windows self-hosted server (`package:win`), and Electron desktop `.exe` (`package:exe`, themed with tracked `electron/icon.ico` and runtime `electron/icon.png`).

---

## 2. Commands & Verification Workflow

Always validate every code change with **both** strict TypeScript checking and a production Vite build:

```bash
# Development server (Express + WebSockets + Vite on http://localhost:3000)
npm run dev

# Strict TypeScript verification (MUST pass with zero errors)
npm run lint

# Production Vite client bundle check
npm run build

# Server bundle check (required whenever editing server.ts or src/server/)
npm run build:server
```

### Packaging Commands
```bash
npm run package:itch   # Static HTML5 bundle (VITE_ITCH_STATIC=true) -> release/strikevector-itch-html5.zip
npm run package:win    # Self-hosted Windows Node bundle -> release/strikevector-win/
npm run package:exe    # Windows Electron .exe bundle -> release/strikevector-exe/
```

---

## 3. Non-Negotiable Engineering Rules & Gotchas

### A. Keep Per-Frame Game State Out of React
- **Never** store physics coordinates, projectiles, enemy arrays, cooldown timers, or animation phases in React `useState`.
- Keep all `requestAnimationFrame` loops inside `StickFighterEngine`, `VampireSurvivorsEngine`, `SideScrollEngine`, or `VectormonEngine`, emitting throttled snapshots (`pushHudSnapshot` / `pushHud`) only when React needs to redraw HUD cards, drafts, Pause menus, or summaries.
- **Engine Lifecycle Isolation (`VampireSurvivorsShell.tsx`, `SideScrollShell.tsx`, `VectormonShell.tsx`)**: Store dynamic React callbacks/audio in `useRef`s and keep the engine creation `useEffect` dependency array strictly keyed to lifecycle values (`[inRun, runNonce]`, `[runNonce, heroId, difficulty, startStage]`, or `[]`). Adding unstable callbacks or polled objects (like gamepad state) to `useEffect` dependencies will tear down and reset the run every frame/poll tick.

### B. Capture-Phase Input Handling
- Global hotkeys (`Escape`, `KeyP`, `WASD`, `Arrow*`, `Space`) in `VampireSurvivorsEngine`, `SideScrollEngine`, and `VectormonEngine` attach with `{ capture: true }` and call `e.stopImmediatePropagation()` when handling active-run keys so the outer Stickfighter `App.tsx` listeners do not swallow Pause (`Escape`) or move inputs.

### C. PixiJS v8 Path Chaining (`beginPath()`)
- In PixiJS v8, calling `.arc(...)` after `.ellipse()` or `.roundRect()` appends onto the open subpath (`_initNextPathLocation()`), drawing stray diagonal lines across the viewport.
- **Rule**: Always call `.beginPath()` immediately before standalone `.arc(...)` draws in `src/game/rig.ts` and `src/game/engine.ts`.

### D. Vampire Survivors Single-Source Obstacles
- Solid terrain (`mad_forest` trees, pines, rocks, fences; `inlaid_library` study desks; `night_city` neon kiosks; `abyss_kiln` / `boss_pantheon` pillars) is defined deterministically in `getObstacleInCell()` inside `src/game/vampireSurvivorsEngine.ts`.
- Do not hardcode separate hitbox arrays or draw scenery without checking `getObstacleInCell()`. Floor rendering, sliding physics (`resolveWorldCollision`), Relic placement (`initStageRelics`), and `minimap.obstacles` must all consume `getObstacleInCell()`.

### E. Zero-Spoiler Boss Vault Contract
- Undefeated bosses must remain hidden as `??? · Undiscovered Boss` in `BossAvatarModal.tsx` and `BossStatsModal.tsx`.
- Always query `getModeBossStats()` (`src/game/bossCatalog.ts`) rather than reading `BOSS_CATALOG` directly when listing locked bosses, and keep the **Boss Avatar** / **Boss Kill Stats** buttons hidden when `unlockedBossCount === 0`.

### F. Mode Style Guardrails
- **South Park Mode (`south_park`)**: Never enable MMTM neon backgrounds, DBZ transformations, Dark Souls stamina/Estus, or laser/neon impact sparks. Use matte construction-paper shapes, white snowflakes, **City Surge**, and South Park episode weapons.
- **Console Modes (`playstation`, `nintendo`, `xbox`)**: Strictly enforce historical platform exclusivity for playable heroes, enemies, and bosses.

### G. DBZ Transformation Curves (`src/game/transformations.ts`)
- Both main Stickfighter (`computePlayerPowerScore`) and Vampire Survivors (`computeVsPlayerPowerScore`) resolve against the 10-tier `PLAYER_TRANSFORMATION_MODES` table (`0, 6, 14, 24, 38, 55, 74, 96, 122, 150`).
- Main-game power progression is tuned to spread across an entire multi-wave/multi-stage arc so players experience mid-tier forms rather than hitting Tier 10 (*Omni Ascendant*) early. When tuning VS scaling, adjust `computeVsPlayerPowerScore` without compressing main-game thresholds.

### H. Static itch.io, Packaging & Styling Hygiene
- Gate any server API calls (`/api/*`) or WebSocket connections behind `!IS_STATIC_ITCH` (`import.meta.env.VITE_ITCH_STATIC === 'true'`).
- Style React components strictly with **Tailwind CSS v4** utility classes; avoid inline `<style>` tags or arbitrary CSS files.
- Keep the targeted `overrides` block in `package.json` (`electron-builder-squirrel-windows`, `global-agent`, `@electron/asar`, `tar`, and scoped `app-builder-lib`/`@electron/universal` `minimatch` + `semver`) intact unless upgrading `electron-builder` itself—they eliminate deprecated/vulnerable transitive dependencies and the blocked `electron-winstaller` install script while keeping `portable` and `nsis` builds clean.
- Windows desktop icon assets live in **`electron/`** (not `build/`, which is in `.gitignore`): `electron/icon.ico` (multi-size `256`→`16`px for `electron-builder` `.exe` & NSIS installer/uninstaller) and `electron/icon.png` (`256×256` runtime `BrowserWindow` icon).

---

## 4. Common Extension Recipes

### Adding a New Weapon
- **Standard / South Park Weapon**: Add stats & ID in `src/game/weapons.ts`, visual draw routine in `src/game/rig.ts`, and combat/projectile behavior in `src/game/engine.ts`.
- **Vampire Survivors Auto-Weapon**: Add weapon ID to `VsWeaponId`, define leveling notes and `catalystPassive` in `VS_WEAPONS` (`src/game/vampireSurvivorsData.ts`), and implement firing + rendering in `updateWeapons()` / `render()` inside `src/game/vampireSurvivorsEngine.ts`.

### Adding a New Boss (and Automatic Compendium + Theme Music)
1. Add the boss profile to its source module:
   - Creator or Dark Souls boss -> `src/game/bosses.ts`
   - South Park boss -> `src/game/southPark.ts`
   - Themed Universe boss -> `THEMED_UNIVERSES[id].bosses` in `src/game/themedUniverses.ts`
2. Ensure `catalogBossId` is set when spawning the boss in `src/game/engine.ts` (`vampireSurvivorsEngine.ts` pulls `catalogId` automatically via `buildAllModesBossPool()`).
3. `src/game/bossCatalog.ts` automatically indexes it, unlocks its Boss Avatar on first defeat, and `getBossThemeTrack()` (`src/game/musicTracks.ts`) generates/assigns its `BOSS OST` theme track.

### Adding a New Themed Universe Mode
1. Append the literal ID to `ThemedUniverseId` in `src/game/types.ts`.
2. Add the dropdown entry to `NON_STANDARD_MODE_OPTIONS` and full `ThemedUniverseDef` (menu palette, stages, heroes, minions, mini-bosses, bosses) in `src/game/themedUniverses.ts`.
3. Add `3+` fast 8/16-bit tracks under `THEMED_MUSIC_BANKS[id]` in `src/game/musicTracks.ts`.
4. Register tab metadata in `MODE_STATS_META` inside `src/game/bossCatalog.ts`.
5. Run `npm run lint` to verify all exhaustive `Record<ThemedUniverseId, ...>` maps compile cleanly.

---

## 5. Documentation Sync Checklist

Whenever finishing a meaningful feature or balance change, keep these project docs aligned:
- `README.md` — Player-facing features, rosters, controls, and quick-start scripts.
- `CHANGELOG.md` — Date-stamped **Added / Changed / Fixed** notes.
- `MAINTAINER.md` & `DOCUMENTATION.md` — Module tables, boss/weapon counts, and architectural invariants.
