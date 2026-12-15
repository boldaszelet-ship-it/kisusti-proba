// Kisüsti — v9 (TERV-v9, D-topshelf-20261211-01..03 DECIDED): „Egy hét”, R-es fekete komédia. Gépi forma.
// A motor: js/tortenet/hetfo.js (a Hétfő). A temető helyei a világ horgonyaiból jönnek (js/vilag/temeto.js:
// V.anchors['temeto:*']); az átvezetők kamerája a sír horgonyához képest relatív (rel: 'sir'): x jobbra, z a
// sírtól a kapu felé, y a talaj fölött. A szereplők modelljei a meglévő típusok (js/szereplok/tipusok.js).
//
// Hangnem (TERV-v9 2.): káromkodás, vér, halál van; gyerek, szexuális erőszak, etnikai céltábla nincs. A poén a
// hatalmon csattan: a polgármester-klán, a Gyári, a korrupt pénzügyőr, a pap pénze.

/** A hét napjai. Csak a Hétfő épül most; a többi a TERV-v9 3. pontja szerint jön. */
export const NAPOK = [
  { id: 'hetfo', nev: 'Hétfő', cim: 'A tor' },
  { id: 'kedd', nev: 'Kedd', cim: 'Disznóvágás' },
  { id: 'szerda', nev: 'Szerda', cim: 'Csárda' },
  { id: 'csutortok', nev: 'Csütörtök', cim: 'Gyónás' },
  { id: 'pentek', nev: 'Péntek', cim: 'Lagzi' },
  { id: 'szombat', nev: 'Szombat', cim: 'Vadászat' },
  { id: 'vasarnap', nev: 'Vasárnap', cim: 'Elévülés' },
];

/** Nagyapa füzete: minden napra egy cetli. A füzet első lapja a játék nyitánya. */
export const FUZET_ELSO = 'Ha ezt olvasod, meghaltam. Valószínűleg nem magamtól.\n'
  + 'Egy hetet kérek. Utána adj el mindent, és menj vissza Pestre a hülye laptopodhoz.';

export const CETLI = {
  hetfo: {
    cim: 'HÉTFŐ',
    pontok: [
      { id: 'fozes', szoveg: 'Főzd le az utolsó cefrémet. A füzet szerint, ne a YouTube szerint.' },
      { id: 'demizson', szoveg: 'Vigyél egy demizsont a temetésemre. Józanul nem bírják végig.' },
      { id: 'lacika', szoveg: 'Ne üsd meg Bokor Lacikát.', utana: '(Úgyis meg fogod.)' },
    ],
    alairas: '— G.',
  },
};

/** Szereplők a Hétfőn: ki → megjelenítés. A `tipus` a tipusok.js kulcsa; ha egy típus hiányzik, a motor a
 *  legközelebbi meglévőt veszi (és a próbában jelzi). */
export const SZEREPLOK = {
  lacika:   { nev: 'Bokor Lacika', tipus: 'polgarmester', tint: 0x3a2a24, leiras: 'a Gyári gazdája, a polgármester sógora' },
  lajos:    { nev: 'Bokor Lajos polgármester', tipus: 'polgarmester' },
  pap:      { nev: 'Bence atya', tipus: 'bacsi_macko', tint: 0x111111 },
  kovacs:   { nev: 'Kovács bácsi', tipus: 'bacsi_macko' },
  kovacsne: { nev: 'Kovácsné', tipus: 'neni_otthonka' },
  kocsmaros:{ nev: 'a kocsmáros', tipus: 'kocsmaros' },
  gyari:    { nev: 'Gyári munkás', tipus: 'munkas', db: 5 },          // Lacika emberei: a verekedés ellenfelei
  gyaszolo: { nev: 'gyászoló', tipus: ['neni_macko', 'neni_otthonka', 'bacsi_macko', 'fiatal'], db: 8 },
  erno:     { nev: 'Halmi Ernő', tipus: 'rendor' },
};

