"""Lomb-atlasz bővítése fafajonként (2026-11-28): az akác és a fűz saját ág-kártyát kap.

A lombkartya.py 1024 × 512-es atlasza (két csokor, valódi levélfotóból) marad a felső sorban; alá kerül egy második sor:
  bal: akác-gally (szárnyasan összetett levelek: tengely mentén páros, kerekded levélkék, csúcson páratlan),
  jobb: fűz-vesszők (hosszú, lecsüngő vesszők keskeny, lándzsás levelekkel; a kártya tövénél a vesszők összefutnak).
Az eredeti levélfotó (LeafSet009) már nincs a repóban, ezért az új levelek rajzoltak: 3× felbontáson, árnyalt
lemezzel és főérrel, majd lekicsinyítve. A színkezelés a lombkartya.py-éval azonos (a fénykép-sárgászöldből sötétítve).
Idempotens: ha az atlasz már 1024 × 1024, a felső felét veszi alapnak.

Futtatás:  ~/.venvs/playwright/bin/python -I projects/kisusti/game/textures/lombkartya_fajok.py
Kimenet:   game/textures/pbr/lomb_atlasz.png (1024 × 1024). UV: a régi cellák v 0,5–1, az új cellák v 0–0,5 (fa5.js).
"""
import os, math, random
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.abspath(__file__))
P = os.path.join(ROOT, 'pbr', 'lomb_atlasz.png')
regi = Image.open(P).convert('RGBA')
if regi.size == (1024, 1024): regi = regi.crop((0, 0, 1024, 512))
assert regi.size == (1024, 512), regi.size
SS = 3   # túlmintavétel


def level(d, x, y, ang, hossz, szel, szin, er, fenyes):
    """Egy levél: lándzsás/ovális lemez (két ív), világosabb napos fél, főér. ang: a levél iránya (radián, képtérben)."""
    ca, sa = math.cos(ang), math.sin(ang)
    pts_b, pts_j = [], []
    for i in range(13):
        t = i / 12
        w = szel * math.sin(math.pi * t) ** 0.8 * (1 - 0.25 * t)
        L = hossz * t
        pts_b.append((x + ca * L - sa * w, y + sa * L + ca * w))
        pts_j.append((x + ca * L + sa * w, y + sa * L - ca * w))
    s1 = tuple(int(min(255, c * fenyes)) for c in szin)
    s2 = tuple(int(min(255, c * fenyes * 0.82)) for c in szin)
    d.polygon(pts_b + pts_j[::-1], fill=s2 + (255,))
    d.polygon(pts_j + [(x + ca * hossz, y + sa * hossz)], fill=s1 + (255,))
    d.line([(x, y), (x + ca * hossz * 0.92, y + sa * hossz * 0.92)], fill=er + (255,), width=max(1, int(szel * 0.18)))


