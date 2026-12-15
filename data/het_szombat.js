// Kisüsti — v9 MAX (TERV-MAX.md 1., M1d): „Egy hét”, a hatodik nap, a SZOMBAT („Vadászat”). A nap gépi formája: cetli,
// szereplők, hangolás, lépések, átvezetők, döntés, a vadászok beszólásai, a könyvelés és a zárókártya. A motor:
// js/tortenet/szombat.js (+ szombatKellek.js); a statikus helyszín: js/vilag/nap_szombat.js (ugyanezekből a helyekből).
//
// Hangnem (TERV-v9 2.): káromkodás, vér, halál van; a poén a hatalmon csattan (a vadásztársaság, a rendőrkapitány sógora,
// a polgármester könyvelése). Gyerek nincs az erdőben. Állat nem sebezhető: a kutyát kolbásszal lehet elcsalni, és jóllakva
// elalszik (a keddi disznó kolbásza, Kovácsné hozza).
//
// Koordináták: világkoordináta (x kelet, z dél; a domborzat a vilag/terep.js talaj()-a). A sorok formája a Kedd-é
// (data/het.js): átvezetőben { t, ig, ki, szoveg, anim }, máshol { ki, szoveg }; minden kimondott sornak egyedi `id`-je van
// (a szinkron-cső innen hangosít).

import { CETLI } from './het.js';

CETLI.szombat = {
  cim: 'SZOMBAT',
  pontok: [
    { id: 'vadaszat', szoveg: 'Menj el a vadászatra. Meghívtak.', utana: '(Ha Feri hív vadászni, nem a vaddisznó a vad.)' },
  ],
  alairas: '— G.',
};

/** Szereplők a Szombaton. tipus: a szereplők típusa (js/szereplok/tipusok.js); ha a 'vadasz' még nincs meg, a motor az
 *  'erdesz' típust veszi (vadászkalap, zöld ruha) a tint színeivel. */
export const SZEREPLOK_SZOMBAT = {
  // kinezet: a típus (V5_TIPUS.vadasz) felülírása szereplőnként — hogy a hat vadász ne egy klón legyen (haj, bajusz, alkat, kor)
  feri:  { nev: 'Rambó Feri', leiras: 'a vadásztársaság elnöke, a rendőrkapitány sógora', tipus: 'vadasz', nagy: 1.12, seed: 7101, tint: 0x3b4a2c },
  dezso: { nev: 'Kutyás Dezső', leiras: 'hajtó, a két vérebbel', tipus: 'vadasz', seed: 7102, tint: 0x4a4434,
    kinezet: { haj: 'hosszu_szakall', bajusz: '', alkat: 'atlag', szinek: { haj: 0x5a4a3a, bor: 0xc08a66 } } },
  pityu: { nev: 'Pityu', leiras: 'hajtó, reggel óta céloz (részeg)', tipus: 'vadasz', seed: 7103, tint: 0x55503a, lat: 0.7,
    kinezet: { alkat: 'pocakos', haj: 'oldalt', bajusz: 'konya', pir: 1.3, szinek: { haj: 0x2a2018, bor: 0xd99a7a } } },
  jani:  { nev: 'Süket Jani', leiras: 'hajtó, nagyothall', tipus: 'vadasz', seed: 7104, tint: 0x3e4636, hall: 0.35,
    kinezet: { kor: 'idos', haj: 'osz_szakall', bajusz: '', alkat: 'vekony', szinek: { haj: 0xd8d4cc, bor: 0xd0a080 } } },
  laci:  { nev: 'Laci tizedes', leiras: 'hajtó, nyugalmazott', tipus: 'vadasz', seed: 7105, tint: 0x46503a, lat: 1.15,
    kinezet: { haj: 'tuskes', bajusz: 'kefe', alkat: 'vekony', kor: 'idos', szinek: { haj: 0x8a8680, bor: 0xc89470 } } },
  gyuri: { nev: 'Gyuri', leiras: 'a kettes lesen', tipus: 'vadasz', seed: 7106, tint: 0x3c4232,
    kinezet: { kor: 'fiatal', haj: 'gondor', bajusz: '', alkat: 'atlag', szinek: { haj: 0x6a4428, bor: 0xe0b090 } } },
  doki:  { nev: 'Tóth doktor', leiras: 'állatorvos, az erdészlakban „őrzi a pálinkát”', tipus: 'vadasz', seed: 7107, tint: 0x5a5444, lat: 0.6,
    kinezet: { kor: 'idos', alkat: 'pocakos', szemuveg: true, bajusz: 'konya', pir: 1.2, szinek: { haj: 0xcfcac0, bor: 0xdca488 } } },
};

