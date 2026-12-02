// Canvas 2D neon renderer for NEON BLOOM: arena, entities, Bloom boss, HUD, and overlays.

import { ARENA, BOSS_CONFIG, PALETTE, PLAYER_CONFIG, SCORING } from './config.js';

export function renderFrame(ctx, world, input, audio = null) {
  ctx.save();

  // Screen shake transform
  if (world.shakeTime > 0 && world.shakePower > 0) {
    const mag = world.shakePower * Math.min(1, world.shakeTime * 6);
    const ox = Math.sin(world.time * 130) * mag;
    const oy = Math.cos(world.time * 157) * mag;
    ctx.translate(ox, oy);
  }

  drawArenaBackdrop(ctx, world);
  drawSpawnTelegraphs(ctx, world);
  drawRings(ctx, world);
  drawPickups(ctx, world);
  drawSpores(ctx, world);
  drawBloomBoss(ctx, world);
  drawBullets(ctx, world);
  drawPlayer(ctx, world, input);
  drawParticles(ctx, world);
  drawPopups(ctx, world);

  ctx.restore();

  // Screen flash (unshaken)
  if (world.flashAlpha > 0.01) {
    ctx.save();
    ctx.fillStyle = world.flashColor;
    ctx.globalAlpha = world.flashAlpha;
    ctx.fillRect(0, 0, ARENA.width, ARENA.height);
    ctx.restore();
  }

  // HUD & State overlays
  if (world.mode !== 'title') {
    drawHud(ctx, world, audio);
  }
  if (world.mode === 'playing' && world.waveBannerTimer > 0) {
    drawWaveBanner(ctx, world);
  } else if (world.mode === 'wave_clear') {
    drawWaveClear(ctx, world);
  } else if (world.mode === 'title') {
    drawTitleOverlay(ctx, world);
  } else if (world.mode === 'gameover') {
    drawGameOverOverlay(ctx, world);
  }
}

