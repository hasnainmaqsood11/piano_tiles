"""Renders every icon, splash and share image from one drawing.

Usage: python3 scripts/make_brand.py   (needs: pip install playwright pillow)
"""
import io
import pathlib

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
BRAND = ROOT / "src/assets/brand"
RES = ROOT / "android/app/src/main/res"
FONT = next((ROOT / "node_modules/@fontsource/tilt-neon/files").glob("tilt-neon-latin-400-normal.woff2"))


def spread(v):
    return 440 + 420 * max(0, v) ** 2.5


def x(u, v):
    return 256 + (u - 1.5) / 3 * spread(v)


def y(v):
    return 512 * v


def patch(u0, u1, v0, v1, n=14):
    vs = [v0 + (v1 - v0) * i / n for i in range(n + 1)]
    pts = [(x(u0, v), y(v)) for v in vs] + [(x(u1, v), y(v)) for v in reversed(vs)]
    return " ".join(f"{a:.1f},{b:.1f}" for a, b in pts)


def rail(u):
    return " ".join(f"{x(u, i / 24):.1f},{y(i / 24):.1f}" for i in range(-2, 27))


DEFS = """<defs>
<linearGradient id="sky" x1="0" y1="0" x2=".25" y2="1"><stop stop-color="#7a10f0"/><stop offset=".5" stop-color="#b52cff"/><stop offset="1" stop-color="#ff5fd2"/></linearGradient>
<linearGradient id="tile" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#3246b4"/><stop offset="1" stop-color="#0b0a2a"/></linearGradient>
<radialGradient id="hot"><stop stop-color="#fff" stop-opacity=".95"/><stop offset=".3" stop-color="#6fe6ff" stop-opacity=".7"/><stop offset="1" stop-color="#6fe6ff" stop-opacity="0"/></radialGradient>
<filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="13"/></filter>
</defs>"""


def tile(mono=False):
    """One struck key: dark face, lit front edge, and the sound leaving it."""
    face = patch(1.03, 1.97, 0.17, 0.70)
    edge = patch(1.03, 1.97, 0.70, 0.78)
    cy = y(0.47)
    if mono:
        return (f'<polygon points="{face}" fill="none" stroke="#fff" stroke-width="13" stroke-linejoin="round"/><polygon points="{edge}" fill="#fff"/>'
                f'<ellipse cx="256" cy="{cy}" rx="34" ry="25" fill="#fff"/>')
    rings = "".join(f'<ellipse cx="256" cy="{cy}" rx="{r}" ry="{r*.7}" fill="none" stroke="#fff" stroke-width="{w}" opacity="{o}"/>' for r, w, o in [(44, 9, 1), (68, 4, .6)])
    return (f'<ellipse cx="256" cy="{y(.79)}" rx="112" ry="30" fill="#6fe6ff" opacity=".8" filter="url(#blur)"/>'
            f'<polygon points="{face}" fill="url(#tile)" stroke="#fff" stroke-opacity=".45" stroke-width="2.5"/>'
            f'<polygon points="{edge}" fill="#6fe6ff"/><polyline points="{patch(1.03,1.97,.70,.708)}" fill="#fff"/>'
            f'<ellipse cx="256" cy="{cy}" rx="78" ry="58" fill="url(#hot)" opacity=".85"/>{rings}')


def background():
    beams = f'<polygon points="{patch(0,1,-.05,1.05)}" fill="#fff" opacity=".13"/><polygon points="{patch(1,2,-.05,1.05)}" fill="#fff" opacity=".26"/><polygon points="{patch(2,3,-.05,1.05)}" fill="#fff" opacity=".13"/>'
    rails = "".join(f'<polyline points="{rail(u)}" fill="none" stroke="#6fe6ff" stroke-width="16" opacity=".5" filter="url(#blur)"/><polyline points="{rail(u)}" fill="none" stroke="#fff" stroke-width="6"/>' for u in range(4))
    return f'<rect width="512" height="512" fill="url(#sky)"/>{beams}{rails}'


def svg(body, clip="", box="0 0 512 512"):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}">{DEFS}{clip}{body}</svg>'


