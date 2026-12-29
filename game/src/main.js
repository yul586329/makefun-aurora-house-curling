// Aurora House Curling — match flow and input.
// You skip Crimson against the Glacier AI over 4 ends, 8 stones each.
// Aim with the mouse, set weight with ↑↓ or by holding SPACE, pick a turn
// with A/D, release to deliver, then sweep (hold S) to stretch the stone.
// The hammer — last stone of the end — goes to whoever did not score.

import { DIFFICULTY, ENDS, ICE, RINK, STONES_PER_END, TEAMS, VIEW, mulberry } from './config.js';
import { collide, distToButton, inHouse, outOfPlay, scoreEnd, simulate, speedOf, stepStone } from './physics.js';
import { planShot } from './ai.js';
import {
  drawAim, drawControls, drawDeliverer, drawHud, drawOverlay, drawSheet,
  drawStone, drawSweepers, drawTrails, shotStone,
} from './render.js';
import {
  ensureAudio, muted, setRumble, sndClack, sndClick, sndHorn, sndRelease,
  sndScore, sndSweep, toggleMute,
} from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const rng = mulberry(Number(params.get('seed')) || 7);
const shotMode = params.get('shot');

const state = {
  phase: 'title', // title | aim | aiThink | sliding | endScore | matchEnd
  end: 1,
  hammer: 0, // Crimson starts with hammer; scoring hands it over
  score: [0, 0],
  endScores: [],
  thrown: [0, 0],
  turn: 1,
  stones: [],
  trails: [],
  aim: { angle: -0.07, weight: 318, spin: 1 },
  moving: null,
  movingTouched: false,
  aiPlan: null,
  aiTimer: 0,
  message: '',
  subMessage: '',
  difficultyIdx: 1,
  paused: false,
  shake: 0,
  chargeDir: 1,
  charging: false,
  sweepHeld: false,
  lastTrailAt: 0,
  lastSweepSnd: 0,
  bannerUntil: 0,
};

function say(message, sub = '', holdMs = 2600) {
  state.message = message;
  state.subMessage = sub;
  state.bannerUntil = performance.now() + holdMs;
  statusEl.textContent = `${message} ${sub}`;
}

function nextThrower() {
  // Hammer throws last, so the other team leads off and they alternate.
  const total = state.thrown[0] + state.thrown[1];
  return total % 2 === 0 ? 1 - state.hammer : state.hammer;
}

function startMatch() {
  state.end = 1;
  state.hammer = 0;
  state.score = [0, 0];
  state.endScores = [];
  startEnd();
  say('END 1 — YOU HOLD THE HAMMER', 'Glacier leads off. Out-score them over 4 ends.');
}

function startEnd() {
  state.stones = [];
  state.trails = [];
  state.thrown = [0, 0];
  state.moving = null;
  beginTurn();
}

function beginTurn() {
  if (state.thrown[0] >= STONES_PER_END && state.thrown[1] >= STONES_PER_END) {
    finishEnd();
    return;
  }
  state.turn = nextThrower();
  if (state.turn === 0) {
    state.phase = 'aim';
    state.aim = { angle: -0.07, weight: 318, spin: 1 };
    const left = STONES_PER_END - state.thrown[0];
    say(left === 1 && state.hammer === 0 ? 'HAMMER STONE — MAKE IT COUNT' : 'YOUR STONE',
      'Mouse aims · ↑↓ weight · A/D turn · hold SPACE, release to throw', 4200);
  } else {
    state.phase = 'aiThink';
    state.aiTimer = performance.now() + 1100;
    state.aiPlan = planShot({
      stones: state.stones, hammer: state.hammer,
      thrownByTeam: state.thrown, difficulty: DIFFICULTY[state.difficultyIdx],
    }, rng);
    say(`GLACIER CALLS: ${state.aiPlan.call.toUpperCase()}`,
      state.hammer === 1 && state.thrown[1] === STONES_PER_END - 1
        ? 'Their hammer stone — the end hangs on this.' : 'Watch the line they take…', 3000);
  }
}

