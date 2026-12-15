// Kisüsti — v8 (TERV-v8): a fejezetek és küldetések adatai. Gépi forma; a motor: js/tortenet/kuldetes.js (küldetés)
// és js/tortenet/atvezeto.js (rendezett átvezető). Koordináták: világ-méter (x, z), kamera: [x, y, z]; y a talaj fölött.
// VÁZLAT (D-topshelf-20261113-03): Ernő, Medve Kristóf és a Gyári tipp-adása a tulajdonos jóváhagyására vár.

/** Helyek. A kapu és a parkoló autó a jelenet.js-szel egyezik; a kocsma a regions.js PROPERTIES-éből. */
export const HELY = {
  kapu: [0.6, 13.9],          // Ernő itt áll meg (a kapu belső oldala előtt)
  autoParkol: [3.5, 17.4],    // a fehér autó a Fő út szélén
  kovacsBe: [-6.5, 12.6],     // Kovács bácsi a kerítés mellől jön
  kovacsAll: [-1.2, 12.2],
  jatekosKapu: [0.4, 9.2],    // a játékos az átvezető idejére ide kerül (a kapu felé néz)
  demizson: [10.6, -6.3],     // nagyapa demizsonja a pajtában, a hordó mellett
  motor: [-4, 9],             // az MZ az udvaron (a világ adja; ha elmozdult, a valódi helye számít)
  les: [86, 20.6],            // a keresztút: itt vár a fehér autó, nyugatra néz (a tanya felé); a kapu 86 m-re, a látótávján (75 m) kívül
  kocsma: [213, 12.2],        // a Rozsdás Kancsó előtt: a fuvar célja
  kocsmaros: [212.2, 9.6],
  kristofUl: [217.6, 10.4],   // a sarokasztal a kocsma előtt
  kristofAll: [215.2, 11.9],
  jatekosKocsma: [213, 15.2],
  // v8.1 (2026-11-23): a fuvar előtti három lépés helyei
  ust: [6.2, -7.6],           // az üst a pajtában (tanya.js)
  csap: [7.7, -7.15],         // az üst csapja: itt áll a kész üveg (tutorial t_uveg)
  kovacsne: [-15.4, 4.4],     // Kovácsné a kerítés túloldalán (a léckerítés x = −14,8-on fut)
  kovacsneHaz: [-21.5, -0.8], // ha megsértődött, ide vonul be (a kék ház tornáca)
  lesKozel: [52, 20.6],       // ha Kovácsné telefonált: Ernő közelebb áll, a kapuból is látszik (és lát)
  ernoLes: [84.6, 18.4],      // Ernő a kocsi mellett, a tanya felé néz
  kilato: [70, -64],          // a dűlő magaslata: innen látni a keresztutat (a 6. karó mellett)
};

/** Nagyapa kerülője: karók piros ronggyal a dűlőn, a tanyától a falu széléig (a les látóterén kívül: 75 m-en túl a
 *  nyugati kúpban, 25 m-en túl mögötte). A sorrend a menetirány; a fuvar jelölője mindig a következő karóra mutat. */
export const KERULO = [
  [-34, 14.2], [-40, -8], [-30, -32], [-4, -48], [30, -60], [70, -64], [112, -58], [148, -38], [168, -12], [166, 16],
];

