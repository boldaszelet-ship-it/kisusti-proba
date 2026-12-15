// Kisüsti — v9 MAX (TERV-MAX.md M1a): „Egy hét”, a harmadik nap, a SZERDA („Csárda”). Gépi forma; a motor:
// js/tortenet/szerda.js (+ szerdaKellek.js), a helyszín: js/vilag/nap_szerda.js (az Útszéli csárda és a kamionparkoló).
// A Kedd zárókártyája után magától indul (másnap reggel). Minden kimondott sor itt van, egyedi azonosítóval (id), a Kedd
// formájában ({ki, szoveg} / {t, ig, ki, szoveg}) — a szinkron-cső (M4a) innen hangosít.
//
// Folyam (K_SZERDA): konyha (kártya, cetli) → a pajta: E nyomva a két demizson a hordóból (20 liter) → az Útszéli csárda
// (ATV_CSARDA: a parkoló, a kamionok, Halmi Ernő kokszol a Ladájában) → a demizsonok a pultra → D_GEZA (elfogadod a
// vizezett árat / megitatod vele a sajátját / a pultba vered) → Kamionos Laci a kártyaasztalnál (ATV_LACI, D_LACI):
// huszonegy (játszható: három leosztás) / paktum (a hatszázért egy évig ingyen fuvaroz) / szék a fejére (csárda-verekedés
// a sofőrökkel, a berendezés az eszköz: szék, üveg, dákó) → Laci a platósával menekül a pénzzel (ATV_MENEKUL) → üldözés a
// dűlőn Tanyabokor felé → a kukoricásban (ATV_KUKORICA, D_KUKORICA) → vissza a csárdába: Géza irodája, a széf (a kód a
// cetlin, vagy feszítővas — akkor Géza is jön) → ATV_SZAMLA: a csárdát Bokorék mossák, nagyapa aláírása hamis, a
// pecsétje náluk → haza → ZARAS_SZERDA.
//
// Hangnem (TERV-v9 2.): káromkodás, vér, halál van; gyerek a csárdánál nincs; a poén a hatalmon csattan (a polgármester
// klánja, a kokszoló pénzügyőr). Valódi személy, márka, embléma nincs (a kamionok cégfelirata kitalált).

/** A nagyapa cetlije (száraz, csipkelődő, trágárabb). A pontok azonosítója a H.pont kulcsa. */
export const CETLI_SZERDA = {
  cim: 'SZERDA',
  pontok: [
    { id: 'szallit', szoveg: 'Vigyél húsz litert az Útszéli csárdába. Géza vizezi, aztán a vízért is pénzt kér.', utana: '(Kétszázezer. Egy büdös fillérrel se kevesebb.)' },
    { id: 'sofor', szoveg: 'Kamionos Laci hatszázzal tartozik. Tavaly óta „holnap hozza”.', utana: '(A holnap ma van. Ha kell, segíts neki emlékezni.)' },
    { id: 'szef', szoveg: 'Géza irodájában, a széfben van valami, ami az enyém. A kód nagyanyád napja: 0308.', utana: '(Nőnap. Egyszer se felejtettem el. Ő se nekem, sajnos.)' },
  ],
  alairas: '— G.',
};

/** Szereplők a Szerdán (a Hétfőé is él: erno). A `tipus` a szereplok/tipusok.js kulcsa; ha hiányzik, a motor tartalékot
 *  választ (a munkás + szín). */
export const SZEREPLOK_SZERDA = {
  geza:   { nev: 'Bokor Géza, a csárdás', tipus: 'kocsmaros', leiras: 'a polgármester unokaöccse; a csárda papíron az övé' },
  laci:   { nev: 'Kamionos Laci', tipus: 'kamionsofor', leiras: 'nagyapa kártyapartnere; hatszázzal tartozik' },
  sofor:  { nev: 'Egy sofőr', tipus: 'kamionsofor', db: 5 },
  alvo:   { nev: 'Törzsvendég', tipus: 'bacsi_macko' },
  erno:   { nev: 'Halmi Ernő', tipus: 'penzugyor' },
};

