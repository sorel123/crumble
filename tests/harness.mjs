// Test harness: serves the game, opens it at an iPhone-sized viewport (or any of SIZES), and gives tests
// pointer-event input plus a read-only view of the game's state.
//
// No hook is added to the game itself. The game's state lives in top-level `let`/`const`
// bindings of classic scripts, which `page.evaluate` can read by name, so the tests look
// at `grid`, `tray`, `score`, `state` etc. directly and index.html stays free of test code.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.css': 'text/css', '.woff2': 'font/woff2', '.txt': 'text/plain' };

// `patches` lets a test change what the server returns for a path (e.g. pretend a new deploy):
//   srv.patches['/sw.js'] = text => text + '// v2'
export function serve() {
  const patches = {};
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.join(ROOT, rel === '/' ? 'index.html' : rel);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
    const type = TYPES[path.extname(file)] || 'application/octet-stream';
    if (patches[rel]) { res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' }); return res.end(patches[rel](fs.readFileSync(file, 'utf8'))); }
    res.writeHead(200, { 'content-type': type });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve({
    patches,
    url: `http://127.0.0.1:${server.address().port}/`,
    close: () => new Promise(r => server.close(r)),
  })));
}

// Seeded Math.random so a run of the game is repeatable (mulberry32).
const SEED_SCRIPT = seed => `(()=>{let a=${seed}>>>0;Math.random=()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};})();`;

// Screen sizes the game is checked at, in CSS points. The phones are what the older tests were written for;
// the iPads are portrait unless the name says otherwise (iPad mini, iPad Air 11-inch, iPad Pro 13-inch).
export const SIZES = {
  phone: { width: 390, height: 844 }, se: { width: 375, height: 667 }, pro: { width: 402, height: 874 }, max: { width: 440, height: 956 },
  mini: { width: 744, height: 1133 }, ipad11: { width: 820, height: 1180 }, ipad13: { width: 1032, height: 1376 },
  ipad13Wide: { width: 1376, height: 1032 }, ipad11Wide: { width: 1180, height: 820 },
  // split screen: half of an upright 13-inch iPad, half of a sideways one, and the narrow side of a split (a phone's width, an iPad's height)
  ipad13Split: { width: 507, height: 1376 }, ipadWideSplit: { width: 678, height: 1024 }, ipadSlim: { width: 320, height: 1032 },
};
export const SIDEWAYS = ['ipad13Wide', 'ipad11Wide', 'ipad13Split', 'ipadWideSplit', 'ipadSlim'];
export const IPADS = ['mini', 'ipad11', 'ipad13'];

