# Site variants (phase 1)

Five complete, self-contained candidates for the new gianlu.ca. Gianluca chose
**`v2-paper.html`**; it carries his corrections to the text and is the one being
finished. The other four keep the earlier text and stay only for comparison.
This folder is removed at cutover.

| File | Direction |
| --- | --- |
| `v1-f-personal.html` | The reference mock-up "F · Personal": near-black, lime, Space Grotesk / Inter / JetBrains Mono |
| `v2-paper.html` | Warm paper, Newsreader serif, brick-red accent, career as an engraved ruler |
| `v3-swiss.html` | White, black and cobalt, Archivo, strict grid, career as solid proportional blocks |
| `v4-nightline.html` | Navy and amber, IBM Plex, identity column on the right, career as a transit line |
| `v5-system.html` | No embedded fonts, follows the light or dark preference, violet accent, career as a stepped Gantt |

## Open them

Open `variants/index.html` in a browser. The bar on top switches between the
five pages and between full width, 768 px and 390 px. Each page also opens on
its own by double-clicking its file. Nothing needs a server.

## Edit and rebuild

The pages are generated. Edit the hand-written sources in `src/`, then run:

```bash
python3 variants/build.py
```

`build.py` uses only the Python standard library. It replaces `{{font:NAME}}`
with the matching file from `assets/fonts/` and `{{photo}}` with
`assets/photo-standin.jpg`, both as data URIs, and fails if a page exceeds
300 KB or the embedded photo exceeds 60 KB.

- `CONTENT.md` is the copy deck: the words every variant uses. The intro is
  Gianluca's own text. Everything marked draft there still needs his
  confirmation.
- `assets/photo-standin.jpg` is a crop of the portrait from the old site. It
  stands in until a current photo is supplied.
- `assets/fonts/` holds WOFF2 files subsetted to Basic Latin plus a few
  punctuation marks and arrows. All families are under the SIL Open Font
  License 1.1.

## Check

`tools/` holds two development scripts. They need Node.js with Playwright and,
for the accessibility check, axe-core. They are not part of the build.

```bash
node variants/tools/shoot.cjs v1-f-personal
AXE_PATH=/path/to/axe.min.js node variants/tools/check.cjs v1-f-personal
```

`shoot.cjs` writes screenshots at 1440 px and 390 px to `shots/`, which is not
committed. `check.cjs` runs the brief's acceptance criteria that can be tested
automatically: one network request, a Content-Security-Policy with the
directives of the brief and no other, a clean console, file size, the intro
word for word, only the approved links, the name as the largest text, photo and
intro ending at the same height, no horizontal scroll from 360 px to 1920 px,
axe-core WCAG 2.2 A and AA in light and dark, visible focus, and the same
visible text with JavaScript disabled as with it. For a page with a script it
also checks that `script-src` lists only the hashes of the scripts on the page
with no `script-src-elem` or `script-src-attr` beside it, that the career track
follows a later clock and ignores an earlier or absurd one, that the script
changes no text outside the row of year labels, and that without scripts the
track is the committed one, with year labels that match the committed
`--total`.

## Career track of the chosen page

The ruler in `src/v2-paper.html` is driven by a few numbers, explained in the
comment above the track. Months are counted from May 2015.

The end of the ruler follows the visitor's date. One short inline script at
the head of the track raises `--total` to the current month and adds the year
labels that are missing; it never shortens the track, ignores a clock more than
twenty years past the committed month, and touches nothing else. It stands
before the ruler so that the ruler is never drawn at its committed length first.
It is the only script on the page, and the Content-Security-Policy allows it by
the SHA-256 hash of its exact text, nothing wider.

Without scripts the ruler ends at the committed month, so the committed numbers
are the fallback and are worth refreshing whenever the page is edited. Twenty
years after the committed month the script stops following the clock and the
ruler shows the committed month again.

- To refresh the fallback, set `--total` on the track to
  `(year - 2015) x 12 + month - 4` and, if a new year has begun, add it to the
  list of year labels.
- To add a period, give the entry that was last its length `--n` and a closing
  date, then copy an entry to the end with its start month `--a` and no `--n`.
  This stays a manual edit: the script only moves "now".
- After any edit of the script, even of a space, rebuild and replace the hash
  in `script-src` with the output of the command below. With a wrong hash the
  browser refuses the script and the page stays as committed; `check.cjs`
  reports it. Keep LF line endings in the file: the browser hashes the script
  with LF, the command hashes the bytes as they are.

```bash
python3 -c "import re,sys,hashlib,base64; s=re.search(rb'[<]script>(.*?)[<]/script>',open(sys.argv[1],'rb').read(),re.S).group(1); print(chr(39)+'sha256-'+base64.b64encode(hashlib.sha256(s).digest()).decode()+chr(39))" variants/v2-paper.html
```

Brackets, numbers, the accent on the current period and the layout of the
entries follow by rule. `src/v2-paper-test5.html` is a local, uncommitted test
page with a fictional fifth period that was used to prove this.
