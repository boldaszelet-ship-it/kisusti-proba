"""Kisüsti erőszak-hangok mérése: a játék EroszakHangok-osztályát OfflineAudioContext-ben rendereli (proba.html), és méri.

  python3 projects/kisusti/tools/gepkapu.py -- ~/.venvs/playwright/bin/python \
      projects/kisusti/game/audio/eroszak/_keszito/meres.py [--regi <mappa>] [--ki <nev>]

--regi <mappa>: a régi kód és hangok (hangok.js + *.ogg egy mappában) — az „előtte” mérés ugyanazzal a mérővel.
Kimenet: captures/v9/eroszak/hangmeres_<ki>.json; a mintasor hangminta_eroszak_<ki>.wav és .png (spektrogram).
Mérés eseményenként 8 példányon: max 100 ms RMS (a ház keverési mértéke, hang.js CAT), valódi csúcs (4× túlmintavétel),
csúcs-tényező, spektrum-súlypont, sávarányok (<150 Hz, 150–2000, >2 kHz), lecsengés (-40 dB-ig), és a példányok
hasonlósága (a normált keresztkorreláció maximuma két egymás utáni példány közt: 1,0 = ugyanaz a hang).
Kapuk (kilépési kód 1, ha bukik): valódi csúcs ≤ -1 dBTP mindenütt; a mintasor és a tömeg-próba sem klippel;
egy eseményen belül a példányok szintszórása ≤ 3 dB; ütésnél a hasonlóság < 0,9 (nincs gépfegyver-hatás).
"""
import sys, os, json, base64, threading, functools, http.server, subprocess, time, wave
import numpy as np
from playwright.sync_api import sync_playwright

ITT = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(ITT, '..', '..', '..', '..'))          # projects/kisusti
CAP = os.path.join(ROOT, 'captures', 'v9', 'eroszak')
a = sys.argv[1:]
REGI = os.path.abspath(a[a.index('--regi') + 1]) if '--regi' in a else None
KI = a[a.index('--ki') + 1] if '--ki' in a else ('regi' if REGI else 'uj')
SR = 48000
T0 = time.time(); naplo = []
def fazis(s): naplo.append(f'{time.time() - T0:6.1f}s {s}'); print(naplo[-1], flush=True)


class Hd(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        if REGI and path.startswith('/_regi/'):
            return os.path.join(REGI, path[len('/_regi/'):].split('?')[0])
        return super().translate_path(path)
    def log_message(self, *x): pass


def kiszolgal():
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Hd, directory=ROOT))
    threading.Thread(target=srv.serve_forever, daemon=True).start(); return srv.server_address[1]


def db(x): return 20 * np.log10(max(float(x), 1e-12))
def tp(x):
    n = len(x); Y = np.fft.rfft(x); up = np.fft.irfft(np.concatenate([Y, np.zeros(3 * len(Y))]), 4 * n) * 4
    return float(np.max(np.abs(up))) if n else 0.0
def rmsmax(x, w=0.1):
    w = int(w * SR); h = int(0.005 * SR)
    if len(x) <= w: return float(np.sqrt(np.mean(x ** 2))) if len(x) else 0.0
    c = np.cumsum(np.concatenate([[0], x ** 2])); i = np.arange(0, len(x) - w, h)
    return float(np.sqrt(np.max((c[i + w] - c[i]) / w)))
def mer(x):
    """x: mono (L+R)/2. Egy eseményre."""
    pk = np.max(np.abs(x)) if len(x) else 0
    hop = int(0.005 * SR); env = np.array([np.max(np.abs(x[i:i + hop])) for i in range(0, len(x), hop)])
    akt = np.where(env > pk * 10 ** (-40 / 20))[0]
    seg = x[akt[0] * hop:(akt[-1] + 1) * hop] if len(akt) else x
    sp = np.abs(np.fft.rfft(seg * np.hanning(len(seg)))) ** 2; fr = np.fft.rfftfreq(len(seg), 1 / SR); tot = sp.sum() + 1e-20
    r = rmsmax(x)
    return dict(rms100=round(db(r), 2), tp=round(db(tp(x)), 2), crest=round(db(pk) - db(np.sqrt(np.mean(seg ** 2))), 1),
                suly=round(float((fr * sp).sum() / tot)), mely=round(float(sp[fr < 150].sum() / tot) * 100, 1),
                kozep=round(float(sp[(fr >= 150) & (fr < 2000)].sum() / tot) * 100, 1), magas=round(float(sp[fr >= 2000].sum() / tot) * 100, 1),
                t40=round((akt[-1] - akt[0]) * hop / SR, 3) if len(akt) else 0)
def hasonlo(a, b):
    n = max(len(a), len(b)); A = np.fft.rfft(a, 2 * n); B = np.fft.rfft(b, 2 * n)
    cc = np.fft.irfft(A * np.conj(B)); return float(np.max(np.abs(cc)) / (np.sqrt((a ** 2).sum() * (b ** 2).sum()) + 1e-20))