/** Hangolás (mp, m, Ft, óra). A tervezői számok csak itt élnek. */
export const H3 = {
  ido: { szorzo: 0.2, kezd: 7.5, este: 21, kartyaMp: 4.5 },   // kartyaMp: a nyitókártya; utána lassul az idő              // 1 valós mp ≈ 1,2 játékperc; reggel fél nyolc; hazaérve este kilenc
  // A csárda (vilag/nap_szerda.js építi ugyanebből): a ház közepe és a homlokzat iránya (ry = 0: a homlokzat dél felé, a Fő út
  // felé), a kamionparkoló a ház és a Fő út közt nyugatra, a dűlő (a kereszteződéstől Tanyabokor felé) a ház keleti oldalán.
  csarda: { x: -622, z: -14, nx: 6, nz: 4 },
  hely: {
    demi: [10.6, -6.3],             // a pajta előtt, ahol a Hétfőn a demizson állt (a hordó csapja mellett)
    parkolo: [-616.5, 4.5, Math.PI * 0.5],   // ide áll be a játékos kocsija (x, z, yaw)
    haza: [0.6, 13.9],
  },
  // a csárda helyi rendszerében (x jobbra a homlokzat felől nézve, z a homlokzat felé; m): a pult, a kártyaasztal, a széf
  bent: { pult: [-3.4, -3.2], geza: [-3.4, -4.25], kartya: [2.0, 1.2], szef: [6.55, -4.1], iroda: [5.6, -2.6], ajto: [-1.3, 5.6], feszvas: [7.42, -1.0] },
  tav: { erkez: 42, demi: 2.2, csomagtarto: 2.6, pult: 2.3, laci: 3.4, szef: 1.5, feszvas: 1.6, haza: 7, targy: 1.8, tomeg: 160 },
  penz: { szallit: 200000, felajanl: 120000, felajanlFelos: 160000, laci: 600000, gezaKorrupt: 0 },
  demizson: { l: 20, tartMp: 3.2 },                         // E nyomva ennyi mp alatt telik meg a két demizson a hordóból
  verekedes: { laciHp: 170, soforHp: 95, gezaHp: 70, npcSebzes: 0.38, maxMp: 160, menekulHp: 0.38, menekulMp: 75 },
  // a csárda berendezése mint eszköz (J.eroszak.kozelharcEszkoz): a szék egy ütés után szétesik, az üveg eltörik
  szek: { nev: 'szék', sebz: 58, becsap: 0.2, vege: 0.68, tav: 1.95, tompa: true, stop: 0.11, ledont: true, loki: 2.0, ver: 0.35 },
  dako: { nev: 'biliárddákó', sebz: 30, becsap: 0.13, vege: 0.46, tav: 2.3, tompa: true, stop: 0.065, ledont: false, loki: 1.1, ver: 0.25 },
  feszvas: { nev: 'feszítővas', sebz: 50, becsap: 0.17, vege: 0.6, tav: 1.8, tompa: true, stop: 0.09, ledont: true, loki: 1.6, ver: 0.6 },
  kartya: { leosztas: 3, nyer: 2, laciAll: 17 },            // három leosztás, kettő kell; Laci 17-ig húz
  uldozes: { seb: 21, utolerTav: 9.5, utolerMp: 3.5, elveszitTav: 150, ramm: 7.5, indulMp: 1.2, kanyarLassit: 0.5, elakadMp: 2.2 },
  kukorica: { laciHp: 80 },                                 // a „lecke” ágon Laci ölhető (nem lényeges)
  szef: { kod: '0308', feszMp: 3.0 },
  veresHatar: 1,
};