function deliver(team, angle, weight, spin) {
  const stone = {
    x: RINK.hackX, y: RINK.centreY, team, live: true, rot: spin * 0.4,
    vx: Math.cos(angle) * weight, vy: Math.sin(angle) * weight, spin,
  };
  state.stones.push(stone);
  state.thrown[team]++;
  state.moving = stone;
  state.movingTouched = false;
  state.phase = 'sliding';
  ensureAudio();
  sndRelease();
  if (team === 0) say('SWEEP TO STRETCH IT!', 'Hold S / SPACE / mouse — brushing runs it long and straight', 2400);
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  state.endScores.push(result);
  state.phase = 'endScore';
  state.turn = -1;
  if (result.team >= 0) {
    state.score[result.team] += result.points;
    // Whoever scores gives up the hammer for the next end.
    state.hammer = 1 - result.team;
    sndScore(result.team === 0);
  } else {
    sndHorn(); // blank end: hammer stays where it is
  }
  const matchDone = state.end >= ENDS && state.score[0] !== state.score[1];
  say(result.team < 0
    ? `END ${state.end} BLANKED — HAMMER STAYS WITH ${TEAMS[state.hammer].name}`
    : `${TEAMS[result.team].name} SCORES ${result.points} IN END ${state.end}`,
  matchDone ? 'Press ENTER for the final result' : 'Press ENTER for the next end', 60000);
  if (matchDone) state.phase = 'matchEnd';
}

function advanceAfterEnd() {
  if (state.phase === 'matchEnd') { startMatch(); return; }
  state.end++;
  startEnd();
  say(`END ${state.end} — ${TEAMS[state.hammer].name} HOLDS THE HAMMER`,
    `Score: Crimson ${state.score[0]} · Glacier ${state.score[1]}`, 3200);
}

function settleStones() {
  // Stones out of the sheet, past the back line, or short of the far hog
  // line without touching anything come off the ice.
  for (const s of state.stones) {
    if (s.live && outOfPlay(s, s === state.moving ? state.movingTouched : true)) {
      s.live = false;
      if (s === state.moving && s.x + 17 < RINK.hogFarX && !state.movingTouched)
        say('HOGGED! SHORT OF THE FAR HOG LINE', 'That stone comes off — it needed more weight.', 2800);
    }
  }
  state.moving = null;
  setRumble(0, false);
  beginTurn();
}

function update(dt, now) {
  if (state.paused || shotMode) return;
  if (state.message && now > state.bannerUntil && state.phase !== 'endScore' && state.phase !== 'matchEnd') {
    state.message = ''; state.subMessage = '';
  }
  if (state.phase === 'aiThink' && now >= state.aiTimer) {
    const p = state.aiPlan;
    deliver(1, p.angle, p.weight, p.spin);
  }
  if (state.phase === 'aim' && state.charging) {
    state.aim.weight += state.chargeDir * dt * 260;
    if (state.aim.weight >= ICE.maxThrow) { state.aim.weight = ICE.maxThrow; state.chargeDir = -1; }
    if (state.aim.weight <= ICE.minThrow) { state.aim.weight = ICE.minThrow; state.chargeDir = 1; }
  }
  if (state.phase !== 'sliding') return;

  const stone = state.moving;
  const sweeping = stone && speedOf(stone) > 20 && (
    stone.team === 0 ? state.sweepHeld
      : state.aiPlan?.sweep && stone.x > RINK.hogNearX);
  const steps = Math.max(1, Math.round(dt / (1 / 240)));
  for (let i = 0; i < steps; i++) {
    const h = dt / steps;
    for (const s of state.stones) if (s.live && speedOf(s) > 0) stepStone(s, h, s === stone && sweeping);
    for (let a = 0; a < state.stones.length; a++) {
      for (let b = a + 1; b < state.stones.length; b++) {
        const A = state.stones[a], B = state.stones[b];
        if (!A.live || !B.live) continue;
        const impact = collide(A, B);
        if (impact > 6) {
          if (A === stone || B === stone) state.movingTouched = true;
          sndClack(impact);
          state.shake = Math.min(7, impact / 55);
        }
      }
    }
  }
  if (sweeping && stone) {
    if (now - state.lastTrailAt > 55) {
      const sp = speedOf(stone) || 1;
      const ux = stone.vx / sp, uy = stone.vy / sp;
      state.trails.push({
        x1: stone.x + ux * 16, y1: stone.y + uy * 16,
        x2: stone.x + ux * 52, y2: stone.y + uy * 52, born: now,
      });
      state.lastTrailAt = now;
    }
    if (now - state.lastSweepSnd > 190) { sndSweep(); state.lastSweepSnd = now; }
  }
  // Stones that leave the sheet come off at once, as they would in play.
  for (const s of state.stones) {
    if (s.live && (s.y < RINK.top - 17 || s.y > RINK.bottom + 17 || s.x - 17 > RINK.backX)) s.live = false;
  }
  setRumble(stone ? speedOf(stone) : 0, sweeping);
  if (state.stones.every((s) => !s.live || speedOf(s) === 0)) settleStones();
}

