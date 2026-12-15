// Kisüsti — figuragyár: valós arányú, stilizált low-poly emberek a Quaternius Ultimate Modular Men/Women (CC0)
// ruharészeiből, a Universal Animation Library (CC0) átvitt mozdulataival és saját mozdulatokkal (atvitel.js).
//
//   await szereplokBetolt();                       // egyszer, a játék betöltésekor (ferfi.glb, no.glb, anim_*.json)
//   const sz = szereplo('kovacs');                 // tartalom-id (kiosztas.js) …
//   const sz = szereplo({ nem: 'f', kor: 'idos', alkat: 'testes', ruha: 'kantaros', haj: 'oldalt', bajusz: 'konya',
//                         kalap: 'svajci', szemuveg: true, szinek: { felso: 0x8a6a4a } });
//   scene.add(sz.obj); sz.anim('setal'); sz.update(dt); sz.nez(kamera.position); sz.fog(kupica(), 'R');
//
// Egy figura = egy bőrözött háló (a részek és a kiegészítők összevarrva, csúcsszínnel), egy közös anyag minden
// figurára → figuránként 1 rajzhívás (+1 árnyék). Távolabb ritkább animáció-frissítés (Szereplo.kamera).
// Régi API-val is megy: obj.userData.anim(név) és obj.userData.mixer.update(dt) (a Kenney-figurák helyére).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RESZ, RUHAK, HAJAK, ALKAT, BOR, HAJSZIN, SZEREP_ANYAG, FELSO, ALSO, KENDO, OTTHONKA } from './katalogus.js';
import { szereploAnyag, ANYAGOSZTALY, MINTA } from './anyag.js';
import { loopOszt } from './oszt.js';
import * as KI from './kiegeszitok.js';
import { KIOSZTAS } from './kiosztas.js';
import { arcParam, testParam, fejTorzit, szorzet, borostaMezo } from './arc.js';

const BASE = new URL('../../models/szereplok/', import.meta.url).href;
const SABLON = {};
const GEO_CACHE = new Map();
/** A fejkendő a női „Medieval” fej csuklyájából készül: a csuklya kendőszínt kap, a szegélye a második kendőszínt. */
const KENDO_FEJ = 'Medieval_Head', KENDO_SZEREP = { DarkBrown: 'kendo', Black: 'kendo2', White: 'haj', Skin: 'bor', Brown: 'szem+' };
const szerepe = (S, resz, mat, kendo) => (kendo && resz === KENDO_FEJ ? KENDO_SZEREP : (RESZ[S.nem][resz] || {}))[mat];

/** A közös anyag (v5): csúcsszín + sima árnyalású PBR + eljárásos szövet/bőr/haj-részlet és kopás (anyag.js). */
export const ANYAG = szereploAnyag();

/** Régi/angol animációnevek → a csomag nevei. */
const ALIAS = { idle: 'all', walk: 'setal', run: 'fut', jump: 'orul', sit: 'ul', wave: 'integet', talk: 'beszel', drink: 'iszik', give: 'atad', scared: 'ijedt', scold: 'szid', cheer: 'orul',
  // a data/tortenet.js Kenney-klipnevei
  'holding-right': 'atad', 'interact-right': 'atad', 'pick-up': 'atad', 'emote-yes': 'orul', 'emote-no': 'szid',
  // M3b: angol nevek a bővített könyvtárhoz
  dance: 'tanc_csardas', clap: 'tapsol', pray: 'imadkozik', bless: 'aldas', bow: 'meghajol', drunk: 'reszeg', aim: 'puska_tart',
  // nincs célzás: a 'celoz_puska' klip átmetszett (a tus a jobb alkarban és vállban), és jelenet nem használta → puska_tart
  celoz_puska: 'puska_tart', crouch_walk: 'lopakodik' };
const KAR = /Arm|Wrist|Index|Middle|Ring|Pinky|Thumb/;
const PUSKAS_KLIP = ['all', 'setal', 'setal_hivatalos', 'fut', 'rohan', 'lopakodik', 'beszel', 'ijedt', 'all_feszes'];

// ------------------------------------------------------------------ betöltés
export async function szereplokBetolt(nemek = ['f', 'n']) {
  await Promise.all(nemek.map(async nem => {
    if (SABLON[nem]) return;
    const fajl = nem === 'f' ? 'ferfi' : 'no';
    const [g, a, b] = await Promise.all([
      new GLTFLoader().loadAsync(BASE + fajl + '.glb'),
      fetch(BASE + 'anim_' + fajl + '.json').then(r => r.json()),
      // M3b (2026-12-13): a bővített mozdulatkönyvtár (UAL2 + saját táncok, 37 klip); ha hiányzik, a régi 32 klip marad
      fetch(BASE + 'anim_bovit_' + fajl + '.json').then(r => r.ok ? r.json() : null).catch(() => null),
    ]);
    if (b?.klipek) a.klipek = [...a.klipek, ...b.klipek];
    SABLON[nem] = sablon(nem, g, a);
  }));
  return SABLON;
}
export const betoltve = () => !!(SABLON.f && SABLON.n);

function sablon(nem, g, a) {
  g.scene.updateMatrixWorld(true);
  // a glTF-csomópontok alapállása nem a kötési póz → a csontvázat a kötési mátrixokból állítjuk vissza
  { let sk = null; g.scene.traverse(o => { if (o.isSkinnedMesh && !sk) sk = o.skeleton; }); sk.pose(); g.scene.updateMatrixWorld(true); }
  const reszek = {}; let elso = null;
  g.scene.traverse(o => {
    if (!o.isSkinnedMesh) return;
    elso ||= o;
    const p = o.parent;
    const nev = p && !p.isBone && !p.name.startsWith('Character') && p.name.includes('_') ? p.name : o.name;
    (reszek[nev] ||= []).push(kanonikus(o.geometry, o.material.name, o.material.color));
  });
  // v5: a fejek bőre egy szint Loop-felosztást kap (sima arc, orr, áll); a többi rész marad
  for (const nev in reszek) if (nev.endsWith('_Head')) for (const p of reszek[nev]) if (p.mat === 'Skin' || p.mat === 'Skin_Darker') p.geo = loopOszt(p.geo);
  const skel = elso.skeleton;
  const csontok = skel.bones.map(b => b.name);
  const idx = Object.fromEntries(csontok.map((n, i) => [n, i]));
  const arm = elso.parent.name.startsWith('Character') ? elso.parent : elso.parent.parent;
  // bind: háló-lokális → kötési világtér (méter); a GLTFLoader egységmátrixszal köt, a hálók az armatúra alatt ülnek
  const bind = arm.matrixWorld.clone(), bindInv = bind.clone().invert(), kotes = elso.bindMatrix.clone();
  // nyugalmi világmátrixok és -forgatások (a kiegészítők és a tengelyek számításához)
  const nyug = {}; for (const b of skel.bones) nyug[b.name] = { m: b.matrixWorld.clone(), q: b.getWorldQuaternion(new THREE.Quaternion()), p: b.getWorldPosition(new THREE.Vector3()), s: b.getWorldScale(new THREE.Vector3()).x };
  const klipek = {}, egyszeri = new Set();
  for (const j of a.klipek) { const c = THREE.AnimationClip.parse(j); klipek[c.name] = c; if (!j.loop) egyszeri.add(c.name); }
  // 3. kör: rétegzett klipek a puskás figurának — a láb, a csípő és a derék az alapklipből, a kar, a mellkas és a fej a
  // 'puska_tart'-ból (két kézben a puska); így jár, fut, lopakodik, guggol fegyverrel, és a puska nem metsz a combba
  if (klipek.puska_tart) {
    const FELSO = /^(Abdomen|Torso|Chest|Neck|Head|Shoulder|UpperArm|LowerArm|Wrist|Index|Middle|Ring|Pinky|Thumb)/;   // a gerinc is: egyenes felsőtest
    const felso = klipek.puska_tart.tracks.filter(t => FELSO.test(t.name));
    for (const n of PUSKAS_KLIP) {
      const b = klipek[n]; if (!b) continue;
      klipek[n + '_puska'] = new THREE.AnimationClip(n + '_puska', b.duration, [...b.tracks.filter(t => !FELSO.test(t.name)), ...felso]);
      if (egyszeri.has(n)) egyszeri.add(n + '_puska');
    }
  }
  // a csontok saját terében kifejezett „figura-tengelyek” (jobbra = −X… a figura +Z felé néz, a bal keze +X)
  const tengely = {};
  for (const n of ['Chest', 'Torso', 'Neck', 'Head', 'Abdomen']) {
    const qi = nyug[n].q.clone().invert();
    tengely[n] = { x: new THREE.Vector3(1, 0, 0).applyQuaternion(qi), y: new THREE.Vector3(0, 1, 0).applyQuaternion(qi) };
  }
  // M3b 2. kör: a kéz adatai csuklótérben (tenyérközép, ujjirány, tenyérnormál) és az ujjak hajlítási tengelye a csont
  // saját terében — a kellék a tenyérbe kerül, a kéz lazán zárt (eddig a klipek egyenes, szétálló ujjakat adtak)
  const kez = {}, ujj = {}, vall = {};
  for (const o of ['L', 'R']) {
    const W = nyug['Wrist' + o], M2 = nyug['Middle2' + o].p, I2 = nyug['Index2' + o].p, P2 = nyug['Pinky2' + o].p;
    const elore = M2.clone().sub(W.p).normalize(), keresztbe = I2.clone().sub(P2).normalize();
    const tN = new THREE.Vector3().crossVectors(elore, keresztbe).normalize().multiplyScalar(o === 'L' ? 1 : -1);
    keresztbe.crossVectors(tN, elore).normalize().multiplyScalar(o === 'L' ? 1 : -1);
    const wInv = W.m.clone().invert(), qInv = W.q.clone().invert();
    const tenyer = W.p.clone().addScaledVector(elore, 0.072).addScaledVector(tN, 0.018);
    kez[o] = { tenyer: tenyer.applyMatrix4(wInv), elore: elore.clone().applyQuaternion(qInv), tN: tN.clone().applyQuaternion(qInv), keresztbe: keresztbe.clone().applyQuaternion(qInv) };
    const tengelyV = new THREE.Vector3().crossVectors(elore, tN).normalize();
    for (const f of ['Index', 'Middle', 'Ring', 'Pinky', 'Thumb']) for (let k = 1; k <= 4; k++) {
      const n = f + k + o; if (!nyug[n]) continue;
      let ax = tengelyV;
      if (f === 'Thumb') { const d = nyug['Thumb3' + o].p.clone().sub(nyug['Thumb2' + o].p).normalize(); ax = new THREE.Vector3().crossVectors(d, tN).normalize(); }
      ujj[n] = { ax: ax.clone().applyQuaternion(nyug[n].q.clone().invert()), f, k };
    }
    // a váll kifelé (világ ±X) a vállcsont szülőjének (Chest) terében, méterenként
    const ch = nyug.Chest, ki = new THREE.Vector3(o === 'L' ? 1 : -1, 0, 0);
    const a0 = new THREE.Vector3().applyMatrix4(ch.m.clone().invert()), a1 = ki.clone().applyMatrix4(ch.m.clone().invert());
    vall[o] = a1.sub(a0);
  }
  return { nem, g, reszek, skel, csontok, idx, arm, bind, bindInv, kotes, nyug, klipek, egyszeri, tengely, meta: a.meta, karIdx: new Set(csontok.filter(n => KAR.test(n)).map(n => idx[n])), kez, ujj, vall, A0: {} };
}

/** Egységes attribútumok (position Float32, skinIndex Uint16, skinWeight Float32) — így összevarrhatók. */
function kanonikus(geo, mat, szin) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(geo.attributes.position.array), 3));
  const si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  const I = new Uint16Array(si.count * 4), W = new Float32Array(sw.count * 4);
  for (let i = 0; i < si.count; i++) for (let k = 0; k < 4; k++) { I[i * 4 + k] = si.getComponent(i, k); W[i * 4 + k] = sw.getComponent(i, k); }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
  g.setIndex(Array.from(geo.index.array));
  return { geo: g, mat, szin: szin.clone() };
}

