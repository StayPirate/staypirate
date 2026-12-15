// Automated checks for one variant, mirroring the brief's acceptance criteria.
// Usage: node variants/tools/check.cjs <name> [--json]
// Needs axe-core: set AXE_PATH to axe.min.js, or have axe-core resolvable.
//
// Hooks every variant must expose:
//   <h1>            the name
//   [data-photo]    the photo (the <img> or its frame)
//   [data-intro]    the element that wraps the whole intro text, nothing else
//   [data-track]    the career track
//   [data-mail]     the email address inside the contact sentence, written as README.md describes
const path = require('path');
const fs = require('fs');
const http = require('http');
const crypto = require('crypto');
const { chromium } = require('playwright');

const INTRO = [
  `Computer fanatic. The trait I love most about myself is curiosity. Thanks to this, from the age of eight I've experimented, first, and then studied everything I could about computer science. Its incredible complexity never stops giving us ever-growing opportunity to understand how computers work.`,
  `It's obvious that I quickly became addicted to GNU/Linux and open source software: I felt, and still do feel, the need to know exactly what happens inside my –and maybe your– computer. A never-stop-learning attitude let me improve myself every day.`,
  `My grandfather used to say: "If at the end of the day you realize that you've learned something new, even a simple thing that a day earlier you didn't know, then you didn't waste your day". Since he's gone, I've been trying to put that into practice and never let a day pass by without having expanded my knowledge. Hopefully, one day I'll turn into a man as great as he was.`,
].join(' ');

// The owner's email address, in two parts. It is never written in one piece in this repository, this file included:
// the checks join the parts while they run, and refuse a built page from which a program could read the address
// without a browser. README.md explains why.
const MAIL_USER = 'gianluca.gabrielli';
const MAIL_HOST = 'pm.me';

// The contact sentence of the copy deck, with the address put in while the checks run.
const CONTACT_HEADING = 'Contact';
const contactSentence = (address) => `Write to me at ${address}, or find me on LinkedIn and GitHub.`;

