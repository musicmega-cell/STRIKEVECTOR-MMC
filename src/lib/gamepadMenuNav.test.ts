import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cycleSelectOptionIndex,
  findActiveMenuPadIndex,
  pickSpatialFocusCandidate,
  shouldDispatchStartAsEscape,
  type FocusableRect,
} from './gamepadMenuNav';

test('findActiveMenuPadIndex prefers explicit connected pad index', () => {
  const pads = [
    { index: 0, connected: true, anyActive: true },
    { index: 1, connected: true, anyActive: false },
  ];
  assert.equal(findActiveMenuPadIndex(pads, 1), 1);
  assert.equal(findActiveMenuPadIndex(pads, 2), 0); // falls back to active pad
  assert.equal(findActiveMenuPadIndex([], 0), null);
});

test('findActiveMenuPadIndex picks active pad then first connected', () => {
  const idlePads = [
    { index: 0, connected: true, anyActive: false },
    { index: 2, connected: true, anyActive: false },
  ];
  assert.equal(findActiveMenuPadIndex(idlePads, null), 0);

  const activePads = [
    { index: 0, connected: true, anyActive: false },
    { index: 2, connected: true, anyActive: true },
  ];
  assert.equal(findActiveMenuPadIndex(activePads, null), 2);
});

test('shouldDispatchStartAsEscape avoids double-toggle in core Stickfighter gameplay/pause', () => {
  assert.equal(
    shouldDispatchStartAsEscape({
      anyModalOpen: false,
      inMegaSonic: false,
      inVampireMode: false,
      gameState: 'PLAYING',
    }),
    false,
  );
  assert.equal(
    shouldDispatchStartAsEscape({
      anyModalOpen: false,
      inMegaSonic: false,
      inVampireMode: false,
      gameState: 'PAUSED',
    }),
    false,
  );
  assert.equal(
    shouldDispatchStartAsEscape({
      anyModalOpen: true,
      inMegaSonic: false,
      inVampireMode: false,
      gameState: 'PAUSED',
    }),
    true,
  );
  assert.equal(
    shouldDispatchStartAsEscape({
      anyModalOpen: false,
      inMegaSonic: true,
      inVampireMode: false,
      gameState: 'TITLE_MENU',
    }),
    true,
  );
  assert.equal(
    shouldDispatchStartAsEscape({
      anyModalOpen: false,
      inMegaSonic: false,
      inVampireMode: true,
      gameState: 'TITLE_MENU',
    }),
    true,
  );
  assert.equal(
    shouldDispatchStartAsEscape({
      anyModalOpen: false,
      inMegaSonic: false,
      inVampireMode: false,
      gameState: 'TITLE_MENU',
    }),
    true,
  );
});

test('pickSpatialFocusCandidate navigates a 2x2 grid and wraps cleanly', () => {
  const grid: FocusableRect[] = [
    { id: 'tl', left: 0, top: 0, right: 100, bottom: 40 },
    { id: 'tr', left: 120, top: 0, right: 220, bottom: 40 },
    { id: 'bl', left: 0, top: 60, right: 100, bottom: 100 },
    { id: 'br', left: 120, top: 60, right: 220, bottom: 100 },
  ];

  assert.equal(pickSpatialFocusCandidate(grid, null, 'down'), 'tl');
  assert.equal(pickSpatialFocusCandidate(grid, 'tl', 'right'), 'tr');
  assert.equal(pickSpatialFocusCandidate(grid, 'tl', 'down'), 'bl');
  assert.equal(pickSpatialFocusCandidate(grid, 'bl', 'right'), 'br');
  assert.equal(pickSpatialFocusCandidate(grid, 'br', 'up'), 'tr');
  assert.equal(pickSpatialFocusCandidate(grid, 'br', 'left'), 'bl');
  // Wrap at edge
  assert.equal(pickSpatialFocusCandidate(grid, 'bl', 'down'), 'tl');
  assert.equal(pickSpatialFocusCandidate(grid, 'tr', 'right'), 'tl');
});

test('cycleSelectOptionIndex wraps smoothly in both directions', () => {
  assert.equal(cycleSelectOptionIndex(0, 3, -1), 2);
  assert.equal(cycleSelectOptionIndex(2, 3, 1), 0);
  assert.equal(cycleSelectOptionIndex(1, 3, 1), 2);
  assert.equal(cycleSelectOptionIndex(0, 0, 1), 0);
});