/** Hangolás (mp, m, m/s, Ft). */
export const F1 = {
  inditOra: [6.5, 15],        // a 2. naptól ebben az ablakban indul az Ernő-átvezető, ha a kapu 60 m-en belül van
  inditTav: 60,
  felvetelTav: 2.0,           // ennyire kell a demizsonhoz menni
  erkezesTav: 7,              // ennyire kell a kocsmához érni (lerázva)
  idoPerc: 16 * 60,           // a fuvar határideje az átvezető végétől (játékperc; 6 perc = 1 valós mp → 2 perc 40 mp)
  demizsonL: 3, demizsonFok: 52, demizsonQ: 86,
  fizet: 21000,               // a kocsmáros ennyit ad a három literért
  uldozSeb: 24,               // a sztori-üldöző tempója (a motor 27): az első üldözés tanít, nem büntet
  lesLat: 75,
  // v8.1: a fuvar előtti lépések (főzés a füzet szerint, töltés, Kovácsné, felderítés)
  lepesIdoSzorzo: 0.12,       // a játékidő e lépések alatt (1 valós mp ≈ 0,7 játékperc): a délután nem fut el főzés közben
  nagyapaL: 1.0,              // a demizsonban maradt (a kétharmadát nagyapa megitta): két főzés tölti tele
  teleL: 2.6,                 // ennyitől „tele” a demizson (alatta még egy főzés a füzet szerint)
  demizsonMax: 3.0,           // nagyapa demizsonja három literes; ami nem fér bele, nálad marad
  kupicaL: 0.05,
  tankCefre: { gyumolcs: 'szilva', l: 24, q: 62 },   // ha nincs kész cefre (vagy a második menethez kevés): Kovács bácsi hordója
  // a füzet ítélete (a főzés haladása 0–1; sim.js: előpárlat < 0,10, középpárlat < 0,65)
  vagas1: [0.09, 0.17],       // az első vágás jó ablaka; előtte „korán” (fejfájós), utána „későn” (a java a földre)
  vagas2: [0.59, 0.69],       // a második vágás jó ablaka; előtte „kevés”, utána / vágás nélkül „kozmás”
  hoSav: [86, 95],            // a tűz jó, ha a hőfok ebben a sávban volt, és nem futott ki
  toltesMp: 2.6,              // a demizson ennyi idő alatt telik (a folyadék szintje látszik)
  literAr: 6500,              // a kocsmáros literenkénti ára jó minőségnél (a jól főzött ~3,4 liter ~23 000 Ft, a régi fix 21 000 fölött)
  felderitTav: [40, 175],     // ilyen távolságból számít felderítésnek, ha a kocsit nézed
  felderitSzog: 9,            // fok: a nézés iránya és a kocsi közti eltérés
  felderitMp: 1.4,
  ernoSzol: 34,               // ennyire megközelítve, előtte (a nyugati kúpban) Ernő észrevesz (és tudja, hogy figyelsz)
  ernoKozel: 7,               // ennyire bármerről észrevesz
  cetliMp: 1.2,               // ennyi ideig kell Ernő kezére nézni mögüle
  lesMogott: 14,              // m: Ernő mögött (keletre) ennyiről olvasható a cetli a kezében
  sertodottSeb: 25.5,         // ha Kovácsné telefonált: Ernő gyorsabb (a motor 27)
  karoElhagy: 16,             // a kerülő karója ennyi m-en belül „elhagyva”: a jelölő a következőre ugrik
};

/** A fejezetek (a sorrend a játék íve; az I. játszható, a többi TERV-v8 szerint épül). */
export const FEJEZETEK = [
  { id: 'f1', szam: 'I.', cim: 'Nagyapa utolsó hordója', kov: 'II. A falu szomja' },
  { id: 'f2', szam: 'II.', cim: 'A falu szomja' },
  { id: 'f3', szam: 'III.', cim: 'Házkutatás' },
  { id: 'f4', szam: 'IV.', cim: 'A járás' },
  { id: 'f5', szam: 'V.', cim: 'Lakodalom' },
];

