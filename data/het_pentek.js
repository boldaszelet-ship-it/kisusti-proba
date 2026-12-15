// Kisüsti — v9 MAX (TERV-MAX.md M1c, TERV-v9 3.): „Egy hét”, az ötödik nap, a PÉNTEK („Lagzi”). A nap teljes adata:
// cetli, hangolás (időzítés, távolság, lopakodás, pénz), lépések, átvezetők, döntések, sorok, zárókártya.
// A motor: js/tortenet/pentek.js (+ pentekKellek.js: a sátor, a hosszú asztalok, a színpad, a hordók, a fényfüzér).
//
// Helyek (világkoordináta): a lagzi a kultúrház mögötti füves udvaron (a kultúrház 240, 57; a sátor közepe a P.hely.sator),
// rel 'sator': x jobbra (kelet), z a színpadtól a bejárat (dél) felé; Dzsenifer a Kisváros állomása előtti padon.
//
// Hangnem (TERV-v9 2.): R-es fekete komédia. Kemény határok (TERV-MAX 6.): gyerek a lagzin NINCS (a vendégek mind
// felnőttek, a környék gyerekei rejtve); a sztriptíz felnőtt, a saját feltételeivel: lepedő mögötti árnyjáték, vágás, a
// vendégek reakciója és a hang viszi — test nem látszik; szexuális erőszak nincs; a poén a hatalmon csattan.
//
// Minden kimondott sor egyedi azonosítóval (`id`) — a szinkron-cső innen hangosít (a sor szövege a kulcs, mint a Keddé).

export const CETLI_PENTEK = {
  cim: 'PÉNTEK',
  pontok: [
    { id: 'liter', szoveg: '200 liter a polgármester fiának lagzijára. Szombat hajnalig. Előre kifizette.', utana: '(Három éve. Elittam.)' },
    { id: 'dzseni', szoveg: 'Hozd el Dzseniferet a Kisvárosból. Ötkor az állomásnál vár. Bánj vele szépen.' },
    { id: 'ivas', szoveg: 'Ne igyál.', utana: '(Lagzin. Persze.)' },
  ],
  alairas: '— G.',
};

/** Szereplők a Pénteken (a Hétfőé és a Keddé is él: kovacs, kovacsne, erno, lacika, lajos). A `tipus` a szereplő-csomag
 *  (M3b) új típusa; ha még nincs meg, a motor a `tartalek` kiosztást veszi a `tint` színekkel. */
export const SZEREPLOK_PENTEK = {
  dzseni:     { nev: 'Dzsenifer', tipus: 'tancosno', tartalek: 'eva', leiras: 'táncosnő a Kisvárosból; felnőtt, a saját feltételeivel dolgozik' },
  toni:       { nev: 'Tóni, a kidobó', tipus: 'vendeg_ferfi', tartalek: 'munkas', leiras: 'a Kisváros Csillag bárjának kidobója, Rambó Feri unokaöccse' },
  toniHaver:  { nev: 'Tóni haverja', tipus: 'vendeg_ferfi', tartalek: 'munkas' },
  vofely:     { nev: 'Pityu, a vőfély', tipus: 'vofely', tartalek: 'pityu', leiras: 'a vadásztársaság titkára; a puskáját a lagzira is elhozta' },
  menyasszony:{ nev: 'Szabina, a menyasszony', tipus: 'menyasszony', tartalek: 'szabina' },
  volegeny:   { nev: 'Bokor Ricsi, a vőlegény', tipus: 'vendeg_ferfi', tartalek: 'dominik', leiras: 'a polgármester fia; hétköznap a buszmegállóban árul' },
  primas:     { nev: 'a prímás', tipus: 'vendeg_ferfi', tartalek: 'zoli' },
  billentyus: { nev: 'a szintis', tipus: 'vendeg_ferfi', tartalek: 'viktor' },
  vendeg:     { nev: 'vendég', tipus: ['vendeg_ferfi', 'vendeg_no'], db: 26 },
};

