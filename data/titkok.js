// Kisüsti — TERV-v7 6. pont: a négy családi titok (TORTENET.md „Családi titkok”) mint játszható sztori-küldetés.
// Gépi forma; a motor: js/tortenet/titkok.js (a v8 küldetés- és átvezető-motorjára épül: kuldetes.js, atvezeto.js).
// A sorrend a játék íve: az I. fejezet után A piros jel → Nagyanyád keze → A kalap mögött → Fizetve (a nagyobb titok:
// a sztori építi fel az üldözést, és a razzia a tét). Jóváhagyva: D-topshelf-20261113-03 (DONE, 2026-11-22).
//
// Lépéstípusok (a motor értelmezi):
//   hely      — érj oda (pos + r, vagy `szoba`: a belső tér azonosítója, J.belter.hol()); `mp`: ennyi ideig ott kell lenni.
//               Odaérve: `cetli`, `felirat`, `hatas`.
//   jelenet   — a meglévő jelenet-motor (jelenet.js) futtatja a `jelenet` párbeszédet; döntésnél a `hatasok[i]` a választás
//               hatása (a motor alkalmazza, nem a jelenet).
//   atvezeto  — rendezett átvezető (atvezeto.js): kamera-kulcskockák, felirat, a `figurak` a díszlet.
//   vigyel    — a küldetés tárgyát (`targy`) felveszed a `felvesz` pontnál, és elviszed a célig, határidőre (`ido.mp` valós
//               mp, vagy `ido.ora`: a játék órája). `uldozo`: a sztori tesz le egy járőrt, és a közelében elindítja az üldözést.
//   kostolo   — vigyél a célhoz legalább `l` liter, legalább `minQ` minőségű pálinkát; ha rosszabbat viszel, kudarc.
// Minden lépés: `cel` (a képernyő tetején), `ujra` (az ellenőrzőpont lépése kudarc után), `ujraHely` (ide kerülsz R-re).
// A horgok neve a TORTENET.md szerint: CSALADI_TITKOK.fa / .nagyanya / .arany / .fizetve.

import { HELY } from './fejezetek.js';

/** Helyek (világ-méter). A belső terek helyét a motor a belter-regiszterből számolja (szoba + helyi pont). */
export const TH_HELY = {
  farakas: [4.3, -8.0],        // a pajta farakása (tanya.js farakas: 4,3; −9,2 / −8,65), elé állva
  kut: [-11, 3],               // a tanya kútja: a kávája alatt lóg a fészer kulcsa
  zsolt: [-116.5, -269.5],     // Zsolt, az erdész a háza előtt (regions.js SUPPLIERS erdesz: −119; −272,6)
  feszer: [349, 76],           // nagyapa fészere a holtág partján (új világpont, a titkok.js építi; a stég 369–384; 60)
  pajta: [8.6, -6.6],          // a pajta: ide kerül a donga / innen viszed ki a demizsont
  kapuKint: [1.8, 15.6],       // a kapu előtt (a vevők helye)
  preshaz: [-147, -236.5],     // a présház pincefala (regions.js preshaz: −150; −240): a krétás deszka
  vince: [-139.5, -229.5],     // Vince a pincéje előtt, a pincesoron
  vinceOklevel: [-137.6, -231.4], // az oklevél Vince présházának falán
  kocsma: HELY.kocsma,         // a Rozsdás Kancsó előtt
  kovacsne: HELY.kovacsne,     // Kovácsné a kerítésnél
  les: [150, 16.5],            // a falu nyugati kijárata: itt vár a Hivatal második autója (Fizetve)
  // A kalap mögött (akció, 2026-11-29): a Gyári két embere Vince présházánál, a ládán az oklevél; Ernő a pincesor alján
  rajtaMotor: [-126, -220],    // ide hozza fel a motort Vince fia, ha messze maradt (a menekülés motoron megy)
  rajtaLes: [-143, -224],      // ide kell felmenni (motorral)
  gyariLada: [-131.6, -225.4], // a Gyári ládája: rajta az oklevél
  vodor: [-124.6, -230.2],     // bádogvödör a kerítésoszlopon (légpuskával: zaj, a Gyáriak odanéznek)
  aranyLes: [-154, -197],      // Ernő autója a pincesor alján, a hegyi úton
  aranyUtzar: [-84, -52],      // a hegyi út alján az útzár (a Gyári ezt is bemondta): a dűlőn kell kerülni
};