// ------------------------------------------------------------------ I. fejezet, 1. átvezető: Ernő a kapuban
// A fehér autó 7,5 mp alatt gördül be, Ernő kiszáll, a kapuhoz sétál, és bejelenti a házkutatást. Elhajt, és
// Kovács bácsi a kerítés mellől odajön: a demizsont a kocsmába kell vinni.
export const ATV_ERNO = {
  id: 'f1_erno', hossz: 58, takar: { pos: [1.5, 13.5], r: 22 },
  kamera: [
    // 0–7,5: az udvar mélyéről, alacsonyan: a kapu és az út a két gyümölcsfa között, a fehér autó balról begördül;
    // lassú közelítés (2026-11-23: a régi kép a szilvafa törzsébe nézett, a lomb a kép fölé esett)
    { t: 0, pos: [0.8, 1.3, 2.0], nez: [1.5, 1.4, 16.5], fov: 52 },
    { t: 7.4, pos: [0.6, 1.35, 5.0], nez: [3.0, 1.2, 17], fov: 46 },
    // 7,5–11,5: vágás, az autó mellől: Ernő kiszáll
    { t: 7.5, vagas: true, pos: [8.6, 1.45, 15.2], nez: [3.4, 1.35, 17.2], fov: 38 },
    { t: 11.4, pos: [8.0, 1.5, 14.6], nez: [2.2, 1.4, 15.8], fov: 38 },
    // 11,5–17: a kapu belső oldaláról: Ernő odasétál
    { t: 11.5, vagas: true, pos: [-0.9, 1.68, 9.4], nez: [1.2, 1.5, 15.2], fov: 44 },
    { t: 16.9, pos: [-0.5, 1.68, 10.0], nez: [0.7, 1.55, 13.9], fov: 40 },
    // 17–31: közeli Ernőről (a játékos szemszögéből, kicsit mellőle)
    { t: 17, vagas: true, pos: [-0.15, 1.66, 11.5], nez: [0.6, 1.6, 13.9], fov: 30 },
    { t: 30.9, pos: [0.0, 1.64, 11.75], nez: [0.6, 1.6, 13.9], fov: 27 },
    // 31–37: oldalról, kettős: Ernő elfordul, visszasétál az autóhoz
    { t: 31, vagas: true, pos: [5.6, 1.55, 11.2], nez: [1.0, 1.4, 14.4], fov: 42 },
    { t: 36.9, pos: [5.2, 1.6, 11.9], nez: [2.6, 1.3, 16.6], fov: 42 },
    // 37–41: az út felől: az autó elhajt kelet felé, a kép szélén Kovács bácsi feltűnik
    { t: 37, vagas: true, pos: [-2.6, 1.5, 8.2], nez: [6, 1.2, 17.2], fov: 50 },
    { t: 40.9, pos: [-2.8, 1.5, 8.6], nez: [-3.5, 1.4, 12.6], fov: 46 },
    // 41–58: Kovács bácsi, közeli, aztán a pajta felé fordul a kép (a feladat)
    { t: 41, vagas: true, pos: [0.2, 1.62, 10.2], nez: [-1.2, 1.55, 12.2], fov: 32 },
    { t: 52.9, pos: [0.1, 1.62, 10.5], nez: [-1.2, 1.55, 12.2], fov: 29 },
    { t: 53, vagas: true, pos: [0.6, 1.7, 9.6], nez: [-3.8, 1.0, 9.0], fov: 46 },
    { t: 58, pos: [0.5, 1.7, 9.4], nez: [-4.0, 1.0, 9.0], fov: 52 },
  ],
  sorok: [
    { t: 17.2, ig: 20.6, ki: 'erno', anim: 'idle', szoveg: 'Halmi Ernő, pénzügyőr. Részvétem.' },
    { t: 20.9, ig: 24.6, ki: 'erno', szoveg: 'Nagyapádat harminc évig kerestem. Az üstjét sose találtam meg.' },
    { t: 24.9, ig: 28.2, ki: 'erno', anim: 'interact-right', szoveg: 'Holnap reggel nyolckor a Hivatal házkutatást tart. Itt. Papírral.' },
    { t: 28.4, ig: 31.0, ki: 'erno', szoveg: 'Ami ma a pajtában van, az holnap is ott lesz. Gondolom.' },
    { t: 31.2, ig: 35.2, ki: 'erno', szoveg: 'Én délután a Kisvárosban ebédelek. Csak hogy tudd, hol nem leszek.' },
    { t: 41.2, ig: 44.8, ki: 'kovacs', szoveg: 'Hallottam, fiam. A kerítés vékony, Kovácsné füle meg hosszú.' },
    { t: 45.0, ig: 49.0, ki: 'kovacs', anim: 'interact-right', szoveg: 'Nagyapád demizsonját vidd át a kocsmába. A kocsmáros pincéjét harminc éve nem találják.' },
    { t: 49.2, ig: 53.0, ki: 'kovacs', szoveg: 'Csak félig van. A felét nagyapád még megitta. Főzz rá a hordóból.' },
    { t: 53.2, ig: 57.6, ki: 'kovacs', anim: 'emote-yes', szoveg: 'A füzet szerint, fiam. Éjfélkor zár a kocsma. Ernő addig ebédel. Lassan eszik.' },
  ],
  esemeny: [
    { t: 0, mit: 'autoBe' },
    { t: 8.2, mit: 'erno', ki: 'kiszall' },
    { t: 31.4, mit: 'erno', ki: 'vissza' },
    { t: 35.6, mit: 'autoEl' },
    { t: 37.5, mit: 'kovacs', ki: 'be' },
  ],
};

