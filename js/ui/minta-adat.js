// Kisüsti UI v5 — MINTAADAT a körmenühöz, a leltárhoz és a craftinghoz, amíg a D menet (szimuláció) adatmodellje
// el nem készül. A forma a SIM-API.md stílusát követi: azonosító → leíró objektum, a műveletek {ok, hiba} alakúak.
// Ha a sim megadja a valódit (`gazdasag.js`: TARGYAK, RECEPTEK, ALLOMASOK), a V5 opcióiban azt kell átadni, ez marad próbának.
//
// Tárgy:  { nev, kat, suly (kg/db), halom (max db egy rekeszben), ikon, leiras, kezbe? (kézbe vehető: a körmenüben megjelenik), uzlet? }
// Recept: { nev, uzlet, allomas, be: [[targyId, db], …], ki: [targyId, db], ido (valós mp), eszkoz?: targyId, leiras }
// Állomás: { nev, hol }

export const KATEGORIAK = {
  szerszam: { nev: 'Szerszám', ikon: 'fejsze' },
  ital: { nev: 'Ital', ikon: 'szilvapalinka' },
  alapanyag: { nev: 'Alapanyag', ikon: 'szilva' },
  telefon: { nev: 'Telefon', ikon: 'telefon' },
  kulcs: { nev: 'Jármű-kulcs', ikon: 'kulcs_kombi' },
};

