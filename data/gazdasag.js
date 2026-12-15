// Kisüsti v5 — a birodalom gazdasági adatai: tárgyak, munkaállomások, receptek, üzletágak, vevőkörök, hatóságok,
// és a karakteralkotó árnyalatainak hatósági paraméterei. Tiszta adat; a logika a game/sim/raktar.js, uzletag.js, hatosag.js.
// Az azonosítók (id) szerződés: a UI (C menet) és a világ (A menet) ezekre hivatkozik. Átnevezni nem, finomítani szabad.
// A szövegek ideiglenesek: az F menet (szatíra és szöveg) átírhatja őket, az id-k maradnak.

// ------------------------------------------------------------------ helyszínek a meglévő úthálón (regions.js NODES)
/** Az új üzletágak helyei. Új csomópont nincs: a határ a Fő út keleti vége, az erdő a szőlőhegyi út mentén. */
export const HELYSZINEK = {
  hatar:    { nev: 'Határátkelő (a Fő út keleti vége)', node: 'fout_k',   pos: [720, 16.5] },
  trafik:   { nev: 'Trafik a határ túloldalán',         node: 'fout_k',   pos: [735, 22] },
  erdo:     { nev: 'Az „állami” erdő',                   node: 'hegy_ut1', pos: [-120, -110] },
  piacter:  { nev: 'Piactér (Kisüstfalva)',              node: 'falu_kp',  pos: [245, 30] },
  megallo:  { nev: 'Buszmegálló (Kisüstfalva)',          node: 'falu_kp',  pos: [222, 24] },
  kocsma:   { nev: 'A Rozsdás Kancsó',                   node: 'falu_kp',  pos: [213, 6.4] },
  felveg:   { nev: 'Felvégi utca',                       node: 'felveg_kp', pos: [230, -190] },
  nagypiac: { nev: 'Nagypiac (Kisváros)',                node: 'kv_kp',    pos: [548, 285.6] },
  hivatal:  { nev: 'A Hivatal 2. emelete',               node: 'kv_kp',    pos: [530, 262] },
  diszkont: { nev: 'Diszkont a kisvárosban',             node: 'kv_be',    pos: [478, 132] },
};

// ------------------------------------------------------------------ tárgyak
/** kat: 'alapanyag' | 'termek' | 'eszkoz' | 'irat'. suly kg/db, halom = egy rekeszben legfeljebb.
 *  tiltott: melyik hatóság kobozza el, ha meglátja ('cigi' | 'fa' | null). hamis: az élelmiszer-ellenőr bírságolja.
 *  ar: beszerzési ár (ha bolt árulja). eladhato: false = nem vehet meg senki (irat, utalvány). */