// ------------------------------------------------------------------ I. fejezet, 2. átvezető: a sarokasztal (fordulat)
export const ATV_SAROK = {
  id: 'f1_sarok', hossz: 52, takar: { pos: [213, 12], r: 20 },
  kamera: [
    // 0–5: a kocsma az útról, széles: a motor megáll, a kocsmáros kilép
    { t: 0, pos: [205.5, 2.2, 22.5], nez: [213.5, 2.0, 9.0], fov: 50 },
    { t: 4.9, pos: [207.5, 2.0, 20.5], nez: [213.0, 1.8, 9.6], fov: 46 },
    // 5–15: a kocsmáros közelije
    { t: 5, vagas: true, pos: [213.4, 1.62, 13.2], nez: [212.2, 1.6, 9.6], fov: 32 },
    { t: 14.9, pos: [213.3, 1.62, 13.0], nez: [212.2, 1.6, 9.6], fov: 29 },
    // 15–21: a kamera a sarokasztal felé fordul: valaki ül ott (a fordulat)
    { t: 15, vagas: true, pos: [211.0, 1.55, 14.4], nez: [212.6, 1.4, 9.8], fov: 40 },
    { t: 20.9, pos: [211.6, 1.5, 14.6], nez: [217.6, 1.05, 10.4], fov: 34 },
    // 21–40: Medve Kristóf feláll, közelebb jön; közeli
    { t: 21, vagas: true, pos: [214.0, 1.6, 14.3], nez: [216.4, 1.45, 11.2], fov: 36 },
    { t: 27.9, pos: [213.8, 1.64, 14.6], nez: [215.2, 1.6, 11.9], fov: 32 },
    { t: 28, vagas: true, pos: [214.4, 1.64, 14.05], nez: [215.2, 1.62, 11.9], fov: 28 },
    { t: 41.9, pos: [214.3, 1.64, 14.2], nez: [215.2, 1.62, 11.9], fov: 25 },
    // 42–52: Kristóf elsétál; a kocsmáros és a kocsma, a kép lassan emelkedik (fejezetzárás)
    { t: 42, vagas: true, pos: [209.0, 1.8, 17.5], nez: [214.5, 1.4, 11.0], fov: 46 },
    { t: 52, pos: [207.0, 5.5, 22.0], nez: [214.0, 2.0, 8.5], fov: 50 },
  ],
  sorok: [
    { t: 5.4, ig: 8.6, ki: 'kocsmaros', anim: 'interact-right', szoveg: 'Megjött a demizson. Nagyapád is ilyen lihegve hozta.' },
    { t: 8.9, ig: 11.8, ki: 'kocsmaros', szoveg: 'Ernő a keresztútnál várt? Az nem a Kisváros felé van.' },
    { t: 12.0, ig: 15.0, ki: 'kocsmaros', szoveg: 'Délben valaki innen telefonált a Hivatalba. A kagylót azóta is törölgetem.' },
    { t: 21.4, ig: 24.6, ki: 'kristof', anim: 'emote-yes', szoveg: 'Én voltam. Medve Kristóf, a Gyári területi képviselője.' },
    { t: 24.9, ig: 28.0, ki: 'kristof', szoveg: 'Gratulálok a fuvarhoz. Nagyapád is gyors volt. Csak a világ lett gyorsabb.' },
    { t: 28.3, ig: 32.6, ki: 'kristof', szoveg: 'Jövő héten a falu a Gyárit issza. Akciósan. Pálinka-jellegű szeszesital, gyári ár.' },
    { t: 32.9, ig: 37.0, ki: 'kristof', anim: 'interact-right', szoveg: 'Maga eldöntheti, hogy a polcunkon lesz a neve, vagy a Hivatal aktájában.' },
    { t: 37.3, ig: 39.6, ki: 'kristof', szoveg: 'Mi mindenkivel beszélünk egyszer. A Hivatallal kétszer.' },
    // akció (2026-11-29): Kristóf másodszor is telefonált — a holnapra bejelentett házkutatás most jön (K_RAZZIA)
    { t: 39.8, ig: 41.7, ki: 'kristof', anim: 'emote-yes', szoveg: 'A házkutatás nem holnap lesz. Hanem most.' },
    // fizet: a szöveget a motor a demizson minősége és az összeg szerint írja át (fizetSor); ez a régi alapeset
    { t: 43.5, ig: 47.5, ki: 'kocsmaros', fizet: true, szoveg: 'Huszonegyezer. A demizson a pincében. A Gyárit majd kiönti a falu. Remélem.' },
    { t: 47.8, ig: 51.6, ki: 'kocsmaros', anim: 'interact-right', szoveg: 'Fiam, az üst! Ernő autója most fordult ki a Hivatal elől. Szirénával.' },
  ],
  esemeny: [
    { t: 0.2, mit: 'kocsmaros', ki: 'ki' },
    { t: 15.2, mit: 'kristof', ki: 'ul' },
    { t: 21.0, mit: 'kristof', ki: 'feláll' },
    { t: 41.8, mit: 'kristof', ki: 'el' },
    { t: 43.0, mit: 'fizet' },
  ],
  // a fejezetzáró cím a razzia átvezetőjének végére került (ATV_F1_RAZZIA)
};

