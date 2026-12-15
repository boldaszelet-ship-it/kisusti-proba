// Kisüsti — NPC-autók saját modellből (2026-11-28, „a járműveket is maxoljuk ki”). A civil forgalom és a pénzügyőr
// fehér autója eddig Kenney car-kit modell volt (a világ leggyengébb látható része a saját kombi mellett). Most
// ugyanaz a kombi és platós épül (más színnel, kopással, rendszámmal, belső térrel), de egy NPC-autó összevonva rajzolódik:
// a karosszéria egy csoport (anyagonként egy háló, a fénylő és az átlátszó anyag külön), a kerekek közös proxy-hálóval.
// Mozgás (npc.js hívja képkockánként: kinez): kerékforgás, kormányzott első kerék, bólintás a terepen és fékezéskor,
// kanyarban kifelé dőlés, féklámpa, éjjel fényszóró (fényudvar + fényfolt az úton). A járőrön villogóhíd: két kék
// búra kettős villanással, kék fényudvar és kék fényvillanás a talajon (új fényforrás nélkül).
import * as THREE from 'three';
// mipmap nélkül: a lapos szögből nézett talajfolt mipmapje kiátlagolódna egyenletes négyzetté
const texLin = t => { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; };
import { kombi, platos } from './auto.js';
import { proxyCsoport, kopott, vaszon } from './alap.js';
import { JarmuFeny } from './fenyek.js';

/** Civil autók: [fajta, szín, kopás 0–1, rendszám, hangmagasság]. A sorrend a forgalomban az indítás sorrendje. */
export const CIVIL = [
  { fajta: 'kombi', szin: 0x9a2c24, kopas: 0.45, rsz: 'BAJ-417', pitch: 1.08 },
  { fajta: 'platos', szin: 0x5b7350, kopas: 0.85, rsz: 'TSZ-093', pitch: 0.82 },
  { fajta: 'kombi', szin: 0xd9d4c4, kopas: 0.3, rsz: 'KDS-650', pitch: 1.0 },
  { fajta: 'kombi', szin: 0x6d8ea6, kopas: 0.6, rsz: 'HÓD-228', pitch: 0.95 },
  { fajta: 'platos', szin: 0xb87a2e, kopas: 0.7, rsz: 'GÉP-512', pitch: 0.86 },
  { fajta: 'kombi', szin: 0x3f5a47, kopas: 0.75, rsz: 'SZK-881', pitch: 1.12 },
];
export const JAROR = { fajta: 'kombi', szin: 0xeeeee8, kopas: 0.12, rsz: 'PŐ-01-37', jaror: true, pitch: 0.92 };

const kerekCache = new Map();
/** A kerék proxy-csoportja fajtánként egyszer épül; a többi kerék a hálókat (geometria, anyag) megosztva kapja. */
function kerekProxy(fajta, k) {
  if (!kerekCache.has(fajta)) {
    // a kerék a saját terében (a tartóról leválasztva, hogy a tartó helye ne süljön bele a geometriába)
    k.tarto.remove(k.w); k.w.position.set(0, 0, 0); k.w.updateMatrixWorld(true);
    const g = proxyCsoport(k.w, k.w, 0.03); kerekCache.set(fajta, g); return g;
  }
  return kerekCache.get(fajta).clone();
}

let _felirat = null;
function feliratTex() {
  return _felirat ||= vaszon(512, 64, (c, w, h) => {
    c.clearRect(0, 0, w, h); c.fillStyle = '#0f3d22'; c.font = 'bold 56px "DIN Condensed", "Arial Narrow", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('PÉNZÜGYŐRSÉG', w / 2, h / 2 + 3);
  });
}

