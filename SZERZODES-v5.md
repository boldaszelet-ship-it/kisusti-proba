# Kisüsti v5 — közös szerződés-igények (menetenként, a fájl végére fűzve)

## C · UI (2026-11-16)

- **B menet:** `kezbe(targyId | null)` — a körmenü, a gyorssáv (1–6) és a leltár hívja; `null` = üres kéz. A `targyId` a
  tárgykatalógus kulcsa (most `game/js/ui/minta-adat.js` `TARGYAK`, `kezbe: true` jelölésűek). Visszatérési érték nem kell.
  A telefon (`'telefon'`) kézbevételekor a UI maga nyitja a telefont.
- **D menet:** tárgy-, recept- és állomás-adat a `game/js/ui/BEKOTES.md` 4. pontjának formájában; a leltár-tárolónak a
  `game/js/ui/v5/leltar.js` `Tarolo` felületét kell teljesítenie (vagy a sim ezt az osztályt használja).
- **Integráció:** a játék dt-jét a `v5.onIdo(szorzo)` szorzója lassítja (körmenü: 0,25). Részletek: `game/js/ui/BEKOTES.md`.
