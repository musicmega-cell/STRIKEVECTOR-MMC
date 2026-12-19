# STRIKEVECTOR — Maintainer Guide

Welcome to **STRIKEVECTOR**. This handbook explains how to run, navigate, extend, verify, and package the repository for ongoing human and AI-assisted development.

> For deep module tables and rendering invariants, pair this guide with `DOCUMENTATION.md` and `AGENTS.md`. For user-facing feature summaries, see `README.md`.

---

## 1. Repository Orientation

| Location | Role | When to Edit |
| --- | --- | --- |
| `AGENTS.md` | Fast-start coding-agent & developer onboarding manual (invariants, extension recipes, checklists) | Updating core project rules or agent workflows |
| `src/game/engine.ts` | Core Stickfighter simulation loop, physics, hitboxes, AI, waves, bosses, particles, HUD snapshot emission | Gameplay mechanics, wave rules, stage transitions, visual effects |
| `src/game/rig.ts` | Procedural PixiJS vector stick-fighter, South Park construction-paper, and Themed Universe renderers | Character visual traits, animations, weapons, bosses, hit flashes |
| `src/game/vampireSurvivorsEngine.ts` | Standalone top-down Canvas 2D horde auto-battler: bouncing Slimes, perimeter spawns, magnetic pickups, solid obstacles, Stage Relics, evolutions, VS-scaled DBZ forms, minimap radar data | Vampire Survivors combat, arena obstacles, Relics, or enemy behaviors |
| `src/game/vampireSurvivorsData.ts` | VS weapons, passives, stages, Gold PowerUps, and dynamic all-mode roster/enemy/boss pools | Adding VS weapons, passives, stages, or Gold upgrades |
| `src/game/vsHelpers.ts` | Pure unit-tested Vampire Survivors perimeter spawn & magnetic attraction helpers | Tuning on-screen spawn boundaries or magnetic pickup pull physics |
| `src/game/sideScrollLogic.ts` | Pure side-scroller rules for `mega_sonic`: Mega Striker & Sonic Dasher specs, 323 boss-themed stages, flight physics, multi-drop boss rolls, DBZ scaling, speedrun splits | Tuning side-scroller progression, par times, drops, or hero upgrades |
| `src/game/sideScrollEngine.ts` | Standalone Canvas 2D side-scrolling platformer & boss-rush engine (`SideScrollEngine`) | Mega & Sonic gameplay physics, slime hops, boss AI, camera, or HUD snapshots |
| `src/game/vectormonTypes.ts` / `vectormonLogic.ts` | Vectormon RPG types and pure battle math (type chart, capture formula, XP/leveling, `STRUGGLE_MOVE`, badge stat boost, blackout money loss) | Tuning Vectormon combat math or save schema |
| `src/game/vectormonData.ts` / `vectormonWorld.ts` | 323-boss `VECTORMON_DEX`, 3-starter triangle, 10 themed towns/Gym Leaders, and 42 connected maps (interiors, towns, routes, V-Centers, Gyms) | Adding towns, NPCs, wild pools, moves, or items |
| `src/game/vectormonEngine.ts` | Imperative `320×288` pixel-art Canvas 2D handheld RPG engine (`VectormonEngine`) with Red/Blue loop, PC Box storage, smooth HP drain, curtain wipes, and `localStorage` auto-save | Vectormon overworld, battle flow, UI overlays, or SFX |
| `src/game/transformations.ts` | 10-tier DBZ transformation specs + progression curves (`computePlayerPowerScore` & `computeVsPlayerPowerScore`) | Tuning form unlock pacing or aura/hair/orb parameters |
| `src/game/themedUniverses.ts` | Unified data specs (`THEMED_UNIVERSES`, `NON_STANDARD_MODE_OPTIONS`) for all 19 themed modes | Adding/tuning heroes, stages, minions, mini-bosses, bosses, or menu palettes |
| `src/game/southPark.ts` | South Park 4 boys + 142+ townsfolk/celebrity/boss specs & 10 stages | Expanding South Park roster, weapons, or stages |
| `src/game/bosses.ts` | `52` Creator Bosses + `10`-chapter Dark Souls Abyss progression | Tuning Creator Bosses or Dark Souls chapters (Floors 1–30) |
| `src/game/bossCatalog.ts` | Unified **323-boss** compendium (`24` categories) & zero-spoiler unlock/stats logic | Registering new boss pools or changing unlock/filter categories |
| `src/game/musicTracks.ts` / `musicFandoms.ts` | Data-driven 8/16-bit, Symphonic Rock, Gothic Opera, Vectormon chiptune, fandom, & universal per-boss track banks (`THEMED_MUSIC_BANKS`) | Adding/reworking tracks for any themed mode or boss |
| `src/game/audio.ts` | Procedural Web Audio SFX + step-sequencer engine | Sound effects, volume envelopes, synthesizer instruments |
| `src/App.tsx` | React UI shell, Main Menu, mode dropdown, HUD overlays, Pause/Game Over screens | Menu tabs, HUD cards, modals, controller/keyboard bindings |
| `src/components/` | Feature modals & special mode shells (`VectormonShell`, `SideScrollShell`, `VampireSurvivorsShell`, `VsTacticalMap`, `BossAvatarModal`, `BossStatsModal`, `DailyChallengesModal`, etc.) | UI popups, handheld/side-scroller/VS shells, leaderboards, theme customizer, MMTM visualizer |
| `server.ts` & `src/server/` | Express + HTTP + WebSocket multiplayer server & API routes | Online rooms, leaderboards, Firebase auth, `/api/export/*` |
| `electron/` | Desktop wrapper (`main.cjs`, `preload.cjs`, `icon.ico`, `icon.png`) + `electron-builder.json` | Desktop window size, tracked `.exe`/installer `.ico` & runtime icon, fullscreen shortcuts, Electron `.exe` builds |
| `scripts/` | Release automation (`package-itch.mjs`, `package-windows.mjs`, `package-exe.mjs`) | Build pipelines for itch.io, self-hosted server zip, and Windows `.exe` |
| `deploy/windows/` | Windows batch/PowerShell helpers (`start-server.bat`, `build-exe.bat`, install scripts) | One-click Windows server launch and `.exe` build workflows |

