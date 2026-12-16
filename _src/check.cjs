// Acceptance checks for the page. Run from anywhere:
//   AXE_PATH=/path/to/axe.min.js node _src/check.cjs
// Needs git, Node.js with Playwright, and axe-core (AXE_PATH, or axe-core resolvable). Ends with "N passed, M failed".
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');            // the repository
const FILE = path.join(ROOT, 'index.html');            // the built page
const AXE = process.env.AXE_PATH || require.resolve('axe-core/axe.min.js');

// The owner's email address is never written in one piece in this repository. Its two parts are read from the page
// and joined only while the checks run, and the address is masked in everything printed.
const html = fs.readFileSync(FILE, 'utf8');
const [, MAIL_USER, MAIL_HOST] = html.match(/<span data-u>([^<]+)<\/span>[^]*?<span data-d>([^<]+)<\/span>/);
const MAIL_MARKUP = `<span data-mail><span data-u>${MAIL_USER}</span><span hidden> [remove this.] </span>@`
  + `<span data-d>${MAIL_HOST}</span></span>`;

// What is never on the page: the contact channels and payment addresses of the old site.
const OBSOLETE = /pgp|gpg|\bssh\b|omemo|\bring id\b|comodo|keybase|telegram|vcard|\.vcf|bitcoin address|zcash|ethereum|\+39|protonmail|crazybyte@/i;

// one space for any white space
const norm = (s) => s.replace(/\s+/g, ' ').trim();
// where two texts first differ, or nothing if they are the same
const differ = (got, want) => {
  if (got === want) return '';
  let i = 0; while (got[i] === want[i]) i++;
  return `from character ${i}: "${got.slice(i, i + 60)}" instead of "${want.slice(i, i + 60)}"`;
};

