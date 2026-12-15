# The new gianlu.ca

One self-contained page: **`v2-paper.html`**, built from `src/v2-paper.html`.
`CONTENT.md` is the copy deck, the source of truth for its words and links.

Leftovers of the comparison phase, to delete at publication: the other four
variants (`v1`, `v3`, `v4`, `v5`, built and in `src/`), `index.html`, the local
test page `v2-paper-test5` with its `.gitignore`, and the fonts the page does
not embed. To keep: the page and its source, `build.py`, `tools/check.cjs`,
`CONTENT.md`, this file, the photo and four fonts in `assets/`, and the two
files in `static/` the page links to (the thesis PDF, `OTR.odp` and the two
talk flyers). The paths
are constants at the top of `build.py` and `tools/check.cjs`.

## Edit and build

The page is generated. Edit `src/v2-paper.html`, then run:

```bash
python3 variants/build.py
```

`build.py` uses only the Python standard library. It replaces `{{font:NAME}}`
with `assets/fonts/NAME.woff2` and `{{photo}}` with `assets/photo.jpg`,
both as data URIs. It fails if a placeholder is left, if the page is over
300 KB, or if a script hash is stale (see "Script hashes").

How to maintain each part is written where the part is, in three comments in
the source: above the career track (refresh the committed month, add a
period), above the list of "Things I make" (add a thing, add a link) and in
the footer (the email address).

- The fonts are Newsreader (400, 400 italic, 500) and IBM Plex Mono (400),
  subsetted to Basic Latin plus a few punctuation marks and arrows, both under
  the SIL Open Font License 1.1.
- `assets/photo.jpg` is the portrait, 720 by 800 pixels and under 60 KB. The
  page fills its frame from the top edge of the photo down, so the head sits
  close to that edge. To change it, replace the file with one of the same
  shape and rebuild.

## Script hashes

The page has two inline scripts: one moves the end of the career track to the
visitor's month, one turns the email address into a link. `script-src` in the
Content-Security-Policy at the top of the source lists one SHA-256 hash for
each, written by hand, in the order of the page. After any edit of a script,
even of a space, run the build: it fails and prints the hash to put in place
of the old one. With a wrong hash the browser refuses that script, and its
part of the page stays as committed: the track ends at the committed month, or
the address stays plain text. The JSON-LD block is data and needs no hash.

## Check

```bash
AXE_PATH=/path/to/axe.min.js node variants/tools/check.cjs
```

`check.cjs` is not part of the build; it needs git and Node.js with Playwright
and axe-core. It opens the built page in Chromium and tests what the brief
asks, in that order: one request, the policy and its hashes, the size, the same
text without scripts, no horizontal scroll from 360 px, WCAG 2.2 AA, the
printed list of link addresses, the layout on a desktop screen, the career track following the
clock. It compares the words and the links of the page with `CONTENT.md`, and
reads every file of the repository for the address in one piece. It ends with
`N passed, 0 failed`.

## Email address

The repository and the page are public, and programs that collect addresses
for spam read such files as text; most run no script. So the address is
**never written in one piece in any file**, and is not used as the author
address of commits. The two parts stand apart in the page and in two table
cells of `CONTENT.md`.

In the page the contact sentence holds the address as plain text inside
`[data-mail]`: the part before the at sign in `[data-u]`, a piece with the
`hidden` attribute, ` [remove this.] `, the at sign, and the domain in
`[data-d]`. A browser does not show, select, copy, print or read aloud what is
hidden, so a visitor gets the address; a program that strips the tags gets the
hidden words in the middle. The script after the sentence joins the parts into
a link; without scripts the address stays readable text. Four things about the
hidden piece are deliberate:

- It is made of words: a person whose reader ignores `hidden` sees them, and
  they say what to do.
- It stands in square brackets, which no address may hold. Round brackets
  would be worse than none: `(...)` is a comment in the syntax of mail
  addresses, so a mail parser skips it and returns the real address.
- Its words end with a full stop: a program that deletes the brackets gets a
  first part ending in a dot, which is no valid address.
- It stands before the at sign: after it, stripping the tags would leave a
  working-looking address at another domain, maybe somebody's mailbox.

This does not stop a program that runs the page in a browser, where the script
has made an ordinary mail link, nor one written against this very trick.

To change the address, edit the text of `[data-u]` and `[data-d]` in the
source and the two cells in the Contact section of `CONTENT.md`, which the
checker reads, then build. No hash changes. The checker
fails if the sentence is not written exactly as above, or if any file of the
repository holds the address in one piece, as it is or with its tags stripped
and its character references decoded. It does not look for copies spelled out
in words ("at", "dot"): do not write any.