/** Hangolás (mp, m, m/s, Ft). */
export const TT = {
  szunetMp: 18,                // két titok között ennyi valós mp (a záró cetli és a Hírmondó kifut)
  elsoSzunetMp: 30,            // az I. fejezet vége után ennyi mp múlva nyílik az első titok
  felvetelTav: 2.4,
  erkezesTav: 6,
  fizetFt: 24000,              // a tizenkét liter ára (A piros jel, „Kifizetem”)
  razziaMp: 150,               // Fizetve: ennyi valós mp múlva ér a Hivatal a tanyára
  uldozSeb: 24.5,              // Fizetve: a sztori-üldöző tempója (a motor 27)
  uldozKenyszer: 70,           // ennyire megközelítve a les mindenképp üldöz (Kovácsné a kerülőt is elmondta)
  demizsonL: 4, demizsonQ: 82, demizsonFok: 51,   // nagyapa utolsó két demizsonja: 3 liter fölött a razzia elviszi
  // rajtaütés (A kalap mögött): az őrök látása, a lökés, a zaj
  orLat: 12, orSzog: 55, orLatMp: 0.6,   // m, fok (a nézés irányától), ennyi mp után lebuktál
  lokTav: 1.9, lokMp: 6, lokUt: 2.4,     // a lökés: ennyire kell odaérni; ennyi mp-ig a porban; ennyit tántorodik
  zajMp: 7,                    // ennyi mp-ig néznek a vödör felé (légpuska)
  ladaTav: 1.9, ladaOrTav: 2.6, // ennyire kell a ládához érni; ennyin belül álló, ébren lévő Gyári nem engedi
  aranyUldozSeb: 23.5, aranyUldozRiasztva: 25,  // Ernő a pincesorról (a motor 27); ha lebuktál, gyorsabb
  aranyIndulMp: 2.2,           // a sziréna ennyi mp-cel a felvétel után indul
};

const kapuJelenet = (id, cim, ki, sorok, dontes = null) => ({
  id, cim, felvonas: 2, hely: { pos: TH_HELY.kapuKint, r: 5.5 }, szereplok: [ki], sorok, ...(dontes ? { dontes } : {}),
});

// ================================================================== 1. A piros jel — nagyapa fát lopott az erdőből
const T_FA = {
  id: 'fa', cim: 'A piros jel', szam: '1/4', kulcsfigura: 'zsolt',
  nyito: 'A pajta farakásán néhány hasábon kopott piros gyűrű.',
  lepesek: [
    { id: 'farakas', tipus: 'hely', cel: 'Nézd meg a farakást a pajtában: piros jel a hasábokon.', pos: TH_HELY.farakas, r: 2.6,
      cetli: { szoveg: 'A piros jel is ég.\nA tűz nem kérdezi, kié.', alairas: '— Nagyapa (a farakáson)' } },
    { id: 'zsolt', tipus: 'jelenet', cel: 'Vidd a piros jeles hasábot Zsoltnak, az erdésznek a Szőlőhegyre.',
      jelenet: { id: 't_fa_zsolt', cim: 'A piros jel', felvonas: 2, hely: { pos: TH_HELY.zsolt, r: 6 }, szereplok: ['zsolt'],
        sorok: [
          { ki: 'zsolt', anim: 'interact-right', szoveg: 'Ez a piros jel apám keze. Harminc évig ő jelölt, nagyapád meg vágott.' },
          { ki: 'zsolt', szoveg: 'Az állami erdő senkié. Apám szerint a tizenkét liter viszont az övé.' },
          { ki: 'zsolt', szoveg: 'Apám mindig azt mondta, Gazsi a holtág partján szárít valamit. Télen, a jégen hordta át.' },
          { ki: 'zsolt', anim: 'emote-no', szoveg: 'A fészer zárva. A kulcsot én nem láttam. Nagyapád nem hagyott semmit szem előtt.' },
        ] } },
    { id: 'kut', tipus: 'hely', cel: 'A kulcs: nagyapa a kút kávája alá akasztotta a dolgait. Nézd meg a kutat.', pos: TH_HELY.kut, r: 2.4,
      cetli: { szoveg: 'Télen a jég a legjobb út.\nNem marad rajta nyom, csak a szánkóé.', alairas: '— Nagyapa (a kút kávája alatt, egy kulcs mellett)' },
      felirat: ['A FÉSZER KULCSA', 'Rozsdás kulcs egy szögön. A holtág partjára mutat a füzet rajza.'] },
    { id: 'feszer', tipus: 'hely', cel: 'Keresd meg nagyapa fészerét a holtág partján, a stégtől nyugatra.', pos: TH_HELY.feszer, r: 5 },
    { id: 'feszerAtv', tipus: 'atvezeto', atv: 'ATV_FESZER',
      cetli: { szoveg: 'Ez nem lopás, fiam. Ez érlelés.\nHúsz éve szárad.', alairas: '— Nagyapa (a fészerben)' } },
    { id: 'donga', tipus: 'vigyel', ujra: 'donga', ujraHely: [TH_HELY.feszer[0] - 3, TH_HELY.feszer[1] - 4],
      cel: 'Vidd haza a hordódongát a pajtába, mielőtt Zsolt lefoglalja a fészert.', targy: 'donga', felvesz: null, celPos: TH_HELY.pajta, r: 3.2,
      ido: { mp: 150 }, idoNev: 'Zsolt jön',
      kudarcIdo: 'Zsolt lakatot tett a fészerre. „Az erdő az államé. Mostantól a fészered is.”',
      felirat: ['A DONGA A PAJTÁBAN', 'Húszéves tölgy. Ebből hordó lesz, nem tűzifa.'] },
    { id: 'dontes', tipus: 'jelenet', cel: 'Zsolt a kapuban vár: a tizenkét liter.',
      jelenet: kapuJelenet('t_fa_dontes', 'A tizenkét liter', 'zsolt', [
        { ki: 'zsolt', szoveg: 'Láttam a nyomot a holtágtól a tanyáig. Ugyanaz a nyom, mint húsz éve, csak most motoros.' },
        { ki: 'zsolt', anim: 'interact-right', szoveg: 'Tölgyesi, negyven mázsa, tizenkét liter. Jövőre. Négyszer áthúzva. Ez a te füzeted is.' },
      ], { opciok: [
        { szoveg: 'Kifizetem a tizenkét litert', valasz: [
          { ki: 'zsolt', anim: 'emote-yes', szoveg: 'Akkor viharkár volt. Így írom be. Apám is így írta volna.' },
          { ki: 'zsolt', szoveg: 'Az öreg tölgyből jó hordó lesz. Nagyapád tudta, mit lop.' } ] },
        { szoveg: '„Az erdő az államé, nem az apádé.”', valasz: [
          { ki: 'zsolt', anim: 'emote-no', szoveg: 'Igazad van, az erdő az államé. Mostantól a fészered is.' },
          { ki: 'zsolt', szoveg: 'A szőlőhegyi pénzügyőr is szereti a tölgyet. Majd elmondom neki, honnan tudom.' } ] },
      ] }),
      hatasok: [
        [{ penz: -24000 }, { gyanu: ['szolohegy', -10] }, { flag: 'titok_fa', ertek: 'fizetve' }, { hir: 'Rendeződött egy húszéves erdészeti ügy. Az erdész szerint viharkár volt.' }],
        [{ gyanu: ['szolohegy', 15] }, { flag: 'titok_fa', ertek: 'megtagadva' }, { hir: 'Új pad a kilátón, húszéves tölgyből. A polgármester szerint az erdő ajándéka.' }],
      ] },
  ],
  zaro: { szoveg: 'Tölgyesi – 40 mázsa – 12 l.\nJövőre. Jövőre. Jövőre. Jövőre.', alairas: '— Nagyapa füzete, hátsó lap' },
};

