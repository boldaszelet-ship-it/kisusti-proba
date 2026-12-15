// Kisüsti — horgászat: halak, kacatok, árak, szövegek. Tiszta adat (DOM és THREE nélkül): a sim (sim/horgaszat.js) is ezt
// olvassa, hogy a host ugyanazzal a táblával ellenőrizze a fogást és fizessen.
//
// Eloszlás: a súly (kg) = min + (max − min) · r^HAL.ferde, ahol r egyenletes — a kis hal gyakori, a rekord ritka.
// A súly (w) a fogás valószínűsége; a napszak és az időjárás szorozza (szorzo()).

/** A négy hal és a kacatok. ar: Ft/kg (a halőr felvásárlási ára — lásd SZOVEG.elad), ero: a fárasztás húzóereje 0–1. */
export const HALAK = {
  keszeg: { nev: 'keszeg', nevNagy: 'Dévérkeszeg', min: 0.15, max: 1.6, ferde: 2.2, w: 55, ar: 900, ero: 0.38, kitartas: 5, szin: [0.72, 0.7, 0.62], hossz: 0.32 },
  ponty: { nev: 'ponty', nevNagy: 'Ponty', min: 0.9, max: 14, ferde: 2.8, w: 27, ar: 1700, ero: 0.62, kitartas: 10, szin: [0.55, 0.45, 0.22], hossz: 0.55 },
  csuka: { nev: 'csuka', nevNagy: 'Csuka', min: 0.8, max: 9, ferde: 2.6, w: 9, ar: 2300, ero: 0.78, kitartas: 8, szin: [0.38, 0.45, 0.28], hossz: 0.75 },
  harcsa: { nev: 'harcsa', nevNagy: 'Harcsa', min: 4, max: 62, ferde: 3.2, w: 2.2, ar: 1900, ero: 1.0, kitartas: 18, szin: [0.25, 0.24, 0.22], hossz: 1.3 },
};
/** Kacatok: a fenékről jönnek fel, nem húznak, csak nehezek. ar: darabár (Ft) — ami 0, az nem eladható. */
export const KACATOK = {
  gumicsizma: { nev: 'gumicsizma', nevNagy: 'Gumicsizma (bal)', w: 3.2, kg: 1.4, ar: 0 },
  kerekpar: { nev: 'kerékpár', nevNagy: 'Kerékpár', w: 1.1, kg: 14, ar: 1500 },
  jegyzokonyv: { nev: 'jegyzőkönyv', nevNagy: 'Pénzügyőri jegyzőkönyv', w: 1.6, kg: 0.2, ar: 0 },
  projekttabla: { nev: 'projekttábla', nevNagy: 'Uniós projekttábla', w: 0.6, kg: 6, ar: 800 },
};
export const HAL = {
  jegyAr: 3000,              // Ft: napijegy (a halőr bódéjában)
  birsag: 15000,             // Ft: jegy nélkül, ha több mint egy hal van a szákban
  szakMax: 14,               // ennyi hal fér a szákba
  halaszleMinKg: 1.5,        // ennyi hal kell egy bogrács halászléhez
  halaszleKgAdag: 0.55,      // kg hal / adag
  halaszleAdagAr: 1400,      // Ft/adag a halőrnél (a polgármester disznótorára veszi)
  halaszleMax: 30,
  jegyzokonyvGyanu: -12,     // a pénzügyőr figyelme (sim hatGyanu): az elázott jegyzőkönyvvel eltűnik egy ügy
};