/** Hangolás (óra, mp, m, Ft). Minden időzítés és küszöb itt van: a motor nem tartalmaz számot. */
export const P5 = {
  // a nap órája: a lagzi a pénteki naptári napon belül marad (a Szombat indulása a következő nap reggelére ugrik)
  ido: { szorzo: 0.2, kezd: 7.0, allomas: 17.0, lagzi: 20.25, menyasszony: 21.5, sztriptiz: 22.0, este: 23.75 },
  hely: {
    pajta: [6.2, -5.6],             // az üst a pajtában (a Hétfő próbájának helye)
    allomasPad: [552, 359.5],       // Dzsenifer padja a Kisváros állomása előtt
    sator: [240, 82],               // a sátor közepe a kultúrház mögötti füvön (rel 'sator' origója)
    haza: [0.6, 13.9],
  },
  tav: { pajta: 3.0, allomas: 9, sator: 26, hordo: 1.9, kocsi: 2.6, ivas: 1.8, ernoBeszel: 3.0, haza: 7, menyasszony: 3.2, dzseniHatul: 4.0 },
  // a 200 liter: nagyapa a pincében 199 litert érlelt a lagzira; az utolsót a mai kézi főzés adja (a meglévő üst-minijáték)
  liter: { cel: 200, nagyapa: 199, csere: 50 },   // a csere: a csapolt hordó 50 literes
  penz: { tonikivaltas: 100000, tonikivaltasReszeg: 40000, ernoHallgatas: 500000, menyasszony: 20000, lajosFizet: 800000 },
  // részegség (0–1): a meglévő részeg-kamera (js/emote: J.emote.reszeg) viszi a képet; a napé lassabban múlik
  reszeg: { korty: 0.34, max: 0.85, lecseng: 0.0006, alkuHatar: 0.25, celzasSzoras: 0.06, imbolyYaw: 0.035 },
  // lopakodás a tömegben: Ernő a főasztalnál ül, a feje körbejár; a táncolók takarnak
  lopakodas: {
    latoszog: 34,                  // fok, a nézési irány két oldalán
    latotav: 26,                   // m
    takarasR: 0.42,                // m: ennyire közel a látóvonalhoz egy táncoló takar
    fejPeriodus: 7.5,              // mp: a fej körbefordulása (oda-vissza)
    fejSzog: 62,                   // fok: a fej kitérése a középiránytól
    szinpadraNez: [0.3, 0.55],     // a periódus ezen szakaszában a színpadot nézi (a zenekar)
    gyanuHordoval: 0.62,           // /mp, ha lát, és hordó van nálad (vagy épp cserélsz)
    gyanuUres: 0.0,                // /mp, ha lát, és nincs nálad semmi (vendég vagy a lagzin)
    gyanuLecseng: 0.22,            // /mp
    csereMp: 2.6,                  // E nyomva a pultnál
  },
  tanc: { mp: 170, tancolo: 14, korSugar: 2.9, szogSeb: 0.32 },      // a csárdás hossza (a koccintásig), a táncolók száma, a parkett sugara
  verekedes: { toniHp: 110, toniHaverHp: 80, ernoHp: 120, vofelyHp: 70, npcSebzes: 0.45, maxMp: 120 },
  vofelyLoves: { elsoMp: 1.4, koz: [2.2, 3.4], talalat: 0.38, sebz: 22, tav: 30, lerakTav: 2.0 },
  vendegSzam: 26,
  veresHatar: 1,
};

/** A nap lépései (a HUD célsora). */
export const K_PENTEK = {
  id: 'pentek',
  lepesek: [
    { id: 'reggel', cel: 'Nagyapa pajtájában az üst. Főzd le az utolsó litert.', hely: 'pajta' },
    { id: 'fozes', cel: 'Főzd le a lagzi utolsó literét.', hely: 'pajta' },
    { id: 'allomas', cel: 'Dzsenifer ötkor a Kisváros állomásánál vár.', hely: 'allomasPad' },
    { id: 'dzseni', cel: 'Dzsenifer az állomásnál.', hely: 'allomasPad' },
    { id: 'lagzi', cel: 'A lagzi a kultúrház mögött. Vidd oda Dzseniferet.', hely: 'sator' },
    { id: 'csere', cel: 'Cseréld ki a mérgezett hordót, amíg táncolnak.', hely: 'sator' },
    { id: 'menyasszony', cel: 'Eladó a menyasszony!', hely: 'sator' },
    { id: 'sztriptiz', cel: 'Dzsenifer műsora.', hely: 'sator' },
    { id: 'fordulat', cel: 'Dzsenifer a sátor mögött cigizik. Menj ki hozzá.', hely: 'sator' },
    { id: 'vofely', cel: 'A vőfély lő! Fegyverezd le.', hely: 'sator' },
    { id: 'este', cel: 'Vidd haza Dzseniferet. Vége a lagzinak.', hely: 'haza' },
  ],
};

// ==================================================================================================== átvezetők
// rel 'sator': x kelet, z a színpadtól (z = −9) a bejárat (z = +9) felé, y a talaj fölött. A motor a P5.hely.sator-hoz adja.

/** Reggel a konyhában (rövid kártya + SMS; nem átvezető). */
export const SMS_PENTEK = {
  lajos: { id: 'p5_sms_lajos', ki: 'Bokor Lajos', szoveg: 'A 200 liter ma estére a kultúrház mögé. Gazsi megígérte. A fiamnak csak a legjobb, és a legolcsóbb.' },
  erno: { id: 'p5_sms_erno', ki: 'Halmi Ernő', szoveg: 'Ma péntek van. Ott leszek a lagzin. A borítékot hozd magaddal, fiam.' },
};

/** A főzés vége (felirat, a motor írja a litert). */
export const FOZES_PENTEK = {
  kesz: 'Nagyapa 199 litere a pincében, a tiéd most csöpögött le. Kétszáz liter. Este hét óra.',
  ures: 'A palackba nem csöpögött semmi. Főzz újra: hiányzik az utolsó liter.',
};

