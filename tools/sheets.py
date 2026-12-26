"""Build side-by-side contact sheets: Kenney preview PNG next to the
showroom render, so mismatches are easy to spot.

Usage: venv python tools/sheets.py
"""
import os

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PREVIEWS = os.path.join(ROOT, "assets", "kenney_mini-characters", "Previews")
SHOTS = os.path.join(ROOT, "shots")
OUT = os.path.join(SHOTS, "sheets")
os.makedirs(OUT, exist_ok=True)

FONT = None
for candidate in (
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
):
    if os.path.exists(candidate):
        FONT = ImageFont.truetype(candidate, 24)
        break

CELL_W, CELL_H = 620, 400
COLS, ROWS = 3, 4
PER = COLS * ROWS

NAMES = [
    # characters first
    "character-alien", "character-female-a", "character-female-b", "character-female-c",
    "character-female-d", "character-female-e", "character-female-f", "character-knight",
    "character-male-a", "character-male-b", "character-male-c", "character-male-d",
    "character-male-e", "character-male-f", "character-male-g", "character-raider",
    "character-robot", "character-soldier", "character-worker", "character-zombie",
    # props
    "aid-cane", "aid-cane-blind", "aid-cane-low-vision", "aid-crutch",
    "aid-defibrillator-green", "aid-defibrillator-red", "aid-glasses", "aid-mask",
    "aid-sunglasses", "aid_hearing", "item-luggage", "item-luggage-upright",
    "shield-rectangle", "shield-round", "weapon-arrow", "weapon-bow",
    "weapon-shooter", "weapon-spear", "weapon-sword", "wheelchair",
    "wheelchair-deluxe", "wheelchair-power", "wheelchair-power-deluxe",
]


def fit(img, w, h, crop=0.0):
    img = img.convert("RGBA")
    if crop > 0:
        cw, ch = int(img.width * crop), int(img.height * crop)
        x0, y0 = (img.width - cw) // 2, (img.height - ch) // 2
        img = img.crop((x0, y0, x0 + cw, y0 + ch))
    img.thumbnail((w, h))
    canvas = Image.new("RGBA", (w, h), (23, 27, 33, 255))
    canvas.paste(img, ((w - img.width) // 2, (h - img.height) // 2), img)
    return canvas


sheet_index = 0
for start in range(0, len(NAMES), PER):
    sheet = Image.new("RGB", (COLS * CELL_W, ROWS * CELL_H), (23, 27, 33))
    draw = ImageDraw.Draw(sheet)
    for i, name in enumerate(NAMES[start:start + PER]):
        col, row = i % COLS, i // COLS
        x, y = col * CELL_W, row * CELL_H
        prev_path = os.path.join(PREVIEWS, f"{name}.png")
        shot_path = os.path.join(SHOTS, f"{name}.png")
        if os.path.exists(prev_path):
            sheet.paste(fit(Image.open(prev_path), 260, 330), (x + 12, y + 12))
        if os.path.exists(shot_path):
            sheet.paste(fit(Image.open(shot_path), 320, 330, crop=0.72), (x + 288, y + 12))
        else:
            draw.text((x + 300, y + 160), "MISSING", fill=(255, 80, 80), font=FONT)
        draw.text((x + 12, y + 356), name, fill=(255, 190, 7), font=FONT)
    path = os.path.join(OUT, f"sheet-{sheet_index}.png")
    sheet.save(path)
    print(path)
    sheet_index += 1