// ================================================================== 2. Nagyanyád keze — az első húsz évben nagyanya főzött
const T_NAGYANYA = {
  id: 'nagyanya', cim: 'Nagyanyád keze', szam: '2/4', kulcsfigura: 'bozsi',
  nyito: 'A füzet első lapjain nem nagyapa kézírása van.',
  lepesek: [
    { id: 'fuzet', tipus: 'hely', cel: 'Nézd meg nagyapa füzetét a konyhaasztalon.', szoba: 'konyha', helyi: [-1.9, 0.8], r: 3.2, mp: 1.0,
      cetli: { szoveg: 'Egy kanál méz. Nagyanyád szerint kettő.\nŐ tudta jobban. Nekem sose mondta el.', alairas: '— Nagyapa füzete, első lap' } },
    { id: 'bozsi', tipus: 'jelenet', cel: 'Bözsi néni a kapuban: ő ismerte nagyanyát.',
      jelenet: kapuJelenet('t_nagyanya_bozsi', 'Bözsi néni emlékszik', 'bozsi', [
        { ki: 'bozsi', szoveg: 'Ilyet főzött a nagyanyád is. Csak az övé erősebb vót.' },
        { ki: 'bozsi', anim: 'interact-right', szoveg: 'A nagyapád vitte a demizsont, a nagyanyád főzött. A Gazsi csak szép vót, meg gyors.' },
        { ki: 'bozsi', szoveg: 'A présház falára krétával írta a tüzet. Ha megvan még a fal, megvan a keze is.' },
      ]) },
    { id: 'pincefal', tipus: 'hely', cel: 'Keresd meg a présház pincefalán a krétás oszlopot a Szőlőhegyen.', pos: TH_HELY.preshaz, r: 4 },
    { id: 'pincefalAtv', tipus: 'atvezeto', atv: 'ATV_PINCEFAL',
      cetli: { szoveg: 'Engem hívtak Gazsi bácsinak.\nA fedőt ő fogta.', alairas: '— Nagyapa füzete, a présház-oldal' } },
    { id: 'vince', tipus: 'jelenet', cel: 'Vince a pincesoron mindenkit ismert. Kérdezd meg.',
      jelenet: { id: 't_nagyanya_vince', cim: 'A pincesor öregje', felvonas: 2, hely: { pos: TH_HELY.vince, r: 6 }, szereplok: ['pinceor'],
        sorok: [
          { ki: 'pinceor', szoveg: 'Az első présház a nagyapádé vót. Papíron. Hajnalban nem ő állt az üstnél.' },
          { ki: 'pinceor', anim: 'interact-right', szoveg: 'Juliska kerek betűkkel írt. A hetest se húzta át soha. Gazsi mindent áthúzott.' },
          { ki: 'pinceor', szoveg: 'Bözsinek vigyél egy jót. Ha az övé, megmondja. Ha nem, azt is.' },
        ] } },
    { id: 'kostolo', tipus: 'kostolo', ujra: 'kostolo', cel: 'Vigyél Bözsi néninek a kapuhoz fél liter pálinkát, legalább 70-es minőségűt.',
      celPos: TH_HELY.kapuKint, r: 4, l: 0.5, minQ: 70, ido: { ora: 22 }, idoNev: 'Bözsi vár',
      kudarcRossz: q => `Bözsi kóstolt, és letette. „Ez nem az övé, fiam. ${q} pont. Juliska nem adott ki ilyet a kezéből.”`,
      kudarcIdo: 'Bözsi néni hazament. „Juliska se várt soha senkire.”',
      nincs: 'Nincs nálad legalább 70-es pálinka. Főzz egyet a füzet szerint, tisztán.' },
    { id: 'dontes', tipus: 'jelenet', cel: 'Bözsi kóstol.',
      jelenet: kapuJelenet('t_nagyanya_dontes', 'Juliska receptje', 'bozsi', [
        { ki: 'bozsi', anim: 'emote-yes', szoveg: 'Ez az. Ez az övé.' },
        { ki: 'bozsi', szoveg: 'Harminc évig hallgatott a falu. Most te döntöd el, kinek a neve áll az üvegen.' },
      ], { opciok: [
        { szoveg: 'Nagyanya neve kerül a címkére: „Juliska receptje”', valasz: [
          { ki: 'bozsi', anim: 'emote-yes', szoveg: 'Végre jó helyen a név. Marika sírni fog. Én nem. Talán.' } ] },
        { szoveg: 'Maradjon Gazsi bácsi neve', valasz: [
          { ki: 'bozsi', szoveg: 'Ő se akarta, hogy ott legyen a neve. Hátul állt, de ő tartotta a fedőt.' } ] },
      ] }),
      hatasok: [
        [{ flag: 'titok_nagyanya', ertek: 'juliska' }, { flag: 'cimke_juliska', ertek: true }, { huseg: ['bozsi', 10] }, { huseg: ['marika', 10] }, { huseg: ['tercsi', 10] }, { huseg: ['irma', 10] }, { gyanu: ['tanya', 5] },
          { hir: 'Új címke a Fekete-tanyán: »Juliska receptje«. Bözsi néni szerint végre jó helyen a név.' }],
        [{ flag: 'titok_nagyanya', ertek: 'gazsi' }, { huseg: ['bozsi', 20] }],
      ] },
  ],
  zaro: { szoveg: 'Nekem évekig nem jött ki.\nNeki egy délután.', alairas: '— Nagyapa (a receptkönyvben)' },
};