/** Hangolás (mp, m, m/s). */
export const H1 = {
  temetoErkezes: 9,          // ennyire kell a temető kapujához érni a demizsonnal
  demizsonL: 3,
  korom: { mp: 6 },          // a hordó alján talált köröm és hüvely közelije
  verekedes: {
    gyariHp: 60, gyaszoloHp: 45, lacikaHp: 120,
    vegeHaKiesett: 4,        // a Gyári emberek közül ennyi kiesett (KO vagy halott) → jön a halottaskocsi
    maxMp: 150,              // ha addig nem dől el, Lacika füttyent, és indul a halottaskocsi
  },
  hullaskocsi: {
    seb: 21,                 // m/s; a motor 27, az autó ~30
    utolerTav: 5,            // ennyin belül …
    utolerMp: 2.5,           // … ennyi ideig, vagy egy ütközés 8 m/s fölött → árokba megy
    elveszitTav: 260,        // ennyinél messzebb → kudarc: „Nagyapa a Gyáriba ment. Boncolás nélkül.”
  },
  // a falu emlékezete: a nap címkéje (js/eroszak emlékezet API)
  veresHatar: 1,             // ennyi halott (a Hétfőn) már „véres” nap
  bekesKoMax: 1,             // ennyi saját kiütés még „békés” (ha a koporsónál nem te ütöttél először); fölötte „vegyes”
  // --- a motor hangolása (js/tortenet/hetfo.js), 2026-12-11
  ido: { szorzo: 0.2, temetesOra: 9, esteOra: 19.5 },   // a hétfő ideje lassan megy (1 valós mp ≈ 1,2 játékperc); a temetés kilenckor; hazaérve este
  tav: { fuzet: 1.8, dezsa: 2.2, demizson: 1.7, csap: 1.6, sir: 3.4, haza: 7, tomeg: 150 },   // m: interakció / érkezés / a gyászolók megjelenése
  hordoSzin: 0.42,           // a demizson szintje (0–1) a pajtában, mielőtt töltesz bele (nagyapa maradéka)
  verekedesX: { sorMp: [4, 7], fuggeszt: 1.6, gyariSzam: 5, npcSebzes: 0.35 },   // beszólás 4–7 mp-enként; a 'köp' ágon ennyi mp után indul; a gépi verekedők ütése ×0,35 (a te ütéseid döntsenek)
  demizsonUtes: { nev: 'demizson', sebz: 44, becsap: 0.17, vege: 0.6, tav: 1.75, tompa: true, stop: 0.09, ledont: true, loki: 1.6, ver: 0.45 },
  uldozes: { ramm: 8, indulMp: 0.8, elakadMp: 2.5, oldal: 1.1, elore: 9, kanyarLassit: 0.55 },   // a halottaskocsi vezetője (útgráf, jobb sáv)
  arok: { oldal: 5.5, elore: 10, koporsoRepul: 1.4, tablaHossz: 22, tablaSzel: 11 },
};

/** A cselekmény lépései (a HUD célsora; a hely a világ horgonyának neve vagy egy fix pont). */
export const K_HETFO = {
  id: 'hetfo',
  lepesek: [
    { id: 'ebredes', cel: 'Olvasd el nagyapa füzetét a konyhaasztalon.', hely: 'tanya:asztal' },
    { id: 'fozes', cel: 'Főzd le nagyapa utolsó cefréjét.', hely: 'ust', lassu: true },
    { id: 'hordo', cel: 'Nézd meg, mi koppan a hordó alján.', hely: 'hordo' },
    { id: 'demizson', cel: 'Töltsd meg a demizsont, és vidd a temetőbe.', hely: 'temeto:kapu' },
    { id: 'temetes', cel: 'Állj a sírhoz.', hely: 'temeto:sir' },
    { id: 'verekedes', cel: 'Verekedés! Ne hagyd, hogy elvigyék nagyapát.', hely: null },
    { id: 'hullaskocsi', cel: 'Állítsd meg a halottaskocsit!', hely: 'hullaskocsi' },
    { id: 'este', cel: 'Menj haza. Hosszú nap volt.', hely: 'tanya:kapu' },
  ],
};

/** A hordó alja (közeli, rövid átvezető). */
export const ATV_HORDO = {
  id: 'h1_hordo', hossz: 14,
  sorok: [
    { t: 0.5, ig: 4.0, ki: 'cetli', szoveg: 'A seprő alján valami koppan.' },
    { t: 4.2, ig: 8.4, ki: 'jatekos_belso', szoveg: 'Egy letört köröm. Emberi. És egy töltényhüvely.' },
    { t: 8.6, ig: 13.6, ki: 'cetli', szoveg: '„Megcsúszott” — mondta a falu. A köröm szerint kapaszkodott.' },
  ],
  esemeny: [{ t: 4.2, mit: 'koromKozeli' }, { t: 13.8, mit: 'nyom', nyom: 'korom_huvely' }],
};

