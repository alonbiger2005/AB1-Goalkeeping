"""
Render the "save → logo" animation from Alon's penalty-save clip.

Real footage of the save (real time, then half-speed slow motion on the dive),
a freeze on the extended dive with a volt flash, then the APPROVED logo's
diving figure takes over exactly where Alon is in the frame and flies into
place, the swooshes and AB1 GOALKEEPING wordmark reveal, and it settles on the
exact dark-background logo used on the website.

The logo artwork is never redrawn — it is split into its existing layers
(figure / swooshes / wordmark) and only moved, scaled and faded.

Usage:
  python3 -I scripts/render-save-to-logo.py <source.mov> <out_dir>
Outputs: save-to-logo-hero.mp4 (1080x1018, matches the hero logo box),
         save-to-logo-square.mp4 (1080x1080, social), poster JPG.
"""
import json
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
subprocess.run(["ffmpeg", "-v", "error", "-ss", "0.5", "-t", "1.4", "-i", str(SRC), "-vf", "fps=60", str(tmp / "s_%03d.png")], check=True)
src_files = sorted(tmp.glob("s_*.png"))
T0 = 0.5  # time of first extracted frame


def src_frame(t: float) -> Image.Image:
    i = int(round((t - T0) * 60))
    return Image.open(src_files[max(0, min(len(src_files) - 1, i))]).convert("RGB")


# ---------------------------------------------------------------- logo layers
trans = Image.open(ROOT / "public/brand/ab1-logo-transparent.png").convert("RGBA")
content = trans.crop((8, 8, trans.width - 8, trans.height - 8))  # unpadded artwork
diecut = Image.open(ROOT / "public/brand/ab1-logo-dark-bg.png").convert("RGBA")
OFFSET = (17, 17)  # artwork position inside the die-cut logo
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
    elif top >= 660:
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
fig_box = layer(fig_ids).getbbox()  # in content coords

# ---------------------------------------------------------------- helpers
ease = lambda x: x * x * (3 - 2 * x)  # smoothstep
ease_out = lambda x: 1 - (1 - x) ** 3
lerp = lambda a, b, t: a + (b - a) * t
clamp01 = lambda x: max(0.0, min(1.0, x))


def crop_camera(img: Image.Image, cx: float, cy: float, w: float, size) -> Image.Image:
    W, H = size
    h = w * H / W
    # keep the camera inside the source frame (no black edges)
    cx = min(max(cx, w / 2), img.width - w / 2)
    cy = min(max(cy, h / 2), img.height - h / 2)
    box = (cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2)
    out = img.transform(size, Image.Transform.EXTENT, box, Image.Resampling.BICUBIC)
    return out.filter(ImageFilter.UnsharpMask(radius=2, percent=60, threshold=2))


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
BODY = dict(cx=158.0, cy=458.0, w=190.0)  # Alon's body incl. ball at the freeze frame (source px)
T_FREEZE = 1.85  # source time where the glove meets the ball (the save itself)
T_HIT = 1.56  # output time the slow motion reaches the save and freezes
HOLD = 0.25  # extra beat on the frozen save before the logo takes over


