# STRIKEVECTOR — GPU Stick Fighter

A high-FPS WebGL2 procedural vector stick-fighter built with React, TypeScript, PixiJS v8, and Web Audio synthesis. Features procedural inverse-kinematics (IK) combat, hitstop & camera shake juice, weapon arsenals, 10-tier DBZ-style player transformations, creator boss cinematics, a Daily Challenges Gacha vault, an Ironmouse-inspired gothic opera soundtrack mode, and a complete **South Park Mode**.

---

## Key Features

### Game Modes & Dynamic Themed Main Menu
- **Non-Standard & Themed Modes Dropdown**: All non-standard experiences are neatly grouped in a Main Menu dropdown alongside core modes (*Survival*, *Story*, *Roguelike*, *Local Co-Op*, *Local PvP*, *Online*, *MMTM Visuals*). Selecting any non-standard mode dynamically restyles the Main Menu palette, title typography, surge labels, hero cards, and soundtrack preview around that universe.
- **Main Menu Music Jukebox (240 Tracks / 27 Soundtracks)**: Click the top-bar **Music** button to browse, search, and play any track across Arcade MP3s, 16-Bit Rock, Gothic Opera, Dark Souls, Vectormon (`102` tracks), South Park, Vampire Survivors, Mega & Sonic, and all `19` Themed Universes & Fandoms—or click **Now Playing / Skip** to cycle through all `240` tracks straight from the main menu.
- **Boss Gallery Museum**: Click **Gallery** on the main menu to inspect defeated bosses as framed museum exhibits with **6 commissioned oil-painting portraits** (*Ironmouse*, *Vaelor*, *Trogdor*, *Adam Smasher*, *Ryomen Sukuna*, *Cyberdemon*) plus deterministic archival illustration plates for every remaining boss, each equipped with a **Theme Play** button, an **`!`** catchphrase button, and an enlarged **Accession Detail View**.
- **Survival & Co-Op Survival**: Endless escalating waves with stage transitions, stat pickups, jackpot slots, Creator Bosses, and randomized South Park boss crossovers.
- **Story & Co-Op Story**: Multi-stage progression through themed arenas culminating in Creator Boss encounters.
- **Roguelike & Co-Op Roguelike**: Draftable perks and cursed/legendary build modifiers between stages.
- **Dark Souls Gauntlet (10 Chapters / 30 Floors)**: Expanded 30-floor Abyss climb split into **10 distinct Abyssal Chapters** (*Undead Crypt*, *Cathedral of the Deep*, *Anor Londo Spires*, *Oolacile Chasm*, *Farron Keep*, *Irithyll Boreal Valley*, *Painted World of Ariandel*, *Archdragon Peak*, *Ringed City Ruins*, *Kiln of the First Flame*)—featuring chapter minions, mini-bosses (`Floors 2, 5, ..., 29`), and 10 iconic Abyssal Bosses (*Vaelor*, *Arch-Deacon Royce*, *Ornstein & Smough*, *Artorias*, *Abyss Watchers*, *Pontiff Sulyvahn*, *Blackflame Sister Friede*, *Nameless King*, *Slave Knight Gael*, *Malakor, Soul of Cinder*), backed by stamina, Estus, shield blocking, parries, and a 3-track symphonic soundtrack.
- **South Park Mode**: Complete standalone construction-paper mode with no MMTM, DBZ, Souls, or Roguelike overlays—just pure Season 1–current South Park combat, snowstorms, banjo/march grooves, and **City Surge**.
- **Vampire Survivors Mode (1:1 Top-Down Endless Auto-Battler)**: Selectable from the Main Menu dropdown (`Vampire Survivors Mode`), fully swapping the interface to a dedicated gothic Vampire Survivors menu & 2D top-down horde survival loop with a **Return to Stickfighter** Go Back button.
  - **All-Mode Playable Roster**: Unlock and play as Core Stickfighters, all 4 South Park Boys, every hero across all 19 Themed Universes, and any unlocked Boss Avatars from your Compendium (`bossCatalog`).
  - **Unified Enemy & 323-Boss Rush**: Combines regular minions, mini-bosses (dropping 1/3/5-item Treasure Chests), and all **323 bosses** from every mode into continuous endless swarms culminating in *Death, The Red Reaper*. Defeating major bosses also unlocks their Boss Avatars in Stickfighter.
  - **Bouncing Slimes, Perimeter Spawns, Wide Magnetic Pickups & 4 Unique Relics per Arena**: Enemies initially spawn along the furthest on-screen screen edges (`computeFurthestOnScreenSpawn`) and render as expressive bouncing Slimes with squash-and-stretch hops, horns, and boss crowns; trees, pines, rocks, fences, study desks, kiosks, and pillars have solid sliding collision; XP gems and pickups pull magnetically across an enlarged `215`px base pickup range with magnetic energy tethers; and each of the 5 arenas hides **4 unique Stage Relics** (*Ancient Forest Crown*, *Sandevistan Core*, *Sunbro's Estus Flask*, *Chaos Emerald Heart*, etc.) granting major permanent run boosts.
  - **Escape Menu Tactical Area Map & Scaled DBZ Transformations**: Pressing `Escape` opens a live radar showing your current position, obstacles, tiered XP diamonds, Health `+` pickups, Power-Ups/Chests, Bosses, and rim-pinned compass trackers for uncollected Stage Relics—while survivors ascend through **10 VS-scaled DBZ-style transformations** matching the horde scale.
  - **12 Evolvable Auto-Weapons + 13 Passives & Meta PowerUps Shop**: Automatic attacks up to `6` weapons + `6` passives with full chest evolutions (*Bloody Tear*, *Holy Vector Wand*, *Thousand Edge*, *Death Spiral*, *Heaven Sword*, *Unholy Vespers*, *Hellfire Meteor*, *Soul Eater*, *Thunder Loop*, *NO FUTURE*, *MaxTac Overdrive*, *Crimson Shroud*), destructible braziers, magnetic XP gems, 5 arenas (*Mad Forest*, *Inlaid Gothic Library*, *Night City Megablock 2077*, *Kiln of the Abyss*, *All-Universe Boss Pantheon*), permanent Gold PowerUps + Refund, and a 5-track 16-bit gothic OST.
- **Mega & Sonic Boss Rush (Side-Scroller) (`mega_sonic`)**: Selectable from the Main Menu dropdown while preserving STRIKEVECTOR's signature menu styling. Strips out weapon dropdowns in favor of **Basic Player Select**: **Mega Striker** (upgrading Arm X-Buster Cannon Lv.1–8 with charge shots) or **Sonic Dasher** (bounce-stomp Power Spin-Shoes Lv.1–8, Spin-Dash & air Homing Attack).
  - **323 Boss-Themed Stages & Existing Boss Audio**: Races through **323 side-scrolling acts** (one uniquely paletted stage per custom boss from `BOSS_CATALOG`) populated with bouncing **Slimes** from Vampire Survivors, springs, speed boost strips, rings, traversal OSTs, and `playBossEntrance()` + `BOSS OST · ...` boss theme music.
  - **Cinematic Centered Boss Arena & Auto-Collected Boss Drops**: Reaching the boss gate briefly pauses combat (`1.75s` letterbox intro), smoothly centers the camera on the arena with dual shutters closing on **both far-left and far-right edges** so the boss spawn is visibly framed, and automatically vacuums all dropped multi-item upgrades and heals into the player before opening Stage Clear.
  - **Hold-Jump Flight & DBZ Ascension**: Hold Jump in mid-air to hover/fly using a rechargeable flight fuel gauge; minion slimes occasionally drop weapon/health upgrades while bosses always drop multiple upgrades & heals; and kills + stage clears unlock all **10 DBZ-style Ascension forms**.
  - **Speedrunner Splits, Highest Level & Persistence**: Tracks live run timer (`MM:SS.cc`), per-stage split vs par (`S+`/`S`/`A`/`B` ranks, no-hit & speed bonuses), kills, coins/rings collected, **Highest Level Reached** on the Mega & Sonic main menu (alongside Best Act, Best Score, and Fastest Split), and PBs persisted in `localStorage`.
  - **Local-First Leaderboards**: Leaderboards default to **Local** unless an online database is explicitly configured (`SQL_HOST` + `SQL_DB_NAME` on the server or `VITE_ENABLE_GLOBAL_LEADERBOARD=true` for Firestore). Includes dedicated local tabs for **Mega & Sonic** (broken down by difficulty: speedrun time, act/level reached, coins collected, kills, score) and **Vampire Survivors** (kills, level reached, time survived, bosses slain, score).
- **Vectormon (Handheld Color RPG) (`vectormon`)**: Full-color classic Pokémon Red & Blue–style turn-based RPG inside a virtual handheld console (**Wide / Game Gear** and **Classic / Game Boy Color** shells with 4 finishes: Carbon, Berry, Teal, Amber), directly launchable via the Main Menu dropdown or `?mode=vectormon&autostart=1` while keeping STRIKEVECTOR menu styling.
  - **Classic Intro & Starting Loop**: Wake in your bedroom, withdraw a free **Potion** from your bedroom PC, head downstairs to **Mom**, and walk out toward Route 1 (where **Prof. Mon** intercepts you if you leave unprotected!). Inside **Prof. Mon's Lab**, choose 1 of 3 starters in a classic **BLAZE / VOLT / FROST** triangle (**Bowser**, **Metal Sonic**, **Hollow Knight**), receive the VectorDex, 8 Vector Balls, 2 Ultra V-Balls, Potions & a Revive, and fight **Rival Kai** with overhead `!` alerts.
  - **42 Connected Maps, 10 Distinct Towns & 323-Boss VectorDex**: Explore `3` starting interiors, `10` uniquely handcrafted towns (*New Vector Town* through *Apex Sanctum* with bridges, oasis, frozen lakes, moat, shrine, and lava rivers), `9` wild boss routes featuring one-way hoppable cliff ledges & ground item balls, `10` **Vectormon-Centers** (healing pad pulse animation, badge-tiered Vector Mart with `×1..×9` quantity selector, and full **Vector PC** Withdraw/Deposit Box Storage), and `10` **Gyms** with `GYM GUIDE` NPCs led by iconic STRIKEVECTOR bosses (*Eggman*, *Jinx*, *Artorias*, *Cyberdemon*, *Thor*, *Hades*, *Kaido*, *Muzan*, *Sukuna*, and Champion *Aizen*) culminating in the **Hall of Fame**.
  - **Interactive World Map & Waypoint System (`M` / `MAP`)**: Pixel-art island continent map displaying all 10 towns and 9 wild routes with a blinking player pin, pulsing golden waypoint marker, shortest-path BFS route highlight, `SET WAYPOINT` / `CLEAR WP` / `FLY HERE` popup, overworld compass HUD strip, hovering golden exit chevron leading through doors & routes, and arrival chimes.
  - **Authentic Red/Blue Battle & Start Menu**: Classic 7-item Start Menu (`DEX` with Detail Card, `TEAM`, `BAG`, `CARD` Trainer Card, `MAP`, `SAVE`, `OPT` Options), horizontal curtain-wipe encounter transition, right/left sprite slide-in, speed-based crits, `PSN`/`BRN`/`PRZ` status effects, Trainer 6-ball party indicators, hidden numeric foe HP, split `TYPE / PP / PWR` move box with `STRUGGLE` recoil fallback, animated HP drain with tick/low-HP SFX, shaking Vector Ball catches, passive Gym Badge stat boosts (`+4%` per badge), `50%` blackout money loss, **102-track Pokémon Red/Blue & anime-inspired OST** (Main Theme for start/menus, Boss Battle remix for Gym Leaders & bosses, plus 10 unique tracks per town across all 10 towns), and `localStorage` auto-save.
- **19 Themed Universe Modes** (plus *Dark Souls Gauntlet*, *South Park Mode*, *Vampire Survivors Mode*, *Mega & Sonic Boss Rush*, and *Vectormon* — **24 Non-Standard Modes** in total):
  - Includes the 10 fandom universe expansions: **Jujutsu Kaisen**, **Demon Slayer**, **Chainsaw Man**, **Hazbin Hotel**, **Hades**, **Hollow Knight**, **JoJo's Bizarre Adventure**, **Bleach**, **Arcane**, and **DOOM** (each with bespoke stages, heroes, minions, mini-bosses, 12 bosses, catchphrases, and 4 original 8-bar soundtrack tracks), alongside the 9 core themed modes below.
  - **Cyberpunk 2077 & Edgerunners Mode**: Night City & Arasaka arenas with *6* playable legends (*V (Male)*, *V (Female)*, *David Martinez*, *Lucy*, *Roman Carax*, *Talia Young*), Edgerunner minions & MaxTac mini-bosses, and **20 collectible bosses** (*Johnny Silverhand*, *Jackie Welles*, *Misty*, *Viktor Vektor*, *Weak Kingsley*, *Rebecca*, *Maine*, *Dorio*, *Kiwi*, *Pilar*, *Falco*, *Faraday*, *Adam Smasher*, *Panam Palmer*, *Judy Alvarez*, *Rogue*, *Takemura*, *Songbird*, *Solomon Reed*, *Kurt Hansen*), always featuring *"I Really Want to Stay at Your House (Edgerunners 16-Bit)"* on the menu and as the opening gameplay track before randomizing across 6 Cyberpunk tracks, paired with *Sandevistan Surge*.
  - **One Piece Grand Line Mode**: Play as Luffy's full **10-member Straw Hat crew** (*Monkey D. Luffy*, *Roronoa Zoro*, *Nami*, *Usopp*, *Sanji*, *Tony Tony Chopper*, *Nico Robin*, *Franky*, *Brook*, *Jinbe*) across Grand Line & Wano arenas against Marine/Pirate forces and **12 collectible bosses** (*Buggy*, *Arlong*, *Crocodile*, *God Enel*, *Rob Lucci*, *Akainu*, *Doflamingo*, *Katakuri*, *Mihawk*, *Big Mom*, *Kaido*, *Blackbeard*) with *Gear 5 Surge*.
  - **Sega Genesis Classics Mode**: *8* Genesis legends (*Sonic the Hedgehog*, *Tails*, *Knuckles*, *Axel Stone*, *Joe Musashi*, *Vectorman*, *Gunstar Red*, *Sparkster*), Badnik/Syndicate/Neo Zeed enemies, and **8 iconic bosses** (*Dr. Eggman*, *Metal Sonic*, *Mr. X*, *Death Adder*, *Neff*, *Shadow Master*, *Seven Force*, *Chaos Zero*) with *Blast Processing Surge*.
  - **Homestar Runner Mode**: *6* Free Country USA stages (*The Field*, *Strong Badia*, *Basement*, *Bubs' Stand*, *KOT Castle*, *Peasantry*), *6* heroes (*Homestar Runner*, *Strong Bad*, *The Cheat*, *Strong Mad*, *Coach Z*, *Homsar*), Teen Girl Squad & Cheat Commando foes, *5* mini-bosses (*Stinkoman*, *Senor Cardgage*, *Thnikkaman*, *Poopsmith*, *Marzipan*), and *8* bosses topped by **Trogdor the Burninator** with *Burninate Surge*.
  - **Dragon Ball Universe (`DB / DBZ / DBS / DBGT / Heroes`)**: Our longest saga gauntlet! *12* arenas (*23rd Budokai*, *Namek*, *Cell Games*, *Time Chamber*, *Kai World*, *Tournament of Power*, *Arctic Glacier*, *Planet M-2*, *Prison Planet*), *8* heroes (*UI Goku*, *UE Vegeta*, *Beast Gohan*, *Orange Piccolo*, *Future Trunks*, *DBS Broly*, *Gogeta*, *Golden/Black Frieza*), *8* saga minions, *8* mini-bosses (*Mercenary Tao*, *Raditz*, *Nappa*, *Ginyu*, *Dabura*, etc.), and **22 bosses** (*Demon King Piccolo*, *Frieza*, *Super Perfect Cell*, *Kid Buu*, *Beerus*, *Hit*, *Goku Black Rosé*, *Jiren*, *Broly*, *Moro*, *Super Baby Vegeta 2*, *Omega Shenron*, *Cumber*, *Hearts*, *Fused Zamasu*, and more) with *Kamehameha Surge*.
  - **The Matrix Movies Mode**: *6* Construct & Machine City stages featuring falling green digital rain, *5* heroes (*Neo*, *Trinity*, *Morpheus*, *Niobe*, *Seraph*), *4* enemies, *3* mini-bosses, and *6* bosses (*Agent Smith*, *The Twins*, *The Merovingian*, *Smith Megaswarm*, *Deus Ex Machina Sentinel*) with *Bullet-Time Surge*.
  - **Sony PlayStation Classics (Platform-Exclusive Roster)**: *6* stages from *Mount Olympus* to *Yharnam*, *7* PlayStation icons (*Kratos*, *Astro Bot*, *Ratchet*, *Jak & Daxter*, *Sly Cooper*, *Bloodborne Hunter*, *Cole MacGrath*), and *8* platform-exclusive bosses (*Zeus*, *Thor*, *Dr. Nefarious*, *Clockwerk*, *Father Gascoigne*, *Sweet Tooth*, *Nebulax*, *Baron Praxis*).
  - **Nintendo Classics (Platform-Exclusive Roster)**: *6* stages from *Mushroom Kingdom* to *Final Destination*, *7* Nintendo icons (*Mario*, *Link*, *Samus Aran*, *Kirby*, *Pikachu*, *Donkey Kong*, *Captain Falcon*), and *7* platform-exclusive bosses (*Bowser*, *Ganondorf*, *Ridley*, *King Dedede*, *King K. Rool*, *Mewtwo*, *Master Hand*).
  - **Xbox Classics (Platform-Exclusive Roster)**: *6* stages from *Installation 04* to *Bowerstone*, *6* Xbox legends (*Master Chief*, *The Arbiter*, *Marcus Fenix*, *Hero of Bowerstone*, *Jago*, *Blinx*), and *8* platform-exclusive bosses (*Tartarus*, *General RAAM*, *Atriox*, *Jack of Blades*, *Fulgore*, *Prophet of Regret*, *Gargos*, *The Gravemind*).
- **Local PvP & Co-Op**: Multi-slot keyboard + Xbox/PlayStation/XInput controller fighting with round-based scoring.

---

### South Park Mode
- **4 Playable Boys** (each with unique stats, quotes, ko-lines, and custom construction-paper rigs):
  - **Stan Marsh**: Balanced 4th Grader — *Sword of a Thousand Truths* & *Jimbo’s "Coming Right For Us!" Boomstick*
  - **Kyle Broflovski**: Quick & fiery striker — *High Jew Elf King’s Staff* & *"Kick the Baby!" Ike Cannon*
  - **Eric Cartman**: Big-boned tank — *Authoritah! Police Nightstick* & *Cheesy Poofs Mega-Blaster*
  - **Kenny McCormick**: Orange-parka daredevil — *Mysterion’s Nocturnal Sai* & *Anime Ninja Shuriken Barrage*
- **Dedicated South Park Weapon Loadout Menu**: Replaces the standard melee/ranged selector with episode-inspired melee and ranged weapons (mix-and-match or auto-equip signature sets).
- **142+ Character Roster Across Seasons 1–Current** (`71` regular enemies, `25` Celebrity Mini-Bosses, `42` Townsfolk/Monster/Celebrity Bosses, plus the `4` boys).
- **10 Themed Stages (with Snow & Blizzard Effects)**: *South Park Bus Stop (Snow)*, *South Park Elementary*, *Stark’s Pond (Blizzard)*, *Dead Celebrities Purgatory Plane*, *City Wok & City Wall*, *200 Celebrity Lawsuit Compound*, *Tegridy Farms (Winter)*, *Imaginationland Gate (Snow)*, *Casa Bonita Cliff*, and *Hall of Super Best Friends*.
- **Clean Construction-Paper Visuals & City Surge**:
  - White snowflake particles and matte construction-paper weapon/projectile colors (no neon glow lines or laser sights).
  - Top-left HUD displays the active boy's full name (*Stan Marsh*, *Kyle Broflovski*, *Eric Cartman*, *Kenny McCormick*) and theme color.
  - **City Surge** replaces *Vector Surge* with **ORDER READY** indicators, **City Wok Jackpot** / **City Surge Fever** banners, and randomized Tuong Lu Kim / City Wok callouts on activation.
- **Original South Park Soundtrack Bank (7 Tracks)**: Opens with an F♯ minor 142 BPM Primus-inspired banjo & slap-bass town theme (*South Park Town Theme*, *Tegridy Hoe-Down 16-Bit*, *Coon & Friends 16-Bit March*, *Quiet Mountain Snow*, *Quiet Mountain Broadway*, *City Wok Kung-Fu Banjo Shred*, *Casa Bonita Cliff-Dive Fiesta*).

---

### Boss Vault, Transformations & Creator Cinematics
- **323-Boss Compendium & Playable Boss Avatars**: Defeating bosses across any of the **24 tracked mode categories** (*Story*, *Survival*, *Roguelike*, *Dark Souls*, *South Park*, *Homestar Runner*, *Dragon Ball*, *Matrix*, *PlayStation*, *Nintendo*, *Xbox*, *Cyberpunk 2077*, *One Piece*, *Sega Genesis*, plus all 10 new fandom universes) unlocks them in the hidden-until-first-kill **Boss Avatar** selector and **Boss Kill Stats** window (undefeated bosses stay masked as `???`).
- **10-Tier Super Saiyan Player Transformations**: Ascending forms from *Base Vector (I)* through *Super Vector I–III*, *Vector Mystic*, *Prism God*, *Ultra Instinct*, and *Omni Ascendant (X)* with escalating spiked hair, bio-electric lightning, orbiting orbs, and spectral halo wings—paced smoothly across full runs in the main game and scaled directly into Vampire Survivors mode.
- **52 YouTube / Kick / Twitch Creator Bosses (+ Universal Boss Theme Music)**: *Ironmouse*, *Zentreya*, *Shylily*, *Asmongold*, *Lord Kebun*, *Buddha*, *BurntPeanut*, *Mr. Checkbook*, *X-Elixir*, *Queso-Load*, *iShowSpark*, *Moist-Blade*, *Kai Cenat*, *Ninja Hyper*, *PewDiePie*, *Markiplier*, *Jacksepticeye*, *Valkyrae*, *Pokimane*, *Ludwig*, *LolTyler1*, *Shroud*, *TimTheTatman*, *Jerma985*, *Dr. Disrespect*, *HasanAbi*, *Mizkif*, *Sodapoppin*, *Lirik*, *Summit1G*, *NICKMERCS*, *Sykkuno*, *Disguised Toast*, *Emiru*, *Fuslie*, *Tarik*, *TenZ*, *Vinesauce Vinny*, *Northernlion*, *VideoGameDunkey*, *Mori Calliope*, *Gawr Gura*, *Dokibird*, *Filian*, *CDawgVA*, *CoryxKenshin*, *Maximilian Dood*, *Jynxzi*, *CohhCarnage*, *Moonmoon*, *Technoblade*, and *Vsauce Michael* — plus signature per-boss theme songs and expanded Boss Avatar catchphrases for **all 323 bosses** across Creator, Dark Souls, South Park, and Themed Universe modes.
- **Boss Entrance & Spawn Shield**: `2.05s` sky-beam entrance cinematic (`0.65s` with Reduced Flashing) plus a temporary protective barrier (`4.0s` for major bosses, `1.6s` for mini-bosses).

---

### Daily Challenges & Gacha Point Bank
- **Daily Challenges Modal (`DailyChallengesModal`)**: 4 seeded daily missions across kills, boss takedowns, max combos, high scores, Survival waves, Story/Roguelike/Themed stages, Dark Souls floors, and South Park stages.
- **60-Day History Archive**: Previous days automatically roll into a persistent History tab so any completed but unclaimed challenges can still be collected later.
- **3-Reel Casino/Gacha Multiplier & Point Bank**: Claiming any completed challenge spins a 3-reel slot machine (`1x` payout, `1.5x` Double Pair, `2x` Mega Match, `3x` Triple `777` Jackpot). Completing all 4 daily challenges unlocks a **Full-House Daily Jackpot Spin** (`350` base pts × up to `3x`).

---

### Soundtrack Banks, Weapons Dropdowns & Track Switcher
- **16-Bit Symphonic & Operatic Driving Rock (9 Tracks)**: High-energy `arcade_rock` bank selectable directly from the core music toggle (*Valkyrie Overture 16-Bit*, *Cathedral Overdrive*, *Symphony of Neon Steel*, *Crimson Requiem Blitz*, *Aegis of the Fallen Star*, *Hyperion Choir Drive*, *Tempest Fugue 1994*, *Titanfall Aria*, *Final Vector Sonata*).
- **Gothic Opera (Ironmouse-Inspired — 8 Tracks)**: Expanded idol-opera & 16-bit gothic soundtrack (*Music Box of Fate* 116 BPM, *Cry For Me (WA WA WA)* 124 BPM, *Hell Again* 135 BPM, *Time to Feast* 148 BPM, *Devilicious · Anarchy* 115 BPM, *Battery* 138 BPM, plus 2 bonus cathedral/soprano themes) featuring celesta music-box & vibrato soprano synthesis.
- **Dragon Ball Universe (8 Tracks) & South Park (7 Tracks)**: *Dragon Ball* opens with **Cha-La Head-Cha-La (16-Bit Anime OP)** (`158 BPM`, E–D–C–G → D–G–A–Bm with synth-brass fanfare, dual-oscillator guitar lead, picked J-rock bass, and crash accents); *South Park* opens with **South Park Town Theme** (`142 BPM`, F♯ minor with 3-finger banjo roll, Primus-style slap bass, alt-rock guitar stabs, and cowbell pops). Both auto-randomize after two full 8-bar cycles during gameplay.
- **Themed Fast 8-Bit & 16-Bit OST Banks + Universal Boss Themes**: Every non-standard mode plays `4–8` original **8-bar (`128`-step)** tracks using **13 distinct hardware & genre synth profiles** (Sega Genesis YM2612 2-op FM slap bass/brass, SNES SPC700 warm flute/bell, NES 2A03 pulse/triangle, PS1 SPU strings/breakbeat, Xbox SoundStorm choir/taiko/guitar, Cyberpunk chorus synth + gated snare + sidechain ducking locked to *"I Really Want to Stay at Your House"* at 125 BPM D♯m/F♯maj on menu & opening run, Grand Line brass rock, TB-303 acid, banjo folk), plus automatic `BOSS OST · ...` theme overrides for **every boss** in the game.
- **Live Track Switcher**: Cycle tracks anytime from the **Next Track** button in the Main Menu top bar.
- **Expanded 18-Weapon Standard Arsenal (Tidy Dropdown UI) & MMTM Engine**: **10 Melee Styles** (*Katana Blade*, *Kinetic Bo Staff*, *Storm Parasol*, *Twin Neon Daggers*, *Vector Fists*, *Colossal Greatsword*, *Razor Chain Whip*, *Seismic War Hammer*, *Crimson War Scythe*, *Rocket Gauntlets*) and **8 Firearms** (*Dual Vector Pistols*, *Pulse Submachine Gun*, *Scatter Vector Shotgun*, *Hyper Railgun*, *Heavy Plasma Cannon*, *Tactical Shuriken Fan*, *Thermal Flamethrower*, *Arc Particle Laser*), cleanly organized in Main Menu `<select>` dropdowns alongside audio-reactive theater washes and customizable UI themes.

---

## Tech Stack & Project Structure
- **Frontend**: React 19, TypeScript, Tailwind CSS v4, PixiJS v8 (WebGL2/WebGPU), Lucide Icons, Motion
- **Audio**: Procedural Web Audio API synthesizer (`src/game/audio.ts` + `src/game/musicArrangements.ts` + `src/game/musicTracks.ts`) + HTML5 BGM track queue
- **Backend / Sync**: Express (`server.ts`), Drizzle ORM + PostgreSQL (`src/db/`), WebSocket multiplayer/relay support, Firebase config (`firebase-applet-config.json`)
- **Core Game Modules (`src/game/`)**:
  - `engine.ts` — Main game loop, physics, combat hitboxes, weapon finishers/projectiles, Matrix digital rain, particles, cinematics, AI, and HUD snapshots
  - `rig.ts` — Procedural vector stick-fighter, South Park construction-paper, and Themed Universe character renderers
  - `themedUniverses.ts` — Data-driven roster, stages, bosses, minions, mini-bosses, and menu themes across all 19 themed universe modes
  - `southPark.ts` — Complete South Park character specs, celebrity cameos, bosses, mini-bosses, and 10 stage themes
  - `musicArrangements.ts` & `musicTracks.ts` — 13 hardware/genre synth profiles, 8-bar (`128`-step) multi-bar MIDI arrangements, expanded mode playlists (`4–8` tracks each), Symphonic Rock / Gothic Opera / Creator Boss themes, and unit-tested boss theme resolution (`musicTracks.test.ts`)
  - `bosses.ts` & `bossCatalog.ts` — 52 Creator Bosses, Dark Souls 10-chapter roster, and unified 323-boss compendium
  - `vampireSurvivorsData.ts`, `vampireSurvivorsEngine.ts`, & `vsHelpers.ts` — 1:1 Vampire Survivors roster, 12 evolvable auto-weapons, 13 passives, 5 stages, furthest-perimeter spawning, wide magnetic XP/item attraction, bouncing Slimes, solid obstacle physics, 20 Stage Relics, Gold PowerUps shop, scaled DBZ forms, and tactical minimap snapshots
  - `sideScrollLogic.ts` & `sideScrollEngine.ts` — Mega & Sonic Boss Rush (`mega_sonic`) side-scroller engine: 323 boss-themed stages, Mega Striker & Sonic Dasher, Hold-Jump flight/hover, bouncing Slimes, centered cinematic boss arena with dual left/right barriers, auto-collected multi-item boss drops, DBZ transformations, and speedrunner splits
  - `vectormonTypes.ts`, `vectormonLogic.ts`, `vectormonData.ts`, `vectormonWorld.ts`, & `vectormonEngine.ts` — **Vectormon** handheld color RPG engine (`320×288` crisp pixel art): 323-boss VectorDex, Blaze/Volt/Frost starter triangle, 42 connected maps (10 towns, 9 routes, 10 V-Centers, 10 Gyms), bedroom PC Potion, Prof. Mon Route 1 interception, PC Box storage, Red/Blue battle loop, and `localStorage` auto-save
  - `dailyChallenges.ts` — Seeded daily mission generator, 60-day rollover history, and gacha slot payout logic
  - `transformations.ts` & `weapons.ts` — 10-tier transformation progression curves (Stickfighter + VS/Side-Scroller scaling) & 18 standard + 8 South Park weapon definitions

---

## Development & Packaging

### Prerequisites
- Node.js 20+ and npm (or Bun)

### Commands
```bash
# Install dependencies
npm install

# Run full-stack development server (port 3000)
npm run dev

# Type-check with TypeScript
npm run lint

# Build production client bundle
npm run build

# Build production server bundle
npm run build:server

# Package standalone static HTML5 build for itch.io
npm run package:itch

# Package Windows self-hosted server release
npm run package:win

# Package standalone Windows Electron .exe (Portable + Setup on Windows)
npm run package:exe

# Preview Electron desktop shell locally
npm run electron:preview
```

> Windows users can also double-click `deploy/windows/build-exe.bat` (alongside `deploy/windows/start-server.bat`) to build the `.exe` release cleanly with the custom multi-size **STRIKEVECTOR** icon (`electron/icon.ico`, covering executable, Portable launcher, taskbar, and Setup/Uninstaller). Targeted dependency overrides keep `npm install` free of deprecation warnings, blocked install scripts, and known audit vulnerabilities. See `AGENTS.md`, `MAINTAINER.md`, and `DOCUMENTATION.md` for architecture, agent development playbooks, and release workflows.

---

## Controls (Default Keyboard / Gamepad)
- **Move**: `A` / `D` or `Left Stick`
- **Jump**: `W` / `Space` or `A` / `Cross`
- **Light Melee Combo**: `J` or `X` / `Square`
- **Heavy Strike / Air Slam**: `K` or `Y` / `Triangle`
- **Ranged Fire**: `L` / `F` or `B` / `Circle`
- **Dash / Dodge**: `Shift` / `Left Bumper`
- **Vector Surge / City Surge**: `U` / `R` or `Right Trigger`
- **Dark Souls Mode**: Supports shoulder-button Souls controls (`RB`/`RT`/`LB`/`LT`), Estus Flask healing, parry/riposte, and backstep/roll options.
- **Mega & Sonic Boss Rush**: `A`/`D` or `Arrows` Move, Hold `W`/`Space`/`Up` Jump & Short Flight/Hover, `J`/`F` Buster (hold charge) or Sonic Spin-Homing (plus Jump Stomp), `Shift` Dash, `Esc`/`P` or `Start` Pause.
- **Vectormon (Handheld RPG)**: `WASD` / `Arrows` Move & navigate menus (or on-screen D-Pad), `Z` / `Enter` / `Space` **`A`** (Confirm / Talk / Interact), `X` / `Backspace` **`B`** (Back / Cancel), `Esc` / `Tab` **`START`** (Team, Bag, VectorDex, Town Map, Save), **`MAP`** button for instant fast-travel.
- **Controller Menu Navigation**: Use **D-Pad / Left Stick** to move focus across any menu, modal, draft, pause screen, or dropdown (`Left`/`Right` cycles focused `<select>` options and sliders), **LB/RB** to jump focus, **A** to confirm, **B** to go back, and **Start** as **`Escape`** everywhere.

<br />
<sub><em>Field note: Fighters who click the game's own name on the Main Menu might uncover a hidden transmission window — check back there occasionally for special announcements.</em></sub>