function aimPreview() {
  const { angle, weight, spin } = state.aim;
  const thrown = {
    x: RINK.hackX, y: RINK.centreY, team: 0, live: true, rot: 0,
    vx: Math.cos(angle) * weight, vy: Math.sin(angle) * weight, spin,
  };
  return simulate(state.stones, thrown, false).path;
}

function render(now) {
  ctx.save();
  if (state.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    state.shake *= 0.86;
  }
  drawSheet(ctx);
  drawTrails(ctx, state.trails, now);

  if (state.phase === 'aim') {
    drawAim(ctx, state.aim, aimPreview(), 0);
    drawDeliverer(ctx, 0, state.aim.angle);
    drawStone(ctx, { x: RINK.hackX, y: RINK.centreY, team: 0, rot: state.aim.spin * 0.4 });
  }
  if (state.phase === 'aiThink') {
    drawDeliverer(ctx, 1, state.aiPlan.angle);
    drawStone(ctx, { x: RINK.hackX, y: RINK.centreY, team: 1, rot: -0.4 });
  }

  const shot = shotStone(state.stones);
  const counting = new Set(scoreEnd(state.stones).counting);
  for (const s of state.stones) {
    if (!s.live) continue;
    drawStone(ctx, s, {
      shot: s === shot && state.phase !== 'aim',
      label: counting.has(s) && (state.phase === 'endScore' || state.phase === 'matchEnd')
        ? `${Math.round(distToButton(s))}` : null,
    });
  }
  if (state.phase === 'sliding' && state.moving) {
    const sweeping = state.moving.team === 0 ? state.sweepHeld || shotMode
      : state.aiPlan?.sweep || shotMode;
    if (sweeping) drawSweepers(ctx, state.moving, now, state.moving.team);
  }

  drawHud(ctx, {
    end: state.end, hammer: state.hammer, score: state.score,
    thrown: state.thrown, turn: state.phase === 'title' ? -1 : state.turn,
    message: state.phase === 'title' ? '' : state.message,
    subMessage: state.subMessage,
    difficulty: DIFFICULTY[state.difficultyIdx].name, muted,
  });
  drawControls(ctx, state.aim, state.phase);

  if (state.phase === 'title') {
    drawOverlay(ctx, 'AURORA HOUSE CURLING', [
      'You skip CRIMSON against the GLACIER AI — 4 ends, 8 stones each.',
      'Closest stone to the button scores; the hammer throws last.',
      'Mouse aims · ↑↓ weight · A/D turn · hold SPACE, release to throw',
      'While it runs, hold S to sweep it long and straight.',
      `Difficulty: ${DIFFICULTY[state.difficultyIdx].name}  (keys 1 · 2 · 3)`,
      'ENTER or click to slide out',
    ]);
  }
  if (state.phase === 'matchEnd' && !shotMode) {
    const won = state.score[0] > state.score[1];
    drawOverlay(ctx, won ? 'CRIMSON TAKES THE BONSPIEL!' : 'GLACIER TAKES THE BONSPIEL', [
      `Final score — Crimson ${state.score[0]} · Glacier ${state.score[1]}`,
      state.endScores.map((e, i) =>
        `End ${i + 1}: ${e.team < 0 ? 'blank' : `${TEAMS[e.team].name} +${e.points}`}`).join('   '),
      won ? 'The button was yours when it mattered.' : 'The ice owes you a rematch.',
      'ENTER to play again',
    ], won ? '#ff6b81' : '#6fc3ff');
  }
  if (state.paused) drawOverlay(ctx, 'PAUSED', ['P to resume · R to restart · M for sound']);
  ctx.restore();
}

