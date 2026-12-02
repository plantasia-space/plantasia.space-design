#!/usr/bin/env python3
"""Fetch every catalogue family as self-hostable woff2 + emit the @font-face CSS.

Reads the families/weights straight out of fonts.source.js so the two can't drift, asks the font
host for the CSS a modern browser would get (woff2), keeps the latin + latin-ext subsets, downloads
each file, and writes a stylesheet that reproduces the same faces from local URLs.

One-shot generator: the woff2 files and the CSS it writes are committed, so nothing here runs at
build time or in CI.
"""
import re, sys, pathlib, urllib.request, urllib.parse

UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")
KEEP_SUBSETS = ("latin", "latin-ext")

# Weights the consumer apps render but the catalog's `weights` list does not advertise — that list
# describes what a PRESET may select, while an app's own chrome uses a wider range. A missing weight
# does not fail loudly; the browser synthesises a fake bold or thin from the nearest face. So they
# are enumerated here rather than discovered later by eye.
EXTRA_WEIGHTS = {
    # 700 is not optional. All three apps render bold body text in --font-sans, which is Inter, and
    # with no 700 declared the browser matched the 600 and synthesised the rest — every <strong>,
    # `font-bold` and `font-weight: 700` was a fake bold. Inter is variable and its wght axis already
    # spans 100-900, so the real face was inside the file we already shipped; only the @font-face
    # rule naming it was missing. It costs nothing to add: every Inter weight resolves to one
    # byte-identical file and the bundler emits it once.
    "Inter": ["200", "300", "500", "700"],  # thin / light / medium / bold UI chrome, all three apps
    "JetBrains Mono": ["500", "600"],       # mono emphasis in root and entangled-worlds
}

# Families with an optical-size axis, fetched as one variable file with it: without it the host pins
# one size, and small text gets the display shapes. The weight range still comes from the catalog
# (lightest..heaviest of `wanted_weights`). Fraunces' SOFT and WONK axes stay at their defaults
# (sharp terminals), which is the face the catalog offers.
OPTICAL_SIZE = {
    "Fraunces": "9..144",
}

src = pathlib.Path(sys.argv[1])
out_dir = pathlib.Path(sys.argv[2])
css_path = pathlib.Path(sys.argv[3])
out_dir.mkdir(parents=True, exist_ok=True)


def get(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    return urllib.request.urlopen(req, timeout=60).read()


text = src.read_text()
# `importUrl` is null now that the bytes ship here, so match either a string or null — the field is
# still read for its shape by every consumer's normalizer.
families = re.findall(
    r'id:\s*"([^"]+)".*?family:\s*"([^"]+)".*?weights:\s*\[([^\]]*)\].*?importUrl:\s*(?:"([^"]*)"|null)',
    text, re.S)


def wanted_weights(name: str, weights_field: str, import_url: str) -> list[str]:
    """Every weight this family must ship: what the catalog advertises, whatever the retired
    importUrl used to fetch, the apps' extras, and 400 as the always-present default."""
    listed = re.findall(r"\d+", weights_field)
    in_url = re.findall(r"wght@([\d;]+)", urllib.parse.unquote(import_url or ""))
    from_url = in_url[0].split(";") if in_url else []
    return sorted({*listed, *from_url, *EXTRA_WEIGHTS.get(name, []), "400"}, key=int)


blocks, summary, total = [], [], 0
for fid, family_decl, weights_field, import_url in families:
    name = family_decl.split(",")[0].strip().strip("'")
    weights = wanted_weights(name, weights_field, import_url)
    q = urllib.parse.quote(name).replace("%20", "+")
    if name in OPTICAL_SIZE:
        axes = f"opsz,wght@{OPTICAL_SIZE[name]},{weights[0]}..{weights[-1]}"
    else:
        axes = f"wght@{';'.join(weights)}"
    css = get(f"https://fonts.googleapis.com/css2?family={q}:{axes}&display=swap").decode()

    got = []
    # The host emits one @font-face per (weight, subset); each is preceded by a `/* subset */` note.
    for subset, face in re.findall(r"/\*\s*([\w\[\]-]+)\s*\*/\s*(@font-face\s*\{[^}]*\})", css):
        if subset not in KEEP_SUBSETS:
            continue
        # A variable face reports a range ("100 900"): keep it whole for the rule, dashed in the name.
        weight = re.search(r"font-weight:\s*([\d ]+?)\s*;", face).group(1)
        url = re.search(r"src:\s*url\(([^)]+)\)", face).group(1)
        rng = re.search(r"unicode-range:\s*([^;]+);", face).group(1).strip()

        fname = f"{name.replace(' ', '')}-{weight.replace(' ', '-')}-{subset}.woff2"
        data = get(url)
        (out_dir / fname).write_bytes(data)
        got.append((weight, subset, fname, rng, len(data)))

    if not got:
        print(f"  !! {name}: no latin faces found", file=sys.stderr)
        continue

    size = sum(g[4] for g in got)
    total += size
    summary.append((name, len(got), size))
    print(f"  {name:24} {len(got):2} files  {size/1024:6.1f} KB")

    blocks.append(f"/* {name} */")
    for weight, subset, fname, rng, _ in sorted(got, key=lambda g: (int(g[0].split()[0]), g[1])):
        blocks.append(
            f"@font-face {{\n"
            f"  font-family: '{name}';\n"
            f"  font-style: normal;\n"
            f"  font-weight: {weight};\n"
            f"  font-display: swap;\n"
            f"  src: url('./fonts/{fname}') format('woff2');\n"
            f"  unicode-range: {rng};\n"
            f"}}")
    blocks.append("")

header = f"""/* Every font family the theme catalog offers, served from this package.
 *
 * GENERATED — do not hand-edit. Regenerate with `npm run fonts:generate` after changing
 * `src/theme/source/fonts.source.js`, then commit both this file and `src/fonts/`.
 *
 * Consumers used to load each family from a third-party font host via the catalog's `importUrl`,
 * which handed that host every visitor's IP before they interacted with anything. The bytes ship
 * here instead, so every app that imports this stylesheet is clean by default rather than having
 * to remember to be.
 *
 * Latin + latin-ext subsets only, split by `unicode-range` exactly as the host served them, so a
 * browser still downloads only the faces — and the character ranges — a page actually renders.
 * Declaring all {len(families)} families costs nothing until one is used.
 *
 * {len(families)} families, {sum(s[1] for s in summary)} files, {total/1024:.0f} KB total on disk.
 */

"""
css_path.write_text(header + "\n".join(blocks))
print(f"\n{len(summary)} families, {sum(s[1] for s in summary)} files, {total/1024:.1f} KB total")