/** A nap lépései (a HUD célsora). */
export const K_SZERDA = {
  id: 'szerda',
  lepesek: [
    { id: 'reggel', cel: 'A pajta előtt a két demizson. Töltsd meg őket a hordóból.' },
    { id: 'ut', cel: 'Az Útszéli csárda a Fő út nyugati kereszteződésénél.' },
    { id: 'szallit', cel: 'Vidd be a húsz litert a pultra.' },
    { id: 'laci', cel: 'Kamionos Laci a kártyaasztalnál.' },
    { id: 'leszamolas', cel: 'Kamionos Laci.' },
    { id: 'uldozes', cel: 'Laci a dűlőn menekül. Érd utol, vagy lökd le az útról!' },
    { id: 'kukorica', cel: 'Laci a kukoricásban.' },
    { id: 'szef', cel: 'Géza irodája, a pult mögött. A széf a sarokban.' },
    { id: 'este', cel: 'Menj haza.' },
  ],
};

// ---------------------------------------------------------------------------------------------------- átvezetők
// rel: 'csarda' — a csárda helyi rendszere (x jobbra a homlokzat felől nézve, z a homlokzattól kifelé, a Fő út felé), y a
// talaj fölött. A motor a ház közepéhez és irányához igazítja.

/** Érkezés: a parkoló, a kamionok, Halmi Ernő a Ladájában. */
export const ATV_CSARDA = {
  id: 'h3_csarda', hossz: 33, rel: 'csarda',
  kamera: [
    { t: 0, pos: [10.5, 2.4, 30], nez: [-6, 2.4, 4], fov: 50 },            // a Fő út felől: a csárda, a tábla, a kamionok
    { t: 7.4, pos: [6.5, 2.0, 25], nez: [-8, 1.9, 6], fov: 46 },
    { t: 7.5, vagas: true, pos: [-2.1, 1.5, 11.0], nez: [-4.0, 1.55, 12.6], fov: 34 },   // Ernő a Lada ablakában
    { t: 22.9, pos: [-2.3, 1.5, 11.2], nez: [-4.0, 1.55, 12.6], fov: 30 },
    { t: 23, vagas: true, pos: [-5.3, 1.6, 8.3], nez: [-7.8, 1.5, 10.5], fov: 38 },      // a két sofőr a kamion mellett
    { t: 28.9, pos: [-5.5, 1.6, 8.5], nez: [-7.8, 1.5, 10.5], fov: 34 },
    { t: 29, vagas: true, pos: [-2.0, 1.5, 10.8], nez: [-4.0, 1.55, 12.6], fov: 32 },
    { t: 33, pos: [-1.8, 1.5, 10.6], nez: [-4.0, 1.55, 12.6], fov: 34 },
  ],
  sorok: [
    { id: 'sz_csarda_01', t: 1.0, ig: 6.8, ki: 'cetli', szoveg: 'Útszéli csárda. Négy kamion, egy pénzügyőr, nulla működési engedély.' },
    { id: 'sz_csarda_02', t: 8.2, ig: 12.4, ki: 'erno', anim: 'interact-right', szoveg: 'Ó, a kis Gazsi. Nyugi. Csak a vámhatárt ellenőrzöm. Az orromon át.' },
    { id: 'sz_csarda_03', t: 12.6, ig: 17.4, ki: 'erno', szoveg: 'Péntek, félmillió. Ne felejtsd el. Én most semmit se felejtek. Nagyon tiszta most minden.' },
    { id: 'sz_csarda_04', t: 17.6, ig: 22.8, ki: 'erno', szoveg: 'Gézával vigyázz. A Bokor-család könyvelőjének is van könyvelője.' },
    { id: 'sz_csarda_05', t: 23.4, ig: 28.6, ki: 'sofor1', szoveg: 'Ernő bá! Ha megvan a fehér, nekünk is hozzon! Tizenhat órája vezetek!' },
    { id: 'sz_csarda_06', t: 29.2, ig: 32.8, ki: 'erno', szoveg: 'Ez lefoglalt bizonyíték, fiam. Épp tesztelem.' },
  ],
  esemeny: [{ t: 0, mit: 'parkoloAll' }, { t: 9.5, mit: 'szippant' }, { t: 33, mit: 'vege' }],
};

