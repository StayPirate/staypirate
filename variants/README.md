# Site variants (phase 1)

Five complete, self-contained candidates for the new gianlu.ca. Gianluca chose
**`v2-paper.html`**; it carries his corrections to the text and is the one being
finished. The other four keep the earlier text, the earlier contact address
included, and stay only for comparison: `check.cjs` follows the chosen page and
no longer passes on them. This folder is removed at cutover. Two files of the
old site are kept then, because the chosen page links to them: the thesis PDF
and `OTR.odp`, both in `static/`.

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
- A link added to the chosen page also goes into the list of addresses in its
  print style sheet, into `ALLOWED_LINKS` in `tools/check.cjs` and into the
  allowed links of `CONTENT.md`: the checker fails on a link it does not know.
  The comment above "Things I make" in the source says how to add a row there.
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
intro ending at the same height, no horizontal scroll from 360 px to 1920 px
nor at 360 px with the text at twice its size, axe-core WCAG 2.2 A and AA in
light and dark, visible focus, and the same visible text with JavaScript
disabled as with it. For a page with a script it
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
the at sign and the domain are always kept apart, and on the page each of the
two is written exactly once.

In `src/v2-paper.html` the contact sentence holds the address as plain text in
three pieces inside `[data-mail]`: the part before the at sign in `[data-u]`,
the at sign, the domain in `[data-d]`. Between the first part and the at sign
stands a short piece with the `hidden` attribute, ` [remove this.] `. A browser
does not show, select, copy, print or read aloud what is hidden, so a visitor
gets the real address; the style sheet repeats the rule
(`[hidden] { display: none !important }`) so that no other rule can undo it. A
program that strips the tags gets the hidden words in the middle and finds no
address. Four things about the hidden piece are deliberate:

- It is made of words. A person whose reader ignores `hidden` sees them, so
  they must tell that person what to do.
- It stands in square brackets. Without brackets the pieces form something
  address-shaped again once the spaces are dropped. Round brackets are worse
  than none: `(...)` is a comment in the syntax of mail addresses (RFC 5322),
  so a mail parser skips it and returns the real address. Nothing follows the
  closing bracket but a space: no address may hold that sign, so the text
  before the at sign ends there however a program treats the spaces.
- Its words end with a full stop, directly before the closing bracket. A
  program that deletes the brackets and joins the rest gets a first part that
  ends in a dot. That is no valid address; without the full stop it would be
  a valid one, at the owner's domain, that may be somebody else's mailbox.
- It stands before the at sign. After it, a program that strips the tags
  would get a working-looking address at another domain, which may be
  somebody else's mailbox.

The second inline script of the page, right after the sentence, turns that
text into a link that opens the visitor's mail program. It reads the two parts
from the sentence and joins them, so the script holds no address. It also
writes the scheme name of the link in two pieces, so that the page does not
hold that word whole either (this file and `check.cjs` do, with no address
after it, which is harmless). The text of the link is the address, so the page
reads the same with scripts and without, and the link takes the style and the
focus ring of the other footer links. Without scripts, or if the browser
refuses the script, the address stays readable, selectable text. The print
style sheet needs nothing special: the address prints as part of the sentence,
and the table of link addresses under it lists the web links only.

Nothing in the current address invites a line break (it has no hyphen), so it
stays on one line at every width from 360 px. It is not forced to: like the
links, it may break as a last resort (`overflow-wrap: anywhere`), so that a
reader who enlarges the text a lot gets a broken address instead of a page
wider than the screen.

What this does not stop, and no way of writing an address that people can read
will:

- A program that runs the page in a real browser. Once the script has run, the
  page holds an ordinary mail link. That is the price of a link that can be
  clicked; building the link only at the first pointer or keyboard contact
  would lower it a little, at the cost of more script.
- A program written against this very trick: one that drops bracketed inserts
  or the words "remove this", that honours `hidden` without a browser, or that
  joins the text around a lone at sign. Any hidden piece can be undone by
  someone who aims at it; square brackets only close the route that the mail
  standard itself offers.
- What is already in the history. Commit `f3cf875` of this branch wrote the
  hidden piece in round brackets, the form a mail parser undoes. The address
  was never committed in one piece, but do not publish the page from that
  commit.
