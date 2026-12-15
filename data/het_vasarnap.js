// Kisüsti — v9 MAX (TERV-MAX.md M1e, TERV-v9 3. pont): „Egy hét”, a hetedik nap, a VASÁRNAP („Elévülés”), a zárónap.
// A forgatókönyv gépi formája; a motor: js/tortenet/vasarnap.js, a kellékek: vasarnapKellek.js, a helyszínek: vilag/nap_vasarnap.js.
//
// Folyam (K_VASARNAP): hajnal, a Szélső tanya (a rejtek; ATV_REJTEK, Dzsenifer) → a hét nyomai (NYOMOK: köröm és hüvely,
// hamisított számlák, a gyónás, Dzsenifer vallomása, Lajos főkönyve) → Lajos emberei (ATV_VADASZOK; verekedés vagy menekülés
// autóval, üldözéssel) → a híd a Fő úton (ATV_HID, D_ERNO: fizetsz, vagy leütöd Ernőt, és a csomagtartóba kerül) → a döntés a
// híd közepén (ATV_DONTES, D_VEGE) → három befejezés, mindegyik játszható csúcsponttal, rendezett záró átvezetővel:
//   sajto: üldözés a Kisvárosba, a Hírlap szerkesztősége (ATV_SZERK), letartóztatás → ATV_VEG_SAJTO (a falu újságot olvas, a cellád)
//   ur:    a Hivatal (ATV_LAJOS, D_LAJOS) → a Felső-holtág stégje (ATV_STEG), leszámolás, a víz → ATV_VEG_UR (az arcképed, Kovácsné)
//   tuz:   a Hivatal, a Gyári raktára, nagyapa pajtája lángol → a csónak Dzseniferrel → ATV_VEG_TUZ (köd)
// → zárókártya (a hét összesítése) → stáblista (STABLISTA) → szabad játék.
//
// Hangnem (TERV-v9 2.): R-es fekete komédia; a poén a hatalmon csattan (polgármester, pénzügyőr, Gyári). Gyerek nincs ott, ahol
// erőszak zajlik; szexuális tartalom nincs (a jegyző és a polgármester „alsógatyában” menekül — ennyi).
// Minden kimondott sor egyedi azonosítóval (id), a Kedd formájában: { t, ig, ki, szoveg } (átvezető) vagy { ki, szoveg, mp }.

/** Szereplők a Vasárnapon (a Hétfő/Kedd szereplői is élnek: kovacs, kovacsne, erno, lajos). A `tipus` a tipusok.js kulcsa vagy a
 *  kiosztas.js-é; a motor tartalékot ad, ha a szereplő-csomag (M3b) típusa még nincs meg. */
export const SZEREPLOK_VASARNAP = {
  dzsenifer:  { nev: 'Dzsenifer', tipus: 'tancosno', leiras: 'a lagzi táncosnője, nagyapa szerelme; felnőtt, a saját feltételeivel' },
  lajos:      { nev: 'Bokor Lajos polgármester', tipus: 'lajos' },
  erno:       { nev: 'Halmi Ernő', tipus: 'erno' },
  toni:       { nev: 'Tóni, Ernő sógora', tipus: 'penzugyor' },
  gyari1:     { nev: 'Gyári ember', tipus: 'munkas' },
  gyari2:     { nev: 'Gyári ember', tipus: 'munkas' },
  csabi:      { nev: 'Gyári Csabi', tipus: 'munkas' },
  testor1:    { nev: 'Lajos testőre', tipus: 'munkas' },
  testor2:    { nev: 'Lajos testőre', tipus: 'munkas' },
  szerkeszto: { nev: 'Edit, a főszerkesztő', tipus: 'neni_macko' },
  kapitany:   { nev: 'a rendőrkapitány', tipus: 'rendor' },
  jegyzo:     { nev: 'a jegyző', tipus: 'neni_macko' },
  kovacs:     { nev: 'Kovács bácsi' },
  kovacsne:   { nev: 'Kovácsné' },
};

/** Nagyapa utolsó cetlije: egy pont. */
export const CETLI_VASARNAP = {
  cim: 'VASÁRNAP',
  pontok: [
    { id: 'dontes', szoveg: 'Dönts.', utana: '(Köröm, számla, gyónás, Dzsenifer, a főkönyv. Most már mindent tudsz. Én is tudtam. Nekem nem volt hetem.)' },
  ],
  alairas: '— G.',
};

/** Hangolás (mp, m, m/s, perc, Ft). A tervezői számok csak itt élnek. */
export const H7 = {
  ido: { szorzo: 0.2, kezd: 6.5, este: 19 },          // óra; 1 valós mp ≈ 1,2 játékperc (mint a Kedd)
  tav: { nyom: 2.0, dzsenifer: 2.4, kazal: 2.6, hidIndul: 38, hivatal: 4.5, lajos: 5.0, steg: 26, evezo: 2.2, test: 2.6, viz: 3.2,
    tuz: 3.2, csonak: 3.4, szerkesztoseg: 5.0, haza: 7 },
  nyom: { kazalMp: 1.8 },                              // a főkönyv kiásása a kazalból (E nyomva)
  vadaszok: { erkezMp: 150, nyomUtan: 5, menekulTav: 210, menekulMp: 2.5, hp: 70, sebzes: 0.55, maxMp: 150 },
  uldozes: { seb: 25, gyors: 1.0, utolerTav: 6.5, utolerMp: 3.2, ramm: 9.0, elakadMp: 2.2, morzsa: 4, elonyMp: 2.5 },
  hid: { ernoPenz: 500000, ernoHp: 120, toniHp: 75, sebzes: 0.6, maxMp: 150 },
  hivatal: { lajosHp: 90, testorHp: 90, sebzes: 0.6, maxMp: 150 },
  steg: { ernoHp: 110, lajosHp: 60, toniHp: 70, sebzes: 0.7, lajosSeb: 2.6, oldozMp: 6, maxMp: 180 },   // Lajos a csónakhoz fut, oldozMp alatt eloldja
  tuz: { ontMp: 2.0, celok: ['hivatal', 'gyari', 'pajta'], hatarOra: 18 },
  sajto: { hatarMp: 140 },
  evezo: { nev: 'evező', sebz: 46, becsap: 0.16, vege: 0.5, tav: 2.1, tompa: true, stop: 0.09, ledont: true, loki: 1.3, ver: 0.6 },
  veresHatar: 1,
  stablistaMp: 72,
};