/** A temetés (rel: 'sir'). A kamera: kezdő totál a kapu felől, aztán a pap, a polgármester, Lacika a koporsón. */
export const ATV_TEMETES = {
  id: 'h1_temetes', hossz: 74, rel: 'sir',
  kamera: [
    { t: 0, pos: [0, 3.2, 26], nez: [0, 1.0, 0], fov: 50 },
    { t: 7.9, pos: [0, 2.4, 16], nez: [0, 1.0, 0], fov: 44 },
    { t: 8, vagas: true, pos: [1.6, 1.6, 3.2], nez: [-1.4, 1.55, -1.0], fov: 34 },     // a pap
    { t: 21.9, pos: [1.4, 1.6, 2.9], nez: [-1.4, 1.55, -1.0], fov: 30 },
    { t: 22, vagas: true, pos: [-2.0, 1.6, 3.4], nez: [1.6, 1.6, -0.8], fov: 34 },     // a polgármester
    { t: 37.9, pos: [-1.8, 1.6, 3.0], nez: [1.6, 1.6, -0.8], fov: 30 },
    { t: 38, vagas: true, pos: [2.6, 1.2, 1.4], nez: [0, 1.1, 0], fov: 40 },           // Lacika a koporsóra könyököl
    { t: 55.9, pos: [2.2, 1.3, 1.0], nez: [0, 1.2, 0], fov: 32 },
    { t: 56, vagas: true, pos: [0.4, 1.65, 2.6], nez: [0.6, 1.55, 0.6], fov: 30 },     // közeli Lacikáról (a játékos szeme)
    { t: 74, pos: [0.3, 1.65, 2.4], nez: [0.6, 1.55, 0.6], fov: 28 },
  ],
  sorok: [
    { t: 8.4, ig: 12.4, ki: 'pap', szoveg: 'Fekete Gáspár ötven évig nem járt templomba.' },
    { t: 12.6, ig: 16.6, ki: 'pap', szoveg: 'Az üstje viszont minden vasárnap misére hívta a fél falut.' },
    { t: 16.8, ig: 21.6, ki: 'pap', anim: 'interact-right', szoveg: 'Porból lettél, porrá leszel. Gazsi bácsi előbb pálinkává lett.' },
    { t: 22.4, ig: 26.6, ki: 'lajos', szoveg: 'Gazsi bácsi a falu oszlopa volt. Ezért róla nevezzük el…' },
    { t: 26.8, ig: 31.2, ki: 'lajos', anim: 'emote-yes', szoveg: '…a készülő uniós szennyvíztisztítót. Hetvenmillió forint.' },
    { t: 31.4, ig: 37.6, ki: 'lajos', szoveg: 'Jövőre kezdjük. Tavaly is ezt mondtam, és tavaly is igazam volt.' },
    { t: 38.4, ig: 42.6, ki: 'lacika', anim: 'interact-right', szoveg: 'Részvétem, öcsi. Kurva jó koporsó. Gyári?' },
    { t: 42.8, ig: 47.6, ki: 'lacika', szoveg: 'Kétmillió a pajtáért, üsttel együtt. Ma még kétmillió.' },
    { t: 47.8, ig: 52.6, ki: 'lacika', szoveg: 'Holnap egy. Szerdán meg te úszol a hordóban, mint az öreg.' },
    { t: 52.8, ig: 55.8, ki: 'kovacs', szoveg: '(halkan) Ez most azt mondta, amit hallottam?' },
    { t: 56.4, ig: 60.6, ki: 'lacika', szoveg: 'Na, mi van? Pesten így néznek a startupperek?' },
  ],
  esemeny: [{ t: 0, mit: 'gyaszolokAll' }, { t: 38, mit: 'lacikaKoporson' }, { t: 74, mit: 'dontes' }],
};

/** A döntés a koporsónál. Mindhárom ág verekedéshez vezet; a különbség, hogy ki üt először, és mit jegyez meg a falu. */
export const D_LACIKA = {
  kerdes: 'Bokor Lacika a nagyapád koporsóján könyököl.',
  valaszok: [
    { id: 'behuz', szoveg: 'Behúzol neki.', cimke: 'veres', sor: { ki: 'kovacs', szoveg: 'Na. A cetli harmadik pontja ennyit ért.' } },
    { id: 'kop', szoveg: 'Leköpöd a cipőjét.', cimke: null, sor: { ki: 'lacika', szoveg: 'Olasz bőr, te paraszt! Fiúk!' } },
    { id: 'hagy', szoveg: 'Szó nélkül hátrébb lépsz.', cimke: 'bekes',
      sor: { ki: 'lacika', szoveg: 'Gondoltam. Az öreg is ilyen csendes volt a végén.' },
      utana: 'lacikaRugKoporsot' },   // Lacika belerúg a koporsóba, nagyapa keze kifordul, Kovács bácsi üt elsőnek
  ],
};

