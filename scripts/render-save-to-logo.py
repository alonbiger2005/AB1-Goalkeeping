"""
Render the "save → logo" animation from Alon's penalty-save clip.

Real footage of the save: Alon set in his stance in real time, then slow
motion on the dive, freezing with a volt flash on the frame where the glove
meets the ball. The camera pushes in on the frozen save, the APPROVED logo's
diving figure locks exactly onto Alon's body, and the camera pulls back from
the save into the logo while the footage dissolves, the swooshes and AB1
GOALKEEPING wordmark reveal, and it settles on the exact dark-background logo
used on the website.

The logo artwork is never redrawn — it is split into its existing layers
(figure / swooshes / wordmark) and only moved, scaled and faded.

Usage:
  python3 -I scripts/render-save-to-logo.py <source.mov> <out_dir>
Outputs: save-to-logo-hero.mp4 (1080x1018, matches the hero logo box),
         save-to-logo-square.mp4 (1080x1080, social), poster JPG.
"""
import bisect
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1])
OUT = Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)
FPS = 30
INK = np.array([11, 13, 15], dtype=np.float32)
VOLT = np.array([196, 242, 0], dtype=np.float32)

# ---------------------------------------------------------------- source frames
tmp = Path(tempfile.mkdtemp())
T0 = 0.3  # first moment used (Alon set in his stance)
T_END = 2.0
# The clip has a variable frame rate (~45 fps on average), so use its real frames and
# real timestamps, exactly as a video player shows them, instead of re-timing to a
# fixed rate (which can land a frame early or late on the save).
_x = subprocess.run(
    ["ffmpeg", "-v", "info", "-hide_banner", "-t", str(T_END), "-i", str(SRC), "-vf", "showinfo", "-fps_mode", "passthrough", str(tmp / "s_%03d.png")],
    check=True, capture_output=True, text=True,
)
src_files = sorted(tmp.glob("s_*.png"))
SRC_PTS = [float(m) for m in re.findall(r"pts_time:\s*([0-9.]+)", _x.stderr)]  # timestamp of each written frame
assert len(SRC_PTS) == len(src_files), (len(SRC_PTS), len(src_files))


def src_frame(t: float) -> Image.Image:
    """The frame a player shows at source time t (last frame starting at or before t)."""
    i = max(0, bisect.bisect_right(SRC_PTS, t + 1e-6) - 1)
    return Image.open(src_files[i]).convert("RGB")


# ---------------------------------------------------------------- logo layers
trans = Image.open(ROOT / "public/brand/ab1-logo-transparent.png").convert("RGBA")
PAD = 24  # room for the die-cut plate around artwork that touches the edge
_art = trans.crop((8, 8, trans.width - 8, trans.height - 8))  # unpadded artwork
content = Image.new("RGBA", (_art.width + 2 * PAD, _art.height + 2 * PAD), (0, 0, 0, 0))
content.paste(_art, (PAD, PAD))
diecut = Image.open(ROOT / "public/brand/ab1-logo-dark-bg.png").convert("RGBA")
OFFSET = (17 - PAD, 17 - PAD)  # padded artwork position inside the die-cut logo
ca = np.asarray(content)
alpha = ca[..., 3] > 40
lab, n = ndimage.label(alpha)
objs = ndimage.find_objects(lab)
sizes = ndimage.sum(alpha, lab, range(1, n + 1))
fig_ids, arc_ids, word_ids = [], [], []
biggest = int(np.argmax(sizes)) + 1
for i, sl in enumerate(objs, start=1):
    top = sl[0].start
    if i == biggest:
        fig_ids.append(i)
    elif top >= 660 + PAD:
        word_ids.append(i)
    elif sizes[i - 1] > 2000:
        arc_ids.append(i)
    else:
        fig_ids.append(i)


def layer(ids) -> Image.Image:
    m = np.isin(lab, ids)
    m = ndimage.binary_dilation(m, iterations=2) & (ca[..., 3] > 0)
    a = ca.copy()
    a[..., 3] = np.where(m, a[..., 3], 0)
    return Image.fromarray(a, "RGBA")