// ------------------------------------------------------------------ leírás → teljes spec
function rnd(seed) { let a = seed | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash(s) { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
const valaszt = (R, t) => t[Math.floor(R() * t.length)];

/** Teljes leírás: hiányzó mezők a nemből/korból, determinisztikusan (seed). */
export function teljesSpec(be) {
  const s = typeof be === 'string' ? (KIOSZTAS[be] || { seed: hash(be) }) : { ...be };
  const R = rnd(s.seed ?? hash(JSON.stringify(be)));
  s.nem ||= R() < 0.5 ? 'f' : 'n';
  s.kor ||= valaszt(R, ['fiatal', 'kozep', 'kozep', 'idos']);
  s.alkat ||= valaszt(R, s.kor === 'fiatal' ? ['vekony', 'atlag', 'atlag'] : ['atlag', 'testes', 'atlag', 'pocakos']);
  const ruhak = Object.keys(RUHAK[s.nem]), hajak = Object.keys(HAJAK[s.nem]);
  s.ruha ||= valaszt(R, ruhak.filter(r => r !== 'egyenruha'));
  s.haj ||= s.kor === 'idos' ? (s.nem === 'f' ? valaszt(R, ['oldalt', 'rovid', 'osz_szakall', 'bajszos']) : valaszt(R, ['konty', 'osz_hosszu', 'konty'])) : valaszt(R, hajak.filter(h => !['osz_szakall', 'osz_hosszu'].includes(h)));
  s.szinek = { ...(s.szinek || {}) };
  s.szinek.bor ??= valaszt(R, BOR);
  s.szinek.haj ??= s.kor === 'idos' ? valaszt(R, [HAJSZIN.osz, HAJSZIN.feher, HAJSZIN.oszes]) : s.kor === 'kozep' ? valaszt(R, [HAJSZIN.barna, HAJSZIN.fekete, HAJSZIN.oszes, HAJSZIN.gesztenye]) : valaszt(R, [HAJSZIN.barna, HAJSZIN.fekete, HAJSZIN.szoke, HAJSZIN.gesztenye, HAJSZIN.voros]);
  s.kopas ??= (RUHAK[s.nem][s.ruha]?.kopas ?? 0.45) * (s.kor === 'idos' ? 1.15 : s.kor === 'fiatal' ? 0.7 : 1);
  s.magassag ??= (s.nem === 'f' ? 1.0 : 0.97) * (0.96 + R() * 0.07) * (s.kor === 'idos' ? 0.975 : 1);
  if (s.valtozo) valtozat(s, rnd((s.seed ?? 1) * 3 + 11));
  return s;
}

/** A névtelen falusiak (kiosztas.js falusi(), faluelet-párok) változatossága (2026-11-28): eddig az azonos ruhájúak
 *  ugyanazt a színt hordták (a kockás flanel mind piros, az otthonka mind kék), és senkin nem volt sapka, kendő,
 *  bajusz vagy szemüveg — a tömegben klónnak látszottak. Külön véletlensorból, csak a meg nem adott mezőket tölti. */
const RUHA_SZIN = [0x8a3a3a, 0x2f3f66, 0x2f5a46, 0xa8823a, 0x5e3a5e, 0x5a7aa8, 0x7a4a2e];
const CIVIL_SZIN = new Set(['kantaros', 'ing', 'pulover', 'triko', 'zold_ing', 'macko', 'melegito', 'flanel', 'munkas', 'otthonka', 'ruha', 'polo', 'tunika']);
function valtozat(s, R) {
  const sz = s.szinek, eleg = (t, k = 0.1) => { const c = new THREE.Color(valaszt(R, t)); c.offsetHSL((R() - 0.5) * 0.03, (R() - 0.5) * k, (R() - 0.5) * k); return c.getHex(); };
  if (CIVIL_SZIN.has(s.ruha)) {
    // a pöttyös ruha mindig saját színt kap (két egyforma piros pöttyös a tömegben a legfeltűnőbb klón volt)
    const felso = s.ruha === 'otthonka' ? OTTHONKA : s.ruha === 'ruha' ? RUHA_SZIN : FELSO;
    if (sz.felso === undefined && (s.ruha === 'ruha' || R() < 0.8)) { sz.felso = eleg(felso); if (s.ruha === 'otthonka') sz.ov = sz.felso; }
    if (sz.also === undefined && R() < 0.55 && !['ruha', 'otthonka', 'tunika'].includes(s.ruha)) sz.also = eleg(ALSO, 0.06);
  }
  const idos = s.kor === 'idos', kozep = s.kor === 'kozep';
  if (s.nem === 'f') {
    if (s.bajusz === undefined && (idos || kozep) && !['osz_szakall', 'hosszu_szakall', 'bajszos'].includes(s.haj) && R() < 0.4) s.bajusz = R() < 0.5 ? 'kefe' : 'konya';
    if (s.kalap === undefined && s.haj !== 'szalmakalap' && R() < (idos ? 0.55 : kozep ? 0.3 : 0.12)) {
      s.kalap = idos ? valaszt(R, ['svajci', 'svajci', 'kalap']) : valaszt(R, ['svajci', 'kalap', 'baseball']);
      sz.kalap ??= valaszt(R, [0x2f2a26, 0x3a3430, 0x24282e, 0x4a3e30, 0x3a4234]);
    }
  } else if (s.kendo === undefined && idos && R() < 0.5) { s.kendo = true; sz.kendo ??= valaszt(R, KENDO); }
  if (s.szemuveg === undefined && R() < (idos ? 0.35 : kozep ? 0.15 : 0.06)) s.szemuveg = true;
}

// ------------------------------------------------------------------ geometria-összerakás
const V3 = () => new THREE.Vector3();
function fejHorgony(S, fejResz, kendo = false, darabok = S.reszek[fejResz]) {
  const v = V3(), szem = [], bor = [], minden = [], borTri = [];
  for (const p of darabok) {
    const szerep = szerepe(S, fejResz, p.mat, kendo);
    if (szerep === '-' || szerep === 'kendo' || szerep === 'kendo2') continue;
    const pos = p.geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(S.bind);
      minden.push(v.clone());
      if (szerep === 'szem' || szerep === 'szem+') szem.push(v.clone());
      if (szerep === 'bor') bor.push(v.clone());
    }
    if (szerep === 'bor') {
      const ix = p.geo.index.array, w = i => V3().fromBufferAttribute(pos, i).applyMatrix4(S.bind);
      for (let t = 0; t < ix.length; t += 3) borTri.push([w(ix[t]), w(ix[t + 1]), w(ix[t + 2])]);
    }
  }
  // 'szem+' = szem és szemöldök egy anyagban: az alsó harmad a szem
  let sz = szem;
  if (szem.length) { const ys = szem.map(p => p.y).sort((a, b) => a - b); const lim = ys[0] + (ys[ys.length - 1] - ys[0]) * 0.45; sz = szem.filter(p => p.y <= lim); }
  const szemY = sz.reduce((a, p) => a + p.y, 0) / sz.length;
  const szemZ = Math.max(...sz.map(p => p.z));
  const szemX = sz.reduce((a, p) => a + Math.abs(p.x), 0) / sz.length;
  const arc = bor.filter(p => p.y < szemY && p.y > szemY - 0.07);
  const orr = arc.reduce((a, p) => p.z > a.z ? p : a, arc[0]);
  const fejSzint = bor.filter(p => Math.abs(p.y - szemY) < 0.02);
  const fejX = Math.max(...fejSzint.map(p => Math.abs(p.x)));
  const head = S.nyug.Head.p;
  const tetoY = Math.max(...minden.filter(p => Math.abs(p.x) < 0.05).map(p => p.y));
  const allY = Math.min(...bor.filter(p => p.z > head.z + 0.02 && p.y > head.y - 0.06).map(p => p.y));
  const hatZ = Math.min(...bor.filter(p => Math.abs(p.y - szemY) < 0.03).map(p => p.z));
  // a fej (haj + koponya) befoglaló doboza az áll fölött: a fejkendő ehhez méretez (a konty is alá fér)
  const fej = bor.filter(p => p.y > allY + 0.01);     // a koponya (bőr) — a kendő a haj nélküli fejre simul
  const bmin = new THREE.Vector3(Infinity, Infinity, Infinity), bmax = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  for (const p of fej) { bmin.min(p); bmax.max(p); }
  return { szemY, szemZ, szemX, orrY: orr.y, orrZ: orr.z, tetoY, fejX, kozepZ: (szemZ + hatZ) / 2, hatZ, allY, bmin, bmax, bor, borTri };
}

/** Testalkat: a törzs és a csípő kidomborítása kötési világtérben (a has elöl jobban). */
function alkatTorzit(S, geo, alkat, szorzo = 1) {
  const A = ALKAT[alkat] || ALKAT.atlag;
  if (!A.has && !A.csipo && !A.torzs && !A.mell) return;
  const pos = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  const torzs = new Set(['Hips', 'Abdomen', 'Torso', 'Chest'].map(n => S.idx[n]));
  const csipo = S.idx.Hips, has = S.nyug.Abdomen.p, cz = has.z, v = V3();
  const hasY = has.y + 0.03, csipoY = S.nyug.Hips.p.y - 0.06, mellY = S.nyug.Chest.p.y;
  for (let i = 0; i < pos.count; i++) {
    // a súly a helyzetből jön (nem a csontsúlyokból), így az ing és a nadrág együtt domborodik; a karok kimaradnak
    let kar = 0, fej = 0;
    for (let k = 0; k < 4; k++) { const bi = si.getComponent(i, k), w = sw.getComponent(i, k); if (S.karIdx.has(bi)) kar += w; if (bi === S.idx.Head || bi === S.idx.Neck) fej += w; }
    const wt = 1 - Math.min(1, kar + fej);
    if (wt <= 0.02) continue;
    v.fromBufferAttribute(pos, i).applyMatrix4(S.bind);
    const dx = v.x, dz = v.z - cz, r = Math.hypot(dx, dz) || 1;
    if (r > 0.28) continue;
    const elol = Math.max(0, dz / r);
    // M3b 2. kör: a has aszimmetrikus — fölfelé a mellkasba simul, lefelé az övnél gyorsan behúzódik és enyhén lóg
    // (eddig szimmetrikus gömb volt: a kamionsofőr hasa „ballonként” ült a nadrágon, bírálat S2)
    const uh = v.y - (S.nyug.Torso.p.y - 0.085), bHas = Math.exp(-(uh * uh) / (2 * (uh > 0 ? 0.17 : 0.075) ** 2));   // a köldök a nadrágszíj fölött
    const bMell = Math.exp(-((v.y - (mellY + 0.01)) ** 2) / (2 * 0.06 ** 2));
    const bCsipo = Math.exp(-((v.y - csipoY) ** 2) / (2 * 0.09 ** 2));
    // a törzs egésze (mellkastól a csípőig) is szélesedik — a sziluettben ez látszik elölről is
    const bTorzs = THREE.MathUtils.smoothstep(v.y, csipoY - 0.12, csipoY + 0.05) * (1 - THREE.MathUtils.smoothstep(v.y, mellY - 0.02, mellY + 0.14));
    const d = szorzo * wt * (A.has * bHas * (0.38 + 0.95 * Math.pow(elol, 1.4)) + A.csipo * bCsipo * (0.8 + 0.2 * (1 - elol)) + A.torzs * bTorzs + (A.mell || 0) * bMell * (0.3 + elol));
    v.x += dx / r * d * 1.0; v.z += dz / r * d;
    if (uh < 0) v.y -= szorzo * wt * A.has * bHas * 0.22 * elol;
    v.applyMatrix4(S.bindInv);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
}

/** Héj: a forrásháló kiválasztott része kifelé tolva (mellény, kötény, köpeny).
 *  2026-11-28: a feltételt csúcsonként értékeli, és a határon átmenő háromszöget a határ mentén elvágja (élenként
 *  felezéses kereséssel, a szomszédos háromszögek közös vágópontot kapnak). Eddig egész háromszögeket választott, és
 *  a mellény V-kivágása, a kötény széle fűrészfogas lett (tablón az orvos, Pista bácsi és a kocsmáros). */
function hej(S, darabok, felt, eltol, szerep) {
  const P = [], I = [], W = [], idx = [];
  const v = V3();
  for (const d of darabok) {
    const pos = d.geo.attributes.position, ix = d.geo.index.array, si = d.geo.attributes.skinIndex, sw = d.geo.attributes.skinWeight;
    const wp = []; for (let i = 0; i < pos.count; i++) wp.push(v.fromBufferAttribute(pos, i).applyMatrix4(S.bind).clone());
    // csúcsnormál (a háromszögnormálok összege) — a feltétel csúcsonként és a vágópontokon is ezt látja
    const vn = wp.map(() => V3());
    for (let t = 0; t < ix.length; t += 3) {
      const a = wp[ix[t]], b = wp[ix[t + 1]], c = wp[ix[t + 2]];
      const n = V3().subVectors(b, a).cross(V3().subVectors(c, a));
      for (let k = 0; k < 3; k++) vn[ix[t + k]].add(n);
    }
    for (const n of vn) n.normalize();
    const bent = wp.map((p, i) => !!felt(p, vn[i], [i], d));
    const map = new Map(), elMap = new Map();
    const csucs = o => {
      if (!map.has(o)) {
        map.set(o, P.length / 3); P.push(wp[o].x, wp[o].y, wp[o].z);
        for (let q = 0; q < 4; q++) { I.push(si.getComponent(o, q)); W.push(sw.getComponent(o, q)); }
      }
      return map.get(o);
    };
    // a be (i) és a kint (o) csúcs közti élen a határ: 7 felezés; a bőrözést a közelebbi végpont adja
    const vago = (i, o) => {
      const kulcs = i < o ? i + ':' + o : o + ':' + i;
      if (elMap.has(kulcs)) return elMap.get(kulcs);
      let lo = 0, hi = 1; const p = V3(), n = V3();
      for (let k = 0; k < 7; k++) {
        const m = (lo + hi) / 2; p.lerpVectors(wp[i], wp[o], m); n.lerpVectors(vn[i], vn[o], m).normalize();
        if (felt(p, n, [m < 0.5 ? i : o], d)) lo = m; else hi = m;
      }
      p.lerpVectors(wp[i], wp[o], lo);
      const kozel = lo < 0.5 ? i : o, j = P.length / 3;
      P.push(p.x, p.y, p.z);
      for (let q = 0; q < 4; q++) { I.push(si.getComponent(kozel, q)); W.push(sw.getComponent(kozel, q)); }
      elMap.set(kulcs, j); return j;
    };
    for (let t = 0; t < ix.length; t += 3) {
      const tri = [ix[t], ix[t + 1], ix[t + 2]], b = tri.map(o => bent[o]);
      const db = b[0] + b[1] + b[2];
      if (db === 0) continue;
      if (db === 3) { for (const o of tri) idx.push(csucs(o)); continue; }
      // a körüljárás megtartásával: forgatjuk, hogy a „magányos” csúcs legyen elöl
      const k0 = db === 1 ? b.indexOf(true) : b.indexOf(false);
      const A = tri[k0], B = tri[(k0 + 1) % 3], C = tri[(k0 + 2) % 3];
      if (db === 1) idx.push(csucs(A), vago(A, B), vago(A, C));
      else { const ab = vago(B, A), ac = vago(C, A); idx.push(ab, csucs(B), csucs(C), ab, csucs(C), ac); }
    }
  }
  if (!idx.length) return null;
  // csúcsnormálok (simított) és eltolás kifelé
  const N = new Float32Array(P.length);
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]].map(k => new THREE.Vector3(P[k * 3], P[k * 3 + 1], P[k * 3 + 2]));
    const n = V3().subVectors(b, a).cross(V3().subVectors(c, a));
    for (const k of [idx[t], idx[t + 1], idx[t + 2]]) { N[k * 3] += n.x; N[k * 3 + 1] += n.y; N[k * 3 + 2] += n.z; }
  }
  const out = new Float32Array(P.length);
  for (let i = 0; i < P.length; i += 3) {
    const n = new THREE.Vector3(N[i], N[i + 1], N[i + 2]).normalize();
    const e = typeof eltol === 'function' ? eltol(P[i], P[i + 1], P[i + 2], n) : eltol;
    v.set(P[i] + n.x * e, P[i + 1] + n.y * e, P[i + 2] + n.z * e).applyMatrix4(S.bindInv);
    out[i] = v.x; out[i + 1] = v.y; out[i + 2] = v.z;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(out, 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(I), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(W), 4));
  g.setIndex(idx);
  return { geo: g, szerep };
}

/** Kötény nadrágra: enyhén ívelt lap a derékszíjtól a térd alá, a test elülső profilja előtt 1,4 cm-rel. Fent a
 *  csípőcsonton, lefelé fokozatosan a két combcsont átlagán: lépésnél a térddel félig együtt mozdul, nem szakad szét. */