/** A nap lépései (a HUD célsora). A befejezés lépései a `befejezes` szerint futnak (sajto_*, ur_*, tuz_*). */
export const K_VASARNAP = {
  id: 'vasarnap',
  lepesek: [
    { id: 'ebredes', cel: 'Szélső tanya. Vasárnap.' },
    { id: 'nyomok', cel: 'Szedd össze a hét nyomait.' },
    { id: 'vadaszok', cel: 'Lajos emberei. Verd le őket, vagy tűnj el.' },
    { id: 'hid', cel: 'A híd a Fő úton. Át kell menned rajta.' },
    { id: 'dontes', cel: 'Dönts.' },
    // befejezés (a) a sajtónak
    { id: 'sajto_uldozes', cel: 'A Kisvárosi Hírlap szerkesztősége. Előttük érj oda.', ag: 'sajto' },
    { id: 'sajto_atadas', cel: 'A szerkesztőség ajtaja.', ag: 'sajto' },
    // befejezés (b) a falu ura
    { id: 'ur_hivatal', cel: 'Bokor Lajos a Hivatalban. Vasárnap is.', ag: 'ur' },
    { id: 'ur_steg', cel: 'A Felső-holtág stégje.', ag: 'ur' },
    { id: 'ur_viz', cel: 'A holtág mély.', ag: 'ur' },
    // befejezés (c) tűz és köd
    { id: 'tuz_gyujt', cel: 'A Hivatal, a Gyári raktára, nagyapa pajtája.', ag: 'tuz' },
    { id: 'tuz_csonak', cel: 'Dzsenifer a csónakban vár, a Felső-holtágnál.', ag: 'tuz' },
    { id: 'vege', cel: '' },
  ],
};

/** A hét nyomai: melyik nap hozta, hol van a rejtekben, mit bizonyít, és mit mond rá Dzsenifer. */
export const NYOMOK = [
  { id: 'korom', nap: 'hetfo', nev: 'Köröm és hüvely', hol: 'lada',
    szoveg: 'Nagyapa letört körme és egy töltényhüvely a hordó aljáról. A hüvely szolgálati lőszer.',
    dz: { id: 'v7_dz_korom', szoveg: 'Gazsi rágta a körmét, ha hazudott. Ezt nem rágta le. Ezt letörték.' } },
  { id: 'szamlak', nap: 'szerda', nev: 'Hamisított számlák', hol: 'auto',
    szoveg: 'A csárda számlái nagyapa aláírásával. Nagyapa két éve nem írt alá semmit: remegett a keze.',
    dz: { id: 'v7_dz_szamlak', szoveg: 'Szép aláírás. Gazsié sose volt ilyen szép. Neki még a neve is dülöngélt.' } },
  { id: 'gyonas', nap: 'csutortok', nev: 'A gyónás', hol: 'kut',
    szoveg: 'Bence atya gyónása egy diktafonon, befőttesüvegben. „Nem a Bokorék voltak, fiam. Az egyenruha.”',
    dz: { id: 'v7_dz_gyonas', szoveg: 'Befőttesüvegben, a kúton. Gazsi mindent befőzött. A titkait is.' } },
  { id: 'vallomas', nap: 'pentek', nev: 'Dzsenifer vallomása', hol: 'dzsenifer',
    szoveg: 'Kézzel írt, aláírt vallomás: Halmi Ernő ölte meg nagyapát, Bokor Lajos parancsára, mert nagyapa feljelentette volna a pályázati csalást.',
    dz: { id: 'v7_dz_vallomas', szoveg: 'Tessék. Aláírtam. Életemben először írok alá olyat, amiért nem fizetnek.' } },
  { id: 'konyveles', nap: 'szombat', nev: 'Lajos főkönyve', hol: 'kazal',
    szoveg: 'Bokor Lajos főkönyve: tizenkét év uniós pénze, forintra. Az utolsó oldalon: „H. E. — Gazsi-ügy — 2 000 000.”',
    dz: { id: 'v7_dz_konyveles', szoveg: 'A szénában? Kettőnk közül te vagy a falusibb. Ki gondolta volna.' } },
];
/** A rejtek: ha egy nap nyoma hiányzik (a nap nem szerezte meg), Dzsenifer ezt mondja róla. */
export const NYOM_HIANY = { id: 'v7_dz_hiany', szoveg: 'Ami nincs meg, az nincs meg. Gazsi szerint a fél igazság is igazság, csak olcsóbb.' };

