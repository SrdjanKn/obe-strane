#!/usr/bin/env python3
"""JPEG copies of the site's illustrations for the morning e-mail (mail apps do not show WebP).

Writes site/img/mail/<folder>-<name>.jpg, 600 x 400, for every portrait (lica), topic (teme) and section (sekcije) picture
that has no copy yet or whose WebP is newer. Run it after adding or redrawing art:  python3 make_mail_images.py"""
from pathlib import Path
from PIL import Image

IMG = Path(__file__).parent / "site" / "img"
OUT = IMG / "mail"


def main():
    OUT.mkdir(exist_ok=True)
    made = 0
    for folder in ("lica", "teme", "sekcije"):
        for src in sorted((IMG / folder).glob("*.webp")):
            dst = OUT / f"{folder}-{src.stem}.jpg"
            if dst.exists() and dst.stat().st_mtime >= src.stat().st_mtime:
                continue
            im = Image.open(src).convert("RGB")
            im.thumbnail((600, 400), Image.LANCZOS)
            im.save(dst, "JPEG", quality=82, optimize=True, progressive=True)
            made += 1
    print(f"{made} e-mail picture(s) written to {OUT}")


if __name__ == "__main__":
    main()