// ------------------------------------------------------------------ I. fejezet, akció: a főzde lebukása (2026-11-29)
// A sarokasztal után Kristóf bevallja, hogy másodszor is telefonált: a házkutatás most jön. Időre haza kell érni, és
// eltüntetni a főzdét: az üst sisakját, páracsövét és hűtőjét leszerelni és a pincébe vinni (sisak nélkül az üst csak
// lekváros fazék), a pajtában maradt pálinkát a pincébe tenni (R a pincénél). Ernő autója a Fő úton jön, szirénával,
// látható; amikor a kapuhoz ér, átvezető: amit szem előtt talál, azt lepecsételi / lefoglalja (bírság), és ez marad.
export const F1R = {
  mp: 100,                    // valós mp a sarokasztal végétől, amíg Ernő a kapuhoz ér
  autoMp: 30,                 // ennyi mp-cel a vége előtt tűnik fel az autó a Fő úton (keletről, szirénával)
  autoX0: 318,                // innen indul (a falu túlsó végéről): 318 → 3,5 m 30 mp alatt ≈ 10,5 m/s
  szedMp: 2.4,                // ennyi ideig kell E-t nyomva tartani az üstnél (sisak, páracső, hűtő le)
  ustTav: 2.8, pinceTav: 2.8,
  pince: [-3.2, -2.4],        // a pince ajtaja (tanya.js hatch)
  maradekL: 1.4,              // a pajtában maradt pálinka (ha kevesebb van szem előtt): a második menet maradéka
  maradekQ: 70, maradekFok: 48,
  uvegek: [[7.25, -6.55], [7.45, -6.7], [7.1, -6.8]],   // a maradék üvegei az üst mellett, a csap alatt
  jatekosKapu: [0.6, 9.8],
};
export const K_RAZZIA = {
  cim: 'A főzde lebukása',
  cel: 'Érj haza Ernő előtt, és tüntesd el a főzdét.',
  ust: 'Szedd szét az üstöt: tartsd nyomva az E-t (sisak, páracső, hűtő).',
  sisakPince: 'Vidd a sisakot a pincébe (R a pince ajtajánál).',
  palinka: 'A pálinkát a pincébe (R a pince ajtajánál).',
  kesz: 'Kész. Állj a kapuhoz, mintha mi sem történt volna.',
  haza: 'Haza a tanyára! Ernő a Fő úton jön.',
  szedve: ['SZÉTSZEDVE', 'Sisak, páracső, hűtő a kezedben. Ami marad, az egy lekváros fazék.'],
  sisakLe: ['A PINCÉBEN', 'A rézsisak a krumpli mögött. Ernő harminc éve nem néz a krumpli mögé.'],
  auto: ['SZIRÉNA A FŐ ÚTON', 'Ernő fehér autója. Papírral jön, és pontos.'],
  // Ernő ítélete (az átvezető végén) a szem előtt maradtak szerint
  itelet: {
    tiszta: ['Egy lekváros fazék. Sisak nélkül ez nem üst, hanem fazék.', 'Jegyzőkönyvbe: lekvár. A telefonálónak is ezt mondom.'],
    ust: ['Sisak, páracső, hűtő. Ez nem lekvár, fiam.', 'Lepecsételem. Bizonyítéknak. Holnap reggel nyolckor jövök érte. Pontosan.'],
    palinka: ['A fazék fazék. Ez a pálinka viszont pálinka.', 'Lefoglalom. A telefonálónak köszönje meg.'],
    mind: ['Üst is, pálinka is. A telefonáló pontos volt.', 'Lepecsételem, lefoglalom. Ezt a Gyári is olvasni fogja.'],
  },
  hirTiszta: 'Házkutatás a tanyán: a pénzügyőr egy lekváros fazekat talált. A bejelentő névtelen maradt, a lekvár is.',
  hirTalalt: 'Házkutatás a tanyán: a Hivatal lepecsételt egy üstöt. Névtelen bejelentő segítette a munkát, gyári pontossággal.',
};
// Az átvezető: az autó a kapu előtt áll (villog), Ernő kiszáll, aztán a pajtában az üst előtt mondja ki, amit lát.
export const ATV_F1_RAZZIA = {
  id: 'f1_razzia', hossz: 17, takar: { pos: [3, 5], r: 20 },
  kamera: [
    { t: 0, pos: [0.8, 1.35, 3.0], nez: [2.8, 1.3, 16.8], fov: 50 },
    { t: 4.9, pos: [0.7, 1.4, 4.8], nez: [2.2, 1.35, 15.0], fov: 44 },
    { t: 5, vagas: true, pos: [9.4, 1.65, -4.4], nez: [6.4, 1.2, -7.5], fov: 44 },
    { t: 12.9, pos: [9.1, 1.6, -4.9], nez: [6.6, 1.3, -7.4], fov: 38 },
    { t: 13, vagas: true, pos: [6.0, 2.6, -1.8], nez: [6.5, 1.0, -7.2], fov: 50 },
    { t: 17, pos: [5.6, 4.2, 0.2], nez: [6.4, 0.8, -7.2], fov: 54 },
  ],
  sorok: [
    { t: 1.2, ig: 4.6, ki: 'erno', szoveg: 'Halmi Ernő, pénzügyőr. Ma másodszor. Papírral.' },
    { t: 5.6, ig: 9.0, ki: 'erno', itelet: 0, szoveg: '' },
    { t: 9.3, ig: 12.8, ki: 'erno', anim: 'interact-right', itelet: 1, szoveg: '' },
  ],
  esemeny: [
    { t: 0.3, mit: 'erno', ki: 'kiszall' },
    { t: 5.0, mit: 'erno', ki: 'pajta' },
    { t: 6.0, mit: 'itelet' },
  ],
  cim: [{ t: 13.2, ig: 16.8, szoveg: 'I. fejezet vége · Nagyapa utolsó hordója' }],
};

