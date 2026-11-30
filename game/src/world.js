// The fight's rules and state, with no drawing and no browser in it: two fighters,
// their moves and hitboxes, blocking and chip damage, meter and projectiles, the
// round timer, hitstop and knockback, and the simple CPU pilot for one-player mode.
// step() advances one fixed step and returns what happened as bit flags, so the
// caller can react (sounds, announcements) without the world knowing about screens.

import { BODY, CHIP, FIELD, GRAVITY, HITSTOP, JUMP_SPEED, METER, PUSHBACK, ROUNDS_TO_WIN, ROUND_SECONDS, STEP } from './config.js';
import { createFighter } from './fighters.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_KO = 4;
export const EVENT_ROUND = 8;
export const EVENT_MATCH = 16;
export const EVENT_SPECIAL = 32;

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

const INTRO_SECONDS = 1.1;
const FIGHT_CALL_SECONDS = 0.5;
const ROUND_END_SECONDS = 1.9;
const START_X = [390, 890];

/** The body box of a fighter: x is its centre, y its height above the ground. */
export function bodyBox(f) {
  const crouched = f.state === 'crouch' || f.state === 'block';
  const height = crouched ? BODY.height * 0.72 : BODY.height;
  return { x: f.x - BODY.width / 2, y: FIELD.groundY - height - f.y, width: BODY.width, height };
}

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function moveOf(f, kind) {
  return f.def[kind];
}

function moveDuration(move) {
  return move.startup + move.active + move.recovery;
}

function isAttacking(f) {
  return f.state === 'punch' || f.state === 'kick' || f.state === 'special';
}

function isBusy(f) {
  return isAttacking(f) || f.state === 'hit' || f.state === 'blockstun' || f.state === 'ko' || f.state === 'win';
}

function isBlocking(f, foe) {
  if (f.state !== 'block' && f.state !== 'crouch') return false;
  // Blocking only works facing the attacker.
  return f.facing === -foe.facing || Math.sign(foe.x - f.x) === f.facing;
}