export function drawArenaBackdrop(ctx, world) {
  const { width, height, margin, gridSize } = ARENA;

  // Deep radial midnight-indigo gradient
  const bg = ctx.createRadialGradient(width * 0.5, height * 0.52, 60, width * 0.5, height * 0.52, width * 0.72);
  bg.addColorStop(0, '#0d1533');
  bg.addColorStop(0.55, '#070b1c');
  bg.addColorStop(1, '#03050c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle tactical grid inside arena bounds
  const topY = margin + 44;
  const playW = width - margin * 2;
  const playH = height - topY - margin;

  ctx.save();
  ctx.beginPath();
  ctx.rect(margin, topY, playW, playH);
  ctx.clip();

  ctx.lineWidth = 1;
  for (let x = margin; x <= width - margin; x += gridSize) {
    ctx.strokeStyle = ((x - margin) / gridSize) % 2 === 0 ? PALETTE.gridMajor : PALETTE.gridLine;
    ctx.beginPath();
    ctx.moveTo(x, topY);
    ctx.lineTo(x, height - margin);
    ctx.stroke();
  }
  for (let y = topY; y <= height - margin; y += gridSize) {
    ctx.strokeStyle = ((y - topY) / gridSize) % 2 === 0 ? PALETTE.gridMajor : PALETTE.gridLine;
    ctx.beginPath();
    ctx.moveTo(margin, y);
    ctx.lineTo(width - margin, y);
    ctx.stroke();
  }

  // Soft center ambient emblem
  const pulse = 0.045 + Math.sin(world.time * 1.8) * 0.015;
  ctx.strokeStyle = `rgba(56, 246, 255, ${pulse})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(width * 0.5, topY + playH * 0.5, 165, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(width * 0.5, topY + playH * 0.5, 290, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();

  // Neon arena perimeter frame
  ctx.save();
  ctx.strokeStyle = world.boss ? 'rgba(255, 62, 136, 0.78)' : 'rgba(41, 216, 255, 0.72)';
  ctx.lineWidth = 2.5;
  ctx.shadowColor = world.boss ? '#ff2e88' : '#29d8ff';
  ctx.shadowBlur = 14;
  ctx.strokeRect(margin, topY, playW, playH);

  // Corner L-brackets for crisp cabinet framing
  const bLen = 22;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.shadowBlur = 8;
  const corners = [
    [margin, topY, 1, 1],
    [width - margin, topY, -1, 1],
    [margin, height - margin, 1, -1],
    [width - margin, height - margin, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * bLen);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * bLen, cy);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawSpawnTelegraphs(ctx, world) {
  for (const tel of world.spawnTelegraphs) {
    const progress = 1 - tel.timer / tel.maxTimer;
    const r = tel.radius * (1.85 - progress * 0.9);
    ctx.save();
    ctx.strokeStyle = tel.color;
    ctx.fillStyle = tel.color;
    ctx.globalAlpha = 0.25 + progress * 0.7;
    ctx.shadowColor = tel.color;
    ctx.shadowBlur = 14;
    ctx.lineWidth = 2.5;

    ctx.beginPath();
    ctx.arc(tel.x, tel.y, Math.max(4, r), 0, Math.PI * 2);
    ctx.stroke();

    // Inner cross target
    ctx.beginPath();
    ctx.moveTo(tel.x - 8, tel.y);
    ctx.lineTo(tel.x + 8, tel.y);
    ctx.moveTo(tel.x, tel.y - 8);
    ctx.lineTo(tel.x, tel.y + 8);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawPolygonPath(ctx, cx, cy, sides, radius, rotation = 0) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = rotation + (i / sides) * Math.PI * 2;
    const px = cx + Math.cos(a) * radius;
    const py = cy + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function drawRings(ctx, world) {
  for (const r of world.rings) {
    const alpha = Math.max(0, r.life / r.maxLife);
    ctx.save();
    ctx.strokeStyle = r.color;
    ctx.globalAlpha = alpha * 0.9;
    ctx.shadowColor = r.color;
    ctx.shadowBlur = 16;
    ctx.lineWidth = r.lineWidth * (0.4 + alpha * 0.8);
    ctx.beginPath();
    ctx.arc(r.x, r.y, Math.max(1, r.radius), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawPickups(ctx, world) {
  for (const p of world.pickups) {
    const blink = p.life < 2.5 ? (Math.sin(world.time * 24) > 0 ? 1 : 0.35) : 1;
    const scale = 1 + Math.sin(p.pulse) * 0.1;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(scale, scale);
    ctx.globalAlpha = blink;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 18;

    // Outer rotating halo ring
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 2;
    drawPolygonPath(ctx, 0, 0, 6, p.radius + 5, world.time * 1.4);
    ctx.stroke();

    // Filled glowing emblem badge
    ctx.fillStyle = 'rgba(8, 14, 34, 0.88)';
    drawPolygonPath(ctx, 0, 0, 6, p.radius, -world.time * 0.6);
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Crisp icon glyph inside
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.shortLabel, 0, 1);

    // Label tag underneath
    ctx.shadowBlur = 6;
    ctx.fillStyle = p.color;
    ctx.font = 'bold 10px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText(p.label, 0, p.radius + 17);
    ctx.restore();
  }
}

export function drawBullets(ctx, world) {
  // Player laser bolts
  for (const b of world.bullets) {
    const color = b.rapid ? PALETTE.bulletRapid : PALETTE.bulletPlayer;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-12, -3, 22, 6, 3);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(-6, -1.6, 14, 3.2, 1.6);
    ctx.fill();
    ctx.restore();
  }

  // Enemy glowing plasma orbs
  for (const eb of world.enemyBullets) {
    ctx.save();
    ctx.shadowColor = eb.color;
    ctx.shadowBlur = 16;
    ctx.fillStyle = eb.color;
    ctx.beginPath();
    ctx.arc(eb.x, eb.y, eb.radius + 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(eb.x, eb.y, eb.radius * 0.52, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawPlayer(ctx, world, input) {
  const player = world.player;
  if (world.mode === 'title') return;

  // Faint close-range risk-reward ring so players read the close-kill zone instinctively
  if (world.mode === 'playing') {
    ctx.save();
    ctx.strokeStyle = world.multiplier >= 4 ? 'rgba(255, 224, 71, 0.16)' : 'rgba(56, 246, 255, 0.1)';
    ctx.setLineDash([6, 10]);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(player.x, player.y, SCORING.closeRangeDist, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Afterimage trail
  for (let i = player.trail.length - 1; i >= 1; i--) {
    const pt = player.trail[i];
    const ratio = 1 - i / player.trail.length;
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.angle);
    ctx.globalAlpha = ratio * 0.28;
    ctx.fillStyle = player.rapidTimer > 0 ? PALETTE.bulletRapid : PALETTE.playerTrail;
    ctx.beginPath();
    ctx.moveTo(18 * ratio, 0);
    ctx.lineTo(-13 * ratio, -11 * ratio);
    ctx.lineTo(-7 * ratio, 0);
    ctx.lineTo(-13 * ratio, 11 * ratio);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Blink during invulnerability frames
  const visible = player.invulnTimer <= 0 || Math.floor(world.time * 18) % 2 === 0;
  if (visible && player.lives > 0) {
    const recoilOffset = player.recoil * 4;
    const shipColor = player.rapidTimer > 0 ? PALETTE.bulletRapid : PALETTE.playerRim;

    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.angle);
    ctx.translate(-recoilOffset, 0);

    // Thruster flame
    const flame = 10 + Math.sin(world.time * 40) * 4;
    ctx.fillStyle = shipColor;
    ctx.shadowColor = shipColor;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.lineTo(-10 - flame, 0);
    ctx.lineTo(-10, 5);
    ctx.closePath();
    ctx.fill();

    // Crisp vector arrowhead chassis
    ctx.fillStyle = '#091830';
    ctx.strokeStyle = shipColor;
    ctx.lineWidth = 3;
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.moveTo(21, 0);
    ctx.lineTo(-14, -14);
    ctx.lineTo(-8, 0);
    ctx.lineTo(-14, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bright white cockpit core
    ctx.fillStyle = PALETTE.playerCore;
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(-3, -5);
    ctx.lineTo(-3, 5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();

    // Hexagonal energy shield barrier if active
    if (player.shieldActive) {
      ctx.save();
      ctx.strokeStyle = PALETTE.shieldGlow;
      ctx.fillStyle = 'rgba(72, 255, 155, 0.1)';
      ctx.shadowColor = PALETTE.shieldGlow;
      ctx.shadowBlur = 18;
      ctx.lineWidth = 2.6;
      drawPolygonPath(ctx, player.x, player.y, 6, player.radius + 14, world.time * 1.1);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  // Aim sightline & reticle during play
  if (world.mode === 'playing' && input && input.pointer) {
    const px = input.pointer.x;
    const py = input.pointer.y;

    ctx.save();
    ctx.strokeStyle = 'rgba(107, 255, 239, 0.18)';
    ctx.setLineDash([4, 8]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(player.x + Math.cos(player.angle) * 24, player.y + Math.sin(player.angle) * 24);
    ctx.lineTo(px, py);
    ctx.stroke();
    ctx.setLineDash([]);

    // Custom neon crosshair
    const r = 11;
    ctx.strokeStyle = player.rapidTimer > 0 ? PALETTE.bulletRapid : PALETTE.playerRim;
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 10;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(px - r - 5, py);
    ctx.lineTo(px - r + 4, py);
    ctx.moveTo(px + r - 4, py);
    ctx.lineTo(px + r + 5, py);
    ctx.moveTo(px, py - r - 5);
    ctx.lineTo(px, py - r + 4);
    ctx.moveTo(px, py + r - 4);
    ctx.lineTo(px, py + r + 5);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawParticles(ctx, world) {
  for (const p of world.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 10;
    if (p.shape === 'diamond') {
      drawPolygonPath(ctx, 0, 0, 4, p.size * (0.5 + alpha * 0.7), 0);
      ctx.fill();
    } else {
      ctx.fillRect(-p.size * 1.1, -p.size * 0.42, p.size * 2.2, p.size * 0.84);
    }
    ctx.restore();
  }
}

export function drawPopups(ctx, world) {
  for (const pop of world.popups) {
    const alpha = Math.min(1, (pop.life / pop.maxLife) * 1.4);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pop.color;
    ctx.shadowColor = pop.color;
    ctx.shadowBlur = 12;
    const fontSize = Math.round(16 * pop.scale);
    ctx.font = `800 ${fontSize}px ui-monospace, Menlo, Consolas, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pop.text, pop.x, pop.y);
    ctx.restore();
  }
}