---

## 2. Local Development Workflows

### Prerequisites
- **Node.js 20+** and `npm`
- **Optional (Backend Only)**: PostgreSQL (`SQL_*` vars in `.env`) or explicit Firestore opt-in (`VITE_ENABLE_GLOBAL_LEADERBOARD=true`) if defaulting leaderboards to cloud mode. Leaderboards otherwise always default to **Local** (including dedicated **Mega & Sonic** difficulty-breakdown and **Survivors** local tabs). Pure single-player, local co-op/PvP, itch.io static builds, and the Electron desktop `.exe` require zero database setup.

### Running the App
```bash
# Install all dependencies (runtime + Vite + TypeScript + Electron)
npm install

# Start full-stack dev server (Express + WebSockets + Vite on http://localhost:3000)
npm run dev

# Preview desktop Electron wrapper against an existing dev/electron build
npm run electron:preview
```

- **Tip for Electron Live Testing**: Launch `npm run dev` in Terminal 1, then run `STRIKEVECTOR_URL=http://localhost:3000 npm run electron:preview` in Terminal 2. Press `F11` or `Alt+Enter` inside the desktop window to toggle fullscreen.

---

## 3. Coding Conventions & Critical Rules

1. **Keep Simulation Out of React (and Isolate Engine Effects)**:
   - All `requestAnimationFrame` state, movement, hitboxes, particles, and cooldowns belong in `StickFighterEngine` (`src/game/engine.ts`), `VampireSurvivorsEngine` (`src/game/vampireSurvivorsEngine.ts`), `SideScrollEngine` (`src/game/sideScrollEngine.ts`), or `VectormonEngine` (`src/game/vectormonEngine.ts`). React only reads throttled HUD snapshots and dispatches coarse commands (`startRun`, `togglePause`, `pressButton`, `quitToTitle`, etc.).
   - In `VampireSurvivorsShell.tsx`, `SideScrollShell.tsx`, and `VectormonShell.tsx`, pass dynamic React callbacks/audio via refs and keep the engine instantiation `useEffect` strictly keyed to run lifecycle props so parent re-renders never destroy/recreate an active run.
2. **PixiJS v8 Path Safety (`beginPath()`)**:
   - Always call `.beginPath()` before standalone `.arc(...)` draws in `src/game/rig.ts` and `src/game/engine.ts`. Without it, PixiJS v8 chains straight lines from prior subpaths or `(0, 0)`.
3. **Vampire Survivors Obstacle Single-Source-of-Truth**:
   - `getObstacleInCell()` in `vampireSurvivorsEngine.ts` must drive rendering (`renderStageFloorAndProps`), sliding collision (`resolveWorldCollision`), relic placement, and `minimap.obstacles` together so visual terrain and solid hitboxes never drift.
4. **Zero-Spoiler Boss Vault Contract**:
   - Never expose undefeated boss names outside `bossCatalog.ts`. Always query `getModeBossStats()` so undefeated slots render `??? · Undiscovered Boss`.
5. **South Park & Console Mode Guardrails**:
   - **South Park Mode**: Keep MMTM theater effects, DBZ transformations, Souls stamina/Estus, and neon sparks/laser windup lines disabled; stick to matte construction paper and white snowflakes.
   - **Console Modes (`playstation`, `nintendo`, `xbox`)**: Keep casts strictly historical platform-exclusives for each hardware ecosystem (no multi-platform third-party characters).
