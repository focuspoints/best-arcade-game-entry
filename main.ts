// NEON BLOOM make.fun submission entrypoint (Node 22 stdlib only).

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const COMPETITION_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTreeClean(sourceDir: string, targetDir: string): void {
  if (existsSync(targetDir)) {
    rmSync(targetDir, { recursive: true, force: true });
  }
  mkdirSync(targetDir, { recursive: true });
  if (!existsSync(sourceDir)) return;
  cpSync(sourceDir, targetDir, {
    recursive: true,
    filter(src: string): boolean {
      const base = src.split(/[\\/]/).pop() ?? '';
      return base !== '.DS_Store';
    },
  });
}

function exportEntry(): void {
  mkdirSync(OUTPUT_DIR, { recursive: true });

  const gameSrc = join(REPO_ROOT, 'game');
  const shotsSrc = join(REPO_ROOT, 'screenshots');
  const gameDst = join(OUTPUT_DIR, 'game');
  const shotsDst = join(OUTPUT_DIR, 'screenshots');

  if (!existsSync(gameSrc)) {
    console.error(`neon-bloom main.ts: missing game/ directory at ${gameSrc}`);
    process.exitCode = 1;
    return;
  }

  copyTreeClean(gameSrc, gameDst);
  copyTreeClean(shotsSrc, shotsDst);

  try {
    const dossierJson = buildDossier(OUTPUT_DIR, COMPETITION_CAPS);
    writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossierJson);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`neon-bloom main.ts: dossier validation failed: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

exportEntry();
