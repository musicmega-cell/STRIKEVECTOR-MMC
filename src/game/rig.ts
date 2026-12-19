import { Graphics } from 'pixi.js';
import type { BossAccessoryKind } from './bosses';
import type { SouthParkCharacterSpec } from './southPark';
import type { UniverseCharacterSpec } from './themedUniverses';
import { getTransformSpecByTier } from './transformations';
import type { EnemyArchetype, FighterAction } from './types';
import type { MeleeWeaponId, RangedWeaponId, SouthParkMeleeId } from './weapons';

export interface Vec2 {
  x: number;
  y: number;
}

export interface RigPose {
  pelvisOffsetY: number;
  torsoLean: number; // radians, positive tilts forward
  headTilt: number;
  frontHand: Vec2; // relative to pelvis, in facing-right space
  backHand: Vec2;
  frontFoot: Vec2;
  backFoot: Vec2;
}

export interface StickAppearance {
  primaryColor: number;
  glowColor: number;
  lineWidth: number;
  scale: number;
  archetype?: EnemyArchetype | 'player';
  meleeWeapon?: MeleeWeaponId;
  rangedWeapon?: RangedWeaponId;
  southParkMelee?: SouthParkMeleeId;
  gunFlashTimer?: number;
  transformTier?: number;
  bossAccessory?: BossAccessoryKind;
  southParkSpec?: SouthParkCharacterSpec;
  themedSpec?: UniverseCharacterSpec;
  isDarkSouls?: boolean;
  isBroom?: boolean;
  reducedFlashing?: boolean;
}

function shiftHexHue(hex: number, hueDelta: number): number {
  const r0 = ((hex >> 16) & 255) / 255;
  const g0 = ((hex >> 8) & 255) / 255;
  const b0 = (hex & 255) / 255;
  const max = Math.max(r0, g0, b0);
  const min = Math.min(r0, g0, b0);
  const d = max - min;
  let h = 0;
  if (d > 0.0001) {
    if (max === r0) h = ((g0 - b0) / d + (g0 < b0 ? 6 : 0)) / 6;
    else if (max === g0) h = ((b0 - r0) / d + 2) / 6;
    else h = ((r0 - g0) / d + 4) / 6;
  }
  const s = max === 0 ? 0 : d / max;
  const v = Math.max(0.82, max);
  const hh = (((h + hueDelta) % 1) + 1) % 1;
  const i = Math.floor(hh * 6);
  const f = hh * 6 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);
  let r = 0;
  let g = 0;
  let b = 0;
  switch (i % 6) {
    case 0: r = v; g = t; b = p; break;
    case 1: r = q; g = v; b = p; break;
    case 2: r = p; g = v; b = t; break;
    case 3: r = p; g = q; b = v; break;
    case 4: r = t; g = p; b = v; break;
    case 5: r = v; g = p; b = q; break;
  }
  return ((Math.round(r * 255) << 16) | (Math.round(g * 255) << 8) | Math.round(b * 255)) >>> 0;
}