/** Sorok a verekedés alatt (véletlen sorrend, ki-szűrővel; a motor 4–7 mp-enként mond egyet). */
export const VEREKEDES_SOROK = [
  { ki: 'kovacsne', szoveg: 'Én csak a koszorút hoztam! Az is Gyári volt, bassza meg!' },
  { ki: 'pap', szoveg: 'Ne a ravatalozóban! Az felújított, uniós!' },
  { ki: 'lajos', szoveg: 'Ez nem verekedés, ez lakossági fórum!' },
  { ki: 'kocsmaros', szoveg: 'Aki eltöri a széket, kifizeti! Aki a fejét, az nem!' },
  { ki: 'gyari', szoveg: 'Gyári íz, gyári ár, gyári pofon!' },
  { ki: 'gyari', szoveg: 'A főnök azt mondta, csak megijesztünk! Ki hozott kapát?!' },
  { ki: 'kovacs', szoveg: 'Hetvenkét éves vagyok, fiam, és még mindig ütök!' },
  { ki: 'gyaszolo', szoveg: 'Szép temetés. Az enyémen is legyen ilyen.' },
];

/** A halottaskocsi elrablása (rövid átvezető a verekedés végén). */
export const ATV_ELRABLAS = {
  id: 'h1_elrablas', hossz: 12, rel: 'sir',
  kamera: [
    { t: 0, pos: [-4, 1.8, 8], nez: [0, 1.0, 0], fov: 48 },
    { t: 11.9, pos: [-5, 2.2, 12], nez: [0, 1.2, 14], fov: 50 },
  ],
  sorok: [
    { t: 0.3, ig: 3.6, ki: 'lacika', szoveg: 'Pakoljátok be az öreget! A Gyáriban senki nem boncol!' },
    { t: 3.8, ig: 7.4, ki: 'kovacs', szoveg: 'Viszik a nagyapádat, fiam! Boncolás nélkül!' },
    { t: 7.6, ig: 11.6, ki: 'kovacsne', szoveg: 'A koszorút legalább hagyják itt, az kétezer forint volt!' },
  ],
  esemeny: [{ t: 0.3, mit: 'koporsoBe' }, { t: 7, mit: 'hullaskocsiIndul' }],
};

/** A halottaskocsi árokba megy: a koporsó kirepül, nagyapa a napraforgóban landol. */
export const ATV_AROK = {
  id: 'h1_arok', hossz: 18,
  sorok: [
    { t: 1.0, ig: 4.6, ki: 'gyari', szoveg: 'Bazmeg, a főnök ezt nem fogja szeretni.' },
    { t: 5.0, ig: 9.4, ki: 'kovacs', szoveg: '(lihegve érkezik) Ötven évig nem kapták el. Most mi is alig.' },
    { t: 9.8, ig: 14.4, ki: 'kovacs', szoveg: 'Az orvos holnap megnézi. Ingyen. Neki is nagyapád főzött.' },
    { t: 14.6, ig: 17.6, ki: 'cetli', szoveg: 'Nagyapa a napraforgóban fekszik, a kezében egy szál koszorú.' },
  ],
  esemeny: [{ t: 0, mit: 'arokbaHajt' }, { t: 0.8, mit: 'koporsoKirepul' }],
};

/** A nap zárása: kártya, a falu ítélete, és a keddi horog. */
export const ZARAS_HETFO = {
  cim: 'HÉTFŐ — VÉGE',
  falu: {
    bekes: 'A falu szerint: „a kis Gazsi”. Csendes gyerek, de üt, ha kell.',
    vegyes: 'A falu szerint: „a kis Gazsi, a pesti”. Senki nem tudja, mire számítson.',
    veres: 'A falu szerint: „a pesti hentes”. A kocsmában már nem ül melléd senki.',
  },
  sms: [
    { ki: 'Robi (uzsorás)', szoveg: 'Holnap 2,8 milla. Vagy a térded. Te választasz, tesó.' },
    { ki: 'Kovács bácsi', szoveg: 'Hajnali hatkor disznóvágás nálunk. Hozz kést. Meg Lacika emberét, ha megvan még.' },
  ],
  kovetkezo: 'KEDD — Disznóvágás',
};

// ==================================================================================================== KEDD
// A motor: js/tortenet/kedd.js (+ keddKellek.js). A Hétfő zárókártyája után magától indul (másnap hajnal, 5:30).
// Helyek (világkoordináta, a tanya mellett nyugatra Kovácsék udvara; a Gémeskút a legelőn, vilag/tanyavilag.js):
//   kovacsUdvar: a pörzsölő; bozsiKapu: Bözsi néni kapuja a Felvégen; kut: a gémeskút káva-közepe.
// A falu emlékezete: a kihallgatás és Robi a nap két teendő-címkéje; a nap címkéje a halottakból és a választásokból.

