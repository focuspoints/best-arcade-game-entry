// Arena geometry, visual palette, and core gameplay tuning for NEON BLOOM.

export const ARENA = {
  width: 1280,
  height: 800,
  margin: 44,
  gridSize: 64,
};

export const TIMING = {
  fixedStep: 1 / 60,
  maxDelta: 0.05,
  waveBannerDuration: 1.85,
  waveClearDuration: 1.75,
  hitstopDuration: 0.045,
};

export const PALETTE = {
  bgDeep: '#050713',
  bgMid: '#0a1026',
  gridLine: 'rgba(52, 92, 168, 0.14)',
  gridMajor: 'rgba(72, 160, 255, 0.22)',
  borderGlow: '#29d8ff',
  playerCore: '#ffffff',
  playerRim: '#38f6ff',
  playerTrail: '#00b4ff',
  bulletPlayer: '#6bffef',
  bulletRapid: '#ffe95c',
  bulletEnemy: '#ff3b7f',
  hudText: '#eef7ff',
  hudMuted: '#7e93bd',
  hudScore: '#66f7ff',
  hudMulti: '#ffe047',
  hudDanger: '#ff3d71',
  shieldGlow: '#48ff9b',
  bombGlow: '#ff9d2e',
};

export const PLAYER_CONFIG = {
  radius: 15,
  speed: 385,
  accel: 26,
  friction: 11,
  fireCooldown: 0.135,
  rapidCooldown: 0.068,
  bulletSpeed: 940,
  bulletRadius: 5,
  bulletLife: 1.25,
  startingLives: 3,
  maxLives: 5,
  invulnDuration: 2.1,
  muzzleOffset: 22,
};

export const SCORING = {
  maxMultiplier: 10,
  chainWindow: 3.4,
  closeRangeDist: 175,
  closeRangeBonusSteps: 2,
  normalKillSteps: 1,
  waveClearBase: 500,
  bossKillBonus: 2500,
  storageKey: 'neon_bloom_best_score_v1',
};

export const SPORE_TYPES = {
  drifter: {
    id: 'drifter',
    name: 'Drifter',
    sides: 4,
    radius: 17,
    speed: 132,
    hp: 1,
    score: 100,
    color: '#ff4fd8',
    core: '#ffd6f6',
    rotSpeed: 1.9,
  },
  dart: {
    id: 'dart',
    name: 'Dart',
    sides: 3,
    radius: 15,
    speed: 235,
    hp: 1,
    score: 160,
    color: '#ff962e',
    core: '#ffe8bd',
    rotSpeed: 0,
  },
  splitter: {
    id: 'splitter',
    name: 'Splitter',
    sides: 6,
    radius: 24,
    speed: 98,
    hp: 3,
    score: 260,
    color: '#b65cff',
    core: '#f0d9ff',
    rotSpeed: -1.1,
    splitCount: 2,
  },
  podling: {
    id: 'podling',
    name: 'Podling',
    sides: 3,
    radius: 11,
    speed: 205,
    hp: 1,
    score: 90,
    color: '#d988ff',
    core: '#ffffff',
    rotSpeed: 4.2,
  },
  sentinel: {
    id: 'sentinel',
    name: 'Sentinel',
    sides: 5,
    radius: 21,
    speed: 82,
    hp: 3,
    score: 320,
    color: '#ff3864',
    core: '#ffd1dc',
    rotSpeed: 1.3,
    fireRate: 2.35,
    bulletSpeed: 290,
  },
};

export const PICKUP_TYPES = {
  rapid: {
    id: 'rapid',
    label: 'RAPID FIRE',
    shortLabel: 'R',
    color: '#ffe95c',
    duration: 7.5,
    radius: 15,
  },
  shield: {
    id: 'shield',
    label: 'SHIELD',
    shortLabel: 'S',
    color: '#48ff9b',
    duration: 0,
    radius: 15,
  },
  bomb: {
    id: 'bomb',
    label: 'NOVA BOMB',
    shortLabel: 'B',
    color: '#ff8a2b',
    duration: 0,
    radius: 15,
    blastRadius: 420,
  },
};

export const BOSS_CONFIG = {
  interval: 5,
  coreRadius: 46,
  petalOrbit: 86,
  petalRadius: 21,
  basePetals: 6,
  baseCoreHp: 34,
  basePetalHp: 6,
  moveSpeed: 92,
  volleyInterval: 1.9,
  projectileSpeed: 285,
  colorCore: '#ff2e88',
  colorPetal: '#ff9e3d',
  colorShielded: '#5ef2ff',
};

export function createWavePlan(waveNumber) {
  const isBossWave = waveNumber % BOSS_CONFIG.interval === 0;
  if (isBossWave) {
    const tier = Math.floor(waveNumber / BOSS_CONFIG.interval);
    return {
      wave: waveNumber,
      isBoss: true,
      patternName: tier === 1 ? 'BLOOM SOVEREIGN' : `BLOOM SOVEREIGN MK.${tier}`,
      bossTier: tier,
      escortCount: 4 + tier * 2,
      spawnDelay: Math.max(0.65, 1.35 - tier * 0.12),
      queue: buildEscortQueue(4 + tier * 2, waveNumber),
    };
  }

  const patterns = [
    'PERIMETER DRIFT',
    'PINCER SURGE',
    'PRISM SWARM',
    'CROSSFIRE RING',
  ];
  const patternIndex = (waveNumber - 1) % patterns.length;
  const totalCount = Math.min(46, 9 + waveNumber * 4);
  const queue = [];

  for (let i = 0; i < totalCount; i++) {
    const mod = (i + waveNumber) % 10;
    let type = 'drifter';
    if (waveNumber >= 2 && (mod === 2 || mod === 7)) type = 'dart';
    if (waveNumber >= 3 && (mod === 4 || mod === 9)) type = 'splitter';
    if (waveNumber >= 4 && mod === 5) type = 'sentinel';
    if (waveNumber >= 6 && mod === 1) type = 'dart';
    if (waveNumber >= 7 && mod === 8) type = 'sentinel';
    queue.push(type);
  }

  return {
    wave: waveNumber,
    isBoss: false,
    patternName: patterns[patternIndex],
    patternIndex,
    spawnDelay: Math.max(0.24, 0.78 - waveNumber * 0.045),
    queue,
  };
}

function buildEscortQueue(count, waveNumber) {
  const list = [];
  for (let i = 0; i < count; i++) {
    if (i % 3 === 0) list.push('dart');
    else if (waveNumber >= 10 && i % 4 === 1) list.push('sentinel');
    else list.push('drifter');
  }
  return list;
}

