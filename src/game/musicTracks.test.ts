import assert from 'node:assert/strict';
import test from 'node:test';
import { BOSS_CATALOG } from './bossCatalog';
import {
  MODE_ARRANGEMENTS,
  VOICE_PROFILE_BY_MODE,
  type MusicVoiceProfile,
} from './musicArrangements';
import {
  CREATOR_BOSS_THEMES,
  DARK_SOULS_BOSS_THEMES,
  THEMED_MUSIC_BANKS,
  VECTORMON_BOSS_THEME,
  VECTORMON_BOSS_THEME_INDEX,
  VECTORMON_MAIN_THEME,
  VECTORMON_MAIN_THEME_INDEX,
  VECTORMON_TOWN_TRACKS,
  VECTORMON_TRACKS_BY_TOWN,
  getBossThemeTrack,
  getTrackForTheme,
  getVectormonTownTrackIndex,
  getVectormonTownTrackRange,
} from './musicTracks';
import {
  ALL_MUSIC_CATALOG,
  MUSIC_BANK_META,
  findCatalogIndex,
  getBankTrackEntries,
  isValidMusicPreference,
  stepGlobalCatalog,
} from './musicCatalog';

const VALID_PROFILES = new Set<MusicVoiceProfile>([
  'ym2612_fm',
  'snes_spc700',
  'nes_2a03',
  'ps1_spu',
  'xbox_soundstorm',
  'cyberpunk_synth',
  'ironmouse_opera',
  'dark_souls_organ',
  'south_park_folk',
  'one_piece_brass',
  'dragon_ball_rock',
  'matrix_acid',
  'vampire_baroque',
]);

test('every track in THEMED_MUSIC_BANKS has valid metadata, voiceProfile, and multi-bar arrangement', () => {
  for (const [themeKey, bank] of Object.entries(THEMED_MUSIC_BANKS)) {
    assert.ok(bank.length >= 4, `Expected ${themeKey} bank to have at least 4 tracks, got ${bank.length}`);
    for (const track of bank) {
      assert.ok(track.bpm >= 100 && track.bpm <= 220, `${track.id}: invalid bpm ${track.bpm}`);
      assert.equal(track.roots.length, 4, `${track.id}: roots must have 4 entries`);
      assert.equal(track.chords.length, 4, `${track.id}: chords must have 4 entries`);
      assert.ok(track.arpPattern.length > 0, `${track.id}: arpPattern must be non-empty`);
      assert.ok(track.leadPattern.length > 0, `${track.id}: leadPattern must be non-empty`);
      assert.ok(
        track.voiceProfile && VALID_PROFILES.has(track.voiceProfile),
        `${track.id}: invalid voiceProfile ${String(track.voiceProfile)}`,
      );

      if (track.melodyNotes) {
        assert.ok(
          track.melodyNotes.length >= 64 && track.melodyNotes.length % 16 === 0,
          `${track.id}: melodyNotes length ${track.melodyNotes.length} must be a multiple of 16 >= 64`,
        );
        const bars = track.melodyNotes.length / 16;
        for (let i = 0; i < track.melodyNotes.length; i += 1) {
          const n = track.melodyNotes[i];
          assert.ok(
            n === null || n === -2 || (n >= 24 && n <= 108),
            `${track.id}: invalid MIDI note ${String(n)} at step ${i}`,
          );
        }
        if (track.chordVoicings) {
          assert.equal(
            track.chordVoicings.length,
            bars,
            `${track.id}: chordVoicings (${track.chordVoicings.length}) must match bars (${bars})`,
          );
        }
        if (track.rootProgression) {
          assert.equal(
            track.rootProgression.length,
            bars,
            `${track.id}: rootProgression (${track.rootProgression.length}) must match bars (${bars})`,
          );
        }
        if (track.counterNotes) {
          assert.equal(
            track.counterNotes.length,
            track.melodyNotes.length,
            `${track.id}: counterNotes length must match melodyNotes length`,
          );
        }
        if (track.bassNotes) {
          assert.ok(
            track.bassNotes.length === 16 || track.bassNotes.length === track.melodyNotes.length,
            `${track.id}: bassNotes length (${track.bassNotes.length}) must be 16 or match melodyNotes (${track.melodyNotes.length})`,
          );
        }
        if (track.drumPattern) {
          assert.equal(track.drumPattern.length, 16, `${track.id}: drumPattern must be 16 steps`);
        }
      }
    }
  }
});

test('every entry in MODE_ARRANGEMENTS references valid lengths and maps to a real track', () => {
  const allTrackIds = new Set<string>();
  for (const bank of Object.values(THEMED_MUSIC_BANKS)) {
    for (const track of bank) allTrackIds.add(track.id);
  }
  for (const [id, arr] of Object.entries(MODE_ARRANGEMENTS)) {
    assert.ok(allTrackIds.has(id), `Orphan arrangement key ${id} not found in THEMED_MUSIC_BANKS`);
    assert.ok(arr.melodyNotes.length >= 64 && arr.melodyNotes.length % 16 === 0, `${id}: invalid melody length`);
    assert.ok(VALID_PROFILES.has(arr.voiceProfile), `${id}: invalid voiceProfile`);
  }
});