def akac(meret, seed):
    rnd = random.Random(seed)
    M = meret * SS
    im = Image.new('RGBA', (M, M), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    cx, cy = M * 0.5, M * 0.94
    # gally: a tőből 3 ág legyezőben, rajtuk összetett levelek (hátsók előbb, sötétebben)
    levelek = []
    for k in range(3):
        a = -math.pi / 2 + (k - 1) * 0.42 + rnd.uniform(-0.1, 0.1)
        L = M * rnd.uniform(0.5, 0.62)
        p = [(cx, cy)]
        for s in range(6):
            a += rnd.uniform(-0.08, 0.08); p.append((p[-1][0] + math.cos(a) * L / 6, p[-1][1] + math.sin(a) * L / 6))
        d.line(p, fill=(86, 62, 44, 255), width=int(M * 0.007))
        for s in range(1, 7):
            for oldal in (-1, 1):
                if rnd.random() < 0.25: continue
                b = math.atan2(p[min(s, 6)][1] - p[s - 1][1], p[min(s, 6)][0] - p[s - 1][0]) + oldal * rnd.uniform(0.5, 1.0)
                levelek.append((rnd.random(), p[s], b, rnd.uniform(0.2, 0.3) * M))
        levelek.append((rnd.random(), p[-1], a, rnd.uniform(0.22, 0.3) * M))
    levelek.sort()
    for mely, (x0, y0), b, LL in levelek:
        # összetett levél: tengely (levélnyél), 6–9 pár kerekded levélke, csúcsán egy
        n = rnd.randint(6, 9)
        fen = 0.6 + 0.45 * mely
        tx, ty = math.cos(b), math.sin(b)
        d.line([(x0, y0), (x0 + tx * LL, y0 + ty * LL)], fill=(110, 128, 60, 255), width=max(1, int(M * 0.003)))
        for i in range(n):
            t = (i + 0.7) / (n + 0.4)
            px, py = x0 + tx * LL * t, y0 + ty * LL * t
            for o in (-1, 1):
                szog = b + o * (1.25 + rnd.uniform(-0.2, 0.2)) - o * 0.25 * t
                szin = (118 + rnd.randint(-12, 14), 148 + rnd.randint(-10, 12), 66 + rnd.randint(-10, 12))
                level(d, px, py, szog, M * rnd.uniform(0.034, 0.042), M * rnd.uniform(0.011, 0.014), szin, (140, 160, 98), fen * rnd.uniform(0.9, 1.08))
        level(d, x0 + tx * LL, y0 + ty * LL, b, M * 0.04, M * 0.013, (122, 150, 68), (140, 160, 98), fen)
    return im.resize((meret, meret), Image.LANCZOS)


def fuz(meret, seed):
    rnd = random.Random(seed)
    M = meret * SS
    im = Image.new('RGBA', (M, M), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    cx, cy = M * 0.5, M * 0.97
    # vesszők: a tövénél (a kártya alja = a fán a felfüggesztés) összefutnak, a vége (a kártya teteje = lent a fán) szétnyílik
    vesszok = []
    for k in range(9):
        x1 = M * (0.12 + 0.76 * (k + rnd.uniform(-0.3, 0.3)) / 8)
        p = []
        for s in range(15):
            t = s / 14
            p.append((cx + (x1 - cx) * t ** 0.7 + math.sin(t * 3 + k) * M * 0.01, cy - t * M * rnd.uniform(0.84, 0.9) if s == 14 else cy - t * M * 0.88))
        vesszok.append(p)
    levelek = []
    for p in vesszok:
        d.line(p, fill=(120, 118, 70, 255), width=max(1, int(M * 0.0035)))
        for s in range(2, len(p)):
            b = math.atan2(p[s][1] - p[s - 1][1], p[s][0] - p[s - 1][0])
            for o in (-1, 1):
                if rnd.random() < 0.15: continue
                levelek.append((rnd.random(), p[s], b + o * rnd.uniform(0.22, 0.45)))
    levelek.sort()
    for mely, (x, y), b in levelek:
        fen = 0.62 + 0.45 * mely
        # a fűzlevél színe: fent szürkészöld, a fonákja ezüstös (minden ötödik levél a fonákját mutatja)
        szin = (196, 206, 178) if rnd.random() < 0.2 else (150 + rnd.randint(-10, 12), 182 + rnd.randint(-8, 10), 104 + rnd.randint(-10, 12))
        level(d, x, y, b, M * rnd.uniform(0.075, 0.095), M * rnd.uniform(0.0075, 0.0095), szin, (200, 210, 170), fen)
    return im.resize((meret, meret), Image.LANCZOS)


uj = Image.new('RGBA', (1024, 512), (0, 0, 0, 0))
uj.alpha_composite(akac(512, 21), (0, 0))
uj.alpha_composite(fuz(512, 33), (512, 0))
# ugyanaz a színkezelés, mint a lombkartya.py-ban (a fénykép-sárgászöldből a nyári lomb sötétebb, telítettebb)
r, g, b, a = uj.split()
r = r.point(lambda v: int(v * 0.72 * 0.78)); g = g.point(lambda v: int(v * 0.72)); b = b.point(lambda v: int(v * 0.72 * 0.6))
uj = Image.merge('RGBA', (r, g, b, a))
bg = uj.copy().filter(ImageFilter.GaussianBlur(6)); bg.putalpha(0); bg.alpha_composite(uj)
atl = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
atl.paste(regi, (0, 0)); atl.paste(bg, (0, 512))
atl.save(P, optimize=True)
print('kész', atl.size)
