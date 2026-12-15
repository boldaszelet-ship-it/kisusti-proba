"""Kisüsti UI v5 próbája: a ui-proba.html minden v5-felülete egérrel, billentyűvel és (virtuális) kontrollerrel.
Futtatás (a projects/kisusti mappából): ~/.venvs/playwright/bin/python game/js/ui/v5/proba/ui_v5_proba.py [--port 8791] [--ki captures/v5/ui]
Kimenet: képek a --ki mappába + JSON-összesítő (ellenőrzések, JS-hibák). Kilépési kód 0 = minden ellenőrzés zöld.
Várakozás feltételre (wait_for_function), nem fix sleepre — terhelt gépen is ugyanazt méri."""
import argparse, json, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

ap = argparse.ArgumentParser()
ap.add_argument('--port', type=int, default=8791)
ap.add_argument('--ki', default='captures/v5/ui')
ap.add_argument('--hatter', default='1')
a = ap.parse_args()
KI = Path(a.ki); KI.mkdir(parents=True, exist_ok=True)
URL = f'http://127.0.0.1:{a.port}/game/ui-proba.html?forg=kozep&hang=0&pad=1&hatter={a.hatter}'
eredmeny, hibak, konzol = [], [], []

def ell(nev, ok, info=''):
    eredmeny.append({'nev': nev, 'ok': bool(ok), 'info': info})
    print(('OK  ' if ok else 'HIBA') + f' {nev} {info}', flush=True)