export interface RigState {
  pose: RigPose;
  scarfNodes: Vec2[];
  scarfPrev: Vec2[];
  trailPoints: { x: number; y: number; life: number }[];
  worldJoints: {
    pelvis: Vec2;
    chest: Vec2;
    head: Vec2;
    frontElbow: Vec2;
    frontHand: Vec2;
    backElbow: Vec2;
    backHand: Vec2;
    frontKnee: Vec2;
    frontFoot: Vec2;
    backKnee: Vec2;
    backFoot: Vec2;
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function solveTwoBoneIK(
  root: Vec2,
  target: Vec2,
  len1: number,
  len2: number,
  bendDir: number,
): { mid: Vec2; end: Vec2 } {
  const dx = target.x - root.x;
  const dy = target.y - root.y;
  const rawDist = Math.hypot(dx, dy);
  const maxDist = Math.max(0.001, len1 + len2 - 0.01);
  const minDist = Math.abs(len1 - len2) + 0.01;
  const dist = Math.max(minDist, Math.min(maxDist, rawDist));

  const baseAngle = Math.atan2(dy, dx);
  const cosAngle =
    (len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist);
  const clampedCos = Math.max(-1, Math.min(1, cosAngle));
  const offsetAngle = Math.acos(clampedCos) * bendDir;
  const jointAngle = baseAngle + offsetAngle;

  const mid: Vec2 = {
    x: root.x + Math.cos(jointAngle) * len1,
    y: root.y + Math.sin(jointAngle) * len1,
  };

  const endScale = rawDist > 0.0001 ? dist / rawDist : 1;
  const end: Vec2 = {
    x: root.x + dx * endScale,
    y: root.y + dy * endScale,
  };

  return { mid, end };
}

export function createInitialRigState(x: number, y: number): RigState {
  const scarfNodes: Vec2[] = [];
  const scarfPrev: Vec2[] = [];
  for (let i = 0; i < 6; i++) {
    scarfNodes.push({ x: x - i * 7, y: y - 56 });
    scarfPrev.push({ x: x - i * 7, y: y - 56 });
  }
  return {
    pose: {
      pelvisOffsetY: -34,
      torsoLean: 0.1,
      headTilt: 0,
      frontHand: { x: 18, y: -14 },
      backHand: { x: -10, y: -12 },
      frontFoot: { x: 10, y: 34 },
      backFoot: { x: -12, y: 34 },
    },
    scarfNodes,
    scarfPrev,
    trailPoints: [],
    worldJoints: {
      pelvis: { x, y: y - 34 },
      chest: { x, y: y - 56 },
      head: { x, y: y - 68 },
      frontElbow: { x, y: y - 48 },
      frontHand: { x, y: y - 46 },
      backElbow: { x, y: y - 48 },
      backHand: { x, y: y - 46 },
      frontKnee: { x, y: y - 16 },
      frontFoot: { x, y },
      backKnee: { x, y: y - 16 },
      backFoot: { x, y },
    },
  };
}

export function computeTargetPose(
  action: FighterAction,
  actionProgress: number,
  runPhase: number,
  vy: number,
  time: number,
): { target: RigPose; activeLimb: 'frontHand' | 'backHand' | 'frontFoot' | null } {
  const breath = Math.sin(time * 4.5) * 1.6;
  let activeLimb: 'frontHand' | 'backHand' | 'frontFoot' | null = null;

  switch (action) {
    case 'idle': {
      return {
        activeLimb: null,
        target: {
          pelvisOffsetY: -33 + breath * 0.6,
          torsoLean: 0.12 + Math.sin(time * 2.5) * 0.03,
          headTilt: 0.04,
          frontHand: { x: 20, y: -18 + breath },
          backHand: { x: 4, y: -22 - breath * 0.6 },
          frontFoot: { x: 12, y: 33 - breath * 0.6 },
          backFoot: { x: -13, y: 33 - breath * 0.6 },
        },
      };
    }

    case 'run': {
      const s = Math.sin(runPhase);
      const c = Math.cos(runPhase);
      return {
        activeLimb: null,
        target: {
          pelvisOffsetY: -31 + Math.abs(c) * 4,
          torsoLean: 0.38,
          headTilt: -0.1,
          frontHand: { x: 14 - s * 18, y: -14 + c * 6 },
          backHand: { x: 14 + s * 18, y: -14 - c * 6 },
          frontFoot: { x: s * 22, y: 28 - Math.max(0, c) * 13 },
          backFoot: { x: -s * 22, y: 28 - Math.max(0, -c) * 13 },
        },
      };
    }

    case 'jump':
    case 'fall': {
      const rising = vy < 0;
      return {
        activeLimb: null,
        target: {
          pelvisOffsetY: -32,
          torsoLean: rising ? 0.18 : 0.28,
          headTilt: rising ? -0.15 : 0.15,
          frontHand: { x: 16, y: rising ? -28 : -22 },
          backHand: { x: -12, y: rising ? -22 : -26 },
          frontFoot: { x: 14, y: rising ? 20 : 28 },
          backFoot: { x: -14, y: rising ? 26 : 18 },
        },
      };
    }

    case 'dash': {
      return {
        activeLimb: null,
        target: {
          pelvisOffsetY: -28,
          torsoLean: 0.72,
          headTilt: -0.22,
          frontHand: { x: -18, y: -14 },
          backHand: { x: -24, y: -10 },
          frontFoot: { x: 18, y: 24 },
          backFoot: { x: -24, y: 26 },
        },
      };
    }

    case 'backstep': {
      const arc = Math.sin(actionProgress * Math.PI);
      return {
        activeLimb: null,
        target: {
          pelvisOffsetY: -31 - arc * 10,
          torsoLean: -0.34,
          headTilt: 0.14,
          frontHand: { x: 20, y: -20 },
          backHand: { x: -18, y: -16 },
          frontFoot: { x: 16, y: 24 },
          backFoot: { x: -20, y: 28 },
        },
      };
    }

    case 'roll': {
      const tuck = Math.sin(actionProgress * Math.PI);
      return {
        activeLimb: null,
        target: {
          pelvisOffsetY: -20 - tuck * 6,
          torsoLean: 0.95,
          headTilt: 0.45,
          frontHand: { x: 14, y: 6 },
          backHand: { x: 10, y: 8 },
          frontFoot: { x: 12, y: 18 },
          backFoot: { x: -12, y: 18 },
        },
      };
    }

    case 'flask': {
      const sip = Math.sin(actionProgress * Math.PI);
      return {
        activeLimb: null,
        target: {
          pelvisOffsetY: -32,
          torsoLean: -0.14 * sip,
          headTilt: -0.26 * sip,
          frontHand: { x: 8, y: -38 - sip * 6 },
          backHand: { x: -10, y: -14 },
          frontFoot: { x: 12, y: 33 },
          backFoot: { x: -12, y: 33 },
        },
      };
    }

    case 'block': {
      return {
        activeLimb: null,
        target: {
          pelvisOffsetY: -29,
          torsoLean: -0.06,
          headTilt: 0.08,
          frontHand: { x: 18, y: -24 },
          backHand: { x: 15, y: -17 },
          frontFoot: { x: 15, y: 29 },
          backFoot: { x: -15, y: 29 },
        },
      };
    }

    case 'light1': {
      const punch = Math.sin(Math.min(1, actionProgress * 1.45) * Math.PI);
      activeLimb = actionProgress > 0.15 && actionProgress < 0.75 ? 'frontHand' : null;
      return {
        activeLimb,
        target: {
          pelvisOffsetY: -32,
          torsoLean: 0.25 + punch * 0.22,
          headTilt: -0.06,
          frontHand: { x: 12 + punch * 34, y: -21 },
          backHand: { x: -4, y: -16 },
          frontFoot: { x: 16 + punch * 4, y: 32 },
          backFoot: { x: -16, y: 32 },
        },
      };
    }

    case 'light2': {
      const punch = Math.sin(Math.min(1, actionProgress * 1.4) * Math.PI);
      activeLimb = actionProgress > 0.15 && actionProgress < 0.78 ? 'backHand' : null;
      return {
        activeLimb,
        target: {
          pelvisOffsetY: -31,
          torsoLean: 0.3 + punch * 0.28,
          headTilt: -0.08,
          frontHand: { x: -6, y: -17 },
          backHand: { x: 10 + punch * 38, y: -23 - punch * 4 },
          frontFoot: { x: 18 + punch * 6, y: 31 },
          backFoot: { x: -18, y: 31 },
        },
      };
    }

    case 'light3': {
      const kick = Math.sin(Math.min(1, actionProgress * 1.25) * Math.PI);
      activeLimb = actionProgress > 0.2 && actionProgress < 0.8 ? 'frontFoot' : null;
      return {
        activeLimb,
        target: {
          pelvisOffsetY: -34,
          torsoLean: -0.35 * kick,
          headTilt: 0.1,
          frontHand: { x: -16 * kick + 10, y: -22 },
          backHand: { x: -18, y: -16 },
          frontFoot: { x: 10 + kick * 42, y: 18 - kick * 42 },
          backFoot: { x: -6, y: 34 },
        },
      };
    }

    case 'heavy': {
      const up = Math.sin(Math.min(1, actionProgress * 1.3) * Math.PI);
      activeLimb = actionProgress > 0.22 && actionProgress < 0.8 ? 'frontHand' : null;
      return {
        activeLimb,
        target: {
          pelvisOffsetY: -30 - up * 8,
          torsoLean: 0.18 - up * 0.35,
          headTilt: -0.18,
          frontHand: { x: 16 + up * 22, y: -10 - up * 42 },
          backHand: { x: -12, y: -14 },
          frontFoot: { x: 16, y: 30 + up * 4 },
          backFoot: { x: -14, y: 30 + up * 4 },
        },
      };
    }

    case 'airSlam': {
      const slam = Math.min(1, actionProgress * 1.5);
      activeLimb = 'frontFoot';
      return {
        activeLimb,
        target: {
          pelvisOffsetY: -30,
          torsoLean: 0.55,
          headTilt: 0.2,
          frontHand: { x: -14, y: -28 },
          backHand: { x: -20, y: -24 },
          frontFoot: { x: 16 + slam * 10, y: 26 + slam * 14 },
          backFoot: { x: -10, y: 12 },
        },
      };
    }

    case 'special': {
      const surge = Math.sin(actionProgress * Math.PI);
      activeLimb = 'frontHand';
      return {
        activeLimb,
        target: {
          pelvisOffsetY: -36,
          torsoLean: -0.15 + surge * 0.45,
          headTilt: -0.25,
          frontHand: { x: 24 + surge * 24, y: -22 },
          backHand: { x: -24 - surge * 20, y: -22 },
          frontFoot: { x: 20, y: 34 },
          backFoot: { x: -20, y: 34 },
        },
      };
    }

    case 'riposte': {
      const thrust = Math.sin(Math.min(1, actionProgress * 1.25) * Math.PI);
      activeLimb = actionProgress > 0.2 && actionProgress < 0.85 ? 'frontHand' : null;
      return {
        activeLimb,
        target: {
          pelvisOffsetY: -31,
          torsoLean: 0.55 * thrust,
          headTilt: -0.15,
          frontHand: { x: 18 + thrust * 44, y: -22 },
          backHand: { x: -18, y: -16 },
          frontFoot: { x: 24, y: 31 },
          backFoot: { x: -22, y: 32 },
        },
      };
    }

    case 'staggered': {
      return {
        activeLimb: null,
        target: {
          pelvisOffsetY: -25,
          torsoLean: -0.58,
          headTilt: 0.35,
          frontHand: { x: -18, y: -12 },
          backHand: { x: -22, y: -8 },
          frontFoot: { x: 18, y: 25 },
          backFoot: { x: -16, y: 27 },
        },
      };
    }

    case 'windup': {
      return {
        activeLimb: null,
        target: {
          pelvisOffsetY: -30,
          torsoLean: -0.28,
          headTilt: 0.14,
          frontHand: { x: -22, y: -28 },
          backHand: { x: -14, y: -18 },
          frontFoot: { x: 14, y: 30 },
          backFoot: { x: -18, y: 30 },
        },
      };
    }

    case 'hitstun': {
      return {
        activeLimb: null,
        target: {
          pelvisOffsetY: -32,
          torsoLean: -0.45,
          headTilt: -0.3,
          frontHand: { x: -14, y: -30 },
          backHand: { x: 12, y: -28 },
          frontFoot: { x: 12, y: 32 },
          backFoot: { x: -15, y: 32 },
        },
      };
    }

    case 'downed': {
      return {
        activeLimb: null,
        target: {
          pelvisOffsetY: -14,
          torsoLean: 0.65,
          headTilt: 0.35,
          frontHand: { x: 16, y: 12 },
          backHand: { x: -8, y: 12 },
          frontFoot: { x: 14, y: 14 },
          backFoot: { x: -18, y: 14 },
        },
      };
    }

    case 'powerup': {
      // Iconic Super Saiyan wide-stance roar: legs planted apart, knees bent, chest arched, arms flexed up
      const shakeX = Math.sin(time * 54) * 2.4;
      const shakeY = Math.cos(time * 47) * 2.2;
      return {
        activeLimb: null,
        target: {
          pelvisOffsetY: -27 + Math.sin(time * 28) * 1.4,
          torsoLean: -0.22,
          headTilt: -0.32,
          frontHand: { x: 25 + shakeX, y: -38 + shakeY },
          backHand: { x: -24 - shakeX, y: -38 - shakeY },
          frontFoot: { x: 24, y: 27 },
          backFoot: { x: -24, y: 27 },
        },
      };
    }
  }
}

export function updateRigAndDraw(
  g: Graphics,
  glowG: Graphics,
  rig: RigState,
  x: number,
  y: number,
  facing: 1 | -1,
  action: FighterAction,
  actionProgress: number,
  runPhase: number,
  vy: number,
  time: number,
  dt: number,
  appearance: StickAppearance,
  flashWhite: boolean,
  isBlocking: boolean,
  isWindup: boolean,
): void {
  const s = appearance.scale;
  const { target, activeLimb } = computeTargetPose(action, actionProgress, runPhase, vy, time);
  const blend = Math.min(1, dt * 24);

  rig.pose.pelvisOffsetY = lerp(rig.pose.pelvisOffsetY, target.pelvisOffsetY, blend);
  rig.pose.torsoLean = lerp(rig.pose.torsoLean, target.torsoLean, blend);
  rig.pose.headTilt = lerp(rig.pose.headTilt, target.headTilt, blend);
  rig.pose.frontHand.x = lerp(rig.pose.frontHand.x, target.frontHand.x, blend);
  rig.pose.frontHand.y = lerp(rig.pose.frontHand.y, target.frontHand.y, blend);
  rig.pose.backHand.x = lerp(rig.pose.backHand.x, target.backHand.x, blend);
  rig.pose.backHand.y = lerp(rig.pose.backHand.y, target.backHand.y, blend);
  rig.pose.frontFoot.x = lerp(rig.pose.frontFoot.x, target.frontFoot.x, blend);
  rig.pose.frontFoot.y = lerp(rig.pose.frontFoot.y, target.frontFoot.y, blend);
  rig.pose.backFoot.x = lerp(rig.pose.backFoot.x, target.backFoot.x, blend);
  rig.pose.backFoot.y = lerp(rig.pose.backFoot.y, target.backFoot.y, blend);

  const pelvis: Vec2 = { x, y: y + rig.pose.pelvisOffsetY * s };
  const torsoLen = 23 * s;
  const leanAngle = -Math.PI / 2 + rig.pose.torsoLean * facing;
  const chest: Vec2 = {
    x: pelvis.x + Math.cos(leanAngle) * torsoLen,
    y: pelvis.y + Math.sin(leanAngle) * torsoLen,
  };
  const neckAngle = leanAngle + rig.pose.headTilt * facing;
  const head: Vec2 = {
    x: chest.x + Math.cos(neckAngle) * (12 * s),
    y: chest.y + Math.sin(neckAngle) * (12 * s),
  };

  const upperArm = 14 * s;
  const lowerArm = 14 * s;
  const thigh = 17 * s;
  const shin = 17 * s;

  const fhTarget: Vec2 = {
    x: pelvis.x + rig.pose.frontHand.x * facing * s,
    y: pelvis.y + rig.pose.frontHand.y * s,
  };
  const bhTarget: Vec2 = {
    x: pelvis.x + rig.pose.backHand.x * facing * s,
    y: pelvis.y + rig.pose.backHand.y * s,
  };
  const ffTarget: Vec2 = {
    x: pelvis.x + rig.pose.frontFoot.x * facing * s,
    y: pelvis.y + rig.pose.frontFoot.y * s,
  };
  const bfTarget: Vec2 = {
    x: pelvis.x + rig.pose.backFoot.x * facing * s,
    y: pelvis.y + rig.pose.backFoot.y * s,
  };

  const frontArm = solveTwoBoneIK(chest, fhTarget, upperArm, lowerArm, facing);
  const backArm = solveTwoBoneIK(chest, bhTarget, upperArm, lowerArm, facing);
  const frontLeg = solveTwoBoneIK(pelvis, ffTarget, thigh, shin, -facing);
  const backLeg = solveTwoBoneIK(pelvis, bfTarget, thigh, shin, -facing);

  rig.worldJoints = {
    pelvis,
    chest,
    head,
    frontElbow: frontArm.mid,
    frontHand: frontArm.end,
    backElbow: backArm.mid,
    backHand: backArm.end,
    frontKnee: frontLeg.mid,
    frontFoot: frontLeg.end,
    backKnee: backLeg.mid,
    backFoot: backLeg.end,
  };

  // Dedicated South Park construction-paper character renderer
  if (appearance.southParkSpec) {
    drawSouthParkCharacter(
      g,
      rig,
      x,
      y,
      facing,
      action,
      actionProgress,
      runPhase,
      time,
      appearance,
      appearance.southParkSpec,
      flashWhite,
      isBlocking,
      isWindup,
    );
    return;
  }

  // Dedicated Themed Universe character renderer (Homestar, Dragon Ball, Matrix, Console Classics)
  if (appearance.themedSpec) {
    drawThemedUniverseCharacter(
      g,
      x,
      y,
      facing,
      action,
      actionProgress,
      runPhase,
      time,
      appearance,
      appearance.themedSpec,
      flashWhite,
      isBlocking,
      isWindup,
    );
    return;
  }

  // Update trailing headband / scarf Verlet ribbon
  if (appearance.archetype === 'player' || appearance.archetype === 'boss') {
    const anchorX = head.x - facing * 5 * s;
    const anchorY = head.y - 2 * s;
    rig.scarfNodes[0].x = anchorX;
    rig.scarfNodes[0].y = anchorY;
    for (let i = 1; i < rig.scarfNodes.length; i++) {
      const cur = rig.scarfNodes[i];
      const prev = rig.scarfPrev[i];
      const vx = (cur.x - prev.x) * 0.85 - facing * 0.45;
      const vy = (cur.y - prev.y) * 0.85 + 0.16;
      prev.x = cur.x;
      prev.y = cur.y;
      cur.x += vx;
      cur.y += vy;
    }
    const segLen = 6.2 * s;
    for (let iter = 0; iter < 3; iter++) {
      for (let i = 1; i < rig.scarfNodes.length; i++) {
        const a = rig.scarfNodes[i - 1];
        const b = rig.scarfNodes[i];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.001;
        const diff = (d - segLen) / d;
        b.x -= dx * diff;
        b.y -= dy * diff;
      }
    }
  }

  // Update limb motion-blur trail
  if (activeLimb) {
    const pt = rig.worldJoints[activeLimb];
    rig.trailPoints.unshift({ x: pt.x, y: pt.y, life: 1 });
    if (rig.trailPoints.length > 9) rig.trailPoints.pop();
  }
  for (let i = rig.trailPoints.length - 1; i >= 0; i--) {
    rig.trailPoints[i].life -= dt * 7.5;
    if (rig.trailPoints[i].life <= 0) {
      rig.trailPoints.splice(i, 1);
    }
  }

  // Draw glow ribbon trail on additive layer
  if (rig.trailPoints.length > 1) {
    for (let i = 0; i < rig.trailPoints.length - 1; i++) {
      const p0 = rig.trailPoints[i];
      const p1 = rig.trailPoints[i + 1];
      const alpha = Math.max(0, p0.life * 0.65);
      const width = (1 - i / rig.trailPoints.length) * (8.5 * s);
      glowG.moveTo(p0.x, p0.y);
      glowG.lineTo(p1.x, p1.y);
      glowG.stroke({
        width,
        color: appearance.glowColor,
        alpha,
        cap: 'round',
      });
    }
  }

  const col = flashWhite ? 0xffffff : appearance.primaryColor;
  const backCol = flashWhite ? 0xffffff : col;
  const lw = appearance.lineWidth * s;
  const inkCol = 0x05070c;
  const outlinePad = 4.6 * s;
  const headR = 8.5 * s;
  const reducedFlash = Boolean(appearance.reducedFlashing);
  const glowIntensity = reducedFlash ? 0.42 : 1;

  // --- PLAYER DBZ TRANSFORMATION AURA (Modes 2..10, rendered behind/around stick body) ---
  const transformSpec =
    appearance.archetype === 'player'
      ? getTransformSpecByTier(appearance.transformTier ?? 1)
      : null;
  const activeAuraColor =
    transformSpec && transformSpec.shiftAuraColors
      ? shiftHexHue(appearance.glowColor, time * transformSpec.shiftSpeed)
      : appearance.glowColor;
  const auraCoreColor =
    transformSpec && transformSpec.whiteTipHighlight ? 0xf8fafc : activeAuraColor;

  if (action === 'powerup' && !reducedFlash) {
    const surgePulse = 1 + Math.sin(time * 22) * 0.16;
    const surgeCol = appearance.glowColor;
    glowG.ellipse(x, y - 2 * s, 40 * s * surgePulse, 10 * s).stroke({
      width: 3.4 * s,
      color: surgeCol,
      alpha: 0.9,
    });
    glowG.ellipse(x, y - 2 * s, 26 * s * surgePulse, 6 * s).fill({
      color: 0xffffff,
      alpha: 0.48,
    });
    for (let si = 0; si < 5; si++) {
      const sx = x + Math.sin(time * 18 + si * 1.4) * 28 * s;
      const syBottom = y - 8 * s - ((time * 140 + si * 32) % (86 * s));
      glowG.moveTo(sx, syBottom).lineTo(sx, syBottom - 18 * s);
      glowG.stroke({ width: 2.4 * s, color: si % 2 === 0 ? 0xffffff : surgeCol, alpha: 0.8, cap: 'round' });
    }
  }

  if (transformSpec && transformSpec.tier >= 2) {
    const auraAlpha = transformSpec.auraIntensity * 0.46 * glowIntensity;
    const pulse = 1 + Math.sin(time * 9.5) * 0.1;

    // Ground ki ring halo (Mode 3+)
    if (transformSpec.tier >= 3) {
      glowG.ellipse(x, y - 2 * s, 28 * s * pulse, 7 * s).stroke({
        width: (2.2 + transformSpec.tier * 0.25) * s,
        color: activeAuraColor,
        alpha: Math.min(0.85, auraAlpha * 1.25),
      });
    }

    // Flame aura pillar silhouette around torso & head
    const flameH = (42 + transformSpec.tier * 4.5) * s * pulse;
    const flameW = (18 + transformSpec.tier * 2.2) * s * pulse;
    const sway = Math.sin(time * 13) * 4 * s;
    glowG
      .poly([
        x - flameW,
        y - 4 * s,
        x - flameW * 0.85 + sway * 0.4,
        chest.y - 6 * s,
        x + sway,
        head.y - flameH * 0.52,
        x + flameW * 0.85 - sway * 0.4,
        chest.y - 6 * s,
        x + flameW,
        y - 4 * s,
      ])
      .fill({ color: activeAuraColor, alpha: Math.min(0.55, auraAlpha * 0.72) });

    if (transformSpec.tier >= 6) {
      // Inner superheated core flame
      glowG
        .poly([
          x - flameW * 0.52,
          y - 6 * s,
          x - sway * 0.5,
          head.y - flameH * 0.36,
          x + flameW * 0.52,
          y - 6 * s,
        ])
        .fill({ color: auraCoreColor, alpha: Math.min(0.42, auraAlpha * 0.52) });
    }

    // Mode 10 Cosmic Halo Wings
    if (transformSpec.haloWings) {
      const wingAlpha = 0.58 * glowIntensity;
      for (const side of [-1, 1] as const) {
        glowG
          .poly([
            chest.x,
            chest.y,
            chest.x + side * 44 * s,
            chest.y - 34 * s + Math.sin(time * 5) * 4 * s,
            chest.x + side * 34 * s,
            chest.y + 8 * s,
          ])
          .fill({ color: shiftHexHue(activeAuraColor, side * 0.14), alpha: wingAlpha });
      }
      glowG.circle(head.x, head.y - 26 * s, 14 * s).stroke({
        width: 2.5 * s,
        color: 0xfef9c3,
        alpha: 0.75 * glowIntensity,
      });
    }

    // Orbiting ki orbs (Modes 6..10)
    if (transformSpec.orbitOrbs > 0) {
      for (let oi = 0; oi < transformSpec.orbitOrbs; oi++) {
        const ang = time * 3.8 + (oi * Math.PI * 2) / transformSpec.orbitOrbs;
        const ox = chest.x + Math.cos(ang) * (24 + transformSpec.tier * 1.1) * s;
        const oy = chest.y - 6 * s + Math.sin(ang * 1.4) * 18 * s;
        const orbCol = transformSpec.shiftAuraColors
          ? shiftHexHue(activeAuraColor, oi * 0.12)
          : activeAuraColor;
        glowG.circle(ox, oy, 3.2 * s).fill({ color: orbCol, alpha: 0.85 * glowIntensity });
      }
    }

    // Bio-electric lightning arcs (Modes 4..10)
    if (transformSpec.lightningCount > 0 && !reducedFlash) {
      for (let li = 0; li < transformSpec.lightningCount; li++) {
        const seed = Math.floor(time * 22 + li * 7);
        const a0 = ((seed * 1.7) % (Math.PI * 2));
        const r0 = (16 + (seed % 14)) * s;
        const lx0 = chest.x + Math.cos(a0) * r0;
        const ly0 = chest.y - 8 * s + Math.sin(a0) * r0 * 1.3;
        const lx1 = lx0 + Math.cos(a0 + 0.6) * 12 * s;
        const ly1 = ly0 + Math.sin(a0 - 0.5) * 12 * s;
        const lx2 = lx1 + Math.cos(a0 - 0.8) * 10 * s;
        const ly2 = ly1 + Math.sin(a0 + 0.7) * 10 * s;
        glowG.moveTo(lx0, ly0).lineTo(lx1, ly1).lineTo(lx2, ly2);
        glowG.stroke({
          width: 1.9 * s,
          color: transformSpec.whiteTipHighlight ? 0xffffff : activeAuraColor,
          alpha: 0.82,
          cap: 'round',
        });
      }
    }
  }

  // --- ANIME BLACK OUTLINE PASS (underneath all character & enemy limbs/heads) ---
  const strokeOutlineBone = (a: Vec2, b: Vec2, width: number) => {
    g.moveTo(a.x, a.y);
    g.lineTo(b.x, b.y);
    g.stroke({ width: width + outlinePad, color: inkCol, alpha: 0.96, cap: 'round', join: 'round' });
  };
  strokeOutlineBone(pelvis, backLeg.mid, lw * 0.9);
  strokeOutlineBone(backLeg.mid, backLeg.end, lw * 0.9);
  strokeOutlineBone(chest, backArm.mid, lw * 0.85);
  strokeOutlineBone(backArm.mid, backArm.end, lw * 0.85);
  strokeOutlineBone(pelvis, chest, lw * 1.15);
  strokeOutlineBone(pelvis, frontLeg.mid, lw * 0.96);
  strokeOutlineBone(frontLeg.mid, frontLeg.end, lw * 0.96);
  strokeOutlineBone(chest, frontArm.mid, lw * 0.92);
  strokeOutlineBone(frontArm.mid, frontArm.end, lw * 0.92);
  g.circle(head.x, head.y, headR + outlinePad * 0.52).fill({ color: inkCol, alpha: 0.96 });

  // Helper to stroke colored bone over anime ink border
  const strokeBone = (a: Vec2, b: Vec2, width: number, alpha = 1) => {
    g.moveTo(a.x, a.y);
    g.lineTo(b.x, b.y);
    g.stroke({ width, color: col, alpha, cap: 'round', join: 'round' });
  };

  // Back limbs slightly dimmer for crisp silhouette readability
  g.moveTo(pelvis.x, pelvis.y);
  g.lineTo(backLeg.mid.x, backLeg.mid.y);
  g.lineTo(backLeg.end.x, backLeg.end.y);
  g.stroke({ width: lw * 0.9, color: backCol, alpha: 0.78, cap: 'round', join: 'round' });

  g.moveTo(chest.x, chest.y);
  g.lineTo(backArm.mid.x, backArm.mid.y);
  g.lineTo(backArm.end.x, backArm.end.y);
  g.stroke({ width: lw * 0.85, color: backCol, alpha: 0.78, cap: 'round', join: 'round' });

  // Torso
  strokeBone(pelvis, chest, lw * 1.15, 1);

  // Front leg
  g.moveTo(pelvis.x, pelvis.y);
  g.lineTo(frontLeg.mid.x, frontLeg.mid.y);
  g.lineTo(frontLeg.end.x, frontLeg.end.y);
  g.stroke({ width: lw * 0.96, color: col, alpha: 1, cap: 'round', join: 'round' });

  // Front arm
  g.moveTo(chest.x, chest.y);
  g.lineTo(frontArm.mid.x, frontArm.mid.y);
  g.lineTo(frontArm.end.x, frontArm.end.y);
  g.stroke({ width: lw * 0.92, color: col, alpha: 1, cap: 'round', join: 'round' });

  // Head + archetype silhouette details
  g.circle(head.x, head.y, headR).fill({ color: col, alpha: 1 });

  if (appearance.archetype === 'player') {
    // Subtle neon outer aura along torso & limbs so each neon color reads clearly
    glowG.moveTo(pelvis.x, pelvis.y);
    glowG.lineTo(chest.x, chest.y);
    glowG.moveTo(chest.x, chest.y);
    glowG.lineTo(frontArm.mid.x, frontArm.mid.y);
    glowG.lineTo(frontArm.end.x, frontArm.end.y);
    glowG.moveTo(pelvis.x, pelvis.y);
    glowG.lineTo(frontLeg.mid.x, frontLeg.mid.y);
    glowG.lineTo(frontLeg.end.x, frontLeg.end.y);
    glowG.stroke({ width: lw * 2.1, color: activeAuraColor, alpha: 0.28 * glowIntensity, cap: 'round', join: 'round' });
    glowG.circle(head.x, head.y, headR * 1.25).fill({ color: activeAuraColor, alpha: 0.25 * glowIntensity });

    // DBZ-style Growing Glowing Hair across Transformation Modes 2..10
    if (transformSpec && transformSpec.hairStyle !== 'none') {
      const hairCol = transformSpec.whiteTipHighlight ? 0xf1f5f9 : activeAuraColor;
      const spikes: number[] = [];
      const dir = facing;
      if (transformSpec.hairStyle === 'spark_tuft') {
        spikes.push(
          head.x - dir * 2 * s, head.y - headR * 0.85,
          head.x - dir * 4 * s, head.y - headR * 1.85,
          head.x + dir * 3 * s, head.y - headR * 0.95,
        );
      } else if (transformSpec.hairStyle === 'kaioken_swept') {
        spikes.push(
          head.x - dir * 5 * s, head.y - headR * 0.5,
          head.x - dir * 13 * s, head.y - headR * 1.6,
          head.x - dir * 3 * s, head.y - headR * 1.15,
          head.x - dir * 6 * s, head.y - headR * 2.2,
          head.x + dir * 2 * s, head.y - headR * 1.1,
          head.x + dir * 6 * s, head.y - headR * 1.5,
          head.x + dir * 5 * s, head.y - headR * 0.75,
        );
      } else if (transformSpec.hairStyle === 'ssj3_mane' || transformSpec.hairStyle === 'omni_ascendant') {
        const maneLen = transformSpec.hairStyle === 'omni_ascendant' ? 32 * s : 26 * s;
        spikes.push(
          head.x + dir * 5 * s, head.y - headR * 0.8,
          head.x + dir * 7 * s, head.y - headR * 2.5,
          head.x - dir * 1 * s, head.y - headR * 1.5,
          head.x - dir * 6 * s, head.y - headR * 2.9,
          head.x - dir * 8 * s, head.y - headR * 1.4,
          head.x - dir * maneLen, chest.y + 6 * s,
          head.x - dir * (maneLen * 0.68), chest.y - 2 * s,
          head.x - dir * (maneLen * 0.85), pelvis.y - 4 * s,
          head.x - dir * 5 * s, head.y + 2 * s,
        );
      } else {
        const spikeTall =
          transformSpec.hairStyle === 'ssj_spikes'
            ? 2.2
            : transformSpec.hairStyle === 'ssj2_tall'
              ? 2.75
              : transformSpec.hairStyle === 'mystic_crown'
                ? 2.6
                : 2.9;
        spikes.push(
          head.x - dir * 7 * s, head.y - headR * 0.45,
          head.x - dir * 15 * s, head.y - headR * (spikeTall * 0.85),
          head.x - dir * 6 * s, head.y - headR * 1.15,
          head.x - dir * 9 * s, head.y - headR * spikeTall,
          head.x - dir * 1 * s, head.y - headR * 1.3,
          head.x + dir * 2 * s, head.y - headR * (spikeTall * 1.04),
          head.x + dir * 5 * s, head.y - headR * 1.25,
          head.x + dir * 9 * s, head.y - headR * (spikeTall * 0.72),
          head.x + dir * 6 * s, head.y - headR * 0.7,
        );
      }
      if (spikes.length >= 6) {
        g.poly(spikes).stroke({ width: 3.4 * s, color: inkCol, alpha: 0.95, join: 'round' });
        g.poly(spikes).fill({ color: hairCol, alpha: 0.98 });
        glowG.poly(spikes).fill({ color: activeAuraColor, alpha: 0.62 * glowIntensity });
      }
    }

    // Crisp glowing visor eye + headband scarf (outlined in black)
    g.circle(head.x + facing * 3.5 * s, head.y - 1 * s, 2.3 * s).fill({
      color: activeAuraColor,
      alpha: 1,
    });
    g.moveTo(rig.scarfNodes[0].x, rig.scarfNodes[0].y);
    for (let i = 1; i < rig.scarfNodes.length; i++) {
      g.lineTo(rig.scarfNodes[i].x, rig.scarfNodes[i].y);
    }
    g.stroke({ width: 6.2 * s, color: inkCol, alpha: 0.9, cap: 'round', join: 'round' });
    g.moveTo(rig.scarfNodes[0].x, rig.scarfNodes[0].y);
    for (let i = 1; i < rig.scarfNodes.length; i++) {
      g.lineTo(rig.scarfNodes[i].x, rig.scarfNodes[i].y);
    }
    g.stroke({ width: 3.4 * s, color: activeAuraColor, alpha: 0.98, cap: 'round', join: 'round' });

    glowG.moveTo(rig.scarfNodes[0].x, rig.scarfNodes[0].y);
    for (let i = 1; i < rig.scarfNodes.length; i++) {
      glowG.lineTo(rig.scarfNodes[i].x, rig.scarfNodes[i].y);
    }
    glowG.stroke({ width: 6.8 * s, color: activeAuraColor, alpha: 0.42 * glowIntensity, cap: 'round' });
  } else if (appearance.archetype === 'brute') {
    g.moveTo(head.x - 4 * s, head.y - 5 * s);
    g.lineTo(head.x - 9 * s, head.y - 14 * s);
    g.moveTo(head.x + 4 * s, head.y - 5 * s);
    g.lineTo(head.x + 9 * s, head.y - 14 * s);
    g.stroke({ width: 5.4 * s, color: inkCol, alpha: 0.9, cap: 'round' });
    g.moveTo(head.x - 4 * s, head.y - 5 * s);
    g.lineTo(head.x - 9 * s, head.y - 14 * s);
    g.moveTo(head.x + 4 * s, head.y - 5 * s);
    g.lineTo(head.x + 9 * s, head.y - 14 * s);
    g.stroke({ width: 2.8 * s, color: appearance.glowColor, alpha: 1, cap: 'round' });
    g.circle(chest.x, chest.y, 4.5 * s).fill({ color: col });
  } else if (appearance.archetype === 'striker') {
    g.moveTo(head.x - facing * 2 * s, head.y - 1 * s);
    g.lineTo(head.x + facing * 8 * s, head.y - 2 * s);
    g.stroke({ width: 2.8 * s, color: appearance.glowColor, alpha: 1, cap: 'round' });
  } else if (
    appearance.archetype === 'hollow' ||
    appearance.archetype === 'dread_knight' ||
    appearance.archetype === 'gargoyle'
  ) {
    // Dark Souls demonic minions: jagged horns, ember eyes, tattered wings/greatsword
    const eyeCol = 0xff3b30;
    g.circle(head.x + facing * 3.8 * s, head.y - 1 * s, 2.1 * s).fill({ color: eyeCol });
    glowG.circle(head.x + facing * 3.8 * s, head.y - 1 * s, 4.5 * s).fill({ color: eyeCol, alpha: 0.72 * glowIntensity });
    g.moveTo(head.x - 3 * s, head.y - 6 * s).lineTo(head.x - 10 * s, head.y - 17 * s);
    g.moveTo(head.x + 3 * s, head.y - 6 * s).lineTo(head.x + 10 * s, head.y - 17 * s);
    g.stroke({ width: 2.6 * s, color: appearance.glowColor, alpha: 0.95, cap: 'round' });

    if (appearance.archetype === 'gargoyle') {
      // Demon bat wings
      for (const side of [-1, 1] as const) {
        g.poly([
          chest.x, chest.y,
          chest.x + side * 26 * s, chest.y - 22 * s,
          chest.x + side * 20 * s, chest.y + 4 * s,
        ]).stroke({ width: 2.4 * s, color: inkCol, alpha: 0.95 });
        g.poly([
          chest.x, chest.y,
          chest.x + side * 26 * s, chest.y - 22 * s,
          chest.x + side * 20 * s, chest.y + 4 * s,
        ]).fill({ color: 0x3b0764, alpha: 0.85 });
      }
    } else if (appearance.archetype === 'dread_knight') {
      // Heavy iron greatsword + spiked pauldrons
      const fh = frontArm.end;
      const fe = frontArm.mid;
      const bladeAngle = Math.atan2(fh.y - fe.y, fh.x - fe.x) - facing * 0.25;
      const tipX = fh.x + Math.cos(bladeAngle) * 38 * s;
      const tipY = fh.y + Math.sin(bladeAngle) * 38 * s;
      g.moveTo(fh.x, fh.y).lineTo(tipX, tipY);
      g.stroke({ width: 7.5 * s, color: inkCol, alpha: 0.95, cap: 'round' });
      g.moveTo(fh.x, fh.y).lineTo(tipX, tipY);
      g.stroke({ width: 4.5 * s, color: 0x94a3b8, alpha: 0.96, cap: 'round' });
    }
  }

  if (appearance.archetype === 'boss' || appearance.bossAccessory) {
    const acc = appearance.bossAccessory;
    if (acc === 'astral_architect') {
      // 5 Braided Iridescent Sine-Wave Ribbons (#3b82f6 -> #60a5fa -> #f8fafc -> #fde68a -> #f4b6d2)
      const ribbonCols = [0x3b82f6, 0x60a5fa, 0xf8fafc, 0xfde68a, 0xf4b6d2];
      const ribbonSpan = 48 * s;
      for (let ri = 0; ri < 5; ri++) {
        const yOff = (ri - 2) * 4.2 * s;
        const phase = ri * ((Math.PI * 2) / 5) + time * 5.2;
        const pts: { x: number; y: number }[] = [];
        for (let si = 0; si <= 16; si++) {
          const t = si / 16;
          const rx = chest.x + (t - 0.5) * 2 * ribbonSpan;
          const braidMask = Math.exp(-Math.pow((t - 0.5) * 3.0, 2));
          const spreadY = yOff * (1 - braidMask * 0.72);
          const waveY = Math.sin(t * Math.PI * 4.5 + phase) * (6.2 * braidMask + 1.4) * s;
          pts.push({ x: rx, y: chest.y + 4 * s + spreadY + waveY });
        }
        g.moveTo(pts[0].x, pts[0].y);
        for (let si = 1; si < pts.length; si++) {
          g.lineTo(pts[si].x, pts[si].y);
        }
        g.stroke({ width: 1.9 * s, color: ribbonCols[ri], alpha: 0.88, cap: 'round', join: 'round' });
        glowG.moveTo(pts[0].x, pts[0].y);
        for (let si = 1; si < pts.length; si++) {
          glowG.lineTo(pts[si].x, pts[si].y);
        }
        glowG.stroke({ width: 3.4 * s, color: ribbonCols[ri], alpha: 0.34 * glowIntensity, cap: 'round' });
      }
    } else {
      // Flowing boss cape (black-outlined)
      g.moveTo(rig.scarfNodes[0].x, rig.scarfNodes[0].y + 8 * s);
      for (let i = 1; i < rig.scarfNodes.length; i++) {
        g.lineTo(rig.scarfNodes[i].x, rig.scarfNodes[i].y + 8 * s + i * 2.5);
      }
      g.stroke({ width: 8.5 * s, color: inkCol, alpha: 0.92, cap: 'round', join: 'round' });
      g.moveTo(rig.scarfNodes[0].x, rig.scarfNodes[0].y + 8 * s);
      for (let i = 1; i < rig.scarfNodes.length; i++) {
        g.lineTo(rig.scarfNodes[i].x, rig.scarfNodes[i].y + 8 * s + i * 2.5);
      }
      g.stroke({ width: 5 * s, color: appearance.glowColor, alpha: 0.88, cap: 'round', join: 'round' });
    }

    if (acc === 'devil_wings') {
      // Ironmouse: Pink bat wings + twin devil horns
      for (const side of [-1, 1] as const) {
        g.poly([
          chest.x, chest.y,
          chest.x + side * 32 * s, chest.y - 24 * s,
          chest.x + side * 24 * s, chest.y + 8 * s,
        ]).fill({ color: 0xec4899, alpha: 0.85 });
      }
      g.moveTo(head.x - 4 * s, head.y - 7 * s).lineTo(head.x - 9 * s, head.y - 18 * s);
      g.moveTo(head.x + 4 * s, head.y - 7 * s).lineTo(head.x + 9 * s, head.y - 18 * s);
      g.stroke({ width: 3.2 * s, color: 0xf472b6, alpha: 1, cap: 'round' });
    } else if (acc === 'cyber_dragon') {
      // Zentreya: Dragon horns + glowing orange visor + tail
      g.moveTo(head.x - 5 * s, head.y - 6 * s).lineTo(head.x - 14 * s, head.y - 20 * s);
      g.moveTo(head.x + 5 * s, head.y - 6 * s).lineTo(head.x + 14 * s, head.y - 20 * s);
      g.stroke({ width: 3.2 * s, color: 0xf97316, alpha: 1, cap: 'round' });
      g.moveTo(head.x - facing * 2 * s, head.y - 1 * s).lineTo(head.x + facing * 9 * s, head.y - 2 * s);
      g.stroke({ width: 3 * s, color: 0xfef08a, alpha: 1, cap: 'round' });
    } else if (acc === 'orca_fins') {
      // Shylily: Sleek black & white orca fins
      g.poly([head.x - 7 * s, head.y - 6 * s, head.x - 13 * s, head.y - 20 * s, head.x - 1 * s, head.y - 9 * s]).fill({ color: 0x0f172a });
      g.poly([head.x + 7 * s, head.y - 6 * s, head.x + 13 * s, head.y - 20 * s, head.x + 1 * s, head.y - 9 * s]).fill({ color: 0x38bdf8 });
    } else if (acc === 'bald_crown_greatsword') {
      // Asmongold: Shiny bald head glint + crooked gold crown + giant greatsword
      g.beginPath().arc(head.x - 2 * s, head.y - 3 * s, 4 * s, -2.5, -0.7).stroke({ width: 2 * s, color: 0xffffff, alpha: 0.95 });
      g.poly([
        head.x - 6 * s, head.y - 8 * s,
        head.x - 7 * s, head.y - 16 * s,
        head.x - 2 * s, head.y - 11 * s,
        head.x + 1 * s, head.y - 18 * s,
        head.x + 6 * s, head.y - 10 * s,
      ]).fill({ color: 0xfacc15 });
      if (appearance.archetype !== 'player') {
        const fh = frontArm.end;
        g.moveTo(fh.x, fh.y).lineTo(fh.x + facing * 44 * s, fh.y - 24 * s);
        g.stroke({ width: 5.5 * s, color: 0xe2e8f0, alpha: 0.95, cap: 'round' });
      }
    } else if (acc === 'fedora_chain') {
      // Lord Kebun: Fedora brim + gold chain
      g.moveTo(head.x - 12 * s, head.y - 7 * s).lineTo(head.x + 12 * s, head.y - 7 * s);
      g.stroke({ width: 2.8 * s, color: 0xf43f5e, alpha: 1, cap: 'round' });
      g.rect(head.x - 7 * s, head.y - 15 * s, 14 * s, 8 * s).fill({ color: 0x1e293b });
      g.circle(chest.x, chest.y + 4 * s, 3.2 * s).stroke({ width: 2 * s, color: 0xfacc15 });
    } else if (acc === 'shades_rooster') {
      // Buddha: Sunglasses + red rooster crest
      g.rect(head.x + facing * 1 * s, head.y - 3.5 * s, facing * 7 * s, 3.5 * s).fill({ color: 0x090d14 });
      g.poly([
        head.x - 4 * s, head.y - 8 * s,
        head.x - 2 * s, head.y - 17 * s,
        head.x + 2 * s, head.y - 14 * s,
        head.x + 5 * s, head.y - 18 * s,
        head.x + 6 * s, head.y - 8 * s,
      ]).fill({ color: 0xef4444 });
    } else if (acc === 'peanut_shell') {
      // BurntPeanut: Golden peanut shell crest + goofy wide eyes
      g.ellipse(head.x, head.y - 11 * s, 6.5 * s, 8.5 * s).fill({ color: 0xd97706 });
      g.circle(head.x + facing * 2 * s, head.y - 2 * s, 2.5 * s).fill({ color: 0xffffff });
      g.circle(head.x + facing * 5.2 * s, head.y - 2 * s, 2.5 * s).fill({ color: 0xffffff });
    } else if (acc === 'abyss_demon_lord' || acc === 'abyss_gatekeeper' || acc === 'abyss_executioner') {
      // Dark Souls bosses: huge curved obsidian horns + demon wings + flaming greatsword
      g.moveTo(head.x - 5 * s, head.y - 6 * s).lineTo(head.x - 16 * s, head.y - 24 * s);
      g.moveTo(head.x + 5 * s, head.y - 6 * s).lineTo(head.x + 16 * s, head.y - 24 * s);
      g.stroke({ width: 3.8 * s, color: appearance.glowColor, alpha: 1, cap: 'round' });
      g.circle(head.x + facing * 3.8 * s, head.y - 1 * s, 2.5 * s).fill({ color: 0xfef08a });
      if (acc === 'abyss_demon_lord') {
        for (const side of [-1, 1] as const) {
          g.poly([
            chest.x, chest.y,
            chest.x + side * 42 * s, chest.y - 34 * s,
            chest.x + side * 30 * s, chest.y + 12 * s,
          ]).fill({ color: 0x7f1d1d, alpha: 0.9 });
        }
      }
      if (appearance.archetype !== 'player') {
        const fh = frontArm.end;
        const fe = frontArm.mid;
        const ba = Math.atan2(fh.y - fe.y, fh.x - fe.x) - facing * 0.2;
        g.moveTo(fh.x, fh.y).lineTo(fh.x + Math.cos(ba) * 46 * s, fh.y + Math.sin(ba) * 46 * s);
        g.stroke({ width: 5.8 * s, color: 0xfef2f2, alpha: 0.96, cap: 'round' });
        glowG.moveTo(fh.x, fh.y).lineTo(fh.x + Math.cos(ba) * 46 * s, fh.y + Math.sin(ba) * 46 * s);
        glowG.stroke({ width: 10 * s, color: appearance.glowColor, alpha: 0.65 * glowIntensity, cap: 'round' });
      }
    } else if (acc === 'astral_architect') {
      // Astral Architect crest spikes + warm cream-gold 4-pointed concave diamond star halo & chest core
      const crest = [
        head.x - facing * 6 * s, head.y - 5 * s,
        head.x - facing * 13 * s, head.y - 16 * s,
        head.x - facing * 2 * s, head.y - 10 * s,
        head.x + facing * 1 * s, head.y - 19 * s,
        head.x + facing * 6 * s, head.y - 9 * s,
        head.x + facing * 11 * s, head.y - 13 * s,
        head.x + facing * 7 * s, head.y - 4 * s,
      ];
      g.poly(crest).stroke({ width: 2.6 * s, color: inkCol, alpha: 0.92, join: 'round' });
      g.poly(crest).fill({ color: 0xf8fafc, alpha: 0.96 });
      glowG.poly(crest).fill({ color: 0x60a5fa, alpha: 0.55 * glowIntensity });

      // Crisp 4-pointed star halo floating above head + chest core star
      const drawStar = (cx: number, cy: number, r: number, outerCol: number, innerCol: number) => {
        const m = r * 0.25;
        const outerPts = [
          cx, cy - r,
          cx + m, cy - m,
          cx + r, cy,
          cx + m, cy + m,
          cx, cy + r,
          cx - m, cy + m,
          cx - r, cy,
          cx - m, cy - m,
        ];
        glowG.poly(outerPts).fill({ color: outerCol, alpha: 0.72 * glowIntensity });
        g.poly(outerPts).fill({ color: outerCol }).stroke({ width: 1.4 * s, color: inkCol, alpha: 0.9 });
        const ri = r * 0.48;
        const mi = ri * 0.25;
        g.poly([
          cx, cy - ri,
          cx + mi, cy - mi,
          cx + ri, cy,
          cx + mi, cy + mi,
          cx, cy + ri,
          cx - mi, cy + mi,
          cx - ri, cy,
          cx - mi, cy - mi,
        ]).fill({ color: innerCol });
      };
      const starY = head.y - 25 * s - Math.sin(time * 4) * 1.8 * s;
      drawStar(head.x + facing * 1 * s, starY, 9.2 * s, 0xfde68a, 0xffffff);
      drawStar(chest.x, chest.y + 5 * s, 4.6 * s, 0xfde68a, 0xffffff);
    } else if (acc === 'kai_crown') {
      g.poly([
        head.x - 9 * s, head.y - 7 * s,
        head.x - 7 * s, head.y - 17 * s,
        head.x, head.y - 12 * s,
        head.x + 7 * s, head.y - 17 * s,
        head.x + 9 * s, head.y - 7 * s,
      ]).fill({ color: 0xfacc15 }).stroke({ width: 1.6 * s, color: inkCol });
      g.circle(chest.x, chest.y + 5 * s, 4 * s).stroke({ width: 2.2 * s, color: 0xfacc15 });
    } else if (acc === 'ninja_headband') {
      g.rect(head.x - 9 * s, head.y - 9 * s, 18 * s, 4 * s).fill({ color: 0x06b6d4 });
      g.moveTo(head.x - facing * 8 * s, head.y - 7 * s)
        .lineTo(head.x - facing * 22 * s, head.y - 12 * s + Math.sin(time * 9) * 3 * s)
        .stroke({ width: 3 * s, color: 0x38bdf8, cap: 'round' });
    } else if (acc === 'pewdie_wave') {
      g.rect(head.x - 9 * s, head.y - 9 * s, 18 * s, 4.5 * s).fill({ color: 0xef4444 });
      g.beginPath().arc(head.x, head.y - 2 * s, 10.5 * s, Math.PI, Math.PI * 2).stroke({ width: 2.8 * s, color: 0x09090b });
    } else if (acc === 'mark_stache') {
      g.beginPath().arc(head.x, head.y - 2 * s, 11 * s, Math.PI, Math.PI * 2).stroke({ width: 3 * s, color: 0x1e293b });
      g.ellipse(head.x + facing * 3 * s, head.y + 2.5 * s, 5.5 * s, 2.2 * s).fill({ color: 0xf43f5e });
    } else if (acc === 'jack_eye') {
      const eyeX = head.x - facing * 16 * s;
      const eyeY = head.y - 14 * s + Math.sin(time * 5) * 2.5 * s;
      glowG.circle(eyeX, eyeY, 8 * s).fill({ color: 0x22c55e, alpha: 0.65 * glowIntensity });
      g.circle(eyeX, eyeY, 5.5 * s).fill({ color: 0xf8fafc }).stroke({ width: 1.5 * s, color: inkCol });
      g.circle(eyeX + facing * 1.2 * s, eyeY, 2.8 * s).fill({ color: 0x16a34a });
    } else if (acc === 'valky_wings') {
      for (const side of [-1, 1] as const) {
        g.poly([
          chest.x, chest.y,
          chest.x + side * 26 * s, chest.y - 20 * s,
          chest.x + side * 19 * s, chest.y + 6 * s,
        ]).fill({ color: 0xf43f5e, alpha: 0.88 });
      }
      g.poly([head.x - 7 * s, head.y - 8 * s, head.x, head.y - 15 * s, head.x + 7 * s, head.y - 8 * s]).fill({ color: 0xfacc15 });
    } else if (acc === 'poki_halo') {
      g.poly([head.x - 9 * s, head.y - 6 * s, head.x - 12 * s, head.y - 16 * s, head.x - 3 * s, head.y - 8 * s]).fill({ color: 0x2dd4bf });
      g.poly([head.x + 9 * s, head.y - 6 * s, head.x + 12 * s, head.y - 16 * s, head.x + 3 * s, head.y - 8 * s]).fill({ color: 0x2dd4bf });
      g.ellipse(head.x, head.y - 19 * s, 9 * s, 2.8 * s).stroke({ width: 2.2 * s, color: 0xfde047 });
    } else if (acc === 'ludwig_suit') {
      g.poly([chest.x - 2 * s, chest.y, chest.x + 2 * s, chest.y, chest.x + 3 * s, chest.y + 13 * s, chest.x, chest.y + 16 * s, chest.x - 3 * s, chest.y + 13 * s])
        .fill({ color: 0xef4444 });
      g.poly([head.x - 6 * s, head.y - 7 * s, head.x + facing * 7 * s, head.y - 15 * s, head.x + 7 * s, head.y - 7 * s]).fill({ color: 0x78350f });
    } else if (acc === 'tyler_headset') {
      g.beginPath().arc(head.x, head.y - 1 * s, 11.5 * s, Math.PI, Math.PI * 2).stroke({ width: 3.6 * s, color: 0xdc2626 });
      g.circle(head.x - 9 * s, head.y, 4 * s).fill({ color: 0xdc2626 });
      g.circle(head.x + 9 * s, head.y, 4 * s).fill({ color: 0xdc2626 });
    } else if (acc === 'shroud_visor') {
      g.roundRect(head.x + facing * 1 * s - 7 * s, head.y - 4 * s, 14 * s, 4.5 * s, 2 * s).fill({ color: 0x38bdf8 });
      glowG.roundRect(head.x + facing * 1 * s - 8 * s, head.y - 4 * s, 16 * s, 5 * s, 2 * s).fill({ color: 0x38bdf8, alpha: 0.65 * glowIntensity });
    } else if (acc === 'tim_crown') {
      g.poly([head.x - 8 * s, head.y - 7 * s, head.x - 5 * s, head.y - 16 * s, head.x, head.y - 12 * s, head.x + 5 * s, head.y - 16 * s, head.x + 8 * s, head.y - 7 * s])
        .fill({ color: 0xe2e8f0 });
      g.poly([head.x - 3 * s, head.y + 4 * s, head.x + facing * 5 * s, head.y + 4 * s, head.x + facing * 2 * s, head.y + 11 * s])
        .fill({ color: 0xf97316 });
    } else if (acc === 'jerma_mask') {
      g.circle(head.x + facing * 2 * s, head.y, 7.2 * s).fill({ color: 0xf8fafc }).stroke({ width: 1.5 * s, color: inkCol });
      g.beginPath().arc(head.x + facing * 2 * s, head.y + 1 * s, 4.2 * s, 0.2, Math.PI - 0.2).stroke({ width: 1.8 * s, color: 0x84cc16 });
    } else if (acc === 'doc_mullet_shades') {
      // Slick black mullet + red tactical vest trim + Google Prototype Scopes
      g.poly([head.x - facing * 8 * s, head.y - 6 * s, head.x - facing * 15 * s, head.y + 10 * s, head.x - facing * 4 * s, head.y + 8 * s]).fill({ color: 0x09090b });
      g.rect(head.x + facing * 1 * s - 7 * s, head.y - 4 * s, 14 * s, 4.5 * s).fill({ color: 0xef4444 }).stroke({ width: 1.2 * s, color: 0x09090b });
    } else if (acc === 'hasan_shades') {
      g.roundRect(head.x + facing * 1 * s - 6.5 * s, head.y - 3.5 * s, 13 * s, 4 * s, 1.5 * s).fill({ color: 0x18181b });
      g.poly([chest.x - 4 * s, chest.y + 2 * s, chest.x + 4 * s, chest.y + 2 * s, chest.x + 5 * s, chest.y + 12 * s, chest.x - 5 * s, chest.y + 12 * s]).fill({ color: 0xfef08a, alpha: 0.7 });
    } else if (acc === 'miz_box') {
      g.rect(head.x - 9 * s, head.y - 16 * s, 18 * s, 11 * s).fill({ color: 0xfbbf24 }).stroke({ width: 1.6 * s, color: inkCol });
      g.circle(head.x, head.y - 10.5 * s, 2.2 * s).fill({ color: 0xffffff });
    } else if (acc === 'soda_beanie') {
      g.beginPath().arc(head.x, head.y - 3 * s, 9.5 * s, Math.PI, Math.PI * 2).fill({ color: 0xa855f7 });
      g.rect(head.x - 9.5 * s, head.y - 6 * s, 19 * s, 3.5 * s).fill({ color: 0x22d3ee });
    } else if (acc === 'lirik_cat_ears' || acc === 'filian_cat_ears') {
      const earCol = acc === 'lirik_cat_ears' ? 0x6366f1 : 0xf8fafc;
      const innerCol = acc === 'lirik_cat_ears' ? 0xfbbf24 : 0xf472b6;
      g.poly([head.x - 8 * s, head.y - 6 * s, head.x - 11 * s, head.y - 17 * s, head.x - 2 * s, head.y - 8 * s]).fill({ color: earCol });
      g.poly([head.x + 8 * s, head.y - 6 * s, head.x + 11 * s, head.y - 17 * s, head.x + 2 * s, head.y - 8 * s]).fill({ color: earCol });
      g.circle(head.x - 7 * s, head.y - 11 * s, 2 * s).fill({ color: innerCol });
      g.circle(head.x + 7 * s, head.y - 11 * s, 2 * s).fill({ color: innerCol });
    } else if (acc === 'summit_bandana') {
      g.beginPath().arc(head.x, head.y - 2 * s, 10 * s, Math.PI, Math.PI * 2).fill({ color: 0x1d4ed8 });
      g.rect(head.x - 4 * s, head.y - 10 * s, 14 * s, 3.2 * s).fill({ color: 0x93c5fd });
    } else if (acc === 'nick_helm') {
      g.poly([head.x - 7 * s, head.y - 8 * s, head.x, head.y - 20 * s, head.x + 7 * s, head.y - 8 * s]).fill({ color: 0x16a34a }).stroke({ width: 1.4 * s, color: 0xfef08a });
    } else if (acc === 'sykkuno_sprout') {
      g.moveTo(head.x, head.y - 8 * s).lineTo(head.x, head.y - 18 * s).stroke({ width: 2.2 * s, color: 0x22c55e });
      g.ellipse(head.x - 4 * s, head.y - 18 * s, 4.5 * s, 2.2 * s).fill({ color: 0x4ade80 });
      g.ellipse(head.x + 4 * s, head.y - 18 * s, 4.5 * s, 2.2 * s).fill({ color: 0x4ade80 });
    } else if (acc === 'toast_mask') {
      g.roundRect(head.x - 7 * s, head.y - 7 * s, 14 * s, 14 * s, 3 * s).fill({ color: 0xd97706 }).stroke({ width: 1.8 * s, color: 0xfde047 });
      g.roundRect(head.x + facing * 1 * s - 4 * s, head.y - 3 * s, 8 * s, 3 * s, 1 * s).fill({ color: 0x09090b });
    } else if (acc === 'emiru_ribbon') {
      g.poly([head.x - 10 * s, head.y - 10 * s, head.x, head.y - 6 * s, head.x - 9 * s, head.y - 2 * s]).fill({ color: 0xf472b6 });
      g.poly([head.x + 10 * s, head.y - 10 * s, head.x, head.y - 6 * s, head.x + 9 * s, head.y - 2 * s]).fill({ color: 0xf472b6 });
      g.circle(head.x, head.y - 6 * s, 3 * s).fill({ color: 0xc084fc });
    } else if (acc === 'fuslie_guitar') {
      g.moveTo(chest.x - 10 * s, chest.y + 12 * s).lineTo(chest.x + 14 * s, chest.y - 14 * s).stroke({ width: 3.5 * s, color: 0xfb7185 });
      g.ellipse(chest.x - 8 * s, chest.y + 12 * s, 7 * s, 5 * s).fill({ color: 0xfde047 });
    } else if (acc === 'tarik_trophy' || acc === 'doki_dragoon') {
      const col = acc === 'tarik_trophy' ? 0x38bdf8 : 0xfacc15;
      g.poly([head.x - 6 * s, head.y - 9 * s, head.x - 8 * s, head.y - 19 * s, head.x + 8 * s, head.y - 19 * s, head.x + 6 * s, head.y - 9 * s]).fill({ color: col }).stroke({ width: 1.5 * s, color: inkCol });
    } else if (acc === 'tenz_katana_aura' || acc === 'cory_samurai_mask') {
      const auraCol = acc === 'tenz_katana_aura' ? 0x38bdf8 : 0xfacc15;
      g.moveTo(chest.x - facing * 12 * s, chest.y + 14 * s).lineTo(chest.x + facing * 12 * s, chest.y - 20 * s).stroke({ width: 3 * s, color: auraCol });
      g.rect(head.x - 7 * s, head.y - 2 * s, 14 * s, 6 * s).fill({ color: 0x1e293b });
    } else if (acc === 'vine_shroom') {
      g.beginPath().arc(head.x, head.y - 9 * s, 10.5 * s, Math.PI, Math.PI * 2).fill({ color: 0x22c55e }).stroke({ width: 1.5 * s, color: inkCol });
      g.circle(head.x - 4 * s, head.y - 13 * s, 2.2 * s).fill({ color: 0xf8fafc });
      g.circle(head.x + 4 * s, head.y - 12 * s, 2 * s).fill({ color: 0xf8fafc });
    } else if (acc === 'nl_egg_shades' || acc === 'moon_bald_halo') {
      const shineCol = acc === 'nl_egg_shades' ? 0xfef08a : 0xa855f7;
      glowG.circle(head.x, head.y - 3 * s, 13 * s).fill({ color: shineCol, alpha: 0.55 * glowIntensity });
      g.roundRect(head.x + facing * 1 * s - 6 * s, head.y - 3.5 * s, 12 * s, 3.8 * s, 1.5 * s).fill({ color: 0x09090b });
    } else if (acc === 'dunkey_cap') {
      g.beginPath().arc(head.x, head.y - 3 * s, 9.5 * s, Math.PI, Math.PI * 2).fill({ color: 0xec4899 });
      g.rect(head.x + facing * 2 * s - 5 * s, head.y - 5 * s, 12 * s, 2.8 * s).fill({ color: 0xfacc15 });
    } else if (acc === 'calli_scythe_horns') {
      g.poly([head.x - 6 * s, head.y - 7 * s, head.x - 13 * s, head.y - 19 * s, head.x - 2 * s, head.y - 9 * s]).fill({ color: 0xf43f5e });
      g.poly([head.x + 6 * s, head.y - 7 * s, head.x + 13 * s, head.y - 19 * s, head.x + 2 * s, head.y - 9 * s]).fill({ color: 0xf43f5e });
      g.ellipse(head.x, head.y - 16 * s, 8 * s, 2.5 * s).stroke({ width: 2 * s, color: 0xfda4af });
    } else if (acc === 'gura_trident_fin') {
      g.beginPath().arc(head.x, head.y - 2 * s, 10 * s, Math.PI, Math.PI * 2).fill({ color: 0x38bdf8 });
      g.poly([chest.x - facing * 4 * s, chest.y + 6 * s, chest.x - facing * 18 * s, chest.y - 2 * s, chest.x - facing * 4 * s, chest.y + 14 * s]).fill({ color: 0x0284c7 });
    } else if (acc === 'connor_crown' || acc === 'techno_pig_crown') {
      const crownCol = 0xfacc15;
      g.poly([head.x - 8 * s, head.y - 8 * s, head.x - 6 * s, head.y - 18 * s, head.x, head.y - 13 * s, head.x + 6 * s, head.y - 18 * s, head.x + 8 * s, head.y - 8 * s])
        .fill({ color: crownCol }).stroke({ width: 1.5 * s, color: inkCol });
      if (acc === 'techno_pig_crown') {
        g.ellipse(head.x + facing * 4 * s, head.y + 1 * s, 4.2 * s, 3 * s).fill({ color: 0xf472b6 });
      }
    } else if (acc === 'max_arcade_visor') {
      g.roundRect(head.x + facing * 1 * s - 7 * s, head.y - 4 * s, 14 * s, 4.5 * s, 2 * s).fill({ color: 0xf97316 });
      glowG.roundRect(head.x + facing * 1 * s - 8 * s, head.y - 4 * s, 16 * s, 5 * s, 2 * s).fill({ color: 0xfde047, alpha: 0.65 * glowIntensity });
    } else if (acc === 'jynxzi_sledge' || acc === 'cohh_paladin_crest') {
      const crestCol = acc === 'jynxzi_sledge' ? 0x38bdf8 : 0x10b981;
      g.poly([head.x - 6 * s, head.y - 8 * s, head.x, head.y - 21 * s, head.x + 6 * s, head.y - 8 * s]).fill({ color: crestCol }).stroke({ width: 1.4 * s, color: 0xfde047 });
    } else if (acc === 'vsauce_eyebrows') {
      g.rect(head.x - 7 * s, head.y - 6 * s, 6 * s, 2.2 * s).fill({ color: 0xfef08a });
      g.rect(head.x + 1 * s, head.y - 7.5 * s, 6 * s, 2.2 * s).fill({ color: 0xfef08a });
      g.circle(head.x + facing * 3 * s, head.y - 1 * s, 3.2 * s).stroke({ width: 1.6 * s, color: 0x2dd4bf });
    } else {
      // Default crown horns for creator bosses
      g.moveTo(head.x - 5 * s, head.y - 6 * s);
      g.lineTo(head.x - 12 * s, head.y - 18 * s);
      g.moveTo(head.x + 5 * s, head.y - 6 * s);
      g.lineTo(head.x + 12 * s, head.y - 18 * s);
      g.stroke({ width: 3 * s, color: appearance.glowColor, alpha: 1, cap: 'round' });
      g.circle(head.x + facing * 3.5 * s, head.y - 1 * s, 2.4 * s).fill({ color: appearance.glowColor });
    }
  }

  // Equipped Melee & Ranged Weapons for players
  if (appearance.archetype === 'player') {
    const mw = appearance.meleeWeapon ?? 'sword';
    const rw = appearance.rangedWeapon ?? 'dual_handguns';
    const shootingNow = (appearance.gunFlashTimer ?? 0) > 0;
    const isMeleeSwinging =
      action === 'light1' ||
      action === 'light2' ||
      action === 'light3' ||
      action === 'heavy' ||
      action === 'airSlam' ||
      action === 'riposte';
    const fh = frontArm.end;
    const fe = frontArm.mid;
    const bh = backArm.end;
    const be = backArm.mid;
    const handAngle = Math.atan2(fh.y - fe.y, fh.x - fe.x);
    const backAngle = Math.atan2(bh.y - be.y, bh.x - be.x);

    if (action === 'flask') {
      // Glowing amber Crimson Estus Flask held up near mouth
      g.circle(fh.x, fh.y - 4 * s, 5.5 * s).fill({ color: 0xf59e0b, alpha: 0.96 });
      g.circle(fh.x, fh.y - 4 * s, 5.5 * s).stroke({ width: 2.2 * s, color: inkCol });
      glowG.circle(fh.x, fh.y - 4 * s, 12 * s).fill({ color: 0xfbbf24, alpha: 0.72 * glowIntensity });
    } else if (shootingNow && !appearance.isDarkSouls) {
      // Draw ranged weapon aim & bright muzzle flash
      const muzzleDist =
        rw === 'railgun' || rw === 'beam_laser'
          ? 30 * s
          : rw === 'plasma_cannon' || rw === 'fast_shotgun' || rw === 'flamethrower'
            ? 26 * s
            : rw === 'machine_gun'
              ? 24 * s
              : rw === 'shuriken_fan'
                ? 10 * s
                : 14 * s;
      const mx = fh.x + facing * muzzleDist;
      const my = fh.y - 2 * s;
      const barrelColor =
        rw === 'railgun'
          ? 0x38bdf8
          : rw === 'plasma_cannon'
            ? 0xc084fc
            : rw === 'flamethrower'
              ? 0xf97316
              : rw === 'beam_laser'
                ? 0x4ade80
                : 0xe2e8f0;

      if (rw === 'shuriken_fan') {
        g.circle(mx, my, 5.5 * s).stroke({ width: 2.2 * s, color: 0x38bdf8 });
      } else {
        g.moveTo(fh.x, fh.y - 2 * s).lineTo(mx, my);
        g.stroke({
          width:
            (rw === 'plasma_cannon'
              ? 6.2
              : rw === 'fast_shotgun' || rw === 'flamethrower'
                ? 4.6
                : rw === 'railgun' || rw === 'beam_laser'
                  ? 4.2
                  : rw === 'machine_gun'
                    ? 3.8
                    : 3.0) * s,
          color: barrelColor,
          alpha: 0.98,
          cap: 'round',
        });
      }

      if (rw === 'dual_handguns') {
        const bmx = bh.x + facing * 13 * s;
        const bmy = bh.y - 2 * s;
        g.moveTo(bh.x, bh.y - 2 * s).lineTo(bmx, bmy);
        g.stroke({ width: 2.8 * s, color: 0xe2e8f0, alpha: 0.92, cap: 'round' });
        glowG.circle(bmx, bmy, 7 * s).fill({ color: 0xfef08a, alpha: 0.72 * glowIntensity });
      }

      const flashColor =
        rw === 'plasma_cannon'
          ? 0xe879f9
          : rw === 'railgun'
            ? 0x38bdf8
            : rw === 'flamethrower'
              ? 0xf97316
              : rw === 'beam_laser'
                ? 0x4ade80
                : 0xfef08a;
      glowG.circle(mx, my, (rw === 'plasma_cannon' ? 13 : 9) * s).fill({ color: flashColor, alpha: 0.85 * glowIntensity });
      glowG.moveTo(mx, my).lineTo(mx + facing * (rw === 'beam_laser' || rw === 'railgun' ? 22 : 14) * s, my);
      glowG.stroke({ width: 3.2 * s, color: flashColor, alpha: 0.78 * glowIntensity, cap: 'round' });
    } else if (mw === 'sword') {
      const bladeAngle = isMeleeSwinging ? handAngle - facing * 0.15 : handAngle - facing * 0.45;
      const tipX = fh.x + Math.cos(bladeAngle) * 34 * s;
      const tipY = fh.y + Math.sin(bladeAngle) * 34 * s;
      g.moveTo(fh.x, fh.y).lineTo(tipX, tipY);
      g.stroke({ width: 5.6 * s, color: inkCol, alpha: 0.95, cap: 'round' });
      g.moveTo(fh.x, fh.y).lineTo(tipX, tipY);
      g.stroke({ width: 2.8 * s, color: 0xf8fafc, alpha: 0.98, cap: 'round' });
      glowG.moveTo(fh.x, fh.y).lineTo(tipX, tipY);
      glowG.stroke({ width: 6.2 * s, color: activeAuraColor, alpha: (isMeleeSwinging ? 0.85 : 0.42) * glowIntensity, cap: 'round' });
      const gx = Math.cos(bladeAngle + Math.PI / 2) * 5.5 * s;
      const gy = Math.sin(bladeAngle + Math.PI / 2) * 5.5 * s;
      g.moveTo(fh.x - gx, fh.y - gy).lineTo(fh.x + gx, fh.y + gy);
      g.stroke({ width: 2.4 * s, color: activeAuraColor, alpha: 0.95, cap: 'round' });
    } else if (mw === 'staff') {
      const staffAngle = isMeleeSwinging
        ? action === 'light3'
          ? time * 26 * facing
          : handAngle
        : -0.55 * facing;
      const halfLen = 28 * s;
      const ax = fh.x - Math.cos(staffAngle) * halfLen * 0.72;
      const ay = fh.y - Math.sin(staffAngle) * halfLen * 0.72;
      const bx = fh.x + Math.cos(staffAngle) * halfLen * 1.15;
      const by = fh.y + Math.sin(staffAngle) * halfLen * 1.15;
      g.moveTo(ax, ay).lineTo(bx, by);
      g.stroke({ width: 6.2 * s, color: inkCol, alpha: 0.95, cap: 'round' });
      g.moveTo(ax, ay).lineTo(bx, by);
      g.stroke({ width: 3.2 * s, color: 0xe2e8f0, alpha: 0.96, cap: 'round' });
      glowG.moveTo(ax, ay).lineTo(bx, by);
      glowG.stroke({ width: 6.5 * s, color: activeAuraColor, alpha: (isMeleeSwinging ? 0.8 : 0.36) * glowIntensity, cap: 'round' });
      glowG.circle(ax, ay, 4.2 * s).fill({ color: activeAuraColor, alpha: 0.85 * glowIntensity });
      glowG.circle(bx, by, 4.8 * s).fill({ color: activeAuraColor, alpha: 0.9 * glowIntensity });
    } else if (mw === 'umbrella') {
      const isBroom = Boolean(appearance.isBroom || appearance.bossAccessory === 'astral_architect');
      const openCanopy = isMeleeSwinging || action === 'fall' || action === 'block';
      if (isBroom) {
        const broomAngle =
          isMeleeSwinging && action === 'light3'
            ? time * 24 * facing
            : action === 'fall'
              ? -Math.PI / 2
              : openCanopy
                ? handAngle
                : handAngle + facing * 0.42;
        const gripBackX = fh.x - Math.cos(broomAngle) * 14 * s;
        const gripBackY = fh.y - Math.sin(broomAngle) * 14 * s;
        const collarX = fh.x + Math.cos(broomAngle) * 23 * s;
        const collarY = fh.y + Math.sin(broomAngle) * 23 * s;
        const tipX = fh.x + Math.cos(broomAngle) * 35 * s;
        const tipY = fh.y + Math.sin(broomAngle) * 35 * s;

        // Astral shaft aura & wooden broom handle
        glowG.moveTo(gripBackX, gripBackY).lineTo(collarX, collarY);
        glowG.stroke({
          width: 6.8 * s,
          color: isMeleeSwinging ? 0xfde68a : 0x60a5fa,
          alpha: (isMeleeSwinging ? 0.78 : 0.42) * glowIntensity,
          cap: 'round',
        });
        g.moveTo(gripBackX, gripBackY).lineTo(collarX, collarY);
        g.stroke({ width: 5.4 * s, color: inkCol, alpha: 0.96, cap: 'round' });
        g.moveTo(gripBackX, gripBackY).lineTo(collarX, collarY);
        g.stroke({ width: 2.8 * s, color: 0xb45309, alpha: 0.98, cap: 'round' });

        // Straw brush head & sky-blue collar ring
        const perp = broomAngle + Math.PI / 2;
        const cSpan = (openCanopy ? 6.5 : 5.2) * s;
        const tSpan = (openCanopy ? 14 : 10.5) * s;
        const cLx = collarX + Math.cos(perp) * cSpan;
        const cLy = collarY + Math.sin(perp) * cSpan;
        const cRx = collarX - Math.cos(perp) * cSpan;
        const cRy = collarY - Math.sin(perp) * cSpan;
        const tLx = tipX + Math.cos(perp) * tSpan;
        const tLy = tipY + Math.sin(perp) * tSpan;
        const tRx = tipX - Math.cos(perp) * tSpan;
        const tRy = tipY - Math.sin(perp) * tSpan;

        g.poly([cLx, cLy, tLx, tLy, tRx, tRy, cRx, cRy])
          .fill({ color: 0xfde68a, alpha: 0.96 })
          .stroke({ width: 2.2 * s, color: inkCol, alpha: 0.95 });
        glowG.poly([cLx, cLy, tLx, tLy, tRx, tRy, cRx, cRy]).fill({
          color: 0xfde68a,
          alpha: (isMeleeSwinging ? 0.65 : 0.32) * glowIntensity,
        });
        // Collar band & bristle seams
        g.moveTo(cLx, cLy).lineTo(cRx, cRy).stroke({ width: 3.2 * s, color: 0x60a5fa, cap: 'round' });
        for (const frac of [-0.45, 0, 0.45]) {
          const bx0 = collarX + Math.cos(perp) * cSpan * frac;
          const by0 = collarY + Math.sin(perp) * cSpan * frac;
          const bx1 = tipX + Math.cos(perp) * tSpan * frac * 0.9;
          const by1 = tipY + Math.sin(perp) * tSpan * frac * 0.9;
          g.moveTo(bx0, by0).lineTo(bx1, by1).stroke({ width: 1.3 * s, color: 0x92400e, alpha: 0.85 });
        }
      } else {
        const uAngle = openCanopy
          ? action === 'fall'
            ? -Math.PI / 2
            : handAngle
          : handAngle - facing * 0.25;
        const tipX = fh.x + Math.cos(uAngle) * 32 * s;
        const tipY = fh.y + Math.sin(uAngle) * 32 * s;
        g.moveTo(fh.x, fh.y).lineTo(tipX, tipY);
        g.stroke({ width: 5.2 * s, color: inkCol, alpha: 0.95, cap: 'round' });
        g.moveTo(fh.x, fh.y).lineTo(tipX, tipY);
        g.stroke({ width: 2.5 * s, color: 0xf1f5f9, alpha: 0.96, cap: 'round' });

        if (openCanopy) {
          const perp = uAngle + Math.PI / 2;
          const ribBaseX = fh.x + Math.cos(uAngle) * 20 * s;
          const ribBaseY = fh.y + Math.sin(uAngle) * 20 * s;
          const span = 18 * s;
          const leftEdgeX = ribBaseX + Math.cos(perp) * span;
          const leftEdgeY = ribBaseY + Math.sin(perp) * span;
          const rightEdgeX = ribBaseX - Math.cos(perp) * span;
          const rightEdgeY = ribBaseY - Math.sin(perp) * span;
          g.poly([tipX, tipY, leftEdgeX, leftEdgeY, rightEdgeX, rightEdgeY]).fill({
            color: activeAuraColor,
            alpha: 0.72,
          });
          g.poly([tipX, tipY, leftEdgeX, leftEdgeY, rightEdgeX, rightEdgeY]).stroke({
            width: 2.4 * s,
            color: inkCol,
            alpha: 0.95,
          });
          glowG.poly([tipX, tipY, leftEdgeX, leftEdgeY, rightEdgeX, rightEdgeY]).fill({
            color: activeAuraColor,
            alpha: 0.45 * glowIntensity,
          });
        } else {
          glowG.moveTo(fh.x + Math.cos(uAngle) * 14 * s, fh.y + Math.sin(uAngle) * 14 * s).lineTo(tipX, tipY);
          glowG.stroke({ width: 5.5 * s, color: activeAuraColor, alpha: 0.65 * glowIntensity, cap: 'round' });
        }
      }
    } else if (mw === 'dual_daggers') {
      const fTipX = fh.x + Math.cos(handAngle) * 17 * s;
      const fTipY = fh.y + Math.sin(handAngle) * 17 * s;
      const bTipX = bh.x + Math.cos(backAngle) * 16 * s;
      const bTipY = bh.y + Math.sin(backAngle) * 16 * s;
      g.moveTo(fh.x, fh.y).lineTo(fTipX, fTipY);
      g.moveTo(bh.x, bh.y).lineTo(bTipX, bTipY);
      g.stroke({ width: 5.2 * s, color: inkCol, alpha: 0.95, cap: 'round' });
      g.moveTo(fh.x, fh.y).lineTo(fTipX, fTipY);
      g.moveTo(bh.x, bh.y).lineTo(bTipX, bTipY);
      g.stroke({ width: 2.5 * s, color: 0xf8fafc, alpha: 0.98, cap: 'round' });
      glowG.moveTo(fh.x, fh.y).lineTo(fTipX, fTipY);
      glowG.moveTo(bh.x, bh.y).lineTo(bTipX, bTipY);
      glowG.stroke({ width: 5.4 * s, color: activeAuraColor, alpha: (isMeleeSwinging ? 0.9 : 0.46) * glowIntensity, cap: 'round' });
    } else if (mw === 'greatsword') {
      const bladeAngle = isMeleeSwinging ? handAngle - facing * 0.1 : handAngle - facing * 0.58;
      const tipX = fh.x + Math.cos(bladeAngle) * 46 * s;
      const tipY = fh.y + Math.sin(bladeAngle) * 46 * s;
      g.moveTo(fh.x, fh.y).lineTo(tipX, tipY);
      g.stroke({ width: 9.2 * s, color: inkCol, alpha: 0.96, cap: 'round' });
      g.moveTo(fh.x, fh.y).lineTo(tipX, tipY);
      g.stroke({ width: 5.6 * s, color: 0xe2e8f0, alpha: 0.98, cap: 'round' });
      glowG.moveTo(fh.x, fh.y).lineTo(tipX, tipY);
      glowG.stroke({ width: 9.8 * s, color: activeAuraColor, alpha: (isMeleeSwinging ? 0.9 : 0.45) * glowIntensity, cap: 'round' });
      const gx = Math.cos(bladeAngle + Math.PI / 2) * 8 * s;
      const gy = Math.sin(bladeAngle + Math.PI / 2) * 8 * s;
      g.moveTo(fh.x - gx, fh.y - gy).lineTo(fh.x + gx, fh.y + gy);
      g.stroke({ width: 3.4 * s, color: 0xfacc15, alpha: 0.95, cap: 'round' });
    } else if (mw === 'chain_whip') {
      const reach = isMeleeSwinging ? 54 * s : 28 * s;
      const mx = fh.x + Math.cos(handAngle) * (reach * 0.55);
      const my = fh.y + Math.sin(handAngle) * (reach * 0.55) + Math.sin(time * 22) * (isMeleeSwinging ? 9 : 4) * s;
      const tx = fh.x + Math.cos(handAngle) * reach;
      const ty = fh.y + Math.sin(handAngle) * reach;
      g.moveTo(fh.x, fh.y).quadraticCurveTo(mx, my, tx, ty);
      g.stroke({ width: 4.5 * s, color: inkCol, alpha: 0.95, cap: 'round' });
      g.moveTo(fh.x, fh.y).quadraticCurveTo(mx, my, tx, ty);
      g.stroke({ width: 2.3 * s, color: activeAuraColor, alpha: 0.98, cap: 'round' });
      glowG.circle(tx, ty, (isMeleeSwinging ? 8 : 5) * s).fill({ color: activeAuraColor, alpha: 0.85 * glowIntensity });
    } else if (mw === 'hammer') {
      const hAngle = isMeleeSwinging ? handAngle : handAngle - facing * 0.55;
      const hx = fh.x + Math.cos(hAngle) * 32 * s;
      const hy = fh.y + Math.sin(hAngle) * 32 * s;
      g.moveTo(fh.x, fh.y).lineTo(hx, hy).stroke({ width: 5.2 * s, color: inkCol, cap: 'round' });
      g.moveTo(fh.x, fh.y).lineTo(hx, hy).stroke({ width: 2.8 * s, color: 0xb45309, cap: 'round' });
      const px = Math.cos(hAngle + Math.PI / 2) * 11 * s;
      const py = Math.sin(hAngle + Math.PI / 2) * 11 * s;
      g.moveTo(hx - px, hy - py).lineTo(hx + px, hy + py).stroke({ width: 11 * s, color: inkCol, cap: 'round' });
      g.moveTo(hx - px, hy - py).lineTo(hx + px, hy + py).stroke({ width: 7.5 * s, color: 0x94a3b8, cap: 'round' });
      glowG.circle(hx, hy, 12 * s).fill({ color: activeAuraColor, alpha: (isMeleeSwinging ? 0.82 : 0.35) * glowIntensity });
    } else if (mw === 'scythe') {
      const sAngle = isMeleeSwinging ? handAngle : -0.45 * facing;
      const topX = fh.x + Math.cos(sAngle) * 36 * s;
      const topY = fh.y + Math.sin(sAngle) * 36 * s;
      const gripX = fh.x - Math.cos(sAngle) * 18 * s;
      const gripY = fh.y - Math.sin(sAngle) * 18 * s;
      g.moveTo(gripX, gripY).lineTo(topX, topY).stroke({ width: 4.8 * s, color: inkCol, cap: 'round' });
      g.moveTo(gripX, gripY).lineTo(topX, topY).stroke({ width: 2.4 * s, color: 0x64748b, cap: 'round' });
      const perp = sAngle + facing * (Math.PI * 0.56);
      const bx = topX + Math.cos(perp) * 22 * s;
      const by = topY + Math.sin(perp) * 22 * s;
      g.moveTo(topX, topY).quadraticCurveTo(topX + Math.cos(perp) * 12 * s + Math.cos(sAngle) * 6 * s, topY + Math.sin(perp) * 12 * s + Math.sin(sAngle) * 6 * s, bx, by);
      g.stroke({ width: 5.5 * s, color: inkCol, cap: 'round' });
      g.moveTo(topX, topY).quadraticCurveTo(topX + Math.cos(perp) * 12 * s + Math.cos(sAngle) * 6 * s, topY + Math.sin(perp) * 12 * s + Math.sin(sAngle) * 6 * s, bx, by);
      g.stroke({ width: 3 * s, color: 0xf8fafc, cap: 'round' });
      glowG.circle(bx, by, 7 * s).fill({ color: activeAuraColor, alpha: 0.78 * glowIntensity });
    } else if (mw === 'gauntlets') {
      g.circle(fh.x, fh.y, 7.2 * s).fill({ color: activeAuraColor }).stroke({ width: 2.2 * s, color: inkCol });
      g.circle(bh.x, bh.y, 6.6 * s).fill({ color: activeAuraColor }).stroke({ width: 2.0 * s, color: inkCol });
      glowG.circle(fh.x, fh.y, 12 * s).fill({ color: activeAuraColor, alpha: (isMeleeSwinging ? 0.92 : 0.45) * glowIntensity });
      glowG.circle(bh.x, bh.y, 10 * s).fill({ color: activeAuraColor, alpha: (isMeleeSwinging ? 0.85 : 0.35) * glowIntensity });
    }
  }

  // Subtle weapon/fist highlight on active attack frames
  if (activeLimb) {
    const pt = rig.worldJoints[activeLimb];
    glowG.circle(pt.x, pt.y, 8 * s).fill({ color: activeAuraColor, alpha: 0.7 * glowIntensity });
  }

  // Telegraph glow during windup
  if (isWindup) {
    const pulse = (0.55 + Math.sin(time * 32) * 0.35) * glowIntensity;
    glowG.circle(head.x, head.y - 14 * s, 5 * s).fill({ color: 0xff3b30, alpha: pulse });
    glowG.circle(frontArm.end.x, frontArm.end.y, 9 * s).fill({ color: appearance.glowColor, alpha: pulse });
  }

  // Staggered/Parry-Vulnerable Golden Halo over head in Dark Souls Mode
  if (action === 'staggered') {
    const ringAlpha = 0.85 + Math.sin(time * 24) * 0.15;
    glowG.circle(head.x, head.y - 16 * s, 10 * s).stroke({ width: 3 * s, color: 0xfacc15, alpha: ringAlpha });
    g.circle(head.x, head.y - 16 * s, 7 * s).stroke({ width: 2 * s, color: 0xfef08a, alpha: 0.95 });
  }

  // Energy parry/block shield (Dark Souls kite shield or neon parry arc)
  if (isBlocking) {
    const shieldX = chest.x + facing * 18 * s;
    const shieldY = chest.y + 2 * s;
    if (appearance.isDarkSouls) {
      g.poly([
        shieldX - facing * 4 * s, shieldY - 17 * s,
        shieldX + facing * 10 * s, shieldY - 14 * s,
        shieldX + facing * 10 * s, shieldY + 6 * s,
        shieldX + facing * 1 * s, shieldY + 19 * s,
        shieldX - facing * 4 * s, shieldY + 6 * s,
      ]).fill({ color: 0x334155, alpha: 0.95 });
      g.poly([
        shieldX - facing * 4 * s, shieldY - 17 * s,
        shieldX + facing * 10 * s, shieldY - 14 * s,
        shieldX + facing * 10 * s, shieldY + 6 * s,
        shieldX + facing * 1 * s, shieldY + 19 * s,
        shieldX - facing * 4 * s, shieldY + 6 * s,
      ]).stroke({ width: 2.6 * s, color: 0x94a3b8, alpha: 0.95 });
    } else {
      glowG.beginPath().arc(shieldX, shieldY, 24 * s, facing > 0 ? -1.1 : Math.PI - 1.1, facing > 0 ? 1.1 : Math.PI + 1.1);
      glowG.stroke({ width: 4 * s, color: activeAuraColor, alpha: 0.85 * glowIntensity, cap: 'round' });
      g.beginPath().arc(shieldX, shieldY, 24 * s, facing > 0 ? -1.1 : Math.PI - 1.1, facing > 0 ? 1.1 : Math.PI + 1.1);
      g.stroke({ width: 2.2 * s, color: 0xe0f2fe, alpha: 0.95, cap: 'round' });
    }
  }
}

// Verlet Ragdoll for defeated fighters
interface RagdollNode {
  x: number;
  y: number;
  ox: number;
  oy: number;
}

interface RagdollLink {
  a: number;
  b: number;
  len: number;
}

export class VerletRagdoll {
  private nodes: RagdollNode[];
  private links: RagdollLink[];
  public life = 2.6;
  public readonly maxLife = 2.6;
  private color: number;
  private lineWidth: number;
  private scale: number;

  constructor(rig: RigState, impulseVx: number, impulseVy: number, color: number, lineWidth: number, scale: number) {
    this.color = color;
    this.lineWidth = lineWidth;
    this.scale = scale;

    const j = rig.worldJoints;
    const pts = [
      j.head, // 0
      j.chest, // 1
      j.pelvis, // 2
      j.frontElbow, // 3
      j.frontHand, // 4
      j.backElbow, // 5
      j.backHand, // 6
      j.frontKnee, // 7
      j.frontFoot, // 8
      j.backKnee, // 9
      j.backFoot, // 10
    ];

    this.nodes = pts.map((p, idx) => {
      const jitterX = (Math.random() - 0.5) * 4;
      const jitterY = (Math.random() - 0.5) * 4;
      const mult = idx === 0 ? 1.25 : 1;
      return {
        x: p.x,
        y: p.y,
        ox: p.x - (impulseVx * 0.016 * mult + jitterX),
        oy: p.y - (impulseVy * 0.016 * mult + jitterY),
      };
    });

    const pairs: [number, number][] = [
      [0, 1],
      [1, 2],
      [1, 3],
      [3, 4],
      [1, 5],
      [5, 6],
      [2, 7],
      [7, 8],
      [2, 9],
      [9, 10],
      // Structural spine/hip stability links
      [0, 2],
    ];

    this.links = pairs.map(([a, b]) => {
      const dx = this.nodes[b].x - this.nodes[a].x;
      const dy = this.nodes[b].y - this.nodes[a].y;
      return { a, b, len: Math.max(4, Math.hypot(dx, dy)) };
    });
  }

  public update(dt: number, floorY: number, arenaWidth: number): boolean {
    this.life -= dt;
    if (this.life <= 0) return false;

    const gravity = 1550 * dt * dt;
    const damping = 0.985;

    for (const n of this.nodes) {
      const vx = (n.x - n.ox) * damping;
      const vy = (n.y - n.oy) * damping;
      n.ox = n.x;
      n.oy = n.y;
      n.x += vx;
      n.y += vy + gravity;
    }

    for (let iter = 0; iter < 5; iter++) {
      for (const l of this.links) {
        const na = this.nodes[l.a];
        const nb = this.nodes[l.b];
        const dx = nb.x - na.x;
        const dy = nb.y - na.y;
        const d = Math.hypot(dx, dy) || 0.001;
        const diff = (d - l.len) / d * 0.5;
        na.x += dx * diff;
        na.y += dy * diff;
        nb.x -= dx * diff;
        nb.y -= dy * diff;
      }

      for (const n of this.nodes) {
        if (n.y > floorY) {
          const vx = n.x - n.ox;
          n.y = floorY;
          n.ox = n.x - vx * 0.72; // floor friction
        }
        if (n.x < 24) n.x = 24;
        if (n.x > arenaWidth - 24) n.x = arenaWidth - 24;
      }
    }

    return true;
  }

  public draw(g: Graphics): void {
    const alpha = Math.min(1, this.life / 0.8) * 0.85;
    const lw = this.lineWidth * this.scale;
    const n = this.nodes;

    const seg = (a: number, b: number, w: number) => {
      g.moveTo(n[a].x, n[a].y);
      g.lineTo(n[b].x, n[b].y);
      g.stroke({ width: w + 4.2 * this.scale, color: 0x05070c, alpha, cap: 'round' });
      g.moveTo(n[a].x, n[a].y);
      g.lineTo(n[b].x, n[b].y);
      g.stroke({ width: w, color: this.color, alpha, cap: 'round' });
    };

    seg(1, 2, lw * 1.1);
    seg(1, 3, lw * 0.9);
    seg(3, 4, lw * 0.9);
    seg(1, 5, lw * 0.85);
    seg(5, 6, lw * 0.85);
    seg(2, 7, lw * 0.95);
    seg(7, 8, lw * 0.95);
    seg(2, 9, lw * 0.9);
    seg(9, 10, lw * 0.9);

    g.circle(n[0].x, n[0].y, 8 * this.scale + 2.2 * this.scale).fill({ color: 0x05070c, alpha });
    g.circle(n[0].x, n[0].y, 8 * this.scale).fill({ color: this.color, alpha });
  }
}

function drawSouthParkCharacter(
  g: Graphics,
  rig: RigState,
  x: number,
  y: number,
  facing: 1 | -1,
  action: FighterAction,
  actionProgress: number,
  runPhase: number,
  time: number,
  appearance: StickAppearance,
  sp: SouthParkCharacterSpec,
  flashWhite: boolean,
  isBlocking: boolean,
  isWindup: boolean,
): void {
  const s = appearance.scale * (sp.heightMult || 1);
  const wMul = sp.widthMult || 1;
  const ink = 0x0a0a0d;
  const lineW = 2.2 * s;
  const waddle = action === 'run' ? Math.sin(runPhase * 2) * 3.2 * s : 0;
  const hopY = action === 'run' ? Math.abs(Math.cos(runPhase)) * 4.5 * s : 0;
  const bodyY = y - hopY;

  const skin = flashWhite ? 0xffffff : sp.skinColor;
  const coat = flashWhite ? 0xffffff : sp.coatColor;
  const pants = flashWhite ? 0xffffff : sp.pantsColor;
  const hat = flashWhite ? 0xffffff : sp.hatColor;
  const accent = flashWhite ? 0xffffff : sp.accentColor;

  // 1. Short stubby legs & rounded black boots
  const leftFootX = x - 8 * s * wMul + (action === 'run' ? Math.sin(runPhase) * 7 * s : 0);
  const rightFootX = x + 8 * s * wMul - (action === 'run' ? Math.sin(runPhase) * 7 * s : 0);
  const bootY = y - 2 * s;

  // Pants base
  g.rect(x - 13 * s * wMul, bodyY - 22 * s, 26 * s * wMul, 14 * s)
    .fill({ color: pants })
    .stroke({ width: lineW, color: ink });
  g.ellipse(leftFootX, bootY, 8.5 * s, 4.2 * s).fill({ color: 0x111827 }).stroke({ width: lineW * 0.85, color: ink });
  g.ellipse(rightFootX, bootY, 8.5 * s, 4.2 * s).fill({ color: 0x111827 }).stroke({ width: lineW * 0.85, color: ink });

  // 1b. Wheelchair (Timmy) behind legs & torso
  if (sp.mobility === 'wheelchair') {
    const wcCol = flashWhite ? 0xffffff : 0x94a3b8;
    const tireCol = flashWhite ? 0xffffff : 0x18181b;
    g.roundRect(x - facing * 17 * s, bodyY - 40 * s, 5 * s, 26 * s, 2 * s)
      .fill({ color: 0x334155 })
      .stroke({ width: 1.6 * s, color: ink });
    g.roundRect(x - 16 * s, bodyY - 20 * s, 32 * s, 6 * s, 2 * s)
      .fill({ color: wcCol })
      .stroke({ width: 1.5 * s, color: ink });
    // Main spoke wheel
    g.circle(x - facing * 8 * s, bodyY - 12 * s, 12 * s)
      .stroke({ width: 3.4 * s, color: tireCol });
    g.circle(x - facing * 8 * s, bodyY - 12 * s, 9.5 * s)
      .stroke({ width: 1.5 * s, color: wcCol });
    // Front caster wheel
    g.circle(x + facing * 13 * s, bodyY - 4 * s, 4 * s)
      .fill({ color: wcCol })
      .stroke({ width: 1.5 * s, color: tireCol });
  }

  // Cape behind torso if superhero/boss
  if (
    sp.prop === 'chaos_tinfoil' ||
    sp.prop === 'mysterion_cape' ||
    sp.prop === 'mintberry_helm' ||
    sp.prop === 'cthulhu' ||
    sp.prop === 'darth_chef'
  ) {
    const capeCol =
      sp.prop === 'chaos_tinfoil'
        ? 0x16a34a
        : sp.prop === 'mysterion_cape'
          ? 0x4c1d95
          : sp.prop === 'mintberry_helm'
            ? 0x6d28d9
            : sp.prop === 'cthulhu'
              ? 0x064e3b
              : 0x0f172a;
    g.poly([
      x - facing * 8 * s,
      bodyY - 48 * s,
      x - facing * (28 + Math.sin(time * 9) * 4) * s,
      bodyY - 12 * s,
      x + facing * 8 * s,
      bodyY - 14 * s,
    ])
      .fill({ color: flashWhite ? 0xffffff : capeCol })
      .stroke({ width: lineW, color: ink, join: 'round' });
  }

  // 2. Construction-paper trapezoid torso/coat
  const torsoTopW = 14 * s * wMul;
  const torsoBotW = 19 * s * wMul;
  const torsoTopY = bodyY - 46 * s;
  const torsoBotY = bodyY - 16 * s;

  if (sp.prop === 'towelie_body') {
    // Tall rectangular blue bath towel body
    g.roundRect(x - 16 * s, bodyY - 72 * s, 32 * s, 58 * s, 4 * s)
      .fill({ color: coat })
      .stroke({ width: lineW, color: ink });
    g.rect(x - 15 * s, bodyY - 24 * s, 30 * s, 4 * s).fill({ color: 0xf8fafc });
    g.rect(x - 15 * s, bodyY - 64 * s, 30 * s, 4 * s).fill({ color: 0xf8fafc });
  } else if (sp.prop === 'awesomo_box') {
    // Painted cardboard robot box torso
    g.rect(x - 21 * s, bodyY - 52 * s, 42 * s, 38 * s)
      .fill({ color: coat })
      .stroke({ width: lineW, color: ink });
    g.rect(x - 10 * s, bodyY - 44 * s, 20 * s, 14 * s)
      .fill({ color: 0xe2e8f0 })
      .stroke({ width: 1.5 * s, color: ink });
    g.circle(x - 4 * s, bodyY - 37 * s, 2.5 * s).fill({ color: 0xef4444 });
    g.circle(x + 4 * s, bodyY - 37 * s, 2.5 * s).fill({ color: 0x22c55e });
  } else if (sp.prop === 'member_berries') {
    // Cluster of floating purple berries!
    const clusterOffsets = [
      { dx: -11, dy: -46 },
      { dx: 11, dy: -46 },
      { dx: 0, dy: -56 },
      { dx: -8, dy: -32 },
      { dx: 8, dy: -32 },
    ];
    for (const c of clusterOffsets) {
      g.circle(x + c.dx * s, bodyY + c.dy * s, 10 * s)
        .fill({ color: skin })
        .stroke({ width: lineW * 0.85, color: ink });
    }
  } else {
    g.poly([
      x - torsoTopW + waddle * 0.2,
      torsoTopY,
      x + torsoTopW + waddle * 0.2,
      torsoTopY,
      x + torsoBotW,
      torsoBotY,
      x - torsoBotW,
      torsoBotY,
    ])
      .fill({ color: coat })
      .stroke({ width: lineW, color: ink, join: 'round' });

    // Coat zipper & collar line
    g.moveTo(x + waddle * 0.15, torsoTopY + 2 * s).lineTo(x, torsoBotY);
    g.stroke({ width: 1.5 * s, color: ink, alpha: 0.75 });

    // Priest collar (Father Maxi)
    if (sp.hatStyle === 'priest_collar') {
      g.rect(x - 4.5 * s, torsoTopY + 1 * s, 9 * s, 6 * s)
        .fill({ color: 0xf8fafc })
        .stroke({ width: 1.2 * s, color: ink });
    }

    // Coat buttons/tie/logo details
    if (sp.id === 'terrance' || sp.id === 'phillip') {
      g.circle(x, torsoTopY + 14 * s, 5.5 * s).fill({ color: 0xf8fafc, alpha: 0.92 });
    } else if (sp.prop === 'pc_shades') {
      g.poly([x - 4 * s, torsoTopY + 2 * s, x + 4 * s, torsoTopY + 2 * s, x, torsoTopY + 12 * s]).fill({
        color: 0xf8fafc,
      });
    } else if (sp.prop === 'tegridy_hat') {
      // Green Tegridy leaf emblem on chest
      g.circle(x + facing * 3 * s, torsoTopY + 13 * s, 4.5 * s).fill({ color: 0x22c55e });
    } else if (sp.prop === 'cred_bottle') {
      // Matte teal CRED bottle sash
      g.rect(x - 6 * s, torsoTopY + 7 * s, 12 * s, 16 * s)
        .fill({ color: 0x0d9488 })
        .stroke({ width: 1.5 * s, color: ink });
    } else if (sp.prop === 'city_wok_apron') {
      g.rect(x - 10 * s, torsoTopY + 8 * s, 20 * s, 20 * s)
        .fill({ color: 0xf8fafc })
        .stroke({ width: 1.4 * s, color: ink });
    } else if (sp.hatStyle === 'tall_head') {
      // Mr. Mackey blue tie
      g.poly([x - 2.5 * s, torsoTopY + 2 * s, x + 2.5 * s, torsoTopY + 2 * s, x, torsoTopY + 15 * s])
        .fill({ color: 0x1d4ed8 });
    }
  }

  // 3. Arms + Mitten Hands + South Park Weapons / Props
  const swing =
    action === 'light1' || action === 'light2' || action === 'light3' || action === 'heavy'
      ? Math.sin(Math.min(1, actionProgress * 1.4) * Math.PI)
      : 0;
  const frontArmX = x + facing * (17 * wMul + swing * 22) * s;
  const frontArmY = bodyY - (34 + swing * 8) * s;
  const backArmX = x - facing * (16 * wMul - swing * 4) * s;
  const backArmY = bodyY - 31 * s;

  // Back arm + mitten
  g.moveTo(x - facing * 12 * s * wMul, torsoTopY + 6 * s).lineTo(backArmX, backArmY);
  g.stroke({ width: 8 * s, color: coat, cap: 'round' });
  const backMittenCol = sp.id === 'stan' || sp.id === 'kyle' || sp.id === 'cartman' || sp.id === 'kenny' ? accent : skin;
  g.circle(backArmX, backArmY, 5.8 * s).fill({ color: backMittenCol }).stroke({ width: lineW * 0.8, color: ink });

  // Jimmy's crutches
  if (sp.mobility === 'crutches') {
    for (const cx of [backArmX, frontArmX]) {
      g.moveTo(cx, bodyY - 36 * s).lineTo(cx, y - 1 * s);
      g.stroke({ width: 3 * s, color: 0xcbd5e1, cap: 'round' });
      g.roundRect(cx - 4 * s, bodyY - 38 * s, 8 * s, 4 * s, 1.5 * s)
        .fill({ color: 0x475569 })
        .stroke({ width: 1 * s, color: ink });
    }
  }

  // Scuzzlebutt celery arm or Garrison Mr. Hat puppet on back hand!
  if (sp.prop === 'scuzzle_celery') {
    g.rect(backArmX - 4 * s, backArmY - 14 * s, 8 * s, 16 * s).fill({ color: 0x4ade80 }).stroke({ width: 1.5 * s, color: ink });
  } else if (sp.prop === 'garrison_mrhat') {
    g.circle(backArmX, backArmY - 6 * s, 6.5 * s).fill({ color: 0xfad3b4 }).stroke({ width: 1.5 * s, color: ink });
    g.rect(backArmX - 5 * s, backArmY - 15 * s, 10 * s, 6 * s).fill({ color: 0x16a34a });
  }

  // 4. Oversized Round South Park Head
  const headR = (sp.isBoss ? 22 : 18.5) * s;
  const headX = x + waddle * 0.25;
  const headY = sp.prop === 'towelie_body' ? bodyY - 56 * s : bodyY - (sp.isBoss ? 68 : 61) * s;
  const hairCol = flashWhite ? 0xffffff : (sp.hairColor ?? 0x451a03);
  const mouthOpen =
    action === 'light1' || action === 'light2' || action === 'light3' || action === 'heavy' || action === 'special' || action === 'hitstun' || isWindup
      ? 0.65 + Math.abs(Math.sin(time * 24)) * 0.35
      : 0;
  const canadianFlap = sp.isCanadian ? mouthOpen * 9 * s : 0;

  // Back hair layers (long, pigtails, afro, bob) before head ellipse
  if (sp.hairStyle === 'afro') {
    g.circle(headX, headY - 4 * s, headR * 1.38)
      .fill({ color: hairCol })
      .stroke({ width: lineW, color: ink });
  } else if (sp.hairStyle === 'long') {
    g.roundRect(headX - headR * 1.15, headY - headR * 0.65, headR * 2.3, headR * 2.1, 6 * s)
      .fill({ color: hairCol })
      .stroke({ width: lineW, color: ink });
  } else if (sp.hairStyle === 'bob') {
    g.ellipse(headX, headY + 2 * s, headR * 1.24, headR * 1.08)
      .fill({ color: hairCol })
      .stroke({ width: lineW, color: ink });
  } else if (sp.hairStyle === 'pigtails') {
    g.ellipse(headX - headR * 1.12, headY + 4 * s, 6.5 * s, 12 * s)
      .fill({ color: hairCol })
      .stroke({ width: 1.5 * s, color: ink });
    g.ellipse(headX + headR * 1.12, headY + 4 * s, 6.5 * s, 12 * s)
      .fill({ color: hairCol })
      .stroke({ width: 1.5 * s, color: ink });
  }

  if (sp.prop !== 'towelie_body' && sp.prop !== 'member_berries') {
    if (sp.prop === 'awesomo_box') {
      // Square cardboard head box
      g.rect(headX - headR * 1.05, headY - headR * 0.95, headR * 2.1, headR * 1.9)
        .fill({ color: skin })
        .stroke({ width: lineW, color: ink });
      // Silver duct-tape antenna
      g.moveTo(headX, headY - headR).lineTo(headX, headY - headR - 11 * s);
      g.stroke({ width: 2.5 * s, color: 0x94a3b8 });
      g.circle(headX, headY - headR - 12 * s, 3.2 * s).fill({ color: 0xef4444 });
    } else if (sp.isCanadian) {
      // Iconic Canadian hinged split head! Bottom jaw + bouncing upper cranium
      g.beginPath().arc(headX, headY + 2 * s, headR * 0.95, 0, Math.PI)
        .fill({ color: skin })
        .stroke({ width: lineW, color: ink });
      if (canadianFlap > 1) {
        g.rect(headX - headR * 0.85, headY - canadianFlap, headR * 1.7, canadianFlap + 3 * s).fill({ color: 0x050507 });
      }
      g.beginPath().arc(headX, headY - canadianFlap, headR * 0.95, Math.PI, Math.PI * 2)
        .fill({ color: skin })
        .stroke({ width: lineW, color: ink });
      // Canadian hair tuft
      g.poly([
        headX - 8 * s, headY - canadianFlap - headR * 0.85,
        headX, headY - canadianFlap - headR * 1.15,
        headX + 8 * s, headY - canadianFlap - headR * 0.85,
      ]).fill({ color: hat });
    } else if (sp.prop === 'hankey_santa') {
      // Tapered brown Mr. Hankey log head
      g.ellipse(headX, headY + 6 * s, headR * 0.72, headR * 1.1)
        .fill({ color: skin })
        .stroke({ width: lineW, color: ink });
    } else {
      const hRx =
        sp.id === 'cartman' || sp.id === 'the_coon' || sp.id === 'warcraft_griefer'
          ? headR * 1.18
          : sp.hatStyle === 'tall_head'
            ? headR * 1.12
            : headR;
      const hRy = sp.hatStyle === 'tall_head' ? headR * 1.16 : headR * 0.96;
      g.ellipse(headX, headY - (sp.hatStyle === 'tall_head' ? 3 * s : 0), hRx, hRy)
        .fill({ color: skin })
        .stroke({ width: lineW, color: ink });
      if (sp.id === 'cartman') {
        // Cartman's signature double-chin curve
        g.beginPath().arc(headX, headY + headR * 0.48, hRx * 0.56, 0.25, Math.PI - 0.25).stroke({
          width: 1.6 * s,
          color: ink,
        });
      }
    }
  }

  // Ugly Bob paper bag over head (before eyes/bag cutouts)
  if (sp.hatStyle === 'paper_bag') {
    g.rect(headX - headR * 1.02, headY - headR * 1.1, headR * 2.04, headR * 2.15)
      .fill({ color: 0xd97706 })
      .stroke({ width: lineW, color: ink });
  }

  // 5. Iconic South Park Touching Oval Eyes + Pupils
  const eyeY = sp.isCanadian ? headY - canadianFlap - 4 * s : headY - 2 * s;
  const eyeShiftX = facing * 3.5 * s;
  const eyeW = sp.prop === 'visitor_antenna' ? 6.5 * s : 4.9 * s;
  const eyeH = sp.prop === 'visitor_antenna' ? 9.5 * s : 6.4 * s;
  const eyeColor = sp.prop === 'visitor_antenna' ? 0x050507 : 0xffffff;

  g.ellipse(headX + eyeShiftX - eyeW * 0.88, eyeY, eyeW, eyeH)
    .fill({ color: eyeColor })
    .stroke({ width: 1.3 * s, color: ink });
  g.ellipse(headX + eyeShiftX + eyeW * 0.88, eyeY, eyeW, eyeH)
    .fill({ color: eyeColor })
    .stroke({ width: 1.3 * s, color: ink });

  if (sp.prop !== 'visitor_antenna') {
    const pupilCol =
      sp.prop === 'towelie_body' || sp.prop === 'critter_ears' || sp.prop === 'mecha_streisand'
        ? 0xef4444
        : 0x050507;
    g.circle(headX + eyeShiftX - eyeW * 0.55 + facing * 1.1 * s, eyeY, 1.7 * s).fill({ color: pupilCol });
    g.circle(headX + eyeShiftX + eyeW * 0.55 + facing * 1.1 * s, eyeY, 1.7 * s).fill({ color: pupilCol });
  }

  // Glasses (round, shades, square)
  if (sp.glasses === 'round') {
    g.circle(headX + eyeShiftX - eyeW * 0.88, eyeY, eyeW * 1.15).stroke({ width: 1.5 * s, color: ink });
    g.circle(headX + eyeShiftX + eyeW * 0.88, eyeY, eyeW * 1.15).stroke({ width: 1.5 * s, color: ink });
    g.moveTo(headX + eyeShiftX - 1.5 * s, eyeY).lineTo(headX + eyeShiftX + 1.5 * s, eyeY).stroke({ width: 1.4 * s, color: ink });
  } else if (sp.glasses === 'square') {
    g.rect(headX + eyeShiftX - eyeW * 2.1, eyeY - eyeH * 0.9, eyeW * 1.9, eyeH * 1.7).stroke({ width: 1.8 * s, color: ink });
    g.rect(headX + eyeShiftX + eyeW * 0.2, eyeY - eyeH * 0.9, eyeW * 1.9, eyeH * 1.7).stroke({ width: 1.8 * s, color: ink });
  } else if (sp.glasses === 'shades' && sp.prop !== 'pc_shades') {
    g.roundRect(headX + eyeShiftX - 11 * s, eyeY - 4 * s, 22 * s, 6.5 * s, 2 * s)
      .fill({ color: 0x09090b })
      .stroke({ width: 1.2 * s, color: 0x64748b });
  }

  // Angry/battle eyebrows when attacking or windup
  if (action !== 'idle' && sp.prop !== 'kenny_parka') {
    g.moveTo(headX + eyeShiftX - 8 * s, eyeY - 7 * s).lineTo(headX + eyeShiftX - 1 * s, eyeY - 5 * s);
    g.moveTo(headX + eyeShiftX + 8 * s, eyeY - 7 * s).lineTo(headX + eyeShiftX + 1 * s, eyeY - 5 * s);
    g.stroke({ width: 1.8 * s, color: ink, cap: 'round' });
  }

  // Facial hair (mustache, beard, goatee, santa_beard, stubble)
  if (sp.facialHair === 'santa_beard') {
    g.beginPath().arc(headX + eyeShiftX * 0.4, headY + 4 * s, headR * 0.86, 0, Math.PI)
      .fill({ color: 0xffffff })
      .stroke({ width: 1.4 * s, color: ink });
    g.ellipse(headX + eyeShiftX, headY + 5 * s, 8 * s, 3 * s).fill({ color: 0xffffff });
  } else if (sp.facialHair === 'beard') {
    g.beginPath().arc(headX + eyeShiftX * 0.4, headY + 5 * s, headR * 0.78, 0.1, Math.PI - 0.1)
      .fill({ color: hairCol })
      .stroke({ width: 1.3 * s, color: ink });
  } else if (sp.facialHair === 'goatee') {
    g.poly([
      headX + eyeShiftX - 5 * s, headY + 6 * s,
      headX + eyeShiftX + 5 * s, headY + 6 * s,
      headX + eyeShiftX, headY + 18 * s,
    ]).fill({ color: hairCol }).stroke({ width: 1.2 * s, color: ink });
  } else if (sp.facialHair === 'mustache') {
    g.roundRect(headX + eyeShiftX - 6.5 * s, headY + 3.5 * s, 13 * s, 3.2 * s, 1.5 * s)
      .fill({ color: hairCol });
  } else if (sp.facialHair === 'stubble') {
    g.beginPath().arc(headX + eyeShiftX * 0.5, headY + 5 * s, headR * 0.7, 0.25, Math.PI - 0.25)
      .stroke({ width: 2.5 * s, color: 0x3f3f46, alpha: 0.55 });
  }

  // Flapping cutout mouth (skip Kenny since his hood covers mouth!)
  if (!sp.isCanadian && sp.prop !== 'kenny_parka' && sp.hatStyle !== 'paper_bag') {
    const mouthY = headY + 8.5 * s;
    if (mouthOpen > 0.05) {
      g.ellipse(headX + eyeShiftX, mouthY, 4.6 * s, (3.2 + mouthOpen * 3.8) * s).fill({ color: 0x09090b });
    } else {
      g.moveTo(headX + eyeShiftX - 3.5 * s, mouthY).lineTo(headX + eyeShiftX + 3.5 * s, mouthY);
      g.stroke({ width: 1.6 * s, color: ink, cap: 'round' });
    }
    if (sp.braces) {
      g.roundRect(headX + eyeShiftX - 5.5 * s, mouthY - 2 * s, 11 * s, 4 * s, 1 * s)
        .fill({ color: 0xe2e8f0 })
        .stroke({ width: 1.2 * s, color: 0x334155 });
    }
  }

  // Top / Front Hair Styles
  const hTop = headY - headR * 0.92;
  if (sp.hairStyle === 'short' || sp.hairStyle === 'parted') {
    g.beginPath().arc(headX, headY - 3 * s, headR * 0.98, Math.PI + 0.15, Math.PI * 2 - 0.15)
      .fill({ color: hairCol })
      .stroke({ width: 1.4 * s, color: ink });
    if (sp.hairStyle === 'parted') {
      g.poly([headX - 3 * s, hTop - 1 * s, headX + 3 * s, hTop - 7 * s, headX + 7 * s, hTop + 1 * s])
        .fill({ color: hairCol });
    }
  } else if (sp.hairStyle === 'curly') {
    for (let ci = -2; ci <= 2; ci++) {
      g.circle(headX + ci * 6.5 * s, hTop + 3 * s + Math.abs(ci) * 1.8 * s, 6.2 * s)
        .fill({ color: hairCol })
        .stroke({ width: 1.3 * s, color: ink });
    }
  } else if (sp.hairStyle === 'bald_sides') {
    g.ellipse(headX - headR * 0.9, headY - 4 * s, 4.2 * s, 7 * s).fill({ color: hairCol }).stroke({ width: 1.2 * s, color: ink });
    g.ellipse(headX + headR * 0.9, headY - 4 * s, 4.2 * s, 7 * s).fill({ color: hairCol }).stroke({ width: 1.2 * s, color: ink });
  } else if (sp.hairStyle === 'pompadour') {
    g.ellipse(headX + facing * 3 * s, hTop - 3 * s, 13 * s, 7.5 * s)
      .fill({ color: hairCol })
      .stroke({ width: 1.6 * s, color: ink });
  } else if (sp.hairStyle === 'spiky') {
    g.poly([
      headX - 15 * s, hTop + 6 * s,
      headX - 11 * s, hTop - 9 * s,
      headX - 4 * s, hTop - 1 * s,
      headX + 2 * s, hTop - 11 * s,
      headX + 8 * s, hTop - 2 * s,
      headX + 14 * s, hTop - 7 * s,
      headX + 15 * s, hTop + 6 * s,
    ]).fill({ color: hairCol }).stroke({ width: 1.5 * s, color: ink, join: 'round' });
  } else if (sp.hairStyle === 'goth_bangs') {
    g.poly([
      headX - headR * 0.95, headY - 2 * s,
      headX - headR * 0.4, hTop - 3 * s,
      headX + headR * 0.95, headY - 4 * s,
      headX + 2 * s, eyeY + 2 * s,
    ]).fill({ color: hairCol }).stroke({ width: 1.4 * s, color: ink });
  }

  // 6. Signature Hats, Parkas, Shades & Boss Features
  if (sp.prop === 'stan_beanie' || sp.prop === 'cartman_beanie') {
    const brimCol = sp.prop === 'stan_beanie' ? 0xef4444 : 0xfacc15;
    const hatR = sp.prop === 'cartman_beanie' ? headR * 1.18 : headR * 1.02;
    g.beginPath().arc(headX, headY - 2 * s, hatR, Math.PI, Math.PI * 2)
      .fill({ color: hat })
      .stroke({ width: lineW, color: ink });
    g.roundRect(headX - hatR, headY - 7 * s, hatR * 2, 6.5 * s, 3 * s)
      .fill({ color: brimCol })
      .stroke({ width: 1.6 * s, color: ink });
    g.circle(headX, headY - hatR - 3 * s, 5.2 * s)
      .fill({ color: brimCol })
      .stroke({ width: 1.5 * s, color: ink });
  } else if (sp.prop === 'kyle_ushanka') {
    g.roundRect(headX - headR * 1.05, headY - headR * 1.06, headR * 2.1, 13 * s, 4 * s)
      .fill({ color: hat })
      .stroke({ width: lineW, color: ink });
    g.roundRect(headX - headR * 0.72, headY - headR * 0.92, headR * 1.44, 7 * s, 2 * s)
      .fill({ color: 0x4ade80 })
      .stroke({ width: 1.4 * s, color: ink });
    // Ear flaps
    g.roundRect(headX - headR * 1.14, headY - 7 * s, 6 * s, 14 * s, 3 * s)
      .fill({ color: hat })
      .stroke({ width: 1.5 * s, color: ink });
    g.roundRect(headX + headR * 1.14 - 6 * s, headY - 7 * s, 6 * s, 14 * s, 3 * s)
      .fill({ color: hat })
      .stroke({ width: 1.5 * s, color: ink });
  } else if (sp.prop === 'kenny_parka') {
    // Tight orange hood border around eyes + brown fur trim
    g.circle(headX, headY, headR * 1.04).stroke({ width: 6.5 * s, color: coat });
    g.circle(headX, headY, headR * 1.09).stroke({ width: lineW, color: ink });
    g.ellipse(headX + eyeShiftX, headY, 10.5 * s, 7.5 * s).stroke({ width: 3.5 * s, color: 0x78350f });
  } else if (sp.prop === 'gnome_hat' || sp.prop === 'hankey_santa') {
    g.poly([headX - 13 * s, hTop + 5 * s, headX, hTop - 19 * s, headX + 13 * s, hTop + 5 * s])
      .fill({ color: hat })
      .stroke({ width: lineW * 0.9, color: ink, join: 'round' });
    if (sp.prop === 'hankey_santa') {
      g.circle(headX, hTop - 19 * s, 3.8 * s).fill({ color: 0xffffff });
      g.roundRect(headX - 13 * s, hTop + 2 * s, 26 * s, 5 * s, 2 * s).fill({ color: 0xffffff });
    }
  } else if (sp.prop === 'chaos_tinfoil') {
    g.poly([headX - 15 * s, hTop + 8 * s, headX - 9 * s, hTop - 8 * s, headX + 9 * s, hTop - 8 * s, headX + 15 * s, hTop + 8 * s])
      .fill({ color: 0xcbd5e1 })
      .stroke({ width: lineW * 0.9, color: ink });
    g.rect(headX - 3 * s, hTop - 16 * s, 6 * s, 10 * s).fill({ color: 0x94a3b8 });
  } else if (sp.prop === 'pc_shades' || sp.prop === 'cred_bottle') {
    // Oakley shades
    g.roundRect(headX + eyeShiftX - 11 * s, eyeY - 4 * s, 22 * s, 6.5 * s, 2 * s)
      .fill({ color: 0x09090b })
      .stroke({ width: 1.2 * s, color: 0x64748b });
  } else if (sp.prop === 'tegridy_hat') {
    g.ellipse(headX, hTop + 4 * s, headR * 1.45, 4.5 * s).fill({ color: hat }).stroke({ width: 1.5 * s, color: ink });
    g.rect(headX - 10 * s, hTop - 9 * s, 20 * s, 12 * s).fill({ color: hat }).stroke({ width: 1.5 * s, color: ink });
    // Randy mustache
    g.rect(headX + eyeShiftX - 6 * s, headY + 4 * s, 12 * s, 3 * s).fill({ color: 0x27272a });
  } else if (sp.prop === 'mysterion_cape') {
    g.beginPath().arc(headX, headY - 2 * s, headR * 1.03, Math.PI, Math.PI * 2).fill({ color: 0x4c1d95 }).stroke({ width: lineW, color: ink });
    g.circle(headX, headY - 12 * s, 2.5 * s).fill({ color: 0xf8fafc });
  } else if (sp.prop === 'coon_mask') {
    g.roundRect(headX + eyeShiftX - 12 * s, eyeY - 5 * s, 24 * s, 10 * s, 4 * s).fill({ color: 0x1e293b });
    g.poly([headX - 12 * s, hTop + 4 * s, headX - 8 * s, hTop - 9 * s, headX - 2 * s, hTop + 2 * s]).fill({ color: 0x64748b });
    g.poly([headX + 12 * s, hTop + 4 * s, headX + 8 * s, hTop - 9 * s, headX + 2 * s, hTop + 2 * s]).fill({ color: 0x64748b });
  } else if (sp.prop === 'crab_claws' || sp.prop === 'crab_king') {
    g.circle(frontArmX + facing * 4 * s, frontArmY, 8 * s).fill({ color: 0xef4444 }).stroke({ width: 1.8 * s, color: ink });
    if (sp.prop === 'crab_king') {
      g.poly([headX - 9 * s, hTop + 2 * s, headX - 5 * s, hTop - 10 * s, headX, hTop - 2 * s, headX + 5 * s, hTop - 10 * s, headX + 9 * s, hTop + 2 * s])
        .fill({ color: 0xfacc15 }).stroke({ width: 1.5 * s, color: ink });
    }
  } else if (sp.prop === 'manbearpig') {
    // Bear ears + pig snout
    g.circle(headX - 15 * s, hTop + 4 * s, 6 * s).fill({ color: coat }).stroke({ width: 1.5 * s, color: ink });
    g.circle(headX + 15 * s, hTop + 4 * s, 6 * s).fill({ color: coat }).stroke({ width: 1.5 * s, color: ink });
    g.ellipse(headX + eyeShiftX, headY + 4 * s, 7 * s, 4.5 * s).fill({ color: 0xf472b6 }).stroke({ width: 1.4 * s, color: ink });
  } else if (sp.prop === 'mecha_streisand') {
    // Silver triangle crest & nose diamond
    g.poly([headX - 14 * s, hTop + 2 * s, headX, hTop - 18 * s, headX + 14 * s, hTop + 2 * s])
      .fill({ color: 0x64748b }).stroke({ width: 1.8 * s, color: ink });
    g.poly([headX + eyeShiftX, eyeY + 1 * s, headX + eyeShiftX + facing * 12 * s, eyeY + 5 * s, headX + eyeShiftX, eyeY + 8 * s])
      .fill({ color: 0x94a3b8 }).stroke({ width: 1.5 * s, color: ink });
  } else if (sp.prop === 'cthulhu' || sp.prop === 'satan_horns') {
    g.moveTo(headX - 8 * s, hTop + 4 * s).lineTo(headX - 18 * s, hTop - 14 * s);
    g.moveTo(headX + 8 * s, hTop + 4 * s).lineTo(headX + 18 * s, hTop - 14 * s);
    g.stroke({ width: 4 * s, color: sp.prop === 'satan_horns' ? 0xeab308 : 0x16a34a, cap: 'round' });
    if (sp.prop === 'cthulhu') {
      // Face tentacles
      for (let ti = -1; ti <= 1; ti++) {
        g.moveTo(headX + ti * 5 * s, headY + 7 * s).lineTo(headX + ti * 7 * s, headY + 21 * s);
        g.stroke({ width: 3.2 * s, color: 0x166534, cap: 'round' });
      }
    }
  } else if (sp.prop === 'visitor_antenna') {
    g.moveTo(headX, hTop + 2 * s).lineTo(headX, hTop - 11 * s);
    g.stroke({ width: 2.2 * s, color: ink });
    g.circle(headX, hTop - 12 * s, 3 * s).fill({ color: 0x94a3b8 }).stroke({ width: 1.2 * s, color: ink });
  } else if (sp.prop === 'critter_ears') {
    g.ellipse(headX - 9 * s, hTop - 5 * s, 4 * s, 10 * s).fill({ color: hat }).stroke({ width: 1.5 * s, color: ink });
    g.ellipse(headX + 9 * s, hTop - 5 * s, 4 * s, 10 * s).fill({ color: hat }).stroke({ width: 1.5 * s, color: ink });
  } else if (sp.prop === 'darth_chef') {
    g.beginPath().arc(headX, headY - 2 * s, headR * 1.12, Math.PI, Math.PI * 2).fill({ color: 0x0f172a }).stroke({ width: lineW, color: ink });
  }

  // Secondary Wiki Hat Styles (`hatStyle`)
  if (sp.hatStyle === 'cop_cap') {
    g.beginPath().arc(headX, headY - 4 * s, headR * 1.04, Math.PI, Math.PI * 2).fill({ color: hat }).stroke({ width: lineW, color: ink });
    g.roundRect(headX - headR * 1.05, headY - 8 * s, headR * 2.1, 4.5 * s, 2 * s).fill({ color: 0x0f172a }).stroke({ width: 1.3 * s, color: ink });
    g.circle(headX, headY - headR * 0.72, 3.2 * s).fill({ color: 0xfacc15 });
  } else if (sp.hatStyle === 'trucker_cap') {
    g.beginPath().arc(headX, headY - 4 * s, headR * 1.02, Math.PI, Math.PI * 2).fill({ color: hat }).stroke({ width: lineW, color: ink });
    g.roundRect(headX, headY - 7 * s, facing * headR * 1.25, 4 * s, 2 * s).fill({ color: hat }).stroke({ width: 1.4 * s, color: ink });
  } else if (sp.hatStyle === 'beret') {
    g.ellipse(headX - facing * 2 * s, hTop - 1 * s, headR * 1.05, 6.5 * s).fill({ color: hat }).stroke({ width: 1.5 * s, color: ink });
  } else if (sp.hatStyle === 'chef_toque') {
    g.roundRect(headX - 11 * s, hTop - 10 * s, 22 * s, 14 * s, 3 * s).fill({ color: 0xffffff }).stroke({ width: 1.5 * s, color: ink });
    g.circle(headX - 6 * s, hTop - 13 * s, 7.5 * s).fill({ color: 0xffffff }).stroke({ width: 1.4 * s, color: ink });
    g.circle(headX + 6 * s, hTop - 13 * s, 7.5 * s).fill({ color: 0xffffff }).stroke({ width: 1.4 * s, color: ink });
    g.circle(headX, hTop - 15 * s, 8 * s).fill({ color: 0xffffff }).stroke({ width: 1.4 * s, color: ink });
  } else if (sp.hatStyle === 'mouse_ears') {
    g.circle(headX - 15 * s, hTop - 4 * s, 9.5 * s).fill({ color: 0x09090b }).stroke({ width: 1.6 * s, color: ink });
    g.circle(headX + 15 * s, hTop - 4 * s, 9.5 * s).fill({ color: 0x09090b }).stroke({ width: 1.6 * s, color: ink });
  } else if (sp.hatStyle === 'halo') {
    g.ellipse(headX, hTop - 11 * s, 13 * s, 3.8 * s).stroke({ width: 2.6 * s, color: 0xfacc15 });
  } else if (sp.hatStyle === 'bow') {
    g.poly([headX - 7 * s, hTop - 4 * s, headX, hTop, headX - 7 * s, hTop + 4 * s]).fill({ color: accent }).stroke({ width: 1.2 * s, color: ink });
    g.poly([headX + 7 * s, hTop - 4 * s, headX, hTop, headX + 7 * s, hTop + 4 * s]).fill({ color: accent }).stroke({ width: 1.2 * s, color: ink });
  } else if (sp.hatStyle === 'crown' || sp.hatStyle === 'tiara') {
    g.poly([
      headX - 10 * s, hTop + 3 * s,
      headX - 7 * s, hTop - 9 * s,
      headX - 2 * s, hTop - 2 * s,
      headX, hTop - 11 * s,
      headX + 2 * s, hTop - 2 * s,
      headX + 7 * s, hTop - 9 * s,
      headX + 10 * s, hTop + 3 * s,
    ]).fill({ color: sp.hatStyle === 'tiara' ? 0xe2e8f0 : 0xfacc15 }).stroke({ width: 1.4 * s, color: ink });
  } else if (sp.hatStyle === 'chullo') {
    g.beginPath().arc(headX, headY - 2 * s, headR * 1.03, Math.PI, Math.PI * 2).fill({ color: hat }).stroke({ width: lineW, color: ink });
    g.circle(headX, headY - headR - 3 * s, 4.8 * s).fill({ color: accent }).stroke({ width: 1.3 * s, color: ink });
  } else if (sp.hatStyle === 'bat_cowl') {
    g.beginPath().arc(headX, headY - 1 * s, headR * 1.06, Math.PI, Math.PI * 2).fill({ color: 0x0f172a }).stroke({ width: lineW, color: ink });
    g.poly([headX - 12 * s, hTop + 4 * s, headX - 10 * s, hTop - 12 * s, headX - 4 * s, hTop + 2 * s]).fill({ color: 0x0f172a });
    g.poly([headX + 12 * s, hTop + 4 * s, headX + 10 * s, hTop - 12 * s, headX + 4 * s, hTop + 2 * s]).fill({ color: 0x0f172a });
  } else if (sp.hatStyle === 'santa_hat') {
    g.poly([headX - 15 * s, hTop + 4 * s, headX - 4 * s, hTop - 18 * s, headX + 14 * s, hTop + 4 * s])
      .fill({ color: 0xdc2626 }).stroke({ width: 1.6 * s, color: ink });
    g.roundRect(headX - 16 * s, hTop + 1 * s, 32 * s, 6 * s, 3 * s).fill({ color: 0xffffff }).stroke({ width: 1.3 * s, color: ink });
    g.circle(headX - 4 * s, hTop - 18 * s, 4.5 * s).fill({ color: 0xffffff }).stroke({ width: 1.2 * s, color: ink });
  } else if (sp.hatStyle === 'fish_fin') {
    g.poly([headX - 3 * s, hTop + 3 * s, headX - facing * 10 * s, hTop - 14 * s, headX + 6 * s, hTop + 2 * s])
      .fill({ color: 0x0d9488 }).stroke({ width: 1.5 * s, color: ink });
  } else if (sp.hatStyle === 'poof') {
    g.ellipse(headX, hTop - 5 * s, 12 * s, 10 * s).fill({ color: 0x18181b }).stroke({ width: 1.6 * s, color: ink });
  } else if (sp.hatStyle === 'kippa') {
    g.beginPath().arc(headX, hTop + 3 * s, 9 * s, Math.PI, Math.PI * 2).fill({ color: 0x1d4ed8 }).stroke({ width: 1.3 * s, color: ink });
  } else if (sp.hatStyle === 'top_hat') {
    // Slash (Vunter Slaush) tall black top hat + silver band
    g.roundRect(headX - headR * 1.15, hTop + 1 * s, headR * 2.3, 4.5 * s, 2 * s)
      .fill({ color: 0x09090b }).stroke({ width: 1.5 * s, color: ink });
    g.rect(headX - 11 * s, hTop - 19 * s, 22 * s, 21 * s)
      .fill({ color: 0x09090b }).stroke({ width: 1.5 * s, color: ink });
    g.rect(headX - 11 * s, hTop - 3 * s, 22 * s, 4 * s).fill({ color: 0xcbd5e1 });
  } else if (sp.hatStyle === 'fedora') {
    // Michael Jackson angled fedora
    g.ellipse(headX + facing * 2 * s, hTop + 2 * s, headR * 1.28, 4.2 * s)
      .fill({ color: 0x09090b }).stroke({ width: 1.4 * s, color: ink });
    g.poly([headX - 11 * s, hTop + 1 * s, headX - 7 * s, hTop - 11 * s, headX + 7 * s, hTop - 11 * s, headX + 11 * s, hTop + 1 * s])
      .fill({ color: 0x09090b }).stroke({ width: 1.4 * s, color: ink });
    g.rect(headX - 9 * s, hTop - 2 * s, 18 * s, 2.5 * s).fill({ color: 0xf8fafc });
  } else if (sp.hatStyle === 'headphones') {
    // PewDiePie gaming headset
    g.beginPath().arc(headX, headY - 2 * s, headR * 1.12, Math.PI, Math.PI * 2).stroke({ width: 3.4 * s, color: 0xb91c1c });
    g.roundRect(headX - headR * 1.18, headY - 8 * s, 6.5 * s, 14 * s, 3 * s)
      .fill({ color: 0xb91c1c }).stroke({ width: 1.4 * s, color: ink });
    g.roundRect(headX + headR * 1.18 - 6.5 * s, headY - 8 * s, 6.5 * s, 14 * s, 3 * s)
      .fill({ color: 0xb91c1c }).stroke({ width: 1.4 * s, color: ink });
  }

  // 7. Front arm + mitten + South Park Episode Weapons (flat construction-paper styling)
  g.moveTo(x + facing * 12 * s * wMul, torsoTopY + 6 * s).lineTo(frontArmX, frontArmY);
  g.stroke({ width: 8 * s, color: coat, cap: 'round' });
  const frontMittenCol = sp.id === 'stan' || sp.id === 'kyle' || sp.id === 'cartman' || sp.id === 'kenny' ? accent : skin;
  g.circle(frontArmX, frontArmY, 5.8 * s).fill({ color: frontMittenCol }).stroke({ width: lineW * 0.8, color: ink });

  if (appearance.archetype === 'player') {
    const spm = appearance.southParkMelee;
    const mw = appearance.meleeWeapon ?? 'sword';
    const swingAng = swing > 0 ? facing * (0.25 + swing * 0.9) : -facing * 0.4;
    const tipX = frontArmX + Math.sin(swingAng) * 32 * s + facing * 14 * s;
    const tipY = frontArmY - Math.cos(swingAng) * 26 * s;
    if (spm === 'sp_sword_truths') {
      // Sword of a Thousand Truths (matte steel-blue pixel blade + flat gold crossguard; no harsh neon glow)
      g.moveTo(frontArmX, frontArmY).lineTo(tipX, tipY);
      g.stroke({ width: 6.4 * s, color: ink, cap: 'round' });
      g.moveTo(frontArmX, frontArmY).lineTo(tipX, tipY);
      g.stroke({ width: 3.8 * s, color: flashWhite ? 0xffffff : 0x60a5fa, cap: 'round' });
      g.moveTo(frontArmX, frontArmY).lineTo(tipX, tipY);
      g.stroke({ width: 1.5 * s, color: 0xdbeafe, cap: 'round' });
      const guardX = frontArmX + facing * 4 * s;
      g.moveTo(guardX - 6 * s, frontArmY + 4 * s).lineTo(guardX + 6 * s, frontArmY - 4 * s);
      g.stroke({ width: 3.4 * s, color: 0xd97706, cap: 'round' });
    } else if (spm === 'sp_elf_staff') {
      // High Jew Elf King's Staff (flat wooden branch + muted emerald jewel)
      const gripX = frontArmX - facing * 8 * s;
      const gripY = frontArmY + 11 * s;
      g.moveTo(gripX, gripY).lineTo(tipX, tipY);
      g.stroke({ width: 5.8 * s, color: ink, cap: 'round' });
      g.moveTo(gripX, gripY).lineTo(tipX, tipY);
      g.stroke({ width: 3.6 * s, color: 0x78350f, cap: 'round' });
      g.circle(tipX, tipY, 5.8 * s).fill({ color: 0x15803d }).stroke({ width: 1.5 * s, color: ink });
    } else if (spm === 'sp_nightstick') {
      // Officer Cartman's Authoritah! Nightstick (flat black baton + grey grip)
      const endX = tipX * 0.92 + frontArmX * 0.08;
      const endY = tipY * 0.92 + frontArmY * 0.08;
      g.moveTo(frontArmX, frontArmY).lineTo(endX, endY);
      g.stroke({ width: 5.6 * s, color: 0x18181b, cap: 'round' });
      g.circle(endX, endY, 2.2 * s).fill({ color: 0x94a3b8 });
      g.moveTo(frontArmX, frontArmY).lineTo(frontArmX - facing * 7 * s, frontArmY - 7 * s);
      g.stroke({ width: 3.8 * s, color: 0x3f3f46, cap: 'round' });
    } else if (spm === 'sp_ninja_sai') {
      // Mysterion / Ninja Kenny's twin-pronged flat steel Sai
      g.moveTo(frontArmX, frontArmY).lineTo(tipX, tipY);
      g.stroke({ width: 5.0 * s, color: ink, cap: 'round' });
      g.moveTo(frontArmX, frontArmY).lineTo(tipX, tipY);
      g.stroke({ width: 2.8 * s, color: 0x94a3b8, cap: 'round' });
      g.moveTo(frontArmX - 5 * s, frontArmY - 3 * s).lineTo(frontArmX + 5 * s, frontArmY + 3 * s);
      g.stroke({ width: 2.8 * s, color: 0x581c87, cap: 'round' });
    } else if (mw === 'staff') {
      // Hockey stick / Broom fallback
      g.moveTo(frontArmX - facing * 8 * s, frontArmY + 8 * s).lineTo(tipX, tipY);
      g.stroke({ width: 4 * s, color: 0xb45309, cap: 'round' });
      g.moveTo(tipX, tipY).lineTo(tipX + facing * 9 * s, tipY + 4 * s);
      g.stroke({ width: 5 * s, color: 0x18181b, cap: 'round' });
    } else if (mw === 'umbrella') {
      g.moveTo(frontArmX, frontArmY).lineTo(tipX, tipY);
      g.stroke({ width: 3.5 * s, color: 0x64748b, cap: 'round' });
      g.beginPath().arc(tipX, tipY, 11 * s, Math.PI, Math.PI * 2).fill({ color: accent }).stroke({ width: 1.5 * s, color: ink });
    } else {
      // Stick of Truth wooden sword / dagger fallback
      g.moveTo(frontArmX, frontArmY).lineTo(tipX, tipY);
      g.stroke({ width: 4.5 * s, color: mw === 'dual_daggers' ? 0x94a3b8 : 0x78350f, cap: 'round' });
    }
  }

  // Block pillow/trash-can lid shield visual
  if (isBlocking) {
    g.roundRect(x + facing * 22 * s, bodyY - 48 * s, 7 * s, 32 * s, 3 * s)
      .fill({ color: 0x94a3b8 })
      .stroke({ width: 1.8 * s, color: ink });
  }
}

function drawThemedUniverseCharacter(
  g: Graphics,
  x: number,
  y: number,
  facing: 1 | -1,
  action: FighterAction,
  actionProgress: number,
  runPhase: number,
  time: number,
  appearance: StickAppearance,
  spec: UniverseCharacterSpec,
  flashWhite: boolean,
  isBlocking: boolean,
  isWindup: boolean,
): void {
  const s = (appearance.scale || 1) * (spec.scale || 1);
  const ink = 0x09090b;
  const lineW = Math.max(1.8, 2.2 * s);
  const primary = flashWhite ? 0xffffff : spec.primaryColor;
  const secondary = flashWhite ? 0xf8fafc : spec.secondaryColor;
  const skin = flashWhite ? 0xffffff : spec.skinColor;
  const accent = flashWhite ? 0xffffff : spec.accentColor;
  const hairCol = flashWhite ? 0xffffff : (spec.hairColor ?? 0x18181b);

  const isRunning = action === 'run';
  const isAirborne = action === 'jump' || action === 'fall';
  const isAttacking =
    action === 'light1' ||
    action === 'light2' ||
    action === 'light3' ||
    action === 'heavy' ||
    action === 'airSlam' ||
    action === 'special';
  const isDowned = action === 'downed';

  const walkSwing = isRunning ? Math.sin(runPhase * 1.1) : 0;
  const idleBob = isRunning ? Math.abs(Math.sin(runPhase * 1.1)) * -3.5 * s : Math.sin(time * 3.4) * 1.2 * s;
  const bodyY = y + idleBob + (isDowned ? 22 * s : 0);
  const lean = isRunning ? facing * 3.5 * s : isAttacking ? facing * 4.5 * s : 0;

  // Aura effects behind body (Matrix code aura / Saiyan / God ki / Heroic powerup)
  const tier = appearance.transformTier ?? 1;
  const tSpec = tier >= 2 ? getTransformSpecByTier(tier) : null;
  const transformColor = tSpec
    ? tSpec.whiteTipHighlight
      ? 0xf8fafc
      : tSpec.shiftAuraColors
        ? shiftHexHue(accent, time * tSpec.shiftSpeed)
        : tier >= 4
          ? 0xfacc15
          : tier === 3
            ? 0xef4444
            : accent
    : null;
  if (spec.accessory === 'aura_god' || tSpec !== null || action === 'powerup') {
    const auraColor = transformColor ?? accent;
    const pulse = 1 + Math.sin(time * 9) * 0.08;
    g.ellipse(x + lean * 0.4, bodyY - 34 * s, 28 * s * pulse, 44 * s * pulse)
      .fill({ color: auraColor, alpha: 0.16 })
      .stroke({ width: 2 * s, color: auraColor, alpha: 0.45 });
  } else if (spec.accessory === 'matrix_code_aura') {
    for (let mi = -2; mi <= 2; mi++) {
      const rx = x + mi * 11 * s;
      const ry = bodyY - 62 * s + ((time * 55 + Math.abs(mi) * 19) % 58) * s;
      g.rect(rx, ry, 2.2 * s, 9 * s).fill({ color: 0x22c55e, alpha: 0.55 });
    }
  }

  // Ground shadow
  g.ellipse(x, y + 2 * s, 19 * s, 4.5 * s).fill({ color: 0x000000, alpha: 0.3 });

  // Back wings / capes / sentinel tentacles / trogdor tail
  const torsoTopY =
    spec.silhouette === 'cartoon_round'
      ? bodyY - 46 * s
      : spec.silhouette === 'armored_titan'
        ? bodyY - 60 * s
        : bodyY - 54 * s;
  const hipY = bodyY - 17 * s;

  if (spec.accessory === 'cape_hero' || spec.accessory === 'trenchcoat') {
    const capeCol = spec.accessory === 'trenchcoat' ? 0x0f172a : accent;
    const billow = isRunning ? -facing * 12 * s : -facing * 5 * s;
    g.poly([
      x + lean * 0.4,
      torsoTopY + 4 * s,
      x - facing * 22 * s + billow,
      bodyY - 6 * s,
      x + lean * 0.2 + facing * 6 * s,
      bodyY - 10 * s,
    ])
      .fill({ color: capeCol, alpha: 0.94 })
      .stroke({ width: lineW * 0.8, color: ink });
  } else if (spec.accessory === 'wings_cyber') {
    for (const side of [-1, 1] as const) {
      g.poly([
        x + lean * 0.4,
        torsoTopY + 8 * s,
        x + side * 30 * s,
        torsoTopY - 12 * s,
        x + side * 24 * s,
        torsoTopY + 14 * s,
      ])
        .fill({ color: accent, alpha: 0.88 })
        .stroke({ width: lineW * 0.75, color: ink });
    }
  } else if (spec.accessory === 'sentinel_tentacles') {
    for (let ti = 0; ti < 4; ti++) {
      const ang = -0.7 + ti * 0.46 + Math.sin(time * 5 + ti) * 0.14;
      const sx = x - facing * 6 * s;
      const sy = torsoTopY + (6 + ti * 7) * s;
      const ex = sx - facing * Math.cos(ang) * 32 * s;
      const ey = sy + Math.sin(ang) * 26 * s;
      g.moveTo(sx, sy).lineTo(ex, ey).stroke({ width: 3.4 * s, color: secondary, cap: 'round' });
      g.circle(ex, ey, 3.2 * s).fill({ color: accent });
    }
  } else if (spec.accessory === 'tail_saiyan' || spec.accessory === 'trogdor_dragon') {
    const tailCol = spec.accessory === 'trogdor_dragon' ? 0x16a34a : 0x78350f;
    g.moveTo(x - facing * 6 * s, hipY)
      .quadraticCurveTo(x - facing * 24 * s, hipY - 12 * s, x - facing * 30 * s, hipY - 2 * s)
      .stroke({ width: 4.5 * s, color: tailCol, cap: 'round' });
    if (spec.accessory === 'trogdor_dragon') {
      // Iconic beefy arm + consummate Vs!
      g.poly([
        x - facing * 4 * s, torsoTopY + 6 * s,
        x - facing * 14 * s, torsoTopY - 8 * s,
        x - facing * 8 * s, torsoTopY + 6 * s,
      ]).fill({ color: 0x22c55e }).stroke({ width: 1.5 * s, color: ink });
    }
  } else if (spec.accessory === 'spiked_shell') {
    g.ellipse(x - facing * 10 * s, (torsoTopY + hipY) * 0.5, 13 * s, 21 * s)
      .fill({ color: 0x15803d })
      .stroke({ width: lineW, color: ink });
    for (let si = -1; si <= 1; si++) {
      g.poly([
        x - facing * 17 * s, (torsoTopY + hipY) * 0.5 + si * 9 * s - 4 * s,
        x - facing * 26 * s, (torsoTopY + hipY) * 0.5 + si * 9 * s,
        x - facing * 17 * s, (torsoTopY + hipY) * 0.5 + si * 9 * s + 4 * s,
      ]).fill({ color: 0xf8fafc }).stroke({ width: 1.3 * s, color: ink });
    }
  } else if (spec.accessory === 'sandevistan_spine') {
    for (let si = 0; si < 5; si++) {
      g.roundRect(x - facing * 12 * s, torsoTopY + (3 + si * 6.5) * s, 6 * s, 4.5 * s, 1.5 * s)
        .fill({ color: accent })
        .stroke({ width: 1 * s, color: ink });
    }
  } else if (spec.accessory === 'super_tails') {
    for (const offset of [-6, 6] as const) {
      g.ellipse(x - facing * 18 * s, hipY + offset * s * 0.5, 11 * s, 5.5 * s)
        .fill({ color: primary })
        .stroke({ width: 1.4 * s, color: ink });
      g.circle(x - facing * 25 * s, hipY + offset * s * 0.5, 3.6 * s).fill({ color: 0xf8fafc });
    }
  } else if (spec.accessory === 'three_swords') {
    for (let si = 0; si < 3; si++) {
      const sy = hipY - si * 4 * s;
      g.moveTo(x - facing * 14 * s, sy).lineTo(x + facing * 10 * s, sy - 6 * s)
        .stroke({ width: 2.6 * s, color: si === 0 ? 0xf8fafc : 0x22c55e, cap: 'round' });
    }
  } else if (spec.accessory === 'edgerunner_jacket') {
    g.poly([
      x - 13 * s + lean * 0.5, torsoTopY - 3 * s,
      x + 13 * s + lean * 0.5, torsoTopY - 3 * s,
      x + 10 * s + lean * 0.4, torsoTopY + 11 * s,
      x - 10 * s + lean * 0.4, torsoTopY + 11 * s,
    ]).fill({ color: 0xfacc15 }).stroke({ width: 1.5 * s, color: ink });
  }

  // Legs + boots/feet
  const leftFootX = x - 7 * s + walkSwing * 9 * s;
  const rightFootX = x + 7 * s - walkSwing * 9 * s;
  const leftFootY = y - (isAirborne ? 5 * s : Math.max(0, walkSwing) * 4 * s);
  const rightFootY = y - (isAirborne ? 3 * s : Math.max(0, -walkSwing) * 4 * s);

  if (spec.silhouette === 'mech_sentinel') {
    // Floating thrusters / cyber pods instead of organic legs
    g.poly([x - 12 * s, hipY, x + 12 * s, hipY, x + 6 * s, y - 5 * s, x - 6 * s, y - 5 * s])
      .fill({ color: secondary })
      .stroke({ width: lineW, color: ink });
    g.circle(x, y - 3 * s, 5 * s).fill({ color: accent, alpha: 0.7 });
  } else {
    const legW = spec.silhouette === 'armored_titan' ? 8.5 * s : 6.4 * s;
    g.moveTo(x - 6 * s, hipY).lineTo(leftFootX, leftFootY).stroke({ width: legW, color: secondary, cap: 'round' });
    g.moveTo(x + 6 * s, hipY).lineTo(rightFootX, rightFootY).stroke({ width: legW, color: secondary, cap: 'round' });
    // Boots
    g.ellipse(leftFootX + facing * 3 * s, leftFootY, 6.5 * s, 3.6 * s)
      .fill({ color: spec.silhouette === 'cartoon_round' ? accent : 0x18181b })
      .stroke({ width: 1.4 * s, color: ink });
    g.ellipse(rightFootX + facing * 3 * s, rightFootY, 6.5 * s, 3.6 * s)
      .fill({ color: spec.silhouette === 'cartoon_round' ? accent : 0x18181b })
      .stroke({ width: 1.4 * s, color: ink });
  }

  // Torso by silhouette
  const torsoMidY = (torsoTopY + hipY) * 0.5;
  const swing = isAttacking ? Math.sin(actionProgress * Math.PI) : 0;
  const backArmX = x - facing * 15 * s + lean * 0.4;
  const backArmY = torsoTopY + 18 * s;
  const frontArmX = x + facing * (17 + swing * 22) * s + lean * 0.6;
  const frontArmY = torsoTopY + (isAttacking ? 8 - swing * 12 : isWindup ? -6 : 16) * s;

  // Back arm
  g.moveTo(x - facing * 9 * s + lean * 0.5, torsoTopY + 6 * s)
    .lineTo(backArmX, backArmY)
    .stroke({ width: 6.4 * s, color: primary, cap: 'round' });
  g.circle(backArmX, backArmY, 4.4 * s)
    .fill({ color: spec.accessory === 'boxing_gloves' ? 0xdc2626 : skin })
    .stroke({ width: 1.4 * s, color: ink });

  if (spec.silhouette === 'cartoon_round') {
    g.roundRect(x - 16 * s + lean * 0.5, torsoTopY, 32 * s, hipY - torsoTopY + 5 * s, 12 * s)
      .fill({ color: primary })
      .stroke({ width: lineW, color: ink });
    // Belly/star/emblem detail
    g.circle(x + lean * 0.5, torsoMidY, 6.5 * s).fill({ color: secondary });
  } else if (spec.silhouette === 'armored_titan') {
    g.poly([
      x - 19 * s + lean * 0.5, torsoTopY,
      x + 19 * s + lean * 0.5, torsoTopY,
      x + 13 * s + lean * 0.3, hipY + 3 * s,
      x - 13 * s + lean * 0.3, hipY + 3 * s,
    ])
      .fill({ color: primary })
      .stroke({ width: lineW, color: ink });
    // Pauldrons
    g.ellipse(x - 18 * s + lean * 0.5, torsoTopY + 4 * s, 7.5 * s, 5.5 * s)
      .fill({ color: secondary }).stroke({ width: 1.5 * s, color: ink });
    g.ellipse(x + 18 * s + lean * 0.5, torsoTopY + 4 * s, 7.5 * s, 5.5 * s)
      .fill({ color: secondary }).stroke({ width: 1.5 * s, color: ink });
  } else if (spec.silhouette === 'mech_sentinel') {
    g.roundRect(x - 17 * s + lean * 0.5, torsoTopY - 2 * s, 34 * s, hipY - torsoTopY + 6 * s, 8 * s)
      .fill({ color: primary })
      .stroke({ width: lineW, color: ink });
    g.circle(x + lean * 0.5, torsoMidY - 2 * s, 6.2 * s)
      .fill({ color: accent })
      .stroke({ width: 1.5 * s, color: ink });
  } else {
    // heroic_fighter (martial arts gi / fitted battle suit)
    g.poly([
      x - 14 * s + lean * 0.5, torsoTopY,
      x + 14 * s + lean * 0.5, torsoTopY,
      x + 10 * s + lean * 0.3, hipY + 2 * s,
      x - 10 * s + lean * 0.3, hipY + 2 * s,
    ])
      .fill({ color: primary })
      .stroke({ width: lineW, color: ink });
    if (spec.accessory === 'gi_sash') {
      g.rect(x - 11 * s + lean * 0.3, hipY - 5 * s, 22 * s, 5.5 * s)
        .fill({ color: secondary })
        .stroke({ width: 1.2 * s, color: ink });
    } else if (spec.accessory === 'saiyan_armor' || spec.accessory === 'spartan_chest') {
      g.roundRect(x - 12 * s + lean * 0.4, torsoTopY + 2 * s, 24 * s, 18 * s, 4 * s)
        .fill({ color: secondary })
        .stroke({ width: 1.4 * s, color: ink });
    }
  }

  // Head
  const headR = spec.silhouette === 'cartoon_round' ? 16.5 * s : 13 * s;
  const headX = x + lean * 0.75;
  const headY = torsoTopY - headR * 0.85;
  const hTop = headY - headR;
  const eyeShiftX = facing * 3.8 * s;

  g.circle(headX, headY, headR)
    .fill({ color: spec.silhouette === 'mech_sentinel' ? primary : skin })
    .stroke({ width: lineW, color: ink });

  // Eyes / Visor / Shades
  if (spec.headgear === 'cyber_shades' || spec.headgear === 'netrunner_visor') {
    g.roundRect(headX + eyeShiftX - 10 * s, headY - 4 * s, 20 * s, 5.5 * s, 1.5 * s)
      .fill({ color: spec.headgear === 'netrunner_visor' ? 0x0f172a : 0x09090b })
      .stroke({ width: 1.4 * s, color: accent });
  } else if (spec.headgear === 'samus_helmet' || spec.headgear === 'spartan_helmet' || spec.headgear === 'falcon_helmet') {
    g.circle(headX, headY, headR * 1.08)
      .fill({ color: primary })
      .stroke({ width: lineW, color: ink });
    const visorColor = spec.headgear === 'samus_helmet' ? 0x22c55e : spec.headgear === 'falcon_helmet' ? 0x0ea5e9 : 0xfacc15;
    g.poly([
      headX + eyeShiftX - 9 * s, headY - 5 * s,
      headX + eyeShiftX + 10 * s, headY - 5 * s,
      headX + eyeShiftX + 8 * s, headY + 3 * s,
      headX + eyeShiftX - 7 * s, headY + 3 * s,
    ])
      .fill({ color: visorColor })
      .stroke({ width: 1.4 * s, color: ink });
  } else if (spec.headgear === 'halo_visor' || spec.silhouette === 'mech_sentinel') {
    g.roundRect(headX + eyeShiftX - 9 * s, headY - 4 * s, 18 * s, 7 * s, 3 * s)
      .fill({ color: accent })
      .stroke({ width: 1.4 * s, color: ink });
  } else if (spec.headgear === 'wrestler_mask') {
    g.circle(headX, headY, headR * 1.05).fill({ color: secondary }).stroke({ width: lineW, color: ink });
    g.poly([
      headX + eyeShiftX - 9 * s, headY - 4 * s,
      headX + eyeShiftX + 9 * s, headY - 4 * s,
      headX + eyeShiftX + 6 * s, headY + 3 * s,
      headX + eyeShiftX - 6 * s, headY + 3 * s,
    ]).fill({ color: skin });
    g.circle(headX + eyeShiftX - 3.5 * s, headY - 1 * s, 2.2 * s).fill({ color: ink });
    g.circle(headX + eyeShiftX + 3.5 * s, headY - 1 * s, 2.2 * s).fill({ color: ink });
  } else {
    // Expressive eyes
    g.circle(headX + eyeShiftX - 4 * s, headY - 1.5 * s, 2.4 * s).fill({ color: ink });
    g.circle(headX + eyeShiftX + 4 * s, headY - 1.5 * s, 2.4 * s).fill({ color: ink });
    if (isAttacking || isWindup) {
      g.moveTo(headX + eyeShiftX - 7 * s, headY - 5 * s)
        .lineTo(headX + eyeShiftX - 1 * s, headY - 3 * s)
        .stroke({ width: 2 * s, color: ink });
      g.moveTo(headX + eyeShiftX + 7 * s, headY - 5 * s)
        .lineTo(headX + eyeShiftX + 1 * s, headY - 3 * s)
        .stroke({ width: 2 * s, color: ink });
    }
  }

  // Hair styles (DBZ spikes, Sonic/Lombax/Pika ears, horns, etc.)
  const hs = spec.hairStyle ?? 'none';
  if (hs === 'goku_spikes' || hs === 'broly_wild') {
    const spikeCol = transformColor ?? hairCol;
    const scaleMult = hs === 'broly_wild' ? 1.25 : 1;
    const spikes = [
      [-12, -4, -22, -16, -5, -11],
      [-7, -10, -14, -26, -1, -14],
      [-1, -12, 3, -27, 7, -11],
      [6, -10, 19, -20, 11, -3],
    ];
    for (const [x1, y1, tx, ty, x2, y2] of spikes) {
      g.poly([
        headX + x1 * s * scaleMult, headY + y1 * s * scaleMult,
        headX + tx * s * scaleMult, headY + ty * s * scaleMult,
        headX + x2 * s * scaleMult, headY + y2 * s * scaleMult,
      ])
        .fill({ color: spikeCol })
        .stroke({ width: 1.4 * s, color: ink });
    }
  } else if (hs === 'vegeta_flame') {
    const spikeCol = transformColor ?? hairCol;
    g.poly([
      headX - 11 * s, hTop + 4 * s,
      headX - 7 * s, hTop - 19 * s,
      headX, hTop - 13 * s,
      headX + 7 * s, hTop - 21 * s,
      headX + 11 * s, hTop + 4 * s,
    ])
      .fill({ color: spikeCol })
      .stroke({ width: 1.5 * s, color: ink });
  } else if (hs === 'trunks_part') {
    g.poly([headX - 13 * s, hTop + 8 * s, headX - 8 * s, hTop - 8 * s, headX, hTop + 2 * s, headX + 8 * s, hTop - 8 * s, headX + 13 * s, hTop + 8 * s])
      .fill({ color: hairCol })
      .stroke({ width: 1.4 * s, color: ink });
  } else if (hs === 'slick_matrix' || hs === 'twins_dreads') {
    g.beginPath()
      .arc(headX, headY - 2 * s, headR * 1.03, Math.PI, Math.PI * 2)
      .fill({ color: hairCol })
      .stroke({ width: 1.4 * s, color: ink });
    if (hs === 'twins_dreads') {
      g.rect(headX - 13 * s, headY - 2 * s, 4 * s, 14 * s).fill({ color: hairCol });
      g.rect(headX + 9 * s, headY - 2 * s, 4 * s, 14 * s).fill({ color: hairCol });
    }
  } else if (hs === 'pika_ears' || hs === 'lombax_ears' || hs === 'sly_ears' || hs === 'jak_ears' || hs === 'beerus_ears') {
    const earCol = hs === 'beerus_ears' ? skin : hs === 'jak_ears' ? skin : primary;
    g.poly([headX - 10 * s, hTop + 4 * s, headX - 15 * s, hTop - 16 * s, headX - 3 * s, hTop + 2 * s])
      .fill({ color: earCol }).stroke({ width: 1.4 * s, color: ink });
    g.poly([headX + 10 * s, hTop + 4 * s, headX + 15 * s, hTop - 16 * s, headX + 3 * s, hTop + 2 * s])
      .fill({ color: earCol }).stroke({ width: 1.4 * s, color: ink });
  } else if (hs === 'marzipan_ponytail' || hs === 'ponytail') {
    g.ellipse(headX - facing * 13 * s, headY - 3 * s, 5 * s, 11 * s)
      .fill({ color: hairCol }).stroke({ width: 1.4 * s, color: ink });
  } else if (hs === 'horns_black' || hs === 'horns_frieza' || hs === 'piccolo_antennae' || hs === 'buu_antenna' || hs === 'cell_crown') {
    const hCol = hs === 'horns_frieza' ? 0x09090b : hs === 'cell_crown' ? 0x166534 : accent;
    if (hs === 'buu_antenna') {
      g.moveTo(headX, hTop + 1 * s).quadraticCurveTo(headX - facing * 10 * s, hTop - 16 * s, headX - facing * 15 * s, hTop - 6 * s)
        .stroke({ width: 4 * s, color: skin, cap: 'round' });
    } else if (hs === 'cell_crown') {
      g.poly([headX - 12 * s, hTop + 4 * s, headX - 14 * s, hTop - 15 * s, headX - 3 * s, hTop + 2 * s])
        .fill({ color: hCol }).stroke({ width: 1.5 * s, color: ink });
      g.poly([headX + 12 * s, hTop + 4 * s, headX + 14 * s, hTop - 15 * s, headX + 3 * s, hTop + 2 * s])
        .fill({ color: hCol }).stroke({ width: 1.5 * s, color: ink });
    } else {
      g.moveTo(headX - 7 * s, hTop + 3 * s).lineTo(headX - 15 * s, hTop - 13 * s).stroke({ width: 3.6 * s, color: hCol, cap: 'round' });
      g.moveTo(headX + 7 * s, hTop + 3 * s).lineTo(headX + 15 * s, hTop - 13 * s).stroke({ width: 3.6 * s, color: hCol, cap: 'round' });
    }
  } else if (hs === 'sonic_quills' || hs === 'knuckles_dreads') {
    const qCol = transformColor ?? (hs === 'knuckles_dreads' ? 0xdc2626 : primary);
    for (let qi = 0; qi < 3; qi++) {
      g.poly([
        headX - facing * 4 * s, headY - (7 - qi * 5) * s,
        headX - facing * 22 * s, headY - (12 - qi * 7) * s,
        headX - facing * 2 * s, headY - (2 - qi * 5) * s,
      ]).fill({ color: qCol }).stroke({ width: 1.4 * s, color: ink });
    }
  } else if (hs === 'tails_tuft') {
    g.poly([headX - 10 * s, hTop + 4 * s, headX - 13 * s, hTop - 12 * s, headX - 2 * s, hTop + 2 * s])
      .fill({ color: primary }).stroke({ width: 1.4 * s, color: ink });
    g.poly([headX + 10 * s, hTop + 4 * s, headX + 13 * s, hTop - 12 * s, headX + 2 * s, hTop + 2 * s])
      .fill({ color: primary }).stroke({ width: 1.4 * s, color: ink });
  } else if (hs === 'david_pomp' || hs === 'franky_pomp' || hs === 'zoro_moss') {
    const pCol = hs === 'zoro_moss' ? 0x22c55e : hs === 'franky_pomp' ? 0x38bdf8 : hairCol;
    g.poly([
      headX - 11 * s, hTop + 5 * s,
      headX + facing * 13 * s, hTop - (hs === 'franky_pomp' ? 14 : 9) * s,
      headX + 10 * s, hTop + 5 * s,
    ]).fill({ color: pCol }).stroke({ width: 1.4 * s, color: ink });
  } else if (hs === 'nami_waves') {
    g.ellipse(headX - facing * 9 * s, headY + 2 * s, 7 * s, 14 * s).fill({ color: 0xf97316 }).stroke({ width: 1.4 * s, color: ink });
  } else if (hs === 'brook_afro') {
    g.circle(headX, hTop - 2 * s, headR * 1.15).fill({ color: 0x09090b }).stroke({ width: 1.6 * s, color: ink });
  }

  // Headgear overlay (Mario cap, Link cap, Propeller cap, Crown, Bowler hat, etc.)
  const hg = spec.headgear ?? 'none';
  if (hg === 'mario_cap' || hg === 'cap_green') {
    const capCol = hg === 'mario_cap' ? 0xdc2626 : 0x16a34a;
    g.beginPath().arc(headX, headY - 3 * s, headR * 1.05, Math.PI, Math.PI * 2).fill({ color: capCol }).stroke({ width: lineW, color: ink });
    g.roundRect(headX, headY - 6 * s, facing * headR * 1.25, 4 * s, 2 * s).fill({ color: capCol }).stroke({ width: 1.4 * s, color: ink });
    g.circle(headX + facing * 3 * s, headY - 11 * s, 4 * s).fill({ color: 0xffffff });
  } else if (hg === 'straw_hat') {
    g.ellipse(headX, hTop + 3 * s, headR * 1.55, 4.5 * s).fill({ color: 0xfacc15 }).stroke({ width: 1.5 * s, color: ink });
    g.beginPath().arc(headX, hTop + 3 * s, headR * 0.95, Math.PI, Math.PI * 2).fill({ color: 0xfacc15 }).stroke({ width: 1.5 * s, color: ink });
    g.rect(headX - headR * 0.92, hTop - 1 * s, headR * 1.84, 3.5 * s).fill({ color: 0xdc2626 });
  } else if (hg === 'sanji_curl') {
    g.poly([headX - 8 * s, hTop + 3 * s, headX + facing * 10 * s, headY + 2 * s, headX + 8 * s, hTop + 3 * s])
      .fill({ color: 0xfacc15 }).stroke({ width: 1.4 * s, color: ink });
  } else if (hg === 'link_cap') {
    g.poly([headX - 11 * s, hTop + 5 * s, headX - facing * 17 * s, hTop - 12 * s, headX + 11 * s, hTop + 5 * s])
      .fill({ color: 0x15803d }).stroke({ width: 1.5 * s, color: ink });
  } else if (hg === 'propeller_cap') {
    g.beginPath().arc(headX, headY - 3 * s, headR * 1.03, Math.PI, Math.PI * 2).fill({ color: 0xef4444 }).stroke({ width: lineW, color: ink });
    g.rect(headX - 11 * s, hTop - 6 * s, 22 * s, 3 * s).fill({ color: 0xfacc15 }).stroke({ width: 1.2 * s, color: ink });
    g.rect(headX - 1.5 * s, hTop - 6 * s, 3 * s, 6 * s).fill({ color: 0x64748b });
  } else if (hg === 'crown') {
    g.poly([
      headX - 10 * s, hTop + 3 * s,
      headX - 7 * s, hTop - 10 * s,
      headX - 2 * s, hTop - 2 * s,
      headX, hTop - 12 * s,
      headX + 2 * s, hTop - 2 * s,
      headX + 7 * s, hTop - 10 * s,
      headX + 10 * s, hTop + 3 * s,
    ]).fill({ color: 0xfacc15 }).stroke({ width: 1.5 * s, color: ink });
  } else if (hg === 'bowler_hat' || hg === 'tricorn_hat') {
    const hatCol = hg === 'tricorn_hat' ? 0x27272a : 0x18181b;
    g.ellipse(headX, hTop + 2 * s, headR * 1.25, 4 * s).fill({ color: hatCol }).stroke({ width: 1.4 * s, color: ink });
    g.roundRect(headX - 9 * s, hTop - 10 * s, 18 * s, 12 * s, 4 * s).fill({ color: hatCol }).stroke({ width: 1.4 * s, color: ink });
  } else if (hg === 'cog_bandana') {
    g.rect(headX - headR, headY - 10 * s, headR * 2, 5.5 * s).fill({ color: accent }).stroke({ width: 1.2 * s, color: ink });
  } else if (hg === 'cat_ears' || hg === 'fox_ear_headset') {
    g.poly([headX - 10 * s, hTop + 4 * s, headX - 13 * s, hTop - 11 * s, headX - 3 * s, hTop + 2 * s])
      .fill({ color: accent }).stroke({ width: 1.4 * s, color: ink });
    g.poly([headX + 10 * s, hTop + 4 * s, headX + 13 * s, hTop - 11 * s, headX + 3 * s, hTop + 2 * s])
      .fill({ color: accent }).stroke({ width: 1.4 * s, color: ink });
  }

  if (spec.accessory === 'halo_ring') {
    g.ellipse(headX, hTop - 12 * s, 11 * s, 3.5 * s).stroke({ width: 2.5 * s, color: 0xfacc15 });
  }

  // Front arm & accessory weapon
  g.moveTo(x + facing * 10 * s + lean * 0.5, torsoTopY + 6 * s)
    .lineTo(frontArmX, frontArmY)
    .stroke({ width: 6.6 * s, color: spec.accessory === 'silver_arm' ? 0xcbd5e1 : primary, cap: 'round' });
  g.circle(frontArmX, frontArmY, 4.6 * s)
    .fill({ color: spec.accessory === 'boxing_gloves' ? 0xdc2626 : spec.accessory === 'silver_arm' ? 0x94a3b8 : skin })
    .stroke({ width: 1.4 * s, color: ink });

  const swingAng = swing > 0 ? facing * (0.25 + swing * 0.9) : -facing * 0.35;
  const tipX = frontArmX + Math.sin(swingAng) * 30 * s + facing * 14 * s;
  const tipY = frontArmY - Math.cos(swingAng) * 24 * s;

  if (spec.accessory === 'blades_chaos' || spec.accessory === 'energy_sword') {
    const bladeCol = spec.accessory === 'blades_chaos' ? 0xf97316 : 0x38bdf8;
    g.moveTo(frontArmX, frontArmY).lineTo(tipX, tipY).stroke({ width: 5.5 * s, color: ink, cap: 'round' });
    g.moveTo(frontArmX, frontArmY).lineTo(tipX, tipY).stroke({ width: 3.2 * s, color: bladeCol, cap: 'round' });
  } else if (spec.accessory === 'monowire') {
    g.moveTo(frontArmX, frontArmY)
      .quadraticCurveTo(frontArmX + facing * 18 * s, frontArmY + 12 * s, tipX + facing * 16 * s, tipY)
      .stroke({ width: 2.6 * s, color: 0xf97316, cap: 'round' });
  } else if (spec.accessory === 'key_blade_wrench') {
    g.moveTo(frontArmX, frontArmY).lineTo(tipX, tipY).stroke({ width: 4.8 * s, color: 0x94a3b8, cap: 'round' });
    g.circle(tipX, tipY, 5.2 * s).fill({ color: accent }).stroke({ width: 1.4 * s, color: ink });
  } else if (spec.melee === 'staff' || spec.melee === 'umbrella') {
    g.moveTo(frontArmX - facing * 7 * s, frontArmY + 8 * s).lineTo(tipX, tipY)
      .stroke({ width: 3.8 * s, color: accent, cap: 'round' });
  } else if (isAttacking || appearance.archetype === 'player') {
    g.moveTo(frontArmX, frontArmY).lineTo(tipX, tipY).stroke({ width: 4.6 * s, color: 0xe2e8f0, cap: 'round' });
  }

  // Block guard shield
  if (isBlocking) {
    g.roundRect(x + facing * 21 * s, torsoTopY + 2 * s, 6 * s, 32 * s, 3 * s)
      .fill({ color: accent, alpha: 0.78 })
      .stroke({ width: 1.6 * s, color: ink });
  }
}