/** Géza a pultnál, miután a demizsonok a pulton (a motor sorozatként játssza, a beszélő felé fordítja a kamerát). */
export const GEZA_KOSTOL = [
  { id: 'sz_geza_01', ki: 'geza', anim: 'interact-right', szoveg: 'Gazsi utolsó pálinkája. Na, lássuk, mit hagyott ránk az öreg.', mp: 4.2 },
  { id: 'sz_geza_02', ki: 'geza', szoveg: '$KEDD', mp: 4.6 },    // a Kedd címkéje szerint (GEZA_KEDD)
];
export const GEZA_KEDD = {
  bekes: 'Hát ez vizes. Ezért százhúszat adok, és még én vagyok a jófej.',
  vegyes: 'Hát ez vizes. Százhúszat adok. Ne nézz így, nem a disznóvágáson vagyunk.',
  veres: 'Hallom, disznósajtot csináltál a Gyáriból. Hát… százhatvanat adok. Csak ne nézz így.',
};
export const D_GEZA = {
  kerdes: 'Bokor Géza a pult mögött. A kétszázezer helyett ennyit tol eléd: $AR.',
  valaszok: [
    { id: 'elfogad', szoveg: 'Elteszed a pénzt.', cimke: 'bekes',
      sor: { id: 'sz_geza_10', ki: 'geza', szoveg: 'Látod, így kell üzletelni. A Bokoroknál mindenki jól jár. Főleg a Bokorok.' } },
    { id: 'kostol', szoveg: 'Megitatod vele a saját „pálinkáját” a polcról.', cimke: null,
      sor: { id: 'sz_geza_11', ki: 'geza', szoveg: 'Az enyémet? Az enyém prémium. Na, add ide.' },
      utana: [
        { id: 'sz_geza_12', ki: 'geza', anim: 'iszik', szoveg: '(köhög) Ez… ez víz. Ki vizezte ezt?', mp: 3.6 },
        { id: 'sz_geza_13', ki: 'geza', szoveg: 'Jó, jó. Kétszáz. De ezt senkinek. Főleg Lajos bácsinak nem.', mp: 4.2 },
      ] },
    { id: 'pult', szoveg: 'Az arcát a pultba vered.', cimke: 'veres', cel: 'Bal klikk: Géza.',
      sor: { id: 'sz_geza_14', ki: 'geza', szoveg: 'Mit nézel? A pult az enyém, a falu a nagybátyámé, te meg…' },
      utana: [
        { id: 'sz_geza_15', ki: 'geza', szoveg: 'Az orrom! Jó! Jó! Kétszáz! Lajos bácsi ezt meg fogja tudni!', mp: 3.8 },
        { id: 'sz_geza_16', ki: 'sofor2', szoveg: 'Ez az, pesti! Ezt a pultot tíz éve törölné valaki!', mp: 3.4 },
      ] },
  ],
};