function kotenyLap(S, darabok) {
  const derek = S.nyug.Abdomen.p.y + 0.03, alj = S.nyug.LowerLegL.p.y - 0.02, cz = S.nyug.Hips.p.z;
  const NX = 9, NY = 7, FEL = 0.17, v = V3();
  // a test elülső profilja magasság szerint (a ruha csúcsaiból, |x| < 0.16)
  const front = new Array(NY).fill(-1e9);
  for (const d of darabok) {
    const pos = d.geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(S.bind);
      if (Math.abs(v.x) > 0.16 || v.y > derek + 0.03 || v.y < alj - 0.03) continue;
      const r = Math.round((derek - v.y) / (derek - alj) * (NY - 1));
      if (r >= 0 && r < NY) front[r] = Math.max(front[r], v.z);
    }
  }
  if (front[0] < -1e8) return null;
  for (let r = 1; r < NY; r++) if (front[r] < -1e8) front[r] = front[r - 1];
  // lefelé nem húzódik be (a lap lóg, nem követi a comb hajlatát)
  for (let r = 1; r < NY; r++) front[r] = Math.max(front[r], front[r - 1] - 0.004);
  const P = [], I = [], W = [], idx = [];
  const H = S.idx.Hips, L = S.idx.UpperLegL, R = S.idx.UpperLegR;
  for (let r = 0; r < NY; r++) {
    const t = r / (NY - 1), y = derek + (alj - derek) * t, sz = FEL * (1 + 0.12 * t);
    for (let c = 0; c < NX; c++) {
      const u = c / (NX - 1) * 2 - 1, x = u * sz;
      const z = Math.max(front[r], cz + 0.06) + 0.014 - 1.1 * x * x + 0.01 * t;
      v.set(x, y, z).applyMatrix4(S.bindInv); P.push(v.x, v.y, v.z);
      const lab = THREE.MathUtils.smoothstep(t, 0.15, 0.85) * 0.5;
      I.push(H, L, R, 0); W.push(1 - lab, lab / 2, lab / 2, 0);
    }
  }
  for (let r = 0; r < NY - 1; r++) for (let c = 0; c < NX - 1; c++) {
    const a = r * NX + c, b = a + 1, d = a + NX, e = d + 1;
    idx.push(a, d, b, b, d, e);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(I), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(W), 4));
  g.setIndex(idx);
  return { geo: g, szerep: 'koteny' };
}

/** Merev darab (kötési világtér) → bőrözött geometria a megadott csonton. */
function merev(S, d, csontIdx) {
  const g = d.geo.clone();
  g.applyMatrix4(S.bindInv);
  const n = g.attributes.position.count;
  const I = new Uint16Array(n * 4), W = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { I[i * 4] = csontIdx; W[i * 4] = 1; }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
  if (!g.index) g.setIndex([...Array(n).keys()]);
  return { geo: g, szerep: d.szerep, sajat: !!g.attributes.normal, anyag: d.anyag, minta: d.minta };
}

const C = new THREE.Color(), C2 = new THREE.Color();
const NQ = new THREE.Matrix3();
/** Sima csúcsnormál egy elemen belül: az azonos helyű csúcsok (kötési térben 0,1 mm-re kerekítve) közös normált kapnak. */
function simaNormal(S, g) {
  const pos = g.attributes.position, n = pos.count, ix = g.index ? g.index.array : null, v = V3();
  const kulcs = new Int32Array(n), map = new Map();
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(S.bind);
    const k = Math.round(v.x * 1e4) + ',' + Math.round(v.y * 1e4) + ',' + Math.round(v.z * 1e4);
    let id = map.get(k); if (id === undefined) { id = map.size; map.set(k, id); } kulcs[i] = id;
  }
  const acc = new Float32Array(map.size * 3), a = V3(), b = V3(), c = V3();
  const nt = ix ? ix.length : n;
  for (let t = 0; t < nt; t += 3) {
    const i0 = ix ? ix[t] : t, i1 = ix ? ix[t + 1] : t + 1, i2 = ix ? ix[t + 2] : t + 2;
    a.fromBufferAttribute(pos, i0); b.fromBufferAttribute(pos, i1); c.fromBufferAttribute(pos, i2);
    b.sub(a); c.sub(a); b.cross(c);                     // területtel súlyozott lapnormál
    for (const i of [i0, i1, i2]) { const k = kulcs[i] * 3; acc[k] += b.x; acc[k + 1] += b.y; acc[k + 2] += b.z; }
  }
  const N = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const k = kulcs[i] * 3; v.set(acc[k], acc[k + 1], acc[k + 2]).normalize(); N[i * 3] = v.x; N[i * 3 + 1] = v.y; N[i * 3 + 2] = v.z; }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
}
/** A csúcsattribútumok: szín (csúcsszín), normál, kötési hely (kp) és normál (kn), anyagjel (jel), mintaszín (szin2). */
function szinez(S, item, paletta, ruha, kopas, seed) {
  const g = item.geo, n = g.attributes.position.count, v = V3();
  if (!g.attributes.normal) simaNormal(S, g);
  const col = new Float32Array(n * 3), kp = new Float32Array(n * 3), kn = new Float32Array(n * 3), jel = new Float32Array(n * 3), sz2 = new Float32Array(n * 3);
  const alap = paletta[item.szerep];
  if (alap !== undefined && alap !== null) C.setHex(alap); else C.copy(item.szin || new THREE.Color(0.5, 0.5, 0.5));
  const osztNev = (ruha.anyag && ruha.anyag[item.szerep]) || item.anyag || SZEREP_ANYAG[item.szerep] || 'pamut';
  const oszt = ANYAGOSZTALY[osztNev] ?? 1;
  const mintaDef = item.minta || (ruha.minta && ruha.minta[item.szerep]);
  const minta = mintaDef ? MINTA[mintaDef[0]] : 0;
  C2.setHex(mintaDef ? (paletta[item.szerep + '_minta'] ?? mintaDef[1]) : 0xffffff);
  NQ.getNormalMatrix(S.bind);
  const nrm = g.attributes.normal, pos = g.attributes.position, nv = V3();
  const pir = item.szerep === 'bor' && item.pir ? item.pir : null;
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(S.bind);
    nv.fromBufferAttribute(nrm, i).applyMatrix3(NQ).normalize();
    // olcsó „talaj-takarás”: a láb felé enyhén sötétebb
    const k = 0.86 + 0.14 * THREE.MathUtils.smoothstep(v.y, 0.0, 1.2);
    let r = C.r * k, gg = C.g * k, bb = C.b * k;
    if (pir) {   // pír: orr és arccsont (az idősebb, „pálinkás” arcon erősebb), áll alatt enyhe árnyék
      const d1 = Math.hypot(v.x, v.y - pir.orrY, (v.z - pir.orrZ) * 0.7), d2 = Math.hypot(Math.abs(v.x) - pir.fejX * 0.55, v.y - pir.orrY - 0.005);
      const w = (Math.exp(-(d1 * d1) / (2 * 0.016 ** 2)) * 0.9 + Math.exp(-(d2 * d2) / (2 * 0.02 ** 2)) * 0.55) * pir.k * (v.z > pir.orrZ - 0.06 ? 1 : 0);
      r = r * (1 + 0.1 * w); gg = gg * (1 - 0.16 * w); bb = bb * (1 - 0.14 * w);
    }
    if (item.borosta) {   // borosta: a szakáll helyén a bőr a szőrszín felé sötétül (szőr-geometria nélkül)
      const w = Math.min(1, item.borosta.f(v)) * item.borosta.k, h = item.borosta.szin;
      r += (h.r * k - r) * w * 0.55; gg += (h.g * k - gg) * w * 0.55; bb += (h.b * k - bb) * w * 0.5;
    }
    // olcsó üreg-takarás a kötési helyzetből: hónalj, ágyék, a nyak töve (a figura nem „lebeg” a saját fényében)
    const ao = Math.exp(-((Math.abs(v.x) - 0.165) ** 2 + (v.y - 1.37) ** 2 + (v.z - 0.045) ** 2) / (2 * 0.045 ** 2)) * 0.32
      + Math.exp(-((v.x * 1.3) ** 2 + (v.y - 0.89) ** 2 + (v.z - 0.06) ** 2) / (2 * 0.055 ** 2)) * 0.25;
    r *= 1 - ao; gg *= 1 - ao; bb *= 1 - ao;
    col[i * 3] = r; col[i * 3 + 1] = gg; col[i * 3 + 2] = bb;
    kp[i * 3] = v.x; kp[i * 3 + 1] = v.y; kp[i * 3 + 2] = v.z;
    kn[i * 3] = nv.x; kn[i * 3 + 1] = nv.y; kn[i * 3 + 2] = nv.z;
    jel[i * 3] = oszt; jel[i * 3 + 1] = minta; jel[i * 3 + 2] = kopas + (seed % 97) / 97 * 0.001;
    sz2[i * 3] = C2.r; sz2[i * 3 + 1] = C2.g; sz2[i * 3 + 2] = C2.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('kp', new THREE.BufferAttribute(kp, 3));
  g.setAttribute('kn', new THREE.BufferAttribute(kn, 3));
  g.setAttribute('jel', new THREE.BufferAttribute(jel, 3));
  g.setAttribute('szin2', new THREE.BufferAttribute(sz2, 3));
}
/** Az összevarrt figurán az azonos helyű és azonos anyagosztályú csúcsok normálja közös (nyak–fej varrat eltűnik). */
function varratSimit(geo, sajat) {
  const kp = geo.attributes.kp, jel = geo.attributes.jel, nrm = geo.attributes.normal, n = kp.count, map = new Map();
  for (let i = 0; i < n; i++) {
    if (sajat[i]) continue;
    const k = Math.round(kp.getX(i) * 1e4) + ',' + Math.round(kp.getY(i) * 1e4) + ',' + Math.round(kp.getZ(i) * 1e4) + ',' + Math.round(jel.getX(i));
    let L = map.get(k); if (!L) map.set(k, L = []); L.push(i);
  }
  const v = V3();
  for (const L of map.values()) {
    if (L.length < 2) continue;
    v.set(0, 0, 0); for (const i of L) v.x += nrm.getX(i), v.y += nrm.getY(i), v.z += nrm.getZ(i);
    v.normalize(); for (const i of L) nrm.setXYZ(i, v.x, v.y, v.z);
  }
}

function paletta(s, ruha) {
  const p = { szem: 0x22160f, szemfeher: 0xf4efe6, kendo2: null, szemoldok: s.szinek.haj, bajusz: s.szinek.haj, szemuveg: 0x2a2622, kalap: 0x2f2a26, kalap2: 0x1c1916, toll: 0x2c302a, kendo: 0x8a2f3a, ...ruha.szin, ...s.szinek };
  if (p.szemoldok === undefined || s.szinek.szemoldok === undefined) p.szemoldok = sotetit(s.szinek.haj, s.kor === 'idos' ? 0.85 : 0.75);
  if (s.szinek.bajusz === undefined) p.bajusz = sotetit(s.szinek.haj, 0.92);
  p.kendo2 = vilagosit(p.kendo, 0.16);
  // M3b: száj (a bőrszínből, pirosabbra és sötétebbre), rúzs (s.ruz), gallér, kitűző, puska
  const b = new THREE.Color(p.bor ?? 0xdcaa86), ajak = b.clone().lerp(new THREE.Color(0x9a4a46), s.nem === 'n' ? 0.55 : 0.42);
  if (s.ruz) ajak.setHex(s.ruz);
  p.ajak ??= ajak.getHex(); p.szaj ??= sotetit(ajak.getHex(), 0.55);
  p['gallér'] ??= 0xf4f2ec; p.kituzo ??= 0xf2eee4; p.kituzo2 ??= 0xc8a030; p.szalag ??= 0xb82a30; p.szalag2 ??= 0xf2eee4;
  p.csov ??= 0x26282a; p.fa ??= 0x5a3a22; p.szij ??= 0x3a2a1c; p.lencse ??= 0x121416;
  p.fejpant ??= 0x6e1a1a; p.gomb ??= 0x0c0c0e; p.kabat ??= 0x222a3c;
  p.virag1 ??= 0xc8323a; p.virag2 ??= 0xf2eee4; p.virag3 ??= 0x3a7a3a; p.fatyol ??= 0xf6f4ee;
  return p;
}
function vilagosit(hex, k) { const c = new THREE.Color(hex).lerp(new THREE.Color(0xf0e8d8), k); return c.getHex(); }
function sotetit(hex, k) { const c = new THREE.Color(hex); return (Math.round(c.r * 255 * k) << 16) | (Math.round(c.g * 255 * k) << 8) | Math.round(c.b * 255 * k); }

/** A bőrfelület z-je (előre) az (x, y) pontban: a legelső háromszög, amelyen a függőleges egyenes átmegy. */
function feluletZ(A, x, y) {
  let best = -Infinity;
  for (const [a, b, c] of A.borTri) {
    const d = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y); if (Math.abs(d) < 1e-12) continue;
    const l1 = ((b.y - c.y) * (x - c.x) + (c.x - b.x) * (y - c.y)) / d, l2 = ((c.y - a.y) * (x - c.x) + (a.x - c.x) * (y - c.y)) / d, l3 = 1 - l1 - l2;
    if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
    const z = l1 * a.z + l2 * b.z + l3 * c.z; if (z > best) best = z;
  }
  return best;
}
/** Szem: a csomag ék alakú szemfoltja helyett saját fehér mandula + sötét írisz (olvasható közelről és félhomályban
 *  is). A méret a fejszélességből jön, a mélység a szemgödör előtti bőrből (különben a szemhéj eltakarja). */
function szemJavit(S, geo, A) {
  const pos = geo.attributes.position, v = V3(), oldal = { 1: [], [-1]: [] };
  for (const i of new Set(geo.index.array)) { v.fromBufferAttribute(pos, i).applyMatrix4(S.bind); oldal[v.x >= 0 ? 1 : -1].push(v.clone()); }
  geo.setIndex([]);                                       // az eredeti szemfolt kimarad
  const feher = [], irisz = [];
  const rx = A.fejX * 0.17, ry = rx * 0.6, ri = ry * 0.92;
  const korong = (out, cx, cy, z, ax, ay, n, ferde = 0) => {
    const p = []; for (let k = 0; k < n; k++) { const t = k / n * Math.PI * 2, ca = Math.cos(t), sa = Math.sin(t); p.push([cx + ca * ax, cy + sa * ay * (sa > 0 ? 1 : 0.82) + ca * ferde, z]); }
    for (let k = 0; k < n; k++) { const q = p[k], r = p[(k + 1) % n]; out.push(cx, cy, z, ...q, ...r); }
  };
  for (const sx of [1, -1]) {
    const L = oldal[sx]; if (!L.length) continue;
    const c = V3(); for (const p of L) c.add(p); c.multiplyScalar(1 / L.length);
    c.x = sx * Math.max(Math.abs(c.x), A.fejX * 0.36);
    korong(feher, c.x, c.y, 0.0009, rx, ry, 14, -sx * 0.0012);          // a külső szemzug kissé lejjebb
    korong(irisz, c.x - sx * rx * 0.08, c.y - ry * 0.05, 0.0019, ri * 0.74, ri * 0.9, 10);
  }
  // a korongok a bőrfelületre simulnak: minden csúcs z-je = a felület + kis eltolás (a „z” mező eddig csak az eltolás)
  const ra = arr => { for (let i = 0; i < arr.length; i += 3) { const z = feluletZ(A, arr[i], arr[i + 1]); arr[i + 2] = (isFinite(z) ? z : A.szemZ) + arr[i + 2]; } return arr; };
  const g = arr => { const x = new THREE.BufferGeometry(); x.setAttribute('position', new THREE.Float32BufferAttribute(ra(arr), 3)); return x; };
  return [{ geo: g(feher), szerep: 'szemfeher' }, { geo: g(irisz), szerep: 'szem' }];
}
/** Szemöldök: a csomag „mérges” ferde szemöldökét semlegesre billentjük (a belső vég feljebb). */
function szemoldokJavit(S, geo, fok = 11, vast = 1) {
  const pos = geo.attributes.position, v = V3(), oldal = { 1: [], [-1]: [] };
  for (const i of new Set(geo.index.array)) { v.fromBufferAttribute(pos, i).applyMatrix4(S.bind); oldal[v.x >= 0 ? 1 : -1].push([i, v.clone()]); }
  for (const sx of [1, -1]) {
    const L = oldal[sx]; if (!L.length) continue;
    const c = V3(); for (const [, p] of L) c.add(p); c.multiplyScalar(1 / L.length);
    const a = THREE.MathUtils.degToRad(fok) * (sx > 0 ? -1 : 1), ca = Math.cos(a), sa = Math.sin(a);
    for (const [i, p] of L) {
      const dx = p.x - c.x, dy = (p.y - c.y) * vast;
      p.x = c.x + dx * ca - dy * sa; p.y = c.y + dx * sa + dy * ca;
      p.applyMatrix4(S.bindInv); pos.setXYZ(i, p.x, p.y, p.z);
    }
  }
}


