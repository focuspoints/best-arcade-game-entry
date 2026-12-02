// Simulation state, wave director, geometric spores, Bloom boss, and scoring rules.

import {
  ARENA,
  BOSS_CONFIG,
  PICKUP_TYPES,
  PLAYER_CONFIG,
  SCORING,
  SPORE_TYPES,
  TIMING,
  createWavePlan,
} from './config.js';

export function createSeededRng(seed = 1337) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createWorldState(bestScore = 0, seed = Date.now() & 0xffffffff) {
  const rng = createSeededRng(seed || 20261202);
  return {
    mode: 'title', // 'title' | 'playing' | 'wave_clear' | 'gameover'
    time: 0,
    rng,
    score: 0,
    bestScore,
    multiplier: 1,
    peakMultiplier: 1,
    chainTimer: 0,
    kills: 0,
    closeKills: 0,
    wave: 1,
    wavePlan: null,
    waveBannerTimer: 0,
    waveClearTimer: 0,
    waveBonusAwarded: 0,
    spawnTimer: 0,
    spawnCursor: 0,
    spawnTelegraphs: [],
    hitstop: 0,
    shakeTime: 0,
    shakePower: 0,
    flashAlpha: 0,
    flashColor: '#ffffff',
    deathCause: '',
    deathMarker: null,
    player: createPlayer(),
    bullets: [],
    enemyBullets: [],
    spores: [],
    boss: null,
    pickups: [],
    particles: [],
    rings: [],
    popups: [],
  };
}

export function createPlayer() {
  return {
    x: ARENA.width * 0.5,
    y: ARENA.height * 0.55,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    radius: PLAYER_CONFIG.radius,
    lives: PLAYER_CONFIG.startingLives,
    invulnTimer: 0,
    fireCooldown: 0,
    rapidTimer: 0,
    shieldActive: false,
    recoil: 0,
    trail: [],
  };
}

export function startNewRun(world, audio = null) {
  world.mode = 'playing';
  world.score = 0;
  world.multiplier = 1;
  world.peakMultiplier = 1;
  world.chainTimer = 0;
  world.kills = 0;
  world.closeKills = 0;
  world.wave = 1;
  world.hitstop = 0;
  world.shakeTime = 0;
  world.shakePower = 0;
  world.flashAlpha = 0;
  world.deathCause = '';
  world.deathMarker = null;
  world.player = createPlayer();
  world.bullets = [];
  world.enemyBullets = [];
  world.spores = [];
  world.boss = null;
  world.pickups = [];
  world.particles = [];
  world.rings = [];
  world.popups = [];
  world.spawnTelegraphs = [];
  beginWave(world, 1, audio);
}

export function beginWave(world, waveNumber, audio = null) {
  const plan = createWavePlan(waveNumber);
  world.wave = waveNumber;
  world.wavePlan = plan;
  world.waveBannerTimer = TIMING.waveBannerDuration;
  world.waveClearTimer = 0;
  world.spawnCursor = 0;
  world.spawnTimer = 0.55;
  world.spawnTelegraphs = [];
  world.enemyBullets = [];
  if (plan.isBoss) {
    world.boss = createBloomBoss(plan.bossTier);
    addRing(world, world.boss.x, world.boss.y, 18, 220, BOSS_CONFIG.colorCore, 0.7, 5);
  } else {
    world.boss = null;
  }
  if (audio) {
    audio.playWaveStart(plan.isBoss);
  }
}

export function createBloomBoss(tier = 1) {
  const petalCount = Math.min(8, BOSS_CONFIG.basePetals + (tier - 1));
  const petalHp = BOSS_CONFIG.basePetalHp + (tier - 1) * 3;
  const petals = [];
  for (let i = 0; i < petalCount; i++) {
    petals.push({
      index: i,
      angleOffset: (i / petalCount) * Math.PI * 2,
      hp: petalHp,
      maxHp: petalHp,
      alive: true,
      hitFlash: 0,
      radius: BOSS_CONFIG.petalRadius,
      x: 0,
      y: 0,
    });
  }
  const coreMaxHp = BOSS_CONFIG.baseCoreHp + (tier - 1) * 16;
  return {
    name: tier === 1 ? 'BLOOM SOVEREIGN' : `BLOOM SOVEREIGN MK.${tier}`,
    tier,
    x: ARENA.width * 0.5,
    y: 190,
    targetX: ARENA.width * 0.5,
    targetY: 230,
    vx: 0,
    vy: 0,
    rotation: 0,
    orbitPulse: 0,
    coreRadius: BOSS_CONFIG.coreRadius,
    hp: coreMaxHp,
    maxHp: coreMaxHp,
    hitFlash: 0,
    volleyTimer: 1.4,
    phase: 1,
    petals,
  };
}