/** Ébredés a Szélső tanyán (rel: 'rejtek' — x jobbra a ponyva felől nézve, z a ponyvától az udvar felé, y a talaj fölött). */
export const ATV_REJTEK = {
  id: 'v7_rejtek', hossz: 34, rel: 'rejtek',
  kamera: [
    { t: 0, pos: [9.0, 6.5, 24.0], nez: [0, 1.0, 0], fov: 44 },             // a tanya hajnalban, a kapu felől
    { t: 6.9, pos: [6.5, 4.6, 16.0], nez: [0, 1.0, 0], fov: 40 },
    { t: 7, vagas: true, pos: [1.0, 1.6, 5.4], nez: [2.5, 1.4, 2.6], fov: 36 },     // Dzsenifer a hordókályhánál
    { t: 19.9, pos: [1.2, 1.6, 5.0], nez: [2.5, 1.45, 2.6], fov: 32 },
    { t: 20, vagas: true, pos: [-0.7, 1.45, 3.0], nez: [-2.55, 1.2, 1.05], fov: 38 },  // a nyomozófal és a láda
    { t: 26.9, pos: [-0.85, 1.45, 2.8], nez: [-2.55, 1.25, 1.05], fov: 34 },
    { t: 27, vagas: true, pos: [1.7, 1.62, 4.2], nez: [2.5, 1.55, 2.6], fov: 30 },  // Dzsenifer, közeli
    { t: 34, pos: [1.75, 1.62, 4.0], nez: [2.5, 1.55, 2.6], fov: 28 },
  ],
  sorok: [
    { id: 'v7_rejtek_01', t: 0.8, ig: 6.2, ki: 'cetli', szoveg: 'Vasárnap. A Szélső tanya. Harminc éve nem lakik itt senki, csak a varjak és a hallgatás.' },
    { id: 'v7_rejtek_02', t: 7.4, ig: 12.0, ki: 'dzsenifer', szoveg: 'Jó reggelt. Kávé van, cukor nincs. Gazsi szerint a cukor a gyengéknek való.' },
    { id: 'v7_rejtek_03', t: 12.2, ig: 19.6, ki: 'dzsenifer', szoveg: 'Lajos egész éjjel telefonált. Ernő három tanyát átkutatott. Ezt még nem, de ide is eljönnek.' },
    { id: 'v7_rejtek_04', t: 20.4, ig: 26.6, ki: 'dzsenifer', szoveg: 'Szedd össze, amit a héten összeloptál. A köröm, a számlák, a gyónás, a főkönyv. A vallomásom nálam van.' },
    { id: 'v7_rejtek_05', t: 27.4, ig: 33.6, ki: 'dzsenifer', anim: 'interact-right', szoveg: 'Aztán döntesz. Gazsi soha nem tudott dönteni. Ezért halt meg, és ezért szerettem.' },
  ],
  esemeny: [{ t: 0, mit: 'rejtekAll' }, { t: 7.0, mit: 'kave' }],
};

/** Lajos emberei érkeznek a dűlőn (rel: 'kapu' — x jobbra a tanyából kinézve, z a kaputól az út felé). */
export const ATV_VADASZOK = {
  id: 'v7_vadaszok', hossz: 16, rel: 'kapu',
  kamera: [
    { t: 0, pos: [-4.0, 2.2, -6.0], nez: [1.0, 1.2, 16.0], fov: 46 },        // a kapuból: a kocsi a dűlőn
    { t: 6.4, pos: [-3.4, 2.0, -4.6], nez: [0.6, 1.3, 6.0], fov: 40 },
    { t: 6.5, vagas: true, pos: [1.6, 1.6, 1.8], nez: [0.0, 1.5, 5.2], fov: 34 },     // a Gyári ember közelije
    { t: 16, pos: [1.4, 1.6, 2.0], nez: [0.0, 1.5, 5.2], fov: 30 },
  ],
  sorok: [
    { id: 'v7_vad_01', t: 0.6, ig: 5.6, ki: 'cetli', szoveg: 'Egy platós a dűlőn. A Gyári színeiben. Vasárnap reggel senki nem jön ide jó szándékkal.' },
    { id: 'v7_vad_02', t: 7.0, ig: 11.2, ki: 'gyari1', anim: 'interact-right', szoveg: 'Jó reggelt, pesti! A polgármester úr üdvözöl. Meg ez a baseballütő is.' },
    { id: 'v7_vad_03', t: 11.4, ig: 15.8, ki: '$AG', szoveg: '$AG' },
  ],
  esemeny: [{ t: 0, mit: 'kocsiJon' }, { t: 6.0, mit: 'kiszallnak' }],
};
/** A második sor: ha Csabi kedden életben maradt, ő a második ember (és emlékszik). */
export const ATV_VADASZOK_AG = {
  csabi: { id: 'v7_vad_03a', ki: 'csabi', szoveg: 'Tesó. Bocs. Kedden elengedtél, de a Lacika fizet, te meg csak elengedsz.' },
  masik: { id: 'v7_vad_03b', ki: 'gyari2', szoveg: 'A főnök azt mondta, a könyvet hozzuk vissza. Rólad nem mondott semmit. Az jó jel. Neked nem.' },
};
export const VADASZ_SOROK = [
  { id: 'v7_vb_01', ki: 'gyari1', szoveg: 'Gyere ide, startupper! Pitchelj nekem!' },
  { id: 'v7_vb_02', ki: 'gyari2', szoveg: 'A könyvet, bazmeg! A térded maradhat!' },
  { id: 'v7_vb_03', ki: 'dzsenifer', szoveg: 'A bal oldalit! Az a hülyébb!' },
  { id: 'v7_vb_04', ki: 'gyari1', szoveg: 'A Lacika ezt levonja a fizetésemből!' },
  { id: 'v7_vb_05', ki: 'csabi', szoveg: 'Kedden még jóban voltunk, tesó!' },
];
export const VADASZ_MENEKUL = { id: 'v7_vad_menekul', ki: 'dzsenifer', szoveg: 'Menj! Én a földúton megyek, nem engem keresnek. Találkozunk, ahol a víz megáll.' };
export const VADASZ_VEGE = {
  harc: { id: 'v7_vad_vege_harc', ki: 'dzsenifer', szoveg: 'Ez szép volt. Gazsi is így verekedett, csak ő előtte ivott. Menj. A hídon Ernő vár.' },
  menekul: { id: 'v7_vad_vege_menekul', ki: 'cetli', szoveg: 'Lerázva. A Gyári platósa a kukoricásban áll, orral a földben. A hídon Ernő vár.' },
};

