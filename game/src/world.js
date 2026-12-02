// world.js — the game itself: states, player on the ring, enemies drifting
// in from the core, waves, pickups, particles and scoring.
// States: 'title' | 'play' | 'over'. Pause is a flag on 'play'.

import { ARENA, BULLET, COLORS, COMBO, ENEMIES, PICKUPS, PLAYER, RING, wavePlan } from './config.js';
import { Bullets } from './bullets.js';
import { mulberry32, range, angle } from './random.js';

const TAU = Math.PI * 2;

function readBest() {
  try {
    return Number(window.localStorage.getItem('ricochet-ring-best') || 0) || 0;
  } catch {
    return 0;
  }
}

function writeBest(v) {
  try {
    window.localStorage.setItem('ricochet-ring-best', String(v));
  } catch {
    // Storage may be unavailable (private mode, hosted page): best score is a bonus, never a crash.
  }
}

export class World {
  constructor(input, audio) {
    this.input = input;
    this.audio = audio;
    this.bullets = new Bullets(audio);
    this.state = 'title';
    this.paused = false;
    this.time = 0;
    this.shake = 0;
    this.best = readBest();
    this.resetRun();
    // Title screen shows the ring fully charged and ignited, so the cover
    // reads as a different game from the first frame.
    this.charge = RING.maxCharge;
    this.ignited = true;
    // Title-screen demo: a few drifters float so the cabinet never looks dead.
    this.spawnEnemy('mote', 0.6);
    this.spawnEnemy('dart', 2.4);
    this.spawnEnemy('mote', 4.1);
    this.autoFire = 0;
    this.demoSpawn = 0;
  }

  resetRun() {
    this.score = 0;
    this.lives = PLAYER.startLives;
    this.wave = 1;
    this.kills = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.multiplier = 1;
    this.charge = 0; // ring charge 0..100; at 100 the ring ignites
    this.ignited = false;
    this.novas = 0; // novas fired this run (shown on the game-over screen)
    this.novaFx = 0; // shockwave flash 1..0 after a nova fires; rendered in render.js
    this.frozen = false; // screenshot staging freezes the frame (see stageForScreenshot)
    this.player = {
      angle: -Math.PI / 2,
      aim: -Math.PI / 2,
      cooldown: 0,
      invulnerable: 0,
      tripleUntil: 0,
      shield: false,
    };
    this.enemies = [];
    this.particles = [];
    this.popups = [];
    this.pickups = [];
    this.waveQueue = [];
    this.spawnTimer = 0;
    this.banner = 0;
    this.bannerText = '';
    this.prismTimer = PICKUPS.prismEverySecs;
    this.shieldTimer = PICKUPS.shieldEverySecs;
    this.overStats = null;
  }

  playerPos() {
    return {
      x: ARENA.cx + Math.cos(this.player.angle) * ARENA.ring,
      y: ARENA.cy + Math.sin(this.player.angle) * ARENA.ring,
    };
  }

  startGame() {
    this.resetRun();
    this.state = 'play';
    this.beginWave(1);
    this.audio.unlock();
    this.audio.wave();
  }

  beginWave(n) {
    this.wave = n;
    const plan = wavePlan(n);
    this.waveQueue = plan.queue;
    this.spawnTimer = 0.8;
    this.spawnInterval = plan.interval;
    this.banner = 1.6;
    this.bannerText = 'WAVE ' + n;
  }

  spawnEnemy(kind, atAngle, dist) {
    const def = ENEMIES[kind];
    const a = atAngle !== undefined ? atAngle : Math.random() * TAU;
    const d = dist !== undefined ? dist : ARENA.core + 14;
    const outward = { x: Math.cos(a), y: Math.sin(a) };
    this.enemies.push({
      kind, def,
      x: ARENA.cx + outward.x * d,
      y: ARENA.cy + outward.y * d,
      vx: outward.x * def.speed,
      vy: outward.y * def.speed,
      hp: def.hp,
      wobble: Math.random() * TAU,
      wobbleSpeed: 2 + Math.random() * 2,
      born: this.time,
      flash: 0,
    });
  }

  spawnPickup(kind, x, y) {
    this.pickups.push({ kind, x, y, life: PICKUPS.lifeSecs, spin: 0 });
  }

  burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const s = speed * (0.4 + Math.random() * 0.8);
      this.particles.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 0.5 + Math.random() * 0.4,
        max: 0.9,
        color,
        size: 2 + Math.random() * 3,
      });
    }
  }

  popup(x, y, text, color) {
    this.popups.push({ x, y, text, color: color || COLORS.ink, life: 0.9, max: 0.9 });
  }

  addScore(base, bounces, x, y) {
    const pts = base * (1 + bounces) * this.multiplier;
    this.score += pts;
    this.popup(x, y, '+' + pts, bounces > 0 ? COLORS.amber : COLORS.ink);
    return pts;
  }

  registerKill(bounces) {
    this.kills += 1;
    this.comboCount += 1;
    this.comboTimer = COMBO.windowSecs;
    this.multiplier = Math.min(
      COMBO.maxMultiplier,
      1 + Math.floor(this.comboCount / COMBO.killsPerStep),
    );
    // Bank-shot kills feed the ring; direct kills barely do.
    this.charge = Math.min(
      RING.maxCharge,
      this.charge + (bounces > 0
        ? RING.bankKill + bounces * RING.bounceBonus
        : RING.directKill),
    );
    if (this.charge >= RING.maxCharge) this.ignited = true;
  }

  // Nova: the ring discharges and clears the whole field. Triggered by a
  // bank-shot kill while the ring is ignited. Returns the bonus paid.
  fireNova(x, y) {
    let bonus = 0;
    for (const e of this.enemies) {
      if (e.dead) continue;
      e.dead = true;
      bonus += e.def.value * this.multiplier;
      this.burst(e.x, e.y, COLORS.cyan, 10, 160);
    }
    this.enemies = this.enemies.filter((e) => !e.dead);
    this.score += bonus;
    this.popup(x, y - 20, 'NOVA +' + bonus, COLORS.cyan);
    this.burst(ARENA.cx, ARENA.cy, COLORS.cyan, 40, 320);
    // The nova is a visible event, not just a score: a shockwave expands
    // from the core and fades over ~0.9 s (render.js draws world.novaFx).
    this.novaFx = 1;
    this.novas += 1;
    this.shake = 0.5;
    this.charge = 0;
    this.ignited = false;
    this.audio.explode();
    return bonus;
  }

  damagePlayer(x, y) {
    if (this.player.invulnerable > 0 || this.state !== 'play') return;
    if (this.player.shield) {
      this.player.shield = false;
      this.burst(x, y, COLORS.mint, 18, 160);
      this.popup(x, y - 18, 'SHIELD DOWN', COLORS.mint);
      this.player.invulnerable = 1.0;
      this.audio.hit();
      return;
    }
    this.lives -= 1;
    this.comboCount = 0;
    this.multiplier = 1;
    this.comboTimer = 0;
    // Taking a hit drains the ring.
    this.charge = Math.max(0, this.charge - RING.damageLoss);
    if (this.charge < RING.maxCharge) this.ignited = false;
    this.player.invulnerable = PLAYER.invulnerableSecs;
    this.shake = 0.35;
    this.burst(x, y, COLORS.coral, 26, 220);
    this.audio.hit();
    if (this.lives <= 0) this.gameOver();
  }

  gameOver() {
    this.state = 'over';
    if (this.score > this.best) {
      this.best = this.score;
      writeBest(this.score);
    }
    this.overStats = {
      score: this.score,
      best: this.best,
      wave: this.wave,
      kills: this.kills,
      bestCombo: this.multiplier,
      accuracy: this.shotsFired > 0 ? Math.round((this.shotsHit / this.shotsFired) * 100) : 0,
      charge: Math.round(this.charge),
      novas: this.novas,
    };
    this.audio.gameOver();
  }

  fireBullet() {
    const p = this.playerPos();
    const spread = this.time < this.player.tripleUntil ? [-0.13, 0, 0.13] : [0];
    for (const off of spread) {
      this.bullets.fire(p.x, p.y, this.player.aim + off, PLAYER.bulletSpeed);
    }
    this.shotsFired += spread.length;
    this.audio.shoot();
  }

  update(dt) {
    // A staged screenshot frame never advances: the frame the game shows
    // is exactly the frame that was staged (real play never sets frozen).
    if (this.frozen) return;
    this.time += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt);
    if (this.novaFx > 0) this.novaFx = Math.max(0, this.novaFx - dt / 0.9);
    if (this.banner > 0) this.banner = Math.max(0, this.banner - dt);
    this.updateParticles(dt);
    this.updatePopups(dt);

    if (this.state === 'title') {
      this.updateTitle(dt);
      return;
    }
    if (this.state === 'over') {
      this.bullets.update(dt);
      this.updateEnemies(dt, false);
      if (this.input.wasPressed('KeyR') || this.input.wasPressed('Enter') || this.input.wasPressed('Mouse')) {
        this.startGame();
      }
      return;
    }
    // state === 'play'
    if (this.input.wasPressed('KeyP')) this.paused = !this.paused;
    if (this.paused) return;
    if (this.input.wasPressed('KeyM')) this.audio.toggleMute();
    if (this.input.wasPressed('KeyR')) {
      this.startGame();
      return;
    }

    const p = this.player;
    if (p.invulnerable > 0) p.invulnerable -= dt;
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.comboCount = 0;
        this.multiplier = 1;
      }
    }

    // Move along the ring.
    let dir = 0;
    if (this.input.held('ArrowLeft', 'KeyA')) dir -= 1;
    if (this.input.held('ArrowRight', 'KeyD')) dir += 1;
    p.angle = (p.angle + dir * PLAYER.turnSpeed * dt + TAU) % TAU;

    // Aim: mouse when it has moved, else straight at the core.
    const pos = this.playerPos();
    if (this.input.mouseSeen) {
      p.aim = Math.atan2(this.input.mouse.y - pos.y, this.input.mouse.x - pos.x);
    } else {
      p.aim = Math.atan2(ARENA.cy - pos.y, ARENA.cx - pos.x);
    }

    // Fire: hold Space or the mouse button.
    p.cooldown -= dt;
    if ((this.input.held('Space') || this.input.mouse.down) && p.cooldown <= 0) {
      p.cooldown = PLAYER.fireCooldown;
      this.fireBullet();
    }

    this.bullets.update(dt);
    this.updateSpawning(dt);
    this.updateEnemies(dt, true);
    this.updatePickups(dt);
    this.checkBulletHits();
    this.checkPlayerHits();

    // Wave clear: queue spent and field empty.
    if (this.waveQueue.length === 0 && this.enemies.length === 0 && this.banner <= 0) {
      const bonus = 100 * this.wave;
      this.score += bonus;
      this.popup(ARENA.cx, ARENA.cy - 110, 'WAVE BONUS +' + bonus, COLORS.mint);
      this.audio.wave();
      this.beginWave(this.wave + 1);
    }
  }

  updateTitle(dt) {
    // Attract mode: the ship drifts around the ring and shoots on its own.
    this.player.angle = (this.player.angle + 0.35 * dt) % TAU;
    this.player.aim = Math.atan2(ARENA.cy - this.playerPos().y, ARENA.cx - this.playerPos().x);
    this.autoFire -= dt;
    if (this.autoFire <= 0) {
      this.autoFire = 0.55;
      this.fireBullet();
    }
    this.demoSpawn -= dt;
    if (this.demoSpawn <= 0) {
      this.demoSpawn = 2.2;
      this.spawnEnemy(Math.random() < 0.7 ? 'mote' : 'dart');
    }
    this.bullets.update(dt);
    this.updateEnemies(dt, false);
    this.checkBulletHits();
    if (this.input.wasPressed('Enter') || this.input.wasPressed('Space') || this.input.wasPressed('Mouse')) {
      this.audio.unlock();
      this.audio.click();
      this.startGame();
    }
  }

  updateSpawning(dt) {
    if (this.waveQueue.length === 0) return;
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = this.spawnInterval;
      this.spawnEnemy(this.waveQueue.shift());
    }
    this.prismTimer -= dt;
    if (this.prismTimer <= 0) {
      this.prismTimer = PICKUPS.prismEverySecs;
      const a = Math.random() * TAU;
      const d = 130 + Math.random() * 110;
      this.spawnPickup('prism', ARENA.cx + Math.cos(a) * d, ARENA.cy + Math.sin(a) * d);
    }
    this.shieldTimer -= dt;
    if (this.shieldTimer <= 0) {
      this.shieldTimer = PICKUPS.shieldEverySecs;
      const a = Math.random() * TAU;
      const d = 130 + Math.random() * 110;
      this.spawnPickup('shield', ARENA.cx + Math.cos(a) * d, ARENA.cy + Math.sin(a) * d);
    }
  }

  updateEnemies(dt, hostile) {
    for (const e of this.enemies) {
      e.wobble += e.wobbleSpeed * dt;
      if (e.flash > 0) e.flash -= dt;
      if (e.kind === 'dart' || e.kind === 'mini') {
        // Zig-zag: perpendicular sine wobble on top of the outward drift.
        const px = -e.vy;
        const py = e.vx;
        const len = Math.hypot(px, py) || 1;
        const wob = Math.sin(e.wobble * 2.2) * 46;
        e.x += (e.vx + (px / len) * wob) * dt;
        e.y += (e.vy + (py / len) * wob) * dt;
      } else {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
      }
      const d = Math.hypot(e.x - ARENA.cx, e.y - ARENA.cy);
      if (d > ARENA.ring - 10) {
        // Reached the ring: it smashes into it.
        e.dead = true;
        this.burst(e.x, e.y, e.def.color, 20, 200);
        if (hostile) this.damagePlayer(e.x, e.y);
      }
    }
    this.enemies = this.enemies.filter((e) => !e.dead);
  }

  updatePickups(dt) {
    for (const pk of this.pickups) {
      pk.life -= dt;
      pk.spin += dt * 2.4;
      // A bullet that touches a pickup collects it.
      for (const b of this.bullets.list) {
        if (Math.hypot(b.x - pk.x, b.y - pk.y) < 20) {
          this.bullets.consume(b);
          pk.dead = true;
          if (pk.kind === 'prism') {
            this.player.tripleUntil = this.time + PICKUPS.prismDurationSecs;
            this.score += 150;
            this.popup(pk.x, pk.y - 16, 'TRIPLE SHOT +150', COLORS.amber);
          } else {
            this.player.shield = true;
            this.score += 100;
            this.popup(pk.x, pk.y - 16, 'SHIELD +100', COLORS.mint);
          }
          this.audio.pickup();
          this.burst(pk.x, pk.y, pk.kind === 'prism' ? COLORS.amber : COLORS.mint, 14, 140);
        }
      }
    }
    this.pickups = this.pickups.filter((pk) => !pk.dead && pk.life > 0);
  }

  checkBulletHits() {
    for (const b of this.bullets.list) {
      if (b.dead) continue;
      for (const e of this.enemies) {
        if (e.dead) continue;
        const rr = e.def.r + BULLET.radius + 1;
        if (Math.hypot(b.x - e.x, b.y - e.y) < rr) {
          const bounces = this.bullets.consume(b);
          this.shotsHit += 1;
          e.hp -= 1;
          e.flash = 0.12;
          if (e.hp <= 0) {
            e.dead = true;
            // The title screen runs a live demo: kills there burst and split
            // but never score — the score stays 000000 until play starts.
            if (this.state === 'play') {
              // The kill that ignites the ring must not discharge it in the
              // same breath: the nova fires on the NEXT bank-shot kill.
              const wasIgnited = this.ignited;
              this.registerKill(bounces);
              this.addScore(e.def.value, bounces, e.x, e.y - 14);
              if (wasIgnited && bounces > 0) this.fireNova(e.x, e.y);
            }
            this.burst(e.x, e.y, e.def.color, 16, 180);
            this.audio.explode();
            if (e.kind === 'splitter') {
              // Splits into two fast minis at the same spot.
              for (const off of [-0.5, 0.5]) {
                const a = Math.atan2(e.y - ARENA.cy, e.x - ARENA.cx) + off;
                const mini = {
                  kind: 'mini', def: ENEMIES.mini,
                  x: e.x, y: e.y,
                  vx: Math.cos(a) * ENEMIES.mini.speed,
                  vy: Math.sin(a) * ENEMIES.mini.speed,
                  hp: 1, wobble: Math.random() * TAU, wobbleSpeed: 3,
                  born: this.time, flash: 0,
                };
                this.enemies.push(mini);
              }
            }
          }
          break;
        }
      }
    }
    this.bullets.list = this.bullets.list.filter((b) => !b.dead);
    this.enemies = this.enemies.filter((e) => !e.dead);
  }

  checkPlayerHits() {
    if (this.player.invulnerable > 0) return;
    const pos = this.playerPos();
    for (const e of this.enemies) {
      if (e.dead) continue;
      const rr = e.def.r + PLAYER.radius - 2;
      if (Math.hypot(pos.x - e.x, pos.y - e.y) < rr) {
        e.dead = true;
        this.burst(e.x, e.y, e.def.color, 18, 200);
        this.audio.explode();
        this.damagePlayer(pos.x, pos.y);
        break;
      }
    }
    this.enemies = this.enemies.filter((e) => !e.dead);
  }

  updateParticles(dt) {
    for (const pt of this.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.96;
      pt.vy *= 0.96;
      pt.life -= dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
  }

  updatePopups(dt) {
    for (const pp of this.popups) {
      pp.y -= 34 * dt;
      pp.life -= dt;
    }
    this.popups = this.popups.filter((pp) => pp.life > 0);
  }
}

