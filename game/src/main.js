// Entry module for NEON BLOOM: boot, fixed-timestep loop, persistence, and screenshot hook.

import { ARENA, SCORING, TIMING } from './config.js';
import { createInputController } from './input.js';
import { createAudioEngine } from './audio.js';
import { createWorldState, startNewRun, stepWorld } from './world.js';
import { renderFrame } from './render.js';
import { getRequestedShot, stageShotScene } from './shots.js';

export function loadBestScore() {
  try {
    const raw = window.localStorage.getItem(SCORING.storageKey);
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
  } catch {
    return 0;
  }
}

export function saveBestScore(score) {
  try {
    window.localStorage.setItem(SCORING.storageKey, String(Math.floor(score)));
  } catch {
    // Ignore storage failures in private/sandboxed browsing contexts
  }
}

export function bootNeonBloom() {
  const canvas = document.getElementById('arena-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  canvas.width = ARENA.width;
  canvas.height = ARENA.height;

  const audio = createAudioEngine();
  const world = createWorldState(loadBestScore());
  let savedBest = world.bestScore;

  // Check if URL requests a staged frozen screenshot scene (?shot=action|bloom|gameover)
  const shotName = getRequestedShot();
  if (shotName) {
    const stagedInput = stageShotScene(world, shotName);
    renderFrame(ctx, world, stagedInput, audio);
    window.__NEON_BLOOM__ = { world, shotName };
    return;
  }

  function triggerStartOrRestart() {
    audio.unlock();
    startNewRun(world, audio);
  }

  const input = createInputController(canvas, {
    onRestart() {
      triggerStartOrRestart();
    },
    onToggleMute() {
      audio.toggleMute();
    },
    onPrimaryAction() {
      if (world.mode === 'title' || world.mode === 'gameover') {
        triggerStartOrRestart();
      } else {
        audio.unlock();
      }
    },
    onPointerStart() {
      audio.unlock();
      if (world.mode === 'title' || world.mode === 'gameover') {
        triggerStartOrRestart();
      }
    },
  });

  window.__NEON_BLOOM__ = { world, input, audio, restart: triggerStartOrRestart };

  let lastTs = performance.now();
  let accumulator = 0;

  function frame(now) {
    const elapsed = Math.min(TIMING.maxDelta, Math.max(0, (now - lastTs) / 1000));
    lastTs = now;
    accumulator += elapsed;

    while (accumulator >= TIMING.fixedStep) {
      stepWorld(world, input, audio, TIMING.fixedStep);
      accumulator -= TIMING.fixedStep;
    }

    if (world.bestScore > savedBest) {
      savedBest = world.bestScore;
      saveBestScore(savedBest);
    }

    renderFrame(ctx, world, input, audio);
    window.requestAnimationFrame(frame);
  }

  renderFrame(ctx, world, input, audio);
  window.requestAnimationFrame(frame);
}

bootNeonBloom();