def wav(p, L, R):
    x = np.clip(np.stack([L, R], 1), -1, 1); w = wave.open(p, 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((x * 32767).astype('<i2').tobytes()); w.close()
def lufs(p):
    e = subprocess.run(['ffmpeg', '-nostats', '-i', p, '-af', 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-'], capture_output=True, text=True).stderr
    import re
    I = re.findall(r'I:\s+(-?[\d.]+) LUFS', e); P = re.findall(r'Peak:\s+(-?[\d.]+|-inf) dBFS', e)
    return (float(I[-1]) if I else None), (float(P[-1]) if P else None)


ELOL = [0, 1.5, -1.5]                                 # 1,5 m előtted, mellmagasságban
ESEMENYEK = {                                         # név → (id, pos, o)
    'suhog (lendítés)': ('suhog', None, {}),
    'utes (ököl, 1,5 m)': ('utes', ELOL, {}),
    'utes (a játékost éri)': ('utes', None, {}),
    'nehez (pálinkásüveg)': ('nehez', ELOL, {'eszkoz': 'uveg'}),
    'nehez (franciakulcs)': ('nehez', ELOL, {'eszkoz': 'kulcs'}),
    'nehez (fejsze)': ('nehez', ELOL, {'eszkoz': 'fejsze'}),
    'nehez (ásó)': ('nehez', ELOL, {'eszkoz': 'aso'}),
    'nehez (vasvilla)': ('nehez', ELOL, {'eszkoz': 'vasvilla'}),
    'nehez (demizson)': ('nehez', ELOL, {'eszkoz': 'demizson'}),
    'loves (sörét a testbe, 3 m)': ('loves', [0, 1.0, -3], {'halal': False}),
    'loves + halál (3 m)': ('loves', [0, 1.0, -3], {'halal': True}),
    'csip (holttest)': ('csip', [0, 0.3, -3], {}),
    'zuhan (nehéz test)': ('zuhan', [0, 0.2, -3], {'nehez': True}),
    'zuhan (ledöntve)': ('zuhan', [0, 0.2, -3], {}),
}
N = 8; KOZ = 2.4      # 8 példány, 2,4 mp-enként (a lehelet a halál után ~1,3 mp-ig szól)
TAVOK = [('1,5 m elöl', [0, 1.5, -1.5]), ('5 m elöl', [0, 1.5, -5]), ('5 m jobbra', [5, 1.5, 0]), ('5 m mögötted', [0, 1.5, 5]),
         ('15 m elöl', [0, 1.5, -15]), ('40 m elöl', [0, 1.5, -40]), ('80 m elöl', [0, 1.5, -80])]
# a régi mintasor sorrendje (korrelációval azonosítva a régi wav-ból): ököl ×3, majd sörét-találat a testbe + a test zuhanása
MINTASOR = [{'t': 0.05, 'id': 'utes', 'pos': ELOL}, {'t': 1.0, 'id': 'utes', 'pos': ELOL}, {'t': 2.0, 'id': 'utes', 'pos': ELOL},
            {'t': 3.2, 'id': 'loves', 'pos': [0, 1.0, -2.5], 'o': {'halal': True}},
            {'t': 3.2, 'id': 'zuhan', 'pos': [0, 0.2, -2.5], 'o': {'nehez': True, 'kesl': 0.7}}]


def main():
    port = kiszolgal(); ered = {'ki': KI, 'esemenyek': {}, 'tav': {}, 'naplo': naplo}; hibak = []
    url = f'http://127.0.0.1:{port}/game/audio/eroszak/_keszito/proba.html' + ('?regi=/_regi/hangok.js' if REGI else '')
    with sync_playwright() as p:
        b = p.chromium.launch(headless=True, args=['--autoplay-policy=no-user-gesture-required'])
        pg = b.new_page(); jserr = []
        pg.on('pageerror', lambda e: jserr.append(str(e))); pg.on('console', lambda m: m.type == 'error' and jserr.append(m.text))
        pg.goto(url); pg.wait_for_function('window.kesz === true', timeout=60000); fazis('proba.html kész')

        def render(ev, hossz, seed=1, hat=True):
            r = pg.evaluate('([e, h, s, l]) => window.render(e, h, s, l)', [ev, hossz, seed, hat])
            L = np.frombuffer(base64.b64decode(r['L']), dtype=np.float32).astype(float)
            R = np.frombuffer(base64.b64decode(r['R']), dtype=np.float32).astype(float)
            return L, R, r

        # 1. mintasor (a régi sorrendjében), a játék határolójával
        L, R, r = render(MINTASOR, 6.0, seed=7); ered['betoltve'] = r['betoltve']
        wp = os.path.join(CAP, f'hangminta_eroszak_{KI}.wav'); wav(wp, L, R)
        I, P = lufs(wp); m = mer((L + R) / 2); m.update(lufs=I, tp_ebur=P, klipp=int(np.sum(np.abs(np.concatenate([L, R])) >= 0.999)))
        szak = []
        for t0, t1 in [(0.0, 0.95), (0.95, 1.95), (1.95, 3.15), (3.15, 6.0)]:
            s = slice(int(t0 * SR), int(t1 * SR)); szak.append(mer(((L + R) / 2)[s]))
        ered['minta'] = m; ered['minta_szakaszok'] = szak; fazis(f'mintasor: {m}')
        if m['tp'] > -1.0: hibak.append(f'mintasor valódi csúcs {m["tp"]} dBTP > -1')

        # 2. eseményenként 8 példány, határoló NÉLKÜL (a nyers szint számít)
        for nev, (id_, pos, o) in ESEMENYEK.items():
            ev = [{'t': 0.05 + k * KOZ, 'id': id_, 'pos': pos, 'o': o} for k in range(N)]
            L, R, r = render(ev, 0.05 + N * KOZ, seed=11, hat=False); x = (L + R) / 2
            pl = [x[int((0.05 + k * KOZ - 0.01) * SR):int((0.05 + (k + 1) * KOZ - 0.02) * SR)] for k in range(N)]
            ms = [mer(q) for q in pl]; sz = [q['rms100'] for q in ms]
            has = [hasonlo(pl[k], pl[k + 1]) for k in range(N - 1)]
            e = {k: round(float(np.median([q[k] for q in ms])), 2) for k in ms[0]}
            e.update(rms_min=min(sz), rms_max=max(sz), tp_max=max(q['tp'] for q in ms), hasonlo=round(float(np.mean(has)), 3), retegek=r['naplo'][-8:])
            ered['esemenyek'][nev] = e; fazis(f'{nev}: {e["rms100"]} dB ({e["rms_min"]}…{e["rms_max"]}), TP {e["tp_max"]}, súlypont {e["suly"]} Hz, hasonló {e["hasonlo"]}')
            if e['tp_max'] > -1.0: hibak.append(f'{nev}: valódi csúcs {e["tp_max"]} dBTP')
            if e['rms_max'] - e['rms_min'] > 3.0 and not REGI: hibak.append(f'{nev}: példány-szórás {e["rms_max"] - e["rms_min"]:.1f} dB > 3')
            if id_ in ('utes', 'nehez') and e['hasonlo'] >= 0.9 and not REGI: hibak.append(f'{nev}: a példányok túl hasonlók ({e["hasonlo"]})')

        # 3. térhatás: ugyanaz az ütés különböző helyeken (azonos véletlen-maggal)
        for nev, pos in TAVOK:
            L, R, r = render([{'t': 0.05, 'id': 'utes', 'pos': pos}], 1.0, seed=5, hat=False)
            x = (L + R) / 2; mm = mer(x) if np.max(np.abs(x)) > 1e-6 else {'rms100': None, 'suly': None}
            ered['tav'][nev] = {'rms100': mm['rms100'], 'suly': mm['suly'], 'bal_jobb_db': round(db(rmsmax(R)) - db(rmsmax(L)), 1) if mm['rms100'] else None}
            fazis(f'tér {nev}: {ered["tav"][nev]}')

        # 4. tömeg: 40 ütés 2 mp alatt 3–30 m-en + a játékost érő ütés középen, a határolóval
        rng = np.random.default_rng(3); ev = []
        for k in range(40):
            d = rng.uniform(3, 30); a_ = rng.uniform(0, 2 * np.pi)
            ev.append({'t': round(0.05 + rng.uniform(0, 2), 3), 'id': 'utes' if k % 3 else 'nehez', 'pos': [float(np.cos(a_) * d), 1.4, float(np.sin(a_) * d)], 'o': {'eszkoz': 'kulcs'}})
        ev.append({'t': 1.0, 'id': 'utes', 'pos': None})
        L, R, r = render(ev, 3.0, seed=9); x = (L + R) / 2
        ered['tomeg'] = {'tp': round(db(tp(x)), 2), 'klipp': int(np.sum(np.abs(np.concatenate([L, R])) >= 0.999)), 'stat': r['stat'],
                         'jatekos_ablak_rms': round(db(rmsmax(x[int(1.0 * SR):int(1.15 * SR)])), 2), 'atlag_rms': round(db(np.sqrt(np.mean(x ** 2))), 2)}
        fazis(f'tömeg: {ered["tomeg"]}')
        if ered['tomeg']['klipp']: hibak.append(f'tömeg: {ered["tomeg"]["klipp"]} klippelt minta')
        b.close()
    ered['jserr'] = jserr; ered['hibak'] = hibak
    if jserr: hibak.append(f'JS-hiba: {jserr[:3]}')
    json.dump(ered, open(os.path.join(CAP, f'hangmeres_{KI}.json'), 'w'), ensure_ascii=False, indent=1)
    fazis(f'KÉSZ — hibák: {len(hibak)}'); [print('  HIBA', h) for h in hibak]
    sys.exit(1 if hibak else 0)


if __name__ == '__main__':
    main()
