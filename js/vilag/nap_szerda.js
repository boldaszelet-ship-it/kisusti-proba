// Kisüsti — v9 MAX (TERV-MAX.md M1a, Szerda „Csárda”): a Szerda statikus helyszíne — az Útszéli csárda a Fő út nyugati
// kereszteződésénél. Bejárható ivó (pult, polcok, kártyaasztal, biliárd, zenegép, asztalok, trófeák), hátsó iroda a
// széffel; tornác, söröskert, kavicsos kamionparkoló négy kamionnal (három ponyvás szerelvény, Laci szóló vontatója), lámpák.
// A régi vázlat (tanyavilag.js csarda()) helyett: ugyanaz a hely, de a ház és a parkoló a dűlő (Tanyabokor felé) mellől
// arrébb került, hogy a dűlő szabad legyen az üldözéshez.
//
// A belső tér a belter-rendszer eszközeivel épül (haz5 nyitott héja, belterHej falütközők, Epito-bútorok, tompított
// anyagok), de a regiszterébe nem kerül (az a vilag/belter-é): a fényt a Szerda futás közben kölcsönzi (szerda.js).
// Az eszközzé váló tárgyak (székek, üvegek, dákók, feszítővas) és a széf ajtaja külön, mozgatható objektum (ctx.dinamikus):
// a nap motorja elveszi / visszarakja őket. Minden más statikus (a kötegelő vonja össze).
import * as THREE from 'three';
import { T as MEZO, RISE, alap, tabla, henger, doboz } from './epulet.js';
import { haz5 } from './haz5.js';
import { belterHej, belterPadlo } from './belter/regiszter.js';
import { Epito } from './geo.js';
import { M, felirat, belso } from './belter/anyag.js';
import { asztal, szek, loca, polc, uvegek, kupica, korso, fuggoLampa, kep, lap, hordo, beles, padloPlafon, db, hg } from './belter/butor.js';
import { talaj } from './terep.js';
import { pbr } from '../grafika/anyagok.js';
import { H3 } from '../../data/het_szerda.js';
import { kamion, szekObj, dakoObj, feszvasObj, kartyaAsztal } from '../tortenet/szerdaKellek.js';
import { rng } from './adat.js';

const C = H3.csarda;
/** A ház helyi rendszeréből (x jobbra a homlokzat felől, z kifelé a homlokzat felé) a világba (ry = 0: egyszerű eltolás). */
export const vilagbol = (lx, lz) => [C.x + lx, C.z + lz];

/** A parkoló kavicsfelülete: a talajt követő rács, Gravel023 PBR, kerek szélű folt (a széle a fűbe fogy). */
function kavics(ctx, x0, x1, z0, z1, anyag) {
  const nx = Math.ceil((x1 - x0) / 1.5), nz = Math.ceil((z1 - z0) / 1.5), pos = [], uv = [], col = [], idx = [];
  const R = rng(Math.round(x0 * 7 + z1));
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + (x1 - x0) * i / nx, z = z0 + (z1 - z0) * j / nz;
    pos.push(x, talaj(x, z) + 0.06, z); uv.push(x / 3.2, z / 3.2);
    // a szélén sötétebb és foltos (keréknyom, olajfolt), a közepén világosabb kopás
    const e = Math.min(i, nx - i, j, nz - j), sz = Math.min(1, e / 2), k = 0.72 + 0.22 * sz + (R() - 0.5) * 0.12;
    col.push(k, k * 0.98, k * 0.94);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  // 2026-12-14 (diagnózis: probe_szerda_kavics.py): a világkoordinátás háló az origón ült, így a tanya streaming-cellájába
  // (din:0:0) került, és a csárdánál rejtve volt — a parkoló füvesnek látszott. A háló a saját közepére kerül.
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; geo.translate(-cx, 0, -cz);
  const me = new THREE.Mesh(geo, anyag); me.position.set(cx, 0, cz); me.receiveShadow = true; me.name = 'csarda:kavics';
  // nem a kötegelőbe (a csúcsszínes, saját rácsú háló ott elveszett — kép, 2026-12-13): mozgatható cellába, mint a belső
  me.updateMatrixWorld(true); ctx.dinamikus(me);
  return me;
}
/** Kandeláber: oszlop, kar, lámpafej (éjjel világít: ctx.lampa). */
function lampaOszlop(ctx, x, z, ry) {
  const g = new THREE.Group(), y = talaj(x, z); g.position.set(x, y, z); g.rotation.y = ry;
  henger(g, 0, 3.2, 0, 0.07, 6.4, 0x3a3c3e, 10, 0.09);
  doboz(g, 0, 6.3, 0.7, 0.06, 0.06, 1.4, 0x3a3c3e);
  doboz(g, 0, 6.22, 1.35, 0.34, 0.12, 0.5, 0x2a2c2e);
  doboz(g, 0, 6.15, 1.35, 0.28, 0.02, 0.4, 0xf4e8c8);
  ctx.statikus(g, 'kozep'); ctx.utk.kor(x, z, 0.14);
  const c = Math.cos(ry), s = Math.sin(ry);
  ctx.lampa(x + s * 1.35, y + 6.1, z + c * 1.35, 14, 'utca');
}
/** Kocsmaasztal két lócával és napernyővel (söröskert). */
function sorkertAsztal(ctx, x, z, szin) {
  const g = new THREE.Group(), y = talaj(x, z); g.position.set(x, y, z);
  const FA = 0x7a5838, FA2 = 0x5a4028;
  doboz(g, 0, 0.74, 0, 1.9, 0.06, 0.75, FA);
  for (const s of [-1, 1]) { const l = doboz(g, s * 0.7, 0.37, 0, 0.06, 0.74, 0.6, FA2); l.rotation.z = s * 0.12; }
  for (const s of [-1, 1]) { doboz(g, 0, 0.44, s * 0.72, 1.9, 0.05, 0.3, FA); for (const t of [-0.7, 0.7]) doboz(g, t, 0.21, s * 0.72, 0.06, 0.42, 0.26, FA2); }
  henger(g, 0, 1.25, 0, 0.025, 2.5, 0xd8d4cc, 8);
  const ernyo = henger(g, 0, 2.45, 0, 1.45, 0.42, szin, 8, 0.05); ernyo.rotation.y = Math.PI / 8;
  henger(g, 0, 2.2, 0, 1.46, 0.12, 0xe8e4dc, 8, 1.46).rotation.y = Math.PI / 8;
  ctx.statikus(g, 'kozep'); ctx.utk.box(x - 1.0, x + 1.0, z - 0.9, z + 0.9, 0.8);
}
/** A szabad (eszköznek is használható) tárgy a világban: mozgatható, külön objektum. */
function szabadTargy(ctx, obj, x, z, y, ry, tomb) {
  obj.position.set(x, y, z); obj.rotation.y = ry; obj.updateMatrixWorld(true);
  ctx.dinamikus(obj); tomb.push(obj); return obj;
}

