# Rádió bekötése a játékba (E menet → integrációs menet)

A rádió a `game/audio/` mappában él, a `hang.js`-t nem módosítja: a `Hang` példány kimenetére
(`hang.out`) köt, így a fő hangerő, a némítás és a határoló rá is vonatkozik.

## 1. Import és példány — `game/js/jatek.js`

```js
import { Radio } from '../audio/radio.js';
// a `const hang = new Hang(...)` sor után:
const radio = new Radio({ hang, hely: 'konyha' });
J.radio = radio;   // a UI (C menet) és a történet (F) is eléri
```

## 2. Események — `jatek.js`, a meglévő `function esemeny(e)` elejére

```js
radio.esemeny(e);   // sale, raid, search, rankUp, patrol: a rádió maga szűr és fékez
```
Ne a `hang.esemeny`-en át: az a `J.uiValodi` mellett nem kap meg minden `sale`/`rankUp` eseményt.

Történet és küldetésszál (F menet, `KULDETESSZALAK[].zaras.radio`):
`radio.esemeny({ type: 'radio', kulcs: 'hir_bio' })`. Ugyanígy: `gyariAkcio`, `jogvedo`,
`utalvanyBevaltva` (opcionális mezők: `regio`, `db`, `osszeg`, `liter`, `rang`).

## 3. Bekapcsolás és kezelés

- Az első felhasználói gesztusnál, a `hang.unlock()` után: `radio.be('szilvas')` (vagy a mentett
  állomás). Ki: `radio.ki()`. Váltás: `radio.valt(+1)` / `radio.valt(-1)` / `radio.valt('haza')`.
- Javasolt billentyű (a C menet körmenüjével egyeztetve): **R** be/ki, **, / .** váltás; járműben
  a körmenü „Rádió” cikkelye.
- Hol szól: `radio.szin('auto')` beszálláskor, `radio.szin('konyha')` a tanyán, `'kocsma'` a kocsmában.
- Beállítások (C menet, beállítások-képernyő): `radio.hangero(0..1.5)`, `radio.csaladbarat = true|false`
  („Családbarát rádió”: a `[trágár]` jelű sorok kimaradnak), `radio.nagyEladas = 40000`.
- Felirat (LCD, C menet HUD-ja): `radio.onFelirat = f => { … }`; `f` = `{ allomas:{nev,frekvencia},
  tipus, beszelo, szoveg, cim, eloado, helyorzo, reakcio }`, kikapcsoláskor `null`.

## 4. Ütemezés

A rádió valós időben saját 25 ms-os időzítőt indít (mint a `Hang`), külön `tick()` hívás nem kell.
Mért költség a próbaoldalon: `tick()` átlag 0,04 ms, p99 0,4 ms.

## 5. Jóváhagyott Suno-dalok

Fülpróba után: a fájl a `game/audio/dalok/<id>.mp3` helyre kerül, a `radio-adat.js` `DALOK[].fajl`
mezője `'audio/dalok/<id>.mp3'`; induláskor `await radio.betolt('')` (a `game/` mappához képest).
Amíg `fajl: null`, helyőrző dallam szól.

## 6. Szövegforrás

A DJ-, reklám-, hír-, kisbíró- és betelefonáló-szöveg forrása az F menet `narrativ/radio.md`
fájlja. Változás után: `python3 projects/kisusti/zene/radio_md2js.py` → `game/audio/radio-f.js`.