/** Dzsenifer az állomásnál (rel nélkül: a motor a padhoz igazítja). */
export const ATV_ALLOMAS = {
  id: 'p5_allomas', hossz: 26,
  sorok: [
    { id: 'p5_al_1', t: 0.6, ig: 4.6, ki: 'dzseni', szoveg: 'Te vagy Gazsi unokája? Ugyanúgy állsz, mint ő. Mintha mindjárt bocsánatot kérnél.' },
    { id: 'p5_al_2', t: 4.8, ig: 9.8, ki: 'dzseni', szoveg: 'Három szabályom van. Százötven előre. Senki nem nyúl hozzám. És a végén én megyek el elsőnek.' },
    { id: 'p5_al_3', t: 10.0, ig: 14.6, ki: 'dzseni', anim: 'interact-right', szoveg: 'A pénzt a polgármester fizeti. Ő ezt reprezentációnak könyveli. Uniós.' },
    { id: 'p5_al_4', t: 14.8, ig: 19.6, ki: 'dzseni', szoveg: 'Egyet az útra? Józanul nem ülök be pesti sofőr mellé. Az a legrosszabb fajta.' },
    { id: 'p5_al_5', t: 19.8, ig: 25.6, ki: 'cetli', szoveg: 'A táskájából egy laposüveg kerül elő. A címkén nagyapa kézírása.' },
  ],
  esemeny: [{ t: 0, mit: 'dzseniAll' }, { t: 14.8, mit: 'laposuveg' }, { t: 26, mit: 'dontes' }],
};

/** Iszol Dzseniferrel? (a 3. pont első kísértése; a részegség jobb alkut ad Tónival) */
export const D_IVAS = {
  kerdes: 'Dzsenifer feléd nyújtja nagyapa laposüvegét.',
  valaszok: [
    { id: 'iszik', szoveg: 'Iszol egyet vele.', cimke: null, ivas: true,
      sor: { id: 'p5_iv_1', ki: 'dzseni', szoveg: 'Na. Ez már Gazsi unokája. Ő is így ivott: mintha valaki elvenné tőle.' } },
    { id: 'nem', szoveg: 'Megköszönöd, és nem iszol.', cimke: null, ivas: false,
      sor: { id: 'p5_iv_2', ki: 'dzseni', szoveg: 'Józan pesti. Ilyet is látni kell egyszer. Mint a napfogyatkozást.' } },
  ],
};

/** Tóni, a kidobó érkezik (rövid, a motor a pad köré rendezi). */
export const ATV_TONI = {
  id: 'p5_toni', hossz: 15,
  sorok: [
    { id: 'p5_to_1', t: 0.6, ig: 4.6, ki: 'toni', szoveg: 'Dzseni! Ma este a Csillagban táncolsz. Feri bácsi lefoglalt. Fizetve van.' },
    { id: 'p5_to_2', t: 4.8, ig: 9.0, ki: 'dzseni', szoveg: 'Feri bácsi egy ötezressel foglalt le, Tóni. Az nem foglaló, az borravaló.' },
    { id: 'p5_to_3', t: 9.2, ig: 14.6, ki: 'toni', anim: 'interact-right', szoveg: 'Te meg ki vagy, öcsi? A sofőrje? Akkor fizess, sofőr. Kiváltás.' },
  ],
  esemeny: [{ t: 0, mit: 'toniBe' }, { t: 15, mit: 'dontes' }],
};

/** Tóni: fizetsz, alkuszol, vagy verekedés (a 2. pont békés és erőszakos megoldása). */
export const D_TONI = {
  kerdes: 'Tóni, a kidobó Dzsenifer és a kocsid között áll. Mögötte a haverja.',
  valaszok: [
    { id: 'fizet', szoveg: 'Kifizeted a kiváltást. ($ar)', cimke: 'bekes',
      sor: { id: 'p5_tf_1', ki: 'toni', szoveg: 'Rendes sofőr. Feri bácsi ezt szereti. Szombaton majd ő is szeretni fog. Puskával.' } },
    { id: 'alku', szoveg: 'Alkudozol. (részegen jobban megy)', cimke: 'bekes', reszegKell: true,
      sor: { id: 'p5_ta_1', ki: 'toni', szoveg: 'Negyven? Te részeg vagy, öcsi. De olyan szépen mondod, hogy legyen. Negyven.' },
      sorJozan: { id: 'p5_ta_2', ki: 'toni', szoveg: 'Alkudni józanul? Pesti vagy, mi? Száz, vagy a térded.' } },
    { id: 'verekedes', szoveg: 'Közlöd vele, hogy Feri bácsi lefoglalhatja a seggedet.', cimke: 'veres',
      sor: { id: 'p5_tv_1', ki: 'toni', szoveg: 'Na, ezt mondd még egyszer! Laci, fogd a sofőrt!' } },
  ],
};
export const TONI_SOROK = [
  { id: 'p5_tb_1', ki: 'toni', szoveg: 'Az állomáson nem verekszünk, öcsi! Itt kamera van! Rossz, de van!' },
  { id: 'p5_tb_2', ki: 'toniHaver', szoveg: 'Melyik a sofőr? Mindkettő pesti!' },
  { id: 'p5_tb_3', ki: 'dzseni', szoveg: 'Tóni, a szemöldököd. Vigyázz rá, az az egyetlen dolog, amit egyedül csináltál.' },
  { id: 'p5_tb_4', ki: 'toni', szoveg: 'Feri bácsi szombaton kilő téged, mint egy fácánt!' },
];