/** Halmi Ernő a hídon (rel: 'hid' — x jobbra a falu felől nézve, z a falutól a Kisváros felé, a híd nyugati vége az origó). */
export const ATV_HID = {
  id: 'v7_hid', hossz: 30, rel: 'hid',
  kamera: [
    { t: 0, pos: [-5.0, 2.2, -8.0], nez: [0.6, 1.3, 16.0], fov: 44 },        // a hídfő: a Lada keresztben, Ernő a tárcsával
    { t: 6.9, pos: [-3.8, 2.0, -4.0], nez: [0.4, 1.4, 16.0], fov: 38 },
    { t: 7, vagas: true, pos: [1.4, 1.6, 12.6], nez: [0.3, 1.55, 16.2], fov: 32 },    // Ernő közelije
    { t: 21.9, pos: [1.3, 1.6, 13.0], nez: [0.3, 1.55, 16.2], fov: 28 },
    { t: 22, vagas: true, pos: [-2.6, 1.5, 15.0], nez: [1.8, 1.45, 18.4], fov: 36 },  // Tóni a Ladánál
    { t: 30, pos: [-2.4, 1.5, 15.2], nez: [1.8, 1.45, 18.4], fov: 32 },
  ],
  sorok: [
    { id: 'v7_hid_01', t: 0.6, ig: 6.4, ki: 'erno', szoveg: 'Állj! Pénzügyőrség. Vasárnap is szolgálatban vagyok, fiam. A haza nem pihen. Csak iszik.' },
    { id: 'v7_hid_02', t: 7.4, ig: 11.8, ki: 'erno', szoveg: 'Hallom, nálad van egy könyv, ami nem a tiéd. Lajos nagyon szereti azt a könyvet.' },
    { id: 'v7_hid_03', t: 12.0, ig: 16.6, ki: 'erno', szoveg: 'Nagyapád is itt állt, ezen a hídon. Ő is azt hitte, hogy a Kisvárosba megy.' },
    { id: 'v7_hid_04', t: 16.8, ig: 21.8, ki: 'erno', anim: 'interact-right', szoveg: 'A félmillió, amit kedden ígértél, és felejtek. Vagy Tóni felejt helyettem. Ő jobban tud.' },
    { id: 'v7_hid_05', t: 22.4, ig: 27.0, ki: 'toni', szoveg: 'Én mindent elfelejtek, főnök. Az iskolát is elfelejtettem.' },
  ],
  esemeny: [{ t: 0, mit: 'hidAll' }],
};
export const D_ERNO = {
  kerdes: 'Halmi Ernő a hídon, a Lada keresztben a korlátnak állítva. Mögötte Tóni, a sógora, kezében a stoptábla.',
  valaszok: [
    { id: 'fizet', szoveg: 'Kifizeted. (félmillió)', cimke: 'bekes', cel: '',
      sor: { id: 'v7_erno_fizet', ki: 'erno', szoveg: 'Okos fiú. Nagyapád is fizetett. Aztán egyszer nem.' } },
    { id: 'leut', szoveg: 'Megmutatod neki, mire jó egy stoptábla.', cimke: 'veres', cel: 'Ernő és Tóni. Ernőt csak kiütni lehet.',
      sor: { id: 'v7_erno_leut', ki: 'erno', szoveg: 'Tóni! Fogd le! Ez hivatalos személy elleni erőszak, te barom!' } },
  ],
};
export const HID_SOROK = [
  { id: 'v7_hb_01', ki: 'erno', szoveg: 'Harminc év szolgálat, és egy pesti ver meg!' },
  { id: 'v7_hb_02', ki: 'toni', szoveg: 'Főnök, a folyóba lökjem?' },
  { id: 'v7_hb_03', ki: 'erno', szoveg: 'Ezt jegyzőkönyvezem! Ha tudok még írni!' },
  { id: 'v7_hb_04', ki: 'toni', szoveg: 'Az anyám mondta, hogy legyek vízvezeték-szerelő!' },
];
export const HID_VEGE = {
  fizet: { id: 'v7_hid_vege_fizet', ki: 'erno', szoveg: 'Lajos a Hivatalban van. Vasárnap is. Mondtam: a haza nem pihen. Szép napot, fiam.' },
  leut: { id: 'v7_hid_vege_leut', ki: 'cetli', szoveg: 'Halmi Ernő, pénzügyőr. Nyolcvan kiló, harminc év szolgálat. Most a csomagtartódban, a pótkerék mellett.' },
};

/** A döntés a híd közepén (rel: 'hid'). */
export const ATV_DONTES = {
  id: 'v7_dontes', hossz: 13, rel: 'hid',
  kamera: [
    // a te figurád a híd közepén, a korlátnál (x −0,9; z 13,5): a hídfő felől, a korlát mellől rátolva (a folyó jobbra lent)
    { t: 0, pos: [2.5, 1.85, 2.5], nez: [-0.9, 1.25, 13.5], fov: 40 },
    { t: 6.4, pos: [2.2, 1.8, 6.2], nez: [-0.9, 1.3, 13.5], fov: 33 },
    { t: 6.5, vagas: true, pos: [0.5, 1.72, 10.4], nez: [-0.7, 1.6, 120.0], fov: 48 },  // a válla fölött előre: a Kisváros útja
    { t: 13, pos: [0.4, 1.74, 11.1], nez: [-0.7, 1.6, 120.0], fov: 44 },
  ],
  sorok: [
    { id: 'v7_dontes_01', t: 0.6, ig: 6.2, ki: 'cetli', szoveg: 'A híd közepe. Mögötted a falu, előtted a Kisváros, alattad a folyó.' },
    { id: 'v7_dontes_02', t: 6.8, ig: 12.6, ki: 'cetli', szoveg: 'A táskádban a hét. A harang misére szól. Nagyapa szerint vasárnap reggel két helyen dönt az ember: a templomban vagy a kocsmában.' },
  ],
  esemeny: [{ t: 6.6, mit: 'harang' }],
};
export const D_VEGE = {
  kerdes: 'Dönts.',
  valaszok: [
    { id: 'sajto', szoveg: 'A könyvelést a sajtónak.', cimke: 'bekes' },
    { id: 'ur', szoveg: 'Ernőt és Lajost a holtágba.', cimke: 'veres' },
    { id: 'tuz', szoveg: 'Mindent felgyújtasz, és Dzseniferrel eltűnsz.', cimke: null },
  ],
};

