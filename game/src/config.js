// Every tuning number and colour in one place. The arena is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 612 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A round lasts this long; the faster fighter to empty the other's bar wins the round. */
export const ROUND_SECONDS = 60;

/** Rounds to win the match (best of three). */
export const ROUNDS_TO_WIN = 2;

/** Body size of a standing fighter, in logical pixels. */
export const BODY = { width: 64, height: 132 };

export const WALK_SPEED = { kai: 345, vex: 315 };
export const JUMP_SPEED = 780;
export const GRAVITY = 2300;

/** Frames of freeze on a clean hit: the punch lands harder because time stops for it. */
export const HITSTOP = { light: 3, heavy: 6, special: 8, blocked: 2 };

/** Meter (0-100) gained when a blow lands, and when one is blocked. */
export const METER = { onHit: 9, onBlock: 4, onTakeHit: 5, specialCost: 50 };

/** Chip damage when a blow is blocked instead of dodged. */
export const CHIP = { light: 1, heavy: 2, special: 3 };

/** Pushback in pixels per second applied on hit and on block. */
export const PUSHBACK = { hit: 260, block: 130 };

export const PALETTE = {
  backdrop: '#14090b',
  skyTop: '#2b1030',
  skyMid: '#7a2436',
  skyLow: '#e0643a',
  sun: '#ffd9a0',
  mountainFar: '#4a2038',
  mountainNear: '#33142a',
  floor: '#3a2418',
  floorLine: '#5a3a26',
  torch: '#ffb347',
  panel: '#1c0f16',
  panelEdge: '#6b2d3a',
  text: '#f7ead9',
  muted: '#c9a58f',
  gold: '#f2c94c',
  kai: '#e5533a',
  kaiDark: '#8f2418',
  kaiSkin: '#f0c08f',
  vex: '#2fb8a6',
  vexDark: '#0f5f56',
  vexSkin: '#e8b98a',
  spark: '#ffe066',
  sparkHot: '#ff7a2f',
  health: '#7ee787',
  healthLow: '#e5534b',
  healthBack: '#3a1520',
  meter: '#58c4ff',
  meterBack: '#1d2f45',
  ko: '#ff3b30',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the match record is kept between visits (this browser only). */
export const RECORD_KEY = 'ember-clash.record';