/** A napszak és az időjárás szorzója a kapás gyorsaságára (nagyobb = gyorsabban kap). ora: 0–24, ido: {eso, kod}. */
export function kapasSzorzo(ora, ido = {}) {
  let k = 1;
  if ((ora >= 4.5 && ora < 8.5) || (ora >= 18 && ora < 21.5)) k *= 1.7;      // hajnal és alkony: a legjobb
  else if (ora >= 11 && ora < 15.5) k *= 0.7;                                  // déli hőség: lusta a hal
  else if (ora >= 21.5 || ora < 4.5) k *= 0.9;                                 // éjjel: a harcsa ideje
  k *= 1 + 0.75 * (ido.eso || 0);                                              // esőben a víz oxigéndús, a hal kapós
  k *= 1 + 0.4 * (ido.kod || 0);                                               // ködben a hal nem lát a partra
  return k;
}
/** A fajták súlya a napszak és az időjárás szerint. */
export function fajtaSulyok(ora, ido = {}, tav = 10) {
  const ej = ora >= 21.5 || ora < 4.5, hajnal = ora >= 4.5 && ora < 8.5, alkony = ora >= 18 && ora < 21.5;
  const tavK = Math.min(1.6, 0.6 + tav / 9);   // messzebb dobva nagyobb hal (a dobás 3–13 m)
  const w = {
    keszeg: HALAK.keszeg.w * (ej ? 0.6 : 1) / tavK,
    ponty: HALAK.ponty.w * (hajnal || alkony ? 1.3 : 1) * tavK,
    csuka: HALAK.csuka.w * (hajnal ? 1.8 : 1) * (1 + (ido.eso || 0) * 0.8) * tavK,
    harcsa: HALAK.harcsa.w * (ej ? 4.5 : 1) * (1 + (ido.eso || 0)) * tavK * tavK,
  };
  for (const [k, v] of Object.entries(KACATOK)) w[k] = v.w;
  return w;
}
/** Súly sorsolása (r: 0–1 egyenletes). */
export function sulySorsol(fajta, r) {
  const H = HALAK[fajta]; if (!H) return KACATOK[fajta]?.kg || 1;
  return Math.round((H.min + (H.max - H.min) * Math.pow(r, H.ferde)) * 100) / 100;
}
export const kacat = id => !!KACATOK[id];
export const nevNagy = id => (HALAK[id] || KACATOK[id])?.nevNagy || id;
/** 4,2 kg / 85 dkg */
export function sulySzoveg(kg) {
  if (kg < 1) return `${Math.round(kg * 100)} dkg`;
  return `${kg.toFixed(kg < 10 ? 1 : 0).replace('.', ',')} kg`;
}

const v = a => a[Math.floor(Math.random() * a.length)];
export const veletlen = v;

