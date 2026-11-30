// The two fighters: their look, their reach and their temper. KAI is the ember
// brawler: quick fists, a short fuse, and a fireball for a special. VEX is the
// storm duelist: slower feet, longer legs, and a dashing storm strike for a special.
// Every move is a table of frames: startup, active, recovery, reach, damage and stun.

export const FIGHTERS = {
  kai: {
    id: 'kai',
    name: 'KAI',
    title: 'the Ember Brawler',
    blurb: 'Quick fists and a fireball finisher.',
    speed: 345,
    health: 100,
    // Reach in pixels from the fighter's front edge; damage; stun in seconds.
    punch: { startup: 0.07, active: 0.08, recovery: 0.12, reach: 62, damage: 6, hitstun: 0.28, blockstun: 0.16, kind: 'light' },
    kick: { startup: 0.13, active: 0.10, recovery: 0.20, reach: 86, damage: 10, hitstun: 0.42, blockstun: 0.24, kind: 'heavy' },
    special: { startup: 0.20, active: 0.10, recovery: 0.30, reach: 70, damage: 13, hitstun: 0.55, blockstun: 0.30, kind: 'special', projectile: true, projectileSpeed: 620 },
    colours: { main: '#e5533a', dark: '#8f2418', trim: '#ffd9a0', skin: '#f0c08f', hair: '#2b0f0a' },
    // Silhouette notes the renderer draws from: broad shoulders, spiked hair, red gi.
    build: 'broad',
    hair: 'spiked',
  },
  vex: {
    id: 'vex',
    name: 'VEX',
    title: 'the Storm Duelist',
    blurb: 'Long legs, longer patience, storm strike.',
    speed: 315,
    health: 100,
    punch: { startup: 0.09, active: 0.08, recovery: 0.14, reach: 58, damage: 5, hitstun: 0.26, blockstun: 0.15, kind: 'light' },
    kick: { startup: 0.16, active: 0.12, recovery: 0.24, reach: 108, damage: 12, hitstun: 0.48, blockstun: 0.28, kind: 'heavy' },
    special: { startup: 0.16, active: 0.22, recovery: 0.26, reach: 96, damage: 15, hitstun: 0.60, blockstun: 0.32, kind: 'special', dash: true, dashSpeed: 980 },
    colours: { main: '#2fb8a6', dark: '#0f5f56', trim: '#bfefff', skin: '#e8b98a', hair: '#0d2b28' },
    // Slim frame, long coat, headband tail the renderer draws from.
    build: 'slim',
    hair: 'headband',
  },
};

export const FIGHTER_IDS = ['kai', 'vex'];

/** The move table for one fighter id: punch, kick and special, each with its frames. */
export function fighterMoves(id) {
  const f = FIGHTERS[id];
  return { punch: f.punch, kick: f.kick, special: f.special };
}

/** A fresh fighter state at the arena edge it starts from. */
export function createFighter(id, x, facing) {
  return {
    id,
    def: FIGHTERS[id],
    x,
    y: 0, // height above the ground; 0 is standing on it
    vx: 0,
    vy: 0,
    facing, // 1 faces right, -1 faces left
    hp: FIGHTERS[id].health,
    meter: 0,
    wins: 0,
    state: 'idle', // idle | walk | jump | crouch | punch | kick | special | block | hit | blockstun | ko | win
    stateTime: 0, // seconds in the current state
    attackHasHit: false,
    projectileSpawned: false,
    walkCycle: 0,
    flash: 0, // white flash timer after taking a hit
  };
}