export function addRing(world, x, y, startRadius, endRadius, color, duration = 0.45, lineWidth = 3) {
  world.rings.push({
    x,
    y,
    startRadius,
    endRadius,
    radius: startRadius,
    color,
    life: duration,
    maxLife: duration,
    lineWidth,
  });
}

export function spawnParticles(world, x, y, color, count = 14, speedMin = 65, speedMax = 290, size = 4) {
  for (let i = 0; i < count; i++) {
    const angle = world.rng() * Math.PI * 2;
    const speed = speedMin + world.rng() * (speedMax - speedMin);
    const life = 0.25 + world.rng() * 0.42;
    world.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: size * (0.65 + world.rng() * 0.85),
      color,
      life,
      maxLife: life,
      rotation: world.rng() * Math.PI * 2,
      rotSpeed: (world.rng() - 0.5) * 10,
      shape: i % 3 === 0 ? 'diamond' : 'spark',
    });
  }
}

export function addPopup(world, x, y, text, color = '#ffe047', scale = 1) {
  world.popups.push({
    x,
    y,
    vy: -56,
    text,
    color,
    scale,
    life: 0.95,
    maxLife: 0.95,
  });
}

export function triggerShake(world, power = 8, duration = 0.16) {
  world.shakePower = Math.max(world.shakePower, power);
  world.shakeTime = Math.max(world.shakeTime, duration);
}

export function triggerFlash(world, color = '#ffffff', alpha = 0.25) {
  world.flashColor = color;
  world.flashAlpha = Math.max(world.flashAlpha, alpha);
}

export function updatePlayer(world, input, audio, dt) {
  const player = world.player;
  const move = input.getMoveVector();

  const targetVx = move.x * PLAYER_CONFIG.speed;
  const targetVy = move.y * PLAYER_CONFIG.speed;
  const blend = Math.min(1, (move.x !== 0 || move.y !== 0 ? PLAYER_CONFIG.accel : PLAYER_CONFIG.friction) * dt);
  player.vx += (targetVx - player.vx) * blend;
  player.vy += (targetVy - player.vy) * blend;

  player.x += player.vx * dt;
  player.y += player.vy * dt;

  const minX = ARENA.margin + player.radius;
  const maxX = ARENA.width - ARENA.margin - player.radius;
  const minY = ARENA.margin + 44 + player.radius;
  const maxY = ARENA.height - ARENA.margin - player.radius;
  player.x = Math.max(minX, Math.min(maxX, player.x));
  player.y = Math.max(minY, Math.min(maxY, player.y));

  if (input.pointer.active) {
    player.angle = Math.atan2(input.pointer.y - player.y, input.pointer.x - player.x);
  } else if (Math.hypot(player.vx, player.vy) > 25) {
    player.angle = Math.atan2(player.vy, player.vx);
  }

  if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
  if (player.rapidTimer > 0) player.rapidTimer = Math.max(0, player.rapidTimer - dt);
  if (player.fireCooldown > 0) player.fireCooldown = Math.max(0, player.fireCooldown - dt);
  if (player.recoil > 0) player.recoil = Math.max(0, player.recoil - dt * 16);

  player.trail.unshift({ x: player.x, y: player.y, angle: player.angle });
  if (player.trail.length > 12) player.trail.pop();

  if (input.isFiring() && player.fireCooldown <= 0) {
    firePlayerWeapon(world, audio);
  }
}

export function firePlayerWeapon(world, audio) {
  const player = world.player;
  const isRapid = player.rapidTimer > 0;
  player.fireCooldown = isRapid ? PLAYER_CONFIG.rapidCooldown : PLAYER_CONFIG.fireCooldown;
  player.recoil = 1;

  const spreadAngles = isRapid ? [-0.07, 0.07] : [0];
  for (const offset of spreadAngles) {
    const angle = player.angle + offset;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    world.bullets.push({
      x: player.x + cos * PLAYER_CONFIG.muzzleOffset,
      y: player.y + sin * PLAYER_CONFIG.muzzleOffset,
      vx: cos * PLAYER_CONFIG.bulletSpeed,
      vy: sin * PLAYER_CONFIG.bulletSpeed,
      angle,
      radius: PLAYER_CONFIG.bulletRadius,
      life: PLAYER_CONFIG.bulletLife,
      damage: 1,
      rapid: isRapid,
    });
  }

  spawnParticles(
    world,
    player.x + Math.cos(player.angle) * PLAYER_CONFIG.muzzleOffset,
    player.y + Math.sin(player.angle) * PLAYER_CONFIG.muzzleOffset,
    isRapid ? '#ffe95c' : '#6bffef',
    4,
    50,
    140,
    2.5
  );

  if (audio) audio.playShoot(isRapid);
}