CETLI.kedd = {
  cim: 'KEDD',
  pontok: [
    { id: 'diszno', szoveg: 'Hajnali hatkor disznóvágás Kovácséknál. Vigyél kést, az övé életlen.', utana: '(Mint ő.)' },
    { id: 'funyiro', szoveg: 'Vidd vissza Bözsinek a fűnyíróját. Mondd meg neki, hogy köszönöm. Mindent.' },
    { id: 'robi', szoveg: 'Fizesd ki a pesti piócádat. A pénz a Gémeskútban van, a vödör alatt.', utana: '(Ne kérdezd, honnan.)' },
  ],
  alairas: '— G.',
};

/** Szereplők a Kedden (a Hétfőé is él: kovacs, kovacsne, erno). */
export const SZEREPLOK_KEDD = {
  csabi:   { nev: 'Gyári Csabi', leiras: 'Lacika embere; az éjjel benzineskannával kapták el a pajta mögött' },
  pasztor: { nev: 'Józsi, a pásztor' },
  robi:    { nev: 'Robi, az uzsorás' },
  gorilla: { nev: 'Robi embere' },
  bozsi:   { nev: 'Bözsi néni' },
};

/** Hangolás (mp, m, perc). */
export const H2 = {
  ido: { szorzo: 0.2, kezd: 5.5, vagas: 6, robiHatar: 15, este: 20 },   // óra; 1 valós mp ≈ 1,2 játékperc
  // kovacsUdvar: a pörzsölő Kovácsék háza előtt, a diófától 7 m-re nyugatra (a fa a kamerát takarta, képpel 2026-12-12);
  // bozsiKapu: a Felvég nyugati során, a z = −195-ös telek kapunyílása (felveg.js kertesHaz: kerítés x = 230 − 3,6, a kapu a
  // szakasz 0,62–0,8 részén); kut: a Gémeskút káva-közepe (tanyavilag.js gemeskut(ctx, −930, −160))
  hely: { kovacsUdvar: [-27.0, 4.8], csabiOszlop: [-27.4, 4.2], bozsiKapu: [226.4, -190.8], funyiro: [3.6, -4.2], haza: [0.6, 13.9], kut: [-930, -160] },
  tav: { erkez: 7, csabi: 1.9, lang: 2.2, funyiro: 2.0, bozsi: 6, kut: 2.6, haza: 7, tomeg: 120 },
  lang: { tartMp: 1.6 },                  // a megfélemlítés: ennyi mp-ig tartod a kést a lángban (E nyomva)
  gem: { tartMp: 2.4 },                   // a gém lehúzása (E nyomva) — a vödör alatt a befőttesüveg
  penz: { kut: 3200000, robi: 2800000 },
  verekedes: { robiHp: 140, gorillaHp: 110, npcSebzes: 0.5, maxMp: 120 },
  csabiHp: 50,                            // a disznósajt ágon egy szúrás (a kés 62 ± 15%) elég
  kes: { nev: 'kés', sebz: 62, becsap: 0.12, vege: 0.42, tav: 1.7, tompa: false, stop: 0.08, ledont: false, loki: 0.5, ver: 1.0 },
  veresHatar: 1,
};

/** A nap lépései (a HUD célsora). */
export const K_KEDD = {
  id: 'kedd',
  lepesek: [
    { id: 'reggel', cel: 'Hajnali hat. Menj át Kovácsékhoz, disznóvágás.', hely: 'kovacsUdvar' },
    { id: 'disznovagas', cel: 'A pörzsölő Kovácsék udvarán.', hely: 'kovacsUdvar' },
    { id: 'kihallgatas', cel: 'Gyári Csabi a pörzsölő mellett.', hely: 'csabiOszlop' },
    { id: 'erno', cel: 'Valaki áll Kovácsék kapujában.', hely: null },
    { id: 'funyiro', cel: 'Vidd vissza a fűnyírót Bözsi néninek a Felvégre.', hely: 'funyiro' },
    { id: 'gemeskut', cel: 'Nagyapa pénze a Gémeskútban. Délután háromig.', hely: 'kut' },
    { id: 'robi', cel: 'Robi, az uzsorás.', hely: null },
    { id: 'este', cel: 'Menj haza.', hely: 'haza' },
  ],
};

