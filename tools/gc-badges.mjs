// Draws Crumble's Game Center achievement badges: one 1024x1024 RGB PNG per goal rung (35), and a contact sheet.
//   node tools/gc-badges.mjs                              # draws them into tools/out/gc-badges/, touches nothing online
//   node tools/gc-badges.mjs --out ~/Desktop/badges       # somewhere else
//   node tools/gc-badges.mjs --only chal.1,chal.5,chal.15 # just these rungs (family.number)
//   ASC_KEY_ID=... ASC_ISSUER_ID=... ASC_KEY_FILE=~/AuthKey_XXXX.p8 node tools/gc-badges.mjs --upload [--only ...] [--replace]
// --upload sends the drawn PNGs to App Store Connect as the en-US achievement images. Run it only after the contact
// sheet has been looked at, and after tools/gc-setup.mjs has made the achievements and their en-US localizations.
// It skips an achievement that already has an image unless --replace is given. Without --upload nothing goes online
// except the one font download below.
// One family = one motif and one gem colour (the eight GEMS of js/worlds.js); the rung's own number sits on the badge
// and the pips under the motif show which rung of the ladder it is. The tiles and the star are drawn by the game's
// own jewelTile() and drawStar() from js/render.js, read from the source so the badges follow the game's look.
// Apple: 1024x1024, RGB (no alpha), at least 72 ppi, PNG or JPEG. The PNGs here are written as 8-bit RGB at 72 ppi.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const OUT = path.resolve((opt('--out') || path.join(ROOT, 'tools/out/gc-badges')).replace(/^~(?=\/|$)/, os.homedir()));
const ONLY = opt('--only') ? new Set(opt('--only').split(',').map(s => s.trim())) : null;
const UPLOAD = argv.includes('--upload'), REPLACE = argv.includes('--replace');

/* ── what to draw: the goal ladders, the achievement ids and the game's drawing code, all read from js/ ── */
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const goalsSrc = read('js/goals.js'), renderSrc = read('js/render.js');
const FAMILIES = new Function('return ' + goalsSrc.match(/const GOAL_FAMILIES=(\[[\s\S]*?\n\]);/)[1])();
const ACH_PREFIX = read('js/native.js').match(/ach:id=>'([^']+)'/)[1];
const GEMS_SRC = read('js/worlds.js').match(/const GEMS=\[[\s\S]*?\];/)[0];
const CLAMP_SRC = read('js/shapes.js').match(/const clamp=.*;/)[0];
function grab(src, name) {                                 // a whole top-level function, by brace counting
  const i = src.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('js/render.js has no function ' + name + '()');
  for (let k = src.indexOf('{', i), d = 0; k < src.length; k++) {
    if (src[k] === '{') d++;
    else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1);
  }
  throw new Error('unbalanced ' + name);
}
const GAME_CODE = ['const dpr=1;', CLAMP_SRC, GEMS_SRC, ...['roundPath', 'newTile', 'starPath', 'drawStar', 'jewelTile'].map(n => grab(renderSrc, n))].join('\n');

const BADGES = [];
for (const f of FAMILIES) f.rungs.forEach((n, i) => {
  const key = f.id + '.' + n;
  if (!ONLY || ONLY.has(key)) BADGES.push({ fam: f.id, n, i, count: f.rungs.length, id: ACH_PREFIX + key, name: f.text(n) });
});
if (!BADGES.length) { console.error('Nothing to draw: --only matched no rung (use family.number, e.g. chal.5).'); process.exit(1); }

/* ── the game's font (Fredoka 700), as the game loads it; a plain bold face if it cannot be fetched ── */
async function fredoka() {
  try {
    const css = await (await fetch('https://fonts.googleapis.com/css2?family=Fredoka:wght@700&display=swap', {
      headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36' },
      signal: AbortSignal.timeout(15000) })).text();
    const url = css.match(/\/\* latin \*\/[^}]*?url\((https:[^)]+\.woff2)\)/)[1];
    return Buffer.from(await (await fetch(url, { signal: AbortSignal.timeout(15000) })).arrayBuffer()).toString('base64');
  } catch (e) { console.warn('Fredoka could not be fetched (' + (e.cause?.code || e.message) + '); using a system bold face.'); return null; }
}

