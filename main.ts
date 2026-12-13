// main.ts — hand-in program for THE TURNING MAZE (Node 22, stdlib only).
//
// The playable game lives in game/ as plain static files. This program
// stages that folder plus screenshots/ into the output directory and
// asks the vendored make.fun library to describe the result as a
// dossier, which is what the judge reads. Locally, MAKEFUN_OUTPUT_DIR
// stands in for the grader's /output.

import { cpSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const gameDir = join(repoRoot, 'game');
const shotsDir = join(repoRoot, 'screenshots');

// Fail loudly and early if the entry is not laid out as expected,
// rather than handing the grader an empty folder.
function requireDirectory(path: string, label: string): void {
  if (!existsSync(path) || !statSync(path).isDirectory()) {
    throw new Error(`expected ${label} directory at ${path}`);
  }
}

requireDirectory(gameDir, 'game');
if (!existsSync(join(gameDir, 'index.html'))) {
  throw new Error('game/index.html is missing; the game has no entry page');
}

mkdirSync(outputDir, { recursive: true });
cpSync(gameDir, join(outputDir, 'game'), { recursive: true });

const stagedShots = join(outputDir, 'screenshots');
mkdirSync(stagedShots, { recursive: true });
if (existsSync(shotsDir)) {
  cpSync(shotsDir, stagedShots, { recursive: true });
}

// The caps this bounty scores against: four screenshots of at most
// 256 KiB each, a bounded game folder, and a dossier text budget.
// Passing them here means this program refuses locally exactly where
// the scorer would refuse.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`dossier.json written to ${outputDir} (${dossier.length} bytes)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`no dossier written: ${err.message}`);
  process.exitCode = 1;
}