// ------------------------------------------------------------------ M3b (2026-12-13): új ruharétegek és kiegészítők
/** Saját merev darab kötési világtérben (pos, rot YXZ, skála). */
function dg(geo, szerep, { pos = [0, 0, 0], rot = [0, 0, 0], skala = [1, 1, 1] } = {}) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', geo.getAttribute('position').clone());
  if (geo.getAttribute('normal')) g.setAttribute('normal', geo.getAttribute('normal').clone());
  if (geo.index) g.setIndex(geo.index.clone());
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, 'YXZ')), new THREE.Vector3(...skala)));
  geo.dispose();
  return { geo: g, szerep };
}
/** A ruha csúcsai kötési világtérben (a karok nélkül), egyszer kigyűjtve. */
function testPontok(S, darabok) {
  const out = [], v = V3();
  for (const d of darabok) {
    const pos = d.geo.attributes.position, si = d.geo.attributes.skinIndex, sw = d.geo.attributes.skinWeight;
    for (let i = 0; i < pos.count; i++) {
      let kar = 0; for (let q = 0; q < 4; q++) if (S.karIdx.has(si.getComponent(i, q))) kar += sw.getComponent(i, q);
      if (kar > 0.3) continue;
      out.push(v.fromBufferAttribute(pos, i).applyMatrix4(S.bind).clone());
    }
  }
  return out;
}
/** A test elülső (irany=1) vagy hátsó (−1) felszíne az (x, y) pont körül. */
function feluletTest(P, x, y, irany = 1, r = 0.03) {
  let z = irany > 0 ? -Infinity : Infinity;
  for (const p of P) if (Math.abs(p.x - x) < r && Math.abs(p.y - y) < r) z = irany > 0 ? Math.max(z, p.z) : Math.min(z, p.z);
  return z;
}
/** Harang-szoknya (reverenda, menyasszonyi ruha, köpeny alja, fellépő ruha): gyűrűk a deréktól a szegélyig, a
 *  test burkolója körül ellipszisként (elöl/hátul külön félteng.), lefelé nem szűkül, a szegély felé bővül. Bőrözés:
 *  fent a csípőn, lefelé egyre inkább az azonos oldali combon (járásnál a szegély leng, a térd nem bök ki). */
function harang(S, P, o) {
  // M3b 2. kör: a test burkolójára illesztett, sima A-vonalú kúp (eddig a burkolót követte: a csípőnél dobozos
  // váll, alatta henger — bírálat S2 „éles peremű doboz”); a szegély lekerekített (külső → perem → belső felület),
  // a súly lefelé a combra, a térd alatt részben a lábszárra megy (járásnál a szegély a sípcsonttal leng).
  const csipo = S.nyug.Hips.p, terdY = S.nyug.LowerLegL.p.y, bokaY = S.nyug.FootL.p.y;
  const fent = (o.fent === 'kabat' ? csipo.y + (o.kabatVag ?? 0.06) + 0.03 : o.fent === 'csipo' ? csipo.y - 0.03 : o.fent === 'mell' ? S.nyug.Chest.p.y - 0.06 : S.nyug.Abdomen.p.y + 0.03) + (o.fentPlusz ?? 0);
  // kabát (fent: 'mell'): a hónaljtól indul, a csípő fölött a gerinccsontokat követi (hajláskor nem bújik ki a törzs)
  const GER = [[csipo.y, S.idx.Hips], [S.nyug.Abdomen.p.y, S.idx.Abdomen], [S.nyug.Torso.p.y, S.idx.Torso], [S.nyug.Chest.p.y, S.idx.Chest]];
  const alj = { fold: bokaY - 0.035, boka: bokaY + 0.06, labszar: (terdY + bokaY) / 2, terd: terdY - 0.05, comb: (csipo.y + terdY) / 2 - 0.03 }[o.alj || 'terd'];
  const NY = 16, NX = 40, cz = csipo.z;
  const rx = new Float32Array(NY), rf = new Float32Array(NY), rb = new Float32Array(NY), db = new Uint16Array(NY);
  for (const p of P) {
    const t = (fent - p.y) / (fent - alj); if (t < -0.06 || t > 1.02) continue;
    const r = Math.round(THREE.MathUtils.clamp(t, 0, 1) * (NY - 1));
    db[r]++; rx[r] = Math.max(rx[r], Math.abs(p.x)); const dz = p.z - cz;
    if (dz > 0) rf[r] = Math.max(rf[r], dz); else rb[r] = Math.max(rb[r], -dz);
  }
  // az ellipszis átlósan belevághat a testbe (a csípő „sarka”): gyűrűnként felskálázzuk (csak a mért gyűrűkön)
  for (let r = 0; r < NY; r++) { rx[r] = Math.max(rx[r], 0.05); rf[r] = Math.max(rf[r], 0.05); rb[r] = Math.max(rb[r], 0.05); }
  const sk = new Float32Array(NY).fill(1);
  for (const p of P) {
    const t = (fent - p.y) / (fent - alj); if (t < -0.06 || t > 1.02) continue;
    const r = Math.round(THREE.MathUtils.clamp(t, 0, 1) * (NY - 1)), dz = p.z - cz;
    sk[r] = Math.max(sk[r], Math.min(1.25, Math.hypot(p.x / rx[r], dz / (dz > 0 ? rf[r] : rb[r]))));
  }
  for (let r = 0; r < NY; r++) { rx[r] *= sk[r]; rf[r] *= sk[r]; rb[r] *= sk[r]; }
  // illesztés: a mért gyűrűk monoton burkolója → felső konkáv burok (a csípőről eső anyag: fent meredek, lent enyhe)
  // → kétszeres simítás, de sosem a burkoló alá; plusz járás-tartalék a szegély felé. Eddig a burkolót követte, és a
  // csípőnél dobozos „polc” lett (bírálat S2).
  const lepes = o.alj === 'comb' ? 0.012 : 0.03;
  const kup = e => {
    const pt = []; let mx = 0;
    for (let r = 0; r < NY; r++) if (db[r] || r === 0) { mx = Math.max(mx, db[r] ? e[r] : 0.05); pt.push([r / (NY - 1), mx]); }
    pt.push([1, mx]);
    const h = [];
    for (const q of pt) { while (h.length >= 2) { const [o1, o2] = [h[h.length - 2], h[h.length - 1]]; if ((o2[0] - o1[0]) * (q[1] - o1[1]) - (o2[1] - o1[1]) * (q[0] - o1[0]) >= 0) h.pop(); else break; } h.push(q); }
    const at = t => { for (let i = 1; i < h.length; i++) if (t <= h[i][0] + 1e-9) { const [a0, a1] = h[i - 1], [b0, b1] = h[i]; return a1 + (b1 - a1) * (t - a0) / Math.max(1e-6, b0 - a0); } return h[h.length - 1][1]; };
    const mono = t => { let m = 0; for (const [tt, v] of pt) if (tt <= t + 1e-9) m = Math.max(m, v); return m; };
    let R = Array.from({ length: NY }, (_, r) => at(r / (NY - 1)));
    for (let k = 0; k < 2; k++) R = R.map((v, r) => Math.max(mono(r / (NY - 1)), 0.25 * R[Math.max(0, r - 1)] + 0.5 * v + 0.25 * R[Math.min(NY - 1, r + 1)]));
    return t => { const x = THREE.MathUtils.clamp(t, 0, 1) * (NY - 1), i = Math.min(NY - 2, Math.floor(x)); return R[i] + (R[i + 1] - R[i]) * (x - i) + lepes * t; };
  };
  const KX = kup(rx), KF = kup(rf), KB = kup(rb);
  const P2 = [], I = [], W = [], idx = [], v = V3();
  const H = S.idx.Hips, L = S.idx.UpperLegL, R = S.idx.UpperLegR, LL = S.idx.LowerLegL, LR = S.idx.LowerLegR;
  const bo = o.boseg ?? 0.04, vast = o.vastag ?? 0.013;
  // gyűrűk: kívül fentről le, a szegélyen egy lekerekítő gyűrű, belül lentről fel
  const gyuruk = [];
  for (let r = 0; r < NY; r++) gyuruk.push({ t: r / (NY - 1), be: 0, dy: 0 });
  gyuruk.push({ t: 1, be: 0.0045, dy: -0.004 });
  for (let r = NY - 1; r >= 0; r--) gyuruk.push({ t: r / (NY - 1), be: 0.009, dy: 0 });
  for (const gy of gyuruk) {
    // a felső perem a test alá húzódik (a zakó / a felsőrész eltakarja): nincs látható polc a derékon
    const be0 = THREE.MathUtils.smoothstep(gy.t, 0, 0.12);
    const t0 = gy.t, t = t0, y = fent + (alj - fent) * t + gy.dy, b = bo * Math.pow(t, 1.4) + vast * be0 - 0.006 * (1 - be0) - gy.be;
    for (let c = 0; c < NX; c++) {
      const a = c / NX * Math.PI * 2, sa = Math.sin(a), ca = Math.cos(a);
      const red = (o.redo ?? 0.006) * Math.pow(t, 1.5) * (Math.sin(a * 7 + 0.6) * 0.7 + Math.sin(a * 13 + 2.1) * 0.3);
      v.set(sa * (KX(t) + b + red), y, cz + ca * ((ca > 0 ? KF(t) : KB(t)) + b + red) + (o.elol ?? 0) * t * Math.max(0, ca));
      v.applyMatrix4(S.bindInv); P2.push(v.x, v.y, v.z);
      const wH = 1 - (1 - (o.csipoMarad ?? 0.12)) * THREE.MathUtils.smoothstep(t, 0.04, 0.62), lab = 1 - wH;
      const sL = THREE.MathUtils.smoothstep(sa, -0.75, 0.75);
      const yv = fent + (alj - fent) * t, alsoLab = lab * 0.35 * THREE.MathUtils.smoothstep(terdY + 0.04 - yv, 0, 0.18);
      if (o.fent === 'mell' && yv > csipo.y + 0.02) {
        // a derék fölött két szomszédos gerinccsont között, magasság szerint
        let k = 0; while (k < GER.length - 2 && yv > GER[k + 1][0]) k++;
        const u = THREE.MathUtils.clamp((yv - GER[k][0]) / (GER[k + 1][0] - GER[k][0]), 0, 1);
        I.push(GER[k][1], GER[k + 1][1], L, R); W.push(1 - u, u, 0, 0);
        continue;
      }
      const wHk = o.fent === 'mell' ? 1 - (1 - 0.12) * THREE.MathUtils.smoothstep(yv, csipo.y + 0.02, csipo.y - 0.25) : wH, labk = 1 - wHk;
      I.push(H, sL > 0.5 ? L : R, sL > 0.5 ? LL : LR, sL > 0.5 ? R : L);
      const fo = Math.max(sL, 1 - sL), mas = 1 - fo, al = alsoLab * (2 * fo - 1);   // a középvarraton 0: nem szakad
      W.push(wHk, (o.fent === 'mell' ? labk : lab) * fo - (o.fent === 'mell' ? 0 : al), o.fent === 'mell' ? 0 : al, (o.fent === 'mell' ? labk : lab) * mas);
    }
  }
  const NG = gyuruk.length;
  for (let r = 0; r < NG - 1; r++) for (let c = 0; c < NX; c++) {
    const a = r * NX + c, b = r * NX + (c + 1) % NX, d = a + NX, e = b + NX;
    idx.push(a, d, b, b, d, e);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P2), 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(I), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(W), 4));
  g.setIndex(idx);
  return { geo: g, szerep: o.szerep || 'felso', anyag: o.anyag };
}
/** Gombsor (reverenda): apró fekete gombok a mellkas közepén, a nyaktól a derékig. */
function gombsor(S, P, db = 8) {
  const y0 = S.nyug.Neck.p.y - 0.05, y1 = S.nyug.Hips.p.y + 0.08, out = [];
  for (let i = 0; i < db; i++) {
    const y = y0 + (y1 - y0) * i / (db - 1), z = feluletTest(P, 0, y, 1, 0.02);
    if (isFinite(z)) out.push(dg(new THREE.SphereGeometry(0.0055, 8, 5), 'gomb', { pos: [0, y, z + 0.002], skala: [1, 1, 0.6] }));
  }
  return out;
}
/** Papi gallér: fehér gyűrű a nyak tövén, elöl fehér betéttel (reverenda, „klerikus” gallér). */
function papiGaller(S, P) {
  const n = S.nyug.Neck.p, y = n.y - 0.015;
  let r = 0; for (const p of P) if (Math.abs(p.y - y) < 0.012) r = Math.max(r, Math.hypot(p.x, p.z - n.z));
  r = Math.min(Math.max(r, 0.05), 0.085);
  return [
    dg(new THREE.CylinderGeometry(r + 0.004, r + 0.007, 0.03, 24, 1, true), 'gallér', { pos: [0, y + 0.006, n.z] }),
    dg(new THREE.BoxGeometry(0.028, 0.026, 0.005), 'gallér', { pos: [0, y + 0.002, n.z + r + 0.008], rot: [-0.25, 0, 0] }),
  ];
}
/** Kitűző (lagzi-vendég, vőfély): kis szalagcsokor virággal a bal mellen. */
function kituzo(S, P, nagy = 1) {
  const x = 0.085, y = S.nyug.Chest.p.y + 0.07, z = feluletTest(P, x, y, 1) + 0.006;
  if (!isFinite(z)) return [];
  const k = nagy;
  return [
    dg(new THREE.CylinderGeometry(0.02 * k, 0.02 * k, 0.006, 12), 'kituzo', { pos: [x, y, z], rot: [Math.PI / 2, 0, 0] }),
    dg(new THREE.SphereGeometry(0.009 * k, 8, 6), 'kituzo2', { pos: [x, y, z + 0.006] }),
    dg(new THREE.BoxGeometry(0.012 * k, 0.05 * k, 0.003), 'szalag', { pos: [x - 0.008, y - 0.03 * k, z - 0.002], rot: [0, 0, 0.18] }),
    dg(new THREE.BoxGeometry(0.012 * k, 0.05 * k, 0.003), 'szalag2', { pos: [x + 0.008, y - 0.03 * k, z - 0.002], rot: [0, 0, -0.18] }),
  ];
}
// (a háti puska 2026-12-14 óta nem a testhálóba varrt darab: Szereplo._kellekAllit, KELLEK_HELY)
/** Száj: vékony ajakvonal (felső sötétebb, alsó telt), a bőrfelületre simítva — eddig a figuráknak nem volt szája. */
function szaj(S, A, telt = 1) {
  const y = A.orrY - 0.03, w = A.fejX * 0.42, out = [], also = [];
  const N = 14;
  // felső ajak: lapos ív (a szájzugban lejjebb), alsó ajak: telt félhold alatta
  for (let k = 0; k < N; k++) {
    const u0 = k / N * 2 - 1, u1 = (k + 1) / N * 2 - 1;
    const f = u => [u * w, y + 0.0035 * (1 - u * u) - 0.002 * u * u];
    const g = u => [u * w * 0.98, y - 0.0012 - 0.002 * (1 - u * u)];
    const h = u => [u * w * 0.86, y - 0.0012 - (0.0075 * telt) * Math.sqrt(Math.max(0, 1 - u * u))];
    const a = f(u0), b = f(u1), c = g(u0), d = g(u1);
    out.push(a[0], a[1], 0.0016, c[0], c[1], 0.0016, b[0], b[1], 0.0016, b[0], b[1], 0.0016, c[0], c[1], 0.0016, d[0], d[1], 0.0016);
    const e = g(u0), ff = g(u1), gg = h(u0), hh = h(u1);
    also.push(e[0], e[1], 0.0013, gg[0], gg[1], 0.0013, ff[0], ff[1], 0.0013, ff[0], ff[1], 0.0013, gg[0], gg[1], 0.0013, hh[0], hh[1], 0.0013);
  }
  const ra = arr => { for (let i = 0; i < arr.length; i += 3) { const z = feluletZ(A, arr[i], arr[i + 1]); arr[i + 2] = (isFinite(z) ? z : A.orrZ - 0.02) + arr[i + 2]; } return arr; };
  const geo = arr => { const x = new THREE.BufferGeometry(); x.setAttribute('position', new THREE.Float32BufferAttribute(ra(arr), 3)); return x; };
  return [{ geo: geo(out), szerep: 'szaj' }, { geo: geo(also), szerep: 'ajak' }];
}

