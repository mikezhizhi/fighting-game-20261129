// The screenshot scenes behind ?shot=fight|special|ko. Each one plays the real
// rules forward from a fresh match, steered by the CPU pilot on both sides, so the
// frame is what a real match looks like and the same seed always gives the same
// frame. The select shot needs no simulation: main.js draws that screen directly.

import { STEP } from './config.js';
import { PHASE_ROUND_END } from './world.js';

const FIGHT_SECONDS = 8;
const FIGHT_LIMIT_SECONDS = 25;
const SPECIAL_LIMIT_SECONDS = 40;
const KO_LIMIT_SECONDS = 150;

/** One fixed step of AI against AI. */
function aiStep(world) {
  const { fighters } = world.state;
  const inputs = fighters.map((f, i) => world.aiInput(f, fighters[1 - i]));
  world.step(STEP, inputs);
}

/**
 * Set `world` to the named scene (fight, special or ko) and return the screen
 * to draw over it. Any other name is the fight scene.
 */
export function stageShot(name, world) {
  world.reset(['kai', 'vex'], false);
  if (name === 'special') {
    // A full meter from the bell, so the special comes out early. Stop the
    // moment a fireball is flying, or the round ends some other way.
    world.state.fighters[0].meter = 100;
    for (let index = 0; index < SPECIAL_LIMIT_SECONDS / STEP; index += 1) {
      aiStep(world);
      const state = world.state;
      if (state.projectiles.length > 0) break;
      if (state.phase === PHASE_ROUND_END) break;
    }
    return { screen: 'fight' };
  }
  if (name === 'ko') {
    // Stage the end of a long match: Vex is one blow from going down, so the
    // next clean hit ends the round for real, under the real rules. Re-stage
    // the low health whenever a fresh round begins, until the K.O. lands.
    for (let index = 0; index < KO_LIMIT_SECONDS / STEP; index += 1) {
      if (world.state.phase === 'fight' && world.state.fighters[1].hp > 6) {
        world.state.fighters[1].hp = 6;
      }
      aiStep(world);
      if (world.state.phase === PHASE_ROUND_END && world.state.fighters[1].hp <= 0) break;
    }
    return { screen: 'fight' };
  }
  // The fight scene wants the exchange, not the walk-in: keep playing until
  // the fighters are close, a blow has landed, and one of them is mid-attack.
  for (let index = 0; index < FIGHT_LIMIT_SECONDS / STEP; index += 1) {
    aiStep(world);
    const [a, b] = world.state.fighters;
    const close = Math.abs(a.x - b.x) < 240;
    const damaged = a.hp < a.def.health || b.hp < b.def.health;
    const attacking = a.state === 'punch' || a.state === 'kick' || a.state === 'special'
      || b.state === 'punch' || b.state === 'kick' || b.state === 'special';
    if (world.state.phase === 'fight' && close && damaged && attacking) break;
    if (index > FIGHT_SECONDS / STEP && world.state.phase === 'fight' && close && damaged) break;
  }
  return { screen: 'fight' };
}
