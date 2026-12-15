// Kisüsti — állatok: hol élnek (2026-11-29). Két forrás, mindkettő cellánként (CELLA m-es négyzet) építhető és bontható:
//  · FIX: a háziállatok kézzel tett helyei (a régi data/faluelet.js ALLATOK utódja, bővítve macskával, kecskével,
//    tehénnel, kakassal). Egy tétel abba a cellába tartozik, amelyikbe a kozep esik.
//  · VAD: cellánkénti, determinisztikus sorsolás a talaj szerint (őz az erdőszélen, nyúl a mezőn, gólya a réten és a
//    szántón) — a cella (i, j) hash-éből, így bármikor újraépítve ugyanaz jön vissza.
// A fajok viselkedési paraméterei (FAJ) is itt vannak: a próba és a hangolás egy helyen olvassa.
import { F } from '../adat.js';

export const CELLA = 64;

/**
 * hp: életerő (a fegyver sebzése: Zsuzsi szemenként 0,34, Sólyom lövésenként 0,12); vedett: nem pusztul el (háziállat,
 * gólya) — találatra felsír, sántítva elmenekül, és a falu megtudja; felTav / felKocsi: ennyire enged közel gyalog /
 * autóval; jar / fut: m/s; test / fej: találati gömb sugara (m) a mellkas- és a fejcsonton; tip: a viselkedés családja.
 */
export const FAJ = {
  kutya: { hp: 1.2, vedett: true, felTav: 0, felKocsi: 0, jar: 1.0, fut: 5.5, test: 0.17, fej: 0.09, tip: 'kutya' },
  macska: { hp: 0.5, vedett: true, felTav: 3.2, felKocsi: 12, jar: 0.55, fut: 4.2, test: 0.1, fej: 0.06, tip: 'macska' },
  tehen: { hp: 4, vedett: true, felTav: 2.4, felKocsi: 8, jar: 0.6, fut: 2.6, test: 0.42, fej: 0.17, tip: 'legelo' },
  kecske: { hp: 1.5, vedett: true, felTav: 2.0, felKocsi: 9, jar: 0.7, fut: 3.2, test: 0.2, fej: 0.09, tip: 'legelo' },
  oz: { hp: 1.0, felTav: 36, felKocsi: 62, jar: 0.75, fut: 7.5, test: 0.21, fej: 0.08, tip: 'vad' },
  nyul: { hp: 0.3, felTav: 11, felKocsi: 24, jar: 0.4, fut: 6.5, test: 0.1, fej: 0.05, tip: 'vad' },
  tyuk: { hp: 0.3, vedett: true, felTav: 2.6, felKocsi: 9, jar: 0.32, fut: 3.0, test: 0.12, fej: 0.05, tip: 'tyuk' },
  kakas: { hp: 0.35, vedett: true, felTav: 2.2, felKocsi: 9, jar: 0.32, fut: 3.0, test: 0.13, fej: 0.05, tip: 'tyuk' },
  golya: { hp: 0.8, vedett: true, felTav: 22, felKocsi: 45, jar: 0.4, fut: 1.4, repul: 9, test: 0.17, fej: 0.06, tip: 'golya' },
};

/**
 * A háziállatok. faj, v (színváltozat), db, kozep [x, z], sugar (az udvar, ezen belül jár), nev (felirathoz),
 * gazda: 'jatekos' (a tanya kutyája: kísér, melléd fekszik) | 'npc' (a legközelebbi falusi gyalogost követi, ha van),
 * kiser: [x, z, r] — ezen a körön belül kísér; fekvo: a pihenő hányadában fekszik; keres: ha a hely foglalt, ennyi m-en
 * belül keres szabad talajt (a legelőnek).
 */