// shipped: open the game exactly as shipped (still seeded): no guide skip and Avalanche, the cookie, the oven, the daily present, the sky gifts and the quiet opening left on
export async function openGame(url, { seed = 1, viewport = SIZES.phone, shipped = false } = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  });
  await context.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());   // the font ships in fonts/; a stray request to Google is cut off here (and a test checks none is made)
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(SEED_SCRIPT(seed));
  // (1.1 D) tests play as a returning player: the guided first game is skipped unless a test asks for a fresh player
  if (!shipped) await page.addInitScript(() => { try { if (!sessionStorage.getItem('crumble.test.fresh')) localStorage.setItem('crumble.guide', '1'); } catch (e) {} });
  // the scripted drags use a mouse but were written for a thumb's lift, so every load (reloads too) gives the mouse LIFT; the C2 test sets it back
  await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { CFG.MOUSE_LIFT = CFG.LIFT; }));
  // Avalanche is on by default, but the pinned-seed dealer and bot tests were measured without it: tests run with it off (the real default kept in __avaDefault) and the Avalanche tests turn it on
  if (!shipped) await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { window.__avaDefault = CFG.AVALANCHE; CFG.AVALANCHE = false; }));
  // the cookie on the board (js/cookie.js) is on by default too; the older tests were written without it (a cookie line in the crumb's bubble, a cookie drawn on a pinned board), so it is off here (real default in __cookieDefault) and the cookie tests turn it on
  if (!shipped) await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { window.__cookieDefault = CFG.COOKIE; CFG.COOKIE = false; }));
  // (pay) lines bake cookies and goals pay them by default; the older tests count cookies and measure the game-over card without either, so both are off here (real defaults in __payDefault) and the "pay:" tests turn them on
  if (!shipped) await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { window.__payDefault = { BAKE: CFG.BAKE, GOAL_PAY: CFG.GOAL_PAY }; CFG.BAKE = false; CFG.GOAL_PAY = false; }));
  // (gift) Crumb's daily present (js/gift.js) sits on the logo and changes with the day's date; the older tests pin the home screen, the jar and the closet's tiles without it, so it is off here (real default in __giftDefault) and the "gift:" tests turn it on
  if (!shipped) await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { window.__giftDefault = CFG.GIFT; CFG.GIFT = false; }));
  // (weekly hat) the closet's hat of the week changes with the date and leads the Head row; the older tests pin the closet's tiles, its dot and the game-over card's row without it, so it is off here (real default in __weekDefault) and the "weekly hat:" tests turn it on
  if (!shipped) await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { window.__weekDefault = CFG.WEEK_HAT; CFG.WEEK_HAT = false; }));
  // (gem looks) the closet's Gems section adds tiles that are not items; the older tests count and read the closet's tiles without it, so it is off here (real default in __gemDefault) and the "gem looks:" tests turn it on
  if (!shipped) await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { window.__gemDefault = CFG.GEM_SHOP; CFG.GEM_SHOP = false; }));
  // the flyers over the board (js/skygift.js) turn up by the clock and pay cookies, which would move the older tests' jar counts and Crumb's lines, so they are off here (real default in __skyDefault) and the "sky gifts:" tests turn them on
  if (!shipped) await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { window.__skyDefault = CFG.SKY_GIFT; CFG.SKY_GIFT = false; }));
  // (quiet) the quiet opening holds Volcano, the cannonball charge and the bonus meter back until Day; many older tests earn them in the first trays, so it is off here (real default in __quietDefault) and the "quiet:" tests turn it on
  if (!shipped) await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { window.__quietDefault = CFG.QUIET_START; CFG.QUIET_START = false; }));
  // (top tier) the introductions by finished games, one board event per drop, Crumb's tray budget for talk and the retired x2 meter came after most
  // tests were written: tests run with the older behaviour (real defaults kept in __topDefault) and the top-tier tests set what they need
  if (!shipped) await page.addInitScript(() => { window.__introAll = true; });
  if (!shipped) await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => {
    window.__topDefault = { INTRO_BY_GAMES: CFG.INTRO_BY_GAMES, ONE_EVENT: CFG.ONE_EVENT, TALK_TRAYS: CFG.TALK_TRAYS, bonus: CFG.SPECIALS.bonus, AVA_PRESS_ENDS: CFG.AVA_PRESS_ENDS, SLUNG_QUIET: CFG.SLUNG_QUIET };
    CFG.INTRO_BY_GAMES = false; CFG.ONE_EVENT = false; CFG.TALK_TRAYS = 0; CFG.SPECIALS.bonus = true; CFG.AVA_PRESS_ENDS = false; CFG.SLUNG_QUIET = false;
  }));
  await page.goto(url);
  await page.waitForFunction(() => typeof state !== 'undefined' && state === 'idle' && !!cell);
  return { browser, page, errors };
}

export const play = page => page.click('#startBtn').then(() => page.waitForFunction(() => state === 'play'));

// Board and tray state as plain data.
export const snap = page => page.evaluate(() => ({
  state, score, best,
  filled: grid.flat().filter(Boolean).length,
  rows: grid.map(r => r.map(v => (v ? 1 : 0)).join('')),
  tray: tray.map(t => (t ? { n: t.s.n, rows: t.s.rows, cols: t.s.cols } : null)),
  overVisible: !el('overCard').hidden,
}));

// Overwrite the board (rows of '0'/'1') and/or the tray (indices into SHAPES) from inside the page.
export const setup = (page, { rows, trayShapes }) => page.evaluate(({ rows, trayShapes }) => {
  if (rows) grid = rows.map(r => [...r].map(ch => (ch === '1' ? { gi: 0, t: 1, f: 0, l: 0 } : null)));
  if (trayShapes) tray = trayShapes.map(i => (i == null ? null : { s: SHAPES[i], gi: 1 }));
}, { rows, trayShapes });

// Screen coordinates, derived from the game's own layout so tests follow it if the layout changes.
export const geometry = page => page.evaluate(() => ({
  bx, by, cell, trayCenters: [0, 1, 2].map(i => { const R = slotRect(i); return { x: R.x + R.w / 2, y: R.y + R.h / 2 }; }),
  lift: CFG.LIFT,
  B, Hb, homeYOff: CFG.HOME_Y_OFF, rel: CFG.DRAG_REL, oxMax: CFG.DRAG_OX_MAX, oyMin: CFG.DRAG_OY_MIN, oyMax: dragOyMax(), gain: CFG.DRAG_GAIN,
}));
// Emulate iOS safe-area insets via safeProbe and recompute layout().
export const setInsets = (page, top, bottom) => page.evaluate(([t, b]) => {
  safeProbe.style.paddingTop = t + 'px'; safeProbe.style.paddingBottom = b + 'px'; layout();
}, [top, bottom]);