/** Kamionos Laci a kártyaasztalnál (rel: 'csarda', a kártyaasztal felé). */
export const ATV_LACI = {
  id: 'h3_laci', hossz: 27, rel: 'csarda',
  kamera: [
    { t: 0, pos: [-0.6, 1.6, 4.1], nez: [2.0, 1.0, 1.2], fov: 46 },           // az ajtó felől: a kártyaasztal, négy sofőr
    { t: 5.4, pos: [-0.2, 1.6, 3.7], nez: [2.0, 1.0, 1.2], fov: 42 },
    { t: 5.5, vagas: true, pos: [1.7, 1.3, 1.75], nez: [1.85, 1.15, 0.42], fov: 34 },   // Laci közelije
    { t: 16.9, pos: [1.75, 1.3, 1.65], nez: [1.85, 1.15, 0.42], fov: 30 },
    { t: 17, vagas: true, pos: [1.5, 1.3, 1.6], nez: [2.78, 1.15, 1.08], fov: 36 },          // a szomszéd sofőr
    { t: 21.4, pos: [1.55, 1.3, 1.5], nez: [2.78, 1.15, 1.08], fov: 32 },
    { t: 21.5, vagas: true, pos: [1.75, 1.3, 1.8], nez: [1.85, 1.15, 0.42], fov: 32 },
    { t: 27, pos: [1.8, 1.3, 1.7], nez: [1.85, 1.15, 0.42], fov: 30 },
  ],
  sorok: [
    { id: 'sz_laci_01', t: 0.6, ig: 5.2, ki: 'laci', szoveg: '$KEDD' },     // LACI_KEDD
    { id: 'sz_laci_02', t: 5.8, ig: 11.0, ki: 'laci', anim: 'interact-right', szoveg: 'Hatszáz? Az öreg elvesztette kártyán. Igaz, hogy én kevertem, de az részletkérdés.' },
    { id: 'sz_laci_03', t: 11.2, ig: 16.6, ki: 'laci', szoveg: 'Nincs nálam pénz. A pénz a kamionban van. A kamion meg Lengyelországban. Majdnem.' },
    { id: 'sz_laci_04', t: 17.3, ig: 21.2, ki: 'sofor3', szoveg: 'Laci mindig kever. A feleségét is összekeverte a sógornőjével.' },
    { id: 'sz_laci_05', t: 21.8, ig: 26.6, ki: 'laci', szoveg: 'Na? Leülsz, vagy csak bámulsz, mint a pesti turisták a gulyásra?' },
  ],
  esemeny: [{ t: 27, mit: 'dontes' }],
};
export const LACI_KEDD = {
  bekes: 'Gazsi unokája! Ülj le, öcsém. Huszonegyezünk.',
  vegyes: 'Gazsi unokája! Hallom, tegnap disznót vágtál. Ülj le, huszonegyezünk.',
  veres: 'Gazsi unokája. Hallom, mi volt Kovácséknál. Ülj le… gyorsabban, mint ahogy kéne.',
};
export const D_LACI = {
  kerdes: 'Kamionos Laci a kártyaasztalnál. Négy sofőr néz rád, kettő már a széke szélén ül.',
  valaszok: [
    { id: 'kartya', szoveg: 'Huszonegy. Ha nyersz, megadja a hatszázat.', cimke: 'bekes', cel: 'Huszonegy: 1 — kérsz lapot, 2 — megállsz.',
      sor: { id: 'sz_laci_10', ki: 'laci', szoveg: 'Ez az! Tisztességes játék. Én keverek.' } },
    { id: 'pakt', szoveg: 'Lepaktálsz: a hatszázért egy évig ingyen viszi a pálinkádat Pestre.', cimke: 'bekes',
      sor: { id: 'sz_laci_11', ki: 'laci', szoveg: 'Ez már beszéd. Pesten a pálinka háromszor annyit ér. Vízzel négyszer.' },
      utana: [
        { id: 'sz_laci_12', ki: 'laci', anim: 'interact-right', szoveg: 'Kezet rá. Ha átverlek, a kamion visz el. Szó szerint, öcsém.', mp: 4.0 },
        { id: 'sz_laci_13', ki: 'sofor3', szoveg: 'Laci, te dolgozni fogsz? Ingyen? Hívom a mentőt.', mp: 3.4 },
      ] },
    { id: 'szek', szoveg: 'Széket a fejére.', cimke: 'veres', cel: 'Verekedés. A berendezés a tiéd: E — szék, üveg, dákó.',
      sor: { id: 'sz_laci_14', ki: 'laci', szoveg: 'Ezt a széket én fizettem! Tavaly! Részletre!' } },
  ],
};