/** Hangolás (mp, m, m/s, perc). Minden tervezői szám itt; a motor nem tart saját konstanst. */
export const H6 = {
  ido: { szorzo: 0.05, kezd: 6.5, gyules: 7, este: 20 },   // óra; 1 valós mp ≈ 0,3 játékperc (a hajtás délelőtt marad)
  hely: {
    haza: [0.6, 13.9],
    // az erdészlak telke (adat.js UJ_HELYEK: sík r0 = 14, a fa nélküli rész rb = 22); x kelet, z dél
    udvar: [-718, -490],
    kapu: [-700, -488],          // a kapu a keleti oldalon, a dűlő (erdo_ny) felől
    haz: [-726, -498], hazRy: 0,  // a ház közepe; a tornác délre néz (az udvar felé)
    pince: [-708.5, -500.5], pinceRy: Math.PI / 2,   // a pincelejáró (gádor): a kőkeretes lejárat, az ajtó kelet felé
    kennel: [-731, -480],        // a kennel (drótháló, két kutyaház); a két bent maradt kutya
    asztal: [-713, -484],        // a vadászok asztala (pálinka, töltényes doboz), Tóth doktor itt ül
    tuz: [-719, -482],           // tűzrakóhely padokkal
    nyiva: [-704, -478], nyivaRy: 2.3,   // Feri terepjárója a kapu mellett
    tisztas: [-585, -712],
    // a három les: [x, z, ry] — az ry a lőrés iránya (a les eleje); 1: Feri, 2: Gyuri, 3: üres (Feri tartalék golyósa)
    les: [[-579, -738, -0.227], [-555, -722, -1.249], [-571, -690, -2.575]],   // a lőrés a tisztás közepe felé
    eteto: [-588, -712], sozo: [-583, -706],
    kilato: [-392, -478],
  },
  tav: { erkez: 26, ajto: 1.9, les: 2.0, asztal: 2.0, haza: 7, kolbasz: 1.8, hordo: 2.2, konyv: 1.6 },
  les: { magas: 4.2, w: 2.3 },
  // a vadászok érzékelése
  vadasz: {
    latTav: 34, lesLatTav: 62, feriLatTav: 80,      // m: ennyiről vesz észre (a lesről messzebbre lát)
    fov: 62, perifer: 108, periferSuly: 0.3,       // fok: a látókúp fele; a perifériás sáv a fele, gyengébben
    gyanuSeb: 1.7, felejt: 0.22, kozelAzonnal: 3.2,  // a gyanú töltése (1/mp, a láthatósággal szorozva), fogyása; ennyin belül szemből azonnal
    rejtKuszob: 0.12, rejtTav: 6,                   // ennél halványabb láthatóság (bokorban guggolva) ennyi m-en túl nem látszik
    gyanuKuszob: 0.32, keresKuszob: 0.62,           // ennyitől megáll és odanéz; ennyitől odamegy keresni
    keresMp: 13, keresPont: 3, elveszitMp: 2.0,     // a keresés ideje; ennyi pontot jár be; ennyi mp takarásban → elveszít
    riasztTav: 85,                                  // m: a kiáltás („Ott van!”) eddig hallatszik
    celzMp: 0.95, lovesKoz: 2.1, sebzes: 29, feriSebzes: 52, talalatKozel: 0.86, talalatMessze: 0.22, talalatTav: 55,
    hajtoSeb: 1.12, keresSeb: 1.7, futSeb: 3.4, hajtoAll: [2.2, 4.0], hajtoMegy: [9, 16],
    balesetMp: 1.1, kobokorGyanu: 0.72, dermedGyanu: 0.56,             // mp: ennyit céloz a zörgő bokorra, mielőtt belelő; a zörgő bokor gyanúja (keresni indul)
    hatarido: 330,                                  // mp: a hajtók eddigre érik el a tisztást (a vonal tempója ehhez igazodik)
  },
  lathatosag: { guggol: 0.42, bokor: 0.26, bokorGuggol: 0.11, fut: 1.55, horhosLe: 0.55 },
  // zaj (m: a hallótávolság)
  zaj: { fut: 17, setal: 6.5, guggol: 0, ag: 15, ko: 15, kutyaUgat: 75, puska: 420, lakat: 9 },
  guggol: { seb: 2.1, szem: 0.62 },                 // m/s: guggolva ennyivel mész; ennyivel lejjebb a szemed
  kutya: { nyomSeb: 3.15, nyomKor: 110, ugatTav: 7.5, kennelTav: 15, eszikMp: 7, csalTav: 24, nyomLepes: 1.0 },
  kolbasz: { db: 5, dobTav: 11 },
  ko: { tav: 24, hutes: 1.1 },
  leutes: { tav: 1.9, hatSzog: 100 },               // fok: a háta mögül (a nézésétől ennyi fokon túl) csendben leütöd
  lakat: { tartMp: 2.0 },
  hordo: { tartMp: 2.4 },
  puska: { tar: 5, fov: 6.5, sebz: 240, tav: 460, ujra: 1.25, imbolyog: 0.0035, lelegzet: 3.2 },
  feriHarc: { hp: 170, npcSebzes: 0.55, maxMp: 120 },
  szamol: 60,                                       // mp: Feri hatvanig számol
  veresHatar: 1,
};

