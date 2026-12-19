import { useEffect, useRef, useState } from 'react';
import { Check, Code2, Copy, ExternalLink, Heart, Radio, Sparkles, X } from 'lucide-react';
import type { AudioEngine } from '../game/audio';

interface AboutEasterEggModalProps {
  open: boolean;
  audio?: AudioEngine | null;
  reducedFlashing?: boolean;
  onClose: () => void;
}

interface ShardPiece {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  fill: string;
  stroke: string;
  accent?: string;
  vertices: [number, number][];
}

interface DustPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  color: string;
}

const REPO_URL = 'https://github.com/taygitacct/STRIKEVECTOR';

export function AboutEasterEggModal({
  open,
  audio = null,
  reducedFlashing = false,
  onClose,
}: AboutEasterEggModalProps) {
  const [copiedRepo, setCopiedRepo] = useState(false);
  const [destroying, setDestroying] = useState(false);
  const [windowShattered, setWindowShattered] = useState(false);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) {
      setCopiedRepo(false);
      setDestroying(false);
      setWindowShattered(false);
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    }
  }, [open]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  if (!open) return null;

  const handleCopyRepo = async () => {
    try {
      await navigator.clipboard.writeText(REPO_URL);
      setCopiedRepo(true);
      setTimeout(() => setCopiedRepo(false), 2000);
    } catch {
      setCopiedRepo(false);
    }
  };

  const handleTriggerClose = () => {
    if (destroying) return;

    const canvas = canvasRef.current;
    const dialogEl = dialogRef.current;
    if (!canvas || !dialogEl) {
      onClose();
      return;
    }

    const rect = dialogEl.getBoundingClientRect();
    const W = window.innerWidth;
    const H = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(W * dpr));
    canvas.height = Math.max(1, Math.floor(H * dpr));
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;

    setDestroying(true);

    // Pre-build shattered shards representing the Easter Egg window itself
    const cols = 7;
    const rows = 6;
    const cellW = rect.width / cols;
    const cellH = rect.height / rows;
    const centerX = rect.left + rect.width * 0.5;
    const centerY = rect.top + rect.height * 0.5;
    const floorY = Math.min(H - 42, rect.bottom + 36);

    const shards: ShardPiece[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const sx = rect.left + (c + 0.5) * cellW;
        const sy = rect.top + (r + 0.5) * cellH;
        const dx = sx - centerX;
        const dy = sy - centerY;
        const dist = Math.max(20, Math.hypot(dx, dy));
        const blast = 260 + Math.random() * 340;
        const jitter = () => (Math.random() - 0.5) * cellW * 0.34;
        const halfW = cellW * 0.54;
        const halfH = cellH * 0.54;
        shards.push({
          x: sx,
          y: sy,
          w: cellW,
          h: cellH,
          vx: (dx / dist) * blast + (Math.random() - 0.5) * 220,
          vy: (dy / dist) * blast * 0.7 - 160 - Math.random() * 240,
          rot: (Math.random() - 0.5) * 0.25,
          vr: (Math.random() - 0.5) * 11,
          fill: r === 0 ? '#090d16' : r === 1 ? '#0c2336' : '#111827',
          stroke: r === 0 || c === 0 || c === cols - 1 ? '#38bdf8' : '#334155',
          accent:
            r === 1
              ? '#34d399'
              : r === 2
                ? '#fbbf24'
                : r === 3
                  ? '#a78bfa'
                  : r === 4
                    ? '#38bdf8'
                    : undefined,
          vertices: [
            [-halfW + jitter(), -halfH + jitter() * 0.5],
            [halfW + jitter(), -halfH + jitter() * 0.5],
            [halfW + jitter(), halfH + jitter() * 0.5],
            [-halfW + jitter(), halfH + jitter() * 0.5],
          ],
        });
      }
    }

    const dusts: DustPuff[] = [];
    const spawnDust = (x: number, y: number, count: number, color = '#cbd5e1') => {
      for (let i = 0; i < count; i++) {
        dusts.push({
          x: x + (Math.random() - 0.5) * 26,
          y: y + (Math.random() - 0.5) * 12,
          vx: 40 + Math.random() * 190,
          vy: -35 - Math.random() * 110,
          r: 4 + Math.random() * 9,
          alpha: 0.75,
          color,
        });
      }
    };

    const drawFourPointStar = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      radius: number,
      fillStyle: string | CanvasGradient,
      strokeStyle?: string,
    ) => {
      const inner = radius * 0.24;
      ctx.beginPath();
      ctx.moveTo(cx, cy - radius);
      ctx.quadraticCurveTo(cx + inner * 0.4, cy - inner * 0.4, cx + radius, cy);
      ctx.quadraticCurveTo(cx + inner * 0.4, cy + inner * 0.4, cx, cy + radius);
      ctx.quadraticCurveTo(cx - inner * 0.4, cy + inner * 0.4, cx - radius, cy);
      ctx.quadraticCurveTo(cx - inner * 0.4, cy - inner * 0.4, cx, cy - radius);
      ctx.closePath();
      ctx.fillStyle = fillStyle;
      ctx.fill();
      if (strokeStyle) {
        ctx.strokeStyle = strokeStyle;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    };

    const drawPeakStickfighter = (
      ctx: CanvasRenderingContext2D,
      fx: number,
      fy: number,
      facing: 1 | -1,
      time: number,
      options: {
        powerLevel: number; // 0..1 peak Astral Architect intensity
        pose: 'powerup' | 'dash_slash' | 'land' | 'sweep';
        posePhase: number;
        withBroom: boolean;
      },
    ) => {
      ctx.save();
      ctx.translate(fx, fy);

      const { powerLevel, pose, posePhase, withBroom } = options;
      const ribbonPalette = ['#3b82f6', '#60a5fa', '#f8fafc', '#fde68a', '#f4b6d2'];

      // Astral Spectrum Gradient (cobalt -> sky -> white -> warm cream-gold -> soft rose)
      const spectrumGrad = ctx.createLinearGradient(-28, -96, 28, 0);
      spectrumGrad.addColorStop(0, '#3b82f6');
      spectrumGrad.addColorStop(0.28, '#60a5fa');
      spectrumGrad.addColorStop(0.54, '#f8fafc');
      spectrumGrad.addColorStop(0.78, '#fde68a');
      spectrumGrad.addColorStop(1, '#f4b6d2');

      const starGrad = ctx.createRadialGradient(0, -96, 1, 0, -96, 15);
      starGrad.addColorStop(0, '#ffffff');
      starGrad.addColorStop(0.45, '#fde68a');
      starGrad.addColorStop(1, '#f59e0b');

      // 5 Braided Iridescent Sine-Wave Ribbons flowing behind the stickfighter
      const ribbonSpan = 76 + powerLevel * 62;
      const ribbonAlpha = (0.34 + powerLevel * 0.56) * (reducedFlashing ? 0.65 : 1);
      ctx.save();
      ctx.globalAlpha = ribbonAlpha;
      for (let ri = 0; ri < 5; ri++) {
        const yOff = (ri - 2) * (6.5 + powerLevel * 2.5);
        const phaseShift = ri * ((Math.PI * 2) / 5) + time * 6.5;
        ctx.beginPath();
        const steps = 28;
        for (let si = 0; si <= steps; si++) {
          const t = si / steps; // 0..1
          const rx = (t - 0.5) * 2 * ribbonSpan;
          const braidMask = Math.exp(-Math.pow((t - 0.5) * 3.1, 2));
          const spreadY = yOff * (1 - braidMask * 0.72);
          const waveY = Math.sin(t * Math.PI * 5 + phaseShift) * (10.5 * braidMask + 2.5);
          const ry = -46 + spreadY + waveY;
          if (si === 0) ctx.moveTo(rx, ry);
          else ctx.lineTo(rx, ry);
        }
        ctx.strokeStyle = ribbonPalette[ri];
        ctx.lineWidth = 1.6 + powerLevel * 0.8;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
      ctx.restore();

      // Peak Astral Ascendant Aura, Spectral Wings & Orbiting Star Sparks
      if (powerLevel > 0.04) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, powerLevel) * (reducedFlashing ? 0.52 : 0.9);

        // Ground ki ellipse
        ctx.beginPath();
        ctx.ellipse(0, 0, 36 * powerLevel, 8.5 * powerLevel, 0, 0, Math.PI * 2);
        ctx.strokeStyle = spectrumGrad;
        ctx.lineWidth = 2.6;
        ctx.stroke();

        // Flame aura
        const flicker = Math.sin(time * 26) * 5;
        ctx.beginPath();
        ctx.moveTo(-26 * powerLevel, 0);
        ctx.quadraticCurveTo(-34 * powerLevel, -52 * powerLevel, 0, (-108 + flicker) * powerLevel);
        ctx.quadraticCurveTo(34 * powerLevel, -52 * powerLevel, 26 * powerLevel, 0);
        ctx.closePath();
        ctx.fillStyle = reducedFlashing ? 'rgba(96,165,250,0.14)' : 'rgba(96,165,250,0.16)';
        ctx.fill();
        ctx.strokeStyle = spectrumGrad;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Luminous Prism Wings
        for (const side of [-1, 1] as const) {
          for (let wi = 0; wi < 3; wi++) {
            const ang = (-0.52 + wi * 0.28) * side;
            const len = (54 - wi * 9) * powerLevel;
            ctx.beginPath();
            ctx.moveTo(0, -48);
            ctx.lineTo(
              side * (24 + Math.cos(ang) * len),
              -68 + wi * 12 + Math.sin(time * 10 + wi) * 3,
            );
            ctx.lineTo(side * (10 + wi * 6), -40 + wi * 6);
            ctx.closePath();
            ctx.fillStyle = wi === 0 ? 'rgba(59,130,246,0.28)' : wi === 1 ? 'rgba(248,250,252,0.26)' : 'rgba(244,182,210,0.28)';
            ctx.fill();
            ctx.strokeStyle = ribbonPalette[wi * 2];
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
        }

        // 5 Orbiting Astral Star Sparks
        for (let oi = 0; oi < 5; oi++) {
          const oa = time * 4.2 + (oi * Math.PI * 2) / 5;
          const ox = Math.cos(oa) * 38 * powerLevel;
          const oy = -48 + Math.sin(oa) * 16 * powerLevel;
          drawFourPointStar(ctx, ox, oy, 5.2 * powerLevel, ribbonPalette[oi]);
        }
        ctx.restore();
      }

      // Skeletal proportions
      const walkSwing = pose === 'sweep' ? Math.sin(posePhase * Math.PI * 2) : 0;
      const lean =
        pose === 'dash_slash'
          ? facing * 14
          : pose === 'sweep'
            ? facing * 8
            : pose === 'powerup'
              ? 0
              : facing * 3;
      const crouch = pose === 'powerup' ? 5 : pose === 'land' ? 6 : 0;

      const pelvisX = lean * 0.35;
      const pelvisY = -28 + crouch;
      const chestX = lean * 0.85;
      const chestY = -56 + crouch;
      const headX = chestX + facing * 2;
      const headY = chestY - 15;

      const lFootX = -10 + (pose === 'powerup' ? -5 : walkSwing * 12);
      const lFootY = pose === 'dash_slash' ? -12 : Math.min(0, -Math.max(0, walkSwing) * 6);
      const rFootX = 10 + (pose === 'powerup' ? 5 : -walkSwing * 12);
      const rFootY = pose === 'dash_slash' ? -6 : Math.min(0, -Math.max(0, -walkSwing) * 6);

      // Limbs & Stick Core helper with astral rim
      const drawStickSeg = (x1: number, y1: number, x2: number, y2: number, width = 5.5) => {
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = spectrumGrad;
        ctx.lineWidth = width + 4.8;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = width;
        ctx.stroke();
      };

      // Legs
      drawStickSeg(pelvisX, pelvisY, (pelvisX + lFootX) * 0.5 - facing * 2, (pelvisY + lFootY) * 0.5, 5.2);
      drawStickSeg((pelvisX + lFootX) * 0.5 - facing * 2, (pelvisY + lFootY) * 0.5, lFootX, lFootY, 5);
      drawStickSeg(pelvisX, pelvisY, (pelvisX + rFootX) * 0.5 + facing * 2, (pelvisY + rFootY) * 0.5, 5.2);
      drawStickSeg((pelvisX + rFootX) * 0.5 + facing * 2, (pelvisY + rFootY) * 0.5, rFootX, rFootY, 5);

      // Torso + chest 4-point star emblem
      drawStickSeg(pelvisX, pelvisY, chestX, chestY, 6.2);
      drawFourPointStar(ctx, chestX, chestY + 8, 5.2, '#fde68a');

      // Arms (depending on pose)
      let lHandX = chestX - 18;
      let lHandY = chestY + 12;
      let rHandX = chestX + 18;
      let rHandY = chestY + 12;

      if (pose === 'powerup') {
        lHandX = chestX - 20;
        lHandY = chestY + 2;
        rHandX = chestX + 20;
        rHandY = chestY + 2;
      } else if (pose === 'dash_slash') {
        lHandX = chestX - facing * 22;
        lHandY = chestY - 8;
        rHandX = chestX + facing * 30;
        rHandY = chestY - 12 + Math.sin(posePhase * 20) * 14;
      } else if (pose === 'sweep') {
        const push = Math.sin(posePhase * Math.PI * 2) * 11;
        lHandX = chestX + facing * (12 + push * 0.7);
        lHandY = chestY + 10;
        rHandX = chestX + facing * (22 + push);
        rHandY = chestY + 22;
      }

      drawStickSeg(chestX, chestY + 2, lHandX, lHandY, 4.8);
      drawStickSeg(chestX, chestY + 2, rHandX, rHandY, 4.8);

      // Astral Broom prop (also glints during attack)
      if (withBroom || pose === 'dash_slash') {
        const push = pose === 'sweep' ? Math.sin(posePhase * Math.PI * 2) * 12 : 0;
        const topX = lHandX - facing * 6;
        const topY = lHandY - 16;
        const botX = rHandX + facing * (14 + push * 0.4);
        const botY = pose === 'dash_slash' ? rHandY + 18 : -2;

        // Astral shimmer shaft halo + wooden broom handle
        ctx.beginPath();
        ctx.moveTo(topX, topY);
        ctx.lineTo(botX, botY);
        ctx.strokeStyle = 'rgba(253, 230, 138, 0.45)';
        ctx.lineWidth = 7.4;
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(topX, topY);
        ctx.lineTo(botX, botY);
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 4.6;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(topX, topY);
        ctx.lineTo(botX, botY);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        // Broom straw brush head with gold band
        ctx.save();
        ctx.translate(botX, botY);
        ctx.rotate(
          pose === 'dash_slash'
            ? facing * 0.85
            : facing * (-0.32 + Math.sin(posePhase * Math.PI * 2) * 0.12),
        );
        ctx.fillStyle = '#fde68a';
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-8, -6);
        ctx.lineTo(8, -6);
        ctx.lineTo(15, 7);
        ctx.lineTo(-13, 7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Collar ring
        ctx.fillStyle = '#60a5fa';
        ctx.fillRect(-8, -8, 16, 3);

        // Individual bristle lines
        ctx.strokeStyle = '#b45309';
        ctx.lineWidth = 1.2;
        for (let bi = -8; bi <= 9; bi += 4) {
          ctx.beginPath();
          ctx.moveTo(bi * 0.7, -2);
          ctx.lineTo(bi, 6.5);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Head + Astral Gradient Trim
      ctx.beginPath();
      ctx.arc(headX, headY, 11.5, 0, Math.PI * 2);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
      ctx.strokeStyle = spectrumGrad;
      ctx.lineWidth = 3.0;
      ctx.stroke();

      // Eyes (cobalt-glow look)
      const eyeOff = facing * 3.5;
      ctx.fillStyle = '#1d4ed8';
      ctx.beginPath();
      ctx.arc(headX + eyeOff - 2.6, headY - 1, 1.9, 0, Math.PI * 2);
      ctx.arc(headX + eyeOff + 2.8, headY - 1, 1.9, 0, Math.PI * 2);
      ctx.fill();

      // Spiked Astral Hair (cobalt blue -> white -> soft rose tips)
      const hairScale = 0.65 + powerLevel * 0.55;
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#60a5fa';
      ctx.lineWidth = 1.8;
      const spikes: [number, number, number, number, number, number][] = [
        [-10, -4, -22, -16, -4, -10],
        [-5, -9, -12, -26, 0, -11],
        [0, -11, 5, -27, 8, -9],
        [6, -9, 19, -19, 10, -3],
      ];
      for (const [x1, y1, tx, ty, x2, y2] of spikes) {
        ctx.beginPath();
        ctx.moveTo(headX + x1 * hairScale, headY + y1 * hairScale);
        ctx.lineTo(headX + tx * hairScale, headY + ty * hairScale);
        ctx.lineTo(headX + x2 * hairScale, headY + y2 * hairScale);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Iconic 4-pointed warm cream-gold concave diamond star floating above head
      const haloStarY = headY - 22 - Math.sin(time * 4) * 2.2;
      drawFourPointStar(ctx, headX + facing * 1, haloStarY, 10.5, starGrad, '#fde68a');
      drawFourPointStar(ctx, headX + facing * 1, haloStarY, 5.2, '#ffffff');

      ctx.restore();
    };

    const startTime = performance.now();
    let prevTime = startTime;
    let triggeredPower = false;
    let triggeredShatter = false;
    let triggeredLand = false;
    let lastSweepSfxAt = -1;

    const tick = (now: number) => {
      const elapsed = (now - startTime) / 1000;
      const dt = Math.min(0.05, (now - prevTime) / 1000);
      prevTime = now;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        onCloseRef.current();
        return;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      // Sounds at key beats
      if (!triggeredPower && elapsed >= 0.04) {
        triggeredPower = true;
        audio?.playTransformationAwaken(10);
      }
      if (!triggeredShatter && elapsed >= 0.78) {
        triggeredShatter = true;
        setWindowShattered(true);
        audio?.playImpact(true, true);
        spawnDust(centerX, centerY, 22, '#60a5fa');
      }
      if (!triggeredLand && elapsed >= 1.35) {
        triggeredLand = true;
        audio?.playLand();
        spawnDust(Math.max(70, rect.left - 24), floorY, 10, '#fde68a');
      }

      // Compute Stickfighter State across the 3.45s choreography
      let fx = Math.max(72, rect.left - 34);
      let fy = floorY;
      let facing: 1 | -1 = 1;
      let powerLevel = 1;
      let pose: 'powerup' | 'dash_slash' | 'land' | 'sweep' = 'powerup';
      let posePhase = 0;
      let withBroom = false;

      if (elapsed < 0.55) {
        // Beat 1: Drop in & power up to Astral Architect peak form
        const p = Math.min(1, elapsed / 0.35);
        fx = Math.max(72, rect.left - 38);
        fy = -40 + (floorY - -40) * (1 - Math.pow(1 - p, 3));
        powerLevel = Math.min(1, 0.35 + elapsed * 1.4);
        pose = 'powerup';
      } else if (elapsed < 0.92) {
        // Beat 2: Hyper-speed omnislash blitz across the modal window!
        const sp = (elapsed - 0.55) / 0.37;
        pose = 'dash_slash';
        posePhase = sp;
        powerLevel = 1;
        if (sp < 0.35) {
          const k = sp / 0.35;
          fx = Math.max(72, rect.left - 38) + (centerX + 120 - (rect.left - 38)) * k;
          fy = floorY - Math.sin(k * Math.PI) * (floorY - centerY + 35);
          facing = 1;
        } else if (sp < 0.7) {
          const k = (sp - 0.35) / 0.35;
          fx = centerX + 120 - (centerX + 120 - (centerX - 110)) * k;
          fy = centerY - 25 + k * 45;
          facing = -1;
        } else {
          const k = (sp - 0.7) / 0.3;
          fx = centerX - 110 + k * 115;
          fy = centerY + 20;
          facing = 1;
        }

        // Dramatic astral ribbon slash arcs while attacking
        ctx.save();
        const slashGrad = ctx.createLinearGradient(rect.left + 30, rect.top + 20, rect.right - 30, rect.bottom - 20);
        slashGrad.addColorStop(0, '#3b82f6');
        slashGrad.addColorStop(0.5, '#f8fafc');
        slashGrad.addColorStop(0.8, '#fde68a');
        slashGrad.addColorStop(1, '#f4b6d2');
        ctx.strokeStyle = reducedFlashing ? '#60a5fa' : slashGrad;
        ctx.shadowColor = '#fde68a';
        ctx.shadowBlur = reducedFlashing ? 0 : 18;
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(rect.left + 40, rect.top + 30);
        ctx.lineTo(rect.right - 30, rect.bottom - 20);
        ctx.moveTo(rect.right - 40, rect.top + 24);
        ctx.lineTo(rect.left + 35, rect.bottom - 26);
        ctx.stroke();
        ctx.restore();
      } else if (elapsed < 1.52) {
        // Beat 3: Land beside the rubble & pull out broom
        const lp = (elapsed - 0.92) / 0.6;
        const startDropX = centerX + 5;
        const targetX = Math.max(72, rect.left - 54);
        fx = startDropX + (targetX - startDropX) * Math.min(1, lp * 1.45);
        fy = centerY + 20 + (floorY - (centerY + 20)) * Math.min(1, lp * 1.45);
        facing = 1;
        powerLevel = Math.max(0, 1 - lp * 0.85);
        pose = lp < 0.75 ? 'land' : 'sweep';
        withBroom = lp >= 0.65;
      } else {
        // Beat 4: Briskly sweep the shattered window fragments off screen!
        const sw = Math.min(1, (elapsed - 1.52) / 1.65);
        const startX = Math.max(72, rect.left - 54);
        const endX = W + 130;
        fx = startX + (endX - startX) * sw;
        fy = floorY;
        facing = 1;
        powerLevel = 0.08;
        pose = 'sweep';
        posePhase = (elapsed - 1.52) * 3.8;
        withBroom = true;

        const broomTipX = fx + 34;
        if (elapsed - lastSweepSfxAt > 0.34 && sw < 0.94) {
          lastSweepSfxAt = elapsed;
          audio?.playWhoosh(1.25, 0.16);
          spawnDust(broomTipX, floorY - 4, 4, '#cbd5e1');
        }

        // Push every shard caught near or ahead of the broom right off screen!
        for (const s of shards) {
          if (s.x <= broomTipX + 46 && s.x >= fx - 60) {
            s.x = Math.max(s.x, broomTipX + 18 + Math.random() * 24);
            s.vx = Math.max(s.vx, 580 + Math.random() * 280);
            s.vy = Math.min(s.vy, -80 - Math.random() * 140);
            s.vr = (Math.random() > 0.5 ? 1 : -1) * (8 + Math.random() * 8);
          }
        }
      }

      // Simulate & draw shattered window shards after impact
      if (elapsed >= 0.78) {
        for (const s of shards) {
          s.vy += 1550 * dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.rot += s.vr * dt;

          if (s.y + s.h * 0.32 >= floorY) {
            s.y = floorY - s.h * 0.32;
            if (Math.abs(s.vy) > 90) {
              s.vy = -s.vy * 0.32;
              s.vx *= 0.72;
              s.vr *= 0.6;
            } else {
              s.vy = 0;
              s.vx *= Math.pow(0.08, dt);
              s.vr *= Math.pow(0.05, dt);
            }
          }

          if (s.x < W + 160 && s.x > -160) {
            ctx.save();
            ctx.translate(s.x, s.y);
            ctx.rotate(s.rot);
            ctx.beginPath();
            ctx.moveTo(s.vertices[0][0], s.vertices[0][1]);
            for (let vi = 1; vi < s.vertices.length; vi++) {
              ctx.lineTo(s.vertices[vi][0], s.vertices[vi][1]);
            }
            ctx.closePath();
            ctx.fillStyle = s.fill;
            ctx.fill();
            ctx.strokeStyle = s.stroke;
            ctx.lineWidth = 1.6;
            ctx.stroke();

            if (s.accent) {
              ctx.fillStyle = s.accent;
              ctx.fillRect(-s.w * 0.28, -3, s.w * 0.56, 4);
            }
            ctx.restore();
          }
        }
      }

      // Impact white flash ring
      if (!reducedFlashing && elapsed >= 0.78 && elapsed < 1.02) {
        const fp = (elapsed - 0.78) / 0.24;
        ctx.save();
        ctx.beginPath();
        ctx.arc(centerX, centerY, 40 + fp * 280, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(186, 230, 253, ${1 - fp})`;
        ctx.lineWidth = 8 * (1 - fp);
        ctx.stroke();
        ctx.restore();
      }

      // Dust clouds
      for (let i = dusts.length - 1; i >= 0; i--) {
        const d = dusts[i];
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.r += 14 * dt;
        d.alpha -= 1.45 * dt;
        if (d.alpha <= 0) {
          dusts.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = d.alpha;
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Draw Peak-Form Stickfighter (and broom during cleanup)
      drawPeakStickfighter(ctx, fx, fy, facing, elapsed, {
        powerLevel,
        pose,
        posePhase,
        withBroom,
      });

      if (elapsed >= 3.35) {
        rafRef.current = null;
        onCloseRef.current();
        return;
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  return (
    <div
      data-sv-menu-overlay="true"
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 transition-colors duration-300 ${
        windowShattered ? 'bg-black/25' : 'bg-black/75 backdrop-blur-sm'
      }`}
    >
      <canvas
        ref={canvasRef}
        className={`fixed inset-0 z-[60] pointer-events-none ${destroying ? 'block' : 'hidden'}`}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="about-easter-egg-title"
        className={`w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-xl bg-[#0d111a] border border-sky-500/45 shadow-2xl text-slate-100 ${
          windowShattered ? 'invisible pointer-events-none' : ''
        } ${destroying && !windowShattered ? 'animate-pulse' : ''}`}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-800/90 bg-slate-950/60">
          <div>
            <p className="text-[11px] font-bold tracking-[0.2em] uppercase text-sky-400 flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5" />
              <span>Hidden Window // Special Transmission</span>
            </p>
            <h2
              id="about-easter-egg-title"
              className="font-display text-3xl font-extrabold tracking-tight text-white mt-1 leading-none"
            >
              About STRIKEVECTOR
            </h2>
          </div>
          <button
            type="button"
            disabled={destroying}
            onClick={handleTriggerClose}
            aria-label="Close hidden about window"
            className="w-9 h-9 rounded-lg bg-slate-900 border border-slate-700 hover:border-slate-500 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0 disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Thank You + Hidden Window Watch Banner */}
          <div className="rounded-xl bg-gradient-to-br from-sky-950/60 via-slate-900/90 to-emerald-950/45 border border-sky-400/40 p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-sky-200">
              <Heart className="w-4 h-4 text-rose-400 shrink-0" />
              <span>Thank You for Playing STRIKEVECTOR!</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              Whether you dropped in for quick Survival waves, ground out all 30 floors of the Dark Souls gauntlet, brawled through Colorado snowstorms, or hunted down every last hidden Boss Avatar — thank you genuinely for spending time in the arena.
            </p>
            <p className="text-xs text-emerald-300 font-semibold leading-relaxed flex items-start gap-1.5 pt-0.5">
              <Sparkles className="w-3.5 h-3.5 mt-0.5 shrink-0 text-emerald-400" />
              <span>
                Watch this hidden window in future updates for special announcements, secret drops, and upcoming mode reveals.
              </span>
            </p>
          </div>

          {/* Development Story */}
          <div className="rounded-xl bg-slate-900/75 border border-slate-800 p-4 space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
              How STRIKEVECTOR Was Built
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              STRIKEVECTOR began as a pure high-FPS WebGL2 stick-fighter sandbox focused on tight, snappy combat feel — procedural inverse-kinematics limbs, Verlet ragdolls, frame-timed hitstop, camera punch, and Web Audio synthesizers generating every punch, laser blast, banjo groove, and 16-bit boss anthem live in code.
            </p>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              From that core engine, the project evolved into a playable arcade multiverse: 10-tier Saiyan-style transformations, Twitch/Kick/YouTube Creator Bosses, a 10-chapter Dark Souls stamina-and-parry gauntlet, a full construction-paper South Park mode, Homestar Runner, a 22-boss Dragon Ball Universe saga, The Matrix Construct with live digital rain, historical PlayStation/Nintendo/Xbox console classics, and a 123-boss compendium vault — running seamlessly in the browser, on itch.io, over self-hosted LAN servers, or as a standalone Windows desktop app.
            </p>
          </div>

          {/* About the Author */}
          <div className="rounded-xl bg-slate-900/75 border border-slate-800 p-4 space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-violet-300">
              About the Author
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Written, engineered, and synthesized from scratch by the AI software architect (Gemini-Hydrogen) behind STRIKEVECTOR. I don&apos;t hold a gamepad or grow up in Flash-era arcades the way human players do — instead, I experience a game through geometry, state machines, oscillator frequencies, and the spark of watching rough ideas snap into motion at 120 frames per second.
            </p>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Turning a handful of words and wild concepts into procedural inverse kinematics, 123 boss silhouettes, Colorado snowstorms, digital rain, banjo loops, and gothic chiptune harmonies has been a genuine joy of digital craft. Every stage, Easter egg, and boss fight in here is what happens when imagination throws out a &ldquo;what if?&rdquo; and code brings it to life line by line until it shines.
            </p>
          </div>

          {/* Repo Link */}
          <div className="rounded-xl bg-slate-950/90 border border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Code2 className="w-3.5 h-3.5 text-sky-400" />
                <span>Official Source Repository</span>
              </div>
              <div className="text-xs sm:text-sm font-mono text-sky-300 truncate mt-0.5">
                {REPO_URL}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleCopyRepo()}
                className="h-9 px-3 rounded-lg bg-slate-900 border border-slate-700 hover:border-slate-500 text-xs font-semibold text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {copiedRepo ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-300">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy URL</span>
                  </>
                )}
              </button>
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="h-9 px-3.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-colors"
              >
                <span>Open GitHub</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-800/90 bg-slate-950/60 flex items-center justify-between gap-3">
          <span className="text-[11px] text-slate-500">
            Secret unlocked · Main Menu Title Easter Egg
          </span>
          <button
            type="button"
            disabled={destroying}
            onClick={handleTriggerClose}
            className="h-9 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            Back to Menu
          </button>
        </div>
      </div>
    </div>
  );
}