/** A huszonegy (magyar kártya): a lapok értéke, a sorok. */
export const KARTYA = {
  lapok: [['VII', 7], ['VIII', 8], ['IX', 9], ['X', 10], ['alsó', 2], ['felső', 3], ['király', 4], ['ász', 11]],
  szinek: ['makk', 'zöld', 'tök', 'piros'],
  sorok: {
    kezd: { id: 'sz_kartya_01', ki: 'laci', szoveg: 'Három leosztás. Kettőt nyersz, megkapod. Kettőt én, az öreg adóssága duplázódik.' },
    laciHuz: { id: 'sz_kartya_02', ki: 'laci', szoveg: 'Lap. Na még egy. Az élet szép.' },
    laciNyer: { id: 'sz_kartya_03', ki: 'laci', szoveg: 'Huszonegy, öcsém! Mondtam, hogy én keverek.' },
    besokall: { id: 'sz_kartya_04', ki: 'laci', szoveg: 'Besokalltál! Mint az öreg, mindig huszonkettőnél.' },
    laciBesokall: { id: 'sz_kartya_05', ki: 'sofor3', szoveg: 'Laci besokallt! Laci, te nem tudsz számolni?' },
    jatekosNyer: { id: 'sz_kartya_06', ki: 'laci', szoveg: 'Ez nem lehet… ki kevert? Ja, én.' },
    tuz: { id: 'sz_kartya_07', ki: 'sofor2', szoveg: 'Két ász! Tűz! Ilyet utoljára Gazsi bácsi húzott!' },
    dontetlen: { id: 'sz_kartya_08', ki: 'laci', szoveg: 'Egyenlő. Az nekem jár, a ház nyer. Én vagyok a ház.' },
    csal: { id: 'sz_kartya_09', ki: 'sofor3', szoveg: 'Laci! Kiesett az ingujjadból egy ász!' },
    csalVege: { id: 'sz_kartya_10', ki: 'laci', szoveg: 'Ez a szerencseászom! Mindig nálam van! …Jó, hozom a pénzt a kocsiból.' },
    vesztes: { id: 'sz_kartya_11', ki: 'laci', szoveg: 'Az öreg adóssága dupla. Mondd meg neki… ja, nem tudod.' },
  },
};

/** A verekedés beszólásai (a motor a talpon lévőkből választ, 4–7 mp-enként). */
export const HARC_SOROK = [
  { id: 'sz_harc_01', ki: 'laci', szoveg: 'Megöllek, és utána fizetek! Talán!' },
  { id: 'sz_harc_02', ki: 'sofor1', szoveg: 'Ne a tachográfot! Abban van az egész heti hazugságom!' },
  { id: 'sz_harc_03', ki: 'sofor2', szoveg: 'Hatszázat? Engem nyolccal vert át, a rohadék!' },
  { id: 'sz_harc_04', ki: 'geza', szoveg: 'Ne a tükröt! Az a polgármesteré!' },
  { id: 'sz_harc_05', ki: 'sofor3', szoveg: 'Pesti! Ezt még Debrecenben is elmesélem!' },
  { id: 'sz_harc_06', ki: 'laci', szoveg: 'Huszonöt éve vezetek! Ennyi szart még a sztrádán se láttam!' },
  { id: 'sz_harc_07', ki: 'geza', szoveg: 'Minden törött szék háromezer! Felírom! Felírom!' },
];

