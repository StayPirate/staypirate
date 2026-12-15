# Site variants (phase 1)

Five complete, self-contained candidates for the new gianlu.ca. Gianluca chose
**`v2-paper.html`**; it carries his corrections to the text and is the one being
finished. The other four keep the earlier text, the earlier contact address
included, and stay only for comparison: `check.cjs` follows the chosen page and
no longer passes on them. This folder is removed at cutover.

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
node variants/tools/shoot.cjs v2-paper
AXE_PATH=/path/to/axe.min.js node variants/tools/check.cjs v2-paper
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
`--total`. The checks whose name starts with `mail-` cover the email address
and are described in the section on it below.

## Career track of the chosen page

The ruler in `src/v2-paper.html` is driven by a few numbers, explained in the
comment above the track. Months are counted from May 2015.

The end of the ruler follows the visitor's date. One short inline script at
the head of the track raises `--total` to the current month and adds the year
labels that are missing; it never shortens the track, ignores a clock more than
twenty years past the committed month, and touches nothing else. It stands
before the ruler so that the ruler is never drawn at its committed length first.
The page has one other script, for the email address (next section). The
Content-Security-Policy allows each of the two by the SHA-256 hash of its exact
text, nothing wider.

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
- After any edit of the script, even of a space, recompute the hashes as
  described under "Script hashes" below.

Brackets, numbers, the accent on the current period and the layout of the
entries follow by rule. `src/v2-paper-test5.html` is a local, uncommitted test
page with a fictional fifth period that was used to prove this.

## Email address of the chosen page

This repository is public and so is the page. Programs that collect addresses
for spam read such files as text: they look for `mailto:` and for anything
shaped like an address, also after removing the tags or decoding character
references and percent-encoding. Most run no script and apply no style sheet.
So the address is **never written in one piece in any committed file**, in any
encoding: not in the page, not in a link, not in the JSON-LD, not in a
comment, not in `CONTENT.md`, not in `check.cjs`, not here. The part before
the at sign and the domain are always kept apart.

In `src/v2-paper.html` the contact sentence holds the address as plain text in
three pieces inside `[data-mail]`: the part before the at sign in `[data-u]`,
the at sign, the domain in `[data-d]`. Between the first part and the at sign
stands a short piece with the `hidden` attribute, ` (remove this) `. A browser
does not show, select, copy, print or read aloud what is hidden, so a visitor
gets the real address; the style sheet repeats the rule
(`[hidden] { display: none !important }`) so that no other rule can undo it. A
program that strips the tags gets the hidden words in the middle and finds no
address. A person whose reader ignores `hidden` sees those words, so they must
keep making sense. They must also keep their brackets: without them the pieces
form something address-shaped again once the spaces are dropped.

The second inline script of the page, right after the sentence, turns that
text into a link that opens the visitor's mail program. It reads the two parts
from the sentence and joins them, so the script holds no address; it even
writes the scheme name of the link in two pieces. The text of the link is the
address, so the page reads the same with scripts and without, and the link
takes the style and the focus ring of the other footer links. Without scripts,
or if the browser refuses the script, the address stays readable, selectable
text. The print style sheet needs nothing special: the address prints as part
of the sentence, and the table of link addresses under it lists the web links
only.

What this does not stop: a program that runs the page in a real browser, or
that knows this page in particular. Nothing readable by people can.

- To change the address, edit the text of `[data-u]` and `[data-d]` in
  `src/v2-paper.html`, the two cells in the Contact section of `CONTENT.md`
  and the constants `MAIL_USER` and `MAIL_HOST` in `tools/check.cjs`, then
  rebuild. The script does not change, so no hash changes.
- Do not add the address anywhere else, and do not add an `email` property to
  the JSON-LD.

`check.cjs` reads the built file the way such programs do (as it is, without
tags, with character references and percent-encoding decoded, with white space
collapsed or dropped, and as the text of the document) and fails if any reading
holds `mailto:` or an address at the owner's domain. It also checks, with
scripts off and on, that the sentence as rendered, as selected for copying, as
given to screen readers and as printed holds the address in one piece on one
line; that with scripts there is exactly one mail link, to the address, named
by the address and styled like its neighbour, also under focus; and that
without scripts there is none.

## Script hashes

`script-src` in the Content-Security-Policy of `src/v2-paper.html` lists one
SHA-256 hash for each inline script, written by hand; `build.py` does not
compute them. After any edit of a script, even of a space, rebuild and run the
command below. It prints the hash of every inline script in the order of the
page, the career track first and the email link second: put them in
`script-src` separated by a space, then rebuild again. The JSON-LD block is
data, is not run, and needs no hash.

```bash
python3 -c "import re,sys,hashlib,base64; [print(chr(39)+'sha256-'+base64.b64encode(hashlib.sha256(s).digest()).decode()+chr(39)) for s in re.findall(rb'[<]script>(.*?)[<]/script>',open(sys.argv[1],'rb').read(),re.S)]" variants/v2-paper.html
```

With a wrong hash the browser refuses that script: the track stays as
committed, or the address stays plain text. `check.cjs` reports it. Keep LF
line endings in the file: the browser hashes a script with LF, the command
hashes the bytes as they are.
