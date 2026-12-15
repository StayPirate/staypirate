#!/usr/bin/env python3
"""Build the page: embed the fonts and the photo into src/v2-paper.html.

  {{font:NAME}}  ->  data:font/woff2;base64,...   from assets/fonts/NAME.woff2
  {{photo}}      ->  data:image/jpeg;base64,...   from assets/photo-standin.jpg

Standard library only. Usage: python3 variants/build.py
The build fails if a placeholder is left, if the page is over 300 KB, or if
script-src in the page does not list the hash of one of its inline scripts:
it then prints the hash to write there by hand.
"""
import base64
import hashlib
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent
SOURCE = ROOT / "src" / "v2-paper.html"
PAGE = ROOT / "v2-paper.html"
BUDGET = 300 * 1024


def data_uri(path, mime):
    return f"data:{mime};base64," + base64.b64encode(path.read_bytes()).decode()


html = SOURCE.read_text(encoding="utf-8")
html = re.sub(r"\{\{font:(.+?)\}\}", lambda m: data_uri(ROOT / "assets" / "fonts" / f"{m[1]}.woff2", "font/woff2"), html)
html = html.replace("{{photo}}", data_uri(ROOT / "assets" / "photo-standin.jpg", "image/jpeg"))
PAGE.write_text(html, encoding="utf-8", newline="\n")   # always LF, as the browser reads a script when it hashes it
size = PAGE.stat().st_size
print(f"{PAGE.name}  {size / 1024:.1f} KB of {BUDGET // 1024} KB")

problems = [f"placeholder left: {p}" for p in re.findall(r"\{\{.*?\}\}", html)]
if size > BUDGET:
    problems.append("the page is over the budget")
for n, script in enumerate(re.findall(r"<script>(.*?)</script>", html, re.S), 1):
    digest = "'sha256-" + base64.b64encode(hashlib.sha256(script.encode()).digest()).decode() + "'"
    if digest not in html:
        problems.append(f"script-src does not list the hash of inline script {n}: {digest}")
for problem in problems:
    print("FAIL", problem)
sys.exit(1 if problems else 0)