/** Laci menekül: ki a parkolóba, a platósa (rel: 'csarda'). */
export const ATV_MENEKUL = {
  id: 'h3_menekul', hossz: 9.5, rel: 'csarda',
  // 2026-12-14 (képpel): az első beállítás Laci mögé került (üres söröskert), Géza a képen kívül beszélt — most: a parkoló
  // felől Laci kirohan és felénk fut; vágás Gézára az ajtóban; vágás: a platós kifarol
  kamera: [
    { t: 0, pos: [-5.5, 1.7, 21.5], nez: [-1.3, 1.3, 5.8], fov: 44 },          // a parkoló felől: Laci kirohan az ajtón
    { t: 3.4, pos: [-5.3, 1.7, 21.2], nez: [-0.4, 1.2, 16.5], fov: 44 },        // követi, ahogy a platós felé fut
    { t: 3.5, vagas: true, pos: [-1.3, 1.6, 9.3], nez: [-1.3, 1.55, 6.4], fov: 36 },   // Géza az ajtóban (szemből, a két oszlop közt)
    { t: 6.2, pos: [-1.3, 1.6, 9.0], nez: [-1.3, 1.55, 6.4], fov: 32 },
    { t: 6.3, vagas: true, pos: [-4.0, 1.5, 28.5], nez: [3.0, 1.0, 22.4], fov: 42 },   // a platós kihúz a parkolóból, balról jobbra
    { t: 9.5, pos: [-3.5, 1.5, 28.0], nez: [11.0, 1.0, 21.0], fov: 44 },
  ],
  sorok: [
    { id: 'sz_menekul_01', t: 0.3, ig: 3.4, ki: 'laci', szoveg: 'Hatszázért? Hatszázért nem halok meg, öcsém!' },
    { id: 'sz_menekul_02', t: 3.7, ig: 6.2, ki: 'geza', szoveg: 'A számla! Laci! Ki fizeti a számlát?!' },
  ],
  esemeny: [{ t: 0, mit: 'kifut' }, { t: 3.6, mit: 'beszall' }, { t: 5.6, mit: 'indul' }],
};

/** A kukoricásban (rel nélkül: a motor az árokba hajtás helyéhez igazítja). */
export const ATV_KUKORICA = {
  id: 'h3_kukorica', hossz: 15,
  sorok: [
    { id: 'sz_kukorica_01', t: 1.6, ig: 6.2, ki: 'laci', szoveg: 'Jól van! Jól van! Itt a hatszáz! Meg a tavalyi kamat is! Csak a kocsit ne!' },
    { id: 'sz_kukorica_02', t: 6.4, ig: 11.2, ki: 'laci', szoveg: 'Az öreg mondta, hogy jössz. Azt mondta, te leszel a puhább.' },
    { id: 'sz_kukorica_03', t: 11.4, ig: 14.8, ki: 'laci', szoveg: 'Azt is mondta, hogy tévedhet. Ritkán téved.' },
  ],
  esemeny: [{ t: 0, mit: 'kimaszik' }, { t: 15, mit: 'dontes' }],
};
export const D_KUKORICA = {
  kerdes: 'Kamionos Laci a kukoricában, a kezében a nejlonzacskó a pénzzel.',
  valaszok: [
    { id: 'elenged', szoveg: 'Elveszed a pénzt, és hagyod elsántikálni.', cimke: 'bekes',
      sor: { id: 'sz_kukorica_10', ki: 'laci', szoveg: 'Kösz, öcsém. Az öreg nem engedett volna el. Ő a kocsit is utánam dobta volna.' } },
    { id: 'lecke', szoveg: 'Megtanítod közlekedni.', cimke: 'veres', cel: 'Bal klikk: Laci.',
      sor: { id: 'sz_kukorica_11', ki: 'laci', szoveg: 'Ne! A fogaim! Most csináltattam őket! Részletre!' } },
  ],
};
export const KUKORICA_SOROK = {
  halott: { id: 'sz_kukorica_20', ki: 'jatekos_belso', szoveg: 'Ősszel valaki nagyon meglepődik a kombájn mögött.' },
  ko: { id: 'sz_kukorica_21', ki: 'jatekos_belso', szoveg: 'Hatszázezer forint, nejlonzacskóban. Laci a kukorica szélén horkol.' },
};

/** A széf (Géza irodája). */
export const SZEF_SOROK = {
  rossz: { id: 'sz_szef_01', ki: 'jatekos_belso', szoveg: 'A zár kattan, de nem nyílik. Nagyanyád napja. Nőnap.' },
  feszit: { id: 'sz_szef_02', ki: 'geza', szoveg: 'Az irodámba?! Feszítővassal?! Lajos bácsi kitöri a nyakad! Előbb én!' },
  gezaKo: { id: 'sz_szef_03', ki: 'jatekos_belso', szoveg: 'Géza a szőnyegen. A széf ajtaja nyitva.' },
  gezaAjto: { id: 'sz_szef_04', ki: 'geza', szoveg: 'Abba ne nézz bele. Az könyvelés. Lajos bácsié.' },
};