/** Háromszögszűrés kötési világtérben: csak azok maradnak, amelyek súlypontjára a feltétel igaz. */
function haromszogSzur(S, geo, marad) {
  const pos = geo.attributes.position, ix = geo.index.array, out = [], a = V3(), b = V3(), c = V3();
  for (let t = 0; t < ix.length; t += 3) {
    a.fromBufferAttribute(pos, ix[t]).applyMatrix4(S.bind); b.fromBufferAttribute(pos, ix[t + 1]).applyMatrix4(S.bind); c.fromBufferAttribute(pos, ix[t + 2]).applyMatrix4(S.bind);
    if (marad(a.add(b).add(c).multiplyScalar(1 / 3))) out.push(ix[t], ix[t + 1], ix[t + 2]);
  }
  geo.setIndex(out);
}
const testDb = (forras, ruha) => [...(forras[ruha.resz[0]] || [])].filter(d => ['felso', 'felso2', 'ing', 'melleny'].includes(d.szerep));
/** Töltényheveder (Rambó Feri): átlós sáv a bal vállról a jobb csípőre, a törzs héjaként (a karok nélkül). */
function toltenyFelt(S) {
  const ch = S.nyug.Chest.p, hi = S.nyug.Hips.p, a = new THREE.Vector3(0.17, ch.y + 0.1, 0), b = new THREE.Vector3(-0.17, hi.y + 0.02, 0);
  const d = b.clone().sub(a), L = d.length(); d.normalize();
  return (c, n, tri, db) => {
    for (const o of tri) for (let q = 0; q < 4; q++) if (S.karIdx.has(db.geo.attributes.skinIndex.getComponent(o, q)) && db.geo.attributes.skinWeight.getComponent(o, q) > 0.3) return false;
    const t = (c.x - a.x) * d.x + (c.y - a.y) * d.y; if (t < -0.02 || t > L + 0.02) return false;
    return Math.abs((c.x - a.x) * d.y - (c.y - a.y) * d.x) < 0.028;
  };
}

/** A figura geometriája (gyorsítótárazva: azonos leírású figurák ugyanazt a geometriát kapják). */
function osszerak(S, s) {
  const F = arcParam(s);
  const key = JSON.stringify([s.nem, s.alkat, s.ruha, s.haj, s.bajusz, s.szakall, s.borosta, s.kalap, s.szemuveg, s.kendo, s.melleny, s.szinek, s.kopas, s.kor, s.szoknya, s.kituzo, s.ruz, s.fejpant, s.tolteny, F]);
  if (GEO_CACHE.has(key)) return GEO_CACHE.get(key);
  const ruha = RUHAK[s.nem][s.ruha] || Object.values(RUHAK[s.nem])[0];
  const kendo = !!s.kendo && s.nem === 'n';
  const fejResz = kendo ? KENDO_FEJ : (HAJAK[s.nem][s.haj] || Object.values(HAJAK[s.nem])[0]);
  const pal = paletta(s, ruha);
  const elemek = [], forras = {};
  const szemIdx = S.csontok.length, szemoldokIdx = S.csontok.length + 1;   // a pislogó és a szemöldök-csont
  // M3b 2. kör: arcmorf — a fej részei a torzítatlan fej horgonyaihoz mérve torzulnak, a horgonyok utána újra
  const A0 = S.A0[fejResz + kendo] ||= fejHorgony(S, fejResz, kendo);
  const fejDb = fejTorzit(S, S.reszek[fejResz], A0, F);
  const A = fejHorgony(S, fejResz, kendo, fejDb);
  const szk = s.szoknya ?? ruha.szoknya;
  for (const resz of [...ruha.resz, fejResz]) {
    for (const p of (resz === fejResz ? fejDb : S.reszek[resz]) || []) {
      let szerep = szerepe(S, resz, p.mat, kendo) || 'egyeb';
      if (szerep === '-') continue;
      if (szk?.rejt && resz === ruha.resz[1] && szerep === (szk.szerep || 'felso')) continue;   // a harang váltja
      const geo = p.geo.clone();
      // a rövid férfihaj (Casual2_Head) tarkóján copf ül: kalap alól kilógott (bírálat S2) → a koponyán túli rész le
      if (resz === 'Casual2_Head' && szerep === 'haj') haromszogSzur(S, geo, c => c.z > -0.094);
      // reverenda: az öltöny zakója a derék alatt eltűnik, ott a talár kezdődik (nincs dobozos perem a csípőn)
      if (szk?.kabatVag && resz === ruha.resz[0] && szerep !== 'bor') haromszogSzur(S, geo, c => c.y > S.nyug.Hips.p.y + szk.kabatVag);
      if (resz !== fejResz) alkatTorzit(S, geo, s.alkat, resz === ruha.resz[1] ? 0.86 : 1);
      // a fej szemei a pislogó csontra, a szemöldökök a szemöldök-csontra kerülnek
      if (szerep === 'szem' || szerep === 'szem+' || szerep === 'szemoldok') {
        const pos = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, v = V3();
        // 'szem+' = szem és szemöldök egy anyagban → háromszögenként szétválogatva
        if (szerep === 'szem+') {
          const ix = geo.index.array, fel = [], le = [];
          for (let t = 0; t < ix.length; t += 3) {
            let y = 0; for (let k = 0; k < 3; k++) y += v.fromBufferAttribute(pos, ix[t + k]).applyMatrix4(S.bind).y / 3;
            (y > A.szemY + 0.012 ? fel : le).push(ix[t], ix[t + 1], ix[t + 2]);
          }
          const g2 = geo.clone(); g2.setIndex(fel); geo.setIndex(le);
          for (let i = 0; i < pos.count; i++) { si.setXYZW(i, szemIdx, 0, 0, 0); sw.setXYZW(i, 1, 0, 0, 0); }
          const s2 = g2.attributes.skinIndex, w2 = g2.attributes.skinWeight;
          for (let i = 0; i < pos.count; i++) { s2.setXYZW(i, szemoldokIdx, 0, 0, 0); w2.setXYZW(i, 1, 0, 0, 0); }
          szemoldokJavit(S, g2, 5, F.szemoldok);
          const fh = szemJavit(S, geo, A);
          elemek.push({ geo: g2, szerep: 'szemoldok', szin: p.szin });
          for (const d of fh) elemek.push(merev(S, d, szemIdx));
          continue;
        }
        const ci = szerep === 'szemoldok' ? szemoldokIdx : szemIdx;
        for (let i = 0; i < pos.count; i++) { si.setXYZW(i, ci, 0, 0, 0); sw.setXYZW(i, 1, 0, 0, 0); }
        if (szerep === 'szemoldok') szemoldokJavit(S, geo, S.nem === 'f' ? 6 : 4, F.szemoldok);
        else { for (const d of szemJavit(S, geo, A)) elemek.push(merev(S, d, szemIdx)); continue; }
      }
      const it = { geo, szerep, szin: p.szin };
      elemek.push(it);
      (forras[resz] ||= []).push(it);
    }
  }
  const fejCsont = S.idx.Head;
  // generált rétegek
  if (s.melleny) {
    const torzsTop = S.nyug.Neck.p.y - 0.035, csipoY = S.nyug.Hips.p.y - 0.13, cz = S.nyug.Chest.p.z, mellY = S.nyug.Chest.p.y;
    const testDb = forras[ruha.resz[0]].filter(d => ['felso', 'ing', 'nyakkendo', 'felso2', 'melleny', 'mellenycsik'].includes(d.szerep));
    const h = hej(S, testDb, (c, n, tri, d) => {
      for (const o of tri) for (let q = 0; q < 4; q++) if (S.karIdx.has(d.geo.attributes.skinIndex.getComponent(o, q)) && d.geo.attributes.skinWeight.getComponent(o, q) > 0.42) return false;
      if (c.y > torzsTop || c.y < csipoY) return false;
      if (c.z > cz && c.y > mellY - 0.2 && Math.abs(c.x) < 0.02 + (c.y - (mellY - 0.2)) * 0.3) return false;   // V-kivágás
      return true;
    }, 0.011, 'melleny');
    if (h) elemek.push(h);
  }
  if (ruha.koteny === 'kopeny') {
    // köpeny (ellenőr): a törzs és a comb teljes héja elöl-hátul-oldalt, a nyaktól a térd alá, a karok nélkül
    const nyak = S.nyug.Neck.p.y - 0.05, alj = ruha.kopenyAlj === 'csipo' ? S.nyug.Hips.p.y + 0.035 : ruha.szoknya ? S.nyug.Hips.p.y - 0.05 : S.nyug.LowerLegL.p.y - 0.02;   // a dzseki az ágyék fölött ér véget
    const db = [...(forras[ruha.resz[0]] || []), ...(forras[ruha.resz[1]] || [])].filter(d => ['felso', 'felso2', 'ing', 'also', 'also2'].includes(d.szerep));
    const h = hej(S, db, (c, n, tri, d) => {
      for (const o of tri) for (let q = 0; q < 4; q++) if (S.karIdx.has(d.geo.attributes.skinIndex.getComponent(o, q)) && d.geo.attributes.skinWeight.getComponent(o, q) > 0.42) return false;
      return c.y < nyak && c.y > alj;
    }, (x, y, z) => (ruha.kopenyVastag ?? 0.012) + 0.03 * THREE.MathUtils.smoothstep(-y, -S.nyug.Hips.p.y, -alj), 'koteny');
    if (h) elemek.push(h);
  } else if ((ruha.koteny || s.koteny) && !['Formal_Legs', 'Witch_Legs'].includes(ruha.resz[1])) {
    // nadrágon a kötény egy lap (eddig a héj a két nadrágszárra tapadt, és barna rövidnadrágnak látszott)
    const h = kotenyLap(S, [...(forras[ruha.resz[0]] || []), ...(forras[ruha.resz[1]] || [])]);
    if (h) elemek.push(h);
  } else if (ruha.koteny || s.koteny) {
    const derek = S.nyug.Abdomen.p.y + 0.02, terd = S.nyug.LowerLegL.p.y + 0.08, cz = S.nyug.Hips.p.z;
    const db = [...(forras[ruha.resz[0]] || []), ...(forras[ruha.resz[1]] || [])].filter(d => d.szerep === 'felso' || d.szerep === 'also');
    const h = hej(S, db, (c, n) => c.y < derek && c.y > terd && c.z > cz + 0.02 && n.z > 0.15 && Math.abs(c.x) < 0.15, 0.009, 'koteny');
    if (h) elemek.push(h);
  }
  // M3b: harang-szoknya (reverenda, menyasszonyi ruha, köpeny alja, fellépő ruha), gallér, kitűző, puska a háton
  const tp = (szk || ruha.galler || s.kituzo || ruha.kituzo || ruha.gombsor) ? testPontok(S, [...(forras[ruha.resz[0]] || []), ...(forras[ruha.resz[1]] || [])]) : null;
  if (szk) elemek.push(harang(S, tp, szk));
  if (ruha.galler === 'papi') for (const d of papiGaller(S, tp)) elemek.push(merev(S, d, S.idx.Neck));
  if (ruha.gombsor) for (const d of gombsor(S, tp)) elemek.push(merev(S, d, S.idx.Chest));
  if (s.kituzo || ruha.kituzo) for (const d of kituzo(S, tp, s.kituzo === 'nagy' ? 1.4 : 1)) elemek.push(merev(S, d, S.idx.Chest));
  // a háti puska külön háló a mellkas-csonton (Szereplo.kellek), hogy kézbe vehető legyen — nem varrjuk a testbe
  if (s.tolteny) { const h = hej(S, testDb(forras, ruha), toltenyFelt(S), 0.009, 'szij'); if (h) { h.minta = ['petty', 0xc8a040]; h.anyag = 'bor_cipo'; elemek.push(h); } }
  // bő szár (mackó, melegítő): a nadrágszár a láb tengelyétől sugárirányban kifelé, a térd alatt jobban (lóg)
  if (ruha.boseg) {
    const v = V3(), c = V3();
    for (const d of forras[ruha.resz[1]] || []) {
      if (d.szerep !== 'also' && d.szerep !== 'also2') continue;
      const pos = d.geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(S.bind);
        const o = v.x > 0 ? 'L' : 'R', fent = S.nyug['UpperLeg' + o].p, lent = S.nyug['Foot' + o].p;
        if (v.y > fent.y + 0.02 || v.y < lent.y + 0.04) continue;
        const t = (fent.y - v.y) / (fent.y - lent.y);
        c.lerpVectors(fent, lent, t);
        const dx = v.x - c.x, dz = v.z - c.z, r = Math.hypot(dx, dz) || 1;
        const k = ruha.boseg * (0.45 + 0.75 * THREE.MathUtils.smoothstep(t, 0.2, 0.75)) * (1 - THREE.MathUtils.smoothstep(t, 0.9, 1.0) * 0.6);
        v.x += dx / r * k; v.z += dz / r * k;
        v.applyMatrix4(S.bindInv); pos.setXYZ(i, v.x, v.y, v.z);
      }
    }
  }
  // kinyúlt térd (mackó): a nadrág elöl a térdnél kidudorodik
  if (ruha.terd) {
    const ty = S.nyug.LowerLegL.p.y, v = V3();
    for (const d of forras[ruha.resz[1]] || []) {
      if (d.szerep !== 'also') continue;
      const pos = d.geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(S.bind);
        const lz = v.x > 0 ? S.nyug.LowerLegL.p.z : S.nyug.LowerLegR.p.z;
        if (v.z < lz - 0.01) continue;
        const w = Math.exp(-((v.y - ty) ** 2) / (2 * 0.06 ** 2)) * THREE.MathUtils.smoothstep(v.z - lz, -0.01, 0.05);
        v.z += ruha.terd * w; v.applyMatrix4(S.bindInv); pos.setXYZ(i, v.x, v.y, v.z);
      }
    }
  }
  if (kendo) for (const d of KI.kendocsomo(A)) elemek.push(merev(S, d, fejCsont));
  const tetoDb = s.kalap === 'svajci' ? KI.svajcisapka(A) : s.kalap === 'kalap' ? KI.kalap(A) : s.kalap === 'tanyer' ? KI.tanyersapka(A)
    : s.kalap === 'barett' ? KI.barett(A) : s.kalap === 'vadasz' ? KI.vadaszkalap(A) : s.kalap === 'halo' ? KI.hajhalo(A) : s.kalap === 'baseball' ? KI.baseball(A)
    : s.kalap === 'sisak' ? KI.tuzoltosisak(A) : s.kalap === 'bokretas' ? KI.bokretasKalap(A) : s.kalap === 'koszoru' ? KI.menyasszonyiKoszoru(A) : [];
  for (const d of tetoDb) elemek.push(merev(S, d, fejCsont));
  // bajusz és szakáll: a (torzított) arcbőr héja (arc.js), a szélén 0-ra vékonyodva
  const borFej = (forras[fejResz] || []).filter(d => d.szerep === 'bor');
  for (const m of szorzet(A, s.bajusz, s.szakall)) {
    const h = hej(S, borFej, (p, n) => m.f(p, n) > 0.03, (x, y, z, n) => m.vastag * Math.pow(Math.max(0, m.f(V3().set(x, y, z), n)), 0.9), m.szerep);
    if (h) { h.anyag = 'haj'; elemek.push(h); }
  }
  // fejpánt (Rambó Feri): a homlok körüli sáv héja a bőrön és a hajon
  if (s.fejpant) {
    const db = (forras[fejResz] || []).filter(d => d.szerep === 'bor' || d.szerep === 'haj');
    const y0 = A.szemY + 0.03, h = hej(S, db, p => Math.abs(p.y - (y0 + 0.012 * (A.kozepZ - p.z) / 0.1)) < 0.011, 0.005, 'fejpant');
    if (h) { h.anyag = 'pamut'; elemek.push(h); }
    for (const sx of [-1, 1]) elemek.push(merev(S, { geo: dg(new THREE.BoxGeometry(0.02, 0.13, 0.004), 'fejpant', { pos: [sx * 0.022, y0 - 0.05, A.hatZ - 0.012], rot: [0.25, 0, sx * 0.25] }).geo, szerep: 'fejpant' }, fejCsont));
  }
  if (s.szemuveg) for (const d of KI.szemuveg(A, s.szemuveg === 'nap')) elemek.push(merev(S, d, fejCsont));
  if (s.fatyol) for (const d of KI.fatyol(A)) elemek.push(merev(S, d, fejCsont));
  // a száj (M3b): minden arcra; a bajusz alatta marad
  if (s.szaj !== false) for (const d of szaj(S, A, s.nem === 'n' ? 1.15 : 0.9)) elemek.push(merev(S, d, fejCsont));
  const pir = { orrY: A.orrY, orrZ: A.orrZ, fejX: A.fejX, k: s.pir ?? (s.kor === 'idos' ? 0.8 : s.kor === 'kozep' ? 0.5 : 0.25) };
  const bor = s.borosta ? { f: borostaMezo(A), k: s.borosta === true ? 0.55 : s.borosta, szin: new THREE.Color(pal.bajusz) } : null;
  for (const e of elemek) { if (e.szerep === 'bor') { e.pir = pir; e.borosta = bor; } szinez(S, e, pal, ruha, s.kopas, s.seed ?? 1); }
  const sajat = []; for (const e of elemek) { const n = e.geo.attributes.position.count; for (let i = 0; i < n; i++) sajat.push(!!e.sajat); }
  for (const e of elemek) for (const k of Object.keys(e.geo.attributes)) if (!['position', 'normal', 'skinIndex', 'skinWeight', 'color', 'kp', 'kn', 'jel', 'szin2'].includes(k)) e.geo.deleteAttribute(k);
  const geo = mergeGeometries(elemek.map(e => e.geo), false);
  varratSimit(geo, sajat);
  for (const e of elemek) e.geo.dispose();
  geo.computeBoundingBox();
  // hátpánt (a háti puska két rögzítési pontja): a test (kabáttal, mellénnyel együtt) leghátsó pontja a bal lapocka
  // és a jobb csípő fölött — a puska ezekhez simul (Szereplo._kellekAllit)
  const hatMin = (x0, y0, r) => { const kp = geo.attributes.kp; let z = Infinity;
    for (let i = 0; i < kp.count; i++) if (Math.abs(kp.getX(i) - x0) < r && Math.abs(kp.getY(i) - y0) < r && kp.getZ(i) < S.nyug.Chest.p.z) z = Math.min(z, kp.getZ(i));
    return isFinite(z) ? z : S.nyug.Chest.p.z - 0.12; };
  const PANT = { f: [0.13, S.nyug.Chest.p.y + 0.06], a: [-0.14, S.nyug.Hips.p.y + 0.03] };
  const hatF = hatMin(PANT.f[0], PANT.f[1], 0.05), hatA = hatMin(PANT.a[0], PANT.a[1], 0.05);
  // két közbülső pont (has- és törzscsonton): hajláskor a hát domború, a két végpont közti egyenes belevágna — ezek
  // kifelé tolják a puskát (Szereplo._kellekAllit)
  const kozep = [[1 / 3, 'Abdomen'], [2 / 3, 'Torso']].map(([t, cs]) => { const x = PANT.a[0] + (PANT.f[0] - PANT.a[0]) * t, y = PANT.a[1] + (PANT.f[1] - PANT.a[1]) * t; return [x, y, hatMin(x, y, 0.04), cs]; });
  const hatZ = Math.min(hatF, hatA);
  const out = { geo, A, hatZ, pant: { f: [...PANT.f, hatF], a: [...PANT.a, hatA], kozep } };
  GEO_CACHE.set(key, out);
  return out;
}

