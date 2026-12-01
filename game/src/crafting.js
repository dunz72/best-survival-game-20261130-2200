// Crafting and building: recipes, the structures they place, and what each
// structure does. Gathering leads to crafting, and crafting answers the night:
// campfires hold the gloomwolves at the edge of their light, shelters mend
// wounds, spike walls bite back.
export const RECIPES = {
  campfire: { key: '1', name: 'Campfire', cost: { wood: 5, stone: 3 }, desc: 'light + warmth' },
  shelter: { key: '2', name: 'Shelter', cost: { wood: 8, stone: 2 }, desc: 'rest to heal' },
  spikes: { key: '3', name: 'Spike wall', cost: { wood: 4, stone: 0 }, desc: 'hurts wolves' },
};

const LIGHT_RADIUS = 260;

export class Structures {
  constructor() {
    this.list = []; // { kind, x, y, hp }
  }

  canAfford(recipe, inventory) {
    return Object.entries(recipe.cost).every(([k, v]) => (inventory[k] ?? 0) >= v);
  }

  // Builds at an offset from the player so it never lands on top of them.
  // Returns the built structure, or null when unaffordable.
  build(kind, player) {
    const recipe = RECIPES[kind];
    if (!recipe || !this.canAfford(recipe, player.inventory)) return null;
    for (const [k, v] of Object.entries(recipe.cost)) player.inventory[k] -= v;
    const angle = player.facing === 1 ? 0 : Math.PI;
    const s = {
      kind,
      x: player.x + Math.cos(angle) * 64,
      y: player.y + Math.sin(angle) * 44 + 20,
      hp: kind === 'spikes' ? 40 : 100,
    };
    this.list.push(s);
    return s;
  }

  place(kind, x, y) {
    const s = { kind, x, y, hp: kind === 'spikes' ? 40 : 100 };
    this.list.push(s);
    return s;
  }

  nearCampfire(x, y, radius = LIGHT_RADIUS) {
    return this.list.some((s) => s.kind === 'campfire' && Math.hypot(s.x - x, s.y - y) < radius);
  }

  nearShelter(x, y, radius = 130) {
    return this.list.some((s) => s.kind === 'shelter' && Math.hypot(s.x - x, s.y - y) < radius);
  }

  inLight(x, y) {
    return this.nearCampfire(x, y, LIGHT_RADIUS);
  }

  update(dt) {
    // Spikes slowly wear down once damaged; campfires and shelters stand.
    for (const s of this.list) {
      if (s.kind === 'spikes' && s.hp < 40) s.hp = Math.min(40, s.hp + dt * 0.4);
    }
  }
}
