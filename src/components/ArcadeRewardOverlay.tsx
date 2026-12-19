import { useEffect, useState } from 'react';
import type { AudioEngine } from '../game/audio';
import type { RewardEventPayload } from '../game/types';

interface ArcadeRewardOverlayProps {
  reward: RewardEventPayload | null;
  audio: AudioEngine | null;
  reducedFlashing?: boolean;
}

const REEL_SYMBOLS = ['7', '⚡', '★', '💎', '🔥', '⚔'];

export function ArcadeRewardOverlay({
  reward,
  audio,
  reducedFlashing = false,
}: ArcadeRewardOverlayProps) {
  const [lockedCount, setLockedCount] = useState(0);
  const [spinSymbols, setSpinSymbols] = useState<[string, string, string]>(['7', '⚡', '★']);

  useEffect(() => {
    if (!reward) {
      setLockedCount(0);
      return;
    }

    setLockedCount(0);
    const spinInterval = window.setInterval(() => {
      setSpinSymbols([
        REEL_SYMBOLS[Math.floor(Math.random() * REEL_SYMBOLS.length)],
        REEL_SYMBOLS[Math.floor(Math.random() * REEL_SYMBOLS.length)],
        REEL_SYMBOLS[Math.floor(Math.random() * REEL_SYMBOLS.length)],
      ]);
    }, 65);

    const t1 = window.setTimeout(() => {
      setLockedCount(1);
      audio?.playSlotTick();
    }, 220);
    const t2 = window.setTimeout(() => {
      setLockedCount(2);
      audio?.playSlotTick();
    }, 430);
    const t3 = window.setTimeout(() => {
      setLockedCount(3);
      audio?.playSlotTick();
    }, 640);

    return () => {
      window.clearInterval(spinInterval);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [reward?.id, audio]);

  if (!reward) return null;

  const isJackpot = reward.kind === 'jackpot' || reward.kind === 'boss';
  const isMilestone = reward.kind === 'milestone';
  const showMarqueeFrame = reward.fullScreen && !reducedFlashing;

  return (
    <div className="pointer-events-none fixed inset-0 z-30 overflow-hidden select-none">
      {/* Full-Screen Strobe Wash & Radial Spotlight during Major Transitions / Jackpots */}
      {showMarqueeFrame && (
        <>
          <div
            className="absolute inset-0 transition-opacity duration-300"
            style={{
              background: `radial-gradient(circle at 50% 34%, ${reward.accentHex}33 0%, ${reward.accentHex}14 38%, transparent 72%)`,
            }}
          />

          {/* Top & Bottom Perimeter Chasing Slot-Machine Bulbs */}
          <div className="absolute top-1 left-4 right-4 flex justify-between items-center">
            {Array.from({ length: 24 }).map((_, i) => (
              <span
                key={`tb-${i}`}
                className={`w-2.5 h-2.5 rounded-full ${
                  i % 2 === 0 ? 'animate-marquee-even' : 'animate-marquee-odd'
                }`}
                style={{
                  backgroundColor: i % 3 === 0 ? '#facc15' : reward.accentHex,
                  boxShadow: `0 0 12px ${i % 3 === 0 ? '#facc15' : reward.accentHex}`,
                }}
              />
            ))}
          </div>

          <div className="absolute bottom-1 left-4 right-4 flex justify-between items-center">
            {Array.from({ length: 24 }).map((_, i) => (
              <span
                key={`bb-${i}`}
                className={`w-2.5 h-2.5 rounded-full ${
                  i % 2 === 0 ? 'animate-marquee-odd' : 'animate-marquee-even'
                }`}
                style={{
                  backgroundColor: i % 3 === 0 ? '#facc15' : reward.accentHex,
                  boxShadow: `0 0 12px ${i % 3 === 0 ? '#facc15' : reward.accentHex}`,
                }}
              />
            ))}
          </div>

          {/* Left & Right Side Edge Lights */}
          <div className="hidden md:flex absolute top-8 bottom-8 left-1.5 flex-col justify-between">
            {Array.from({ length: 12 }).map((_, i) => (
              <span
                key={`lb-${i}`}
                className={`w-2.5 h-2.5 rounded-full ${
                  i % 2 === 0 ? 'animate-marquee-even' : 'animate-marquee-odd'
                }`}
                style={{
                  backgroundColor: i % 2 === 0 ? '#facc15' : reward.accentHex,
                  boxShadow: `0 0 12px ${i % 2 === 0 ? '#facc15' : reward.accentHex}`,
                }}
              />
            ))}
          </div>
          <div className="hidden md:flex absolute top-8 bottom-8 right-1.5 flex-col justify-between">
            {Array.from({ length: 12 }).map((_, i) => (
              <span
                key={`rb-${i}`}
                className={`w-2.5 h-2.5 rounded-full ${
                  i % 2 === 0 ? 'animate-marquee-odd' : 'animate-marquee-even'
                }`}
                style={{
                  backgroundColor: i % 2 === 0 ? '#facc15' : reward.accentHex,
                  boxShadow: `0 0 12px ${i % 2 === 0 ? '#facc15' : reward.accentHex}`,
                }}
              />
            ))}
          </div>
        </>
      )}

      {/* Main Kinetic Slot-Machine / Level-Up Celebration Banner */}
      <div
        key={reward.id}
        className={`absolute left-1/2 -translate-x-1/2 ${
          reducedFlashing ? '' : 'animate-jackpot-pop '
        }${
          reward.fullScreen ? 'top-[19%] w-[min(92vw,660px)]' : 'top-[18%] w-[min(90vw,540px)]'
        }`}
      >
        <div
          className="relative overflow-hidden rounded-2xl border-2 bg-[#090c14]/92 backdrop-blur-md px-6 py-4 text-center shadow-[0_0_40px_rgba(0,0,0,0.85)]"
          style={{
            borderColor: isJackpot || isMilestone ? '#facc15' : reward.accentHex,
            boxShadow: reducedFlashing
              ? '0 0 28px rgba(0,0,0,0.75)'
              : `0 0 42px ${reward.accentHex}55, inset 0 0 26px ${reward.accentHex}22`,
          }}
        >
          {/* Sweeping Neon Shine */}
          {!reducedFlashing && (
            <div
              className="animate-sweep-bar absolute inset-y-0 left-0 w-1/3 opacity-25"
              style={{
                background: `linear-gradient(90deg, transparent, ${reward.accentHex}, transparent)`,
              }}
            />
          )}

          {/* 3-Reel Slot Machine Display */}
          <div className="relative z-10 flex items-center justify-center gap-2.5 mb-2.5">
            {reward.reels.map((finalSymbol, idx) => {
              const locked = idx < lockedCount;
              const shown = locked ? finalSymbol : spinSymbols[idx];
              return (
                <div
                  key={idx}
                  className="w-14 h-12 rounded-lg border-2 bg-slate-950/95 flex items-center justify-center overflow-hidden shadow-inner"
                  style={{
                    borderColor: locked ? '#facc15' : '#334155',
                    boxShadow: locked ? '0 0 18px rgba(250, 204, 21, 0.45)' : 'none',
                  }}
                >
                  <span
                    className={`font-display text-2xl font-extrabold leading-none ${
                      locked ? 'text-amber-300 scale-110 transition-transform' : 'animate-reel-spin text-sky-300'
                    }`}
                  >
                    {shown}
                  </span>
                </div>
              );
            })}
          </div>

          <h2
            className="relative z-10 font-display text-4xl md:text-5xl font-black tracking-wide uppercase leading-none drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]"
            style={{ color: isJackpot || isMilestone ? '#fde047' : '#ffffff' }}
          >
            {reward.title}
          </h2>

          <p className="relative z-10 mt-1.5 text-xs md:text-sm font-semibold tracking-wider text-slate-200 uppercase">
            {reward.subtitle}
          </p>

          {(reward.bonusScore > 0 || reward.rewardEffect) && (
            <div className="relative z-10 mt-2.5 pt-2 border-t border-slate-700/70 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 font-mono-num">
              {reward.bonusScore > 0 && (
                <span className="text-base md:text-lg font-black text-amber-300">
                  +{reward.bonusScore.toLocaleString()} PTS
                </span>
              )}
              {reward.rewardEffect && (
                <span
                  className="text-xs md:text-sm font-bold uppercase tracking-wide"
                  style={{ color: reward.accentHex }}
                >
                  {reward.rewardEffect}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