// ---- input ---------------------------------------------------------------
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (VIEW.w / rect.width),
    y: (event.clientY - rect.top) * (VIEW.h / rect.height),
  };
}

canvas.addEventListener('pointermove', (event) => {
  if (state.phase !== 'aim') return;
  const p = canvasPoint(event);
  const angle = Math.atan2(p.y - RINK.centreY, Math.max(p.x, RINK.hackX + 40) - RINK.hackX);
  state.aim.angle = Math.max(-0.30, Math.min(0.30, angle));
});
canvas.addEventListener('pointerdown', () => {
  ensureAudio();
  if (state.phase === 'title') { sndClick(); startMatch(); return; }
  if (state.phase === 'endScore' || state.phase === 'matchEnd') { advanceAfterEnd(); return; }
  if (state.phase === 'aim') { state.charging = true; state.chargeDir = 1; }
  if (state.phase === 'sliding') state.sweepHeld = true;
});
window.addEventListener('pointerup', () => {
  state.sweepHeld = false;
  if (state.phase === 'aim' && state.charging) {
    state.charging = false;
    deliver(0, state.aim.angle, state.aim.weight, state.aim.spin);
  }
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
  ensureAudio();
  if (key === 'm') { toggleMute(); return; }
  if (key === 'p') { state.paused = !state.paused; return; }
  if (key === 'r') { startMatch(); return; }
  if (['1', '2', '3'].includes(key)) {
    state.difficultyIdx = Number(key) - 1;
    say(`ICE SET TO ${DIFFICULTY[state.difficultyIdx].name.toUpperCase()}`, '', 1600);
    return;
  }
  if (key === 'enter') {
    if (state.phase === 'title') startMatch();
    else if (state.phase === 'endScore' || state.phase === 'matchEnd') advanceAfterEnd();
    return;
  }
  if (key === 's' || key === ' ') state.sweepHeld = true;
  if (state.phase !== 'aim') return;
  if (key === 'arrowleft') state.aim.angle -= 0.006;
  if (key === 'arrowright') state.aim.angle += 0.006;
  if (key === 'arrowup') state.aim.weight = Math.min(ICE.maxThrow, state.aim.weight + 7);
  if (key === 'arrowdown') state.aim.weight = Math.max(ICE.minThrow, state.aim.weight - 7);
  if (key === 'a') state.aim.spin = -1;
  if (key === 'd') state.aim.spin = 1;
  if (key === ' ' && !event.repeat) { state.charging = true; state.chargeDir = 1; }
  state.aim.angle = Math.max(-0.30, Math.min(0.30, state.aim.angle));
});
window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  if (key === 's' || key === ' ') state.sweepHeld = false;
  if (key === ' ' && state.phase === 'aim' && state.charging) {
    state.charging = false;
    deliver(0, state.aim.angle, state.aim.weight, state.aim.spin);
  }
});

