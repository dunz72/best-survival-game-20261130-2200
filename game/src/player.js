// The player: Wren, a lone forager. Moves with WASD, gathers with E, swings the
// hatchet with click/Space, eats berries with Q. Health falls when starving or
// bitten; hunger always drains, faster at night. Campfires warm, shelters heal.
import { WORLD_W, WORLD_H } from './world.js';

export const PLAYER_SPEED = 175;
export const GATHER_TIME = 0.55;

export class Player {
  constructor() {
    this.x = WORLD_W / 2;
    this.y = WORLD_H / 2;
    this.radius = 16;
    this.facing = 1; // -1 left, 1 right
    this.health = 100;
    this.hunger = 100;
    this.inventory = { wood: 0, stone: 0, berry: 0 };
    this.nightsSurvived = 0;
    this.alive = true;
    this.swing = 0; // swing timer (0 = not swinging)
    this.swingCooldown = 0;
    this.gather = null; // { node, kind, t } while gathering
    this.walkCycle = 0;
    this.moving = false;
    this.hurtFlash = 0;
    this.healGlow = 0;
  }

  get swingAngle() {
    // Hatchet arc: winds up, then sweeps across the facing side.
    if (this.swing <= 0) return null;
    const p = 1 - this.swing / 0.45;
    return -1.9 + p * 2.6;
  }

  update(dt, input, world, structures, clock) {
    if (!this.alive) return;
    const mx = input.moveX;
    const my = input.moveY;
    this.moving = mx !== 0 || my !== 0;
    if (this.moving) {
      const len = Math.hypot(mx, my);
      this.x += (mx / len) * PLAYER_SPEED * dt;
      this.y += (my / len) * PLAYER_SPEED * dt;
      if (mx !== 0) this.facing = mx > 0 ? 1 : -1;
      this.walkCycle += dt * 9;
    }
    this.x = Math.max(24, Math.min(WORLD_W - 24, this.x));
    this.y = Math.max(24, Math.min(WORLD_H - 24, this.y));

    // Hunger always drains; faster in the dark. Starving eats health.
    const drain = clock.isNight ? 0.62 : 0.4;
    this.hunger = Math.max(0, this.hunger - drain * dt);
    if (this.hunger <= 0) this.health -= 2.2 * dt;

    // Warmth near a lit campfire, rest near a shelter.
    if (structures.nearCampfire(this.x, this.y, 150)) this.health = Math.min(100, this.health + 0.6 * dt);
    if (structures.nearShelter(this.x, this.y, 130)) {
      this.health = Math.min(100, this.health + 2.0 * dt);
      this.healGlow = 0.5;
    }

    if (this.hurtFlash > 0) this.hurtFlash -= dt;
    if (this.healGlow > 0) this.healGlow -= dt;
    if (this.swing > 0) this.swing -= dt;
    if (this.swingCooldown > 0) this.swingCooldown -= dt;

    // Gathering: hold E near a node; each finished chop yields one resource.
    const target = world.nearestNode(this.x, this.y);
    if (input.down('e') && target) {
      if (!this.gather || this.gather.node !== target.node) {
        this.gather = { node: target.node, kind: target.kind, t: 0 };
      }
      this.gather.t += dt;
      if (this.gather.t >= GATHER_TIME) {
        this._finishGather(target);
        this.gather = null;
      }
    } else {
      this.gather = null;
    }

    // Swing the hatchet on click or Space.
    if ((input.mouse.clicked || input.pressed(' ')) && this.swingCooldown <= 0 && this.swing <= 0) {
      this.swing = 0.45;
      this.swingCooldown = 0.5;
    }

    // Eat a berry with Q.
    if (input.pressed('q') && this.inventory.berry > 0 && this.hunger < 100) {
      this.inventory.berry -= 1;
      this.hunger = Math.min(100, this.hunger + 30);
      this.health = Math.min(100, this.health + 4);
      return 'ate';
    }

    if (this.health <= 0) {
      this.health = 0;
      this.alive = false;
    }
    return null;
  }

  _finishGather({ node, kind }) {
    node.hits -= 1;
    if (kind === 'tree') this.inventory.wood += 1;
    if (kind === 'rock') this.inventory.stone += 1;
    if (kind === 'bush') {
      this.inventory.berry += 1;
      if (node.hits <= 0) node.regrow = 60;
    }
  }

  takeDamage(amount) {
    if (!this.alive) return;
    this.health -= amount;
    this.hurtFlash = 0.35;
    if (this.health <= 0) {
      this.health = 0;
      this.alive = false;
    }
  }

  grant(items) {
    for (const [k, v] of Object.entries(items)) this.inventory[k] = (this.inventory[k] ?? 0) + v;
  }
}
