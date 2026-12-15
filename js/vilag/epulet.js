// Kisüsti — épületgyár: moduláris ház (Kenney Fantasy Town falelemek, palettacsere), változatok
// (méret, falanyag, falszín, tetőszín és -forma, kémény, tornác, lábazat, emelet), kerítés, utcabútor, tábla.
import * as THREE from 'three';
import { prop } from './betolto.js';
import { recolor, palFantasy, palTeto, palCity, mat, FAL, TETO, FA, rgb } from './paletta.js';
import { talaj } from './terep.js';
import { haz5 } from './haz5.js';
import { tanyaAnyagok } from './tanyahaz.js';
import { Epito } from './geo.js';
import { pbr } from '../grafika/anyagok.js';
import { rng } from './adat.js';
import { belterKeres, belterHej } from './belter/regiszter.js';

export const T = 2.6;          // a moduláris falelemek rácsmérete (a Kenney-egység 2,6-szorosa)
export const RISE = 2.4;       // nyeregtető magassága
const FK = n => 'fantasy-town-kit/' + n;
const LAB = { szurke: 0x8c877d, sotet: 0x5d5853, tegla: 0x8b4c37, ko: 0x9a9488, sarga: 0xb79a66 };

const oromGeo = new Map();
function orom(D, rise) {
  const k = D.toFixed(2) + '|' + rise;
  if (!oromGeo.has(k)) {
    const sh = new THREE.Shape([new THREE.Vector2(-D / 2, 0), new THREE.Vector2(D / 2, 0), new THREE.Vector2(0, rise)]);
    oromGeo.set(k, new THREE.ExtrudeGeometry(sh, { depth: 0.18, bevelEnabled: false }));
  }
  return oromGeo.get(k);
}
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
/** Doboz egy csoportba (egységkockából skálázva: a kötegelő így egy geometriát lát). */
export function doboz(parent, x, y, z, w, h, d, m, ry = 0) {
  const me = new THREE.Mesh(boxGeo, typeof m === 'number' ? mat(m) : m);
  me.position.set(x, y, z); me.scale.set(w, h, d); me.rotation.y = ry; me.castShadow = true; me.receiveShadow = true;
  parent.add(me); return me;
}
const cylGeo = new Map();
export function henger(parent, x, y, z, r, h, m, seg = 12, r2 = null) {
  const k = seg + '|' + (r2 == null ? 1 : (r2 / r).toFixed(3));
  if (!cylGeo.has(k)) cylGeo.set(k, new THREE.CylinderGeometry(r2 == null ? 1 : r2 / r, 1, 1, seg));
  const me = new THREE.Mesh(cylGeo.get(k), typeof m === 'number' ? mat(m) : m);
  me.position.set(x, y, z); me.scale.set(r, h, r); me.castShadow = true; me.receiveShadow = true;
  parent.add(me); return me;
}

/** Talajra ültetés: a lábnyom sarkaiban mért legmagasabb pont (a lejtős oldalon a lábazat látszik). */
export function alap(x, z, W, D, ry) {
  const c = Math.cos(ry), s = Math.sin(ry);
  let hi = -1e9, lo = 1e9;
  for (const [lx, lz] of [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2], [0, 0]]) {
    const y = talaj(x + lx * c + lz * s, z - lx * s + lz * c); hi = Math.max(hi, y); lo = Math.min(lo, y);
  }
  return { y: hi + 0.04, lo };
}
/** Helyi pont → világ (a ház középpontja és elforgatása szerint). */
export function vilagba(x, z, ry, lx, lz) { const c = Math.cos(ry), s = Math.sin(ry); return [x + lx * c + lz * s, z - lx * s + lz * c]; }

/**
 * Moduláris ház. Helyi koordinátákban épül (közép = 0,0; a gerinc a helyi x mentén; a homlokzat, „s” = +z),
 * majd elforgatva a helyére kerül.
 * o: {x, z, ry, nx, nz, emelet, falak:{n,s,w,e}, falak2 (emeleti), stilus:{fal,teto,fa}, teto:'nyereg'|'sator'|'lapos'|'nincs',
 *     kemeny, tornac (mélység m), fa (deszkafal), oromfa (fa oromzat), lab (lábazat színe), ablak (elemnév), ablakFeny (0..1), layer, utk}
 * Visszaad: {g, ajto: [x,z] (a bejárat előtt 1 m-rel), y, W, D, teto: tetőgerinc magassága}
 */
