"""Renders the app icon, Android adaptive icon layers, splash image and favicon from the Kinetra mark.

The mark is assets/brand/logo.svg (the logo badge, built by scripts/build-test-icons.py). It is
rasterised once at 1024 px by headless Chrome or Edge (transparent background), then composed with
Pillow. Run from mobile/ after build-test-icons.py:  python scripts/render-app-icons.py
"""

import shutil
import subprocess
import tempfile
import time
from pathlib import Path

from PIL import Image

ASSETS = Path(__file__).resolve().parent.parent / "assets"
FOREST700 = (0x2F, 0x6B, 0x45)

BROWSERS = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    "google-chrome",
    "chromium",
]


def browser() -> str:
    for b in BROWSERS:
        if Path(b).exists() or shutil.which(b):
            return b
    raise SystemExit("Needs Chrome or Edge to rasterise the SVG logo.")


def rasterise(svg: Path, size: int = 1024) -> Image.Image:
    """The SVG drawn at size x size on a transparent canvas."""
    with tempfile.TemporaryDirectory() as tmp:
        page = Path(tmp) / "logo.html"
        png = Path(tmp) / "logo.png"
        page.write_text(
            "<html><body style='margin:0;background:transparent'>"
            f"<div style='width:{size}px;height:{size}px'>{svg.read_text(encoding='utf-8')}</div></body></html>",
            encoding="utf-8",
        )
        subprocess.run(
            [
                browser(), "--headless=new", "--disable-gpu", "--hide-scrollbars",
                f"--user-data-dir={Path(tmp) / 'profile'}", "--default-background-color=00000000",
                f"--window-size={size},{size}", f"--screenshot={png}", page.as_uri(),
            ],
            check=True, capture_output=True, timeout=120,
        )
        # On Windows the launcher can return before the screenshot is written.
        for _ in range(120):
            if png.exists() and png.stat().st_size > 0:
                break
            time.sleep(0.5)
        time.sleep(0.5)
        img = Image.open(png).convert("RGBA").crop((0, 0, size, size))
        img.load()
        return img


def fit(img: Image.Image, canvas: int, size: int) -> Image.Image:
    """img scaled to size px, centred on a transparent canvas of canvas px."""
    out = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
    small = img.resize((size, size), Image.LANCZOS)
    out.alpha_composite(small, ((canvas - size) // 2, (canvas - size) // 2))
    return out


def monochrome(img: Image.Image) -> Image.Image:
    """Android's themed icon: the badge as a white disc with its line art cut out (the system tints it)."""
    out = Image.new("RGBA", img.size, (0, 0, 0, 0))
    src, dst = img.load(), out.load()
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = src[x, y]
            if a < 8:
                continue
            ink = (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.45
            dst[x, y] = (255, 255, 255, 0 if ink else a)
    return out


def solid(canvas: int) -> Image.Image:
    return Image.new("RGBA", (canvas, canvas), FOREST700 + (255,))


def main() -> None:
    mark = rasterise(ASSETS / "brand" / "logo.svg")

    # iOS / generic icon: the badge on the forest shell, no transparency.
    icon = solid(1024)
    icon.alpha_composite(fit(mark, 1024, 820))
    icon.convert("RGB").save(ASSETS / "icon.png")

    # Android adaptive icon: 512 px layers; content kept inside the central safe zone (~66%).
    solid(512).save(ASSETS / "android-icon-background.png")
    fit(mark, 512, 320).save(ASSETS / "android-icon-foreground.png")
    monochrome(fit(mark, 512, 320)).save(ASSETS / "android-icon-monochrome.png")

    # Splash: the badge on a transparent canvas (background colour set in app.json).
    mark.save(ASSETS / "splash-icon.png")

    # Web favicon.
    fav = solid(48)
    fav.alpha_composite(fit(mark, 48, 44))
    fav.save(ASSETS / "favicon.png")
    print("app icons written")


if __name__ == "__main__":
    main()
