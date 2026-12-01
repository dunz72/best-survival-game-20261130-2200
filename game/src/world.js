// The Emberwood clearing: a fixed-seed world of pines, boulders, berry bushes and
// a pond. Nodes are gathered with the hatchet (E): trees give wood, boulders
// stone, bushes berries. Bushes regrow; trees and boulders do not.
import { mulberry32, range, rangeInt } from './random.js';

export const WORLD_W = 2400;
export const WORLD_H = 1800;

const TREE_COUNT = 26;
const ROCK_COUNT = 14;
const BUSH_COUNT = 12;

export class World {
  constructor(seed = 7) {
    this.rand = mulberry32(seed);
    this.trees = [];
    this.rocks = [];
    this.bushes = [];
    this.pond = { x: 1900, y: 1350, rx: 220, ry: 130 };
    this.flowers = [];
    this.grassTufts = [];
    this._scatter();
  }

  _scatter() {
    const r = this.rand;
    const clearOfPond = (x, y, pad) => {
      const dx = (x - this.pond.x) / (this.pond.rx + pad);
      const dy = (y - this.pond.y) / (this.pond.ry + pad);
      return dx * dx + dy * dy > 1;
    };
    const farFromSpawn = (x, y) => Math.hypot(x - WORLD_W / 2, y - WORLD_H / 2) > 180;
    const place = (minX, maxX, minY, maxY) => {
      for (let tries = 0; tries < 40; tries++) {
        const x = range(r, minX, maxX);
        const y = range(r, minY, maxY);
        if (clearOfPond(x, y, 60) && farFromSpawn(x, y)) return { x, y };
      }
      return { x: range(r, minX, maxX), y: range(r, minY, maxY) };
    };
    for (let i = 0; i < TREE_COUNT; i++) {
      const p = place(80, WORLD_W - 80, 80, WORLD_H - 80);
      this.trees.push({ ...p, hits: 3, size: range(r, 0.85, 1.25), sway: r() * Math.PI * 2 });
    }
    for (let i = 0; i < ROCK_COUNT; i++) {
      const p = place(80, WORLD_W - 80, 80, WORLD_H - 80);
      this.rocks.push({ ...p, hits: 3, size: range(r, 0.8, 1.3) });
    }
    for (let i = 0; i < BUSH_COUNT; i++) {
      const p = place(80, WORLD_W - 80, 80, WORLD_H - 80);
      this.bushes.push({ ...p, hits: 2, regrow: 0, size: range(r, 0.9, 1.2) });
    }
    for (let i = 0; i < 90; i++) {
      const p = place(40, WORLD_W - 40, 40, WORLD_H - 40);
      this.flowers.push({ ...p, color: ['#e86a8a', '#f2d06b', '#c9a7f5'][rangeInt(r, 0, 2)] });
    }
    for (let i = 0; i < 160; i++) {
      const p = place(30, WORLD_W - 30, 30, WORLD_H - 30);
      this.grassTufts.push({ ...p, lean: range(r, -0.4, 0.4) });
    }
  }

  // Nearest gatherable node of any kind within reach of (x, y), or null.
  nearestNode(x, y, reach = 74) {
    let best = null;
    let bestD = reach;
    const consider = (list, kind) => {
      for (const n of list) {
        if (n.hits <= 0) continue;
        const d = Math.hypot(n.x - x, n.y - y);
        if (d < bestD) {
          bestD = d;
          best = { node: n, kind };
        }
      }
    };
    consider(this.trees, 'tree');
    consider(this.rocks, 'rock');
    consider(this.bushes, 'bush');
    return best;
  }

  inPond(x, y) {
    const dx = (x - this.pond.x) / this.pond.rx;
    const dy = (y - this.pond.y) / this.pond.ry;
    return dx * dx + dy * dy < 1;
  }

  update(dt) {
    for (const b of this.bushes) {
      if (b.hits <= 0 && b.regrow > 0) {
        b.regrow -= dt;
        if (b.regrow <= 0) b.hits = 2;
      }
    }
  }
}
