import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  CloudOff,
  HardDrive,
  LogIn,
  LogOut,
  Pencil,
  RefreshCw,
  Trash2,
  Trophy,
  Upload,
  X,
} from 'lucide-react';
import {
  DIFFICULTY_CONFIGS,
  getDifficultyConfig,
  type DifficultyId,
} from '../game/difficulty';
import { formatSpeedrunTime } from '../game/sideScrollLogic';
import { isThemedUniverseMode } from '../game/themedUniverses';
import type { GameMode, LocalRecords, LocalRunEntry } from '../game/types';
import {
  fetchLeaderboardWithStatus,
  saveNickname,
  type LeaderboardCategory,
  type PlayerProfile,
  type PublicLeaderboardEntry,
} from '../lib/api';

export type LeaderboardTabId =
  | LeaderboardCategory
  | 'mega_sonic'
  | 'vampire_survivors';

const GLOBAL_CATEGORIES: { id: LeaderboardCategory; label: string }[] = [
  { id: 'survival_time', label: 'Survival Time' },
  { id: 'survival_kills', label: 'Survival Kills' },
  { id: 'story_stage', label: 'Story Stage' },
  { id: 'roguelike_stage', label: 'Roguelike Stage' },
  { id: 'lifetime_kills', label: 'Lifetime Kills' },
  { id: 'highest_combo', label: 'Highest Combo' },
];

const LOCAL_CATEGORIES: { id: LeaderboardTabId; label: string }[] = [
  { id: 'survival_time', label: 'Survival Time' },
  { id: 'survival_kills', label: 'Survival Kills' },
  { id: 'story_stage', label: 'Story Stage' },
  { id: 'roguelike_stage', label: 'Roguelike Stage' },
  { id: 'mega_sonic', label: 'Mega & Sonic' },
  { id: 'vampire_survivors', label: 'Survivors' },
  { id: 'lifetime_kills', label: 'Lifetime Kills' },
  { id: 'highest_combo', label: 'Highest Combo' },
];

function isLocalOnlyRunMode(mode: string): boolean {
  return (
    mode === 'dark_souls' ||
    mode === 'south_park' ||
    mode === 'vampire_survivors' ||
    mode === 'mega_sonic' ||
    isThemedUniverseMode(mode as GameMode)
  );
}

function isGlobalCategory(id: LeaderboardTabId): id is LeaderboardCategory {
  return id !== 'mega_sonic' && id !== 'vampire_survivors';
}

function formatTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatModeLabel(mode: string, playerCount?: number): string {
  if (mode === 'mega_sonic') return 'Mega & Sonic';
  if (mode === 'vampire_survivors') return 'Survivors';
  if (mode === 'dark_souls') return 'Dark Souls';
  if (mode === 'south_park') return 'South Park';
  if (mode === 'coop_survival' || mode === 'coop_story' || mode === 'coop_roguelike') {
    return playerCount && playerCount > 2 ? `${playerCount}P Co-Op` : 'Co-Op';
  }
  if (mode === 'career') return 'Career';
  return '1P';
}

interface LeaderboardModalProps {
  open: boolean;
  initialCategory?: LeaderboardTabId;
  isSignedIn: boolean;
  profile: PlayerProfile | null;
  authBusy: boolean;
  dbAvailable: boolean;
  localRuns: LocalRunEntry[];
  localRecords: LocalRecords;
  submittingRunId: string | null;
  submittingAll: boolean;
  syncError: string | null;
  onClose: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onProfileUpdated: (profile: PlayerProfile) => void;
  onSubmitLocalRun: (runId: string) => void;
  onSubmitAllPending: () => void;
  onDeleteLocalRun: (runId: string) => void;
  onClearSyncedRuns: () => void;
  onDbStatusDetected?: (available: boolean) => void;
}

