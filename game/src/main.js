// Emberwood — Survive the Long Night. Bootstrap and game loop: owns the state,
// steps the simulation, and paints each frame. The game itself lives in the
// modules under src/: time, world, input, player, crafting, creatures, render.
import { DayClock } from './time.js';
import { World } from './world.js';
import { Input } from './input.js';
import { Player } from './player.js';
import { Structures, RECIPES } from './crafting.js';
import { Wolves } from './creatures.js';
import { draw } from './render.js';
import { applyShot } from './shots.js';
import { mulberry32 } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const VIEW_W = 1280;
const VIEW_H = 720;

function newState() {
  return {
    clock: new DayClock(),
    world: new World(7),
    player: new Player(),
    structures: new Structures(),
    wolves: new Wolves(21),
    input: new Input(canvas),
    camera: { x: 1200 - VIEW_W / 2, y: 900 - VIEW_H / 2 },
    floaters: [],
    rainDrops: [],
    raining: false,
    rainTimer: 28,
    banner: null,
    staged: false,
    prevPhase: 'day',
    prevInventory: { wood: 0, stone: 0, berry: 0 },
    swung: false,
  };
}

let state = newState();
applyShot(state);

const rainRand = mulberry32(1234);
function spawnRain() {
  state.rainDrops = [];
  for (let i = 0; i < 90; i++) {
    state.rainDrops.push({ x: rainRand() * VIEW_W, y: rainRand() * VIEW_H, speed: 420 + rainRand() * 160 });
  }
}

function floater(x, y, text, color = '#fff') {
  state.floaters.push({ x, y, text, color, t: 0 });
  if (state.floaters.length > 12) state.floaters.shift();
}

function setBanner(text, sub, seconds = 4) {
  state.banner = { text, sub, t: seconds };
}

function update(dt) {
  const { clock, world, player, structures, wolves, input } = state;
  if (state.staged) return; // screenshot scenes hold their pose

  clock.update(dt);
  world.update(dt);

  // Daybreak / nightfall banners, and the night counter.
  if (clock.phase !== state.prevPhase) {
    if (clock.phase === 'dusk') setBanner('Dusk — Night is coming', 'Stay by the fire. The gloomwolves hunt after dark.', 4);
    if (clock.phase === 'night') setBanner('Night — The gloomwolves are here', 'The fire holds them at the edge of the light.', 4);
    if (clock.phase === 'dawn') {
      player.nightsSurvived += 1;
      setBanner(`Dawn — You survived night ${player.nightsSurvived}`, 'Eat, gather, and build before dusk.', 4);
    }
    state.prevPhase = clock.phase;
  }

  const ate = player.update(dt, input, world, structures, clock);
  if (ate === 'ate') floater(player.x, player.y - 40, 'Ate a berry  +30 hunger', '#f2a03d');

  // A finished gather shows as a floating +1.
  for (const k of ['wood', 'stone', 'berry']) {
    if (player.inventory[k] > state.prevInventory[k]) {
      const label = { wood: '+1 Wood', stone: '+1 Stone', berry: '+1 Berry' }[k];
      floater(player.x, player.y - 44, label, '#cfe8b8');
    }
    state.prevInventory[k] = player.inventory[k];
  }

  // Crafting keys: build at the player's side, or say what is missing.
  for (const [kind, recipe] of Object.entries(RECIPES)) {
    if (input.pressed(recipe.key)) {
      const built = structures.build(kind, player);
      if (built) {
        floater(player.x, player.y - 44, `${recipe.name} built!`, '#ffd23e');
      } else {
        const missing = Object.entries(recipe.cost)
          .filter(([k, v]) => (player.inventory[k] ?? 0) < v)
          .map(([k, v]) => `${v - (player.inventory[k] ?? 0)} more ${k}`)
          .join(', ');
        floater(player.x, player.y - 44, `Need ${missing}`, '#ff9a9a');
      }
    }
  }

  // One hatchet swing = one hit check.
  if (player.swing > 0.35 && !state.swung) {
    const hits = wolves.swingHit(player);
    if (hits > 0) floater(player.x, player.y - 60, `Hit! ${hits} wolf${hits > 1 ? 'ves' : ''} driven back`, '#fff');
    state.swung = true;
  }
  if (player.swing <= 0) state.swung = false;

  structures.update(dt);
  wolves.update(dt, player, structures, clock);

  // Weather: rain comes and goes on its own timer.
  state.rainTimer -= dt;
  if (state.rainTimer <= 0) {
    state.raining = !state.raining && Math.random() < 0.4;
    if (state.raining) spawnRain();
    state.rainTimer = state.raining ? 14 + Math.random() * 8 : 30 + Math.random() * 25;
  }
  if (state.raining) {
    for (const d of state.rainDrops) {
      d.y += d.speed * dt;
      d.x -= d.speed * 0.25 * dt;
      if (d.y > VIEW_H + 20) {
        d.y = -20;
        d.x = Math.random() * (VIEW_W + 100);
      }
    }
  }

  for (const f of state.floaters) f.t += dt;
  state.floaters = state.floaters.filter((f) => f.t < 1.4);
  if (state.banner) state.banner.t -= dt;

  // Camera follows the player, clamped to the world.
  const targetX = player.x - VIEW_W / 2;
  const targetY = player.y - VIEW_H / 2;
  state.camera.x += (targetX - state.camera.x) * Math.min(1, dt * 5);
  state.camera.y += (targetY - state.camera.y) * Math.min(1, dt * 5);
  state.camera.x = Math.max(0, Math.min(2400 - VIEW_W, state.camera.x));
  state.camera.y = Math.max(0, Math.min(1800 - VIEW_H, state.camera.y));

  if (input.pressed('r') && !player.alive) state = newState();
  input.endFrame();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw(ctx, state, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