// ================================================================== 3. A kalap mögött — a járási arany nagyapáé volt
const T_ARANY = {
  id: 'arany', cim: 'A kalap mögött', szam: '3/4', kulcsfigura: 'pinceor',
  nyito: 'A kocsma falán egy sárgult újságoldal: aranyérem a Szőlőhegyre.',
  lepesek: [
    { id: 'kocsma', tipus: 'hely', cel: 'Menj be a Rozsdás Kancsóba, és nézd meg a bekeretezett újságot a falon.', szoba: 'kocsma', helyi: [0, 0], r: 6, mp: 1.0,
      cetli: { szoveg: 'ARANYÉREM A SZŐLŐHEGYRE: VINCE\nA járási pálinkaversenyen húsz év után ismét falunkba került az arany. A fotón: Vince, a pincesor öregje (elöl), és egy kalapos ismeretlen.', alairas: '— Kisüstfalvi Hírmondó, bekeretezve a kocsma falán' } },
    { id: 'fenykep', tipus: 'hely', cel: 'A konyhában a gyászszalagos fénykép: ugyanaz a kalap?', szoba: 'konyha', helyi: [0.6, -1.2], r: 3.4, mp: 1.0,
      cetli: { szoveg: 'Arany. Vince vitte haza a képet,\nén a pénzt. Így szokás.', alairas: '— Nagyapa (a fénykép hátán)' },
      felirat: ['UGYANAZ A KALAP', 'Ugyanaz a bajusz is. A kalapos ismeretlen nagyapa.'] },
    { id: 'vince', tipus: 'atvezeto', atv: 'ATV_VINCE', cel: 'Vince a pincesoron. Kérdezd meg az aranyról.', pos: TH_HELY.vince, r: 7 },
    // akció (2026-11-29): a Gyári két embere már leakasztotta az oklevelet („hagyományos ízek, 1954 óta” — a kirakatba
    // kell nekik). Rajtaütés nem halálos eszközzel: gáz (Riasztó), lökés (E, hátulról vagy kábultan), zaj (légpuska a
    // vödörre). Ha meglátnak: telefonálnak, Ernő gyorsabb, és az egyik a ládához áll. Utána rendezett üldözés: Ernő a
    // pincesor aljáról szirénával, a hegyi út alján útzár, a dűlőn (nagyapa karói) és a falun át a kocsmáig.
    { id: 'rajtautes', tipus: 'rajtautes', ujra: 'rajtautes', ujraHely: [TH_HELY.rajtaLes[0] - 4, TH_HELY.rajtaLes[1] + 6],
      cel: 'Szerezd vissza az oklevelet a ládáról. Embert nem bántunk: gáz, lökés, zaj.',
      lada: TH_HELY.gyariLada, vodor: TH_HELY.vodor,
      orok: [
        { ki: 'pityu', nev: 'Gyári embere', pos: [-133.0, -227.0], ry: -2.47, ut: null },
        { ki: 'viktor', nev: 'Gyári embere', pos: [-127.5, -233.5], ry: 0.6, ut: [[-127.5, -233.5], [-135.5, -219.5]] },
      ],
      ad: [['fg_riaszto', { gazpatron: 6 }, 'Vince a kezedbe nyom egy riasztót: „A sógorom a rendőrségen van. Hat méterről.”'],
        ['fg_legpuska', { diabolo: 30 }, 'És a varjúriasztó légpuskát. „A vödörre lőj, ne rájuk. A Gyári hangra ugrik.”']],
      sz: {
        lat: 'Kristóf úr! Itt a Gazsi unokája!', telefon: ['LEBUKTÁL', 'A Gyári embere telefonál: a Hivatal gyorsabban jön. A másik a ládához állt.'],
        lok: ['Hé! Ezt a Gyári nem fizeti!', 'A porba! Az öltönyöm!', 'Ezt jelentem a központnak!'],
        zaj: 'Mi volt ez? Nézd meg!', kabult: 'Paprika! A szemem!',
        orzi: 'Előbb a ládánál állót: gáz vagy lökés.', felvesz: ['AZ OKLEVÉL NÁLAD', '„Járási pálinkaverseny, aranyérem.” A Gyári kirakatába nem kerül.'],
        ad: 'Embert nem bántunk. Riasztó: kábít. E hátulról: lök. Légpuska: a vödörre, zajnak.',
      } },
    { id: 'menekul', tipus: 'vigyel', ujra: 'rajtautes', ujraHely: [TH_HELY.rajtaLes[0] - 4, TH_HELY.rajtaLes[1] + 6], nalad: true,
      cel: 'Vidd az oklevelet a Rozsdás Kancsóba, a bekeretezett újság mellé. Ernő jön.', targy: 'oklevel', celPos: TH_HELY.kocsma, r: 7,
      uldozo: { id: 'titok_arany', pos: TH_HELY.aranyLes, ry: Math.PI * 0.85, seb: TT.aranyUldozSeb, kenyszer: 400, tart: true, indulMp: TT.aranyIndulMp, gyalogTav: 60 },
      gyalog: 'Ülj motorra: Ernő a pincesor alján vár. Gyalog nem érsz a kocsmáig.',
      utzar: { id: 'titok_arany_utzar', pos: TH_HELY.aranyUtzar, ry: 0.33, kenyszer: 26 },
      utvonal: [[-100, -100], [-64, -82], [-30, -60], [-4, -48], [30, -60], [70, -64], [112, -58], [148, -38], [168, -12], [166, 16.5], [200, 16.5]],
      kudarcElkap: 'Ernő elkapott. „Lopott kulturális örökség, a Gyári bejelentése alapján.” Az oklevél a Hivatal páncélszekrényébe került.',
      lesKozel: 'Sziréna a pincesor alján. A Gyári telefonált: Ernő jön, és a hegyi út alját is lezáratta.',
      lerazElobb: 'Előbb rázd le Ernőt. Üldözővel a nyomodban nem akasztod ki a falra.',
      felirat: ['AZ OKLEVÉL A KOCSMA FALÁN', 'A bekeretezett újság mellé került. Két kalap, egy arc. Most már a falu is látja.'] },
    { id: 'dontes', tipus: 'jelenet', cel: 'Vince utánad jött a kocsmához.',
      jelenet: { id: 't_arany_dontes', cim: 'Kinek a neve?', felvonas: 2, hely: { pos: TH_HELY.kocsma, r: 6 }, szereplok: ['pinceor'], sorok: [
        { ki: 'pinceor', szoveg: 'Húsz éve kérdezik, mikor főzök megint. Életemben egyszer főztem, akkor is odakozmált.' },
        { ki: 'pinceor', anim: 'interact-right', szoveg: 'A zsűri akkor is a bátrakat szerette. Csak a bátor akkor én voltam. Papíron.' },
      ], dontes: { opciok: [
        { szoveg: 'Kiírom a falra: helytörténet, nagyapa neve', valasz: [
          { ki: 'pinceor', anim: 'emote-yes', szoveg: 'Végre. A kalapot is akaszd ki mellé.' } ] },
        { szoveg: '„Vince nevén nevezek, mint nagyapa.”', valasz: [
          { ki: 'pinceor', szoveg: 'Így szokás. Nagyapád kezdte. A jutalékomból lejjebb adok, mert jól hallgatsz.' } ] },
      ] } },
      hatasok: [
        [{ flag: 'titok_arany', ertek: 'kiirva' }, { arSzorzo: [1.05, 5] }, { gyanu: ['kisvaros', 10] },
          { hir: 'Helytörténet: húsz év után kiderült, ki főzte a járási aranyat. Vince szerint ő csak az érmet tartotta.' }],
        [{ flag: 'titok_arany', ertek: 'vince' }, { jutalek: ['pinceor', -0.05] }],
      ] },
  ],
  zaro: { szoveg: 'A kalap mögött jó hely van.\nOnnan mindent látni.', alairas: '— Nagyapa' },
};