export const TARGYAK = {
  karton_cigi:   { nev: 'Karton cigaretta (határon túli)', kat: 'alapanyag', suly: 0.25, halom: 10, tiltott: 'cigi', doboz: 10, ar: 4500 },
  doboz_cigi:    { nev: 'Doboz cigaretta, zárjegy nélkül', kat: 'termek', suly: 0.025, halom: 50, tiltott: 'cigi', doboz: 1 },
  deszka:        { nev: 'Deszka', kat: 'alapanyag', suly: 2, halom: 10, ar: 1500 },
  csavar:        { nev: 'Doboz csavar', kat: 'alapanyag', suly: 0.5, halom: 10, ar: 800 },
  rejtett_rekesz:{ nev: 'Rejtett rekesz (a csomagtartó alá)', kat: 'eszkoz', suly: 15, halom: 1 },
  benzin:        { nev: 'Kanna benzin (5 l)', kat: 'alapanyag', suly: 4, halom: 4, ar: 3200 },
  motorfuresz:   { nev: 'Motorfűrész, nagyapáé', kat: 'eszkoz', suly: 6, halom: 1 },
  ronk:          { nev: 'Rönk az „állami” erdőből', kat: 'alapanyag', suly: 40, halom: 5, tiltott: 'fa' },
  kaloda:        { nev: 'Kaloda hasított tűzifa', kat: 'termek', suly: 60, halom: 4, tiltott: 'fa' },
  szallitolevel: { nev: 'Szállítólevél (kitöltve, hihetően)', kat: 'irat', suly: 0, halom: 50, eladhato: false },
  papir:         { nev: 'Csomag irodai papír', kat: 'alapanyag', suly: 2.5, halom: 10, ar: 1900 },
  pecset:        { nev: 'Gumibélyegző: Agro-Turisztikai Kft.', kat: 'eszkoz', suly: 0.2, halom: 1 },
  lekvar_vodor:  { nev: 'Vödör bolti lekvár (5 kg)', kat: 'alapanyag', suly: 5.2, halom: 6, ar: 5800 },
  akacmez_kanna: { nev: 'Kanna akácméz (5 kg)', kat: 'alapanyag', suly: 5.3, halom: 6, ar: 14000 },
  cukorszirup:   { nev: 'Kanna cukorszirup (5 kg)', kat: 'alapanyag', suly: 5.2, halom: 6, ar: 2400 },
  befottes_uveg: { nev: 'Befőttesüveg', kat: 'alapanyag', suly: 0.25, halom: 24, ar: 120 },
  bio_cimke:     { nev: '„BIO” címke, kézzel írt hatású', kat: 'alapanyag', suly: 0, halom: 100, ar: 40 },
  kockas_textil: { nev: 'Kockás textil az üveg tetejére', kat: 'alapanyag', suly: 0, halom: 100, ar: 30 },
  bio_lekvar:    { nev: '„Nagymama bio lekvárja”', kat: 'termek', suly: 0.6, halom: 12 },
  tiszta_mez:    { nev: 'Termelői akácméz', kat: 'termek', suly: 0.6, halom: 12 },
  hazi_mez:      { nev: '„Házi” akácméz (nyújtva)', kat: 'termek', suly: 0.6, halom: 12, hamis: true },
  sor_hordo:     { nev: 'Hordó sör (50 l)', kat: 'alapanyag', suly: 55, halom: 1, ar: 26000 },
  korso:         { nev: 'Korsó csapolt sör', kat: 'termek', suly: 0.5, halom: 100 },
  feles:         { nev: 'Feles házi pálinka, kimérve', kat: 'termek', suly: 0.05, halom: 100 },
  arajanlat:     { nev: 'Árajánlat a Haver Bt.-től', kat: 'irat', suly: 0, halom: 20, ar: 40000, eladhato: false },
  fotodok:       { nev: 'Fotódokumentáció a „fejlesztésről”', kat: 'irat', suly: 0.2, halom: 5, eladhato: false },
  dosszie:       { nev: 'Pályázati dosszié (spirálozva)', kat: 'irat', suly: 3, halom: 5 },
  utalvany:      { nev: 'Hivatali Bocsánatkérő Utalvány', kat: 'irat', suly: 0, halom: 5, eladhato: false },
};
/** A pálinka nem tárgy, hanem tétel (s.tetelek): a leltár literenként egy „palinka” sorként mutatja (1 l ≈ 1,2 kg üveggel). */
export const PALINKA_SULY = 1.2;

// ------------------------------------------------------------------ helyek és rakterek
/** A játékosnál lévő hely: rekesz (rács-cella) és súly. A jármű a sajátját adja hozzá ('jarmu'), a rejtett rekesz külön ('rekesz'). */
export const NALAD = { rekesz: 10, kg: 25 };
/** Járművenként: rekesz, kg, rejtettKg (a beszerelt rejtett rekesz mérete). Ismeretlen jármű: a 'kocka' sora. */
export const RAKTER = {
  gyalog:  { rekesz: 0,  kg: 0,    rejtettKg: 0 },
  bicikli: { rekesz: 2,  kg: 15,   rejtettKg: 0 },
  kocka:   { rekesz: 12, kg: 300,  rejtettKg: 20 },
  traktor: { rekesz: 24, kg: 1500, rejtettKg: 60 },
  furgon:  { rekesz: 30, kg: 900,  rejtettKg: 80 },
};
/** Ingatlanonként a kamra (szem előtt) mérete; a rejtek a PROPERTIES.rejtek (l = kg-egyenérték). */
export const KAMRA = { tanya: { rekesz: 40, kg: 1500 }, preshaz: { rekesz: 40, kg: 2000 }, major: { rekesz: 80, kg: 8000 }, pince: { rekesz: 60, kg: 4000 } };
/** Az üzlethelyiségek raktára (a kocsma pincéje). */
export const UZLETRAKTAR = { kocsma: { rekesz: 30, kg: 800 } };