/* ── PNG: 8-bit RGB (colour type 2), 72 ppi, from the canvas's RGBA ── */
const CRC = new Int32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n; });
const crc32 = b => { let c = -1; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4), crc = Buffer.alloc(4), td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  len.writeUInt32BE(data.length); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function pngRGB(rgba, w, h) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    const o = y * (w * 3 + 1);                              // filter byte 0, then the row without alpha
    for (let x = 0; x < w; x++) { const s = (y * w + x) * 4, d = o + 1 + x * 3; raw[d] = rgba[s]; raw[d + 1] = rgba[s + 1]; raw[d + 2] = rgba[s + 2]; }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const phys = Buffer.alloc(9); phys.writeUInt32BE(2835, 0); phys.writeUInt32BE(2835, 4); phys[8] = 1;   // 72 ppi = 2835 px/m
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('pHYs', phys),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/* ── the drawing, run in the browser page ── */
function pageCode() {
  // family -> GEMS index (js/worlds.js): six tray colours, the golden-hand gold and the star gem; one each
  const THEME = { lines: 3, games: 4, combo: 1, sweeps: 2, stars: 7, days: 5, bonus: 0, chal: 6 };
  const S = 1024, C = 512, MY = 405;                            // canvas, centre, the motif's centre line
  const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;
  let FONT = 'Fredoka';

  function tile(x, cx, cy, size, g, rot = 0) {
    const t = jewelTile(size, g);
    x.save(); x.translate(cx, cy); x.rotate(rot);
    x.shadowColor = 'rgba(0,0,0,.4)'; x.shadowBlur = size * .12; x.shadowOffsetY = size * .05;
    x.drawImage(t, -size / 2, -size / 2, size, size); x.restore();
  }
  function sparkle(x, cx, cy, R, col = '#fff') {                 // a four-point glint
    x.beginPath();
    for (let k = 0; k < 8; k++) { const a = -Math.PI / 2 + k * Math.PI / 4, r = k % 2 ? R * .22 : R; x[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
    x.closePath(); x.fillStyle = col; x.fill();
  }
  function label(x, text, cx, cy, maxW, px, stroke) {
    let size = px; x.font = `700 ${size}px ${FONT}, "Trebuchet MS", Verdana, sans-serif`;
    const w = x.measureText(text).width; if (w > maxW) { size = Math.floor(px * maxW / w); x.font = `700 ${size}px ${FONT}, "Trebuchet MS", Verdana, sans-serif`; }
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    x.lineWidth = size * .14; x.strokeStyle = stroke; x.strokeText(text, cx, cy + size * .04);
    x.fillStyle = '#fff'; x.fillText(text, cx, cy + size * .04);
    return x.measureText(text).width;
  }

  const MOTIF = {
    lines(x, g) {                                                // a full row of gems, lit as it clears
      const sz = 136, n = 5, x0 = C - sz * (n - 1) / 2;
      const glow = x.createLinearGradient(C - 420, 0, C + 420, 0);
      glow.addColorStop(0, 'rgba(255,255,255,0)'); glow.addColorStop(.5, 'rgba(255,255,255,.55)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = glow; x.fillRect(C - 430, MY - sz * .75, 860, sz * 1.5);
      for (let k = 0; k < n; k++) tile(x, x0 + k * sz, MY, sz, g);
      sparkle(x, C + 300, MY - 105, 46); sparkle(x, C - 310, MY + 100, 30);
    },
    games(x, g) {                                                // a tray piece: the T
      const sz = 150;
      for (const [c, r] of [[-1, 0], [0, 0], [1, 0], [0, 1]]) tile(x, C + c * sz, MY - sz * .45 + r * sz, sz, g);
    },
    combo(x, g) {                                                // three clears in a row, each bigger
      [[-215, 85, 120, -.12], [-25, 5, 160, -.04], [200, -85, 205, .06]].forEach(([dx, dy, sz, rot]) => tile(x, C + dx, MY + dy, sz, g, rot));
      x.strokeStyle = 'rgba(255,255,255,.8)'; x.lineWidth = 16; x.lineCap = 'round';
      for (const [ax, ay] of [[-150, -60], [50, -150]]) { x.beginPath(); x.moveTo(C + ax - 40, MY + ay + 20); x.lineTo(C + ax, MY + ay - 20); x.lineTo(C + ax + 40, MY + ay + 20); x.stroke(); }
    },
    sweeps(x, g) {                                               // an empty board with a glint: the whole board cleared
      const n = 4, cell = 86, gap = 12, W = n * cell + (n - 1) * gap + 48, x0 = C - W / 2, y0 = MY - W / 2;
      x.save(); x.shadowColor = 'rgba(0,0,0,.4)'; x.shadowBlur = 30; x.shadowOffsetY = 12;
      roundPath(x, x0, y0, W, W, 40); x.fillStyle = hsl(g.h, g.s, 24); x.fill(); x.restore();
      roundPath(x, x0, y0, W, W, 40); x.lineWidth = 10; x.strokeStyle = hsl(g.h, g.s, 70); x.stroke();
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        roundPath(x, x0 + 24 + c * (cell + gap), y0 + 24 + r * (cell + gap), cell, cell, 16); x.fillStyle = 'rgba(255,255,255,.14)'; x.fill();
      }
      sparkle(x, C, MY, 150); sparkle(x, C + 150, MY - 140, 50); sparkle(x, C - 140, MY + 135, 36);
    },
    stars(x) {                                                   // the Adventure star
      x.save(); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 40; x.shadowOffsetY = 14;
      drawStar(x, C, MY + 10, 235, true); x.restore();
      sparkle(x, C - 270, MY - 150, 40); sparkle(x, C + 285, MY - 60, 30); sparkle(x, C + 230, MY + 175, 24);
    },
    days(x, g) {                                                 // a calendar page, one day marked with a gem
      const W = 420, H = 380, x0 = C - W / 2, y0 = MY - H / 2 + 10;
      x.save(); x.shadowColor = 'rgba(0,0,0,.4)'; x.shadowBlur = 36; x.shadowOffsetY = 14;
      roundPath(x, x0, y0, W, H, 44); x.fillStyle = hsl(g.h, 40, 96); x.fill(); x.restore();
      x.save(); roundPath(x, x0, y0, W, H, 44); x.clip(); x.fillStyle = hsl(g.h, g.s, 52); x.fillRect(x0, y0, W, 100); x.restore();
      for (const dx of [-110, 110]) { roundPath(x, C + dx - 16, y0 - 34, 32, 76, 16); x.fillStyle = hsl(g.h, 25, 88); x.fill(); x.lineWidth = 6; x.strokeStyle = hsl(g.h, g.s, 30); x.stroke(); }
      const cs = 70, gx = 18, gx0 = C - (4 * cs + 3 * gx) / 2, gy0 = y0 + 126;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
        if (r === 1 && c === 2) continue;
        roundPath(x, gx0 + c * (cs + gx), gy0 + r * (cs + 12), cs, cs, 14); x.fillStyle = hsl(g.h, 45, 86); x.fill();
      }
      tile(x, gx0 + 2 * (cs + gx) + cs / 2, gy0 + (cs + 12) + cs / 2, cs * 1.35, g);
    },
    bonus(x, g) {                                                // a gem with x2 on it
      tile(x, C, MY, 330, g);
      label(x, '×2', C, MY + 6, 260, 180, hsl(g.h, g.s, 24));
      sparkle(x, C + 200, MY - 170, 48); sparkle(x, C - 210, MY + 150, 32);
    },
    chal(x, g) {                                                 // a medal on a ribbon
      const my = MY + 40, R = 168;
      for (const s of [-1, 1]) {                                 // ribbon tails
        x.beginPath(); x.moveTo(C + s * 40, my - R + 10); x.lineTo(C + s * 190, my - R - 200); x.lineTo(C + s * 80, my - R - 200); x.lineTo(C - s * 50, my - R + 30); x.closePath();
        x.fillStyle = s < 0 ? hsl(344, 80, 52) : hsl(344, 80, 40); x.fill();
      }
      x.save(); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 36; x.shadowOffsetY = 14;
      const gr = x.createRadialGradient(C - 60, my - 70, 20, C, my, R);
      gr.addColorStop(0, hsl(g.h, g.s, 82)); gr.addColorStop(.6, hsl(g.h, g.s, 55)); gr.addColorStop(1, hsl(g.h - 10, g.s, 40));
      x.beginPath(); x.arc(C, my, R, 0, 7); x.fillStyle = gr; x.fill(); x.restore();
      x.beginPath(); x.arc(C, my, R - 6, 0, 7); x.lineWidth = 12; x.strokeStyle = hsl(g.h, g.s, 86); x.stroke();
      x.beginPath(); x.arc(C, my, R - 34, 0, 7); x.lineWidth = 5; x.strokeStyle = hsl(g.h - 8, g.s, 38, .6); x.stroke();
      drawStar(x, C, my + 6, 104, true);
    }
  };

  window.drawBadge = (b) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = S;
    const x = cv.getContext('2d'), g = GEMS[THEME[b.fam]];
    const h = g.star ? 248 : g.h, s = g.star ? 55 : Math.min(g.s, 85);    // the star gem is pale; its badge is a night sky
    const bg = x.createRadialGradient(C, 380, 40, C, C, 760);
    bg.addColorStop(0, hsl(h, s, g.gold ? 40 : 44)); bg.addColorStop(.7, hsl(h, s, 20)); bg.addColorStop(1, hsl(h, s, 12));
    x.fillStyle = bg; x.fillRect(0, 0, S, S);
    x.save(); x.globalAlpha = .07; x.fillStyle = '#fff';            // soft rays
    for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8; x.beginPath(); x.moveTo(C, C); x.arc(C, C, 760, a, a + Math.PI / 16); x.closePath(); x.fill(); }
    x.restore();
    x.beginPath(); x.arc(C, C, 482, 0, 7); x.lineWidth = 26; x.strokeStyle = hsl(h, s, 66); x.stroke();
    x.beginPath(); x.arc(C, C, 456, 0, 7); x.lineWidth = 5; x.strokeStyle = 'rgba(255,255,255,.35)'; x.stroke();
    MOTIF[b.fam](x, g);
    const pip = 42, px0 = C - pip * (b.count - 1) / 2;           // which rung of the ladder: filled pips
    for (let k = 0; k < b.count; k++) {
      x.beginPath(); x.arc(px0 + k * pip, 655, 12, 0, 7);
      x.fillStyle = k <= b.i ? '#fff' : 'rgba(255,255,255,.25)'; x.fill();
    }
    x.font = `700 200px ${FONT}, "Trebuchet MS", Verdana, sans-serif`;
    const text = String(b.n), tw = Math.min(470, x.measureText(text).width), pw = Math.max(250, tw + 130);
    roundPath(x, C - pw / 2, 700, pw, 186, 93); x.fillStyle = 'rgba(0,0,0,.32)'; x.fill();
    x.lineWidth = 6; x.strokeStyle = hsl(h, s, 66, .8); x.stroke();
    label(x, text, C, 793, 470, 200, hsl(h, s, 18));
    window.__last = cv;
    const px = x.getImageData(0, 0, S, S).data; let bin = '';                // RGBA as base64: much quicker to hand over than an array
    for (let k = 0; k < px.length; k += 0x8000) bin += String.fromCharCode.apply(null, px.subarray(k, k + 0x8000));
    return btoa(bin);
  };

  window.drawSheet = (list) => {                                 // the badges at normal size by family, then small and round
    const cell = 210, gap = 26, cols = 6, pad = 48, famIds = [...new Set(list.map(b => b.fam))];
    const smalls = [[96, 'round, 96 px'], [56, 'round, 56 px'], [36, 'round, 36 px']];
    const perRow = 18, smallRows = smalls.reduce((t, [sz]) => t + Math.ceil(list.length / perRow) * (sz + 14) + 46, 0);
    const W = pad * 2 + cols * cell + (cols - 1) * gap;
    const W2 = Math.max(W, pad * 2 + perRow * (96 + 14));
    const H = pad + famIds.length * (cell + 54) + 30 + smallRows + pad;
    const cv = document.createElement('canvas'); cv.width = W2; cv.height = H;
    const x = cv.getContext('2d');
    x.fillStyle = '#ECE8F2'; x.fillRect(0, 0, W2, H);
    x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillStyle = '#2A1444';
    let y = pad;
    for (const f of famIds) {
      list.filter(b => b.fam === f).forEach((b, k) => {
        const bx = pad + k * (cell + gap);
        x.drawImage(b.cv, bx, y, cell, cell);
        x.font = `700 17px ${FONT}, sans-serif`; x.fillStyle = '#2A1444'; x.textAlign = 'center';
        x.fillText(b.fam + '.' + b.n, bx + cell / 2, y + cell + 24);
      });
      y += cell + 54;
    }
    y += 30;
    for (const [sz, name] of smalls) {
      x.font = `700 20px ${FONT}, sans-serif`; x.fillStyle = '#2A1444'; x.textAlign = 'left';
      x.fillText('Under Game Center’s circular mask, ' + name, pad, y + 20); y += 36;
      list.forEach((b, k) => {
        const bx = pad + (k % perRow) * (sz + 14), by = y + Math.floor(k / perRow) * (sz + 14);
        x.save(); x.beginPath(); x.arc(bx + sz / 2, by + sz / 2, sz / 2, 0, 7); x.clip();
        x.imageSmoothingQuality = 'high'; x.drawImage(b.cv, bx, by, sz, sz); x.restore();
      });
      y += Math.ceil(list.length / perRow) * (sz + 14) + 10;
    }
    return cv.toDataURL('image/png').split(',')[1];
  };
  window.setFont = f => { FONT = f; };
}

