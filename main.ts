// Astral Atlas — the entry program (Node 22, standard library only).
//
// It hands the game in: it copies game/ and screenshots/ from this repository
// into the output directory and writes output/dossier.json with buildDossier
// from vendor/makefun-game.ts, the kit's own library, unchanged.
//
// The output directory itself is never removed and its own permissions are
// never touched: the grader owns that directory and runs as another user.
// Only the contents inside it are cleared and rebuilt, every file readable
// by everyone (0644) and every directory the same (0755), so the run is
// deterministic: run it twice and the bytes come out identical.

import { buildDossier } from './vendor/makefun-game.ts';
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

process.umask(0o022);

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

// Empty the output directory without deleting it and without touching
// its own mode: remove each entry inside, deepest first, in sorted order.
function emptyOutputDirectory(dir) {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true, mode: 0o755 });
    return;
  }
  if (!statSync(dir).isDirectory()) {
    throw new Error(`output path is not a directory: ${dir}`);
  }
  for (const name of readdirSync(dir).sort()) {
    rmSync(join(dir, name), { recursive: true, force: true });
  }
}

// Copy one tree, entries in sorted order, files 0644 and directories 0755.
function copyTree(source, target) {
  mkdirSync(target, { recursive: true, mode: 0o755 });
  chmodSync(target, 0o755);
  for (const name of readdirSync(source).sort()) {
    const from = join(source, name);
    const to = join(target, name);
    const info = statSync(from);
    if (info.isDirectory()) {
      copyTree(from, to);
    } else if (info.isFile()) {
      cpSync(from, to);
      chmodSync(to, 0o644);
    } else {
      throw new Error(`unsupported entry in ${source}: ${name}`);
    }
  }
}

const gameSource = join(repoRoot, 'game');
const shotsSource = join(repoRoot, 'screenshots');
if (!existsSync(gameSource) || !statSync(gameSource).isDirectory()) {
  throw new Error(`game/ is missing from the repository: ${gameSource}`);
}
if (!existsSync(shotsSource) || !statSync(shotsSource).isDirectory()) {
  throw new Error(`screenshots/ is missing from the repository: ${shotsSource}`);
}

emptyOutputDirectory(outDir);
copyTree(gameSource, join(outDir, 'game'));
copyTree(shotsSource, join(outDir, 'screenshots'));

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
const dossierPath = join(outDir, 'dossier.json');
writeFileSync(dossierPath, dossier);
chmodSync(dossierPath, 0o644);

const gameFiles = readdirSync(join(outDir, 'game')).sort();
const shotFiles = readdirSync(join(outDir, 'screenshots')).sort();
console.log(`astral-atlas: wrote ${outDir}`);
console.log(`  game/: ${gameFiles.join(', ')}`);
console.log(`  screenshots/: ${shotFiles.join(', ')}`);
console.log(`  dossier.json: ${dossier.length} bytes`);
