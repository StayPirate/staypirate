# How gianlu.ca is made

The personal site of Gianluca Gabrielli is one self-contained page, served by
GitHub Pages from the root of `master`. The page makes one network request,
for itself; its styles, scripts, fonts and photo are inside it.

| Path | What it is |
| --- | --- |
| `index.html` | The page. It is generated: edit `_src/index.html` instead. |
| `CNAME` | The domain GitHub Pages serves the site at. |
| `static/` | The files the page links to: the thesis, the slides of one talk and the flyers of two; and `og-v1.jpg`, the link preview image. |
| `_src/` | What the page is built from, and this file. The Jekyll build that GitHub Pages runs skips folders whose name starts with an underscore, so it is not published: do not add a `.nojekyll` file. |

The `README.md` at the root is not about the site: the repository has the name
of the GitHub account, so GitHub shows that file on the profile page. Its
images are in `_profile/`, drawn by `_profile/build.mjs`, and are not published
on the site either.

## Edit and build

Edit `_src/index.html`, then run:

```bash
python3 _src/build.py
```

and commit the source together with the new `index.html`. `build.py` uses only
the Python standard library. It puts the fonts of `_src/fonts/`, the photo
`_src/photo.jpg` and the spoken name `_src/name.mp3` into the page as data URIs, in place of the placeholders that
name them in the source. It fails if a placeholder is left, if the page is over
300 KB, or if a script hash is stale (see "Script hashes").

How to maintain each part is written where the part is, in four comments in
the source: beside the name (the spoken name), above the career track
(refresh the committed month, add a period), above the list of "Things I
make" (add a thing, add a link) and in the footer (the email address).

- The fonts are Newsreader (400, 400 italic, 500) and IBM Plex Mono (400),
  subsetted to Basic Latin plus a few punctuation marks and arrows, both under
  the SIL Open Font License 1.1, whose text is beside them in `_src/fonts/`.
- `_src/photo.jpg` is the portrait, 720 by 800 pixels and under 60 KB. The
  page fills its frame from the top edge of the photo down, so the head sits
  close to that edge. To change it, replace the file with one of the same
  shape and rebuild.
- `_src/name.mp3` is the name spoken by a synthetic voice (OpenAI gpt-audio,
  voice "echo", generated through OpenRouter), 2 seconds of mono MP3 at
  48 kbps. The button beside the name says that the voice is synthetic, as
  the provider's terms ask; `media-src data:` in the Content-Security-Policy
  lets it play.

## Link preview

When someone shares the site, chat apps and social sites (WhatsApp, Telegram,
LinkedIn and others) read the Open Graph tags in the head of the page: a
title, a description, the address and an image. The image is
`static/og-v1.jpg`, 1200 by 630 pixels and under 300 KB; visitors' browsers
never download it, so the page still makes one request. Its source is
`_src/og-card.html`, a card in the colours and fonts of the page.

To change it, edit the card, render it at 1200 by 630 (a screenshot of the
card in a browser window of that size), save it as a JPEG under a new name,
`og-v2.jpg` and so on, and point `og:image` at it: the apps keep an image by
its address, so a new name is what makes them take the new one. Delete the old
file a few weeks later. Then refresh the previews that the apps keep: LinkedIn
Post Inspector, @WebpageBot on Telegram; WhatsApp takes a changed address, for
example `https://gianlu.ca/?v=2`.

## Script hashes

The page has three inline scripts: one shows the button beside the name and
plays the name, one moves the end of the career track to the visitor's month,
one turns the email address into a link. `script-src` in the
Content-Security-Policy at the top of the source lists one SHA-256 hash for
each, written by hand, in the order of the page. After any edit of a script,
even of a space, run the build: it fails and prints the hash to put in place
of the old one. With a wrong hash the browser refuses that script, and its
part of the page stays as committed: the button stays hidden, the track ends
at the committed month, or the address stays plain text. The JSON-LD block is data and needs no hash.

## Check

```bash
AXE_PATH=/path/to/axe.min.js node _src/check.cjs
```

`check.cjs` is not part of the build; it needs git and Node.js with Playwright
and axe-core. It opens the built page in Chromium and tests that it makes one
request, that the policy and its hashes are in place, the size, the same text
without scripts, no horizontal scroll from 360 px, WCAG 2.2 AA, the printed
list of link addresses, the layout on a desktop screen, the button that plays
the name, the link preview and the career track following the clock. It also
reads every file of the repository for the email address in one piece. It ends
with `N passed, 0 failed`.

## Email address

The repository and the page are public, and programs that collect addresses
for spam read such files as text; most run no script. So the address is
**never written in one piece in any file**, and is not used as the author
address of commits.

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
source, then build. No hash changes. The checker fails if the sentence is not
written exactly as above, or if any file of the repository holds the address
in one piece, as it is or with its tags stripped and its character references
decoded. It does not look for copies spelled out in words ("at", "dot"): do
not write any.
