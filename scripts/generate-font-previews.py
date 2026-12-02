#!/usr/bin/env python3
"""Cut each catalogue font down to the letters of its own name, for font pickers.

A picker that shows every font's name in that font would otherwise download every family the
catalog offers (about 600 KB of regular faces) just to be opened. Each preview face here holds only
the glyphs of its family's name, a couple of KB, so the whole list costs about 50 KB and nothing
until a picker renders it. The full family still loads only once someone picks it.

Reads the committed faces (`src/styles/fonts/*.woff2`, written by `generate-fonts.py`), so it runs
offline. Writes `src/styles/fonts/preview/<Family>.woff2` and `src/styles/font-previews.css`,
which declares `'<Family> Preview'` for each. Use them through `fontPreviewFamily()` from
`plantasia.space-design/theme`. Needs fontTools with brotli (`pip install fonttools brotli`).

One-shot generator like `generate-fonts.py`: the files it writes are committed. Rerun it after
`npm run fonts:generate`.
"""
from __future__ import annotations

import re, sys, pathlib
from fontTools import subset
from fontTools.ttLib import TTFont

src = pathlib.Path(sys.argv[1])        # fonts.source.js
fonts_dir = pathlib.Path(sys.argv[2])  # src/styles/fonts
css_path = pathlib.Path(sys.argv[3])   # src/styles/font-previews.css
out_dir = fonts_dir / "preview"
out_dir.mkdir(parents=True, exist_ok=True)

entries = re.findall(r'family:\s*"([^"]+)".*?label:\s*"([^"]+)"', src.read_text(), re.S)


def regular_face(name: str) -> pathlib.Path | None:
    """The latin face closest to 400 (a variable face counts when its range covers 400)."""
    stem = name.replace(" ", "")
    best, best_gap = None, None
    for path in fonts_dir.glob(f"{stem}-*-latin.woff2"):
        weights = [int(w) for w in path.name[len(stem) + 1:-len("-latin.woff2")].split("-")]
        lo, hi = min(weights), max(weights)
        gap = 0 if lo <= 400 <= hi else min(abs(lo - 400), abs(hi - 400))
        if best_gap is None or gap < best_gap:
            best, best_gap = path, gap
    return best


blocks, total = [], 0
for family_decl, label in entries:
    name = family_decl.split(",")[0].strip().strip("'")
    face = regular_face(name)
    if face is None:
        print(f"  !! {name}: no latin face to cut", file=sys.stderr)
        continue
    text = "".join(sorted(set(name + label) - {" "}))

    font = TTFont(face)
    options = subset.Options()
    options.flavor = "woff2"
    options.layout_features = ["kern", "liga"]
    options.name_IDs = []
    options.notdef_outline = False
    sub = subset.Subsetter(options)
    sub.populate(text=text)
    sub.subset(font)
    out = out_dir / f"{name.replace(' ', '')}.woff2"
    font.flavor = "woff2"
    font.save(out)

    size = out.stat().st_size
    total += size
    print(f"  {name:24} {size/1024:5.1f} KB")
    # unicode-range lists exactly the glyphs inside, so a character outside them goes to the generic
    # fallback instead of making the browser fetch anything else.
    ranges = ", ".join(f"U+{ord(c):04X}" for c in text)
    blocks.append(
        f"@font-face {{\n"
        f"  font-family: '{name} Preview';\n"
        f"  font-style: normal;\n"
        f"  font-weight: 400;\n"
        f"  font-display: swap;\n"
        f"  src: url('./fonts/preview/{out.name}') format('woff2');\n"
        f"  unicode-range: {ranges};\n"
        f"}}")

header = f"""/* Each catalogue font cut down to the letters of its own name, for font pickers.
 *
 * GENERATED — do not hand-edit. Regenerate with `npm run fonts:previews` (after
 * `npm run fonts:generate`), then commit this file and `src/styles/fonts/preview/`.
 *
 * '<Family> Preview' renders that family's name and nothing else: a picker can show every font in
 * its own face for about {total/1024:.0f} KB in all, instead of downloading every family. Use it through
 * `fontPreviewFamily()` from `plantasia.space-design/theme`. Declaring these costs nothing until a
 * picker renders one.
 *
 * {len(blocks)} families, {total/1024:.1f} KB total on disk.
 */

"""
css_path.write_text(header + "\n".join(blocks) + "\n")
print(f"\n{len(blocks)} previews, {total/1024:.1f} KB total")