// ------------------------------------------------------------------ boltok (a UI ellenőrzi, hogy a játékos ott áll-e)
/** uzletag: csak a nyitott üzletágnak árul (a trafikos csak a „haver” ismerősének ad el kartont). */
export const BOLTOK = {
  trafik:    { nev: 'Trafik a határ túloldalán', helyszin: 'trafik', arul: ['karton_cigi'], uzletag: 'cigi' },
  gazdabolt: { nev: 'Gazdabolt', helyszin: 'piacter', arul: ['deszka', 'csavar', 'benzin', 'befottes_uveg', 'bio_cimke', 'kockas_textil', 'papir'] },
  diszkont:  { nev: 'Diszkont', helyszin: 'diszkont', arul: ['lekvar_vodor', 'cukorszirup', 'befottes_uveg', 'papir'] },
  mehesz:    { nev: 'A méhész', helyszin: 'felveg', arul: ['akacmez_kanna'], uzletag: 'lekvar' },
  nagyker:   { nev: 'Italnagyker (kisváros)', helyszin: 'nagypiac', arul: ['sor_hordo'], uzletag: 'kocsma' },
  haver_bt:  { nev: 'Haver Bt. (ajánlatot ad bármire)', helyszin: 'hivatal', arul: ['arajanlat'], uzletag: 'palyazat' },
};

// ------------------------------------------------------------------ munkaállomások
/** hol: 'kezben' (bárhol, a nálad lévőből) | 'prop' (ingatlanra építhető, a kamrából és a nálad lévőből dolgozik)
 *  | 'helyszin:<id>' (csak ott, a nálad lévőből) | 'uzlet:<id>' (az üzlet raktárából). ar: építés ára; anyag: építéshez tárgy. */
export const ALLOMASOK = {
  kezben:          { nev: 'Kézben', uzletag: null, hol: 'kezben', ar: 0 },
  ust:             { nev: 'Pálinkafőző üst', uzletag: 'palinka', hol: 'prop', ar: 0, sajatApi: true, leiras: 'A pálinka saját API-n megy: fillBarrel, startStill, bottle (SIM-API.md).' },
  muhely:          { nev: 'Barkácsműhely a pajtában', uzletag: 'cigi', hol: 'prop', ar: 25000 },
  erdo:            { nev: 'Vágás az erdőben', uzletag: 'fa', hol: 'helyszin:erdo', ar: 0 },
  fureszbak:       { nev: 'Fűrészbak és hasítótőke', uzletag: 'fa', hol: 'prop', ar: 30000 },
  befozo:          { nev: 'Nyári konyha, nagy lábas', uzletag: 'lekvar', hol: 'prop', ar: 45000 },
  pult:            { nev: 'A kocsma pultja', uzletag: 'kocsma', hol: 'uzlet:kocsma', ar: 0 },
  iroasztal:       { nev: 'Íróasztal laptoppal', uzletag: null, hol: 'prop', ar: 60000, leiras: 'Szállítólevél (fa, 2. szint) és pályázat.' },
  latogatokozpont: { nev: '„Agroturisztikai Látogatóközpont” (tábla, három pad)', uzletag: 'palyazat', hol: 'prop', ar: 250000, anyag: { kaloda: 4, deszka: 10 },
    leiras: 'A helyszíni ellenőrzéskor ennek kell állnia. Hogy bárki látogatná, az nem feltétel.' },
};

// ------------------------------------------------------------------ receptek
/** be: elfogyó tárgyak; kell: szükséges, el nem fogyó eszköz; ki: termék; ido: játékperc.
 *  palinkaL: ennyi liter pálinka fogy a tételekből (a nálad lévő, aztán a kamra, a legkisebb értékű elöl).
 *  gyanu: {hatosag, v, ejjel?}: a művelet ennyivel növeli az adott hatóság figyelmét. szint: az üzletág ennyiedik szintjén nyílik. */
/** Az állomáson futó receptek ideje az üzletág szintjén (1., 2., 3.): a fejlesztés gyorsabb gyártást ad. Kézben és helyszínen nem gyorsul. */
export const SZINT_TEMPO = [1, 0.6, 0.4];

