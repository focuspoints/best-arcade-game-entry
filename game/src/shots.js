// Staged frozen scenes for deterministic gameplay screenshots via ?shot=action|bloom|gameover.

import { BOSS_CONFIG, PICKUP_TYPES, PLAYER_CONFIG, SCORING } from './config.js';
import {
  addPopup,
  addRing,
  beginWave,
  createSeededRng,
  spawnParticles,
  spawnSpore,
  syncBossPetals,
} from './world.js';

export function getRequestedShot() {
  try {
    const params = new URLSearchParams(window.location.search);
    const shot = (params.get('shot') || '').trim().toLowerCase();
    if (shot === 'action' || shot === 'bloom' || shot === 'gameover') {
      return shot;
    }
  } catch {
    // No query string available
  }
  return null;
}

export function stageShotScene(world, shotName) {
  world.rng = createSeededRng(20261202);
  if (shotName === 'action') return stageActionScene(world);
  if (shotName === 'bloom') return stageBloomBossScene(world);
  if (shotName === 'gameover') return stageGameOverScene(world);
  return { pointer: { x: 860, y: 360, active: true } };
}

function stageActionScene(world) {
  world.mode = 'playing';
  world.time = 18.4;
  beginWave(world, 4, null);
  world.waveBannerTimer = 0;
  world.spawnCursor = 16;
  world.score = 48750;
  world.bestScore = 62400;
  world.multiplier = 6;
  world.peakMultiplier = 7;
  world.chainTimer = SCORING.chainWindow * 0.78;
  world.kills = 47;
  world.closeKills = 19;

  // Player gliding dynamically in lower-left midfield aiming up-right
  const aimX = 875;
  const aimY = 320;
  const p = world.player;
  p.x = 515;
  p.y = 485;
  p.angle = Math.atan2(aimY - p.y, aimX - p.x);
  p.lives = 2;
  p.rapidTimer = 4.6;
  p.shieldActive = false;
  p.recoil = 0.45;
  p.trail = [];
  for (let i = 0; i < 11; i++) {
    p.trail.push({
      x: p.x - i * 8.5,
      y: p.y + i * 3.8 + Math.sin(i * 0.4) * 3,
      angle: p.angle,
    });
  }

  // Twin rapid laser stream heading toward right-side spore pack
  for (let i = 0; i < 4; i++) {
    const dist = 34 + i * 74;
    for (const spread of [-0.065, 0.065]) {
      const a = p.angle + spread;
      world.bullets.push({
        x: p.x + Math.cos(a) * dist,
        y: p.y + Math.sin(a) * dist,
        vx: Math.cos(a) * PLAYER_CONFIG.bulletSpeed,
        vy: Math.sin(a) * PLAYER_CONFIG.bulletSpeed,
        angle: a,
        radius: PLAYER_CONFIG.bulletRadius,
        life: 0.9,
        damage: 1,
        rapid: true,
      });
    }
  }

  // Readable wave of diverse geometric spores
  const layout = [
    ['splitter', 835, 335, 2],
    ['dart', 725, 240, 1],
    ['dart', 960, 415, 1],
    ['drifter', 565, 295, 1],
    ['drifter', 310, 290, 1],
    ['drifter', 250, 565, 1],
    ['sentinel', 980, 235, 2],
    ['sentinel', 240, 230, 3],
    ['podling', 775, 485, 1],
    ['podling', 845, 535, 1],
    ['drifter', 1055, 555, 1],
    ['dart', 415, 650, 1],
  ];
  for (const [typeId, sx, sy, hp] of layout) {
    const sp = spawnSpore(world, typeId, sx, sy);
    sp.hp = hp;
    if (sx === 835) sp.hitFlash = 0.16;
  }

  // Incoming sentinel bolts for clear dodge tension
  world.enemyBullets.push(
    { x: 890, y: 295, vx: -220, vy: 110, radius: 6, life: 3, color: '#ff3864', sourceName: 'Sentinel Bolt' },
    { x: 350, y: 310, vx: 195, vy: 155, radius: 6, life: 3, color: '#ff3864', sourceName: 'Sentinel Bolt' }
  );

  // Edge spawn telegraphs showing next arrivals
  world.spawnTelegraphs.push(
    { typeId: 'dart', x: 1228, y: 310, color: '#ff962e', radius: 15, timer: 0.28, maxTimer: 0.65 },
    { typeId: 'drifter', x: 52, y: 420, color: '#ff4fd8', radius: 17, timer: 0.38, maxTimer: 0.65 }
  );

  // Glowing pickups on arena floor
  world.pickups.push(
    {
      type: 'bomb',
      label: PICKUP_TYPES.bomb.label,
      shortLabel: PICKUP_TYPES.bomb.shortLabel,
      color: PICKUP_TYPES.bomb.color,
      radius: PICKUP_TYPES.bomb.radius,
      x: 375,
      y: 410,
      life: 8.2,
      maxLife: 11.5,
      pulse: 0.8,
    },
    {
      type: 'shield',
      label: PICKUP_TYPES.shield.label,
      shortLabel: PICKUP_TYPES.shield.shortLabel,
      color: PICKUP_TYPES.shield.color,
      radius: PICKUP_TYPES.shield.radius,
      x: 705,
      y: 625,
      life: 9.4,
      maxLife: 11.5,
      pulse: 2.1,
    }
  );

  // Close-range kill explosion & popup right inside risk ring
  spawnParticles(world, 635, 430, '#ff4fd8', 26, 90, 280, 4.5);
  addRing(world, 635, 430, 12, 74, '#ffe047', 0.35, 3);
  world.rings[world.rings.length - 1].radius = 52;
  world.rings[world.rings.length - 1].life = 0.22;
  addPopup(world, 635, 392, 'CLOSE +1,440', '#ffe047', 1.25);

  spawnParticles(world, 835, 335, '#b65cff', 16, 80, 220, 3.8);
  advanceStagedParticles(world, 0.14);

  return { pointer: { x: aimX, y: aimY, active: true } };
}

