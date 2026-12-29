// The Glacier skip: a small tactician, not a dice roll.
// It reads the house, names a shot (draw, guard, freeze, take-out, peel),
// then tests candidate weights on the real physics before committing —
// with human-sized error folded in by difficulty.

import { ICE, RINK, STONE_R } from './config.js';
import { distToButton, inHouse, scoreEnd, simulate } from './physics.js';

const BUTTON = { x: RINK.teeX, y: RINK.centreY };

// How good is this sheet for the CPU (team 1)? Shot stones are precious,
// guards in front of a counting stone are worth a little, and leaving the
// opponent sitting shot with hammer coming is the thing to avoid.
function judge(stones, hammerTeam, stonesLeft) {
  const live = stones.filter((s) => s.live !== false && s.x > RINK.hogFarX - 260);
  const { team, points } = scoreEnd(live.map((s) => ({ ...s, live: true })));
  let value = 0;
  if (team === 1) value += 3 + points * 1.6;
  if (team === 0) value -= 3 + points * 1.6;
  for (const s of live) {
    const d = distToButton(s);
    if (inHouse(s)) value += (s.team === 1 ? 1 : -1) * Math.max(0, 1.1 - d / 170);
    // A centre guard shielding the house is a real asset late in the end.
    if (!inHouse(s) && s.x > RINK.hogFarX && Math.abs(s.y - RINK.centreY) < 70)
      value += s.team === 1 ? 0.45 : -0.45;
  }
  if (hammerTeam === 1) value += 0.35;
  value += stonesLeft * 0.02;
  return value;
}

// Candidate throws: aim points across the house and the guard zone, at
// draw, firm and take-out weights, both turns. Each is rolled forward on
// the true physics and judged; the skip calls the best line it finds.
function candidates() {
  const list = [];
  const targets = [];
  for (const dx of [-120, -70, -30, 0, 35, 80])
    for (const dy of [-95, -55, -25, 0, 25, 55, 95])
      targets.push({ x: BUTTON.x + dx, y: BUTTON.y + dy });
  for (const dy of [-60, -30, 0, 30, 60]) // guards, short of the house
    targets.push({ x: RINK.hogFarX + 55, y: BUTTON.y + dy });
  for (const t of targets) {
    const baseAngle = Math.atan2(t.y - RINK.centreY, t.x - RINK.hackX);
    for (const spin of [-1, 1]) {
      // Aim off to the side the curl will bring it back from.
      const angle = baseAngle - spin * 0.075;
      for (const weight of [272, 302, 332, 368, 448, 518]) {
        list.push({ angle, weight, spin });
      }
    }
  }
  return list;
}

export function planShot(state, rng) {
  const { stones, hammer, thrownByTeam, difficulty } = state;
  const stonesLeft = 8 - thrownByTeam[1];
  const before = scoreEnd(stones);
  let best = null;
  for (const cand of candidates()) {
    const thrown = {
      x: RINK.hackX, y: RINK.centreY, team: 1, live: true, rot: 0,
      vx: Math.cos(cand.angle) * cand.weight,
      vy: Math.sin(cand.angle) * cand.weight,
      spin: cand.spin,
    };
    const result = simulate(stones, thrown, false);
    // Stones that finished out of the sheet stop counting.
    const settled = result.stones.map((s) => ({
      ...s,
      live: s.y > RINK.top && s.y < RINK.bottom && s.x - STONE_R <= RINK.backX &&
        (result.touched || s !== result.me || s.x + STONE_R >= RINK.hogFarX),
    }));
    const value = judge(settled, hammer, stonesLeft) + rng() * 0.05;
    if (!best || value > best.value) best = { ...cand, value, settled };
  }

  // Name the call the way a skip would, from what the shot is trying to do.
  const oppShot = stones.filter((s) => s.live && s.team === 0 && inHouse(s))
    .sort((a, b) => distToButton(a) - distToButton(b))[0];
  let call = 'draw to the house';
  if (best.weight > 440 && oppShot) call = 'take-out on the shot stone';
  else if (best.weight > 440) call = 'peel through the house';
  else if (best.weight < 325 && before.team === 1) call = 'guard out front';
  else if (before.team === 0 && best.weight < 400) call = 'draw around the guard';
  else if (before.team === 1) call = 'draw for a second counter';

  // Fold in human error: club curlers miss by more than world champions.
  const angle = best.angle + (rng() * 2 - 1) * difficulty.aimErr;
  const weight = Math.max(ICE.minThrow, Math.min(ICE.maxThrow,
    best.weight + (rng() * 2 - 1) * difficulty.weightErr));
  return { angle, weight, spin: best.spin, call, sweep: rng() < difficulty.sweepChance };
}