/** Érkezés a lagzira (rel 'sator'): a sátor totálja, a zenekar, Lajos fogad, Ernő a főasztalnál, Lacika a hordónál. */
export const ATV_LAGZI = {
  id: 'p5_lagzi', hossz: 44, rel: 'sator',
  kamera: [
    { t: 0, pos: [-3.5, 4.2, 22], nez: [0, 2.0, 0], fov: 50 },              // a bejárat felől: a fényfüzéres sátor
    { t: 7.9, pos: [-1.8, 3.0, 14], nez: [0, 1.8, -2], fov: 44 },
    { t: 8, vagas: true, pos: [2.2, 1.65, 11.4], nez: [0.4, 1.6, 9.2], fov: 34 },          // Lajos a bejáratnál
    { t: 17.9, pos: [2.0, 1.65, 11.0], nez: [0.4, 1.6, 9.2], fov: 30 },
    { t: 18, vagas: true, pos: [-3.3, 1.78, -3.5], nez: [-6.1, 1.3, -4.8], fov: 34 },      // Ernő a főasztalnál (a csokrok fölött)
    { t: 27.9, pos: [-3.5, 1.76, -3.7], nez: [-6.1, 1.3, -4.8], fov: 30 },
    { t: 28, vagas: true, pos: [3.5, 1.62, -4.6], nez: [6.7, 1.35, -5.75], fov: 36 },      // Lacika a pult mögött, a kannával
    { t: 37.9, pos: [3.8, 1.6, -4.8], nez: [6.7, 1.3, -5.75], fov: 31 },
    { t: 38, vagas: true, pos: [-0.6, 1.62, 6.4], nez: [-0.4, 1.55, 4.0], fov: 34 },       // Kovács bácsi súg
    { t: 44, pos: [-0.5, 1.62, 6.1], nez: [-0.4, 1.55, 4.0], fov: 30 },
  ],
  sorok: [
    { id: 'p5_lz_1', t: 1.0, ig: 6.8, ki: 'cetli', szoveg: 'Bokor Ricsi lagzija. Hetven vendég, kétszáz liter, egy zenekar, és egy pénzügyőr.' },
    { id: 'p5_lz_2', t: 8.4, ig: 12.6, ki: 'lajos', szoveg: 'Gazsi unokája! A pálinkád már a pult mögött. A fiamnak csak a legjobb.' },
    { id: 'p5_lz_3', t: 12.8, ig: 17.6, ki: 'lajos', anim: 'interact-right', szoveg: 'A sátor uniós. Rendezvénysátor-pályázat. A lagzi pedig közösségépítés. Papíron.' },
    { id: 'p5_lz_4', t: 18.4, ig: 22.6, ki: 'erno', szoveg: 'Jó estét, fiam. Szolgálatban nem iszom. Ma nem vagyok szolgálatban.' },
    { id: 'p5_lz_5', t: 22.8, ig: 27.6, ki: 'erno', szoveg: 'A borítékot éjfél előtt. Addig ülök, és nézek. Én mindent látok, ami mozdul.' },
    { id: 'p5_lz_6', t: 28.4, ig: 33.0, ki: 'lacika', szoveg: 'Csak megkóstolom, öcsi. Minőségellenőrzés. Gyári szokás.' },
    { id: 'p5_lz_7', t: 33.2, ig: 37.8, ki: 'cetli', szoveg: 'A kanna Gyári. A címkén koponya. Lacika a csapolt hordóba üríti.' },
    { id: 'p5_lz_8', t: 38.4, ig: 43.6, ki: 'kovacs', szoveg: '(súgva) Láttad? Metanol. Éjfélkor koccintanak. Hétfőn negyven temetés lesz, és mind Gyári koporsóban.' },
  ],
  esemeny: [{ t: 0, mit: 'lagziAll' }, { t: 28, mit: 'lacikaKanna' }, { t: 37.8, mit: 'lacikaEl' }, { t: 44, mit: 'csere' }],
};

/** A csárdás indul (rövid; a vőfély bejelenti a koccintást). */
export const VOFELY_TANC = { id: 'p5_vf_tanc', ki: 'vofely', szoveg: 'Ez az utolsó csárdás a koccintás előtt! Aki nem táncol, az a pénzügyőrrel ül!' };