/** A disznóvágás (rel: 'udvar' — x jobbra a kapu felől nézve, z a pörzsölőtől a kapu felé, y a talaj fölött). */
export const ATV_DISZNO = {
  id: 'h2_diszno', hossz: 44, rel: 'udvar',
  kamera: [
    { t: 0, pos: [-1.5, 3.4, 8.6], nez: [0, 0.4, 0], fov: 50 },        // a fű fölött: a disznó a szalmán látsszon
    { t: 6.9, pos: [-0.8, 2.6, 5.4], nez: [0, 0.35, 0], fov: 44 },
    { t: 7, vagas: true, pos: [1.6, 1.6, 2.4], nez: [-0.9, 1.5, 0.9], fov: 36 },      // Kovács
    { t: 15.9, pos: [1.4, 1.6, 2.2], nez: [-0.9, 1.5, 0.9], fov: 32 },
    { t: 16, vagas: true, pos: [0.2, 1.3, 1.6], nez: [-3.2, 1.0, -1.4], fov: 38 },    // Csabi az oszlopon
    { t: 26.9, pos: [0.0, 1.3, 1.3], nez: [-3.2, 1.0, -1.4], fov: 32 },
    { t: 27, vagas: true, pos: [-1.2, 1.6, 3.2], nez: [2.2, 1.5, 1.8], fov: 36 },     // Kovácsné a lavórral
    { t: 33.9, pos: [-1.0, 1.6, 3.0], nez: [2.2, 1.5, 1.8], fov: 32 },
    { t: 34, vagas: true, pos: [0.9, 1.65, 3.6], nez: [-3.2, 1.2, -1.4], fov: 40 },   // a játékos szeme: Csabi
    { t: 44, pos: [0.7, 1.65, 3.2], nez: [-3.2, 1.2, -1.4], fov: 34 },
  ],
  sorok: [
    { t: 1.0, ig: 5.6, ki: 'cetli', szoveg: 'Hajnali hat. A disznó már a szalmán fekszik. Kovács bácsi előbb kelt.' },
    { t: 7.4, ig: 11.4, ki: 'kovacs', szoveg: 'Na végre. A disznó kilenc éve várta ezt a napot. Én hatvanöt éve.' },
    { t: 11.6, ig: 15.8, ki: 'kovacs', anim: 'interact-right', szoveg: 'Ezt meg az éjjel fogtam a pajtád mögött. Benzineskanna, öngyújtó.' },
    { t: 16.4, ig: 20.2, ki: 'csabi', szoveg: 'Csak cigizni mentem! A benzin a hobbim!' },
    { t: 20.4, ig: 26.6, ki: 'csabi', szoveg: 'Ez az Európai Unió, bazmeg! Jogaim vannak! Lacika ügyvédje a polgármester unokaöccse!' },
    { t: 27.4, ig: 33.6, ki: 'kovacsne', anim: 'emote-yes', szoveg: 'Akkor pont annyit ér, mint te. Hajnali hatkor józanul nem vágunk disznót, az barbárság.' },
    { t: 34.4, ig: 38.6, ki: 'kovacs', szoveg: 'Itt a kés. Te vagy Gazsi unokája. Te döntöd el, mi legyen vele.' },
    { t: 38.8, ig: 43.6, ki: 'csabi', szoveg: 'Tesó. Tesókám. Én csak gyári dolgozó vagyok. Minimálbéren!' },
  ],
  esemeny: [{ t: 0, mit: 'udvarAll' }, { t: 11.6, mit: 'lang' }, { t: 34.4, mit: 'kesAtad' }, { t: 44, mit: 'dontes' }],
};

/** A döntés a pörzsölőnél. Mindhárom ágon kiderül: Halmi Ernő Ladája állt a dűlőn azon az éjjelen. */
export const D_CSABI = {
  kerdes: 'Gyári Csabi a pörzsölő mellett, a kezén a kötél. A kés a te kezedben.',
  valaszok: [
    { id: 'elenged', szoveg: 'Elvágod a kötelét.', cimke: 'bekes', cel: 'E: elvágod a kötelet.',
      sor: { ki: 'kovacs', szoveg: 'Elengeded? Gazsi is ilyen puha volt. Csak ő pálinkával ölt.' },
      vallomas: [
        { ki: 'csabi', szoveg: 'Kösz, tesó. Figyelj: aznap éjjel nem mi voltunk a pajtádnál.', mp: 3.6 },
        { ki: 'csabi', szoveg: 'A pénzügyőr Ladája állt a dűlőn. Lacika csak a pajtát akarja, nem hullát.', mp: 4.4 },
      ] },
    { id: 'megfelemlit', szoveg: 'Megmutatod neki, mi a pörzsölés.', cimke: null, cel: 'Tartsd a kést a lángba (E nyomva).',
      sor: { ki: 'kovacsne', szoveg: 'Ne a disznó mellett! Azt még megesszük!' },
      vallomas: [
        { ki: 'csabi', szoveg: 'Jó, jó, mondom! Halmi Ernő! A pénzügyőr Ladája állt a dűlőn aznap éjjel!', mp: 4.0 },
        { ki: 'csabi', szoveg: 'Ennyit tudok, esküszöm! Basszus, összeszartam magam.', mp: 3.4 },
        { ki: 'kovacsne', szoveg: 'Gyári nadrág. Az is szarból van.', mp: 3.2 },
      ] },
    { id: 'disznosajt', szoveg: 'Disznósajt lesz belőle.', cimke: 'veres', cel: 'Bal klikk: a kés.',
      sor: { ki: 'csabi', szoveg: 'Várj! Ernő! A pénzügyőr Ladája állt a dűlőn aznap éjjel! Mondtam! Most elengedsz, ugye?' },
      vallomas: [
        { ki: 'kovacs', szoveg: '(hosszú csend) Hát. Disznósajtnak sovány.', mp: 3.4 },
        { ki: 'kovacsne', szoveg: 'Én nem láttam semmit. Bözsi is mindig ezt mondja, és őt se zárták még be.', mp: 4.2 },
        { ki: 'kovacs', szoveg: 'Zsákba vele. A Gémeskút mély, a pásztor meg vak, ha fizetnek neki.', mp: 4.0 },
      ] },
  ],
};