export const TARGYAK = {
  // szerszám
  kasza: { nev: 'Kasza', kat: 'szerszam', suly: 2.2, halom: 1, kezbe: true, leiras: 'Nagyapáé. A nyele újabb, a penge régebbi, mint a falu.' },
  metszoollo: { nev: 'Metszőolló', kat: 'szerszam', suly: 0.3, halom: 1, kezbe: true, leiras: 'Gyümölcsfára. A szomszéd sövényére nem.' },
  fejsze: { nev: 'Fejsze', kat: 'szerszam', suly: 1.6, halom: 1, kezbe: true, uzlet: 'tuzifa', leiras: 'A fusi tűzifához. Csendesebb, mint a láncfűrész.' },
  furesz: { nev: 'Kézifűrész', kat: 'szerszam', suly: 0.8, halom: 1, kezbe: true, leiras: 'Deszkára, rekeszre, rejtekhelyre.' },
  zseblampa: { nev: 'Zseblámpa', kat: 'szerszam', suly: 0.4, halom: 1, kezbe: true, leiras: 'Két ceruzaelem. Az egyik már gyanúsan gyenge.' },
  alkoholmero: { nev: 'Alkoholmérő', kat: 'szerszam', suly: 0.1, halom: 1, kezbe: true, uzlet: 'palinka', leiras: 'Üveg, vékony. Ha eltörik, szemre főzöl.' },
  // ital
  szilvapalinka: { nev: 'Szilvapálinka 0,5 l', kat: 'ital', suly: 0.9, halom: 6, kezbe: true, uzlet: 'palinka', leiras: '52 fok, kerek. A címkén csak annyi áll: „házi”.' },
  barackpalinka: { nev: 'Barackpálinka 0,5 l', kat: 'ital', suly: 0.9, halom: 6, kezbe: true, uzlet: 'palinka', leiras: 'Illatos, a vevők kedvence. Vasárnapra.' },
  mezes: { nev: 'Mézes pálinka 0,5 l', kat: 'ital', suly: 0.95, halom: 6, kezbe: true, uzlet: 'palinka', leiras: 'Asszonyoknak, mondják a férfiak, aztán megisszák.' },
  sor: { nev: 'Sör (doboz)', kat: 'ital', suly: 0.55, halom: 8, kezbe: true, leiras: 'Langyos. A hűtő a kocsmában van.' },
  szoda: { nev: 'Szódásszifon', kat: 'ital', suly: 1.4, halom: 2, kezbe: true, leiras: 'Fröccshöz. Fegyvernek is beválik, de nem az.' },
  // alapanyag
  szilva: { nev: 'Szilva', kat: 'alapanyag', suly: 1, halom: 20, kezbe: true, uzlet: 'palinka', leiras: 'Kilóra. A kukacos is cukor.' },
  barack: { nev: 'Kajszibarack', kat: 'alapanyag', suly: 1, halom: 20, kezbe: true, uzlet: 'palinka', leiras: 'Kilóra. Gyorsan romlik, gyorsan kell lefőzni.' },
  cukor: { nev: 'Kristálycukor', kat: 'alapanyag', suly: 1, halom: 10, kezbe: true, leiras: 'Egy kiló. A pálinkába nem tesszük, csak a lekvárba. Hivatalosan.' },
  eleszto: { nev: 'Élesztő', kat: 'alapanyag', suly: 0.1, halom: 20, uzlet: 'palinka', leiras: 'A cefréhez. Hűtőben tartandó, a hűtő a kocsmában van.' },
  mez: { nev: 'Akácméz', kat: 'alapanyag', suly: 0.5, halom: 10, kezbe: true, uzlet: 'lekvar', leiras: 'A „bio” méz alapja. Ezt még tényleg méhek csinálták.' },
  uveg: { nev: 'Üres üveg 0,5 l', kat: 'alapanyag', suly: 0.35, halom: 12, kezbe: true, uzlet: 'palinka', leiras: 'Visszaváltós volt. Már nem az.' },
  cimke: { nev: 'Pálinka-címke', kat: 'alapanyag', suly: 0.01, halom: 50, uzlet: 'palinka', leiras: 'Nyomtatott. A sógor nyomdájából, számla nélkül.' },
  befotes: { nev: 'Befőttesüveg', kat: 'alapanyag', suly: 0.3, halom: 12, kezbe: true, uzlet: 'lekvar', leiras: 'Csavaros tetővel. A nagyi kamrájából.' },
  biomatrica: { nev: '„Bio” matrica', kat: 'alapanyag', suly: 0.01, halom: 50, uzlet: 'lekvar', leiras: 'Zöld levélke, pecsétforma. Egyetlen hatóság sem adta ki.' },
  ronk: { nev: 'Akácrönk', kat: 'alapanyag', suly: 6, halom: 4, kezbe: true, uzlet: 'tuzifa', leiras: 'Az „állami” erdőből. Az erdész szerint ott nőtt, ahol nincs.' },
  deszka: { nev: 'Deszka', kat: 'alapanyag', suly: 1.8, halom: 6, kezbe: true, leiras: 'Kerítésből lett, rejtekhely lesz belőle.' },
  szog: { nev: 'Szög (doboz)', kat: 'alapanyag', suly: 0.4, halom: 5, leiras: 'Vegyes méret. Mind rozsdás.' },
  cigaretta: { nev: 'Cigaretta (karton)', kat: 'alapanyag', suly: 0.25, halom: 10, kezbe: true, uzlet: 'cigi', leiras: 'A határon túlról. A zárjegy egy másik ország álma.' },
  // telefon
  telefon: { nev: 'Telefon', kat: 'telefon', suly: 0.1, halom: 1, kezbe: true, leiras: 'Nyomógombos. Rendelések, üzenetek, térkép.' },
  radio: { nev: 'Táskarádió', kat: 'telefon', suly: 0.7, halom: 1, kezbe: true, leiras: 'Egy állomást fog rendesen. Azt se kéne.' },
  // jármű-kulcs
  kulcs_bicikli: { nev: 'Biciklilakat-kulcs', kat: 'kulcs', suly: 0.02, halom: 1, kezbe: true, leiras: 'A bicikli a kerítéshez van lakatolva. A kerítés nem.' },
  kulcs_motor: { nev: 'Motorkulcs', kat: 'kulcs', suly: 0.03, halom: 1, kezbe: true, leiras: 'Az oldalkocsis kétüteműhöz. Berúgós.' },
  kulcs_kombi: { nev: 'Kombi kulcsa', kat: 'kulcs', suly: 0.04, halom: 1, kezbe: true, leiras: 'A csomagtér alja kettős. Erről nem beszélünk.' },
  kulcs_platos: { nev: 'Platós kulcsa', kat: 'kulcs', suly: 0.04, halom: 1, kezbe: true, leiras: 'A platón elfér egy hordó. Vagy kettő, ha senki nem néz oda.' },
  // termék (crafting kimenet)
  lekvar: { nev: '„Bio” szilvalekvár', kat: 'alapanyag', suly: 0.45, halom: 12, kezbe: true, uzlet: 'lekvar', leiras: 'A piacon a duplájáért megy, mert „bio”.' },
  tuzifa: { nev: 'Tűzifa (köteg)', kat: 'alapanyag', suly: 5, halom: 4, kezbe: true, uzlet: 'tuzifa', leiras: 'Felhasogatva, összekötve. Számla nincs, füst van.' },
  cefre: { nev: 'Szilvacefre (vödör)', kat: 'alapanyag', suly: 9, halom: 2, kezbe: true, uzlet: 'palinka', leiras: 'Bugyog. A szomszéd már érzi.' },
  rejtekdoboz: { nev: 'Kettős fenekű láda', kat: 'alapanyag', suly: 3.5, halom: 1, kezbe: true, uzlet: 'cigi', leiras: 'A kombi csomagterébe. Felül krumpli, alul karton.' },
};
for (const [id, t] of Object.entries(TARGYAK)) { t.id = id; t.ikon = t.ikon || id; }