/** A nap lépései (a HUD célsora). */
export const K_SZOMBAT = {
  id: 'szombat',
  lepesek: [
    { id: 'reggel', cel: 'Szombat. Hétkor gyülekező az erdészlaknál.', hely: 'udvar' },
    { id: 'erdeszlak', cel: 'Az erdészlak az északi erdőben.', hely: 'udvar' },
    { id: 'vadaszat', cel: 'Te vagy a vad. Ne a tisztásra fuss.', hely: null },
    { id: 'pince', cel: 'Az erdészlak pincéje.', hely: 'pince' },
    { id: 'feri', cel: 'Rambó Feri a pince előtt.', hely: null },
    { id: 'este', cel: 'Menj haza.', hely: 'haza' },
  ],
};

/** Reggel: a konyhaasztalon Kovácsné kolbásza (a keddi disznóból). */
export const REGGEL = {
  smsFeri: { id: 'sz_sms_feri', ki: 'Rambó Feri', szoveg: 'Ma hétkor hajtás az erdészlaknál. Puska nem kell, mi hozzuk. Te csak gyere. — Feri' },
  smsKovacs: { id: 'sz_sms_kovacs', ki: 'Kovács bácsi', szoveg: 'A hajtás mindig a tisztásra visz. A horhosba nem néznek le, lusták hozzá. És ha két vadász ugyanarra a bokorra lő, az egyik mindig a másik.' },
  kolbaszCetli: { bekes: 'A keddi disznóból. A kutyák is szeretik. — Kovácsné', veres: 'A keddi disznóból. Disznósajt nincs. — Kovácsné' },
  kolbaszFelirat: { id: 'sz_kolbasz', ki: null, szoveg: 'Öt szál kolbász. G: eldobsz egyet.' },
};

