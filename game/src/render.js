// Drawing the rink from above: pebbled ice, painted house, granite stones
// with coloured handles, brush trails polished into the surface, sweepers
// working in front of a running stone, and a scoreboard that always shows
// the end, the hammer and the score — the three things a skip glances at.

import { ENDS, RINK, STONE_R, TEAMS, VIEW, mulberry } from './config.js';
import { distToButton, inHouse, speedOf } from './physics.js';

const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';
let iceLayer = null;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// The sheet itself is painted once onto an offscreen canvas: pebble grain,
// skate scratches, painted lines and rings, boards and arena glow.
function paintIce() {
  const c = document.createElement('canvas');
  c.width = VIEW.w; c.height = VIEW.h;
  const ctx = c.getContext('2d');
  const rng = mulberry(20261229);

  const arena = ctx.createRadialGradient(640, 380, 120, 640, 380, 900);
  arena.addColorStop(0, '#1d2b45');
  arena.addColorStop(0.55, '#101a2e');
  arena.addColorStop(1, '#070d1a');
  ctx.fillStyle = arena;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  // Crowd specks in the dark beyond the boards.
  for (let i = 0; i < 900; i++) {
    const x = rng() * VIEW.w;
    const y = rng() < 0.5 ? rng() * 92 : 676 + rng() * 44;
    ctx.fillStyle = `hsla(${210 + rng() * 60}, 45%, ${38 + rng() * 34}%, ${0.25 + rng() * 0.5})`;
    ctx.fillRect(x, y, 2.4, 2.4);
  }

  // Boards with original rink-side banners.
  ctx.fillStyle = '#0b3b5e';
  roundRect(ctx, RINK.left - 26, RINK.top - 26, RINK.right - RINK.left + 52, RINK.bottom - RINK.top + 52, 26);
  ctx.fill();
  ctx.strokeStyle = '#e8b64c';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.font = `700 15px ${FONT}`;
  ctx.textAlign = 'center';
  const banners = ['AURORA HOUSE', 'PEBBLE & GRANITE', 'NORTHLIGHT ICE', 'SWEEP HARD', 'BUTTON CLUB'];
  banners.forEach((text, i) => {
    const x = 190 + i * 225;
    ctx.fillStyle = i % 2 ? '#f2c14e' : '#dbeafe';
    ctx.fillText(text, x, RINK.top - 8);
    ctx.fillStyle = i % 2 ? '#dbeafe' : '#f2c14e';
    ctx.fillText(banners[(i + 2) % banners.length], x, RINK.bottom + 20);
  });

  // Ice: pale blue-white with a lengthwise sheen.
  const ice = ctx.createLinearGradient(RINK.left, 0, RINK.right, 0);
  ice.addColorStop(0, '#dceef8');
  ice.addColorStop(0.45, '#f4fafd');
  ice.addColorStop(0.78, '#e8f3fa');
  ice.addColorStop(1, '#d7e9f4');
  ctx.fillStyle = ice;
  roundRect(ctx, RINK.left, RINK.top, RINK.right - RINK.left, RINK.bottom - RINK.top, 14);
  ctx.fill();

  ctx.save();
  roundRect(ctx, RINK.left, RINK.top, RINK.right - RINK.left, RINK.bottom - RINK.top, 14);
  ctx.clip();

  // Pebble grain and old slide scratches.
  for (let i = 0; i < 5200; i++) {
    const x = RINK.left + rng() * (RINK.right - RINK.left);
    const y = RINK.top + rng() * (RINK.bottom - RINK.top);
    ctx.fillStyle = rng() < 0.5 ? 'rgba(140,180,205,0.20)' : 'rgba(255,255,255,0.55)';
    ctx.fillRect(x, y, 1.6, 1.6);
  }
  ctx.strokeStyle = 'rgba(150,190,215,0.16)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 90; i++) {
    const x = RINK.left + rng() * (RINK.right - RINK.left);
    const y = RINK.top + rng() * (RINK.bottom - RINK.top);
    const len = 30 + rng() * 130;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y + (rng() - 0.5) * 14); ctx.stroke();
  }

  // Painted lines: centre, hog lines, tee and back lines.
  const line = (x, colour, width, dash = []) => {
    ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.setLineDash(dash);
    ctx.beginPath(); ctx.moveTo(x, RINK.top); ctx.lineTo(x, RINK.bottom); ctx.stroke();
    ctx.setLineDash([]);
  };
  ctx.strokeStyle = 'rgba(37,99,168,0.5)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(RINK.left, RINK.centreY); ctx.lineTo(RINK.right, RINK.centreY); ctx.stroke();
  line(RINK.hogNearX, '#2563a8', 9);
  line(RINK.hogFarX, '#2563a8', 9);
  line(RINK.teeX, 'rgba(215,38,61,0.55)', 3);
  line(RINK.backX, 'rgba(215,38,61,0.8)', 5);

  // The house: blue 12-foot, white 8, red 4, white button.
  const rings = ['#1d6fb8', '#f7fbfd', '#d7263d', '#f7fbfd'];
  RINK.houseR.forEach((r, i) => {
    ctx.beginPath();
    ctx.arc(RINK.teeX, RINK.centreY, r, 0, Math.PI * 2);
    ctx.fillStyle = rings[i];
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,80,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });
  ctx.beginPath();
  ctx.arc(RINK.teeX, RINK.centreY, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#14324f';
  ctx.fill();

  // Line labels and a faint aurora crest at centre ice, so the long
  // run from hack to house reads as a rink, not a blank.
  ctx.font = `800 13px ${FONT}`;
  ctx.fillStyle = 'rgba(37,99,168,0.75)';
  ctx.fillText('HOG LINE', RINK.hogNearX, RINK.top + 24);
  ctx.fillText('HOG LINE', RINK.hogFarX, RINK.top + 24);
  ctx.fillStyle = 'rgba(215,38,61,0.7)';
  ctx.fillText('BACK LINE', RINK.backX, RINK.top + 24);
  ctx.save();
  ctx.translate(580, RINK.centreY);
  ctx.globalAlpha = 0.13;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(0, 0, 74 - i * 20, Math.PI * (0.15 + i * 0.22), Math.PI * (1.25 + i * 0.22));
    ctx.strokeStyle = ['#1d6fb8', '#2ea36b', '#d7263d'][i];
    ctx.lineWidth = 13;
    ctx.stroke();
  }
  ctx.globalAlpha = 0.20;
  ctx.fillStyle = '#14324f';
  ctx.font = `900 21px ${FONT}`;
  ctx.fillText('AURORA HOUSE', 0, 8);
  ctx.restore();

  // Hack: the foothold every delivery starts from.
  ctx.fillStyle = '#33475e';
  roundRect(ctx, RINK.hackX - 34, RINK.centreY - 26, 22, 52, 6); ctx.fill();
  ctx.fillStyle = '#e8b64c';
  ctx.fillRect(RINK.hackX - 26, RINK.centreY - 26, 4, 52);

  ctx.restore();
  return c;
}

