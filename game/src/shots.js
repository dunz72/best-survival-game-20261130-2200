// Deterministic screenshot scenes (?shot=...). Each preset stages the game with
// the game's own functions — the same world seed, the same build calls — and
// then freezes the clock so the composed moment holds while Chrome captures
// it. Nothing here draws a pixel the game itself could not show.
import { RECIPES } from './crafting.js';
import { mulberry32 } from './random.js';

function nearestTree(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const t of world.trees) {
    const d = Math.hypot(t.x - x, t.y - y);
    if (d < bestD) {
      bestD = d;
      best = t;
    }
  }
  return best;
}

export function applyShot(state) {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return false;
  const { clock, world, player, structures, wolves } = state;
  clock.paused = true;
  wolves.staged = true;
  state.staged = true;

  if (shot === 'cover') {
    // Dusk: the most complete frame. Campfire lit, shelter and spikes built,
    // inventory full of the day's gathering, wolves prowling the firelight.
    clock.setTime(84, 2);
    player.x = 1200;
    player.y = 900;
    player.grant({ wood: 12, stone: 8, berry: 5 });
    structures.place('campfire', player.x + 110, player.y + 46);
    structures.place('shelter', player.x - 190, player.y + 80);
    structures.place('spikes', player.x + 60, player.y + 170);
    structures.place('spikes', player.x + 210, player.y + 130);
    wolves.addAt(player.x - 260, player.y - 60);
    wolves.addAt(player.x + 280, player.y - 110);
    wolves.addAt(player.x + 60, player.y - 290);
    state.banner = { text: 'Dusk — Night is coming', sub: 'Stay by the fire. The gloomwolves hunt after dark.', t: 99 };
  } else if (shot === 'day') {
    // Bright morning: Wren chopping a pine, the day's work ahead.
    clock.setTime(40, 1);
    const tree = nearestTree(world, 1200, 900);
    player.x = tree.x + 62;
    player.y = tree.y + 24;
    player.facing = -1;
    player.gather = { node: tree, kind: 'tree', t: 0.4 };
    player.grant({ wood: 3, stone: 1, berry: 2 });
    state.banner = { text: 'Day 1 — Gather while the sun is up', sub: 'Wood, stone and berries. Night comes fast.', t: 99 };
  } else if (shot === 'night') {
    // Deep night: firelight, shelter, and wolves closing in.
    clock.setTime(106, 2);
    player.x = 1200;
    player.y = 900;
    player.grant({ wood: 6, stone: 4, berry: 2 });
    structures.place('campfire', player.x + 100, player.y + 40);
    structures.place('shelter', player.x - 180, player.y + 70);
    wolves.addAt(player.x - 180, player.y - 40);
    wolves.addAt(player.x + 200, player.y + 90);
    wolves.addAt(player.x - 60, player.y + 220);
    wolves.addAt(player.x + 240, player.y - 160);
    state.banner = { text: 'Night — The gloomwolves are here', sub: 'The fire holds them at the edge of the light.', t: 99 };
  } else if (shot === 'craft') {
    // Afternoon rain: a fresh shelter, a spike wall, the craft bar in use.
    clock.setTime(62, 1);
    player.x = 1200;
    player.y = 900;
    player.grant({ wood: 6, stone: 4, berry: 3 });
    structures.place('shelter', player.x - 150, player.y + 60);
    structures.place('spikes', player.x + 40, player.y + 150);
    structures.place('spikes', player.x + 160, player.y + 150);
    structures.place('campfire', player.x + 120, player.y - 60);
    state.raining = true;
    // Rain streaks (the main loop is frozen in staged mode, so seed them here).
    const rainRand = mulberry32(1234);
    state.rainDrops = [];
    for (let i = 0; i < 90; i++) {
      state.rainDrops.push({ x: rainRand() * 1280, y: rainRand() * 720, speed: 420 + rainRand() * 160 });
    }
    state.banner = { text: 'Build before dark', sub: 'Shelter heals. Spikes bite. Fire keeps the dark away.', t: 99 };
  }
  return true;
}

export const SHOT_NAMES = ['cover', 'day', 'night', 'craft'];
export { RECIPES };