/** A fordulat: Halmi Ernő a vágás után a kapuban (rel: 'udvar'). */
export const ATV_ERNO = {
  id: 'h2_erno', hossz: 36, rel: 'udvar',
  kamera: [
    { t: 0, pos: [-0.6, 1.7, 2.0], nez: [1.2, 1.5, 7.4], fov: 44 },
    { t: 6.9, pos: [-0.3, 1.7, 3.0], nez: [1.2, 1.55, 7.4], fov: 36 },
    { t: 7, vagas: true, pos: [0.3, 1.5, 5.4], nez: [1.2, 1.35, 7.4], fov: 38 },      // Ernő közelije (a kolbász a kezében is látszik)
    { t: 27.9, pos: [0.45, 1.52, 5.7], nez: [1.2, 1.4, 7.4], fov: 33 },
    { t: 28, vagas: true, pos: [2.2, 1.6, 3.4], nez: [-0.6, 1.5, 1.4], fov: 36 },     // Kovács
    { t: 36, pos: [2.0, 1.6, 3.2], nez: [-0.6, 1.5, 1.4], fov: 32 },
  ],
  sorok: [
    { t: 0.6, ig: 4.8, ki: 'erno', szoveg: 'Jó reggelt. Pénzügyőrség. Disznóvágás engedély nélkül, pálinka zár nélkül.' },
    { t: 5.0, ig: 8.6, ki: 'erno', anim: 'interact-right', szoveg: 'Ezt a kolbászt bizonyítékként lefoglalom.' },
    { t: 8.8, ig: 13.4, ki: 'erno', szoveg: 'Nagyapád nem csúszott meg, fiam. Én húztam ki a hordóból. Fejjel lefelé, mint egy uborkát.' },
    { t: 13.6, ig: 17.6, ki: 'erno', szoveg: 'Havi félmillió, és nem emlékszem semmire.' },
    { t: 17.8, ig: 22.6, ki: 'erno', szoveg: '$AG' },   // a kihallgatás ága szerint (ATV_ERNO_AG)
    { t: 22.8, ig: 27.6, ki: 'erno', szoveg: 'Péntekig. Utána emlékezni kezdek. A Hivatal szereti, ha emlékszem.' },
    { t: 28.4, ig: 31.8, ki: 'kovacs', szoveg: 'Harminc éve iszik ingyen ebben a faluban. Most már pénzt is akar.' },
    { t: 32.0, ig: 35.8, ki: 'kovacs', szoveg: 'Az öreg pénze a Gémeskútban van. Mindig mondta: ha baj van, a vödör alatt.' },
  ],
  esemeny: [{ t: 0, mit: 'ernoBe' }, { t: 5.0, mit: 'kolbasz' }, { t: 27.8, mit: 'ernoEl' }],
};
export const ATV_ERNO_AG = {
  elenged: 'Se a hordóra, se arra a gyári gyerekre, akit most futni hagytál.',
  megfelemlit: 'Se a hordóra, se a gyári gyerek nadrágjára. Az a szag emlékezetes.',
  disznosajt: 'Se a hordóra, se erre a disznóra. Se arra a másikra, ott a zsákban.',
};

