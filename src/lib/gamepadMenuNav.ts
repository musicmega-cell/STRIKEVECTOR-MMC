import { useEffect, useRef } from 'react';
import type { GameState } from '../game/types';

export type GamepadMenuDir = 'up' | 'down' | 'left' | 'right';

export interface FocusableRect {
  id: string;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface MinimalGamepadState {
  index: number;
  connected: boolean;
  anyActive: boolean;
}

export interface StartEscapeContext {
  anyModalOpen: boolean;
  inMegaSonic: boolean;
  inVampireMode: boolean;
  gameState: GameState;
}

export interface GamepadMenuControllerOptions {
  preferredPadIndex: number | null;
  anyModalOpen: boolean;
  inMegaSonic: boolean;
  inVampireMode: boolean;
  gameState: GameState;
  disableSpatialNav?: boolean;
  suspend?: boolean;
}

const STICK_NAV_DEADZONE = 0.45;
const TRIGGER_DEADZONE = 0.45;
const REPEAT_INITIAL_MS = 320;
const REPEAT_INTERVAL_MS = 130;

const FOCUSABLE_SELECTOR = [
  'button',
  'select',
  'a[href]',
  'input:not([type="hidden"])',
  'textarea',
  '[role="button"]',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

export function findActiveMenuPadIndex(
  pads: ReadonlyArray<MinimalGamepadState | null | undefined>,
  preferredIndex: number | null,
): number | null {
  if (preferredIndex !== null) {
    const preferred = pads.find((p) => p && p.connected && p.index === preferredIndex);
    if (preferred) return preferred.index;
  }
  const active = pads.find((p) => p && p.connected && p.anyActive);
  if (active) return active.index;
  const firstConnected = pads.find((p) => p && p.connected);
  return firstConnected ? firstConnected.index : null;
}

export function shouldDispatchStartAsEscape(ctx: StartEscapeContext): boolean {
  if (ctx.anyModalOpen || ctx.inMegaSonic || ctx.inVampireMode) {
    return true;
  }
  if (ctx.gameState === 'PLAYING' || ctx.gameState === 'PAUSED') {
    return false;
  }
  return true;
}

export function cycleSelectOptionIndex(
  currentIndex: number,
  length: number,
  delta: -1 | 1,
): number {
  if (length <= 0) return 0;
  const safeCurrent = currentIndex >= 0 && currentIndex < length ? currentIndex : 0;
  return (safeCurrent + delta + length) % length;
}

function centerOf(r: FocusableRect): { cx: number; cy: number } {
  return { cx: (r.left + r.right) * 0.5, cy: (r.top + r.bottom) * 0.5 };
}

function axisGap(aStart: number, aEnd: number, bStart: number, bEnd: number): number {
  if (bEnd < aStart) return aStart - bEnd;
  if (bStart > aEnd) return bStart - aEnd;
  return 0;
}

export function pickSpatialFocusCandidate(
  candidates: FocusableRect[],
  currentId: string | null,
  dir: GamepadMenuDir,
): string | null {
  if (candidates.length === 0) return null;
  if (!currentId) return candidates[0].id;
  const current = candidates.find((c) => c.id === currentId);
  if (!current) return candidates[0].id;
  if (candidates.length === 1) return current.id;

  const cur = centerOf(current);
  let bestId: string | null = null;
  let bestScore = Infinity;

  for (const cand of candidates) {
    if (cand.id === current.id) continue;
    const c = centerOf(cand);
    const dx = c.cx - cur.cx;
    const dy = c.cy - cur.cy;

    let primary = 0;
    let perpGap = 0;
    let perpCenter = 0;

    if (dir === 'right') {
      if (dx <= 2) continue;
      primary = dx;
      perpGap = axisGap(current.top, current.bottom, cand.top, cand.bottom);
      perpCenter = Math.abs(dy);
    } else if (dir === 'left') {
      if (dx >= -2) continue;
      primary = -dx;
      perpGap = axisGap(current.top, current.bottom, cand.top, cand.bottom);
      perpCenter = Math.abs(dy);
    } else if (dir === 'down') {
      if (dy <= 2) continue;
      primary = dy;
      perpGap = axisGap(current.left, current.right, cand.left, cand.right);
      perpCenter = Math.abs(dx);
    } else {
      if (dy >= -2) continue;
      primary = -dy;
      perpGap = axisGap(current.left, current.right, cand.left, cand.right);
      perpCenter = Math.abs(dx);
    }

    const score = primary + perpGap * 2.2 + perpCenter * 0.35;
    if (score < bestScore) {
      bestScore = score;
      bestId = cand.id;
    }
  }

  if (bestId !== null) return bestId;

  // Wrap smoothly to the opposite edge if nothing exists in that direction
  let wrapId: string | null = null;
  let wrapScore = Infinity;
  for (const cand of candidates) {
    if (cand.id === current.id) continue;
    const c = centerOf(cand);
    let edgeScore = 0;
    if (dir === 'down') {
      edgeScore = c.cy + Math.abs(c.cx - cur.cx) * 0.6;
    } else if (dir === 'up') {
      edgeScore = -c.cy + Math.abs(c.cx - cur.cx) * 0.6;
    } else if (dir === 'right') {
      edgeScore = c.cx + Math.abs(c.cy - cur.cy) * 0.6;
    } else {
      edgeScore = -c.cx + Math.abs(c.cy - cur.cy) * 0.6;
    }
    if (edgeScore < wrapScore) {
      wrapScore = edgeScore;
      wrapId = cand.id;
    }
  }

  return wrapId ?? current.id;
}

export function dispatchEscapeKey(): void {
  if (typeof window === 'undefined') return;
  const ev = new KeyboardEvent('keydown', {
    key: 'Escape',
    code: 'Escape',
    bubbles: true,
    cancelable: true,
  });
  window.dispatchEvent(ev);
}

function getEffectiveZIndex(el: HTMLElement): number {
  let maxZ = 0;
  let cur: HTMLElement | null = el;
  while (cur) {
    const z = Number.parseInt(window.getComputedStyle(cur).zIndex, 10);
    if (Number.isFinite(z) && z > maxZ) {
      maxZ = z;
    }
    cur = cur.parentElement;
  }
  return maxZ;
}

function getTopmostOverlay(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const overlays = Array.from(
    document.querySelectorAll<HTMLElement>('[data-sv-menu-overlay="true"]'),
  );
  if (overlays.length === 0) return null;

  let best: HTMLElement | null = null;
  let bestZ = -Infinity;
  for (const el of overlays) {
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') continue;
    const rect = el.getBoundingClientRect();
    if (rect.width < 4 || rect.height < 4) continue;
    const z = getEffectiveZIndex(el);
    if (z >= bestZ) {
      bestZ = z;
      best = el;
    }
  }
  return best;
}

function isElementInteractable(el: HTMLElement): boolean {
  if ((el as HTMLButtonElement).disabled) return false;
  if (el.getAttribute('aria-disabled') === 'true') return false;
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || style.pointerEvents === 'none') {
    return false;
  }
  if (Number.parseFloat(style.opacity) === 0) return false;
  const rect = el.getBoundingClientRect();
  return rect.width >= 2 && rect.height >= 2;
}

function collectFocusableElements(container: HTMLElement): HTMLElement[] {
  const raw = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
  return raw.filter((el) => isElementInteractable(el));
}

function setNativeValue(el: HTMLInputElement | HTMLSelectElement, value: string): void {
  const proto =
    el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  if (descriptor?.set) {
    descriptor.set.call(el, value);
  } else {
    el.value = value;
  }
}

function isBtnPressed(gp: Gamepad, idx: number): boolean {
  const btn = gp.buttons[idx];
  if (!btn) return false;
  return btn.pressed || btn.value >= TRIGGER_DEADZONE;
}

function readMenuDir(gp: Gamepad): GamepadMenuDir | null {
  if (isBtnPressed(gp, 12)) return 'up';
  if (isBtnPressed(gp, 13)) return 'down';
  if (isBtnPressed(gp, 14)) return 'left';
  if (isBtnPressed(gp, 15)) return 'right';

  const ax = gp.axes[0] ?? 0;
  const ay = gp.axes[1] ?? 0;
  const absX = Math.abs(ax);
  const absY = Math.abs(ay);
  if (absX < STICK_NAV_DEADZONE && absY < STICK_NAV_DEADZONE) return null;
  if (absX >= absY) {
    return ax < 0 ? 'left' : 'right';
  }
  return ay < 0 ? 'up' : 'down';
}

export function useGamepadMenuController(options: GamepadMenuControllerOptions): void {
  const optionsRef = useRef(options);
  optionsRef.current = options;

  useEffect(() => {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return;

    let rafId = 0;
    let focusedEl: HTMLElement | null = null;
    let lastOverlay: HTMLElement | null = null;
    let lastPadIdx: number | null = null;
    let prevStart = false;
    let prevA = false;
    let prevB = false;
    let prevLb = false;
    let prevRb = false;
    let heldDir: GamepadMenuDir | null = null;
    let nextRepeatAt = 0;
    let lastPointerX = 0;
    let lastPointerY = 0;
    let hadPointerPos = false;

    const clearFocusAttr = () => {
      if (focusedEl) {
        focusedEl.removeAttribute('data-gamepad-focus');
        focusedEl = null;
      }
    };

    const applyFocus = (next: HTMLElement | null, scroll = true) => {
      if (focusedEl === next) return;
      if (focusedEl) {
        focusedEl.removeAttribute('data-gamepad-focus');
      }
      focusedEl = next;
      if (focusedEl) {
        focusedEl.setAttribute('data-gamepad-focus', 'true');
        if (scroll) {
          try {
            focusedEl.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          } catch {
            // ignore scroll errors in detached DOMs
          }
        }
      }
    };

    const onPointerDown = () => {
      clearFocusAttr();
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!focusedEl) {
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
        hadPointerPos = true;
        return;
      }
      if (!hadPointerPos) {
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
        hadPointerPos = true;
        return;
      }
      if (Math.hypot(e.clientX - lastPointerX, e.clientY - lastPointerY) > 10) {
        clearFocusAttr();
      }
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
    };

    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('mousemove', onMouseMove, true);

    const step = (now: number) => {
      rafId = window.requestAnimationFrame(step);
      const opts = optionsRef.current;

      if (opts.suspend || typeof navigator.getGamepads !== 'function') {
        prevStart = false;
        prevA = false;
        prevB = false;
        prevLb = false;
        prevRb = false;
        heldDir = null;
        return;
      }

      const rawPads = navigator.getGamepads();
      const summaries: MinimalGamepadState[] = [];
      for (let i = 0; i < Math.min(4, rawPads.length); i++) {
        const gp = rawPads[i];
        if (!gp || !gp.connected) continue;
        const anyBtn = gp.buttons.some((b) => b.pressed || b.value >= TRIGGER_DEADZONE);
        const anyAxis =
          Math.abs(gp.axes[0] ?? 0) > STICK_NAV_DEADZONE ||
          Math.abs(gp.axes[1] ?? 0) > STICK_NAV_DEADZONE;
        summaries.push({ index: gp.index, connected: true, anyActive: anyBtn || anyAxis });
      }

      const activeIdx = findActiveMenuPadIndex(summaries, opts.preferredPadIndex);
      if (activeIdx === null) {
        clearFocusAttr();
        prevStart = false;
        prevA = false;
        prevB = false;
        prevLb = false;
        prevRb = false;
        heldDir = null;
        lastPadIdx = null;
        return;
      }

      const gp = rawPads[activeIdx];
      if (!gp || !gp.connected) return;

      const startDown = isBtnPressed(gp, 9);
      const aDown = isBtnPressed(gp, 0);
      const bDown = isBtnPressed(gp, 1);
      const lbDown = isBtnPressed(gp, 4);
      const rbDown = isBtnPressed(gp, 5);
      const dir = readMenuDir(gp);

      // Avoid spurious edge triggers when switching controllers
      if (lastPadIdx !== activeIdx) {
        lastPadIdx = activeIdx;
        prevStart = startDown;
        prevA = aDown;
        prevB = bDown;
        prevLb = lbDown;
        prevRb = rbDown;
        heldDir = dir;
        nextRepeatAt = now + REPEAT_INITIAL_MS;
        return;
      }

      const startPressed = startDown && !prevStart;
      const aPressed = aDown && !prevA;
      const bPressed = bDown && !prevB;
      const lbPressed = lbDown && !prevLb;
      const rbPressed = rbDown && !prevRb;

      prevStart = startDown;
      prevA = aDown;
      prevB = bDown;
      prevLb = lbDown;
      prevRb = rbDown;

      let dirTrigger: GamepadMenuDir | null = null;
      if (dir !== heldDir) {
        heldDir = dir;
        if (dir !== null) {
          dirTrigger = dir;
          nextRepeatAt = now + REPEAT_INITIAL_MS;
        }
      } else if (dir !== null && now >= nextRepeatAt) {
        dirTrigger = dir;
        nextRepeatAt = now + REPEAT_INTERVAL_MS;
      }

      // Start button always behaves like Escape wherever Stickfighter's own loop isn't handling it
      if (startPressed && shouldDispatchStartAsEscape(opts)) {
        dispatchEscapeKey();
      }

      const overlay = opts.disableSpatialNav ? null : getTopmostOverlay();
      if (!overlay) {
        lastOverlay = null;
        clearFocusAttr();
        return;
      }

      if (overlay !== lastOverlay) {
        lastOverlay = overlay;
        clearFocusAttr();
      }

      const canNavigate =
        dirTrigger !== null || aPressed || bPressed || lbPressed || rbPressed;
      if (!canNavigate) {
        if (focusedEl && (!overlay.contains(focusedEl) || !isElementInteractable(focusedEl))) {
          clearFocusAttr();
        }
        return;
      }

      if (bPressed) {
        dispatchEscapeKey();
        return;
      }

      const focusables = collectFocusableElements(overlay);
      if (focusables.length === 0) {
        clearFocusAttr();
        return;
      }

      if (focusedEl && (!overlay.contains(focusedEl) || !isElementInteractable(focusedEl))) {
        clearFocusAttr();
      }

      if (lbPressed || rbPressed) {
        const curIdx = focusedEl ? focusables.indexOf(focusedEl) : -1;
        const nextIdx =
          curIdx === -1
            ? 0
            : (curIdx + (rbPressed ? 1 : -1) + focusables.length) % focusables.length;
        applyFocus(focusables[nextIdx]);
        return;
      }

      if (dirTrigger !== null) {
        if (!focusedEl) {
          applyFocus(focusables[0]);
          return;
        }

        // Adjust focused <select> or <input type="range"> with Left/Right
        if (dirTrigger === 'left' || dirTrigger === 'right') {
          const delta: -1 | 1 = dirTrigger === 'right' ? 1 : -1;
          if (focusedEl instanceof HTMLSelectElement && focusedEl.options.length > 0) {
            const nextIdx = cycleSelectOptionIndex(
              focusedEl.selectedIndex,
              focusedEl.options.length,
              delta,
            );
            const nextValue = focusedEl.options[nextIdx]?.value ?? '';
            setNativeValue(focusedEl, nextValue);
            focusedEl.dispatchEvent(new Event('input', { bubbles: true }));
            focusedEl.dispatchEvent(new Event('change', { bubbles: true }));
            return;
          }
          if (focusedEl instanceof HTMLInputElement && focusedEl.type === 'range') {
            const min = focusedEl.min === '' ? 0 : Number(focusedEl.min);
            const max = focusedEl.max === '' ? 100 : Number(focusedEl.max);
            const stepSize = focusedEl.step === '' || focusedEl.step === 'any' ? 1 : Number(focusedEl.step);
            const current = Number(focusedEl.value);
            const clamped = Math.min(max, Math.max(min, current + delta * stepSize));
            if (clamped !== current) {
              setNativeValue(focusedEl, String(clamped));
              focusedEl.dispatchEvent(new Event('input', { bubbles: true }));
              focusedEl.dispatchEvent(new Event('change', { bubbles: true }));
            }
            return;
          }
        }

        const rects: FocusableRect[] = focusables.map((el, idx) => {
          const r = el.getBoundingClientRect();
          return {
            id: String(idx),
            left: r.left,
            top: r.top,
            right: r.right,
            bottom: r.bottom,
          };
        });
        const curIdx = focusables.indexOf(focusedEl);
        const picked = pickSpatialFocusCandidate(
          rects,
          curIdx >= 0 ? String(curIdx) : null,
          dirTrigger,
        );
        if (picked !== null) {
          const pickedIdx = Number(picked);
          if (Number.isInteger(pickedIdx) && focusables[pickedIdx]) {
            applyFocus(focusables[pickedIdx]);
          }
        }
        return;
      }

      if (aPressed) {
        if (!focusedEl) {
          applyFocus(focusables[0]);
          return;
        }
        if (focusedEl instanceof HTMLInputElement) {
          if (focusedEl.type === 'checkbox' || focusedEl.type === 'radio' || focusedEl.type === 'color') {
            focusedEl.click();
          } else {
            focusedEl.focus();
          }
          return;
        }
        if (focusedEl instanceof HTMLSelectElement) {
          focusedEl.focus();
          try {
            (focusedEl as HTMLSelectElement & { showPicker?: () => void }).showPicker?.();
          } catch {
            // showPicker may be blocked without trusted gesture; focus + Left/Right still works
          }
          return;
        }
        focusedEl.click();
      }
    };

    rafId = window.requestAnimationFrame(step);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('mousemove', onMouseMove, true);
      clearFocusAttr();
    };
  }, []);
}
