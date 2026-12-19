import { useEffect, useRef } from 'react';
import type { AudioEngine } from '../game/audio';
import {
  MMTM_DYNAMIC_INTERVAL_MS,
  MMTM_DYNAMIC_PRESETS,
  adjustColor,
  applyGrade,
  hexToRgb,
  hsvToRgb,
  rgbToCss,
  rgbToHsv,
  spiralPaletteColor,
  vuRatingColor,
  type MmtmMode,
  type MmtmSettings,
  type MmtmSpiralPalette,
  type RGB,
} from '../game/mmtm';

interface RainDrop {
  xFrac: number;
  yFrac: number;
  speed: number;
  length: number;
  hue: number;
  rating: number;
}

interface BgParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  hue: number;
}

function createRainDrops(count: number): RainDrop[] {
  return Array.from({ length: count }, () => ({
    xFrac: 0.03 + Math.random() * 0.94,
    yFrac: -0.3 + Math.random() * 1.3,
    speed: 0.012 + Math.random() * 0.018,
    length: 0.16 + Math.random() * 0.22,
    hue: Math.random(),
    rating: 0.15 + Math.random() * 0.85,
  }));
}

function createParticles(count: number): BgParticle[] {
  return Array.from({ length: count }, () => ({
    x: 0.02 + Math.random() * 0.96,
    y: 0.02 + Math.random() * 0.96,
    vx: (Math.random() - 0.5) * 0.005,
    vy: -0.002 - Math.random() * 0.006,
    size: 0.008 + Math.random() * 0.02,
    phase: Math.random() * Math.PI * 2,
    hue: Math.random(),
  }));
}

function spiralBgColor(palette: MmtmSpiralPalette, theaterRgb: RGB, useTheaterBg: boolean): RGB {
  if (palette === 'Classic B&W') return { r: 12, g: 12, b: 14 };
  if (palette === 'Pastels') return { r: 42, g: 34, b: 52 };
  if (palette === 'Watercolor') {
    return useTheaterBg ? adjustColor(theaterRgb, 0.35) : { r: 235, g: 230, b: 222 };
  }
  if (useTheaterBg) return adjustColor(theaterRgb, 0.24);
  return { r: 8, g: 10, b: 18 };
}