// ================================================================ (a) a sajtónak
export const SAJTO_SMS = { ki: 'Bokor Lajos', szoveg: 'Láttak a hídon. A Kisvárosba ne menj, ott is az enyém minden. Mondd meg, hova küldjem a koszorút.' };
export const SAJTO_SOROK = [
  { id: 'v7_sb_01', ki: 'cetli', szoveg: 'A visszapillantóban a Gyári platósa. A Kisvárosig háromszáz méter.' },
  { id: 'v7_sb_02', ki: 'cetli', szoveg: 'Közelebb jönnek. Nagyapa szerint a pesti sofőr a gázpedált csak díszből tartja.' },
];
/** A Hírlap szerkesztőségének ajtaja (rel: 'szerk' — x jobbra az ajtó felől nézve, z az ajtótól a tér felé). */
export const ATV_SZERK = {
  id: 'v7_szerk', hossz: 36, rel: 'szerk',
  kamera: [
    { t: 0, pos: [3.2, 1.7, 5.2], nez: [0.0, 1.5, 0.6], fov: 40 },            // az ajtó: Edit cigarettával
    { t: 7.9, pos: [2.8, 1.65, 4.6], nez: [0.0, 1.5, 0.6], fov: 34 },
    { t: 8, vagas: true, pos: [-0.95, 1.5, 1.3], nez: [0.05, 1.38, -0.15], fov: 34 },     // Edit közelije a főkönyvvel
    { t: 17.9, pos: [-0.88, 1.5, 1.18], nez: [0.05, 1.38, -0.15], fov: 30 },
    { t: 18, vagas: true, pos: [2.8, 1.9, 9.6], nez: [-1.2, 1.3, 4.4], fov: 40 },     // a rendőrautó, a kapitány
    { t: 27.9, pos: [2.5, 1.85, 9.0], nez: [-1.2, 1.35, 4.4], fov: 36 },
    { t: 28, vagas: true, pos: [-1.0, 1.52, 1.35], nez: [0.05, 1.4, -0.15], fov: 32 },     // Edit utolsó sora
    { t: 36, pos: [-0.9, 1.52, 1.2], nez: [0.05, 1.4, -0.15], fov: 28 },
  ],
  sorok: [
    { id: 'v7_szerk_01', t: 0.6, ig: 4.6, ki: 'szerkeszto', szoveg: 'Vasárnap zárva vagyunk. Mi az? Ha versek, a kukába.' },
    { id: 'v7_szerk_02', t: 4.8, ig: 7.8, ki: 'szerkeszto', anim: 'interact-right', szoveg: '…Ez Bokor Lajos kézírása.' },
    { id: 'v7_szerk_03', t: 8.4, ig: 12.8, ki: 'szerkeszto', szoveg: 'Tizenkét év. Forintra. Fiam, ez nem cikk. Ez különszám.' },
    { id: 'v7_szerk_04', t: 13.0, ig: 17.8, ki: 'szerkeszto', szoveg: 'Harminc éve várok erre. Közben megírtam négyszáz szüreti bált.' },
    { id: 'v7_szerk_05', t: 18.4, ig: 22.8, ki: 'kapitany', szoveg: 'Rendőrség! Kezeket a fejre! Lopás, garázdaság, és amit Lajos bácsi még kitalál.' },
    { id: 'v7_szerk_06', t: 23.0, ig: 27.8, ki: 'kapitany', szoveg: 'Az ügyvéded a polgármester unokaöccse lesz. Sok szerencsét, fiam.' },
    { id: 'v7_szerk_07', t: 28.4, ig: 35.6, ki: 'szerkeszto', szoveg: 'Hétfőn címlap. Kedden te vagy a hős. Szerdára mindenki elfelejt. De a falu megmarad.' },
  ],
  esemeny: [{ t: 0, mit: 'szerkAll' }, { t: 4.8, mit: 'konyvAtad' }, { t: 17.6, mit: 'szirena' }, { t: 18.0, mit: 'rendorBe' }],
};
/** A záró átvezető: a falu újságot olvas, a cellád (a motor rendezi helyszínenként). */
export const ATV_VEG_SAJTO = {
  id: 'v7_veg_sajto', hossz: 34,
  sorok: [
    { id: 'v7_vs_01', t: 0.6, ig: 7.4, ki: 'cetli', szoveg: 'Hétfő reggel Kovácsné a kerítésnél olvasta. Kétszer. Aztán felolvasta Bözsinek.' },
    { id: 'v7_vs_02', t: 8.4, ig: 15.4, ki: 'cetli', szoveg: 'A kocsmában senki nem beszélt. Mindenki olvasott. A kocsmáros szerint ilyen még a rendszerváltáskor sem volt.' },
    { id: 'v7_vs_03', t: 16.4, ig: 24.0, ki: 'cetli', szoveg: 'Bokor Lajos lemondott. Halmi Ernő „egészségügyi okokból” nyugdíjba ment. A pálinkát Kovács bácsi főzi tovább. Rosszul.' },
    { id: 'v7_vs_04', t: 25.0, ig: 33.6, ki: 'cetli', szoveg: 'A falu megmaradt. Te négy évet kaptál. A cellatársad szerint a pálinkád a legjobb, amit valaha csempészett.' },
  ],
  cim: [{ t: 30.4, ig: 33.9, szoveg: 'A KÖNYVELÉS A SAJTÓNAK' }],   // a cím a rácsos ablak fényén (nem az arcon)
};

