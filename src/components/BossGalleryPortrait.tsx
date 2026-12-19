import { useMemo, useState } from 'react';
import type { BossCatalogEntry } from '../game/bossCatalog';
import { getBossPortraitPainting } from '../game/bossPortraits';

interface BossGalleryPortraitProps {
  entry: BossCatalogEntry;
  className?: string;
  /** Subtle scale zoom for enlarged inspection view */
  enlarged?: boolean;
}

function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function hexFromInt(num: number): string {
  return '#' + (num & 0xffffff).toString(16).padStart(6, '0');
}

function mixDark(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  const n = Number.parseInt(clean.length === 6 ? clean : '334155', 16);
  const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((n & 255) * factor)));
  return `rgb(${r}, ${g}, ${b})`;
}

type BackdropMotif =
  | 'cathedral'
  | 'mountain'
  | 'citadel'
  | 'cyber'
  | 'shrine'
  | 'ocean'
  | 'grid'
  | 'volcano'
  | 'sunburst'
  | 'aurora';

type SilhouetteKind =
  | 'crowned'
  | 'horned'
  | 'knight'
  | 'juggernaut'
  | 'hooded'
  | 'winged'
  | 'halo'
  | 'monarch';

function pickMotif(entry: BossCatalogEntry, seed: number): BackdropMotif {
  const mode = entry.themedUniverseId;
  if (entry.kind === 'dark_souls') return 'cathedral';
  if (entry.kind === 'south_park') return 'mountain';
  if (mode === 'cyberpunk') return 'cyber';
  if (mode === 'matrix') return 'grid';
  if (mode === 'doom' || mode === 'hades' || mode === 'hazbin_hotel') return 'volcano';
  if (mode === 'jujutsu_kaisen' || mode === 'demon_slayer' || mode === 'bleach') return 'shrine';
  if (mode === 'one_piece') return 'ocean';
  if (mode === 'dragon_ball' || mode === 'jojo') return 'sunburst';
  if (mode === 'sega_genesis' || mode === 'nintendo' || mode === 'playstation' || mode === 'xbox') return 'citadel';
  if (mode === 'hollow_knight' || mode === 'arcane' || mode === 'chainsaw_man') return 'aurora';
  if (mode === 'homestar') return 'volcano';
  const list: BackdropMotif[] = ['cathedral', 'citadel', 'sunburst', 'aurora'];
  return list[seed % list.length];
}

function pickSilhouette(entry: BossCatalogEntry, seed: number): SilhouetteKind {
  const acc = entry.creatorProfile?.accessory ?? '';
  const nm = entry.name.toLowerCase();
  if (/crown|king|queen|prince|lord|emperor|monarch|aizen|zeus/.test(nm) || acc.includes('crown')) return 'crowned';
  if (/demon|devil|dragon|bowser|ridley|diavolo|beelze|trogdor|horn|oni|muzan/.test(nm) || acc.includes('horn')) return 'horned';
  if (/knight|warden|samurai|paladin|zoro|hollow|artorias|watcher|hunter/.test(nm)) return 'knight';
  if (/smasher|mech|robot|golem|raam|tartarus|eggman|cyber|titan|hulk/.test(nm)) return 'juggernaut';
  if (/reaper|ghost|shadow|hood|assassin|friede|grimm|gael/.test(nm)) return 'hooded';
  if (/angel|wing|radiance|seraph|valk|mori|gura/.test(nm) || acc.includes('wing')) return 'winged';
  if (/god|saint|celestial|astral|master hand|beerus|whis/.test(nm) || entry.kind === 'easter_egg') return 'halo';
  const list: SilhouetteKind[] = ['monarch', 'crowned', 'knight', 'hooded', 'horned', 'winged'];
  return list[seed % list.length];
}

/**
 * Renders either the commissioned bespoke oil painting for a boss (when available)
 * or a richly layered, deterministic archival museum illustration plate matching
 * that boss's real colors, universe architecture, and archetype silhouette.
 */