/** A csere alatt: Ernő beszólásai, ha a gyanú nő (a motor a szint szerint választ). */
export const ERNO_GYANU = [
  { id: 'p5_eg_1', ki: 'erno', szoveg: 'Hm.' },
  { id: 'p5_eg_2', ki: 'erno', szoveg: 'Az a hordó nem táncol, fiam.' },
];
/** Ernő meglát: feszült párbeszéd (rövid átvezető, aztán döntés). */
export const ATV_ERNO_LAT = {
  id: 'p5_erno_lat', hossz: 13,
  sorok: [
    { id: 'p5_el_1', t: 0.4, ig: 4.4, ki: 'erno', szoveg: 'Hova viszed azt a hordót? Zár nélküli szeszes ital szállítása. Lagzin.' },
    { id: 'p5_el_2', t: 4.6, ig: 8.6, ki: 'erno', anim: 'interact-right', szoveg: 'Ülj le mellém. Beszéljük meg, mennyit ér neked, hogy nem láttam.' },
    { id: 'p5_el_3', t: 8.8, ig: 12.8, ki: 'erno', szoveg: 'Nagyapád is mindig hordót cipelt, amikor néztem. Egyszer sem kaptam el. Majdnem.' },
  ],
  esemeny: [{ t: 0, mit: 'ernoFordul' }, { t: 13, mit: 'dontes' }],
};
export const D_ERNO = {
  kerdes: 'Halmi Ernő a hordót nézi. A csárdás még szól.',
  valaszok: [
    { id: 'fizet', szoveg: 'Odaadod a borítékot. (félmillió)', cimke: 'bekes',
      sor: { id: 'p5_ef_1', ki: 'erno', szoveg: 'Pontos. Nagyapád sosem volt pontos. Ezért úszott fejjel lefelé. Folytasd.' } },
    { id: 'blof', szoveg: 'Azt mondod, Lacika metanolt öntött bele, és ez bizonyíték.', cimke: 'bekes',
      sor: { id: 'p5_eb_1', ki: 'erno', szoveg: 'Bizonyíték? Azt én le szoktam foglalni. (iszik) Vidd. Ezt az estét nem láttam.' },
      sorJozan: { id: 'p5_eb_2', ki: 'erno', szoveg: 'Bizonyíték? Józanul hazudsz, fiam. Menj. De mostantól minden lépésedet nézem.' } },
    { id: 'fejel', szoveg: 'Lefejeled.', cimke: 'veres',
      sor: { id: 'p5_ex_1', ki: 'erno', szoveg: 'Hivatalos személy elleni…' } },
  ],
};
export const ERNO_HARC_SOROK = [
  { id: 'p5_eh_1', ki: 'erno', szoveg: 'Hivatalos személy! Harminc éve! Egyenruhában!' },
  { id: 'p5_eh_2', ki: 'lajos', szoveg: 'Ne a pénzügyőrt! Ő a családhoz tartozik! Majdnem!' },
  { id: 'p5_eh_3', ki: 'vofely', szoveg: 'Zenekar, ne álljatok le! A verekedés is a műsor része! Fizetve van!' },
];
/** A csere megvan: Lacika a kocsinál (rövid), és döntés a mérgezett hordóról. */
export const ATV_LACIKA_KOCSI = {
  id: 'p5_lacika_kocsi', hossz: 12,
  sorok: [
    { id: 'p5_lk_1', t: 0.4, ig: 4.2, ki: 'lacika', szoveg: 'Hé! Mit csinálsz a minőségellenőrzött hordóval, öcsi?' },
    { id: 'p5_lk_2', t: 4.4, ig: 8.4, ki: 'lacika', anim: 'interact-right', szoveg: 'Az Gyári tulajdon. Mármint a benne lévő. Mármint… add vissza.' },
    { id: 'p5_lk_3', t: 8.6, ig: 11.8, ki: 'jatekos_belso', szoveg: 'Ötven liter metanol. És Lacika. A sátor mögött. Éjjel.' },
  ],
  esemeny: [{ t: 0, mit: 'lacikaBe' }, { t: 12, mit: 'dontes' }],
};
export const D_LACIKA_HORDO = {
  kerdes: 'Bokor Lacika a mérgezett hordót akarja vissza.',
  valaszok: [
    { id: 'bizonyitek', szoveg: 'A csomagtartóba teszed. Bizonyíték lesz.', cimke: 'bekes',
      sor: { id: 'p5_lb_1', ki: 'lacika', szoveg: 'Bizonyíték? Kinek? Ernőnek? Ő a rokonom. Mindenki a rokonom, öcsi.' } },
    { id: 'kiont', szoveg: 'Kiöntöd a kultúrház virágágyásába.', cimke: 'bekes',
      sor: { id: 'p5_lo_1', ki: 'lacika', szoveg: 'Az uniós muskátli! Azt is pályázatból vettük!' } },
    { id: 'megitat', szoveg: 'Megitatod vele. Egy pohárral.', cimke: 'veres',
      sor: { id: 'p5_lm_1', ki: 'lacika', szoveg: 'Csak egyet… Ez… ez Gyári. Miért sötét? Öcsi, miért lett sötét?' } },
  ],
};

