"""Kisüsti erőszak-hangok: réteg-fájlok építése CC0-forrásokból és szintézisből (M4b, 2026-12-13).

  python3 -I keszit.py <forras-cache> [--ki <game/audio/eroszak>]

A <forras-cache> a Freesound-előnézetek mappája (<id>.ogg + forras.json), letöltés:
  python3 -I projects/kisusti/tools/hang_freesound.py letolt <cache> <id …>   (az id-k a RECEPT-ben)

Minden réteg: vágás → felüláteresztő (csak a „puff” réteg viszi a 150 Hz alattit, hogy a rétegek ne sározzák egymást)
→ csend-vágás az elején (≤ 1 ms a tranziens előtt) → lecsengés-zárás (koszinusz) → szintre hozás: a legerősebb 100 ms-os
ablak RMS-e = CEL_DB (rétegenként) → lágy csúcs-határoló -1,5 dBFS-re (a forrás-klippet nem erősítjük tovább)
→ 48 kHz mono Ogg Opus 96 kbit/s (a ház szabványa, mint az amb/ és a beszed/).
Kimenet: <ki>/<nev>.ogg és <ki>/forras.json (rétegenként: forrás id, URL, szerző, cím, licenc, vágás; vagy „szintézis”).
"""
import sys, os, json, subprocess
import numpy as np

SR = 48000
a = sys.argv[1:]
CACHE = os.path.abspath(a[0])
KI = os.path.abspath(a[a.index('--ki') + 1]) if '--ki' in a else os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))

# réteg → (forrás id | 'szint:<variáns>', kezdet mp, vég mp, felüláteresztő Hz, lecsengés-zárás ms, cél dB [max 100 ms RMS])
RECEPT = {
    # mély test-puffanás (40–150 Hz): szintézis — tiszta, a forrás-klipp nem öröklődik
    'puff1': ('szint:110,48,0.045', 0, 0.22, 0, 60, -12),
    'puff2': ('szint:92,42,0.055', 0, 0.25, 0, 60, -12),
    'puff3': ('szint:128,56,0.040', 0, 0.20, 0, 50, -12),
    'puff4': ('276600', 0.195, 0.52, 25, 80, -12),          # felvett, mély testütés
    'puffn': ('szint:80,36,0.075', 0, 0.32, 0, 90, -12),    # nehéz: zuhanás, eszköz
    # bőr-csattanás (ököl tranziens, 1–4 kHz)
    'csatt1': ('244513', 0.0, 0.32, 160, 60, -14, {'ablak': 0.03}),
    'csatt2': ('464492', 0.275, 0.52, 160, 60, -14, {'ablak': 0.03}),
    'csatt3': ('411693', 0.0, 0.30, 160, 60, -14, {'ablak': 0.03}),
    'csatt4': ('399183', 0.055, 0.30, 160, 60, -14, {'ablak': 0.03}),
    # nedves hús (a 423301 becsapódásai előtt 180 ms „szívás” van: a vágás a tranziens előtt 15 ms-mal kezd)
    'hus1': ('423301', 1.190, 1.36, 120, 70, -16, {'lp': 5200}),
    'hus2': ('423301', 1.895, 2.08, 120, 80, -16, {'lp': 5200}),
    'hus3': ('423301', 1.570, 1.72, 120, 60, -16, {'lp': 5200}),
    'hus4': ('779805', 0.0, 0.42, 120, 100, -16),
    'hus5': ('877026', 0.0, 0.36, 120, 90, -16),
    # csont-reccsenés
    'reccs1': ('652660', 0.12, 0.30, 250, 50, -15, {'ablak': 0.03}),
    'reccs2': ('652660', 0.415, 0.62, 250, 60, -15, {'ablak': 0.03}),
    'reccs3': ('388020', 0.195, 0.36, 250, 60, -15, {'ablak': 0.03}),
    'reccs4': ('862075', 0.55, 0.72, 250, 60, -15, {'ablak': 0.03}),
    # anyag: fém (franciakulcs, ásó), üveg (pálinkásüveg, demizson), fa (nyél, vasvilla), penge (fejsze, kés)
    'fem1': ('543692', 0.005, 0.26, 200, 60, -15, {'ablak': 0.03}),
    'fem2': ('583271', 0.105, 0.33, 200, 60, -15, {'ablak': 0.03}),
    'fem3': ('73200', 0.0, 0.60, 120, 250, -15, {'ablak': 0.03}),            # ásó: a csengő „bong”, rövidre zárva
    'uveg1': ('331646', 0.025, 0.55, 150, 150, -17),        # vastag üveg tompa koppanása
    'uveg2': ('478607', 0.0, 0.30, 400, 120, -20),          # vékony csendülés (a koppanás fölé)
    'fa1': ('330997', 0.0, 0.30, 90, 60, -15, {'ablak': 0.03}),
    'fa2': ('319226', 0.0, 0.25, 150, 50, -15, {'ablak': 0.03}),
    'penge1': ('472502', 0.0, 0.20, 150, 60, -14, {'ablak': 0.03}),
    'penge2': ('472502', 0.715, 0.86, 150, 50, -14, {'ablak': 0.03}),
    'penge3': ('472502', 1.835, 2.05, 150, 60, -14, {'ablak': 0.03}),
    # vér-fröccs
    'froccs1': ('825524', 0.0, 0.42, 300, 80, -20),
    'froccs2': ('877027', 0.0, 0.45, 300, 90, -20),
    'froccs3': ('568594', 0.0, 0.40, 300, 80, -20),
    # test zuhanása
    'zuhan1': ('504626', 0.05, 1.30, 30, 200, -15),
    'zuhan2': ('395331', 0.0, 0.80, 30, 150, -15),
    'zuhan3': ('417994', 0.30, 1.25, 30, 200, -15),
    'zuhan4': ('346695', 0.60, 0.95, 30, 120, -15),
    # lendítés
    'suhog1': ('422513', 0.02, 0.30, 120, 60, -18),
    'suhog2': ('514162', 0.17, 0.42, 120, 60, -18),
    # utolsó kilégzés (zöngétlen: nem nemhez kötött)
    'lehelet': ('843573', 1.52, 2.90, 200, 400, -24),
}


