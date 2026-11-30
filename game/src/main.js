// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, character
// select, fight and match over.
//
// ?seed=N fixes the match. ?shot=fight|special|ko|select (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { RECORD_KEY, STEP } from './config.js';
import { FIGHTER_IDS } from './fighters.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BLOCK, EVENT_HIT, EVENT_KO, EVENT_MATCH, EVENT_ROUND, EVENT_SPECIAL, PHASE_MATCH_END } from './world.js';
import { ACTION_CONFIRM, ACTION_MODE_1P, ACTION_MODE_2P, ACTION_MUTE, ACTION_PAUSE, PRESS_JUMP, PRESS_KICK, PRESS_PUNCH, PRESS_SPECIAL, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_FIGHT, SCREEN_OVER, SCREEN_PAUSED, SCREEN_SELECT, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readRecord() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(RECORD_KEY) ?? 'null');
    if (parsed && Number.isInteger(parsed.p1) && Number.isInteger(parsed.p2)) return parsed;
  } catch {
    // Storage can be off (private windows): the record then lasts this visit only.
  }
  return { p1: 0, p2: 0 };
}

function saveRecord(record) {
  try {
    window.localStorage.setItem(RECORD_KEY, JSON.stringify(record));
  } catch {
    // See readRecord.
  }
}

function runShot(name) {
  let scene = { screen: SCREEN_FIGHT };
  if (name === 'select') {
    scene = { screen: SCREEN_SELECT };
  } else {
    scene = stageShot(name, world);
  }
  const ui = {
    select: { p1: 'kai', p2: 'vex', p1Locked: true, p2Locked: true, vsAI: false },
    record: readRecord(),
    muted: false,
  };
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, ui, STEP);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let record = readRecord();
  let select = { p1: 'kai', p2: 'vex', p1Locked: false, p2Locked: false, vsAI: false };
  let lastMove = [0, 0];
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each round.
  function announce(message) {
    status.textContent = message;
  }

  function toSelect(vsAI) {
    select = { p1: 'kai', p2: 'vex', p1Locked: false, p2Locked: false, vsAI };
    if (vsAI) select.p2Locked = false;
    screen = SCREEN_SELECT;
    announce(vsAI ? 'Character select. One player against the CPU.' : 'Character select. Two players.');
  }

  function cyclePick(side, dir) {
    const ids = FIGHTER_IDS;
    const key = side === 0 ? 'p1' : 'p2';
    const current = ids.indexOf(select[key]);
    select[key] = ids[(current + dir + ids.length) % ids.length];
    audio.select();
  }

  function startMatch() {
    if (select.vsAI && !select.p1Locked) select.p1Locked = true;
    if (select.vsAI) {
      // The CPU takes the fighter P1 did not pick (a mirror when P1 picks Vex twice over).
      select.p2 = select.p1 === 'kai' ? 'vex' : 'kai';
      select.p2Locked = true;
    }
    world.reset([select.p1, select.p2], select.vsAI);
    screen = SCREEN_FIGHT;
    announce(`Round 1. ${world.state.fighters[0].def.name} against ${world.state.fighters[1].def.name}.`);
  }

  function endMatch() {
    const winner = world.state.matchWinner;
    if (winner === 0) record.p1 += 1;
    else if (winner === 1) record.p2 += 1;
    saveRecord(record);
    screen = SCREEN_OVER;
    announce(`${world.state.fighters[winner].def.name} wins the match.`);
  }

  function handleTitle(actions) {
    if (actions & ACTION_MODE_1P) toSelect(true);
    else if (actions & ACTION_MODE_2P) toSelect(false);
    else if (actions & ACTION_CONFIRM) toSelect(false);
  }

  function handleSelect(actions) {
    // P1 cycles with A/D, locks with F; P2 cycles with arrows, locks with K.
    for (let side = 0; side < 2; side += 1) {
      if (select.vsAI && side === 1) continue;
      const held = input.held(side);
      if (held.move !== 0 && lastMove[side] === 0) cyclePick(side, held.move);
      lastMove[side] = held.move;
      const presses = input.takePresses(side);
      // F for P1, K for P2: both are the punch key of that side.
      if (presses & PRESS_PUNCH) {
        if (side === 0) select.p1Locked = true;
        else select.p2Locked = true;
        audio.select();
      }
    }
    if (actions & ACTION_CONFIRM) {
      if (select.vsAI) {
        if (select.p1Locked) startMatch();
      } else if (select.p1Locked && select.p2Locked) {
        startMatch();
      }
    }
  }

  function fightInputs() {
    const inputs = [];
    for (let side = 0; side < 2; side += 1) {
      if (world.state.vsAI && side === 1) {
        inputs.push(world.aiInput(world.state.fighters[1], world.state.fighters[0]));
        continue;
      }
      const held = input.held(side);
      const presses = input.takePresses(side);
      inputs.push({
        move: held.move,
        block: held.block,
        punch: Boolean(presses & PRESS_PUNCH),
        kick: Boolean(presses & PRESS_KICK),
        special: Boolean(presses & PRESS_SPECIAL),
        jump: Boolean(presses & PRESS_JUMP),
      });
    }
    return inputs;
  }

  function handleEvents(events) {
    if (events & EVENT_HIT) audio.punch();
    if (events & EVENT_BLOCK) audio.block();
    if (events & EVENT_SPECIAL) audio.special();
    if (events & EVENT_KO) audio.ko();
    if (events & EVENT_ROUND) {
      const winner = world.state.roundWinner;
      if (winner >= 0) announce(`${world.state.fighters[winner].def.name} takes round ${world.state.round}.`);
      else announce(`Round ${world.state.round} is a draw.`);
    }
    if (events & EVENT_MATCH) {
      audio.bell();
      endMatch();
    }
  }

  function step() {
    if (screen !== SCREEN_FIGHT) return;
    const events = world.step(STEP, fightInputs());
    handleEvents(events);
    if (world.state.phase === PHASE_MATCH_END && screen === SCREEN_FIGHT) {
      // The world already called the match; show the panel once the round-end pause lapses.
      if (world.state.phaseTime > 0.4) endMatch();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound muted.' : 'Sound on.');
    }
    audio.unlock();
    if (screen === SCREEN_TITLE) handleTitle(actions);
    else if (screen === SCREEN_SELECT) handleSelect(actions);
    else if (screen === SCREEN_FIGHT) {
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (actions & ACTION_CONFIRM && world.state.phase === PHASE_MATCH_END) {
        startMatch();
      }
    } else if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_FIGHT;
        announce('Fighting.');
      }
    } else if (screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) startMatch();
      else if (actions & ACTION_PAUSE) {
        screen = SCREEN_TITLE;
        announce('Ember Clash. Press 1 for CPU, 2 for two players.');
      }
    }
    if (screen === SCREEN_FIGHT || screen === SCREEN_PAUSED) {
      while (accumulator >= STEP && screen === SCREEN_FIGHT) {
        step();
        accumulator -= STEP;
      }
      if (screen === SCREEN_PAUSED) accumulator = 0;
    } else {
      accumulator = 0;
    }
    const ui = { select, record, muted: audio.muted };
    renderer.draw(world.state, screen, ui, Math.min((now - last) / 1000 || STEP, STEP));
  }

  // Leaving the tab pauses a running game rather than letting the CPU fight unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_FIGHT) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Clash. Press 1 for CPU, 2 for two players, or Enter for character select.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
