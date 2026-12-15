"""CC0-anyagok és -modellek letöltése és webre szabása (A · Világ és látvány, v5).

Futtatás:  ~/.venvs/playwright/bin/python -I projects/kisusti/game/textures/letolt.py [--modellek] [--anyagok]

ambientCG (CC0): <id>_1K-JPG.zip → game/textures/pbr/<id>_c.webp (szín), _n.webp (OpenGL-normál), _arm.webp
(R = AO, G = érdesség, B = fémesség — a three.js aoMap/roughnessMap/metalnessMap egy textúrából).
Poly Haven (CC0): 1k glTF → game/models/polyhaven/<id>/ (a textúrák 512-re kicsinyítve, jpg).
A letöltés egy ideiglenes mappába megy (nem fut belőle semmi), csak a képek kerülnek át.
"""
import sys, os, io, json, zipfile, tempfile, urllib.request
from PIL import Image

ROOT = os.path.dirname(os.path.abspath(__file__))
PBR = os.path.join(ROOT, 'pbr')
PH = os.path.join(ROOT, '..', 'models', 'polyhaven')
UA = {'User-Agent': 'Mozilla/5.0'}

# id → (méret, fémes-e)
ANYAGOK = {
    'PaintedPlaster015': (1024, 0), 'PaintedPlaster010': (1024, 0), 'RoofingTiles006': (1024, 0), 'RoofingTiles012A': (512, 0),
    'Planks012': (1024, 0), 'PaintedWood009C': (1024, 0), 'PaintedWood005': (512, 0), 'Bricks085': (1024, 0),
    'Bricks076A': (1024, 0), 'CorrugatedSteel005': (1024, 1), 'Rust009': (512, 1), 'Metal035': (512, 1),
    'Ground048': (1024, 0), 'Gravel023': (512, 0), 'Bark007': (512, 0), 'Bark012': (512, 0),
}
LEVEL = 'LeafSet009'
MODELLEK = ['wine_barrel_01', 'Barrel_01', 'wooden_bucket_01', 'wooden_crate_01', 'wooden_crate_02', 'propane_tank',
            'plastic_monobloc_chair_01', 'old_tyre', 'rusted_spade_01', 'watering_can_metal_01', 'wicker_basket_01',
            'metal_jerrycan', 'pot_enamel_01', 'wooden_axe', 'hatchet', 'can_rusted', 'wooden_ladder', 'painted_wooden_bench',
            'outdoor_table_chair_set_01', 'stone_fire_pit', 'jug_01', 'trashbag']


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r: return r.read()


def anyag(aid, meret, femes, tmp):
    zp = os.path.join(tmp, aid + '.zip')
    with open(zp, 'wb') as f: f.write(get(f'https://ambientcg.com/get?file={aid}_1K-JPG.zip'))
    z = zipfile.ZipFile(zp)
    kep = lambda nev: next((Image.open(io.BytesIO(z.read(n))) for n in z.namelist() if n.endswith(nev)), None)
    c, n, r, ao, met, op = kep('_Color.jpg'), kep('_NormalGL.jpg'), kep('_Roughness.jpg'), kep('_AmbientOcclusion.jpg'), kep('_Metalness.jpg'), kep('_Opacity.jpg')
    S = (meret, meret)
    if op is not None:   # levélkészlet: RGBA
        rgba = c.convert('RGB').resize(S, Image.LANCZOS); rgba.putalpha(op.convert('L').resize(S, Image.LANCZOS))
        rgba.save(os.path.join(PBR, aid + '_c.png'), optimize=True)
    else:
        c.convert('RGB').resize(S, Image.LANCZOS).save(os.path.join(PBR, aid + '_c.webp'), quality=86)
    if n is not None: n.convert('RGB').resize(S, Image.LANCZOS).save(os.path.join(PBR, aid + '_n.webp'), quality=90)
    s2 = (meret // 2, meret // 2)
    L = lambda im, d: (im.convert('L').resize(s2, Image.LANCZOS) if im is not None else Image.new('L', s2, d))
    Image.merge('RGB', (L(ao, 255), L(r, 200), L(met, 255 if femes else 0))).save(os.path.join(PBR, aid + '_arm.webp'), quality=88)
    print('anyag', aid, flush=True)


def modell(mid, tmp):
    info = json.loads(get(f'https://api.polyhaven.com/files/{mid}'))
    g = info['gltf']['1k']['gltf']
    out = os.path.join(PH, mid); os.makedirs(out, exist_ok=True)
    gl = json.loads(get(g['url']))
    for rel, f in g.get('include', {}).items():
        data = get(f['url'])
        dst = os.path.join(out, rel); os.makedirs(os.path.dirname(dst), exist_ok=True)
        if rel.lower().endswith(('.jpg', '.png')):
            im = Image.open(io.BytesIO(data)); im.thumbnail((512, 512), Image.LANCZOS)
            if rel.lower().endswith('.png') and im.mode not in ('RGBA', 'LA'): im = im.convert('RGB')
            im.save(dst, quality=85) if rel.lower().endswith('.jpg') else im.save(dst, optimize=True)
        else:
            with open(dst, 'wb') as fh: fh.write(data)
    with open(os.path.join(out, mid + '.gltf'), 'w') as fh: json.dump(gl, fh)
    print('modell', mid, flush=True)


if __name__ == '__main__':
    os.makedirs(PBR, exist_ok=True); os.makedirs(PH, exist_ok=True)
    mind = not ('--modellek' in sys.argv or '--anyagok' in sys.argv)
    with tempfile.TemporaryDirectory() as tmp:
        if mind or '--anyagok' in sys.argv:
            for aid, (m, fem) in ANYAGOK.items():
                if not os.path.exists(os.path.join(PBR, aid + '_arm.webp')): anyag(aid, m, fem, tmp)
            if not os.path.exists(os.path.join(PBR, LEVEL + '_c.png')): anyag(LEVEL, 1024, 0, tmp)
        if mind or '--modellek' in sys.argv:
            for mid in MODELLEK:
                if not os.path.exists(os.path.join(PH, mid, mid + '.gltf')):
                    try: modell(mid, tmp)
                    except Exception as e: print('HIBA', mid, e, flush=True)
