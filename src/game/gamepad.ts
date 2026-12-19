export type InputSourceId =
  | 'auto'
  | 'keyboard_p1'
  | 'keyboard_p2'
  | 'gamepad:0'
  | 'gamepad:1'
  | 'gamepad:2'
  | 'gamepad:3';

export interface ConnectedGamepadInfo {
  index: number;
  id: string;
  displayName: string;
  connected: boolean;
  mapping: string;
  isActiveNow: boolean;
}

export interface GamepadFrameInput {
  left: boolean;
  right: boolean;
  down: boolean;
  jumpPressed: boolean;
  dashPressed: boolean;
  lightPressed: boolean;
  heavyPressed: boolean;
  specialPressed: boolean;
  shootPressed: boolean;
  shootHeld: boolean;
  blockEdgePressed: boolean;
  pausePressed: boolean;
  navLeftPressed: boolean;
  navRightPressed: boolean;
  confirmPressed: boolean;
  // Raw semantic buttons for Dark Souls custom control schemes
  rbPressed: boolean;
  rtPressed: boolean;
  lbHeld: boolean;
  lbEdgePressed: boolean;
  ltEdgePressed: boolean;
  xPressed: boolean;
  yPressed: boolean;
  bPressed: boolean;
  aPressed: boolean;
  dpadUpPressed: boolean;
}

const STICK_DEADZONE_X = 0.32;
const STICK_DEADZONE_Y = 0.55;
const TRIGGER_THRESHOLD = 0.38;

export function parseGamepadIndex(source: InputSourceId): number | null {
  if (source.startsWith('gamepad:')) {
    const idx = Number(source.slice('gamepad:'.length));
    return Number.isInteger(idx) && idx >= 0 && idx <= 3 ? idx : null;
  }
  return null;
}

export function formatInputSourceLabel(source: InputSourceId): string {
  switch (source) {
    case 'auto':
      return 'Keyboard + Pad 1';
    case 'keyboard_p1':
      return 'Keyboard (WASD)';
    case 'keyboard_p2':
      return 'Keyboard (Arrows)';
    case 'gamepad:0':
      return 'XInput Pad #1';
    case 'gamepad:1':
      return 'XInput Pad #2';
    case 'gamepad:2':
      return 'XInput Pad #3';
    case 'gamepad:3':
      return 'XInput Pad #4';
  }
}

export function cleanGamepadName(rawId: string, index: number): string {
  if (!rawId) return `XInput Controller #${index + 1}`;
  // Strip Chrome/Edge "(STANDARD GAMEPAD Vendor: xxxx Product: xxxx)" suffix
  const cleaned = rawId
    .replace(/\s*\((STANDARD GAMEPAD|Vendor:[^)]*|XInput[^)]*)\)/gi, '')
    .trim();
  if (!cleaned) return `XInput Controller #${index + 1}`;
  return cleaned.length > 28 ? `${cleaned.slice(0, 26)}…` : cleaned;
}

interface PrevPadState {
  buttons: boolean[];
  left: boolean;
  right: boolean;
  down: boolean;
}

function isBtnDown(gp: Gamepad, idx: number): boolean {
  const btn = gp.buttons[idx];
  if (!btn) return false;
  return btn.pressed || btn.value >= TRIGGER_THRESHOLD;
}

export function listConnectedGamepads(): ConnectedGamepadInfo[] {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
    return [];
  }
  const pads = navigator.getGamepads();
  const result: ConnectedGamepadInfo[] = [];
  for (let i = 0; i < Math.min(4, pads.length); i++) {
    const gp = pads[i];
    if (!gp || !gp.connected) continue;
    const anyBtn = gp.buttons.some((b) => b.pressed || b.value >= 0.45);
    const anyAxis =
      Math.abs(gp.axes[0] ?? 0) > 0.4 || Math.abs(gp.axes[1] ?? 0) > 0.4;
    result.push({
      index: gp.index,
      id: gp.id,
      displayName: cleanGamepadName(gp.id, gp.index),
      connected: true,
      mapping: gp.mapping || 'standard',
      isActiveNow: anyBtn || anyAxis,
    });
  }
  return result;
}

export class GamepadPoller {
  private prev = new Map<number, PrevPadState>();
  private frameCache = new Map<number, GamepadFrameInput>();

  public reset(): void {
    this.prev.clear();
    this.frameCache.clear();
  }

  public pollAll(): void {
    this.frameCache.clear();
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return;
    }

    const pads = navigator.getGamepads();
    for (let i = 0; i < Math.min(4, pads.length); i++) {
      const gp = pads[i];
      if (!gp || !gp.connected) {
        this.prev.delete(i);
        continue;
      }

      const prevState: PrevPadState = this.prev.get(i) ?? {
        buttons: [],
        left: false,
        right: false,
        down: false,
      };

      const btnNow: boolean[] = [];
      for (let b = 0; b < 17; b++) {
        btnNow[b] = isBtnDown(gp, b);
      }

      const justPressed = (idx: number): boolean => Boolean(btnNow[idx] && !prevState.buttons[idx]);

      const axisX = gp.axes[0] ?? 0;
      const axisY = gp.axes[1] ?? 0;

      const left = axisX < -STICK_DEADZONE_X || btnNow[14];
      const right = axisX > STICK_DEADZONE_X || btnNow[15];
      const blockBtnHeld = btnNow[4] || btnNow[6] || btnNow[13];
      const down = axisY > STICK_DEADZONE_Y || blockBtnHeld;

      const frame: GamepadFrameInput = {
        left,
        right,
        down,
        jumpPressed: justPressed(0) || justPressed(12), // A or D-Pad Up
        dashPressed: justPressed(1), // B
        lightPressed: justPressed(2), // X
        heavyPressed: justPressed(3), // Y
        specialPressed: justPressed(7), // RT
        shootPressed: justPressed(5), // RB
        shootHeld: Boolean(btnNow[5]), // Hold RB for rapid ranged fire
        blockEdgePressed:
          justPressed(4) ||
          justPressed(6) ||
          justPressed(13) ||
          (axisY > STICK_DEADZONE_Y && !prevState.down),
        pausePressed: justPressed(9), // Start / Menu
        navLeftPressed: left && !prevState.left,
        navRightPressed: right && !prevState.right,
        confirmPressed: justPressed(0) || justPressed(2), // A or X
        rbPressed: justPressed(5),
        rtPressed: justPressed(7),
        lbHeld: Boolean(btnNow[4] || btnNow[6]),
        lbEdgePressed: justPressed(4),
        ltEdgePressed: justPressed(6),
        xPressed: justPressed(2),
        yPressed: justPressed(3),
        bPressed: justPressed(1),
        aPressed: justPressed(0),
        dpadUpPressed: justPressed(12),
      };

      this.frameCache.set(i, frame);
      this.prev.set(i, { buttons: btnNow, left, right, down });
    }
  }

  public getPadFrame(padIndex: number): GamepadFrameInput | null {
    return this.frameCache.get(padIndex) ?? null;
  }

  public getFirstNewlyPressedPadIndex(): number | null {
    for (const [idx, frame] of this.frameCache.entries()) {
      if (
        frame.jumpPressed ||
        frame.dashPressed ||
        frame.lightPressed ||
        frame.heavyPressed ||
        frame.specialPressed ||
        frame.shootPressed ||
        frame.blockEdgePressed ||
        frame.pausePressed
      ) {
        return idx;
      }
    }
    return null;
  }
}