export function updateBullets(world, dt) {
  const minX = ARENA.margin - 20;
  const maxX = ARENA.width - ARENA.margin + 20;
  const minY = ARENA.margin - 20;
  const maxY = ARENA.height - ARENA.margin + 20;

  for (let i = world.bullets.length - 1; i >= 0; i--) {
    const b = world.bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.x < minX || b.x > maxX || b.y < minY || b.y > maxY) {
      world.bullets.splice(i, 1);
    }
  }

  for (let i = world.enemyBullets.length - 1; i >= 0; i--) {
    const eb = world.enemyBullets[i];
    eb.x += eb.vx * dt;
    eb.y += eb.vy * dt;
    eb.life -= dt;
    if (eb.life <= 0 || eb.x < minX - 20 || eb.x > maxX + 20 || eb.y < minY - 20 || eb.y > maxY + 20) {
      world.enemyBullets.splice(i, 1);
    }
  }
}

export function updateEffects(world, dt) {
  if (world.shakeTime > 0) {
    world.shakeTime = Math.max(0, world.shakeTime - dt);
    if (world.shakeTime === 0) world.shakePower = 0;
  }
  if (world.flashAlpha > 0) {
    world.flashAlpha = Math.max(0, world.flashAlpha - dt * 1.4);
  }

  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.pow(0.08, dt);
    p.vy *= Math.pow(0.08, dt);
    p.rotation += p.rotSpeed * dt;
    p.life -= dt;
    if (p.life <= 0) world.particles.splice(i, 1);
  }

  for (let i = world.rings.length - 1; i >= 0; i--) {
    const r = world.rings[i];
    r.life -= dt;
    const progress = 1 - Math.max(0, r.life / r.maxLife);
    r.radius = r.startRadius + (r.endRadius - r.startRadius) * (1 - Math.pow(1 - progress, 2));
    if (r.life <= 0) world.rings.splice(i, 1);
  }

  for (let i = world.popups.length - 1; i >= 0; i--) {
    const pop = world.popups[i];
    pop.y += pop.vy * dt;
    pop.vy *= Math.pow(0.25, dt);
    pop.life -= dt;
    if (pop.life <= 0) world.popups.splice(i, 1);
  }
}

export function computeEdgeSpawn(world, patternIndex, slotIndex) {
  const m = ARENA.margin + 8;
  const topY = ARENA.margin + 48;
  const w = ARENA.width - m * 2;
  const h = ARENA.height - topY - m;
  let edge = Math.floor(world.rng() * 4);

  if (patternIndex === 1) {
    // Pincer surge: alternating left/right edges
    edge = slotIndex % 2 === 0 ? 3 : 1;
  } else if (patternIndex === 2) {
    // Prism swarm: rotating corners & edges in sequence
    edge = slotIndex % 4;
  } else if (patternIndex === 3) {
    // Crossfire ring: paired opposing edges
    edge = (Math.floor(slotIndex / 2) % 2 === 0) ? (slotIndex % 2) * 2 : (slotIndex % 2) * 2 + 1;
  }

  const t = 0.1 + world.rng() * 0.8;
  if (edge === 0) return { x: m + w * t, y: topY };
  if (edge === 1) return { x: ARENA.width - m, y: topY + h * t };
  if (edge === 2) return { x: m + w * t, y: ARENA.height - m };
  return { x: m, y: topY + h * t };
}

export function spawnSpore(world, typeId, x, y, velocityOverride = null) {
  const def = SPORE_TYPES[typeId] || SPORE_TYPES.drifter;
  const speedScale = 1 + Math.min(0.45, (world.wave - 1) * 0.045);
  const angleToPlayer = Math.atan2(world.player.y - y, world.player.x - x);
  const spore = {
    type: def.id,
    name: def.name,
    sides: def.sides,
    x,
    y,
    vx: velocityOverride ? velocityOverride.vx : Math.cos(angleToPlayer) * def.speed * speedScale,
    vy: velocityOverride ? velocityOverride.vy : Math.sin(angleToPlayer) * def.speed * speedScale,
    speed: def.speed * speedScale,
    radius: def.radius,
    hp: def.hp,
    maxHp: def.hp,
    score: def.score,
    color: def.color,
    core: def.core,
    angle: angleToPlayer,
    rotSpeed: def.rotSpeed,
    hitFlash: 0,
    fireTimer: def.fireRate ? 1.1 + world.rng() * 1.1 : 0,
    dashPhase: world.rng() * Math.PI * 2,
  };
  world.spores.push(spore);
  return spore;
}

