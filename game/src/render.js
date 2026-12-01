// All drawing: terrain, pond, nodes, structures, the player, the wolves, night
// lighting, weather, floating texts and the HUD. Nothing here changes state;
// the main loop owns updates, this file only paints a frame.
import { mulberry32 } from './random.js';
import { WORLD_W, WORLD_H } from './world.js';
import { RECIPES } from './crafting.js';

const VIEW_W = 1280;
const VIEW_H = 720;

const lightCanvas = document.createElement('canvas');
lightCanvas.width = VIEW_W;
lightCanvas.height = VIEW_H;
const lightCtx = lightCanvas.getContext('2d');

const decorRand = mulberry32(99);
const patches = [];
for (let i = 0; i < 70; i++) {
  patches.push({
    x: decorRand() * WORLD_W,
    y: decorRand() * WORLD_H,
    rx: 60 + decorRand() * 160,
    ry: 40 + decorRand() * 90,
    shade: decorRand() > 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,220,0.04)',
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, label, icon) {
  ctx.fillStyle = 'rgba(8, 16, 10, 0.72)';
  roundRect(ctx, x - 6, y - 6, w + 12, h + 26, 8);
  ctx.fill();
  ctx.fillStyle = '#e8f0e0';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`${icon} ${label}`, x, y + 14);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, x + 122, y + 2, w - 122, h, 6);
  ctx.fill();
  ctx.fillStyle = fill;
  roundRect(ctx, x + 122, y + 2, Math.max(8, (w - 122) * Math.max(0, Math.min(1, frac))), h, 6);
  ctx.fill();
}

