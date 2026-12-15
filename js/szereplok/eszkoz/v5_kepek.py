"""Kisüsti v5 · G (Szereplők): képek és mérés a szereplo-proba.html-ből, fej nélküli Chromiumban (channel NÉLKÜL).

Futtatás (a kisusti mappából):
  ~/.venvs/playwright/bin/python game/js/szereplok/eszkoz/v5_kepek.py               # minden kép (KEPEK)
  ~/.venvs/playwright/bin/python game/js/szereplok/eszkoz/v5_kepek.py --csak a,b     # csak ezek
  ~/.venvs/playwright/bin/python game/js/szereplok/eszkoz/v5_kepek.py --url 'nezet=v5tipus&tipus=rendor' proba
  ~/.venvs/playwright/bin/python game/js/szereplok/eszkoz/v5_kepek.py --meres [--gpu]  # 20 fős falu, fps
Kimenet: captures/v5/szereplok/. Kilépési kód 1, ha bármelyik lapon JS-hiba volt (pageerror, console.error, __hiba).
A lapot egy saját, csak a próba idejére élő statikus kiszolgáló adja (127.0.0.1:8898), nem dev-szerver.
"""
import sys, os, json, time, threading, functools, http.server
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', '..'))
OUT = os.path.join(ROOT, 'captures', 'v5', 'szereplok')
os.makedirs(OUT, exist_ok=True)


def opt(nev, n=1):
    for i, a in enumerate(sys.argv):
        if a == nev:
            return sys.argv[i + 1:i + 1 + n] if n > 1 else (sys.argv[i + 1] if i + 1 < len(sys.argv) else None)
    return None


GPU = '--gpu' in sys.argv
PORT = int(opt('--port') or 8898)


class _H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(_H, directory=os.path.join(ROOT, 'game')))
threading.Thread(target=srv.serve_forever, daemon=True).start()

KEPEK = [(f'tipus_{t}', f'nezet=v5tipus&tipus={t}') for t in
         ['bacsi_macko', 'neni_otthonka', 'munkas', 'kocsmaros', 'fiatal', 'polgarmester',
          'rendor', 'penzugyor', 'erdesz', 'hataror', 'ellenor']] + [
    ('arc_kozeli', 'nezet=v5arc'),
    ('hatosag_sor', 'nezet=v5hatosag'),
    ('falusiak_sor', 'nezet=v5falusiak'),
    ('alkoto_5_borszin', 'nezet=v5alkoto'),
    ('csoport_tor', 'nezet=v5tor'),
    ('csoport_tor_kozel', 'nezet=v5tor&kozel=1'),
    ('csoport_kocsma', 'nezet=v5kocsma'),
    ('csoport_kocsma_kozel', 'nezet=v5kocsma&kozel=1'),
    ('anim_sor', 'nezet=v5anim'),
    ('falu_20', 'nezet=v5falu&n=20'),
]

errs = []


def bongeszo(p):
    a = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] if GPU else \
        ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
    return p.chromium.launch(headless=True, args=a)


def kep(b, nev, query, w=1600, h=900):
    pg = b.new_page(viewport={'width': w, 'height': h})
    pg.on('pageerror', lambda e: errs.append(f'[{nev}] pageerror: {e}'))
    pg.on('console', lambda m: m.type == 'error' and errs.append(f'[{nev}] console: {m.text}'))
    t0 = time.time()
    pg.goto(f'http://127.0.0.1:{PORT}/szereplo-proba.html?teszt=1&{query}', timeout=300000)
    pg.wait_for_function('window.__kesz || window.__hiba', timeout=300000)
    info = pg.evaluate('window.__info || null')
    hiba = pg.evaluate('window.__hiba || null')
    if hiba: errs.append(f'[{nev}] __hiba: {hiba}')
    pg.screenshot(path=os.path.join(OUT, nev + '.png'))
    pg.close()
    print(f'{nev}.png  {time.time() - t0:.1f} s  {json.dumps(info, ensure_ascii=False) if info else ""}', flush=True)
    return info


def main():
    with sync_playwright() as p:
        b = bongeszo(p)
        if opt('--url'):
            q, nev = opt('--url', 2)
            kep(b, nev, q)
        elif '--meres' in sys.argv:
            n = opt('--n') or '20'
            info = kep(b, f'meres_falu_{n}' + ('_gpu' if GPU else '_swiftshader'), f'nezet=v5falu&n={n}&meres=1')
            with open(os.path.join(OUT, f'meres_falu_{n}' + ('_gpu' if GPU else '_swiftshader') + '.json'), 'w') as f:
                json.dump(info, f, ensure_ascii=False, indent=1)
        else:
            csak = set((opt('--csak') or '').split(',')) - {''}
            for nev, q in KEPEK:
                if not csak or nev in csak:
                    kep(b, nev, q)
        b.close()
    srv.shutdown()
    for e in errs: print('HIBA', e)
    print('JS-hiba:', len(errs))
    sys.exit(1 if errs else 0)


if __name__ == '__main__':
    main()
