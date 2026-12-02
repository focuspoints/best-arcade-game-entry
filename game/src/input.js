// Keyboard and pointer input controller with logical canvas coordinate mapping.

import { ARENA } from './config.js';

export function createInputController(canvas, callbacks = {}) {
  const keys = new Set();
  const pointer = {
    x: ARENA.width * 0.65,
    y: ARENA.height * 0.5,
    down: false,
    active: false,
  };

  const PREVENT_SCROLL_KEYS = new Set([
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'Space',
  ]);

  function mapClientToArena(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = (clientX - rect.left) / rect.width;
    const ny = (clientY - rect.top) / rect.height;
    pointer.x = Math.max(0, Math.min(ARENA.width, nx * ARENA.width));
    pointer.y = Math.max(0, Math.min(ARENA.height, ny * ARENA.height));
    pointer.active = true;
  }

  function handleKeyDown(event) {
    const code = event.code;
    if (PREVENT_SCROLL_KEYS.has(code)) {
      event.preventDefault();
    }

    const wasDown = keys.has(code);
    keys.add(code);

    if (!wasDown) {
      if (code === 'KeyR' && callbacks.onRestart) {
        callbacks.onRestart();
      } else if (code === 'KeyM' && callbacks.onToggleMute) {
        callbacks.onToggleMute();
      } else if ((code === 'Space' || code === 'Enter') && callbacks.onPrimaryAction) {
        callbacks.onPrimaryAction();
      }
    }
  }

  function handleKeyUp(event) {
    keys.delete(event.code);
  }

  function handlePointerMove(event) {
    mapClientToArena(event.clientX, event.clientY);
  }

  function handlePointerDown(event) {
    if (event.button !== 0) return;
    mapClientToArena(event.clientX, event.clientY);
    pointer.down = true;
    if (callbacks.onPointerStart) {
      callbacks.onPointerStart(pointer.x, pointer.y);
    }
  }

  function handlePointerUp(event) {
    if (event.button === 0) {
      pointer.down = false;
    }
  }

  function handleBlur() {
    keys.clear();
    pointer.down = false;
  }

  function getMoveVector() {
    let x = 0;
    let y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.SQRT2;
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  function isFiring() {
    return pointer.down || keys.has('Space');
  }

  window.addEventListener('keydown', handleKeyDown, { passive: false });
  window.addEventListener('keyup', handleKeyUp);
  window.addEventListener('blur', handleBlur);
  canvas.addEventListener('pointermove', handlePointerMove);
  canvas.addEventListener('pointerdown', handlePointerDown);
  window.addEventListener('pointerup', handlePointerUp);

  function destroy() {
    window.removeEventListener('keydown', handleKeyDown);
    window.removeEventListener('keyup', handleKeyUp);
    window.removeEventListener('blur', handleBlur);
    canvas.removeEventListener('pointermove', handlePointerMove);
    canvas.removeEventListener('pointerdown', handlePointerDown);
    window.removeEventListener('pointerup', handlePointerUp);
  }

  return {
    keys,
    pointer,
    getMoveVector,
    isFiring,
    destroy,
  };
}