(async () => {
  const address = `${MAIL_USER}@${MAIL_HOST}`;
  let passed = 0; let failed = 0;
  const check = (id, pass, detail = '') => {
    if (pass) passed++; else failed++;
    const note = detail ? '  — ' + String(detail).split(address).join('[the address]') : '';
    console.log(`${pass ? 'PASS' : 'FAIL'}  ${id}${note}`);
  };
  const same = (id, got, want) => check(id, got === want, differ(got, want));

  // The page in a browser, with what it requested and what its console said. Its clock stands in the month the
  // career track was committed at, unless a check moves it, so that the result does not depend on the day of the run.
  const browser = await chromium.launch();
  const committed = Number(html.match(/class="career" style="--total:\s*(\d+)"/)[1]);   // months on the track as written
  const open = async ({ width = 1440, js = true, month = committed, bypassCSP = false } = {}) => {
    const context = await browser.newContext({
      viewport: { width, height: 900 }, javaScriptEnabled: js, bypassCSP, reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    if (js) await page.clock.setFixedTime(new Date(2015, 3 + month, 15));   // the middle of that month, May 2015 = 1
    const requests = []; const errors = [];
    page.on('request', (r) => { if (!r.url().startsWith('data:')) requests.push(r.url()); });
    page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto('file://' + FILE);
    if (js) await page.evaluate(() => document.fonts.ready);
    return { page, requests, errors };
  };
  const { page: desk, requests, errors } = await open();   // a desktop screen, with scripts
  const { page: plain } = await open({ js: false });       // the same without scripts
  const text = async (page) => norm(await page.evaluate(() => document.body.innerText));
  const hrefs = async (page) => (await page.evaluate(
    () => [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')))).sort();
  // the font sizes of the text that shows
  const fontSizes = (page) => page.evaluate(() => [...document.body.querySelectorAll('*')]
    .filter((e) => e.getClientRects().length && [...e.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim()))
    .map((e) => ({ px: parseFloat(getComputedStyle(e).fontSize), name: !!e.closest('h1') })));

  // --- one network request, everything inline, the fonts embedded ---
  check('one-network-request', requests.length === 1, requests.slice(1).join(' '));
  // the policy refuses whatever is not inline, and a script whose hash is stale: either shows in the console
  check('console-clean', errors.length === 0, errors.join(' | '));
  // without the icon link a browser asks for /favicon.ico, a second request that the test browser does not make
  check('favicon-data-uri', /<link rel="icon" href="data:/.test(html));
  const fonts = await desk.evaluate(() => [...document.fonts].filter((f) => f.status !== 'loaded')
    .map((f) => `${f.family} ${f.weight} ${f.style} ${f.status}`));
  check('fonts-all-load-and-are-used', fonts.length === 0, fonts.join(', '));

  // --- the Content-Security-Policy, to the letter, with the hash of each inline script in page order ---
  const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .map((m) => `'sha256-${crypto.createHash('sha256').update(m[1]).digest('base64')}'`);
  const csp = (html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/) || [])[1] || '';
  same('csp-exact', csp, `default-src 'none'; script-src ${hashes.join(' ')}; style-src 'unsafe-inline'; `
    + "img-src data:; font-src data:; media-src data:; base-uri 'none'; form-action 'none'");

  // --- under 300 KB ---
  const size = fs.statSync(FILE).size;
  check('size<=300KB', size <= 300 * 1024, `${(size / 1024).toFixed(1)} KB`);

  // --- readable without scripts, with the same text ---
  same('same-text-without-scripts', await text(plain), await text(desk));

  // --- from 360 px: no horizontal scroll in any of the layouts, nor on a phone with the text at twice its size;
  // no text under 11 px ---
  for (const width of [360, 390, 600, 768, 1024, 1440, 1920]) {
    const { page } = await open({ width });
    const over = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(`no-hscroll@${width}`, await over() <= 0);
    if (width === 360) {
      check('min-font-size>=11px@360', Math.min(...(await fontSizes(page)).map((s) => s.px)) >= 11);
      await page.evaluate(() => document.documentElement.style.setProperty('font-size', '200%', 'important'));
      check('no-hscroll@360-text-200%', await over() <= 0);
    }
  }

  // --- WCAG 2.2 AA: axe-core, and a focus ring on every link and button the Tab key reaches ---
  for (const width of [1440, 390]) {
    const { page } = await open({ width, bypassCSP: true });   // the page's own policy would refuse the axe script
    await page.addScriptTag({ path: AXE });
    const { violations } = await page.evaluate(() => window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    }));
    check(`axe-wcag22aa@${width}`, violations.length === 0,
      violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join('; ')}`).join(' | '));
  }
  const links = await hrefs(desk);
  const stops = await desk.evaluate(() => document.querySelectorAll('a[href], button:not([hidden])').length);
  let ringed = 0;
  for (let i = 0; i < stops; i++) {
    await desk.keyboard.press('Tab');
    ringed += await desk.evaluate(() => {
      const e = document.activeElement; const cs = getComputedStyle(e);
      return ['A', 'BUTTON'].includes(e.tagName) && cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2 ? 1 : 0;
    });
  }
  check('focus-visible', ringed === stops, `${ringed} of ${stops} links and buttons show a focus ring`);

  // --- the name spoken: the button shows only with scripts, and pressing it plays the embedded audio with no request
  // and no message in the console ---
  check('say-button-only-with-scripts', await plain.evaluate(() => document.querySelector('.say').hidden)
    && !(await desk.evaluate(() => document.querySelector('.say').hidden)));
  const before = requests.length;
  await desk.click('.say');
  await desk.waitForFunction(() => document.querySelector('.spoken').currentTime > 0, null, { timeout: 5000 }).catch(() => {});
  const played = await desk.evaluate(() => document.querySelector('.spoken').currentTime);
  check('say-plays', played > 0 && requests.length === before && errors.length === 0,
    `played ${played.toFixed(2)} s, ${requests.length - before} requests, ${errors.length} console messages`);

  // --- no motion for a reader who asked for none (every page here is opened with that preference) ---
  check('still-under-reduced-motion', await desk.evaluate(() => document.getAnimations().length) === 0);

  // --- print: the style sheet lists the address behind every web link, by hand: one row for each ---
  await desk.emulateMedia({ media: 'print' });
  const printed = await desk.evaluate(() => getComputedStyle(document.querySelector('footer'), '::after').content);
  await desk.emulateMedia({ media: 'screen' });
  const web = links.filter((l) => l.startsWith('https://'));
  const unprinted = web.filter((l) => !printed.includes(l.slice(8)));
  check('links-in-print-table', unprinted.length === 0 && printed.split('\\a ').length === web.length,
    unprinted.length ? `not listed: ${unprinted.join(' ')}` : `${printed.split('\\a ').length} rows for ${web.length} web links`);

  // --- the head: the language, a title and a description, JSON-LD of type Person ---
  const head = await desk.evaluate(() => [
    document.documentElement.lang, document.title, document.querySelector('meta[name=description]').content,
  ]);
  check('lang-title-description', head[0] === 'en' && head[1] && head[2]);
  let ld = {};
  try {
    ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  } catch (e) { /* fails the check below */ }
  check('json-ld-person', ld['@type'] === 'Person' && ld.name === await desk.textContent('h1'));

  // --- the link preview: the tags the apps read, and the image they name is in the repository, a JPEG of the size the
  // tags give, under 300 KB (WhatsApp skips larger images) ---
  const og = await desk.evaluate(() => Object.fromEntries([...document.querySelectorAll('meta[property^="og:"], meta[name^="twitter:"]')]
    .map((m) => [m.getAttribute('property') || m.getAttribute('name'), m.content])));
  const missing = ['og:title', 'og:description', 'og:url', 'og:image', 'og:image:width', 'og:image:height', 'twitter:card']
    .filter((k) => !og[k]);
  const image = path.join(ROOT, (og['og:image'] || '').replace(/^https:\/\/gianlu\.ca\//, ''));
  let shape = '';
  if (og['og:image'] && og['og:image'].startsWith('https://gianlu.ca/') && fs.existsSync(image)) {
    const jpeg = fs.readFileSync(image);
    for (let i = 2; i < jpeg.length - 8;) {              // the frame header of a JPEG holds its height and width
      const marker = jpeg[i + 1];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        shape = `${jpeg.readUInt16BE(i + 7)}x${jpeg.readUInt16BE(i + 5)}`; break;
      }
      i += 2 + jpeg.readUInt16BE(i + 2);
    }
    if (jpeg.length > 300 * 1024) shape += ' over 300 KB';
  }
  check('link-preview', missing.length === 0 && shape === `${og['og:image:width']}x${og['og:image:height']}`,
    missing.length ? `missing ${missing.join(' ')}` : `${og['og:image']} ${shape || 'not found in the repository'}`);

  // --- on a desktop screen: the name is the largest text; name, role and photo follow each other; the photo ends
  // on the baseline of the last line of the intro; two screens ---
  const sizes = await fontSizes(desk);
  const name = Math.min(...sizes.filter((s) => s.name).map((s) => s.px));
  const next = Math.max(...sizes.filter((s) => !s.name).map((s) => s.px));
  check('name-largest', name > next, `name ${name}px, next ${next}px`);
  const box = await desk.evaluate(() => {
    // an empty inline block at the end of the intro sits on the baseline of its last line
    const probe = document.querySelector('.intro > :last-child').appendChild(document.createElement('span'));
    probe.style.display = 'inline-block';
    const rect = (s) => document.querySelector(s).getBoundingClientRect().toJSON();
    const box = { name: rect('h1'), role: rect('.role'), photo: rect('.portrait'), baseline: probe.getBoundingClientRect().bottom };
    probe.remove();
    return box;
  });
  check('order-name-role-photo', box.name.bottom <= box.role.top && box.role.bottom <= box.photo.top);
  const gap = box.photo.bottom - box.baseline;
  check('photo-intro-aligned', Math.abs(gap) <= 2, `the photo ends ${gap.toFixed(1)}px below the last line of the intro`);
  const height = await desk.evaluate(() => document.documentElement.scrollHeight);
  check('compact<=2-screens@1440x900', height <= 1800, `${height}px`);

  // --- the career track: as written without scripts; with them it follows a later clock and ignores an earlier one ---
  const track = (page) => page.evaluate(() => ({
    total: Number(document.querySelector('.career').style.getPropertyValue('--total')),
    labels: [...document.querySelectorAll('.years span')].map((e) => e.textContent).join(' '),
  }));
  // every year the track touches
  const labels = (month) => [...Array.from({ length: Math.ceil((month + 4) / 12) }, (_, i) => 2015 + i), 'now'].join(' ');
  const still = await track(plain);
  check('track-static-without-js', still.total === committed && still.labels === labels(committed),
    `--total ${still.total}, labels ${still.labels}`);
  const later = await track((await open({ month: committed + 18 })).page);
  check('track-follows-clock', later.total === committed + 18 && later.labels === labels(committed + 18),
    `--total ${later.total}, labels ${later.labels}`);
  const earlier = await track((await open({ month: committed - 24 })).page);
  check('track-ignores-earlier-clock', earlier.total === committed && earlier.labels === still.labels, `--total ${earlier.total}`);

  // --- the mail link is made by the script, and only by the script; nothing of the old site is on the page ---
  same('mail-link-only-with-scripts', (await hrefs(plain)).join(' '), links.filter((l) => l !== 'mailto:' + address).join(' '));
  check('mail-link-with-scripts', links.includes('mailto:' + address));
  const obsolete = html.replace(/(base64,|sha256-)[A-Za-z0-9+/=]+/g, '').match(OBSOLETE);
  check('no-obsolete-content', !obsolete, obsolete ? obsolete[0] : '');

  // --- the address: the sentence is written as designed, and no file that is or may be committed holds the address
  // in one piece, read as plain text: character references and percent-escapes decoded, as it is and with the tags
  // stripped ---
  check('mail-markup-as-designed', html.includes(MAIL_MARKUP));
  const decoded = (s) => s
    .replace(/&#x([0-9a-f]{1,4});?|&#(\d{1,4});?|%([0-9a-f]{2})/gi,
      (m, hex, dec, pct) => String.fromCharCode(dec ? Number(dec) : parseInt(hex || pct, 16)))
    .replace(/&commat;/gi, '@').replace(/&period;/gi, '.').toLowerCase();
  const lowered = address.toLowerCase();   // decoded() lowers the files too
  const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z', ':/'], { cwd: ROOT, encoding: 'utf8' });
  const whole = files.split('\0').filter((f) => {
    const file = path.join(ROOT, f);
    if (!f || !fs.existsSync(file) || !fs.statSync(file).isFile()) return false;
    const s = decoded(fs.readFileSync(file, 'latin1'));
    return s.includes(lowered) || s.replace(/<[^>]*>/g, '').includes(lowered);
  });
  check('mail-in-no-file', whole.length === 0, whole.join(' '));

  await browser.close();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