export function updateWaveDirector(world, dt) {
  const plan = world.wavePlan;
  if (!plan) return;

  if (world.spawnCursor < plan.queue.length) {
    world.spawnTimer -= dt;
    if (world.spawnTimer <= 0) {
      const batchSize = !plan.isBoss && world.wave >= 3 && world.spawnCursor + 1 < plan.queue.length && world.spawnCursor % 3 === 0 ? 2 : 1;
      for (let b = 0; b < batchSize && world.spawnCursor < plan.queue.length; b++) {
        const typeId = plan.queue[world.spawnCursor];
        const pos = computeEdgeSpawn(world, plan.patternIndex ?? 0, world.spawnCursor);
        const def = SPORE_TYPES[typeId] || SPORE_TYPES.drifter;
        world.spawnTelegraphs.push({
          typeId,
          x: pos.x,
          y: pos.y,
          color: def.color,
          radius: def.radius,
          timer: 0.65,
          maxTimer: 0.65,
        });
        world.spawnCursor += 1;
      }
      world.spawnTimer = plan.spawnDelay;
    }
  }

  for (let i = world.spawnTelegraphs.length - 1; i >= 0; i--) {
    const tel = world.spawnTelegraphs[i];
    tel.timer -= dt;
    if (tel.timer <= 0) {
      spawnSpore(world, tel.typeId, tel.x, tel.y);
      addRing(world, tel.x, tel.y, 6, tel.radius * 2.1, tel.color, 0.3, 2);
      world.spawnTelegraphs.splice(i, 1);
    }
  }
}

