// Kisüsti — látótáv és légköri perspektíva egy helyen (2026-11-24, tulajdonos: „ne creepy köddel dolgozzunk,
// manapság már nem így oldják meg”).
// A régi megoldás: lineáris köd 30 m-től, ~460 m-nél zárt ködfal (chunks.js), mögötte a LOD-rétegek úgyis láthatatlanok.
// Az új: nincs ködfal. A pára exponenciális légköri perspektíva (közel tiszta, a térkép átlóján is csak ~55 %), a távolság
// költségét a részletességi szintek viszik:
//   fák (vilag/erdo5.js): közeli teljes fa → lod 1 → lod 2 → impostor-kártya (atlaszból sütött, 2 metsző lap) a térkép széléig;
//   épületek/utcabútor (vilag/kotegelo.js): a kötegelt cellák a térkép széléig látszanak (mérve olcsó: kevés, összevont háló).
// A/B: ?latotav=regi visszaadja a régi ködfalat és távokat (ugyanabból a buildből, összehasonlító képekhez).
const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('latotav') : null;
export const REGI = q === 'regi';

export const LT = REGI ? {
  regi: true,
  // a hangulat-preset köd-távjai érvényesek (osz: 30–460 m), éjjel 30–300 m
  ejKozel: 30, ejTavol: 300,
  faTav: 900, faImpostor: Infinity,
  talajkod: 1, talajkodMax: 0.97,
  reteg: {},
} : {
  regi: false,
  // nappal: a pára 40 m-től indul, „e-hossza” (far − near) / 3 ≈ 1650 m → 460 m-en ~22 %, 1000 m-en ~44 %, 1400 m-en ~56 %
  napKozel: 40, napTavol: 5000,
  // éjjel a sötét viszi a mélységet, a pára sűrűbb, de fal nincs: 300 m-en ~33 %, 1000 m-en ~75 %
  ejKozel: 20, ejTavol: 2900,
  faTav: 1900,          // m: a fa (impostorként) a térkép széléig látszik (2026-11-29: az átló 2240 m, de középről a szél ≤ 1250 m;
                        // a sarokból a túlsó sarok 1900 m-en túl már a pára mögött van)
  faImpostor: 460,      // m: ezen túl a fa impostor-kártya (a lod 2 sávja 240–460 m)
  reteg: { epulet: 1900, ablak: 1900, kozep: 520 },   // kotegelo RETEG.dist felülírás (m)
  // időjárás-talajköd (grafika/idojaras.js → hangulat.js hkKod): sűrűség-szorzó és legnagyobb fedés. A régi 0,075/m × kod
  // az első reggelen (kod 0,5) ~18 m-en felezte a látást; most ~120 m-en, és a táj sosem tűnik el mögötte (≤ 55 %).
  talajkod: 0.15, talajkodMax: 0.55,
};
