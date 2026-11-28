// Driftstone Isle hands itself in from here (Node, standard library only). The game is the static
// game/ folder beside this file: index.html, its ES modules and the vendored three.js build, with
// no build step and nothing loaded from the network. This program copies game/ and screenshots/ to
// the output directory and writes dossier.json there with make.fun's own library, so the judge reads
// the same files a browser does.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//   node serve.ts          # play it at http://localhost:8080
//
// Screenshots are the four staged scenes in shots.json (?shot=title|play|twist|goal&seed=7).

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });

// The game, exactly as it is served: one copy, no rewriting of any file.
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });

// The four screenshots, the first by name the cover.
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps, so the dossier is the one it would build: text that fits 160 KiB, at most
// four screenshots of 256 KiB each, at most 993 files under game/ in 48 MiB, and game/ paths that
// fit 1000 bytes.
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);
