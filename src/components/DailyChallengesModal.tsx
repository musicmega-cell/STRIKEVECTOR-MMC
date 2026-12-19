import { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Coins, History, Sparkles, X } from 'lucide-react';
import type { AudioEngine } from '../game/audio';
import {
  claimDailyChallenge,
  loadDailyChallengesState,
  spinDailyFullHouseBonus,
  type DailyChallengesState,
  type SlotClaimOutcome,
} from '../game/dailyChallenges';

interface DailyChallengesModalProps {
  open: boolean;
  audio: AudioEngine | null;
  reducedFlashing?: boolean;
  onClose: () => void;
  onStateUpdated?: (state: DailyChallengesState) => void;
}

const REEL_SYMBOLS = ['7', '⚡', '★', '💎', '🔥', '👑'] as const;

export function DailyChallengesModal({
  open,
  audio,
  reducedFlashing = false,
  onClose,
  onStateUpdated,
}: DailyChallengesModalProps) {
  const [state, setState] = useState<DailyChallengesState>(() => loadDailyChallengesState());
  const [tab, setTab] = useState<'today' | 'history'>('today');
  const [displayPoints, setDisplayPoints] = useState<number>(() => loadDailyChallengesState().dailyPoints);
  const [spinning, setSpinning] = useState(false);
  const [lockedReels, setLockedReels] = useState(3);
  const [liveReels, setLiveReels] = useState<[string, string, string]>(['7', '💎', '★']);
  const [lastOutcome, setLastOutcome] = useState<SlotClaimOutcome | null>(null);

  useEffect(() => {
    if (!open) return;
    const latest = loadDailyChallengesState();
    setState(latest);
    setDisplayPoints(latest.dailyPoints);
    onStateUpdated?.(latest);
  }, [open, onStateUpdated]);

  useEffect(() => {
    if (!open) return;
    if (displayPoints === state.dailyPoints) return;
    const timer = window.setInterval(() => {
      setDisplayPoints((prev) => {
        if (prev >= state.dailyPoints) return state.dailyPoints;
        const diff = state.dailyPoints - prev;
        const step = Math.max(1, Math.ceil(diff * 0.25));
        return prev + step >= state.dailyPoints ? state.dailyPoints : prev + step;
      });
    }, 24);
    return () => window.clearInterval(timer);
  }, [open, state.dailyPoints, displayPoints]);

  if (!open) return null;

  const runSlotAnimation = (outcome: SlotClaimOutcome) => {
    setLastOutcome(outcome);
    setSpinning(true);
    setLockedReels(0);

    const interval = window.setInterval(() => {
      setLiveReels([
        REEL_SYMBOLS[Math.floor(Math.random() * REEL_SYMBOLS.length)],
        REEL_SYMBOLS[Math.floor(Math.random() * REEL_SYMBOLS.length)],
        REEL_SYMBOLS[Math.floor(Math.random() * REEL_SYMBOLS.length)],
      ]);
    }, 65);

    window.setTimeout(() => {
      setLockedReels(1);
      audio?.playSlotTick();
    }, 220);
    window.setTimeout(() => {
      setLockedReels(2);
      audio?.playSlotTick();
    }, 440);
    window.setTimeout(() => {
      window.clearInterval(interval);
      setLockedReels(3);
      setLiveReels(outcome.reels);
      setSpinning(false);
      if (outcome.multiplier >= 3) {
        audio?.playJackpotFanfare('jackpot');
      } else if (outcome.multiplier >= 2) {
        audio?.playJackpotFanfare('mega');
      } else {
        audio?.playJackpotFanfare('bonus');
      }
      setState(outcome.state);
      onStateUpdated?.(outcome.state);
    }, 680);
  };

  const handleClaim = (dateKey: string, challengeId: string) => {
    if (spinning) return;
    audio?.unlock();
    const outcome = claimDailyChallenge(dateKey, challengeId);
    if (!outcome) return;
    runSlotAnimation(outcome);
  };

  const handleFullHouseSpin = () => {
    if (spinning) return;
    audio?.unlock();
    const outcome = spinDailyFullHouseBonus();
    if (!outcome) return;
    runSlotAnimation(outcome);
  };

  const allTodayComplete =
    state.todayChallenges.length > 0 && state.todayChallenges.every((c) => c.completed);
  const fullHouseAvailable = allTodayComplete && !state.todayFullHouseClaimed;
  const unclaimedHistoryCount = state.history.reduce(
    (sum, day) => sum + day.challenges.filter((c) => c.completed && !c.claimed).length,
    0,
  );

  return (
    <div
      data-sv-menu-overlay="true"
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
    >
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col bg-[#0e1118] border border-amber-500/40 rounded-xl shadow-2xl overflow-hidden text-slate-100">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4 bg-gradient-to-r from-amber-950/35 via-slate-900 to-slate-900">
          <div>
            <p className="text-xs font-semibold text-amber-300 tracking-wide uppercase flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Daily Gacha Vault · {state.currentDate}</span>
            </p>
            <h2 className="font-display text-3xl font-extrabold text-white mt-0.5 leading-none">
              Daily Challenges &amp; Point Bank
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Daily Challenges"
            className="h-9 w-9 flex items-center justify-center rounded-lg bg-slate-900 border border-slate-700 hover:border-slate-500 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Casino Point Bank + 3-Reel Gacha Multiplier Strip */}
        <div className="px-6 py-4 bg-slate-950/80 border-b border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-5 flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-400/50 flex items-center justify-center text-amber-300 shrink-0">
              <Coins className="w-6 h-6" />
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider font-semibold text-slate-400">
                Daily Point Bank
              </div>
              <div className="font-display text-4xl font-black font-mono-num text-amber-300 leading-none mt-0.5">
                {displayPoints.toLocaleString()} <span className="text-base text-amber-200">PTS</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                Saved for the upcoming Unlock Shop · Lifetime: {state.lifetimePointsEarned.toLocaleString()}
              </div>
            </div>
          </div>

          <div
            className={`md:col-span-7 rounded-xl border-2 bg-[#090c14] px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3 ${
              lastOutcome && lastOutcome.multiplier >= 2 && !reducedFlashing
                ? 'border-amber-400 shadow-[0_0_24px_rgba(250,204,21,0.35)]'
                : 'border-slate-800'
            }`}
          >
            <div className="flex items-center gap-2">
              {[0, 1, 2].map((idx) => {
                const locked = idx < lockedReels;
                const symbol =
                  locked && lastOutcome ? lastOutcome.reels[idx] : liveReels[idx];
                return (
                  <div
                    key={idx}
                    className={`w-12 h-11 rounded-lg border-2 bg-slate-950 flex items-center justify-center font-display text-2xl font-black ${
                      locked
                        ? 'border-amber-400 text-amber-300'
                        : 'border-slate-700 text-sky-300'
                    }`}
                  >
                    {symbol}
                  </div>
                );
              })}
            </div>

            <div className="text-center sm:text-right flex-1 min-w-0">
              {lastOutcome ? (
                <>
                  <div className="text-xs font-bold text-amber-300 truncate">
                    {lastOutcome.tierLabel}
                  </div>
                  <div className="font-mono-num text-sm font-black text-emerald-300 mt-0.5">
                    +{lastOutcome.awardedPoints.toLocaleString()} PTS BANKED
                  </div>
                </>
              ) : (
                <>
                  <div className="text-xs font-semibold text-slate-200">
                    Gacha Multiplier Machine
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Claim any completed challenge to roll 1x · 1.5x · 2x · 3x 777!
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="px-6 pt-3 pb-2 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2 bg-slate-900/50">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('today')}
              className={`h-9 px-3.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'today'
                  ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Today&apos;s Challenges</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('history')}
              className={`h-9 px-3.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'history'
                  ? 'bg-sky-500/20 border-sky-400/70 text-sky-200'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>
                History Archive ({state.history.length})
                {unclaimedHistoryCount > 0 ? ` · ${unclaimedHistoryCount} Unclaimed` : ''}
              </span>
            </button>
          </div>

          {fullHouseAvailable && (
            <button
              type="button"
              disabled={spinning}
              onClick={handleFullHouseSpin}
              className="h-9 px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Spin Full-House Jackpot!</span>
            </button>
          )}
        </div>

        {/* Content Scroll Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-3">
          {tab === 'today' ? (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {state.todayChallenges.map((ch) => {
                  const pct = Math.max(0, Math.min(100, (ch.progress / Math.max(1, ch.target)) * 100));
                  return (
                    <div
                      key={ch.id}
                      className={`rounded-xl border p-4 flex flex-col justify-between transition-colors ${
                        ch.claimed
                          ? 'bg-slate-900/45 border-slate-800/80'
                          : ch.completed
                            ? 'bg-amber-950/25 border-amber-400/60'
                            : 'bg-slate-900/70 border-slate-800'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-display text-xl font-bold text-white leading-tight">
                            {ch.title}
                          </h3>
                          <span className="font-mono-num text-xs font-bold text-amber-300 shrink-0">
                            {ch.basePoints} BASE PTS
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                          {ch.description}
                        </p>
                      </div>

                      <div className="mt-4 space-y-2.5">
                        <div>
                          <div className="flex items-center justify-between text-xs font-mono-num mb-1">
                            <span className="text-slate-400">Progress</span>
                            <span className={ch.completed ? 'text-emerald-300 font-bold' : 'text-slate-200'}>
                              {ch.progress.toLocaleString()} / {ch.target.toLocaleString()}
                            </span>
                          </div>
                          <div className="h-2 w-full bg-slate-950 rounded-sm overflow-hidden border border-slate-800">
                            <div
                              className={`h-full transition-[width] duration-200 ${
                                ch.completed ? 'bg-emerald-400' : 'bg-sky-400'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-end">
                          {ch.claimed ? (
                            <span className="text-xs font-mono-num font-semibold text-emerald-400 flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>
                                Claimed +{(ch.claimedPoints ?? ch.basePoints).toLocaleString()} PTS (
                                {ch.claimedMultiplier ?? 1}x)
                              </span>
                            </span>
                          ) : ch.completed ? (
                            <button
                              type="button"
                              disabled={spinning}
                              onClick={() => handleClaim(state.currentDate, ch.id)}
                              className="h-8 px-3.5 rounded-md bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-bold text-xs transition-colors cursor-pointer whitespace-nowrap"
                            >
                              Spin &amp; Collect Points
                            </button>
                          ) : (
                            <span className="text-[11px] font-medium text-slate-500">
                              Complete in any match to spin
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-lg bg-slate-900/60 border border-slate-800 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-300">
                  Complete all 4 challenges today to unlock the <strong className="text-amber-300">Full-House Daily Jackpot Spin</strong> (+350 × up to 3x)!
                </span>
                <span className="font-mono-num font-bold text-slate-200">
                  {state.todayChallenges.filter((c) => c.completed).length} / 4 Complete
                  {state.todayFullHouseClaimed ? ' · Jackpot Claimed' : ''}
                </span>
              </div>
            </>
          ) : state.history.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-8 text-center">
              <p className="text-sm font-semibold text-slate-200">
                No past challenge days archived yet.
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Previous days automatically roll into History when the calendar advances so you can still collect any completed points later.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {state.history.map((day) => {
                const completedCount = day.challenges.filter((c) => c.completed).length;
                return (
                  <div
                    key={day.date}
                    className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2">
                      <div className="font-mono-num text-sm font-bold text-white">
                        {day.date}
                      </div>
                      <div className="text-xs font-mono-num text-slate-300 flex items-center gap-3">
                        <span>{completedCount} / {day.challenges.length} Completed</span>
                        <span className="text-amber-300 font-bold">
                          +{day.totalPointsEarned.toLocaleString()} PTS Earned
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {day.challenges.map((ch) => (
                        <div
                          key={ch.id}
                          className="rounded-lg bg-slate-950/75 border border-slate-800/80 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-200 truncate">{ch.title}</div>
                            <div className="text-[11px] font-mono-num text-slate-400">
                              {ch.progress.toLocaleString()} / {ch.target.toLocaleString()}
                            </div>
                          </div>
                          {ch.claimed ? (
                            <span className="font-mono-num text-emerald-400 font-semibold shrink-0">
                              +{ch.claimedPoints ?? ch.basePoints} PTS
                            </span>
                          ) : ch.completed ? (
                            <button
                              type="button"
                              disabled={spinning}
                              onClick={() => handleClaim(day.date, ch.id)}
                              className="h-7 px-2.5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-[11px] cursor-pointer shrink-0 whitespace-nowrap"
                            >
                              Collect
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-500 shrink-0">Missed</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