test('cyberpunk soundtrack opens with Stay at Your House at 125 BPM in cyberpunk_synth', () => {
  const cpBank = THEMED_MUSIC_BANKS.cyberpunk;
  assert.equal(cpBank.length, 7);
  assert.equal(cpBank[0].id, 'cp_stay_at_your_house');
  assert.equal(cpBank[0].bpm, 125);
  assert.equal(cpBank[0].voiceProfile, 'cyberpunk_synth');
  assert.equal(cpBank[0].melodyNotes?.length, 128);
  assert.equal(cpBank[0].sidechain, true);
  assert.equal(getTrackForTheme('cyberpunk', 0).id, 'cp_stay_at_your_house');
});

test('ironmouse soundtrack features 8 tracks with researched BPMs and opera voice profile', () => {
  const imBank = THEMED_MUSIC_BANKS.ironmouse;
  assert.equal(imBank.length, 8);
  const byId = new Map(imBank.map((t) => [t.id, t]));
  assert.equal(byId.get('im_music_box_of_fate')?.bpm, 116);
  assert.equal(byId.get('im_cry_for_me')?.bpm, 124);
  assert.equal(byId.get('im_hell_again')?.bpm, 135);
  assert.equal(byId.get('im_devilicious_anarchy')?.bpm, 115);
  for (const t of imBank) {
    assert.equal(t.voiceProfile, 'ironmouse_opera');
  }
});

test('dragon_ball opens with Cha-La Head-Cha-La (158 BPM) and south_park opens with F#m Theme (142 BPM)', () => {
  const dbBank = THEMED_MUSIC_BANKS.dragon_ball;
  assert.equal(dbBank.length, 8);
  assert.equal(dbBank[0].id, 'db_chala_16bit');
  assert.equal(dbBank[0].bpm, 158);
  assert.equal(dbBank[0].voiceProfile, 'dragon_ball_rock');
  assert.equal(dbBank[0].melodyNotes?.length, 128);
  assert.equal(dbBank[0].counterNotes?.length, 128);
  assert.equal(dbBank[0].bassNotes?.length, 128);

  const spBank = THEMED_MUSIC_BANKS.south_park;
  assert.equal(spBank.length, 7);
  assert.equal(spBank[0].id, 'sp_mountain_banjo');
  assert.equal(spBank[0].bpm, 142);
  assert.equal(spBank[0].voiceProfile, 'south_park_folk');
  assert.equal(spBank[0].drumStyle, 'industrial');
  assert.equal(spBank[0].melodyNotes?.length, 128);
  assert.equal(spBank[0].counterNotes?.length, 128);
  assert.equal(spBank[0].bassNotes?.length, 128);
});

test('classic console playlists are expanded with authentic hardware voice profiles', () => {
  assert.equal(THEMED_MUSIC_BANKS.sega_genesis.length, 6);
  assert.equal(THEMED_MUSIC_BANKS.nintendo.length, 6);
  assert.equal(THEMED_MUSIC_BANKS.playstation.length, 6);
  assert.equal(THEMED_MUSIC_BANKS.xbox.length, 6);
  assert.equal(THEMED_MUSIC_BANKS.mega_sonic.length, 5);
  assert.equal(THEMED_MUSIC_BANKS.vampire_survivors.length, 5);

  assert.equal(VOICE_PROFILE_BY_MODE.sega_genesis, 'ym2612_fm');
  assert.equal(VOICE_PROFILE_BY_MODE.nintendo, 'snes_spc700');
  assert.equal(VOICE_PROFILE_BY_MODE.playstation, 'ps1_spu');
  assert.equal(VOICE_PROFILE_BY_MODE.xbox, 'xbox_soundstorm');
  assert.equal(VOICE_PROFILE_BY_MODE.cyberpunk, 'cyberpunk_synth');
  assert.equal(VOICE_PROFILE_BY_MODE.ironmouse, 'ironmouse_opera');
});

test('all bosses in BOSS_CATALOG resolve valid boss themes with no undefined arrays', () => {
  assert.equal(BOSS_CATALOG.length, 323);
  assert.equal(Object.keys(CREATOR_BOSS_THEMES).length, 52);
  assert.equal(Object.keys(DARK_SOULS_BOSS_THEMES).length, 10);

  for (const boss of BOSS_CATALOG) {
    const mode = boss.themedUniverseId ?? boss.modes[0] ?? 'story';
    const track = getBossThemeTrack(boss.id, mode, boss.name);
    assert.ok(track, `Missing boss theme for ${mode}:${boss.id}`);
    assert.ok(Array.isArray(track.arpPattern) && track.arpPattern.length > 0, `${boss.id}: missing arpPattern`);
    assert.ok(Array.isArray(track.leadPattern) && track.leadPattern.length > 0, `${boss.id}: missing leadPattern`);
    assert.ok(Array.isArray(track.roots) && track.roots.length === 4, `${boss.id}: invalid roots`);
    assert.ok(Array.isArray(track.chords) && track.chords.length === 4, `${boss.id}: invalid chords`);
    if (track.voiceProfile) {
      assert.ok(VALID_PROFILES.has(track.voiceProfile), `${boss.id}: invalid voiceProfile ${track.voiceProfile}`);
    }
    assert.ok(track.bpm >= 100 && track.bpm <= 220, `${boss.id}: invalid bpm ${track.bpm}`);
  }
});