export function drawSpores(ctx, world) {
  for (const s of world.spores) {
    const strokeColor = s.hitFlash > 0.25 ? '#ffffff' : s.color;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.shadowColor = s.color;
    ctx.shadowBlur = 18;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 3;

    if (s.type === 'dart') {
      // Razor spearhead silhouette pointing along velocity
      ctx.fillStyle = s.hitFlash > 0.25 ? '#ffffff' : 'rgba(42, 16, 6, 0.85)';
      ctx.beginPath();
      ctx.moveTo(s.radius * 1.35, 0);
      ctx.lineTo(-s.radius * 0.9, -s.radius * 0.78);
      ctx.lineTo(-s.radius * 0.45, 0);
      ctx.lineTo(-s.radius * 0.9, s.radius * 0.78);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = s.core;
      ctx.beginPath();
      ctx.arc(2, 0, 3.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (s.type === 'splitter') {
      // Twin-ringed hexagon spore that clearly broadcasts it splits
      ctx.fillStyle = s.hitFlash > 0.25 ? '#ffffff' : 'rgba(26, 10, 44, 0.86)';
      drawPolygonPath(ctx, 0, 0, 6, s.radius, 0);
      ctx.fill();
      ctx.stroke();

      ctx.lineWidth = 1.8;
      drawPolygonPath(ctx, 0, 0, 6, s.radius * 0.56, Math.PI / 6);
      ctx.stroke();

      // Inner twin nuclei
      ctx.fillStyle = s.core;
      ctx.beginPath();
      ctx.arc(-5, 0, 3.2, 0, Math.PI * 2);
      ctx.arc(5, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (s.type === 'sentinel') {
      // Heavy pentagon turret spore with bright red danger eye
      ctx.fillStyle = s.hitFlash > 0.25 ? '#ffffff' : 'rgba(44, 8, 22, 0.88)';
      drawPolygonPath(ctx, 0, 0, 5, s.radius, 0);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#ffd1dc';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, s.radius * 0.45, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Drifter diamond or Podling triangle
      ctx.fillStyle = s.hitFlash > 0.25 ? '#ffffff' : 'rgba(34, 8, 36, 0.84)';
      drawPolygonPath(ctx, 0, 0, s.sides, s.radius, 0);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = s.core;
      drawPolygonPath(ctx, 0, 0, s.sides, s.radius * 0.36, Math.PI / s.sides);
      ctx.fill();
    }

    ctx.restore();

    // Crisp mini health bar above multi-HP spores once damaged
    if (s.maxHp > 1 && s.hp < s.maxHp) {
      const bw = s.radius * 1.8;
      const ratio = Math.max(0, s.hp / s.maxHp);
      ctx.save();
      ctx.fillStyle = 'rgba(6, 10, 24, 0.85)';
      ctx.fillRect(s.x - bw / 2, s.y - s.radius - 11, bw, 4);
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - bw / 2, s.y - s.radius - 11, bw * ratio, 4);
      ctx.restore();
    }
  }
}

export function drawBloomBoss(ctx, world) {
  const boss = world.boss;
  if (!boss) return;

  const alivePetals = boss.petals.filter((p) => p.alive).length;
  const shielded = alivePetals > 0;
  const coreColor = boss.hitFlash > 0.25 ? '#ffffff' : BOSS_CONFIG.colorCore;

  // 1. Energy tether beams linking core to surviving petals
  ctx.save();
  for (const petal of boss.petals) {
    if (!petal.alive) continue;
    ctx.strokeStyle = 'rgba(255, 158, 61, 0.55)';
    ctx.shadowColor = BOSS_CONFIG.colorPetal;
    ctx.shadowBlur = 12;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(boss.x, boss.y);
    ctx.lineTo(petal.x, petal.y);
    ctx.stroke();
  }
  ctx.restore();

  // 2. Orbit halo ring
  ctx.save();
  ctx.strokeStyle = shielded ? 'rgba(94, 242, 255, 0.32)' : 'rgba(255, 46, 136, 0.45)';
  ctx.setLineDash([10, 8]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(boss.x, boss.y, BOSS_CONFIG.petalOrbit, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 3. Multi-part rotating crystalline petals
  for (const petal of boss.petals) {
    if (!petal.alive) continue;
    const stroke = petal.hitFlash > 0.25 ? '#ffffff' : BOSS_CONFIG.colorPetal;
    ctx.save();
    ctx.translate(petal.x, petal.y);
    ctx.rotate(petal.angle);
    ctx.shadowColor = BOSS_CONFIG.colorPetal;
    ctx.shadowBlur = 18;
    ctx.fillStyle = petal.hitFlash > 0.25 ? '#ffffff' : 'rgba(48, 18, 12, 0.9)';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 3;

    // Elongated geometric lotus petal
    ctx.beginPath();
    ctx.moveTo(petal.radius * 1.45, 0);
    ctx.lineTo(0, -petal.radius * 0.85);
    ctx.lineTo(-petal.radius * 0.95, 0);
    ctx.lineTo(0, petal.radius * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner bright crystal core
    ctx.fillStyle = '#fff0c2';
    ctx.beginPath();
    ctx.moveTo(petal.radius * 0.65, 0);
    ctx.lineTo(0, -petal.radius * 0.32);
    ctx.lineTo(-petal.radius * 0.35, 0);
    ctx.lineTo(0, petal.radius * 0.32);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Petal damage arc
    if (petal.hp < petal.maxHp) {
      const ratio = Math.max(0, petal.hp / petal.maxHp);
      ctx.save();
      ctx.strokeStyle = '#ffe047';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(petal.x, petal.y, petal.radius + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 4. Central Bloom Sovereign core
  ctx.save();
  ctx.translate(boss.x, boss.y);

  // Outer shield ring if petals remain
  if (shielded) {
    ctx.strokeStyle = BOSS_CONFIG.colorShielded;
    ctx.shadowColor = BOSS_CONFIG.colorShielded;
    ctx.shadowBlur = 18;
    ctx.lineWidth = 3;
    drawPolygonPath(ctx, 0, 0, 8, boss.coreRadius + 10, -boss.rotation * 0.7);
    ctx.stroke();
  }

  // Main blooming octagon body
  ctx.shadowColor = BOSS_CONFIG.colorCore;
  ctx.shadowBlur = 28;
  ctx.fillStyle = boss.hitFlash > 0.25 ? '#ffffff' : 'rgba(54, 6, 34, 0.92)';
  ctx.strokeStyle = coreColor;
  ctx.lineWidth = 4;
  drawPolygonPath(ctx, 0, 0, 8, boss.coreRadius, boss.rotation * 0.5);
  ctx.fill();
  ctx.stroke();

  // Counter-rotating inner starburst
  ctx.strokeStyle = '#ff98d2';
  ctx.lineWidth = 2.4;
  drawPolygonPath(ctx, 0, 0, 4, boss.coreRadius * 0.62, -boss.rotation * 1.1);
  ctx.stroke();
  drawPolygonPath(ctx, 0, 0, 4, boss.coreRadius * 0.62, -boss.rotation * 1.1 + Math.PI / 4);
  ctx.stroke();

  // Pulsing radiant eye
  const eyeR = 11 + Math.sin(world.time * 9) * 2.5;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, eyeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function formatScore(value) {
  return Math.max(0, Math.floor(value)).toString().padStart(6, '0').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function drawLifeIcon(ctx, x, y, active) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-Math.PI / 2);
  if (active) {
    ctx.fillStyle = '#12304d';
    ctx.strokeStyle = PALETTE.playerRim;
    ctx.shadowColor = PALETTE.playerRim;
    ctx.shadowBlur = 12;
  } else {
    ctx.fillStyle = 'rgba(20, 30, 56, 0.45)';
    ctx.strokeStyle = 'rgba(92, 118, 168, 0.35)';
    ctx.shadowBlur = 0;
  }
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(-9, -8.5);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-9, 8.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawHud(ctx, world, audio) {
  const { width, margin } = ARENA;

  // --- TOP-LEFT: LIVES ICONS + ACTIVE POWERUP STATUS ---
  ctx.save();
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '700 11px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('LIVES', margin, 12);

  const slots = Math.max(PLAYER_CONFIG.startingLives, world.player.lives);
  for (let i = 0; i < slots; i++) {
    drawLifeIcon(ctx, margin + 12 + i * 28, 43, i < world.player.lives);
  }

  let badgeX = margin + slots * 28 + 18;
  if (world.player.shieldActive) {
    ctx.fillStyle = 'rgba(72, 255, 155, 0.16)';
    ctx.strokeStyle = PALETTE.shieldGlow;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(badgeX, 28, 86, 26, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.shieldGlow;
    ctx.font = '800 12px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SHIELD', badgeX + 43, 41);
    badgeX += 96;
  }

  if (world.player.rapidTimer > 0) {
    ctx.fillStyle = 'rgba(255, 233, 92, 0.16)';
    ctx.strokeStyle = PALETTE.bulletRapid;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(badgeX, 28, 118, 26, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.bulletRapid;
    ctx.font = '800 12px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`RAPID ${world.player.rapidTimer.toFixed(1)}s`, badgeX + 59, 41);
  }
  ctx.restore();

  // --- TOP-CENTER: SCORE + MULTIPLIER UNDER IT ---
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '700 11px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('SCORE', width * 0.5, 8);

  ctx.fillStyle = PALETTE.hudScore;
  ctx.shadowColor = PALETTE.hudScore;
  ctx.shadowBlur = 16;
  ctx.font = '900 34px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(formatScore(world.score), width * 0.5, 19);

  // Multiplier badge & chain decay bar directly beneath score
  const multColor = world.multiplier >= 5 ? '#ff9d2e' : world.multiplier >= 2 ? PALETTE.hudMulti : PALETTE.hudMuted;
  ctx.shadowColor = multColor;
  ctx.shadowBlur = world.multiplier > 1 ? 12 : 0;
  ctx.fillStyle = multColor;
  ctx.font = '800 16px ui-monospace, Menlo, Consolas, monospace';
  const multLabel = world.multiplier > 1 ? `x${world.multiplier} CHAIN` : 'x1';
  ctx.fillText(multLabel, width * 0.5, 55);

  const barW = 148;
  const barH = 5;
  const barX = width * 0.5 - barW / 2;
  const barY = 75;
  const chainFrac = world.multiplier > 1 ? Math.max(0, Math.min(1, world.chainTimer / SCORING.chainWindow)) : 0;
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(20, 32, 64, 0.85)';
  ctx.fillRect(barX, barY, barW, barH);
  if (chainFrac > 0) {
    ctx.fillStyle = multColor;
    ctx.shadowColor = multColor;
    ctx.shadowBlur = 8;
    ctx.fillRect(barX, barY, barW * chainFrac, barH);
  }
  ctx.restore();

  // --- TOP-RIGHT: WAVE NUMBER + REMAINING PROGRESS ---
  ctx.save();
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  const rightX = width - margin;
  ctx.fillStyle = world.boss ? '#ff69a8' : PALETTE.hudMuted;
  ctx.font = '700 11px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(world.boss ? 'BOSS WAVE' : 'WAVE', rightX, 12);

  ctx.fillStyle = world.boss ? '#ff4d94' : '#ffffff';
  ctx.shadowColor = world.boss ? '#ff2e88' : '#29d8ff';
  ctx.shadowBlur = 14;
  ctx.font = '900 30px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(`WAVE ${String(world.wave).padStart(2, '0')}`, rightX, 24);

  // Subtle progress bar under wave counter
  if (world.wavePlan) {
    const total = world.wavePlan.queue.length + (world.wavePlan.isBoss ? 1 : 0);
    const remaining =
      (world.wavePlan.queue.length - world.spawnCursor) +
      world.spawnTelegraphs.length +
      world.spores.length +
      (world.boss ? 1 : 0);
    const doneRatio = total > 0 ? Math.max(0, Math.min(1, 1 - remaining / total)) : 1;
    const pw = 146;
    const px = rightX - pw;
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(20, 32, 64, 0.85)';
    ctx.fillRect(px, 60, pw, 6);
    ctx.fillStyle = world.boss ? '#ff2e88' : '#38f6ff';
    ctx.fillRect(px, 60, pw * doneRatio, 6);
  }

  // Mute hint in bottom-right corner outside arena
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(136, 162, 208, 0.72)';
  ctx.font = '600 12px ui-monospace, Menlo, Consolas, monospace';
  const soundLabel = audio && audio.isMuted() ? 'AUDIO: OFF [M]' : 'AUDIO: ON [M]';
  ctx.fillText(`${soundLabel}   RESTART [R]`, rightX, ARENA.height - 26);

  ctx.textAlign = 'left';
  ctx.fillText(`BEST ${formatScore(world.bestScore)}`, margin, ARENA.height - 26);
  ctx.restore();

  // --- BLOOM BOSS HEALTH BAR (top of playfield) ---
  if (world.boss) {
    const boss = world.boss;
    const alivePetals = boss.petals.filter((p) => p.alive).length;
    const barW = 460;
    const barH = 14;
    const bx = width * 0.5 - barW / 2;
    const by = ARENA.margin + 78;
    const frac = Math.max(0, Math.min(1, boss.hp / boss.maxHp));

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = '#ff8cc2';
    ctx.shadowColor = '#ff2e88';
    ctx.shadowBlur = 12;
    ctx.font = '800 14px ui-monospace, Menlo, Consolas, monospace';
    const statusText = alivePetals > 0 ? `${boss.name}  •  ${alivePetals} PETALS SHIELDING CORE` : `${boss.name}  •  CORE EXPOSED!`;
    ctx.fillText(statusText, width * 0.5, by - 6);

    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(12, 16, 36, 0.9)';
    ctx.strokeStyle = 'rgba(255, 62, 136, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx, by, barW, barH, 7);
    ctx.fill();
    ctx.stroke();

    const grad = ctx.createLinearGradient(bx, by, bx + barW, by);
    grad.addColorStop(0, '#ff2e88');
    grad.addColorStop(1, '#ff9e3d');
    ctx.fillStyle = grad;
    ctx.shadowColor = '#ff2e88';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.roundRect(bx + 2, by + 2, Math.max(0, (barW - 4) * frac), barH - 4, 5);
    ctx.fill();
    ctx.restore();
  }
}

export function drawWaveBanner(ctx, world) {
  const alpha = Math.min(1, world.waveBannerTimer * 1.6);
  const isBoss = Boolean(world.boss);
  const accent = isBoss ? '#ff3d8b' : '#38f6ff';

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Sleek translucent ribbon
  const cy = ARENA.height * 0.44;
  ctx.fillStyle = 'rgba(6, 10, 26, 0.72)';
  ctx.fillRect(ARENA.margin + 2, cy - 62, ARENA.width - ARENA.margin * 2 - 4, 124);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ARENA.margin + 40, cy - 62);
  ctx.lineTo(ARENA.width - ARENA.margin - 40, cy - 62);
  ctx.moveTo(ARENA.margin + 40, cy + 62);
  ctx.lineTo(ARENA.width - ARENA.margin - 40, cy + 62);
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.shadowColor = accent;
  ctx.shadowBlur = 24;
  ctx.font = '900 58px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(`WAVE ${world.wave}`, ARENA.width * 0.5, cy - 10);

  ctx.shadowBlur = 10;
  ctx.fillStyle = '#eef7ff';
  ctx.font = '700 18px ui-monospace, Menlo, Consolas, monospace';
  const subtitle = world.wavePlan ? world.wavePlan.patternName : 'INCOMING SPORES';
  ctx.fillText(isBoss ? `⚠ BOSS ENCOUNTER: ${subtitle} ⚠` : subtitle, ARENA.width * 0.5, cy + 36);
  ctx.restore();
}

export function drawWaveClear(ctx, world) {
  const cy = ARENA.height * 0.46;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = 'rgba(6, 12, 30, 0.8)';
  ctx.strokeStyle = '#48ff9b';
  ctx.shadowColor = '#48ff9b';
  ctx.shadowBlur = 22;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(ARENA.width * 0.5 - 240, cy - 68, 480, 136, 14);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#48ff9b';
  ctx.font = '900 40px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(`WAVE ${world.wave} CLEAR`, ARENA.width * 0.5, cy - 18);

  ctx.shadowBlur = 8;
  ctx.fillStyle = '#ffe047';
  ctx.font = '800 22px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(`CLEAR BONUS  +${formatScore(world.waveBonusAwarded)}`, ARENA.width * 0.5, cy + 28);
  ctx.restore();
}

export function drawTitleOverlay(ctx, world) {
  const cx = ARENA.width * 0.5;
  const cy = ARENA.height * 0.46;

  // Decorative animated neon blossom behind title
  ctx.save();
  ctx.translate(cx, cy - 30);
  const petals = 8;
  for (let i = 0; i < petals; i++) {
    const a = world.time * 0.35 + (i / petals) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(56, 246, 255, 0.25)' : 'rgba(255, 79, 216, 0.25)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(45, 0);
    ctx.lineTo(135, -36);
    ctx.lineTo(220, 0);
    ctx.lineTo(135, 36);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Main neon title
  ctx.fillStyle = '#66f7ff';
  ctx.shadowColor = '#29d8ff';
  ctx.shadowBlur = 32;
  ctx.font = '900 84px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('NEON BLOOM', cx, cy - 86);

  ctx.shadowColor = '#ff4fd8';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#ff8fe8';
  ctx.font = '700 18px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('CLOSE-RANGE ARENA WAVE SHOOTER', cx, cy - 22);

  // Controls & rules card
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(8, 14, 34, 0.86)';
  ctx.strokeStyle = 'rgba(56, 246, 255, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cx - 330, cy + 16, 660, 152, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#eef7ff';
  ctx.font = '700 16px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('WASD / ARROWS  MOVE     •     MOUSE  AIM     •     CLICK / SPACE  FIRE', cx, cy + 54);

  ctx.fillStyle = '#ffe047';
  ctx.font = '700 15px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('CHAIN KILLS UP TO x10  •  CLOSE-RANGE KILLS AWARD +2x & 1.5x SCORE', cx, cy + 92);

  ctx.fillStyle = '#ff85b3';
  ctx.font = '700 15px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('EVERY 5TH WAVE: SHATTER THE BLOOM SOVEREIGN PETALS & CORE', cx, cy + 128);

  // Pulsing start prompt button
  const pulse = 0.85 + Math.sin(world.time * 5.2) * 0.15;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = 'rgba(56, 246, 255, 0.18)';
  ctx.strokeStyle = '#66f7ff';
  ctx.shadowColor = '#38f6ff';
  ctx.shadowBlur = 20;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(cx - 190, cy + 200, 380, 56, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 22px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('CLICK OR PRESS SPACE', cx, cy + 228);

  if (world.bestScore > 0) {
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = '700 15px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText(`HIGH SCORE  ${formatScore(world.bestScore)}`, cx, cy + 286);
  }
  ctx.restore();
}

export function drawGameOverOverlay(ctx, world) {
  const cx = ARENA.width * 0.5;
  const cy = ARENA.height * 0.52;

  // Dim backdrop while keeping final battle visible beneath
  ctx.save();
  ctx.fillStyle = 'rgba(4, 6, 16, 0.72)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);

  // Panel card
  const pw = 560;
  const ph = 420;
  ctx.fillStyle = 'rgba(9, 13, 30, 0.94)';
  ctx.strokeStyle = '#ff3d71';
  ctx.shadowColor = '#ff3d71';
  ctx.shadowBlur = 28;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(cx - pw / 2, cy - ph / 2, pw, ph, 16);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Heading
  ctx.fillStyle = '#ff4d80';
  ctx.shadowColor = '#ff2e63';
  ctx.shadowBlur = 24;
  ctx.font = '900 56px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('GAME OVER', cx, cy - 144);

  // Clear death reason
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffb3c7';
  ctx.font = '700 15px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(world.deathCause ? world.deathCause.toUpperCase() : 'HULL BREACHED', cx, cy - 96);

  // Final Score hero block
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '700 13px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('FINAL SCORE', cx, cy - 52);

  ctx.fillStyle = PALETTE.hudScore;
  ctx.shadowColor = PALETTE.hudScore;
  ctx.shadowBlur = 20;
  ctx.font = '900 54px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(formatScore(world.score), cx, cy - 8);

  // Stat row: Best Score | Wave | Peak Multiplier
  ctx.shadowBlur = 0;
  const statY = cy + 68;
  const isNewBest = world.score > 0 && world.score >= world.bestScore;
  const stats = [
    { label: isNewBest ? 'NEW BEST!' : 'BEST SCORE', value: formatScore(world.bestScore), color: isNewBest ? '#ffe047' : '#eef7ff' },
    { label: 'WAVE REACHED', value: `WAVE ${world.wave}`, color: '#ff8fe8' },
    { label: 'PEAK CHAIN', value: `x${world.peakMultiplier}`, color: '#ffe047' },
  ];
  stats.forEach((st, idx) => {
    const sx = cx + (idx - 1) * 168;
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = '700 12px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText(st.label, sx, statY - 14);
    ctx.fillStyle = st.color;
    ctx.font = '900 22px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText(st.value, sx, statY + 12);
  });

  // Restart CTA
  ctx.fillStyle = 'rgba(56, 246, 255, 0.16)';
  ctx.strokeStyle = '#38f6ff';
  ctx.shadowColor = '#38f6ff';
  ctx.shadowBlur = 18;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(cx - 190, cy + 124, 380, 52, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 21px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('PRESS R TO RESTART', cx, cy + 150);

  ctx.restore();
}