export function epit(ctx) {
  const R = rng(2911 + 1);
  // ---------------------------------------------------------------- a ház (bejárható héj)
  const nx = C.nx, nz = C.nz, ry = 0, W = nx * MEZO, D = nz * MEZO, P = 2.2;
  const { y: Y, lo } = alap(C.x, C.z, W + 0.4, D + P + 0.4, ry);
  const win = 'wall-window-shutters';
  const def = {
    s: [...Array(nx)].map((_, i) => i === Math.floor((nx - 1) / 2) ? 'wall-door' : win),
    n: [...Array(nx)].map((_, i) => i % 2 ? win : 'wall'),
    w: [...Array(nz)].map(() => win), e: [...Array(nz)].map((_, j) => j % 2 ? 'wall' : win),
  };
  const B = { id: 'csarda', nev: 'Útszéli csárda', x: C.x, z: C.z, oldalak: [], hej: null };
  const H = haz5(ctx, { x: C.x, z: C.z, ry, nx, nz, emelet: 1, T: MEZO, Y, lo, def, stilus: { fal: 'meszel', teto: 'barna', fa: 'barna' }, teto: 'nyereg',
    tornac: P, oromfa: true, ablakFeny: 1, lab: 'szurke', rise: RISE, belter: B, falH: 3.0 });
  ctx.statikus(H.g, 'epulet');
  const h = B.hej;
  // ---------------------------------------------------------------- a belső tér (Epito, a ház helyi rendszerében)
  const E = new Epito(), Pl = h.H - 0.02, IW = h.W / 2 - h.t, ID = h.D / 2 - h.t;
  padloPlafon(E, h, { padlo: M.padloSotet, mennyezet: M.vakolatSarga, gerenda: M.faSotet, gerendaKoz: 1.3, plafon: Pl, mestergerenda: true });
  beles(E, h, B, { fal: M.vakolatSarga, labazat: M.lambéria, labMag: 1.0, csik: M.faSotet, plafon: Pl });
  const eszkoz = { szekek: [], uvegek: [], dakok: [], feszvas: null };
  const kulso = new THREE.Group(); kulso.name = 'csarda:belso';
  // --- söntéspult a hátsó fal előtt (x −6,2…−0,6), mögötte polcok, tükör, árlap
  const px0 = -6.2, px1 = -0.6, pz = -3.0, pm = 1.08, pw = px1 - px0, pc = (px0 + px1) / 2;
  E.doboz(M.lambéria, pc, pm / 2, pz, pw, pm, 0.56);
  E.doboz(M.faSotet, pc, pm + 0.03, pz + 0.03, pw + 0.14, 0.06, 0.72);
  E.doboz(M.rez, pc, 0.12, pz + 0.33, pw, 0.03, 0.03);
  for (let x = px0 + 0.4; x < px1; x += 0.75) E.doboz(M.faSotet, x, pm / 2, pz + 0.285, 0.05, pm - 0.1, 0.02);
  // csapolófejek, poharak, kassza, pálinkás üvegek a pulton
  for (const cx of [-2.0, -1.6]) { hg(E, M.krom, cx, pz, 0, 0, pm + 0.26, 0, 0.035, 0.05, 0.42, 12); hg(E, M.fekete, cx, pz + 0.12, 0, 0, pm + 0.48, 0, 0.018, 0.014, 0.14, 8); }
  E.doboz(M.krom, -1.8, pm + 0.065, pz + 0.12, 0.7, 0.01, 0.18);
  for (let i = 0; i < 6; i++) kupica(E, -4.9 + i * 0.09, pm + 0.06, pz + 0.2, i < 3);
  korso(E, -2.6, pm + 0.06, pz + 0.16); korso(E, -5.6, pm + 0.06, pz + 0.18);
  E.doboz(M.fekete, -0.95, pm + 0.16, pz - 0.05, 0.36, 0.2, 0.3); E.doboz(M.krom, -0.95, pm + 0.28, pz - 0.12, 0.3, 0.04, 0.12);
  const hz = -ID + 0.15;
  for (const y of [1.3, 1.68, 2.06]) { polc(E, -3.4, y, hz, 0, 4.6, 0.26, M.faSotet); uvegek(E, -3.4, y + 0.015, hz, 0, 4.4, 22, R); }
  kep(E, -3.4, 0.98 + 0.02, -ID + 0.03, 0, 4.4, 0.2, M.krom, M.faSotet, 0.03);
  kep(E, -3.4, 2.58, -ID + 0.03, 0, 2.4, 0.42, felirat([['PÁLINKA 1 cl … 140 Ft', 1], ['SÖR 0,5 … 690 Ft · FRÖCCS … 320 Ft', 0.62]], 768, 140, { hatter: '#1e2a22', szin: '#e6d49a', font: 'Courier New, monospace' }), M.faSotet, 0.03);
  // trófea a pult fölött (szarvasagancs fa pajzson), a sarokban tévé a falikaron
  { const x = 0.6, y = 2.42, z = -ID + 0.06; hg(E, M.faSotet, x, z, 0, 0, y, 0, 0.18, 0.2, 0.05, 16, Math.PI / 2);
    for (const s of [-1, 1]) { E.henger(M.faVilagos, x + s * 0.12, y + 0.22, z + 0.12, 0.02, 0.028, 0.5, 6, 0, -0.5, s * 0.55); E.henger(M.faVilagos, x + s * 0.3, y + 0.4, z + 0.18, 0.014, 0.02, 0.32, 6, 0, -0.2, s * 0.2); E.henger(M.faVilagos, x + s * 0.22, y + 0.5, z + 0.2, 0.012, 0.016, 0.22, 6, 0, -0.6, s * 0.9); } }
  { const x = -IW + 0.35, z = -ID + 0.5, y = 2.35; E.doboz(M.fekete, x + 0.05, y, z, 0.12, 0.42, 0.68, Math.PI / 2 - 0.6); E.doboz(M.vas, x - 0.1, y, z - 0.08, 0.3, 0.05, 0.05, Math.PI / 4);
    const tv = felirat([['MECCS', 0.8], ['Kisüstfalva 0 : 3 Felsőtag', 0.42]], 256, 150, { hatter: '#1a3a2a', szin: '#e8f0e0', fenylo: true }); db(E, tv, x + 0.12, z + 0.05, Math.PI / 2 - 0.6, 0, y, 0.065, 0.6, 0.36, 0.005); }
  // hordók a pult végénél, sörösládák
  hordo(E, -6.85, 0, -3.95, 0.32, 0.85); hordo(E, -6.85, 0, -3.2, 0.28, 0.75);
  for (let i = 0; i < 3; i++) { E.doboz(M.muanyagPiros, 0.15, 0.15 + i * 0.3, -4.35, 0.4, 0.29, 0.3); E.doboz(M.uvegBarna, 0.15, 0.34 + i * 0.3, -4.35, 0.32, 0.06, 0.22); }
  // bárszékek a pult előtt
  for (const x of [-5.4, -4.3, -3.2]) { hg(E, M.krom, x, -2.25, 0, 0, 0.38, 0, 0.025, 0.025, 0.76, 8); hg(E, M.textilPiros, x, -2.25, 0, 0, 0.78, 0, 0.19, 0.19, 0.07, 16); hg(E, M.krom, x, -2.25, 0, 0, 0.32, 0, 0.17, 0.17, 0.015, 16); hg(E, M.krom, x, -2.25, 0, 0, 0.012, 0, 0.2, 0.22, 0.025, 16); }
  // --- a hátsó iroda (x 3,6…, z …−0,8): válaszfal ajtónyílással, íróasztal, irattartó szekrény, széf, naptár, ablak a keleti falon
  const ox0 = 3.6, oz1 = -0.8;
  { const vf = M.vakolatSarga, t = 0.12;
    E.doboz(vf, ox0, Pl / 2, (-ID + -2.35) / 2, t, Pl, -2.35 + ID);            // a nyílás mögötti szakasz
    E.doboz(vf, ox0, Pl / 2, (-1.3 + oz1) / 2, t, Pl, oz1 + 1.3);               // a nyílás előtti szakasz
    E.doboz(vf, ox0, (2.1 + Pl) / 2, -1.825, t, Pl - 2.1, 1.05);               // szemöldök
    E.doboz(vf, (ox0 + IW) / 2, Pl / 2, oz1, IW - ox0 + t, Pl, t);              // az iroda első fala
    for (const s of [-1, 1]) E.doboz(M.faSotet, ox0, 1.05, -1.825 + s * 0.55, 0.16, 2.1, 0.06);
    E.doboz(M.faSotet, ox0, 2.12, -1.825, 0.16, 0.06, 1.16);
    lap(E, ox0 - 0.07, 1.6, -1.1, -Math.PI / 2, 0.3, 0.2, felirat([['IRODA', 1], ['Idegeneknek tilos', 0.45]], 256, 170, { hatter: '#f4f0e4', szin: '#7a1a14' })); }
  // íróasztal, szék, papírhalom, lámpa
  asztal(E, 5.6, -2.0, Math.PI / 2, 1.3, 0.7, 0.76, M.faSotet, M.faSotet);
  szek(E, 6.4, -2.0, -Math.PI / 2, M.faSotet, M.textilBarna);
  for (let i = 0; i < 5; i++) E.doboz(M.papir, 5.5 + (i % 2) * 0.03, 0.78 + i * 0.006, -2.1 + i * 0.01, 0.21, 0.005, 0.29, i * 0.05);
  E.doboz(M.fekete, 5.75, 0.83, -1.7, 0.36, 0.1, 0.26); E.doboz(M.muanyagFeher, 5.75, 0.88, -1.7, 0.2, 0.01, 0.16);   // pénztárgép-szalag, számológép
  // irattartó szekrény, falinaptár, bekeretezett fénykép (Bokor Kft. alapítása), ventilátor
  E.doboz(M.femSzurke, 4.05, 0.7, -4.4, 0.75, 1.4, 0.5); for (let i = 0; i < 3; i++) { E.doboz(M.krom, 4.05, 0.3 + i * 0.45, -4.14, 0.2, 0.03, 0.02); E.doboz(M.fekete, 4.05, 0.45 + i * 0.45, -4.145, 0.7, 0.01, 0.01); }
  lap(E, 4.9, 1.65, -ID + 0.01, 0, 0.34, 0.48, felirat([['DECEMBER', 0.5], ['10', 1.6], ['szerda', 0.45]], 200, 280, { hatter: '#f4f0e4', szin: '#a02a20' }));
  kep(E, 5.8, 1.85, -ID + 0.02, 0, 0.6, 0.42, felirat([['BOKOR KFT.', 0.7], ['alapítva 2011', 0.42], ['„Jó a pénznek a falu”', 0.36]], 360, 250, { hatter: '#d8c8a0', szin: '#3a2a1a', keret: '#6a4a2a' }));
  // a széf (páncélszekrény): test statikus, az ajtaja mozgatható (a nap motorja nyitja)
  const sx = 6.82, sz = -4.36, sw = 0.72, sh = 0.95, sd = 0.6;
  E.doboz(M.olajZold, sx, sh / 2 + 0.06, sz, sw, sh, sd); E.doboz(M.fekete, sx, 0.03, sz, sw + 0.02, 0.06, sd + 0.02);
  E.doboz(M.fekete, sx, sh / 2 + 0.06, sz + sd / 2 - 0.02, sw - 0.1, sh - 0.1, 0.02);   // a nyílás sötét belseje
  E.doboz(M.papirSarga, sx - 0.12, 0.3, sz + 0.05, 0.22, 0.12, 0.3);   // belül: a dossziék (nyitáskor látszanak)
  E.doboz(M.textilBarna, sx + 0.14, 0.62, sz + 0.05, 0.24, 0.1, 0.3);
  // --- kártyaasztal (kerek), a lapok és az aprópénz; a székei szabad tárgyak (eszközök)
  const [kx, kz] = H3.bent.kartya;
  hg(E, M.faSotet, kx, kz, 0, 0, 0.76, 0, 0.62, 0.62, 0.05, 28); hg(E, M.textilZold, kx, kz, 0, 0, 0.787, 0, 0.56, 0.56, 0.006, 28);
  hg(E, M.faSotet, kx, kz, 0, 0, 0.38, 0, 0.06, 0.06, 0.72, 10); hg(E, M.faSotet, kx, kz, 0, 0, 0.03, 0, 0.36, 0.4, 0.06, 18);
  { const k = kartyaAsztal(R); k.position.set(kx, 0.792, kz); kulso.add(k); }
  // --- biliárdasztal (zöld posztó, golyók), fölötte a hosszú lámpa; dákótartó a nyugati falon
  const bx = -4.6, bz = 2.0;
  E.doboz(M.faSotet, bx, 0.62, bz, 2.4, 0.22, 1.36); E.doboz(M.textilZold, bx, 0.735, bz, 2.16, 0.012, 1.12);
  for (const s of [-1, 1]) { E.doboz(M.faSotet, bx, 0.78, bz + s * 0.62, 2.4, 0.08, 0.12); E.doboz(M.faSotet, bx + s * 1.14, 0.78, bz, 0.12, 0.08, 1.36); }
  for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) E.doboz(M.faSotet, bx + lx * 1.0, 0.27, bz + lz * 0.5, 0.16, 0.54, 0.16);
  for (const [lx, lz] of [[-1.08, -0.56], [0, -0.58], [1.08, -0.56], [-1.08, 0.56], [0, 0.58], [1.08, 0.56]]) hg(E, M.fekete, bx + lx, bz + lz, 0, 0, 0.745, 0, 0.05, 0.05, 0.01, 12);
  { const gs = [M.muanyagPiros, M.muanyagFeher, M.paprika, M.cserepZold, M.fekete, M.papirSarga, M.festettKek];
    gs.forEach((m, i) => E.add(new THREE.SphereGeometry(0.028, 12, 8), m, bx - 0.6 + (i % 4) * 0.22 + (i > 3 ? 0.11 : 0), 0.77, bz - 0.15 + (i > 3 ? 0.2 : 0) + R() * 0.1)); }
  E.doboz(M.faSotet, bx, Pl - 0.5, bz, 1.6, 0.08, 0.3); E.doboz(M.festettZold, bx, Pl - 0.6, bz, 1.5, 0.12, 0.34);
  for (const s of [-1, 1]) E.henger(M.fekete, bx + s * 0.6, Pl - 0.25, bz, 0.005, 0.005, 0.5, 4);
  E.doboz(M.faSotet, -IW + 0.04, 1.1, 3.4, 0.06, 0.08, 0.9); E.doboz(M.faSotet, -IW + 0.04, 0.2, 3.4, 0.08, 0.06, 0.9);
  // --- asztalok: az alvó törzsvendégé a sarokban, a zenegép melletti; a székeik részben szabad tárgyak
  const tablak = [[-6.0, -0.9, 0], [5.6, 3.3, 0.1], [-1.0, 1.4, 0.05]];
  for (const [x, z, r] of tablak) { asztal(E, x, z, r, 1.15, 0.78, 0.76, M.fa, M.faSotet, M.abrosz); hg(E, M.kerámia, x + 0.3, z - 0.15, 0, 0, 0.78, 0, 0.06, 0.05, 0.02, 12); }
  szek(E, -6.0, -0.2, Math.PI); szek(E, -6.75, -0.9, Math.PI / 2 + 0.1);
  kupica(E, -6.1, 0.785, -1.0); korso(E, -5.8, 0.785, -0.8); kupica(E, 5.5, 0.785, 3.2, false); korso(E, 5.9, 0.785, 3.45); kupica(E, -1.2, 0.785, 1.3);
  // --- zenegép (villogó előlap) a homlokzati fal előtt, jobbra az ajtótól
  { const x = 2.55, z = ID - 0.35; E.doboz(M.faSotet, x, 0.6, z, 0.9, 1.2, 0.6); E.henger(M.faSotet, x, 1.2, z, 0.45, 0.45, 0.6, 20, 0, Math.PI / 2);
    E.doboz(M.krom, x, 1.0, z - 0.305, 0.7, 0.02, 0.02); E.doboz(M.izzo, x, 0.75, z - 0.31, 0.62, 0.3, 0.01); E.doboz(M.neon, x, 1.3, z - 0.3, 0.6, 0.22, 0.01);
    lap(E, x, 0.4, z - 0.305, Math.PI, 0.5, 0.12, felirat([['17 — Szép a csárda', 0.8]], 256, 64, { hatter: '#f0e0b0', szin: '#5a1a10' })); }
  // --- falak díszei: tányérok, harcsa a falon, plakátok (a péntek lagzi!), paprikafüzér, a csárda oklevele
  for (let i = 0; i < 5; i++) { const x = -6.6 + i * 0.5, z = ID - 0.02; hg(E, M.kerámia, x, z, 0, 0, 2.55, 0, 0.17, 0.17, 0.012, 20, Math.PI / 2); hg(E, i % 2 ? M.bor : M.festettKek, x, z - 0.008, 0, 0, 2.55, 0, 0.1, 0.1, 0.004, 16, Math.PI / 2); }
  { const x = -IW + 0.06, z = 0.3, y = 2.1; E.doboz(M.faSotet, x, y, z, 0.03, 0.4, 1.3); E.add(new THREE.SphereGeometry(0.16, 12, 8), M.olajBarna, x + 0.12, y, z, 0, 0, 0); E.henger(M.olajBarna, x + 0.12, y, z - 0.35, 0.14, 0.05, 0.6, 10, 0, Math.PI / 2); E.henger(M.olajBarna, x + 0.12, y, z + 0.4, 0.12, 0.08, 0.3, 10, 0, Math.PI / 2); }
  lap(E, 6.9, 1.6, ID - 0.01, Math.PI, 0.5, 0.7, felirat([['LAGZI', 1.1], ['péntek este', 0.5], ['Dzsenifer & Rambó Feri', 0.38], ['élőzene · tombola', 0.36]], 300, 420, { hatter: '#f6e8b8', szin: '#8a1a14' }));
  lap(E, -IW + 0.01, 1.7, -2.4, Math.PI / 2, 0.55, 0.36, felirat([['KAMIONOSOKNAK', 0.55], ['10% kedvezmény', 0.7], ['(csak csütörtökön, ha süt a nap)', 0.3]], 360, 240, { hatter: '#f4f0e4', szin: '#1e3a5a' }));
  kep(E, -0.4, 2.2, ID - 0.03, Math.PI, 0.8, 0.5, felirat([['ÚTSZÉLI CSÁRDA', 0.6], ['alapítva 1978', 0.4]], 400, 250, { hatter: '#d8c8a0', szin: '#3a2a1a', keret: '#6a4a2a' }));
  for (let i = 0; i < 7; i++) E.add(new THREE.ConeGeometry(0.03, 0.14, 8), M.paprika, -0.75, Pl - 0.2 - i * 0.1, -ID + 0.2, 0, 0, Math.PI);
  // --- lámpák (a fényt a Szerda kölcsönzi a belső terek közös lámpáiból)
  const lampak = [];
  for (const [x, z, m] of [[-3.4, -2.2, 0.75], [kx, kz, 0.7], [-1.0, 1.4, 0.75], [-6.0, -0.9, 0.7], [5.6, 3.3, 0.75], [5.4, -2.6, 0.6]]) lampak.push(fuggoLampa(E, x, z, Pl, m));
  lampak.push([bx, Pl - 0.7, bz]);
  // --- összeállítás: a ház helyi rendszerében, a világba
  kulso.traverse(o => { if (o.isMesh) belso(o.material); });
  const g = E.epit('csarda-belso'); g.add(kulso);
  const G = new THREE.Group(); G.name = 'csarda:belso'; G.position.set(h.X, h.Y, h.Z); G.rotation.y = h.ry; G.add(g);
  G.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
  ctx.dinamikus(G); G.updateMatrixWorld(true);
  // bútor-ütközők (a ház helyi rendszeréből; ry = 0)
  const U = (lx, lz, w, d, hh = 99) => { const [x, z] = vilagbol(lx, lz); ctx.utk.obb(x, z, w, d, 0, hh); };
  U(pc, pz, pw + 0.14, 0.72); U(-6.85, -3.6, 0.7, 1.4); U(0.15, -4.35, 0.45, 0.35);
  U(ox0, (-ID - 2.35) / 2, 0.14, ID - 2.35); U(ox0, (-1.3 + oz1) / 2, 0.14, 0.5); U((ox0 + IW) / 2, oz1, IW - ox0, 0.14);
  U(5.6, -2.0, 0.7, 1.3, 0.8); U(4.05, -4.4, 0.75, 0.5); U(sx, sz, sw + 0.04, sd + 0.04, 1.0);
  U(kx, kz, 1.2, 1.2, 0.8); U(bx, bz, 2.4, 1.36, 0.9); U(2.55, ID - 0.35, 0.9, 0.6);
  for (const [x, z] of tablak) U(x, z, 1.15, 0.8, 0.8);
  // --- a szabad tárgyak: a kártyaasztal négy széke, két szék a középső asztalnál, üvegek, két dákó, a feszítővas
  const wy = (lx, lz) => h.Y;
  for (const [dx, dz, r] of [[0.78, -0.12, -Math.PI / 2 - 0.1], [-0.78, 0.1, Math.PI / 2], [0.1, 0.8, Math.PI + 0.15], [-0.15, -0.78, 0.05], [-1.0 + 0.0 - kx, 0.62 + 1.4 - kz, Math.PI], [-1.6 - kx, 1.4 - kz, Math.PI / 2 + 0.3]]) {
    const [x, z] = vilagbol(kx + dx, kz + dz); szabadTargy(ctx, szekObj(), x, z, wy(), r, eszkoz.szekek);
  }
  const uvegM = [M.uvegZold, M.uvegBarna, M.uvegTiszta];
  for (const [lx, lz, i] of [[kx + 0.25, kz + 0.2, 0], [-1.2, 1.55, 1], [-0.7, 1.3, 2], [5.4, 3.45, 0], [-4.1, -2.9, 1], [-2.3, -2.95, 0], [-6.2, -1.0, 2]]) {
    const [x, z] = vilagbol(lx, lz), o = new THREE.Group(); o.name = 'kellek:uveg';
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.04, 0.2, 12), uvegM[i]); t.position.y = 0.1; o.add(t);
    const n = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.03, 0.1, 10), uvegM[i]); n.position.y = 0.25; o.add(n);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.02, 8), M.muanyagPiros); c.position.y = 0.31; o.add(c);
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.0395, 0.0395, 0.07, 12, 1, true), M.papirSarga); l.position.y = 0.09; o.add(l);
    const y = Math.abs(lz + 2.95) < 0.2 ? pm + 0.06 : 0.785;
    szabadTargy(ctx, o, x, z, h.Y + y, R() * 6, eszkoz.uvegek);
  }
  const tomp = o => { o.traverse(m => { if (m.isMesh) belso(m.material); }); return o; };
  for (const dz of [-0.2, 0.2]) { const [x, z] = vilagbol(-IW + 0.08, 3.4 + dz), d = tomp(dakoObj()); d.rotation.z = 0.06; szabadTargy(ctx, d, x, z, h.Y + 0.22, 0, eszkoz.dakok); d.rotation.set(0, 0, -0.05); d.updateMatrixWorld(true); }
  { const [fx, fz] = vilagbol(...H3.bent.feszvas), f = tomp(feszvasObj()); szabadTargy(ctx, f, fx, fz, h.Y + 0.95, Math.PI / 2, []); f.rotation.set(0, 0, 0.12); f.updateMatrixWorld(true); eszkoz.feszvas = f; }
  // a széf ajtaja (zsanér a bal élén): a nap motorja nyitja (userData.nyit(0–1))
  let szefAjto = null;
  { const [x, z] = vilagbol(sx - sw / 2, sz + sd / 2); const piv = new THREE.Group(); piv.name = 'csarda:szefajto'; piv.position.set(x, h.Y + 0.06, z);
    const lapM = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, 0.07), M.olajZold); lapM.position.set(sw / 2, sh / 2, 0.035); lapM.castShadow = true; piv.add(lapM);
    const tar = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 20), M.krom); tar.rotation.x = Math.PI / 2; tar.position.set(sw / 2 + 0.08, sh / 2 + 0.12, 0.085); piv.add(tar);
    const fog = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.03, 0.03), M.krom); fog.position.set(sw / 2 + 0.08, sh / 2 - 0.12, 0.09); piv.add(fog);
    const tbl = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.08), felirat([['TREZOR · 1979', 0.8]], 200, 54, { hatter: '#c8a050', szin: '#2a2010' })); tbl.position.set(sw / 2, sh - 0.12, 0.072); piv.add(tbl);
    piv.userData.nyit = u => { piv.rotation.y = -u * 1.9; };
    piv.userData.tarcsa = tar;
    ctx.dinamikus(piv); szefAjto = piv; }
  // ---------------------------------------------------------------- kívül: tornác előtti söröskert, tábla, konténer, ládák
  tabla(ctx, 'ÚTSZÉLI CSÁRDA', C.x - 1.3, h.Y + 3.35, C.z + h.D / 2 + P + 0.05, 0, 5.2, 0.9, { hatter: '#f2e6c8', szin: '#6a2a1a', keret: '#6a2a1a' });
  for (const [lx, szin] of [[2.6, 0xb8322a], [5.8, 0x2a5a3a]]) { const [x, z] = vilagbol(lx, h.D / 2 + P + 1.9); sorkertAsztal(ctx, x, z, szin); }
  // út menti tábla két lábon (a kereszteződés felől olvasható)
  { const [x, z] = vilagbol(13.5, 26.2), g2 = new THREE.Group(); g2.position.set(x, talaj(x, z), z); g2.rotation.y = -0.35;
    for (const dx of [-1.3, 1.3]) henger(g2, dx, 1.5, 0, 0.07, 3.0, 0x4a3a2a, 8);
    ctx.statikus(g2, 'kozep');
    tabla(ctx, 'MELEG ÉTEL · KAMIONPARKOLÓ', x, talaj(x, z) + 2.55, z, -0.35, 3.4, 0.55, { hatter: '#2a4a2a', szin: '#f0e8c8', keret: '#1a2a1a' });
    tabla(ctx, 'Útszéli csárda — 100 m', x, talaj(x, z) + 1.95, z + 0.01, -0.35, 2.6, 0.4, { hatter: '#f2e6c8', szin: '#3a2a1a' }); ctx.utk.kor(x, z, 0.4); }
  { const [x, z] = vilagbol(-9.4, -3.4), g3 = new THREE.Group(); g3.position.set(x, talaj(x, z), z);
    doboz(g3, 0, 0.62, 0, 1.6, 1.15, 1.1, 0x3a5a3a); doboz(g3, 0, 1.24, 0, 1.66, 0.08, 1.16, 0x2a3a2a);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) doboz(g3, 1.6 + j * 0.45, 0.15 + i * 0.3, -0.2, 0.4, 0.29, 0.3, i % 2 ? 0x8a2a20 : 0x2a4a7a);
    ctx.statikus(g3, 'kozep'); ctx.utk.box(x - 0.85, x + 2.6, z - 0.6, z + 0.6); }
  // ---------------------------------------------------------------- a kamionparkoló: kamionok (előbb az ütközőik!), kavics, lámpák
  const kamionok = [
    { lx: -17.6, lz: 13.0, pot: true, fulke: 0x8e1d18, ponyva: { alap: '#e8e6df', csik: '#2a5a8a', szoveg: 'DÉLIBÁB SPED', kis: 'Nemzetközi fuvarozás · 1994 óta', szin: '#1e3a5a' } },
    { lx: -17.0, lz: 18.4, pot: true, fulke: 0xe8e4da, ponyva: { alap: '#2a4a6a', csik: '#e8c040', szoveg: 'HÁROMHATÁR', kis: 'Logisztika · hűtött áru', szin: '#f0ece0' } },
    { lx: -18.2, lz: 23.7, pot: true, fulke: 0x2a4a2e, ponyva: { alap: '#cfcac0', csik: null, szoveg: 'KÁRPÁT-TRANS', kis: 'Belföld · Export · Import', szin: '#5a2a1a' } },
    { lx: -16.5, lz: 1.6, pot: false, fulke: 0x2a3e6a, nev: 'LACI' },
  ];
  const kam = [];
  for (const k of kamionok) {
    const K = kamion({ potkocsi: k.pot, fulke: k.fulke, ponyva: k.ponyva, nev: k.nev });
    const [x, z] = vilagbol(k.lx, k.lz), ryK = Math.PI / 2;
    // 2026-12-14 (probe_lebeges: 4 kamion 0,55–0,95 m-t lebegett): a talajt a két szélső tengelynél és a két oldalon
    // mintázzuk, a kamion bólint és dől a lejtővel, a közepe a négy pont átlagán ül — minden kerék leér
    { const hl = K.hossz / 2 - 1.2, s = Math.sin(ryK), c = Math.cos(ryK), P = (lx, lz) => talaj(x + lz * s + lx * c, z + lz * c - lx * s);
      const yF = (P(-1, hl) + P(1, hl)) / 2, yR = (P(-1, -hl) + P(1, -hl)) / 2, yL = (P(1, hl) + P(1, -hl)) / 2, yJ = (P(-1, hl) + P(-1, -hl)) / 2;
      K.g.position.set(x, (yF + yR) / 2 + 0.02, z);
      K.g.rotation.set(-Math.atan2(yF - yR, 2 * hl), ryK, Math.atan2(yL - yJ, 2), 'YXZ'); }
    K.g.name = 'csarda:kamion';
    ctx.statikus(K.g, 'kozep');
    for (const [ulx, ulz, w, d] of K.utk) { const c = Math.cos(ryK), s = Math.sin(ryK); ctx.utk.obb(x + ulx * c + ulz * s, z - ulx * s + ulz * c, w, d, ryK); }
    kam.push({ x, z, ry: ryK, hossz: K.hossz });
  }
  const kav = pbr('Gravel023', { meret: 2.4, szin: 0xb8b0a2, vc: true, nev: 'csarda-kavics' });   // 2026-12-14: saját példány (vc a konstruktorban, nem utólag) kav.polygonOffset = true; kav.polygonOffsetFactor = -2;
  { const [x0, z0] = vilagbol(-30, 9.8), [x1, z1] = vilagbol(18, 27.2); kavics(ctx, x0, x1, z0, z1, kav); }
  { const [x0, z0] = vilagbol(-30, -6.2), [x1, z1] = vilagbol(-8.3, 9.8); kavics(ctx, x0, x1, z0, z1, kav); }
  for (const [lx, lz, r] of [[-6.8, 11.0, 0], [9.6, 21.5, -Math.PI / 2], [-29.0, 17.0, Math.PI / 2]]) { const [x, z] = vilagbol(lx, lz); lampaOszlop(ctx, x, z, r); }
  // „padló-ütköző” a parkolón (h = −1): a fű nem nő át a kavicson, a gyalogos és a jármű átmegy rajta. A kamionok ütközői
  // előbb kerültek a rácsba: ahol fednek, az inside() azokat adja (a jármű nem megy át a kamionon).
  { const [x, z] = vilagbol(-6, 18.5); ctx.utk.obb(x, z, 48, 17.4, 0, -1); }
  { const [x, z] = vilagbol(-19.15, 1.8); ctx.utk.obb(x, z, 21.7, 16, 0, -1); }
  // 2026-12-14 (képpel): a tájszórás bokra a ház belsejébe nőtt (az iroda sarkában a széfet páfrány takarta) — a ház és a
  // tornác alapterülete padló-ütköző, a növényzet (később épül) kikerüli; a bútor- és falütközők előbb vannak a rácsban
  ctx.utk.obb(C.x, C.z + P / 2, W + 1.6, D + P + 1.6, 0, -1);
  // horgonyok a nap motorjának és a próbának
  ctx.horgony('csarda:ajto', ...vilagbol(...H3.bent.ajto), null, { tipus: 'hely' });
  ctx.horgony('csarda:parkolo', H3.hely.parkolo[0], H3.hely.parkolo[1], null, { tipus: 'hely' });
  // a dűlőkereszt a kereszteződésben (a régi vázlatból: kőtalapzat, kovácsoltvas kereszt)
  { const k = new THREE.Group(), kx2 = -588, kz2 = 4; k.position.set(kx2, talaj(kx2, kz2), kz2);
    doboz(k, 0, 0.5, 0, 1.0, 1.0, 1.0, 0xbdb6a6); doboz(k, 0, 1.08, 0, 1.15, 0.16, 1.15, 0xa8a092);
    doboz(k, 0, 2.5, 0, 0.12, 2.7, 0.12, 0x3a3a3a); doboz(k, 0, 3.2, 0, 1.2, 0.1, 0.1, 0x3a3a3a);
    ctx.statikus(k, 'kozep'); ctx.utk.box(kx2 - 0.6, kx2 + 0.6, kz2 - 0.6, kz2 + 0.6); }
  return {
    B, h, Y: h.Y, lampak: lampak.map(([x, y, z]) => { const [wx, wz] = vilagbol(x, z); return [wx, h.Y + y, wz]; }), eszkoz, szefAjto, kamionok: kam, belso: G,
    padlo: (x, z) => belterPadlo(B, x, z), vilagbol,
  };
}
