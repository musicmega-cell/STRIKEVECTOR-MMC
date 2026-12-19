import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Music,
  Search,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  ALL_MUSIC_CATALOG,
  MUSIC_BANK_META,
  type MusicCatalogEntry,
} from '../game/musicCatalog';
import type { MusicThemeId } from '../game/musicTracks';
import type { MusicPreference } from '../game/types';

interface MusicJukeboxModalProps {
  open: boolean;
  muted: boolean;
  selectedBank: MusicPreference;
  activeTheme: MusicThemeId;
  activeTrackIndex: number;
  nowPlayingTitle: string;
  onSelectTrack: (entry: MusicCatalogEntry, lockToBank: MusicPreference) => void;
  onSelectBankPreference: (pref: MusicPreference) => void;
  onStepTrack: (delta: 1 | -1) => void;
  onToggleMute: () => void;
  onResetAutoMode: () => void;
  onClose: () => void;
}

const CATEGORIES = ['Core', 'Special Modes', 'Themed Universes', 'Fandoms'] as const;

export function MusicJukeboxModal({
  open,
  muted,
  selectedBank,
  activeTheme,
  activeTrackIndex,
  nowPlayingTitle,
  onSelectTrack,
  onSelectBankPreference,
  onStepTrack,
  onToggleMute,
  onResetAutoMode,
  onClose,
}: MusicJukeboxModalProps) {
  const [filterBank, setFilterBank] = useState<MusicPreference>('all');
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) return;
    setFilterBank(selectedBank);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, selectedBank, onClose]);

  const filteredTracks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_MUSIC_CATALOG.filter((entry) => {
      if (filterBank !== 'all' && entry.theme !== filterBank) return false;
      if (!q) return true;
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.bankLabel.toLowerCase().includes(q) ||
        entry.theme.toLowerCase().includes(q)
      );
    });
  }, [filterBank, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Music Jukebox"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl h-[min(86vh,760px)] rounded-2xl border border-slate-700/90 bg-slate-950/95 shadow-2xl flex flex-col overflow-hidden text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Music className="w-5 h-5 text-sky-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base font-bold text-white leading-tight truncate">
                Music Jukebox
              </h2>
              <p className="text-xs text-slate-400 truncate">
                {ALL_MUSIC_CATALOG.length} tracks across {MUSIC_BANK_META.length} soundtracks
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onResetAutoMode}
              className="hidden sm:inline-flex items-center px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 cursor-pointer whitespace-nowrap"
              title="Resume automatic soundtrack matching for the selected game mode"
            >
              Auto Mode OST
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Music Jukebox"
              className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Now Playing Transport Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-2.5 border-b border-slate-800/80 bg-slate-900/70 shrink-0">
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-sky-400">
              Now Playing
            </div>
            <div className="text-sm font-semibold text-white truncate" title={nowPlayingTitle}>
              {nowPlayingTitle}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onStepTrack(-1)}
              aria-label="Previous track"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-semibold text-slate-100 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              Prev
            </button>
            <button
              type="button"
              onClick={() => onStepTrack(1)}
              aria-label="Next track"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/70 text-xs font-semibold text-sky-200 cursor-pointer"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
            </button>
          </div>
        </div>

        {/* Body: Banks Sidebar + Searchable Track List */}
        <div className="flex-1 flex flex-col sm:flex-row min-h-0 overflow-hidden">
          {/* Left Banks List */}
          <aside className="sm:w-64 shrink-0 border-b sm:border-b-0 sm:border-r border-slate-800 overflow-y-auto p-3 space-y-3 max-h-48 sm:max-h-none">
            <button
              type="button"
              onClick={() => {
                setFilterBank('all');
                onSelectBankPreference('all');
              }}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                filterBank === 'all'
                  ? 'bg-sky-500/20 border-sky-400/80 text-sky-100'
                  : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-600'
              }`}
            >
              <span>All Game Music</span>
              <span className="font-mono text-[11px] opacity-80">{ALL_MUSIC_CATALOG.length}</span>
            </button>

            {CATEGORIES.map((cat) => {
              const banks = MUSIC_BANK_META.filter((b) => b.category === cat);
              return (
                <div key={cat} className="space-y-1">
                  <div className="px-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    {cat}
                  </div>
                  {banks.map((bank) => {
                    const isSelected = filterBank === bank.id;
                    const isPlayingBank = activeTheme === bank.id;
                    return (
                      <button
                        key={bank.id}
                        type="button"
                        onClick={() => {
                          setFilterBank(bank.id);
                          onSelectBankPreference(bank.id);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-sky-500/20 border-sky-400/80 text-white'
                            : isPlayingBank
                              ? 'bg-slate-800/80 border-sky-500/40 text-sky-200'
                              : 'bg-slate-900/50 border-slate-800/80 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <span className="truncate">{bank.shortLabel}</span>
                        <span className="font-mono text-[10px] text-slate-400 shrink-0">
                          {bank.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </aside>

          {/* Right Track List */}
          <div className="flex-1 flex flex-col min-w-0 min-h-0">
            <div className="px-4 py-2.5 border-b border-slate-800/80 shrink-0 flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search tracks, towns, anime, or modes..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 focus:border-sky-400 focus:outline-none text-xs text-slate-100 placeholder:text-slate-500"
                />
              </div>
              <span className="text-[11px] text-slate-400 font-mono shrink-0">
                {filteredTracks.length} shown
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-1">
              {filteredTracks.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  No tracks matched &ldquo;{query}&rdquo;.
                </div>
              ) : (
                filteredTracks.map((entry) => {
                  const isCurrent =
                    entry.theme === activeTheme && entry.trackIndex === activeTrackIndex;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => onSelectTrack(entry, filterBank)}
                      className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left border cursor-pointer transition-colors ${
                        isCurrent
                          ? 'bg-sky-500/20 border-sky-400/80 text-white'
                          : 'bg-slate-900/50 border-slate-800/80 text-slate-200 hover:bg-slate-800/70 hover:border-slate-600'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold truncate">
                          {isCurrent ? '♪ ' : ''}
                          {entry.title}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {entry.bankLabel}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 text-[10px] font-mono text-slate-400">
                        {entry.bpm ? <span>{entry.bpm} BPM</span> : <span>MP3</span>}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