export const RECEPTEK = {
  kibontas:      { nev: 'Karton kibontása', uzletag: 'cigi', allomas: 'kezben', be: { karton_cigi: 1 }, ki: { doboz_cigi: 10 }, ido: 5 },
  rekesz:        { nev: 'Rejtett rekesz ácsolása', uzletag: 'cigi', allomas: 'muhely', be: { deszka: 4, csavar: 1 }, ki: { rejtett_rekesz: 1 }, ido: 180 },
  favagas:       { nev: 'Fát vágni (csendben)', uzletag: 'fa', allomas: 'erdo', be: { benzin: 1 }, kell: ['motorfuresz'], ki: { ronk: 4 }, ido: 120,
    gyanu: { hatosag: 'erdesz', v: 16, ejjel: 5 } },
  hasitas:       { nev: 'Rönk hasítása kalodába', uzletag: 'fa', allomas: 'fureszbak', be: { ronk: 1 }, ki: { kaloda: 2 }, ido: 60 },
  szallitolevel: { nev: 'Szállítólevél kitöltése', uzletag: 'fa', allomas: 'iroasztal', be: { papir: 1 }, ki: { szallitolevel: 10 }, ido: 45, szint: 2 },
  bio_lekvar:    { nev: '„Bio” lekvár üvegezése', uzletag: 'lekvar', allomas: 'befozo', be: { lekvar_vodor: 1, befottes_uveg: 8, bio_cimke: 8, kockas_textil: 8 }, ki: { bio_lekvar: 8 }, ido: 90 },
  tiszta_mez:    { nev: 'Méz üvegezése', uzletag: 'lekvar', allomas: 'befozo', be: { akacmez_kanna: 1, befottes_uveg: 8, bio_cimke: 8 }, ki: { tiszta_mez: 8 }, ido: 40 },
  hazi_mez:      { nev: 'Méz „nyújtása” cukorsziruppal', uzletag: 'lekvar', allomas: 'befozo', be: { akacmez_kanna: 1, cukorszirup: 1, befottes_uveg: 16, bio_cimke: 16 }, ki: { hazi_mez: 16 }, ido: 60,
    gyanu: { hatosag: 'elelmiszer', v: 4 }, szint: 2 },
  csapolas:      { nev: 'Hordó csapra verése', uzletag: 'kocsma', allomas: 'pult', be: { sor_hordo: 1 }, ki: { korso: 100 }, ido: 20 },
  kimeres:       { nev: 'Pálinka kimérése felesekbe', uzletag: 'kocsma', allomas: 'pult', be: {}, palinkaL: 1, ki: { feles: 20 }, ido: 10 },
  fotodok:       { nev: 'Fotózás a „fejlesztésről”', uzletag: 'palyazat', allomas: 'latogatokozpont', be: { bio_lekvar: 6, kaloda: 1 }, ki: { fotodok: 1 }, ido: 120 },
  dosszie:       { nev: 'Pályázat megírása', uzletag: 'palyazat', allomas: 'iroasztal', be: { arajanlat: 3, fotodok: 1, papir: 2 }, kell: ['pecset'], ki: { dosszie: 1 }, ido: 480,
    gyanu: { hatosag: 'unios', v: 12 } },
};

// ------------------------------------------------------------------ üzletágak
/** rank: a rang-index (RANGOK), amitől nyitható. nyitasAr: a nyitás ára (készpénz), ezért kapod: allomasok (a tanyára épül), targyak.
 *  feltetel: más üzletág szintje vagy megvett front. szintek[i]: az i+1. szinthez kell forgalom (az üzletág eddigi bevétele, Ft) és ar.
 *  A szint a vevőkörök keresletét és árát emeli (VEVOKOROK.kereslet[szint-1]). */