export function updateSpores(world, dt) {
  const player = world.player;
  const minX = ARENA.margin + 12;
  const maxX = ARENA.width - ARENA.margin - 12;
  const minY = ARENA.margin + 50;
  const maxY = ARENA.height - ARENA.margin - 12;

  for (let i = 0; i < world.spores.length; i++) {
    const s = world.spores[i];
    if (s.hitFlash > 0) s.hitFlash = Math.max(0, s.hitFlash - dt * 6);

    const dx = player.x - s.x;
    const dy = player.y - s.y;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = dx / dist;
    const ny = dy / dist;

    if (s.type === 'dart') {
      const targetVx = nx * s.speed;
      const targetVy = ny * s.speed;
      s.vx += (targetVx - s.vx) * Math.min(1, dt * 2.6);
      s.vy += (targetVy - s.vy) * Math.min(1, dt * 2.6);
      s.angle = Math.atan2(s.vy, s.vx);
    } else if (s.type === 'sentinel') {
      const desiredDist = 270;
      const radial = dist > desiredDist ? 1 : dist < desiredDist - 60 ? -0.75 : 0;
      const strafe = 0.65;
      const targetVx = (nx * radial - ny * strafe) * s.speed;
      const targetVy = (ny * radial + nx * strafe) * s.speed;
      s.vx += (targetVx - s.vx) * Math.min(1, dt * 3.5);
      s.vy += (targetVy - s.vy) * Math.min(1, dt * 3.5);
      s.angle += s.rotSpeed * dt;

      s.fireTimer -= dt;
      if (s.fireTimer <= 0) {
        const def = SPORE_TYPES.sentinel;
        s.fireTimer = def.fireRate;
        world.enemyBullets.push({
          x: s.x + nx * s.radius,
          y: s.y + ny * s.radius,
          vx: nx * def.bulletSpeed,
          vy: ny * def.bulletSpeed,
          radius: 6,
          life: 4.0,
          color: def.color,
          sourceName: 'Sentinel Bolt',
        });
      }
    } else if (s.type === 'splitter') {
      s.dashPhase += dt * 2.2;
      const wobble = Math.sin(s.dashPhase) * 0.45;
      const targetVx = (nx - ny * wobble) * s.speed;
      const targetVy = (ny + nx * wobble) * s.speed;
      s.vx += (targetVx - s.vx) * Math.min(1, dt * 3.0);
      s.vy += (targetVy - s.vy) * Math.min(1, dt * 3.0);
      s.angle += s.rotSpeed * dt;
    } else {
      const targetVx = nx * s.speed;
      const targetVy = ny * s.speed;
      s.vx += (targetVx - s.vx) * Math.min(1, dt * 3.8);
      s.vy += (targetVy - s.vy) * Math.min(1, dt * 3.8);
      s.angle += s.rotSpeed * dt;
    }

    s.x = Math.max(minX, Math.min(maxX, s.x + s.vx * dt));
    s.y = Math.max(minY, Math.min(maxY, s.y + s.vy * dt));
  }

  // Soft separation so spores form crisp readable silhouettes instead of stacking
  for (let i = 0; i < world.spores.length; i++) {
    const a = world.spores[i];
    for (let j = i + 1; j < world.spores.length; j++) {
      const b = world.spores[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const minDist = a.radius + b.radius + 6;
      const d2 = dx * dx + dy * dy;
      if (d2 > 0 && d2 < minDist * minDist) {
        const d = Math.sqrt(d2);
        const push = (minDist - d) * 0.35;
        const px = (dx / d) * push;
        const py = (dy / d) * push;
        a.x -= px;
        a.y -= py;
        b.x += px;
        b.y += py;
      }
    }
  }
}

export function syncBossPetals(boss) {
  const orbit = BOSS_CONFIG.petalOrbit + Math.sin(boss.orbitPulse) * 9;
  for (const petal of boss.petals) {
    const theta = boss.rotation + petal.angleOffset;
    petal.x = boss.x + Math.cos(theta) * orbit;
    petal.y = boss.y + Math.sin(theta) * orbit;
    petal.angle = theta;
  }
}

export function updateBloomBoss(world, dt) {
  const boss = world.boss;
  if (!boss) return;

  if (boss.hitFlash > 0) boss.hitFlash = Math.max(0, boss.hitFlash - dt * 6);
  for (const petal of boss.petals) {
    if (petal.hitFlash > 0) petal.hitFlash = Math.max(0, petal.hitFlash - dt * 6);
  }

  const alivePetals = boss.petals.filter((p) => p.alive).length;
  boss.phase = alivePetals > 0 ? 1 : 2;
  boss.orbitPulse += dt * (boss.phase === 2 ? 4.4 : 2.6);
  boss.rotation += dt * (boss.phase === 2 ? 1.55 : 0.82);

  // Smooth figure-eight arena patrol that stays readable
  const t = world.time * (boss.phase === 2 ? 0.65 : 0.42);
  boss.targetX = ARENA.width * 0.5 + Math.sin(t) * 320;
  boss.targetY = 240 + Math.sin(t * 2) * 85;
  boss.x += (boss.targetX - boss.x) * Math.min(1, dt * 1.9);
  boss.y += (boss.targetY - boss.y) * Math.min(1, dt * 1.9);
  syncBossPetals(boss);

  boss.volleyTimer -= dt;
  if (boss.volleyTimer <= 0) {
    const interval = boss.phase === 2 ? BOSS_CONFIG.volleyInterval * 0.72 : BOSS_CONFIG.volleyInterval;
    boss.volleyTimer = interval;

    if (boss.phase === 1) {
      // Each surviving petal launches an outward bolt along its orientation
      for (const petal of boss.petals) {
        if (!petal.alive) continue;
        const speed = BOSS_CONFIG.projectileSpeed;
        world.enemyBullets.push({
          x: petal.x,
          y: petal.y,
          vx: Math.cos(petal.angle) * speed,
          vy: Math.sin(petal.angle) * speed,
          radius: 7,
          life: 4.5,
          color: BOSS_CONFIG.colorPetal,
          sourceName: 'Bloom Petal Volley',
        });
      }
      addRing(world, boss.x, boss.y, boss.coreRadius, BOSS_CONFIG.petalOrbit + 40, BOSS_CONFIG.colorPetal, 0.4, 2.5);
    } else {
      // Exposed core: 10-way spiral burst plus aimed triad
      const rays = 10;
      const speed = BOSS_CONFIG.projectileSpeed * 1.08;
      for (let r = 0; r < rays; r++) {
        const a = boss.rotation + (r / rays) * Math.PI * 2;
        world.enemyBullets.push({
          x: boss.x + Math.cos(a) * boss.coreRadius,
          y: boss.y + Math.sin(a) * boss.coreRadius,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          radius: 7,
          life: 4.5,
          color: BOSS_CONFIG.colorCore,
          sourceName: 'Bloom Core Burst',
        });
      }
      addRing(world, boss.x, boss.y, boss.coreRadius, boss.coreRadius + 95, BOSS_CONFIG.colorCore, 0.45, 3.5);
    }
  }
}

export function awardKillScore(world, basePoints, x, y, audio = null) {
  const dist = Math.hypot(world.player.x - x, world.player.y - y);
  const isClose = dist <= SCORING.closeRangeDist;
  const stepGain = isClose ? SCORING.closeRangeBonusSteps : SCORING.normalKillSteps;

  world.multiplier = Math.min(SCORING.maxMultiplier, world.multiplier + stepGain);
  world.peakMultiplier = Math.max(world.peakMultiplier, world.multiplier);
  world.chainTimer = SCORING.chainWindow;
  world.kills += 1;
  if (isClose) world.closeKills += 1;

  const gained = Math.round(basePoints * world.multiplier * (isClose ? 1.5 : 1));
  world.score += gained;
  if (world.score > world.bestScore) {
    world.bestScore = world.score;
  }

  if (isClose) {
    addPopup(world, x, y - 10, `CLOSE +${gained}`, '#ffe047', 1.2);
    addRing(world, x, y, 8, 56, '#ffe047', 0.32, 2.5);
  } else {
    addPopup(world, x, y - 6, `+${gained}`, '#7bf7ff', 0.95);
  }

  if (audio) audio.playSporePop(world.multiplier, isClose);
  return { gained, isClose };
}

export function maybeDropPickup(world, x, y, force = false) {
  if (!force && world.pickups.length >= 3) return;
  if (!force && world.rng() > 0.13) return;

  const roll = world.rng();
  let typeId = 'rapid';
  if (roll < 0.42) typeId = 'rapid';
  else if (roll < 0.74) typeId = 'shield';
  else typeId = 'bomb';

  const def = PICKUP_TYPES[typeId];
  world.pickups.push({
    type: def.id,
    label: def.label,
    shortLabel: def.shortLabel,
    color: def.color,
    radius: def.radius,
    x,
    y,
    life: 11.5,
    maxLife: 11.5,
    pulse: world.rng() * Math.PI * 2,
  });
}

export function detonateNovaBomb(world, originX, originY, audio = null) {
  const blast = PICKUP_TYPES.bomb.blastRadius;
  addRing(world, originX, originY, 16, blast, PICKUP_TYPES.bomb.color, 0.55, 6);
  addRing(world, originX, originY, 12, blast * 0.68, '#ffffff', 0.42, 3);
  triggerShake(world, 15, 0.34);
  triggerFlash(world, '#ffb347', 0.28);
  if (audio) audio.playBomb();

  // Vaporize all enemy projectiles within blast radius
  for (let i = world.enemyBullets.length - 1; i >= 0; i--) {
    const eb = world.enemyBullets[i];
    if (Math.hypot(eb.x - originX, eb.y - originY) <= blast) {
      spawnParticles(world, eb.x, eb.y, eb.color, 5, 40, 120, 2.5);
      world.enemyBullets.splice(i, 1);
    }
  }

  // Obliterate spores in blast radius
  for (let i = world.spores.length - 1; i >= 0; i--) {
    const s = world.spores[i];
    if (Math.hypot(s.x - originX, s.y - originY) <= blast) {
      spawnParticles(world, s.x, s.y, s.color, 18, 90, 320, 4.5);
      awardKillScore(world, s.score, s.x, s.y, null);
      world.spores.splice(i, 1);
    }
  }

  // Heavy damage to Bloom boss if in range
  if (world.boss && Math.hypot(world.boss.x - originX, world.boss.y - originY) <= blast + 80) {
    for (const petal of world.boss.petals) {
      if (petal.alive) {
        petal.hp -= 4;
        petal.hitFlash = 1;
        if (petal.hp <= 0) {
          petal.alive = false;
          spawnParticles(world, petal.x, petal.y, BOSS_CONFIG.colorPetal, 20, 90, 300, 4.5);
        }
      }
    }
    world.boss.hp = Math.max(1, world.boss.hp - 10);
    world.boss.hitFlash = 1;
  }

  addPopup(world, originX, originY - 22, 'NOVA BLAST!', '#ff9d2e', 1.35);
}

export function updatePickups(world, audio, dt) {
  const player = world.player;
  for (let i = world.pickups.length - 1; i >= 0; i--) {
    const p = world.pickups[i];
    p.life -= dt;
    p.pulse += dt * 4.5;
    if (p.life <= 0) {
      world.pickups.splice(i, 1);
      continue;
    }

    const dx = player.x - p.x;
    const dy = player.y - p.y;
    const dist = Math.hypot(dx, dy);
    // Gentle magnet pull when near
    if (dist < 115 && dist > 1) {
      p.x += (dx / dist) * 210 * dt;
      p.y += (dy / dist) * 210 * dt;
    }

    if (dist <= player.radius + p.radius + 4) {
      if (p.type === 'rapid') {
        player.rapidTimer = PICKUP_TYPES.rapid.duration;
        addPopup(world, player.x, player.y - 24, 'RAPID FIRE!', p.color, 1.2);
        if (audio) audio.playPickup('rapid');
      } else if (p.type === 'shield') {
        player.shieldActive = true;
        addPopup(world, player.x, player.y - 24, 'SHIELD ONLINE', p.color, 1.2);
        if (audio) audio.playPickup('shield');
      } else if (p.type === 'bomb') {
        detonateNovaBomb(world, player.x, player.y, audio);
      }
      addRing(world, p.x, p.y, 10, 68, p.color, 0.35, 3);
      spawnParticles(world, p.x, p.y, p.color, 14, 70, 210, 3.5);
      world.pickups.splice(i, 1);
    }
  }
}

export function damagePlayer(world, cause, hazardX, hazardY, audio = null) {
  const player = world.player;
  if (player.invulnTimer > 0) return false;

  if (player.shieldActive) {
    player.shieldActive = false;
    player.invulnTimer = 1.1;
    triggerShake(world, 10, 0.2);
    triggerFlash(world, '#48ff9b', 0.2);
    addRing(world, player.x, player.y, 18, 120, '#48ff9b', 0.4, 4);
    spawnParticles(world, player.x, player.y, '#48ff9b', 22, 100, 310, 4);
    addPopup(world, player.x, player.y - 26, 'SHIELD ABSORBED!', '#48ff9b', 1.15);
    if (audio) audio.playShieldBreak();
    return false;
  }

  player.lives -= 1;
  player.invulnTimer = PLAYER_CONFIG.invulnDuration;
  world.multiplier = 1;
  world.chainTimer = 0;
  world.hitstop = TIMING.hitstopDuration;
  world.deathCause = cause;
  world.deathMarker = { x: hazardX, y: hazardY, timer: 1.2 };
  triggerShake(world, 14, 0.28);
  triggerFlash(world, '#ff3366', 0.34);
  addRing(world, player.x, player.y, 14, 150, '#ff3d71', 0.45, 4);
  spawnParticles(world, player.x, player.y, '#38f6ff', 28, 90, 350, 4.5);
  addPopup(world, player.x, player.y - 26, cause.toUpperCase(), '#ff3d71', 1.15);

  // Clear immediate point-blank bullets so respawn feels fair
  for (let i = world.enemyBullets.length - 1; i >= 0; i--) {
    if (Math.hypot(world.enemyBullets[i].x - player.x, world.enemyBullets[i].y - player.y) < 170) {
      world.enemyBullets.splice(i, 1);
    }
  }

  if (player.lives <= 0) {
    world.mode = 'gameover';
    if (world.score > world.bestScore) world.bestScore = world.score;
    if (audio) audio.playGameOver();
    return true;
  }

  if (audio) audio.playPlayerHit();
  return false;
}

export function resolveCollisions(world, audio) {
  const player = world.player;

  // 1. Player bullets vs Spores
  for (let bi = world.bullets.length - 1; bi >= 0; bi--) {
    const b = world.bullets[bi];
    let consumed = false;

    for (let si = world.spores.length - 1; si >= 0; si--) {
      const s = world.spores[si];
      const hitDist = b.radius + s.radius;
      const dx = b.x - s.x;
      const dy = b.y - s.y;
      if (dx * dx + dy * dy <= hitDist * hitDist) {
        s.hp -= b.damage;
        s.hitFlash = 1;
        consumed = true;
        spawnParticles(world, b.x, b.y, s.color, 6, 50, 170, 3);

        if (s.hp <= 0) {
          spawnParticles(world, s.x, s.y, s.color, 18, 80, 300, 4.2);
          addRing(world, s.x, s.y, 6, s.radius * 2.4, s.color, 0.32, 2.5);
          awardKillScore(world, s.score, s.x, s.y, audio);
          maybeDropPickup(world, s.x, s.y);
          triggerShake(world, 4.5, 0.08);

          if (s.type === 'splitter') {
            for (let k = 0; k < SPORE_TYPES.splitter.splitCount; k++) {
              const splitAngle = s.angle + (k === 0 ? 1.2 : -1.2);
              spawnSpore(world, 'podling', s.x + Math.cos(splitAngle) * 16, s.y + Math.sin(splitAngle) * 16, {
                vx: Math.cos(splitAngle) * 210,
                vy: Math.sin(splitAngle) * 210,
              });
            }
          }
          world.spores.splice(si, 1);
        } else if (audio) {
          audio.playHit();
        }
        break;
      }
    }

    // 2. Player bullets vs Bloom Boss (petals first, then core)
    if (!consumed && world.boss) {
      const boss = world.boss;
      for (const petal of boss.petals) {
        if (!petal.alive) continue;
        const hitDist = b.radius + petal.radius;
        const dx = b.x - petal.x;
        const dy = b.y - petal.y;
        if (dx * dx + dy * dy <= hitDist * hitDist) {
          petal.hp -= b.damage;
          petal.hitFlash = 1;
          consumed = true;
          spawnParticles(world, b.x, b.y, BOSS_CONFIG.colorPetal, 7, 60, 190, 3);
          if (petal.hp <= 0) {
            petal.alive = false;
            spawnParticles(world, petal.x, petal.y, BOSS_CONFIG.colorPetal, 24, 90, 320, 4.5);
            addRing(world, petal.x, petal.y, 8, 72, BOSS_CONFIG.colorPetal, 0.38, 3.5);
            awardKillScore(world, 450, petal.x, petal.y, audio);
            maybeDropPickup(world, petal.x, petal.y, true);
            triggerShake(world, 8, 0.14);
          } else if (audio) {
            audio.playHit();
          }
          break;
        }
      }

      if (!consumed) {
        const coreHitDist = b.radius + boss.coreRadius;
        const dx = b.x - boss.x;
        const dy = b.y - boss.y;
        if (dx * dx + dy * dy <= coreHitDist * coreHitDist) {
          const alivePetals = boss.petals.filter((p) => p.alive).length;
          // Petals reduce core damage until shattered, rewarding petal breaks
          const dmg = alivePetals > 0 ? 0.45 : 1.0;
          boss.hp -= dmg;
          boss.hitFlash = 1;
          consumed = true;
          spawnParticles(world, b.x, b.y, alivePetals > 0 ? BOSS_CONFIG.colorShielded : BOSS_CONFIG.colorCore, 7, 60, 180, 3);
          if (boss.hp <= 0) {
            spawnParticles(world, boss.x, boss.y, BOSS_CONFIG.colorCore, 64, 120, 480, 6);
            addRing(world, boss.x, boss.y, 18, 340, BOSS_CONFIG.colorCore, 0.7, 6);
            addRing(world, boss.x, boss.y, 12, 240, '#ffe047', 0.55, 4);
            awardKillScore(world, SCORING.bossKillBonus * boss.tier, boss.x, boss.y, null);
            addPopup(world, boss.x, boss.y - 24, 'BLOOM SHATTERED!', '#ffe047', 1.45);
            triggerShake(world, 18, 0.45);
            triggerFlash(world, '#ff5cb8', 0.32);
            world.enemyBullets = [];
            world.boss = null;
            if (audio) audio.playBossDefeat();
          } else if (audio) {
            audio.playHit();
          }
        }
      }
    }

    if (consumed) {
      world.bullets.splice(bi, 1);
    }
  }

  if (world.mode !== 'playing') return;

  // 3. Spores vs Player
  for (let si = world.spores.length - 1; si >= 0; si--) {
    const s = world.spores[si];
    const hitDist = player.radius + s.radius - 3;
    const dx = player.x - s.x;
    const dy = player.y - s.y;
    if (dx * dx + dy * dy <= hitDist * hitDist) {
      const died = damagePlayer(world, `Hit by ${s.name}`, s.x, s.y, audio);
      spawnParticles(world, s.x, s.y, s.color, 16, 70, 240, 3.5);
      world.spores.splice(si, 1);
      if (died) return;
      break;
    }
  }

  // 4. Enemy bullets vs Player
  for (let ei = world.enemyBullets.length - 1; ei >= 0; ei--) {
    const eb = world.enemyBullets[ei];
    const hitDist = player.radius + eb.radius - 2;
    const dx = player.x - eb.x;
    const dy = player.y - eb.y;
    if (dx * dx + dy * dy <= hitDist * hitDist) {
      const died = damagePlayer(world, `Hit by ${eb.sourceName}`, eb.x, eb.y, audio);
      world.enemyBullets.splice(ei, 1);
      if (died) return;
      break;
    }
  }

  // 5. Boss / Petals vs Player
  if (world.boss) {
    const boss = world.boss;
    const coreDist = player.radius + boss.coreRadius - 4;
    if (Math.hypot(player.x - boss.x, player.y - boss.y) <= coreDist) {
      damagePlayer(world, 'Crushed by Bloom Core', boss.x, boss.y, audio);
      return;
    }
    for (const petal of boss.petals) {
      if (!petal.alive) continue;
      if (Math.hypot(player.x - petal.x, player.y - petal.y) <= player.radius + petal.radius - 3) {
        damagePlayer(world, 'Struck by Bloom Petal', petal.x, petal.y, audio);
        return;
      }
    }
  }
}

export function stepWorld(world, input, audio, dt) {
  world.time += dt;

  if (world.mode === 'title') {
    updateEffects(world, dt);
    return;
  }

  if (world.mode === 'gameover') {
    updateEffects(world, dt);
    if (world.deathMarker) {
      world.deathMarker.timer = Math.max(0, world.deathMarker.timer - dt);
    }
    return;
  }

  if (world.hitstop > 0) {
    world.hitstop = Math.max(0, world.hitstop - dt);
    updateEffects(world, dt * 0.35);
    return;
  }

  if (world.waveBannerTimer > 0) {
    world.waveBannerTimer = Math.max(0, world.waveBannerTimer - dt);
  }

  if (world.chainTimer > 0) {
    world.chainTimer = Math.max(0, world.chainTimer - dt);
    if (world.chainTimer === 0 && world.multiplier > 1) {
      world.multiplier = Math.max(1, world.multiplier - 1);
      if (world.multiplier > 1) {
        world.chainTimer = SCORING.chainWindow * 0.45;
      }
    }
  }

  updatePlayer(world, input, audio, dt);
  updateBullets(world, dt);
  updatePickups(world, audio, dt);
  updateEffects(world, dt);

  if (world.mode === 'wave_clear') {
    world.waveClearTimer -= dt;
    if (world.waveClearTimer <= 0) {
      world.mode = 'playing';
      beginWave(world, world.wave + 1, audio);
    }
    return;
  }

  updateWaveDirector(world, dt);
  updateSpores(world, dt);
  updateBloomBoss(world, dt);
  resolveCollisions(world, audio);

  if (world.mode === 'playing') {
    const plan = world.wavePlan;
    const allSpawned = plan && world.spawnCursor >= plan.queue.length && world.spawnTelegraphs.length === 0;
    const allCleared = world.spores.length === 0 && !world.boss;
    if (allSpawned && allCleared) {
      const bonus = SCORING.waveClearBase * world.wave;
      world.waveBonusAwarded = bonus;
      world.score += bonus;
      if (world.score > world.bestScore) world.bestScore = world.score;
      world.mode = 'wave_clear';
      world.waveClearTimer = TIMING.waveClearDuration;
      addRing(world, world.player.x, world.player.y, 16, 260, '#66f7ff', 0.65, 4);
      if (audio) audio.playWaveClear();
    }
  }
}
