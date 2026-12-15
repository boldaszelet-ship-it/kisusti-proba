// Kisüsti v5 — a falu típusfigurái és a hatóságok (TERV-v5, G menet). Mindegyik egy szereplo()-leírás; a játék
// bármelyik vevőjét / járőrét ezekből vagy ezek mintájára kérheti: szereplo(V5_TIPUS.rendor).
// Hatóságok: KITALÁLT egyenruha (szín, szabás, sapka, kellék), embléma, felirat, valós jelzés nélkül — felismerhető,
// de nem azonos egyetlen valós testület egyenruhájával sem.
import { HAJSZIN as H } from './katalogus.js';

export const V5_TIPUS = {
  // ---------------------------------------------------------------- falusiak
  bacsi_macko: { nev: 'Bácsi mackóban', nem: 'f', kor: 'idos', alkat: 'pocakos', ruha: 'macko', haj: 'rovid', bajusz: 'bozontos', borosta: 0.5, kalap: 'svajci', pir: 1.0, seed: 11, arc: { orr: 0.45, orrHegy: 0.7, pofa: 0.5, szeles: 0.02 },
    szinek: { haj: H.osz, kalap: 0x2a2826, bor: 0xd9a688 } },
  neni_otthonka: { nev: 'Néni otthonkában', nem: 'n', kor: 'idos', alkat: 'testes', ruha: 'otthonka', haj: 'konty', kendo: true, seed: 12, arc: { pofa: 0.7, orr: 0.15, szeles: 0.03, allkapocs: 0.02 },
    szinek: { haj: H.osz, felso: 0x5d7aa0, ov: 0x5d7aa0, kendo: 0x7a2a34, koteny: 0xe9e1d0, bor: 0xe3b598 } },
  munkas: { nev: 'Munkás (flanel)', nem: 'f', kor: 'kozep', alkat: 'testes', ruha: 'flanel', haj: 'rovid', bajusz: 'kefe', borosta: 0.6, kalap: 'baseball', seed: 13, arc: { allkapocs: 0.2, orr: 0.2 }, test: { vall: 0.022 },
    szinek: { haj: H.barna, kalap: 0x3a4a34, kalap2: 0x2e3a28, bor: 0xc99572 } },
  kocsmaros: { nev: 'Kocsmáros', nem: 'f', kor: 'kozep', alkat: 'pocakos', ruha: 'triko', haj: 'oldalt', bajusz: 'konya', koteny: true, seed: 14, pir: 0.8, arc: { pofa: 0.9, szeles: 0.05, orrHegy: 0.4 },
    szinek: { haj: H.oszes, felso: 0xe6e0d2, also: 0x34322f, koteny: 0x5e4230, bor: 0xdcaa86 } },
  fiatal: { nev: 'Fiatal melegítőben', nem: 'f', kor: 'fiatal', alkat: 'vekony', ruha: 'melegito', haj: 'tuskes', szakall: 'kecske', seed: 15, arc: { szeles: -0.04, hossz: 0.006, orr: -0.05, all: 0.004 }, test: { vall: -0.012 },
    szinek: { haj: H.fekete, felso: 0x1f2a44, also: 0x1f2a44, bor: 0xb98462 } },
  polgarmester: { nev: 'Polgármester', nem: 'f', kor: 'kozep', alkat: 'pocakos', ruha: 'oltony', haj: 'oldalt', seed: 16, pir: 0.7, arc: { pofa: 1.0, szeles: 0.06, allkapocs: 0.12, all: -0.004 },
    szinek: { haj: H.oszes, felso: 0x3a3f4a, also: 0x3a3f4a, nyakkendo: 0x8a1e2a, bor: 0xe0b090 } },
  neni_macko: { nev: 'Asszony mackóban', nem: 'n', kor: 'kozep', alkat: 'testes', ruha: 'macko', haj: 'barna_rovid', seed: 17, arc: { pofa: 0.5, orr: 0.05, szeles: 0.02 },
    szinek: { haj: H.voros, felso: 0x7a4a62, also: 0x2a3550, bor: 0xdcaa86 } },
  // ---------------------------------------------------------------- hatóságok (kitalált egyenruhák)
  rendor: { nev: 'Közrendőr', nem: 'f', kor: 'kozep', alkat: 'testes', ruha: 'rendor', haj: 'rovid', bajusz: 'kefe', kalap: 'tanyer', arc: { allkapocs: 0.25, all: 0.006, szeles: 0.03 }, test: { vall: 0.02 }, jaras: 'setal_hivatalos', seed: 21,
    szinek: { haj: H.barna, kalap: 0x2a3446, kalap2: 0xc8dc3c, bor: 0xd8a682 }, hatosag: 'rendor' },
  penzugyor: { nev: 'Pénzügyőr', nem: 'f', kor: 'kozep', alkat: 'atlag', ruha: 'egyenruha', haj: 'rovid', kalap: 'tanyer', szemuveg: true, arc: { szeles: -0.05, hossz: 0.009, allkapocs: -0.05, orr: 0.3, pofa: 0 }, jaras: 'setal_hivatalos', seed: 22, kellek: 'irotabla',
    szinek: { haj: H.fekete, kalap: 0x34402f, kalap2: 0x1a1e18, bor: 0xe0b495 }, hatosag: 'penzugyor' },
  erdesz: { nev: 'Erdész', nem: 'f', kor: 'idos', alkat: 'atlag', ruha: 'erdesz', haj: 'rovid', bajusz: 'bozontos', szakall: 'teli', kalap: 'vadasz', seed: 23, arc: { orr: 0.35, szeles: -0.01 },
    szinek: { haj: H.oszes, kalap: 0x3a4430, kalap2: 0x2a241c, toll: 0x2a2f2a, bor: 0xc8946e }, hatosag: 'erdesz' },
  hataror: { nev: 'Határőr', nem: 'f', kor: 'fiatal', alkat: 'atlag', ruha: 'hataror', haj: 'rovid', kalap: 'barett', borosta: 0.3, arc: { allkapocs: 0.18, all: 0.008, szeles: -0.01 }, test: { vall: 0.018 }, jaras: 'setal_hivatalos', seed: 24,
    szinek: { haj: H.barna, kalap: 0x5a2a2e, kalap2: 0x241c18, bor: 0xc99a74 }, hatosag: 'hataror' },
  ellenor: { nev: 'Élelmiszer-ellenőr', nem: 'n', kor: 'kozep', alkat: 'atlag', ruha: 'ellenor', haj: 'konty', kalap: 'halo', szemuveg: true, arc: { szeles: -0.04, hossz: 0.007, orr: 0.1 }, seed: 25, kellek: 'irotabla',
    szinek: { haj: H.gesztenye, kalap: 0xf2f4f6, bor: 0xe3bfa2 }, hatosag: 'ellenor' },
  // ---------------------------------------------------------------- M3b (2026-12-13): a hét napjainak szereplői
  // Sziluett-szabály: mindegyik a formáról ismerhető fel (fekete alakként, mozgásban is), a szín csak megerősít —
  // pap: bokáig érő talár + gallér; vadász: kalap tollal + puska a háton; Rambó: kalap nélkül, fejpánt, hosszú haj,
  // 8 %-kal nagyobb, nagyon széles váll, töltényheveder; kamionsofőr: sörhas + baseballsapka + trikó; vőfély: bokrétás
  // kalap + függőleges szalagos bot; menyasszony: földig érő bő szoknya + fátyol; táncosnő: hosszú haj + rövid harang;
  // tűzoltó: széles karimájú sisak + combközépig bővülő kabát. Mérve: tools/szereplo_meres.py (1 − IoU elölről).
  // 2. kör: minden férfinak más arca és szőrzete (arc: arc.js arcParam, bajusz/szakall/borosta).
  pap: { nev: 'Pap (reverenda)', nem: 'f', kor: 'kozep', alkat: 'atlag', ruha: 'reverenda', haj: 'oldalt', szemuveg: true, seed: 31, pir: 0.6, magassag: 1.03, arc: { szeles: -0.05, hossz: 0.01, orr: 0.35, allkapocs: -0.04, pofa: 0 }, test: { vall: -0.008 },
    szinek: { haj: 0x4a3a2c, bor: 0xdcb094 } },
  tancosno: { nev: 'Táncosnő (Dzsenifer)', nem: 'n', kor: 'fiatal', alkat: 'vekony', ruha: 'fellepo', haj: 'hosszu', seed: 32, magassag: 1.07, ruz: 0xa01828, arc: { orr: -0.3, allkapocs: -0.1, szeles: -0.03, all: 0.003 },
    szinek: { haj: 0x2a1a14, bor: 0xd8a888, szemoldok: 0x1a1210 } },
  vadasz: { nev: 'Vadász', allo: 'puska_tart', nem: 'f', kor: 'kozep', alkat: 'testes', ruha: 'vadasz', haj: 'rovid', bajusz: 'bozontos', borosta: 0.4, kalap: 'vadasz', puskaHaton: true, seed: 33, pir: 0.9, magassag: 0.93, arc: { pofa: 0.6, orrHegy: 0.6, orr: 0.25 },
    szinek: { haj: H.barna, kalap: 0x3a4430, kalap2: 0x2a241c, toll: 0x2a2f2a, bor: 0xcf9a78 } },
  vadasz_rambo: { nev: 'Rambó Feri (vadászmester)', nem: 'f', kor: 'kozep', alkat: 'izmos', ruha: 'vadasz_terep', haj: 'hosszu_szakall', fejpant: true, tolteny: true, puskaHaton: true, seed: 34, magassag: 1.15, pir: 1.0, arc: { allkapocs: 0.28, all: 0.01, szeles: 0.03, orr: 0.1 }, test: { vall: 0.045 },
    szinek: { haj: H.fekete, kalap: 0x2e3624, kalap2: 0x1a1e14, toll: 0x2a2f2a, bor: 0xc98f6a } },
  kamionsofor: { nev: 'Kamionsofőr', allo: 'csipore', nem: 'f', kor: 'kozep', alkat: 'sorhas', ruha: 'sofor_triko', haj: 'rovid', bajusz: 'patko', borosta: 0.6, kalap: 'baseball', szemuveg: 'nap', seed: 35, pir: 1.0, magassag: 1.08, arc: { szeles: 0.06, pofa: 0.8, allkapocs: 0.15 }, test: { vall: 0.02 },
    szinek: { haj: H.barna, kalap: 0x8a2a24, kalap2: 0x5a1a16, bor: 0xd49c7a } },
  vofely: { nev: 'Vőfély', nem: 'f', kor: 'kozep', alkat: 'vekony', magassag: 1.07, ruha: 'vofely', haj: 'oldalt', bajusz: 'konya', kalap: 'bokretas', arc: { orr: 0.2, hossz: 0.004, szeles: -0.02 }, melleny: true, kellek: 'vofelybot', seed: 36, pir: 0.9,
    szinek: { haj: H.fekete, kalap: 0x141416, kalap2: 0xc8323a, bor: 0xdcaa86 } },
  menyasszony: { nev: 'Menyasszony', nem: 'n', kor: 'fiatal', alkat: 'vekony', ruha: 'menyasszony', haj: 'konty', kalap: 'koszoru', fatyol: true, seed: 37, ruz: 0xb03a48, arc: { orr: -0.25, szeles: -0.02, pofa: 0.15 },
    szinek: { haj: H.gesztenye, bor: 0xe8c0a4 } },
  vendeg_ferfi: { nev: 'Lagzi-vendég (férfi)', nem: 'f', kor: 'kozep', alkat: 'vekony', ruha: 'unneplo', haj: 'gondor', seed: 38, magassag: 1.0, arc: { szeles: -0.03, all: 0.004 }, test: { vall: -0.012 },
    szinek: { haj: H.barna, bor: 0xdcaa86 } },
  vendeg_no: { nev: 'Lagzi-vendég (nő)', nem: 'n', kor: 'kozep', alkat: 'testes', ruha: 'unneplo', haj: 'felhosszu', seed: 39, arc: { pofa: 0.4, orr: 0.05 },
    szinek: { haj: H.gesztenye, bor: 0xe0b495 } },
  tuzolto: { nev: 'Tűzoltó', allo: 'karba', nem: 'f', kor: 'kozep', alkat: 'testes', ruha: 'tuzolto', haj: 'rovid', bajusz: 'kefe', szakall: 'kor', kalap: 'sisak', seed: 40, magassag: 1.07, arc: { allkapocs: 0.1, szeles: 0.02 }, test: { vall: 0.025 },
    szinek: { haj: H.barna, kalap: 0x9a1e1e, kalap2: 0x2a2a2a, bor: 0xd8a682 } },
};
/** A hét új szereplői (M3b) — a napok írói ezeket kérik: szereplo(V5_TIPUS.pap) stb. */
export const HET_TIPUSOK = ['pap', 'tancosno', 'vadasz', 'vadasz_rambo', 'kamionsofor', 'vofely', 'menyasszony', 'vendeg_ferfi', 'vendeg_no', 'tuzolto'];

