// The threat: gloomwolves. They slip out of the dark once dusk falls and hunt
// the player. Campfire light holds them at the edge — they prowl the rim
// instead of closing in. A hatchet swing drives one off; spike walls wound
// any wolf that blunders into them. At dawn they melt away.
import { mulberry32, range } from './random.js';
import { WORLD_W, WORLD_H } from './world.js';

export class Wolves {
  constructor(seed = 21) {
    this.rand = mulberry32(seed);
    this.list = []; // { x, y, hp, speed, biteCooldown, prowlAngle, bob }
    this.spawnTimer = 0;
    this.staged = false; // staged screenshots: wolves hold their pose
  }

  get count() {
    return this.list.length;
  }

  _spawnEdge(player) {
    const angle = this.rand() * Math.PI * 2;
    const dist = 620;
    const x = Math.max(40, Math.min(WORLD_W - 40, player.x + Math.cos(angle) * dist));
    const y = Math.max(40, Math.min(WORLD_H - 40, player.y + Math.sin(angle) * dist));
    this.list.push({
      x,
      y,
      hp: 30,
      speed: 118 + this.rand() * 22,
      biteCooldown: 0,
      prowlAngle: angle,
      bob: this.rand() * Math.PI * 2,
    });
  }

  update(dt, player, structures, clock) {
    if (this.staged) {
      for (const w of this.list) w.bob += dt * 2;
      return;
    }
    if (!player.alive) return;
    // Spawn through the night: up to 2 + day wolves, one every few seconds.
    if (clock.isNight || clock.phase === 'dusk') {
      const cap = 2 + clock.day;
      this.spawnTimer -= dt;
      if (this.list.length < cap && this.spawnTimer <= 0) {
        this._spawnEdge(player);
        this.spawnTimer = 4 + this.rand() * 3;
      }
    } else if (clock.phase === 'dawn') {
      // Dawn thins the pack: wolves slip away one by one.
      if (this.list.length > 0 && this.rand() < dt * 0.5) this.list.shift();
    }

    for (const w of this.list) {
      w.bob += dt * 6;
      if (w.biteCooldown > 0) w.biteCooldown -= dt;
      const dx = player.x - w.x;
      const dy = player.y - w.y;
      const dist = Math.hypot(dx, dy) || 1;
      const inLight = structures.inLight(w.x, w.y);

      if (inLight && dist > 210) {
        // Held at the rim of the firelight: circle the camp, looking for a gap.
        w.prowlAngle += dt * 0.5;
        const cx = player.x + Math.cos(w.prowlAngle) * 230;
        const cy = player.y + Math.sin(w.prowlAngle) * 230;
        const px = cx - w.x;
        const py = cy - w.y;
        const pd = Math.hypot(px, py) || 1;
        w.x += (px / pd) * w.speed * 0.6 * dt;
        w.y += (py / pd) * w.speed * 0.6 * dt;
      } else {
        // Close in and bite.
        w.x += (dx / dist) * w.speed * dt;
        w.y += (dy / dist) * w.speed * dt;
        if (dist < 42 && w.biteCooldown <= 0) {
          player.takeDamage(10);
          w.biteCooldown = 1.1;
          w.x -= (dx / dist) * 26;
          w.y -= (dy / dist) * 26;
        }
      }

      // Spike walls wound wolves that touch them.
      for (const s of structures.list) {
        if (s.kind !== 'spikes') continue;
        if (Math.hypot(w.x - s.x, w.y - s.y) < 46) {
          w.hp -= 20 * dt;
          s.hp -= 8 * dt;
          w.x += ((w.x - s.x) / 46) * 90 * dt;
          w.y += ((w.y - s.y) / 46) * 90 * dt;
        }
      }
    }
    this.list = this.list.filter((w) => w.hp > 0);
    structures.list = structures.list.filter((s) => s.hp > 0);
  }

  // The hatchet swing: wolves inside the arc take damage and are knocked back.
  swingHit(player) {
    if (player.swing <= 0) return 0;
    let hits = 0;
    const reach = 78;
    for (const w of this.list) {
      const dx = w.x - player.x;
      const dy = w.y - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist < reach) {
        const side = player.facing === 1 ? dx > -10 : dx < 10;
        if (side) {
          w.hp -= 15;
          w.x += (dx / (dist || 1)) * 46;
          w.y += (dy / (dist || 1)) * 46;
          hits++;
        }
      }
    }
    this.list = this.list.filter((w) => w.hp > 0);
    return hits;
  }

  addAt(x, y, hp = 30) {
    this.list.push({ x, y, hp, speed: 120, biteCooldown: 0, prowlAngle: 0, bob: 0 });
  }
}
