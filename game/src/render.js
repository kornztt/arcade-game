// render.js — draws every frame. Flat colours, 3px strokes, monospace type.
// HUD contract: score top centre, lives top-left, wave top-right, and the
// game-over screen shows the final score large.

import { ARENA, COLORS, VIEW } from './config.js';

const FONT = "'Courier New', ui-monospace, monospace";

function text(ctx, s, x, y, size, color, align, weight) {
  ctx.fillStyle = color;
  ctx.font = (weight || 'bold') + ' ' + size + 'px ' + FONT;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

function shipGlyph(ctx, x, y, size, color, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(size, 0);
  ctx.lineTo(-size * 0.7, size * 0.7);
  ctx.lineTo(-size * 0.35, 0);
  ctx.lineTo(-size * 0.7, -size * 0.7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawEnemy(ctx, e) {
  const c = e.def.color;
  ctx.save();
  ctx.translate(e.x, e.y);
  if (e.flash > 0) {
    ctx.fillStyle = '#ffffff';
  } else {
    ctx.fillStyle = c;
  }
  const r = e.def.r;
  if (e.def.shape === 'diamond') {
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.bg;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.def.shape === 'dart') {
    ctx.rotate(Math.atan2(e.vy, e.vx));
    ctx.beginPath();
    ctx.moveTo(r * 1.3, 0);
    ctx.lineTo(-r, r * 0.8);
    ctx.lineTo(-r * 0.4, 0);
    ctx.lineTo(-r, -r * 0.8);
    ctx.closePath();
    ctx.fill();
  } else if (e.def.shape === 'hex') {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + e.wobble * 0.4;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.bg;
    ctx.font = 'bold 13px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('2', 0, 1);
  } else if (e.def.shape === 'comet') {
    ctx.rotate(Math.atan2(e.vy, e.vx));
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = c;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.lineTo(-r - 22, 0);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawWorld(ctx, world) {
  ctx.save();
  // Screen shake on damage.
  if (world.shake > 0) {
    const s = world.shake * 22;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }

  // Background: deep green-black with a dense starfield, so the frame is
  // a place, not a void — plus a soft glow behind the core.
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(-30, -30, VIEW.w + 60, VIEW.h + 60);
  for (let i = 0; i < 150; i++) {
    const x = (i * 269 + (i % 7) * 41) % VIEW.w;
    const y = (i * 173 + (i % 5) * 97) % VIEW.h;
    const s = 1 + (i % 3);
    ctx.fillStyle = i % 9 === 0 ? '#8a9a8c' : '#1d2f26';
    ctx.fillRect(x, y, s, s);
  }
  // Core glow: three flat translucent discs, brightest at the centre.
  ctx.fillStyle = 'rgba(255, 176, 0, 0.05)';
  ctx.beginPath();
  ctx.arc(ARENA.cx, ARENA.cy, ARENA.core + 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(53, 213, 255, 0.04)';
  ctx.beginPath();
  ctx.arc(ARENA.cx, ARENA.cy, ARENA.core + 190, 0, Math.PI * 2);
  ctx.fill();

  // The ring: brass double circle with clock ticks — the cabinet's signature.
  ctx.strokeStyle = COLORS.ringLine;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(ARENA.cx, ARENA.cy, ARENA.ring, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = COLORS.brass;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(ARENA.cx, ARENA.cy, ARENA.ring + 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(ARENA.cx, ARENA.cy, ARENA.ring - 8, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const big = i % 5 === 0;
    const r1 = ARENA.ring + (big ? 12 : 9);
    const r2 = ARENA.ring + (big ? 19 : 15);
    ctx.strokeStyle = big ? COLORS.brass : COLORS.faint;
    ctx.lineWidth = big ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(ARENA.cx + Math.cos(a) * r1, ARENA.cy + Math.sin(a) * r1);
    ctx.lineTo(ARENA.cx + Math.cos(a) * r2, ARENA.cy + Math.sin(a) * r2);
    ctx.stroke();
  }

  // Ring charge: the ring's outer band IS the meter. A cyan arc sweeps
  // clockwise from the top as bank-shot kills feed it; at full charge the
  // band ignites and pulses. Readable in every gameplay screenshot.
  const chargeFrac = Math.max(0, Math.min(1, world.charge / 100));
  if (chargeFrac > 0) {
    const pulse = world.ignited ? 0.75 + 0.25 * Math.sin(world.time * 6) : 1;
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = COLORS.cyan;
    ctx.lineWidth = world.ignited ? 9 : 6;
    ctx.beginPath();
    ctx.arc(ARENA.cx, ARENA.cy, ARENA.ring + 24, -Math.PI / 2, -Math.PI / 2 + chargeFrac * Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // (The charge % text lives in drawHud, after the top bar is painted.)

  // The core: a dark disc with slow spokes. Bullets bounce off it.
  ctx.fillStyle = COLORS.coreFill;
  ctx.beginPath();
  ctx.arc(ARENA.cx, ARENA.cy, ARENA.core, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.amberDark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ARENA.cx, ARENA.cy, ARENA.core, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#2c4a38';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + world.time * 0.25;
    ctx.beginPath();
    ctx.moveTo(ARENA.cx + Math.cos(a) * 12, ARENA.cy + Math.sin(a) * 12);
    ctx.lineTo(ARENA.cx + Math.cos(a) * (ARENA.core - 8), ARENA.cy + Math.sin(a) * (ARENA.core - 8));
    ctx.stroke();
  }
  // The CORE label is hidden on the game-over screen: it used to show
  // through the dim overlay behind the BEST line.
  if (world.state !== 'over') text(ctx, 'CORE', ARENA.cx, ARENA.cy, 13, COLORS.dim, 'center', 'bold');

  // Pickups.
  for (const pk of world.pickups) {
    const blink = pk.life < 3 ? (Math.floor(pk.life * 6) % 2 === 0 ? 1 : 0.25) : 1;
    ctx.save();
    ctx.globalAlpha = blink;
    ctx.translate(pk.x, pk.y);
    ctx.rotate(pk.spin);
    if (pk.kind === 'prism') {
      ctx.fillStyle = COLORS.amber;
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.lineTo(10, 0);
      ctx.lineTo(0, 13);
      ctx.lineTo(-10, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(-2, -6, 4, 12);
    } else {
      ctx.strokeStyle = COLORS.mint;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = COLORS.mint;
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  for (const e of world.enemies) drawEnemy(ctx, e);
  world.bullets.draw(ctx);

  // Particles.
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;

  // Nova shockwave: after a nova fires, a bright ring expands from the
  // core to the ring wall and fades over ~0.9 s, with a second ring
  // trailing behind it. This is the game's one big moment — it must read
  // at contact-sheet size, so it is drawn fat and bright.
  if (world.novaFx > 0) {
    const f = world.novaFx; // 1 at the blast, 0 when it is gone
    const r = ARENA.core + (ARENA.ring - ARENA.core) * (1 - f);
    ctx.globalAlpha = Math.min(1, f * 1.4);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4 + 10 * f;
    ctx.beginPath();
    ctx.arc(ARENA.cx, ARENA.cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = COLORS.cyan;
    ctx.lineWidth = 3 + 8 * f;
    ctx.beginPath();
    ctx.arc(ARENA.cx, ARENA.cy, Math.max(ARENA.core, r - 46), 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(53, 213, 255, ' + (0.22 * f).toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(ARENA.cx, ARENA.cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  drawPlayer(ctx, world);

  // Score popups: big and bright, so a bank-shot payout reads on the sheet.
  for (const pp of world.popups) {
    ctx.globalAlpha = Math.max(0, pp.life / pp.max);
    text(ctx, pp.text, pp.x, pp.y, 19, pp.color, 'center', 'bold');
  }
  ctx.globalAlpha = 1;

  ctx.restore();
  drawHud(ctx, world);
  if (world.state === 'title') drawTitle(ctx, world);
  if (world.state === 'over') drawGameOver(ctx, world);
  if (world.state === 'play' && world.banner > 0) {
    ctx.globalAlpha = Math.min(1, world.banner);
    text(ctx, world.bannerText, ARENA.cx, ARENA.cy - 130, 44, COLORS.amber, 'center', 'bold');
    text(ctx, 'SHOOT THE DRIFTERS BEFORE THEY REACH THE RING', ARENA.cx, ARENA.cy - 96, 15, COLORS.ink, 'center', 'bold');
    ctx.globalAlpha = 1;
  }
  if (world.state === 'play' && world.paused) {
    ctx.fillStyle = 'rgba(7, 11, 9, 0.72)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    text(ctx, 'PAUSED', VIEW.w / 2, VIEW.h / 2 - 10, 52, COLORS.ink, 'center', 'bold');
    text(ctx, 'PRESS P TO RESUME', VIEW.w / 2, VIEW.h / 2 + 40, 16, COLORS.dim, 'center', 'bold');
  }
}

function drawPlayer(ctx, world) {
  if (world.state === 'over') return;
  const pos = world.playerPos();
  const p = world.player;
  // Invulnerability blink.
  if (p.invulnerable > 0 && Math.floor(world.time * 12) % 2 === 0) return;
  // Aim line: short, so the shot direction is always readable.
  ctx.strokeStyle = 'rgba(255, 176, 0, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pos.x, pos.y);
  ctx.lineTo(pos.x + Math.cos(p.aim) * 34, pos.y + Math.sin(p.aim) * 34);
  ctx.stroke();
  shipGlyph(ctx, pos.x, pos.y, 18, COLORS.amber, p.aim);
  if (p.shield) {
    ctx.strokeStyle = COLORS.mint;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 24, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (world.time < p.tripleUntil) {
    text(ctx, '3X', pos.x, pos.y - 30, 13, COLORS.amber, 'center', 'bold');
  }
}

function drawHud(ctx, world) {
  // Top bar: a hard rule under the HUD, like a cabinet bezel.
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(0, 0, VIEW.w, 54);
  ctx.fillStyle = COLORS.faint;
  ctx.fillRect(0, 54, VIEW.w, 2);

  // Lives, top-left, as ship glyphs.
  text(ctx, 'SHIPS', 24, 18, 13, COLORS.dim, 'left', 'bold');
  for (let i = 0; i < 3; i++) {
    const x = 34 + i * 28;
    if (i < world.lives) shipGlyph(ctx, x, 40, 10, COLORS.amber, -Math.PI / 2);
    else shipGlyph(ctx, x, 40, 10, '#2a352e', -Math.PI / 2);
  }
  if (world.player.shield) text(ctx, 'SHIELD', 120, 40, 12, COLORS.mint, 'left', 'bold');

  // Score, top centre.
  text(ctx, 'SCORE', VIEW.w / 2, 16, 13, COLORS.dim, 'center', 'bold');
  text(ctx, String(world.score).padStart(6, '0'), VIEW.w / 2, 38, 26, COLORS.ink, 'center', 'bold');
  if (world.multiplier > 1) {
    text(ctx, 'COMBO x' + world.multiplier, VIEW.w / 2 + 130, 38, 15, COLORS.amber, 'left', 'bold');
  }
  // Ring charge, left of the score — the cyan arc on the ring is the meter.
  if (world.state === 'play' || world.state === 'title') {
    const label = world.ignited ? 'RING IGNITED' : 'RING ' + Math.round(world.charge) + '%';
    text(ctx, label, VIEW.w / 2 - 130, 38, 15, world.ignited ? COLORS.cyan : COLORS.dim, 'right', 'bold');
  }

  // Wave, top-right.
  text(ctx, 'WAVE', VIEW.w - 150, 16, 13, COLORS.dim, 'center', 'bold');
  text(ctx, String(world.wave).padStart(2, '0'), VIEW.w - 150, 38, 26, COLORS.ink, 'center', 'bold');
  const left = world.waveQueue.length + world.enemies.length;
  text(ctx, 'LEFT ' + left, VIEW.w - 24, 38, 14, COLORS.dim, 'right', 'bold');

  // Bottom hint line.
  if (world.state === 'play') {
    text(ctx, 'A / D MOVE   ·   MOUSE AIM   ·   SPACE / CLICK FIRE   ·   P PAUSE   ·   M SOUND', VIEW.w / 2, VIEW.h - 12, 12, COLORS.faint, 'center', 'bold');
  }
}

function drawTitle(ctx, world) {
  // Heavier dim so drifting demo enemies and bullet trails never strike
  // through the title text (v1's tagline was crossed by the ring art).
  ctx.fillStyle = 'rgba(7, 11, 9, 0.72)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  text(ctx, 'R I C O C H E T   R I N G', VIEW.w / 2, 168, 54, COLORS.amber, 'center', 'bold');
  text(ctx, 'THE BULLETS BOUNCE. THE BANK SHOTS PAY.', VIEW.w / 2, 214, 17, COLORS.ink, 'center', 'bold');
  text(ctx, 'MOTE 10   ·   DART 20   ·   SPLITTER 30   ·   COMET 50', VIEW.w / 2, 292, 15, COLORS.coral, 'center', 'bold');
  text(ctx, 'x2 AFTER ONE BOUNCE   ·   x3 AFTER TWO   ·   COMBO TO x8', VIEW.w / 2, 318, 14, COLORS.amber, 'center', 'bold');
  // The nova line is the title's one promise — bigger, and the only cyan
  // text on the page. The redundant "Ride the ring" line is gone: at
  // contact-sheet size the v2 title was a 7-line grey text wall.
  text(ctx, 'BANK-SHOT KILLS CHARGE THE RING — FULL RING FIRES A NOVA', VIEW.w / 2, 348, 16, COLORS.cyan, 'center', 'bold');
  const blink = Math.floor(world.time * 2) % 2 === 0;
  if (blink) text(ctx, 'PRESS ENTER OR CLICK TO START', VIEW.w / 2, 430, 22, COLORS.ink, 'center', 'bold');
  text(ctx, 'A / D MOVE  ·  MOUSE AIM  ·  SPACE FIRE  ·  BEST ' + String(world.best).padStart(6, '0'), VIEW.w / 2, 480, 14, COLORS.dim, 'center', 'bold');
}

function drawGameOver(ctx, world) {
  const s = world.overStats || { score: world.score, best: world.best, wave: world.wave, kills: world.kills, bestCombo: 1, accuracy: 0 };
  ctx.fillStyle = 'rgba(7, 11, 9, 0.78)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  text(ctx, 'GAME OVER', VIEW.w / 2, 170, 62, COLORS.coral, 'center', 'bold');
  text(ctx, 'FINAL SCORE', VIEW.w / 2, 248, 16, COLORS.dim, 'center', 'bold');
  text(ctx, String(s.score).padStart(6, '0'), VIEW.w / 2, 300, 56, COLORS.amber, 'center', 'bold');
  text(ctx, 'BEST ' + String(s.best).padStart(6, '0'), VIEW.w / 2, 352, 16, COLORS.ink, 'center', 'bold');
  // Two short lines, not one long one: the v3 single line ran past the
  // ring's edges on both sides at contact-sheet size.
  text(ctx, 'WAVE ' + s.wave + '   ·   KILLS ' + s.kills + '   ·   BEST COMBO x' + s.bestCombo, VIEW.w / 2, 396, 15, COLORS.dim, 'center', 'bold');
  text(ctx, 'ACCURACY ' + s.accuracy + '%   ·   RING ' + (s.charge !== undefined ? s.charge : 0) + '%   ·   NOVAS x' + (s.novas !== undefined ? s.novas : 0), VIEW.w / 2, 424, 15, COLORS.dim, 'center', 'bold');
  const blink = Math.floor(world.time * 2) % 2 === 0;
  if (blink) text(ctx, 'PRESS R OR CLICK TO PLAY AGAIN', VIEW.w / 2, 470, 20, COLORS.ink, 'center', 'bold');
}