/** Új NPC-autó. Visszaad: THREE.Group (+z előre, y = 0 a talaj); a vezérlő a userData-ban (kinez, lampak, villogo). */
export function npcAuto(spec) {
  const m = (spec.fajta === 'platos' ? platos : kombi)({ szin: spec.szin, kopas: spec.kopas, rendszam: spec.rsz, npc: true, tetoRud: !spec.jaror && spec.kopas > 0.5 });
  const g = new THREE.Group(); g.name = 'npc-auto:' + spec.fajta;
  const talaj = new THREE.Group(); g.add(talaj);
  const test = new THREE.Group(); talaj.add(test);
  // a karosszéria (belső térrel) összevonva; a lámpák saját anyaggal (m.lampa / m.fek kapcsolja)
  m.test.updateMatrixWorld(true);
  const body = proxyCsoport(m.test, m.test, 0.035); test.add(body);
  const kerekek = [];
  for (const k of m.kerekek) {
    const tarto = new THREE.Group(); tarto.position.copy(k.tarto.position); tarto.scale.x = k.tarto.scale.x;
    const forgo = new THREE.Group(); forgo.add(kerekProxy(spec.fajta, k)); tarto.add(forgo); talaj.add(tarto);
    kerekek.push({ tarto, forgo, elso: k.elso, r: k.r, y0: k.tarto.position.y });
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  // a kerék nem vet külön árnyékot (a karosszériáé lefedi); a jarmu_fps rajzhívás-számán nem látszik (gyorsítótárazott árnyéktérkép)
  for (const k of kerekek) k.tarto.traverse(o => { if (o.isMesh) o.castShadow = false; });
  const feny = new JarmuFeny(m, test, talaj, { halo: 0.95, folt: 15 });
  const L = m.meret.L, ud = g.userData;
  ud.npcAuto = true; ud.kerek = []; ud.hangPitch = spec.pitch ?? 1; ud.meret = m.meret; ud.modell = m;
  const st = { ry: null, seb: 0, korm: 0, pitch: 0, roll: 0, dP: 0, dPv: 0, dR: 0, dRv: 0, lampa: false, fek: 0, t: Math.random() * 10 };
  ud.lampak = be => { st.lampa = be; };
  /** Képkockánként (V: világ a talajhoz, seb: m/s). */
  ud.kinez = (dt, V, seb) => {
    if (!dt) return;
    const ry = g.rotation.y; if (st.ry === null) st.ry = ry;
    let dr = ry - st.ry; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); st.ry = ry;
    const w = dr / dt, acc = (seb - st.seb) / dt; st.seb = seb;
    // kormány: a kinematikus szög a fordulási sebességből; simítva
    const kc = THREE.MathUtils.clamp(Math.atan(w * L / Math.max(2, Math.abs(seb))), -0.55, 0.55);
    st.korm += (kc - st.korm) * Math.min(1, dt * 8);
    for (const k of kerekek) { k.forgo.rotation.x += seb * dt / k.r; if (k.elso) k.tarto.rotation.y = st.korm; }
    // terep: bólintás és dőlés a négy keréknél mért talajból
    if (V && g.visible) {
      const p = g.position, fx = Math.sin(ry), fz = Math.cos(ry), rx = Math.cos(ry), rz = -Math.sin(ry), hl = L / 2, hw = m.meret.W / 2;
      const yF = V.talaj(p.x + fx * hl, p.z + fz * hl), yB = V.talaj(p.x - fx * hl, p.z - fz * hl);
      const yR = V.talaj(p.x + rx * hw, p.z + rz * hw), yL = V.talaj(p.x - rx * hw, p.z - rz * hw);
      const a = Math.min(1, dt * 10);
      st.pitch += (Math.atan2(yF - yB, L) - st.pitch) * a; st.roll += (Math.atan2(yL - yR, m.meret.W) - st.roll) * a;
      p.y = (yF + yB) / 2;
    }
    // súlyáthelyeződés: fékezéskor előre bólint, kanyarban kifelé dől (csillapított rugó)
    const tp = THREE.MathUtils.clamp(-acc * 0.011, -0.05, 0.05), tr = THREE.MathUtils.clamp(seb * w * 0.022, -0.06, 0.06);
    const K = 130, C = 2 * Math.sqrt(K) * 0.55;
    st.dPv += ((tp - st.dP) * K - st.dPv * C) * dt; st.dP += st.dPv * dt;
    st.dRv += ((tr - st.dR) * K - st.dRv * C) * dt; st.dR += st.dRv * dt;
    talaj.rotation.set(-st.pitch, 0, st.roll, 'YXZ');
    test.rotation.set(-st.dP, 0, st.dR, 'YXZ');
    // féklámpa: lassít (vagy áll a forgalomban), éjjel a fényszóró
    const fek = (acc < -1.2 && seb > 0.3) || (seb < 0.4 && st.mozgott) ? 1 : 0;
    if (seb > 2) st.mozgott = true; else if (seb < 0.05 && st.allT > 4) st.mozgott = false;
    st.allT = seb < 0.05 ? (st.allT || 0) + dt : 0;
    if (st.lampa !== st.l0 || fek !== st.f0) { st.l0 = st.lampa; st.f0 = fek; m.lampa(st.lampa); m.fek(fek); feny.allit(st.lampa, fek); }
    ud.gyorsit = acc > 0.5;
    ud.villogoLep?.(dt);
  };
  if (spec.jaror) jarorFelszereles(m, test, talaj, ud);
  return g;
}

