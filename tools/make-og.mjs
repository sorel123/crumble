// Draws og-image.png (1200x630), the picture link previews show: the icon, the name, one line, and a board of gems in the icon's colours.
//   node tools/make-og.mjs
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const icon = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'icon-512.png')).toString('base64');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.setContent('<canvas id=c width=1200 height=630></canvas>');
const png = await page.evaluate(async (icon) => {
  const cv = document.getElementById('c'), g = cv.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 630); sky.addColorStop(0, '#7E9FBA'); sky.addColorStop(1, '#34495F');
  g.fillStyle = sky; g.fillRect(0, 0, 1200, 630);
  // board on the right: a mostly-empty 8x8 with a few pieces in gem colours
  const n = 8, size = 440, x = 700, y = 95, cs = size / n, pad = cs * .08;
  g.fillStyle = 'rgba(255,255,255,.10)'; g.beginPath(); g.roundRect(x - 12, y - 12, size + 24, size + 24, 24); g.fill();
  const P = '#F2668B', O = '#F5A23D', C = '#45C4E6', V = '#9B7BEA', G = '#5BD67A';
  const on = new Map(Object.entries({'4,0':P,'5,0':P,'6,0':P,'7,0':P, '5,1':C,'6,1':C,'7,1':C,'6,2':C, '7,2':O,'7,3':O, '7,5':V,'7,6':V,'6,6':V, '4,7':G,'5,7':G,'6,7':G,'7,7':G, '3,3':O,'3,4':O}));
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    g.fillStyle = on.get(r + ',' + c) || 'rgba(255,255,255,.08)';
    g.beginPath(); g.roundRect(x + c * cs + pad, y + r * cs + pad, cs - pad * 2, cs - pad * 2, cs * .22); g.fill();
  }
  const img = new Image(); img.src = icon; await img.decode();
  g.save(); g.beginPath(); g.roundRect(80, 90, 150, 150, 34); g.clip(); g.drawImage(img, 80, 90, 150, 150); g.restore();
  const f = '"Helvetica Neue", Arial, sans-serif';
  g.fillStyle = '#fff'; g.textAlign = 'left';
  g.font = '800 120px ' + f; g.fillText('Crumble', 76, 360);
  g.globalAlpha = .85; g.font = '600 36px ' + f;
  g.fillText('Clear gems with Crumb,', 80, 430); g.fillText('bake treats in his Bakery.', 80, 478); g.globalAlpha = 1;
  g.font = '700 38px ' + f; g.fillStyle = '#FFD86B'; g.fillText('crumble.win', 80, 560);
  return cv.toDataURL('image/png').split(',')[1];
}, icon);
fs.writeFileSync(path.join(ROOT, 'og-image.png'), Buffer.from(png, 'base64'));
await browser.close();
console.log('og-image.png written');