6. **Static / Offline Compatibility (`VITE_ITCH_STATIC=true`)**:
   - Both `npm run package:itch` and `npm run package:exe` compile the Vite client with `VITE_ITCH_STATIC=true` and `base=./`. Keep all `/api/*` fetches and WebSocket room calls gated behind `!IS_STATIC_ITCH` in `src/App.tsx`.
7. **Clean `package.json` Overrides**:
   - Retain the `overrides` entries in `package.json` (`electron-builder-squirrel-windows`, `global-agent`, `@electron/asar`, `tar`, and scoped `app-builder-lib`/`@electron/universal` `minimatch` + `semver`) unless upgrading `electron-builder` itself. They eliminate deprecated transitive packages, the blocked `electron-winstaller` install script, and all `npm audit` vulnerabilities without affecting `portable` / `nsis` builds.

---

## 4. Common Maintenance Tasks

### Adding a New Themed Mode
Follow the checklist in Section 4 of `DOCUMENTATION.md`:
1. Add the mode ID to `ThemedUniverseId` in `src/game/types.ts`.
2. Define its `NON_STANDARD_MODE_OPTIONS` entry and `THEMED_UNIVERSES[id]` object (stages, heroes, minions, mini-bosses, bosses, `menuStyle`) in `src/game/themedUniverses.ts`.
3. Add `3+` fast 8/16-bit tracks in `src/game/musicTracks.ts`.
4. Add its tab metadata to `MODE_STATS_META` in `src/game/bossCatalog.ts` (boss entries auto-register from `THEMED_UNIVERSES`).
5. Run `npm run lint` (`tsc --noEmit`) — TypeScript will point directly to any remaining record/switch maps requiring the new ID.

### Updating Existing Rosters or Soundtracks
- **Add/Edit Soundtrack Tracks**: Append an `ArcadeTrackDef` entry to any bank in `src/game/musicTracks.ts`. The Track Switcher in the Main Menu automatically picks it up.
- **Add/Edit Bosses**: Add to `CREATOR_BOSSES` (`src/game/bosses.ts`), `DARK_SOULS_CHAPTERS` (`src/game/bosses.ts`), `SOUTH_PARK_BOSSES` (`src/game/southPark.ts`), or `THEMED_UNIVERSES[id].bosses` (`src/game/themedUniverses.ts`). Verify `catalogBossId` is populated on spawn in `engine.ts`.

---

## 5. Verification Before Committing or Releasing

Always run both type-checking and a production build before creating distribution packages:

```bash
npm run lint     # Strict TypeScript check (tsc --noEmit)
npm run build    # Production Vite client bundle check
npx --yes tsx --test src/game/vectormonLogic.test.ts src/game/bossCatalog.test.ts src/game/musicTracks.test.ts src/game/vsHelpers.test.ts src/game/sideScrollLogic.test.ts src/lib/leaderboardLogic.test.ts
```

If modifying `server.ts` or multiplayer code, also verify the server bundle:

```bash
npm run build:server
```

---

## 6. Release & Packaging Pipelines

All build outputs land inside `release/` (gitignored):

| Target | Command | Output | Notes |
| --- | --- | --- | --- |
| **itch.io HTML5 Zip** | `npm run package:itch` | `release/strikevector-itch-html5.zip` | Standalone static HTML5 (`VITE_ITCH_STATIC=true`, `base=./`). Served by dev/prod server at `GET /api/export/itch`. |
| **Windows Self-Host Server** | `npm run package:win` | `release/strikevector-win/` & `.zip` | Bundles `dist/`, `dist-server/server.mjs`, `deploy/windows/start-server.bat`, and PowerShell installers. |
| **Windows Electron Desktop `.exe`** | `npm run package:exe` (or double-click `deploy\windows\build-exe.bat` on Windows) | `release/strikevector-exe/` | Packages standalone offline desktop builds using tracked `electron/icon.ico` + `electron/icon.png` (`STRIKEVECTOR-1.0.0-Portable.exe` and `STRIKEVECTOR-1.0.0-Setup.exe` when built on Windows or Linux+Wine; `win-unpacked/STRIKEVECTOR.exe` when built on Linux without Wine). |

### Windows `.bat` Quick Scripts (`deploy/windows/`)
- **`deploy/windows/start-server.bat`**: Runs inside `release/strikevector-win/` (or repo if `dist-server/` exists) to install production dependencies and start the Express + WebSocket game server on port `3000`.
- **`deploy/windows/build-exe.bat`**: Companion script for Windows developers—auto-locates repo root, installs dev/build dependencies if needed, executes `npm run package:exe`, and prints the built `.exe` artifacts in `release\strikevector-exe\`.