// ------------------------------------------------------------------ a figura
const tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpM = new THREE.Matrix4();

export class Szereplo {
  /** A kamera (vagy a játékos) helye: ehhez mér a távolsági animáció-ritkítás. */
  static kamera = null;
  static stat = { frissitett: 0 };

  constructor(be) {
    const s = this.spec = teljesSpec(be);
    const S = this.S = SABLON[s.nem];
    if (!S) throw new Error('szereplokBetolt() előbb kell');
    const { geo, A, hatZ, pant } = osszerak(S, s);
    this.A = A; this.hatZ = hatZ; this.pant = pant;
    // csontváz-klón (hálók nélkül)
    this.obj = new THREE.Group(); this.obj.name = 'szereplo:' + (typeof be === 'string' ? be : s.nev || '');
    const arm = new THREE.Object3D();
    S.arm.matrixWorld.decompose(arm.position, arm.quaternion, arm.scale);
    const tpl = S.arm.children.find(c => c.isBone);
    const gyoker = tpl.clone(true); arm.add(gyoker);
    this.belso = new THREE.Group(); this.belso.add(arm); this.obj.add(this.belso);
    this.belso.scale.setScalar(s.magassag);
    const cs = {}; gyoker.traverse(o => { if (o.isBone) cs[o.name] = o; });
    this.cs = cs;
    const bones = S.csontok.map(n => cs[n]);
    const inv = S.skel.boneInverses.map(m => m.clone());
    // pislogó (szem) és szemöldök csont: a fejcsont gyerekei, nyugalomban a világtengelyekhez igazítva
    const extra = (nev, p) => {
      const b = new THREE.Bone(); b.name = nev;
      const hw = S.nyug.Head.m, s0 = S.nyug.Head.s;
      const want = new THREE.Matrix4().compose(p, new THREE.Quaternion(), new THREE.Vector3(s0, s0, s0));
      const loc = hw.clone().invert().multiply(want);
      loc.decompose(b.position, b.quaternion, b.scale);
      cs.Head.add(b); bones.push(b); inv.push(want.clone().invert().multiply(S.bind));
      b.userData.nyug = { p: b.position.clone(), s: b.scale.clone(), fel: new THREE.Vector3(0, 1, 0).applyQuaternion(S.nyug.Head.q.clone().invert()).multiplyScalar(1 / s0) };
      return b;
    };
    this.pislogo = extra('Pislogo', new THREE.Vector3(0, A.szemY, A.szemZ));
    this.szemoldok = extra('Szemoldok', new THREE.Vector3(0, A.szemY + 0.02, A.szemZ));
    // M3b 2. kör: testarány csontokkal (a klipek csak forgatnak, ezért megmarad): vállszélesség, fej- és kézméret
    const T = this.test = testParam(s);
    for (const o of ['L', 'R']) { cs['Shoulder' + o].position.addScaledVector(S.vall[o], T.vall); cs['Wrist' + o].scale.multiplyScalar(T.kez); }
    cs.Head.scale.multiplyScalar(T.fej);
    this.skel = new THREE.Skeleton(bones, inv);
    const mesh = this.mesh = new THREE.SkinnedMesh(geo, ANYAG);
    mesh.castShadow = true; mesh.receiveShadow = true;
    arm.add(mesh);
    mesh.bind(this.skel, S.kotes);
    // befoglaló gömb: a kötési dobozból, bővítve (karok fel, ülés) — a csontokhoz igazított számítás helyett
    const bb = geo.boundingBox;
    mesh.boundingSphere = new THREE.Sphere(bb.getCenter(new THREE.Vector3()), bb.getSize(new THREE.Vector3()).length() * 0.62);
    mesh.frustumCulled = true;
    this.mixer = new THREE.AnimationMixer(gyoker);
    this.mixer.addEventListener('finished', e => { if (e.action === this.akt && this._utana) { const u = this._utana; this._utana = null; const cb = this._kesz; this._kesz = null; this.anim(u); cb?.(); } });
    this.akt = null; this.alap = 'all'; this._acc = 0; this._lepes = 0; this._tiszta = new Map(); this._tisztaP = new Map();
    this.bicikli = null;
    this.korSeb = s.kor === 'idos' ? 0.86 : s.kor === 'fiatal' ? 1.04 : 1;
    this.gornyed = s.kor === 'idos' ? 1 : 0;
    this.nezCel = null; this.nezYaw = 0; this.nezPitch = 0;
    this.pislogT = 1 + Math.random() * 3; this.pislogD = 0;
    this.szemoldokCel = 0; this.szemoldokAll = 0;
    // régi API
    this.obj.userData.szereplo = this;
    this.obj.userData.anim = n => this.anim(n);
    this.obj.userData.mixer = { update: dt => this.update(dt) };
    // típusonként jellemző alapállás (sziluett: a sofőr csípőre tett kézzel, a tűzoltó karba tett kézzel, a vadász
    // két kézben a puskával); az explicit anim('all') a közös állást adja
    this.allo = s.allo && this.S.klipek[s.allo] ? s.allo : 'all';
    this.anim(this.allo);
    this.mixer.update(Math.random() * 2);
    if (s.kellek === 'irotabla') this.fog(KI.irotabla(), 'L', { poz: [0.02, -0.1, 0.05], rot: [-0.3, 0.3, 0.1] });
    // M3b 2. kör: a vőfély botja és a vadász puskája kellék-rögzítéssel (Szereplo._kellekAllit): a fogáspont a tenyér
    // közepe, a hely klipenként kézben / háton / a másik kézben / a földön (KELLEK_HELY) — eddig a csuklón fix
    // eltolással lógott, és átment a fejen, a törzsön, a földön (bírálat S2). Egy puska van, sosem kettő.
    this.kellek = null; this.kellekHelyKert = 'auto';
    if (s.kellek === 'puska' || s.puskaHaton) this._kellekBe('puska', KI.puska());
    if (s.kellek === 'vofelybot') this._kellekBe('vofelybot', KI.vofelyBot());
  }