/** A gyülekező az erdészlak udvarán (rel: 'udvar' — x kelet, z dél az udvar közepéhez képest, y a talaj fölött). */
export const ATV_FERI = {
  id: 'h6_feri', hossz: 50, rel: 'udvar',
  kamera: [
    { t: 0, pos: [15, 4.2, 7], nez: [-4, 1.0, 2], fov: 52 },               // a kapu felől: a ház, a vadászok, a kennel
    { t: 7.4, pos: [11, 3.4, 5.5], nez: [-4, 1.1, 2], fov: 46 },
    { t: 7.5, vagas: true, pos: [3.6, 1.62, 6.7], nez: [1.9, 1.62, 8.6], fov: 36 },   // Feri közelije
    { t: 17.9, pos: [3.4, 1.62, 6.5], nez: [1.9, 1.62, 8.6], fov: 32 },
    { t: 18, vagas: true, pos: [2.0, 1.9, 10.4], nez: [-3.8, 1.2, 8.4], fov: 44 },    // a társaság a tűz körül
    { t: 25.9, pos: [2.2, 1.9, 10.0], nez: [-3.8, 1.2, 8.4], fov: 40 },
    { t: 26, vagas: true, pos: [5.9, 1.42, 7.6], nez: [5.1, 1.18, 5.2], fov: 36 },    // Tóth doktor az asztal túloldalán, előtérben a pálinka
    { t: 30.9, pos: [5.8, 1.40, 7.3], nez: [5.1, 1.18, 5.2], fov: 32 },
    { t: 31, vagas: true, pos: [3.6, 1.62, 6.7], nez: [1.9, 1.62, 8.6], fov: 34 },    // Feri: a szabály
    { t: 42.9, pos: [3.3, 1.62, 6.4], nez: [1.9, 1.62, 8.6], fov: 28 },
    { t: 43, vagas: true, pos: [0.4, 1.45, 8.3], nez: [-3.6, 1.15, 9.5], fov: 40 },    // Dezső a két vérebbel (mögöttük a kennel)
    { t: 46.9, pos: [0.1, 1.42, 8.4], nez: [-3.6, 1.12, 9.5], fov: 35 },
    { t: 47, vagas: true, pos: [3.0, 1.62, 6.2], nez: [1.9, 1.62, 8.6], fov: 30 },    // Feri: futás
    { t: 50, pos: [2.9, 1.62, 6.1], nez: [1.9, 1.62, 8.6], fov: 27 },
  ],
  sorok: [
    { id: 'h6_feri_01', t: 0.8, ig: 7.0, ki: 'cetli', szoveg: 'Az erdészlak, reggel hét. Hat vadász, négy kutya, egy terepjáró. És egy pálinkásüveg, ami már félig üres.' },
    { id: 'h6_feri_02', t: 7.9, ig: 12.2, ki: 'feri', anim: 'interact-right', szoveg: 'Na, megjött a pesti! Ma igazi vadászat lesz, nem az a számítógépes szar.' },
    { id: 'h6_feri_03', t: 12.4, ig: 17.8, ki: 'feri', szoveg: 'A sógorom rendőrkapitány. Lajos bácsi meg szólt, hogy túl sokat kérdezősködsz a faluban.' },
    { id: 'h6_feri_04', t: 18.4, ig: 22.4, ki: 'pityu', szoveg: 'Én reggel óta célzok. Csak még nem tudom, mire.' },
    { id: 'h6_feri_05', t: 22.6, ig: 25.8, ki: 'jani', szoveg: 'MI VAN? KI CÉLOZ?' },
    { id: 'h6_feri_06', t: 26.4, ig: 30.8, ki: 'doki', anim: 'holding-right', szoveg: 'Én itt maradok a pálinkával. Valakinek józannak kell maradnia.' },
    { id: 'h6_feri_07', t: 31.4, ig: 36.8, ki: 'feri', szoveg: 'A szabály egyszerű. Ma nem vaddisznóra megyünk. A vad te vagy.' },
    { id: 'h6_feri_08', t: 37.0, ig: 42.8, ki: 'feri', anim: 'interact-right', szoveg: 'Hatvanig számolok. A hajtók a tisztásra terelnek. Ott várlak a lesen.' },
    { id: 'h6_feri_09', t: 43.4, ig: 46.8, ki: 'dezso', szoveg: 'A kutyák már tudják a szagodat. Kedden disznót vágtál, ugye? Érzik.' },
    { id: 'h6_feri_10', t: 47.2, ig: 50.0, ki: 'feri', szoveg: 'Egy… kettő… Mit állsz itt, bazmeg? Futás, nyuszika!' },
  ],
  esemeny: [{ t: 0, mit: 'udvarAll' }, { t: 43.2, mit: 'kutyakUgat' }, { t: 50, mit: 'szamol' }],
};

