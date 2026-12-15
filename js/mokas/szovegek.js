// Kisüsti — a mókás réteg szövegei (2026-11-28). Hangnem (TERV-v5): a poén a hatóságon, a kiskirályokon és a
// pálinkán csattan; valós személy, etnikum, vallás, fogyatékosság nem céltábla. A részeg a pálinkán nevet, nem rajta nevetünk.
export const vel = t => t[Math.floor(Math.random() * t.length)];

// ------------------------------------------------------------------ visszajelzés a játékos tetteire
export const FOZES = [
  { min: 80, cim: 'NAGYAPA SÍRVA FAKADNA!', sor: ['Ettől a pénzügyőr is dalra fakad.', 'Ezt már múzeumban kéne tartani.', 'A szomszéd kutya is tisztelettel ugat.'] },
  { min: 60, cim: 'EZ MÁR PÁLINKA!', sor: ['Kovács bácsi bólintana. Kétszer.', 'A kocsmáros vizezni fogja, de akkor is.', 'Becsületes nedű.'] },
  { min: 40, cim: 'IHATÓ. HA MUSZÁJ.', sor: ['Fertőtlenítésre kiváló.', 'A polgármester sógora úgyis megveszi.', 'Nagyapa csak a bajuszát rágná.'] },
  { min: 0, cim: 'EZ LŐRE!', sor: ['Ezzel a traktort is be lehetne indítani.', 'A Hivatalnak küldd el, ők úgyis mindent lenyelnek.', 'A tyúkok is elfordulnak.'] },
];
export const KOMBO = ['', '', 'DUPLA!', 'TRIPLA!', 'HÁZHOZ MEGY A BIRODALOM!', 'FALUSI KISKIRÁLY!'];
export const ELADAS_SZO = ['KÖSZÖNÖM, FIAM!', 'MEHET A CSUPORBA!', 'EGÉSZSÉGÜNKRE!', 'BECSÜLETES ÜZLET!'];
export const CSINY_SZO = { csuzli: ['PITTY!', 'CSÍP!', 'TALÁLT!'], tojas: ['LOCCS!', 'PFUJ!', 'ZÁPTOJÁS!'], viz: ['SPRICC!', 'FÜRDŐ!'], dara: ['KOT-KOT!', 'TYÚKROHAM!'], tyuk: ['KOT-KOT!', 'TYÚKROHAM!'], petarda: ['BUMM!', 'DURR!'], papucs: ['CSATT!', 'VISSZAKAPTA!'] };
export const HIV_TALALAT = ['HIVATALOS SZEMÉLY!', 'A HIVATAL MEGSÉRTVE!', 'JEGYZŐKÖNYV-ÉRTÉKŰ!'];
export const BOTRANY = [[0, 'Pletyka'], [2.5, 'Kiabálnak'], [4, 'Telefonálnak!'], [6, 'Pocsai úton van!']];

// ------------------------------------------------------------------ falusi események
export const SZOMSZED = [
  ['PIIISTAAA! Füstöl a pajtád!', '…Ja, csak a pálinka? Akkor jó.', 'Viszek poharat!'],
  ['Hallod-e?! A pénzügyőr megint a kocsmában ebédel!', 'Ingyen. Mint mindig.', 'Most főzhetsz nyugodtan!'],
  ['Szomszéééd! Kölcsönadnád a demizsont?', 'A polgármester úr kérte.', 'Ő is „csak gyógyszernek” issza.'],
  ['Nem írom fel, ami a pajtában bugyog!', 'Csak kérdezem…', 'Mennyiért adod?'],
];
export const RESZEG = {
  jon: ['Jó napot, kútnak! Hik!', 'Csak egy pohár vizet kérnék… hik… inni nem iszok.'],
  enekel: ['♪ Szilvafa, szilvafa, ágadon a pénzügyőr… ♪', '♪ Két kupica, három kupica, a negyediket a Hivatal fizeti… ♪', '♪ Ó, te drága kisüst… hik… ♪'],
  alszik: ['Zzz… csak pihentetem a szemem… zzz', 'Zzz… adóbevallás… zzz…'],
  ebred: ['Nem vagyok részeg! Csak vízszintes.', 'Ki az? A Hivatal? Nem vagyok itthon!', 'Mennyi az idő? Kupica után vagy előtt?'],
  hala: ['Köszönöm, fiam. Itt egy titok: nagyapád az első csöppet mindig kiöntötte. A pénzügyőrnek.', 'Ha rendes vagy, megsúgom: a kocsmáros kétszer annyit fizet a jóért. Csak sose mondja.'],
};
export const POSTAS = {
  jon: ['Csrrr-csrrr! Posta!', 'Félre az útból, hivatalos levél!'],
  esik: ['AJJAJ!', 'A KÁTYÚ!', 'JAJ, A DEREKAM!'],
  fekszik: ['Ez a kátyú 1987 óta itt van!', 'A polgármester minden választás előtt fehérre festi.'],
  felall: ['Na, köszönöm. Maga rendes ember.', 'Ezt a levelet hozom magának… a Hivataltól.'],
  maga: ['Na, megvagyok. Senki nem segít ebben a faluban.', 'Majd írok egy panaszlevelet. Magamnak kézbesítem.'],
  level: ['„Tisztelt Lakos! A pálinkafőzés tilos. Mellékelten küldjük a pénzügyőr kedvenc receptjét.”', '„Felszólítás: a kátyúért a lakosság felel. Aláírás: a Polgármester (kátyúellenes biztos).”', '„Értesítjük, hogy ebben a hónapban nem razziázunk. Kivéve, ha szomjasak leszünk.”'],
};
export const BEMONDO = [
  'A Polgármesteri Hivatal értesíti a lakosságot: a pálinkafőzés szigorúan tilos. A polgármester úr névnapi fogadására mindenki hozzon magával egy üveggel.',
  'Elveszett egy pénzügyőr. Ismertetőjele: szigorú, és szilvaszagú. A becsületes megtaláló tartsa meg.',
  'Felhívjuk a figyelmet: aki a kocsmában adót emleget, az fizeti a következő kört.',
  'A Hivatal közli: a kátyú nem kátyú, hanem forgalomlassító műtárgy. Átadása jövő héten, szalagátvágással.',
  'Holnap reggel nyolctól vízszünet. A pálinkát ez nem érinti.',
  'A községi tanács ülésén elfogadták: a polgármester sógora mostantól hivatalos kóstoló.',
  // D-topshelf-20261129-02: a szatíra a Hivatalon csattan (a túlbuzgó rendeleten), nem a lakókon
  'A Polgármesteri Hivatal közli: a szivárvány közterületen engedélyköteles. A kérelmet eső után tizenöt percen belül kell beadni a kettes ablaknál. A tegnapi szivárványt a Hivatal elkobozta, megtekinthető a polgármester garázsában.',
  'A Hivatal emlékezteti a lakosságot: Kisüstfalva hagyományos értékrendű község. A hagyományos értékrend részleteit a polgármester minden választás előtt újra kitalálja.',
];
export const TYUKROHAM = ['Kovácsné tyúkjai megint átszöktek!', 'A tyúkok megérezték a cefrét!'];

// ------------------------------------------------------------------ kihívások
export const KIHIVAS_CIM = 'KIHÍVÁS';