// Where the finger goes so the floating piece's top-left sits at fractional board cell (r, c).
// The piece floats exactly at the finger sideways, with `lift` cells between the finger and its bottom edge.
export const fingerFor = (g, s, r, c) => ({
  x: g.bx + (c + s.cols / 2) * g.cell,
  y: g.by + (r + s.rows) * g.cell + g.cell * g.lift,
});

// The same for a touch that went down at `from` and picked up the piece in tray slot `slotIdx`. With the relative drag
// (g.rel) the piece starts at its home above the slot (the offset from the touchdown clamped as the game clamps it) and
// then moves g.gain (CFG.DRAG_GAIN) times as far as the finger: the finger goes from + (piece target - piece start) / gain.
// That holds for any path that keeps the piece inside its box (dragClamp in game.js); without the relative drag a finger drags like fingerFor.
const clampTo = (v, a, b) => Math.min(b, Math.max(a, v));
export const touchFor = (g, s, r, c, from, slotIdx) => {
  if (!g.rel) return fingerFor(g, s, r, c);
  const ox = clampTo(g.trayCenters[slotIdx].x - from.x, -g.oxMax * g.cell, g.oxMax * g.cell);
  const oy = clampTo(g.by + g.B + g.homeYOff * g.cell - from.y, -g.oyMax * g.cell, -g.oyMin * g.cell);
  const k = g.gain || 1, tx = g.bx + (c + s.cols / 2) * g.cell, ty = g.by + (r + s.rows / 2) * g.cell;
  return { x: from.x + (tx - from.x - ox) / k, y: from.y + (ty - from.y - oy) / k };
};

// Drag tray piece `i` so it lands with its top-left cell on board cell (r, c): real pointer events.
export async function dragPiece(page, i, r, c, { dx = 0, dy = 0 } = {}) {
  const g = await geometry(page);
  const s = await page.evaluate(i => ({ rows: tray[i].s.rows, cols: tray[i].s.cols }), i);
  const from = g.trayCenters[i];
  const f = fingerFor(g, s, r, c), to = { x: f.x + dx, y: f.y + dy };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 4 });
  await page.mouse.move(to.x, to.y, { steps: 4 });
  await page.mouse.up();
}

// Real multi-touch through the DevTools protocol: Chromium turns these into pointer events with one
// pointerId per finger, as iOS Safari does. Each call sends every finger still down, as the protocol wants.
export async function fingers(page) {
  const cdp = await page.context().newCDPSession(page);
  const down = new Map();
  const send = type => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...down.values()] });
  const pt = (id, x, y) => ({ id, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, radiusX: 1, radiusY: 1, force: 1 });
  return {
    async down(id, x, y) { down.set(id, pt(id, x, y)); await send('touchStart'); },
    async move(id, x, y, steps = 1) {
      const a = down.get(id);
      for (let k = 1; k <= steps; k++) { down.set(id, pt(id, a.x + (x - a.x) * k / steps, a.y + (y - a.y) * k / steps)); await send('touchMove'); }
    },
    // the protocol releases whichever fingers are missing from the list; touchEnd itself must carry none
    async up(id) { down.delete(id); await send(down.size ? 'touchMove' : 'touchEnd'); },
    async cancel() { down.clear(); await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] }); },
  };
}

// Let the game draw `n` frames (the seat ease settles in a handful).
export const frames = (page, n = 1) => page.evaluate(n => new Promise(res => {
  const step = k => (k ? requestAnimationFrame(() => step(k - 1)) : res());
  step(n);
}), n);

// Record every place(i, r, c) call, from outside the game (the global function is wrapped, not edited).
export const watchPlace = page => page.evaluate(() => {
  if (window.__placed) return;
  window.__placed = [];
  const orig = place;
  place = function (i, r, c) { window.__placed.push([i, r, c]); return orig.apply(this, arguments); };
});
export const placed = page => page.evaluate(() => window.__placed.splice(0));

// What the screen shows for the piece being dragged: the landing slot, where the piece is drawn,
// where it would float at the finger, and whether it is seated.
export const dragView = page => page.evaluate(() => {
  if (!drag) return null;
  const s = tray[drag.i].s, f = floatPos();
  return { i: drag.i, slot: drag.slot && { r: drag.slot.r, c: drag.slot.c }, cx: drag.cx, cy: drag.cy, fx: f.x, fy: f.y,
    snapK: drag.snapK, rows: s.rows, cols: s.cols, seatX: drag.slot && bx + (drag.slot.c + s.cols / 2) * cell,
    seatY: drag.slot && by + (drag.slot.r + s.rows / 2) * cell };
});

// Wait until the game has finished dealing a tray (the deal runs over a few frames after a drop, plan 2.2).
export const dealt = page => page.waitForFunction(() => !dealing, null, { timeout: 5000 });

