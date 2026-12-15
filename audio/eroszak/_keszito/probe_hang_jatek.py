#!/usr/bin/env python3
"""Kisüsti — erőszak-hangok bekötése a VALÓDI játékban (M4b). A probe_eroszak a hang-hívásokat nem nézi (fej nélkül a
hangkörnyezet csak akkor fut, ha feloldják); ez feloldja, és a valódi lánc hangját ellenőrzi.

  python3 projects/kisusti/tools/gepkapu.py -- ~/.venvs/playwright/bin/python \
      projects/kisusti/game/audio/eroszak/_keszito/probe_hang_jatek.py [--gpu]

--gpu: Metal-renderelés (mint a probe_eroszak --gpu); terhelt gépen a swiftshaderes betöltés 300 mp fölé nyúlik.

Ellenőrzi: mind a 38 réteg (a game/audio/eroszak/*.ogg; a próba a hiányzókat név szerint írja ki) dekódolódik (Ogg Opus, Chromium); a hangkörnyezet fut; a valódi bal-klikk ütés (fegyver →
erőszak) lendítést és rétegzett becsapódást szól; a nehéz ütésnél a futó ütés eszközéből (franciakulcs) fém-réteg szól;
halálnál (stat.halal nő) csont-reccsenés; ugyanabban a pillanatban a második becsapódás nem duplázza a puffanást;
JS-hiba 0. Kimenet: captures/v9/eroszak/hangprobe_jatek.json; kilépési kód 0 = zöld.
"""
import json, sys, time, pathlib, threading, functools, http.server
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[4]
KI = ROOT / 'captures' / 'v9' / 'eroszak'
T0 = time.time(); naplo, ell_, hibak = [], [], []
def fazis(s): naplo.append(f'{time.time() - T0:6.1f}s {s}'); print(naplo[-1], flush=True)
def ell(nev, ok, r=''):
    ell_.append({'nev': nev, 'ok': bool(ok), 'reszlet': str(r)[:400]}); print(('  OK ' if ok else '  HIBA ') + nev + (' — ' + str(r)[:240] if r != '' else ''), flush=True)

class _H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(_H, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_address[1]}/game/?teszt'

