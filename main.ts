// Cinder Sigil — Tactics of the Ashen Vale: entry program for the
// best-turn-based-tactics-game-20261213-1600 bounty. The game itself is the
// static site under game/ (plain canvas, ES modules, no network); this
// program copies game/ and screenshots/ into the output directory and writes
// dossier.json with the vendored make.fun library so the judge can read a
// summary of the entry.
//
// Local run:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it:    serve game/ with any static server and open index.html.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: dossier text budget, at most 4 screenshots of 256 KiB,
// and the overall game tree limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntry(): void {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
}

function summarize(): string {
  const shots = readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.')).sort();
  const shotBytes = shots.reduce((sum, n) => sum + statSync(join(out, 'screenshots', n)).size, 0);
  const dossierBytes = statSync(join(out, 'dossier.json')).size;
  return [
    `Cinder Sigil entry written to ${out}`,
    `  screenshots: ${shots.length} (${shots.join(', ')}) totalling ${shotBytes} bytes`,
    `  dossier.json: ${dossierBytes} bytes`,
  ].join('\n');
}

try {
  copyEntry();
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(summarize());
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: buildDossier refuses this entry: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
