// Lexichain hand-in program. Copies the repository's game/ and
// screenshots/ into the output directory and writes dossier.json there
// with the vendored make.fun library, under this competition's gate caps.
// The output directory is a mounted volume in the grader: it is created
// when missing and only its contents are cleared, never the directory
// itself. Nothing here depends on time or randomness, so two runs write
// identical bytes.

import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// This competition's gate caps (best-game-01 gate.json): the dossier text
// holds at most 160 KiB, screenshots at most 4 files of 256 KiB, game/ at
// most 993 entries and 48 MiB, paths at most 1,000 UTF-8 bytes.
const GATE_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function clearContents(dir: string): void {
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function copyTree(from: string, to: string): number {
  mkdirSync(to, { recursive: true });
  let copied = 0;
  const entries = readdirSync(from).sort();
  for (const entry of entries) {
    const source = join(from, entry);
    const target = join(to, entry);
    if (statSync(source).isDirectory()) {
      copied += copyTree(source, target);
    } else {
      copyFileSync(source, target);
      copied += 1;
    }
  }
  return copied;
}

function handIn(): void {
  // Fail loudly before touching the output when the hand-in is incomplete,
  // rather than writing a dossier the gate would refuse anyway.
  if (!existsSync(join(repoRoot, 'game', 'index.html'))) {
    throw new Error('lexichain: game/index.html is missing');
  }
  if (!existsSync(join(repoRoot, 'screenshots'))) {
    throw new Error('lexichain: screenshots/ is missing');
  }
  mkdirSync(outputDir, { recursive: true });
  clearContents(outputDir);
  const gameFiles = copyTree(join(repoRoot, 'game'), join(outputDir, 'game'));
  const shots = copyTree(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'));
  const dossier = buildDossier(outputDir, GATE_CAPS);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`lexichain: handed in ${gameFiles} game files, ${shots} screenshots, dossier ${dossier.length} bytes`);
}

handIn();