// ================================================================== 4. Fizetve — aki helyette vállalta (a nagyobb titok)
// A sztori építi fel az üldözést: Kovácsné bevallja, hogy telefonált (a Gyári fizeti), a Hivatal két autóval indul: az
// egyik a tanyára (a razzia: ami szem előtt marad, viszik), a másik a falu nyugati kijáratánál vár, és a kerülőt is
// ismeri. A demizsont és a papírokat a kocsma pincéjébe kell vinni; elkapnak → motozás → Elbukott; a razzia talál → Elbukott.
const T_FIZETVE = {
  id: 'fizetve', cim: 'Fizetve', szam: '4/4', kulcsfigura: 'kovacs',
  nyito: 'Kovács bácsi a kapuban áll, és nem kér kupicát.',
  lepesek: [
    { id: 'boritek', tipus: 'jelenet', cel: 'Kovács bácsi a kapuban: egy borítékot hozott.',
      jelenet: kapuJelenet('t_fizetve_boritek', 'A boríték', 'kovacs', [
        { ki: 'kovacs', szoveg: 'Ezt nagyapád harminc éve nálam hagyta. Azt mondta, ha egyszer kérdezel, add oda.' },
        { ki: 'kovacs', anim: 'interact-right', szoveg: 'Te most kérdezel. Csak még nem tudod.' },
      ]),
      cetli: { szoveg: 'Postai csekkszelvény. Bírság: Kovács Pál.\nBefizető: Fekete Gáspár.\n\nPálé mindig fizetve.\nNe kérj tőle pénzt, fiam.', alairas: '— Nagyapa (Kovács borítékában)' } },
    { id: 'kredenc', tipus: 'hely', cel: 'A konyhában a kredenc polcpapírja alatt: nagyapa még valamit eldugott.', szoba: 'konyha', helyi: 'kredenc', r: 2.4, mp: 1.2,
      cetli: { szoveg: '„…a gyanúsított elmondta, hogy a pálinkát maga főzte. Halmi E., pénzügyőr-gyakornok.”\n\nPál vállalta. Én hallgattam.\nEzt nem lehet kifőzni.', alairas: '— Jegyzőkönyv-másolat, alatta nagyapa ceruzája' } },
    { id: 'kovacsne', tipus: 'jelenet', cel: 'Kovácsné a kerítésnél: látta, mit vittél ki a konyhából.',
      jelenet: { id: 't_fizetve_kovacsne', cim: 'A muskátli', felvonas: 2, hely: { pos: TH_HELY.kovacsne, r: 5.5 }, szereplok: ['kovacsne'],
        sorok: [
          { ki: 'kovacsne', szoveg: 'Azt a papírt hun találtad? … Én csak a muskátlit locsolom. Harminc éve.' },
          { ki: 'kovacsne', szoveg: 'Harminc éve haragszom a Gazsira. Ha szólok, a Pál vallomása is kiderül. Hát hallgattam.' },
          { ki: 'kovacsne', anim: 'interact-right', szoveg: 'A Medve fiú fizet a telefonért. Ma délben is telefonáltam. Hogy a kredencben van harminc év.' },
          { ki: 'kovacsne', anim: 'emote-no', szoveg: 'Két autóval jönnek. Az egyik ide, a másik a falu szélére. A dűlőt is elmondtam. Bocsáss meg.' },
        ] } },
    { id: 'hivatal', tipus: 'atvezeto', atv: 'ATV_HIVATAL' },
    { id: 'urit', tipus: 'vigyel', razziaIndul: true, ujra: 'urit', ujraHely: [6.4, -3.2],
      cel: 'Vedd fel nagyapa demizsonjait a pajtában. Ami szem előtt marad, a razzia elviszi.', targy: 'demizson', felvesz: TH_HELY.pajta, celPos: null },
    { id: 'fuvar', tipus: 'vigyel', ujra: 'urit', ujraHely: [6.4, -3.2], razzia: true,
      cel: 'Vidd a demizsonokat és a papírokat a kocsma pincéjébe.', targy: 'demizson', celPos: TH_HELY.kocsma, r: 7,
      uldozo: { id: 'titok_fizetve', pos: TH_HELY.les, ry: -Math.PI / 2, seb: TT.uldozSeb, kenyszer: TT.uldozKenyszer },
      kudarcElkap: 'Elkaptak. A demizson és a jegyzőkönyv a Hivatalé. Ernő aláírta, pontosan.',
      lesKozel: 'A falu szélén fehér autó áll. A kerülőt is figyeli: Kovácsné mindent elmondott.',
      lerazElobb: 'Előbb rázd le őket. Üldözővel a nyomodban nem viszed a kocsmáros pincéjébe.',
      felirat: ['A PINCÉBEN', 'A kocsmáros szó nélkül lecipelte. „Harminc éve itt van a Kovács-ügy fele. Most a másik is.”'] },
    { id: 'razziaAtv', tipus: 'atvezeto', atv: 'ATV_RAZZIA', csakHaNincsRazzia: true },
    { id: 'dontes', tipus: 'jelenet', cel: 'A razzia elment. Kovács bácsi a kapuban vár.',
      jelenet: kapuJelenet('t_fizetve_dontes', 'Fizetve', 'kovacs', [
        { ki: 'kovacs', szoveg: 'Láttam a két autót. Ernő nem talált semmit. Harminc éve nem talál.' },
        { ki: 'kovacs', anim: 'interact-right', szoveg: 'A Gazsinak présháza vót, meg családja. Nekem egy gyomrom meg egy nevem.' },
        { ki: 'kovacs', szoveg: 'A név úgyis Kovács. Abból van elég a faluban. Ne mondd el senkinek, fiam.' },
      ], { opciok: [
        { szoveg: 'Elmondom a falunak', valasz: [
          { ki: 'kovacs', anim: 'emote-no', szoveg: 'Harminc évig hallgattam. Most a falu beszél helyettem. Ez se jobb.' },
          { ki: 'kovacs', szoveg: 'Kovácsné legalább nem telefonál többet. Neki is elég volt.' } ] },
        { szoveg: 'Hallgatok, mint nagyapa', valasz: [
          { ki: 'kovacs', anim: 'emote-yes', szoveg: 'Pálé mindig fizetve. Ezt a nagyapád is így mondta.' } ] },
      ] }),
      hatasok: [
        [{ flag: 'titok_fizetve', ertek: 'elmondva' }, { flag: 'besugo_tanya_ki', ertek: true }, { huseg: ['kovacs', -10] }, { gyanu: ['tanya', 15] },
          { hir: 'Harminc év után tisztázták Kovács bácsi nevét. Kovács bácsi nem nyilatkozott, csak bólintott.' }],
        [{ flag: 'titok_fizetve', ertek: 'hallgat' }, { flag: 'kovacs_felar', ertek: true }, { huseg: ['kovacs', 20] }],
      ] },
  ],
  zaro: { szoveg: 'Harminc éve tartozom egy névvel.\nPálinkával törleszteni nem lehet. Próbáltam.', alairas: '— Nagyapa füzete, az utolsó előtti lap' },
};