export const FIX = [
  // a tanya: nagyapa kutyája (Bodri), tyúkok az ól felé és a pajta előtt, a kakas, a macska a ház tövében
  { faj: 'kutya', v: 0, kozep: [5, 7], sugar: 5, nev: 'Bodri', gazda: 'jatekos', kiser: [0, 0, 30], fekvo: 0.45, orzo: true },
  { faj: 'tyuk', db: 5, kozep: [-8, 6.5], sugar: 3.5 },
  { faj: 'kakas', kozep: [-7, 7.5], sugar: 3 },
  { faj: 'tyuk', db: 3, kozep: [3.2, -1.6], sugar: 2.6 },
  { faj: 'macska', v: 2, kozep: [-6, -3], sugar: 4, fekvo: 0.7 },
  // a szomszéd: fekete-cser kutya a léckerítés és a ház közt, két kecske a kert végében
  { faj: 'kutya', v: 1, kozep: [-29, 29.5], sugar: 2.5, nev: 'a szomszéd kutyája', gazda: 'npc' },
  { faj: 'kecske', v: 0, db: 2, kozep: [-40, 22], sugar: 6, keres: 25 },
  { faj: 'tyuk', db: 4, kozep: [14.5, 24.5], sugar: 2 },
  { faj: 'macska', v: 0, kozep: [16, 20], sugar: 5, fekvo: 0.6 },
  // a falu: a pad mellett heverő, a kocsma előtti kóbor, Felvég tyúkjai, a kisváros tere
  { faj: 'kutya', v: 2, kozep: [128.6, 22.6], sugar: 1.2, fekvo: 0.85 },
  { faj: 'kutya', v: 3, kozep: [228, 10], sugar: 4, nev: 'a kocsmai kóbor', gazda: 'npc' },
  { faj: 'macska', v: 1, kozep: [236, 4], sugar: 5, fekvo: 0.5 },
  { faj: 'tyuk', db: 4, kozep: [227.5, -36], sugar: 2.5 },
  { faj: 'kakas', kozep: [229, -35], sugar: 2.5 },
  { faj: 'kecske', v: 1, db: 3, kozep: [212, -48], sugar: 7, keres: 30 },
  { faj: 'kutya', v: 4, kozep: [522, 262], sugar: 6 },
  // legelő: magyar szürke gulya a major mögött, és pár tehén a falu alatti réten
  { faj: 'tehen', db: 4, kozep: [-215, 178], sugar: 16, keres: 60 },
  { faj: 'tehen', db: 2, kozep: [150, -70], sugar: 12, keres: 60 },
  // a nyugati tanyavilág (2026-11-29, nagyobb térkép; vilag/tanyavilag.js): a tanyák udvara a ház (x-5, z-4) és a kazal
  // (x+10, z+9) közt; tanyánként kutya, tyúkok, ahol kell kakas, macska, kecske; gulya a gémeskútnál
  { faj: 'kutya', v: 1, kozep: [-681, -180], sugar: 3, nev: 'a tanyabokor kutyája', orzo: true },
  { faj: 'tyuk', db: 5, kozep: [-688, -178], sugar: 3 },
  { faj: 'kakas', kozep: [-686, -176], sugar: 2.5 },
  { faj: 'macska', v: 2, kozep: [-617, -212], sugar: 4, fekvo: 0.7 },
  { faj: 'tyuk', db: 3, kozep: [-611, -210], sugar: 2.5 },
  { faj: 'kecske', v: 0, db: 2, kozep: [-698, -232], sugar: 6, keres: 25 },
  { faj: 'kutya', v: 3, kozep: [-922, -246], sugar: 4, nev: 'a nyugati tanya kutyája' },
  { faj: 'tyuk', db: 4, kozep: [-928, -242], sugar: 3 },
  { faj: 'tehen', db: 5, kozep: [-938, -168], sugar: 18, keres: 60 },
  { faj: 'kutya', v: 4, kozep: [-880, 310], sugar: 3, fekvo: 0.6 },
  { faj: 'tyuk', db: 3, kozep: [-887, 312], sugar: 2.5 },
  { faj: 'kecske', v: 1, db: 3, kozep: [-650, 334], sugar: 7, keres: 30 },
  { faj: 'tyuk', db: 4, kozep: [-667, 323], sugar: 3 },
  { faj: 'kakas', kozep: [-665, 325], sugar: 2.5 },
  // a csárda: macska a tornác előtt, kóbor kutya a kút mellett; az erdészlak vadászkutyája
  { faj: 'macska', v: 0, kozep: [-608, -1], sugar: 4, fekvo: 0.6 },
  { faj: 'kutya', v: 2, kozep: [-601, -5], sugar: 2, fekvo: 0.8 },
  { faj: 'kutya', v: 0, kozep: [-714, -490], sugar: 3, nev: 'az erdész kutyája', orzo: true },
];

/** A vad sorsolásához: ezeken a talajokon legel / ül. */
export const MEZO = new Set([F.RET, F.LUCERNA, F.TARLO, F.SZANTO, F.FU, F.KASZALT]);
export const ERDO = F.ERDO;
/** Ahol nincs vad (beépített, burkolt). */
export const LAKOTT = new Set([F.UDVAR, F.BURKOLAT, F.BETON, F.ASZFALT, F.KERT, F.GAZOS]);

export function cellaKulcs(i, j) { return i + ',' + j; }
export function cellaIdx(x, z) { return [Math.floor(x / CELLA), Math.floor(z / CELLA)]; }

/** Determinisztikus sorsoló a cellához (mulberry32). */
export function cellaRnd(i, j, so = 0) {
  let a = (i * 73856093) ^ (j * 19349663) ^ (so * 83492791) ^ 0x5bd1e995;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