/** Feri számol (a gyülekező után, a hajtás indulása előtt); t: a számolás mp-je. */
export const SZAMOL_SOROK = {
  lista: [
    { id: 'sz_szamol_01', t: 12, ki: 'feri', szoveg: 'Tizenkettő… tizenhárom… Dezső, fogd a kutyákat, még nem!' },
    { id: 'sz_szamol_02', t: 31, ki: 'feri', szoveg: 'Harminc! A nyuszi még mindig itt szaglászik? Futás!' },
    { id: 'sz_szamol_03', t: 52, ki: 'feri', szoveg: 'Ötvenkettő… Na jó, hatvan. Én a lesre megyek, ti hajtsatok.' },
  ],
  indul: { id: 'sz_szamol_indul', ki: 'feri', szoveg: 'Hajtók, előre! Kutyákat elengedni! Ma nyúlpörkölt lesz!' },
};

/** A vadászok beszólásai helyzetenként (a motor véletlenszerűen, ismétlés nélkül választ). ki: a vadász kulcsa vagy '*'. */
export const VADASZ_SOROK = {
  hajt: [
    { id: 'sz_v_hajt_01', ki: '*', szoveg: 'Hajrá, hajrá! Hoppá!' },
    { id: 'sz_v_hajt_02', ki: '*', szoveg: 'Gyere elő, pesti nyuszi!' },
    { id: 'sz_v_hajt_03', ki: 'dezso', szoveg: 'Keresd, Bodri! Keresd a pestit!' },
    { id: 'sz_v_hajt_04', ki: 'pityu', szoveg: 'Ki itta meg a pálinkámat? Ja, én.' },
    { id: 'sz_v_hajt_05', ki: 'laci', szoveg: 'Sorban, emberek! Mint a hadseregben! Pityu, te a másik irányba!' },
    { id: 'sz_v_hajt_06', ki: 'jani', szoveg: 'HAJRÁ! VAGY MIT KELL MONDANI?' },
    { id: 'sz_v_hajt_07', ki: '*', szoveg: 'Nagyapád is így bujkált a NAV elől. Harminc évig.' },
  ],
  gyanu: [
    { id: 'sz_v_gyanu_01', ki: '*', szoveg: 'Mi volt ez?' },
    { id: 'sz_v_gyanu_02', ki: '*', szoveg: 'Ott mozdult valami.' },
    { id: 'sz_v_gyanu_03', ki: 'jani', szoveg: 'NEM HALLOK SEMMIT! AZ JÓ VAGY ROSSZ?' },
    { id: 'sz_v_gyanu_04', ki: 'pityu', szoveg: 'Láttam egy nyuszit. Vagy kettőt. Vagy egyet kétszer.' },
    { id: 'sz_v_gyanu_05', ki: '*', szoveg: 'Hallod ezt? Valaki recsegett.' },
  ],
  keres: [
    { id: 'sz_v_keres_01', ki: '*', szoveg: 'Gyere elő, nem bántunk! Nagyon.' },
    { id: 'sz_v_keres_02', ki: '*', szoveg: 'Tudom, hogy itt vagy. Érzem a pesti parfümöt.' },
    { id: 'sz_v_keres_03', ki: 'laci', szoveg: 'Átfésüljük! Mint a tetűt a laktanyában!' },
    { id: 'sz_v_keres_04', ki: 'dezso', szoveg: 'Itt volt. A kutyák nem hazudnak, csak az emberek.' },
  ],
  elveszit: [
    { id: 'sz_v_elv_01', ki: '*', szoveg: 'Elment. Mint a fizetésem.' },
    { id: 'sz_v_elv_02', ki: '*', szoveg: 'Biztos csak egy őz volt.' },
    { id: 'sz_v_elv_03', ki: 'pityu', szoveg: 'Feri megöl, ha meglép. Mondjuk azt, hogy őz volt.' },
  ],
  riado: [
    { id: 'sz_v_riado_01', ki: '*', szoveg: 'Ott van! A pesti!' },
    { id: 'sz_v_riado_02', ki: '*', szoveg: 'Megvan a vad! Ide, ide!' },
    { id: 'sz_v_riado_03', ki: 'laci', szoveg: 'Célpont! Tűz!' },
    { id: 'sz_v_riado_04', ki: 'feri', szoveg: 'Gyere csak, nyuszika! Gyere a bácsihoz!' },
  ],
  baleset: [
    { id: 'sz_v_bal_01', ki: 'lovo', szoveg: 'Megvan a disznó! …Várj. A disznók nem káromkodnak.' },
    { id: 'sz_v_bal_02', ki: 'aldozat', szoveg: 'A seggem! Te barom, a seggembe lőttél!' },
    { id: 'sz_v_bal_03', ki: 'lovo', szoveg: 'Azt hittem, vaddisznó vagy! Mozogtál, mint egy vaddisznó!' },
  ],
  kiutve: [
    { id: 'sz_v_ko_01', ki: '*', szoveg: 'Au… a fejem…' },
    { id: 'sz_v_ko_02', ki: '*', szoveg: 'Ki volt az? Feri, valaki megütött…' },
  ],
  kutyaEszik: [
    { id: 'sz_v_kutya_01', ki: 'dezso', szoveg: 'Bodri! Hagyd azt a kolbászt! Bodri, te áruló!' },
    { id: 'sz_v_kutya_02', ki: 'dezso', szoveg: 'Ezt a kutyát húsz évig etettem. Egy szál kolbászért eladott.' },
  ],
  kennel: [
    { id: 'sz_v_kennel_01', ki: 'doki', szoveg: 'Mi bajotok, kutyák? Ki van ott?' },
    { id: 'sz_v_kennel_02', ki: 'doki', szoveg: 'Csak egy róka. Vagy a pesti. Az is róka.' },
  ],
  doki: [
    { id: 'sz_v_doki_01', ki: 'doki', szoveg: 'Hrrr… psssz… Egészségedre, Feri…' },
    { id: 'sz_v_doki_02', ki: 'doki', szoveg: 'Ki van ott? …Csak a szél. A szél nem fizet.' },
  ],
  feri: [
    { id: 'sz_v_feri_01', ki: 'feri', szoveg: 'Hajtók, gyorsabban! A vad nem fog magától ideugrani!' },
    { id: 'sz_v_feri_02', ki: 'feri', szoveg: 'Hol a vad? Hol a kurva vad?! Vissza, mindenki vissza!' },
    { id: 'sz_v_feri_03', ki: 'feri', szoveg: 'Ki lőtt? Ki lőtt a lesről?! Az az én tartalék puskám!' },
  ],
  lesTalalt: [
    { id: 'sz_v_les_01', ki: '*', szoveg: 'A lesen van! A hármas lesen!' },
    { id: 'sz_v_les_02', ki: 'feri', szoveg: 'Golyóssal a golyóst, nyuszika? Hát gyere!' },
  ],
};