// ------------------------------------------------------------------ I. fejezet, akció: kátyúk a fuvar útján (2026-11-29)
// A Fő úton és nagyapa dűlőjén kátyúk: ha gyorsan (> minSeb) mész át rajtuk, a demizsonból kiloccsan (a szintje és a
// kocsmáros fizetsége látja). Lassan, vagy kikerülve semmi. A határidő és Ernő közben siettet.
export const F1K = {
  minSeb: 9, r: 0.85, alapL: 0.06, l_mps: 0.009, maxL: 0.18, minMarad: 0.6, hutes: 1.2,
  // [x, z, méret]: a Fő úton párosával (a résen át lehet menni), a dűlőn a karók közt
  lista: [
    [30, 16.0, 1], [31.8, 17.9, 0.8], [62, 15.4, 0.9], [63.4, 17.3, 1.1], [121, 16.3, 1], [122.6, 18.2, 0.8],
    [182, 15.5, 1.1], [183.5, 17.6, 0.9], [199, 16.6, 0.8],
    [-35, -20, 1], [-34, -21.4, 0.7], [13, -54, 1.1], [91, -61, 1], [92.2, -59.7, 0.7], [158, -25, 1],
  ],
  sorok: [
    'Az önkormányzat 2019-ben kijavíttatta. Papíron.',
    'A polgármester szerint ez nem kátyú, hanem forgalomcsillapító.',
    'Bejelentve 2016-ban. A Hivatal azóta is vizsgálja.',
    'Ezt a kátyút Ernő is ismeri. Ő lassít.',
    'Kiloccsant. A kátyú most már pálinkaszagú.',
  ],
};

