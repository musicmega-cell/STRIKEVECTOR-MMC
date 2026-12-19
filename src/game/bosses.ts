export type CreatorBossId =
  | 'ironmouse'
  | 'zentreya'
  | 'shylily'
  | 'asmongold'
  | 'lord_kebun'
  | 'buddha'
  | 'burntpeanut'
  | 'mr_checkbook'
  | 'x_elixir'
  | 'caseoh'
  | 'ishowspark'
  | 'moist_blade'
  | 'kai_cenat'
  | 'ninja_hyper'
  | 'pewdiepie'
  | 'markiplier'
  | 'jacksepticeye'
  | 'valkyrae'
  | 'pokimane'
  | 'ludwig'
  | 'tyler1'
  | 'shroud'
  | 'timthetatman'
  | 'jerma985'
  | 'dr_disrespect'
  | 'hasanabi'
  | 'mizkif'
  | 'sodapoppin'
  | 'lirik'
  | 'summit1g'
  | 'nickmercs'
  | 'sykkuno'
  | 'disguised_toast'
  | 'emiru'
  | 'fuslie'
  | 'tarik'
  | 'tenz'
  | 'vinesauce'
  | 'northernlion'
  | 'dunkey'
  | 'mori_calliope'
  | 'gawr_gura'
  | 'dokibird'
  | 'filian'
  | 'cdawgva'
  | 'coryxkenshin'
  | 'maximilian_dood'
  | 'jynxzi'
  | 'cohhcarnage'
  | 'moonmoon'
  | 'technoblade'
  | 'vsauce_michael'
  | 'ds_vaelor'
  | 'ds_deacons'
  | 'ds_ornstein_smough'
  | 'ds_artorias'
  | 'ds_abyss_watchers'
  | 'ds_pontiff'
  | 'ds_friede'
  | 'ds_nameless_king'
  | 'ds_gael'
  | 'ds_malakor'
  | 'south_park_boss'
  | 'themed_boss';

export type BossAccessoryKind =
  | 'devil_wings'
  | 'cyber_dragon'
  | 'orca_fins'
  | 'bald_crown_greatsword'
  | 'fedora_chain'
  | 'shades_rooster'
  | 'peanut_shell'
  | 'cash_crown'
  | 'spiky_headset'
  | 'giant_hoodie'
  | 'lightning_dreads'
  | 'white_tee_mane'
  | 'kai_crown'
  | 'ninja_headband'
  | 'pewdie_wave'
  | 'mark_stache'
  | 'jack_eye'
  | 'valky_wings'
  | 'poki_halo'
  | 'ludwig_suit'
  | 'tyler_headset'
  | 'shroud_visor'
  | 'tim_crown'
  | 'jerma_mask'
  | 'doc_mullet_shades'
  | 'hasan_shades'
  | 'miz_box'
  | 'soda_beanie'
  | 'lirik_cat_ears'
  | 'summit_bandana'
  | 'nick_helm'
  | 'sykkuno_sprout'
  | 'toast_mask'
  | 'emiru_ribbon'
  | 'fuslie_guitar'
  | 'tarik_trophy'
  | 'tenz_katana_aura'
  | 'vine_shroom'
  | 'nl_egg_shades'
  | 'dunkey_cap'
  | 'calli_scythe_horns'
  | 'gura_trident_fin'
  | 'doki_dragoon'
  | 'filian_cat_ears'
  | 'connor_crown'
  | 'cory_samurai_mask'
  | 'max_arcade_visor'
  | 'jynxzi_sledge'
  | 'cohh_paladin_crest'
  | 'moon_bald_halo'
  | 'techno_pig_crown'
  | 'vsauce_eyebrows'
  | 'abyss_gatekeeper'
  | 'abyss_executioner'
  | 'abyss_demon_lord'
  | 'astral_architect';

export interface BossProfileDef {
  id: CreatorBossId | string;
  name: string;
  title: string;
  platformTag: string;
  primaryColor: number;
  glowColor: number;
  accentHex: string;
  scale: number;
  accessory: BossAccessoryKind;
  specialCallout: string;
  spawnQuote: string;
  specialStyle: 'sonic_nova' | 'blitz_slash' | 'tidal_wave' | 'greatsword_quake' | 'heist_burst' | 'laser_sweep' | 'goober_bombs' | 'abyss_hellfire';
}