/** A pince: a Gyári metanol-raktára és Bokor Lajos könyvelése. */
export const PINCE = {
  hordoFelirat: 'GYÁRI · PÁLINKA-JELLEGŰ SZESZESITAL · 200 L',
  hordoFelirat2: 'METANOL — NEM A LAGZIRA!!! (de)',
  konyvCim: 'BOKOR L. — FŐKÖNYV (nem a Hivatalnak)',
  konyvSorok: [
    ['Halmi E. (pü.)', 'havi 500 000', '„hallgat”'],
    ['Gazsi-ügy', '2 000 000', 'Halmi E. — „baleset, hordó”'],
    ['Rambó F.', 'vadászterület, 30 év: 0 Ft', '„szívesség — a sógor”'],
    ['Lacika (Gyári)', 'metanol 400 l', 'lagzi, szombat'],
    ['Ezerfa-program (EU)', '48 000 000', '„fák nincsenek”'],
    ['Plébánia', 'persely, havi', 'Bence atya mos'],
  ],
  feltores: { id: 'sz_lakat', ki: null, szoveg: 'Lakat. Nagyapa szerint a lakat csak a becsületes embert tartja vissza.' },
  hordoSor: { id: 'sz_hordo', ki: null, szoveg: 'Kilenc hordó. Ebből lett volna a lagzi. Ebből vakult meg fél szemére Lacika.' },
  kiontve: { id: 'sz_kiont', ki: null, szoveg: 'A csap nyitva, a metanol a lefolyóban. A patkányok ma este vakon mennek haza.' },
};