/** Eladó a menyasszony (rel 'sator'): a vőfély a kalappal, a menyasszony a parketten. */
export const ATV_MENYASSZONY = {
  id: 'p5_menyasszony', hossz: 16, rel: 'sator',
  kamera: [
    { t: 0, pos: [3.2, 2.2, 6.4], nez: [0, 1.4, 0], fov: 46 },
    { t: 7.9, pos: [2.6, 2.0, 5.2], nez: [0, 1.45, 0], fov: 40 },
    { t: 8, vagas: true, pos: [1.6, 1.62, 1.8], nez: [0.2, 1.6, -0.4], fov: 32 },           // a menyasszony
    { t: 16, pos: [1.4, 1.62, 1.6], nez: [0.2, 1.6, -0.4], fov: 29 },
  ],
  sorok: [
    { id: 'p5_my_1', t: 0.5, ig: 4.6, ki: 'vofely', szoveg: 'Eladó a menyasszony! Húszezer egy kör! A vőlegény is eladó, de azt senki nem kéri!' },
    { id: 'p5_my_2', t: 4.8, ig: 7.8, ki: 'lajos', szoveg: 'Én adok százezret! A Hivatal nevében!' },
    { id: 'p5_my_3', t: 8.4, ig: 12.4, ki: 'menyasszony', szoveg: 'Gazsi bácsi unokája? Ő mindig ötvenet adott. És csak a lábamra lépett.' },
    { id: 'p5_my_4', t: 12.6, ig: 15.8, ki: 'vofely', szoveg: 'Na, pesti! Te mit adsz a menyasszonyért?' },
  ],
  esemeny: [{ t: 0, mit: 'menyBe' }, { t: 16, mit: 'dontes' }],
};
export const D_MENYASSZONY = {
  kerdes: 'A vőfély eléd tartja a kalapot. A menyasszony vár.',
  valaszok: [
    { id: 'tancol', szoveg: 'Húszezret dobsz a kalapba, és táncolsz vele.', cimke: 'bekes',
      sor: { id: 'p5_mt_1', ki: 'menyasszony', szoveg: 'Jobban táncolsz, mint Ricsi. Igaz, ő már délben elkezdte.' } },
    { id: 'boritek', szoveg: 'Ernő borítékját teszed a kalapba. Az egészet.', cimke: null, kell: 'boritek',
      sor: { id: 'p5_mb_1', ki: 'vofely', szoveg: 'Félmillió! Félmillió a menyasszonyért! Ilyet még a polgármester se adott, pedig az nem a sajátja!' } },
    { id: 'kihagy', szoveg: 'Intesz, hogy most nem.', cimke: null,
      sor: { id: 'p5_mk_1', ki: 'vofely', szoveg: 'Pesti! Ott fizetnek a nőért, ahol nem kéne, itt meg nem, ahol kéne!' } },
  ],
};

/** Dzsenifer műsora (rel 'sator'): a színpadon kifeszített lepedő, mögötte egyetlen lámpa — árnyjáték. A kamera a
 *  vendégek arcán van; a ruhadarabok a lepedő fölött repülnek ki. Test nem látszik, a hang és a reakció viszi. */
