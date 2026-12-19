import { CheckCircle2, Compass, Navigation } from 'lucide-react';
import type { VsStageDef } from '../game/vampireSurvivorsData';
import type { VsMinimapSnapshot, VsStageRelicItem } from '../game/vampireSurvivorsEngine';

interface VsTacticalMapProps {
  minimap: VsMinimapSnapshot;
  stage: VsStageDef;
}

const CX = 130;
const CY = 130;
const RADAR_R = 108;

function formatCompassDir(dx: number, dy: number): string {
  const dirs = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
  const idx = ((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8;
  return dirs[idx];
}

function RelicVectorIcon({ color, size = 14 }: { color: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" className="shrink-0">
      <polygon
        points="10,1 13,7 19,10 13,13 10,19 7,13 1,10 7,7"
        fill={color}
        stroke="#0f172a"
        strokeWidth="1.2"
      />
      <circle cx="10" cy="10" r="2.6" fill="#ffffff" />
    </svg>
  );
}

export function VsTacticalMap({ minimap, stage }: VsTacticalMapProps) {
  const scale = RADAR_R / Math.max(1, minimap.range);
  const collectedCount = minimap.uniqueItems.filter((r) => r.collected).length;

  // For inlaid_library horizontal corridor walls (world |y| > 205)
  const corridorTopY = CY + (-205 - minimap.py) * scale;
  const corridorBottomY = CY + (205 - minimap.py) * scale;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Compass className="w-4 h-4 text-amber-400" />
          <h3 className="font-display text-sm sm:text-base font-black text-amber-300 uppercase tracking-wide">
            Tactical Area Map
          </h3>
        </div>
        <span className="text-[10px] font-mono-num text-slate-400">
          POS ({Math.round(minimap.px / 20)}m, {Math.round(-minimap.py / 20)}m) · Relics{' '}
          <strong className="text-amber-300">
            {collectedCount}/{minimap.uniqueItems.length}
          </strong>
        </span>
      </div>

      {/* Circular Radar SVG */}
      <div className="relative mx-auto w-full max-w-[272px] aspect-square rounded-xl bg-[#09080f] border border-amber-500/35 p-1.5 shadow-inner">
        <svg viewBox="0 0 260 260" className="w-full h-full select-none">
          <defs>
            <clipPath id="vs-radar-scope">
              <circle cx={CX} cy={CY} r={RADAR_R} />
            </clipPath>
            <radialGradient id="vs-radar-bg" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={stage.gridColor} stopOpacity="0.45" />
              <stop offset="100%" stopColor={stage.floorColor} stopOpacity="0.95" />
            </radialGradient>
          </defs>

          {/* Outer bezel */}
          <circle
            cx={CX}
            cy={CY}
            r={RADAR_R}
            fill="url(#vs-radar-bg)"
            stroke="rgba(245, 158, 11, 0.45)"
            strokeWidth="1.5"
          />

          {/* Radar range rings + crosshairs */}
          <g clipPath="url(#vs-radar-scope)">
            {/* Corridor walls if library */}
            {minimap.isCorridor && (
              <>
                <rect
                  x={0}
                  y={-500}
                  width={260}
                  height={Math.max(0, corridorTopY + 500)}
                  fill="rgba(15, 10, 20, 0.85)"
                />
                <rect
                  x={0}
                  y={corridorBottomY}
                  width={260}
                  height={600}
                  fill="rgba(15, 10, 20, 0.85)"
                />
                <line
                  x1={0}
                  y1={corridorTopY}
                  x2={260}
                  y2={corridorTopY}
                  stroke="#a855f7"
                  strokeOpacity="0.55"
                  strokeDasharray="4 3"
                />
                <line
                  x1={0}
                  y1={corridorBottomY}
                  x2={260}
                  y2={corridorBottomY}
                  stroke="#a855f7"
                  strokeOpacity="0.55"
                  strokeDasharray="4 3"
                />
              </>
            )}

            <circle
              cx={CX}
              cy={CY}
              r={RADAR_R * 0.34}
              fill="none"
              stroke="rgba(148, 163, 184, 0.16)"
              strokeDasharray="3 3"
            />
            <circle
              cx={CX}
              cy={CY}
              r={RADAR_R * 0.68}
              fill="none"
              stroke="rgba(148, 163, 184, 0.16)"
              strokeDasharray="3 3"
            />
            <line x1={CX - RADAR_R} y1={CY} x2={CX + RADAR_R} y2={CY} stroke="rgba(148,163,184,0.14)" />
            <line x1={CX} y1={CY - RADAR_R} x2={CX} y2={CY + RADAR_R} stroke="rgba(148,163,184,0.14)" />

            {/* Terrain obstacles */}
            {minimap.obstacles.map((obs, idx) => {
              const sx = CX + (obs.x - minimap.px) * scale;
              const sy = CY + (obs.y - minimap.py) * scale;
              if (obs.shape === 'fence' || obs.shape === 'kiosk') {
                return (
                  <rect
                    key={`obs-${idx}`}
                    x={sx - 2.4}
                    y={sy - 1.8}
                    width={4.8}
                    height={3.6}
                    rx={0.6}
                    fill={obs.shape === 'kiosk' ? '#ec4899' : '#78716c'}
                    opacity={0.48}
                  />
                );
              }
              return (
                <circle
                  key={`obs-${idx}`}
                  cx={sx}
                  cy={sy}
                  r={obs.shape === 'rock' ? 2.2 : 2.6}
                  fill={
                    obs.shape === 'tree' || obs.shape === 'pine'
                      ? '#15803d'
                      : obs.shape === 'pillar'
                        ? '#94a3b8'
                        : '#78716c'
                  }
                  opacity={0.46}
                />
              );
            })}

            {/* XP Gems (diamonds) */}
            {minimap.xpGems.map((gem, idx) => {
              const sx = CX + (gem.x - minimap.px) * scale;
              const sy = CY + (gem.y - minimap.py) * scale;
              const r = gem.tier === 3 ? 3.2 : gem.tier === 2 ? 2.5 : 2.0;
              const color = gem.tier === 3 ? '#ef4444' : gem.tier === 2 ? '#4ade80' : '#38bdf8';
              return (
                <polygon
                  key={`xp-${idx}`}
                  points={`${sx},${sy - r} ${sx + r},${sy} ${sx},${sy + r} ${sx - r},${sy}`}
                  fill={color}
                  opacity={0.9}
                />
              );
            })}

            {/* Health Items (Green Medical Cross + Badge) */}
            {minimap.healthItems.map((hpItem, idx) => {
              const sx = CX + (hpItem.x - minimap.px) * scale;
              const sy = CY + (hpItem.y - minimap.py) * scale;
              return (
                <g key={`hp-${idx}`}>
                  <circle cx={sx} cy={sy} r={5.2} fill="#052e16" stroke="#4ade80" strokeWidth="1.2" />
                  <path
                    d={`M${sx - 2.6},${sy} H${sx + 2.6} M${sx},${sy - 2.6} V${sy + 2.6}`}
                    stroke="#4ade80"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </g>
              );
            })}

            {/* Power-Ups & Chests */}
            {minimap.powerUps.map((p, idx) => {
              const sx = CX + (p.x - minimap.px) * scale;
              const sy = CY + (p.y - minimap.py) * scale;
              if (p.kind === 'chest') {
                return (
                  <g key={`pu-${idx}`}>
                    <rect
                      x={sx - 4.2}
                      y={sy - 3.6}
                      width={8.4}
                      height={7.2}
                      rx={1.2}
                      fill="#78350f"
                      stroke="#fbbf24"
                      strokeWidth="1.4"
                    />
                    <line x1={sx - 4.2} y1={sy - 0.5} x2={sx + 4.2} y2={sy - 0.5} stroke="#fde047" strokeWidth="1" />
                  </g>
                );
              }
              const col =
                p.kind === 'magnet'
                  ? '#2dd4bf'
                  : p.kind === 'freeze'
                    ? '#7dd3fc'
                    : p.kind === 'rosary'
                      ? '#fef08a'
                      : '#facc15';
              return (
                <g key={`pu-${idx}`}>
                  <circle cx={sx} cy={sy} r={4.5} fill="#0f172a" stroke={col} strokeWidth="1.3" />
                  {p.kind === 'magnet' && (
                    <path
                      d={`M${sx - 2},${sy - 1.5} V${sy + 0.8} A2,2 0 0,0 ${sx + 2},${sy + 0.8} V${sy - 1.5}`}
                      fill="none"
                      stroke={col}
                      strokeWidth="1.4"
                    />
                  )}
                  {p.kind === 'freeze' && (
                    <path
                      d={`M${sx - 2.4},${sy} H${sx + 2.4} M${sx},${sy - 2.4} V${sy + 2.4}`}
                      stroke={col}
                      strokeWidth="1.3"
                    />
                  )}
                  {p.kind === 'rosary' && (
                    <path
                      d={`M${sx},${sy - 2.5} V${sy + 2.5} M${sx - 1.8},${sy - 0.7} H${sx + 1.8}`}
                      stroke={col}
                      strokeWidth="1.3"
                    />
                  )}
                  {p.kind === 'gold' && <circle cx={sx} cy={sy} r={1.8} fill={col} />}
                </g>
              );
            })}

            {/* Boss Slimes */}
            {minimap.bosses.map((boss, idx) => {
              const sx = CX + (boss.x - minimap.px) * scale;
              const sy = CY + (boss.y - minimap.py) * scale;
              return (
                <g key={`boss-${idx}`}>
                  <circle cx={sx} cy={sy} r={6.5} fill="#4c0519" stroke="#f43f5e" strokeWidth="1.4" />
                  <circle cx={sx - 2} cy={sy - 1} r={1.1} fill="#fda4af" />
                  <circle cx={sx + 2} cy={sy - 1} r={1.1} fill="#fda4af" />
                  <path d={`M${sx - 2.2},${sy + 2.2} H${sx + 2.2}`} stroke="#fda4af" strokeWidth="1.1" />
                </g>
              );
            })}

            {/* In-range Unique Stage Relics */}
            {minimap.uniqueItems
              .filter((r) => !r.collected)
              .map((relic) => {
                const dx = relic.x - minimap.px;
                const dy = relic.y - minimap.py;
                if (Math.hypot(dx, dy) > minimap.range) return null;
                const sx = CX + dx * scale;
                const sy = CY + dy * scale;
                return (
                  <g key={`relic-in-${relic.id}`}>
                    <circle cx={sx} cy={sy} r={8} fill={relic.color} opacity={0.22} />
                    <polygon
                      points={`${sx},${sy - 6.5} ${sx + 2.2},${sy - 2.2} ${sx + 6.5},${sy} ${sx + 2.2},${sy + 2.2} ${sx},${sy + 6.5} ${sx - 2.2},${sy + 2.2} ${sx - 6.5},${sy} ${sx - 2.2},${sy - 2.2}`}
                      fill={relic.color}
                      stroke="#0f172a"
                      strokeWidth="1"
                    />
                    <circle cx={sx} cy={sy} r={1.8} fill="#ffffff" />
                  </g>
                );
              })}
          </g>

          {/* Out-of-range Unique Stage Relics pinned cleanly to radar rim with direction pointer */}
          {minimap.uniqueItems
            .filter((r) => !r.collected)
            .map((relic) => {
              const dx = relic.x - minimap.px;
              const dy = relic.y - minimap.py;
              const dist = Math.hypot(dx, dy);
              if (dist <= minimap.range) return null;
              const ang = Math.atan2(dy, dx);
              const px = CX + Math.cos(ang) * (RADAR_R - 2);
              const py = CY + Math.sin(ang) * (RADAR_R - 2);
              const tipX = CX + Math.cos(ang) * (RADAR_R + 7);
              const tipY = CY + Math.sin(ang) * (RADAR_R + 7);
              const perpX = -Math.sin(ang) * 4;
              const perpY = Math.cos(ang) * 4;
              return (
                <g key={`relic-rim-${relic.id}`}>
                  <polygon
                    points={`${tipX},${tipY} ${px + perpX},${py + perpY} ${px - perpX},${py - perpY}`}
                    fill={relic.color}
                    stroke="#09080f"
                    strokeWidth="0.9"
                  />
                  <circle cx={px} cy={py} r={5.2} fill="#09080f" stroke={relic.color} strokeWidth="1.5" />
                  <circle cx={px} cy={py} r={2.2} fill={relic.color} />
                </g>
              );
            })}

          {/* Player Location Marker (Always Centered) */}
          <g>
            <circle cx={CX} cy={CY} r={8.5} fill="rgba(56, 189, 248, 0.18)" stroke="#38bdf8" strokeWidth="1" />
            <polygon points={`${CX},${CY - 5.5} ${CX + 4.4},${CY + 4.5} ${CX},${CY + 2} ${CX - 4.4},${CY + 4.5}`} fill="#ffffff" stroke="#0284c7" strokeWidth="1.1" />
          </g>

          {/* Cardinal Compass Labels */}
          <text x={CX} y={13} textAnchor="middle" fill="#cbd5e1" fontSize="9.5" fontWeight="800">
            N
          </text>
          <text x={CX} y={253} textAnchor="middle" fill="#64748b" fontSize="9" fontWeight="700">
            S
          </text>
          <text x={12} y={CY + 3} textAnchor="middle" fill="#64748b" fontSize="9" fontWeight="700">
            W
          </text>
          <text x={248} y={CY + 3} textAnchor="middle" fill="#64748b" fontSize="9" fontWeight="700">
            E
          </text>
        </svg>
      </div>

      {/* Compact Iconography Legend */}
      <div className="grid grid-cols-3 gap-1.5 text-[10px] bg-black/45 border border-slate-800/90 rounded-lg px-2.5 py-2">
        <div className="flex items-center gap-1.5 text-slate-200">
          <span className="inline-block w-2.5 h-2.5 rounded-full bg-sky-400 ring-2 ring-white/80 shrink-0" />
          <span>You</span>
        </div>
        <div className="flex items-center gap-1.5 text-slate-200">
          <span className="inline-block w-2.5 h-2.5 rotate-45 bg-sky-400 shrink-0" />
          <span>XP Gems</span>
        </div>
        <div className="flex items-center gap-1.5 text-emerald-300 font-semibold">
          <span className="inline-flex items-center justify-center w-3 h-3 rounded-full bg-emerald-950 border border-emerald-400 text-[9px] leading-none font-black shrink-0">
            +
          </span>
          <span>Health</span>
        </div>
        <div className="flex items-center gap-1.5 text-amber-300 font-semibold">
          <span className="inline-block w-2.5 h-2.5 rounded-xs bg-amber-400 border border-amber-200 shrink-0" />
          <span>Power-Ups</span>
        </div>
        <div className="flex items-center gap-1.5 text-fuchsia-300 font-semibold">
          <RelicVectorIcon color="#f0abfc" size={11} />
          <span>Stage Relics</span>
        </div>
        <div className="flex items-center gap-1.5 text-rose-300 font-semibold">
          <span className="inline-block w-2.5 h-2.5 rounded-full bg-rose-500 border border-rose-200 shrink-0" />
          <span>Bosses</span>
        </div>
      </div>

      {/* Stage Unique Relics Radar Tracker */}
      <div>
        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5 flex items-center justify-between">
          <span>{stage.name} Unique Pickups</span>
          <span>Walk to beacon to claim</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {minimap.uniqueItems.map((relic: VsStageRelicItem) => {
            const dx = relic.x - minimap.px;
            const dy = relic.y - minimap.py;
            const distMeters = Math.max(1, Math.round(Math.hypot(dx, dy) / 20));
            const dir = formatCompassDir(dx, dy);
            return (
              <div
                key={relic.id}
                className={`px-2 py-1.5 rounded border text-[11px] flex items-center justify-between gap-2 ${
                  relic.collected
                    ? 'bg-emerald-950/35 border-emerald-500/45 text-emerald-200'
                    : 'bg-black/45 border-slate-800 text-slate-200'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  {relic.collected ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <RelicVectorIcon color={relic.color} size={13} />
                  )}
                  <div className="min-w-0">
                    <div className="font-bold truncate text-[11px]" style={{ color: relic.collected ? '#6ee7b7' : relic.color }}>
                      {relic.name}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">{relic.bonusLabel}</div>
                  </div>
                </div>
                <div className="shrink-0 font-mono-num text-[10px] font-bold">
                  {relic.collected ? (
                    <span className="text-emerald-400">FOUND</span>
                  ) : (
                    <span className="inline-flex items-center gap-0.5 text-amber-300">
                      <Navigation className="w-2.5 h-2.5" />
                      {distMeters}m {dir}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