/** A könyvelés elolvasása (a pincében; a kamera a füzeten). */
export const ATV_KONYV = {
  id: 'h6_konyv', hossz: 26,
  sorok: [
    { id: 'h6_konyv_01', t: 0.6, ig: 6.2, ki: 'cetli', szoveg: 'Bokor Lajos könyvelése. Kézzel, kockás füzetben, mint egy nagymama receptje.' },
    { id: 'h6_konyv_02', t: 6.6, ig: 12.6, ki: 'cetli', szoveg: 'Halmi Ernő: havi félmillió. Gazsi-ügy: kétmillió. „Baleset, hordó.” Ernő keze, Lajos pénze.' },
    { id: 'h6_konyv_03', t: 13.0, ig: 18.4, ki: 'cetli', szoveg: 'Ez nem könyvelés. Ez egy beismerő vallomás, áfával.' },
    { id: 'h6_konyv_04', t: 18.8, ig: 25.6, ki: 'cetli', szoveg: 'Nagyapa egy cetlije a füzet hátuljában: „Ha megtalálod, ne a rendőrségre vidd. Az a sógoré.”' },
  ],
  esemeny: [{ t: 0, mit: 'konyvNyit' }, { t: 6.4, mit: 'lapoz' }, { t: 18.6, mit: 'cetli' }],
};

/** Feri a pince előtt (a motor a pincelejáróhoz rendezi; nincs, ha Feri már kiesett). */
export const ATV_FERI_PINCE = {
  id: 'h6_feri_pince', hossz: 15,
  sorok: [
    { id: 'h6_fp_01', t: 0.5, ig: 4.8, ki: 'feri', szoveg: 'Jó orrod van, nyuszi. Pont oda mentél, ahova nem kellett volna.' },
    { id: 'h6_fp_02', t: 5.0, ig: 9.6, ki: 'feri', anim: 'interact-right', szoveg: 'Add ide a füzetet, és talán csak a térdedet lövöm szét. A sógor majd megírja, hogy baleset.' },
    { id: 'h6_fp_03', t: 9.8, ig: 14.6, ki: 'feri', szoveg: 'Nagyapád is mindig ott szaglászott, ahol nem kellett. Látod, hova jutott.' },
  ],
  esemeny: [{ t: 0, mit: 'feriBe' }, { t: 15, mit: 'dontes' }],
};

export const D_FERI = {
  kerdes: 'Rambó Feri a pincelejáró tetején, a puskája a kezében. A füzet a te kezedben.',
  valaszok: [
    { id: 'alku', szoveg: 'Felolvasod neki a saját sorát.', cimke: 'bekes',
      sor: { id: 'sz_dferi_alku', ki: 'feri', szoveg: 'Mi az, hogy „szívesség”? Harminc éve ingyen?! A sógorom azt mondta, ő fizeti!' },
      utana: [
        { id: 'sz_dferi_alku_2', ki: 'feri', szoveg: 'Tudod mit? Én itt se voltam. A vadászat elmarad. Eső miatt.', mp: 4.2 },
        { id: 'sz_dferi_alku_3', ki: 'feri', szoveg: 'És ha Lajosnak egy szót szólsz rólam, a vadászat jövő szombaton megismétlődik.', mp: 4.4 },
      ] },
    { id: 'harc', szoveg: 'Ráugrasz, mielőtt felemelné a puskát.', cimke: 'veres',
      sor: { id: 'sz_dferi_harc', ki: 'feri', szoveg: 'Na végre! Egy vad, ami visszaharap!' } },
  ],
};
export const FERI_HARC_SOROK = [
  { id: 'sz_fh_01', ki: 'feri', szoveg: 'Harminc éve vadászok! Harminc éve!' },
  { id: 'sz_fh_02', ki: 'feri', szoveg: 'A sógorom ezt nem fogja szeretni!' },
  { id: 'sz_fh_03', ki: 'doki', szoveg: 'Ne a pálinkás asztalnál! Ne a pálinkás asztalnál!' },
  { id: 'sz_fh_04', ki: 'feri', szoveg: 'Gyere, nyuszika! Kitömetlek a trófeafalra!' },
];