with sync_playwright() as p:
    GL = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] if '--gpu' in sys.argv else ['--use-gl=angle', '--use-angle=swiftshader']
    b = p.chromium.launch(headless=True, args=GL + ['--autoplay-policy=no-user-gesture-required'])
    try:
        pg = b.new_page(viewport={'width': 960, 'height': 540}); pg.set_default_timeout(240000)
        pg.on('pageerror', lambda e: hibak.append('pageerror: ' + str(e)))
        figy = []
        pg.on('console', lambda m: hibak.append('console.error: ' + m.text) if m.type == 'error' else (figy.append(m.text) if '[eroszak]' in m.text else None))
        def varj(kif, mp):
            try: pg.wait_for_function(kif, timeout=mp * 1000, polling=250); return True
            except Exception: return False
        js = pg.evaluate
        fazis('betöltés'); pg.goto(URL, wait_until='domcontentloaded', timeout=300000)
        if not varj('window.__kesz === true', 300):
            ell('a játék betölt (__kesz)', False, {'hibak': hibak[:6], 'betoltes': js('() => document.body.innerText.slice(0, 300)')})
            raise SystemExit('a játék nem töltött be')
        js('() => window.__teszt.uj(7)')
        pg.wait_for_function("window.__teszt.J.mod === 'jatek' && !!window.__teszt.E", timeout=120000, polling=250)
        js('async () => { const T = window.__teszt; T.J.T?.kihagy?.(); T.ora(10); await T.hang.unlock(); T.eroszak.hangok.betolt(); }')
        ell('a hangkörnyezet fut', pg.wait_for_function("window.__teszt.hang.ctx && window.__teszt.hang.ctx.state === 'running'", timeout=30000, polling=200) is not None)
        fazis('rétegek dekódolása')
        kesz = varj('Object.keys(window.__teszt.eroszak.hangok.buf).length >= 38', 150)
        r = js('''async () => { const H = window.__teszt.eroszak.hangok, van = new Set(Object.keys(H.buf));
          const minden = ['puff1','puff2','puff3','puff4','puffn','csatt1','csatt2','csatt3','csatt4','hus1','hus2','hus3','hus4','hus5','reccs1','reccs2','reccs3','reccs4',
            'fem1','fem2','fem3','uveg1','uveg2','fa1','fa2','penge1','penge2','penge3','froccs1','froccs2','froccs3','zuhan1','zuhan2','zuhan3','zuhan4','suhog1','suhog2','lehelet'];
          return { db: van.size, hianyzik: minden.filter(n => !van.has(n)), ctx: H.ctx?.state }; }''')
        ell('mind a 38 réteg dekódolódik (Ogg Opus)', kesz and not r['hianyzik'], {**r, 'figyelmeztetes': figy[:6]})
        if not kesz: raise SystemExit('a rétegek nem töltődtek be — a többi ellenőrzés értelmetlen')
        fazis('valódi ütés egy járókelőre')
        js("async () => { const m = await import('/game/js/eroszak/adat.js'); m.EH.visszaut = 0; const T = window.__teszt; T.lep(1.0); T.nez(236, 22, 236, 1.6, 40); T.lep(2.5); }")   # mint a probe_eroszak: a falu közepén, ahol járókelők vannak (160 m-en túl nem láthatók)
        van = varj("window.__teszt.npc.lista.some(n => n.tipus === 'gyalogos' && !n.halott && n.obj.parent && n.obj.visible)", 60)
        ell('van megüthető járókelő', van, js('''() => { const T = window.__teszt, L = T.npc.lista, g = L.filter(n => n.tipus === 'gyalogos');
          const tip = {}; for (const n of L) tip[n.tipus] = (tip[n.tipus] || 0) + 1;
          return { tipusok: tip, gyalogos: g.length, el: g.filter(n => !n.halott).length, szulo: g.filter(n => n.obj.parent).length, lathato: g.filter(n => n.obj.visible).length,
            rejt: g.filter(n => n.rejt).length, nap: T.J.nap ?? T.J.het?.nap, ora: T.J.ora ?? null }; }'''))
        r = js('''async () => {
          const T = window.__teszt, H = T.eroszak.hangok;
          let best = null, bd = 1e9; const c = T.J.camera.position;
          for (const n of T.npc.lista) { if (n.tipus !== 'gyalogos' || n.halott || !n.obj.parent || !n.obj.visible) continue; const F = T.eroszak._F(n.obj); if (!F) continue;
            const d = Math.hypot(n.obj.position.x - c.x, n.obj.position.z - c.z); if (d < bd) { bd = d; best = n; } }
          if (!best) return null;
          best.var = 600; best.pts = []; const o = best.obj;
          for (const k of [0, 0.5, -0.5, 1, -1, 1.57, -1.57, 2.3, -2.3, 3.14]) {
            const a = o.rotation.y + k, x = o.position.x + Math.sin(a) * 1.25, z = o.position.z + Math.cos(a) * 1.25;
            if (T.J.V.vizben(x, z) || T.J.V.utk.inside(x, z, 0.3)) continue; T.nez(x, z, o.position.x, o.position.y + 1.5, o.position.z); break; }
          T.lep(0.3);
          const e0 = H.stat.esemeny, n0 = H.naplo.length;
          T.eroszak.hasznal(); for (let i = 0; i < 6; i++) T.lep(0.05);
          return { e: H.stat.esemeny - e0, uj: H.naplo.slice(n0), talalat: T.eroszak.allapot().stat.talalat };
        }''')
        ell('a valódi bal-klikk ütés: lendítés + rétegzett becsapódás szól', r and r['e'] >= 2 and any(x.startswith('suhog') for x in r['uj']) and any(x.startswith('csatt') for x in r['uj'])
            and any(x.startswith('puff') for x in r['uj']), r)
        r = js('''() => {
          const T = window.__teszt, E = T.eroszak, H = E.hangok, mentU = E.utes, n0 = H.naplo.length;
          const p = T.J.camera.position.clone(); p.z -= 1.5;
          E.utes = { eszkoz: 'kulcs', t: 0, becsap: 0.15, vege: 0.55, kez: 'R', kesz: false, kov: false };
          H.play('nehez', p); const uj = H.naplo.slice(n0); E.utes = mentU; return uj;
        }''')
        ell('nehéz ütés: a futó ütés eszközéből (franciakulcs) fém-réteg szól', any(x.startswith('fem') for x in r) and any(x.startswith('puffn') for x in r), r)
        pg.wait_for_timeout(120)
        r = js('''() => {
          const T = window.__teszt, E = T.eroszak, H = E.hangok, n0 = H.naplo.length, h0 = H.stat.halal;
          const p = T.J.camera.position.clone(); p.z -= 2;
          E.stat.halal++; H.play('loves', p); H.play('utes', p);   // a halál és a találat ugyanabban a képkockában
          const uj = H.naplo.slice(n0); E.stat.halal--; H._halalLatott = E.stat.halal; return { uj, halal: H.stat.halal - h0 };
        }''')
        ell('halál: csont-reccsenés (stat.halal nőtt → visszaigazolás)', r['halal'] == 1 and any(x.startswith('reccs') for x in r['uj']), r)
        ell('a halál-képkocka második becsapódása nem duplázza a puffanást (1 puff-réteg)', sum(1 for x in r['uj'] if x.startswith('puff')) == 1, r['uj'])
        ell('JS-hiba 0', not hibak, hibak[:5])
    except SystemExit as e:
        fazis(f'megszakítva: {e}')
    finally:
        b.close()
ok = all(e['ok'] for e in ell_)
json.dump({'ok': ok, 'ido_mp': round(time.time() - T0, 1), 'ellenorzes': ell_, 'naplo': naplo, 'hibak': hibak[:20]},
          open(KI / 'hangprobe_jatek.json', 'w'), ensure_ascii=False, indent=1)
print(f'{sum(e["ok"] for e in ell_)}/{len(ell_)} zöld'); sys.exit(0 if ok else 1)