export function draw(ctx, state, now) {
  const { clock, world, player, structures, wolves, camera } = state;
  const light = clock.light;
  const t = now / 1000;

  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.translate(-camera.x, -camera.y);

  // ---- ground
  const ground = light > 0.7 ? '#5d8a4a' : light > 0.4 ? '#46683c' : '#2c4630';
  ctx.fillStyle = ground;
  ctx.fillRect(camera.x - 20, camera.y - 20, VIEW_W + 40, VIEW_H + 40);
  for (const p of patches) {
    if (p.x < camera.x - 200 || p.x > camera.x + VIEW_W + 200 || p.y < camera.y - 200 || p.y > camera.y + VIEW_H + 200) continue;
    ctx.fillStyle = p.shade;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // grass tufts and flowers
  for (const g of world.grassTufts) {
    if (g.x < camera.x - 20 || g.x > camera.x + VIEW_W + 20 || g.y < camera.y - 20 || g.y > camera.y + VIEW_H + 20) continue;
    ctx.strokeStyle = light > 0.6 ? '#4a7a38' : '#38592e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(g.x, g.y);
    ctx.lineTo(g.x + g.lean * 8, g.y - 9);
    ctx.moveTo(g.x + 4, g.y);
    ctx.lineTo(g.x + 4 + g.lean * 8, g.y - 7);
    ctx.stroke();
  }
  for (const f of world.flowers) {
    if (f.x < camera.x - 20 || f.x > camera.x + VIEW_W + 20 || f.y < camera.y - 20 || f.y > camera.y + VIEW_H + 20) continue;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- pond
  ctx.fillStyle = light > 0.6 ? '#4a90b8' : '#2a5468';
  ctx.beginPath();
  ctx.ellipse(world.pond.x, world.pond.y, world.pond.rx, world.pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(world.pond.x, world.pond.y - 8 + Math.sin(t * 0.8) * 4, world.pond.rx * 0.6, world.pond.ry * 0.35, 0, 0, Math.PI * 2);
  ctx.stroke();

  // ---- resource nodes (sorted with everything else by y for depth)
  const drawables = [];
  for (const n of world.trees) if (n.hits > 0) drawables.push({ y: n.y, draw: () => drawTree(ctx, n, t) });
  for (const n of world.rocks) if (n.hits > 0) drawables.push({ y: n.y, draw: () => drawRock(ctx, n) });
  for (const n of world.bushes) drawables.push({ y: n.y, draw: () => drawBush(ctx, n) });
  for (const s of structures.list) drawables.push({ y: s.y, draw: () => drawStructure(ctx, s, t, light) });
  for (const w of wolves.list) drawables.push({ y: w.y, draw: () => drawWolf(ctx, w, t) });
  drawables.push({ y: player.y, draw: () => drawPlayer(ctx, player, t) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  // gather progress ring
  if (player.gather) {
    const g = player.gather;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(player.x, player.y - 34, 16, -Math.PI / 2, -Math.PI / 2 + (g.t / 0.55) * Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(g.kind === 'tree' ? 'Chopping…' : g.kind === 'rock' ? 'Mining…' : 'Picking…', player.x, player.y - 56);
  }

  // ---- floating texts
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.4);
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y - f.t * 34);
  }
  ctx.globalAlpha = 1;

  // ---- rain
  if (state.raining) {
    ctx.strokeStyle = 'rgba(180, 200, 230, 0.4)';
    ctx.lineWidth = 1.5;
    for (const d of state.rainDrops) {
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - 4, d.y + 13);
      ctx.stroke();
    }
  }

  // ---- fireflies at night
  if (clock.isNight || clock.phase === 'dusk') {
    for (let i = 0; i < 26; i++) {
      const fx = camera.x + ((i * 173 + Math.sin(t * 0.4 + i) * 40) % VIEW_W + VIEW_W) % VIEW_W;
      const fy = camera.y + ((i * 97 + Math.cos(t * 0.3 + i * 2) * 30) % VIEW_H + VIEW_H) % VIEW_H;
      const glow = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.5 + i));
      ctx.fillStyle = `rgba(190, 255, 140, ${glow * 0.9})`;
      ctx.beginPath();
      ctx.arc(fx, fy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();

  // ---- night darkness with light holes (player + campfires)
  const darkness = (1 - light) * 0.85;
  if (darkness > 0.02) {
    lightCtx.clearRect(0, 0, VIEW_W, VIEW_H);
    lightCtx.fillStyle = `rgba(6, 10, 34, ${darkness})`;
    lightCtx.fillRect(0, 0, VIEW_W, VIEW_H);
    lightCtx.globalCompositeOperation = 'destination-out';
    const punch = (wx, wy, radius) => {
      const sx = wx - camera.x;
      const sy = wy - camera.y;
      const g = lightCtx.createRadialGradient(sx, sy, 10, sx, sy, radius);
      g.addColorStop(0, 'rgba(0,0,0,0.95)');
      g.addColorStop(0.6, 'rgba(0,0,0,0.55)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lightCtx.fillStyle = g;
      lightCtx.beginPath();
      lightCtx.arc(sx, sy, radius, 0, Math.PI * 2);
      lightCtx.fill();
    };
    punch(player.x, player.y, 150);
    for (const s of structures.list) {
      if (s.kind === 'campfire') punch(s.x, s.y - 10, 250 + Math.sin(t * 7) * 12);
    }
    lightCtx.globalCompositeOperation = 'source-over';
    ctx.drawImage(lightCanvas, 0, 0);
  }

  // ---- HUD
  drawHud(ctx, state, now);
}

function drawTree(ctx, n, t) {
  const sway = Math.sin(t * 0.9 + n.sway) * 2;
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(n.x - 5, n.y - 8, 10, 22);
  const s = n.size;
  const greens = ['#2e6b34', '#35793d', '#2a5f30'];
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = greens[i];
    const w = (44 - i * 11) * s;
    const y = n.y - 18 - i * 22 * s;
    ctx.beginPath();
    ctx.moveTo(n.x + sway * (i + 1) * 0.4 - w / 2, y + 18 * s);
    ctx.lineTo(n.x + sway * (i + 1) * 0.4, y - 14 * s);
    ctx.lineTo(n.x + sway * (i + 1) * 0.4 + w / 2, y + 18 * s);
    ctx.closePath();
    ctx.fill();
  }
  if (n.hits < 3) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${n.hits}/3`, n.x, n.y - 92 * s);
  }
}

function drawRock(ctx, n) {
  ctx.fillStyle = '#8a8f96';
  ctx.beginPath();
  ctx.moveTo(n.x - 26 * n.size, n.y + 8);
  ctx.lineTo(n.x - 14 * n.size, n.y - 18 * n.size);
  ctx.lineTo(n.x + 12 * n.size, n.y - 20 * n.size);
  ctx.lineTo(n.x + 26 * n.size, n.y + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a8adb5';
  ctx.beginPath();
  ctx.moveTo(n.x - 14 * n.size, n.y - 18 * n.size);
  ctx.lineTo(n.x + 2 * n.size, n.y - 24 * n.size);
  ctx.lineTo(n.x + 12 * n.size, n.y - 20 * n.size);
  ctx.closePath();
  ctx.fill();
  if (n.hits < 3) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${n.hits}/3`, n.x, n.y - 34 * n.size);
  }
}

function drawBush(ctx, n) {
  ctx.fillStyle = '#3f7a33';
  ctx.beginPath();
  ctx.arc(n.x - 12 * n.size, n.y - 4, 13 * n.size, 0, Math.PI * 2);
  ctx.arc(n.x + 12 * n.size, n.y - 4, 13 * n.size, 0, Math.PI * 2);
  ctx.arc(n.x, n.y - 14 * n.size, 15 * n.size, 0, Math.PI * 2);
  ctx.fill();
  if (n.hits > 0) {
    ctx.fillStyle = '#e84a5f';
    for (const [ox, oy] of [[-8, -12], [6, -16], [12, -6], [-2, -4]]) {
      ctx.beginPath();
      ctx.arc(n.x + ox * n.size, n.y + oy * n.size, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('regrowing…', n.x, n.y - 28);
  }
}

function drawStructure(ctx, s, t, light) {
  if (s.kind === 'campfire') {
    ctx.fillStyle = '#7d7d7d';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(s.x + Math.cos(a) * 20, s.y + Math.sin(a) * 12, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#6b4a2f';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(s.x - 12, s.y + 4);
    ctx.lineTo(s.x + 12, s.y - 4);
    ctx.moveTo(s.x + 12, s.y + 4);
    ctx.lineTo(s.x - 12, s.y - 4);
    ctx.stroke();
    const flick = Math.sin(t * 9) * 3 + Math.sin(t * 23) * 2;
    ctx.fillStyle = '#ff7b24';
    ctx.beginPath();
    ctx.moveTo(s.x - 10, s.y);
    ctx.quadraticCurveTo(s.x - 12, s.y - 22 - flick, s.x, s.y - 30 - flick);
    ctx.quadraticCurveTo(s.x + 12, s.y - 22 - flick, s.x + 10, s.y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(s.x - 6, s.y);
    ctx.quadraticCurveTo(s.x - 7, s.y - 12 - flick * 0.6, s.x, s.y - 18 - flick * 0.6);
    ctx.quadraticCurveTo(s.x + 7, s.y - 12 - flick * 0.6, s.x + 6, s.y);
    ctx.closePath();
    ctx.fill();
  } else if (s.kind === 'shelter') {
    ctx.fillStyle = '#8a6b45';
    ctx.beginPath();
    ctx.moveTo(s.x - 46, s.y + 14);
    ctx.lineTo(s.x, s.y - 34);
    ctx.lineTo(s.x + 46, s.y + 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#6b4a2f';
    ctx.beginPath();
    ctx.moveTo(s.x - 46, s.y + 14);
    ctx.lineTo(s.x, s.y - 34);
    ctx.lineTo(s.x - 8, s.y + 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c9a06b';
    ctx.fillRect(s.x - 30, s.y + 8, 60, 8);
    ctx.fillStyle = '#5b7a4a';
    ctx.fillRect(s.x - 24, s.y + 2, 48, 7);
  } else if (s.kind === 'spikes') {
    ctx.fillStyle = '#7a5a34';
    ctx.fillRect(s.x - 42, s.y + 6, 84, 8);
    ctx.fillStyle = '#d8c49a';
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(s.x + i * 12 - 6, s.y + 6);
      ctx.lineTo(s.x + i * 12, s.y - 22);
      ctx.lineTo(s.x + i * 12 + 6, s.y + 6);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawPlayer(ctx, p, t) {
  const bob = p.moving ? Math.sin(p.walkCycle) * 3 : Math.sin(t * 2) * 1;
  const x = p.x;
  const y = p.y + bob * 0.4;
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x, p.y + 16, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // cloak body
  ctx.fillStyle = '#3f6b4f';
  ctx.beginPath();
  ctx.moveTo(x - 13, y + 16);
  ctx.quadraticCurveTo(x - 15, y - 6, x, y - 12);
  ctx.quadraticCurveTo(x + 15, y - 6, x + 13, y + 16);
  ctx.closePath();
  ctx.fill();
  // belt
  ctx.fillStyle = '#8a6b45';
  ctx.fillRect(x - 12, y + 4, 24, 4);
  // head + hood
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(x, y - 18, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2e5238';
  ctx.beginPath();
  ctx.arc(x, y - 20, 11, Math.PI, 0);
  ctx.quadraticCurveTo(x + 11, y - 8, x, y - 10);
  ctx.quadraticCurveTo(x - 11, y - 8, x - 11, y - 20);
  ctx.fill();
  // eyes
  ctx.fillStyle = '#1a1a1a';
  const look = p.facing * 2;
  ctx.beginPath();
  ctx.arc(x - 4 + look, y - 18, 1.8, 0, Math.PI * 2);
  ctx.arc(x + 4 + look, y - 18, 1.8, 0, Math.PI * 2);
  ctx.fill();
  // hatchet in hand + swing arc
  const hx = x + p.facing * 16;
  const hy = y - 2;
  ctx.strokeStyle = '#6b4a2f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(hx + p.facing * 6, hy - 14);
  ctx.stroke();
  ctx.fillStyle = '#c8ccd2';
  ctx.beginPath();
  ctx.arc(hx + p.facing * 7, hy - 15, 6, 0, Math.PI * 2);
  ctx.fill();
  const ang = p.swingAngle;
  if (ang !== null) {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y - 6, 40, p.facing === 1 ? ang - 0.9 : Math.PI - ang - 0.9 + 1.8, p.facing === 1 ? ang : Math.PI - ang);
    ctx.stroke();
  }
  if (p.hurtFlash > 0) {
    ctx.fillStyle = `rgba(255,40,40,${p.hurtFlash * 0.9})`;
    ctx.beginPath();
    ctx.arc(x, y - 6, 26, 0, Math.PI * 2);
    ctx.fill();
  }
  if (p.healGlow > 0) {
    ctx.fillStyle = `rgba(120,255,140,${p.healGlow * 0.5})`;
    ctx.beginPath();
    ctx.arc(x, y - 6, 26, 0, Math.PI * 2);
    ctx.fill();
  }
  // name tag
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Wren', x, y - 40);
}

function drawWolf(ctx, w, t) {
  const bob = Math.sin(w.bob) * 2;
  const x = w.x;
  const y = w.y + bob * 0.4;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, w.y + 12, 20, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // body
  ctx.fillStyle = '#3a3f4a';
  ctx.beginPath();
  ctx.ellipse(x, y, 24, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  // head (faces left, toward the player side)
  ctx.fillStyle = '#454b58';
  ctx.beginPath();
  ctx.arc(x - 24, y - 6, 11, 0, Math.PI * 2);
  ctx.fill();
  // ears
  ctx.fillStyle = '#333842';
  ctx.beginPath();
  ctx.moveTo(x - 30, y - 14);
  ctx.lineTo(x - 26, y - 24);
  ctx.lineTo(x - 20, y - 14);
  ctx.closePath();
  ctx.fill();
  // snout
  ctx.fillStyle = '#2c313c';
  ctx.beginPath();
  ctx.moveTo(x - 32, y - 8);
  ctx.lineTo(x - 42, y - 2);
  ctx.lineTo(x - 32, y + 2);
  ctx.closePath();
  ctx.fill();
  // glowing eyes — the threat reads at a glance
  ctx.fillStyle = '#ffb02e';
  ctx.beginPath();
  ctx.arc(x - 26, y - 9, 2.6, 0, Math.PI * 2);
  ctx.arc(x - 19, y - 9, 2.6, 0, Math.PI * 2);
  ctx.fill();
  // tail
  ctx.strokeStyle = '#3a3f4a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x + 22, y - 4);
  ctx.quadraticCurveTo(x + 34, y - 12 + bob, x + 30, y - 2);
  ctx.stroke();
  // legs
  ctx.strokeStyle = '#333842';
  ctx.lineWidth = 4;
  for (const lx of [-14, -4, 6, 16]) {
    const step = Math.sin(w.bob * 1.4 + lx) * 3;
    ctx.beginPath();
    ctx.moveTo(x + lx, y + 8);
    ctx.lineTo(x + lx + step, y + 16);
    ctx.stroke();
  }
  // health pips when hurt
  if (w.hp < 30) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x - 18, y - 34, 36, 5);
    ctx.fillStyle = '#e84a5f';
    ctx.fillRect(x - 18, y - 34, 36 * (w.hp / 30), 5);
  }
}

function drawHud(ctx, state, now) {
  const { clock, player, structures } = state;
  const t = now / 1000;

  // ---- top-left: health + hunger
  bar(ctx, 24, 26, 280, 12, player.health / 100, '#e84a5f', `Health ${Math.round(player.health)}`, '❤');
  bar(ctx, 24, 62, 280, 12, player.hunger / 100, '#f2a03d', `Hunger ${Math.round(player.hunger)}`, '🍗');

  // ---- top-center: day + phase dial
  ctx.fillStyle = 'rgba(8, 16, 10, 0.72)';
  roundRect(ctx, 500, 16, 280, 44, 10);
  ctx.fill();
  const dialX = 548;
  const dialY = 38;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(dialX, dialY, 13, 0, Math.PI * 2);
  ctx.stroke();
  const sunAngle = -Math.PI / 2 + (clock.time / 120) * Math.PI * 2;
  const sx = dialX + Math.cos(sunAngle) * 13;
  const sy = dialY + Math.sin(sunAngle) * 13;
  ctx.fillStyle = clock.isNight ? '#cfd8ff' : '#ffd23e';
  ctx.beginPath();
  ctx.arc(sx, sy, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8f0e0';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const phaseText = `Day ${clock.day} · ${clock.phaseLabel}`;
  ctx.fillText(phaseText, 574, 44);

  // ---- top-right: inventory chips
  const inv = [
    { icon: '🪵', label: 'Wood', n: player.inventory.wood },
    { icon: '🪨', label: 'Stone', n: player.inventory.stone },
    { icon: '🫐', label: 'Berries', n: player.inventory.berry },
  ];
  let ix = 1280 - 24;
  ctx.textAlign = 'right';
  for (const item of inv) {
    const w = 118;
    ix -= w;
    ctx.fillStyle = 'rgba(8, 16, 10, 0.72)';
    roundRect(ctx, ix, 16, w - 8, 40, 10);
    ctx.fill();
    ctx.fillStyle = '#e8f0e0';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(`${item.icon} ${item.label} ${item.n}`, ix + w - 20, 43);
    ix -= 8;
  }
  ctx.textAlign = 'left';

  // ---- bottom: craft bar
  const cards = Object.entries(RECIPES).map(([kind, r]) => ({ kind, ...r }));
  const cardW = 250;
  const totalW = cards.length * cardW + (cards.length - 1) * 12;
  let cx = (VIEW_W - totalW) / 2;
  const cy = VIEW_H - 66;
  for (const c of cards) {
    const afford = structures.canAfford(c, player.inventory);
    ctx.fillStyle = afford ? 'rgba(20, 40, 24, 0.85)' : 'rgba(20, 20, 20, 0.7)';
    roundRect(ctx, cx, cy, cardW, 54, 10);
    ctx.fill();
    ctx.strokeStyle = afford ? '#7ec850' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    roundRect(ctx, cx, cy, cardW, 54, 10);
    ctx.stroke();
    ctx.fillStyle = afford ? '#fff' : '#bbb';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(`[${c.key}] ${c.name}`, cx + 12, cy + 21);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = afford ? '#cfe8b8' : '#999';
    const cost = Object.entries(c.cost)
      .filter(([, v]) => v > 0)
      .map(([k, v]) => `${v} ${k}`)
      .join(' + ');
    ctx.fillText(cost === '' ? 'free' : `${cost} · ${c.desc}`, cx + 12, cy + 42);
    cx += cardW + 12;
  }

  // ---- banner message
  if (state.banner && state.banner.t > 0) {
    const a = Math.min(1, state.banner.t);
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(8, 16, 10, 0.78)';
    const bw = 560;
    roundRect(ctx, (VIEW_W - bw) / 2, 84, bw, 62, 12);
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.banner.text, VIEW_W / 2, 110);
    ctx.fillStyle = '#e8f0e0';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(state.banner.sub, VIEW_W / 2, 134);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  // ---- nights survived
  ctx.fillStyle = 'rgba(8, 16, 10, 0.72)';
  roundRect(ctx, 24, 100, 210, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#e8f0e0';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`🌙 Nights survived: ${player.nightsSurvived}`, 34, 120);

  // ---- game over
  if (!player.alive) {
    ctx.fillStyle = 'rgba(5, 8, 16, 0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('The Long Night claims Wren', VIEW_W / 2, 320);
    ctx.fillStyle = '#e8f0e0';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(`Survived ${player.nightsSurvived} night${player.nightsSurvived === 1 ? '' : 's'} · Day ${clock.day}`, VIEW_W / 2, 360);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Press R to try again', VIEW_W / 2, 400);
    ctx.textAlign = 'left';
  }

  // ---- low health warning
  if (player.alive && player.health < 30) {
    const pulse = 0.12 + 0.1 * Math.abs(Math.sin(t * 4));
    ctx.fillStyle = `rgba(232, 74, 95, ${pulse})`;
    ctx.fillRect(0, 0, VIEW_W, 6);
    ctx.fillRect(0, VIEW_H - 6, VIEW_W, 6);
  }
}
