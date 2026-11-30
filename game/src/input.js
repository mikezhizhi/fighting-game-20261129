// Keyboard input for two fighters sharing one keyboard, plus the menu keys.
// Held keys give each fighter a steering direction and a block; one-shot presses
// (punch, kick, special, jump, confirm, pause) are queued as bit flags and taken
// once by the loop, so a press between two frames is never lost or counted twice.
//
// Player 1: A/D move, W jump, S block, F punch, G kick, H special.
// Player 2: Arrow keys move/jump/block, K punch, L kick, ; (Semicolon) special.
// Menus: 1 = one player vs CPU, 2 = two players, Enter/Space = confirm, P = pause, M = mute.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_MODE_1P = 8;
export const ACTION_MODE_2P = 16;

/** One-shot attack bits, per fighter: punch, kick, special, jump. */
export const PRESS_PUNCH = 1;
export const PRESS_KICK = 2;
export const PRESS_SPECIAL = 4;
export const PRESS_JUMP = 8;

const P1_LEFT = new Set(['KeyA']);
const P1_RIGHT = new Set(['KeyD']);
const P1_BLOCK = new Set(['KeyS']);
const P1_JUMP = new Set(['KeyW']);
const P1_PUNCH = new Set(['KeyF']);
const P1_KICK = new Set(['KeyG']);
const P1_SPECIAL = new Set(['KeyH']);

const P2_LEFT = new Set(['ArrowLeft']);
const P2_RIGHT = new Set(['ArrowRight']);
const P2_BLOCK = new Set(['ArrowDown']);
const P2_JUMP = new Set(['ArrowUp']);
const P2_PUNCH = new Set(['KeyK']);
const P2_KICK = new Set(['KeyL']);
const P2_SPECIAL = new Set(['Semicolon']);

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);
const MODE_1P = new Set(['Digit1']);
const MODE_2P = new Set(['Digit2']);

export function createInput(canvas) {
  // Held state, per fighter: -1 left, 0 still, 1 right; block held or not.
  const held = [
    { move: 0, block: false },
    { move: 0, block: false },
  ];
  const keys = [new Set(), new Set()];
  const press = [0, 0];
  let actions = 0;

  function sideOf(code) {
    if (P1_LEFT.has(code) || P1_RIGHT.has(code) || P1_BLOCK.has(code) || P1_JUMP.has(code)
      || P1_PUNCH.has(code) || P1_KICK.has(code) || P1_SPECIAL.has(code)) return 0;
    if (P2_LEFT.has(code) || P2_RIGHT.has(code) || P2_BLOCK.has(code) || P2_JUMP.has(code)
      || P2_PUNCH.has(code) || P2_KICK.has(code) || P2_SPECIAL.has(code)) return 1;
    return -1;
  }

  function refreshMove(side) {
    const set = keys[side];
    const left = side === 0 ? P1_LEFT : P2_LEFT;
    const right = side === 0 ? P1_RIGHT : P2_RIGHT;
    const block = side === 0 ? P1_BLOCK : P2_BLOCK;
    let move = 0;
    for (const code of set) {
      if (left.has(code)) move -= 1;
      if (right.has(code)) move += 1;
    }
    held[side].move = Math.max(-1, Math.min(1, move));
    held[side].block = [...set].some((code) => block.has(code));
  }

  window.addEventListener('keydown', (event) => {
    const side = sideOf(event.code);
    if (side >= 0) {
      if (!event.repeat) {
        if (P1_JUMP.has(event.code) || P2_JUMP.has(event.code)) press[side] |= PRESS_JUMP;
        else if ((side === 0 ? P1_PUNCH : P2_PUNCH).has(event.code)) press[side] |= PRESS_PUNCH;
        else if ((side === 0 ? P1_KICK : P2_KICK).has(event.code)) press[side] |= PRESS_KICK;
        else if ((side === 0 ? P1_SPECIAL : P2_SPECIAL).has(event.code)) press[side] |= PRESS_SPECIAL;
      }
      keys[side].add(event.code);
      refreshMove(side);
      event.preventDefault();
      return;
    }
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (MODE_1P.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MODE_1P;
    } else if (MODE_2P.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MODE_2P;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    const side = sideOf(event.code);
    if (side >= 0) {
      keys[side].delete(event.code);
      refreshMove(side);
    }
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    keys[0].clear();
    keys[1].clear();
    held[0].move = 0;
    held[0].block = false;
    held[1].move = 0;
    held[1].block = false;
  });
  canvas.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The held steering and block state of one fighter (0 or 1). */
    held(side) {
      return held[side];
    },
    /** The one-shot presses since the last call, as PRESS_* flags, for one fighter. */
    takePresses(side) {
      const taken = press[side];
      press[side] = 0;
      return taken;
    },
    /** The one-shot menu presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