/** Kudarcok (kártya + R). */
export const KUDARC = {
  lelottek: { ok: 'Feri kitömetett. A trófeafal közepén lógsz, az agancsok között.', alatta: 'R: újra a hajtás' },
  pince: { ok: 'Elkaptak az erdészlaknál. Dezső szerint a kutyák előre tudták.', alatta: 'R: újra az erdészlaknál' },
  feri: { ok: 'Feri a térdedre lőtt. Aztán a másikra is, a biztonság kedvéért.', alatta: 'R: újra Feri' },
};

/** A HUD szövegei (a vadászat alatt). */
export const HUD6 = {
  szamol: n => `Feri számol: ${n}`,
  guggol: 'GUGGOLSZ (C)',
  lathato: ['rejtve', 'félig látszol', 'LÁTNAK'],
  kolbasz: n => `Kolbász: ${n} (G)`,
  ko: 'Kő: X',
  puska: (n, ossz) => `Golyós: ${n}/${ossz}  ·  jobb egér: távcső  ·  Shift: lélegzet`,
  lesFel: 'E: felmászol a lesre',
  lesLe: 'E: lemászol a lesről',
  puskaFel: 'E: Feri tartalék golyósa (távcsöves)',
  leutes: 'E: leütöd hátulról',
  lakat: 'Tartsd nyomva az E-t: feszítsd le a lakatot.',
  pinceLe: 'E: lemész a pincébe',
  pinceFel: 'E: felmész a pincéből',
  konyv: 'E: a könyvelés',
  hordo: 'Tartsd nyomva az E-t: kiöntöd a metanolt.',
  cel: {
    erdeszlak: 'Az erdészlak. Hétkor gyülekező.',
    szamol: 'Feri számol. Tűnj el az udvarról.',
    vadaszat: 'A hajtók a tisztásra terelnek. Bújj el, és juss vissza az erdészlakba a hátuk mögött.',
    vissza: 'Az erdészlak pincéje. A hajtók a tisztáson vannak.',
    riado: 'Észrevettek! Szakítsd meg a rálátást.',
  },
};

/** A nap zárása. */
export const ZARAS_SZOMBAT = {
  cim: 'SZOMBAT — VÉGE',
  falu: {
    bekes: 'A falu szerint: „a pesti nyuszi kijátszotta a vadásztársaságot”. Feri azt mondja, a vadászat eső miatt maradt el. Nem esett.',
    vegyes: 'A falu szerint: „a pesti a hajtáson”. Két vadász a kórházban, sörét a fenekükben. Süket Jani még mindig nem hallott semmit.',
    veres: 'A falu szerint: „vadászbaleset az erdészlaknál”. A rendőrkapitány sógora nyomoz. A sógora után.',
  },
  sms: [
    { id: 'sz_zaras_erno', ki: 'Halmi Ernő', szoveg: 'Hallom, vadászni voltál. Holnap vasárnap. Elévülés. Tudod, mit jelent? Én igen.' },
    { id: 'sz_zaras_dzs', ki: 'Dzsenifer', szoveg: 'Megvan a füzet? Holnap hajnalban a Szélső tanyán. Hozd el. És gyere egyedül.' },
  ],
  smsKovacs: {
    kutya: { id: 'sz_zaras_kov_k', ki: 'Kovács bácsi', szoveg: 'Feri kutyái a kerítésemnél alszanak, kolbászszagúak. Mit csináltál velük, fiam?' },
    nincs: { id: 'sz_zaras_kov_n', ki: 'Kovács bácsi', szoveg: 'Hallottam a lövéseket az erdő felől. Élsz még? Írj vissza.' },
  },
  kovetkezo: 'VASÁRNAP — Elévülés',
};