with sync_playwright() as p:
    b = p.chromium.launch(headless=True)
    pg = b.new_page(viewport={'width': 1600, 'height': 900}, device_scale_factor=1)
    pg.on('pageerror', lambda e: hibak.append(str(e)))
    pg.on('console', lambda m: konzol.append(m.text) if m.type == 'error' else None)
    pg.goto(URL)
    pg.wait_for_function('window.__kesz === true && document.querySelector(".k5-hud")', timeout=30000)
    pg.evaluate('document.body.classList.add("tiszta"); __proba.seb = 1')
    jsf = lambda s: pg.evaluate(s)
    def varj(s, t=8000):
        try: pg.wait_for_function(s, timeout=t)
        except Exception:
            print('IDŐTÚLLÉPÉS:', s, pg.evaluate("JSON.stringify({kor:__proba.ui.v5.kor.nyitva, lelt:__proba.ui.v5.leltar.nyitva, craft:__proba.ui.v5.craft.nyitva, tartva:__proba.ui.v5.craft.tartva, tart:__proba.ui.v5.craft.tart, ful:__proba.ui.v5.craft.ful, sel:__proba.ui.v5.craft.sel, btn:document.querySelector('.k5-keszit')?.textContent, modal:__proba.ui.modal?.fajta, suly:__proba.ui.v5.taska.suly(), szilva:__proba.ui.v5.taska.hany('szilva'), akt:document.activeElement?.className})"))
            raise
    pg.wait_for_timeout(600)

    # 1) HUD
    jsf("__proba.ui.hud.felirat('Ez is megvan. A szomszéd már megint a kerítésnél áll.', 60000); __proba.ui.prompt('[E] Felveszed a vödröt')")
    jsf("__proba.ui.hud.nyugta({cim:'ÁTADVA', sorok:[['3 × Szilvapálinka 0,5 l','13 500'],['Borravaló','500']], osszeg:'14 000 Ft', lab:'Feri bá’ · kocsma hátsó ajtó'}, 60000)")
    pg.wait_for_timeout(500)
    pg.screenshot(path=str(KI / '01_hud.png'))
    ell('HUD: papír/LCD elemek', jsf("['.k5-keszulek .ku-ora','.k5-hatarozat','.k5-hud-gyors .k5-hgy','.k5-bl .ku-zseb b','.k5-nyugta'].every(s => document.querySelector(s))"))
    ell('HUD: kézben a kasza', jsf("document.querySelector('.k5-kezben-n').textContent") == 'Kasza')
    jsf("__proba.ui.prompt('')")

    # 2) körmenü billentyűvel: Tab nyomva → nyílik, idő lassul
    pg.keyboard.down('Tab')
    varj('__proba.ui.v5.kor.nyitva')
    ell('körmenü: Tab nyomva nyílik', True)
    ell('körmenü: idő lassul', jsf('__proba.idoSz') == 0.25, str(jsf('__proba.idoSz')))
    ell('körmenü: isOpen', jsf("__proba.ui.isOpen('kormenu') && __proba.ui.isOpen()"))
    # egérirány: jobbra lent
    bb = pg.locator('.k5-kor:not(.em-kerek) .k5-kor-kerek').bounding_box()   # az emote-kerék (js/emote/) ugyanezt az osztályt használja
    cx, cy = bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2
    pg.mouse.move(cx + 10, cy + 10)
    pg.mouse.move(cx + bb['width'] * .32, cy + bb['height'] * .02, steps=6)
    pg.wait_for_timeout(300)
    sel = jsf('__proba.ui.v5.kor.sel')
    pg.screenshot(path=str(KI / '02_kormenu_szerszam.png'))
    ell('körmenü: egérirány választ', sel >= 0, f'sel={sel}')
    # görgő: lapoz
    k0 = jsf('__proba.ui.v5.kor.lap')
    pg.mouse.wheel(0, 120); pg.wait_for_timeout(250)
    k1 = jsf('__proba.ui.v5.kor.lap')
    ell('körmenü: görgő lapoz', k1 == (k0 + 1) % jsf('__proba.ui.v5.kor.lapokL.length'), f'{k0}->{k1}')
    pg.mouse.move(cx, cy - bb['height'] * .33, steps=5); pg.wait_for_timeout(300)
    pg.screenshot(path=str(KI / '03_kormenu_ital.png'))
    valasztott = jsf('__proba.ui.v5.kor.lapokL[__proba.ui.v5.kor.lap].ids[__proba.ui.v5.kor.sel]')
    pg.keyboard.up('Tab')
    varj('!__proba.ui.v5.kor.nyitva')
    ell('körmenü: felengedve kézbe (kezbe API)', jsf('__proba.ui.v5.kezben') == valasztott and jsf('__proba.kezbenLog.at(-1)') == valasztott, str(valasztott))
    ell('körmenü: idő vissza 1-re', jsf('__proba.idoSz') == 1)
    # Tab koppintás (2026-11-25): kézben valami → elrak (üres kéz); üres kézzel → az utolsó tárgy vissza
    pg.keyboard.press('Tab'); pg.wait_for_timeout(150)
    ell('Tab koppintás: elrak (üres kéz)', jsf('__proba.ui.v5.kezben') is None, jsf('__proba.ui.v5.kezben'))
    pg.keyboard.press('Tab'); pg.wait_for_timeout(150)
    ell('Tab koppintás újra: az utolsó tárgy vissza', jsf('__proba.ui.v5.kezben') == valasztott, jsf('__proba.ui.v5.kezben'))
    # Q/E és nyilak a körmenüben
    pg.keyboard.down('Tab'); varj('__proba.ui.v5.kor.nyitva')
    pg.keyboard.press('e'); pg.keyboard.press('e'); pg.keyboard.press('ArrowRight')
    pg.wait_for_timeout(250)
    pg.screenshot(path=str(KI / '04_kormenu_alapanyag_nyilak.png'))
    pg.keyboard.press('Escape'); varj('!__proba.ui.v5.kor.nyitva')
    pg.wait_for_timeout(300)
    ell('körmenü: Esc után a lenyomott Tab nem nyitja újra', not jsf('__proba.ui.v5.kor.nyitva'))
    pg.keyboard.up('Tab'); pg.wait_for_timeout(100)
    ell('körmenü: Esc elvet (nem vált)', jsf('__proba.ui.v5.kezben') == valasztott, jsf('__proba.ui.v5.kezben'))

    # 3) körmenü kontrollerrel: LB nyomva, jobb kar, RB lapoz, LB fel
    jsf("__pad.gomb('LB', true)")
    varj('__proba.ui.v5.kor.nyitva')
    jsf("__pad.gomb('RB', true)"); pg.wait_for_timeout(150); jsf("__pad.gomb('RB', false)")
    jsf("__pad.kar(0, -1, true)"); pg.wait_for_timeout(200)
    pg.screenshot(path=str(KI / '05_kormenu_kontroller.png'))
    pv = jsf('__proba.ui.v5.kor.lapokL[__proba.ui.v5.kor.lap].ids[__proba.ui.v5.kor.sel]')
    jsf("__pad.gomb('LB', false); __pad.kar(0, 0, true)")
    varj('!__proba.ui.v5.kor.nyitva')
    ell('kontroller: LB+kar+RB → kézbe (lapozott)', pv is not None and pv != 'kasza' and jsf('__proba.ui.v5.kezben') == pv, str(pv))

    # 4) gyorssáv billentyű 1–6
    pg.keyboard.press('4'); pg.wait_for_timeout(100)
    ell('gyorssáv: 4 → zseblámpa', jsf('__proba.ui.v5.kezben') == 'zseblampa')

    # 5) leltár (I): húzás, halmozás, felezés, súlykorlát
    pg.keyboard.press('i'); varj('__proba.ui.v5.leltar.nyitva')
    pg.wait_for_timeout(350)
    pg.locator('.k5-rek[data-t="0"][data-i="2"]').hover(); pg.wait_for_timeout(150)
    pg.screenshot(path=str(KI / '06_leltar_taska.png'))
    # húzás: a 3. rekesz (pálinka 4 db) → üres rekesz (20)
    src = pg.locator('.k5-rek[data-t="0"][data-i="2"]').bounding_box(); dst = pg.locator('.k5-rek[data-t="0"][data-i="20"]').bounding_box()
    pg.mouse.move(src['x'] + 20, src['y'] + 20); pg.mouse.down(); pg.mouse.move(src['x'] + 60, src['y'] + 40, steps=4)
    pg.mouse.move(dst['x'] + 22, dst['y'] + 22, steps=10)
    pg.screenshot(path=str(KI / '07_leltar_huzas.png'))
    pg.mouse.up(); pg.wait_for_timeout(150)
    ell('leltár: húzás üres rekeszbe', jsf("__proba.ui.v5.taska.rekeszek[20]?.id") == 'szilvapalinka' and not jsf("__proba.ui.v5.taska.rekeszek[2]"))
    # jobb klikk felez: fél halom a kézbe, majd bal klikk üres rekeszre
    pg.locator('.k5-rek[data-t="0"][data-i="20"]').click(button='right'); pg.wait_for_timeout(80)
    pg.locator('.k5-rek[data-t="0"][data-i="21"]').click(); pg.wait_for_timeout(80)
    ell('leltár: jobb klikk felez', jsf("[__proba.ui.v5.taska.rekeszek[20]?.db, __proba.ui.v5.taska.rekeszek[21]?.db].join()") == '2,2')
    # halmozás: vissza rá
    pg.locator('.k5-rek[data-t="0"][data-i="21"]').click(); pg.locator('.k5-rek[data-t="0"][data-i="20"]').click(); pg.wait_for_timeout(80)
    ell('leltár: halmozás', jsf("__proba.ui.v5.taska.rekeszek[20]?.db") == 4 and not jsf("__proba.ui.v5.taska.rekeszek[21]"))
    # billentyű: nyilakkal a 0-ra, 5 gombbal gyorssávra
    jsf("__proba.ui.v5.leltar.f = {t:0, i:0}; __proba.ui.v5.leltar._jelol()")
    pg.keyboard.press('ArrowRight'); pg.keyboard.press('5'); pg.wait_for_timeout(80)
    ell('leltár: billentyű 5 → gyorssávra', jsf("__proba.ui.v5.gyorssav[4]") == jsf("__proba.ui.v5.taska.rekeszek[1]?.id"), str(jsf("__proba.ui.v5.gyorssav")))
    pg.keyboard.press('Escape'); varj('!__proba.ui.v5.leltar.nyitva')

    # 6) rejtekláda: Shift+klikk áttétel, súlykorlát
    jsf('__proba.ui.v5.nyitLada(__proba.lada)'); varj('__proba.ui.v5.leltar.nyitva'); pg.wait_for_timeout(350)
    ri = jsf("__proba.lada.rekeszek.findIndex(r => r?.id === 'ronk')")
    pg.locator(f'.k5-rek[data-t="1"][data-i="{ri}"]').click(modifiers=['Shift']); pg.wait_for_timeout(120)
    hibasor = jsf("document.querySelector('.k5-hibasor').hidden ? '' : document.querySelector('.k5-hibasor').textContent")
    ell('láda: súlykorlát (rönk túl nehéz)', 'nehéz' in hibasor.lower() or jsf("__proba.ui.v5.taska.suly() <= 30"), hibasor)
    pg.screenshot(path=str(KI / '08_lada_sulykorlat.png'))
    ci = jsf("__proba.lada.rekeszek.findIndex(r => r?.id === 'cigaretta')")
    pg.locator(f'.k5-rek[data-t="1"][data-i="{ci}"]').click(modifiers=['Shift']); pg.wait_for_timeout(120)
    ell('láda: Shift+klikk át a táskába', jsf("__proba.ui.v5.taska.hany('cigaretta')") == 7)
    # kontroller a leltárban: RB ívváltás, d-pad, A fog-tesz
    jsf('__proba.ui.v5.leltar.f = {t:0, i:0}; __proba.ui.v5.leltar._jelol()')
    jsf("__pad.gomb('RB', true)"); pg.wait_for_timeout(150); jsf("__pad.gomb('RB', false)"); pg.wait_for_timeout(150)
    ell('kontroller: RB → ládaív', jsf('__proba.ui.v5.leltar.f.t') == 1)
    jsf("__pad.gomb('A', true)"); pg.wait_for_timeout(150); jsf("__pad.gomb('A', false)"); pg.wait_for_timeout(150)
    jsf("__pad.gomb('JOBB', true)"); pg.wait_for_timeout(150); jsf("__pad.gomb('JOBB', false)"); pg.wait_for_timeout(150)
    fog = jsf('!!__proba.ui.v5.leltar.fog')
    pg.screenshot(path=str(KI / '09_lada_kontroller_fog.png'))
    jsf("__pad.gomb('A', true)"); pg.wait_for_timeout(150); jsf("__pad.gomb('A', false)"); pg.wait_for_timeout(150)
    ell('kontroller: A fog, d-pad, A tesz', fog and not jsf('__proba.ui.v5.leltar.fog'))
    pg.locator('.k5-rek[data-t="1"][data-i="3"]').hover(); pg.wait_for_timeout(120)
    pg.screenshot(path=str(KI / '10_lada.png'))
    jsf("__pad.gomb('B', true)"); pg.wait_for_timeout(150); jsf("__pad.gomb('B', false)")
    varj('!__proba.ui.v5.leltar.nyitva')

    # a rönk vissza a ládába (különben a cefre nem fér el a 30 kg-ba — azt külön ellenőrizzük)
    nehez = jsf("__proba.ui.v5.taska.suly()")
    jsf("for (const id of ['ronk','deszka','szog','fejsze','furesz','barack','barackpalinka','cigaretta','szoda','radio']) { const n = __proba.ui.v5.taska.hany(id); if (n) { __proba.ui.v5.taska.kivesz(id, n); __proba.lada.betesz(id, n); } }")
    # 7) crafting: kézben (cefre), üstnél (hiányzik cefre → elkészít után megvan), máshol-jelölés, nyomva tartás
    jsf("__proba.ui.v5.hol({allomas:'kez', lada:null})")
    # előbb: ha a kimenet nem fér el, semmi nem vész el (külön kis tárolón), és a füzet ezt előre kiírja
    r = jsf("""(async () => { const m = await import('./js/ui/v5/leltar.js'); const d = await import('./js/ui/minta-adat.js');
      const u = new m.Tarolo({nev:'U', hely:3, maxSuly:11, targyak:d.TARGYAK}); u.betesz('szilva', 8); u.betesz('eleszto', 1); u.betesz('kasza', 1);
      const r = m.elkeszit(d.RECEPTEK.cefre, [u], 'kez'); return {...r, szilva: u.hany('szilva'), cefre: u.hany('cefre')}; })()""")
    ell('crafting: nem fér el → nem fogyaszt', (not r['ok']) and r['szilva'] == 8 and r['cefre'] == 0, r.get('hiba', ''))
    jsf("__proba.ui.v5.taska.maxSuly = __proba.ui.v5.taska.suly() + 0.5")
    pg.keyboard.press('c'); varj('__proba.ui.v5.craft.nyitva'); pg.wait_for_timeout(300)
    ell('crafting: „nem fér el” előre jelölve', 'Nem fér el' in jsf("document.querySelector('.k5-keszit').textContent"), jsf("document.querySelector('.k5-keszit').textContent"))
    pg.keyboard.press('Escape'); varj('!__proba.ui.v5.craft.nyitva')
    jsf("__proba.ui.v5.taska.maxSuly = 30")
    pg.keyboard.press('c'); varj('__proba.ui.v5.craft.nyitva'); pg.wait_for_timeout(350)
    pg.screenshot(path=str(KI / '11_craft_kezben.png'))
    c0 = jsf("__proba.ui.v5.taska.hany('cefre')")
    pg.keyboard.down(' '); varj("__proba.ui.v5.taska.hany('cefre') > %d" % c0, 10000); pg.keyboard.up(' ')
    ell('crafting: Space nyomva → cefre kész', jsf("__proba.ui.v5.taska.hany('cefre')") == c0 + 1)
    pg.wait_for_timeout(300)
    pg.screenshot(path=str(KI / '12_craft_kesz_nyugta.png'))
    pg.keyboard.press('e'); pg.wait_for_timeout(250)
    ell('crafting: E → következő állomás fül', jsf('__proba.ui.v5.craft.ful') == 'ust')
    pg.screenshot(path=str(KI / '13_craft_ust_mashol.png'))
    ell('crafting: más állomás → „máshol”', jsf("document.querySelector('.k5-pecset') !== null"))
    pg.keyboard.press('Escape'); varj('!__proba.ui.v5.craft.nyitva')
    jsf("__proba.lada.betesz('szilva', 6); __proba.ui.v5.hol({allomas:'konyha', lada: __proba.lada})")
    jsf("__pad.gomb('Y', true)"); pg.wait_for_timeout(150); jsf("__pad.gomb('Y', false)")
    varj('__proba.ui.v5.craft.nyitva'); pg.wait_for_timeout(350)
    pg.screenshot(path=str(KI / '14_craft_konyha_kontroller.png'))
    l0 = jsf("__proba.ui.v5.taska.hany('lekvar')")
    jsf("__pad.gomb('A', true)"); varj("__proba.ui.v5.taska.hany('lekvar') > %d" % l0, 10000); jsf("__pad.gomb('A', false)")
    ell('crafting: kontroller A nyomva → lekvár (ládából is vesz)', jsf("__proba.ui.v5.taska.hany('lekvar')") > l0)
    jsf("__proba.ui.v5.hol({allomas:'muhely', lada: null}); __proba.ui.v5.craft.fulre('muhely')"); pg.wait_for_timeout(250)
    ell('crafting: hiányzó alapanyag jelölve', jsf("document.querySelectorAll('.k5-kell li.hiany').length") > 0)
    pg.screenshot(path=str(KI / '15_craft_muhely_hiany.png'))
    jsf("__pad.gomb('B', true)"); pg.wait_for_timeout(150); jsf("__pad.gomb('B', false)")
    varj('!__proba.ui.v5.craft.nyitva')

    # 8) F telefon a régi UI-ból, v5 mellett
    pg.keyboard.press('f'); varj("__proba.ui.isOpen('telefon')")
    ell('F: telefon nyílik v5 mellett', True)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)

    # 9) teljesítmény: frame-idő alapvonal (semmi nyitva) vs. körmenü forgatás vs. nyitott leltár — ugyanazon a gépen, egymás után
    MER = """(n) => new Promise(r => { const t = []; let e = performance.now(), k = 0, a = 0; function f(x) { t.push(x - e); e = x; a += .07;
      if (window.__forgat) window.__pad.kar(Math.sin(a), Math.cos(a), true); if (++k < n) requestAnimationFrame(f); else r(t); } requestAnimationFrame(f); })"""
    def meres(cimke):
        t = sorted(pg.evaluate(MER, 150)[3:]); p50, p95 = t[len(t) // 2], t[int(len(t) * .95)]
        return p50, p95
    jsf("__proba.seb = 0")
    alap = meres('alap')
    jsf("__pad.gomb('LB', true); window.__forgat = true"); varj('__proba.ui.v5.kor.nyitva')
    kor = meres('kor')
    jsf("__pad.gomb('LB', false); __pad.kar(0,0,true); window.__forgat = false"); varj('!__proba.ui.v5.kor.nyitva')
    jsf('__proba.ui.v5.nyitLada(__proba.lada)'); varj('__proba.ui.v5.leltar.nyitva')
    lelt = meres('leltar')
    jsf('__proba.ui.v5.leltar.zar()')
    info = f'alap p50 {alap[0]:.1f}/p95 {alap[1]:.1f} ms · körmenü {kor[0]:.1f}/{kor[1]:.1f} ms · leltár+láda {lelt[0]:.1f}/{lelt[1]:.1f} ms'
    ell('teljesítmény: a körmenü nem lassít az alapvonalhoz képest (p50 +25 % alatt)', kor[0] <= alap[0] * 1.25 + 2, info)
    ell('teljesítmény: a leltár nem lassít (p50 +25 % alatt)', lelt[0] <= alap[0] * 1.25 + 2, info)
    b.close()

ell('JS-hiba 0', not hibak and not konzol, json.dumps(hibak + konzol, ensure_ascii=False)[:400])
(KI / 'proba.json').write_text(json.dumps({'url': URL, 'ido': time.strftime('%Y-%m-%d %H:%M'), 'ellenorzes': eredmeny, 'jsHiba': hibak, 'konzolHiba': konzol}, ensure_ascii=False, indent=1))
rossz = [e for e in eredmeny if not e['ok']]
print(f"\n{len(eredmeny) - len(rossz)}/{len(eredmeny)} zöld")
sys.exit(1 if rossz else 0)