// ================================================================ (b) a falu ura
/** A Hivatal ügyfélszolgálata (rel: 'lajos' — x jobbra az ajtó felől nézve, z a Lajos felé; a motor a ház helyi rendszeréből). */
export const ATV_LAJOS = {
  id: 'v7_lajos', hossz: 32, rel: 'lajos',
  kamera: [
    { t: 0, pos: [-1.2, 1.7, -2.6], nez: [0.4, 1.35, 1.8], fov: 46 },          // a váróterem: Lajos az iratdarálónál
    { t: 6.9, pos: [-0.9, 1.65, -1.8], nez: [0.4, 1.4, 1.8], fov: 40 },
    { t: 7, vagas: true, pos: [0.5, 1.6, 0.4], nez: [0.2, 1.55, 2.0], fov: 32 },       // Lajos közelije
    { t: 25.9, pos: [0.45, 1.6, 0.6], nez: [0.2, 1.55, 2.0], fov: 28 },
    { t: 26, vagas: true, pos: [1.6, 1.6, 0.2], nez: [-2.2, 1.5, -1.0], fov: 38 },     // a testőr
    { t: 32, pos: [1.5, 1.6, 0.3], nez: [-2.2, 1.5, -1.0], fov: 34 },
  ],
  sorok: [
    { id: 'v7_lajos_01', t: 0.6, ig: 6.6, ki: 'lajos', szoveg: 'Gazsi unokája. A Hivatal vasárnap zárva, de neked kinyitottam. Sorszámot ne húzz.' },
    { id: 'v7_lajos_02', t: 7.4, ig: 12.4, ki: 'lajos', anim: 'interact-right', szoveg: 'Tudod, mi a különbség köztem és nagyapád közt? Én pályáztam. Ő csak főzött.' },
    { id: 'v7_lajos_03', t: 12.6, ig: 17.8, ki: 'lajos', szoveg: 'Ernő túlbuzgó volt. Én csak annyit mondtam, beszéljen vele. Ernő így beszél.' },
    { id: 'v7_lajos_04', t: 18.0, ig: 25.8, ki: 'lajos', szoveg: 'Ajánlatom van: alpolgármester. Szolgálati autó, és senki nem kérdezi, mi van a Gémeskútban.' },
    { id: 'v7_lajos_05', t: 26.4, ig: 31.6, ki: 'testor1', szoveg: 'Főnök. Ez nem úgy néz ki, mint aki tárgyalni jött.' },
  ],
  esemeny: [{ t: 0, mit: 'lajosAll' }, { t: 0.4, mit: 'daralo' }],
};
export const D_LAJOS = {
  kerdes: 'Bokor Lajos az iratdaráló mellett, kezében a fél főkönyvnyi papír. Két testőr az ajtónál.',
  valaszok: [
    { id: 'horgasz', szoveg: 'Azt mondod: „Menjünk horgászni, Lajos bácsi.”', cimke: 'bekes',
      sor: { id: 'v7_lajos_horgasz', ki: 'lajos', szoveg: 'Horgászni? Jó. Ott legalább nincs térerő. Fiúk, maradjatok. Ez családi ügy.' } },
    { id: 'leut', szoveg: 'Leütöd a testőröket.', cimke: 'veres',
      sor: { id: 'v7_lajos_leut', ki: 'lajos', szoveg: 'Fiúk! Ő a sorszám nélküli! Intézzétek el!' } },
  ],
};
export const LAJOS_SOROK = [
  { id: 'v7_lb_01', ki: 'lajos', szoveg: 'Ne a fikuszt! Az uniós!' },
  { id: 'v7_lb_02', ki: 'testor1', szoveg: 'A sorszámod lejárt, pesti!' },
  { id: 'v7_lb_03', ki: 'testor2', szoveg: 'Ügyfélfogadási időn kívül nincs verekedés!' },
  { id: 'v7_lb_04', ki: 'lajos', szoveg: 'Ezt a jegyzőkönyvbe! Hol a jegyző?' },
];
export const LAJOS_VEGE = {
  horgasz: { id: 'v7_lajos_vege_horgasz', ki: 'cetli', szoveg: 'Bokor Lajos beül melléd. Bekapcsolja az övet. Harminc éve nem kapcsolta be.' },
  leut: { id: 'v7_lajos_vege_leut', ki: 'cetli', szoveg: 'Bokor Lajos polgármester a csomagtartóban. Ha Ernő is ott van, szűkösen vannak. Megérdemlik.' },
};
export const ERNO_HIVAS = { ki: 'Bokor Lajos (a telefonja)', szoveg: 'Ernő. A Felső-holtág, a stég. Hozd a borítékot. Egyedül.' };
/** A stég (rel: 'steg' — x jobbra a partról nézve, z a parttól a víz felé; az origó a stég partfelőli vége). */
export const ATV_STEG = {
  id: 'v7_steg', hossz: 32, rel: 'steg',
  kamera: [
    { t: 0, pos: [-6.0, 2.8, -10.0], nez: [0.0, 0.9, 6.0], fov: 44 },         // a part: a stég, a víz, a köd
    { t: 6.9, pos: [-4.8, 2.4, -7.0], nez: [0.0, 1.0, 6.0], fov: 40 },
    { t: 7, vagas: true, pos: [1.4, 1.5, 3.4], nez: [-0.2, 1.4, 6.0], fov: 32 },       // Ernő
    { t: 15.9, pos: [1.3, 1.5, 3.6], nez: [-0.2, 1.4, 6.0], fov: 28 },
    { t: 16, vagas: true, pos: [-0.7, 1.2, 6.5], nez: [0.35, 0.75, 8.2], fov: 44 },   // a stégen (−1,3-nál a deszka alá került)     // Lajos térdel
    { t: 23.9, pos: [-0.65, 1.16, 6.7], nez: [0.35, 0.75, 8.2], fov: 39 },
    { t: 24, vagas: true, pos: [1.6, 1.6, 2.6], nez: [-0.2, 1.4, 6.0], fov: 30 },      // Ernő utolsó szava
    { t: 32, pos: [1.5, 1.6, 2.8], nez: [-0.2, 1.4, 6.0], fov: 28 },
  ],
  sorok: [
    { id: 'v7_steg_01', t: 0.6, ig: 6.6, ki: 'cetli', szoveg: 'A Felső-holtág. Harminc éve ide kerül, ami megmarad. A víz nem kérdez, csak hízik.' },
    { id: 'v7_steg_02', t: 7.4, ig: 11.4, ki: 'erno', szoveg: 'Lajos? Te térdelsz? Ez nem a te stílusod. Te csak ülni szoktál.' },
    { id: 'v7_steg_03', t: 11.6, ig: 15.8, ki: 'erno', szoveg: 'Fiam, ha belöksz minket, ki vezeti ezt a falut? Te? Egy pesti startupper?' },
    { id: 'v7_steg_04', t: 16.4, ig: 20.0, ki: 'lajos', szoveg: 'Ernő, mondd meg neki, hogy te voltál! Én csak aláírtam!' },
    { id: 'v7_steg_05', t: 20.2, ig: 23.8, ki: 'lajos', szoveg: 'Én mindent csak aláírok! Az a dolgom!' },
    { id: 'v7_steg_06', t: 24.4, ig: 31.6, ki: 'erno', szoveg: 'Te aláírtál, én húztam. Így megy ez harminc éve, fiam. A falu meg ivott rá. Most te jössz.' },
  ],
  esemeny: [{ t: 0, mit: 'stegAll' }],
};
export const STEG_SOROK = [
  { id: 'v7_stb_01', ki: 'erno', szoveg: 'Harminc évig senki nem mert hozzám érni!' },
  { id: 'v7_stb_02', ki: 'lajos', szoveg: 'Segítség! Valaki! Akármelyik választópolgár!' },
  { id: 'v7_stb_03', ki: 'erno', szoveg: 'Ezt nem fogod megúszni! Senki nem úszik meg semmit!' },
  { id: 'v7_stb_04', ki: 'toni', szoveg: 'Én csak a sógora vagyok!' },
];
export const STEG_EVEZO = { id: 'v7_steg_evezo', ki: 'cetli', szoveg: 'Egy evező a stégen. Gazsi szerint a vízen minden evező, ami üt.' };
export const STEG_VIZ = [
  { id: 'v7_viz_erno', ki: 'cetli', szoveg: 'Halmi Ernő, pénzügyőr. Harminc év szolgálat után végre lefoglalta a holtágat.' },
  { id: 'v7_viz_lajos', ki: 'cetli', szoveg: 'Bokor Lajos, harmadik ciklus. Az utolsó pályázata: a holtág mélyítése. Saját erőből.' },
  { id: 'v7_viz_toni', ki: 'cetli', szoveg: 'Tóni, a sógor. Vízvezeték-szerelőnek kellett volna mennie. A víz most is vezeti.' },
];
export const ATV_VEG_UR = {
  id: 'v7_veg_ur', hossz: 36,
  sorok: [
    { id: 'v7_vu_01', t: 0.6, ig: 7.4, ki: 'cetli', szoveg: 'A holtág sima lett. Egy evező úszott a közepén, aztán az is elment.' },
    { id: 'v7_vu_02', t: 8.6, ig: 14.4, ki: 'cetli', szoveg: 'Az időközi választáson egyedül indultál. Száztizenkét százalékkal nyertél. Senki nem kérdezte, hogyan.' },
    { id: 'v7_vu_03', t: 15.4, ig: 21.2, ki: 'kovacsne', szoveg: 'Polgármester úr! Pogácsát hoztam. Nem mérgezett. Még nem.' },
    { id: 'v7_vu_04', t: 21.6, ig: 27.2, ki: 'kovacsne', szoveg: 'És ha valakiről tudni kell valamit… én mindent látok. Csak szóljon.' },
    { id: 'v7_vu_05', t: 28.0, ig: 35.6, ki: 'cetli', szoveg: 'Dzsenifer a pénzzel ment el, egy SMS-sel: „Te maradtál a faluval. Szerintem én jártam jobban.”' },
  ],
  cim: [{ t: 28.6, ig: 35.8, szoveg: 'A FALU URA' }],
};

