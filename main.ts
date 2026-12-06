// The entrypoint the grader runs (Node 22, standard library only): the game is this
// directory's game/ folder — plain static files a desktop browser loads offline — plus
// screenshots/ beside it. This program copies both into the output directory and writes
// /output/dossier.json, the summary the judge reads, using the vendored make.fun library.
// It refuses loudly, listing every broken cap, instead of handing in a bad entry.
//
// Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Serve the game for a play-test with `node serve.ts`, then open http://localhost:8080.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { lstatSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  buildDossier,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps (from the kit's reference/gate.json): only text_max_bytes shapes
// the dossier's bytes; the rest refuse an entry the scorer would refuse — more than 4
// screenshots or one over 256 KiB, more than 993 files in game/ or 48 MiB of game files
// in all, or a path under game/ over 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  const gameFiles = readdirSync(join(out, 'game'), { recursive: true }).length;
  const shotFiles = readdirSync(join(out, 'screenshots')).length;
  console.log(`dossier.json written to ${join(out, 'dossier.json')} (game/: ${gameFiles} entries, screenshots/: ${shotFiles} images)`);
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  console.error('main.ts: no dossier.json written — this entry would be refused:');
  for (const line of checkOutput(out, caps)) console.error(`  ${line}`);
  console.error(`(buildDossier stopped at the first it met: ${error.message})`);
  process.exitCode = 1;
}

/**
 * Every rule the output tree breaks, one line each. Walks game/ and screenshots/ the way
 * buildDossier walks them, measuring the same caps, so a local run shows the whole list
 * instead of only the first refusal.
 */
function checkOutput(dir: string, limits: DossierCaps): string[] {
  const problems: string[] = [];
  const format = (value: number): string => value.toLocaleString('en-US');

  const gameDir = join(dir, 'game');
  let gameEntries = 0;
  let gameBytes = 0;
  let indexBytes = -1;
  const walk = (path: string, rel: string) => {
    let children;
    try {
      children = readdirSync(path, { withFileTypes: true });
    } catch {
      problems.push(`dossier: ${rel} cannot be read`);
      return;
    }
    for (const child of children) {
      const childRel = rel === '' ? child.name : `${rel}/${child.name}`;
      if (Buffer.byteLength(childRel) > (limits.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)) {
        problems.push(`dossier cap: game/${childRel} is a path of ${format(Buffer.byteLength(childRel))} bytes (max ${format(limits.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)})`);
      }
      gameEntries += 1;
      const childPath = join(path, child.name);
      const stat = lstatSync(childPath);
      if (stat.isDirectory()) walk(childPath, childRel);
      else if (stat.isFile()) {
        gameBytes += stat.size;
        if (childRel === 'index.html') indexBytes = stat.size;
      } else {
        problems.push(`dossier: game/${childRel} is a symbolic link or special file (game/ holds plain files and directories only)`);
      }
    }
  };
  if (!existsSync(gameDir)) {
    problems.push('dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)');
  } else {
    walk(gameDir, '');
    if (gameEntries > (limits.game_max_files ?? Infinity)) {
      problems.push(`dossier cap: game/ has ${format(gameEntries)} files and directories (max ${format(limits.game_max_files ?? 0)})`);
    }
    if (gameBytes > (limits.game_max_bytes ?? Infinity)) {
      problems.push(`dossier cap: game/'s files come to ${format(gameBytes)} bytes (max ${format(limits.game_max_bytes ?? 0)})`);
    }
    if (indexBytes === -1) problems.push("dossier: game/index.html is missing (the page a browser opens, at game/'s root)");
    else if (indexBytes > INDEX_HTML_MAX_BYTES) problems.push(`dossier cap: game/index.html is ${format(indexBytes)} bytes (max ${format(INDEX_HTML_MAX_BYTES)})`);
  }

  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(limits.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(limits.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!existsSync(shotsDir)) {
    problems.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort();
    if (shots.length === 0) problems.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) problems.push(`dossier cap: screenshots/ has ${format(shots.length)} files (max ${format(maxShots)}): ${shots.join(', ')}`);
    for (const name of shots) {
      const stat = lstatSync(join(shotsDir, name));
      if (stat.size > maxShotBytes) problems.push(`dossier cap: screenshots/${name} is ${format(stat.size)} bytes (max ${format(maxShotBytes)})`);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) problems.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
  }
  return problems;
}
