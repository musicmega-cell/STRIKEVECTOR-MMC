import { useMemo, useState } from 'react';
import { Check, Crown, RotateCcw, Search, Sparkles, X } from 'lucide-react';
import {
  BOSS_CATALOG,
  getUnlockedBossEntries,
  type BossCatalogEntry,
  type BossCompendiumState,
} from '../game/bossCatalog';

interface BossAvatarModalProps {
  open: boolean;
  compendium: BossCompendiumState;
  onSelectBoss: (bossId: string | null) => void;
  onClose: () => void;
}

type KindFilter = 'all' | 'creator' | 'dark_souls' | 'south_park' | 'themed' | 'easter_egg';

export function BossAvatarModal({
  open,
  compendium,
  onSelectBoss,
  onClose,
}: BossAvatarModalProps) {
  const [filter, setFilter] = useState<KindFilter>('all');
  const [query, setQuery] = useState('');

  const unlockedEntries = useMemo(
    () => getUnlockedBossEntries(compendium),
    [compendium],
  );

  const filteredEntries = useMemo(() => {
    const clean = query.trim().toLowerCase();
    return unlockedEntries.filter((entry) => {
      if (filter !== 'all' && entry.kind !== filter) return false;
      if (!clean) return true;
      return (
        entry.name.toLowerCase().includes(clean) ||
        entry.subtitle.toLowerCase().includes(clean) ||
        entry.sourceLabel.toLowerCase().includes(clean)
      );
    });
  }, [unlockedEntries, filter, query]);

  if (!open) return null;

  const activeBossId = compendium.selectedAvatarBossId;
  const totalCount = BOSS_CATALOG.length;

  const counts = {
    all: unlockedEntries.length,
    creator: unlockedEntries.filter((e) => e.kind === 'creator').length,
    dark_souls: unlockedEntries.filter((e) => e.kind === 'dark_souls').length,
    south_park: unlockedEntries.filter((e) => e.kind === 'south_park').length,
    themed: unlockedEntries.filter((e) => e.kind === 'themed').length,
    easter_egg: unlockedEntries.filter((e) => e.kind === 'easter_egg').length,
  };

  const renderModeBadges = (entry: BossCatalogEntry) => {
    if (entry.kind === 'easter_egg') {
      return (
        <span className="text-[11px] font-semibold text-amber-300">
          Secret Unlocked
        </span>
      );
    }
    const rec = compendium.defeated[entry.id];
    const kills = rec?.kills ?? 0;
    return (
      <span className="text-[11px] font-mono-num text-slate-400">
        {kills} {kills === 1 ? 'Defeat' : 'Defeats'}
      </span>
    );
  };

  return (
    <div
      data-sv-menu-overlay="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
    >
      <div className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-xl bg-[#0e1118] border border-slate-700 shadow-2xl text-slate-100 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-800 bg-slate-950/70">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-300 shrink-0">
              <Crown className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-2xl font-bold text-white leading-tight truncate">
                Boss Model Avatar Selector
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {unlockedEntries.length - counts.easter_egg} / {totalCount} Boss Models
                {counts.easter_egg > 0 ? ` + ${counts.easter_egg} Secret` : ''} Unlocked · Equip any unlocked avatar across every mode
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-300 transition-colors cursor-pointer shrink-0"
            aria-label="Close Boss Avatar Selector"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter & Search Toolbar */}
        <div className="px-5 py-3 border-b border-slate-800/80 bg-slate-950/40 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `All Unlocked (${counts.all})` },
                { id: 'creator', label: `Creators (${counts.creator})` },
                { id: 'dark_souls', label: `Dark Souls (${counts.dark_souls})` },
                { id: 'south_park', label: `South Park (${counts.south_park})` },
                { id: 'themed', label: `Themed Worlds (${counts.themed})` },
                ...(counts.easter_egg > 0
                  ? [{ id: 'easter_egg' as KindFilter, label: `Secrets (${counts.easter_egg})` }]
                  : []),
              ] as { id: KindFilter; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                  filter === tab.id
                    ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
                    : 'bg-slate-900/90 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-600'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative min-w-[210px] flex-1 max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search unlocked bosses..."
              className="w-full h-9 pl-8 pr-3 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400/70"
            />
          </div>
        </div>

        {/* Unlocked Roster Grid */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Default Fighter Option */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-950/80 border border-slate-800">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center text-cyan-300 shrink-0">
                <RotateCcw className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-white">
                  Default Mode Fighter
                </div>
                <p className="text-xs text-slate-400 truncate">
                  Use your chosen Neon Stick Color, South Park Boy, or Themed Hero model
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSelectBoss(null)}
              className={`px-3.5 py-2 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeBossId === null
                  ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                  : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-cyan-400/60'
              }`}
            >
              {activeBossId === null ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Equipped
                </>
              ) : (
                'Use Default'
              )}
            </button>
          </div>

          {filteredEntries.length === 0 ? (
            <div className="py-10 text-center rounded-xl border border-slate-800/80 bg-slate-950/50">
              <p className="text-sm font-semibold text-slate-300">
                No unlocked boss models match that filter yet.
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Defeat bosses in Story, Survival, Roguelike, Dark Souls, South Park, or any Themed Universe Mode to grow this roster.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredEntries.map((entry) => {
                const isSelected = activeBossId === entry.id;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => onSelectBoss(entry.id)}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${
                      isSelected
                        ? 'bg-slate-800/95 text-white shadow-lg'
                        : 'bg-slate-950/75 border-slate-800 text-slate-200 hover:border-slate-600'
                    }`}
                    style={{
                      borderColor: isSelected ? entry.accentHex : undefined,
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-3.5 h-8 rounded-xs border border-black/50 shrink-0"
                          style={{ backgroundColor: entry.accentHex }}
                        />
                        <div className="min-w-0">
                          <div className="font-display text-base font-bold text-white truncate">
                            {entry.name}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {entry.subtitle}
                          </div>
                        </div>
                      </div>
                      {isSelected && (
                        <span
                          className="px-2 py-0.5 rounded border text-[10px] font-bold uppercase tracking-wider shrink-0"
                          style={{
                            borderColor: entry.accentHex,
                            color: entry.accentHex,
                            backgroundColor: 'rgba(15, 23, 42, 0.8)',
                          }}
                        >
                          Active
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                      <span className="text-[11px] font-medium text-slate-300 flex items-center gap-1 truncate">
                        <Sparkles className="w-3 h-3 shrink-0" style={{ color: entry.accentHex }} />
                        {entry.sourceLabel}
                      </span>
                      {renderModeBadges(entry)}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-800 bg-slate-950/70 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-slate-400">
            Undefeated boss identities stay hidden until you defeat them in battle.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
