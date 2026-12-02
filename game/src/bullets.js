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
    });
  }

  update(dt) {
    for (const b of this.list) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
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
      const speed = Math.hypot(b.vx, b.vy) || 1;
      const tx = (b.vx / speed) * 14;
      const ty = (b.vy / speed) * 14;
      // Tail: one amber pip per bounce, so the bank shot is visible.
      ctx.strokeStyle = COLORS.amber;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b.x - tx, b.y - ty);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      for (let i = 0; i < Math.min(b.bounces, 4); i++) {
        ctx.fillStyle = COLORS.amber;
        ctx.fillRect(b.x - tx * (0.25 + i * 0.22) - 1.5, b.y - ty * (0.25 + i * 0.22) - 1.5, 3, 3);
      }
      ctx.fillStyle = '#fff3cf';
      ctx.beginPath();
      ctx.arc(b.x, b.y, BULLET.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