/** A négy titok a játék sorrendjében. CSALADI_TITKOK.<id>: a TORTENET.md horgai. */
export const TITKOK = [T_FA, T_NAGYANYA, T_ARANY, T_FIZETVE];
export const CSALADI_TITKOK = Object.fromEntries(TITKOK.map(t => [t.id, t]));

/** A jelenet-motor (jelenet.js) ezekből a párbeszédekből dolgozik; a küldetés élesíti őket, nem maguktól indulnak. */
export const TITOK_JELENETEK = TITKOK.flatMap(t => t.lepesek.filter(l => l.jelenet).map(l => l.jelenet));

// ================================================================== átvezetők
// A kamera y-ja a talaj fölött értendő (atvezeto.js). A figurák a `figurak` listából születnek a kezdéskor, és az
// `esemeny` sáv mozgatja őket ({mit: 'setal', ki, pos}); a végén eltűnnek (kivéve `marad`).
const [fx, fz] = TH_HELY.feszer;
export const ATV = {
  // A piros jel: a fészer a holtág partján. A kulcs nyikorog, bent a húszéves tölgy és a hordódongák.
  ATV_FESZER: {
    id: 't_feszer', hossz: 21, takar: { pos: TH_HELY.feszer, r: 16 },
    kamera: [
      { t: 0, pos: [fx - 14, 2.6, fz - 10], nez: [fx, 1.2, fz], fov: 48 },
      { t: 5.9, pos: [fx - 9, 2.0, fz - 7.5], nez: [fx, 1.1, fz], fov: 44 },
      { t: 6, vagas: true, pos: [fx - 0.6, 1.5, fz - 3.2], nez: [fx, 1.2, fz], fov: 40 },
      { t: 11.9, pos: [fx - 0.4, 1.45, fz - 2.2], nez: [fx, 0.9, fz + 0.2], fov: 36 },
      { t: 12, vagas: true, pos: [fx + 1.5, 0.9, fz - 1.4], nez: [fx - 0.3, 0.55, fz + 0.4], fov: 34 },
      { t: 21, pos: [fx + 1.2, 1.1, fz - 1.8], nez: [fx - 0.3, 0.6, fz + 0.4], fov: 30 },
    ],
    sorok: [
      { t: 6.5, ig: 10.6, ki: 'nagyapa', szoveg: 'Tölgyesi negyven mázsát jelölt. Én negyvenet vágtam. A tizenkettő a kettőnk dolga.' },
      { t: 12.4, ig: 17.2, ki: 'nagyapa', szoveg: 'A legszebbet nem égettem el. Hordónak szárad. Egyszer kell valakinek, aki marad.' },
    ],
    esemeny: [{ t: 6.2, mit: 'ajto' }],
    cim: [{ t: 17.8, ig: 20.8, szoveg: 'Húszéves tölgy · hordódonga' }],
  },
  // Nagyanyád keze: a présház pincefala, a krétás oszlop. Kerek betűk, a hetes nincs áthúzva.
  ATV_PINCEFAL: {
    id: 't_pincefal', hossz: 18, takar: { pos: TH_HELY.preshaz, r: 14 },
    kamera: [
      { t: 0, pos: [-158, 4.5, -226], nez: [-148, 1.5, -238], fov: 50 },
      { t: 5.9, pos: [-153, 2.6, -230], nez: [-147.5, 1.3, -237], fov: 44 },
      { t: 6, vagas: true, pos: [-147.2, 1.45, -234.6], nez: [-147, 1.3, -236.9], fov: 34 },
      { t: 18, pos: [-147.1, 1.35, -235.4], nez: [-147, 1.25, -236.9], fov: 26 },
    ],
    sorok: [
      { t: 6.6, ig: 11.2, ki: 'nagyapa', szoveg: 'Ha a falu dicsért, bólintottam. Nagyanyád hallgatott. Okosabb volt.' },
      { t: 11.6, ig: 16.4, ki: 'nagyapa', szoveg: 'A tüzet ő írta a falra. Én csak a pénzt számoltam a hátoldalán.' },
    ],
    cim: [{ t: 15.2, ig: 17.8, szoveg: '88° · negyven perc · lassan — kerek betűk' }],
  },
  // A kalap mögött: Vince a pincéje előtt ül, a kezében a régi fénykép.
  ATV_VINCE: {
    id: 't_vince', hossz: 30, takar: { pos: TH_HELY.vince, r: 14 },
    figurak: [{ ki: 'pinceor', pos: TH_HELY.vince, ry: Math.PI * 0.75, anim: 'idle' }],
    kamera: [
      { t: 0, pos: [-131, 3.2, -222], nez: [-139.5, 1.3, -229.5], fov: 48 },
      { t: 5.9, pos: [-134.5, 2.0, -225.5], nez: [-139.5, 1.4, -229.5], fov: 42 },
      { t: 6, vagas: true, pos: [-137.6, 1.62, -227.6], nez: [-139.5, 1.55, -229.5], fov: 32 },
      { t: 19.9, pos: [-137.8, 1.62, -227.9], nez: [-139.5, 1.55, -229.5], fov: 28 },
      { t: 20, vagas: true, pos: [-140.6, 1.7, -227.0], nez: [-137.6, 1.6, -231.4], fov: 40 },
      { t: 30, pos: [-140.0, 1.75, -227.6], nez: [-137.6, 1.6, -231.4], fov: 34 },
    ],
    sorok: [
      { t: 6.4, ig: 10.2, ki: 'pinceor', anim: 'interact-right', szoveg: 'Az oklevél nálam lóg. Életemben egyszer főztem, akkor is odakozmált.' },
      { t: 10.5, ig: 14.6, ki: 'pinceor', szoveg: 'A Fekete nevet akkor már figyelte a Hivatal. Gazsi azt mondta: te tartod az érmet, én a kalapot.' },
      { t: 14.9, ig: 19.6, ki: 'pinceor', szoveg: 'Ma reggel a Medve fiú itt járt. Megvenné az oklevelet a Gyári kirakatába. Négykor jön érte.' },
      // akció (2026-11-29): a fal már üres — a Gyári nem várt négyig (a kép a falra néz: az oklevél helye üres)
      { t: 20.4, ig: 24.6, ki: 'pinceor', anim: 'emote-no', szoveg: 'Négyet mondott. A Gyári nem vár négyig. Amíg itt ültünk, leakasztották.' },
      { t: 24.9, ig: 29.4, ki: 'pinceor', szoveg: 'Ott vannak a ládájuknál, ketten. Ne bántsd őket, fiam. Elég, ha nem látnak.' },
    ],
  },
  // Fizetve: a Hivatal két autója a hídon. Rádió, sziréna nélkül. A kép a tanyáról a Fő útra fordul.
  ATV_HIVATAL: {
    id: 't_hivatal', hossz: 16, takar: null,
    kamera: [
      { t: 0, pos: [-12.5, 1.65, 6.2], nez: [-15.4, 1.5, 4.4], fov: 40 },
      { t: 4.9, pos: [-12.2, 1.7, 6.6], nez: [-15.4, 1.5, 4.4], fov: 36 },
      { t: 5, vagas: true, pos: [2, 6.5, 22], nez: [150, 2, 16.5], fov: 38 },
      { t: 16, pos: [4, 7.5, 24], nez: [150, 2, 16.5], fov: 24 },
    ],
    sorok: [
      { t: 0.4, ig: 4.6, ki: 'kovacsne', szoveg: 'A demizsonokat ne hagyd a pajtában. Ernő a pajtával kezdi. Mindig.' },
      { t: 5.6, ig: 10.2, ki: 'erno', szoveg: '(rádión) Kettes kocsi a falu nyugati kijáratán. Egyes a tanyára. Papírral.' },
    ],
    esemeny: [{ t: 5.2, mit: 'kocsi' }],
    cim: [{ t: 10.6, ig: 15.6, szoveg: 'Házkutatás a tanyán · két és fél perc' }],
  },
  // Fizetve: közben a tanyán. A razzia két pénzügyőre a pajtába megy; a kép a kapu fölött áll.
  ATV_RAZZIA: {
    id: 't_razzia', hossz: 14, takar: null,
    kamera: [
      { t: 0, pos: [-3, 7, 24], nez: [6, 1.5, -2], fov: 46 },
      { t: 7.9, pos: [-1, 5.5, 20], nez: [6, 1.4, -4], fov: 40 },
      { t: 8, vagas: true, pos: [12.5, 1.7, -1.5], nez: [7, 1.3, -7], fov: 44 },
      { t: 14, pos: [12, 1.7, -2.2], nez: [6.6, 1.2, -7.4], fov: 40 },
    ],
    sorok: [
      { t: 1.2, ig: 5.8, ki: 'erno', szoveg: 'Hivatal. Házkutatás. A pajtával kezdjük.' },
      { t: 8.4, ig: 12.6, ki: 'erno', szoveg: 'A kredenc is. A polcpapír alatt is. Pontosan.' },
    ],
    esemeny: [{ t: 0.6, mit: 'razzia' }],
  },
};