export const UZLETAGAK = {
  palinka:  { nev: 'Pálinka', rank: 0, nyitasAr: 0, hatosag: 'penzugyor', alap: true,
    leiras: 'Nagyapa üstje. Gyümölcs, cefre, főzés, palack, vevő.', kockazat: 'Füst, szem előtt hagyott üveg, sok áru az úton.' },
  lekvar:   { nev: '„Bio” lekvár és méz', rank: 1, nyitasAr: 60000, hatosag: 'elelmiszer', allomasok: ['befozo'],
    leiras: 'Bolti lekvár, kockás kendő, kézzel írt címke. A városiak dupláját fizetik.', kockazat: 'A nyújtott mézet az élelmiszer-ellenőr kiszagolja.',
    szintek: [{}, { forgalom: 1400000, ar: 300000, nev: 'Stand a nagypiacon' }, { forgalom: 12000000, ar: 1200000, nev: '„Manufaktúra” felirat' }] },
  fa:       { nev: 'Fusi tűzifa', rank: 1, nyitasAr: 90000, hatosag: 'erdesz', allomasok: ['fureszbak'], targyak: { motorfuresz: 1, benzin: 2 },
    leiras: 'Éjjel az „állami” erdőben, nappal a nyugdíjasoknál.', kockazat: 'Az erdész nappal hallja a fűrészt; szállítólevél nélkül a rendőr is kérdez.',
    szintek: [{}, { forgalom: 1000000, ar: 350000, nev: 'Fuvaros sógor' }, { forgalom: 6500000, ar: 1400000, nev: 'Saját „erdőgazdálkodás”' }] },
  cigi:     { nev: 'Cigaretta a határon túlról', rank: 2, nyitasAr: 120000, hatosag: 'hataror', allomasok: ['muhely'], targyak: { deszka: 4, csavar: 1 },
    leiras: 'Át a határon, karton a rekeszben, doboz a buszmegállóban.', kockazat: 'A határőr átkeléskor néz; két karton fölött a látható elvész.',
    szintek: [{}, { forgalom: 1700000, ar: 400000, nev: 'A kocsma teraszán is' }, { forgalom: 11000000, ar: 1600000, nev: 'Nagyban a trafik hátsó ajtaján' }] },
  kocsma:   { nev: 'Falusi kocsma (front)', rank: 2, nyitasAr: 0, hatosag: 'nav', feltetelFront: 'kocsma', allomasok: [],
    leiras: 'A Rozsdás Kancsó: sör, feles, és a pénz, ami tisztán jön ki.', kockazat: 'Ha többet mosol, mint amennyit a pult elhihetően forgalmaz, a NAV kérdez.',
    szintek: [{}, { forgalom: 1800000, ar: 600000, nev: 'Új pult, karaoke' }, { forgalom: 10000000, ar: 2400000, nev: 'Rendezvényterem (lakodalom, tor)' }] },
  palyazat: { nev: 'Uniós pályázat', rank: 4, nyitasAr: 300000, hatosag: 'unios', feltetel: { lekvar: 1, fa: 1 }, allomasok: ['iroasztal'], targyak: { pecset: 1 },
    leiras: 'Agroturisztikai fejlesztés, papíron. A szatíra az intézményen csattan.', kockazat: 'Helyszíni ellenőrzés: ha nincs látogatóközpont, vissza kell fizetni.',
    szintek: [{}, { forgalom: 6000000, ar: 1600000, nev: 'Pályázatíró ismerős' }, { forgalom: 20000000, ar: 4000000, nev: 'Konzorcium a polgármester sógorával' }] },
};

// ------------------------------------------------------------------ vevőkörök
/** veszi: {tárgy: alapár}. kereslet[szint-1]: db/nap (folyamatosan pótlódik, legfeljebb plafon napnyi gyűlik).
 *  arSzorzo[szint-1]: az ár szorzója. minSzint: ettől a szinttől vásárol. automata: az üzlet raktárából magától fogy (a kocsma).
 *  kifizetesNap: a pénz ennyi nap múlva jön (a pályázat). Az ár a telítettséggel csökken: × (0,8 + 0,2 × készlet/plafon). */