  /** Animáció váltása áttűnéssel. o: {atmenet, sebesseg (szorzó), ujra, utana (egyszeri után), kesz()} */
  anim(nev, o = {}) {
    nev = ALIAS[nev] || nev;
    // a puskás figura a mozgásklipek rétegzett változatát kapja (a puska két kézben marad)
    if (this.kellek?.tipus === 'puska' && this.S.klipek[nev + '_puska'] && this.kellekHelyKert !== 'fold') nev += '_puska';
    const S = this.S, clip = S.klipek[nev];
    if (!clip) return false;
    const act = this.mixer.clipAction(clip);
    const egyszeri = S.egyszeri.has(nev);
    if (this.akt === act && !o.ujra) { if (o.sebesseg) act.timeScale = o.sebesseg * this.korSeb; return true; }
    act.reset();
    act.setLoop(egyszeri ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    act.clampWhenFinished = egyszeri;
    act.timeScale = (o.sebesseg ?? 1) * this.korSeb;
    if (o.fazis != null && !egyszeri) act.time = (o.fazis % 1) * clip.duration;   // ne egy ütemben ácsorogjon a tér
    const t = o.atmenet ?? (nev === 'ijedt' ? 0.12 : 0.28);
    act.fadeIn(t).play();
    if (this.akt) this.akt.fadeOut(t);
    this.akt = act; this.aktNev = nev;
    if (egyszeri) { this._utana = o.utana || this.alap; this._kesz = o.kesz || null; } else { this.alap = nev; this._utana = null; }
    this.szemoldokCel = nev === 'ijedt' ? 1 : nev === 'szid' ? -1 : nev === 'orul' || nev === 'integet' ? 0.5 : 0;
    return true;
  }
  /** Haladás sebesség szerint (m/s): áll / sétál / fut, a lépésritmus a sebességhez igazítva (nincs csúszó láb). */
  halad(v) {
    const m = this.S.meta.seb || {};
    if (v < 0.08) return this.anim(this.alap === 'setal' || this.alap === 'fut' ? this.allo : this.alap);
    if (v < 2.6) return this.anim('setal', { sebesseg: v / (m.setal || 1.1) / this.korSeb });
    return this.anim('fut', { sebesseg: v / (m.fut || 3.2) / this.korSeb });
  }
  /** A fej a célpont felé fordul (Vector3 vagy Object3D; null: előre). */
  nez(cel) { this.nezCel = cel; }
  /** Kellék a kézbe ('R' jobb, 'L' bal). poz/rot: a csukló terében, méterben/radiánban. */
  fog(obj, oldal = 'R', { poz = [0, -0.06, 0.03], rot = [0, 0, 0] } = {}) {
    const w = this.cs['Wrist' + oldal];
    this.elenged(oldal);
    const h = new THREE.Group(); h.name = 'kez' + oldal;
    const s0 = this.S.nyug['Wrist' + oldal].s * (this.test?.kez ?? 1);   // a kisebb kéz ne zsugorítsa a kelléket
    // a tartó a csukló nyugalmi világforgatását kiegyenlíti → a kellék nyugalomban függőleges
    h.quaternion.copy(this.S.nyug['Wrist' + oldal].q).invert();
    h.scale.setScalar(1 / s0);
    const inner = new THREE.Group(); inner.position.set(...poz); inner.rotation.set(...rot); inner.add(obj); h.add(inner);
    w.add(h); this['kez' + oldal] = h;
    obj.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return obj;
  }
  elenged(oldal = 'R') { const h = this['kez' + oldal]; if (h) { h.removeFromParent(); this['kez' + oldal] = null; } }

  /** Kellék a rögzítőbe: 'puska' (kézben két kézzel / a háton) vagy 'vofelybot' (függőleges bot a tenyéren át). */
  _kellekBe(tipus, obj) {
    if (this.kellek) this.kellek.obj.removeFromParent();
    obj.traverse(o => { if (o.isMesh) o.castShadow = true; });
    obj.matrixAutoUpdate = false;
    this.obj.add(obj);
    this.kellek = { tipus, obj, hely: null, fogo: [] };
  }
  /** A kellék helye: 'auto' (klipenként, KELLEK_HELY), 'kez', 'hat' (puska), 'R' / 'L' / 'fold' (bot). */
  kellekHely(h = 'auto') { this.kellekHelyKert = h; }
  /** A mérőeszköznek és a jeleneteknek: a kéz(ek)ben/háton lévő kellékek és a fogó kezek. */
  kellekObjektumok() { return [this.kellek?.obj, this.kezR, this.kezL].filter(Boolean); }
  kellekFogo() { return [...(this.kellek?.fogo || []), ...(this.kezR ? ['R'] : []), ...(this.kezL ? ['L'] : [])]; }
  /** A tenyér közepe világtérben (o: 'R' | 'L') — a jelenetek ehhez igazíthatják a kézben vitt kelléket. */
  tenyerPont(o = 'R', ki = new THREE.Vector3()) { this.obj.updateWorldMatrix(true, true); return this._tenyer(o, ki); }
  /** Rongybaba / halál: a kézben és a rögzítőben lévő kellékek leválnak, és a kéz mellé a földre fekszenek (a jelenet
   *  gyerekei lesznek, a figura többé nem mozgatja őket). Visszaadja a letett tárgyakat. Hívja a rongybaba indítása. */
  kellekLeejt(talajY = null) {
    const szulo = this.obj.parent; if (!szulo) return [];
    this.obj.updateWorldMatrix(true, true);
    const ty = talajY ?? this.obj.matrixWorld.elements[13], ry = Math.atan2(this.obj.matrixWorld.elements[8], this.obj.matrixWorld.elements[10]);
    const le = [], p = new THREE.Vector3();
    const fektet = (o, hossz, vast) => {
      o.getWorldPosition(p); o.removeFromParent(); o.matrixAutoUpdate = true;
      // hossz: a tárgy hossztengelye ('y' a bot, 'z' a puska); fekve vízszintes, a figura irányára ferdén
      o.position.set(p.x, ty + vast, p.z);
      if (hossz === 'y') o.rotation.set(Math.PI / 2, ry + 0.7, 0, 'YXZ'); else o.rotation.set(0, ry + 0.7, Math.PI / 2, 'YXZ');
      o.updateMatrix(); szulo.add(o); le.push(o);
    };
    if (this.kellek) { fektet(this.kellek.obj, this.kellek.tipus === 'puska' ? 'z' : 'y', this.kellek.tipus === 'puska' ? 0.026 : 0.05); this.kellek = null; }   // a bot szalagcsokra 4,7 cm-re nyúlik
    for (const o of ['R', 'L']) { const h = this['kez' + o]; if (!h) continue; const t = h.children[0]?.children[0]; if (t) fektet(t, 'y', 0.03); h.removeFromParent(); this['kez' + o] = null; }
    return le;
  }
  _tenyer(o, ki = new THREE.Vector3()) { return this.cs['Wrist' + o].localToWorld(ki.copy(this.S.kez[o].tenyer)); }
  _kellekAllit() {
    const K = this.kellek; if (!K) return;
    const tabla = KELLEK_HELY[K.tipus], kert = this.kellekHelyKert;
    let hely = kert !== 'auto' ? kert : (tabla[this.aktNev] ?? tabla._);
    this.obj.updateWorldMatrix(true, true);
    const inv = _km.copy(this.obj.matrixWorld).invert(), M = _km2;
    const sk = this.belso.scale.x;
    if (K.tipus === 'puska') {
      if (hely === 'kez' || hely === 'fent') {
        const cs = this.cs;
        if (hely === 'fent') {
          // magas tartás (futás, lopakodás): a jobb kéz IK-val a mellkas elé, hogy a tus a combok fölött fusson
          cs.Chest.updateWorldMatrix(true, false);
          _km3.copy(cs.Chest.matrixWorld).multiply(_km4.copy(this.S.nyug.Chest.m).invert());
          const cel = _kv4.set(-0.12, this.S.nyug.Chest.p.y - 0.17, this.S.nyug.Chest.p.z + 0.3).applyMatrix4(_km3);
          cs.LowerArmR.updateWorldMatrix(true, true);
          const vegR = cs.LowerArmR.worldToLocal(this._tenyer('R', new THREE.Vector3()));
          this._ik(cs.UpperArmR, cs.LowerArmR, vegR, cel, _kv5.set(-1, -0.6, -0.2).transformDirection(_km3));
          cs.WristR.updateWorldMatrix(true, false);
        }
        // a markolat a jobb tenyérben, a cső a bal tenyér felé; a bal kéz IK-val az agyra (0,30–0,48 m-re)
        const pR = this._tenyer('R', _kv1), pL = this._tenyer('L', _kv2);
        const dir = _kv3.subVectors(pL, pR); let d = dir.length(); dir.normalize();
        const dCel = THREE.MathUtils.clamp(d, 0.3 * sk, 0.48 * sk);
        if (Math.abs(d - dCel) > 0.01) {
          const cel = _kv4.copy(pR).addScaledVector(dir, dCel);
          // a tenyér a csukló-lánc vége: a cél a tenyérpont, a lánc vége a tenyér a LowerArm terében
          cs.LowerArmL.updateWorldMatrix(true, true);
          const vegL = cs.LowerArmL.worldToLocal(this._tenyer('L', new THREE.Vector3()));
          this._ik(cs.UpperArmL, cs.LowerArmL, vegL, cel, _kv5.set(0, -1, 0));
          cs.WristL.updateWorldMatrix(true, false);
        }
        const up = _kv4.set(0, 1, 0).addScaledVector(dir, -dir.y); if (up.lengthSq() < 1e-4) up.set(0, 0, 1); up.normalize();
        const x = _kv5.crossVectors(up, dir).normalize();
        // a puska 3,5 cm-rel a test elé (a mellkas előre-irányába): a tus nem súrolja a combot és az alkart
        cs.Chest.updateWorldMatrix(true, false);
        pR.addScaledVector(_kv6.set(0, 0, 1).transformDirection(_km3.copy(cs.Chest.matrixWorld).multiply(_km4.copy(this.S.nyug.Chest.m).invert())), 0.035 * sk);
        M.makeBasis(x, up, dir).setPosition(pR); M.scale(_kv6.setScalar(sk));
        K.fogo = ['R', 'L'];
      } else {
        // (a háti puska 2026-12-15-én kikerült: lásd KELLEK_HELY)
        // a földön, a figura jobbján, tussal lefelé, a cső a test felé dől (a kar gesztikulál: telefon, integetés, karba)
        M.compose(_kv1.set(-0.6, 0.39, 0.2), _kq.setFromEuler(_ke.set(-Math.PI / 2 + 0.05, 0, 0.1)), _kv6.setScalar(1)).premultiply(this.obj.matrixWorld);
        K.fogo = [];
      }
    }
    if (K.tipus === 'puska') { K.hely = hely; K.obj.matrix.multiplyMatrices(inv, M); K.obj.matrixWorldNeedsUpdate = true; return; }
    {
      // a bot: függőleges (6°-kal kifelé dől), a tenyéren át; a vége legalább 2 cm-re a talaj fölött
      const dol = hely === 'Rk' ? -0.32 : 0; if (hely === 'Rk') hely = 'R';   // Rk: futáskor a bot teteje kifelé dől (a fejtől el)
      if (hely === 'R' || hely === 'L') {
        const p = this._tenyer(hely, _kv1), up = _kv4.set(dol, 1, 0.05).transformDirection(this.obj.matrixWorld);
        p.addScaledVector(_kv2.set(hely === 'R' ? -1 : 1, 0, 0).transformDirection(this.obj.matrixWorld), 0.03 * sk);   // a bot a tenyér külső felén
        const talaj = this.obj.matrixWorld.elements[13];
        let lent = p.y - 0.8 * sk; if (lent < talaj + 0.02) lent = talaj + 0.02;
        p.addScaledVector(up, (lent - p.y) / up.y + 0.725 * sk);   // a bot origója a közepe (1,45 m)
        const x = _kv5.set(1, 0, 0).transformDirection(this.obj.matrixWorld); const z = _kv3.crossVectors(x, up).normalize(); x.crossVectors(up, z);
        M.makeBasis(x, up, z).setPosition(p); M.scale(_kv6.setScalar(sk));
        K.fogo = [hely];
      } else {
        // a földön, a figura jobbján, a testnek dőlve (karba tett kéz, cipelés, taps)
        M.compose(_kv1.set(-0.42, 0.745, 0.12), _kq.setFromEuler(_ke.set(0, 0, 0.1)), _kv6.setScalar(1)).premultiply(this.obj.matrixWorld);
        K.fogo = [];
      }
    }
    K.hely = hely;
    K.obj.matrix.multiplyMatrices(inv, M); K.obj.matrixWorldNeedsUpdate = true;
  }
  /** Ujjak: lazán zárt kéz, a kelléket fogó kéz ökölben (a klip ujjmozgása fölé, csak közelről). */
  _ujjak() {
    const fog = { R: false, L: false };
    for (const o of this.kellekFogo()) fog[o] = true;
    for (const n in this.S.ujj) {
      const u = this.S.ujj[n], b = this.cs[n]; if (!b) continue;
      const f = fog[n.slice(-1)], t = UJJ[u.f];
      const a = (f ? t.fog : t.laza)[u.k - 1] * (t.m ?? 1); if (!a) continue;
      if (!this._tiszta.has(b)) this._tiszta.set(b, b.quaternion.clone());
      b.quaternion.multiply(tmpQ.setFromAxisAngle(u.ax, a));
    }
  }

  update(dt) {
    // távolsági ritkítás: közel minden képkocka, 30 m-en túl minden 2., 60-on túl minden 4., 110-en túl minden 8.
    let lepes = 1, tav = 0;
    if (Szereplo.kamera) { this.obj.getWorldPosition(tmpV); tav = tmpV.distanceTo(Szereplo.kamera); lepes = tav < 30 ? 1 : tav < 60 ? 2 : tav < 110 ? 4 : 8; }
    this._acc += dt;
    if (++this._lepes < lepes) return;
    this._lepes = 0;
    const d = this._acc; this._acc = 0;
    // a mixer csak változáskor ír a csontra → az előző képkocka rárakott forgatásait előbb visszavesszük
    for (const [b, q] of this._tiszta) b.quaternion.copy(q);
    this._tiszta.clear();
    for (const [b, p] of this._tisztaP) b.position.copy(p);
    this._tisztaP.clear();
    this.mixer.update(d);
    Szereplo.stat.frissitett++;
    const kozel = tav < 35;
    this._utolso(d, kozel);
  }
  _utolso(dt, kozel) {
    const S = this.S, cs = this.cs, T = S.tengely;
    const fordit = (n, ax, a) => {
      if (!a) return;
      const b = cs[n];
      if (!this._tiszta.has(b)) this._tiszta.set(b, b.quaternion.clone());
      b.quaternion.multiply(tmpQ.setFromAxisAngle(T[n][ax], a));
    };
    // idős tartás: görnyedt hát, előreeső nyak, a fej felemelve, hogy előre nézzen
    if (this.gornyed && this.aktNev !== 'ul' && this.aktNev !== 'ul_beszel') {
      fordit('Abdomen', 'x', 0.08 * this.gornyed); fordit('Chest', 'x', 0.24 * this.gornyed); fordit('Neck', 'x', 0.2 * this.gornyed); fordit('Head', 'x', -0.3 * this.gornyed);
    }
    // fej a célpont felé
    let yaw = 0, pitch = 0;
    if (this.nezCel && kozel) {
      const p = this.nezCel.isObject3D ? this.nezCel.getWorldPosition(tmpV) : tmpV.copy(this.nezCel);
      this.obj.worldToLocal(p);
      const fejY = 1.6 * this.spec.magassag;
      yaw = Math.atan2(p.x, p.z); pitch = Math.atan2(p.y - fejY, Math.hypot(p.x, p.z));
      if (Math.abs(yaw) > 1.9) yaw = 0;     // mögötte: nem tekergeti ki a nyakát
      yaw = THREE.MathUtils.clamp(yaw, -1.2, 1.2); pitch = THREE.MathUtils.clamp(pitch, -0.35, 0.45);
    }
    const k = Math.min(1, dt * 5);
    this.nezYaw += (yaw - this.nezYaw) * k; this.nezPitch += (pitch - this.nezPitch) * k;
    if (Math.abs(this.nezYaw) > 1e-3 || Math.abs(this.nezPitch) > 1e-3) {
      fordit('Neck', 'y', this.nezYaw * 0.4); fordit('Head', 'y', this.nezYaw * 0.6);
      fordit('Head', 'x', -this.nezPitch * 0.7); fordit('Neck', 'x', -this.nezPitch * 0.3);
    }
    if (this.kellek) this._kellekAllit();
    if (!kozel) return;
    this._ujjak();
    if (this.bicikli) this._kerekpar();
    // pislogás: 2–6 mp-enként, 0,13 mp
    this.pislogT -= dt;
    if (this.pislogT <= 0) { this.pislogD = 0.13; this.pislogT = 2 + Math.random() * 4; if (Math.random() < 0.15) this.pislogT = 0.25; }
    const pn = this.pislogo.userData.nyug;
    if (this.pislogD > 0) { this.pislogD -= dt; this.pislogo.scale.set(pn.s.x, pn.s.y * 0.12, pn.s.z); }
    else this.pislogo.scale.copy(pn.s);
    // szemöldök: ijedtnél fel, szidásnál le
    this.szemoldokAll += (this.szemoldokCel - this.szemoldokAll) * Math.min(1, dt * 8);
    const sn = this.szemoldok.userData.nyug;
    this.szemoldok.position.copy(sn.p).addScaledVector(sn.fel, this.szemoldokAll * 0.007);
  }
  /** Kerékpárra ül (jatekos.ulj) vagy leszáll (null). A 'vezet' klip csak az alapállás: a lábfej a pedálon kering,
   *  a kéz a markolaton marad (a kormánnyal fordul), a törzs a pedálütemre billeg. v: a Jarmu (m.pedalok, m.fogas). */
  kerekparra(v) { this.bicikli = v?.m?.pedalok && v.m.fogas ? v : null; }

  /** A kerékpáros póz a klip fölé (2026-11-25; tulajdonos: „az intróban is mozdulatlanok vagyunk a kerékpáron”).
   *  Kétcsontos IK a világtérben: comb–lábszár a pedál fölötti bokapontra, felkar–alkar a markolat mögötti
   *  csuklópontra; a térd előre-kifelé, a könyök lefelé-kifelé hajlik. A hajtókar a jarmu.js pedal-szögével forog. */
  _kerekpar() {
    const v = this.bicikli, m = v.m, cs = this.cs;
    v.test.updateWorldMatrix(true, false);
    const bq = v.test.getWorldQuaternion(_kq);
    const B = (x, y, z, ki = new THREE.Vector3()) => ki.set(x, y, z).applyQuaternion(bq);   // a bicikli tengelyei → világ
    const ph = v.pedal || 0, s = THREE.MathUtils.clamp((v.seb || 0) / 2.5, 0, 1);
    // törzs: annyira dől előre a derékból, hogy a váll a markolat karnyújtásnyi körébe kerüljön (a 'vezet' klip
    // autós ülése egyenes hátú: a kéz 0,44 m-re maradt a markolattól); a fej visszabillen, hogy előre nézzen
    const dol = this._kpDoles = this._dolesKormanyhoz(B(1, 0, 0, new THREE.Vector3()));
    this._vilagForgat(cs.Abdomen, B(1, 0, 0, _ka), dol);
    this._vilagForgat(cs.Neck, B(1, 0, 0, _ka), -dol * 0.35);
    this._vilagForgat(cs.Head, B(1, 0, 0, _ka), -dol * 0.45);
    // a pedálütemre váll-billegés és csípőfordulás, a fej a kanyarba néz
    this._vilagForgat(cs.Chest, B(0, 0, 1, _ka), K.billeg * s * Math.sin(ph));
    this._vilagForgat(cs.Abdomen, B(0, 1, 0, _ka), K.csavar * s * Math.sin(ph));
    this._vilagForgat(cs.Head, B(0, 1, 0, _ka), (v.korm || 0) * 0.7);
    // lábak: a boka a pedál fölött, kissé mögötte; a lábfej a pedállal együtt billen (ankling)
    for (const o of ['L', 'R']) {
      const ped = m.pedalok[o], lab = cs['LowerLeg' + o], comb = cs['UpperLeg' + o], fej = cs['Foot' + o];
      if (!ped || !lab || !comb || !fej) continue;
      const fejW = fej.getWorldPosition(_kb);
      lab.updateWorldMatrix(true, false);
      const vegL = lab.worldToLocal(fejW.clone());
      const cel = ped.getWorldPosition(_kc).add(B(0, K.bokaFel, -K.bokaHatra, _ka));
      const sx = o === 'L' ? 1 : -1;
      this._ik(comb, lab, vegL, cel, B(sx * 0.15, 0.25, 1, _kd));
      // a lábfej a lábszár végére (a Quaternius-vázban a Foot a Root gyereke), talppal a pedálra
      lab.updateWorldMatrix(true, false);
      const veg = lab.localToWorld(vegL);
      fej.parent.updateWorldMatrix(true, false);
      if (!this._tisztaP.has(fej)) this._tisztaP.set(fej, fej.position.clone());
      fej.position.copy(fej.parent.worldToLocal(veg));
      const fazis = ph + (o === 'L' ? 0 : Math.PI);
      const cel_q = this.obj.getWorldQuaternion(_kq2).multiply(this.S.nyug['Foot' + o].q);
      cel_q.premultiply(_kq3.setFromAxisAngle(B(1, 0, 0, _ka), K.talp + K.ankling * Math.sin(fazis + 0.6)));
      this._vilagAllit(fej, cel_q);
    }
    // karok: a csukló a markolat mögött; a könyök lefelé-kifelé
    for (const o of ['L', 'R']) {
      const h = m.fogas[o], fel = cs['UpperArm' + o], al = cs['LowerArm' + o], cs_ = cs['Wrist' + o];
      if (!h || !fel || !al || !cs_) continue;
      const sx = o === 'L' ? 1 : -1;
      const cel = h.getWorldPosition(_kc).add(B(0, K.csuklofel, -K.csuklohatra, _ka));
      this._ik(fel, al, cs_.position.clone(), cel, B(sx * 0.7, -0.6, -0.35, _kd));
    }
  }
  /** Mennyit dőljön előre a törzs (radián, a derékcsont körül, `bal` a bicikli bal tengelye a világban), hogy a
   *  távolabbi váll és a markolat mögötti csuklópont távolsága a kar hosszának K.nyujt-szorosa legyen. Felezés. */
  _dolesKormanyhoz(bal) {
    const cs = this.cs, m = this.bicikli.m, P = cs.Abdomen.getWorldPosition(new THREE.Vector3());
    const q = new THREE.Quaternion(), tmp = new THREE.Vector3();
    const karok = ['L', 'R'].map(o => {
      const va = cs['UpperArm' + o].getWorldPosition(new THREE.Vector3()), ko = cs['LowerArm' + o].getWorldPosition(new THREE.Vector3());
      const cu = cs['Wrist' + o].getWorldPosition(new THREE.Vector3());
      const cel = m.fogas[o].getWorldPosition(new THREE.Vector3());
      return { s: va.sub(P), cel, hossz: va.clone().add(P).distanceTo(ko) + ko.distanceTo(cu) };
    });
    const tul = th => { q.setFromAxisAngle(bal, th); let mx = -1;
      for (const k of karok) mx = Math.max(mx, tmp.copy(k.s).applyQuaternion(q).add(P).distanceTo(k.cel) / k.hossz); return mx - K.nyujt; };
    let lo = K.elore, hi = K.maxDoles;
    if (tul(lo) <= 0) return lo;
    if (tul(hi) > 0) return hi;
    for (let i = 0; i < 10; i++) { const mid = (lo + hi) / 2; if (tul(mid) > 0) lo = mid; else hi = mid; }
    return hi;
  }
  /** Kétcsontos IK: A (felső) és Bn (alsó) csont, vegL a lánc vége Bn terében, cel a világtérbeli cél, pol a hajlás
   *  iránya (világ). A legkisebb forgatással igazít (setFromUnitVectors), így a klip csavarodása megmarad. */
  _ik(A, Bn, vegL, cel, pol) {
    const a = A.getWorldPosition(new THREE.Vector3()), b = Bn.getWorldPosition(new THREE.Vector3());
    Bn.updateWorldMatrix(true, false);
    const c = Bn.localToWorld(vegL.clone());
    const lab = a.distanceTo(b), lbc = b.distanceTo(c);
    const u = cel.clone().sub(a); let lat = u.length(); if (lat < 1e-4) return;
    u.multiplyScalar(1 / lat);
    lat = THREE.MathUtils.clamp(lat, Math.abs(lab - lbc) + 1e-3, lab + lbc - 1e-3);
    const w = pol.clone().addScaledVector(u, -pol.dot(u)); if (w.lengthSq() < 1e-8) return; w.normalize();
    const cosA = THREE.MathUtils.clamp((lab * lab + lat * lat - lbc * lbc) / (2 * lab * lat), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
    const bUj = a.clone().addScaledVector(u, lab * cosA).addScaledVector(w, lab * sinA);
    this._vilagIranyit(A, b.clone().sub(a).normalize(), bUj.sub(a).normalize());
    const b2 = Bn.getWorldPosition(new THREE.Vector3());
    Bn.updateWorldMatrix(true, false);
    const c2 = Bn.localToWorld(vegL.clone());
    const celVeg = a.clone().addScaledVector(u, lat);
    this._vilagIranyit(Bn, c2.sub(b2).normalize(), celVeg.sub(b2).normalize());
  }
  /** A csont világtérbeli forgatása q-val: L' = Pw⁻¹·q·Pw·L (az eredeti a _tiszta-ba, a következő kocka visszaveszi). */
  _vilagQ(bone, q) {
    if (!this._tiszta.has(bone)) this._tiszta.set(bone, bone.quaternion.clone());
    const pw = bone.parent.getWorldQuaternion(_kp);
    bone.quaternion.premultiply(_kp2.copy(pw).invert().multiply(q).multiply(pw));
  }
  _vilagForgat(bone, tengely, szog) { if (bone && szog) this._vilagQ(bone, _kr.setFromAxisAngle(tengely, szog)); }
  _vilagIranyit(bone, honnan, hova) { this._vilagQ(bone, _kr.setFromUnitVectors(honnan, hova)); }
  /** A csont világ-forgatása pontosan q legyen. */
  _vilagAllit(bone, q) {
    if (!this._tiszta.has(bone)) this._tiszta.set(bone, bone.quaternion.clone());
    bone.quaternion.copy(bone.parent.getWorldQuaternion(_kp).invert().multiply(q));
  }
  dispose() { this.obj.removeFromParent(); this.mixer.stopAllAction(); }
}
// a kerékpáros póz hangolása (radián, méter); a próbakép (tools/kerekpar_kep.py) ezekkel készült
// a kellékek helye klipenként ('_' = minden más klip). A puska csak a puskás klipekben van kézben; a bot ott vált
// kezet vagy kerül a földre, ahol a jobb kéz foglalt (telefon, karba tett kéz, cipelés, taps) — mérve: szereplo_meres.py
const KELLEK_HELY = {
  // 3. kör: a háti puska kikerült — a merev puska a hajló háton vagy átmetszett, vagy 3–12 cm-re elállt (mérve, kor3_4);
  // jó változathoz szíj-szimuláció és a hát görbületét követő rögzítés kellene. A puska mindig két kézben van.
  puska: { _: 'fold', puska_tart: 'kez', ...Object.fromEntries(['all', 'setal', 'setal_hivatalos', 'beszel', 'ijedt', 'all_feszes'].map(n => [n + '_puska', 'kez'])),
    fut_puska: 'fent', rohan_puska: 'fent', lopakodik_puska: 'kez' },   // guggolásnál leteszi (a tus a sípcsontba ért)
  vofelybot: { _: 'R', telefonal: 'L', karba: 'fold', cipel: 'fold', tapsol: 'fold', tanc_paros: 'fold', meghajol: 'fold', fut: 'Rk', aldas: 'fold', imadkozik: 'fold', puska_tart: 'fold' },
};
// ujjhajlítás (radián) ízenként [kéztő, alap, közép, vég]; m: ujjanként szorzó (a kisujj jobban hajlik)
const UJJ = {
  Index: { laza: [0.02, 0.22, 0.3, 0.2], fog: [0.05, 1.05, 1.25, 0.8], m: 0.85 },
  Middle: { laza: [0.02, 0.3, 0.36, 0.22], fog: [0.05, 1.1, 1.3, 0.8] },
  Ring: { laza: [0.03, 0.36, 0.4, 0.25], fog: [0.06, 1.15, 1.3, 0.8], m: 1.05 },
  Pinky: { laza: [0.04, 0.42, 0.42, 0.28], fog: [0.08, 1.2, 1.3, 0.8], m: 1.1 },
  Thumb: { laza: [0.05, 0.12, 0.12], fog: [0.25, 0.45, 0.4] },
};
const _km = new THREE.Matrix4(), _km2 = new THREE.Matrix4(), _km3 = new THREE.Matrix4(), _km4 = new THREE.Matrix4(), _km5 = new THREE.Matrix4();
const _kv1 = new THREE.Vector3(), _kv2 = new THREE.Vector3(), _kv3 = new THREE.Vector3(), _kv4 = new THREE.Vector3(), _kv5 = new THREE.Vector3(), _kv6 = new THREE.Vector3();
const _ke = new THREE.Euler();
const K = { elore: 0.06, maxDoles: 0.6, nyujt: 0.96, billeg: 0.05, csavar: 0.05, bokaFel: 0.07, bokaHatra: 0.05, talp: 0.05, ankling: 0.18, csuklofel: 0.0, csuklohatra: 0.05 };
export { K as KEREKPAR };
const _kq = new THREE.Quaternion(), _kq2 = new THREE.Quaternion(), _kq3 = new THREE.Quaternion(), _kp = new THREE.Quaternion(), _kp2 = new THREE.Quaternion(), _kr = new THREE.Quaternion();
const _ka = new THREE.Vector3(), _kb = new THREE.Vector3(), _kc = new THREE.Vector3(), _kd = new THREE.Vector3();

/** Rövid alak: szereplo(id | leírás) → Szereplo ({obj, anim, mixer, update, nez, fog, halad}). */
export function szereplo(be) { return new Szereplo(be); }
export { SABLON };
