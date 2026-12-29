// Aurora House Curling — rink geometry, teams and tuning in one place.
// The sheet runs left to right: hack on the left, house on the right,
// seen from directly above, the way a skip reads the ice.

export const VIEW = { w: 1280, h: 720 };

export const RINK = {
  left: 56, right: 1224, top: 128, bottom: 664, // ice surface
  centreY: 396,
  hackX: 168,          // where every stone is delivered from
  hogNearX: 330,       // near hog line: a stone must cross it to stay
  hogFarX: 830,        // far hog line
  teeX: 1010,          // centre of the house
  backX: 1172,         // back line: fully past it and the stone is out
  houseR: [152, 104, 58, 20], // 12ft, 8ft, 4ft rings and the button
};

export const STONE_R = 17;
export const STONES_PER_END = 8;   // per team, as in a real end
export const ENDS = 4;             // a brisk match; a tie plays an extra end

export const TEAMS = [
  { id: 'you', name: 'CRIMSON', short: 'YOU', handle: '#d7263d', deep: '#8f1428', glow: '#ff6b81' },
  { id: 'cpu', name: 'GLACIER', short: 'CPU', handle: '#1b7fd4', deep: '#0d4d84', glow: '#6fc3ff' },
];

// Ice physics, in pixels and seconds. A draw to the button leaves the hand
// near 315 px/s; a firm take-out nearer 520. Friction is what the sweepers
// fight: brushing cuts it (and the curl) so the stone runs farther, straighter.
export const ICE = {
  friction: 58,        // px/s^2 of plain deceleration
  sweptFriction: 45,   // while the brushes are down
  curl: 7.5,           // sideways px/s^2 at full turn, growing as it slows
  sweptCurl: 2.6,
  restitution: 0.86,   // granite on granite keeps most of its pace
  stopSpeed: 4,        // below this a stone is at rest
  minThrow: 248,       // gentlest weight on the meter (a short guard, past the hog line)
  maxThrow: 560,       // heaviest weight (a peel through the house)
};

export const DIFFICULTY = [
  { name: 'Club', aimErr: 0.030, weightErr: 26, sweepChance: 0.35 },
  { name: 'Provincial', aimErr: 0.018, weightErr: 16, sweepChance: 0.6 },
  { name: 'World', aimErr: 0.009, weightErr: 9, sweepChance: 0.85 },
];

// Deterministic little RNG so ?seed= scenes and screenshots repeat exactly.
export function mulberry(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