def render(size, name):
    W, H = size
    frames_dir = Path(tempfile.mkdtemp())
    # final placement of the die-cut logo (object-fit: contain, centered)
    s_final = min(W / diecut.width, H / diecut.height)
    dc_w, dc_h = diecut.width * s_final, diecut.height * s_final
    dc_x, dc_y = (W - dc_w) / 2, (H - dc_h) / 2
    to_final = lambda x, y: (dc_x + (x + OFFSET[0]) * s_final, dc_y + (y + OFFSET[1]) * s_final)
    fig_final_c = to_final(fig_box[0] + 0 + (fig_box[2] - fig_box[0]) / 2, fig_box[1] + (fig_box[3] - fig_box[1]) / 2)
    # layer centers are centers of the full content-sized layer images
    layer_final_c = to_final(content.width / 2, content.height / 2)

    def cam(t):
        """Camera (center x, center y, width) in source px for output time t."""
        if t < 0.9:  # real time, gentle push toward the goal
            k = ease(t / 0.9)
            return lerp(300, 240, k), lerp(450, 455, k), lerp(430, 360, k)
        k = ease(clamp01((t - 0.9) / (0.95 + HOLD)))  # slow-mo + freeze: push in on the save
        return lerp(240, BODY["cx"] + 10, k), lerp(455, BODY["cy"], k), lerp(360, 240, k)

    def src_t(t):
        if t < 0.9:
            return 0.62 + t  # real time
        if t < T_HIT:
            return 1.52 + (t - 0.9) * 0.5  # half speed, up to the glove on the ball
        return T_FREEZE

    S = HOLD  # everything after the freeze starts this much later
    total = 3.95 + S
    nframes = int(total * FPS)
    for f in range(nframes):
        t = f / FPS
        cx, cy, cw = cam(min(t, 1.85 + S))
        photo = grade(crop_camera(src_frame(src_t(t)), cx, cy, cw, size))
        # --- morph: photo fades to ink while the logo figure takes over
        m = clamp01((t - 1.85 - S) / 0.7)
        if m > 0:
            blur = Image.fromarray(photo.astype(np.uint8)).filter(ImageFilter.GaussianBlur(6 * m))
            photo = np.asarray(blur).astype(np.float32)
            photo = photo * (1 - ease(m)) + INK * ease(m)
        frame = photo
        # freeze flash + expanding ring on the save
        fl = clamp01(1 - (t - T_HIT) / 0.22) if t >= T_HIT else 0
        if fl > 0:
            frame = frame * (1 - 0.38 * fl) + VOLT * 0.38 * fl
        # where Alon is on screen at the freeze (output px)
        fcx, fcy, fcw = cam(1.85 + S)
        fch = fcw * H / W
        fcx = min(max(fcx, fcw / 2), 502 - fcw / 2)
        fcy = min(max(fcy, fch / 2), 914 - fch / 2)
        scale_out = W / fcw  # output px per source px
        body_x = W / 2 + (BODY["cx"] - fcx) * scale_out
        body_y = H / 2 + (BODY["cy"] - fcy) * scale_out
        start_scale = BODY["w"] * scale_out / (fig_box[2] - fig_box[0])
        if t >= 1.55 + S:
            k = ease(clamp01((t - 1.7 - S) / 0.85))  # flight from Alon's position to the logo position
            fig_off_x = (content.width / 2 - (fig_box[0] + fig_box[2]) / 2)
            fig_off_y = (content.height / 2 - (fig_box[1] + fig_box[3]) / 2)
            sc = lerp(start_scale, s_final, k)
            # center the layer so the FIGURE bbox center lands on target
            tx = lerp(body_x, fig_final_c[0], k) + fig_off_x * sc
            ty = lerp(body_y, fig_final_c[1], k) + fig_off_y * sc
            op = clamp01((t - 1.55 - S) / 0.3)
            # swooshes sweep in behind the figure as it lands
            ar = clamp01((t - 2.35 - S) / 0.45)
            if ar > 0:
                paste(frame, ARCS, layer_final_c[0], layer_final_c[1] + (1 - ease_out(ar)) * 30, s_final, ease(ar))
            paste(frame, FIG, tx, ty, sc, op)
        # wordmark wipe
        wd = clamp01((t - 2.55 - S) / 0.55)
        if wd > 0:
            paste(frame, WORD, layer_final_c[0], layer_final_c[1] + (1 - ease_out(wd)) * 18, s_final, 1.0, clip_x=ease_out(wd) * 1.05)
        # settle on the exact website logo
        st = clamp01((t - 3.25 - S) / 0.3)
        if st > 0:
            dc = np.full_like(frame, INK)
            paste(dc, diecut, W / 2, H / 2, s_final)
            frame = frame * (1 - st) + dc * st
        Image.fromarray(np.clip(frame, 0, 255).astype(np.uint8)).save(frames_dir / f"f_{f:04d}.png")
        if f == int((T_HIT + 0.15) * FPS):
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
    print(name, size, nframes, "frames")


render((1080, 1018), "save-to-logo-hero")
if "--social" in sys.argv:
    render((1080, 1080), "save-to-logo-square")
print(json.dumps({"out": str(OUT)}))