export function haz(ctx, o) {
  // v5b: saját PBR-geometria (haz5.js) a Kenney-falelemek helyén; a paraméterek és a visszatérési érték változatlan
  const nx = o.nx ?? 3, nz = o.nz ?? 2, em = o.emelet ?? 1, ry = o.ry ?? 0;
  const W = nx * T, D = nz * T, P = o.tornac || 0;
  const st = { fal: 'meszel', teto: 'cserep', fa: null, ...(o.stilus || {}) };
  const { y: yb, lo } = alap(o.x, o.z, W + 0.4, D + P + 0.4, ry);
  const wood = !!o.fa;
  const win = o.ablak || (wood ? 'wall-wood-window-shutters' : 'wall-window-shutters');
  const def = {
    s: [...Array(nx)].map((_, i) => i === Math.floor((nx - 1) / 2) ? 'wall-door' : win),
    n: [...Array(nx)].map((_, i) => i % 2 ? win : 'wall'),
    w: [...Array(nz)].map(() => win), e: [...Array(nz)].map((_, j) => j % 2 ? 'wall' : win),
  };
  const lab = 'lab' in o ? o.lab : 'szurke';
  const B = belterKeres(o.x, o.z);   // vilag/belter: bejárható belső tér
  const H = haz5(ctx, { ...o, belter: B, T, nx, nz, emelet: em, ry, Y: yb, lo, def, stilus: st, teto: o.teto || 'nyereg', lab, rise: o.rise || (o.teto === 'sator' ? 2.6 : RISE) });
  const g = H.g;
  if (!lab && yb - lo > 0.06) { const tg = new THREE.Group(); tg.name = 'labazat'; tg.position.set(o.x, yb, o.z); tg.rotation.y = ry; doboz(tg, 0, -(yb - lo + 0.1) / 2, 0, W + 0.1, yb - lo + 0.1, D + 0.1, 0x4a3826); ctx.statikus(tg, o.layer || 'epulet'); }
  ctx.statikus(g, o.layer || 'epulet');
  if (B) belterHej(ctx, B);
  else if (o.utk !== false) { const [ux, uz] = vilagba(o.x, o.z, ry, 0, 0); ctx.utk.obb(ux, uz, W + 0.1, D + 0.1, ry); }
  const ajtoHely = H.ajto || vilagba(o.x, o.z, ry, 0, D / 2 + P + 1);
  return { g, ajto: ajtoHely, y: yb, W, D, teto: yb + H.gerinc, pal: palFantasy(st.fal, st.teto, st.fa) };
}

/** City Kit-ház (külvárosi vagy belvárosi modell) palettacserével, a talajra ültetve, ütközővel. */
export function cityHaz(ctx, key, x, z, ry, s, stilus = {}, layer = 'epulet') {
  // v5b: a City Kit-modell csak a méretet adja (befoglaló doboz); a ház saját PBR-geometria (haz5.js)
  const m = prop(key, 0, 0, 0, s, 0);
  const sz = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3());
  const bolt = /commercial/.test(key);
  const nx = Math.max(2, Math.round(sz.x / T)), nz = Math.max(2, Math.round(sz.z / T)), em = THREE.MathUtils.clamp(Math.round(sz.y / (bolt ? 3.3 : 4.2)), 1, 3);
  const W = nx * T, D = nz * T;
  const { y, lo } = alap(x, z, W + 0.4, D + 0.4, ry);
  const gl = 'wall-window-glass';
  const def = {
    s: [...Array(nx)].map((_, i) => i === Math.floor((nx - 1) / 2) ? (bolt ? 'wall-doorway-square' : 'wall-door') : bolt && i % 2 ? 'wall-doorway-square' : bolt ? gl : 'wall-window-shutters'),
    n: [...Array(nx)].map((_, i) => i % 2 ? 'wall-window-shutters' : 'wall'),
    w: [...Array(nz)].map((_, j) => j % 2 ? 'wall' : 'wall-window-shutters'), e: [...Array(nz)].map((_, j) => j % 2 ? 'wall-window-shutters' : 'wall'),
  };
  const st = { fal: stilus.fal || 'okker', teto: stilus.teto || 'cserep', fa: bolt ? 'barna' : 'zold' };
  const H = haz5(ctx, { x, z, ry, T, nx, nz, emelet: em, Y: y, lo, def, falak2: { s: [...Array(nx)].map(() => bolt ? gl : 'wall-window-shutters') }, stilus: st,
    teto: bolt && nx >= 4 ? 'lapos' : 'nyereg', lab: 'szurke', rise: Math.min(3.2, D * 0.42), kemeny: !bolt });
  ctx.statikus(H.g, layer);
  ctx.utk.obb(x, z, W, D, ry);
  return { g: H.g, W, D, H: em * T + (bolt ? 0.8 : Math.min(3.2, D * 0.42)), y };
}