/* ── draw ── */
fs.mkdirSync(OUT, { recursive: true });
const font = await fredoka();
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<!doctype html><meta charset=utf-8><body></body>');
await page.addScriptTag({ content: GAME_CODE + '\n(' + pageCode.toString() + ')();' });
if (font) await page.evaluate(async b64 => {
  const f = new FontFace('Fredoka', 'url(data:font/woff2;base64,' + b64 + ')', { weight: '700' });
  await f.load(); document.fonts.add(f);
}, font);
else await page.evaluate(() => setFont('"Arial Black", "Helvetica Neue"'));
await page.evaluate(() => { window.__all = []; });
for (const b of BADGES) {
  const rgba = await page.evaluate(b => { const px = drawBadge(b); __all.push({ ...b, cv: __last }); return px; }, b);
  b.file = path.join(OUT, b.id + '.png');
  fs.writeFileSync(b.file, pngRGB(Buffer.from(rgba, 'base64'), 1024, 1024));
  console.log('  ' + path.basename(b.file) + '  "' + b.name + '"');
}
const sheet = await page.evaluate(() => drawSheet(__all));
fs.writeFileSync(path.join(OUT, 'contact-sheet.png'), Buffer.from(sheet, 'base64'));
await browser.close();
console.log(`${BADGES.length} badges and contact-sheet.png in ${OUT}`);
if (!UPLOAD) process.exit(0);