export function BossGalleryPortrait({
  entry,
  className = '',
  enlarged = false,
}: BossGalleryPortraitProps) {
  const painting = getBossPortraitPainting(entry.id);
  const [imgFailed, setImgFailed] = useState(false);

  const seed = useMemo(() => hashSeed(entry.id + ':' + entry.name), [entry.id, entry.name]);
  const primaryHex = useMemo(() => hexFromInt(entry.primaryColor), [entry.primaryColor]);
  const glowHex = useMemo(() => entry.accentHex || hexFromInt(entry.glowColor), [entry.accentHex, entry.glowColor]);
  const motif = useMemo(() => pickMotif(entry, seed), [entry, seed]);
  const silhouette = useMemo(() => pickSilhouette(entry, seed >> 3), [entry, seed]);

  // Deterministic atmospheric particles
  const particles = useMemo(() => {
    const out: { cx: number; cy: number; r: number; o: number }[] = [];
    let s = seed;
    const next = () => {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return s / 0xffffffff;
    };
    const count = enlarged ? 24 : 16;
    for (let i = 0; i < count; i += 1) {
      out.push({
        cx: 18 + next() * 264,
        cy: 22 + next() * 356,
        r: 1.1 + next() * 2.6,
        o: 0.25 + next() * 0.55,
      });
    }
    return out;
  }, [seed, enlarged]);

  if (painting && !imgFailed) {
    return (
      <div className={`relative aspect-[3/4] w-full overflow-hidden bg-stone-950 ${className}`}>
        <img
          src={painting.src}
          alt={`Commissioned museum oil portrait of ${entry.name}`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-amber-100/10"
        />
      </div>
    );
  }

  const deepBg = mixDark(primaryHex, 0.22);
  const midBg = mixDark(primaryHex, 0.42);
  const darkRim = mixDark(glowHex, 0.28);
  const gradId = `bp_bg_${seed.toString(16)}`;
  const spotId = `bp_spot_${seed.toString(16)}`;
  const auraId = `bp_aura_${seed.toString(16)}`;
  const vigId = `bp_vig_${seed.toString(16)}`;
  const eyeColor = glowHex;
  const eyeSpacing = silhouette === 'juggernaut' ? 14 : 11;
  const eyeY = silhouette === 'juggernaut' ? 146 : silhouette === 'horned' ? 142 : 144;

  return (
    <div className={`relative aspect-[3/4] w-full overflow-hidden bg-stone-950 ${className}`}>
      <svg
        viewBox="0 0 300 400"
        role="img"
        aria-label={`Archival museum illustration plate of ${entry.name}`}
        className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#09090b" />
            <stop offset="45%" stopColor={deepBg} />
            <stop offset="100%" stopColor="#070709" />
          </linearGradient>
          <radialGradient id={spotId} cx="50%" cy="18%" r="72%">
            <stop offset="0%" stopColor={glowHex} stopOpacity="0.34" />
            <stop offset="45%" stopColor={midBg} stopOpacity="0.16" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={auraId} cx="50%" cy="46%" r="36%">
            <stop offset="0%" stopColor={glowHex} stopOpacity="0.52" />
            <stop offset="55%" stopColor={primaryHex} stopOpacity="0.18" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={vigId} cx="50%" cy="50%" r="68%">
            <stop offset="58%" stopColor="#000000" stopOpacity="0" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.82" />
          </radialGradient>
        </defs>

        {/* Base chiaroscuro oil canvas */}
        <rect width="300" height="400" fill={`url(#${gradId})`} />
        <rect width="300" height="400" fill={`url(#${spotId})`} />

        {/* Architectural mode motif */}
        {motif === 'cathedral' && (
          <g fill="none" stroke={glowHex} strokeOpacity="0.18" strokeWidth="1.4">
            <path d="M55 400 V165 Q150 40 245 165 V400" />
            <path d="M84 400 V185 Q150 86 216 185 V400" strokeOpacity="0.14" />
            <circle cx="150" cy="112" r="36" strokeOpacity="0.22" />
            <circle cx="150" cy="112" r="22" strokeOpacity="0.14" />
            <line x1="150" y1="76" x2="150" y2="148" />
            <line x1="114" y1="112" x2="186" y2="112" />
            <line x1="125" y1="87" x2="175" y2="137" />
            <line x1="175" y1="87" x2="125" y2="137" />
          </g>
        )}

        {motif === 'shrine' && (
          <g>
            <circle cx="150" cy="120" r="66" fill={glowHex} fillOpacity="0.14" />
            <rect x="42" y="102" width="216" height="12" rx="2" fill="#0c0a09" fillOpacity="0.85" stroke={glowHex} strokeOpacity="0.22" />
            <rect x="64" y="128" width="172" height="8" rx="1" fill="#0c0a09" fillOpacity="0.85" />
            <rect x="78" y="114" width="12" height="286" fill="#0c0a09" fillOpacity="0.72" />
            <rect x="210" y="114" width="12" height="286" fill="#0c0a09" fillOpacity="0.72" />
          </g>
        )}

        {motif === 'cyber' && (
          <g>
            <rect x="16" y="118" width="38" height="282" fill="#09090b" fillOpacity="0.8" />
            <rect x="62" y="76" width="44" height="324" fill="#0c0a0f" fillOpacity="0.7" />
            <rect x="196" y="64" width="46" height="336" fill="#0c0a0f" fillOpacity="0.72" />
            <rect x="248" y="132" width="40" height="268" fill="#09090b" fillOpacity="0.82" />
            {[0, 1, 2, 3, 4].map((i) => (
              <line
                key={i}
                x1={0}
                y1={240 + i * 32}
                x2={300}
                y2={240 + i * 32}
                stroke={glowHex}
                strokeOpacity={0.14}
                strokeWidth="1"
              />
            ))}
          </g>
        )}

        {motif === 'grid' && (
          <g stroke={glowHex} strokeOpacity="0.16" strokeWidth="1">
            {[40, 80, 120, 160, 200, 240, 280].map((x) => (
              <line key={x} x1={x} y1={0} x2={x} y2={400} strokeDasharray="6 10" />
            ))}
            {[60, 120, 180, 240, 300, 360].map((y) => (
              <line key={y} x1={0} y1={y} x2={300} y2={y} strokeOpacity="0.09" />
            ))}
          </g>
        )}

        {motif === 'mountain' && (
          <g>
            <polygon points="-10,330 85,120 175,330" fill="#18181b" fillOpacity="0.78" />
            <polygon points="85,120 62,175 85,164 106,178" fill="#e7e5e4" fillOpacity="0.35" />
            <polygon points="115,340 218,108 320,340" fill="#141418" fillOpacity="0.85" />
            <polygon points="218,108 190,170 218,158 244,174" fill="#e7e5e4" fillOpacity="0.3" />
          </g>
        )}

        {motif === 'volcano' && (
          <g>
            <polygon points="0,400 90,180 150,240 220,165 300,400" fill="#0d0808" fillOpacity="0.78" />
            <path d="M120 400 Q150 280 180 400" fill={glowHex} fillOpacity="0.22" />
            <path d="M22 390 Q95 290 135 400" fill="none" stroke={glowHex} strokeOpacity="0.28" strokeWidth="2" />
          </g>
        )}

        {motif === 'ocean' && (
          <g>
            <circle cx="150" cy="145" r="74" fill={glowHex} fillOpacity="0.16" />
            <path d="M0 285 Q75 268 150 285 T300 285 V400 H0 Z" fill="#090c14" fillOpacity="0.82" />
            <path d="M0 315 Q75 298 150 315 T300 315" fill="none" stroke={glowHex} strokeOpacity="0.26" strokeWidth="1.5" />
            <path d="M0 345 Q75 330 150 345 T300 345" fill="none" stroke={glowHex} strokeOpacity="0.16" strokeWidth="1" />
          </g>
        )}

        {(motif === 'sunburst' || motif === 'citadel' || motif === 'aurora') && (
          <g stroke={glowHex} strokeOpacity="0.14" strokeWidth="1.5">
            {[...Array(12)].map((_, i) => {
              const ang = (i * Math.PI * 2) / 12;
              return (
                <line
                  key={i}
                  x1="150"
                  y1="148"
                  x2={150 + Math.cos(ang) * 210}
                  y2={148 + Math.sin(ang) * 210}
                />
              );
            })}
            <circle cx="150" cy="148" r="76" fill="none" strokeOpacity="0.24" />
            <circle cx="150" cy="148" r="56" fill="none" strokeOpacity="0.16" strokeDasharray="4 6" />
          </g>
        )}

        {/* Backlight aura */}
        <ellipse cx="150" cy="176" rx="115" ry="125" fill={`url(#${auraId})`} />

        {/* Silhouette wings / halo behind torso */}
        {silhouette === 'winged' && (
          <g fill="#0c0a0d" stroke={glowHex} strokeOpacity="0.45" strokeWidth="1.4">
            <path d="M150 190 C90 120 34 118 22 178 C54 176 74 198 62 246 C94 228 118 228 142 252 Z" />
            <path d="M150 190 C210 120 266 118 278 178 C246 176 226 198 238 246 C206 228 182 228 158 252 Z" />
          </g>
        )}

        {silhouette === 'halo' && (
          <g fill="none" stroke={glowHex} strokeOpacity="0.65">
            <circle cx="150" cy="132" r="54" strokeWidth="2.5" />
            <circle cx="150" cy="132" r="64" strokeWidth="1" strokeDasharray="5 7" strokeOpacity="0.45" />
          </g>
        )}

        {/* Heroic figure bust & draped mantle */}
        <g>
          {/* Broad cloak / shoulders */}
          <path
            d={
              silhouette === 'juggernaut'
                ? 'M42 400 L56 218 L108 182 L150 196 L192 182 L244 218 L258 400 Z'
                : 'M46 400 Q62 254 102 204 L150 220 L198 204 Q238 254 254 400 Z'
            }
            fill="#0b0b0f"
            stroke={glowHex}
            strokeOpacity="0.42"
            strokeWidth="1.6"
          />
          {/* Inner mantle folds */}
          <path
            d="M84 400 L114 214 L150 246 L186 214 L216 400 Z"
            fill={darkRim}
            fillOpacity="0.58"
          />
          {/* Shoulder pauldrons */}
          <path
            d="M66 244 Q88 192 126 206 L112 246 Z"
            fill="#141418"
            stroke={glowHex}
            strokeOpacity="0.55"
            strokeWidth="1.3"
          />
          <path
            d="M234 244 Q212 192 174 206 L188 246 Z"
            fill="#141418"
            stroke={glowHex}
            strokeOpacity="0.55"
            strokeWidth="1.3"
          />

          {/* Chest emblem / relic diamond */}
          <polygon
            points="150,240 166,264 150,290 134,264"
            fill={glowHex}
            fillOpacity="0.22"
            stroke={glowHex}
            strokeOpacity="0.72"
            strokeWidth="1.4"
          />
          <polygon points="150,250 158,264 150,278 142,264" fill={glowHex} fillOpacity="0.65" />

          {/* Head / helm / hood */}
          <ellipse cx="150" cy="146" rx={silhouette === 'juggernaut' ? 36 : 29} ry="34" fill="#0b0a0f" stroke={glowHex} strokeOpacity="0.52" strokeWidth="1.6" />

          {silhouette === 'hooded' && (
            <path
              d="M104 198 L120 112 Q150 76 180 112 L196 198 L174 176 Q150 186 126 176 Z"
              fill="#0d0c10"
              stroke={glowHex}
              strokeOpacity="0.45"
              strokeWidth="1.5"
            />
          )}

          {silhouette === 'crowned' && (
            <path
              d="M118 124 L112 88 L134 106 L150 72 L166 106 L188 88 L182 124 Z"
              fill="#171412"
              stroke={glowHex}
              strokeOpacity="0.88"
              strokeWidth="1.6"
            />
          )}

          {silhouette === 'horned' && (
            <g fill="#161314" stroke={glowHex} strokeOpacity="0.78" strokeWidth="1.6">
              <path d="M126 124 Q94 94 96 54 Q112 86 138 112 Z" />
              <path d="M174 124 Q206 94 204 54 Q188 86 162 112 Z" />
            </g>
          )}

          {silhouette === 'knight' && (
            <g>
              <path
                d="M122 146 V108 Q150 86 178 108 V146 L150 176 Z"
                fill="#141418"
                stroke={glowHex}
                strokeOpacity="0.65"
                strokeWidth="1.4"
              />
              <line x1="150" y1="92" x2="150" y2="174" stroke={glowHex} strokeOpacity="0.35" strokeWidth="1.2" />
            </g>
          )}

          {silhouette === 'monarch' && (
            <path
              d="M104 172 Q150 112 196 172 L182 184 Q150 144 118 184 Z"
              fill="#161318"
              stroke={glowHex}
              strokeOpacity="0.48"
              strokeWidth="1.2"
            />
          )}

          {/* Piercing chiaroscuro eyes */}
          <ellipse cx={150 - eyeSpacing} cy={eyeY} rx="5.2" ry="2.2" fill={eyeColor} />
          <ellipse cx={150 + eyeSpacing} cy={eyeY} rx="5.2" ry="2.2" fill={eyeColor} />
          <circle cx={150 - eyeSpacing} cy={eyeY} r="1.4" fill="#ffffff" />
          <circle cx={150 + eyeSpacing} cy={eyeY} r="1.4" fill="#ffffff" />

          {/* Diagonal heroic blade / staff glint */}
          <line
            x1="232"
            y1="96"
            x2="94"
            y2="380"
            stroke={glowHex}
            strokeOpacity="0.36"
            strokeWidth={silhouette === 'knight' ? 4 : 2.2}
            strokeLinecap="round"
          />
          <line
            x1="232"
            y1="96"
            x2="94"
            y2="380"
            stroke="#ffffff"
            strokeOpacity="0.22"
            strokeWidth="0.9"
            strokeLinecap="round"
          />
        </g>

        {/* Atmospheric embers / dust motes */}
        <g>
          {particles.map((p, idx) => (
            <circle key={idx} cx={p.cx} cy={p.cy} r={p.r} fill={glowHex} fillOpacity={p.o} />
          ))}
        </g>

        {/* Museum spotlight cone & dark vignette */}
        <polygon points="90,0 210,0 290,400 10,400" fill="#fef3c7" fillOpacity="0.035" />
        <rect width="300" height="400" fill={`url(#${vigId})`} />

        {/* Subtle inner archival plate pinstripe */}
        <rect x="8" y="8" width="284" height="384" fill="none" stroke={glowHex} strokeOpacity="0.22" strokeWidth="1" />
      </svg>
    </div>
  );
}
