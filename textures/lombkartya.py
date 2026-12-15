"""Lomb-kártya atlasz valódi levélfotókból (ambientCG LeafSet009, CC0): 2 × 1 ágcsokor, 1024 × 512, RGBA.

Futtatás:  ~/.venvs/playwright/bin/python -I projects/kisusti/game/textures/lombkartya.py
Kimenet:   game/textures/pbr/lomb_atlasz.png  (bal fél: sűrű csokor, jobb fél: ritkább, hosszabb ág)
A levelek a csokor közepe felé sötétebbek (önárnyék), a széleken napszítták; a vesszők barnák.
"""
import os, math, random
from PIL import Image, ImageDraw, ImageEnhance

ROOT = os.path.dirname(os.path.abspath(__file__))
src = Image.open(os.path.join(ROOT, 'pbr', 'LeafSet009_c.png')).convert('RGBA')
W, H = src.size
# a 6 levél: 3 × 2 rács, alfa szerint körbevágva
levelek = []
for j in range(2):
    for i in range(3):
        c = src.crop((i * W // 3, j * H // 2, (i + 1) * W // 3, (j + 1) * H // 2))
        bb = c.getchannel('A').point(lambda a: 255 if a > 40 else 0).getbbox()
        if bb: levelek.append(c.crop(bb))
print(len(levelek), 'levél')

def csokor(meret, n, hossz, seed):
    rnd = random.Random(seed)
    im = Image.new('RGBA', (meret, meret), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    cx, cy = meret * 0.5, meret * 0.92
    # vesszők: a tőből legyezőben fölfelé
    agak = []
    for k in range(5):
        a = -math.pi / 2 + (k - 2) * 0.26 + rnd.uniform(-0.08, 0.08)
        L = meret * hossz * rnd.uniform(0.7, 1.0)
        pts = [(cx, cy)]
        x, y = cx, cy
        for s in range(8):
            a += rnd.uniform(-0.1, 0.1); x += math.cos(a) * L / 8; y += math.sin(a) * L / 8; pts.append((x, y))
        agak.append(pts)
        d.line(pts, fill=(78, 58, 40, 255), width=max(2, meret // 140))
    # levelek a vesszők mentén (hátsók előbb, sötétebben)
    lista = []
    for pts in agak:
        for s in range(2, len(pts)):
            for q in range(n):
                x, y = pts[s]; x += rnd.uniform(-1, 1) * meret * 0.07; y += rnd.uniform(-1, 1) * meret * 0.06
                x = min(max(x, meret * 0.1), meret * 0.9); y = max(y, meret * 0.1)
                lista.append((rnd.random(), x, y))
    lista.sort()
    for melyseg, x, y in lista:
        L = rnd.choice(levelek)
        s = meret * rnd.uniform(0.075, 0.11) / max(L.size)
        l = L.resize((max(2, int(L.size[0] * s)), max(2, int(L.size[1] * s))), Image.LANCZOS)
        l = l.rotate(rnd.uniform(0, 360), expand=True, resample=Image.BICUBIC)
        # önárnyék: hátul és középen sötétebb; kevés sárgás szín-szórás
        dist = math.hypot(x - meret / 2, y - meret * 0.55) / (meret * 0.5)
        f = 0.55 + 0.45 * melyseg * (0.6 + 0.4 * min(1, dist))
        rgb = ImageEnhance.Brightness(l.convert('RGB')).enhance(f)
        rgb = ImageEnhance.Color(rgb).enhance(rnd.uniform(0.85, 1.15))
        l = Image.merge('RGBA', (*rgb.split(), l.getchannel('A')))
        im.alpha_composite(l, (int(x - l.size[0] / 2), int(y - l.size[1] / 2)))
    return im

atl = Image.new('RGBA', (1024, 512), (0, 0, 0, 0))
atl.alpha_composite(csokor(512, 5, 0.8, 7), (0, 0))
atl.alpha_composite(csokor(512, 3, 0.86, 11), (512, 0))
# a levélfotó világos-sárgászöld: a gyümölcsfa nyári lombja sötétebb, telítettebb
r, g, b, a = atl.split()
rgb = Image.merge('RGB', (r, g, b))
rgb = Image.eval(rgb, lambda v: int(v * 0.72))
r2, g2, b2 = rgb.split()
r2 = r2.point(lambda v: int(v * 0.78)); b2 = b2.point(lambda v: int(v * 0.6))
# az áttetsző szélek színe ne legyen fekete (mip-szivárgás): az alfa alatti pixeleket a szomszéd színével töltjük
out = Image.merge('RGBA', (r2, g2, b2, a))
bg = out.copy().filter(__import__('PIL.ImageFilter', fromlist=['x']).GaussianBlur(6))
bg.putalpha(0)
bg.alpha_composite(out)
bg.save(os.path.join(ROOT, 'pbr', 'lomb_atlasz.png'), optimize=True)
print('kész')
