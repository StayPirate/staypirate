#!/usr/bin/env python3
"""Embed fonts and the photo into the variant pages.

Standard library only. Reads every variants/src/*.html, replaces the
placeholders below, and writes variants/<same name>.html.

  {{font:NAME}}  ->  data:font/woff2;base64,...   from assets/fonts/NAME.woff2
  {{photo}}      ->  data:image/jpeg;base64,...   from assets/photo-standin.jpg

Usage:  python3 variants/build.py [name ...]     (no name = build all)
"""
import base64
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent
SRC = ROOT / "src"
FONTS = ROOT / "assets" / "fonts"
PHOTO = ROOT / "assets" / "photo-standin.jpg"
PAGE_BUDGET = 300 * 1024
PHOTO_BUDGET = 60 * 1024


def data_uri(path: pathlib.Path, mime: str) -> str:
    return f"data:{mime};base64," + base64.b64encode(path.read_bytes()).decode("ascii")


def build(src: pathlib.Path) -> bool:
    html = src.read_text(encoding="utf-8")
    ok = True

    def font(match: re.Match) -> str:
        nonlocal ok
        path = FONTS / f"{match.group(1)}.woff2"
        if not path.is_file():
            print(f"  ! unknown font {match.group(1)}")
            ok = False
            return match.group(0)
        return data_uri(path, "font/woff2")

    html = re.sub(r"\{\{font:([a-z0-9-]+)\}\}", font, html)
    if "{{photo}}" in html:
        photo = data_uri(PHOTO, "image/jpeg")
        if len(photo) > PHOTO_BUDGET:
            print(f"  ! photo is {len(photo)} bytes embedded, budget {PHOTO_BUDGET}")
            ok = False
        html = html.replace("{{photo}}", photo)
    left = re.findall(r"\{\{[^}]*\}\}", html)
    if left:
        print(f"  ! unresolved placeholders: {sorted(set(left))}")
        ok = False

    out = ROOT / src.name
    out.write_text(html, encoding="utf-8")
    size = out.stat().st_size
    if size > PAGE_BUDGET:
        ok = False
    print(f"{'ok  ' if ok else 'FAIL'} {src.name:28} {size / 1024:6.1f} KB of {PAGE_BUDGET // 1024} KB")
    return ok


def main() -> int:
    names = sys.argv[1:]
    sources = sorted(SRC.glob("*.html"))
    if names:
        wanted = {n.removesuffix(".html") for n in names}
        sources = [s for s in sources if s.stem in wanted]
    if not sources:
        print("nothing to build")
        return 1
    return 0 if all([build(s) for s in sources]) else 1


if __name__ == "__main__":
    sys.exit(main())