/** Bözsi néni a Felvégen (rövid; rel nélkül — a motor a kapuhoz igazítja). */
export const ATV_BOZSI = {
  id: 'h2_bozsi', hossz: 17,
  sorok: [
    { t: 0.6, ig: 4.6, ki: 'bozsi', szoveg: 'A fűnyíróm! Tizenöt évig volt kölcsönben. Mint Gazsi.' },
    { t: 4.8, ig: 9.2, ki: 'bozsi', szoveg: 'Azt üzente, köszöni? Mindent? Az a vén kecske.' },
    { t: 9.4, ig: 16.6, ki: 'bozsi', szoveg: '$AG' },
  ],
  esemeny: [{ t: 0, mit: 'bozsiBe' }],
};
export const ATV_BOZSI_AG = {
  zsak: 'És az a zsák a csomagtartóban, kisfiam? Disznósajt? Gazsi is mindig hozott, ha bűntudata volt.',
  ures: 'A polgármester is hozott egy fűnyírót. Uniós pénzből, három évre. Azóta se láttam.',
};

/** A Gémeskút: a pásztor beszólásai (a motor a helyzethez választ). */
export const PASZTOR = {
  erkez: 'Jó napot. A tehenek nem beszélnek. Én se, ha fizetnek.',
  zsak: 'Az a kút harminc éve nem iható. Most már végképp.',
  gem: 'Gazsi bácsi is ide járt. Üres vödörrel jött, és mindig mosolygott.',
  robi: 'Én ezt se láttam. Ötezer forint.',
};

/** Robi a kútnál (rövid, a motor a kút köré rendezi). */
export const ATV_ROBI = {
  id: 'h2_robi', hossz: 15,
  sorok: [
    { t: 0.6, ig: 5.0, ki: 'robi', szoveg: 'Tesó! Tudtam, hogy az öreg ide dugta. Mindenki tudta, csak a kút volt mély.' },
    { t: 5.2, ig: 9.4, ki: 'robi', anim: 'interact-right', szoveg: 'Kettő-nyolc, kamatostul. A kamat a térded.' },
    { t: 9.6, ig: 14.6, ki: 'robi', szoveg: 'Látod, ez a különbség köztem meg a bank közt. Én a szemedbe nézek, mielőtt kibaszlak.' },
  ],
  esemeny: [{ t: 0, mit: 'robiBe' }, { t: 15, mit: 'dontes' }],
};
export const D_ROBI = {
  kerdes: 'Robi, az uzsorás, a markát tartja. Mögötte az embere.',
  valaszok: [
    { id: 'fizet', szoveg: 'Kifizeted. (2,8 millió)', cimke: 'bekes', sor: { ki: 'robi', szoveg: 'Öröm veled üzletelni. Nagyapád is mindig fizetett. Néha.' } },
    { id: 'kutba', szoveg: 'Azt mondod, ugorjon a kútba.', cimke: 'veres', sor: { ki: 'robi', szoveg: 'Feri! A térdét!' } },
  ],
};
export const ROBI_SOROK = [
  { ki: 'robi', szoveg: 'A bank is így kezdte velem, tesó!' },
  { ki: 'gorilla', szoveg: 'Melyik térd, főnök? A bal vagy a jobb?' },
  { ki: 'pasztor', szoveg: 'Ne a vályúnál, abból isznak a tehenek!' },
  { ki: 'robi', szoveg: 'Ezt beírom a kamatba!' },
  { ki: 'gorilla', szoveg: 'Pesten ezt ügyvéd intézi, bazmeg!' },
];

/** A nap zárása. */
export const ZARAS_KEDD = {
  cim: 'KEDD — VÉGE',
  falu: {
    bekes: 'A falu szerint: „a kis Gazsi elengedte a Gyárit”. A kocsmában ketten is kezet fognak veled.',
    vegyes: 'A falu szerint: „a pesti a disznóvágáson”. Kovácsné mindenkinek elmesélte. Kétszer.',
    veres: 'A falu szerint: „a pesti hentes”. Kovácséknál a disznósajtot senki nem kéri.',
  },
  sms: [
    { ki: 'Halmi Ernő', szoveg: 'Péntek. Félmillió. Borítékban, a kocsma mögött. Szép napot.' },
    { ki: 'Kovács bácsi', szoveg: 'Holnap húsz liter a csárdába. A csárdás nem fizet, ha józan vagy. Gyere részegen.' },
  ],
  smsRobi: { fizet: { ki: 'Robi (uzsorás)', szoveg: 'Rendezve, tesó. Ha megint kell, tudod a számom. Mindenki tudja.' },
    kutba: { ki: 'Robi (uzsorás)', szoveg: 'Ezt még visszakapod. Kamatostul. A térdeddel együtt.' },
    nincs: { ki: 'Robi (uzsorás)', szoveg: 'Nem jöttél. Holnap én jövök.' } },
  kovetkezo: 'SZERDA — Csárda',
};