// How a program that collects addresses may read a file: the decodings it can apply without a browser.
const ATEXT = "a-z0-9!#$%&'*+/=?^_`{|}~-";   // every sign RFC 5322 allows before the at sign, the dot aside
// Where a text holds something shaped like an address, at any domain: -1 if nowhere. The search starts from each at sign, since
// the embedded fonts and the photo are long runs of signs that may all stand before one.
const DOMAIN_SHAPED = /@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/giy;
const BEFORE_AT = new RegExp(`[.${ATEXT}]`, 'i');
const addressShaped = (s) => {
  for (let at = s.indexOf('@'); at >= 0; at = s.indexOf('@', at + 1)) {
    DOMAIN_SHAPED.lastIndex = at;
    if (at > 0 && BEFORE_AT.test(s[at - 1]) && DOMAIN_SHAPED.test(s)) {
      let from = at;
      while (from > 0 && at - from < 30 && BEFORE_AT.test(s[from - 1])) from--;   // far enough back to show it in a report
      return from;
    }
  }
  return -1;
};
// A dot and an at sign in the spellings people use to keep addresses from such programs: [dot], (dot), {dot}, "dot", "punto", [.],
// and the same for "at". A program that undoes them is ordinary, so every spelling counts as the sign itself.
const DOT_SPELLED = String.raw`[\[({<]\s*(?:dot|punto|\.)\s*[\])}>]`;
const AT_SPELLED = String.raw`[\[({<]\s*(?:at|chiocciola|@)\s*[\])}>]`;
const DOT_ANYHOW = String.raw`[\s_-]*(?:\.|${DOT_SPELLED}|dot|punto)[\s_-]*`;
const AT_ANYHOW = String.raw`\s*(?:@|${AT_SPELLED}|\s(?:at|chiocciola)\s)\s*`;
const anyhow = (part) => part.split('.').map((p) => p.replace(/\W/g, '\\$&')).join(DOT_ANYHOW);   // the part with its dots in any spelling
const point = (n, keep) => (n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : keep);
const unpercent = (s) => s.replace(/%([0-9a-f]{2})/gi, (m, hex) => String.fromCharCode(parseInt(hex, 16)));
const unjs = (s) => s.replace(/\\u\{([0-9a-f]{1,6})\}|\\u([0-9a-f]{4})|\\x([0-9a-f]{2})/gi, (m, a, b, c) => point(parseInt(a || b || c, 16), m));   // JavaScript and JSON string escapes
const unoctal = (s) => s.replace(/\\([0-3][0-7]{2})/g, (m, oct) => point(parseInt(oct, 8), m));   // the old octal escapes of JavaScript strings
const uncss = (s) => s.replace(/\\([0-9a-f]{1,6})[ \t\n]?/gi, (m, hex) => point(parseInt(hex, 16), ''));   // CSS escapes
const tidy = (s) => s.normalize('NFKC').replace(/\p{Cf}/gu, '');   // look-alike characters folded, characters that take no room dropped
const untag = (s, by) => s.replace(/<[^>]*>/g, by);
const squeeze = (s) => s.replace(/[\p{Cf}\p{Z}\p{Cc}\p{Mn}]+/gu, '');   // white space, control, format and combining characters dropped
const ascii = (s) => s.replace(/[^\x00-\x7f]+/g, '');
const unconcat = (s) => s.replace(/["'`]\s*[+,]?\s*["'`]/g, '');   // 'a' + 'b', ["a", "b"] and the "a" "b" of CSS joined
const unspell = (s) => s.replace(new RegExp(String.raw`\s*${AT_SPELLED}\s*|\s+(?:at|chiocciola)\s+`, 'gi'), '@')   // [at], (at), " at " rewritten,
  .replace(new RegExp(String.raw`\s*${DOT_SPELLED}\s*|\s+(?:dot|punto)\s+`, 'gi'), '.');                           // and [dot], (dot), " dot "
const unremark = (s) => s.replace(/<!--[\s\S]*?-->/g, '');   // HTML comments taken out, as a program does that then reads what they stood in
const uncomment = (s) => { let was; do { was = s; s = s.replace(/\s*\([^()]*\)\s*/g, ''); } while (s !== was); return s; };   // "(...)" is a comment in the syntax of mail addresses
const occurrences = (s, part) => s.toLowerCase().split(part.toLowerCase()).length - 1;
const matches = (s, source) => (s.match(new RegExp(source, 'gi')) || []).length;
const base64Cores = (part) => ['', 'x', 'xx'].map((pad) => Buffer.from(pad + part, 'utf8').toString('base64').slice(pad ? 4 : 0, -4));   // what base64 text of anything holding the part contains

// The links written in the file. With scripts the page has one more, the link that opens the mail program (see the mail checks).
const ALLOWED_LINKS = new Set([
  'https://linkedin.com/in/gianlucagabrielli',
  'https://github.com/StayPirate',
  'https://github.com/vulnwatch/sentinel',
  'https://github.com/vulnwatch/sentinel-aura',
  'https://github.com/StayPirate/secbox',
  'https://www.credly.com/badges/ac1af443-7234-426d-983b-642537c58651',
  'https://www.credly.com/badges/d7cb9424-5395-4c30-81c9-15d90d4b497b',
  'https://gianlu.ca/static/MITM_Attack_with_Patching_Binaries_on_the_Fly_by_Adding_Shellcodes.pdf',
  'https://gianlu.ca/static/OTR.odp',
  'https://www.youtube.com/watch?v=mRxApokOMTo&t=180s',
  'https://www.youtube.com/watch?v=eOXp0BwMpQQ',
  'https://boardgamegeek.com/collection/user/crazybyte',
]);

const FORBIDDEN = [
  /pgp/i, /gpg/i, /\bssh\b/i, /omemo/i, /\bring id\b/i, /comodo/i, /keybase/i, /telegram/i,
  /vcard/i, /\.vcf/i, /bitcoin address/i, /\bzcash\b/i, /ethereum/i, /\+39/, /342 ?99/,
  /crazybyte\s*(?:@|\[at\])/i, /jogging/i, /fingerprint/i, /lorem ipsum/i, /google-analytics/i, /protonmail/i,
];

const norm = (s) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();

(async () => {
  const name = process.argv[2].replace(/\.html$/, '');
  const asJson = process.argv.includes('--json');
  const root = path.resolve(__dirname, '..');
  const file = path.join(root, name + '.html');
  const html = fs.readFileSync(file, 'utf8');
  const results = [];
  const add = (id, pass, detail) => results.push({ id, pass: !!pass, detail });
  const address = `${MAIL_USER}@${MAIL_HOST}`;
  const mailHref = `mailto:${address}`;   // exists only at run time, in the page as in this script

  // --- static checks -------------------------------------------------------
  const size = fs.statSync(file).size;
  add('size<=300KB', size <= 300 * 1024, `${(size / 1024).toFixed(1)} KB`);
  const photo = html.match(/data:image\/(?:jpeg|png|webp|avif);base64,[A-Za-z0-9+/=]+/g) || [];
  const photoMax = Math.max(0, ...photo.map((p) => p.length));
  add('photo<=60KB', photoMax <= 60 * 1024, `${(photoMax / 1024).toFixed(1)} KB embedded`);
  const csp = (html.match(/<meta[^>]+http-equiv=["']Content-Security-Policy["'][^>]*>/i) || [''])[0];
  add('csp-present', /default-src 'none'/.test(csp), csp.replace(/\s+/g, ' ').slice(0, 220));
  // the policy of the brief and nothing wider: only these directives, each once, with these sources or 'none'; script-src has its own checks
  // below. The first three must be there; the two that do not fall back on default-src are base-uri and form-action.
  const CSP_ALLOWED = { 'default-src': [], 'base-uri': [], 'form-action': [], 'script-src': null, 'style-src': ["'unsafe-inline'"], 'img-src': ['data:'], 'font-src': ['data:'] };
  const directives = ((csp.match(/content="([^"]*)"/) || [])[1] || '').split(';').map((d) => d.trim().split(/\s+/)).filter((d) => d[0]);
  const cspWide = directives.filter(([n, ...src], i) => !(n in CSP_ALLOWED) || directives.findIndex((d) => d[0] === n) !== i
    || (CSP_ALLOWED[n] && (!src.length || src.some((t) => t !== "'none'" && !CSP_ALLOWED[n].includes(t))))).map((d) => d.join(' '));
  const cspMissing = Object.keys(CSP_ALLOWED).slice(0, 3).filter((n) => !directives.some((d) => d[0] === n));
  add('csp-as-in-brief', cspWide.length === 0 && cspMissing.length === 0,
    [cspWide.length ? `wider than the brief: ${cspWide.join('; ')}` : '', cspMissing.length ? `missing: ${cspMissing.join(' ')}` : ''].filter(Boolean).join('; ') || directives.map((d) => d[0]).join(' '));
  const execScripts = (html.match(/<script\b[^>]*>/gi) || []).filter((s) => !/type=["']application\/ld\+json["']/i.test(s));
  add('scripts-none-or-hashed', execScripts.length === 0 || /script-src[^;]*'sha256-/.test(csp),
    execScripts.length ? `${execScripts.length} script(s), script-src ${/script-src[^;]*'sha256-/.test(csp) ? 'lists a hash' : 'lists no hash'}` : 'no script on the page');
  if (execScripts.length === 0) add('csp-blocks-scripts', !/script-src/.test(csp) || /script-src 'none'/.test(csp), 'no script-src, or script-src none');
  else {
    // a page with a script: script-src is a list of sha256 hashes and nothing else, one for each inline script on the page
    const listed = ((csp.match(/script-src\s([^;"]*)/) || [])[1] || '').trim().split(/\s+/).filter(Boolean);
    const needed = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter((m) => !/type=["']application\/ld\+json["']/i.test(m[1]))
      .map((m) => `'sha256-${crypto.createHash('sha256').update(m[2], 'utf8').digest('base64')}'`);
    const wide = listed.filter((t) => !/^'sha256-[A-Za-z0-9+/]{43}='$/.test(t));
    const missing = needed.filter((h) => !listed.includes(h));
    const stale = listed.filter((t) => !wide.includes(t) && !needed.includes(t));
    const split = csp.match(/script-src-(?:elem|attr)\b/g) || [];   // these would take over from script-src for script elements and handlers
    add('csp-script-src-hashes-only', listed.length > 0 && !wide.length && !missing.length && !stale.length && !split.length,
      [`${needed.length} inline script(s), ${listed.length} source(s) in script-src`, wide.length ? `not a sha256 hash: ${wide.join(' ')}` : '',
        missing.length ? `hash not listed: ${missing.join(' ')}` : '', stale.length ? `hash of no script on the page: ${stale.join(' ')}` : '',
        split.length ? `must not be used beside script-src: ${split.join(' ')}` : ''].filter(Boolean).join('; '));
  }
  let ld = null;
  try { ld = JSON.parse((html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/) || [])[1]); } catch (e) { /* reported below */ }
  add('json-ld-person', ld && ld['@type'] === 'Person' && ld.name === 'Gianluca Gabrielli', ld ? ld['@type'] : 'missing or invalid');
  add('title', /<title>[^<]*Gianluca Gabrielli[^<]*<\/title>/.test(html), (html.match(/<title>([^<]*)/) || [])[1]);
  add('meta-description', /<meta name="description" content="[^"]{40,}"/.test(html), '');
  add('lang-en', /<html[^>]+lang="en"/.test(html), '');
  add('favicon-data-uri', /<link[^>]+rel="icon"[^>]+href="data:/.test(html), '');
  const external = (html.match(/(?:src|href)=["'](?!data:|#|mailto:)[^"']+["']/gi) || [])
    .filter((m) => !/^href=/i.test(m) || /<link/i.test(html.slice(Math.max(0, html.indexOf(m) - 200), html.indexOf(m))));
  const subres = (html.match(/<(?:link|img|script|iframe|source|video|audio|object|embed)\b[^>]*(?:src|href)=["'](?!data:)[^"']+["'][^>]*>/gi) || []);
  add('no-external-subresource', subres.length === 0 && !/@import|url\((?!["']?data:)/i.test(html), subres.join(' ').slice(0, 200));
  void external;

  // --- browser checks ------------------------------------------------------
  const hits = [];
  const server = http.createServer((req, res) => {
    hits.push(req.url);
    if (req.url === `/${name}.html`) { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(html); }
    else { res.writeHead(404); res.end(); }
  }).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}/${name}.html`;
  const browser = await chromium.launch();
  // What a reader gets from a page: --total of the track, the row of year labels (the siblings of the first element in the track that
  // holds just a year, when they are all plain labels), and the visible text without that row, since the years that show depend on the date.
  const read = (page) => page.evaluate(() => {
    const t = document.querySelector('[data-track]');
    const first = t && [...t.querySelectorAll('*')].find((e) => !e.children.length && /^\d{4}$/.test(e.textContent.trim()));
    const row = first && [...first.parentNode.children].every((e) => !e.children.length) ? first.parentNode : null;
    const labels = row ? [...row.children].map((e) => e.textContent.trim()) : [];
    const was = row && row.style.display;
    if (row) row.style.display = 'none';
    const text = document.body.innerText;
    if (row) row.style.display = was;
    return { total: t ? Number(getComputedStyle(t).getPropertyValue('--total')) : NaN, labels, text };
  });
  const firstDiff = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return `from character ${i}: "${a.slice(i, i + 50)}" against "${b.slice(i, i + 50)}"`; };
  let shown = '';   // the visible text with scripts on
  // What a visitor gets of the email address: the sentence around [data-mail] as it is rendered and as it is selected for copying,
  // the links that open a mail program, the number of lines the address takes, and the hidden pieces of it that show after all.
  const mailState = (page) => page.evaluate(() => {
    const m = document.querySelector('[data-mail]');
    if (!m) return null;
    const p = m.closest('p, li, address') || m.parentElement;
    const range = document.createRange(); range.selectNodeContents(p);
    const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
    const selected = sel.toString(); sel.removeAllRanges();
    const inner = document.createRange(); inner.selectNodeContents(m);
    const tops = [...inner.getClientRects()].filter((r) => r.width > 0 && r.height > 0).sort((a, b) => a.top - b.top);
    let lines = 0; let bottom = -Infinity;
    for (const r of tops) { if (r.top >= bottom - 1) lines++; bottom = Math.max(bottom, r.bottom); }
    const links = [...document.querySelectorAll('a[href]')].filter((a) => /^\s*mailto:/i.test(a.getAttribute('href')));
    return {
      text: p.innerText, selected, lines,
      links: links.map((a) => ({ href: a.getAttribute('href'), text: a.innerText, inside: m.contains(a) })),
      decoys: m.querySelectorAll('[hidden]').length,
      decoysShown: [...m.querySelectorAll('[hidden]')].filter((e) => getComputedStyle(e).display !== 'none').length,
    };
  });
  // What the browser hands to a screen reader, from its accessibility tree: the name of the first link that opens a mail program,
  // and the text of the sentence around [data-mail], piece after piece.
  const mailSpoken = async (page) => {
    const cdp = await page.context().newCDPSession(page);
    const handle = async (expression) => (await cdp.send('Runtime.evaluate', { expression })).result.objectId;
    const m = `document.querySelector('[data-mail]')`;
    const link = await handle(`[...document.querySelectorAll('a[href]')].find((a) => /^\\s*mailto:/i.test(a.getAttribute('href')))`);
    const sentence = await handle(`${m} && (${m}.closest('p, li, address') || ${m}.parentElement)`);
    let name = null; let spoken = '';
    if (link) {
      const node = (await cdp.send('Accessibility.getPartialAXTree', { objectId: link, fetchRelatives: false })).nodes[0];
      name = node && node.role && node.role.value === 'link' && node.name ? node.name.value : null;
    }
    if (sentence) {
      const { nodes } = await cdp.send('Accessibility.queryAXTree', { objectId: sentence, role: 'StaticText' });
      spoken = nodes.filter((n) => !n.ignored).map((n) => (n.name ? n.name.value : '')).join('');
    }
    await cdp.detach();
    return { name, spoken };
  };

  // one request, no CSP violation, no console error
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const reqs = []; const consoleMsgs = [];
    page.on('request', (r) => { if (!r.url().startsWith('data:')) reqs.push(r.url()); });
    page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) consoleMsgs.push(m.text()); });
    page.on('pageerror', (e) => consoleMsgs.push(String(e)));
    await page.goto(base, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    add('one-network-request', reqs.length === 1 && hits.length === 1, `browser ${reqs.length}, server ${hits.length}`);
    add('console-clean', consoleMsgs.length === 0, consoleMsgs.join(' | ').slice(0, 300));
    const fontsOk = await page.evaluate(() => [...document.fonts].every((f) => f.status !== 'error'));
    const fontsLoaded = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family} ${f.weight} ${f.style}`));
    const fontsUnused = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'unloaded').map((f) => `${f.family} ${f.weight} ${f.style}`));
    add('fonts-decode', fontsOk, `loaded: ${fontsLoaded.join(', ') || 'none (system stack)'}`);
    add('no-unused-embedded-font', fontsUnused.length === 0, fontsUnused.join(', '));

    // text, links, forbidden strings
    const text = norm(await page.evaluate(() => document.body.innerText));
    const intro = norm(await page.evaluate(() => { const e = document.querySelector('[data-intro]'); return e ? e.textContent : ''; }));
    add('intro-verbatim', intro === norm(INTRO), intro === norm(INTRO) ? '' : `got: ${intro.slice(0, 160)}…`);
    const bad = FORBIDDEN.filter((re) => re.test(text) || re.test(html.replace(/base64,[A-Za-z0-9+/=]+|'sha256-[A-Za-z0-9+/=]+'/g, ''))).map(String);
    add('no-obsolete-content', bad.length === 0, bad.join(' '));
    const links = await page.evaluate(() => [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')));
    const badLinks = links.filter((h) => !ALLOWED_LINKS.has(h) && h !== mailHref && !h.startsWith('#'));
    add('links-allowed', badLinks.length === 0, badLinks.join(' '));
    const missing = [...ALLOWED_LINKS, mailHref].filter((h) => !links.includes(h));
    add('links-complete', missing.length === 0, missing.map((h) => (h === mailHref ? 'the link to the email address, made by the script' : h)).join(' '));

    // name is the largest text
    const sizes = await page.evaluate(() => {
      const out = [];
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) {
        const n = walk.currentNode; if (!n.textContent.trim()) continue;
        const el = n.parentElement; const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        out.push({ px: parseFloat(cs.fontSize), inH1: !!el.closest('h1'), text: n.textContent.trim().slice(0, 40) });
      }
      return out;
    });
    const h1 = Math.min(...sizes.filter((s) => s.inH1).map((s) => s.px));
    const rest = sizes.filter((s) => !s.inH1).sort((a, b) => b.px - a.px)[0];
    add('name-largest', h1 > rest.px * 1.25, `h1 ${h1}px, next ${rest.px}px ("${rest.text}")`);

    // photo and intro end at the same height on desktop
    const geo = await page.evaluate(() => {
      const p = document.querySelector('[data-photo]'); const i = document.querySelector('[data-intro]');
      if (!p || !i) return null;
      const r = document.createRange(); r.selectNodeContents(i);
      const rects = [...r.getClientRects()].filter((x) => x.height > 0);
      const h1r = document.querySelector('h1').getBoundingClientRect();
      const pr = p.getBoundingClientRect();
      return { photoBottom: pr.bottom, photoTop: pr.top, photoW: pr.width, photoH: pr.height, introBox: i.getBoundingClientRect().bottom,
        introText: Math.max(...rects.map((x) => x.bottom)), h1Bottom: h1r.bottom, h1Top: h1r.top };
    });
    if (!geo) add('photo-intro-aligned', false, 'missing [data-photo] or [data-intro]');
    else {
      const d = Math.abs(geo.photoBottom - geo.introBox);
      add('photo-intro-aligned', d <= 1.5 && geo.introBox - geo.introText <= 10,
        `photo bottom ${geo.photoBottom.toFixed(1)}, intro box ${geo.introBox.toFixed(1)}, last text line ${geo.introText.toFixed(1)}`);
      add('order-name-role-photo', geo.h1Top < geo.photoTop && geo.h1Bottom <= geo.photoTop + 1, `h1 ${geo.h1Top.toFixed(0)}–${geo.h1Bottom.toFixed(0)}, photo top ${geo.photoTop.toFixed(0)}`);
      add('photo-sane-shape', geo.photoW >= 120 && geo.photoH / geo.photoW >= 0.8 && geo.photoH / geo.photoW <= 2.2, `${geo.photoW.toFixed(0)}×${geo.photoH.toFixed(0)}`);
    }
    const pageH = await page.evaluate(() => document.documentElement.scrollHeight);
    add('compact<=2-screens@1440x900', pageH <= 1800, `${pageH}px = ${(pageH / 900).toFixed(2)} screens`);
    add('landmarks', await page.evaluate(() => !!document.querySelector('main') && !!document.querySelector('header, [role=banner]') && document.querySelectorAll('h1').length === 1 && document.querySelectorAll('h2').length >= 2), '');
    add('track-present', await page.evaluate(() => !!document.querySelector('[data-track]')), '');
    shown = norm((await read(page)).text);
    await ctx.close();
  }

  // no horizontal page scroll, also with the text at twice its size on the narrowest screen, and the email address on one line
  const mailBroken = [];
  for (const w of [360, 390, 768, 1024, 1440, 1920]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 800 } });
    const page = await ctx.newPage();
    await page.goto(base); await page.evaluate(() => document.fonts.ready);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    add(`no-hscroll@${w}`, over <= 0, over > 0 ? `overflows by ${over}px` : '');
    const mailLines = (await mailState(page) || { lines: 0 }).lines;
    if (mailLines !== 1) mailBroken.push(`${w}px: ${mailLines ? `on ${mailLines} lines` : 'not shown'}`);
    if (w === 360) {
      const small = await page.evaluate(() => {
        const out = []; const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        while (walk.nextNode()) { const n = walk.currentNode; if (!n.textContent.trim()) continue; const cs = getComputedStyle(n.parentElement); if (cs.display === 'none') continue; const px = parseFloat(cs.fontSize); if (px < 11) out.push(`${px}px "${n.textContent.trim().slice(0, 24)}"`); }
        return out;
      });
      add('min-font-size>=11px@360', small.length === 0, small.slice(0, 4).join(', '));
      // a reader who doubles the size of the text: the page still fits the screen, so nothing on it may refuse to break
      await page.evaluate(() => document.documentElement.style.setProperty('font-size', '200%', 'important'));
      const big = await page.evaluate(() => {
        const m = document.querySelector('[data-mail]');
        return { over: document.documentElement.scrollWidth - document.documentElement.clientWidth, mailRight: m ? Math.ceil(m.getBoundingClientRect().right) : 0 };
      });
      add('no-hscroll@360-text-200%', big.over <= 0 && big.mailRight <= w, big.over > 0 ? `overflows by ${big.over}px${big.mailRight > w ? ', the email address is cut off at the right edge' : ''}` : '');
    }
    await ctx.close();
  }

  add('mail-on-one-line@360-1920', mailBroken.length === 0, mailBroken.join(', '));

  // scripts disabled: the intro is there, and the page shows the same text as with scripts
  {
    const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage(); await page.goto(base);
    const count = await page.locator('[data-intro]').count();
    const t = count ? norm(await page.locator('[data-intro]').first().textContent()) : '';
    const plain = norm((await read(page)).text);
    add('readable-without-js', t === norm(INTRO) && plain === shown, t !== norm(INTRO) ? 'the intro is not the approved text' : plain === shown ? '' : `text with scripts and without differs ${firstDiff(shown, plain)}`);
    await ctx.close();
  }

  // The email address. In the file it must be out of reach of the programs that collect addresses for spam, which read the source
  // and run no script; on the page a person must be able to read it, copy it and hear it, with scripts and without.
  {
    const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage(); await page.goto(base);

    // The sentence is written as README.md describes and in no other way: inside the one [data-mail] stand the part before the at
    // sign in [data-u], one piece with the hidden attribute, the at sign, the domain in [data-d], and nothing else.
    const shape = await page.evaluate(() => {
      const all = document.querySelectorAll('[data-mail]');
      const kids = all.length ? [...all[0].childNodes].map((n) => (n.nodeType === 1
        ? { tag: n.tagName, u: n.hasAttribute('data-u'), d: n.hasAttribute('data-d'), hidden: n.hasAttribute('hidden'), plain: n.children.length === 0 && [...n.childNodes].every((c) => c.nodeType === 3), text: n.textContent }
        : { node: n.nodeType, text: n.nodeValue })) : [];
      return { mails: all.length, us: document.querySelectorAll('[data-u]').length, ds: document.querySelectorAll('[data-d]').length, kids };
    });
    const flaws = [];
    const [ku, kh, kat, kd] = shape.kids;
    if (shape.mails !== 1 || shape.us !== 1 || shape.ds !== 1) flaws.push(`${shape.mails} [data-mail], ${shape.us} [data-u], ${shape.ds} [data-d] on the page, expected one of each`);
    else if (shape.kids.length !== 4 || !(ku.u && ku.plain && !ku.hidden) || !(kh.tag && kh.hidden && kh.plain && !kh.u && !kh.d) || kat.node !== 3 || !(kd.d && kd.plain && !kd.hidden)) {
      flaws.push(`[data-mail] must hold [data-u], one hidden piece, the at sign and [data-d], in this order and nothing else; it holds: ${shape.kids.map((k) => (k.tag ? `<${k.tag.toLowerCase()}${k.u ? ' data-u' : ''}${k.d ? ' data-d' : ''}${k.hidden ? ' hidden' : ''}>` : k.node === 3 ? JSON.stringify(k.text) : `node of type ${k.node}`)).join(' ')}`);
    } else {
      if (ku.text !== MAIL_USER) flaws.push(`[data-u] holds ${JSON.stringify(ku.text)}, not the first part of the address`);
      if (kd.text !== MAIL_HOST) flaws.push(`[data-d] holds ${JSON.stringify(kd.text)}, not the domain of the address`);
      if (kat.text !== '@') flaws.push(`between the hidden piece and [data-d] stands ${JSON.stringify(kat.text)}: the at sign must stand alone, directly before the domain`);
      const decoy = kh.text;
      if ((ascii(decoy).match(/[a-z]/gi) || []).length < 6) flaws.push(`the hidden piece ${JSON.stringify(decoy)} holds no readable words: it must tell a person who sees it what to do`);
      if (uncomment(decoy).trim() === '') flaws.push(`the hidden piece ${JSON.stringify(decoy)} is a comment in the syntax of mail addresses: a mail parser skips "(...)" and returns the real address`);
      if (/@/.test(tidy(decoy))) flaws.push(`the hidden piece ${JSON.stringify(decoy)} holds an at sign`);
      // Square brackets, and nothing after the closing one but a space: no address may hold that sign, so whatever a program does
      // with the spaces, the text before the at sign ends there. A full stop before the closing bracket: a program that deletes
      // the brackets then gets a first part that ends in a dot, which is no address, instead of somebody else's.
      if (!/^\s+\[[^\][]*\]\s+$/.test(decoy)) flaws.push(`the hidden piece ${JSON.stringify(decoy)} must be a space, words in one pair of square brackets and a space, with nothing else before or after`);
      else if (!/\.\]\s+$/.test(decoy)) flaws.push(`the hidden piece ${JSON.stringify(decoy)} must end its words with a full stop, directly before the closing bracket`);
    }
    add('mail-markup-as-designed', flaws.length === 0, flaws.join('; ') || `the hidden piece is ${JSON.stringify(kh.text)}`);

    // A file as such a program may see it: as it is, and with every decoding that needs no browser. The character references are
    // resolved by the browser, so that every named one is known; they and the percent-encoding are resolved twice.
    const unref = async (s) => {
      const refs = [...new Set(s.match(/&#?[a-z0-9]+;?/gi) || [])];
      const chars = await page.evaluate((list) => list.map((ref) => { const t = document.createElement('textarea'); t.innerHTML = ref; return t.value; }), refs);
      const table = new Map(refs.map((ref, i) => [ref, chars[i]]));
      return s.replace(/&#?[a-z0-9]+;?/gi, (ref) => table.get(ref));
    };
    const decode = async (s) => unpercent(unpercent(await unref(await unref(s))));
    const readings = async (s) => {
      const once = await unref(s);
      const twice = await decode(s);
      const asJs = tidy(unoctal(unjs(twice)));   // every decoding at once, the backslash escapes read as JavaScript and JSON
      const asCss = tidy(uncss(twice));          // the same, the backslash escapes read as CSS
      const text = untag(asJs, '');
      const bare = tidy(unoctal(unjs(await decode(unremark(s)))));   // the comments go first: one that stands inside a tag or a value hides nothing
      return [
        ['the file as it is', s],
        ['character references decoded', once],
        ['percent-encoding decoded', unpercent(s)],
        ['character references and percent-encoding decoded twice', twice],
        ['JavaScript and JSON escapes decoded', unoctal(unjs(s))],
        ['CSS escapes decoded', uncss(s)],
        ['every decoding at once, escapes as in JavaScript', asJs],
        ['every decoding at once, escapes as in CSS', asCss],
        ['tags removed', untag(s, '')],
        ['decoded, tags removed', text],
        ['decoded, tags removed, escapes as in CSS', untag(asCss, '')],
        ['decoded, tags replaced by spaces', untag(asJs, ' ')],
        ['comments removed', unremark(s)],
        ['comments removed, then decoded', bare],
        ['comments removed, then decoded, tags removed', untag(bare, '')],
        ['white space collapsed', s.replace(/\s+/g, ' ')],
        ['white space and invisible characters dropped', squeeze(s)],
        ['decoded, white space and invisible characters dropped', squeeze(asJs)],
        ['decoded, tags removed, white space and invisible characters dropped', squeeze(text)],
        ['decoded, tags removed, all but ASCII dropped', ascii(untag(twice, ''))],
        ['decoded, all but ASCII dropped', ascii(twice)],
        ['decoded, mail comments "(...)" dropped', uncomment(text)],
        ['decoded, string concatenation joined', unconcat(asJs), 'joined'],
        ['decoded, escapes as in CSS, string concatenation joined', unconcat(asCss), 'joined'],
        ['decoded, a written-out "at" and "dot" rewritten', unspell(asJs), 'respelled'],
        ['decoded, tags removed, a written-out "at" and "dot" rewritten', unspell(text), 'respelled'],
        ['decoded, comments and tags removed, a written-out "at" and "dot" rewritten', unspell(untag(bare, '')), 'respelled'],
      ];
    };
    // Rewriting " at " also hits the sentence itself, "Write to me at" followed by the first part: those words are put back, so that
    // what follows the first part is still read.
    const respell = (s) => s.replace(new RegExp(`\\bme@(?=${anyhow(MAIL_USER)})`, 'gi'), 'me at ');
    // What a real HTML parser hands over, with the corners a tag stripper never reaches: the text of the document, the content of
    // every <template>, the comments, and the attribute values of each element, joined.
    const parsed = await page.evaluate(() => {
      const text = []; const comments = []; const values = [];
      const walk = (root) => {
        const it = document.createNodeIterator(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_COMMENT);
        for (let n = it.nextNode(); n; n = it.nextNode()) {
          if (n.nodeType === 8) { comments.push(n.data); continue; }
          if (n.attributes.length) values.push([...n.attributes].map((a) => a.value).join(''));
          if (n.tagName === 'TEMPLATE') { text.push(n.content.textContent); walk(n.content); }
        }
      };
      walk(document);
      return [document.documentElement.textContent, ...text, ...comments, ...values].join('\n');
    });
    const bodyText = await page.evaluate(() => document.body.textContent);
    const views = [
      ...(await readings(html)).map(([label, s, kind]) => [label, kind === 'respelled' ? respell(s) : s, kind]),
      ['document.body.textContent', bodyText],
      ['document.body.textContent, white space and invisible characters dropped', squeeze(bodyText)],
      ['the document as an HTML parser returns it: text, template contents, comments and attribute values', parsed],
      ['the same, a written-out "at" and "dot" rewritten', respell(unspell(parsed))],
      ['the same, white space and invisible characters dropped', squeeze(parsed)],
    ];
    const around = (s, i) => JSON.stringify(s.slice(Math.max(0, i - 30), i + 40));
    const found = []; const scheme = [];
    for (const [label, s, kind] of views) {
      // each part of the address stands in the file once, in [data-u] and in [data-d], whatever the spelling of its dots ("dot",
      // [dot], a dot between spaces): a second copy of either is half of a second address
      const n = matches(s, anyhow(MAIL_USER));
      if (n !== 1) found.push(`${label}: the part before the at sign occurs ${n} times, expected once, in [data-u]`);
      const d = matches(s, anyhow(MAIL_HOST));
      if (d !== 1) found.push(`${label}: the domain of the address occurs ${d} times, expected once, in [data-d]`);
      // and nothing in the file has the shape of an address, at any domain
      const shaped = addressShaped(s);
      if (shaped >= 0) found.push(`${label}: ${around(s, shaped)}`);
      // the scheme of mail links; the page's own script holds it in two pieces, so the readings that join strings are left out
      const sch = kind === 'joined' ? -1 : s.search(/mailto:/i);
      if (sch >= 0) scheme.push(`${label}: ${around(s, sch)}`);
    }
    // not backwards and not in base64 either, in the file or inside what it embeds
    const twice = await decode(html); const asJs = tidy(unoctal(unjs(twice))); const asCss = tidy(uncss(twice));
    const backwards = [...MAIL_USER].reverse().join('');
    if ([html, asJs, asCss].some((s) => occurrences(s, backwards))) found.push('the part before the at sign is in the file backwards');
    const cores = [MAIL_USER, MAIL_USER.toUpperCase()].flatMap(base64Cores);
    if ([html, twice].some((s) => cores.some((c) => s.includes(c)))) found.push('the part before the at sign is in the file in base64');
    add('mail-no-mailto-in-file', scheme.length === 0, scheme.length ? scheme.join(' | ').slice(0, 400) : `${views.length} readings of the file`);
    add('mail-not-harvestable', found.length === 0, found.length ? `${found.length} finding(s): ${found.join(' | ').slice(0, 600)}`
      : `${views.length} readings of the file: none holds an address, each holds either part of it once`);

    // The rule holds for the whole repository, not for the built page alone: every file of this folder is read the same way. Left
    // out are the four other variants, which keep the earlier text until they are deleted, and what .gitignore keeps out of the
    // repository. In the page and in its source the sentence written as designed is taken out first; it is the one place where the
    // two parts may stand near each other, and mail-markup-as-designed looks at it. Everywhere else the parts stay apart: the
    // first part with an at sign and the domain after it, anything addressed at the domain, the first part after the scheme of
    // mail links, and the first part with an at sign right behind it are all refused, in every reading and every spelling.
    {
      const user = anyhow(MAIL_USER); const host = anyhow(MAIL_HOST);
      const refused = [
        ['both parts with an at sign between them', `${user}[\\s\\S]{0,40}?${AT_ANYHOW}[\\s\\S]{0,40}?${host}`],
        ['an address at the domain of the owner', `[.${ATEXT}]${AT_ANYHOW}${host}`],
        ['the scheme of mail links before the first part', `mailto:\\s*${user}`],
        ['the first part with an at sign behind it', `${user}${AT_ANYHOW}`],
      ];
      const tag = (attr) => `<span\\b[^<>]*\\b${attr}\\b[^<>]*>`;
      const designed = new RegExp(`(${tag('data-mail')}${tag('data-u')})${MAIL_USER.replace(/\W/g, '\\$&')}(</span>${tag('hidden')})[^<>@]*(</span>)@(${tag('data-d')})${MAIL_HOST.replace(/\W/g, '\\$&')}(</span></span>)`);
      const ignore = (fs.existsSync(path.join(root, '.gitignore')) ? fs.readFileSync(path.join(root, '.gitignore'), 'utf8') : '').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
      const skip = (rel) => /^(?:src\/)?(?:v1-f-personal|v3-swiss|v4-nightline|v5-system)\.html$/.test(rel) || /(?:^|\/)(?:node_modules|\.git)(?:\/|$)/.test(rel)
        || ignore.some((g) => (g.endsWith('/') ? (rel + '/').startsWith(g) : rel === g));
      const files = [];
      const walk = (dir) => {
        for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
          const rel = dir ? `${dir}/${e.name}` : e.name;
          if (skip(rel)) continue;
          if (e.isDirectory()) walk(rel); else if (e.isFile()) files.push(rel);
        }
      };
      walk('');
      const inFiles = [];
      for (const rel of files.sort()) {
        // read as text whatever the file is; the zero bytes go, so that a file saved as UTF-16 is read as well
        let body = fs.readFileSync(path.join(root, rel)).toString('utf8').replace(/\0/g, '');
        if (rel === `${name}.html` || rel === `src/${name}.html`) body = body.replace(designed, '$1$2$3$4$5');
        const hit = new Set();
        for (const [label, s] of await readings(body)) {
          for (const [what, source] of refused) {
            const at = s.search(new RegExp(source, 'i'));
            if (at >= 0 && !hit.has(what)) { hit.add(what); inFiles.push(`${rel}: ${what} (${label}) ${around(s, at)}`); }
          }
        }
      }
      add('mail-not-in-repository-files', inFiles.length === 0, inFiles.length ? `${inFiles.length} finding(s): ${inFiles.join(' | ').slice(0, 700)}`
        : `${files.length} files read, the four other variants and what .gitignore lists left out: the two parts stand together in none`);
    }

    // the structured data as a JSON parser returns it: no property for an address, no value that holds one or a part of one
    const ldFlaws = [];
    for (const m of html.matchAll(/<script\b[^>]*type=["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)) {
      let data;
      try { data = JSON.parse(m[1]); } catch (e) { ldFlaws.push('a JSON-LD block that is not valid JSON'); continue; }
      const walk = (v, where) => {
        if (typeof v === 'string') {
          const t = tidy(v).toLowerCase();
          if (t.includes(MAIL_USER.toLowerCase()) || t.includes('@') || /mailto/.test(t) || (t.includes(MAIL_HOST.toLowerCase()) && !/^https?:\/\//.test(t))) ldFlaws.push(`${where} holds ${JSON.stringify(v.slice(0, 60))}`);
        } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${where}[${i}]`));
        else if (v && typeof v === 'object') {
          for (const [k, x] of Object.entries(v)) {
            if (/^(?:email|contactPoints?)$/i.test(k)) ldFlaws.push(`property "${where ? where + '.' : ''}${k}"`);
            walk(x, where ? `${where}.${k}` : k);
          }
        }
      };
      walk(data, '');
    }
    add('mail-not-in-json-ld', ldFlaws.length === 0, ldFlaws.join('; ').slice(0, 300) || 'no email or contactPoint property, no value with a part of the address');
    await ctx.close();

    // on the page, without scripts and with them, on screen and in print
    const got = {};
    for (const js of [false, true]) {
      const mode = js ? 'js-on' : 'js-off';
      const c = await browser.newContext({ javaScriptEnabled: js, viewport: { width: 1440, height: 900 } });
      const pg = await c.newPage(); await pg.goto(base); await pg.evaluate(() => document.fonts.ready);
      const st = await mailState(pg);
      if (!st) {
        for (const id of ['sentence-as-approved', 'readable', 'selectable', 'spoken', 'printed']) add(`mail-${id}-${mode}`, false, 'no [data-mail] on the page');
        add(js ? 'mail-link-js-on' : 'mail-no-link-js-off', false, 'no [data-mail] on the page');
        await c.close(); continue;
      }
      got[mode] = st;
      const one = (s) => norm(s).includes(address);
      // the contact section shows the heading and the approved sentence, and nothing more: no second way of writing the address
      const foot = await pg.evaluate(() => {
        const m = document.querySelector('[data-mail]'); const f = m.closest('footer, section') || m.parentElement.parentElement;
        const h = f.querySelector('h1, h2, h3, h4');
        return { all: f.innerText, heading: h ? h.innerText : '', raw: h ? h.textContent : '' };
      });
      const sentence = contactSentence(address);
      const asApproved = norm(foot.raw) === CONTACT_HEADING && norm(st.text) === sentence && norm(foot.all) === norm(`${foot.heading} ${sentence}`);
      add(`mail-sentence-as-approved-${mode}`, asApproved, asApproved ? '' : `the contact section reads: ${norm(foot.all).slice(0, 300)}`);
      add(`mail-readable-${mode}`, one(st.text) && st.decoysShown === 0,
        one(st.text) ? (st.decoysShown ? `${st.decoysShown} hidden piece(s) of the address are displayed` : '') : `the sentence reads: ${norm(st.text)}`);
      add(`mail-selectable-${mode}`, one(st.selected) && norm(st.selected) === norm(st.text), one(st.selected) ? (norm(st.selected) === norm(st.text) ? '' : `selected "${norm(st.selected)}", shown "${norm(st.text)}"`) : `selecting the sentence gives: ${norm(st.selected)}`);
      const ax = await mailSpoken(pg);
      add(`mail-spoken-${mode}`, one(ax.spoken), one(ax.spoken) ? '' : `the accessibility tree gives: ${norm(ax.spoken)}`);
      if (js) {
        const l = st.links[0];
        const ok = st.links.length === 1 && l.href === mailHref && l.inside && norm(l.text) === address && ax.name === address;
        add('mail-link-js-on', ok, ok ? 'one link, to the address, named by the address'
          : st.links.length !== 1 ? `${st.links.length} links open a mail program, expected one`
            : [l.href === mailHref ? '' : `href is "${l.href}"`, l.inside ? '' : 'the link is outside [data-mail]', norm(l.text) === address ? '' : `its text is "${norm(l.text)}"`,
              ax.name === address ? '' : `its accessible name is ${JSON.stringify(ax.name)}`].filter(Boolean).join('; '));
      } else {
        add('mail-no-link-js-off', st.links.length === 0 && st.decoys > 0,
          st.links.length ? `${st.links.length} link(s) to a mail program without scripts: ${st.links.map((x) => x.href).join(' ')}` : st.decoys ? '' : 'nothing with the hidden attribute stands inside [data-mail]');
      }
      await pg.emulateMedia({ media: 'print' });
      const pr = await mailState(pg);
      add(`mail-printed-${mode}`, one(pr.text) && pr.decoysShown === 0 && pr.lines === 1,
        one(pr.text) ? (pr.lines === 1 ? '' : pr.lines ? `in print the address is on ${pr.lines} lines` : 'in print the address is not shown') : `in print the sentence reads: ${norm(pr.text)}`);
      await pg.emulateMedia({ media: 'screen' });
      if (js && st.links.length === 1) {
        // the link looks like the link that follows it in the footer, also under keyboard focus
        const look = () => pg.evaluate(() => {
          const cs = getComputedStyle(document.activeElement);
          return ['color', 'textDecorationLine', 'textDecorationStyle', 'textDecorationThickness', 'textUnderlineOffset', 'fontFamily', 'fontSize', 'fontWeight', 'fontStyle',
            'paddingTop', 'paddingBottom', 'outlineStyle', 'outlineWidth', 'outlineColor', 'outlineOffset', 'borderRadius', 'boxShadow', 'cursor'].map((k) => `${k} ${cs[k]}`);
        });
        const rest = () => pg.evaluate(() => {
          const a = [...document.querySelectorAll('a[href]')]; const i = a.findIndex((x) => /^mailto:/i.test(x.getAttribute('href')));
          const pick = (e) => { const cs = getComputedStyle(e); return ['color', 'textDecorationLine', 'textDecorationColor', 'outlineStyle'].map((k) => `${k} ${cs[k]}`); };
          return a[i + 1] ? [pick(a[i]), pick(a[i + 1])] : null;
        });
        const atRest = await rest();
        let onMail = false;
        for (let i = 0; i < 40 && !onMail; i++) {
          await pg.keyboard.press('Tab');
          onMail = await pg.evaluate(() => /^mailto:/i.test((document.activeElement.getAttribute && document.activeElement.getAttribute('href')) || ''));
        }
        const a = onMail ? await look() : [];
        await pg.keyboard.press('Tab');
        const next = await pg.evaluate(() => document.activeElement.tagName === 'A' && !!document.activeElement.closest('footer'));
        const b = next ? await look() : [];
        const diff = !atRest ? ['no link after it to compare with'] : !onMail ? ['the link cannot be reached with the Tab key'] : !next ? ['no footer link follows it in the Tab order']
          : [...atRest[0].filter((v, i) => v !== atRest[1][i]).map((v) => `at rest ${v}`), ...a.filter((v, i) => v !== b[i]).map((v) => `focused ${v}`)];
        const ring = a.some((v) => /^outlineStyle (?!none)/.test(v)) && a.some((v) => /^outlineWidth ([2-9]|\d\d)/.test(v));
        add('mail-link-like-footer-links', diff.length === 0 && ring, diff.length ? `differs from the next link: ${diff.join(', ')}` : ring ? 'same style at rest and under focus' : 'no focus ring');
      } else if (js) add('mail-link-like-footer-links', false, 'no single link to compare');
      await c.close();
    }
    if (got['js-on'] && got['js-off']) {
      const same = norm(got['js-on'].text) === norm(got['js-off'].text);
      add('mail-script-changes-no-text', same, same ? '' : `with scripts "${norm(got['js-on'].text)}", without "${norm(got['js-off'].text)}"`);
    }
  }

  // a page with a script: the career track follows the visitor's clock, only ever forward, and is the committed one without scripts.
  // --total on [data-track] counts the months from May 2015 to the month the track ends in, both included.
  if (execScripts.length) {
    const committed = Number((html.match(/data-track[^>]*style="[^"]*--total:\s*(\d+)/) || [])[1]);
    const mid = (months) => new Date(2015, 3 + committed + months, 15, 12);   // the middle of the month that many months after the committed end
    const track = async (when, js) => {
      const ctx = await browser.newContext({ javaScriptEnabled: js !== false, viewport: { width: 1440, height: 900 } });
      const page = await ctx.newPage();
      if (when) await page.clock.install({ time: when });
      await page.goto(base);
      const got = await read(page);
      await ctx.close();
      return got;
    };
    if (!committed) add('track-follows-clock', false, 'no committed --total in the style attribute of [data-track]');
    else {
      const still = await track(null, false);
      const lastYear = 2015 + Math.floor((committed + 3) / 12);   // the year the committed track ends in
      const years = Array.from({ length: lastYear - 2014 }, (_, i) => String(2015 + i));
      const yearsOk = still.labels.length === years.length + 1 && still.labels.slice(0, -1).join(' ') === years.join(' ') && !/^\d{4}$/.test(still.labels[years.length]);
      add('track-static-without-js', still.total === committed && yearsOk,
        `--total ${still.total}, committed ${committed}; labels "${still.labels.join(' ')}", expected 2015 to ${lastYear} and one closing label`);
      const later = await track(mid(18));
      const want = still.labels.slice();   // the committed labels, with the new years put before the closing label ("now")
      const closing = /^\d{4}$/.test(want[want.length - 1] || '') ? [] : want.splice(-1);
      for (let y = mid(0).getFullYear() + 1; y <= mid(18).getFullYear(); y++) if (!want.includes(String(y))) want.push(String(y));
      want.push(...closing);
      add('track-follows-clock', later.total === committed + 18 && later.labels.join(' ') === want.join(' '),
        `clock ${mid(18).toISOString().slice(0, 7)}: --total ${later.total}, expected ${committed + 18}; labels end with "${later.labels.slice(-4).join(' ')}", expected "${want.slice(-4).join(' ')}"`);
      add('track-script-changes-no-text', norm(later.text) === norm(still.text), norm(later.text) === norm(still.text) ? '' : `text at that clock and without scripts differs ${firstDiff(norm(later.text), norm(still.text))}`);
      const earlier = await track(mid(-24));
      add('track-ignores-earlier-clock', earlier.total === committed && earlier.labels.join(' ') === still.labels.join(' '), `clock ${mid(-24).toISOString().slice(0, 7)}: --total ${earlier.total}`);
      const absurd = await track(mid(12 * 150));
      add('track-ignores-absurd-clock', absurd.total === committed && absurd.labels.join(' ') === still.labels.join(' '), `clock ${mid(12 * 150).toISOString().slice(0, 7)}: --total ${absurd.total}`);
    }
  }

  // axe-core, WCAG 2.2 A and AA, light and dark
  {
    let axePath = process.env.AXE_PATH;
    if (!axePath) { try { axePath = require.resolve('axe-core/axe.min.js'); } catch (e) { axePath = null; } }
    if (!axePath) add('axe-wcag22aa', false, 'axe-core not found, set AXE_PATH');
    else for (const [w, scheme] of [[1440, 'light'], [1440, 'dark'], [390, 'light'], [390, 'dark']]) {
      const ctx = await browser.newContext({ bypassCSP: true, viewport: { width: w, height: 900 }, colorScheme: scheme, reducedMotion: 'reduce' });
      const page = await ctx.newPage(); await page.goto(base); await page.evaluate(() => document.fonts.ready);
      await page.addScriptTag({ path: axePath });
      const res = await page.evaluate(() => window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }));
      const v = res.violations.map((x) => `${x.id} (${x.nodes.length}): ${x.nodes.slice(0, 3).map((n) => n.target.join(' ') + (n.any[0] && n.any[0].data && n.any[0].data.contrastRatio ? ` ratio ${n.any[0].data.contrastRatio}` : '')).join('; ')}`);
      add(`axe-wcag22aa@${w}-${scheme}`, v.length === 0, v.join(' || ').slice(0, 500));
      await ctx.close();
    }
  }

  // keyboard: every link reachable with a visible focus indicator
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage(); await page.goto(base);
    const total = await page.locator('a[href]').count();
    let visible = 0; const weak = []; const seen = new Set();
    for (let i = 0; i < total + 2; i++) {
      await page.keyboard.press('Tab');
      const f = await page.evaluate(() => {
        const e = document.activeElement; if (!e || e === document.body) return null;
        const cs = getComputedStyle(e);
        return { at: [...document.querySelectorAll('*')].indexOf(e), text: (e.textContent || '').trim().slice(0, 30), outline: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2, shadow: cs.boxShadow !== 'none' };
      });
      if (!f || seen.has(f.at)) continue;   // the Tab key went round: this stop is counted already
      seen.add(f.at);
      if (f.outline || f.shadow) visible++; else weak.push(f.text);
    }
    add('focus-visible', weak.length === 0 && visible >= total, `${visible} of ${total} focus stops show an outline${weak.length ? '; weak: ' + weak.join(', ') : ''}`);
    await ctx.close();
  }

  await browser.close(); server.close();
  const failed = results.filter((r) => !r.pass);
  if (asJson) console.log(JSON.stringify({ name, passed: results.length - failed.length, failed: failed.length, results }, null, 1));
  else {
    for (const r of results) console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.id}${r.detail ? '  — ' + r.detail : ''}`);
    console.log(`\n${name}: ${results.length - failed.length} passed, ${failed.length} failed`);
  }
  process.exit(failed.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