/** Kerítés pontsoron. tipus: 'deszka' (Fantasy Town), 'lec' (léckerítés), 'fal' (vakolt lábazatos, lécbetétes),
 *  'drot' (betonoszlop + drótháló), 'torott' (romos). kapu: [[szakasz-index, t0, t1]] — rés a kerítésben. */
export function kerites(ctx, pts, tipus = 'lec', o = {}) {
  const g = new THREE.Group();
  const gaps = o.kapu || [];
  for (let k = 0; k < pts.length - 1; k++) {
    const [x0, z0] = pts[k], [x1, z1] = pts[k + 1];
    const L = Math.hypot(x1 - x0, z1 - z0);
    const parts = [[0, 1]];
    for (const [gi, a, b] of gaps) if (gi === k) { const p = parts.pop(); parts.push([p[0], a], [b, p[1]]); }
    for (const [a, b] of parts) {
      const len = (b - a) * L; if (len < 0.3) continue;
      const sx = x0 + (x1 - x0) * a, sz = z0 + (z1 - z0) * a, ex = x0 + (x1 - x0) * b, ez = z0 + (z1 - z0) * b;
      const step = tipus === 'deszka' ? 2.6 : tipus === 'fal' ? 2.4 : 2.2, n = Math.max(1, Math.round(len / step));
      const ang = Math.atan2(ex - sx, ez - sz);
      for (let i = 0; i < n; i++) {
        const t0 = i / n, t1 = (i + 1) / n, mx = sx + (ex - sx) * (t0 + t1) / 2, mz = sz + (ez - sz) * (t0 + t1) / 2, l = len / n;
        // 2026-12-15 (M7a): lejtőn a szakasz alsó vége nem lóghat a levegőben. A vakolt lábazat és a drótoszlop a
        // szakasz legmélyebb talajpontjáig (le) ér, a léc- és deszkakerítés oda ül (a felső vége a fűbe fut). Minden
        // szakasz külön statikus tárgy, hogy a lebegés-próba a saját lábnyomát mérje, ne a 20–34 m-es kerítéssor dobozát.
        const hx = (ex - sx) / n / 2, hz = (ez - sz) / n / 2;
        const ym = talaj(mx, mz), le = ym - Math.min(ym, talaj(mx - hx, mz - hz), talaj(mx + hx, mz + hz)) + 0.06;
        const y = tipus === 'fal' || tipus === 'drot' ? ym : ym - le + 0.06;
        const s = new THREE.Group(); s.name = 'kerites-' + tipus; s.position.set(mx, y, mz); s.rotation.y = ang; g.add(s);
        if (tipus === 'deszka') { const f = prop(FK('fence'), -0.46, 0, 0, 1, 0, s); s.scale.set(2.8, 2.8, l); if (o.fa) recolor(f, palFantasy('meszel', 'cserep', o.fa)); }
        else if (tipus === 'torott') { const f = prop(FK('fence-broken'), -0.46, 0, 0, 1, 0, s); s.scale.set(2.8, 2.8, l); recolor(f, palFantasy('meszel', 'cserep', 'szurke')); }
        else if (tipus === 'lec') {
          const f = prop('nature-kit/fence_simple', 0, -0.02, 0, [l, 3.2, 3.2], Math.PI / 2, s);
          if (o.szin) recolorSolid(f, o.szin);
        } else if (tipus === 'fal') {
          // a lábazat alja a szakasz legmélyebb talajpontja alá fut, a teteje (0,675 m) vízszintes marad
          doboz(s, 0, (0.675 - le) / 2, 0, 0.3, 0.675 + le, l, o.szin ?? 0xd9d0bc);
          doboz(s, 0, 0.7, 0, 0.34, 0.06, l + 0.02, 0x8c877d);
          doboz(s, 0, (1.27 - le) / 2, -l / 2 + 0.15, 0.36, 1.27 + le, 0.3, o.szin ?? 0xd9d0bc);
          for (let q = -l / 2 + 0.45; q < l / 2 - 0.2; q += 0.22) doboz(s, 0, 1.05, q, 0.05, 0.62, 0.07, o.lec ?? 0x4f6a48);
          doboz(s, 0, 1.33, 0, 0.06, 0.06, l, o.lec ?? 0x4f6a48);
        } else if (tipus === 'drot') {
          henger(s, 0, (1.5 - le) / 2, -l / 2, 0.06, 1.5 + le, 0x9a968e, 6);
          for (const hh of [0.35, 0.8, 1.25]) doboz(s, 0, hh, 0, 0.02, 0.02, l, 0x55585a);
          for (let q = -l / 2 + 0.25; q < l / 2; q += 0.5) doboz(s, 0, 0.8, q, 0.015, 0.9, 0.015, 0x6a6d70);
        }
        if (o.utk !== false) ctx.utk.obb(mx, mz, 0.2, l, ang, tipus === 'fal' || tipus === 'deszka' || tipus === 'lec' ? 99 : 99);
        ctx.statikus(s, o.layer || 'kozep');
      }
    }
  }
  // a szakaszok külön statikus tárgyak (lásd fent); g üres gyűjtő, a hívók nem használják
  return g;
}
/** Textúra nélküli (nature-kit) modell egyszínűre festése (közös anyaggal). */
export function recolorSolid(o, color) { o.traverse(m => { if (m.isMesh) m.material = mat(color, { roughness: 0.85 }); }); return o; }

