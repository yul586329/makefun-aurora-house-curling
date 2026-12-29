// Aurora House Curling — hand-in program (Node 22, standard library only).
// Copies game/ and screenshots/ beside this file into the output directory
// (/output in the grader, MAKEFUN_OUTPUT_DIR locally) and writes dossier.json
// with the vendored make.fun library, byte for byte as the gate rebuilds it.
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps the scorer applies: dossier text budget, at most 4 screenshots of
// 256 KiB each, and the game/ tree limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Pre-flight: fail early and name the culprit instead of letting the dossier
// builder reject the whole hand-in. The four screenshot scenes are fixed by
// shots.json (play / aim / sweep / end); each must be a real JPEG under the
// per-image cap, and the game must have its index.html entry page.
const EXPECTED_SHOTS = ['1-play.jpg', '2-aim.jpg', '3-sweep.jpg', '4-end.jpg'];
function preflight(): void {
  const problems: string[] = [];
  if (!existsSync(join(here, 'game', 'index.html'))) problems.push('game/index.html is missing');
  for (const name of EXPECTED_SHOTS) {
    const path = join(here, 'screenshots', name);
    if (!existsSync(path)) { problems.push(`screenshots/${name} is missing`); continue; }
    const size = statSync(path).size;
    if (size === 0) problems.push(`screenshots/${name} is empty`);
    if (size > caps.screenshots.max_bytes) problems.push(`screenshots/${name} is ${size} bytes, over the ${caps.screenshots.max_bytes} cap`);
    const head = readFileSync(path).subarray(0, 3);
    if (!(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) problems.push(`screenshots/${name} is not a JPEG (bad magic bytes)`);
  }
  if (problems.length > 0) {
    console.error('main.ts: pre-flight failed, nothing handed in:\n  - ' + problems.join('\n  - '));
    process.exit(1);
  }
}
preflight();

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const parsed = JSON.parse(new TextDecoder().decode(dossier)) as { images?: unknown[]; text?: string };
  if ((parsed.images?.length ?? 0) !== EXPECTED_SHOTS.length) {
    console.error(`main.ts: dossier holds ${parsed.images?.length ?? 0} screenshots, expected ${EXPECTED_SHOTS.length}`);
    process.exitCode = 1;
  } else {
    console.log(
      `Aurora House Curling handed in: game/ + ${parsed.images?.length ?? 0} screenshots, ` +
      `dossier.json ${dossier.byteLength} bytes (${parsed.text?.length ?? 0} chars of source outline) -> ${out}`,
    );
    // Feature / controls summary for whoever runs the hand-in. Console only:
    // dossier.json must stay byte-identical to buildDossier's output, so no
    // extra fields may be added to it.
    console.log([
      '  Match: Crimson (you) vs Glacier AI, 4 ends, 8 stones each, hammer passes on a score, extra end if tied.',
      '  Aim: mouse (Left/Right fine-tune) · Weight: Up/Down or hold+release SPACE/mouse · Turn: A/D (late curl).',
      '  Sweep: hold S / SPACE / mouse while the stone runs — cuts friction and curl, polishes a trail in the ice.',
      '  Ice: 1/2/3 = Club/Provincial/World · P pause · M mute · R restart. AI tests draws, guards and take-outs on the same physics.',
    ].join('\n'));
  }
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error('main.ts: no dossier.json written:', err.message);
  process.exitCode = 1;
}