def dekod(f):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def biquad(x, typ, f0, q=0.707):
    w = 2 * np.pi * f0 / SR; al = np.sin(w) / (2 * q); c = np.cos(w)
    if typ == 'hp': b = [(1 + c) / 2, -(1 + c), (1 + c) / 2]
    else: b = [(1 - c) / 2, 1 - c, (1 - c) / 2]
    A = [1 + al, -2 * c, 1 - al]; b = [v / A[0] for v in b]; a1, a2 = A[1] / A[0], A[2] / A[0]
    y = np.zeros_like(x); x1 = x2 = y1 = y2 = 0.0
    for i, v in enumerate(x):
        o = b[0] * v + b[1] * x1 + b[2] * x2 - a1 * y1 - a2 * y2
        x2, x1, y2, y1 = x1, v, y1, o; y[i] = o
    return y


def szint(spec, hossz):
    """Test-puffanás: lefelé hajló szinusz (f0 → f1), rövid alul áteresztett zaj-ütés a tranziensnek, enyhe telítés."""
    f0, f1, dec = (float(v) for v in spec.split(','))
    rng = np.random.default_rng(int(f0 * 1000 + f1))
    t = np.arange(int(hossz * SR)) / SR
    f = f1 + (f0 * 1.6 - f1) * np.exp(-t / 0.03)
    test = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / dec) * (1 - np.exp(-t / 0.0015))
    # „kopp”: a mellkas 2,3-szoros felhangja gyorsan cseng le — ettől hallatszik a puffanás laptop-hangszórón is
    kopp = np.sin(2 * np.pi * np.cumsum(f * 2.3) / SR) * np.exp(-t / 0.025) * 0.8
    zaj = biquad(rng.standard_normal(len(t)), 'lp', 520) * np.exp(-t / 0.02) * 0.9
    klikk = biquad(rng.standard_normal(len(t)), 'lp', 2400) * np.exp(-t / 0.003) * 0.35
    return np.tanh(2.4 * (test + kopp + zaj + klikk)) / np.tanh(2.4)