/** Festett fatábla (felirat kézzel festett hatással). Saját anyag, ezért takarékosan. */
export function tabla(ctx, text, x, y, z, ry, w = 3, h = 0.8, o = {}) {
  const cv = document.createElement('canvas'), S = 64;
  cv.width = Math.round(w * S); cv.height = Math.round(h * S);
  const c = cv.getContext('2d');
  c.fillStyle = o.hatter || '#e9dfc4'; c.fillRect(0, 0, cv.width, cv.height);
  for (let i = 0; i < 400; i++) { c.fillStyle = `rgba(80,60,40,${Math.random() * 0.06})`; c.fillRect(Math.random() * cv.width, Math.random() * cv.height, 2 + Math.random() * 12, 1 + Math.random() * 2); }
  c.strokeStyle = o.keret || '#6b4a30'; c.lineWidth = 6; c.strokeRect(3, 3, cv.width - 6, cv.height - 6);
  c.fillStyle = o.szin || '#3a2a1c'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const fs = Math.min(cv.height * 0.62, cv.width / (text.length * 0.62));
  c.font = `${o.dolt ? 'italic ' : ''}bold ${fs}px Georgia, 'Times New Roman', serif`;
  c.fillText(text, cv.width / 2, cv.height / 2 + fs * 0.05);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const lap = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.04, h - 0.04), new THREE.MeshLambertMaterial({ map: tex }));
  const c2 = Math.cos(ry), s2 = Math.sin(ry);
  lap.position.set(x + s2 * 0.035, y, z + c2 * 0.035); lap.rotation.y = ry; lap.castShadow = false; lap.receiveShadow = true;
  ctx.dinamikus(lap);
  const g = new THREE.Group(); doboz(g, x, y, z, w, h, 0.06, 0x6b4a30, ry);
  // 2026-12-15 (M7a): o.labak — a tábla saját tartóoszlopai (a tábla síkjában mért eltolások), a talajba érve; így a
  // tábla és az oszlopa egy tárgy, és a próba látja, hogy mire áll (eddig a hívó külön rakta le az oszlopot mellé)
  for (const d of o.labak || []) {
    const px = x + c2 * d - s2 * 0.05, pz = z - s2 * d - c2 * 0.05, alja = talaj(px, pz) - 0.08, teto = y + h / 2 - 0.04;
    henger(g, px, (alja + teto) / 2, pz, o.labR ?? 0.045, teto - alja, o.labSzin ?? 0x6b4a30, 8);
  }
  ctx.statikus(g, 'kozep');
  return lap;
}