/** Az I. fejezet küldetése: „Az első fuvar”. A lépések célja a képernyő tetején, a jelölő a világban. */
export const K_FUVAR = {
  id: 'k_fuvar', cim: 'Az első fuvar', fejezet: 'f1',
  // v8.1 (2026-11-23): a fuvar előtt három új lépés (főzés a füzet szerint + töltés, Kovácsné, felderítés);
  // `lassu`: a játékidő F1.lepesIdoSzorzo-val megy. A mentés az indexet viszi: a régi (3 lépéses) mentést a motor átszámolja.
  lepesek: [
    { id: 'fuzet', cel: 'Főzd le a cefrét nagyapa füzete szerint.', hely: 'ust', lassu: true },
    { id: 'tolt', cel: 'Töltsd a friss pálinkát nagyapa demizsonjába.', hely: 'demizson', lassu: true },   // ha nincs tele: vissza a füzethez (2. menet)
    { id: 'kovacsne', cel: 'Kovácsné hív a kerítésnél.', hely: 'kovacsne', lassu: true },
    { id: 'kereszt', cel: 'Nézd meg a keresztutat a dűlő felől, mielőtt felpakolsz.', hely: 'kilato', lassu: true },
    { id: 'demizson', cel: 'Hozd ki nagyapa demizsonját a pajtából.', hely: 'demizson' },
    { id: 'motor', cel: 'Ülj fel az MZ-re.', hely: 'motor' },
    { id: 'fuvar', cel: 'Vidd a demizsont a Rozsdás Kancsóhoz zárás előtt.', hely: 'kocsma', ido: true },
  ],
  /** Nagyapa füzete a főzéshez: a négy sor a képernyő bal oldalán, pipával vagy kereszttel és nagyapa megjegyzésével. */
  fuzet: {
    cim: 'Nagyapa füzete · szilva',
    sorok: [
      { id: 'tuz', szoveg: '1. Tűz alá, lassan. 88–94 fok.', jo: 'Nem kapkodtad.', rossz: 'Kifutott. Az egész falu érzi.' },
      { id: 'eleje', szoveg: '2. Az eleje a földre: vágás.', jo: 'A macskának se kell. Jó.', koran: 'Korán vágtál: fejfájós lesz.', kesobb: 'Későn: a java a földre folyt.' },
      { id: 'kozepe', szoveg: '3. A közepe a demizsonba.', jo: 'Ez a szíve.', rossz: 'Kevés szív jutott a palackba.' },
      { id: 'vege', szoveg: '4. Sárgul a sugár? Vágás.', jo: 'A vége moslék. Jól tudod.', koran: 'Korán: kevesebb lett.', kesobb: 'Kozmás lett a vége.' },
    ],
    nincsCefre: 'Kovács bácsi átgurított egy hordót: „A tiéd még bugyog. Ez az enyém, majd megadod.”',
    csap: 'Vedd fel a friss pálinkát a csapnál.',
    elveszett: 'A friss pálinka nincs meg. Főzz újra.',
    nincsTele: l => `Még nincs tele: ${l} liter. A füzet szerint még egy főzés. A második a nehezebb.`,
  },
  sz: {
    felvetel: 'Nálad: nagyapa demizsonja. Három liter, ötvenkét fok, harminc év titka.',
    toltve: (l, fok, q) => `${l} liter, ${fok} fok. ${q >= 78 ? 'Tiszta, mint nagyapáé.' : q >= 60 ? 'Nem nagyapáé, de iható.' : 'Zavaros. Nagyapa a fejét fogná.'}`,
    felvetelUj: (l, fok) => `Nálad: nagyapa demizsonja. ${l} liter, ${fok} fok. Félig harminc év titka, félig a tiéd.`,
    felderitve: 'Fehér autó a keresztútnál. Ernő a kocsinak dől, és a tanya felé néz.',
    felderitKerulo: 'A dűlőn piros rongyok a karókon: nagyapa kerülője. A fuvarnál ezt kövesd.',
    felderitNincs: 'Kerülőt nem ismersz. Vagy lerázod Ernőt, vagy kitalálsz egy utat.',
    ernoSzol: 'Sétálunk? Én is. Ebéd után.',
    lopakodj: 'Lopakodj Ernő mögé: mi van a kezében? Elölről meglát.',
    cetli: '11:40 — G. telefonált.\nKeresztút, délután. Motoros, demizson.\nNem a Kisvárosban ebédelek.',
    cetliOlvasva: 'Valaki telefonált Ernőnek. Egy G. betűs valaki.',
    cetliElteve: 'Ernő észrevett, és összehajtott egy cetlit. Most már figyel.',
    ernoLatott: 'Ernő látott. Most már a motort is várja.',
    telefonalt: 'Kovácsné telefonált valakinek. A fehér autó közelebb állt a tanyához.',
    keruloCel: 'Kövesd a piros rongyokat a dűlőn. Ernő a keresztútnál vár.',
    lesKozel: 'A keresztútnál fehér autó áll. Nem a Kisvárosban ebédel.',
    lerazElobb: 'Előbb rázd le Ernőt. Üldözővel a nyomodban nem állsz meg a kocsmánál.',
    kudarcElkap: 'Ernő elkapott. A demizson „bizonyíték” lett.',
    kudarcIdo: 'Éjfél. A kocsmáros bezárt, a demizson nálad maradt.',
    kudarcNincs: 'A demizson nincs nálad.',
    ujra: 'R: újra az udvarról',
    lerazva: 'Lerázva. Ernő most már tudja, hogy van mit keresnie.',
  },
  cetliVege: 'Ha a Gyári egyszer bejön a faluba, ne a pénzügyőrtől félj. Ernő csak pontos. Azok éhesek.',
  hirmondo: 'Üldözés a Fő úton: a pénzügyőr ebéd helyett motorost kergetett. Lapunk szerint valaki telefonált.',
  hirmondoKerulo: 'A pénzügyőr egész délután a keresztútnál evett. A dűlőn ugyanakkor motorzaj. Összefüggést nem találtunk.',
};