- Addresses published elsewhere. The other variants and the old site files in
  this repository, and its history, still hold earlier addresses of the owner.
  If the new address is only another name for a mailbox whose earlier address
  is public, mail sent to the earlier one arrives all the same; only a
  different first part, or an alias, changes that. Do not use the new address
  as the author address of commits either.

To change the address:

- Edit the text of `[data-u]` and `[data-d]` in `src/v2-paper.html`, the two
  cells in the Contact section of `CONTENT.md` and the constants `MAIL_USER`
  and `MAIL_HOST` in `tools/check.cjs`, then rebuild. The script does not
  change, so no hash changes.
- An address with a hyphen can break across lines at the hyphen, at ordinary
  widths too. If `mail-on-one-line@360-1920` fails after a change, that is the
  cause. Do not swap the hyphen for a non-breaking one, which is another
  character and makes the address wrong: give `.mail` the rule
  `white-space: nowrap` from the width at which the address fits on a line,
  and keep `overflow-wrap: anywhere` below that width.
- Do not add the address anywhere else, whole or in part, in any spelling
  (no `[at]` or `[dot]`, no reversed or encoded copy, no second copy of
  either part), and do not add an `email` or `contactPoint` property to the
  JSON-LD.

`check.cjs` guards all of this with the checks whose name starts with `mail-`:

- `mail-markup-as-designed`: `[data-mail]` holds `[data-u]`, one hidden piece,
  the at sign and `[data-d]`, in this order and nothing else; the two parts are
  those of the address; the hidden piece is a space, words in one pair of
  square brackets that end with a full stop, and a space.
- `mail-not-harvestable` and `mail-no-mailto-in-file` read the built file the
  way such programs do: as it is; with character references and
  percent-encoding decoded, twice; with the escapes of JavaScript, JSON and CSS
  decoded; with look-alike characters folded and invisible ones dropped;
  without tags; without HTML comments, then decoded; with white space
  collapsed or dropped, before and after decoding; with everything but ASCII
  dropped; with `(...)` comments dropped; with joined strings (`'a' + 'b'`,
  and the `"a" "b"` of CSS) put together; with a written-out "at" or "dot"
  (`[at]`, `(dot)`, `punto` and the like) turned into the sign; as the text of
  the document; and as an HTML parser returns the document, with the content
  of `<template>` elements, the comments and the attribute values. In every
  reading each of the two parts must occur exactly once, whatever the spelling
  of its dot, nothing may have the shape of an address at any domain, with any
  sign the mail standard allows before the at sign, and `mailto:` may not
  occur. The first part may not occur backwards or in base64 either.
- `mail-not-in-repository-files` applies the rule to the repository: it reads
  every file of `variants/` in the same readings, except the four other
  variants and what `.gitignore` lists. It refuses the two parts with an at
  sign between them, anything addressed at the owner's domain, the first part
  after `mailto:` and the first part with an at sign right behind it, in any
  spelling. The sentence of the page, written as designed, is the one place
  where the parts may stand near each other. The split forms that pass are the
  ones in use: two table cells in `CONTENT.md`, two constants in `check.cjs`.
- `mail-not-in-json-ld`: the structured data, as a JSON parser returns it, has
  no `email` or `contactPoint` and no value holding an at sign or a part of
  the address.
- `mail-sentence-as-approved`: with scripts off and on, the contact section
  shows its heading and the sentence of the copy deck, and nothing more, so
  that no second way of writing the address can be added beside it.
- With scripts off and on, the sentence as rendered, as selected for copying,
  as given to screen readers and as printed holds the address in one piece on
  one line; with scripts there is exactly one mail link, to the address, named
  by the address and styled like its neighbour, also under focus; without
  scripts there is none; and the script changes no visible text.
- `no-hscroll@360-text-200%`: at 360 px with the text at twice its size the
  page does not scroll sideways and the address is not cut off.

If `mail-not-harvestable` reports that the part before the at sign occurs
twice, the page spells the dotted form somewhere else: write the name with a
space there, as in the heading. If it reports the domain twice, the domain is
written somewhere outside `[data-d]`: take it out.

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
