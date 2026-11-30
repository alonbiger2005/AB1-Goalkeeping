"""
Prepare production logo assets from the APPROVED AB1 Goalkeeping logo.

The approved artwork is never redrawn. Every output is produced only by:
  * removing the white page background (and the white counters inside the
    "A" and "B" letters, which are background showing through),
  * cropping / re-arranging existing pixel regions (lockups),
  * adding a plain outline or background plate behind the artwork,
  * for the reversed (dark-background) wordmark only: swapping the neutral
    black and white inks while keeping the fluorescent yellow untouched.

Run:  python3 -I scripts/prepare-logo.py
Input: brand/source/ab1-logo-approved-original.webp
Output: public/brand/* and src/app/{icon.png,apple-icon.png,favicon.ico}
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "brand" / "source" / "ab1-logo-approved-original.webp"
OUT = ROOT / "public" / "brand"
APP = ROOT / "src" / "app"
OUT.mkdir(parents=True, exist_ok=True)

BLACK = (11, 13, 15)  # --ab1-black

rgb = np.asarray(Image.open(SRC).convert("RGB")).astype(np.float64)
H, W, _ = rgb.shape
mn = rgb.min(2)
mx = rgb.max(2)

# 1. Background mask: near-white pixels connected to the image border, plus
#    the enclosed counters of the "A" and the two counters of the "B".
white = (mn > 225) & ((mx - mn) < 25)
lab, n = ndimage.label(white)
border_labels = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
bg = np.isin(lab, list(border_labels))
objs = ndimage.find_objects(lab)
sizes = ndimage.sum(white, lab, range(1, n + 1))


def counter_regions():
    """Enclosed white regions located inside the AB letters (y 760-910, x 240-700)."""
    found = []
    for i, sl in enumerate(objs):
        if sl is None or sizes[i] < 1000:
            continue
        y0, y1, x0, x1 = sl[0].start, sl[0].stop, sl[1].start, sl[1].stop
        if 760 <= y0 and y1 <= 915 and 240 <= x0 and x1 <= 700:
            found.append(i + 1)
    return found


counters = counter_regions()
assert len(counters) == 3, f"expected 3 letter counters, found {counters}"
bg |= np.isin(lab, counters)

# 2. Soft edges: colour-to-alpha against white in a thin band around the mask,
#    so anti-aliased edges are preserved without white fringes.
edge = ndimage.binary_dilation(bg, iterations=3) & ~bg
alpha = np.full((H, W), 255.0)
alpha[bg] = 0
a_edge = ((255.0 - rgb[edge]).max(1) / 255.0).clip(0, 1)
alpha[edge] = a_edge * 255
out_rgb = rgb.copy()
safe = np.maximum(a_edge, 1e-3)[:, None]
out_rgb[edge] = ((rgb[edge] - 255.0 * (1 - safe)) / safe).clip(0, 255)
out_rgb[bg] = 0

rgba = np.dstack([out_rgb, alpha]).round().astype(np.uint8)
full = Image.fromarray(rgba, "RGBA")


def trim(img: Image.Image, pad: int = 0) -> Image.Image:
    box = img.getbbox()
    img = img.crop(box)
    if pad:
        canvas = Image.new("RGBA", (img.width + 2 * pad, img.height + 2 * pad), (0, 0, 0, 0))
        canvas.paste(img, (pad, pad))
        img = canvas
    return img


def save(img: Image.Image, name: str, webp: bool = True):
    img.save(OUT / f"{name}.png", optimize=True)
    if webp:
        img.save(OUT / f"{name}.webp", quality=92, method=6)
    print(f"  {name}: {img.size}")


print("Writing assets to", OUT)
Image.open(SRC).convert("RGB").save(OUT / "ab1-logo-original.png", optimize=True)
full_t = trim(full, pad=8)
save(full_t, "ab1-logo-transparent")

# 3. Separate the wordmark (AB1 + GOALKEEPING bar + underline swoosh) from the
#    diving-goalkeeper illustration using connected components of the alpha mask.
solid = alpha > 40
clab, cn = ndimage.label(solid)
cobjs = ndimage.find_objects(clab)
word_mask = np.zeros_like(solid)
letters_mask = np.zeros_like(solid)  # A, B, 1 only
bar_mask = np.zeros_like(solid)  # GOALKEEPING bar + underline swoosh
for i, sl in enumerate(cobjs):
    y0, y1 = sl[0].start, sl[0].stop
    if y0 >= 690:  # everything that starts below the illustration
        comp = clab == (i + 1)
        word_mask |= comp
        if y1 <= 975:
            letters_mask |= comp
        else:
            bar_mask |= comp
# include anti-aliased fringe pixels around each region
def grow(m):
    return ndimage.binary_dilation(m, iterations=3) & (alpha > 0)


def masked(m) -> Image.Image:
    a = rgba.copy()
    a[..., 3] = np.where(grow(m), a[..., 3], 0)
    return Image.fromarray(a, "RGBA")


wordmark = trim(masked(word_mask), pad=4)
letters = trim(masked(letters_mask), pad=0)
bar = trim(masked(bar_mask & (np.arange(H)[:, None] < 1100)), pad=0)  # bar only (no swoosh)
save(wordmark, "ab1-wordmark")


def reverse_neutrals(img: Image.Image) -> Image.Image:
    """Swap black and white inks (neutrals) while keeping the yellow unchanged."""
    a = np.asarray(img).astype(np.float64)
    c = a[..., :3]
    sat = c.max(2) - c.min(2)
    neutral = sat < 60
    inv = ((255.0 - c) * 1.12).clip(0, 255)  # lift ink to pure white
    c[neutral] = inv[neutral]
    a[..., :3] = c
    return Image.fromarray(a.round().astype(np.uint8), "RGBA")


save(reverse_neutrals(wordmark), "ab1-wordmark-reversed")

# 4. Horizontal lockup for navigation: AB1 letters + GOALKEEPING bar side by side.
def horizontal(lt: Image.Image, br: Image.Image) -> Image.Image:
    target_h = lt.height
    bar_h = int(target_h * 0.42)
    br2 = br.resize((int(br.width * bar_h / br.height), bar_h), Image.LANCZOS)
    gap = int(target_h * 0.16)
    canvas = Image.new("RGBA", (lt.width + gap + br2.width, target_h), (0, 0, 0, 0))
    canvas.paste(lt, (0, 0), lt)
    canvas.paste(br2, (lt.width + gap, (target_h - bar_h) // 2 + int(target_h * 0.06)), br2)
    return canvas


horiz = horizontal(letters, bar)
save(horiz, "ab1-horizontal")
save(reverse_neutrals(horiz), "ab1-horizontal-reversed")

# 5. Compact AB1 icon (light + reversed) and square app icons / favicon.
save(trim(letters, pad=6), "ab1-icon")
save(trim(reverse_neutrals(letters), pad=6), "ab1-icon-reversed")


def square_icon(size: int, bg=BLACK, scale=0.78, radius_frac=0.2) -> Image.Image:
    lt = reverse_neutrals(letters)
    w = int(size * scale)
    h = int(lt.height * w / lt.width)
    lt = lt.resize((w, h), Image.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    plate = Image.new("L", (size, size), 0)
    from PIL import ImageDraw

    ImageDraw.Draw(plate).rounded_rectangle((0, 0, size - 1, size - 1), radius=int(size * radius_frac), fill=255)
    canvas.paste(Image.new("RGBA", (size, size), bg + (255,)), (0, 0), plate)
    canvas.paste(lt, ((size - w) // 2, (size - h) // 2), lt)
    return canvas


square_icon(512).save(APP / "icon.png", optimize=True)
square_icon(180, radius_frac=0).save(APP / "apple-icon.png", optimize=True)
square_icon(512).save(OUT / "ab1-app-icon-512.png", optimize=True)
square_icon(192).save(OUT / "ab1-app-icon-192.png", optimize=True)
fav = square_icon(64, scale=0.86, radius_frac=0.18)
fav.save(APP / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])
print("  icons: icon.png, apple-icon.png, favicon.ico")

# 6. Dark-background treatment for the full logo: approved artwork on a white
#    die-cut (sticker) silhouette so the black inks stay legible on dark UI.
def die_cut(img: Image.Image, outline: int = 14, close: int = 28) -> Image.Image:
    a = np.asarray(img)[..., 3] > 30
    pad = outline + close + 4
    a = np.pad(a, pad)
    shape = ndimage.binary_dilation(a, iterations=outline)
    shape = ndimage.binary_closing(shape, iterations=close)
    shape = ndimage.binary_fill_holes(shape)
    plate = Image.fromarray((shape * 255).astype(np.uint8), "L").filter(ImageFilter.GaussianBlur(1.2))
    canvas = Image.new("RGBA", plate.size, (0, 0, 0, 0))
    canvas.paste(Image.new("RGBA", plate.size, (255, 255, 255, 255)), (0, 0), plate)
    canvas.alpha_composite(img, (pad, pad))
    return trim(canvas)


save(die_cut(trim(full)), "ab1-logo-dark-bg")

# 7. Social / print friendly squares on solid backgrounds.
def on_square(img: Image.Image, size: int, bg) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), bg + (255,))
    s = min((size * 0.86) / img.width, (size * 0.86) / img.height)
    im2 = img.resize((int(img.width * s), int(img.height * s)), Image.LANCZOS)
    canvas.alpha_composite(im2, ((size - im2.width) // 2, (size - im2.height) // 2))
    return canvas.convert("RGB")


on_square(trim(full), 1080, (255, 255, 255)).save(OUT / "ab1-social-square-light.png", optimize=True)
on_square(die_cut(trim(full)), 1080, BLACK).save(OUT / "ab1-social-square-dark.png", optimize=True)
print("  social squares written")