export const ATV_SZTRIPTIZ = {
  id: 'p5_sztriptiz', hossz: 40, rel: 'sator',
  kamera: [
    { t: 0, pos: [0.6, 1.7, 1.4], nez: [0, 1.9, -9.3], fov: 44 },                           // totál a lepedőre (a parkettről)
    { t: 6.9, pos: [0.4, 1.7, 0.2], nez: [0, 1.9, -9.3], fov: 40 },
    { t: 7, vagas: true, pos: [-3.6, 1.45, -2.4], nez: [-5.6, 1.35, -4.8], fov: 30 },      // Lajos és Ernő arca
    { t: 13.9, pos: [-3.7, 1.45, -2.6], nez: [-5.6, 1.35, -4.8], fov: 27 },
    { t: 14, vagas: true, pos: [-1.2, 1.7, 2.6], nez: [-3.5, 1.9, -2.9], fov: 50 },        // a melltartó röpte: jobbra a lepedő, balra a pap
    { t: 19.9, pos: [-1.5, 1.65, 2.2], nez: [-3.7, 1.6, -2.4], fov: 46 },
    { t: 20, vagas: true, pos: [4.2, 1.5, 1.0], nez: [6.2, 1.35, 3.0], fov: 32 },          // a vendégek: Kovácsné, a jegyző
    { t: 27.9, pos: [4.0, 1.5, 0.8], nez: [6.2, 1.35, 3.0], fov: 29 },
    { t: 28, vagas: true, pos: [0.3, 1.7, -2.0], nez: [0, 1.9, -9.3], fov: 36 },           // az árnyék meghajol
    { t: 40, pos: [0.2, 1.7, -2.8], nez: [0, 1.9, -9.3], fov: 32 },
  ],
  sorok: [
    { id: 'p5_sz_1', t: 0.6, ig: 6.4, ki: 'vofely', szoveg: 'Hölgyeim és uraim! A Kisváros büszkesége! Akit a polgármester reprezentációnak könyvelt!' },
    { id: 'p5_sz_2', t: 7.4, ig: 10.8, ki: 'lajos', szoveg: '(a jegyzőnek) Ez kulturális program, Erzsike. Pályázati.' },
    { id: 'p5_sz_3', t: 11.0, ig: 13.8, ki: 'erno', szoveg: 'Ezt is lefoglalnám. Bizonyítéknak.' },
    { id: 'p5_sz_4', t: 14.4, ig: 19.6, ki: 'cetli', szoveg: 'Egy piros melltartó repül át a lepedő fölött. A pap elkapja. Nem adja vissza.' },
    { id: 'p5_sz_5', t: 20.4, ig: 24.0, ki: 'kovacsne', szoveg: 'Az én időmben ezt a lepedőt kimostuk volna.' },
    { id: 'p5_sz_6', t: 24.2, ig: 27.8, ki: 'kovacs', szoveg: '(áhítattal) Én hetvenkét éve várok erre a napra. Most jött el.' },
    { id: 'p5_sz_7', t: 28.4, ig: 33.4, ki: 'dzseni', szoveg: 'Köszönöm, Kisüstfalva! A borravalót a polgármester fizeti! A rendőr ne nyúljon a lepedőhöz!' },
    { id: 'p5_sz_8', t: 33.6, ig: 39.4, ki: 'cetli', szoveg: 'Taps. Füttyszó. Lajos a szívéhez kap, a jegyző a Lajos füléhez.' },
  ],
  esemeny: [{ t: 0, mit: 'lepedoBe' }, { t: 14.2, mit: 'ruhaRepul' }, { t: 22, mit: 'ruhaRepul2' }, { t: 28.2, mit: 'meghajol' }, { t: 40, mit: 'vege' }],
};

/** A fordulat a sátor mögött (rel 'sator'): Dzsenifer cigizik a kultúrház falánál. */
export const ATV_FORDULAT = {
  id: 'p5_fordulat', hossz: 52, rel: 'sator',
  kamera: [
    { t: 0, pos: [-1.6, 1.62, -14.2], nez: [-3.4, 1.55, -16.2], fov: 36 },
    { t: 11.9, pos: [-1.8, 1.62, -14.4], nez: [-3.4, 1.55, -16.2], fov: 32 },
    { t: 12, vagas: true, pos: [-3.0, 1.58, -14.4], nez: [-3.5, 1.58, -16.1], fov: 28 },    // közeli Dzseniferről
    { t: 30.9, pos: [-3.05, 1.58, -14.5], nez: [-3.5, 1.58, -16.1], fov: 25 },
    { t: 31, vagas: true, pos: [-5.6, 1.7, -14.0], nez: [-2.0, 1.55, -15.8], fov: 38 },     // kettejük profilja, mögöttük a sátor
    { t: 52, pos: [-5.4, 1.7, -13.8], nez: [-2.0, 1.55, -15.8], fov: 34 },
  ],
  sorok: [
    { id: 'p5_fo_1', t: 0.8, ig: 5.4, ki: 'dzseni', szoveg: 'Tudod, miért jöttem el egy falusi lagzira százötvenért? Gazsi miatt.' },
    { id: 'p5_fo_2', t: 5.6, ig: 11.6, ki: 'dzseni', szoveg: 'Hét évig jártam vele. Harmincnyolc év volt köztünk. A falu szerint pénzért. A falu hülye.' },
    { id: 'p5_fo_3', t: 12.4, ig: 17.4, ki: 'dzseni', szoveg: 'Azon a héten azt mondta, feljelenti a szennyvíztisztítót. Hetvenmillió. Egy kapavágás se volt.' },
    { id: 'p5_fo_4', t: 17.6, ig: 23.2, ki: 'dzseni', anim: 'interact-right', szoveg: 'Lajos aláírta, Lacika számlázta, és Gazsi nevét írták a tanúhoz. Hamisítva.' },
    { id: 'p5_fo_5', t: 23.4, ig: 30.6, ki: 'dzseni', szoveg: 'Szerdán este Ernő Ladája állt a dűlőn. Lajos küldte. Gazsi a hordóba kapaszkodott. A körmét megtaláltad, ugye?' },
    { id: 'p5_fo_6', t: 31.4, ig: 36.4, ki: 'jatekos_belso', szoveg: 'Halmi Ernő. Bokor Lajos parancsára. Mert nagyapa beszélni akart.' },
    { id: 'p5_fo_7', t: 36.6, ig: 42.2, ki: 'dzseni', szoveg: 'A könyvelés megvan valahol. Gazsi mondta: az erdészlak pincéje. Rambó Feri őrzi.' },
    { id: 'p5_fo_8', t: 42.4, ig: 47.6, ki: 'dzseni', szoveg: 'Szombaton vadászat lesz. Meg fognak hívni. Ne menj el. Persze el fogsz menni.' },
    { id: 'p5_fo_9', t: 47.8, ig: 51.6, ki: 'cetli', szoveg: 'A sátorban elhallgat a zene. Valaki felborít egy asztalt.' },
  ],
  esemeny: [{ t: 0, mit: 'dzseniCigi' }, { t: 47.8, mit: 'zeneLeall' }, { t: 52, mit: 'vofely' }],
};