// ================================================================ (c) tűz és köd
export const TUZ_SMS = { ki: 'Dzsenifer', szoveg: 'A csónak a Felső-holtágnál. Napnyugtáig várok. Utána egyedül megyek, a pénzzel.' };
export const TUZ_CELOK = {
  hivatal: { nev: 'a Hivatal', cel: 'A Hivatal. Önts benzint a lépcsőre.', kesz: { id: 'v7_tuz_hivatal', ki: 'cetli', szoveg: 'A Hivatal ég. Bokor Lajos és a jegyző egy alsógatyában rohan ki. Kettejükön összesen egy.' } },
  gyari:   { nev: 'a Gyári raktára', cel: 'A Gyári raktára a régi majorban.', kesz: { id: 'v7_tuz_gyari', ki: 'cetli', szoveg: 'A Gyári raktára ég. Kék lánggal: a metanol legalább most mutatja, mi.' } },
  pajta:   { nev: 'nagyapa pajtája', cel: 'Nagyapa pajtája. Az üst, a hordók, ötven év.', kesz: { id: 'v7_tuz_pajta', ki: 'kovacs', szoveg: 'Gazsi is így akarta volna. Csak ő előbb kiitta volna, ami bent van.' } },
};
export const TUZ_KANNA = { id: 'v7_tuz_kanna', ki: 'cetli', szoveg: 'Húsz liter benzin a csomagtartóban. Nagyapa mindig azt mondta, a benzin a szegény ember pálinkája.' };
export const ATV_VEG_TUZ = {
  id: 'v7_veg_tuz', hossz: 40,
  sorok: [
    { id: 'v7_vt_01', t: 0.6, ig: 6.8, ki: 'cetli', szoveg: 'Három füstoszlop Kisüstfalva fölött. Nagyapa szerint a falu soha nem volt ilyen szép.' },
    { id: 'v7_vt_02', t: 8.0, ig: 13.6, ki: 'dzsenifer', szoveg: 'Gazsi mindig azt mondta, egyszer elmegyünk. Csak mindig volt még egy főzés.' },
    { id: 'v7_vt_03', t: 14.0, ig: 18.8, ki: 'dzsenifer', szoveg: 'Hova megyünk? Lefelé. A folyó tudja az utat. Mindig tudta.' },
    { id: 'v7_vt_04', t: 20.0, ig: 28.0, ki: 'cetli', szoveg: 'Kisüstfalva három napig égett. A biztosító szerint villámcsapás. A tűzoltók a polgármester rokonai voltak. Nem siettek.' },
    { id: 'v7_vt_05', t: 29.0, ig: 38.6, ki: 'cetli', szoveg: 'A csónakot soha nem találták meg. A falu szerint Dzsenifer vitte el a pénzt, téged meg csak úgy, ráadásnak.' },
  ],
  cim: [{ t: 30.0, ig: 39.8, szoveg: 'TŰZ ÉS KÖD' }],
};

