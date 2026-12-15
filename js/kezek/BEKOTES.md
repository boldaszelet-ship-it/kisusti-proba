# B menet (játékos, kezek, járművek) — bekötés a `jatek.js`-be

Ág: `claude/kisusti-v5-jatekos-29cea7`. A közös fájlokhoz (`index.html`, `jatek.js`, `interakcio.js`, `vendor/`) nem
nyúltam. **A `jatek.js` változtatás nélkül is fut** az új modulokkal: a `JarmuKezelo` maga hozza létre a kezeket
(`jatekos.kezek`) és köti be a játékos figuráját (`jatekos.csatol(scene)`). Amit az integráció tegyen:

## 1. A négy jármű elhelyezése (kötelező, ha mind a négy kell a világban)

Paraméter nélkül a régi két jármű jön létre a régi helyén (kombi az „auto”, bicikli). A motor és a platós helyét
a világban a világ ismerője döntse el (épületbe ne kerüljön):

```js
const jarmuvek = new JarmuKezelo(V, jatekos, camera, bemenet, scene, {
  kombi: [-8.5, 13.25, Math.PI / 2], bicikli: [-1.4, 5.6, 0.12],
  mz: [x, z, yaw], platos: [x, z, yaw],          // ← szabad, sík helyre az udvaron / az út mellett
  bor: 0xc99a74,                                  // a karakteralkotó bőrszíne (a kezeké)
});
```

## 2. A sim járműváltása (`jatek.js` ~488. sor)

A `vezet.tipus` most `'auto' | 'motor' | 'bicikli'`, a konkrét jármű a `vezet.id` (`kombi | platos | mz | bicikli`).
A régi `jt === 'auto'` ág működik tovább (kombi és platós is 'auto'); a motorhoz egy sor kell:

```js
else if (jt === 'motor') { if (E.s.jarmuvek.includes('motor')) E.useVehicle('motor'); }
```

(a `'motor'` jármű-id a D menet sim-jének döntése; ha más a neve, azt kell ide írni).

## 3. Kézben tartott tárgy (a C menet körmenüje)

```js
J.kezek = jarmuvek.kezek;
// a körmenü választásakor:
J.kezek.kezbe('pohar' | 'uveg' | 'telefon' | 'fejsze' | 'kulcs' | null);   // true, ha ismert tárgy
// bal klikk (használat), ha nincs UI-célpont:
J.kezek.hasznal();      // iszik / suhint / telefonra néz animáció
J.kezek.borszin(hex);   // karakteralkotó
```

Új tárgy: `import { regisztral } from './kezek/targyak.js'; regisztral('id', { nev, poz, epit, kez, t, hasznal })`
(a mezők leírása a `targyak.js` fejében). Vezetés közben a két kéz a kormányon van, a tárgy rejtve marad.

## 4. Nézet és lámpák

- **V**: első / harmadik személy (gyalog és járműben is; `jatekos.nezet`). **C** járműben: kamerák körbe
  (külső → belső → motorháztető). A régi `kameraMod('kulso' | 'belso' | 'motorhazto')` tesztkampó változatlan.
- Este: `jarmuvek.lampak(ora < 6 || ora > 19.5)` (első és hátsó lámpák).
- Hanghoz (E menet): `vezet.fordulat` (1/perc), `vezet.fokozat`, `vezet.seb`, `vezet.levegoben`, `vezet.landolt`
  (landolási sebesség, m/s), `vezet.utes` (ütközési sebesség).

## 5. Grafika (kontaktárnyék)

A `jatek.js` 84. sora a `v.tipus === 'auto'` alapján méretez — a platós és a kombi 'auto', jó. A motor/bicikli a kis
méretet kapja, az is jó.

## Próba

`game/jarmu-proba.html` — világ-mód (alapból): mind a négy jármű a leghosszabb aszfaltúton, E be/ki, V nézet,
1–5 tárgy kézbe, bal klikk használat. `?bemutato=kombi|platos|mz|bicikli|kezek&nezet=34|belso|oldal|hat|elol` —
világ nélküli bemutató. `?meres=1` — vezetési érzet sík tesztpályán + fps a világban (`window.__meres`).
Képek és mérés: `~/.venvs/playwright/bin/python projects/kisusti/captures/v5/jatekos/jarmu_kepek.py --gpu ...`