/** A vőfély lő (rel 'sator'): rövid, aztán játék. */
export const ATV_VOFELY = {
  id: 'p5_vofely', hossz: 11, rel: 'sator',
  kamera: [
    { t: 0, pos: [3.4, 1.7, 3.8], nez: [0.2, 1.6, -1.0], fov: 40 },
    { t: 4.9, pos: [3.0, 1.7, 3.2], nez: [0.2, 1.7, -1.0], fov: 34 },
    { t: 5, vagas: true, pos: [0.9, 1.5, 0.6], nez: [0.1, 1.75, -1.2], fov: 30 },
    { t: 11, pos: [0.8, 1.48, 0.4], nez: [0.1, 1.8, -1.2], fov: 27 },
  ],
  sorok: [
    { id: 'p5_vo_1', t: 0.4, ig: 4.6, ki: 'vofely', szoveg: 'Csend legyen! A polgármester úr üzeni, hogy a pesti túl sokat beszélget!' },
    { id: 'p5_vo_2', t: 5.2, ig: 10.6, ki: 'vofely', anim: 'interact-right', szoveg: 'Én vőfély vagyok, öcsi. Nálam a vers is meg a puska is. Most a puska jön.' },
  ],
  esemeny: [{ t: 0, mit: 'vofelyAll' }, { t: 4.8, mit: 'levegobe' }, { t: 11, mit: 'harc' }],
};
export const VOFELY_SOROK = [
  { id: 'p5_vb_1', ki: 'vofely', szoveg: 'Hívogat a lakodalom, hívogat a puska!' },
  { id: 'p5_vb_2', ki: 'lajos', szoveg: 'Pityu! Ne a sátorra! Az uniós!' },
  { id: 'p5_vb_3', ki: 'menyasszony', szoveg: 'A ruhám! Bérelt! Kauciós!' },
  { id: 'p5_vb_4', ki: 'vofely', szoveg: 'Szép a menyasszony, szép a vőlegény, a pesti meg mindjárt szita lesz!' },
  { id: 'p5_vb_5', ki: 'kovacs', szoveg: 'Feküdj le, fiam! A vőfély vadász, de még sosem talált el semmit!' },
];

/** A nap zárása (Péntek éjjel; a falu ítélete a nap címkéje szerint). */
export const ZARAS_PENTEK = {
  cim: 'PÉNTEK — VÉGE',
  falu: {
    bekes: 'A falu szerint: „a kis Gazsi megmentette a lagzit”. Senki nem tudja, mitől, de hálásak.',
    vegyes: 'A falu szerint: „a pesti a lagzin”. Kovácsné szerint a vőfélyt is ő lőtte le. Nem ő volt.',
    veres: 'A falu szerint: „a pesti hentes a lagzin”. A Hírmondó vasárnap gyászkeretben jelenik meg.',
  },
  sms: [
    { id: 'p5_zs_1', ki: 'Dzsenifer', szoveg: 'Hazaértem. Elsőnek mentem el, ahogy mondtam. Holnap ne menj az erdőbe. Úgyis mész.' },
    { id: 'p5_zs_2', ki: 'Rambó Feri', szoveg: 'Holnap hajnalban vadászat. Meghívtunk. A puskát mi hozzuk. A vadat is.' },
  ],
  smsErno: {
    fizet: { id: 'p5_ze_1', ki: 'Halmi Ernő', szoveg: 'A boríték rendben. Jövő péntek is péntek lesz.' },
    blof: { id: 'p5_ze_2', ki: 'Halmi Ernő', szoveg: 'A bizonyítékot megittam. Rossz íze volt. Mint a tiédnek lesz.' },
    fejel: { id: 'p5_ze_3', ki: 'Halmi Ernő', szoveg: 'Az orrom eltört. A jegyzőkönyv nem. Holnap az erdőben folytatjuk.' },
    menyasszony: { id: 'p5_ze_4', ki: 'Halmi Ernő', szoveg: 'A borítékomat a menyasszonynak adtad? Ezt sem felejtem el.' },
    nincs: { id: 'p5_ze_5', ki: 'Halmi Ernő', szoveg: 'Nem láttál semmit, én nem láttam semmit. Ez így drága lesz, fiam.' },
  },
  kovetkezo: 'SZOMBAT — Vadászat',
};