/** A szövegek. A poén a hatalmon csattan: a halőr egy személyben jegypénztár, felvásárló és hatóság. */
export const SZOVEG = {
  botElo: ['Előveszed nagyapa üvegszálas botját. A nyelén még ott a ragtapasz 1987-ből.', 'Bot elő. A damil rendben, a horog hegyes, a csali zsemlebél.'],
  dobasTipp: 'Tartsd nyomva (bal klikk / RT), engedd el: dobás. Messzebb a nagyobb hal.',
  nincsViz: 'Innen nem éred el a vizet. Menj ki a stég végére.',
  kapasVar: ['Az úszó nyugodtan ül a vízen.', 'Csend. Valahol brekeg egy béka.', 'A szitakötő az úszóra száll, aztán meggondolja magát.'],
  piszkal: ['Valami piszkálja.', 'Megbillent az úszó…', 'Kóstolgatja.'],
  kapas: 'KAPÁS! Vágj be! (bal klikk / RT)',
  lekeste: ['Lekésted. A csali elfogyott, a hal jóllakott.', 'Üres horog. Ez a hal okosabb nálad.', 'Elúszott. Holnap a kocsmában ez már kétkilós lesz.'],
  farad: 'Tekerj (nyomva tartva), engedj, ha feszül! Ha piros a sáv, elszakad.',
  szakadt: ['PATT. Elszakadt a damil. A hal most egy horoggal gazdagabb.', 'Elszakadt. Ezt a halat most egész életedben mesélni fogod.', 'Elvitte. Biztos harcsa volt. Legalább húszkilós. Harminc.'],
  elvitte: 'Kiengedte az összes zsinórt, és elúszott vele.',
  fogas: {
    keszeg: ['Keszeg. A halászléhez alap, a dicsekvéshez kevés.', 'Szép tenyeres keszeg.'],
    ponty: ['Ponty! Szép bajuszos, mint a polgármester.', 'Ponty. Ezt már le lehet fotózni.'],
    csuka: ['Csuka! Fogai vannak, mint egy végrehajtónak.', 'Csuka. Vigyázz az ujjadra.'],
    harcsa: ['HARCSA! Ekkorát utoljára a Hírmondó címlapján láttál.', 'Harcsa. A stég megremeg, a falu holnap erről beszél.'],
    gumicsizma: ['Egy bal gumicsizma. A jobb biztos a túlparton van, egy másik horgásznál.', 'Gumicsizma. 42-es, még vízálló is lenne, ha nem lenne tele vízzel.'],
    kerekpar: ['Egy kerékpár. A vázán leltári szám: „Pénzügyőrség, szolgálati”. Ezt keresték tavaly óta.', 'Kerékpár! A kosarában egy üres demizson. A MÉH-telep megveszi.'],
    jegyzokonyv: ['Egy elázott jegyzőkönyv. Rajta a pénzügyőr kézírása: „Lefoglalt pálinka: 40 l… (elfolyt)”. A tinta szétfolyt, az ügy is. A pénzügyőr figyelme csökkent.', 'Pénzügyőri jegyzőkönyv, vízzel átitatva. A „bizonyíték” rovat olvashatatlan. Valaki nagyon szerette volna, hogy elvesszen.'],
    projekttabla: ['Uniós projekttábla: „Holtág-revitalizáció, 2014–2020. Megvalósult.” Hát, most már tényleg a vízben van.', 'Egy projekttábla. A „Fenntartási időszak” sor alatt csak iszap.'],
  },
  rekord: (nev, h, kg) => `${nev} fogta a nagyobbat: ${h}, ${kg}!`,
  sajatRekord: (h, kg) => `Ma a tiéd a legnagyobb: ${h}, ${kg}!`,
  halor: {
    jegyVan: ['Jegy rendben. Kellemes horgászást — és ha harcsát fog, szóljon, a sógorom megveszi.', 'Na, ez így szabályos. A szabályos horgászt én nagyon tisztelem. Ritka.'],
    csakEgy: ['— Csak egyet vittem, biztos úr. — Na jó. Ezt az egyet akkor elkobzom. A családomnak. Hivatalból.', '— Csak egyet vittem. — Egyet? Az nem lopás, az kóstoló. Ide vele, majd én megkóstolom.'],
    birsag: ['Jegy nélkül? Ez orvhorgászat! Bírság, és a szák az enyém. Mármint a hatóságé. Mármint az enyém.', 'Szóval jegy nincs, hal van. Bírság, elkobzás. A polgármester sógora hálóval jár ide, de neki engedélye van. Szóban.'],
    nincsHal: ['Jegy nélkül horgászik? Ha fog valamit, visszajövök. Addig ez csak csali-áztatás.'],
    jegy: ['Napijegy, háromezer. Számla? Minek a számla, megbízunk egymásban.', 'Tessék a jegy. A pecsét kicsit elmosódott, de én tudom, hogy érvényes.'],
    elad: (n, ft) => `A halőr átveszi: ${n}, ${ft}. „A piacon a duplájáért adom tovább. Az a hivatalos ár.”`,
    halaszle: 'A halászlét is viszi: „A polgármester disznótorára. Halászlé a disznótoron — protokoll.”',
    ures: 'A szákod üres. A halőr részvéttel bólint: „A víz nem bolt.”',
  },
  konyha: {
    keves: 'Ennyi halból nem jön ki egy bogrács. Legalább másfél kiló kell.',
    fott: (adag) => `Halászlé: ${adag} adag. Paprika, ponty, türelem. Nagyapa receptje szerint, csak most nem kiabál senki, hogy kevés a paprika.`,
  },
};