export const VEVOKOROK = {
  cigi_megallo: { nev: 'Munkások a buszmegállóban', uzletag: 'cigi', helyszin: 'megallo', veszi: { doboz_cigi: 2000 }, kereslet: [40, 70, 110], plafon: 1.5 },
  cigi_terasz:  { nev: 'A kocsma teraszán', uzletag: 'cigi', helyszin: 'kocsma', veszi: { doboz_cigi: 2200 }, kereslet: [0, 40, 70], minSzint: 2, plafon: 1.5 },
  cigi_trafik:  { nev: 'A kisvárosi trafik hátsó ajtaja', uzletag: 'cigi', helyszin: 'nagypiac', veszi: { karton_cigi: 19000 }, kereslet: [0, 0, 12], minSzint: 3, plafon: 2 },
  fa_felveg:    { nev: 'Felvégi nyugdíjasok', uzletag: 'fa', helyszin: 'felveg', veszi: { kaloda: 24000 }, kereslet: [4, 8, 12], plafon: 2 },
  fa_kemence:   { nev: 'A falusi kemencések és a pék', uzletag: 'fa', helyszin: 'piacter', veszi: { kaloda: 27000 }, kereslet: [0, 5, 10], minSzint: 2, plafon: 2 },
  lekvar_piac:  { nev: 'Szombatos vevők a piactéren', uzletag: 'lekvar', helyszin: 'piacter', veszi: { bio_lekvar: 3800, tiszta_mez: 5200, hazi_mez: 5200 }, kereslet: [20, 36, 56], plafon: 1.5 },
  lekvar_varos: { nev: 'Bio-érzékeny városiak a nagypiacon', uzletag: 'lekvar', helyszin: 'nagypiac', veszi: { bio_lekvar: 6800, tiszta_mez: 8400, hazi_mez: 8400 }, kereslet: [0, 28, 50], minSzint: 2, plafon: 1.5 },
  kocsma_vendeg:{ nev: 'A Rozsdás Kancsó törzsvendégei', uzletag: 'kocsma', helyszin: 'kocsma', veszi: { korso: 1100, feles: 900 }, kereslet: [120, 220, 360], automata: true, plafon: 1 },
  unios_iroda:  { nev: 'Regionális Fejlesztési Ügynökség', uzletag: 'palyazat', helyszin: 'hivatal', veszi: { dosszie: 1300000 }, kereslet: [1 / 7, 1 / 5, 1 / 4], arSzorzo: [1, 1.35, 1.7],
    kifizetesNap: 5, plafon: 10 },
};

// ------------------------------------------------------------------ hatóságok
/** A pénzügyőr a meglévő torveny.js (régiónkénti gyanú); a többi egy országos figyelem-mérő (0–100).
 *  csokkenNap: naponta ennyit felejt. birsag: alap + egység (db, kaloda vagy Ft-arány). */
export const HATOSAGOK = {
  penzugyor:  { nev: 'Pénzügyőr', uzletag: 'palinka', meglevo: true },
  rendor:     { nev: 'Körzeti megbízott', uzletag: null, csokkenNap: 15, igazoltatasOra: 0.035, igazoltatasPerc: 20,
    leiras: 'Úton igazoltat. Ha nincs nálad semmi, az is húsz perc.' },
  hataror:    { nev: 'Határőr', uzletag: 'cigi', csokkenNap: 12, atkelesEsely: 0.22, vammentesDoboz: 20, birsag: { alap: 40000, doboz: 2500 } },
  erdesz:     { nev: 'Az erdész', uzletag: 'fa', csokkenNap: 18, birsag: { alap: 60000, kaloda: 9000 } },
  elelmiszer: { nev: 'Élelmiszerlánc-felügyelő', uzletag: 'lekvar', csokkenNap: 10, standEsely: 0.06, birsag: { alap: 80000, uveg: 3000 } },
  nav:        { nev: 'NAV-revizor', uzletag: 'kocsma', csokkenNap: 8, hihetoSzorzo: 1.5, birsag: { alap: 100000, arany: 0.3 } },
  unios:      { nev: 'Uniós ellenőr', uzletag: 'palyazat', csokkenNap: 6, helyszinEsely: 0.25, birsag: { arany: 0.5 } },
};