export function createWorld(random) {
  const fighters = [createFighter('kai', START_X[0], 1), createFighter('vex', START_X[1], -1)];
  const projectiles = [];
  const sparks = [];
  const state = {
    fighters,
    projectiles,
    sparks,
    phase: PHASE_INTRO,
    phaseTime: 0,
    round: 1,
    timer: ROUND_SECONDS,
    hitstop: 0,
    shake: 0,
    roundWinner: -1,
    matchWinner: -1,
    vsAI: false,
    ids: ['kai', 'vex'],
  };

  function reset(ids, vsAI) {
    state.ids = ids;
    state.vsAI = vsAI;
    for (let i = 0; i < 2; i += 1) {
      fighters[i] = createFighter(ids[i], START_X[i], i === 0 ? 1 : -1);
    }
    state.fighters = fighters;
    projectiles.length = 0;
    sparks.length = 0;
    state.round = 1;
    state.timer = ROUND_SECONDS;
    state.hitstop = 0;
    state.shake = 0;
    state.roundWinner = -1;
    state.matchWinner = -1;
    state.phase = PHASE_INTRO;
    state.phaseTime = 0;
  }

  function startRound() {
    for (let i = 0; i < 2; i += 1) {
      const f = fighters[i];
      f.x = START_X[i];
      f.y = 0;
      f.vx = 0;
      f.vy = 0;
      f.hp = f.def.health;
      // Meter carries over between rounds: a full bar earned in round one is still there.
      f.state = 'idle';
      f.stateTime = 0;
      f.attackHasHit = false;
      f.flash = 0;
    }
    projectiles.length = 0;
    state.timer = ROUND_SECONDS;
    state.roundWinner = -1;
    state.phase = PHASE_INTRO;
    state.phaseTime = 0;
  }

  function addSpark(x, y, kind) {
    sparks.push({ x, y, kind, life: kind === 'special' ? 0.35 : 0.22, max: kind === 'special' ? 0.35 : 0.22 });
    if (sparks.length > 24) sparks.shift();
  }

  function beginAttack(f, kind) {
    const move = moveOf(f, kind);
    if (kind === 'special') {
      if (f.meter < METER.specialCost) return false;
      f.meter -= METER.specialCost;
    }
    f.state = kind;
    f.stateTime = 0;
    f.attackHasHit = false;
    f.projectileSpawned = false;
    return true;
  }

  function landHit(att, foe, move, blocked) {
    const events = blocked ? EVENT_BLOCK : EVENT_HIT;
    const damage = blocked ? CHIP[move.kind] : move.damage;
    foe.hp = Math.max(0, foe.hp - damage);
    const dir = Math.sign(foe.x - att.x) || att.facing;
    foe.vx = dir * (blocked ? PUSHBACK.block : PUSHBACK.hit);
    foe.flash = 0.12;
    if (blocked) {
      foe.state = 'blockstun';
      foe.stateTime = 0;
      foe.stun = move.blockstun;
      state.hitstop = HITSTOP.blocked * STEP;
      addSpark((att.x + foe.x) / 2, FIELD.groundY - 96, 'block');
    } else {
      foe.state = 'hit';
      foe.stateTime = 0;
      foe.stun = move.hitstun;
      state.hitstop = HITSTOP[move.kind] * STEP;
      state.shake = move.kind === 'light' ? 4 : 8;
      addSpark(foe.x + dir * -20, FIELD.groundY - 100, move.kind);
    }
    att.meter = Math.min(100, att.meter + METER.onHit);
    foe.meter = Math.min(100, foe.meter + (blocked ? METER.onBlock : METER.onTakeHit));
    if (foe.hp <= 0) {
      foe.state = 'ko';
      foe.stateTime = 0;
      return events | EVENT_KO;
    }
    return events;
  }

  function attackHitbox(f, move) {
    const front = f.x + f.facing * (BODY.width / 2);
    const x = f.facing === 1 ? front : front - move.reach;
    const y = FIELD.groundY - 118 - f.y;
    return { x, y, width: move.reach, height: 64 };
  }

  function updateAttack(att, foe) {
    const move = moveOf(att, att.state);
    const t = att.stateTime;
    if (att.state === 'special' && att.def.special.dash && t >= move.startup && t < move.startup + move.active) {
      att.vx = att.facing * att.def.special.dashSpeed;
    }
    if (!att.attackHasHit && t >= move.startup && t < move.startup + move.active) {
      const box = attackHitbox(att, move);
      if (overlaps(box, bodyBox(foe)) && foe.state !== 'ko') {
        att.attackHasHit = true;
        return landHit(att, foe, move, isBlocking(foe, att));
      }
    }
    if (t >= moveDuration(move)) {
      att.state = 'idle';
      att.stateTime = 0;
      att.vx = 0;
    }
    return 0;
  }

  function updateFighter(f, foe, input) {
    f.stateTime += STEP;
    let attackEvents = 0;
    if (f.flash > 0) f.flash -= STEP;
    // Face the foe whenever free to turn.
    if (!isBusy(f) && f.y === 0) f.facing = foe.x >= f.x ? 1 : -1;

    if (f.state === 'hit' || f.state === 'blockstun') {
      if (f.stateTime >= (f.stun || 0.3)) {
        f.state = 'idle';
        f.stateTime = 0;
      }
    } else if (isAttacking(f)) {
      attackEvents = updateAttack(f, foe);
    } else if (f.state === 'ko' || f.state === 'win') {
      // Down or celebrating: nothing to do.
    } else {
      // Free: walk, jump, crouch-block, or start an attack.
      const away = input.move === -f.facing;
      if (input.block || away) {
        f.state = 'block';
        f.vx = 0;
      } else if (input.move !== 0) {
        f.state = 'walk';
        f.walkCycle += STEP * 10;
        f.vx = input.move * f.def.speed;
      } else {
        f.state = 'idle';
        f.vx = 0;
      }
      if (input.jump && f.y === 0) {
        f.vy = JUMP_SPEED;
        f.y = 1;
        f.state = 'jump';
      }
      if (f.y === 0 && !isBusy(f)) {
        if (input.punch) beginAttack(f, 'punch');
        else if (input.kick) beginAttack(f, 'kick');
        else if (input.special) {
          if (beginAttack(f, 'special')) attackEvents |= EVENT_SPECIAL;
        }
      }
    }

    // Special: Kai's fireball leaves the fist at the end of startup.
    if (f.state === 'special' && f.def.special.projectile && !f.projectileSpawned
      && f.stateTime >= moveOf(f, 'special').startup && f.stateTime - STEP < moveOf(f, 'special').startup) {
      projectiles.push({
        x: f.x + f.facing * 60,
        y: FIELD.groundY - 100,
        vx: f.facing * f.def.special.projectileSpeed,
        owner: fighters.indexOf(f),
        damage: f.def.special.damage,
        kind: 'special',
        life: 2.2,
      });
      f.projectileSpawned = true;
    }

    // Gravity and floor.
    if (f.y > 0 || f.vy !== 0) {
      f.vy -= GRAVITY * STEP;
      f.y += f.vy * STEP;
      if (f.y <= 0) {
        f.y = 0;
        f.vy = 0;
        if (f.state === 'jump') {
          f.state = 'idle';
          f.stateTime = 0;
        }
      }
    }
    f.x += f.vx * STEP;
    // Friction on the ground when not walking.
    if (f.y === 0 && f.state !== 'walk' && !isAttacking(f)) f.vx *= 0.8;
    // Keep fighters inside the arena and apart.
    const half = BODY.width / 2;
    f.x = Math.max(half + 20, Math.min(FIELD.width - half - 20, f.x));
    return attackEvents;
  }

  function separateFighters() {
    const [a, b] = fighters;
    const minGap = BODY.width * 0.9;
    const gap = b.x - a.x;
    if (Math.abs(gap) < minGap && a.y === 0 && b.y === 0) {
      const push = (minGap - Math.abs(gap)) / 2;
      const dir = gap >= 0 ? 1 : -1;
      a.x -= dir * push;
      b.x += dir * push;
      a.x = Math.max(BODY.width / 2 + 20, Math.min(FIELD.width - BODY.width / 2 - 20, a.x));
      b.x = Math.max(BODY.width / 2 + 20, Math.min(FIELD.width - BODY.width / 2 - 20, b.x));
    }
  }

  function updateProjectiles() {
    let events = 0;
    for (let i = projectiles.length - 1; i >= 0; i -= 1) {
      const p = projectiles[i];
      p.x += p.vx * STEP;
      p.life -= STEP;
      const foe = fighters[1 - p.owner];
      if (foe.state !== 'ko' && overlaps({ x: p.x - 14, y: p.y - 14, width: 28, height: 28 }, bodyBox(foe))) {
        const move = fighters[p.owner].def.special;
        events |= landHit(fighters[p.owner], foe, move, isBlocking(foe, fighters[p.owner]));
        projectiles.splice(i, 1);
        continue;
      }
      if (p.life <= 0 || p.x < -40 || p.x > FIELD.width + 40) projectiles.splice(i, 1);
    }
    return events;
  }

  function updateSparks() {
    for (let i = sparks.length - 1; i >= 0; i -= 1) {
      sparks[i].life -= STEP;
      if (sparks[i].life <= 0) sparks.splice(i, 1);
    }
  }

  function endRound(winner) {
    state.roundWinner = winner;
    if (winner >= 0) fighters[winner].wins += 1;
    const loser = winner >= 0 ? 1 - winner : -1;
    if (loser >= 0 && fighters[loser].state !== 'ko') {
      fighters[loser].state = 'hit';
      fighters[loser].stateTime = 0;
      fighters[loser].stun = ROUND_END_SECONDS;
    }
    if (winner >= 0) {
      fighters[winner].state = 'win';
      fighters[winner].stateTime = 0;
      fighters[winner].vx = 0;
    }
    state.phase = PHASE_ROUND_END;
    state.phaseTime = 0;
    return EVENT_ROUND;
  }

  function step(dt, inputs) {
    let events = 0;
    state.phaseTime += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);

    if (state.phase === PHASE_INTRO) {
      if (state.phaseTime >= INTRO_SECONDS + FIGHT_CALL_SECONDS) {
        state.phase = PHASE_FIGHT;
        state.phaseTime = 0;
      }
      return events;
    }
    if (state.phase === PHASE_ROUND_END) {
      updateSparks();
      if (state.phaseTime >= ROUND_END_SECONDS) {
        if (state.matchWinner >= 0) {
          state.phase = PHASE_MATCH_END;
          state.phaseTime = 0;
          return EVENT_MATCH;
        }
        state.round += 1;
        startRound();
      }
      return events;
    }
    if (state.phase === PHASE_MATCH_END) {
      updateSparks();
      return events;
    }

    // PHASE_FIGHT.
    if (state.hitstop > 0) {
      state.hitstop -= dt;
      return events;
    }
    state.timer -= dt;
    if (state.timer <= 0) {
      state.timer = 0;
      const [a, b] = fighters;
      const winner = a.hp === b.hp ? -1 : (a.hp > b.hp ? 0 : 1);
      events |= endRound(winner);
      if (winner >= 0 && fighters[winner].wins >= ROUNDS_TO_WIN) {
        state.matchWinner = winner;
        return events | EVENT_MATCH;
      }
      return events;
    }

    for (let i = 0; i < 2; i += 1) {
      const f = fighters[i];
      const foe = fighters[1 - i];
      if (f.state === 'ko') continue;
      events |= updateFighter(f, foe, inputs[i]);
      if (foe.hp <= 0 && foe.state === 'ko') {
        events |= EVENT_KO;
        events |= endRound(i);
        if (fighters[i].wins >= ROUNDS_TO_WIN) {
          state.matchWinner = i;
          return events | EVENT_MATCH;
        }
        return events;
      }
    }
    separateFighters();
    events |= updateProjectiles();
    for (let i = 0; i < 2; i += 1) {
      if (fighters[i].hp <= 0 && fighters[i].state === 'ko' && state.phase === PHASE_FIGHT) {
        events |= EVENT_KO;
        const winner = 1 - i;
        events |= endRound(winner);
        if (fighters[winner].wins >= ROUNDS_TO_WIN) {
          state.matchWinner = winner;
          return events | EVENT_MATCH;
        }
        return events;
      }
    }
    updateSparks();
    return events;
  }

  /** The CPU pilot: approach, strike in range, block sometimes, spend meter on specials. */
  function aiInput(me, foe) {
    const distance = Math.abs(foe.x - me.x);
    const toward = foe.x > me.x ? 1 : -1;
    const input = { move: 0, block: false, punch: false, kick: false, special: false, jump: false };
    if (isBusy(me) || me.state === 'ko') return input;
    const roll = random();
    const inPunch = distance < BODY.width + moveOf(me, 'punch').reach + 6;
    const inKick = distance < BODY.width + moveOf(me, 'kick').reach + 6;
    if (foe.state === 'punch' || foe.state === 'kick' || foe.state === 'special') {
      if (roll < 0.35) {
        input.block = true;
        return input;
      }
      if (roll < 0.45) {
        input.jump = true;
        return input;
      }
    }
    if (me.meter >= METER.specialCost && distance > 220 && distance < 620 && roll < 0.5) {
      input.special = true;
      return input;
    }
    if (inPunch && roll < 0.55) {
      input.punch = true;
      return input;
    }
    if (inKick && roll < 0.4) {
      input.kick = true;
      return input;
    }
    if (distance > BODY.width + 70) {
      input.move = toward;
      if (roll < 0.04) input.jump = true;
      return input;
    }
    if (roll < 0.12) input.move = -toward;
    return input;
  }

  reset(state.ids, state.vsAI);
  return { state, reset, startRound, step, aiInput };
}
