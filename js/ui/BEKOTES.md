# C · UI v5 — bekötés a játékba (`jatek.js`, integrációs menet)

A v5 UI (körmenü, leltár + rejtekláda + gyorssáv, crafting, papír/LCD HUD) a meglévő `UI` osztályba épül, egyetlen
opcióval kapcsolható be. A régi felületek (telefon, panelek, menük, átadás) változatlanok és mellette működnek.
Próba: `game/ui-proba.html` (alapból v5; `?v5=0` a régi HUD; `?pad=1` virtuális kontroller).

## 1. Példányosítás (`jatek.js`, a mostani `new UI(E, {...})` helyén)

```js
import { UI } from './ui/ui.js';
import { Tarolo } from './ui/v5/leltar.js';
import { TARGYAK } from './ui/minta-adat.js';          // amíg a D menet gazdasag.js-e nincs kész

const ui = new UI(E, {
  hang, onOpen, onClose, onLoad, onBeallitas, onQuit, kozel,   // a mostani opciók változatlanul
  v5: {
    kezbe: id => J.jatekos.kezbe(id),   // B menet API-ja: id = TARGYAK kulcsa vagy null (üres kéz)
    onIdo: sz => { idoSzorzo = sz; },   // körmenü nyitva: 0.25, zárva: 1 — a jatek.js a dt-t ezzel szorozza
    onKeszult: (receptId, r) => {},     // opcionális: crafting kész (pl. hang, küldetés-lépés)
    // ha a D menet kész: targyak, receptek, allomasok, kategoriak, taska (lásd 4.)
  },
});
```

## 2. Frame és bemenet

- `ui.update(dt)` — már most is hívódik; a v5 ebben kérdezi le a kontrollert (Gamepad API) és lépteti a Tab-tartást.
- A játék dt-je: `E.step(dt * idoSzorzo)` és a játékos/NPC/fizika is `dt * idoSzorzo` (GTA-féle lassítás a körmenünél).
- `ui.isOpen()` igaz, ha bármelyik v5-felület nyitva van. **Körmenünél** (`ui.isOpen('kormenu')`) a pointer lock maradjon
  (az egér iránya választ), csak a kamera ne forogjon; **leltárnál és craftingnál** (`'leltar'`, `'craft'`) engedd el az egeret.
- A billentyűket a UI capture-fázisban kapja és nyitott felületnél elnyeli (`stopImmediatePropagation`).
  Zárt állapotban ezeket veszi el a játéktól: **Tab, I, C, 1–6** (és F, Esc, mint eddig). A jatekos.js WASD-je nem ütközik.
- Kontroller (standard kiosztás): **LB** nyomva körmenü · **VIEW** leltár · **Y** crafting · **d-pad ←/→** gyorssáv-léptetés.
  A játék a `v5.padJatek()` opcióval mondja meg, szabad-e: `'tilt'` (jármű, üst, jelenet, menü) → ezek a gombok nem élnek;
  `'alku'` (vevő mellett) → a d-pad ←/→ az áré, nem a gyorssávé. A teljes játékmenet-kiosztás (mozgás, kamera, jármű, üst,
  menük, gombfeliratok) a `game/js/kontroller.js` fejlécében, a játékosnak a szünetmenü Irányítás lapján (`ui/menuk.js` IRANYITAS, kétoszlopos: billentyű · kontroller; a két tábla együtt változzon); próba: `tools/probe_kontroller.py`.
  Billentyű ↔ kontroller: az utoljára használt eszköz (`PAD.mod`, `body.pad-mod`); a `<kbd>` feliratok ehhez váltanak.

## 3. Világbeli kapcsolódások (a játék hívja)

```js
// frame-enként vagy belépéskor: melyik munkaállomásnál / rejtekládánál áll a játékos (crafting ehhez szűr)
ui.v5.hol({ allomas: 'ust' | 'asztal' | 'muhely' | 'konyha' | 'kez', lada: ladaTarolo | null });
// rejtekládánál E: kétíves leltár (táska + láda)
ui.v5.nyitLada(ladaTarolo);
// munkaállomásnál E: crafting az állomás fülével
ui.v5.nyitCraft('ust');
// rádió-sor az LCD-n (E menet), felirat (F menet), interakciós cetli
ui.hud.radio('Nyírségi Rádió 94,2 · …'); ui.hud.felirat('Ez is megvan.'); ui.prompt('[E] Felveszed a vödröt');
// nyugta a HUD-on (eladás, bírság, crafting): ui.hud.nyugta({ cim, sorok: [[bal, jobb]], osszeg, lab })
```
Rejtekláda: `new Tarolo({ nev: 'Rejtek', alcim: 'pajta, a szalma alatt', hely: 30, oszlop: 6, maxSuly: Infinity, targyak: TARGYAK })`.
A tárgyak felvétele a világból: `ui.v5.taska.betesz(id, db)` → `{ok, maradt, hiba}` (a maradék nem fért el: hagyd a földön).

## 4. Adatmodell — csere a D menet sim-jére

A `minta-adat.js` csak próba. A UI ezt a formát várja (a SIM-API.md stílusában), a sim adhatja ugyanígy:
- **Tárgy** `{ nev, kat, suly (kg/db), halom, ikon?, leiras, kezbe?, uzlet? }` — `kat`: `szerszam | ital | alapanyag | telefon | kulcs`.
- **Recept** `{ nev, uzlet, allomas, be: [[id, db]], ki: [id, db], ido (valós mp), eszkoz?, leiras }`.
- **Állomás** `{ nev, hol }`.
- **Tároló**: a `v5/leltar.js` `Tarolo` osztálya (rekeszek, `suly()`, `hany()`, `ferMeg()`, `betesz()`, `kivesz()`, `on()`),
  műveletek: `mozgat`, `atrak`, `receptAllapot`, `elkeszit` (ha a kimenet nem fér el, semmi nem fogy). Ha a sim saját
  leltárt ad, ezt a felületet kell teljesítenie, vagy a `v5: { taska }` opcióban egy erre illesztett példányt kapjon.
- Ikon: `v5/targyikonok.js` — új tárgyhoz saját 48×48 vonalrajz kell (`ikon` kulcs), különben a kéz-ikon jelenik meg.

## 5. Hangok (E menet)

A v5 most a meglévő `hang.js`-hangokat használja halkítva (`ui_click`, `gyanu`, `hordo_fedel`, `gyumolcs`, `uveg`; tábla:
`v5/index.js` `HANGOK`). Saját hang kellene: körmenü nyit/kattan/lapoz, táska ki-be (vászon), ládafedél (szalma),
füzetlap, tárgy fog/tesz (papír-tompa), „nem fér el” (halk tompa), crafting kész. Az azonosító cseréje a `HANGOK` táblában.

## Mérve (2026-11-16, `v5/proba/ui_v5_proba.py`, 1600×900, fej nélküli Chromium, terhelt gép: load 15)

33/33 ellenőrzés zöld, JS-hiba 0. Frame p50 / p95: alapvonal 16,7 / 17,6 ms · körmenü forgatás közben 16,7 / 17,7 ms
(a javítás előtt 83,5 / 150 ms volt: teljes képernyős backdrop-blur + szeletenkénti újrarajz) · leltár + láda 16,7 / 17,6 ms.
Képek: `captures/v5/ui/01…15_*.png`.