/* ── upload to App Store Connect (only with --upload) ──
   POST /v2/gameCenterAchievementImages for the en-US localization, PUT the bytes to each returned upload operation,
   then PATCH uploaded: true and wait for Apple to process it. The API helper is the same as in tools/gc-setup.mjs. */
const { ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_FILE } = process.env;
if (!ASC_KEY_ID || !ASC_ISSUER_ID || !ASC_KEY_FILE) { console.error('Set ASC_KEY_ID, ASC_ISSUER_ID and ASC_KEY_FILE to upload.'); process.exit(1); }
const key = fs.readFileSync(ASC_KEY_FILE.replace(/^~/, os.homedir()), 'utf8');
const b64u = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
function token() {
  const now = Math.floor(Date.now() / 1000);
  const head = b64u({ alg: 'ES256', kid: ASC_KEY_ID, typ: 'JWT' });
  const body = b64u({ iss: ASC_ISSUER_ID, iat: now, exp: now + 15 * 60, aud: 'appstoreconnect-v1' });
  return head + '.' + body + '.' + crypto.sign('sha256', Buffer.from(head + '.' + body), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url');
}
const HOST = 'https://api.appstoreconnect.apple.com';
async function api(method, url, data, tries = method === 'GET' ? 4 : 1) {
  let res;
  try {
    res = await fetch(url.startsWith('http') ? url : HOST + url, { method, headers: { Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json' },
      body: data ? JSON.stringify({ data }) : undefined, signal: AbortSignal.timeout(60000) });
  } catch (e) {
    if (tries > 1) { await new Promise(r => setTimeout(r, 3000)); return api(method, url, data, tries - 1); }
    throw new Error(`${method} ${url} -> no answer (${e.cause?.code || e.name}). Run again; finished images are skipped.`);
  }
  if (res.status >= 500 && tries > 1) { await new Promise(r => setTimeout(r, 3000)); return api(method, url, data, tries - 1); }
  const text = await res.text(), json = text ? JSON.parse(text) : {};
  if (!res.ok) throw new Error(`${method} ${url} -> ${res.status}: ${(json.errors || []).map(e => e.detail || e.title).join('; ') || text}`);
  return json;
}
async function all(url) { const out = []; let next = url; while (next) { const j = await api('GET', next); out.push(...j.data); next = j.links && j.links.next; } return out; }

const app = (await api('GET', '/v1/apps?filter[bundleId]=win.crumble.app')).data[0];
if (!app) { console.error('No app record for win.crumble.app.'); process.exit(1); }
const detail = (await api('GET', `/v1/apps/${app.id}/gameCenterDetail`)).data;
const have = new Map((await all(`/v1/gameCenterDetails/${detail.id}/gameCenterAchievements?limit=200`)).map(d => [d.attributes.vendorIdentifier, d.id]));
for (const b of BADGES) {
  if (!have.has(b.id)) { console.log('skip ' + b.id + ': no such achievement yet (run tools/gc-setup.mjs first)'); continue; }
  const loc = (await all(`/v1/gameCenterAchievements/${have.get(b.id)}/localizations`)).find(l => l.attributes.locale === 'en-US');
  if (!loc) { console.log('skip ' + b.id + ': no en-US localization yet (run tools/gc-setup.mjs first)'); continue; }
  const old = (await api('GET', `/v1/gameCenterAchievementLocalizations/${loc.id}/gameCenterAchievementImage`).catch(() => ({ data: null }))).data;
  if (old && !REPLACE) { console.log(b.id + ' already has an image'); continue; }
  if (old) await api('DELETE', `/v2/gameCenterAchievementImages/${old.id}`);
  const bytes = fs.readFileSync(b.file), fileName = path.basename(b.file);
  const img = (await api('POST', '/v2/gameCenterAchievementImages', { type: 'gameCenterAchievementImages',
    attributes: { fileName, fileSize: bytes.length },
    relationships: { gameCenterAchievementLocalization: { data: { type: 'gameCenterAchievementLocalizations', id: loc.id } } } })).data;
  for (const op of img.attributes.uploadOperations || []) {
    const headers = Object.fromEntries((op.requestHeaders || []).map(h => [h.name, h.value]));
    const res = await fetch(op.url, { method: op.method, headers, body: bytes.subarray(op.offset, op.offset + op.length), signal: AbortSignal.timeout(120000) });
    if (!res.ok) throw new Error(`upload ${fileName} part at ${op.offset} -> ${res.status}`);
  }
  await api('PATCH', `/v2/gameCenterAchievementImages/${img.id}`, { type: 'gameCenterAchievementImages', id: img.id, attributes: { uploaded: true } });
  let state = '';
  for (let k = 0; k < 20 && !/COMPLETE|FAILED/.test(state); k++) {
    await new Promise(r => setTimeout(r, 3000));
    state = (await api('GET', `/v2/gameCenterAchievementImages/${img.id}`)).data.attributes.assetDeliveryState?.state || '';
  }
  console.log(b.id + ' image ' + (state || 'sent, still processing'));
  if (state === 'FAILED') process.exit(1);
}
console.log('Done.');
