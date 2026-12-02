// config.js — the one place for every number the game balances on.
// Palette: flat colours only. No gradients, no glow. Brass + amber on deep green-black.

export const VIEW = { w: 1280, h: 720 };
export const ARENA = { cx: 640, cy: 368, ring: 308, core: 64 };

export const COLORS = {
  bg: '#0c1410',
  panel: '#101c16',
  ink: '#ece5cf',
  dim: '#8a9a8c',
  faint: '#4c5c50',
  amber: '#ffb000',
  amberDark: '#c98a00',
  coral: '#ff5a4e',
  mint: '#2fd6a3',
  cyan: '#35d5ff',
  cyanDim: '#1b7f99',
  brass: '#c9a227',
  ringLine: '#3a4a40',
  coreFill: '#14291f',
};

export const PLAYER = {
  turnSpeed: 2.9, // radians per second along the ring
  radius: 13,
  fireCooldown: 0.16,
  bulletSpeed: 640,
  invulnerableSecs: 1.6,
  startLives: 3,
};

export const BULLET = {
  radius: 5.5,
  lifeSecs: 3.5,
  maxBounces: 6,
  speedGainPerBounce: 1.03,
};

// Ring charge: bank-shot kills feed the ring itself. A bounced kill adds
// bankKill + bounces * bounceBonus; a direct kill adds directKill. At 100
// the ring ignites and the next bank-shot kill fires a nova that clears the
// field. Taking a hit drains damageLoss. The ring's outer band is the meter,
// so the charge is readable in every screenshot.
export const RING = {
  maxCharge: 100,
  bankKill: 14,
  bounceBonus: 6,
  directKill: 3,
  damageLoss: 25,
};

export const COMBO = {
  windowSecs: 3.0,
  killsPerStep: 4,
  maxMultiplier: 8,
};

// Enemy kinds. value is the base score; a kill pays value * (1 + bounces) * combo.
// Radii are deliberately large: at contact-sheet size a 12px enemy is a speck.
export const ENEMIES = {
  mote:     { r: 16, hp: 1, value: 10, speed: 26, color: COLORS.coral, shape: 'diamond' },
  dart:     { r: 14, hp: 1, value: 20, speed: 58, color: '#ff8a5c', shape: 'dart' },
  splitter: { r: 24, hp: 2, value: 30, speed: 20, color: '#e5484d', shape: 'hex' },
  mini:     { r: 10,  hp: 1, value: 15, speed: 74, color: '#ff8a5c', shape: 'diamond' },
  comet:    { r: 13, hp: 1, value: 50, speed: 118, color: COLORS.amber, shape: 'comet' },
};

// How a wave is built from its number. Comets join from wave 3.
export function wavePlan(n) {
  const motes = 5 + 2 * n;
  const darts = n >= 2 ? 2 + n : 0;
  const splitters = n >= 3 ? 1 + Math.floor(n / 2) : 0;
  const comets = n >= 3 ? Math.min(2, 1 + Math.floor((n - 3) / 3)) : 0;
  const queue = [];
  for (let i = 0; i < motes; i++) queue.push('mote');
  for (let i = 0; i < darts; i++) queue.push('dart');
  for (let i = 0; i < splitters; i++) queue.push('splitter');
  for (let i = 0; i < comets; i++) queue.push('comet');
  // Shuffle the queue so the wave never arrives in one clump of a kind.
  for (let i = queue.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [queue[i], queue[j]] = [queue[j], queue[i]];
  }
  return { queue, interval: Math.max(0.45, 1.1 - 0.05 * n) };
}

export const PICKUPS = {
  prismEverySecs: 18, // triple shot for 10 s
  prismDurationSecs: 10,
  shieldEverySecs: 31, // absorbs one hit
  lifeSecs: 12,
};