// ------------------------------------------------------------------ a karakteralkotó árnyalatai (5)
/** KIZÁRÓLAG az intézmények bánásmódja (D-topshelf-20261118-02, a kiváltság-csúszka): igazoltatás gyakorisága,
 *  gyanú szorzója, bírság szorzója, a Hivatal elbírálási ideje (varakozas), a gazdabolt kiskirályi felára (felar),
 *  és az esély, hogy a pályázati keret „épp most fogyott el” (keretElfogy). A karakter képessége, értéke, mozgása,
 *  a vevők, az alku, a kóstoló és az eladási ár NEM változik: a sim/hatosag.js az egyetlen olvasó, és a
 *  tools/probe_gazdasag.mjs ezt kódból és futásból is ellenőrzi.
 *  Az ellentételezés szatirikus és nem etnikai: a poén az intézményen csattan.
 *  szomszed: razzia és helyszíni ellenőrzés előtt szól a szomszéd; jogvedo: a civil jogvédő ennyivel csökkenti a bírságot;
 *  utalvany: ennyi Hivatali Bocsánatkérő Utalvány a játék elején (egy utalvány egy bírságot töröl). */
export const ARNYALATOK = [
  { id: 1, igazoltatas: 1.00, gyanu: 1.00, birsag: 1.00, varakozas: 1.0, felar: 1.00, keretElfogy: 0.00, szomszed: true,  jogvedo: 0.00, utalvany: 0 },
  { id: 2, igazoltatas: 1.15, gyanu: 1.06, birsag: 1.08, varakozas: 1.2, felar: 1.05, keretElfogy: 0.08, szomszed: true,  jogvedo: 0.05, utalvany: 0 },
  { id: 3, igazoltatas: 1.30, gyanu: 1.12, birsag: 1.16, varakozas: 1.4, felar: 1.10, keretElfogy: 0.15, szomszed: true,  jogvedo: 0.10, utalvany: 1 },
  { id: 4, igazoltatas: 1.50, gyanu: 1.20, birsag: 1.25, varakozas: 1.6, felar: 1.15, keretElfogy: 0.22, szomszed: true,  jogvedo: 0.18, utalvany: 1 },
  { id: 5, igazoltatas: 1.75, gyanu: 1.30, birsag: 1.35, varakozas: 2.0, felar: 1.20, keretElfogy: 0.30, szomszed: true,  jogvedo: 0.25, utalvany: 1 },
];
/** Ha a csúszka ki van kapcsolva, vagy a játékos nem választott (próba): semleges paraméterek, ellentételezés nélkül. */
export const ARNYALAT_SEMLEGES = { id: 0, igazoltatas: 1, gyanu: 1, birsag: 1, varakozas: 1, felar: 1, keretElfogy: 0, szomszed: true, jogvedo: 0, utalvany: 0 };

/** A nehézségválasztó (karakteralkotó) és a Beállítások szövegei a kiváltság-csúszkához (narrativ/KIVALTSAG.md). */
export const KIVALTSAG_UI = {
  cim: 'Nehézség',
  kapcsolo: 'Csúszka bekapcsolása',
  vegek: ['Könnyű', 'Nehéz'],
  kisero: 'A karakteredhez nem nyúl: ugyanúgy főz, fut és alkuszik, a pálinkája ugyanannyit ér. Csak a Hivatal, a pénzügyőr és a polgármester sógorai bánnak vele rosszabbul. A hiba a rendszerben van, nem benned.',
  kiSzoveg: 'Kikapcsolva. A Hivatal mindenkivel egyformán lassú.',
  beallitas: 'Nehézségcsúszka',
  beallitasSugo: 'Bármikor ki- és bekapcsolhatod. A karakteredet nem érinti, csak azt, hogyan bánik veled a Hivatal, a pénzügyőr és a sógor.',
};

/** A kiváltság-csúszka intézményi sorai (narrativ/KIVALTSAG.md, D-topshelf-20261118-02). Szabály: a bőrszínt egyik sor
 *  sem nevezi meg; a hivatalnok, a pénzügyőr és a kiskirály a nevetséges, a játékos soha. A boltos nem az: a rendeletet szidja. */
