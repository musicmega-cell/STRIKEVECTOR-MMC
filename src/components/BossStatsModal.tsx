import { useMemo, useState } from 'react';
import { BarChart3, CheckCircle2, Lock, Skull, Sparkles, Trophy, X } from 'lucide-react';
import {
  BOSS_CATALOG,
  MENU_EASTER_EGG_IDS,
  MODE_STATS_META,
  getMenuEasterEggCount,
  getModeBossStats,
  getTotalBossKillCount,
  getUnlockedBossCount,
  type BossCompendiumState,
  type BossGameModeCategory,
} from '../game/bossCatalog';

interface BossStatsModalProps {
  open: boolean;
  compendium: BossCompendiumState;
  onClose: () => void;
}

export function BossStatsModal({
  open,
  compendium,
  onClose,
}: BossStatsModalProps) {
  const [activeMode, setActiveMode] = useState<BossGameModeCategory>('survival');

  const unlockedGlobalCount = useMemo(
    () => getUnlockedBossCount(compendium),
    [compendium],
  );
  const totalKillsGlobal = useMemo(
    () => getTotalBossKillCount(compendium),
    [compendium],
  );
  const allModeSummaries = useMemo(
    () => MODE_STATS_META.map((m) => getModeBossStats(compendium, m.id)),
    [compendium],
  );

  if (!open) return null;

  const activeSummary =
    allModeSummaries.find((s) => s.mode === activeMode) ?? allModeSummaries[0];
  const globalPct = Math.round(
    (unlockedGlobalCount / Math.max(1, BOSS_CATALOG.length)) * 100,
  );
  const modePct = Math.round(
    (activeSummary.defeatedCount / Math.max(1, activeSummary.maxCount)) * 100,
  );
  const menuEasterEggsFound = getMenuEasterEggCount(compendium);
  const menuEasterEggsMax = MENU_EASTER_EGG_IDS.length;

  return (
    <div
      data-sv-menu-overlay="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
    >
      <div className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-xl bg-[#0e1118] border border-slate-700 shadow-2xl text-slate-100 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-800 bg-slate-950/70">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-300 shrink-0">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-2xl font-bold text-white leading-tight truncate">
                Boss Kill Statistics &amp; Compendium
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Track boss defeats by game mode · Unkilled bosses remain classified as ???
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-300 transition-colors cursor-pointer shrink-0"
            aria-label="Close Boss Kill Statistics"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Global Summary Strip */}
        <div className="px-5 py-3.5 border-b border-slate-800 bg-slate-950/45 grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Trophy className="w-4 h-4 text-amber-300 shrink-0" />
              <div>
                <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                  Unique Bosses Defeated
                </div>
                <div className="font-display text-xl font-bold text-white">
                  {unlockedGlobalCount} / {BOSS_CATALOG.length}
                </div>
              </div>
            </div>
            <span className="font-mono-num text-xs font-bold text-amber-300">
              {globalPct}%
            </span>
          </div>

          <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Skull className="w-4 h-4 text-rose-400 shrink-0" />
              <div>
                <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                  Total Boss Kills
                </div>
                <div className="font-display text-xl font-bold text-white">
                  {totalKillsGlobal.toLocaleString()}
                </div>
              </div>
            </div>
            <span className="text-[11px] text-slate-400">All Modes</span>
          </div>

          <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 flex flex-col justify-center gap-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400 font-medium">Active Mode Completion</span>
              <span className="font-mono-num font-bold text-emerald-300">
                {activeSummary.defeatedCount} / {activeSummary.maxCount} ({modePct}%)
              </span>
            </div>
            <div className="h-2 w-full rounded-sm bg-slate-950 border border-slate-800 overflow-hidden">
              <div
                className="h-full bg-emerald-400 transition-[width] duration-200"
                style={{ width: `${modePct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="px-5 py-3 border-b border-slate-800/80 bg-slate-950/30 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 max-h-44 overflow-y-auto">
          {allModeSummaries.map((summary) => {
            const isSelected = summary.mode === activeSummary.mode;
            return (
              <button
                key={summary.mode}
                type="button"
                onClick={() => setActiveMode(summary.mode)}
                className={`px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-emerald-500/15 border-emerald-400/70 text-emerald-100'
                    : 'bg-slate-900/90 border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                <div className="text-xs font-bold leading-tight truncate">{summary.label}</div>
                <div className="mt-0.5 font-mono-num text-[11px] text-slate-400 truncate">
                  {summary.defeatedCount} / {summary.maxCount} · {summary.totalKillsInMode} Kills
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Mode Boss Slots (Zero Spoiler for Unkilled Bosses) */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
            <div>
              <h3 className="font-display text-lg font-bold text-white">
                {activeSummary.label}
              </h3>
              <p className="text-xs text-slate-400">{activeSummary.description}</p>
            </div>
            <div className="text-xs font-mono-num font-bold text-emerald-300">
              {activeSummary.defeatedCount} / {activeSummary.maxCount} Defeated
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {activeSummary.slots.map((slot) => {
              if (slot.unlockedInMode && slot.entry) {
                const entry = slot.entry;
                return (
                  <div
                    key={`${activeSummary.mode}-${entry.id}`}
                    className="p-3 rounded-xl bg-slate-900/85 border border-slate-700/80 flex items-center justify-between gap-3"
                    style={{ borderLeftWidth: '3px', borderLeftColor: entry.accentHex }}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <CheckCircle2
                          className="w-3.5 h-3.5 shrink-0"
                          style={{ color: entry.accentHex }}
                        />
                        <span className="font-display text-sm font-bold text-white truncate">
                          {entry.name}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 truncate mt-0.5">
                        {entry.subtitle}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono-num text-sm font-extrabold text-white">
                        {slot.modeKills}
                      </div>
                      <div className="text-[10px] uppercase tracking-wider text-slate-400">
                        {slot.modeKills === 1 ? 'Kill' : 'Kills'}
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={`${activeSummary.mode}-locked-${slot.slotIndex}`}
                  className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 flex items-center justify-between gap-3 text-slate-500"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0">
                      <Lock className="w-3.5 h-3.5 text-slate-600" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-mono-num text-xs font-bold text-slate-400 truncate">
                        #{slot.slotIndex} · ???
                      </div>
                      <div className="text-[11px] text-slate-600 truncate">
                        Undiscovered Boss
                      </div>
                    </div>
                  </div>
                  <span className="font-mono-num text-[11px] text-slate-600 shrink-0">
                    0 Kills
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-800 bg-slate-950/70 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-xs text-slate-400">
              Names remain hidden as ??? until defeated inside each game mode.
            </div>
            <div className="text-xs font-mono-num flex items-center gap-1.5">
              <Sparkles
                className={`w-3.5 h-3.5 shrink-0 ${
                  menuEasterEggsFound > 0 ? 'text-sky-400' : 'text-slate-600'
                }`}
              />
              <span className="text-slate-400">Menu Easter Eggs Found:</span>
              <span
                className={`font-bold ${
                  menuEasterEggsFound > 0 ? 'text-sky-300' : 'text-slate-400'
                }`}
              >
                {menuEasterEggsFound}/{menuEasterEggsMax}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