function advanceStagedParticles(world, dt) {
  for (const pt of world.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.rotation += pt.rotSpeed * dt;
  }
}

function stageBloomBossScene(world) {
  world.mode = 'playing';
  world.time = 34.2;
  beginWave(world, 5, null);
  world.waveBannerTimer = 0;
  world.spawnCursor = 4;
  world.score = 94200;
  world.bestScore = 112000;
  world.multiplier = 8;
  world.peakMultiplier = 8;
  world.chainTimer = SCORING.chainWindow * 0.84;

  // Position Bloom Sovereign dramatically in upper center with 2 petals already shattered
  const boss = world.boss;
  boss.x = 640;
  boss.y = 345;
  boss.rotation = 0.42;
  boss.hp = Math.round(boss.maxHp * 0.56);
  boss.hitFlash = 0.12;
  boss.petals[1].alive = false;
  boss.petals[4].alive = false;
  boss.petals[2].hp = 3;
  boss.petals[2].hitFlash = 0.18;
  syncBossPetals(boss);

  // Player weaving below-left with active green Shield firing into boss
  const targetPetal = boss.petals[2];
  const aimX = targetPetal.x;
  const aimY = targetPetal.y;
  const p = world.player;
  p.x = 405;
  p.y = 585;
  p.angle = Math.atan2(aimY - p.y, aimX - p.x);
  p.lives = 3;
  p.shieldActive = true;
  p.rapidTimer = 3.2;
  p.recoil = 0.5;
  p.trail = [];
  for (let i = 0; i < 11; i++) {
    p.trail.push({
      x: p.x - i * 10,
      y: p.y + Math.sin(i * 0.45) * 6,
      angle: p.angle,
    });
  }

  // Player rapid volley slamming into the Bloom Sovereign
  for (let i = 0; i < 4; i++) {
    const dist = 36 + i * 68;
    for (const spread of [-0.06, 0.06]) {
      const a = p.angle + spread;
      world.bullets.push({
        x: p.x + Math.cos(a) * dist,
        y: p.y + Math.sin(a) * dist,
        vx: Math.cos(a) * PLAYER_CONFIG.bulletSpeed,
        vy: Math.sin(a) * PLAYER_CONFIG.bulletSpeed,
        angle: a,
        radius: PLAYER_CONFIG.bulletRadius,
        life: 0.9,
        damage: 1,
        rapid: true,
      });
    }
  }

  // Radial boss petal projectile ring expanding across the arena
  for (let i = 0; i < 12; i++) {
    const a = boss.rotation + (i / 12) * Math.PI * 2;
    const d = 152 + (i % 2) * 58;
    world.enemyBullets.push({
      x: boss.x + Math.cos(a) * d,
      y: boss.y + Math.sin(a) * d,
      vx: Math.cos(a) * BOSS_CONFIG.projectileSpeed,
      vy: Math.sin(a) * BOSS_CONFIG.projectileSpeed,
      radius: 7,
      life: 3.5,
      color: i % 2 === 0 ? BOSS_CONFIG.colorPetal : BOSS_CONFIG.colorCore,
      sourceName: 'Bloom Petal Volley',
    });
  }

  // Flank escort spores
  spawnSpore(world, 'dart', 1020, 480);
  spawnSpore(world, 'drifter', 215, 360);
  spawnSpore(world, 'drifter', 1065, 290);

  // Impact bursts & shockwave around boss
  addRing(world, boss.x, boss.y, 48, 175, BOSS_CONFIG.colorCore, 0.5, 4);
  world.rings[world.rings.length - 1].radius = 128;
  world.rings[world.rings.length - 1].life = 0.25;
  spawnParticles(world, targetPetal.x, targetPetal.y, BOSS_CONFIG.colorPetal, 24, 90, 260, 4.5);
  advanceStagedParticles(world, 0.14);
  addPopup(world, boss.x + 88, boss.y - 72, '+3,600', '#ffe047', 1.2);

  return { pointer: { x: aimX, y: aimY, active: true } };
}

function stageGameOverScene(world) {
  world.mode = 'gameover';
  world.time = 51.8;
  beginWave(world, 7, null);
  world.waveBannerTimer = 0;
  world.score = 142850;
  world.bestScore = 142850;
  world.multiplier = 1;
  world.peakMultiplier = 9;
  world.kills = 128;
  world.closeKills = 44;
  world.deathCause = 'Hit by Sentinel Bolt';

  const p = world.player;
  p.x = 640;
  p.y = 435;
  p.lives = 0;
  p.shieldActive = false;
  p.rapidTimer = 0;

  // Dramatic battle remnants visible behind the dimmed Game Over panel
  spawnSpore(world, 'sentinel', 235, 265);
  spawnSpore(world, 'splitter', 1045, 295);
  spawnSpore(world, 'dart', 270, 610);
  spawnSpore(world, 'drifter', 1020, 590);
  spawnSpore(world, 'drifter', 175, 440);
  spawnSpore(world, 'dart', 1110, 455);

  spawnParticles(world, p.x, p.y, '#38f6ff', 36, 70, 290, 5);
  spawnParticles(world, p.x, p.y, '#ff3d71', 26, 60, 240, 4.5);
  addRing(world, p.x, p.y, 18, 220, '#ff3d71', 0.6, 4.5);
  world.rings[world.rings.length - 1].radius = 155;
  world.rings[world.rings.length - 1].life = 0.28;

  return { pointer: { x: 640, y: 400, active: false } };
}