export function LeaderboardModal({
  open,
  initialCategory = 'survival_time',
  isSignedIn,
  profile,
  authBusy,
  dbAvailable,
  localRuns,
  localRecords,
  submittingRunId,
  submittingAll,
  syncError,
  onClose,
  onSignIn,
  onSignOut,
  onProfileUpdated,
  onSubmitLocalRun,
  onSubmitAllPending,
  onDeleteLocalRun,
  onClearSyncedRuns,
  onDbStatusDetected,
}: LeaderboardModalProps) {
  const [category, setCategory] = useState<LeaderboardTabId>(initialCategory);
  const [megaSonicDiffFilter, setMegaSonicDiffFilter] = useState<'all' | DifficultyId>('all');
  const [sourceTab, setSourceTab] = useState<'global' | 'local'>(() =>
    dbAvailable && isGlobalCategory(initialCategory) ? 'global' : 'local',
  );
  const [entries, setEntries] = useState<PublicLeaderboardEntry[]>([]);
  const [globalDbOnline, setGlobalDbOnline] = useState<boolean>(dbAvailable);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);

  const [editingName, setEditingName] = useState(false);
  const [nicknameInput, setNicknameInput] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setCategory(initialCategory);
      setSourceTab(
        dbAvailable && isGlobalCategory(initialCategory) ? 'global' : 'local',
      );
      setGlobalDbOnline(dbAvailable);
    }
  }, [open, initialCategory, dbAvailable]);

  useEffect(() => {
    if (profile) {
      setNicknameInput(profile.nickname);
    }
  }, [profile]);

  const loadGlobalBoard = useCallback(async () => {
    const queryCategory: LeaderboardCategory = isGlobalCategory(category)
      ? category
      : 'survival_time';
    setLoading(true);
    setError(null);
    try {
      const res = await fetchLeaderboardWithStatus(queryCategory, 25);
      setEntries(res.entries);
      setGlobalDbOnline(res.databaseConfigured);
      onDbStatusDetected?.(res.databaseConfigured);
      if (!res.databaseConfigured) {
        setSourceTab('local');
      }
    } catch (err) {
      setGlobalDbOnline(false);
      setError(err instanceof Error ? err.message : 'Unable to reach online leaderboards.');
    } finally {
      setLoading(false);
    }
  }, [category, onDbStatusDetected]);

  useEffect(() => {
    if (!open || sourceTab !== 'global') return;
    void loadGlobalBoard();
  }, [open, sourceTab, category, profile?.nickname, refreshNonce, loadGlobalBoard]);

  const megaSonicAllRuns = useMemo(
    () => localRuns.filter((r) => r.mode === 'mega_sonic'),
    [localRuns],
  );

  const megaSonicDifficultyStats = useMemo(() => {
    return DIFFICULTY_CONFIGS.map((diff) => {
      const matching = megaSonicAllRuns.filter((r) => (r.difficulty ?? 'easy') === diff.id);
      let bestAct = 0;
      let bestLevel = 0;
      let fastestSec = 0;
      let bestCoins = 0;
      for (const r of matching) {
        if (r.waveOrStage > bestAct) bestAct = r.waveOrStage;
        if ((r.finalLevel ?? 1) > bestLevel) bestLevel = r.finalLevel ?? 1;
        const runSec = r.runTimeSec ?? r.elapsedSeconds;
        if (runSec > 0 && (fastestSec === 0 || runSec < fastestSec)) {
          fastestSec = runSec;
        }
        if ((r.coinsCollected ?? 0) > bestCoins) bestCoins = r.coinsCollected ?? 0;
      }
      return {
        diff,
        count: matching.length,
        bestAct,
        bestLevel,
        fastestSec,
        bestCoins,
      };
    });
  }, [megaSonicAllRuns]);

  const vsStats = useMemo(() => {
    const runs = localRuns.filter((r) => r.mode === 'vampire_survivors');
    let bestKills = localRecords.vampireSurvivorsBestKills ?? 0;
    let bestTime = localRecords.vampireSurvivorsBestTime ?? 0;
    let bestLevel = localRecords.vampireSurvivorsBestLevel ?? 0;
    for (const r of runs) {
      if (r.kills > bestKills) bestKills = r.kills;
      if (r.elapsedSeconds > bestTime) bestTime = r.elapsedSeconds;
      if ((r.finalLevel ?? 1) > bestLevel) bestLevel = r.finalLevel ?? 1;
    }
    return { count: runs.length, bestKills, bestTime, bestLevel };
  }, [localRuns, localRecords]);

  const filteredLocalRuns = useMemo(() => {
    const runs = [...localRuns];
    if (category === 'survival_time') {
      return runs
        .filter((r) => r.mode === 'survival' || r.mode === 'coop_survival')
        .sort((a, b) => b.elapsedSeconds - a.elapsedSeconds || b.kills - a.kills);
    }
    if (category === 'survival_kills') {
      return runs
        .filter((r) => r.mode === 'survival' || r.mode === 'coop_survival')
        .sort((a, b) => b.kills - a.kills || b.score - a.score);
    }
    if (category === 'story_stage') {
      return runs
        .filter((r) => r.mode === 'story' || r.mode === 'coop_story')
        .sort((a, b) => b.waveOrStage - a.waveOrStage || b.score - a.score);
    }
    if (category === 'roguelike_stage') {
      return runs
        .filter((r) => r.mode === 'roguelike' || r.mode === 'coop_roguelike')
        .sort(
          (a, b) =>
            b.waveOrStage - a.waveOrStage ||
            (b.finalLevel ?? 1) - (a.finalLevel ?? 1) ||
            b.score - a.score,
        );
    }
    if (category === 'mega_sonic') {
      return runs
        .filter((r) => {
          if (r.mode !== 'mega_sonic') return false;
          if (megaSonicDiffFilter === 'all') return true;
          return (r.difficulty ?? 'easy') === megaSonicDiffFilter;
        })
        .sort((a, b) => {
          if (b.waveOrStage !== a.waveOrStage) return b.waveOrStage - a.waveOrStage;
          const timeA = a.runTimeSec ?? a.elapsedSeconds;
          const timeB = b.runTimeSec ?? b.elapsedSeconds;
          if (timeA !== timeB) return timeA - timeB;
          if ((b.coinsCollected ?? 0) !== (a.coinsCollected ?? 0)) {
            return (b.coinsCollected ?? 0) - (a.coinsCollected ?? 0);
          }
          return b.score - a.score;
        });
    }
    if (category === 'vampire_survivors') {
      return runs
        .filter((r) => r.mode === 'vampire_survivors')
        .sort(
          (a, b) =>
            b.kills - a.kills ||
            b.elapsedSeconds - a.elapsedSeconds ||
            (b.finalLevel ?? 1) - (a.finalLevel ?? 1),
        );
    }
    if (category === 'lifetime_kills') {
      return runs.sort((a, b) => b.kills - a.kills || b.score - a.score);
    }
    return runs.sort((a, b) => b.maxCombo - a.maxCombo || b.score - a.score);
  }, [localRuns, category, megaSonicDiffFilter]);

  if (!open) return null;

  const pendingRuns = localRuns.filter(
    (r) => !r.synced && !isLocalOnlyRunMode(r.mode),
  );
  const hasSyncedRuns = localRuns.some((r) => r.synced);
  const isOnlineReady = globalDbOnline && !error;

  const handleSaveNickname = async (e: FormEvent) => {
    e.preventDefault();
    setNameError(null);
    setSavingName(true);
    try {
      const updated = await saveNickname(nicknameInput);
      onProfileUpdated(updated);
      setEditingName(false);
    } catch (err) {
      setNameError(err instanceof Error ? err.message : 'Unable to update callsign.');
    } finally {
      setSavingName(false);
    }
  };

  const isCareerTab = category === 'lifetime_kills' || category === 'highest_combo';
  const isSurvivalTab = category === 'survival_time' || category === 'survival_kills';
  const isRoguelikeTab = category === 'roguelike_stage';
  const isMegaSonicTab = category === 'mega_sonic';
  const isVampireSurvivorsTab = category === 'vampire_survivors';
  const visibleCategories = sourceTab === 'global' ? GLOBAL_CATEGORIES : LOCAL_CATEGORIES;

  return (
    <div
      data-sv-menu-overlay="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-6 bg-black/78 backdrop-blur-sm"
    >
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col bg-[#0e1118] border border-slate-800 rounded-xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-white leading-none">
                Leaderboards & Local Runs
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Global rankings and local run history with deferred submission
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center p-0.5 bg-slate-900 border border-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setSourceTab('local')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  sourceTab === 'local'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Local ({localRuns.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!isGlobalCategory(category)) {
                    setCategory('survival_time');
                  }
                  setSourceTab('global');
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  sourceTab === 'global'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Global
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Leaderboards"
              className="h-9 w-9 flex items-center justify-center rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-600 text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Synced Profile / Auth Bar */}
        <div className="px-6 py-3.5 bg-slate-900/55 border-b border-slate-800/90 space-y-2.5">
          {isSignedIn && profile ? (
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                {editingName ? (
                  <form onSubmit={handleSaveNickname} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={nicknameInput}
                      onChange={(e) => setNicknameInput(e.target.value)}
                      maxLength={20}
                      placeholder="Callsign (2–20 chars)"
                      className="h-8 px-2.5 rounded-md bg-slate-950 border border-slate-700 focus:border-sky-400 focus:outline-none text-xs font-medium text-white w-44"
                    />
                    <button
                      type="submit"
                      disabled={savingName}
                      className="h-8 px-2.5 rounded-md bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-60"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Save</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingName(false);
                        setNicknameInput(profile.nickname);
                        setNameError(null);
                      }}
                      className="h-8 px-2.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs cursor-pointer"
                    >
                      Cancel
                    </button>
                  </form>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-400">Callsign:</span>
                    <span className="text-sm font-bold text-white">{profile.nickname}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setNameError(null);
                        setEditingName(true);
                      }}
                      className="h-7 px-2 rounded-md bg-slate-800/80 hover:bg-slate-700 text-xs text-slate-300 flex items-center gap-1 cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>Edit</span>
                    </button>
                  </div>
                )}

                {nameError && <span className="text-xs text-rose-400">{nameError}</span>}
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono-num text-slate-300">
                <span>Kills {profile.lifetimeKills.toLocaleString()}</span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span>Combo {profile.bestCombo}x</span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span>Survival {formatTime(profile.survivalBestTime)}</span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span>Story Stg {profile.storyBestStage}</span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span>Rogue Stg {profile.roguelikeBestStage}</span>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="ml-2 h-7 px-2.5 rounded-md border border-slate-700 hover:border-slate-500 text-xs font-sans text-slate-300 hover:text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3 h-3" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-slate-300">
                {globalDbOnline
                  ? 'Sign in with Google to sync your callsign and submit pending local runs to global leaderboards.'
                  : 'All runs are saved locally on this device. Sign in whenever online leaderboards are available to upload scores.'}
              </p>
              <button
                type="button"
                disabled={authBusy}
                onClick={onSignIn}
                className="h-9 px-3.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs flex items-center justify-center gap-2 transition-colors shrink-0 cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{authBusy ? 'Signing In...' : 'Sign In with Google'}</span>
              </button>
            </div>
          )}

          {/* Pending Uploads / Offline Banner */}
          {(pendingRuns.length > 0 || !globalDbOnline || syncError) && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-800/80 text-xs">
              <div className="flex items-center gap-2 text-slate-300">
                {!globalDbOnline ? (
                  <>
                    <CloudOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>
                      Online leaderboard is not configured — showing local device rankings.{' '}
                      {pendingRuns.length > 0 && (
                        <strong className="text-amber-300 font-mono-num">
                          {pendingRuns.length} run{pendingRuns.length === 1 ? '' : 's'} queued for upload.
                        </strong>
                      )}
                    </span>
                  </>
                ) : (
                  <>
                    <HardDrive className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    <span className="font-mono-num text-amber-300 font-semibold">
                      {pendingRuns.length} local run{pendingRuns.length === 1 ? '' : 's'} pending upload
                    </span>
                  </>
                )}
                {syncError && <span className="text-rose-400 ml-1">· {syncError}</span>}
              </div>

              <div className="flex items-center gap-2">
                {!globalDbOnline && (
                  <button
                    type="button"
                    onClick={() => {
                      setSourceTab('global');
                      setRefreshNonce((n) => n + 1);
                    }}
                    className="h-7 px-2.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Check Online</span>
                  </button>
                )}
                {pendingRuns.length > 0 && isSignedIn && globalDbOnline && (
                  <button
                    type="button"
                    disabled={submittingAll || Boolean(submittingRunId)}
                    onClick={() => {
                      onSubmitAllPending();
                      setTimeout(() => setRefreshNonce((n) => n + 1), 600);
                    }}
                    className="h-7 px-3 rounded-md bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3 h-3" />
                    <span>{submittingAll ? 'Submitting...' : `Submit All (${pendingRuns.length})`}</span>
                  </button>
                )}
                {hasSyncedRuns && (
                  <button
                    type="button"
                    onClick={onClearSyncedRuns}
                    className="h-7 px-2.5 rounded-md border border-slate-700 hover:border-slate-500 text-slate-400 hover:text-slate-200 cursor-pointer"
                  >
                    Clear Synced
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Category Tabs */}
        <div className="px-6 pt-4 pb-3 border-b border-slate-800/80">
          <div
            className={`grid gap-1.5 p-1 bg-slate-900/90 border border-slate-800 rounded-lg ${
              sourceTab === 'local'
                ? 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-8'
                : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'
            }`}
          >
            {visibleCategories.map((tab) => {
              const active = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategory(tab.id)}
                  className={`py-1.5 px-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-slate-800 text-white border border-slate-700'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Rankings Table */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {sourceTab === 'global' ? (
            loading ? (
              <div className="py-16 text-center text-sm text-slate-400">
                Loading global leaderboard rankings...
              </div>
            ) : error ? (
              <div className="py-14 text-center space-y-3">
                <p className="text-sm text-rose-400">{error}</p>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setRefreshNonce((n) => n + 1)}
                    className="px-3.5 py-2 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
                  >
                    Retry Online
                  </button>
                  <button
                    type="button"
                    onClick={() => setSourceTab('local')}
                    className="px-3.5 py-2 rounded-md bg-sky-500 hover:bg-sky-400 text-xs font-semibold text-slate-950 cursor-pointer"
                  >
                    View Local Rankings
                  </button>
                </div>
              </div>
            ) : !globalDbOnline ? (
              <div className="py-14 text-center space-y-3">
                <p className="text-sm text-slate-300">
                  Online leaderboard database is not configured on this server yet.
                </p>
                <button
                  type="button"
                  onClick={() => setSourceTab('local')}
                  className="px-4 py-2 rounded-md bg-sky-500 hover:bg-sky-400 text-xs font-semibold text-slate-950 cursor-pointer"
                >
                  Open Local Rankings ({localRuns.length})
                </button>
              </div>
            ) : entries.length === 0 ? (
              <div className="py-16 text-center text-sm text-slate-400">
                No verified entries yet in this category. Finish a run while signed in to claim Rank #1.
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <th className="py-2 pr-3 w-14">Rank</th>
                    <th className="py-2 pr-3">Fighter</th>
                    <th className="py-2 pr-3 w-20">Format</th>
                    {isCareerTab ? (
                      <>
                        <th className="py-2 pr-3 text-right">
                          {category === 'lifetime_kills' ? 'Lifetime Kills' : 'Best Combo'}
                        </th>
                        <th className="py-2 pr-3 text-right">
                          {category === 'lifetime_kills' ? 'Best Combo' : 'Lifetime Kills'}
                        </th>
                        <th className="py-2 text-right">Peak Wave/Stage</th>
                      </>
                    ) : isSurvivalTab ? (
                      <>
                        <th className="py-2 pr-3 text-right">Time</th>
                        <th className="py-2 pr-3 text-right">Wave</th>
                        <th className="py-2 pr-3 text-right">Kills</th>
                        <th className="py-2 text-right">Score</th>
                      </>
                    ) : (
                      <>
                        <th className="py-2 pr-3 text-right">Stage</th>
                        {isRoguelikeTab && <th className="py-2 pr-3 text-right">Level</th>}
                        <th className="py-2 pr-3 text-right">Kills</th>
                        <th className="py-2 pr-3 text-right">Combo</th>
                        <th className="py-2 text-right">Score</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-sm">
                  {entries.map((entry) => {
                    const isSelf = profile?.nickname === entry.nickname;
                    const rankColor =
                      entry.rank === 1
                        ? 'text-amber-400'
                        : entry.rank === 2
                          ? 'text-sky-400'
                          : entry.rank === 3
                            ? 'text-emerald-400'
                            : 'text-slate-400';

                    return (
                      <tr
                        key={`${entry.rank}-${entry.nickname}-${entry.createdAt}`}
                        className={isSelf ? 'bg-sky-500/10' : 'hover:bg-slate-900/50'}
                      >
                        <td className={`py-2.5 pr-3 font-mono-num font-bold ${rankColor}`}>
                          #{entry.rank}
                        </td>
                        <td className="py-2.5 pr-3 font-semibold text-slate-100">
                          {entry.nickname}
                        </td>
                        <td className="py-2.5 pr-3 text-xs text-slate-400">
                          {formatModeLabel(entry.mode)}
                        </td>

                        {isCareerTab ? (
                          <>
                            <td className="py-2.5 pr-3 text-right font-mono-num font-bold text-white">
                              {category === 'lifetime_kills'
                                ? entry.kills.toLocaleString()
                                : `${entry.maxCombo}x`}
                            </td>
                            <td className="py-2.5 pr-3 text-right font-mono-num text-slate-300">
                              {category === 'lifetime_kills'
                                ? `${entry.maxCombo}x`
                                : entry.kills.toLocaleString()}
                            </td>
                            <td className="py-2.5 text-right font-mono-num text-sky-400">
                              {entry.waveOrStage}
                            </td>
                          </>
                        ) : isSurvivalTab ? (
                          <>
                            <td
                              className={`py-2.5 pr-3 text-right font-mono-num font-bold ${
                                category === 'survival_time' ? 'text-sky-400' : 'text-slate-200'
                              }`}
                            >
                              {formatTime(entry.elapsedSeconds)}
                            </td>
                            <td className="py-2.5 pr-3 text-right font-mono-num text-slate-300">
                              {entry.waveOrStage}
                            </td>
                            <td
                              className={`py-2.5 pr-3 text-right font-mono-num font-bold ${
                                category === 'survival_kills' ? 'text-amber-300' : 'text-slate-200'
                              }`}
                            >
                              {entry.kills.toLocaleString()}
                            </td>
                            <td className="py-2.5 text-right font-mono-num text-slate-300">
                              {entry.score.toLocaleString()}
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="py-2.5 pr-3 text-right font-mono-num font-bold text-sky-400">
                              {entry.waveOrStage}
                            </td>
                            {isRoguelikeTab && (
                              <td className="py-2.5 pr-3 text-right font-mono-num text-emerald-300">
                                Lv.{entry.level}
                              </td>
                            )}
                            <td className="py-2.5 pr-3 text-right font-mono-num text-slate-200">
                              {entry.kills.toLocaleString()}
                            </td>
                            <td className="py-2.5 pr-3 text-right font-mono-num text-amber-300">
                              {entry.maxCombo}x
                            </td>
                            <td className="py-2.5 text-right font-mono-num text-slate-100 font-semibold">
                              {entry.score.toLocaleString()}
                            </td>
                          </>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )
          ) : (
            <div className="space-y-4">
              {/* Local Personal Career Summary */}
              <div className="bg-slate-900/60 border border-slate-800 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs font-mono-num">
                <span className="font-sans font-semibold text-slate-200">
                  Local Device Records
                </span>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-300">
                  <span>Lifetime Kills {localRecords.lifetimeKills.toLocaleString()}</span>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span>Best Combo {localRecords.bestCombo}x</span>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span>Survival {formatTime(localRecords.survivalBestTime)}</span>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span>Story Stg {localRecords.storyBestStage}</span>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span>Rogue Stg {localRecords.roguelikeBestStage}</span>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span>Dark Souls Fl.{localRecords.darkSoulsBestFloor}</span>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span>
                    Mega &amp; Sonic Act {localRecords.megaSonicBestStage ?? 0} / Lv.{localRecords.megaSonicBestLevel ?? 0}
                  </span>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span>
                    Survivors {vsStats.bestKills.toLocaleString()} K / {formatTime(vsStats.bestTime)} / Lv.{vsStats.bestLevel}
                  </span>
                </div>
              </div>

              {/* Mega & Sonic Difficulty Breakdown */}
              {isMegaSonicTab && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-300">
                      Filter by Difficulty (Speedrun Time · Act &amp; Level · Coins)
                    </span>
                    <div className="flex flex-wrap items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setMegaSonicDiffFilter('all')}
                        className={`px-2.5 py-1 rounded text-xs font-semibold border cursor-pointer transition-colors ${
                          megaSonicDiffFilter === 'all'
                            ? 'bg-slate-800 text-white border-sky-400'
                            : 'bg-slate-900/70 text-slate-400 border-slate-800 hover:text-slate-200'
                        }`}
                      >
                        All ({megaSonicAllRuns.length})
                      </button>
                      {megaSonicDifficultyStats.map((stat) => {
                        const active = megaSonicDiffFilter === stat.diff.id;
                        return (
                          <button
                            key={stat.diff.id}
                            type="button"
                            onClick={() => setMegaSonicDiffFilter(stat.diff.id)}
                            className={`px-2.5 py-1 rounded text-xs font-semibold border cursor-pointer transition-colors ${
                              active
                                ? 'bg-slate-800 text-white'
                                : 'bg-slate-900/70 text-slate-400 border-slate-800 hover:text-slate-200'
                            }`}
                            style={active ? { borderColor: stat.diff.accentHex, color: stat.diff.accentHex } : undefined}
                          >
                            {stat.diff.label} ({stat.count})
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    {megaSonicDifficultyStats.map((stat) => {
                      const active = megaSonicDiffFilter === stat.diff.id;
                      return (
                        <button
                          key={stat.diff.id}
                          type="button"
                          onClick={() =>
                            setMegaSonicDiffFilter(active ? 'all' : stat.diff.id)
                          }
                          className={`text-left rounded-lg border p-2.5 transition-colors cursor-pointer ${
                            active
                              ? 'bg-slate-800/80'
                              : 'bg-slate-900/50 border-slate-800 hover:border-slate-700'
                          }`}
                          style={active ? { borderColor: stat.diff.accentHex } : undefined}
                        >
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span style={{ color: stat.diff.accentHex }}>{stat.diff.label}</span>
                            <span className="font-mono-num text-[11px] text-slate-400">
                              {stat.count} run{stat.count === 1 ? '' : 's'}
                            </span>
                          </div>
                          <div className="mt-1.5 grid grid-cols-2 gap-x-2 gap-y-0.5 text-[11px] font-mono-num text-slate-300">
                            <span>Act {stat.bestAct}</span>
                            <span className="text-right text-emerald-300">Lv.{stat.bestLevel}</span>
                            <span className="text-sky-300">
                              {stat.fastestSec > 0 ? formatSpeedrunTime(stat.fastestSec) : '--'}
                            </span>
                            <span className="text-right text-amber-300">{stat.bestCoins} Coins</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Vampire Survivors Personal Best Summary */}
              {isVampireSurvivorsTab && (
                <div className="grid grid-cols-3 gap-2.5 text-center font-mono-num">
                  <div className="rounded-lg bg-slate-900/60 border border-slate-800 px-3 py-2.5">
                    <div className="text-[10px] font-sans uppercase text-slate-400">Best Kills</div>
                    <div className="text-lg font-extrabold text-amber-300">
                      {vsStats.bestKills.toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-900/60 border border-slate-800 px-3 py-2.5">
                    <div className="text-[10px] font-sans uppercase text-slate-400">Best Level</div>
                    <div className="text-lg font-extrabold text-emerald-300">
                      Lv.{vsStats.bestLevel}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-900/60 border border-slate-800 px-3 py-2.5">
                    <div className="text-[10px] font-sans uppercase text-slate-400">Longest Survival</div>
                    <div className="text-lg font-extrabold text-sky-400">
                      {formatTime(vsStats.bestTime)}
                    </div>
                  </div>
                </div>
              )}

              {filteredLocalRuns.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-400">
                  No local runs recorded yet in this category. Play a match to track your score locally!
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      <th className="py-2 pr-3 w-12">Rank</th>
                      <th className="py-2 pr-3 w-28">
                        {isMegaSonicTab ? 'Difficulty' : 'Format'}
                      </th>
                      {isMegaSonicTab ? (
                        <>
                          <th className="py-2 pr-3 text-right">Speedrun</th>
                          <th className="py-2 pr-3 text-right">Act</th>
                          <th className="py-2 pr-3 text-right">Level</th>
                          <th className="py-2 pr-3 text-right">Coins</th>
                          <th className="py-2 pr-3 text-right">Kills</th>
                          <th className="py-2 pr-3 text-right">Score</th>
                        </>
                      ) : isVampireSurvivorsTab ? (
                        <>
                          <th className="py-2 pr-3 text-right">Kills</th>
                          <th className="py-2 pr-3 text-right">Level</th>
                          <th className="py-2 pr-3 text-right">Time Survived</th>
                          <th className="py-2 pr-3 text-right">Bosses</th>
                          <th className="py-2 pr-3 text-right">Score</th>
                        </>
                      ) : isCareerTab ? (
                        <>
                          <th className="py-2 pr-3 text-right">Kills</th>
                          <th className="py-2 pr-3 text-right">Combo</th>
                          <th className="py-2 pr-3 text-right">Wave/Stage</th>
                          <th className="py-2 pr-3 text-right">Score</th>
                        </>
                      ) : isSurvivalTab ? (
                        <>
                          <th className="py-2 pr-3 text-right">Time</th>
                          <th className="py-2 pr-3 text-right">Wave</th>
                          <th className="py-2 pr-3 text-right">Kills</th>
                          <th className="py-2 pr-3 text-right">Score</th>
                        </>
                      ) : (
                        <>
                          <th className="py-2 pr-3 text-right">Stage</th>
                          {isRoguelikeTab && <th className="py-2 pr-3 text-right">Level</th>}
                          <th className="py-2 pr-3 text-right">Kills</th>
                          <th className="py-2 pr-3 text-right">Combo</th>
                          <th className="py-2 pr-3 text-right">Score</th>
                        </>
                      )}
                      <th className="py-2 text-right w-36">Sync Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 text-sm">
                    {filteredLocalRuns.map((entry, idx) => {
                      const rank = idx + 1;
                      const rankColor =
                        rank === 1
                          ? 'text-amber-400'
                          : rank === 2
                            ? 'text-sky-400'
                            : rank === 3
                              ? 'text-emerald-400'
                              : 'text-slate-400';
                      const diffCfg = getDifficultyConfig(entry.difficulty);
                      const isSubmittingThis = submittingRunId === entry.id;
                      const canSubmitNow = isSignedIn && isOnlineReady && !submittingAll && !submittingRunId;

                      return (
                        <tr key={entry.id} className="hover:bg-slate-900/50">
                          <td className={`py-2.5 pr-3 font-mono-num font-bold ${rankColor}`}>
                            #{rank}
                          </td>
                          <td className="py-2.5 pr-3 text-xs text-slate-300">
                            {isMegaSonicTab ? (
                              <span
                                className="font-semibold"
                                style={{ color: diffCfg.accentHex }}
                              >
                                {diffCfg.label}
                              </span>
                            ) : (
                              formatModeLabel(entry.mode, entry.playerCount)
                            )}
                          </td>

                          {isMegaSonicTab ? (
                            <>
                              <td className="py-2.5 pr-3 text-right font-mono-num font-bold text-sky-400">
                                {formatSpeedrunTime(entry.runTimeSec ?? entry.elapsedSeconds)}
                              </td>
                              <td className="py-2.5 pr-3 text-right font-mono-num font-bold text-white">
                                {entry.waveOrStage}
                              </td>
                              <td className="py-2.5 pr-3 text-right font-mono-num text-emerald-300">
                                Lv.{entry.finalLevel ?? 1}
                              </td>
                              <td className="py-2.5 pr-3 text-right font-mono-num font-semibold text-amber-300">
                                {(entry.coinsCollected ?? 0).toLocaleString()}
                              </td>
                              <td className="py-2.5 pr-3 text-right font-mono-num text-slate-200">
                                {entry.kills.toLocaleString()}
                              </td>
                              <td className="py-2.5 pr-3 text-right font-mono-num text-slate-200">
                                {entry.score.toLocaleString()}
                              </td>
                            </>
                          ) : isVampireSurvivorsTab ? (
                            <>
                              <td className="py-2.5 pr-3 text-right font-mono-num font-bold text-amber-300">
                                {entry.kills.toLocaleString()}
                              </td>
                              <td className="py-2.5 pr-3 text-right font-mono-num font-semibold text-emerald-300">
                                Lv.{entry.finalLevel ?? 1}
                              </td>
                              <td className="py-2.5 pr-3 text-right font-mono-num font-bold text-sky-400">
                                {formatTime(entry.elapsedSeconds)}
                              </td>
                              <td className="py-2.5 pr-3 text-right font-mono-num text-slate-200">
                                {entry.maxCombo}
                              </td>
                              <td className="py-2.5 pr-3 text-right font-mono-num text-slate-200">
                                {entry.score.toLocaleString()}
                              </td>
                            </>
                          ) : isCareerTab ? (
                            <>
                              <td className="py-2.5 pr-3 text-right font-mono-num font-bold text-white">
                                {entry.kills.toLocaleString()}
                              </td>
                              <td className="py-2.5 pr-3 text-right font-mono-num text-amber-300">
                                {entry.maxCombo}x
                              </td>
                              <td className="py-2.5 pr-3 text-right font-mono-num text-sky-400">
                                {entry.waveOrStage}
                              </td>
                              <td className="py-2.5 pr-3 text-right font-mono-num text-slate-200">
                                {entry.score.toLocaleString()}
                              </td>
                            </>
                          ) : isSurvivalTab ? (
                            <>
                              <td className="py-2.5 pr-3 text-right font-mono-num font-bold text-sky-400">
                                {formatTime(entry.elapsedSeconds)}
                              </td>
                              <td className="py-2.5 pr-3 text-right font-mono-num text-slate-300">
                                {entry.waveOrStage}
                              </td>
                              <td className="py-2.5 pr-3 text-right font-mono-num font-bold text-amber-300">
                                {entry.kills.toLocaleString()}
                              </td>
                              <td className="py-2.5 pr-3 text-right font-mono-num text-slate-200">
                                {entry.score.toLocaleString()}
                              </td>
                            </>
                          ) : (
                            <>
                              <td className="py-2.5 pr-3 text-right font-mono-num font-bold text-sky-400">
                                {entry.waveOrStage}
                              </td>
                              {isRoguelikeTab && (
                                <td className="py-2.5 pr-3 text-right font-mono-num text-emerald-300">
                                  Lv.{entry.finalLevel ?? 1}
                                </td>
                              )}
                              <td className="py-2.5 pr-3 text-right font-mono-num text-slate-200">
                                {entry.kills.toLocaleString()}
                              </td>
                              <td className="py-2.5 pr-3 text-right font-mono-num text-amber-300">
                                {entry.maxCombo}x
                              </td>
                              <td className="py-2.5 pr-3 text-right font-mono-num text-slate-100 font-semibold">
                                {entry.score.toLocaleString()}
                              </td>
                            </>
                          )}

                          <td className="py-2.5 text-right">
                            <div className="inline-flex items-center justify-end gap-2">
                              {isLocalOnlyRunMode(entry.mode) ? (
                                <span className="text-xs font-medium text-amber-400">Local Only</span>
                              ) : entry.synced ? (
                                <span className="text-xs font-medium text-emerald-400">Synced</span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={!canSubmitNow}
                                  title={
                                    !isOnlineReady
                                      ? 'Online leaderboard unavailable'
                                      : !isSignedIn
                                        ? 'Sign in with Google to submit'
                                        : 'Submit run to global leaderboard'
                                  }
                                  onClick={() => {
                                    onSubmitLocalRun(entry.id);
                                    setTimeout(() => setRefreshNonce((n) => n + 1), 600);
                                  }}
                                  className="px-2.5 py-1 rounded bg-sky-500/20 border border-sky-500/50 hover:bg-sky-500 hover:text-slate-950 disabled:opacity-45 disabled:cursor-not-allowed text-sky-300 text-xs font-semibold transition-colors cursor-pointer"
                                >
                                  {isSubmittingThis ? 'Sending...' : 'Submit'}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onDeleteLocalRun(entry.id)}
                                aria-label="Delete local run"
                                title="Remove local run"
                                className="p-1 rounded text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