test('vectormon soundtrack includes Main Theme, Boss Battle Theme, and 100 unique tracks (10 per town)', () => {
  const vmBank = THEMED_MUSIC_BANKS.vectormon;
  assert.equal(vmBank.length, 102); // 1 main + 1 boss + 10*10 town tracks
  assert.equal(VECTORMON_TOWN_TRACKS.length, 100);
  assert.equal(vmBank[VECTORMON_MAIN_THEME_INDEX].id, VECTORMON_MAIN_THEME.id);
  assert.equal(vmBank[VECTORMON_BOSS_THEME_INDEX].id, VECTORMON_BOSS_THEME.id);
  assert.equal(VECTORMON_MAIN_THEME.bpm, 145);
  assert.equal(VECTORMON_BOSS_THEME.bpm, 176);

  const ids = new Set<string>();
  const titles = new Set<string>();
  for (const t of vmBank) {
    assert.ok(!ids.has(t.id), `duplicate vectormon track id ${t.id}`);
    assert.ok(!titles.has(t.title), `duplicate vectormon track title ${t.title}`);
    ids.add(t.id);
    titles.add(t.title);
    assert.equal(t.melodyNotes?.length, 128, `${t.id}: expected 8-bar (128-step) melody`);
    assert.equal(t.counterNotes?.length, 128, `${t.id}: expected 8-bar counter-melody`);
    assert.equal(t.bassNotes?.length, 128, `${t.id}: expected 8-bar bassline`);
  }

  for (let town = 1; town <= 10; town += 1) {
    const list = VECTORMON_TRACKS_BY_TOWN[town];
    assert.equal(list.length, 10, `town ${town} must have exactly 10 tracks`);
    const { start, end } = getVectormonTownTrackRange(town);
    assert.equal(end - start, 10);
    for (let slot = 0; slot < 10; slot += 1) {
      const idx = getVectormonTownTrackIndex(town, slot);
      assert.equal(idx, start + slot);
      assert.equal(vmBank[idx].id, list[slot].id);
    }
  }
});

test('musicCatalog indexes all 240 tracks across 27 banks and wraps cleanly in both directions', () => {
  assert.equal(MUSIC_BANK_META.length, 27);
  assert.equal(ALL_MUSIC_CATALOG.length, 240);

  const metaIds = new Set(MUSIC_BANK_META.map((m) => m.id));
  for (const key of Object.keys(THEMED_MUSIC_BANKS)) {
    assert.ok(metaIds.has(key as (typeof MUSIC_BANK_META)[number]['id']), `missing bank ${key} in MUSIC_BANK_META`);
  }

  const bankSum = MUSIC_BANK_META.reduce((acc, m) => acc + m.count, 0);
  assert.equal(bankSum, ALL_MUSIC_CATALOG.length);

  for (const bank of MUSIC_BANK_META) {
    assert.ok(isValidMusicPreference(bank.id), `invalid bank pref ${bank.id}`);
    const entries = getBankTrackEntries(bank.id);
    assert.equal(entries.length, bank.count, `${bank.id} count mismatch`);
    const ids = new Set<string>();
    for (const e of entries) {
      assert.ok(!ids.has(e.id), `duplicate catalog id ${e.id} in ${bank.id}`);
      ids.add(e.id);
    }
  }
  assert.equal(isValidMusicPreference('all'), true);
  assert.equal(isValidMusicPreference('not_a_bank'), false);

  // Full forward cycle hits every single entry once and wraps to index 0
  const visited = new Set<string>();
  let cur = ALL_MUSIC_CATALOG[0];
  for (let i = 0; i < ALL_MUSIC_CATALOG.length; i += 1) {
    visited.add(`${cur.theme}:${cur.trackIndex}`);
    cur = stepGlobalCatalog(cur.theme, cur.trackIndex, 1);
  }
  assert.equal(visited.size, ALL_MUSIC_CATALOG.length);
  assert.equal(findCatalogIndex(cur.theme, cur.trackIndex), 0);

  // Backward wrap from arcade[0] lands on the last track of the last bank
  const wrappedBack = stepGlobalCatalog('arcade', 0, -1);
  const last = ALL_MUSIC_CATALOG[ALL_MUSIC_CATALOG.length - 1];
  assert.equal(wrappedBack.theme, last.theme);
  assert.equal(wrappedBack.trackIndex, last.trackIndex);
});