/** A hét zárókártyája (a stáblista előtt). */
export const ZARAS_VASARNAP = {
  cim: 'VASÁRNAP — VÉGE · EGY HÉT',
  befejezes: { sajto: 'A könyvelés a sajtónak', ur: 'A falu ura', tuz: 'Tűz és köd' },
  itelet: {
    sajto: 'A falu megmaradt. Te négy évet kaptál, a falu egy különszámot.',
    ur: 'A Hivatalban a te arcképed lóg. Kovácsné minden reggel letörli. Kétszer.',
    tuz: 'Három füstoszlop, egy csónak, egy köd. A biztosító villámcsapást írt.',
  },
  // a falu neve rólad: a hét aránya szerint (bekes / vegyes / veres), a befejezés szerint kiegészítve
  nev: {
    bekes: { sajto: '„a kis Gazsi, aki beköpte Bokorékat”', ur: '„a polgármester úr” (halkan)', tuz: '„a kis Gazsi, aki elvitte Dzsenifert”' },
    vegyes: { sajto: '„a pesti, aki beköpte Bokorékat”', ur: '„a polgármester úr” (nagyon halkan)', tuz: '„a pesti, aki felgyújtotta a falut”' },
    veres: { sajto: '„a pesti hentes, aki végül újságot írt”', ur: '„a polgármester úr” (csak suttogva)', tuz: '„a pesti hentes, aki felgyújtotta a falut”' },
  },
  napNev: { hetfo: 'Hétfő', kedd: 'Kedd', szerda: 'Szerda', csutortok: 'Csütörtök', pentek: 'Péntek', szombat: 'Szombat', vasarnap: 'Vasárnap' },
  tovabb: 'E / Space: stáblista',
};

/** A stáblista (Topshelf Studios; a stáb a szerepekkel, valódi nevek nélkül). Sorok: [fejléc] vagy [szerep, ki]. */
export const STABLISTA = [
  { t: 'nagy', s: 'TOPSHELF STUDIOS' },
  { t: 'kis', s: 'bemutatja' },
  { t: 'ures' },
  { t: 'cim', s: 'KISÜSTI' },
  { t: 'kis', s: 'Egy hét' },
  { t: 'ures' },
  { t: 'fej', s: 'Rendezés és gyártás' },
  { t: 'sor', a: 'Játékrendezés', b: 'a Topshelf Studios kreatív vezetése' },
  { t: 'sor', a: 'Gyártásvezetés', b: 'gyártásvezető' },
  { t: 'sor', a: 'Vezető játéktervezés', b: 'vezető játéktervező' },
  { t: 'fej', s: 'Történet' },
  { t: 'sor', a: 'Történet és párbeszéd', b: 'narratív tervező' },
  { t: 'sor', a: 'Nagyapa cetlijei', b: 'narratív tervező, egy üveg után' },
  { t: 'fej', s: 'Programozás' },
  { t: 'sor', a: 'Játékmenet-programozás', b: 'gameplay-programozók' },
  { t: 'sor', a: 'Motor és világ', b: 'motorprogramozó' },
  { t: 'sor', a: 'Eszközök és próbák', b: 'eszközprogramozó, build-mérnök' },
  { t: 'fej', s: 'Látvány' },
  { t: 'sor', a: 'Környezet és pálya', b: 'környezetgrafikai vezető' },
  { t: 'sor', a: 'Technikai grafika', b: 'technikai grafikus' },
  { t: 'sor', a: 'Szereplők és animáció', b: 'karaktergrafikai vezető' },
  { t: 'fej', s: 'Hang' },
  { t: 'sor', a: 'Hangdizájn', b: 'hangtervező' },
  { t: 'sor', a: 'Zene', b: 'zeneszerző' },
  { t: 'sor', a: 'Szinkron', b: 'szintetizált hangok, hangvezető' },
  { t: 'fej', s: 'Minőség' },
  { t: 'sor', a: 'Bírálat', b: 'játékélmény- és kivitelezés-bírálók' },
  { t: 'sor', a: 'Minőségbiztosítás', b: 'technikai és regressziós QA' },
  { t: 'ures' },
  { t: 'fej', s: 'Szereplők' },
  { t: 'sor', a: 'Gazsi bácsi', b: 'cetlikből' },
  { t: 'sor', a: 'Bokor Lajos', b: 'polgármester, harmadik ciklus' },
  { t: 'sor', a: 'Halmi Ernő', b: 'pénzügyőr' },
  { t: 'sor', a: 'Dzsenifer', b: 'önmaga' },
  { t: 'sor', a: 'Kovács bácsi és Kovácsné', b: 'szomszédok' },
  { t: 'sor', a: 'Bokor Lacika', b: 'a Gyári' },
  { t: 'sor', a: 'Bence atya', b: 'gyóntató, főző' },
  { t: 'sor', a: 'Robi', b: 'uzsorás' },
  { t: 'sor', a: 'Kisüstfalva lakói', b: 'akik semmit nem láttak' },
  { t: 'ures' },
  { t: 'fej', s: 'Felhasznált szabad források' },
  { t: 'kis', s: 'Kenney · Quaternius · Poly Haven · ambientCG · Freesound (CC0)' },
  { t: 'ures' },
  { t: 'kis', s: 'A szereplők és a település kitaláltak. Bármilyen hasonlóság valódi polgármesterrel a valóság hibája.' },
  { t: 'kis', s: 'A játék készítése közben egyetlen pálinka sem sérült. A legtöbbet megittuk.' },
  { t: 'ures' },
  { t: 'nagy', s: 'VÉGE' },
];