SQUARE = svg(background() + tile())
ROUNDED = svg(f'<g clip-path="url(#r)">{background()}{tile()}</g>', '<clipPath id="r"><rect width="512" height="512" rx="112"/></clipPath>')
CIRCLE = svg(f'<g clip-path="url(#r)">{background()}{tile()}</g>', '<clipPath id="r"><circle cx="256" cy="256" r="256"/></clipPath>')
# Android masks the outer third of adaptive layers, so the key is inset to stay whole in any shape.
INSET = 'transform="translate(256 256) scale(.74) translate(-256 -264)"'
FOREGROUND = svg(f"<g {INSET}>{tile()}</g>")
MONO = svg(f"<g {INSET}>{tile(True)}</g>")
BACKGROUND = svg(background())

SHARE = f"""<style>@font-face{{font-family:Neon;src:url(data:font/woff2;base64,%FONT%)}}*{{margin:0}}
body{{width:1200px;height:630px;background:linear-gradient(110deg,#0b0a2a 10%,#6a12e0 55%,#46d9ff);color:#fff;display:flex;align-items:center;gap:70px;padding:0 80px;box-sizing:border-box;font-family:Neon}}
svg{{width:400px;border-radius:88px;box-shadow:0 20px 90px #0b0a2a99;flex:none}}h1{{font-weight:400;font-size:124px;line-height:.95;text-shadow:0 0 16px #ffffff88,0 0 60px #ff5fd2}}p{{font:600 32px system-ui;margin-top:34px}}</style>
{SQUARE}<div><h1>Piano<br>Tiles</h1><p>Developed by Hasnain Maqsood</p></div>"""


def main():
    import base64
    BRAND.mkdir(parents=True, exist_ok=True)
    PUBLIC.mkdir(exist_ok=True)
    (BRAND / "icon.svg").write_text(SQUARE)
    (PUBLIC / "favicon.svg").write_text(ROUNDED)
    with sync_playwright() as p:
        browser = p.chromium.launch()

        def shot(html, w, h, scale=1.0):
            page = browser.new_page(viewport={"width": w, "height": h}, device_scale_factor=scale)
            page.set_content(html)
            page.evaluate("document.fonts.ready")
            page.wait_for_timeout(120)
            data = page.screenshot(omit_background=True)
            page.close()
            return Image.open(io.BytesIO(data)).convert("RGBA")

        def art(source):
            return shot(f"<style>*{{margin:0}}svg{{display:block;width:1024px}}</style>{source}", 1024, 1024)

        square, rounded, circle, fore, mono, back = map(art, (SQUARE, ROUNDED, CIRCLE, FOREGROUND, MONO, BACKGROUND))

        def save(img, path, size, flat=False):
            path.parent.mkdir(parents=True, exist_ok=True)
            out = img.resize((size, size), Image.LANCZOS)
            (out.convert("RGB") if flat else out).save(path)

        save(rounded, PUBLIC / "favicon-32.png", 32)
        save(square, PUBLIC / "apple-touch-icon.png", 180, True)
        save(square, PUBLIC / "icon-192.png", 192, True)
        save(square, PUBLIC / "icon-512.png", 512, True)
        # Google Play listing icon.
        save(square, BRAND / "play-store-icon-512.png", 512, True)
        font = base64.b64encode(FONT.read_bytes()).decode()
        shot(SHARE.replace("%FONT%", font), 1200, 630).convert("RGB").save(PUBLIC / "og.png")
        browser.close()

    if not RES.exists():
        print("android/ not found: web images only")
        return
    for name, k in {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}.items():
        d = RES / f"mipmap-{name}"
        save(rounded, d / "ic_launcher.png", round(48 * k))
        save(circle, d / "ic_launcher_round.png", round(48 * k))
        save(fore, d / "ic_launcher_foreground.png", round(108 * k))
        save(back, d / "ic_launcher_background.png", round(108 * k), True)
        save(mono, d / "ic_launcher_monochrome.png", round(108 * k))
        # Android 12+ draws the splash icon inside a 288dp circle.
        save(fore, RES / f"drawable-{name}" / "splash_icon.png", round(288 * k))


if __name__ == "__main__":
    main()
