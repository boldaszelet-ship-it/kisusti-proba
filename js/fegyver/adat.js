// Kisüsti — fegyverek: hangolható számok és szövegek (FEGYVEREK.md 2., 3. és 7. pont). A kód és a probe innen olvas.
//   tar        a csőben / tárban lévő lövések száma
//   loszer     a lőszer kulcsa (E.s.fegyver.loszer)
//   szem       sörétszemek száma lövésenként (1: egy lövedék; 0: gázfelhő)
//   szoras     a szórás félszöge (radián) álló célzásban; csipobol: csípőből szorzó; mozgas: mozgás közben +
//   tav        hatásos távolság (m)
//   ujra       mp két lövés között; tolt: az újratöltés ideje (mp); feszit: a légpuska csőtörése lövés előtt (mp)
//   fov        a látószög célzáskor (fok); rugas: a kamera felrúgása (radián); hangos: a falu meghallja
export const FEGYVEREK = {
  fg_zsuzsi: {
    nev: 'Zsuzsi', teljes: 'Nagyapa duplacsövű sörétese', fajta: 'soretes', tar: 2, loszer: 'patron', szem: 9,
    szoras: 0.04, csipobol: 1.6, mozgas: 0.03, tav: 45, ujra: 0.24, tolt: 1.75, fov: 52, rugas: 0.085, hangos: true,
    leiras: 'Nagyapa Zsuzsija, 1962-ből. Két cső, két lövés. Az engedély 1994-ben lejárt. Közelről nem kérdez, csak válaszol.',
  },
  fg_legpuska: {
    nev: 'Sólyom légpuska', teljes: 'Sólyom légpuska', fajta: 'legpuska', tar: 1, loszer: 'diabolo', szem: 1,
    szoras: 0.003, csipobol: 5, mozgas: 0.02, tav: 60, ujra: 0.2, feszit: 0.55, tolt: 0, fov: 40, rugas: 0.012, hangos: false,
    leiras: 'A gazdabolt pultja mögül. Csendes, pontos. Embert nem öl, csak nagyon megsérti. Lövés előtt meg kell törni a csövét.',
  },
  fg_riaszto: {
    nev: 'Riasztó', teljes: 'Gáz-riasztó pisztoly', fajta: 'gaz', tar: 6, loszer: 'gazpatron', szem: 0,
    szoras: 0.02, csipobol: 1.5, mozgas: 0.02, tav: 6, ujra: 0.38, tolt: 1.3, fov: 60, rugas: 0.05, hangos: true,
    leiras: 'A pult alól. Durran és paprikás gázt fúj: hat méteren belül hat másodpercre elvesz minden kedvet.',
  },
};
export const FEGYVER_IDK = Object.keys(FEGYVEREK);

/** Lőszer: név, ennyi jár egy csomagban, ennyi a csomag ára (a gazdabolt pult alatti kínálata). */
export const LOSZER = {
  patron: { nev: 'sörétpatron', csomag: 6, ar: 3000 },
  diabolo: { nev: 'diabolo', csomag: 200, ar: 1500 },
  gazpatron: { nev: 'gázpatron', csomag: 6, ar: 2400 },
};
/** A pult alatti kínálat (bolt.js). */
export const KINALAT = [
  { id: 'fg_legpuska', ar: 24000, plusz: { diabolo: 200 }, szoveg: 'Sólyom légpuska, 200 diabolóval. „Engedély nem kell hozzá. Józanság se.”' },
  { id: 'fg_riaszto', ar: 45000, plusz: { gazpatron: 6 }, napTol: 2, szoveg: 'Gáz-riasztó, 6 patronnal. „Engedély? A sógorom a rendőrségen van.”' },
  { loszer: 'patron', szoveg: 'Sörétpatron, 6 darab. „Vadászni lesz? Persze. Vadászni.”' },
  { loszer: 'diabolo', szoveg: 'Diabolo, 200 darab.' },
  { loszer: 'gazpatron', szoveg: 'Gázpatron, 6 darab. „Paprikás. Hazai.”' },
];

