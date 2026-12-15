# G · Szereplők — bekötés (TERV-v5)

A menet csak a saját fájljaihoz nyúlt (`game/js/szereplok/`, `game/models/szereplok/`, `game/szereplo-proba.html`).
A `jatek.js`/`index.html` NEM változott; az alábbiakat az integrációs menet köti be.

## 1. Ami bekötés nélkül is él

A meglévő API nem változott (`szereplokBetolt()`, `szereplo(id | leírás)`, `sz.anim()`, `sz.halad()`, `sz.nez()`,
`sz.fog()`), ezért a játék minden figurája a következő betöltéskor automatikusan az új anyagot kapja:
sima árnyalás (`MeshStandardMaterial` + eljárásos szövet/bőr/haj-részlet, `anyag.js`), Loop-felosztott fejbőr
(`oszt.js`), minták (virágos otthonka, kockás ing, mackócsík, pötty, halszálka, kitalált terep) és kopás (sár a
lábszáron, kifakult térd/ülep, foltok). Figuránként továbbra is **1 rajzhívás** (+árnyék).

Figyelem: az `ANYAG` mostantól `MeshStandardMaterial`. Ha a világ (A menet) környezeti térképet (`scene.environment`)
ad, a figurák is használják — ez jó; ha nincs, a hemisphere + nap elég (a próbaoldal így készült).

## 2. Új típusfigurák és hatóságok

```js
import { V5_TIPUS, HATOSAGOK, FALUSIAK } from './js/szereplok/tipusok.js';
const jaror = szereplo(V5_TIPUS.rendor);   // rendor, penzugyor, erdesz, hataror, ellenor
jaror.anim('csipore');                    // hatósági állás
```
Az ellenőr és a pénzügyőr írótáblát tart (bal kéz, automatikus a `kellek: 'irotabla'` mezőből).
Egyenruhák: kitalált szín és szabás, **embléma, felirat, valós jelzés nincs** (`katalogus.js` RUHAK, megjegyzéssel).

## 3. Új mozdulatok (`anim_ferfi.json`, `anim_no.json`, 32 klip)

`konyokol` (pult ~1,19 m, a próbában mérve: könyök a laptól −1…+5 cm), `ul_konyokol` (asztal 0,76 m),
`ul_iszik`, `ul_gesztikulal`, `gesztikulal`, `csipore`. Kellék: `sz.fog(kupica() | sorosKorso() | irotabla(), 'R')`
(`kiegeszitok.js`). Csoportjelenet-minta (tor, kocsma, egymás felé fordulás `nez(masik.cs.Head)`):
`v5jelenet.js` → `v5tor`, `v5kocsma`.

## 4. Karakteralkotó → D menet (sim)

```js
import { ALKOTO_ALAP, jatekosSpec, alkotoPanel, BORSZIN5 } from './js/szereplok/alkoto.js';
let valasztas = mentes.karakter ?? { ...ALKOTO_ALAP };       // JSON, ez kerül a mentésbe
const jatekosFigura = szereplo(jatekosSpec(valasztas));     // harmadik személy, coop-társ
alkotoPanel(dobozElem, valasztas, uj => { valasztas = uj; /* figura újraépítése */ });
sim.jatekos.borIndex = valasztas.bor;                        // ← a D menet ezt kapja
```

**A szerződés a sim felé: `borIndex` egész szám 0–4** (0 nagyon világos, 1 világos, 2 közepes, 3 barna,
4 sötétbarna; `BORSZIN5` a `katalogus.js`-ben). A `jatekosSpec()` visszaadja `borIndex`-ként is. A figurán a bőrszín
csak színt változtat (arc, alkat, ruha ugyanaz); minden játékmenet-hatás a sim-ben, kizárólag a hatóságok felől
(TERV-v5 „Bőrszín”). A panel egyszerű gombsor (`.alkoto`, `.alkoto-sor`, `.korong` osztályok) — a C menet átstílusozhatja.

## 5. Mérés és képek

- Képek: `captures/v5/szereplok/` (11 típus 1,5 m-ről, arcok, hatósági és falusi sor, 5 bőrszín, tor és kocsma
  távoli + közeli, mozdulatsor, 20 fős falu). Újragyártás: `~/.venvs/playwright/bin/python game/js/szereplok/eszkoz/v5_kepek.py --gpu`
- fps (20 fős falu, 1600×900, ezen a Macen, valódi GPU): `meres_falu_20_gpu.json`.
- Animációk újragyártása: `node --import ./game/js/szereplok/node_three.js game/js/szereplok/atvitel.js ~/.cache/kisusti-szereplok/UAL1_Standard.glb game/models/szereplok`

## 6. M3b (2026-12-13): a hét szereplői és a bővített mozdulatkönyvtár

A régi API és a régi típus-azonosítók változatlanok (visszafelé kompatibilis). Újak:

```js
import { V5_TIPUS, HET_TIPUSOK, vendeg } from './js/szereplok/tipusok.js';
const pap = szereplo(V5_TIPUS.pap);            // fekete reverenda bokáig, fehér papi gallér
const dzsenifer = szereplo(V5_TIPUS.tancosno); // fellépő ruha (flitteres, combközépig), hosszú haj, magas sarok
const feri = szereplo(V5_TIPUS.vadasz_rambo);  // vadászmester: 8 %-kal nagyobb, széles, terepmintás, puska a hátán
const v = szereplo(vendeg(3));                 // névtelen lagzi-vendég, i szerint változó (páros: férfi, páratlan: nő)
```

