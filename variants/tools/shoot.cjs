// Screenshots of a variant at 1440 px and 390 px.
// Usage: node variants/tools/shoot.cjs <name> [--scale 1|2] [--scheme light|dark] [--out dir]
// Writes <out>/<name>-1440.png, -1440-fold.png, -390.png, -390-fold.png
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

(async () => {
  const args = process.argv.slice(2);
  const name = args[0].replace(/\.html$/, '');
  const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
  const scale = Number(opt('--scale', '1'));
  const scheme = opt('--scheme', null);
  const root = path.resolve(__dirname, '..');
  const out = path.resolve(opt('--out', path.join(root, 'shots')));
  fs.mkdirSync(out, { recursive: true });
  const file = 'file://' + path.join(root, name + '.html');
  const suffix = scheme ? '-' + scheme : '';
  const browser = await chromium.launch();
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const ctx = await browser.newContext({
      viewport: { width: w, height: h },
      deviceScaleFactor: scale,
      colorScheme: scheme || 'no-preference',
      reducedMotion: 'reduce',
    });
    const page = await ctx.newPage();
    await page.goto(file);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(out, `${name}${suffix}-${w}.png`), fullPage: true });
    await page.screenshot({ path: path.join(out, `${name}${suffix}-${w}-fold.png`) });
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    console.log(`${name}${suffix} @${w}: page height ${height}px (${(height / h).toFixed(2)} screens of ${h}px)`);
    await ctx.close();
  }
  await browser.close();
})();