// Record, from outside the game, how long each frame's own code took and the gap between frames, plus
// the cost of each place() call. Wraps the global functions; nothing in the game changes.
export const watchFrames = page => page.evaluate(() => {
  if (window.__frames) return;
  window.__frames = { work: [], place: [], steps: [] };
  const of = frame;
  frame = function (now) { const t = performance.now(); of(now); __frames.work.push(performance.now() - t); };
  const op = place;
  place = function () { const t = performance.now(); const r = op.apply(this, arguments); __frames.place.push(performance.now() - t); return r; };
  const os = stepDeal;
  stepDeal = function () { const busy = !!dealing && !dealing.wait; const t = performance.now(); os(); if (busy) __frames.steps.push(performance.now() - t); };
});
export const frameLog = page => page.evaluate(() => { const f = window.__frames, out = { work: f.work.splice(0), place: f.place.splice(0), steps: f.steps.splice(0) }; return out; });

// (iPad) where the main screens' parts sit: the layout numbers and the boxes of the menu, the cards and the Bakery, each
// rounded to a hundredth of a point. Animations and transitions are stopped first so a box is where it rests. Used to show
// that an iPhone's layout is unchanged (tests/phone-rects.json was taken before the iPad scaling) and to compare an iPad's
// cards with a phone's.
export async function layoutRects(page) {
  await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important}' });
  const take = (ids) => page.evaluate(ids => {
    document.getAnimations().forEach(a => a.cancel());
    const o = {};
    for (const id of ids) {
      const n = id[0] === '.' ? document.querySelector(id) : document.getElementById(id);
      if (!n || !n.getClientRects().length) { o[id] = null; continue; }
      const r = n.getBoundingClientRect(), k = v => Math.round(v * 100) / 100;
      o[id] = [k(r.left), k(r.top), k(r.width), k(r.height)];
    }
    return o;
  }, ids);
  const nums = o => page.evaluate(o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(eval(v) * 100) / 100])), o);
  const hideAll = () => page.evaluate(() => document.querySelectorAll('.overlay').forEach(o => { o.hidden = true; }));
  const out = {};
  await frames(page, 2);
  out.layout = await nums({ B: 'B', bx: 'bx', by: 'by', cell: 'cell', trayY: 'trayY', trayH: 'trayH', hudH: 'hudH' });
  out.home = await take(['startCard', '.hero', 'heroCrumb', '.lt', 'startHow', 'startBtn', 'startBakery', 'startAdv', 'startDaily', 'startChal', 'startGoals', 'startSettings', 'startLab', 'startCloset']);
  await page.evaluate(() => openSettings()); await frames(page, 2);
  out.settings = await take(['setPanel', 'setList', 'lookGrid', 'classicTog', 'dragTog', 'setDone', 'privBtn']);
  await hideAll(); await page.evaluate(() => openLab()); await frames(page, 2);
  out.lab = await take(['labCard', 'labList', 'labBack']);
  await hideAll(); await page.evaluate(() => openGoals()); await frames(page, 2);
  out.goals = await take(['goalsCard', 'streakNum', '.goals', 'goalsCloset', 'goalsBack']);
  await hideAll(); await page.evaluate(() => { el('startCard').hidden = false; }); await page.click('#startBtn'); await page.waitForFunction(() => state === 'play'); await dealt(page);
  out.game = await take(['.hud', 'scoreVal', 'pauseBtn', 'mute', 'bonusChip']);
  await page.evaluate(() => { openPause(); el('pauseDare').hidden = true; }); await frames(page, 2);   // a dare line comes and goes with the clock
  out.pause = await take(['pauseCard', 'pauseScore', 'pauseResume', 'pauseHome', 'pauseNew', 'setBtn']);
  await hideAll(); await page.evaluate(() => { paused = false; best = 43210; score = 1200; gameOver(); }); await page.waitForFunction(() => !el('overCard').hidden); await frames(page, 2);
  out.over = await take(['overCard', 'overTitle', 'overScore', 'rcBox', 'rcStamp', 'tlBoard', 'reviveBtn', 'shareBtn', 'againBtn', 'overMenuBtn']);
  await hideAll(); await page.evaluate(() => bkOpen()); await frames(page, 3);
  out.bakeryLayout = await nums({ jx: 'bkG.jx', jy: 'bkG.jy', jw: 'bkG.jw', jh: 'bkG.jh', S: 'bkG.S', slot: 'bkG.slot', stripX: 'bkG.stripX', stripY: 'bkG.stripY', stripH: 'bkG.stripH', cs: 'bkG.cs' });
  out.bakery = await take(['.bkHud', 'bkScore', 'bkBest', 'bkPauseBtn', 'bkSndBtn', 'bkShake', 'bkCrumb']);
  await page.evaluate(() => bkPause()); await frames(page, 2);
  out.bakeryPause = await take(['bkPause', 'bkPauseScore', 'bkResume', 'bkRestart', 'bkPauseHome']);
  return out;
}
