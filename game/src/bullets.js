// bullets.js — the ricochet core. A bullet flies straight until it meets the
// core disc or the outer ring, then reflects and keeps going, faster each time.
// Its bounce count is drawn on its tail: the score of a kill is (1 + bounces).

import { ARENA, BULLET, COLORS } from './config.js';

export class Bullets {
  constructor(audio) {
    this.list = [];
    this.audio = audio;
  }

  fire(x, y, angle, speed) {
    this.list.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      bounces: 0,
      life: BULLET.lifeSecs,
      dead: false,
      trail: [{ x, y }],
    });
  }

  update(dt) {
    for (const b of this.list) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      // Trail: keep the last ~130px of flight so every shot paints its
      // bounce path across the arena instead of a single dot.
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 14) b.trail.shift();
      const dx = b.x - ARENA.cx;
      const dy = b.y - ARENA.cy;
      const d = Math.hypot(dx, dy) || 0.001;
      const nx = dx / d;
      const ny = dy / d;
      const wall = ARENA.ring - BULLET.radius - 2;
      const core = ARENA.core + BULLET.radius + 2;
      let hit = false;
      if (d > wall) {
        // Outer ring: reflect across the radial normal, clamp back inside.
        const dot = b.vx * nx + b.vy * ny;
        b.vx -= 2 * dot * nx;
        b.vy -= 2 * dot * ny;
        b.x = ARENA.cx + nx * wall;
        b.y = ARENA.cy + ny * wall;
        hit = true;
      } else if (d < core) {
        // Core disc: reflect the same way, push back out.
        const dot = b.vx * nx + b.vy * ny;
        b.vx -= 2 * dot * nx;
        b.vy -= 2 * dot * ny;
        b.x = ARENA.cx + nx * core;
        b.y = ARENA.cy + ny * core;
        hit = true;
      }
      if (hit) {
        b.bounces += 1;
        const s = BULLET.speedGainPerBounce;
        b.vx *= s;
        b.vy *= s;
        this.audio.bounce(Math.min(b.bounces, 6));
      }
      if (b.life <= 0 || b.bounces > BULLET.maxBounces) b.dead = true;
    }
    this.list = this.list.filter((b) => !b.dead);
  }

  // Remove a bullet that hit something; returns its bounce count for scoring.
  consume(b) {
    b.dead = true;
    return b.bounces;
  }

  draw(ctx) {
    for (const b of this.list) {
      // Trail ribbon: amber while direct, cyan once it has bounced — the
      // bounce is colour-coded, so a bank shot reads at a glance.
      const col = b.bounces > 0 ? COLORS.cyan : COLORS.amber;
      const pts = b.trail;
      if (pts.length > 1) {
        for (let i = 1; i < pts.length; i++) {
          const f = i / pts.length; // 0 at the tail, 1 at the head
          ctx.globalAlpha = 0.12 + 0.6 * f;
          ctx.strokeStyle = col;
          ctx.lineWidth = 1 + 2.5 * f;
          ctx.beginPath();
          ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
          ctx.lineTo(pts[i].x, pts[i].y);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      // Head: a glowing dot, ringed brighter after a bounce.
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(b.x, b.y, BULLET.radius + 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#fff3cf';
      ctx.beginPath();
      ctx.arc(b.x, b.y, BULLET.radius, 0, Math.PI * 2);
      ctx.fill();
      if (b.bounces > 0) {
        ctx.fillStyle = col;
        ctx.font = 'bold 12px ' + "'Courier New', ui-monospace, monospace";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('x' + (b.bounces + 1), b.x, b.y - BULLET.radius - 10);
      }
    }
  }
}
