"""Draws the Élan app icon and splash image into assets/images/.

Run from mobile/:  python scripts/make_icons.py
The icon is a dark "É" (Barlow Condensed Bold) on the lime accent.
"""
import os

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, "assets", "images")
FONT = os.path.join(ROOT, "node_modules", "@expo-google-fonts", "barlow-condensed",
                    "700Bold", "BarlowCondensed_700Bold.ttf")

LIME = (200, 240, 60, 255)      # #C8F03C
INK = (18, 21, 10, 255)         # #12150A, text on the accent
GROUND = (15, 17, 19, 255)      # #0F1113


def glyph(size, box, color, scale=0.62):
    """Transparent square image with "É" centred inside a box of `box` px."""
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    font = ImageFont.truetype(FONT, int(box * scale * 1.35))
    l, t, r, b = d.textbbox((0, 0), "É", font=font)
    x = (size - (r - l)) / 2 - l
    y = (size - (b - t)) / 2 - t
    d.text((x, y), "É", font=font, fill=color)
    return img


def rounded(size, color, radius):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(img).rounded_rectangle((0, 0, size - 1, size - 1), radius, fill=color)
    return img


os.makedirs(OUT, exist_ok=True)

# Android adaptive icon: the system crops to the inner ~66%, so the glyph stays small.
glyph(1024, 1024 * 0.66, INK).save(os.path.join(OUT, "android-icon-foreground.png"))
Image.new("RGBA", (1024, 1024), LIME).save(os.path.join(OUT, "android-icon-background.png"))
glyph(1024, 1024 * 0.66, (255, 255, 255, 255)).save(os.path.join(OUT, "android-icon-monochrome.png"))

# Legacy / store icon: lime rounded square.
icon = rounded(1024, LIME, 224)
icon.alpha_composite(glyph(1024, 1024, INK))
icon.save(os.path.join(OUT, "icon.png"))
icon.resize((48, 48), Image.LANCZOS).save(os.path.join(OUT, "favicon.png"))

# Splash: lime glyph on the dark ground (background colour is set in app.json).
glyph(512, 512, LIME, scale=0.8).save(os.path.join(OUT, "splash-icon.png"))
print("icons written to", OUT)