function resize() {
  const scale = Math.min(window.innerWidth / VIEW.w, window.innerHeight / VIEW.h);
  canvas.width = VIEW.w;
  canvas.height = VIEW.h;
  canvas.style.width = `${Math.floor(VIEW.w * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.h * scale)}px`;
}
window.addEventListener('resize', resize);
resize();

// ---- screenshot scenes (?shot=play|aim|sweep|end&seed=1) ------------------
// Real game states, frozen mid-moment, so captures show the sheet, house,
// both teams, brush trails, end, hammer and score exactly as players see.
function place(team, x, y, rot = 0) {
  const s = { x, y, team, live: true, vx: 0, vy: 0, spin: 1, rot };
  state.stones.push(s);
  return s;
}
function brushTrail(x1, y1, x2, y2, ageMs) {
  state.trails.push({ x1, y1, x2, y2, born: performance.now() - ageMs });
}
function setupShot(kind) {
  state.end = 3;
  state.hammer = 0;
  state.score = [4, 3];
  state.thrown = [5, 5];
  state.turn = 0;
  // A lived-in house: Crimson sitting shot, Glacier crowding the 4-foot,
  // guards out front, and polished brush trails down the centre line.
  place(0, RINK.teeX - 18, RINK.centreY + 22, 0.6);
  place(1, RINK.teeX + 44, RINK.centreY - 38, -0.4);
  place(1, RINK.teeX - 66, RINK.centreY - 98, 0.9);
  place(0, RINK.teeX + 96, RINK.centreY + 58, -0.8);
  place(0, RINK.teeX - 148, RINK.centreY + 66, 0.2);
  place(1, RINK.hogFarX + 26, RINK.centreY - 24, 0.5); // centre guard
  place(0, RINK.hogFarX + 62, RINK.centreY + 96, -0.3);
  place(1, RINK.teeX + 128, RINK.centreY - 96, 1.1);
  for (let i = 0; i < 9; i++)
    brushTrail(430 + i * 52, RINK.centreY + 34 - i * 5, 486 + i * 52, RINK.centreY + 29 - i * 5, 9000 - i * 800);
  for (let i = 0; i < 6; i++)
    brushTrail(560 + i * 54, RINK.centreY - 88 + i * 7, 618 + i * 54, RINK.centreY - 81 + i * 7, 15000 - i * 900);

  if (kind === 'aim') {
    state.phase = 'aim';
    state.aim = { angle: -0.12, weight: 318, spin: 1 };
    state.message = 'DRAW AROUND THE GUARD';
    state.subMessage = 'Mouse aims · ↑↓ weight · A/D turn · hold SPACE, release to throw';
  } else if (kind === 'end') {
    state.phase = 'endScore';
    state.thrown = [8, 8];
    state.score = [6, 3];
    state.hammer = 1;
    state.turn = -1;
    state.message = 'CRIMSON SCORES 2 IN END 3';
    state.subMessage = 'Hammer passes to Glacier · ENTER for end 4';
    place(0, RINK.teeX + 8, RINK.centreY - 30, 0.3);
    place(1, RINK.teeX - 52, RINK.centreY + 74, -0.6);
  } else { // play / sweep: a Crimson stone running, brushes down
    state.phase = 'sliding';
    const runner = place(0, 690, RINK.centreY + 18, 0.8);
    runner.vx = 238; runner.vy = -14;
    state.moving = runner;
    state.sweepHeld = true;
    for (let i = 0; i < 7; i++)
      brushTrail(500 + i * 30, RINK.centreY + 30 - i * 2, 536 + i * 30, RINK.centreY + 28 - i * 2, 2600 - i * 320);
    state.message = kind === 'sweep' ? 'SWEEP! HOLD S — LONG AND STRAIGHT' : 'END 3 · CRIMSON SITTING SHOT';
    state.subMessage = 'Brushes cut friction and curl — carry it past the guard';
  }
}
if (shotMode) setupShot(shotMode);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  update(dt, now);
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Small handle for automated play-testing in a headless browser.
window.__curling = { state, startMatch, deliver, scoreEnd, inHouse };
