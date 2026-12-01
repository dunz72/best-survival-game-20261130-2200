// Emberwood — the hand-in program (Node 22, standard library only). It copies
// game/ and screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library. The game itself is plain static files under game/; this
// program only moves files and asks the library to describe them.
//
// Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Pre-flight: walk game/ and screenshots/ and list every gate problem at once
// (buildDossier stops at its first refusal, so a local run is where you read
// them all before you submit). Returns one line per problem, empty when clean.
function preflightProblems(): string[] {
  const found: string[] = [];
  const walk = (dir: string, rel: string): { files: number; bytes: number } => {
    let files = 0;
    let bytes = 0;
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = rel === '' ? e.name : `${rel}/${e.name}`;
      const st = lstatSync(join(dir, e.name));
      if (!st.isFile() && !st.isDirectory()) {
        found.push(`game/${p} is a link or special file (game/ holds plain files only)`);
        continue;
      }
      if (st.isDirectory()) {
        const sub = walk(join(dir, e.name), p);
        files += sub.files;
        bytes += sub.bytes;
      } else {
        files++;
        bytes += st.size;
        if (Buffer.byteLength(p) > 1000) found.push(`game/${p} is a path over 1000 bytes`);
      }
    }
    return { files, bytes };
  };
  const gameDir = join(here, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) found.push('game/index.html is missing');
  else if (lstatSync(join(gameDir, 'index.html')).size > 1024 * 1024) found.push('game/index.html is over 1 MiB');
  const tree = walk(gameDir, '');
  if (tree.files > 993) found.push(`game/ holds ${tree.files} files (max 993)`);
  if (tree.bytes > 48 * 1024 * 1024) found.push(`game/ is ${tree.bytes} bytes (max 48 MiB)`);
  const shotsDir = join(here, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort()
    : [];
  if (shots.length === 0) found.push('screenshots/ holds no image');
  if (shots.length > 4) found.push(`screenshots/ holds ${shots.length} files (max 4)`);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shots) {
    const path = join(shotsDir, name);
    const head = readFileSync(path).subarray(0, 8);
    if (lstatSync(path).size > 262144) found.push(`screenshots/${name} is over 256 KiB`);
    if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
      found.push(`screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  return found;
}

const problems = preflightProblems();
if (problems.length > 0) {
  console.error(`main.ts: pre-flight found ${problems.length} problem(s):\n${problems.map((p) => `  ${p}`).join('\n')}`);
  process.exitCode = 1;
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the others
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files in all,
// or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`dossier.json written (${caps.text_max_bytes} byte text cap)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