const ponyvaMat = new Map();
/** Csíkos vászonponyva (bolt, bódé fölé): lejtős lap a homlokzat előtt, elöl fodros szegéllyel.
 *  A csoport helyi koordinátáiban: (x, y) a felső él közepe a falon, z = a fal síkja, kifelé +z. */
export function ponyva(parent, x, y, z, w, d = 1.3, a = 0.38, szinek = ['#b8322a', '#efe6d2'], ry = 0) {
  const k = szinek.join();
  if (!ponyvaMat.has(k)) {
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 32; const c = cv.getContext('2d');
    for (let i = 0; i < 8; i++) { c.fillStyle = szinek[i % 2]; c.fillRect(i * 16, 0, 16, 32); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(1, 1);
    ponyvaMat.set(k, new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide }));
  }
  const m = ponyvaMat.get(k), g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
  const lap = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); lap.rotation.x = -Math.PI / 2 + a; lap.position.set(0, -Math.sin(a) * d / 2, Math.cos(a) * d / 2);
  lap.geometry.attributes.uv.array.forEach((v, i, arr) => { if (i % 2 === 0) arr[i] = v * w / 1.6; });
  lap.castShadow = true; lap.receiveShadow = true; g.add(lap);
  const fodor = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.22), m); fodor.position.set(0, -Math.sin(a) * d - 0.11, Math.cos(a) * d);
  fodor.geometry.attributes.uv.array.forEach((v, i, arr) => { if (i % 2 === 0) arr[i] = v * w / 1.6; });
  g.add(fodor);
  for (const s of [-1, 1]) { const r = new THREE.Mesh(boxGeo, mat(0x3a3a3a)); r.scale.set(0.03, 0.03, d * Math.cos(a)); r.position.set(s * w / 2, -Math.sin(a) * d / 2, Math.cos(a) * d / 2); r.rotation.x = a; g.add(r); }
  return g;
}

/** Köztéri pad a talajon: öntöttvas oldalkeret, lécezett ülőke és háttámla, 1,8 m (a helyi +z felé néz).
 *  (A furniture-kit „bench” 2,4-szeres nagyítással egy 1 m széles, 1,1 m magas, a középpontjától elcsúszott
 *  székként hatott — a bírálat „lebegő széknek” látta; ezért saját geometria.) */