def rms100(x, ablak=0.1):
    """A legerősebb `ablak` hosszú ablak RMS-e. Tranziens rétegnél (reccs, penge, csatt, fém) 30 ms: a 100 ms-os ablak
    a 50 ms-os reccsenést 6–10 dB-lel alulméri, és a készlet változatai között szintugrást okoz."""
    w = int(ablak * SR); h = int(0.002 * SR)
    return max(np.sqrt(np.mean(x[i:i + w] ** 2)) for i in range(0, max(1, len(x) - w), h)) if len(x) > w else np.sqrt(np.mean(x ** 2))


def hatarol(x, thr):
    """Lágy csúcs-határoló: 1 ms előretekintés, 40 ms elengedés; csak ahol a csúcs a küszöb fölé ér."""
    la = int(0.001 * SR); env = np.abs(x)
    pk = np.array([env[max(0, i - la):i + la + 1].max() for i in range(len(x))])
    g = np.minimum(1.0, thr / np.maximum(pk, 1e-9)); out = np.empty_like(g); r = np.exp(-1 / (0.04 * SR)); cur = 1.0
    for i, v in enumerate(g):
        cur = v if v < cur else v + (cur - v) * r
        out[i] = cur
    return x * out


def epit(nev, rec, meta):
    src, t0, t1, hp, fo, cel = rec[:6]; opt = rec[6] if len(rec) > 6 else {}
    if src.startswith('szint:'):
        x = szint(src[6:], t1)
    else:
        x = dekod(os.path.join(CACHE, src + '.ogg'))[int(t0 * SR):int(t1 * SR)]
    x = x - np.mean(x)
    if hp: x = biquad(biquad(x, 'hp', hp), 'hp', hp)      # 24 dB/okt: a mély csak a puff-rétegé
    if opt.get('lp'): x = biquad(biquad(x, 'lp', opt['lp']), 'lp', opt['lp'])
    # elejéről a csend le (a tranziens előtt 1 ms marad)
    th = np.abs(x).max() * 10 ** (-40 / 20); on = np.argmax(np.abs(x) > th); x = x[max(0, on - int(0.001 * SR)):]
    n = len(x); fi = int(0.0008 * SR); x[:fi] *= np.linspace(0, 1, fi)
    fz = min(int(fo / 1000 * SR), n // 2); x[n - fz:] *= 0.5 * (1 + np.cos(np.linspace(0, np.pi, fz)))
    x = x * 10 ** (cel / 20) / rms100(x, opt.get('ablak', 0.1))
    x = hatarol(x, 10 ** (-1.5 / 20))
    p = os.path.join(KI, nev + '.ogg')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libopus', '-b:a', '96k',
                    '-vbr', 'on', '-application', 'audio', p], input=x.astype(np.float32).tobytes(), check=True)
    if src.startswith('szint:'):
        return {'reteg': nev, 'forras': 'szintézis (keszit.py, ' + src[6:] + ')', 'licenc': 'saját (Topshelf), CC0-ként kezelhető'}
    m = meta[src]
    return {'reteg': nev, 'id': src, 'url': m['url'], 'szerzo': m['szerzo'], 'cim': m['cim'], 'licenc': m['licenc'], 'vagas': [t0, t1]}


if __name__ == '__main__':
    meta = json.load(open(os.path.join(CACHE, 'forras.json')))
    for k, v in meta.items():
        if 'publicdomain/zero' not in (v.get('licenc') or '') and any(r[0] == k for r in RECEPT.values()):
            sys.exit(f'NEM CC0: {k} {v.get("licenc")}')
    out = {}
    for nev, rec in RECEPT.items():
        out[nev] = epit(nev, rec, meta); print('ok', nev)
    json.dump(out, open(os.path.join(KI, 'forras.json'), 'w'), ensure_ascii=False, indent=1)