export function drawSheet(ctx) {
  if (!iceLayer) iceLayer = paintIce();
  ctx.drawImage(iceLayer, 0, 0);
}

// Brush trails: polished streaks the sweepers leave in the pebble. They
// fade over half a minute, so the sheet remembers every hard-swept stone.
export function drawTrails(ctx, trails, now) {
  for (const t of trails) {
    const age = (now - t.born) / 1000;
    const alpha = Math.max(0, 0.85 - age * 0.026);
    if (alpha <= 0) continue;
    ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
    ctx.lineWidth = 17;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(t.x1, t.y1);
    ctx.lineTo(t.x2, t.y2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(70,150,205,${alpha * 0.8})`;
    ctx.lineWidth = 3.4;
    for (const off of [-6, 0, 6]) {
      ctx.beginPath();
      ctx.moveTo(t.x1, t.y1 + off);
      ctx.lineTo(t.x2, t.y2 + off);
      ctx.stroke();
    }
  }
}

export function drawStone(ctx, s, opts = {}) {
  const team = TEAMS[s.team];
  ctx.save();
  ctx.translate(s.x, s.y);
  // Contact shadow, then the granite body with a polished running band.
  ctx.beginPath();
  ctx.ellipse(3, 5, STONE_R + 2, STONE_R - 3, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15,40,65,0.30)';
  ctx.fill();
  const body = ctx.createRadialGradient(-6, -7, 3, 0, 0, STONE_R + 2);
  body.addColorStop(0, '#f2f4f6');
  body.addColorStop(0.55, '#b9c2ca');
  body.addColorStop(0.85, '#78858f');
  body.addColorStop(1, '#57646e');
  ctx.beginPath();
  ctx.arc(0, 0, STONE_R, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,45,60,0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, STONE_R - 4.5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Handle: coloured grip on a steel neck, turning as the stone curls.
  ctx.rotate(s.rot || 0);
  ctx.fillStyle = '#9fb0bc';
  roundRect(ctx, -3.5, -11, 7, 22, 3); ctx.fill();
  const grip = ctx.createLinearGradient(-13, 0, 13, 0);
  grip.addColorStop(0, team.deep);
  grip.addColorStop(0.5, team.handle);
  grip.addColorStop(1, team.deep);
  ctx.fillStyle = grip;
  roundRect(ctx, -13, -5, 26, 10, 5); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  roundRect(ctx, -11, -4, 22, 3, 1.5); ctx.fill();
  ctx.restore();

  if (opts.shot) { // gold halo on the stone currently sitting shot
    ctx.beginPath();
    ctx.arc(s.x, s.y, STONE_R + 6 + Math.sin(performance.now() / 280) * 1.6, 0, Math.PI * 2);
    ctx.strokeStyle = '#f2c14e';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  if (opts.label) {
    ctx.font = `800 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#14324f';
    ctx.fillText(opts.label, s.x, s.y - STONE_R - 8);
  }
}

// Two sweepers working the ice in front of a running stone: brush heads
// scrubbing side to side, shafts angled back to gloved hands.
export function drawSweepers(ctx, stone, now, teamIdx) {
  const sp = speedOf(stone);
  if (sp < 8) return;
  const ux = stone.vx / sp, uy = stone.vy / sp;
  const px = -uy, py = ux;
  const scrub = Math.sin(now / 46) * 13;
  for (const side of [-1, 1]) {
    const bx = stone.x + ux * 34 + px * side * 20 + px * scrub * side;
    const by = stone.y + uy * 34 + py * side * 20 + py * scrub * side;
    const hx = bx - ux * 52 + px * side * 26;
    const hy = by - uy * 52 + py * side * 26;
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(bx, by); ctx.stroke();
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(Math.atan2(uy, ux));
    ctx.fillStyle = TEAMS[teamIdx].handle;
    roundRect(ctx, -7, -17, 14, 34, 5); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = -14; i <= 14; i += 4) ctx.fillRect(5, i, 5, 2);
    ctx.restore();
    ctx.beginPath(); // torso leaning into the brush, seen from above
    ctx.ellipse(hx - ux * 16, hy - uy * 16, 17, 12, Math.atan2(uy, ux), 0, Math.PI * 2);
    ctx.fillStyle = TEAMS[teamIdx].deep;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(hx - ux * 30, hy - uy * 30, 8.5, 0, Math.PI * 2);
    ctx.fillStyle = '#e8b48f';
    ctx.fill();
    ctx.beginPath(); // glove
    ctx.arc(hx, hy, 8, 0, Math.PI * 2);
    ctx.fillStyle = TEAMS[teamIdx].deep;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

// The deliverer crouched in the hack while you aim.
export function drawDeliverer(ctx, teamIdx, angle) {
  const x = RINK.hackX - 6, y = RINK.centreY;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.ellipse(-16, 0, 20, 13, 0, 0, Math.PI * 2);
  ctx.fillStyle = TEAMS[teamIdx].deep;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-26, 0, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#e8b48f';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-28, 0, 9, Math.PI * 0.6, Math.PI * 1.5);
  ctx.strokeStyle = TEAMS[teamIdx].handle;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = TEAMS[teamIdx].deep;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-8, 6); ctx.lineTo(10, 3); ctx.stroke();
  ctx.restore();
}

// Aim guide: dotted predicted line (curl included), target ring, and the
// weight meter with draw / take-out zones marked the way skips call them.
export function drawAim(ctx, aim, path, teamIdx) {
  ctx.save();
  ctx.fillStyle = 'rgba(16,60,105,0.9)';
  path.forEach((p, i) => {
    if (i % 2) return;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(16,60,105,0.9)';
  });
  const end = path[path.length - 1];
  if (end) {
    ctx.beginPath();
    ctx.arc(end.x, end.y, STONE_R + 3, 0, Math.PI * 2);
    ctx.strokeStyle = TEAMS[teamIdx].handle;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

export function drawHud(ctx, state) {
  const { end, hammer, score, thrown, turn, message, subMessage, difficulty, muted } = state;
  // Scoreboard bar across the top: end, hammer, score, stones in hand.
  ctx.fillStyle = 'rgba(8,18,34,0.92)';
  roundRect(ctx, 36, 14, VIEW.w - 72, 76, 16); ctx.fill();
  ctx.strokeStyle = '#e8b64c'; ctx.lineWidth = 2; ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#f2c14e';
  ctx.font = `900 25px ${FONT}`;
  ctx.fillText('AURORA HOUSE CURLING', 58, 48);
  ctx.fillStyle = '#bcd6ea';
  ctx.font = `600 14px ${FONT}`;
  ctx.fillText(`${difficulty} ice · first to lead after ${ENDS} ends`, 58, 72);

  const cell = (x, label, value, colour = '#ffffff') => {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8fb3cc';
    ctx.font = `700 12px ${FONT}`;
    ctx.fillText(label, x, 38);
    ctx.fillStyle = colour;
    ctx.font = `900 30px ${FONT}`;
    ctx.fillText(value, x, 72);
  };
  cell(560, 'END', `${Math.min(end, ENDS)} / ${ENDS}${end > ENDS ? ' +extra' : ''}`);
  cell(700, 'HAMMER', TEAMS[hammer].short, TEAMS[hammer].glow);
  cell(828, 'CRIMSON · YOU', String(score[0]), TEAMS[0].glow);
  cell(952, 'GLACIER · CPU', String(score[1]), TEAMS[1].glow);

  // Stones still in hand, as handle-coloured pips.
  for (let t = 0; t < 2; t++) {
    const y = 40 + t * 26;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8fb3cc';
    ctx.font = `700 11px ${FONT}`;
    ctx.fillText(TEAMS[t].short, 1046, y + 4);
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.arc(1096 + i * 17, y, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = i < 8 - thrown[t] ? TEAMS[t].handle : 'rgba(255,255,255,0.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  if (turn >= 0) {
    ctx.textAlign = 'right';
    ctx.fillStyle = TEAMS[turn].glow;
    ctx.font = `800 13px ${FONT}`;
    ctx.fillText(turn === 0 ? '● YOUR STONE' : '● GLACIER STONE', 1236, 84);
  }
  if (muted) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8fb3cc';
    ctx.font = `700 12px ${FONT}`;
    ctx.fillText('MUTED (M)', 44, 106);
  }

  // Call banner: what the skip is asking for, big enough to read at a glance.
  if (message) {
    ctx.font = `900 27px ${FONT}`;
    const titleW = ctx.measureText(message).width;
    ctx.font = `600 15px ${FONT}`;
    const subW = subMessage ? ctx.measureText(subMessage).width : 0;
    const w = Math.max(380, titleW + 64, subW + 56);
    ctx.fillStyle = 'rgba(8,18,34,0.90)';
    roundRect(ctx, (VIEW.w - w) / 2, 578, w, subMessage ? 78 : 54, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(232,182,76,0.85)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 27px ${FONT}`;
    ctx.fillText(message, VIEW.w / 2, 614);
    if (subMessage) {
      ctx.fillStyle = '#bcd6ea';
      ctx.font = `600 15px ${FONT}`;
      ctx.fillText(subMessage, VIEW.w / 2, 640);
    }
  }
}

// Weight meter + turn selector, bottom-left, clear of the sheet's play.
export function drawControls(ctx, aim, phase) {
  if (phase !== 'aim') return;
  const x = 64, y = 560, w = 300, h = 20;
  ctx.fillStyle = 'rgba(8,18,34,0.88)';
  roundRect(ctx, x - 14, y - 44, w + 28, 104, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(232,182,76,0.7)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f2c14e';
  ctx.font = `800 13px ${FONT}`;
  ctx.fillText('WEIGHT  ↑↓ or hold SPACE', x, y - 22);
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#57b6e8');
  grad.addColorStop(0.45, '#57d98d');
  grad.addColorStop(0.75, '#f2c14e');
  grad.addColorStop(1, '#d7263d');
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, x, y, w, h, 9); ctx.fill();
  ctx.fillStyle = grad;
  const frac = (aim.weight - 248) / (560 - 248);
  roundRect(ctx, x, y, Math.max(14, w * frac), h, 9); ctx.fill();
  ctx.fillStyle = '#dceef8';
  ctx.font = `700 11px ${FONT}`;
  ctx.fillText('GUARD', x + 18, y + 36);
  ctx.fillText('DRAW', x + 96, y + 36);
  ctx.fillText('TAKE-OUT', x + 222, y + 36);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 14px ${FONT}`;
  ctx.fillText(aim.spin < 0 ? '↺ IN-TURN (A/D)' : '↻ OUT-TURN (A/D)', x, y + 56);
}

export function drawOverlay(ctx, title, lines, accent = '#f2c14e') {
  ctx.fillStyle = 'rgba(5,11,22,0.62)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const w = 640, h = 150 + lines.length * 34;
  const x = (VIEW.w - w) / 2, y = (VIEW.h - h) / 2;
  ctx.fillStyle = 'rgba(9,20,38,0.96)';
  roundRect(ctx, x, y, w, h, 22); ctx.fill();
  ctx.strokeStyle = accent; ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = `900 40px ${FONT}`;
  ctx.fillText(title, VIEW.w / 2, y + 62);
  ctx.font = `600 19px ${FONT}`;
  lines.forEach((line, i) => {
    ctx.fillStyle = i === lines.length - 1 ? '#f2c14e' : '#dceef8';
    ctx.fillText(line, VIEW.w / 2, y + 112 + i * 34);
  });
}

export function shotStone(stones) {
  const inPlay = stones.filter((s) => s.live && inHouse(s));
  if (!inPlay.length) return null;
  return inPlay.sort((a, b) => distToButton(a) - distToButton(b))[0];
}