export const KIVALTSAG_SOROK = {
  hivatalVar: [
    'Ügynökség: „Az Ön dossziéja kiemelt figyelmet kapott. A kiemelt figyelem sorban áll.” Elbírálás: {nap} nap.',
    '„Önnél alaposabbak vagyunk. Nem gyanúból, csak úgy. Mindig csak úgy.” Elbírálás: {nap} nap. A sógor dossziéját közben olvasatlanul lepecsételik.',
    '„Az elbírálás {nap} nap. Ez nem késés, hanem gondosság: Ön esélyt kap arra, hogy türelmes legyen.”',
  ],
  keretElfogyott: [
    '„Sajnos a keret épp most fogyott el.” Mögötted a polgármester sógora köhint. „Ó, sógor úr! Önnek pont maradt.” A dosszié nálad marad, holnap újra beadhatod.',
    'Ügynökség: „Elfogyott a keret. Holnapra feltöltjük, és Ön előtt megint elfogy. Ez a rendszer stabilitása.” A dosszié nálad marad.',
    '„A keret elfogyását a rendszer automatikusan jelzi, amikor Ön sorra kerül. Nagyon fejlett rendszer, pályázatból vettük.” A dosszié nálad marad, holnap újra beadhatod.',
  ],
  boltFelar: [
    'A boltos a pultot nézi: „A polgármester árjegyzéke szerint magának {felar}. B oszlop. Hogy mi az A oszlop, azt csak a sógor tudja. Én csak kiírom.”',
    'A boltos halkan: „{felar}, a rendelet 4. melléklete szerint. A mellékletet a sógor írta, és a sógor nem fizet felárat. Ne nézzen így, én is utálom.”',
    'A pult fölött laminált lap: „Helyi árjegyzék. Aláírta: a polgármester. Ellenjegyezte: a sógor.” A boltos lesüti a szemét: „{felar}. Az isten verje meg ezt a lapot.”',
  ],
};

/** A hatósági szövegek (az F menet átírhatja). Szabály: a szereplők soha nem utalnak a játékos bőrszínére;
 *  a hatóság buzgalma a nevetséges, nem a játékos. */
export const HATOSAG_SZOVEG = {
  utalvany: 'Hivatali Bocsánatkérő Utalvány: az ügyintéző hosszan forgatja, felhív valakit, aztán legyint: „Hivatalosan ezt sehol nem fogadjuk el. Most az egyszer.” A bírságot elengedik.',
  jogvedo: 'Dr. Kertész Anna biciklivel megjött, és addig kérdezett, amíg a revizor {osszeg}-t le nem írt a bírságból. „A véletlent nem tudta leírni. Senki nem tudja.”',
  szomszed: '„Jönnek {kik}. Láttam a fehér autót a hídnál.” — szól át a kerítésen Margit néni. Két órád van.',
  igazoltatasTiszta: 'Igazoltatás: „Csak rutin.” Papírok, csomagtartó, zseblámpa. Semmi. „A jövő héten is rutin lesz.” Húsz perc ment el.',
  igazoltatasTalalt: 'Igazoltatás: {mit}. Bírság: {birsag}. „Ezt most lefoglaljuk.”',
  hatarTiszta: 'Határ: a határőr belenéz a csomagtartóba, megkopogtatja a padlót, aztán int: „Mehet.”',
  hatarTalalt: 'Határ: {mit} a csomagtartóban. Bírság: {birsag}. A kartonokat „megsemmisítésre” elviszik.',
  erdeszTalalt: 'Az erdész a tanyán: {mit}, szállítólevél nélkül. Bírság: {birsag}. „Az erdő az államé, a fa is.”',
  erdeszTiszta: 'Az erdész körbenézett a tanyán. Csak a szomszéd fáját látta, azt is papírral.',
  elelmiszerTalalt: 'Élelmiszer-ellenőrzés a standnál: {mit}. Bírság: {birsag}. „Ez a méz kétszer annyit nyom, mint egy méh.”',
  elelmiszerTiszta: 'Élelmiszer-ellenőrzés a standnál: Bözsike megkóstolja, felírja, elmegy. „Bio. Mondjuk.”',
  nav: 'NAV-revízió a kocsmában: a pult nem forgalmazott annyit, amennyi pénz kijött belőle. Bírság: {birsag}.',
  unios: 'Uniós helyszíni ellenőrzés: nincs látogatóközpont, csak egy fotó. Vissza kell fizetni {vissza}, bírság {birsag}.',
  uniosRendben: 'Uniós helyszíni ellenőrzés: a tábla áll, a három pad is. Az ellenőr leül, eszik egy lekvárt, aláír. „Példaértékű.”',
};
