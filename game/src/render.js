// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 arena is scaled to fit the window and centred, the margin filled with
// the backdrop colour. Fighters are drawn as posed figures (walk, punch, kick,
// block, hit, down, celebrate) so a still frame reads as a fight in progress.

import { BODY, FIELD, FONT, PALETTE } from './config.js';
import { FIGHTERS } from './fighters.js';
import { PHASE_INTRO, PHASE_MATCH_END, PHASE_ROUND_END } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_SELECT = 'select';
export const SCREEN_FIGHT = 'fight';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 32, bottom: 76 };

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  let time = 0;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function bar(x, y, width, height, frac, fill, back) {
    context.fillStyle = back;
    context.fillRect(x, y, width, height);
    context.fillStyle = fill;
    context.fillRect(x, y, width * clamp01(frac), height);
  }

  // ---- the arena ----

  function drawStage() {
    const sky = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // Low sun.
    context.fillStyle = PALETTE.sun;
    context.beginPath();
    context.arc(640, 470, 74, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255, 217, 160, 0.25)';
    context.beginPath();
    context.arc(640, 470, 110, 0, Math.PI * 2);
    context.fill();
    // Mountains, far and near.
    context.fillStyle = PALETTE.mountainFar;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    context.lineTo(180, 380);
    context.lineTo(360, FIELD.groundY);
    context.lineTo(700, 340);
    context.lineTo(1020, FIELD.groundY);
    context.lineTo(1280, 420);
    context.lineTo(1280, FIELD.groundY);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.mountainNear;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    context.lineTo(120, 480);
    context.lineTo(300, FIELD.groundY);
    context.lineTo(900, 470);
    context.lineTo(1120, FIELD.groundY);
    context.lineTo(1280, 500);
    context.lineTo(1280, FIELD.groundY);
    context.closePath();
    context.fill();
    // Wooden floor.
    context.fillStyle = PALETTE.floor;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.floorLine;
    for (let x = 0; x < FIELD.width; x += 128) context.fillRect(x, FIELD.groundY, 3, FIELD.height - FIELD.groundY);
    context.fillRect(0, FIELD.groundY, FIELD.width, 4);
    drawTorch(96);
    drawTorch(1184);
  }

  function drawTorch(x) {
    const flicker = Math.sin(time * 9 + x) * 4 + Math.sin(time * 23 + x * 2) * 2;
    context.fillStyle = '#241610';
    context.fillRect(x - 5, FIELD.groundY - 96, 10, 96);
    context.fillStyle = PALETTE.torch;
    context.beginPath();
    context.moveTo(x, FIELD.groundY - 132 - flicker);
    context.quadraticCurveTo(x + 16, FIELD.groundY - 108, x, FIELD.groundY - 96);
    context.quadraticCurveTo(x - 16, FIELD.groundY - 108, x, FIELD.groundY - 132 - flicker);
    context.fill();
    context.fillStyle = 'rgba(255, 179, 71, 0.18)';
    context.beginPath();
    context.arc(x, FIELD.groundY - 110, 52 + flicker, 0, Math.PI * 2);
    context.fill();
  }

  // ---- the fighters ----

  function limb(x1, y1, x2, y2, width, color) {
    context.strokeStyle = color;
    context.lineWidth = width;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.stroke();
  }

  /** Draw one fighter as a posed figure. Origin at the feet, facing `facing`. */
  function drawFighter(f) {
    const c = f.def.colours;
    const broad = f.def.build === 'broad';
    const chestW = broad ? 52 : 40;
    const legW = broad ? 15 : 12;
    const armW = broad ? 13 : 11;
    const crouch = f.state === 'block' || f.state === 'crouch';
    const down = f.state === 'ko';
    const hipY = crouch ? -58 : -74;
    const shoulderY = crouch ? -96 : -116;
    const headY = crouch ? -112 : -134;

    context.save();
    context.translate(f.x, FIELD.groundY - f.y);
    context.scale(f.facing, 1);
    if (down) {
      // Lying flat, head toward the foe.
      context.rotate(-Math.PI / 2 * 0.94);
      context.translate(6, -14);
    } else if (f.state === 'hit' || f.state === 'blockstun') {
      context.rotate(-0.12);
    } else if (f.state === 'win') {
      context.rotate(0.05);
    }
    const flash = f.flash > 0;
    const main = flash ? '#ffffff' : c.main;
    const dark = flash ? '#ffe9d6' : c.dark;
    const skin = flash ? '#ffffff' : c.skin;

    // Legs: walk cycle swings them; a kick throws the front leg out.
    const swing = f.state === 'walk' ? Math.sin(f.walkCycle) * 14 : 0;
    if (f.state === 'kick') {
      const ext = Math.min(1, f.stateTime / f.def.kick.startup);
      limb(-8, hipY, -14, 0, legW, dark);
      limb(8, hipY, 8 + 78 * ext, -34 - 20 * ext, legW, main);
    } else {
      limb(-8, hipY, -14 + swing, 0, legW, dark);
      limb(8, hipY, 14 - swing, 0, legW, main);
    }
    // Torso: gi top with a belt.
    context.fillStyle = main;
    context.beginPath();
    context.roundRect(-chestW / 2, shoulderY, chestW, hipY - shoulderY + 8, 10);
    context.fill();
    context.fillStyle = c.trim;
    context.fillRect(-chestW / 2, hipY - 2, chestW, 7);
    // Head.
    context.fillStyle = skin;
    context.beginPath();
    context.arc(2, headY, 16, 0, Math.PI * 2);
    context.fill();
    // Hair: Kai's spikes, Vex's headband and tail.
    context.fillStyle = flash ? '#ffffff' : c.hair;
    if (f.def.hair === 'spiked') {
      context.beginPath();
      context.moveTo(-14, headY - 8);
      context.lineTo(-18, headY - 30);
      context.lineTo(-6, headY - 20);
      context.lineTo(-2, headY - 34);
      context.lineTo(6, headY - 20);
      context.lineTo(14, headY - 30);
      context.lineTo(16, headY - 10);
      context.closePath();
      context.fill();
    } else {
      context.fillRect(-14, headY - 14, 32, 6);
      const wave = Math.sin(time * 6) * 4;
      context.beginPath();
      context.moveTo(-14, headY - 12);
      context.quadraticCurveTo(-34, headY - 4 + wave, -30, headY + 18 + wave);
      context.lineTo(-22, headY + 14);
      context.quadraticCurveTo(-24, headY - 2, -14, headY - 8);
      context.closePath();
      context.fill();
    }
    // Arms: guard by default; punch extends, block raises, win raises high.
    const guardY = shoulderY + 16;
    if (f.state === 'punch') {
      const ext = Math.min(1, f.stateTime / f.def.punch.startup);
      limb(-6, guardY, -12, guardY + 22, armW, dark);
      limb(6, guardY, 6 + 62 * ext, guardY - 2, armW, skin);
      context.fillStyle = skin;
      context.beginPath();
      context.arc(6 + 62 * ext + 6, guardY - 2, 8, 0, Math.PI * 2);
      context.fill();
    } else if (f.state === 'special') {
      const ext = Math.min(1, f.stateTime / f.def.special.startup);
      limb(-6, guardY, -12, guardY + 22, armW, dark);
      limb(6, guardY, 6 + 44 * ext, guardY + 6, armW, skin);
      context.fillStyle = PALETTE.spark;
      context.beginPath();
      context.arc(6 + 44 * ext + 10, guardY + 6, 6 + 8 * ext, 0, Math.PI * 2);
      context.fill();
    } else if (f.state === 'block' || f.state === 'blockstun') {
      limb(-6, guardY, 10, guardY - 26, armW, dark);
      limb(6, guardY, 18, guardY - 18, armW, skin);
    } else if (f.state === 'win') {
      limb(-6, guardY, -16, guardY + 20, armW, dark);
      limb(6, guardY, 14, guardY - 46, armW, skin);
    } else {
      limb(-6, guardY, 8, guardY + 20, armW, dark);
      limb(6, guardY, 16, guardY + 14, armW, skin);
    }
    context.restore();
  }

  function drawProjectile(p) {
    const flicker = Math.sin(time * 30) * 3;
    context.fillStyle = 'rgba(255, 122, 47, 0.35)';
    context.beginPath();
    context.arc(p.x, p.y, 26 + flicker, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.sparkHot;
    context.beginPath();
    context.arc(p.x, p.y, 15 + flicker * 0.5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.spark;
    context.beginPath();
    context.arc(p.x, p.y, 8, 0, Math.PI * 2);
    context.fill();
  }

  function drawSpark(s) {
    const frac = s.life / s.max;
    const radius = (1 - frac) * 34 + 8;
    const color = s.kind === 'block' ? '#bfefff' : s.kind === 'special' ? PALETTE.sparkHot : PALETTE.spark;
    context.save();
    context.translate(s.x, s.y);
    context.rotate(time * 4);
    context.globalAlpha = frac;
    context.fillStyle = color;
    context.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * Math.PI * 2;
      const r = i % 2 === 0 ? radius : radius * 0.4;
      const px = Math.cos(angle) * r;
      const py = Math.sin(angle) * r;
      if (i === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.fill();
    context.restore();
  }

  // ---- HUD ----

  function drawHud(state) {
    const [a, b] = state.fighters;
    // Health bars.
    bar(40, 26, 500, 26, a.hp / a.def.health, a.hp < 30 ? PALETTE.healthLow : PALETTE.health, PALETTE.healthBack);
    context.fillStyle = PALETTE.text;
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(40, 26, 500, 26);
    bar(740, 26, 500, 26, 0, PALETTE.health, PALETTE.healthBack);
    // Right bar drains from the right: paint the fill right-aligned.
    context.fillStyle = b.hp < 30 ? PALETTE.healthLow : PALETTE.health;
    const bw = 500 * clamp01(b.hp / b.def.health);
    context.fillRect(740 + 500 - bw, 26, bw, 26);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(740, 26, 500, 26);
    // Names and round pips.
    text(`P1 · ${a.def.name}`, 40, 78, 24, PALETTE.text, 'left');
    text(`${b.def.name} · P2`, 1240, 78, 24, PALETTE.text, 'right');
    for (let i = 0; i < 2; i += 1) {
      context.fillStyle = i < a.wins ? PALETTE.gold : PALETTE.healthBack;
      context.beginPath();
      context.arc(56 + i * 26, 92, 8, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = i < b.wins ? PALETTE.gold : PALETTE.healthBack;
      context.beginPath();
      context.arc(1224 - i * 26, 92, 8, 0, Math.PI * 2);
      context.fill();
    }
    // Timer.
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.arc(640, 52, 34, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.stroke();
    text(String(Math.ceil(state.timer)), 640, 64, 32, PALETTE.text, 'center');
    // Meter bars: P1 fills left to right, P2 right to left.
    bar(40, 108, 300, 12, a.meter / 100, PALETTE.meter, PALETTE.meterBack);
    context.fillStyle = PALETTE.meterBack;
    context.fillRect(940, 108, 300, 12);
    context.fillStyle = PALETTE.meter;
    const mw = 300 * clamp01(b.meter / 100);
    context.fillRect(940 + 300 - mw, 108, mw, 12);
    text('METER', 40, 140, 16, PALETTE.muted, 'left');
    text('METER', 1240, 140, 16, PALETTE.muted, 'right');
    if (a.meter >= 50) text('SPECIAL READY — H', 348, 140, 16, PALETTE.gold, 'left');
    if (b.meter >= 50) text('SPECIAL READY — ;', 932, 140, 16, PALETTE.gold, 'right');
  }

  function drawBanner(main, sub) {
    context.save();
    context.globalAlpha = 0.92;
    context.fillStyle = 'rgba(20, 9, 11, 0.55)';
    context.fillRect(0, 250, FIELD.width, 150);
    context.restore();
    text(main, FIELD.width / 2, 330, 84, main === 'K.O.!' ? PALETTE.ko : PALETTE.gold, 'center');
    if (sub) text(sub, FIELD.width / 2, 372, 26, PALETTE.text, 'center');
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.strokeRect(x, y, PANEL.width, height);
    text(title, FIELD.width / 2, y + 78, 48, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 40, 24, PALETTE.gold, 'center');
  }

  // ---- screens ----

  function drawTitle(ui) {
    drawStage();
    text('EMBER CLASH', FIELD.width / 2, 132, 92, PALETTE.gold, 'center');
    text('a two-player fighting game', FIELD.width / 2, 168, 28, PALETTE.text, 'center');
    drawPanel('How to play', [
      'P1: A D move · W jump · S block · F punch · G kick · H special',
      'P2: ← → move · ↑ jump · ↓ block · K punch · L kick · ; special',
      'First to win 2 rounds takes the match. Meter fills as you fight.',
      ui.record ? `Record — P1 wins ${ui.record.p1} · P2 wins ${ui.record.p2}` : 'No matches played yet on this machine.',
    ], 'Press 1 for CPU · 2 for two players · Enter for character select');
  }

  function drawFighterCard(id, x, selected, locked) {
    const def = FIGHTERS[id];
    const c = def.colours;
    context.fillStyle = locked ? c.dark : PALETTE.panel;
    context.fillRect(x - 190, 150, 380, 380);
    context.strokeStyle = selected ? PALETTE.gold : PALETTE.panelEdge;
    context.lineWidth = selected ? 5 : 3;
    context.strokeRect(x - 190, 150, 380, 380);
    // Portrait: a big head-and-shoulders of the fighter.
    context.fillStyle = c.main;
    context.beginPath();
    context.arc(x, 300, 74, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = c.skin;
    context.beginPath();
    context.arc(x, 285, 40, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = c.hair;
    if (def.hair === 'spiked') {
      context.beginPath();
      context.moveTo(x - 38, 272);
      context.lineTo(x - 44, 226);
      context.lineTo(x - 14, 244);
      context.lineTo(x - 4, 218);
      context.lineTo(x + 12, 244);
      context.lineTo(x + 38, 224);
      context.lineTo(x + 38, 272);
      context.closePath();
      context.fill();
    } else {
      context.fillRect(x - 40, 252, 80, 12);
      context.beginPath();
      context.moveTo(x - 38, 260);
      context.quadraticCurveTo(x - 70, 280, x - 62, 316);
      context.lineTo(x - 48, 310);
      context.quadraticCurveTo(x - 52, 282, x - 38, 264);
      context.closePath();
      context.fill();
    }
    text(def.name, x, 440, 44, PALETTE.text, 'center');
    text(def.title, x, 472, 20, PALETTE.muted, 'center');
    text(def.blurb, x, 500, 16, PALETTE.muted, 'center');
    if (locked) text('LOCKED IN', x, 200, 22, PALETTE.gold, 'center');
  }

  function drawSelect(ui) {
    drawStage();
    text('CHOOSE YOUR FIGHTER', FIELD.width / 2, 90, 44, PALETTE.gold, 'center');
    const sel = ui.select;
    drawFighterCard(sel.p1, 320, true, sel.p1Locked);
    drawFighterCard(sel.p2, 960, true, sel.p2Locked);
    text('P1', 320, 140, 28, PALETTE.text, 'center');
    text(sel.vsAI ? 'CPU' : 'P2', 960, 140, 28, PALETTE.text, 'center');
    text('P1: A / D to pick, F to lock in', FIELD.width / 2, 600, 22, PALETTE.muted, 'center');
    text(sel.vsAI ? 'CPU picks too — press Enter to fight' : 'P2: ← / → to pick, K to lock in — Enter to fight', FIELD.width / 2, 632, 22, PALETTE.muted, 'center');
  }

  function drawFight(state, ui) {
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    context.save();
    context.translate(shakeX, shakeY);
    drawStage();
    for (const f of state.fighters) drawFighter(f);
    for (const p of state.projectiles) drawProjectile(p);
    for (const s of state.sparks) drawSpark(s);
    context.restore();
    drawHud(state);
    if (state.phase === PHASE_INTRO) {
      if (state.phaseTime < 1.1) drawBanner(`ROUND ${state.round}`, `${state.fighters[0].def.name}  vs  ${state.fighters[1].def.name}`);
      else drawBanner('FIGHT!', '');
    } else if (state.phase === PHASE_ROUND_END) {
      const winner = state.roundWinner;
      if (winner < 0) drawBanner('DRAW', 'Nobody takes the round');
      else if (state.matchWinner >= 0) drawBanner(`${state.fighters[winner].def.name} WINS!`, 'Press Enter for a rematch');
      else drawBanner(state.fighters[1 - winner].hp <= 0 ? 'K.O.!' : 'TIME UP', `${state.fighters[winner].def.name} takes round ${state.round}`);
    } else if (state.phase === PHASE_MATCH_END) {
      const winner = state.matchWinner;
      drawBanner(`${state.fighters[winner].def.name} WINS THE MATCH!`, 'Press Enter for a rematch · M to mute');
    }
    if (ui.muted) text('MUTED — M to unmute', FIELD.width - 24, FIELD.height - 20, 18, PALETTE.muted, 'right');
  }

  /** Paint one frame: the arena, the fighters, then the HUD or a panel for the screen. */
  function draw(state, screen, ui, dt) {
    time += dt || 0;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_TITLE) drawTitle(ui);
    else if (screen === SCREEN_SELECT) drawSelect(ui);
    else if (screen === SCREEN_FIGHT) drawFight(state, ui);
    else if (screen === SCREEN_PAUSED) {
      drawFight(state, ui);
      drawPanel('Paused', ['The embers wait for you.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      drawFight(state, ui);
      const winner = state.matchWinner;
      drawPanel(`${state.fighters[winner].def.name} wins the match!`, [
        `Rounds: ${state.fighters[0].wins} – ${state.fighters[1].wins}`,
        ui.record ? `Record — P1 wins ${ui.record.p1} · P2 wins ${ui.record.p2}` : '',
      ], 'Press Enter for a rematch');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