Típusok (`HET_TIPUSOK`): `pap`, `tancosno`, `vadasz`, `vadasz_rambo`, `kamionsofor`, `vofely`, `menyasszony`,
`vendeg_ferfi`, `vendeg_no`, `tuzolto`. A vőfély a szalagos botot magától fogja (`kellek: 'vofelybot'`); a vadász puskája
a hátán van (`puskaHaton: true`), kézbe: `sz.fog(puska(), 'R', …)` vagy `kellek: 'puska'` a leírásban.

Új leírásmezők: `szoknya: { alj: 'fold'|'boka'|'labszar'|'terd'|'comb', fent: 'csipo', boseg }` (harang-szoknya bármely
ruhára), `szemuveg: 'nap'`, `kalap: 'sisak'|'bokretas'|'koszoru'`, `fatyol`, `kituzo` (`'nagy'`), `puskaHaton`,
`ruz: 0xRRGGBB`, `szaj: false` (a száj elhagyása), `alkat: 'sorhas'|'izmos'`.

Mozdulatok (`anim_bovit_<nem>.json`, a `szereplokBetolt()` tölti, 37 klip, `sz.anim(név)`):
- táncok (128 BPM-re, 2–8 ütemes hurok, a talp a földön, a térd hajlik): `tanc_csardas`, `tanc_ugral`, `tanc_paros`,
  `tanc_lassu`, `tanc_fellepo`, `tapsol`;
- gesztusok: `karba`, `bolint`, `nemet_int`, `telefonal`, `aldas` (a pap), `imadkozik`, `meghajol` (a vőfély), `reszeg`,
  `reszeg_setal`, `korlat`, `korlat_hiv`, `lampas`, `faklya`;
- munka és kellék: `cipel` (séta teherrel), `fat_vag`, `kapal`, `lada_nyit`, `ital`, `dob`, `puska_tart` (a `celoz_puska` 2026-12-15 óta nincs: átmetszett; a név a `puska_tart`-ra mutat),
  `pisztoly_celoz`, `pisztoly_lo`;
- harc és test: `horog`, `hatraesik`, `feltapaszkodik`, `gurul`, `ugrik`, `lopakodik`, `uszik`, `uszik_all`.
Angol álnevek: `dance`, `clap`, `pray`, `bless`, `bow`, `drunk`, `aim`, `crouch_walk`.

Minden arc kapott szájat (ajakvonal, a bőrszínből; nőknél teltebb, `ruz`-zsal rúzs). Az élelmiszer-ellenőr köpenyének
alja harang-szoknya lett (eddig a héj a combokra tapadt, és bő fehér nadrágnak látszott).

Képek: `captures/max/szereplok/{elotte,utana,osszevet}/`, újragyártás: `tools/szereplo_kontakt.py` (gép-kapun át);
fps A/B: `tools/szereplo_fps.py` (`--csend`).

## 7. M3b 2. kör (2026-12-14): arcok, arányok, kellék-rögzítés

A típusnevek (`V5_TIPUS`) és a `Szereplo`-API változatlan; új, opcionális leírásmezők és metódusok:

- `arc: { szeles, allkapocs, hossz, all, orr, orrHegy, pofa, homlok, szemoldok, ful }` — arcmorf (`arc.js`); ha nincs
  megadva, a seedből jön, így minden névtelen figura más arcot kap.
- `test: { vall, fej, kez }` — vállszélesség (m), fej- és kézméret (skála); alapból 6 %-kal kisebb fej, 16–20 %-kal
  kisebb kéz (a csomag stilizált arányai helyett).
- `bajusz: 'kefe' | 'konya' | 'bozontos' | 'ceruza' | 'patko'`, `szakall: 'kecske' | 'kor' | 'teli'`, `borosta: 0..1` —
  az arcbőr héjaként (nem ragasztott tojás). `fejpant: true`, `tolteny: true` (Rambó Feri).
- Kellékek: `kellek: 'puska'` vagy `puskaHaton: true` → EGY puska; klipenként a háton (alap), két kézben
  (`puska_tart`); célzópóz nincs (átmetszett, törölve). `kellek: 'vofelybot'` → függőleges bot a tenyéren át;
  `telefonal`, `meghajol` alatt a bal kézben, `karba`, `cipel`, `tapsol`, `tanc_paros` alatt a földön a figura mellett.
  Felülírás: `sz.kellekHely('auto' | 'kez' | 'hat' | 'R' | 'L' | 'fold')`. A kellék a figura gyereke.
  `sz.kellekObjektumok()`, `sz.kellekFogo()` (a fogó kezek) a mérőeszköznek és a jeleneteknek.
- A kéz lazán zárt, a kelléket fogó kéz ökölben (az ujjak a klip fölé, csak 35 m-en belül).
- Mérés: `tools/szereplo_meres.py` (sziluett 1 − IoU, kellék-átmetszés), a gép-kapun át.
