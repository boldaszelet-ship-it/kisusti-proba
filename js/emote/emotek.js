// Kisüsti — az emote-ok leírása és a hangolható számok. A mozdulatok (tanc.js) és a kellékek (kellekek.js) ezekre hivatkoznak.
//
//   fajta  'tanc'   ismétlődő, mozgásra abbamarad; 'klip' = a figura saját klipje (szereplo.js), 'reteg' = tanc.js rétege
//          'kellek' cigi / pálinka: a kellék a jobb kézben marad, sétálni lehet vele; a kortyot / slukkot a játékos adja
//          'egyszeri' integet, ujjong, hőbörög: egy klip, aztán vége
export const EMOTEK = {
  csardas:    { nev: 'Csárdás', al: 'csípőre tett kéz, dobbantás', ikon: 'em_csardas', fajta: 'tanc', alap: 'all', reteg: 'csardas' },
  lakodalmas: { nev: 'Lakodalmas', al: 'ahogy a nagybácsi szokta', ikon: 'em_lakodalmas', fajta: 'tanc', klip: 'tancol' },
  mulatos:    { nev: 'Mulatós', al: 'két kéz a magasban', ikon: 'em_mulatos', fajta: 'tanc', alap: 'all', reteg: 'mulatos' },
  cigi:       { nev: 'Rágyújt', al: 'egy szálat, csak egyet', ikon: 'em_cigi', fajta: 'kellek', kellek: 'cigi' },
  pali:       { nev: 'Egy kupica', al: 'közel a társ? koccintás', ikon: 'em_pali', fajta: 'kellek', kellek: 'pohar' },
  integet:    { nev: 'Integet', al: 'szia, Pista!', ikon: 'em_integet', fajta: 'egyszeri', klip: 'integet' },
  orul:       { nev: 'Ujjong', al: 'kifőtt a cefre', ikon: 'em_orul', fajta: 'egyszeri', klip: 'orul' },
  szid:       { nev: 'Hőbörög', al: 'az adóhivatal megint', ikon: 'em_szid', fajta: 'egyszeri', klip: 'szid', ido: 3.6 },
};
/** A kerék sorrendje, felülről az óramutató szerint. */
export const EMOTE_SOR = ['csardas', 'lakodalmas', 'mulatos', 'cigi', 'pali', 'integet', 'orul', 'szid'];

export const HE = {
  kerekTartas: 0.18,     // mp: ennyi G/LT-tartás után nyílik a kerék (koppintás: az utolsó emote újra / abbahagy)
  tancMozgas: 0.6,       // m/s: e fölötti saját haladás a táncot abbahagyja
  // cigi
  slukkDb: 5,            // ennyi slukk után elfogy (a csikk eldobva)
  slukkAuto: 7,          // mp: ha a játékos nem slukkol, ennyi után magától
  hamuMinden: 2,         // minden 2. slukk után hamuz
  izzasAlap: 0.35, izzasSlukk: 1.6,
  // pálinka
  kortyDb: 3,            // ennyi korty egy kupica
  kortyAuto: 9,          // mp: magától kortyol, ha a játékos nem
  koccintTav: 2.2,       // m: ezen belül két kupicás játékos koccint
  poharBelso: 1.6,       // a belső nézetes kupica nagyítása (a tulajdonos: „legyen nagyobb a pohár”)
  // részeg kamera
  reszegKorty: 0.22,     // ennyit ad egy korty (0–1)
  reszegKoccint: 0.3,
  reszegMax: 0.85,
  reszegLecseng: 0.022,  // /mp: ~35 mp alatt múlik el egy kupica
  reszegBillenes: 0.045, // rad: legnagyobb dőlés
  reszegLenges: 0.06,    // m: a kamera lengése
};

/** Szatirikus megjegyzések (a napló sávjába, ritkán). Nem reklám: a következmény mindig ott van. */
export const SZOVEG = {
  cigiKezd: ['Rágyújtottál. A tüdőd hálás. Nem.', 'Egy szál. Mint tegnap, meg tegnapelőtt.', 'Nagyapa is ezt szívta. Nagyapa köhög.'],
  cigiVege: ['A csikk a földön. A falu söprűje majd elintézi.', 'Elfogyott. Mint a költségvetés választás előtt.'],
  paliKezd: ['Egy kupica. Csak a kóstolás kedvéért.', 'Minőségellenőrzés. Ez munka.'],
  paliVege: ['Kiürült. A máj feljegyezte.', 'Üres a pohár. A nap még hosszú.'],
  koccint: ['Egészségedre! (Ez nem orvosi tanács.)', 'Koccintás. Ettől lesz közösségi élmény.', 'Fenékig! A határidőt majd holnap.'],
};
export const veletlen = t => t[Math.floor(Math.random() * t.length)];
