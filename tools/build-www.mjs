// Copies the game into www/, the folder Capacitor wraps into the iPhone app (webDir in capacitor.config.json).
//   npm run build:www
// The web build is unchanged: GitHub Pages still serves the repo root. www/ is generated and git-ignored.
// sw.js is left out on purpose: the app ships its files inside, so it has nothing to cache or update
// (js/update.js already does nothing outside http/https).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'www');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT);
const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const assets = JSON.parse(sw.match(/const ASSETS=(\[.*?\]);/s)[1]).filter(a => a !== './');
for (const a of [...assets, 'music']) {                       // the precache list (the game, its font in fonts/) + the lazily fetched music folder
  fs.cpSync(path.join(ROOT, a), path.join(OUT, a), { recursive: true });
}
// the commit this build was made from, for the drag log's header (js/config.js keeps 'dev' in the repository)
try {
  const sha = execSync('git rev-parse --short HEAD', { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  const cfg = path.join(OUT, 'js/config.js');
  if (/^[0-9a-f]+$/.test(sha)) fs.writeFileSync(cfg, fs.readFileSync(cfg, 'utf8').replace("BUILD_SHA:      'dev'", `BUILD_SHA:      '${sha}'`));
} catch (e) {}
console.log(`www/ built: ${assets.length} files + music/`);