export const CREATOR_BOSSES: BossProfileDef[] = [
  {
    id: 'ironmouse',
    name: 'IRONMOUSE',
    title: 'Pink Demoness of High Notes',
    platformTag: 'Twitch',
    primaryColor: 0xf472b6,
    glowColor: 0xec4899,
    accentHex: '#ec4899',
    scale: 1.38,
    accessory: 'devil_wings',
    specialCallout: 'OPERA SCREAM NOVA!',
    spawnQuote: 'BOW BEFORE THE PINK GREMLIN!',
    specialStyle: 'sonic_nova',
  },
  {
    id: 'zentreya',
    name: 'ZENTREYA',
    title: 'Cybernetic Toaster Dragon',
    platformTag: 'Twitch',
    primaryColor: 0xef4444,
    glowColor: 0xf97316,
    accentHex: '#ef4444',
    scale: 1.46,
    accessory: 'cyber_dragon',
    specialCallout: 'TTS OVERDRIVE BLITZ!',
    spawnQuote: 'SYSTEM ALERT: DRAGON PROTOCOL ACTIVE.',
    specialStyle: 'blitz_slash',
  },
  {
    id: 'shylily',
    name: 'SHYLILY',
    title: 'Sovereign of the Womp',
    platformTag: 'Twitch',
    primaryColor: 0xe2e8f0,
    glowColor: 0x38bdf8,
    accentHex: '#38bdf8',
    scale: 1.4,
    accessory: 'orca_fins',
    specialCallout: 'WOMP WOMP TIDAL SURGE!',
    spawnQuote: 'WOMP WOMP! TIME TO SWIM!',
    specialStyle: 'tidal_wave',
  },
  {
    id: 'asmongold',
    name: 'ASMONGOLD',
    title: 'Bald King of Transmog',
    platformTag: 'Twitch / Kick',
    primaryColor: 0xfbbf24,
    glowColor: 0xd97706,
    accentHex: '#f59e0b',
    scale: 1.48,
    accessory: 'bald_crown_greatsword',
    specialCallout: 'IT IS WHAT IT IS SLAM!',
    spawnQuote: 'THERE IT IS, DOOD. BIG SWORD TIME.',
    specialStyle: 'greatsword_quake',
  },
  {
    id: 'lord_kebun',
    name: 'LORD KEBUN',
    title: 'Chang Gang Syndicate Don',
    platformTag: 'Kick / Twitch',
    primaryColor: 0xfb7185,
    glowColor: 0xe11d48,
    accentHex: '#f43f5e',
    scale: 1.42,
    accessory: 'fedora_chain',
    specialCallout: 'CG VAULT HEIST BLITZ!',
    spawnQuote: 'YOU STEPPED INTO CHANG GANG TURF!',
    specialStyle: 'heist_burst',
  },
  {
    id: 'buddha',
    name: 'BUDDHA',
    title: 'Rooster Resto Architect',
    platformTag: 'Kick / Twitch',
    primaryColor: 0x34d399,
    glowColor: 0x10b981,
    accentHex: '#10b981',
    scale: 1.44,
    accessory: 'shades_rooster',
    specialCallout: 'CLEANBOIS HYPER SWEEP!',
    spawnQuote: 'SAY HELLO TO THE ROOSTER EMPEROR.',
    specialStyle: 'laser_sweep',
  },
  {
    id: 'burntpeanut',
    name: 'BURNTPEANUT',
    title: 'Crispy Tactical Goober',
    platformTag: 'Twitch / YouTube',
    primaryColor: 0xf59e0b,
    glowColor: 0xea580c,
    accentHex: '#ea580c',
    scale: 1.42,
    accessory: 'peanut_shell',
    specialCallout: 'ROASTED GOOBER BARRAGE!',
    spawnQuote: 'EXTRA CRISPY. EXTRA DANGEROUS.',
    specialStyle: 'goober_bombs',
  },
  {
    id: 'mr_checkbook',
    name: 'MR. CHECKBOOK',
    title: 'Last To Leave Arena Champion',
    platformTag: 'YouTube',
    primaryColor: 0x22d3ee,
    glowColor: 0xec4899,
    accentHex: '#22d3ee',
    scale: 1.44,
    accessory: 'cash_crown',
    specialCallout: '$1,000,000 CHALLENGE DROP!',
    spawnQuote: 'LAST STICK FIGHTER IN THE CIRCLE WINS!',
    specialStyle: 'sonic_nova',
  },
  {
    id: 'x_elixir',
    name: 'X-ELIXIR',
    title: 'Six-Consoles Speed Demon',
    platformTag: 'Kick / Twitch',
    primaryColor: 0xc084fc,
    glowColor: 0xa855f7,
    accentHex: '#a855f7',
    scale: 1.4,
    accessory: 'spiky_headset',
    specialCallout: '6-CONSOLES WARP SLAM!',
    spawnQuote: 'DUD—DUD—WATCH THIS DASH!',
    specialStyle: 'blitz_slash',
  },
  {
    id: 'caseoh',
    name: 'QUESO-LOAD',
    title: '1x1 Gravity Titan',
    platformTag: 'Twitch / YouTube',
    primaryColor: 0xfb923c,
    glowColor: 0x3b82f6,
    accentHex: '#fb923c',
    scale: 1.68,
    accessory: 'giant_hoodie',
    specialCallout: 'BAN HAMMER EARTHQUAKE!',
    spawnQuote: 'WHO SAID IM BUILT LIKE A PLATFORM?!',
    specialStyle: 'greatsword_quake',
  },
  {
    id: 'ishowspark',
    name: 'ISHOWSPARK',
    title: 'High-Voltage Backflip Striker',
    platformTag: 'YouTube',
    primaryColor: 0xf87171,
    glowColor: 0xef4444,
    accentHex: '#ef4444',
    scale: 1.42,
    accessory: 'lightning_dreads',
    specialCallout: 'THUNDER BACKFLIP BURST!',
    spawnQuote: 'RUFF RUFF! SEWEY OVERDRIVE!',
    specialStyle: 'blitz_slash',
  },
  {
    id: 'moist_blade',
    name: 'MOIST-BLADE',
    title: 'White-Tee Sensei',
    platformTag: 'YouTube / Twitch',
    primaryColor: 0xf8fafc,
    glowColor: 0x38bdf8,
    accentHex: '#38bdf8',
    scale: 1.42,
    accessory: 'white_tee_mane',
    specialCallout: 'WOOOOO! SONIC SCREAM!',
    spawnQuote: 'THIS IS THE GREATEST BOSS FIGHT OF ALL TIME.',
    specialStyle: 'tidal_wave',
  },
  {
    id: 'kai_cenat',
    name: 'KAI CENAT',
    title: 'AMP Subathon Emperor',
    platformTag: 'Twitch',
    primaryColor: 0xf97316,
    glowColor: 0xfacc15,
    accentHex: '#f97316',
    scale: 1.42,
    accessory: 'kai_crown',
    specialCallout: 'MAFIATHON HYPER HYPE DROP!',
    spawnQuote: 'CHAT WE LIVE! SOUND THE HORNS!',
    specialStyle: 'sonic_nova',
  },
  {
    id: 'ninja_hyper',
    name: 'NINJA HYPER',
    title: 'Blue-Hair Victory Architect',
    platformTag: 'Twitch / Kick',
    primaryColor: 0x06b6d4,
    glowColor: 0xfacc15,
    accentHex: '#06b6d4',
    scale: 1.4,
    accessory: 'ninja_headband',
    specialCallout: 'PON PON BLITZKRIEG!',
    spawnQuote: 'THE BLENDER IS LOCKED IN. TIME TO BUILD.',
    specialStyle: 'blitz_slash',
  },
  {
    id: 'pewdiepie',
    name: 'PEWDIEPIE',
    title: 'Brofist Floor-Gang Monarch',
    platformTag: 'YouTube',
    primaryColor: 0xef4444,
    glowColor: 0xf43f5e,
    accentHex: '#ef4444',
    scale: 1.45,
    accessory: 'pewdie_wave',
    specialCallout: 'MEGA BROFIST TAMBOURINE TOWER!',
    spawnQuote: 'FLOOR GANG OUH! RESPECT THE TAMBOURINE!',
    specialStyle: 'greatsword_quake',
  },
  {
    id: 'markiplier',
    name: 'MARKIPLIER',
    title: 'King of the Five Nights',
    platformTag: 'YouTube',
    primaryColor: 0xdc2626,
    glowColor: 0xf472b6,
    accentHex: '#dc2626',
    scale: 1.44,
    accessory: 'mark_stache',
    specialCallout: 'BITE OF 87 WARFSTACHE STRIKE!',
    spawnQuote: 'HELLO EVERYBODY! WELCOME TO YOUR DOOM!',
    specialStyle: 'laser_sweep',
  },
  {
    id: 'jacksepticeye',
    name: 'JACKSEPTICEYE',
    title: 'High-Decibel Gaelic Tornado',
    platformTag: 'YouTube',
    primaryColor: 0x22c55e,
    glowColor: 0x4ade80,
    accentHex: '#22c55e',
    scale: 1.42,
    accessory: 'jack_eye',
    specialCallout: 'TOP OF THE MORNIN BELL QUAKE!',
    spawnQuote: 'SPEED IS KEY! LET US GO ALL OUT!',
    specialStyle: 'sonic_nova',
  },
  {
    id: 'valkyrae',
    name: 'VALKYRAE',
    title: 'Crimson Sun Queen',
    platformTag: 'YouTube / Twitch',
    primaryColor: 0xe11d48,
    glowColor: 0xfb7185,
    accentHex: '#fb7185',
    scale: 1.38,
    accessory: 'valky_wings',
    specialCallout: 'THE AUDACITY CRIMSON SLASH!',
    spawnQuote: 'OH THE AUDACITY! PREPARE TO LOSE!',
    specialStyle: 'blitz_slash',
  },
  {
    id: 'pokimane',
    name: 'POKIMANE',
    title: 'Cozy Crown Sovereign',
    platformTag: 'Twitch / YouTube',
    primaryColor: 0xa855f7,
    glowColor: 0xf472b6,
    accentHex: '#c084fc',
    scale: 1.38,
    accessory: 'poki_halo',
    specialCallout: 'STARLIGHT COZY NOVA!',
    spawnQuote: 'STAY COZY—WHILE YOU STILL CAN!',
    specialStyle: 'tidal_wave',
  },
  {
    id: 'ludwig',
    name: 'LUDWIG',
    title: 'Mogul Moves Mastermind',
    platformTag: 'YouTube / Twitch',
    primaryColor: 0xec4899,
    glowColor: 0x38bdf8,
    accentHex: '#ec4899',
    scale: 1.4,
    accessory: 'ludwig_suit',
    specialCallout: 'BOYS! PLAN IS SIMPLE STRIKE!',
    spawnQuote: 'THE PLAN IS SIMPLE: I WIN.',
    specialStyle: 'heist_burst',
  },
  {
    id: 'tyler1',
    name: 'LOLTYLER1',
    title: 'Constructed Differently Juggernaut',
    platformTag: 'Twitch',
    primaryColor: 0xb91c1c,
    glowColor: 0xf97316,
    accentHex: '#f97316',
    scale: 1.54,
    accessory: 'tyler_headset',
    specialCallout: 'ALPHA ROAR CHALLENGER SLAM!',
    spawnQuote: 'GET OFF MY STAGE! BUILT DIFFERENT!',
    specialStyle: 'greatsword_quake',
  },
  {
    id: 'shroud',
    name: 'SHROUD',
    title: 'Human Aimbot Tactician',
    platformTag: 'Twitch',
    primaryColor: 0x38bdf8,
    glowColor: 0x22d3ee,
    accentHex: '#38bdf8',
    scale: 1.4,
    accessory: 'shroud_visor',
    specialCallout: 'INSANE FLICK LASER BARRAGE!',
    spawnQuote: 'ZERO MISSES. LOCKING TARGETS.',
    specialStyle: 'laser_sweep',
  },
  {
    id: 'timthetatman',
    name: 'TIMTHETATMAN',
    title: 'Fall Damage Overlord',
    platformTag: 'YouTube / Twitch',
    primaryColor: 0xeab308,
    glowColor: 0xfacc15,
    accentHex: '#eab308',
    scale: 1.52,
    accessory: 'tim_crown',
    specialCallout: 'TATMAN ARMY GRAVITY DROP!',
    spawnQuote: 'SPEC-TATMAN IS WATCHING EVERY MOVE!',
    specialStyle: 'goober_bombs',
  },
  {
    id: 'jerma985',
    name: 'JERMA985',
    title: 'Chaotic Compact Wildcard',
    platformTag: 'Twitch',
    primaryColor: 0x8b5cf6,
    glowColor: 0x34d399,
    accentHex: '#8b5cf6',
    scale: 1.38,
    accessory: 'jerma_mask',
    specialCallout: 'GIANT ENEMY SPIDER SWARM!',
    spawnQuote: 'NO CHAT—IM NOT DOING THE SPIN ATTACK!',
    specialStyle: 'heist_burst',
  },
  {
    id: 'dr_disrespect',
    name: 'DR. DISRESPECT',
    title: 'Two-Time Arena Champion',
    platformTag: 'YouTube / Kick',
    primaryColor: 0xdc2626,
    glowColor: 0x09090b,
    accentHex: '#ef4444',
    scale: 1.5,
    accessory: 'doc_mullet_shades',
    specialCallout: 'VIOLENCE SPEED MOMENTUM SLAM!',
    spawnQuote: 'WELCOME TO THE ARENA! THINK YOU CAN TOUCH THE TWO-TIME?!',
    specialStyle: 'blitz_slash',
  },
  {
    id: 'hasanabi',
    name: 'HASANABI',
    title: 'Chatterton Broadcast Colossus',
    platformTag: 'Twitch',
    primaryColor: 0xef4444,
    glowColor: 0xfacc15,
    accentHex: '#f87171',
    scale: 1.52,
    accessory: 'hasan_shades',
    specialCallout: 'STUNLOCK RANT SHOCKWAVE!',
    spawnQuote: 'CHATTER DETECTED! PREPARE FOR A 45-MINUTE STUNLOCK!',
    specialStyle: 'greatsword_quake',
  },
  {
    id: 'mizkif',
    name: 'MIZKIF',
    title: 'OTK Scuffed Box Monarch',
    platformTag: 'Twitch',
    primaryColor: 0x60a5fa,
    glowColor: 0xfbbf24,
    accentHex: '#60a5fa',
    scale: 1.4,
    accessory: 'miz_box',
    specialCallout: 'SM64 WORLD RECORD CHOP!',
    spawnQuote: 'WAIT CHAT—IS THIS RUN DEAD ALREADY?!',
    specialStyle: 'goober_bombs',
  },
  {
    id: 'sodapoppin',
    name: 'SODAPOPPIN',
    title: 'Pyah Variety Pioneer',
    platformTag: 'Twitch',
    primaryColor: 0xa855f7,
    glowColor: 0x22d3ee,
    accentHex: '#a855f7',
    scale: 1.42,
    accessory: 'soda_beanie',
    specialCallout: 'FERAL DRUID FANG BARRAGE!',
    spawnQuote: 'PYAH! VARIETY ARENA PROTOCOL ENGAGED!',
    specialStyle: 'blitz_slash',
  },
  {
    id: 'lirik',
    name: 'LIRIK',
    title: 'Night Stream Waffle Phantom',
    platformTag: 'Twitch',
    primaryColor: 0x6366f1,
    glowColor: 0xfbbf24,
    accentHex: '#818cf8',
    scale: 1.42,
    accessory: 'lirik_cat_ears',
    specialCallout: 'SUB SUNDAY OVERDRIVE!',
    spawnQuote: 'BEANS DETECTED. ENGAGING NIGHT STREAM.',
    specialStyle: 'laser_sweep',
  },
  {
    id: 'summit1g',
    name: 'SUMMIT1G',
    title: 'Molotov Clutch Veteran',
    platformTag: 'Twitch',
    primaryColor: 0x3b82f6,
    glowColor: 0xf97316,
    accentHex: '#3b82f6',
    scale: 1.42,
    accessory: 'summit_bandana',
    specialCallout: '1G MOLOTOV INFERNO!',
    spawnQuote: 'WATCH THE MOLLY—OH NO, NOT AGAIN!',
    specialStyle: 'abyss_hellfire',
  },
  {
    id: 'nickmercs',
    name: 'NICKMERCS',
    title: 'MFAM Gauntlet Gladiator',
    platformTag: 'Kick / Twitch',
    primaryColor: 0x16a34a,
    glowColor: 0xfef08a,
    accentHex: '#22c55e',
    scale: 1.48,
    accessory: 'nick_helm',
    specialCallout: 'MFAM SPARTAN PUSH!',
    spawnQuote: 'MFAM STAND UP! NO RETREAT IN THE RING!',
    specialStyle: 'greatsword_quake',
  },
  {
    id: 'sykkuno',
    name: 'SYKKUNO',
    title: 'Oh Jesus Masked Strategist',
    platformTag: 'YouTube / Twitch',
    primaryColor: 0x4ade80,
    glowColor: 0x22c55e,
    accentHex: '#4ade80',
    scale: 1.38,
    accessory: 'sykkuno_sprout',
    specialCallout: 'IMPOSTOR WATER GUN HEIST!',
    spawnQuote: 'OH JESUS—I DIDNT MEAN TO SOLO WIPE THE LOBBY!',
    specialStyle: 'heist_burst',
  },
  {
    id: 'disguised_toast',
    name: 'DISGUISED TOAST',
    title: '400 IQ Toast Tactician',
    platformTag: 'Twitch / YouTube',
    primaryColor: 0xd97706,
    glowColor: 0xfde047,
    accentHex: '#f59e0b',
    scale: 1.4,
    accessory: 'toast_mask',
    specialCallout: 'GOLDEN TOAST CHECKMATE!',
    spawnQuote: 'FIVE MOVES AHEAD OF YOUR COMBO, DETECTIVE.',
    specialStyle: 'laser_sweep',
  },
  {
    id: 'emiru',
    name: 'EMIRU',
    title: 'Starforged Cosplay Empress',
    platformTag: 'Twitch',
    primaryColor: 0xf472b6,
    glowColor: 0xc084fc,
    accentHex: '#f472b6',
    scale: 1.38,
    accessory: 'emiru_ribbon',
    specialCallout: 'STARFORGED KIRBY NOVA!',
    spawnQuote: 'POYO! READY FOR BOSS TIER COSPLAY POWER?!',
    specialStyle: 'sonic_nova',
  },
  {
    id: 'fuslie',
    name: 'FUSLIE',
    title: 'Guitar Riff Showstopper',
    platformTag: 'YouTube / Twitch',
    primaryColor: 0xfb7185,
    glowColor: 0xfde047,
    accentHex: '#fb7185',
    scale: 1.38,
    accessory: 'fuslie_guitar',
    specialCallout: 'APRIL FOOZE SONIC RIFF!',
    spawnQuote: 'IF YOURE BROKE IM BUSY—CHORD DROP!',
    specialStyle: 'sonic_nova',
  },
  {
    id: 'tarik',
    name: 'TARIK',
    title: 'Major MVP Tactical Ace',
    platformTag: 'Twitch',
    primaryColor: 0x0ea5e9,
    glowColor: 0xfacc15,
    accentHex: '#38bdf8',
    scale: 1.42,
    accessory: 'tarik_trophy',
    specialCallout: 'ONE-TAP RADIANITE BREACH!',
    spawnQuote: 'CONTENT TIME! LOCKING IN THE WATCH PARTY!',
    specialStyle: 'laser_sweep',
  },
  {
    id: 'tenz',
    name: 'TENZ',
    title: 'Flick-Shot Senpai Phantom',
    platformTag: 'Twitch',
    primaryColor: 0xef4444,
    glowColor: 0x38bdf8,
    accentHex: '#ef4444',
    scale: 1.4,
    accessory: 'tenz_katana_aura',
    specialCallout: 'TAILWIND DASH PHANTOM ACE!',
    spawnQuote: 'MY DPI CHANGED MID-FIGHT. GOOD LUCK.',
    specialStyle: 'blitz_slash',
  },
  {
    id: 'vinesauce',
    name: 'VINESAUCE VINNY',
    title: 'Corrupter of Cartridges',
    platformTag: 'Twitch / YouTube',
    primaryColor: 0x22c55e,
    glowColor: 0xa855f7,
    accentHex: '#22c55e',
    scale: 1.42,
    accessory: 'vine_shroom',
    specialCallout: 'REALTIME ROM CORRUPTION BURST!',
    spawnQuote: 'SPEEN!! CHECK OUT THIS CORRUPTED REALITY!',
    specialStyle: 'goober_bombs',
  },
  {
    id: 'northernlion',
    name: 'NORTHERNLION',
    title: 'Roguelike Banter Philosopher',
    platformTag: 'Twitch / YouTube',
    primaryColor: 0xeab308,
    glowColor: 0xfef08a,
    accentHex: '#eab308',
    scale: 1.44,
    accessory: 'nl_egg_shades',
    specialCallout: 'ISAAC BRIMSTONE MONOLOGUE!',
    spawnQuote: 'CAREER SUICIDE?! NO, PURE ROGUELIKE SYNERGY!',
    specialStyle: 'laser_sweep',
  },
  {
    id: 'dunkey',
    name: 'VIDEOGAMEDUNKEY',
    title: 'Knack-2 Mastahpiece Sovereign',
    platformTag: 'YouTube',
    primaryColor: 0xec4899,
    glowColor: 0xfacc15,
    accentHex: '#ec4899',
    scale: 1.46,
    accessory: 'dunkey_cap',
    specialCallout: 'SUPER MARIO BROTHAS 2 SLAM!',
    spawnQuote: 'NOT EVEN CLOSE, BABY! SPAGHETTI AND MEATBALLS!',
    specialStyle: 'greatsword_quake',
  },
  {
    id: 'mori_calliope',
    name: 'MORI CALLIOPE',
    title: 'Underworld Myth Rap Reaper',
    platformTag: 'YouTube',
    primaryColor: 0xf43f5e,
    glowColor: 0xfda4af,
    accentHex: '#f43f5e',
    scale: 1.44,
    accessory: 'calli_scythe_horns',
    specialCallout: 'DEAD BEATS UNDERWORLD REAP!',
    spawnQuote: 'GUH! TIME TO HARVEST ANOTHER STICK FIGHTER SOUL!',
    specialStyle: 'abyss_hellfire',
  },
  {
    id: 'gawr_gura',
    name: 'GAWR GURA',
    title: 'Atlantis Apex A-Shark',
    platformTag: 'YouTube',
    primaryColor: 0x38bdf8,
    glowColor: 0xe0f2fe,
    accentHex: '#38bdf8',
    scale: 1.36,
    accessory: 'gura_trident_fin',
    specialCallout: 'A! ATLANTEAN TRIDENT TIDAL!',
    spawnQuote: 'A! READY TO GET CHOMPED BY THE SHARK?!',
    specialStyle: 'tidal_wave',
  },
  {
    id: 'dokibird',
    name: 'DOKIBIRD',
    title: 'Golden Trophy Dragoon',
    platformTag: 'YouTube / Twitch',
    primaryColor: 0xfacc15,
    glowColor: 0xa855f7,
    accentHex: '#facc15',
    scale: 1.4,
    accessory: 'doki_dragoon',
    specialCallout: 'DRAGOON BOUNTY VOLLEY!',
    spawnQuote: 'HYENA LAUGH INCOMING! CATCH THESE TROPHIES!',
    specialStyle: 'heist_burst',
  },
  {
    id: 'filian',
    name: 'FILIAN',
    title: 'Hyper Backflip Chaos Imp',
    platformTag: 'Twitch',
    primaryColor: 0xc084fc,
    glowColor: 0xf8fafc,
    accentHex: '#c084fc',
    scale: 1.36,
    accessory: 'filian_cat_ears',
    specialCallout: 'FRUIT SNACK TRACKER TORNADO!',
    spawnQuote: 'WATCH THIS BACKFLIP THROUGH THE DRY-WALL!',
    specialStyle: 'blitz_slash',
  },
  {
    id: 'cdawgva',
    name: 'CDAWGVA',
    title: 'Cyclothon Crane-Game Baron',
    platformTag: 'Twitch / YouTube',
    primaryColor: 0xef4444,
    glowColor: 0xfacc15,
    accentHex: '#f87171',
    scale: 1.45,
    accessory: 'connor_crown',
    specialCallout: 'CRANE CLAW MONKE SLAM!',
    spawnQuote: 'CINNAMOROLL PLUSH GUARD ACTIVATED! NO SKIPPING CUTSCENES!',
    specialStyle: 'greatsword_quake',
  },
  {
    id: 'coryxkenshin',
    name: 'CORYXKENSHIN',
    title: 'Shogun of Broken Ankles',
    platformTag: 'YouTube',
    primaryColor: 0x3b82f6,
    glowColor: 0xfacc15,
    accentHex: '#38bdf8',
    scale: 1.44,
    accessory: 'cory_samurai_mask',
    specialCallout: 'SAMURAI ANKLE BREAKER SLASH!',
    spawnQuote: 'THE SHOGUN HAS RETURNED! PROTECT YOUR ANKLES!',
    specialStyle: 'blitz_slash',
  },
  {
    id: 'maximilian_dood',
    name: 'MAXIMILIAN DOOD',
    title: 'Hype Arcade Stick Sensei',
    platformTag: 'Twitch / YouTube',
    primaryColor: 0xf97316,
    glowColor: 0xfde047,
    accentHex: '#fb923c',
    scale: 1.46,
    accessory: 'max_arcade_visor',
    specialCallout: 'LET IT ROCK ULTRA COMBO!',
    spawnQuote: 'WELCOME TO BOSS RAGE! READY FOR MAXIMUM DAMAGE?!',
    specialStyle: 'sonic_nova',
  },
  {
    id: 'jynxzi',
    name: 'JYNXZI',
    title: 'Bad Aim Siege Overlord',
    platformTag: 'Twitch',
    primaryColor: 0x38bdf8,
    glowColor: 0xef4444,
    accentHex: '#38bdf8',
    scale: 1.42,
    accessory: 'jynxzi_sledge',
    specialCallout: 'BREACH HAMMER BARRICADE CRASH!',
    spawnQuote: 'SO WE ARE IN COPPER?! BAD AIM PROTOCOL OVERDRIVE!',
    specialStyle: 'greatsword_quake',
  },
  {
    id: 'cohhcarnage',
    name: 'COHHCARNAGE',
    title: 'Good-Vibes Iron Paladin',
    platformTag: 'Twitch',
    primaryColor: 0x10b981,
    glowColor: 0xfde047,
    accentHex: '#34d399',
    scale: 1.46,
    accessory: 'cohh_paladin_crest',
    specialCallout: 'COHHILITION PALADIN WAVE!',
    spawnQuote: 'GOOD VIBES ONLY—RIGHT BEFORE THIS PALADIN SMITE!',
    specialStyle: 'tidal_wave',
  },
  {
    id: 'moonmoon',
    name: 'MOONMOON',
    title: 'Giga-Bald Elden Godslayer',
    platformTag: 'Twitch',
    primaryColor: 0x7c3aed,
    glowColor: 0xf59e0b,
    accentHex: '#a855f7',
    scale: 1.5,
    accessory: 'moon_bald_halo',
    specialCallout: 'BORPA ELDEN METEOR!',
    spawnQuote: 'GOD GAMER ONLINE. PREPARE FOR ZERO DEATHLESS MERCY.',
    specialStyle: 'abyss_hellfire',
  },
  {
    id: 'technoblade',
    name: 'TECHNOBLADE',
    title: 'Undefeated Blood God Monarch',
    platformTag: 'YouTube',
    primaryColor: 0xf472b6,
    glowColor: 0xfacc15,
    accentHex: '#f472b6',
    scale: 1.52,
    accessory: 'techno_pig_crown',
    specialCallout: 'TECHNOBLADE NEVER DIES NOVA!',
    spawnQuote: 'BLOOD FOR THE BLOOD GOD! NEVER QUESTION MY CROWN!',
    specialStyle: 'greatsword_quake',
  },
  {
    id: 'vsauce_michael',
    name: 'VSAUCE MICHAEL',
    title: 'Curiosity Paradox Enigma',
    platformTag: 'YouTube',
    primaryColor: 0x14b8a6,
    glowColor: 0xfef08a,
    accentHex: '#2dd4bf',
    scale: 1.44,
    accessory: 'vsauce_eyebrows',
    specialCallout: 'OR IS IT?! QUANTUM PARADOX BEAM!',
    spawnQuote: 'HEY VSAUCE, MICHAEL HERE. YOUR HEALTH BAR IS SAFE... OR IS IT?',
    specialStyle: 'laser_sweep',
  },
];