/** Hangolás: következmények, hatások. */
export const FH = {
  lakottTav: 60,        // m: ennyin belül lakó vagy ház → „lövöldözés a faluban”
  tanyaTav: 25,         // m: … a tanyán csak ennyin belül (a saját udvaron célba lőni nem botrány)
  kintSzunet: 60,       // mp: kint ennyi időnként egyszer nő a gyanú (gyanuKint)
  hallTav: 150,         // m: ennyin belül egy lakó meghallja a lövést
  gyanuLakott: 8,       // gyanú a régióban lakott helyen leadott hangos lövésért
  gyanuKint: 3,         // … és ha kint lőttél, de valaki hallotta
  botranyLoves: 3,      // csíny-botránypont egy hangos lövésért a faluban
  botranyGaz: 4,        // … a riasztóval lakót elkábítani
  botranyCsip: 1.5,     // … légpuskával megcsípni (a csúzli 1-e)
  korozesLoves: 1,      // körözési szint lakott helyen leadott hangos lövésnél (és a riasztó lakóra)
  kabitMp: 6,           // a riasztó kábító ideje
  gazKup: 0.42,         // rad: a gázfelhő kúpjának félszöge
  csipTav: 60,          // m: a légpuska ennyiről még csíp
  vadSebzes: { soretes: 0.34, legpuska: 0.12, gaz: 0 },   // sörétszemenként / lövésenként (a vad életereje 1)
  tolteny0: { patron: 10, diabolo: 0, gazpatron: 0 },    // a Zsuzsi mellett talált doboz
  behajtoNap: 7, behajtoOra: [18.5, 23], behajtoDij: 5000, behajtoNalaL: 0.5,
};

/** Szövegek. */
export const SZ = {
  ures: 'Kattan. Üres.',
  nincsLoszer: 'Nincs lőszered. A gazdabolt pultja alatt van.',
  feszit: 'Megtöröd a csövet…',
  zsuzsiFel: 'Nagyapa Zsuzsija. Mellette egy doboz patron és egy fegyvertartási engedély, 1994-ben lejárt.',
  lovesFalu: ['Lövöldözés a faluban!', 'Valaki lövöldözik! Hívom a Pocsait!', 'Ezt hallotta az egész falu.'],
  lovesKint: 'A dűlőn is meghallották. A Hivatal felírja.',
  kabit: ['Jaj, a szemem!', 'Köhh… mi ez, paprika?!', 'Megvakultam! Megvakultam!'],
};

// ------------------------------------------------------------------ körmenü-ikonok (48×48 vonalrajz, a UI stílusában)
export const IKON = {
  fg_zsuzsi: `<path class="a" d="M4 30l8-4h20l12-12 2 2-10 12 2 4-6 2-4-4H14l-6 4z"/><path d="M4 30l8-4h20l12-12 2 2-10 12 2 4-6 2-4-4H14l-6 4zM16 26h14M24 30l2 4 4-1"/>`,
  fg_legpuska: `<path class="a" d="M4 31l9-4h17l14-10 1 2-12 10 1 3-5 2-3-3H14l-7 3z"/><path d="M4 31l9-4h17l14-10 1 2-12 10 1 3-5 2-3-3H14l-7 3zM22 24h6v3M24 30l2 4"/>`,
  fg_riaszto: `<path class="a" d="M10 16h28v8H22l-2 4 3 12h-8l-4-14-1-10z"/><path d="M10 16h28v8H22l-2 4 3 12h-8l-4-14-1-10zM20 24l3 4h-3M36 16v-2M40 20l4 0"/>`,
};

/** A körmenü bejegyzései (v5kotes.katalogus egészíti ki velük). A `mindig` getter: csak a megszerzett fegyver van nálad. */
export function katalogusBejegyzesek(nalad) {
  const T = {};
  for (const [id, f] of Object.entries(FEGYVEREK)) {
    T[id] = { nev: f.nev, kat: 'fegyver', suly: 0, halom: 1, ikon: id, leiras: f.leiras, kezbe: true };
    Object.defineProperty(T[id], 'mindig', { get: () => !!nalad(id), enumerable: true });
  }
  return T;
}