let PADVAS = null, PADFA = null;
export function pad(ctx, x, z, ry, layer = 'kozep') {
  // 2026-11-28 („visual level of detail”): a lapos színű dobozpad helyett öntöttvas oldalváz (zöldre festve, kopott),
  // ívelt kartámlával, résekkel álló, időjárta PBR-deszkák csavarfejekkel; egy Epito, anyagonként egy háló
  const M = tanyaAnyagok(), E = new Epito(), L = 1.8, R = rng(Math.round(x * 31 + z * 17));
  PADVAS ??= new THREE.MeshStandardMaterial({ name: 'pad-ontottvas', color: 0x2a3a2e, roughness: 0.55, metalness: 0.55 });
  PADFA ??= pbr('PaintedWood009C', { meret: 0.9, szin: 0xc0703a, nev: 'pad-deszka' });
  const g = new THREE.Group(); g.position.set(x, talaj(x, z), z); g.rotation.y = ry;
  for (const sx of [-L / 2 + 0.14, L / 2 - 0.14]) {
    E.doboz(PADVAS, sx, 0.22, 0.13, 0.045, 0.46, 0.05, 0, 0.18);                 // első láb, kissé előre dőlve
    E.doboz(PADVAS, sx, 0.4, -0.2, 0.045, 0.84, 0.05, 0, -0.16);                 // hátsó láb, a támla tartója
    E.doboz(PADVAS, sx, 0.43, -0.02, 0.045, 0.05, 0.44);                         // ülésmerevítő
    E.doboz(PADVAS, sx, 0.08, -0.03, 0.04, 0.04, 0.34);                          // alsó kötés
    E.doboz(PADVAS, sx, 0.64, -0.04, 0.05, 0.035, 0.36);                         // kartámla
    E.add(new THREE.TorusGeometry(0.05, 0.014, 6, 12, Math.PI * 1.5), PADVAS, sx, 0.6, 0.14, Math.PI / 2);   // csigavég
    E.add(new THREE.TorusGeometry(0.07, 0.012, 6, 12, Math.PI), PADVAS, sx, 0.28, 0.0, Math.PI / 2, Math.PI);   // díszív a lábak közt
  }
  for (let i = 0; i < 5; i++) {
    const zz = 0.17 - i * 0.085;
    E.doboz(PADFA, 0, 0.47 + (R() - 0.5) * 0.004, zz, L - 0.02, 0.034, 0.07, 0, 0, (R() - 0.5) * 0.006, { uv: [R() * 4, R() * 3] });
    for (const sx of [-L / 2 + 0.14, L / 2 - 0.14]) E.doboz(M.rozsda, sx, 0.489, zz, 0.018, 0.004, 0.018);   // csavarfej
  }
  for (let i = 0; i < 3; i++) {
    const yy = 0.62 + i * 0.105, zz = -0.235 - i * 0.017;
    E.doboz(PADFA, 0, yy, zz, L - 0.08, 0.075, 0.03, 0, -0.16, 0, { uv: [R() * 4, R() * 3] });
  }
  g.add(E.epit('pad'));
  ctx.statikus(g, layer); ctx.utk.obb(x, z, L, 0.6, ry, 0.5);
  return g;
}

// ---------------------------------------------------------------- villanyoszlop és lámpa (instancingre kész geometriák)
let OSZLOP = null;
/** A falusi betonoszlop (keresztkar, szigetelők) egy geometriában, csúcsszínnel. */
export function oszlopGeo() {
  if (OSZLOP) return OSZLOP;
  const parts = [];
  const add = (geo, color, m) => { geo.applyMatrix4(m); const n = geo.attributes.position.count, c = new Float32Array(n * 3); const cc = new THREE.Color(color); for (let i = 0; i < n; i++) { c[i * 3] = cc.r; c[i * 3 + 1] = cc.g; c[i * 3 + 2] = cc.b; } geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); geo.deleteAttribute('uv'); parts.push(geo.index ? geo.toNonIndexed() : geo); };
  const M = (x, y, z, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz));
  add(new THREE.CylinderGeometry(0.1, 0.16, 8.6, 8), 0x9c978c, M(0, 4.3, 0));
  add(new THREE.BoxGeometry(1.7, 0.1, 0.1), 0x8a857b, M(0, 8.1, 0));
  for (const x of [-0.7, 0, 0.7]) add(new THREE.CylinderGeometry(0.035, 0.05, 0.22, 6), 0xd8d8d0, M(x, 8.27, 0));
  // lámpakar és lámpatest (a falu utcái felé)
  add(new THREE.BoxGeometry(0.06, 0.06, 1.5), 0x6c6f72, M(0, 6.6, 0.72));
  add(new THREE.BoxGeometry(0.34, 0.12, 0.5), 0x50545a, M(0, 6.54, 1.45));
  const geo = mergeSimple(parts);
  OSZLOP = [{ geo, mat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }) }];
  return OSZLOP;
}
export function mergeSimple(list) {
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const g of list) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeBoundingSphere();
  return geo;
}