export type DarkSoulsBossFloor = 3 | 6 | 9 | 12 | 15 | 18 | 21 | 24 | 27 | 30;

export interface DarkSoulsChapterDef {
  chapter: number;
  bossFloor: DarkSoulsBossFloor;
  realmName: string;
  minionName: string;
  minionColor: number;
  minionGlow: number;
  miniBossName: string;
  miniBossColor: number;
  miniBossGlow: number;
  boss: BossProfileDef;
}

export const DARK_SOULS_CHAPTERS: DarkSoulsChapterDef[] = [
  {
    chapter: 1,
    bossFloor: 3,
    realmName: 'Undead Crypt',
    minionName: 'Ashen Hollow Soldier',
    minionColor: 0x94a3b8,
    minionGlow: 0xf97316,
    miniBossName: 'Crypt Tower Knight',
    miniBossColor: 0xb91c1c,
    miniBossGlow: 0xf59e0b,
    boss: {
      id: 'ds_vaelor',
      name: 'VAELOR, ASHEN WARDEN',
      title: 'Gatekeeper of the Lower Crypt',
      platformTag: 'Dark Souls · Floor 3',
      primaryColor: 0xdc2626,
      glowColor: 0xf59e0b,
      accentHex: '#dc2626',
      scale: 1.42,
      accessory: 'abyss_gatekeeper',
      specialCallout: 'ASHEN CLEAVE!',
      spawnQuote: 'NONE DESCEND PAST THE FIRST SEAL.',
      specialStyle: 'greatsword_quake',
    },
  },
  {
    chapter: 2,
    bossFloor: 6,
    realmName: 'Cathedral of the Deep',
    minionName: 'Cursed Deep Acolyte',
    minionColor: 0x64748b,
    minionGlow: 0xa855f7,
    miniBossName: 'Cathedral Evangelist',
    miniBossColor: 0x7c3aed,
    miniBossGlow: 0xef4444,
    boss: {
      id: 'ds_deacons',
      name: 'ARCH-DEACON ROYCE',
      title: 'High Prelate of the Deep',
      platformTag: 'Dark Souls · Floor 6',
      primaryColor: 0x9333ea,
      glowColor: 0xec4899,
      accentHex: '#a855f7',
      scale: 1.44,
      accessory: 'abyss_gatekeeper',
      specialCallout: 'CURSED CHORUS NOVA!',
      spawnQuote: 'LET THE DEEP SWALLOW YOUR EMBER.',
      specialStyle: 'sonic_nova',
    },
  },
  {
    chapter: 3,
    bossFloor: 9,
    realmName: 'Anor Londo Spires',
    minionName: 'Silver Knight Archer',
    minionColor: 0xcbd5e1,
    minionGlow: 0x38bdf8,
    miniBossName: 'Royal Sentinel Giant',
    miniBossColor: 0xfbbf24,
    miniBossGlow: 0xd97706,
    boss: {
      id: 'ds_ornstein_smough',
      name: 'ORNSTEIN & SMOUGH',
      title: 'Dragonslayer & Executioner of Sunlight',
      platformTag: 'Dark Souls · Floor 9',
      primaryColor: 0xf59e0b,
      glowColor: 0xfacc15,
      accentHex: '#f59e0b',
      scale: 1.56,
      accessory: 'abyss_executioner',
      specialCallout: 'SUNLIGHT LIGHTNING SLAM!',
      spawnQuote: 'PROVE YOUR WORTH BEFORE THE SUNLIGHT THRONE.',
      specialStyle: 'blitz_slash',
    },
  },
  {
    chapter: 4,
    bossFloor: 12,
    realmName: 'Oolacile Chasm',
    minionName: 'Bloathead Sorcerer',
    minionColor: 0x6b21a8,
    minionGlow: 0x22d3ee,
    miniBossName: 'Chained Abyssal Prisoner',
    miniBossColor: 0x475569,
    miniBossGlow: 0x818cf8,
    boss: {
      id: 'ds_artorias',
      name: 'ARTORIAS, ABYSSWALKER',
      title: 'Corrupted Wolf Knight of Gwyn',
      platformTag: 'Dark Souls · Floor 12',
      primaryColor: 0x3b82f6,
      glowColor: 0x7e22ce,
      accentHex: '#6366f1',
      scale: 1.48,
      accessory: 'abyss_gatekeeper',
      specialCallout: 'ABYSSAL WOLF SOMERSAULT!',
      spawnQuote: 'ALL WILL SOON BE SWALLOWED BY THE DARK.',
      specialStyle: 'blitz_slash',
    },
  },
  {
    chapter: 5,
    bossFloor: 15,
    realmName: 'Farron Keep',
    minionName: 'Ghru Poison Stalker',
    minionColor: 0x4d7c0f,
    minionGlow: 0x84cc16,
    miniBossName: 'Darkwraith Lifedrainer',
    miniBossColor: 0x1e293b,
    miniBossGlow: 0xef4444,
    boss: {
      id: 'ds_abyss_watchers',
      name: 'THE ABYSS WATCHERS',
      title: 'Undead Legion of Wolf Blood',
      platformTag: 'Dark Souls · Floor 15',
      primaryColor: 0xea580c,
      glowColor: 0xf97316,
      accentHex: '#f97316',
      scale: 1.46,
      accessory: 'abyss_gatekeeper',
      specialCallout: 'WOLF BLOOD EMBER WALTZ!',
      spawnQuote: 'ONE LEGION, BOUND BY FLAME AND ASH.',
      specialStyle: 'heist_burst',
    },
  },
  {
    chapter: 6,
    bossFloor: 18,
    realmName: 'Irithyll Boreal Valley',
    minionName: 'Pontiff Curved-Blade Knight',
    minionColor: 0xe2e8f0,
    minionGlow: 0x38bdf8,
    miniBossName: 'Boreal Outrider Beast',
    miniBossColor: 0x38bdf8,
    miniBossGlow: 0x6366f1,
    boss: {
      id: 'ds_pontiff',
      name: 'PONTIFF SULYVAHN',
      title: 'Tyrant of Profaned & Moonlit Blades',
      platformTag: 'Dark Souls · Floor 18',
      primaryColor: 0x6366f1,
      glowColor: 0xf97316,
      accentHex: '#818cf8',
      scale: 1.54,
      accessory: 'abyss_executioner',
      specialCallout: 'PROFANED PHANTOM SLASH!',
      spawnQuote: 'THE PROFANED FLAME NEVER FADES.',
      specialStyle: 'laser_sweep',
    },
  },
  {
    chapter: 7,
    bossFloor: 21,
    realmName: 'Painted World of Ariandel',
    minionName: 'Corvian Talon Settler',
    minionColor: 0x71717a,
    minionGlow: 0x1e293b,
    miniBossName: 'Millwood Great-Axe Captain',
    miniBossColor: 0x15803d,
    miniBossGlow: 0xfbbf24,
    boss: {
      id: 'ds_friede',
      name: 'BLACKFLAME SISTER FRIEDE',
      title: 'Scythe of the Painted Ash',
      platformTag: 'Dark Souls · Floor 21',
      primaryColor: 0xf8fafc,
      glowColor: 0x18181b,
      accentHex: '#e11d48',
      scale: 1.46,
      accessory: 'abyss_gatekeeper',
      specialCallout: 'BLACKFLAME SCYTHE REAP!',
      spawnQuote: 'LEAVE US BE, ASHEN ONE. RETURN FROM WHENCE THOU CAMST.',
      specialStyle: 'tidal_wave',
    },
  },
  {
    chapter: 8,
    bossFloor: 24,
    realmName: 'Archdragon Peak',
    minionName: 'Drakeblood Serpent-Man',
    minionColor: 0x94a3b8,
    minionGlow: 0xfacc15,
    miniBossName: 'Havel Storm Vanguard',
    miniBossColor: 0x57534e,
    miniBossGlow: 0x38bdf8,
    boss: {
      id: 'ds_nameless_king',
      name: 'THE NAMELESS KING',
      title: 'Heir of Lightning & King of the Storm',
      platformTag: 'Dark Souls · Floor 24',
      primaryColor: 0xfacc15,
      glowColor: 0x38bdf8,
      accentHex: '#facc15',
      scale: 1.6,
      accessory: 'abyss_executioner',
      specialCallout: 'STORM KING SUNLIGHT SPEAR!',
      spawnQuote: 'THOSE WHO CHALLENGE THE STORM WILL SHATTER.',
      specialStyle: 'laser_sweep',
    },
  },
  {
    chapter: 9,
    bossFloor: 27,
    realmName: 'Ringed City Ruins',
    minionName: 'Ringed City Harald Vessel',
    minionColor: 0x52525b,
    minionGlow: 0xdc2626,
    miniBossName: 'Ringed Paired-Greatsword Knight',
    miniBossColor: 0x27272a,
    miniBossGlow: 0xf97316,
    boss: {
      id: 'ds_gael',
      name: 'SLAVE KNIGHT GAEL',
      title: 'Bearer of the Dark Soul',
      platformTag: 'Dark Souls · Floor 27',
      primaryColor: 0xef4444,
      glowColor: 0x991b1b,
      accentHex: '#ef4444',
      scale: 1.64,
      accessory: 'abyss_demon_lord',
      specialCallout: 'DARK SOUL SKULL BARRAGE!',
      spawnQuote: 'HAND IT OVER... THAT THING... YOUR DARK SOUL.',
      specialStyle: 'abyss_hellfire',
    },
  },
  {
    chapter: 10,
    bossFloor: 30,
    realmName: 'Kiln of the First Flame',
    minionName: 'Black Knight of the Kiln',
    minionColor: 0x18181b,
    minionGlow: 0xf59e0b,
    miniBossName: 'Lothric Twinflame Sentinel',
    miniBossColor: 0x7c2d12,
    miniBossGlow: 0xfacc15,
    boss: {
      id: 'ds_malakor',
      name: 'MALAKOR, SOUL OF CINDER',
      title: 'Final Lord of the Black Abyss & First Flame',
      platformTag: 'Dark Souls · Floor 30',
      primaryColor: 0xef4444,
      glowColor: 0xf59e0b,
      accentHex: '#f59e0b',
      scale: 1.74,
      accessory: 'abyss_demon_lord',
      specialCallout: 'CATACLYSM OF THE FIRST FLAME!',
      spawnQuote: 'THIRTY DEPTHS CROSSED... LINK THE FLAME OR PERISH.',
      specialStyle: 'abyss_hellfire',
    },
  },
];

export const DARK_SOULS_BOSSES: Record<DarkSoulsBossFloor, BossProfileDef> = Object.fromEntries(
  DARK_SOULS_CHAPTERS.map((ch) => [ch.bossFloor, ch.boss]),
) as Record<DarkSoulsBossFloor, BossProfileDef>;

export function getDarkSoulsChapterForFloor(floorNumber: number): DarkSoulsChapterDef {
  const safeFloor = Math.max(1, Math.min(30, floorNumber));
  const chapterIdx = Math.min(DARK_SOULS_CHAPTERS.length - 1, Math.floor((safeFloor - 1) / 3));
  return DARK_SOULS_CHAPTERS[chapterIdx];
}

export function pickCreatorBoss(bossOccurrenceIndex: number): BossProfileDef {
  const safeIdx = ((bossOccurrenceIndex % CREATOR_BOSSES.length) + CREATOR_BOSSES.length) % CREATOR_BOSSES.length;
  return CREATOR_BOSSES[safeIdx];
}
