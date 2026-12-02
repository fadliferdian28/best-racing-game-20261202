// DUSTLINE GP — the entrypoint. Node 22, stdlib only. It copies the game and
// its screenshots into the output directory and writes the dossier there with
// the kit's buildDossier. It writes DIRECTLY to the final paths: no temp
// files, no staging, no dotfiles inside the output dir, and it never removes
// the output directory itself — it clears only the entries inside it.
// Two runs over the same repository write byte-identical output.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function clearInside(dir: string): void {
  // Remove only the entries inside the directory, never the directory.
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
    return;
  }
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function main(): void {
  const gameDir = join(here, 'game');
  const shotsDir = join(here, 'screenshots');
  if (!existsSync(gameDir)) throw new Error(`missing game/ in ${here}`);
  if (!existsSync(shotsDir)) throw new Error(`missing screenshots/ in ${here}`);

  clearInside(outDir);
  cpSync(gameDir, join(outDir, 'game'), { recursive: true });
  cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });

  const dossier = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`DUSTLINE GP handed in: ${outDir}`);
}

try {
  main();
} catch (err) {
  console.error(`main.ts failed: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}