/** A pénzügyőr autója: zöld csík és felirat oldalt, villogóhíd a tetőn, kék fényudvar és talajvillanás. */
function jarorFelszereles(m, test, talaj, ud) {
  const W = 1.62, x0 = W / 2 + 0.006, yt = m.pont.tetoY;
  const ZOLD = kopott({ szin: 0x1f6a3c, rough: 0.45, szitt: 0.2, skala: 2 });
  const fel = new THREE.MeshStandardMaterial({ map: feliratTex(), transparent: true, alphaTest: 0.3, roughness: 0.5 });
  for (const s of [-1, 1]) {
    const cs = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.085, 3.55), ZOLD); cs.position.set(s * x0, 0.64, -0.05); test.add(cs);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.16), fel); f.position.set(s * (x0 + 0.003), 0.5, 0.0); f.rotation.y = s * Math.PI / 2; test.add(f);
  }
  // villogóhíd: fekete talp, két kék búra (külön anyag: kettős villanás felváltva), krómláb
  const hid = new THREE.Group(); hid.position.set(0, yt + 0.01, -0.25); test.add(hid);
  const talp = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.06, 0.26), new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.6 })); talp.position.y = 0.03; hid.add(talp);
  for (const s of [-1, 1]) { const lab = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.3), new THREE.MeshStandardMaterial({ color: 0x9a9a98, metalness: 0.8, roughness: 0.3 })); lab.position.set(s * 0.5, -0.005, 0); hid.add(lab); }
  const buraGeo = new THREE.CylinderGeometry(0.1, 0.11, 0.12, 20, 1); buraGeo.scale(2.2, 1, 1);
  const mk = () => new THREE.MeshStandardMaterial({ color: 0x1b3ea8, roughness: 0.15, metalness: 0.0, emissive: 0x2a62ff, emissiveIntensity: 0, transparent: true, opacity: 0.92 });
  const MA = mk(), MB = mk();
  const ba = new THREE.Mesh(buraGeo, MA); ba.position.set(0.27, 0.12, 0); hid.add(ba);
  const bb = new THREE.Mesh(buraGeo, MB); bb.position.set(-0.27, 0.12, 0); hid.add(bb);
  const halo = new THREE.SpriteMaterial({ map: haloTexKek(), color: 0x6f9bff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: true });
  const haloB = halo.clone();
  const sa = new THREE.Sprite(halo); sa.position.set(0.27, 0.14, 0); sa.scale.setScalar(1.7); sa.renderOrder = 7; hid.add(sa);
  const sb = new THREE.Sprite(haloB); sb.position.set(-0.27, 0.14, 0); sb.scale.setScalar(1.7); sb.renderOrder = 7; hid.add(sb);
  // talajvillanás: kék, lágy szélű folt a kocsi körül (additív, éjjel erős, nappal halvány)
  const fm = new THREE.MeshBasicMaterial({ map: foltTexKek(), color: 0x2f5cff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: true, polygonOffset: true, polygonOffsetFactor: -4 });
  const folt = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), fm); folt.rotation.x = -Math.PI / 2; folt.position.y = 0.07; folt.renderOrder = 4; talaj.add(folt);
  const st = { be: false, t: 0 };
  const ki = () => { MA.emissiveIntensity = MB.emissiveIntensity = 0; sa.visible = sb.visible = folt.visible = false; };
  ki();
  ud.villogo = be => { st.be = be; if (!be) ki(); };
  ud.villogoBe = () => st.be;
  ud.villogoLep = dt => {
    if (!st.be) return;
    st.t += dt;
    // kettős villanás felváltva (A A — B B), 0,9 mp-es ciklus
    const f = (st.t / 0.9) % 1, on = (a, b) => f >= a && f < b;
    const A = on(0, 0.1) || on(0.18, 0.28), B = on(0.5, 0.6) || on(0.68, 0.78);
    MA.emissiveIntensity = A ? 6 : 0.15; MB.emissiveIntensity = B ? 6 : 0.15;
    sa.visible = A; sb.visible = B;
    const ej = ud.ejjel ? 1 : 0.25;
    folt.visible = A || B; fm.opacity = (A || B ? 0.55 : 0) * ej;
  };
}
let _kek = null;
function haloTexKek() {
  if (_kek) return _kek;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.2, 'rgba(255,255,255,0.6)'); g.addColorStop(0.5, 'rgba(255,255,255,0.15)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); _kek = texLin(new THREE.CanvasTexture(c)); return _kek;
}
// a talajvillanás saját, gyorsan lecsengő foltja: a fényudvaré a fél sugárnál is 15 %-os, így a 9 m-es lapon a széle
// (ahol a padka kitakarja) egyenes vonalként látszott
let _kekF = null;
function foltTexKek() {
  if (_kekF) return _kekF;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.45)'); g.addColorStop(0.55, 'rgba(255,255,255,0.08)'); g.addColorStop(0.85, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); _kekF = texLin(new THREE.CanvasTexture(c)); return _kekF;
}