// Screenshot staging: ?screen=title|play|over&seed=N renders a fixed,
// reproducible moment of the game's own code. Real play never passes these.
export function stageForScreenshot(world, params) {
  const screen = params.get('screen');
  if (!screen) return;
  const seed = Number(params.get('seed') || 7);
  const rng = mulberry32(seed);
  if (screen === 'play') {
    world.resetRun();
    world.state = 'play';
    world.score = 2480;
    world.comboCount = 12;
    world.multiplier = 4;
    world.comboTimer = 2.5;
    world.wave = 3;
    // Ring nearly full, so the cyan charge arc sweeps most of the ring.
    world.charge = 85;
    world.ignited = false;
    // No fresh spawns during the staged moment: the frame shows this field.
    world.waveQueue = [];
    world.spawnInterval = 0.8;
    world.spawnTimer = 999;
    world.banner = 0;
    world.player.angle = -1.1;
    world.player.tripleUntil = world.time + 6;
    // A busy wave-3 field: eleven enemies mid-arena, none close enough
    // to the ring to end the run before the screenshot lands.
    const spots = [
      ['mote', 0.4, 150], ['dart', 1.5, 170], ['mote', 2.6, 130],
      ['splitter', 3.6, 180], ['dart', 4.6, 160], ['mote', 5.5, 120],
      ['comet', 0.9, 110], ['dart', 2.0, 200], ['mote', 5.0, 190],
      ['splitter', 1.0, 210], ['comet', 4.0, 140],
    ];
    for (const [kind, a, d] of spots) world.spawnEnemy(kind, a, d);
    for (let i = 0; i < 8; i++) {
      world.bullets.fire(
        world.playerPos().x, world.playerPos().y,
        world.player.aim + (rng() - 0.5) * 0.5,
        640,
      );
      const b = world.bullets.list[world.bullets.list.length - 1];
      b.bounces = i % 3;
    }
    world.spawnPickup('prism', ARENA.cx + 150, ARENA.cy - 90);
    // Pre-roll the bullets so their bounce ribbons are already drawn:
    // bullets.update() only moves bullets and records trails, so no kills
    // or score changes happen here — the field stays exactly as staged.
    for (let i = 0; i < 40; i++) world.bullets.update(0.016);
    // ?nova=1 stages the signature moment itself: the shockwave is
    // mid-expansion (novaFx 0.6, a value the game reaches ~0.35 s after
    // a real nova fires), the field just cleared, the payout showing.
    if (params.get('nova')) {
      world.novaFx = 0.6;
      world.novas = 1;
      world.charge = 0;
      world.score = 2480;
      world.enemies = world.enemies.slice(0, 3);
      world.bullets.list = [];
      world.popup(ARENA.cx, ARENA.cy - 130, 'NOVA +480', COLORS.cyan);
      world.burst(ARENA.cx, ARENA.cy, COLORS.cyan, 24, 300);
    }
    // Freeze the staged frame: without this the live loop runs the staged
    // state forward for 2.5 s before the screenshot lands — the nova
    // shockwave (0.9 s) and its payout popup would already be gone.
    world.frozen = true;
  } else if (screen === 'over') {
    world.resetRun();
    world.state = 'over';
    world.score = 12480;
    world.best = 12480;
    // The ring stays lit on the game-over screen: the cyan charge arc
    // draws under the dim overlay instead of a dead black ring.
    world.charge = 78;
    world.novas = 2;
    world.overStats = {
      score: 12480, best: 12480, wave: 6, kills: 87, bestCombo: 6, accuracy: 62,
      charge: 78, novas: 2,
    };
    world.frozen = true;
  }
  // 'title' needs nothing: the constructor already staged it.
}
