# A · Világ és látvány (v5) — bekötés

**A `jatek.js`-ben nem kell változás.** Az `epitVilag()` (vilag/index.js) maga tölti be a Poly Haven-kellékeket
(`betoltPH`) és megvárja a PBR-textúrákat (`anyagokKesz`); a `V.tanya` szerződése változatlan
(`door, hatch, well, still, barrel, fruits, fak, pajtaY, fire, fireGlow, smoke, gateLights, yardLamp, piac, GATE, ROAD_Z`).

Változott viselkedés, amiről az integrátornak tudnia kell:
- `V.tanya.fak[i]` most valódi, dinamikus csoport a fa tövében (a szedes3d rázása mostantól látszik is).
- A tanya udvara új felületkód: `F.KASZALT = 19` (adat.js); a TAPADAS-ban nincs bejegyzése (alap 1).
- A Grafika `alacsony` presetje is kap fűmezőt (20 m, 20 000 csomó), a PBR normál-/ARM-térkép nélkül.
- Az árnyékkamera a nézés irányába tolva (eg.js), keret presetenként (`arnyekE`).
- Új függés: `three/addons/utils/BufferGeometryUtils.js` (már a vendorban van).

Próba: `~/.venvs/playwright/bin/python projects/kisusti/tools/vilag_v5_kepek.py` (6+1 kép, fps, JS-hiba).

## Temető (2026-12-11, `vilag/temeto.js`)

A falu temetője a Felvégi út keleti oldalán (középe 265, −90; kerítés 48 × 40 m). Az `epitVilag()` maga építi (index.js),
a `jatek.js`-ben nem kell változás.
- Horgonyok (`V.anchors`): `temeto:kapu`, `temeto:sir`, `temeto:koporso`, `temeto:ravatalozo`, `temeto:halottaskocsi`
  (`userData.ry`: menetirány), `temeto:gyaszolo1`…`12` (`userData.ry`: arccal a sír felé), `temeto:pap`, `temeto:kijarat`
  (a Felvégi úton), `temeto:uressir1`…`6`; a térkép-felirat és a `hely:temeto` a `data/regions.js` HELYEK-ből.
- `V.regiok.temeto.koporso`: a koporsó külön, dinamikus csoport (áthelyezhető, elrejthető); `koporsoUtk` az ütközője
  (`V.utk.torol(...)`, ha elviszik). A nyitott sír mélysége shader (a koporsó nélkül is gödörnek látszik).
- Halottaskocsi: `jarmuvek.halottas` (a parkolóban áll, nem a játékosé); a küldetés `jarmuvek.halottasVezetheto(true)`-val
  teszi vezethetővé, `false`-szal veszi ki.
- Új felületkód: `F.KAVICS = 20` (sétány, parkoló; tapadás 0,86). A Felvég keleti gyümölcsöse a temető helyén kimarad.
- Próba: `~/.venvs/playwright/bin/python projects/kisusti/tools/probe_temeto.py`; képeslap: `kepeslap.py … --csak temeto,temeto_sir,temeto_kapu`.