function drawSpiral(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  style: string,
  palette: MmtmSpiralPalette,
  lvl: number,
  phase: number,
  theaterRgb: RGB,
  useTheaterBg: boolean,
): void {
  const cx = w * 0.5;
  const cy = h * 0.5;
  const maxR = Math.hypot(cx, cy) * 1.12;
  if (useTheaterBg) {
    const bg = spiralBgColor(palette, theaterRgb, true);
    ctx.fillStyle = rgbToCss(bg, 0.34);
    ctx.fillRect(0, 0, w, h);
  }

  const clampedLvl = Math.max(0, Math.min(1, lvl));
  const bright = 0.58 + 0.52 * clampedLvl;
  const hueShift = (phase * 0.06) % 1;
  const isWatercolor = palette === 'Watercolor';

  if (style === 'Hypnotic Pinwheel Spiral') {
    const arms = 12;
    const twist = 3.15 + 0.35 * Math.sin(phase * 0.45) + 0.45 * clampedLvl;
    const spin = phase * (0.95 + clampedLvl * 1.1);
    const bandHalf = (Math.PI / arms) * (isWatercolor ? 1.25 : 1.02);
    const steps = 22;
    for (let i = 0; i < arms * 2; i++) {
      const baseAngle = spin + i * (Math.PI / arms);
      let col: RGB;
      if (palette === 'Classic B&W') {
        col = i % 2 === 0 ? { r: 246, g: 246, b: 248 } : { r: 12, g: 12, b: 14 };
      } else {
        col = spiralPaletteColor(i / (arms * 2), palette, theaterRgb, hueShift, bright, isWatercolor ? 0.72 : 1);
      }
      ctx.fillStyle = rgbToCss(col);
      ctx.beginPath();
      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const r = 2 + (maxR - 2) * Math.pow(u, 1.75);
        const tw = twist * Math.log(1 + r * 0.045);
        const a = baseAngle + tw - bandHalf;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      for (let s = steps; s >= 0; s--) {
        const u = s / steps;
        const r = 2 + (maxR - 2) * Math.pow(u, 1.75);
        const tw = twist * Math.log(1 + r * 0.045);
        const a = baseAngle + tw + bandHalf;
        ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
    }
    const eyeR = Math.max(4, Math.min(w, h) * (0.012 + 0.008 * clampedLvl));
    const eyeCol =
      palette === 'Classic B&W'
        ? { r: 255, g: 255, b: 255 }
        : spiralPaletteColor(0, palette, theaterRgb, hueShift, 1.15, 1);
    ctx.fillStyle = rgbToCss(eyeCol);
    ctx.beginPath();
    ctx.arc(cx, cy, eyeR, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (style === 'Double Helix Spiral') {
    const layers = [1, -1];
    for (let layerIdx = 0; layerIdx < layers.length; layerIdx++) {
      const dir = layers[layerIdx];
      const arms = 8;
      const twist = dir * (2.6 + 0.55 * clampedLvl);
      const spin = dir * phase * (0.85 + clampedLvl * 0.9) + layerIdx * 0.35;
      const bandHalf = (Math.PI / arms) * (layerIdx === 1 ? 0.42 : 0.56);
      const alpha = layerIdx === 1 ? 0.68 : isWatercolor ? 0.78 : 0.92;
      const steps = 18;
      for (let i = 0; i < arms; i++) {
        const baseAngle = spin + i * ((Math.PI * 2) / arms);
        const col =
          palette === 'Classic B&W'
            ? layerIdx === 0
              ? { r: 245, g: 245, b: 248, a: 0.86 }
              : { r: 20, g: 20, b: 24, a: 0.82 }
            : spiralPaletteColor(i / arms + layerIdx * 0.5, palette, theaterRgb, hueShift, bright, alpha);
        ctx.fillStyle = rgbToCss(col);
        ctx.beginPath();
        for (let s = 0; s <= steps; s++) {
          const u = s / steps;
          const r = 4 + (maxR - 4) * Math.pow(u, 1.75);
          const tw = twist * Math.log(1 + r * 0.045);
          const a = baseAngle + tw - bandHalf;
          const px = cx + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        for (let s = steps; s >= 0; s--) {
          const u = s / steps;
          const r = 4 + (maxR - 4) * Math.pow(u, 1.75);
          const tw = twist * Math.log(1 + r * 0.045);
          const a = baseAngle + tw + bandHalf;
          ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
      }
    }
    return;
  }

  if (style === 'Logarithmic Ribbon Spiral') {
    const arms = 10;
    const twist = 3.8 + 0.65 * Math.sin(phase * 0.35);
    const spin = phase * (0.7 + clampedLvl * 1.0);
    const penW = Math.max(8, Math.min(w, h) * (0.018 + 0.024 * clampedLvl));
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < arms; i++) {
      const ang = spin + i * ((Math.PI * 2) / arms);
      const baseCol =
        palette === 'Classic B&W'
          ? i % 2 === 0
            ? { r: 244, g: 244, b: 246, a: 0.9 }
            : { r: 90, g: 92, b: 102, a: 0.9 }
          : spiralPaletteColor(i / arms, palette, theaterRgb, hueShift, bright, isWatercolor ? 0.68 : 0.88);
      for (const [mul, al] of [
        [2.0, 0.3],
        [0.9, baseCol.a ?? 0.9],
      ] as const) {
        ctx.strokeStyle = rgbToCss(baseCol, al);
        ctx.lineWidth = penW * mul;
        ctx.beginPath();
        for (let s = 0; s < 26; s++) {
          const u = s / 25;
          const r = 4 + maxR * Math.pow(u, 1.6);
          const a = ang + twist * Math.log(1 + r * 0.04);
          const px = cx + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    }
    return;
  }

  if (style === 'Concentric Twist Tunnel') {
    const rings = 14;
    const segs = 10;
    ctx.lineCap = 'butt';
    for (let rIdx = rings; rIdx >= 1; rIdx--) {
      const frac = ((rIdx / rings) + phase * (0.22 + 0.25 * clampedLvl)) % 1;
      const rad = Math.max(6, Math.pow(frac, 1.85) * maxR);
      const thickness = Math.max(4, rad * (0.14 + 0.08 * clampedLvl));
      const rotRad = ((frac * 240 + phase * 42) * Math.PI) / 180;
      const span = ((Math.PI * 2) / segs) * 0.86;
      ctx.lineWidth = thickness;
      for (let s = 0; s < segs; s++) {
        const col =
          palette === 'Classic B&W'
            ? (s + rIdx) % 2 === 0
              ? { r: 245, g: 245, b: 248 }
              : { r: 14, g: 14, b: 16 }
            : spiralPaletteColor(
                s / segs + frac * 0.45,
                palette,
                theaterRgb,
                hueShift,
                bright * (0.45 + 0.65 * frac),
                (0.25 + 0.75 * frac) * (isWatercolor ? 0.72 : 0.96),
              );
        ctx.strokeStyle = rgbToCss(col);
        const start = rotRad + s * ((Math.PI * 2) / segs);
        ctx.beginPath();
        ctx.arc(cx, cy, rad, start, start + span);
        ctx.stroke();
      }
    }
    return;
  }

  // Square Vortex Spiral
  const layers = 24;
  for (let i = layers; i >= 1; i--) {
    const u = ((i / layers) + phase * (0.12 + 0.16 * clampedLvl)) % 1;
    const halfSz = Math.max(6, Math.pow(u, 1.65) * maxR * 0.92);
    const rot = phase * 0.65 + (1 - u) * (2.6 + clampedLvl * 0.9);
    ctx.beginPath();
    for (let k = 0; k < 4; k++) {
      const a = rot + k * (Math.PI * 0.5);
      const px = cx + Math.cos(a) * halfSz;
      const py = cy + Math.sin(a) * halfSz;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    if (palette === 'Classic B&W') {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(246,246,248,1)' : 'rgba(14,14,16,1)';
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1.5;
      ctx.fill();
      ctx.stroke();
    } else {
      const col = spiralPaletteColor(
        u,
        palette,
        theaterRgb,
        hueShift,
        bright * (0.4 + 0.7 * u),
        isWatercolor ? 0.6 : 0.92,
      );
      ctx.fillStyle = rgbToCss(col, isWatercolor ? 0.18 : 0.42);
      ctx.strokeStyle = rgbToCss(col);
      ctx.lineWidth = Math.max(2.5, halfSz * 0.045);
      ctx.fill();
      ctx.stroke();
    }
  }
}

function drawFractalBranch(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  angle: number,
  depth: number,
  hue: number,
  lvl: number,
  spread: number,
  bright: number,
  sat: number,
  warm: boolean,
): void {
  if (depth <= 0 || len < 8) return;
  const nx = x + Math.cos(angle) * len;
  const ny = y + Math.sin(angle) * len;
  const col = applyGrade(
    hsvToRgb(hue + depth * 0.08, 0.92, Math.min(1, 0.35 + 0.65 * lvl), 0.35 + 0.53 * lvl),
    bright,
    sat,
    warm,
  );
  ctx.strokeStyle = rgbToCss(col);
  ctx.lineWidth = Math.max(1.2, depth * 1.4);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(nx, ny);
  ctx.stroke();
  drawFractalBranch(ctx, nx, ny, len * 0.68, angle - spread, depth - 1, hue + 0.04, lvl, spread, bright, sat, warm);
  drawFractalBranch(ctx, nx, ny, len * 0.68, angle + spread, depth - 1, hue - 0.04, lvl, spread, bright, sat, warm);
}

function drawSierpinski(
  ctx: CanvasRenderingContext2D,
  p1: [number, number],
  p2: [number, number],
  p3: [number, number],
  depth: number,
  hue: number,
  lvl: number,
  bright: number,
  sat: number,
  warm: boolean,
): void {
  if (depth <= 0) {
    const fill = applyGrade(
      hsvToRgb(hue, 0.92, Math.min(1, 0.25 + 0.75 * lvl), 0.16 + 0.55 * lvl),
      bright,
      sat,
      warm,
    );
    const stroke = applyGrade(
      hsvToRgb(hue + 0.1, 0.95, 1, 0.35 + 0.58 * lvl),
      bright,
      sat,
      warm,
    );
    ctx.fillStyle = rgbToCss(fill);
    ctx.strokeStyle = rgbToCss(stroke);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(p1[0], p1[1]);
    ctx.lineTo(p2[0], p2[1]);
    ctx.lineTo(p3[0], p3[1]);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    return;
  }
  const m12: [number, number] = [(p1[0] + p2[0]) * 0.5, (p1[1] + p2[1]) * 0.5];
  const m23: [number, number] = [(p2[0] + p3[0]) * 0.5, (p2[1] + p3[1]) * 0.5];
  const m31: [number, number] = [(p3[0] + p1[0]) * 0.5, (p3[1] + p1[1]) * 0.5];
  drawSierpinski(ctx, p1, m12, m31, depth - 1, hue, lvl, bright, sat, warm);
  drawSierpinski(ctx, m12, p2, m23, depth - 1, hue + 0.11, lvl, bright, sat, warm);
  drawSierpinski(ctx, m31, m23, p3, depth - 1, hue + 0.22, lvl, bright, sat, warm);
}

export function MmtmBackground({
  settings,
  audio,
  stageAccentHex,
  stageBgHex,
  onCanvasReady,
  onEffectiveModeChange,
}: {
  settings: MmtmSettings;
  audio: AudioEngine | null;
  stageAccentHex: string;
  stageBgHex: string;
  onCanvasReady?: (canvas: HTMLCanvasElement | null) => void;
  onEffectiveModeChange?: (mode: MmtmMode) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const settingsRef = useRef(settings);
  const stageAccentRef = useRef(stageAccentHex);
  const stageBgRef = useRef(stageBgHex);
  const audioRef = useRef(audio);
  const onCanvasReadyRef = useRef(onCanvasReady);
  const onEffectiveModeChangeRef = useRef(onEffectiveModeChange);
  const dynamicIdxRef = useRef<number>(0);
  const dynamicLastSwitchRef = useRef<number>(performance.now());
  const prevDynamicRef = useRef<boolean>(settings.dynamicMode);

  settingsRef.current = settings;
  stageAccentRef.current = stageAccentHex;
  stageBgRef.current = stageBgHex;
  audioRef.current = audio;
  onCanvasReadyRef.current = onCanvasReady;
  onEffectiveModeChangeRef.current = onEffectiveModeChange;

  useEffect(() => {
    if (settings.dynamicMode && !prevDynamicRef.current) {
      dynamicIdxRef.current = Math.floor(Math.random() * MMTM_DYNAMIC_PRESETS.length);
      dynamicLastSwitchRef.current = performance.now();
      const preset = MMTM_DYNAMIC_PRESETS[dynamicIdxRef.current];
      onEffectiveModeChangeRef.current?.(preset.patch.mode ?? settings.mode);
    } else if (!settings.dynamicMode && prevDynamicRef.current) {
      onEffectiveModeChangeRef.current?.(settings.mode);
    }
    prevDynamicRef.current = settings.dynamicMode;
  }, [settings.dynamicMode, settings.mode]);

  useEffect(() => {
    if (!settings.enabled) {
      onCanvasReadyRef.current?.(null);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rainDrops = createRainDrops(28);
    const particles = createParticles(44);
    let smoothLeft = 0.2;
    let smoothRight = 0.2;
    let peakL = 0.2;
    let peakR = 0.2;
    let peakHoldL = 0;
    let peakHoldR = 0;
    let beatFlash = 0;
    let prevBass = 0;
    let hue = 0.55;
    let secondaryHue = 0.78;
    let timePhase = 0;
    let lastTs = performance.now();
    let rafId = 0;

    let theaterColorRgb: RGB = hexToRgb(settingsRef.current.theaterColor);

    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      canvas.width = Math.max(360, Math.min(1280, Math.floor(w * dpr * 0.72)));
      canvas.height = Math.max(200, Math.min(720, Math.floor(h * dpr * 0.72)));
    };

    resize();
    onCanvasReadyRef.current?.(canvas);
    window.addEventListener('resize', resize);

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const baseSettings = settingsRef.current;
      if (!baseSettings.enabled) return;

      let s = baseSettings;
      if (baseSettings.dynamicMode) {
        if (now - dynamicLastSwitchRef.current >= MMTM_DYNAMIC_INTERVAL_MS) {
          dynamicLastSwitchRef.current = now;
          const nextIdx =
            (dynamicIdxRef.current + 1 + Math.floor(Math.random() * (MMTM_DYNAMIC_PRESETS.length - 1))) %
            MMTM_DYNAMIC_PRESETS.length;
          dynamicIdxRef.current = nextIdx;
          const nextMode = MMTM_DYNAMIC_PRESETS[nextIdx].patch.mode ?? baseSettings.mode;
          onEffectiveModeChangeRef.current?.(nextMode);
        }
        const activePreset = MMTM_DYNAMIC_PRESETS[dynamicIdxRef.current];
        s = { ...baseSettings, ...activePreset.patch };
      }

      if (canvas.width < 320 || canvas.height < 180) {
        resize();
      }

      const w = canvas.width;
      const h = canvas.height;
      const cx = w * 0.5;
      const cy = h * 0.5;

      // Active Theater / Stage-Synced Color
      const targetHex = s.followStageColor ? stageAccentRef.current : s.theaterColor;
      const targetRgb = hexToRgb(targetHex);
      const smoothRate = 1 - Math.min(0.95, Math.max(0.05, s.smoothing));
      const cMix = Math.min(1, dt * (2 + smoothRate * 14));
      theaterColorRgb = {
        r: theaterColorRgb.r + (targetRgb.r - theaterColorRgb.r) * cMix,
        g: theaterColorRgb.g + (targetRgb.g - theaterColorRgb.g) * cMix,
        b: theaterColorRgb.b + (targetRgb.b - theaterColorRgb.b) * cMix,
      };
      const gradedTheater = applyGrade(theaterColorRgb, s.brightness, s.saturation, s.nightWarmFilter);
      const stageBaseRgb = applyGrade(
        hexToRgb(s.followStageColor ? stageBgRef.current : '#0b0d12'),
        Math.max(0.5, s.brightness),
        s.saturation,
        s.nightWarmFilter,
      );

      // Audio telemetry
      const tel = audioRef.current?.getAudioTelemetry(now) ?? {
        left: 0.25 + 0.15 * Math.sin(now * 0.003),
        right: 0.25 + 0.15 * Math.cos(now * 0.0035),
        bass: 0.28,
        mid: 0.22,
        treble: 0.18,
        pulse: 0,
        isLiveAudio: false,
      };

      const sens = s.musicSensitivity;
      let rawL = tel.left * sens;
      let rawR = tel.right * sens;
      if (rawL < s.vuNoiseGate) rawL = 0;
      if (rawR < s.vuNoiseGate) rawR = 0;
      rawL = Math.max(0, Math.min(1, rawL));
      rawR = Math.max(0, Math.min(1, rawR));

      const decayRate = Math.max(0.05, s.vuDecay);
      if (rawL >= smoothLeft) {
        smoothLeft += (rawL - smoothLeft) * Math.min(1, dt * 28);
      } else {
        smoothLeft = Math.max(rawL, smoothLeft - dt * (0.45 + (1 - decayRate) * 2.2));
      }
      if (rawR >= smoothRight) {
        smoothRight += (rawR - smoothRight) * Math.min(1, dt * 28);
      } else {
        smoothRight = Math.max(rawR, smoothRight - dt * (0.45 + (1 - decayRate) * 2.2));
      }

      if (smoothLeft >= peakL) {
        peakL = smoothLeft;
        peakHoldL = s.vuPeakHoldMs / 1000;
      } else if (peakHoldL > 0) {
        peakHoldL -= dt;
      } else {
        peakL = Math.max(smoothLeft, peakL - dt * 0.9);
      }

      if (smoothRight >= peakR) {
        peakR = smoothRight;
        peakHoldR = s.vuPeakHoldMs / 1000;
      } else if (peakHoldR > 0) {
        peakHoldR -= dt;
      } else {
        peakR = Math.max(smoothRight, peakR - dt * 0.9);
      }

      const bassHit = tel.bass * sens;
      if (bassHit - prevBass > 0.18 || tel.pulse > 0.72) {
        beatFlash = 1;
        hue = (hue + 0.07) % 1;
      }
      prevBass = bassHit;
      beatFlash = Math.max(0, beatFlash - dt * 3.8);

      const lvl = Math.max(smoothLeft, smoothRight);
      timePhase += dt * (0.9 + lvl * 1.4) * s.spiralSpeed;
      hue = (hue + dt * 0.035) % 1;
      secondaryHue = (hue + 0.24) % 1;

      // Update particles & rain drops
      for (const drop of rainDrops) {
        drop.yFrac += drop.speed * (0.65 + lvl * 1.9) * (dt * 60);
        if (drop.yFrac - drop.length > 1.08) {
          drop.xFrac = 0.03 + Math.random() * 0.94;
          drop.yFrac = -0.05 - Math.random() * 0.3;
          drop.speed = 0.012 + Math.random() * 0.018;
          drop.hue = Math.random();
        }
      }
      for (const p of particles) {
        p.x += p.vx * (dt * 60) * (0.8 + lvl);
        p.y += p.vy * (dt * 60) * (0.7 + lvl * 1.5);
        if (p.y < -0.1 || p.x < -0.1 || p.x > 1.1) {
          p.x = 0.02 + Math.random() * 0.96;
          p.y = 0.98 + Math.random() * 0.14;
        }
      }

      ctx.clearRect(0, 0, w, h);

      if (s.mode === 'theater') {
        const edgeColor = adjustColor(gradedTheater, 1.32);
        const midColor = adjustColor(gradedTheater, 0.72);
        const deepTint = adjustColor(stageBaseRgb, 0.85);

        if (s.theaterStyle === 'Solid Diffused') {
          ctx.fillStyle = rgbToCss(adjustColor(gradedTheater, 0.9), 0.52 + tel.pulse * 0.16);
          ctx.fillRect(0, 0, w, h);
        } else {
          let sx = 0;
          let sy = 0;
          let ex = w;
          let ey = h;
          if (s.mirrorOutward && s.orientation !== 'Normal') {
            if (s.orientation === 'Left of Main') { sx = w; sy = h * 0.5; ex = 0; ey = h * 0.5; }
            else if (s.orientation === 'Right of Main') { sx = 0; sy = h * 0.5; ex = w; ey = h * 0.5; }
            else if (s.orientation === 'Top') { sx = w * 0.5; sy = h; ex = w * 0.5; ey = 0; }
            else { sx = w * 0.5; sy = 0; ex = w * 0.5; ey = h; }
          }

          if (s.theaterStyle === 'Ambient Edge Wash') {
            const grad = ctx.createLinearGradient(sx, sy, ex, ey);
            grad.addColorStop(0, rgbToCss(edgeColor, 0.78));
            grad.addColorStop(0.5, rgbToCss(midColor, 0.48));
            grad.addColorStop(1, rgbToCss(deepTint, 0.16));
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);
          } else {
            const rCx = s.mirrorOutward && s.orientation !== 'Normal' ? sx : cx;
            const rCy = s.mirrorOutward && s.orientation !== 'Normal' ? sy : cy;
            const pulseR = Math.max(w, h) * (0.72 + lvl * 0.18);
            const rad = ctx.createRadialGradient(rCx, rCy, 12, rCx, rCy, pulseR);
            rad.addColorStop(0, rgbToCss(edgeColor, 0.76 + tel.pulse * 0.2));
            rad.addColorStop(0.52, rgbToCss(midColor, 0.45));
            rad.addColorStop(1, rgbToCss(deepTint, 0.12));
            ctx.fillStyle = rad;
            ctx.fillRect(0, 0, w, h);
          }
        }
      } else if (s.mode === 'music') {
        const pat = s.musicPattern;
        const spiralPatterns = [
          'Hypnotic Pinwheel Spiral',
          'Double Helix Spiral',
          'Logarithmic Ribbon Spiral',
          'Concentric Twist Tunnel',
          'Square Vortex Spiral',
        ];
        if (spiralPatterns.includes(pat)) {
          drawSpiral(
            ctx,
            w,
            h,
            pat,
            s.spiralPalette,
            lvl,
            timePhase,
            gradedTheater,
            s.musicTheaterBg,
          );
        } else if (pat === 'Solid Color Pulse') {
          const solidBase = applyGrade(hexToRgb(s.musicSolidColor), s.brightness, s.saturation, s.nightWarmFilter);
          const { h: sh, s: ss, v: sv } = rgbToHsv(solidBase);
          const col = hsvToRgb(sh, ss, Math.max(0.14, Math.min(1, sv * (0.28 + 0.72 * lvl))));
          const rad = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(w, h) * (0.5 + 0.4 * lvl));
          rad.addColorStop(0, rgbToCss(adjustColor(col, 1.3), 0.85));
          rad.addColorStop(0.6, rgbToCss(col, 0.55));
          rad.addColorStop(1, rgbToCss(adjustColor(col, 0.35), 0.14));
          ctx.fillStyle = rad;
          ctx.fillRect(0, 0, w, h);
        } else if (pat === 'Rainbow Wave') {
          const v = Math.max(0.18, Math.min(1, 0.28 + 0.72 * lvl)) * s.brightness;
          const grad = ctx.createLinearGradient(0, 0, w, h);
          grad.addColorStop(0, rgbToCss(applyGrade(hsvToRgb(hue, 0.95, v), 1, s.saturation, s.nightWarmFilter), 0.76));
          grad.addColorStop(0.5, rgbToCss(applyGrade(hsvToRgb(hue + 0.25, 0.95, v), 1, s.saturation, s.nightWarmFilter), 0.76));
          grad.addColorStop(1, rgbToCss(applyGrade(hsvToRgb(hue + 0.5, 0.95, v * 0.85), 1, s.saturation, s.nightWarmFilter), 0.76));
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, w, h);
        } else if (pat === 'Color Rain') {
          if (s.musicTheaterBg) {
            ctx.fillStyle = rgbToCss(adjustColor(gradedTheater, 0.38), 0.3);
            ctx.fillRect(0, 0, w, h);
          }
          const colW = Math.max(18, w * 0.055);
          for (const drop of rainDrops) {
            const x = drop.xFrac * w - colW * 0.5;
            const yHead = drop.yFrac * h;
            const yTail = (drop.yFrac - drop.length) * h;
            const g = ctx.createLinearGradient(x, yTail, x, yHead);
            const headCol = applyGrade(
              hsvToRgb(drop.hue, 0.95, Math.min(1, 0.4 + 0.6 * lvl)),
              s.brightness,
              s.saturation,
              s.nightWarmFilter,
            );
            g.addColorStop(0, rgbToCss(headCol, 0));
            g.addColorStop(0.75, rgbToCss(headCol, 0.92));
            g.addColorStop(1, rgbToCss(adjustColor(headCol, 1.35), 1));
            ctx.fillStyle = g;
            ctx.fillRect(x, yTail, colW, Math.max(10, yHead - yTail));
          }
        } else if (pat === 'Aurora Drift') {
          const v = Math.max(0.16, Math.min(1, 0.24 + 0.76 * lvl)) * s.brightness;
          if (s.musicTheaterBg) {
            ctx.fillStyle = rgbToCss(adjustColor(gradedTheater, 0.3), 0.24);
            ctx.fillRect(0, 0, w, h);
          }
          const grad = ctx.createLinearGradient(0, h, w, 0);
          grad.addColorStop(0, rgbToCss(applyGrade(hsvToRgb(hue, 0.88, v * 0.75), 1, s.saturation, s.nightWarmFilter), 0.65));
          grad.addColorStop(0.45, rgbToCss(applyGrade(hsvToRgb(secondaryHue, 0.92, v), 1, s.saturation, s.nightWarmFilter), 0.72));
          grad.addColorStop(1, rgbToCss(applyGrade(hsvToRgb(hue + 0.55, 0.85, v * 0.8), 1, s.saturation, s.nightWarmFilter), 0.65));
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, w, h);
        } else if (pat === 'Beat Strobe Burst') {
          const v = Math.max(0.12, Math.min(1, 0.16 + 0.84 * Math.max(lvl, beatFlash))) * s.brightness;
          ctx.fillStyle = rgbToCss(applyGrade(hsvToRgb(hue, 0.96, v), 1, s.saturation, s.nightWarmFilter), 0.45 + 0.45 * beatFlash);
          ctx.fillRect(0, 0, w, h);
        } else if (pat === 'Plasma / Liquid Lava') {
          if (s.musicTheaterBg) {
            ctx.fillStyle = rgbToCss(adjustColor(gradedTheater, 0.3), 0.28);
            ctx.fillRect(0, 0, w, h);
          }
          for (let i = 0; i < 4; i++) {
            const bx = cx + Math.sin(timePhase * (0.7 + i * 0.25) + i * 1.9) * w * 0.36;
            const by = cy + Math.cos(timePhase * (0.6 + i * 0.2) + i * 1.3) * h * 0.34;
            const radSz = Math.max(w, h) * (0.28 + 0.22 * lvl + 0.06 * Math.sin(timePhase + i));
            const col = applyGrade(
              hsvToRgb(hue + i * 0.19, 0.92, Math.min(1, 0.4 + 0.6 * lvl)),
              s.brightness,
              s.saturation,
              s.nightWarmFilter,
            );
            const g = ctx.createRadialGradient(bx, by, 4, bx, by, radSz);
            g.addColorStop(0, rgbToCss(col, 0.82));
            g.addColorStop(1, rgbToCss(col, 0));
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, w, h);
          }
        } else if (pat === 'Kaleidoscope / Geometric Pulse') {
          if (s.musicTheaterBg) {
            ctx.fillStyle = rgbToCss(adjustColor(gradedTheater, 0.25), 0.28);
            ctx.fillRect(0, 0, w, h);
          }
          const maxR = Math.min(w, h) * (0.48 + 0.22 * lvl);
          for (let ring = 4; ring >= 1; ring--) {
            const r = maxR * (ring / 4);
            const sides = 6 + (ring % 2) * 2;
            const rot = timePhase * (ring % 2 === 0 ? 0.4 : -0.3);
            const col = applyGrade(
              hsvToRgb(hue + ring * 0.16, 0.92, Math.min(1, 0.34 + 0.66 * lvl)),
              s.brightness,
              s.saturation,
              s.nightWarmFilter,
            );
            ctx.beginPath();
            for (let k = 0; k < sides; k++) {
              const px = cx + Math.cos(rot + (k * Math.PI * 2) / sides) * r;
              const py = cy + Math.sin(rot + (k * Math.PI * 2) / sides) * r;
              if (k === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.fillStyle = rgbToCss(col, 0.44);
            ctx.strokeStyle = rgbToCss(adjustColor(col, 1.35), 0.92);
            ctx.lineWidth = 2.5;
            ctx.fill();
            ctx.stroke();
          }
        } else if (pat === 'Nebula / Starfield') {
          if (s.musicTheaterBg) {
            ctx.fillStyle = rgbToCss(adjustColor(gradedTheater, 0.24), 0.28);
            ctx.fillRect(0, 0, w, h);
          }
          const neb = ctx.createRadialGradient(cx, cy, 8, cx, cy, Math.max(w, h) * 0.75);
          const nebCol = applyGrade(hsvToRgb(hue, 0.85, 0.3 + 0.55 * lvl), s.brightness, s.saturation, s.nightWarmFilter);
          neb.addColorStop(0, rgbToCss(nebCol, 0.65));
          neb.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = neb;
          ctx.fillRect(0, 0, w, h);
          for (const p of particles) {
            const px = cx + (p.x - 0.5) * w * (1 + lvl * 0.35);
            const py = cy + (p.y - 0.5) * h * (1 + lvl * 0.35);
            const sz = Math.max(2, p.size * Math.min(w, h) * (0.45 + 0.9 * lvl));
            const col = applyGrade(hsvToRgb(p.hue, 0.55, Math.min(1, 0.45 + 0.55 * lvl)), s.brightness, s.saturation, s.nightWarmFilter);
            ctx.fillStyle = rgbToCss(col, 0.9);
            ctx.beginPath();
            ctx.arc(px, py, sz * 0.5, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (pat === 'Ripple Waves') {
          if (s.musicTheaterBg) {
            ctx.fillStyle = rgbToCss(adjustColor(gradedTheater, 0.26), 0.28);
            ctx.fillRect(0, 0, w, h);
          }
          const ox = s.orientation === 'Left of Main' ? w : s.orientation === 'Right of Main' ? 0 : cx;
          const maxR = Math.max(w, h) * 1.1;
          for (let i = 0; i < 6; i++) {
            const frac = ((timePhase * 0.22) + i / 6) % 1;
            const r = frac * maxR;
            const alpha = (1 - frac) * (0.36 + 0.64 * lvl);
            const col = applyGrade(hsvToRgb(hue + frac * 0.25, 0.92, Math.min(1, 0.4 + 0.6 * lvl)), s.brightness, s.saturation, s.nightWarmFilter);
            ctx.strokeStyle = rgbToCss(col, alpha);
            ctx.lineWidth = Math.max(5, 24 * (0.35 + lvl));
            ctx.beginPath();
            ctx.arc(ox, cy, r, 0, Math.PI * 2);
            ctx.stroke();
          }
        } else if (pat === 'Fireflies') {
          if (s.musicTheaterBg) {
            ctx.fillStyle = rgbToCss(adjustColor(gradedTheater, 0.24), 0.25);
            ctx.fillRect(0, 0, w, h);
          }
          for (const p of particles) {
            const twinkle = 0.55 + 0.45 * Math.sin(timePhase * 2.5 + p.phase);
            const bright = Math.min(1, (0.28 + 0.72 * lvl) * twinkle);
            const r = Math.max(10, p.size * Math.min(w, h) * (1.2 + 1.4 * lvl));
            const px = p.x * w;
            const py = p.y * h;
            const g = ctx.createRadialGradient(px, py, 1, px, py, r);
            const c0 = applyGrade(hsvToRgb(0.14 + (p.hue % 0.12), 0.72, bright), s.brightness, s.saturation, s.nightWarmFilter);
            const c1 = applyGrade(hsvToRgb(0.16, 0.88, bright * 0.85), s.brightness, s.saturation, s.nightWarmFilter);
            g.addColorStop(0, rgbToCss(c0, 0.94));
            g.addColorStop(0.35, rgbToCss(c1, 0.52));
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(px, py, r, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (pat === 'Floating Embers') {
          if (s.musicTheaterBg) {
            ctx.fillStyle = rgbToCss(adjustColor(gradedTheater, 0.24), 0.25);
            ctx.fillRect(0, 0, w, h);
          }
          for (const p of particles) {
            const bright = Math.min(1, 0.3 + 0.7 * lvl);
            const r = Math.max(8, p.size * Math.min(w, h) * (1.0 + 1.3 * lvl));
            const px = p.x * w;
            const py = p.y * h;
            const eHue = 0.02 + (p.hue % 0.08);
            const g = ctx.createRadialGradient(px, py, 1, px, py, r);
            const c0 = applyGrade(hsvToRgb(eHue + 0.06, 0.45, 1), s.brightness, s.saturation, s.nightWarmFilter);
            const c1 = applyGrade(hsvToRgb(eHue, 0.96, bright), s.brightness, s.saturation, s.nightWarmFilter);
            g.addColorStop(0, rgbToCss(c0, 0.92 * bright));
            g.addColorStop(0.4, rgbToCss(c1, 0.62));
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(px, py, r, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (pat === 'Fractal Blossom') {
          if (s.musicTheaterBg) {
            ctx.fillStyle = rgbToCss(adjustColor(gradedTheater, 0.24), 0.25);
            ctx.fillRect(0, 0, w, h);
          }
          const spread = 0.35 + 0.38 * lvl + 0.08 * Math.sin(timePhase * 0.7);
          const baseLen = Math.min(w, h) * (0.14 + 0.12 * lvl);
          const petals = 6;
          for (let k = 0; k < petals; k++) {
            const ang = timePhase * 0.2 + k * ((Math.PI * 2) / petals);
            drawFractalBranch(ctx, cx, cy, baseLen, ang, 4, hue + k * 0.12, lvl, spread, s.brightness, s.saturation, s.nightWarmFilter);
          }
        } else if (pat === 'Sierpinski Echo') {
          if (s.musicTheaterBg) {
            ctx.fillStyle = rgbToCss(adjustColor(gradedTheater, 0.24), 0.25);
            ctx.fillRect(0, 0, w, h);
          }
          const sz = Math.min(w, h) * (0.42 + 0.22 * lvl);
          const rot = timePhase * 0.22;
          const pts: [number, number][] = [0, 1, 2].map((k) => [
            cx + Math.cos(rot - Math.PI * 0.5 + (k * Math.PI * 2) / 3) * sz,
            cy + Math.sin(rot - Math.PI * 0.5 + (k * Math.PI * 2) / 3) * sz,
          ]);
          drawSierpinski(ctx, pts[0], pts[1], pts[2], 3, hue, lvl, s.brightness, s.saturation, s.nightWarmFilter);
        } else if (pat === 'Spiral Vortex') {
          if (s.musicTheaterBg) {
            ctx.fillStyle = rgbToCss(adjustColor(gradedTheater, 0.24), 0.25);
            ctx.fillRect(0, 0, w, h);
          }
          const golden = 2.399963229728653;
          const maxR = Math.min(w, h) * 0.52;
          const count = 110;
          for (let i = 0; i < count; i++) {
            const t = i / count;
            const ang = i * golden + timePhase * (0.45 + lvl * 0.8);
            const r = Math.sqrt(t) * maxR * (0.72 + 0.35 * lvl);
            const px = cx + Math.cos(ang) * r;
            const py = cy + Math.sin(ang) * r;
            const sz = (4 + 18 * t) * (0.45 + 0.75 * lvl);
            const col = applyGrade(hsvToRgb(hue + t * 0.65, 0.92, Math.min(1, 0.35 + 0.65 * lvl)), s.brightness, s.saturation, s.nightWarmFilter);
            ctx.fillStyle = rgbToCss(col, 0.82);
            ctx.beginPath();
            ctx.arc(px, py, sz * 0.5, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          // Random Bright Pulse
          const v = Math.max(0.14, Math.min(1, 0.22 + 0.78 * lvl)) * s.brightness;
          const c1 = applyGrade(hsvToRgb(hue, 0.95, v), 1, s.saturation, s.nightWarmFilter);
          const c2 = applyGrade(hsvToRgb(secondaryHue, 0.9, v * 0.65), 1, s.saturation, s.nightWarmFilter);
          const rad = ctx.createRadialGradient(cx, cy, 6, cx, cy, Math.max(w, h) * (0.45 + 0.45 * lvl));
          rad.addColorStop(0, rgbToCss(adjustColor(c1, 1.25), 0.82));
          rad.addColorStop(0.55, rgbToCss(c1, 0.52));
          rad.addColorStop(1, rgbToCss(adjustColor(c2, 0.4), 0.12));
          ctx.fillStyle = rad;
          ctx.fillRect(0, 0, w, h);
        }
      } else {
        // VU Meter Mode
        if (s.vuDarkBacking) {
          const bg = adjustColor(gradedTheater, 0.24);
          ctx.fillStyle = rgbToCss(bg, 0.34);
          ctx.fillRect(0, 0, w, h);
        }

        const barCount = Math.max(4, Math.min(48, s.vuBarCount));
        const gap = Math.max(1, Math.min(16, s.vuBarGap));
        const mono = Math.max(smoothLeft, smoothRight);
        const spiralStyles = [
          'Hypnotic Pinwheel Spiral',
          'Double Helix Spiral',
          'Logarithmic Ribbon Spiral',
          'Concentric Twist Tunnel',
          'Square Vortex Spiral',
        ];

        if (spiralStyles.includes(s.vuStyle)) {
          drawSpiral(
            ctx,
            w,
            h,
            s.vuStyle,
            s.spiralPalette,
            mono,
            timePhase,
            gradedTheater,
            !s.vuDarkBacking,
          );
        } else if (s.vuStyle === 'VU Color Rain') {
          const colW = Math.max(16, w / Math.max(8, barCount));
          for (const drop of rainDrops) {
            const x = drop.xFrac * w - colW * 0.5;
            const yHead = drop.yFrac * h;
            const yTail = (drop.yFrac - drop.length) * h;
            const rating = Math.min(1, Math.max(0, drop.rating * 0.45 + mono * 0.65));
            const headCol = applyGrade(vuRatingColor(rating, s.vuGradient, gradedTheater), s.brightness, s.saturation, s.nightWarmFilter);
            const g = ctx.createLinearGradient(x, yTail, x, yHead);
            g.addColorStop(0, rgbToCss(headCol, 0));
            g.addColorStop(0.78, rgbToCss(headCol, 0.92));
            g.addColorStop(1, rgbToCss(adjustColor(headCol, 1.35), 1));
            ctx.fillStyle = g;
            ctx.fillRect(x, yTail, colW, Math.max(10, yHead - yTail));
          }
        } else if (s.vuStyle === 'Circular / Arc Meter') {
          const radius = Math.min(w, h) * 0.34;
          const thickness = Math.max(10, Math.min(w, h) * 0.045);
          ctx.lineCap = 'round';
          ctx.lineWidth = thickness;
          ctx.strokeStyle = 'rgba(255,255,255,0.14)';
          const startA = (135 * Math.PI) / 180;
          const spanTotal = (270 * Math.PI) / 180;
          ctx.beginPath();
          ctx.arc(cx, cy, radius, startA, startA + spanTotal);
          ctx.stroke();

          ctx.lineCap = 'butt';
          for (let i = 0; i < barCount; i++) {
            const frac = (i + 1) / barCount;
            if (frac > mono) break;
            const col = applyGrade(vuRatingColor(frac, s.vuGradient, gradedTheater), s.brightness, s.saturation, s.nightWarmFilter);
            ctx.strokeStyle = rgbToCss(col);
            const sa = startA + (i / barCount) * spanTotal;
            const ea = sa + (spanTotal / barCount) * 0.78;
            ctx.beginPath();
            ctx.arc(cx, cy, radius, sa, ea);
            ctx.stroke();
          }
        } else {
          // Segmented LED Bars / Smooth Gradient Ribbon / Center-Out Dual Bar
          const padX = w * 0.07;
          const padY = h * 0.09;
          const innerW = Math.max(8, w - padX * 2);
          const innerH = Math.max(8, h - padY * 2);
          const isHoriz =
            s.vuOrientation === 'Horizontal' ||
            (s.vuOrientation === 'Mirrored Outward' &&
              (s.orientation === 'Left of Main' || s.orientation === 'Right of Main'));
          const reverseDir =
            s.vuOrientation === 'Mirrored Outward' &&
            (s.orientation === 'Left of Main' || s.orientation === 'Top');

          const channels: [number, number][] = s.vuMirrorStereo
            ? [
                [smoothLeft, peakL],
                [smoothRight, peakR],
              ]
            : [[mono, Math.max(peakL, peakR)]];

          channels.forEach(([chLvl, chPk], cIdx) => {
            const chX = isHoriz ? padX : padX + cIdx * ((innerW - gap * (channels.length - 1)) / channels.length + gap);
            const chY = isHoriz ? padY + cIdx * ((innerH - gap * (channels.length - 1)) / channels.length + gap) : padY;
            const chW = isHoriz ? innerW : (innerW - gap * (channels.length - 1)) / channels.length;
            const chH = isHoriz ? (innerH - gap * (channels.length - 1)) / channels.length : innerH;

            if (s.vuStyle === 'Smooth Gradient Ribbon') {
              const g = isHoriz
                ? ctx.createLinearGradient(reverseDir ? chX + chW : chX, 0, reverseDir ? chX : chX + chW, 0)
                : ctx.createLinearGradient(0, reverseDir ? chY : chY + chH, 0, reverseDir ? chY + chH : chY);
              g.addColorStop(0, rgbToCss(applyGrade(vuRatingColor(0, s.vuGradient, gradedTheater), s.brightness, s.saturation, s.nightWarmFilter)));
              g.addColorStop(0.65, rgbToCss(applyGrade(vuRatingColor(0.65, s.vuGradient, gradedTheater), s.brightness, s.saturation, s.nightWarmFilter)));
              g.addColorStop(1, rgbToCss(applyGrade(vuRatingColor(1, s.vuGradient, gradedTheater), s.brightness, s.saturation, s.nightWarmFilter)));
              ctx.fillStyle = g;
              if (isHoriz) {
                const fw = chW * chLvl;
                const x0 = reverseDir ? chX + chW - fw : chX;
                ctx.fillRect(x0, chY, fw, chH);
                const pkX = reverseDir ? chX + chW - chW * chPk : chX + chW * chPk;
                ctx.fillStyle = 'rgba(255,255,255,0.9)';
                ctx.fillRect(pkX - 3, chY, 6, chH);
              } else {
                const fh = chH * chLvl;
                const y0 = reverseDir ? chY : chY + chH - fh;
                ctx.fillRect(chX, y0, chW, fh);
                const pkY = reverseDir ? chY + chH * chPk : chY + chH - chH * chPk;
                ctx.fillStyle = 'rgba(255,255,255,0.9)';
                ctx.fillRect(chX, pkY - 3, chW, 6);
              }
            } else if (s.vuStyle === 'Center-Out Dual Bar') {
              const col = applyGrade(vuRatingColor(chLvl, s.vuGradient, gradedTheater), s.brightness, s.saturation, s.nightWarmFilter);
              ctx.fillStyle = rgbToCss(col);
              if (isHoriz) {
                const mid = chX + chW * 0.5;
                const half = chW * 0.5 * chLvl;
                ctx.fillRect(mid - half, chY, half * 2, chH);
                const pkOff = chW * 0.5 * chPk;
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(mid - pkOff - 2, chY, 4, chH);
                ctx.fillRect(mid + pkOff - 2, chY, 4, chH);
              } else {
                const mid = chY + chH * 0.5;
                const half = chH * 0.5 * chLvl;
                ctx.fillRect(chX, mid - half, chW, half * 2);
                const pkOff = chH * 0.5 * chPk;
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(chX, mid - pkOff - 2, chW, 4);
                ctx.fillRect(chX, mid + pkOff - 2, chW, 4);
              }
            } else {
              // Segmented LED Bars
              const step = (isHoriz ? chW : chH) / barCount;
              const segLen = Math.max(2, step - gap);
              const peakIdx = Math.min(barCount - 1, Math.max(0, Math.floor(chPk * barCount)));
              for (let i = 0; i < barCount; i++) {
                const frac = (i + 1) / barCount;
                const lit = frac <= chLvl + 0.001;
                const isPk = chPk > 0.03 && i === peakIdx;
                if (lit || isPk) {
                  const baseCol = applyGrade(vuRatingColor(frac, s.vuGradient, gradedTheater), s.brightness, s.saturation, s.nightWarmFilter);
                  ctx.fillStyle = rgbToCss(isPk && !lit ? adjustColor(baseCol, 1.35) : baseCol);
                } else {
                  ctx.fillStyle = 'rgba(255,255,255,0.08)';
                }
                if (isHoriz) {
                  const sx = reverseDir ? chX + chW - (i + 1) * step + gap * 0.5 : chX + i * step + gap * 0.5;
                  ctx.beginPath();
                  ctx.roundRect(sx, chY, segLen, chH, 4);
                  ctx.fill();
                } else {
                  const sy = reverseDir ? chY + i * step + gap * 0.5 : chY + chH - (i + 1) * step + gap * 0.5;
                  ctx.beginPath();
                  ctx.roundRect(chX, sy, chW, segLen, 4);
                  ctx.fill();
                }
              }
            }
          });
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      onCanvasReadyRef.current?.(null);
    };
  }, [settings.enabled]);

  if (!settings.enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="hidden"
    />
  );
}
