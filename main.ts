// Ember Clash — the hand-in program.
//
// Node 22, standard library only. It takes the finished game (the static
// files under game/ and the screenshots under screenshots/), copies both
// into the output directory the grader provides (/output, or
// $MAKEFUN_OUTPUT_DIR when run locally), and writes the dossier.json the
// judge reads, using the kit's vendored library. Run it twice and the two
// outputs are byte for byte the same.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync } from 'node:fs';
import { existsSync } from 'node:fs';
import { lstatSync } from 'node:fs';
import { mkdirSync } from 'node:fs';
import { readdirSync } from 'node:fs';
import { readFileSync } from 'node:fs';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Limits the sealed scorer enforces (from the kit's reference/gate.json).
// The text limit shapes how much source the dossier carries; the others
// reject an entry outright, so this program checks them up front and says
// which one failed instead of handing in a broken entry.
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

const problems = collectIssues(outputDir, CAPS);
if (problems.length > 0) {
  for (const p of problems) console.error(`main.ts: ${p}`);
  process.exitCode = 1;
} else {
  try {
    const dossier = buildDossier(outputDir, CAPS);
    writeFileSync(join(outputDir, 'dossier.json'), dossier);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: dossier refused: ${err.message}`);
    process.exitCode = 1;
  }
}

// Walk the copied tree with an explicit stack (no recursion) and return
// one plain-language problem per broken cap, so a local run can list them
// all at once. buildDossier would stop at the first; this lists the rest.
function collectIssues(root: string, caps: DossierCaps): string[] {
  const issues: string[] = [];
  const isDir = (p: string): boolean => {
    try { return lstatSync(p).isDirectory(); } catch { return false; }
  };

  const gameDir = join(root, 'game');
  if (!isDir(gameDir)) {
    issues.push('game/ is missing or is not a directory');
  } else {
    let totalEntries = 0;
    let totalBytes = 0;
    const stack: string[] = [''];
    while (stack.length > 0) {
      const rel = stack.pop() as string;
      const abs = join(gameDir, rel);
      for (const entry of readdirSync(abs, { withFileTypes: true })) {
        const childRel = rel === '' ? entry.name : `${rel}/${entry.name}`;
        totalEntries++;
        if (Buffer.byteLength(childRel) > caps.game_path_max_bytes) {
          issues.push(`game/${childRel}: path is longer than ${caps.game_path_max_bytes} bytes`);
        }
        const st = lstatSync(join(gameDir, childRel));
        if (entry.isDirectory()) stack.push(childRel);
        else if (st.isFile()) totalBytes += st.size;
        else issues.push(`game/${childRel}: not a plain file (link or special file)`);
      }
    }
    if (totalEntries > caps.game_max_files) {
      issues.push(`game/ holds ${totalEntries} entries, over the ${caps.game_max_files} cap`);
    }
    if (totalBytes > caps.game_max_bytes) {
      issues.push(`game/ is ${totalBytes} bytes, over the ${caps.game_max_bytes} byte cap`);
    }
    const indexPath = join(gameDir, 'index.html');
    if (!existsSync(indexPath)) issues.push('game/index.html is missing');
    else if (lstatSync(indexPath).size > 1048576) {
      issues.push('game/index.html is bigger than 1 MiB');
    }
  }

  const shotsDir = join(root, 'screenshots');
  if (!isDir(shotsDir)) {
    issues.push('screenshots/ is missing or is not a directory');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length < 3) issues.push(`screenshots/ holds ${shots.length} images, need 3 or 4`);
    if (shots.length > caps.screenshots.max) {
      issues.push(`screenshots/ holds ${shots.length} images, over the ${caps.screenshots.max} cap`);
    }
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const shotPath = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        issues.push(`screenshots/${name}: name has a character the gate does not allow`);
      }
      if (lstatSync(shotPath).size > caps.screenshots.max_bytes) {
        issues.push(`screenshots/${name} is bigger than 256 KiB`);
      }
      const head = readFileSync(shotPath).subarray(0, 8);
      const isPng = head.equals(pngMagic);
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) issues.push(`screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  return issues;
}