export const ALLOMASOK = {
  kez: { nev: 'Kézben', hol: 'bárhol' },
  ust: { nev: 'Kisüst', hol: 'a tanya hátsó fészere' },
  asztal: { nev: 'Présházi asztal', hol: 'a présház' },
  muhely: { nev: 'Pajtaműhely', hol: 'a pajta' },
  konyha: { nev: 'Nyári konyha', hol: 'a tanya udvara' },
};

export const RECEPTEK = {
  cefre: { nev: 'Szilvacefre', uzlet: 'palinka', allomas: 'kez', be: [['szilva', 8], ['eleszto', 1]], ki: ['cefre', 1], ido: 2.5, leiras: 'Összetörve, élesztővel. Két hét a hordóban, ha senki nem kérdez.' },
  szilvapalinka: { nev: 'Szilvapálinka 0,5 l', uzlet: 'palinka', allomas: 'ust', be: [['cefre', 1], ['uveg', 2], ['cimke', 2]], ki: ['szilvapalinka', 2], ido: 4, eszkoz: 'alkoholmero', leiras: 'Kétszer főzve, elő- és utópárlat külön. Mérni kell, nem szagolni.' },
  barackpalinka: { nev: 'Barackpálinka 0,5 l', uzlet: 'palinka', allomas: 'ust', be: [['barack', 8], ['eleszto', 1], ['uveg', 2], ['cimke', 2]], ki: ['barackpalinka', 2], ido: 4, eszkoz: 'alkoholmero', leiras: 'Gyorsan, amíg a barack bírja.' },
  mezes: { nev: 'Mézes pálinka', uzlet: 'palinka', allomas: 'asztal', be: [['szilvapalinka', 1], ['mez', 1]], ki: ['mezes', 1], ido: 2, leiras: 'Egy üveg pálinka, egy üveg méz. Állni hagyni, rázni, eladni.' },
  lekvar: { nev: '„Bio” szilvalekvár', uzlet: 'lekvar', allomas: 'konyha', be: [['szilva', 3], ['cukor', 1], ['befotes', 2], ['biomatrica', 2]], ki: ['lekvar', 2], ido: 3, leiras: 'Három kiló szilva, egy kiló cukor, és egy matrica, ami szerint mindez bio.' },
  tuzifa: { nev: 'Tűzifa-köteg', uzlet: 'tuzifa', allomas: 'muhely', be: [['ronk', 1]], ki: ['tuzifa', 1], ido: 3, eszkoz: 'fejsze', leiras: 'Egy rönkből egy köteg. A forgács is elmegy alágyújtósnak.' },
  rejtekdoboz: { nev: 'Kettős fenekű láda', uzlet: 'cigi', allomas: 'muhely', be: [['deszka', 2], ['szog', 1]], ki: ['rejtekdoboz', 1], ido: 3.5, eszkoz: 'furesz', leiras: 'A határőr a krumplit látja. A krumpli alatt van a lényeg.' },
  cimkezett: { nev: 'Felcímkézett üveg', uzlet: 'palinka', allomas: 'kez', be: [['uveg', 1], ['cimke', 1]], ki: ['uveg', 1], ido: 1, leiras: 'Próbarecept: ugyanaz az üveg, csak hivatalosabb.' },
};
for (const [id, r] of Object.entries(RECEPTEK)) r.id = id;

/** Kezdő tartalom a próbához: táska, gyorssáv, rejtekláda. */
export function mintaKezdes() {
  return {
    taska: [['telefon', 1], ['kasza', 1], ['szilvapalinka', 4], ['szilva', 9], ['eleszto', 3], ['uveg', 5], ['cimke', 12], ['alkoholmero', 1],
      ['kulcs_kombi', 1], ['kulcs_bicikli', 1], ['zseblampa', 1], ['mez', 2], ['sor', 3], ['cukor', 1], ['befotes', 2]],
    gyorssav: ['kasza', 'szilvapalinka', 'telefon', 'zseblampa', null, 'kulcs_kombi'],
    lada: [['fejsze', 1], ['furesz', 1], ['ronk', 3], ['deszka', 4], ['szog', 2], ['cigaretta', 7], ['barack', 9], ['barackpalinka', 3], ['biomatrica', 20],
      ['radio', 1], ['szoda', 1], ['kulcs_motor', 1], ['metszoollo', 1], ['cukor', 4], ['befotes', 6]],
  };
}
