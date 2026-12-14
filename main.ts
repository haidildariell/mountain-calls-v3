// main.ts — hand-in for The Ninth Bell of the Pass.
// Copies game/ and screenshots/ to the output directory (MAKEFUN_OUTPUT_DIR
// or /output) and writes dossier.json with the kit's vendored library.
// Output first: the output copy is the job; any local convenience copy is
// best-effort inside try/catch so a read-only repo still exits 0.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn(target: string): void {
  mkdirSync(target, { recursive: true });
  cpSync(join(here, 'game'), join(target, 'game'), { recursive: true });
  mkdirSync(join(target, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(target, 'screenshots'), { recursive: true });
  }
  writeFileSync(join(target, 'dossier.json'), buildDossier(target, caps));
}

try {
  handIn(out);
  console.log(`hand-in written to ${out} (game/, screenshots/, dossier.json)`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}

// Local hand-in log beside the repo — convenience only, never fatal.
try {
  writeFileSync(join(here, 'hand-in.log'), `hand-in ok -> ${out}\n`);
} catch {
  // Read-only repo: the real hand-in above already landed.
}