/** A sarokasztal fizetős sora a demizson minősége szerint (a kocsmáros szavakkal mondja az összeget). */
export function fizetSor(osszeg, q) {
  const e = Math.max(1, Math.min(39, Math.round(osszeg / 1000)));
  const egy = ['', 'egy', 'két', 'három', 'négy', 'öt', 'hat', 'hét', 'nyolc', 'kilenc'];
  const t = Math.floor(e / 10), u = e % 10;
  const tizes = u ? ['', 'tizen', 'huszon', 'harminc'][t] : ['', 'tíz', 'húsz', 'harminc'][t];
  const szam = (tizes + egy[u] + 'ezer').replace(/^./, c => c.toUpperCase());   // AkH. 12: kerek ezres egybeírva
  if (q >= 78) return `${szam}. Tiszta, mint nagyapádé. A Gyárit majd kiönti a falu.`;
  if (q >= 60) return `${szam}. Nem nagyapádé, de iható. A Gyárit majd kiönti a falu. Remélem.`;
  return `${szam}. Kozmás a vége, fiam. A falu megissza, de emlegetni fogja.`;
}

/** Kovácsné a kerítésnél (a jelenet.js futtatja, a küldetés élesíti). Szerződés: data/tortenet.js JELENETEK. */
export const J_KOVACSNE = {
  id: 'f1_kovacsne', cim: 'A kerítésnél', felvonas: 1,
  hely: { pos: HELY.kovacsne, r: 5.5 }, szereplok: ['kovacsne'],
  sorok: [
    { ki: 'kovacsne', szoveg: 'Fiam! Füstöl a kémény. Csak mondom.' },
    { ki: 'kovacsne', szoveg: 'Ernő autója ma háromszor ment el a ház előtt. Én számoltam.' },
    { ki: 'kovacsne', anim: 'interact-right', szoveg: 'Egy kupica a frissből, és megmondom, hol ebédel.' },
  ],
  dontes: {
    opciok: [
      { szoveg: 'Tölts neki egy kupicát', hatas: [{ flag: 'f1Kupica', ertek: true }],
        valasz: [
          { ki: 'kovacsne', anim: 'emote-yes', szoveg: 'Nagyapádé jobb volt. De ez is pálinka.' },
          { ki: 'kovacsne', szoveg: 'Ernő nem a Kisvárosban ebédel. A keresztútnál, az autóban. Zsíros kenyér.' },
          { ki: 'kovacsne', anim: 'interact-right', szoveg: 'Nagyapád a dűlőn kerülte ki. Piros rongyot kötött a karókra.' },
          { ki: 'kovacsne', szoveg: 'Én csak a muskátlit locsolom. Meg ami jön.' },
        ] },
      { szoveg: 'Nincs mit adni, Kovácsné', hatas: [{ flag: 'f1Sertodott', ertek: true }],
        valasz: [
          { ki: 'kovacsne', anim: 'emote-no', szoveg: 'Nincs? Pedig füstöl a kémény.' },
          { ki: 'kovacsne', szoveg: 'Akkor én se láttam semmit. Meg a telefont se.' },
        ] },
    ],
  },
};
