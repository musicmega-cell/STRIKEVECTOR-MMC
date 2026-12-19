import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Frame,
  Play,
  Search,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  BOSS_CATALOG,
  getBossAvatarShoutLines,
  getUnlockedBossEntries,
  pickRandomBossShoutLine,
  type BossCatalogEntry,
  type BossCompendiumState,
  type BossShoutLine,
} from '../game/bossCatalog';
import {
  COMMISSIONED_PORTRAIT_COUNT,
  getBossAccessionNumber,
  getBossGalleryPrimaryMode,
  getBossPortraitPainting,
} from '../game/bossPortraits';
import { getBossThemeTrack } from '../game/musicTracks';
import { BossGalleryPortrait } from './BossGalleryPortrait';

interface BossGalleryModalProps {
  open: boolean;
  muted: boolean;
  compendium: BossCompendiumState;
  playingBossId: string | null;
  nowPlayingTitle: string;
  onPlayBossTheme: (entry: BossCatalogEntry) => void;
  onStopBossTheme: () => void;
  onPlayShoutChime: () => void;
  onToggleMute: () => void;
  onClose: () => void;
}

type GalleryFilterId =
  | 'all'
  | 'oil'
  | 'creator'
  | 'dark_souls'
  | 'south_park'
  | 'themed'
  | 'easter_egg';

