# Bekötés: v5 gazdaság (D menet) → `game/js/jatek.js` (integrációs menet)

A sim maga kész és be van kötve az `Empire`-be (`sim/empire.js`); a `jatek.js`-ben ennyi kell:

1. **Karakteralkotó (G menet) → sim:** új játéknál a választott árnyalat (1–5): `E.setArnyalat(n)`. Mást a sim nem kér, és az árnyalatot semmi más nem kapja meg.
2. **Rendőr-ellenőrzőpont:** `E.on(e => e.type === 'checkpoint' && vilag.rendorAuto(e.ellenorzopont.pos, e.ellenorzopont.vege))`; ha a játékos 15 m-en belül elhalad: `E.igazoltatas()`.
3. **Határ:** a sorompón (HELYSZINEK.hatar, a Fő út keleti vége, `fout_k`) áthaladáskor mindkét irányban `E.hatarAtkeles()`.
4. **Közelség:** a boltok (`BOLTOK[id].helyszin`), a vevőkörök (`vevokorok()[i].pos`) és az erdő (`HELYSZINEK.erdo`) pozíciója a `data/gazdasag.js`-ben; a UI csak akkor kínálja a `vesz`/`elad`/`craft('favagas', 'erdo')` gombot, ha a játékos ott áll (≤ 6 m).
5. **UI (C menet):** leltár-rács `E.state.leltar` + `E.leltar(hely)`, `E.helyek()`, `E.mozgat`; crafting `E.receptek(kulcs)`, `E.craft(id, kulcs, n)`, `E.allomasok()`; birodalom-lap `E.state.uzletagak`, `E.nyit`, `E.fejleszt`; hatóság-sáv `E.state.hatosagok`, `E.state.ellentetelezes`. Teljes leírás: `projects/kisusti/SIM-API.md` → „v5”.
6. **Világ (A menet):** új díszlet-igény a meglévő csomópontokon: határátkelő és trafik (`fout_k`), az „állami” erdő (`hegy_ut1` mellett), buszmegálló és piaci stand (`falu_kp`), diszkont (`kv_be`), a Hivatal 2. emelete (`kv_kp`). Új csomópont vagy út nincs.
7. **Szöveg (F menet):** az ideiglenes hatósági szövegek a `HATOSAG_SZOVEG`-ben és a tárgynevek a `TARGYAK`-ban; az id-k maradnak, a szöveg átírható. Szabály: a szereplők nem utalnak a játékos bőrszínére.

8. **Bekötve (2026-11-16):** a boltok, vevőkörök és a birodalom-lap a `js/ui/v5/birodalomNezet.js`-ben, a kötés a `js/v5kotes.js` (`piacNyit`, `esemeny`); a küldetésszálak a `sim/szalak.js`-ben (SIM-API „v5.1”).

Próba: `node projects/kisusti/tools/probe_gazdasag.mjs` (35 kapu, ~45 mp; `--gyors` 3 maggal).