def with_plate(img: Image.Image, outline=14) -> Image.Image:
    """White die-cut outline (like the site's dark-background logo) so black inks read on ink."""
    a = np.asarray(img)[..., 3] > 30
    plate = ndimage.binary_fill_holes(ndimage.binary_dilation(a, iterations=outline))
    p = Image.fromarray((plate * 255).astype(np.uint8), "L").filter(ImageFilter.GaussianBlur(1.2))
    out = Image.new("RGBA", img.size, (0, 0, 0, 0))
    out.paste(Image.new("RGBA", img.size, (255, 255, 255, 255)), (0, 0), p)
    out.alpha_composite(img)
    return out


FIG = with_plate(layer(fig_ids))
ARCS = layer(arc_ids)
WORD = with_plate(layer(word_ids))

# ---------------------------------------------------------------- helpers
ease = lambda x: x * x * (3 - 2 * x)  # smoothstep
ease_out = lambda x: 1 - (1 - x) ** 3
lerp = lambda a, b, t: a + (b - a) * t
clamp01 = lambda x: max(0.0, min(1.0, x))


def grade(img: Image.Image, amount=1.0) -> np.ndarray:
    """Cinematic grade: lift contrast, cool shadows slightly, vignette."""
    a = np.asarray(img).astype(np.float32)
    a = (a - 128) * (1 + 0.12 * amount) + 128
    H, W = a.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W]
    v = 1 - 0.45 * amount * (((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2) / 2
    return np.clip(a * v[..., None], 0, 255)


def paste(base: np.ndarray, img: Image.Image, cx: float, cy: float, scale: float, opacity: float = 1.0, clip_x: float | None = None):
    if opacity <= 0 or scale <= 0:
        return
    w, h = max(1, int(img.width * scale)), max(1, int(img.height * scale))
    im = img.resize((w, h), Image.Resampling.LANCZOS)
    a = np.asarray(im).astype(np.float32)
    x0, y0 = int(round(cx - w / 2)), int(round(cy - h / 2))
    H, W = base.shape[:2]
    sx0, sy0 = max(0, -x0), max(0, -y0)
    dx0, dy0 = max(0, x0), max(0, y0)
    dx1, dy1 = min(W, x0 + w), min(H, y0 + h)
    if dx1 <= dx0 or dy1 <= dy0:
        return
    sub = a[sy0 : sy0 + (dy1 - dy0), sx0 : sx0 + (dx1 - dx0)]
    al = sub[..., 3:4] / 255 * opacity
    if clip_x is not None:  # left→right wipe
        cols = np.arange(dx0, dx1)[None, :, None]
        edge = x0 + clip_x * w
        al = al * np.clip((edge - cols) / 24.0, 0, 1)
    base[dy0:dy1, dx0:dx1] = base[dy0:dy1, dx0:dx1] * (1 - al) + sub[..., :3] * al


# ---------------------------------------------------------------- choreography
# The logo figure is laid exactly over Alon in the frozen save frame. The fit
# is a similarity transform (scale + rotation + shift) from four matched points
# in the logo artwork and in the source frame at T_FREEZE: ball, raised glove,
# rear boot, chest. Then the camera pulls back, carrying footage and figure
# together, until the figure sits exactly where it does in the logo.
T_FREEZE = 1.86  # the save: shows the 1.857 s frame, ball on the glove (at 1.873 s it is already deflected)
_LOGO_PTS = [(87, 580), (520, 53), (1140, 800), (573, 493)]  # unpadded artwork px
_ALON_PTS = [(105, 471), (181, 399), (242, 510), (197, 453)]  # source px at T_FREEZE
_W = np.array([2.0, 0.7, 1.5, 1.5])


def _fit():
    L = np.array([(x + PAD, y + PAD) for x, y in _LOGO_PTS], float)
    A = np.array(_ALON_PTS, float)
    wl = (L * _W[:, None]).sum(0) / _W.sum()
    wa = (A * _W[:, None]).sum(0) / _W.sum()
    lc = (L - wl) @ np.array([1, 1j])
    ac = (A - wa) @ np.array([1, 1j])
    z = (_W * np.conj(lc) * ac).sum() / (_W * abs(lc) ** 2).sum()
    return complex(z), complex(*wl), complex(*wa)


FIT_Z, LOGO_PIVOT, ALON = _fit()  # scene p = ALON + FIT_Z * (logo l - LOGO_PIVOT)

# output-time beats (seconds)
T_SLOW = 1.17  # real time → 0.4x slow motion (source 1.52 s, the dive begins)
T_HIT = T_SLOW + (T_FREEZE - 1.52) / 0.4  # ≈ 2.02: glove on ball, freeze
T_LOCK = (T_HIT + 0.25, T_HIT + 0.6)  # logo figure locks onto Alon
T_ZOOM = (T_HIT + 0.6, T_HIT + 1.95)  # pull back from the save into the logo
TOTAL = T_HIT + 2.95


def src_t(t):
    if t < T_SLOW:
        return T0 + 0.05 + t  # real time
    if t < T_HIT:
        return 1.52 + (t - T_SLOW) * 0.4  # slow motion on the dive
    return T_FREEZE


def place(img: Image.Image, base: np.ndarray, O0: complex, Z: complex, pivot: complex, opacity: float = 1.0, fill=None):
    """Composite img so that its point `pivot` lands at output O0, scaled/rotated by complex Z."""
    if opacity <= 0:
        return base
    H, W = base.shape[:2]
    Zi = 1 / Z
    a, b, d, e = Zi.real, -Zi.imag, Zi.imag, Zi.real
    c = pivot.real - (a * O0.real + b * O0.imag)
    f = pivot.imag - (d * O0.real + e * O0.imag)
    if fill is not None:  # opaque footage
        out = img.transform((W, H), Image.Transform.AFFINE, (a, b, c, d, e, f), Image.Resampling.BICUBIC, fillcolor=fill)
        return np.asarray(out).astype(np.float32)
    out = np.asarray(img.transform((W, H), Image.Transform.AFFINE, (a, b, c, d, e, f), Image.Resampling.BICUBIC)).astype(np.float32)
    al = out[..., 3:4] / 255 * opacity
    return base * (1 - al) + out[..., :3] * al


def render(size, name):
    W, H = size
    frames_dir = Path(tempfile.mkdtemp())
    s_final = min(W / diecut.width, H / diecut.height)
    dc_x, dc_y = (W - diecut.width * s_final) / 2, (H - diecut.height * s_final) / 2
    # where the logo pivot sits in the final logo (output px)
    target = complex(dc_x + (LOGO_PIVOT.real + OFFSET[0]) * s_final, dc_y + (LOGO_PIVOT.imag + OFFSET[1]) * s_final)
    centre = complex(W / 2, H / 2)
    # end camera: footage scale/rotation that makes the matched figure exactly the logo
    s_end = s_final / abs(FIT_Z)
    th_end = -np.angle(FIT_Z)

    SAVE = complex(116, 470)  # glove on ball (source px at T_FREEZE)
    TIGHT = 100.0  # camera width (source px) of the close-up on the save

    def cam(t):
        """Camera as (P scene pivot, s scale, theta, Q output position of P)."""
        if t < T_SLOW:  # real time: wide on the goal, gentle push
            k = ease(t / T_SLOW)
            c, cw = lerp(complex(260, 450), complex(235, 458), k), lerp(470, 330, k)
        elif t < T_HIT:  # slow motion on the dive, following Alon
            k = ease((t - T_SLOW) / (T_HIT - T_SLOW))
            c, cw = lerp(complex(235, 458), ALON, k), lerp(330, 200, k)
        elif t < T_ZOOM[0]:  # frozen: push in close on the glove and ball
            k = ease(clamp01((t - T_HIT) / (T_ZOOM[0] - T_HIT)))
            c, cw = lerp(ALON, SAVE, k), lerp(200, TIGHT, k)
        else:
            c, cw = SAVE, TIGHT
        if t < T_ZOOM[0]:
            ch = cw * H / W  # keep the window inside the source frame (no black edges)
            c = complex(min(max(c.real, cw / 2), 502 - cw / 2), min(max(c.imag, ch / 2), 914 - ch / 2))
            return c, W / cw, 0.0, centre
        # pull back from the save into the logo: the save point travels to where the
        # ball sits in the logo while scale and tilt settle on the exact logo framing
        k = ease(clamp01((t - T_ZOOM[0]) / (T_ZOOM[1] - T_ZOOM[0])))
        s = float(np.exp(lerp(np.log(W / TIGHT), np.log(s_end), k)))
        th = lerp(0.0, th_end, k)
        save_end = target + s_end * np.exp(1j * th_end) * (SAVE - ALON)
        return SAVE, s, th, lerp(centre, save_end, k)

    for f in range(int(TOTAL * FPS)):
        t = f / FPS
        P, s, th, Q = cam(t)
        rot = s * np.exp(1j * th)
        # footage
        frame = place(src_frame(src_t(t)), np.zeros((H, W, 3), np.float32), Q, rot, P, fill=(11, 13, 15))
        frame = np.asarray(Image.fromarray(frame.astype(np.uint8)).filter(ImageFilter.UnsharpMask(radius=2, percent=60, threshold=2))).astype(np.float32)
        frame = grade(Image.fromarray(frame.astype(np.uint8)))
        # freeze flash on the save
        fl = clamp01(1 - (t - T_HIT) / 0.22) if t >= T_HIT else 0
        if fl > 0:
            frame = frame * (1 - 0.38 * fl) + VOLT * 0.38 * fl
        # footage dims as the figure locks on, then dissolves into ink as we pull back
        lock = clamp01((t - T_LOCK[0]) / (T_LOCK[1] - T_LOCK[0]))
        out_k = clamp01((t - (T_ZOOM[0] + 0.2)) / 0.95)
        if out_k > 0:
            frame = np.asarray(Image.fromarray(frame.astype(np.uint8)).filter(ImageFilter.GaussianBlur(5 * out_k))).astype(np.float32)
        dim = 0.35 * ease(lock) + 0.65 * ease(out_k)
        frame = frame * (1 - dim) + INK * dim
        # logo layers ride the same camera, so the figure stays locked to Alon
        O0 = Q + rot * (ALON - P)
        Z = rot * FIT_Z
        ar = clamp01((t - (T_ZOOM[0] + 0.6)) / 0.5)
        if ar > 0:
            frame = place(ARCS, frame, O0, Z, LOGO_PIVOT, ease(ar))
        if lock > 0:
            frame = place(FIG, frame, O0, Z, LOGO_PIVOT, ease(lock))
        wd = clamp01((t - (T_ZOOM[0] + 0.85)) / 0.6)
        if wd > 0:
            wimg = WORD
            if wd < 1:  # left→right wipe in logo space
                wa = np.asarray(WORD).copy()
                cols = np.arange(WORD.width)[None, :]
                edge = (ease_out(wd) * 1.05) * WORD.width
                wa[..., 3] = (wa[..., 3] * np.clip((edge - cols) / 30.0, 0, 1)).astype(np.uint8)
                wimg = Image.fromarray(wa, "RGBA")
            frame = place(wimg, frame, O0 + 18j * (1 - ease_out(wd)), Z, LOGO_PIVOT, 1.0)  # rises 18px into place
        # settle on the exact website logo
        st = clamp01((t - (T_ZOOM[1] + 0.25)) / 0.3)
        if st > 0:
            dc = np.full_like(frame, INK)
            paste(dc, diecut, W / 2, H / 2, s_final)
            frame = frame * (1 - st) + dc * st
        Image.fromarray(np.clip(frame, 0, 255).astype(np.uint8)).save(frames_dir / f"f_{f:04d}.png")
        if f == int((T_LOCK[1]) * FPS):
            Image.fromarray(np.clip(frame, 0, 255).astype(np.uint8)).save(OUT / f"{name}-freeze.jpg", quality=88)
    first = Image.open(frames_dir / "f_0000.png")
    first.save(OUT / f"{name}-poster.jpg", quality=86)
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-framerate", str(FPS), "-i", str(frames_dir / "f_%04d.png"), "-c:v", "libx264", "-pix_fmt", "yuv420p",
         "-profile:v", "high", "-crf", "23", "-preset", "slow", "-movflags", "+faststart", "-an", str(OUT / f"{name}.mp4")],
        check=True,
    )
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-framerate", str(FPS), "-i", str(frames_dir / "f_%04d.png"), "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "36",
         "-row-mt", "1", "-an", str(OUT / f"{name}.webm")],
        check=True,
    )
    print(name, size, int(TOTAL * FPS), "frames", f"{TOTAL:.2f}s")


render((1080, 1018), "save-to-logo-hero")
if "--social" in sys.argv:
    render((1080, 1080), "save-to-logo-square")
print(json.dumps({"out": str(OUT)}))
