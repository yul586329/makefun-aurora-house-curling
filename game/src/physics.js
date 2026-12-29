// Stone physics: sliding, curling, sweeping and granite-on-granite hits.
// Pure functions over plain stone objects {x, y, vx, vy, spin, team, live}
// so the AI can roll the same ice forward in its head before it throws.

import { ICE, RINK, STONE_R } from './config.js';

export const speedOf = (s) => Math.hypot(s.vx, s.vy);
export const distToButton = (s) => Math.hypot(s.x - RINK.teeX, s.y - RINK.centreY);
export const inHouse = (s) => distToButton(s) <= RINK.houseR[0] + STONE_R;

// One fixed step. `sweeping` is true while brushes are down in front of the
// moving stone: less friction, less curl — the stone runs long and straight.
export function stepStone(s, dt, sweeping) {
  const sp = speedOf(s);
  if (sp <= 0) return;
  const ux = s.vx / sp, uy = s.vy / sp;
  // Curl bends across the line of travel; it bites hardest late, as the
  // stone slows and the turn takes hold — the whole drama of the last metres.
  const late = Math.min(1.6, 190 / Math.max(sp, 60));
  const curlAcc = (sweeping ? ICE.sweptCurl : ICE.curl) * s.spin * late;
  s.vx += -uy * curlAcc * dt;
  s.vy += ux * curlAcc * dt;
  const dec = (sweeping ? ICE.sweptFriction : ICE.friction) * dt;
  const next = Math.max(0, sp - dec);
  if (next < ICE.stopSpeed) { s.vx = 0; s.vy = 0; return; }
  const scale = next / speedOf(s);
  s.vx *= scale; s.vy *= scale;
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.rot = (s.rot || 0) + s.spin * dt * 1.4;
}

// Equal-mass elastic collision with a touch of loss. Returns impact speed
// (for the clack and the camera nudge), or 0 when the stones only kiss.
export function collide(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = STONE_R * 2;
  if (d === 0 || d >= min) return 0;
  const nx = dx / d, ny = dy / d;
  const overlap = (min - d) / 2;
  a.x -= nx * overlap; a.y -= ny * overlap;
  b.x += nx * overlap; b.y += ny * overlap;
  const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (rel <= 0) return 0;
  const j = (rel * (1 + ICE.restitution)) / 2;
  a.vx -= j * nx; a.vy -= j * ny;
  b.vx += j * nx; b.vy += j * ny;
  b.spin = (b.spin || 0) * 0.4 + (Math.random() - 0.5) * 0.2;
  return rel;
}

// A stone is out when it leaves the sheet sideways, finishes fully past the
// back line, or never crosses the far hog line (and touches nothing).
export function outOfPlay(s, touched) {
  if (s.y < RINK.top - STONE_R || s.y > RINK.bottom + STONE_R) return true;
  if (s.x - STONE_R > RINK.backX) return true;
  if (speedOf(s) === 0 && !touched && s.x + STONE_R < RINK.hogFarX) return true;
  return false;
}

// Score an end the curling way: only the team closest to the button scores,
// one point for every stone of theirs nearer than the opponents' best.
export function scoreEnd(stones) {
  const live = stones.filter((s) => s.live && inHouse(s))
    .sort((a, b) => distToButton(a) - distToButton(b));
  if (!live.length) return { team: -1, points: 0, counting: [] };
  const winner = live[0].team;
  const counting = [];
  for (const s of live) {
    if (s.team !== winner) break;
    counting.push(s);
  }
  return { team: winner, points: counting.length, counting };
}

// Roll a hypothetical throw forward on a copy of the sheet. The AI uses this
// to test draws and take-outs; the aim preview uses it for its dotted line.
export function simulate(stones, thrown, sweeping = false, seconds = 14) {
  const copy = stones.filter((s) => s.live).map((s) => ({ ...s, vx: 0, vy: 0 }));
  const me = { ...thrown };
  copy.push(me);
  const path = [{ x: me.x, y: me.y }];
  const dt = 1 / 120;
  let touched = false;
  for (let step = 0; step < seconds / dt; step++) {
    stepStone(me, dt, sweeping);
    for (const s of copy) if (s !== me && speedOf(s) > 0) stepStone(s, dt, false);
    for (let i = 0; i < copy.length; i++)
      for (let j = i + 1; j < copy.length; j++)
        if (collide(copy[i], copy[j]) > 0 && (copy[i] === me || copy[j] === me)) touched = true;
    if (step % 7 === 0) path.push({ x: me.x, y: me.y });
    if (copy.every((s) => speedOf(s) === 0)) break;
  }
  return { stones: copy, me, path, touched };
}