/** A fordulat: a széfben a számlák (rel: 'szef' — a motor a széf elé teszi a kamerát). */
export const ATV_SZAMLA = {
  id: 'h3_szamla', hossz: 30,
  sorok: [
    { id: 'sz_szamla_01', t: 0.8, ig: 6.0, ki: 'jatekos_belso', szoveg: 'Számlák. „Gazsi Pálinkafőzde — Útszéli Csárda.” Havonta négy-nyolc millió.' },
    { id: 'sz_szamla_02', t: 6.2, ig: 10.6, ki: 'jatekos_belso', szoveg: 'Nagyapa egy évben nem főzött ennyit. Egy életben se.' },
    { id: 'sz_szamla_03', t: 10.8, ig: 16.2, ki: 'jatekos_belso', szoveg: 'Az aláírás az övé. Majdnem. Nagyapa a G-t sosem kanyarította így, mint egy közjegyző.' },
    { id: 'sz_szamla_04', t: 16.4, ig: 21.4, ki: 'jatekos_belso', szoveg: 'És itt a pecsétje. Amit tavaly „elveszített”. Hát nem vesztette el.' },
    { id: 'sz_szamla_05', t: 21.6, ig: 26.6, ki: 'jatekos_belso', szoveg: 'Bokorék nagyapa nevén mossák a pénzt. Egy csárdán át, ahol még a pálinka is víz.' },
    { id: 'sz_szamla_06', t: 26.8, ig: 29.8, ki: 'cetli', szoveg: 'A pecsét és három számla a zsebedben.' },
  ],
  esemeny: [{ t: 0, mit: 'ajtoNyit' }, { t: 10.8, mit: 'alairas' }, { t: 16.4, mit: 'pecset' }, { t: 26.8, mit: 'zseb' }],
};

/** A falu emlékezete és a nap zárása. */
export const ZARAS_SZERDA = {
  cim: 'SZERDA — VÉGE',
  falu: {
    bekes: 'A falu szerint: „a kis Gazsi még Laciból is fizetőt csinált”. Géza leöblítette a pultot. Vízzel, mint mindent.',
    vegyes: 'A falu szerint: „a pesti szétverte a csárdát”. A biliárddákót azóta Géza a pult alatt tartja.',
    veres: 'A falu szerint: „a pesti kamionost evett reggelire”. A kamionparkoló ma este üres.',
  },
  sms: [
    { id: 'sz_sms_01', ki: 'Halmi Ernő', szoveg: 'Láttalak a parkolóban. Péntek. Félmillió. A fehérért külön.' },
    { id: 'sz_sms_02', ki: 'Bokor Lajos polgármester', szoveg: 'Gézus azt mondja, jártál az irodájában. Holnap gyónás, öcsém. Bence atya mindent elmond nekem.' },
  ],
  smsLaci: {
    pakt: { id: 'sz_sms_10', ki: 'Kamionos Laci', szoveg: 'Pénteken indulok Pestre. Hozd a demizsonokat. Kezet rá, öcsém.' },
    elenged: { id: 'sz_sms_11', ki: 'Kamionos Laci', szoveg: 'A kocsit kihúzta a traktor. A büszkeségemet nem.' },
    ko: { id: 'sz_sms_12', ki: 'Kamionos Laci', szoveg: 'Fogorvos holnap. A számlát küldöm. Részletre.' },
    nincs: { id: 'sz_sms_13', ki: 'Kamionos Laci', szoveg: 'Öcsém, a hatszáz holnap. Esküszöm. A kamionra.' },
  },
  kovetkezo: 'CSÜTÖRTÖK — Gyónás',
};