const VENDEG_F = [0x2a2e38, 0x3a3f4a, 0x2a2622, 0x4a4038, 0x30353f, 0x1e2228, 0x5a5444];
const VENDEG_NYAK = [0x7a2630, 0x2a4a7a, 0xc8a030, 0x3a6a3a, 0x8a3a6a, 0x1c1c1c, 0xa85a2a];
const VENDEG_N = [0x2f4a7a, 0x8a2a3a, 0x3a6a5a, 0x6a3a6a, 0xa87a3a, 0x2a2a30, 0x8a5a7a, 0x5a7aa8];
const HAJ_F = [H.barna, H.fekete, H.oszes, H.gesztenye, H.osz], HAJ_N = [H.gesztenye, H.szoke, H.barna, H.voros, H.fekete, H.oszes];
/** Névtelen lagzi-vendég (i: sorszám, nem: 'f' | 'n'): ünneplőben, determinisztikusan változó színnel, korral,
 *  hajjal és alkattal — a tömegben ne legyen két egyforma. */
export function vendeg(i, nem = i % 2 ? 'n' : 'f') {
  const B = nem === 'f' ? V5_TIPUS.vendeg_ferfi : V5_TIPUS.vendeg_no;
  // k: a sorszám keverve (a 7i+3 mod 7 mindig 3 volt — minden férfivendég ugyanazt az öltönyt kapta)
  let k = Math.imul(i + 1, 2654435761) >>> 0; k = ((k ^ (k >>> 15)) >>> 0) % 9973;
  const kor = ['kozep', 'fiatal', 'idos', 'kozep'][i % 4];
  // az arc és a testarány a seedből (arc.js): a típus saját arcát a névtelen vendég nem örökli
  if (nem === 'f') return { ...B, arc: undefined, test: undefined, magassag: undefined, seed: 700 + i * 13, kor, alkat: ['atlag', 'pocakos', 'vekony', 'testes'][k % 4], haj: ['oldalt', 'rovid', 'gondor', 'bajszos'][k % 4],
    bajusz: [undefined, 'kefe', 'ceruza', 'konya', undefined][k % 5], szakall: k % 7 === 3 ? 'kor' : undefined, borosta: k % 4 === 1 ? 0.4 : undefined, szemuveg: k % 5 === 0 || undefined,
    szinek: { ...B.szinek, haj: kor === 'idos' ? H.osz : HAJ_F[k % HAJ_F.length], felso: VENDEG_F[k % VENDEG_F.length], also: VENDEG_F[k % VENDEG_F.length], nyakkendo: VENDEG_NYAK[(k >> 1) % VENDEG_NYAK.length] } };
  return { ...B, arc: undefined, seed: 800 + i * 17, kor, alkat: ['testes', 'atlag', 'vekony', 'testes'][k % 4], haj: kor === 'idos' ? 'konty' : ['felhosszu', 'hosszu', 'konty', 'bubi', 'barna_rovid'][k % 5],
    szemuveg: k % 6 === 0 || undefined,
    szinek: { ...B.szinek, haj: kor === 'idos' ? H.osz : HAJ_N[k % HAJ_N.length], felso: VENDEG_N[k % VENDEG_N.length], ov: VENDEG_N[(k + 3) % VENDEG_N.length] } };
}
export const HATOSAGOK = ['rendor', 'penzugyor', 'erdesz', 'hataror', 'ellenor'];
export const FALUSIAK = ['bacsi_macko', 'neni_otthonka', 'munkas', 'kocsmaros', 'fiatal', 'polgarmester', 'neni_macko'];