export function BossGalleryModal({
  open,
  muted,
  compendium,
  playingBossId,
  nowPlayingTitle,
  onPlayBossTheme,
  onStopBossTheme,
  onPlayShoutChime,
  onToggleMute,
  onClose,
}: BossGalleryModalProps) {
  const [filter, setFilter] = useState<GalleryFilterId>('all');
  const [query, setQuery] = useState('');
  const [inspectedId, setInspectedId] = useState<string | null>(null);
  const [activeQuotes, setActiveQuotes] = useState<Record<string, BossShoutLine>>({});
  const lastQuoteRef = useRef<Record<string, string>>({});

  const unlockedEntries = useMemo(
    () => getUnlockedBossEntries(compendium),
    [compendium],
  );

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (inspectedId) {
          setInspectedId(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, inspectedId, onClose]);

  const counts = useMemo(() => {
    return {
      all: unlockedEntries.length,
      oil: unlockedEntries.filter((e) => getBossPortraitPainting(e.id) !== null).length,
      creator: unlockedEntries.filter((e) => e.kind === 'creator').length,
      dark_souls: unlockedEntries.filter((e) => e.kind === 'dark_souls').length,
      south_park: unlockedEntries.filter((e) => e.kind === 'south_park').length,
      themed: unlockedEntries.filter((e) => e.kind === 'themed').length,
      easter_egg: unlockedEntries.filter((e) => e.kind === 'easter_egg').length,
    };
  }, [unlockedEntries]);

  const totalDefeats = useMemo(
    () =>
      Object.values(compendium.defeated).reduce(
        (sum, rec) => sum + (rec?.kills ?? 0),
        0,
      ),
    [compendium],
  );

  const filteredEntries = useMemo(() => {
    const clean = query.trim().toLowerCase();
    const list = unlockedEntries.filter((entry) => {
      if (filter === 'oil' && !getBossPortraitPainting(entry.id)) return false;
      if (filter !== 'all' && filter !== 'oil' && entry.kind !== filter) return false;
      if (!clean) return true;
      return (
        entry.name.toLowerCase().includes(clean) ||
        entry.subtitle.toLowerCase().includes(clean) ||
        entry.sourceLabel.toLowerCase().includes(clean)
      );
    });
    // Place commissioned oil paintings first so museum highlights greet the viewer
    return [...list].sort((a, b) => {
      const aOil = getBossPortraitPainting(a.id) ? 1 : 0;
      const bOil = getBossPortraitPainting(b.id) ? 1 : 0;
      if (aOil !== bOil) return bOil - aOil;
      const aKills = compendium.defeated[a.id]?.kills ?? 0;
      const bKills = compendium.defeated[b.id]?.kills ?? 0;
      if (aKills !== bKills) return bKills - aKills;
      return a.name.localeCompare(b.name);
    });
  }, [unlockedEntries, filter, query, compendium.defeated]);

  const inspectedEntry = useMemo(
    () => unlockedEntries.find((e) => e.id === inspectedId) ?? null,
    [unlockedEntries, inspectedId],
  );

  const handleTriggerCatchphrase = (entry: BossCatalogEntry) => {
    const lastText = lastQuoteRef.current[entry.id];
    const picked = pickRandomBossShoutLine(entry.id, { lastText });
    if (!picked) return;
    lastQuoteRef.current[entry.id] = picked.text;
    setActiveQuotes((prev) => ({ ...prev, [entry.id]: picked }));
    onPlayShoutChime();
  };

  if (!open) return null;

  const exhibitedBossCount = unlockedEntries.length - counts.easter_egg;
  const totalCatalogCount = BOSS_CATALOG.length;
  const playingEntry = playingBossId
    ? unlockedEntries.find((e) => e.id === playingBossId) ?? null
    : null;

  const inspectedPainting = inspectedEntry ? getBossPortraitPainting(inspectedEntry.id) : null;
  const inspectedLines = inspectedEntry ? getBossAvatarShoutLines(inspectedEntry.id) : [];
  const inspectedPrimaryMode = inspectedEntry ? getBossGalleryPrimaryMode(inspectedEntry) : 'story';
  const inspectedTheme = inspectedEntry
    ? getBossThemeTrack(inspectedEntry.id, inspectedPrimaryMode, inspectedEntry.name)
    : null;
  const inspectedRecord = inspectedEntry ? compendium.defeated[inspectedEntry.id] : undefined;

  return (
    <div
      data-sv-menu-overlay="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 sm:p-5 backdrop-blur-sm"
    >
      <div className="flex h-full max-h-[92vh] w-full max-w-[1320px] flex-col overflow-hidden rounded-xl border border-stone-700/80 bg-[#0c0c10] text-stone-100 shadow-2xl">
        {/* Museum Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-800/90 bg-gradient-to-b from-[#171512] to-[#0e0e12] px-6 py-4">
          <div className="flex min-w-0 items-center gap-3.5">
            {inspectedEntry ? (
              <button
                type="button"
                onClick={() => setInspectedId(null)}
                className="flex h-9 items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-900 px-3 text-xs font-medium text-stone-200 transition-colors hover:border-amber-200/50 hover:text-amber-100 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Gallery
              </button>
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-amber-200/25 bg-amber-200/10 text-amber-200">
                <Frame className="h-5 w-5" />
              </div>
            )}
            <div className="min-w-0">
              <h2 className="font-display text-2xl sm:text-[28px] font-bold tracking-wide text-stone-50 leading-none truncate">
                {inspectedEntry ? inspectedEntry.name : 'Boss Gallery'}
              </h2>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-stone-400 tabular-nums">
                {inspectedEntry ? (
                  <>
                    <span>{getBossAccessionNumber(inspectedEntry)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{inspectedEntry.sourceLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {inspectedPainting ? inspectedPainting.editionLabel : 'Archival Illustrated Plate'}
                    </span>
                  </>
                ) : (
                  <>
                    <span>
                      {exhibitedBossCount} of {totalCatalogCount} Works Exhibited
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {counts.oil} / {COMMISSIONED_PORTRAIT_COUNT} Oil Paintings Unveiled
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{totalDefeats} Total Defeats</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {playingEntry && (
              <button
                type="button"
                onClick={onStopBossTheme}
                title={`Stop ${nowPlayingTitle}`}
                className="flex h-9 max-w-[240px] items-center gap-2 rounded-lg border border-amber-200/40 bg-amber-200/10 px-3 text-xs font-medium text-amber-100 transition-colors hover:bg-amber-200/20 cursor-pointer"
              >
                <Square className="h-3 w-3 shrink-0 fill-current" />
                <span className="truncate">{playingEntry.name} Theme</span>
              </button>
            )}
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-900 px-3 text-xs font-medium text-stone-200 transition-colors hover:border-stone-500 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              <span>{muted ? 'Muted' : 'Audio'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Boss Gallery"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-stone-700 bg-stone-900 text-stone-300 transition-colors hover:border-stone-500 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Accession Detail View (Museum Zoom Inspection) */}
        {inspectedEntry ? (
          <div className="flex-1 overflow-y-auto px-6 py-7">
            <div className="mx-auto grid max-w-5xl grid-cols-1 gap-8 md:grid-cols-12 md:items-start">
              {/* Left: Enlarged Framed Painting */}
              <div className="md:col-span-5">
                <div className="rounded-lg border border-amber-200/30 bg-[#181614] p-3.5 shadow-[0_24px_60px_rgba(0,0,0,0.65)]">
                  <div className="border border-stone-700/80 bg-black p-1">
                    <BossGalleryPortrait entry={inspectedEntry} enlarged />
                  </div>
                </div>
                <p className="mt-3 text-center text-xs italic text-stone-400">
                  {inspectedPainting
                    ? inspectedPainting.artistNote
                    : `Archival plate rendered in the signature palette of ${inspectedEntry.sourceLabel}.`}
                </p>
              </div>

              {/* Right: Accession Plaque, Controls & Quotes Ledger */}
              <div className="space-y-6 md:col-span-7">
                <div>
                  <div className="text-xs tracking-[0.16em] text-amber-200/80 uppercase">
                    {getBossAccessionNumber(inspectedEntry)}
                  </div>
                  <h3 className="mt-1 font-display text-3xl sm:text-4xl font-bold text-stone-50">
                    {inspectedEntry.name}
                  </h3>
                  <p className="mt-1 text-sm text-stone-400">{inspectedEntry.subtitle}</p>
                </div>

                {/* Primary Controls */}
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      playingBossId === inspectedEntry.id
                        ? onStopBossTheme()
                        : onPlayBossTheme(inspectedEntry)
                    }
                    className={`flex h-11 items-center gap-2 rounded-lg border px-5 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      playingBossId === inspectedEntry.id
                        ? 'border-amber-200/70 bg-amber-200/20 text-amber-100 hover:bg-amber-200/30'
                        : 'border-amber-200/45 bg-stone-900 text-stone-100 hover:bg-amber-200/15'
                    }`}
                  >
                    {playingBossId === inspectedEntry.id ? (
                      <>
                        <Square className="h-3.5 w-3.5 fill-current" />
                        Stop Boss Theme
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4 fill-current" />
                        Play Boss Theme
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTriggerCatchphrase(inspectedEntry)}
                    disabled={inspectedLines.length === 0}
                    className="flex h-11 items-center gap-2 rounded-lg border border-stone-600 bg-stone-900 px-5 text-sm font-semibold text-stone-100 transition-colors hover:border-amber-200/60 hover:text-amber-100 disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span className="font-mono text-base font-bold leading-none text-amber-200">
                      !
                    </span>
                    Speak Catchphrase
                  </button>
                </div>

                {/* Active Quote Display */}
                {activeQuotes[inspectedEntry.id] && (
                  <div className="border-y border-stone-700/80 py-4">
                    <p
                      className="text-lg italic leading-relaxed text-stone-100"
                      style={{ color: activeQuotes[inspectedEntry.id].accentHex }}
                    >
                      {activeQuotes[inspectedEntry.id].text}
                    </p>
                  </div>
                )}

                {/* Accession Metadata List */}
                <dl className="divide-y divide-stone-800/90 border-y border-stone-800/90 text-sm">
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="text-stone-500">Origin</dt>
                    <dd className="text-right font-medium text-stone-200">
                      {inspectedEntry.sourceLabel}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="text-stone-500">Medium</dt>
                    <dd className="text-right font-medium text-stone-200">
                      {inspectedPainting?.medium ?? 'Archival Plate · Illustrated Edition'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="text-stone-500">Defeats Recorded</dt>
                    <dd className="text-right font-mono-num font-medium text-stone-100">
                      {inspectedRecord ? inspectedRecord.kills : 'Secret Unlock'}
                    </dd>
                  </div>
                  {inspectedTheme && (
                    <div className="flex items-center justify-between gap-4 py-2.5">
                      <dt className="text-stone-500">Theme Score</dt>
                      <dd className="max-w-[65%] truncate text-right font-medium text-stone-200">
                        {inspectedTheme.title}
                      </dd>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="text-stone-500">Catchphrases Archived</dt>
                    <dd className="text-right font-mono-num font-medium text-stone-100">
                      {inspectedLines.length}
                    </dd>
                  </div>
                </dl>

                {/* Complete Catchphrase Archive */}
                {inspectedLines.length > 0 && (
                  <div className="space-y-2.5">
                    <h4 className="text-xs font-semibold tracking-[0.14em] text-stone-400 uppercase">
                      Collected Catchphrases
                    </h4>
                    <div className="max-h-56 space-y-2 overflow-y-auto pr-2">
                      {inspectedLines.map((line, i) => (
                        <button
                          key={`${inspectedEntry.id}_line_${i}`}
                          type="button"
                          onClick={() => {
                            lastQuoteRef.current[inspectedEntry.id] = line.text;
                            setActiveQuotes((prev) => ({ ...prev, [inspectedEntry.id]: line }));
                            onPlayShoutChime();
                          }}
                          className="w-full rounded-lg border border-stone-800/80 bg-stone-950/60 px-3.5 py-2 text-left text-xs leading-relaxed text-stone-300 transition-colors hover:border-amber-200/40 hover:text-stone-100 cursor-pointer"
                        >
                          <span className="mr-2 font-mono-num text-stone-500">
                            {String(i + 1).padStart(2, '0')}
                          </span>
                          <span>{line.text}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Filter & Search Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800/80 bg-[#101015] px-6 py-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: `All (${counts.all})` },
                    { id: 'oil', label: `Oil Paintings (${counts.oil})` },
                    { id: 'creator', label: `Creators (${counts.creator})` },
                    { id: 'dark_souls', label: `Dark Souls (${counts.dark_souls})` },
                    { id: 'south_park', label: `South Park (${counts.south_park})` },
                    { id: 'themed', label: `Themed (${counts.themed})` },
                    ...(counts.easter_egg > 0
                      ? [{ id: 'easter_egg' as GalleryFilterId, label: `Secrets (${counts.easter_egg})` }]
                      : []),
                  ] as { id: GalleryFilterId; label: string }[]
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      filter === tab.id
                        ? 'border-amber-200/60 bg-amber-200/15 text-amber-100'
                        : 'border-stone-800 bg-stone-950/70 text-stone-400 hover:border-stone-600 hover:text-stone-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="relative min-w-[200px] flex-1 max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-500" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search exhibited bosses..."
                  className="h-9 w-full rounded-lg border border-stone-800 bg-stone-950 pl-8 pr-3 text-xs text-stone-100 placeholder:text-stone-500 focus:border-amber-200/60 focus:outline-none"
                />
              </div>
            </div>

            {/* Museum Exhibition Wall */}
            <div className="flex-1 overflow-y-auto px-6 py-6">
              {unlockedEntries.length === 0 ? (
                <div className="mx-auto max-w-4xl py-8 text-center">
                  <h3 className="font-display text-3xl font-bold text-stone-100">
                    The Hall Awaits Its First Exhibit
                  </h3>
                  <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-stone-400">
                    Defeat any boss in Survival, Story, Roguelike, Dark Souls, South Park,
                    Mega &amp; Sonic, Vampire Survivors, or any Themed Universe to unveil its
                    framed portrait, theme soundtrack, and catchphrase plaque.
                  </p>
                  <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
                    {[1, 2, 3, 4].map((slot) => (
                      <div
                        key={slot}
                        className="rounded-lg border border-stone-800/80 bg-[#141418] p-3"
                      >
                        <div className="flex aspect-[3/4] items-center justify-center border border-stone-800 bg-stone-950/90 text-stone-700">
                          <span className="font-display text-3xl font-bold tracking-widest">
                            ?
                          </span>
                        </div>
                        <div className="mt-2.5 text-center text-xs text-stone-500 tabular-nums">
                          Reserved Pedestal · {String(slot).padStart(3, '0')}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : filteredEntries.length === 0 ? (
                <div className="py-16 text-center text-sm text-stone-400">
                  No exhibited bosses match the current filter.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {filteredEntries.map((entry) => {
                    const painting = getBossPortraitPainting(entry.id);
                    const rec = compendium.defeated[entry.id];
                    const isPlaying = playingBossId === entry.id;
                    const quote = activeQuotes[entry.id];
                    const linesCount = getBossAvatarShoutLines(entry.id).length;

                    return (
                      <article
                        key={entry.id}
                        className={`flex flex-col rounded-lg border bg-[#141316] p-3 transition-colors ${
                          isPlaying
                            ? 'border-amber-200/70'
                            : painting
                              ? 'border-amber-200/25 hover:border-amber-200/50'
                              : 'border-stone-800/90 hover:border-stone-600'
                        }`}
                      >
                        {/* Matted Picture Frame (click to inspect in full Detail View) */}
                        <button
                          type="button"
                          onClick={() => setInspectedId(entry.id)}
                          title={`Inspect ${entry.name}`}
                          className="group relative block w-full overflow-hidden border border-stone-700/80 bg-black p-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/70 cursor-pointer"
                        >
                          <BossGalleryPortrait entry={entry} />
                          {quote && (
                            <div className="absolute inset-x-1 bottom-1 border-t border-amber-200/35 bg-black/88 px-3 py-2.5 backdrop-blur-xs">
                              <p
                                className="line-clamp-3 text-xs italic leading-snug"
                                style={{ color: quote.accentHex }}
                              >
                                {quote.text}
                              </p>
                            </div>
                          )}
                        </button>

                        {/* Curatorial Brass Plaque Caption */}
                        <div className="mt-3 flex flex-1 flex-col">
                          <div className="flex items-center gap-1.5 text-[11px] tracking-wide text-stone-400 tabular-nums">
                            <span>{getBossAccessionNumber(entry)}</span>
                            <span aria-hidden="true">·</span>
                            <span>{painting ? 'Oil Painting' : 'Archival Plate'}</span>
                            {rec && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>
                                  {rec.kills} {rec.kills === 1 ? 'Defeat' : 'Defeats'}
                                </span>
                              </>
                            )}
                          </div>

                          <h3 className="mt-1 font-display text-xl font-bold leading-tight text-stone-50 truncate">
                            {entry.name}
                          </h3>
                          <p className="mt-0.5 text-xs text-stone-400 truncate">
                            {entry.subtitle}
                          </p>

                          {/* Plaque Controls: Play Boss Theme & Exclamation Catchphrase Button */}
                          <div className="mt-3.5 flex items-center gap-2 pt-3 border-t border-stone-800/80">
                            <button
                              type="button"
                              onClick={() =>
                                isPlaying ? onStopBossTheme() : onPlayBossTheme(entry)
                              }
                              aria-label={
                                isPlaying
                                  ? `Stop theme music for ${entry.name}`
                                  : `Play theme music for ${entry.name}`
                              }
                              className={`flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                                isPlaying
                                  ? 'border-amber-200/70 bg-amber-200/20 text-amber-100 hover:bg-amber-200/30'
                                  : 'border-stone-700 bg-stone-900 text-stone-200 hover:border-amber-200/50 hover:text-amber-100'
                              }`}
                            >
                              {isPlaying ? (
                                <>
                                  <Square className="h-3 w-3 shrink-0 fill-current" />
                                  <span>Stop</span>
                                </>
                              ) : (
                                <>
                                  <Play className="h-3.5 w-3.5 shrink-0 fill-current" />
                                  <span>Theme</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleTriggerCatchphrase(entry)}
                              disabled={linesCount === 0}
                              title={
                                linesCount > 0
                                  ? `Play catchphrase (${linesCount} available)`
                                  : 'No catchphrases recorded'
                              }
                              aria-label={`Trigger catchphrase for ${entry.name}`}
                              className="flex h-10 w-11 shrink-0 items-center justify-center rounded-lg border border-stone-700 bg-stone-900 font-mono text-base font-bold text-amber-200 transition-colors hover:border-amber-200/70 hover:bg-amber-200/15 disabled:opacity-40 cursor-pointer"
                            >
                              !
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
