// Kisüsti — lerakó mód (2026-11-25, tulajdonosi irány: „az eszközöket is mi rakhassuk le ahogy bővül a biznisz”).
//   L               célzott lerakott eszközön: áthelyezés · máshol: az Építés panel (feloldás, ár, raktár)
//   lerakó módban   a szellemkép a nézés irányában a talajra simul (0,25 m-es rács, a pajtában a padlóra), zöld = jó hely,
//                   piros = rossz (a felirat megmondja, miért: telek, tiltott zóna, ütközés, lejtő, víz)
//                   E / bal klikk: lerak · R: +45° · görgő: ±15° · Backspace: raktárba (áthelyezéskor) · Esc / L / jobb klikk: mégse
// A lerakott darabok a sim állapotából épülnek (state.lerakva), így a mentés és a coop-vendég is ugyanazt látja; a hely
// a simben él (sim/eszkozok.js). A világ ütközőit (falak, kerítés, épületek) ez a modul nézi, a telket és a tiltott
// zónákat a sim is (eszkozEllenoriz).
import * as THREE from 'three';
import { ESZKOZOK, LERAK } from '../data/eszkozok.js';
import { talpSarkok } from '../sim/eszkozok.js';
import { ph } from './vilag/polyhaven.js';
import { palackozo } from './vilag/palackozo.js';
import { ustModell, hitProxy } from './vilag/tanya.js';
import { tanyaAnyagok } from './vilag/tanyahaz.js';
import { utana } from './ui/elemek.js';

const ZOLD = 0x5fd36e, PIROS = 0xe0483c;
const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _b = new THREE.Box3(), _c = new THREE.Vector3();
const racs = v => Math.round(v / LERAK.racs) * LERAK.racs;
const szogNorm = a => { a %= Math.PI * 2; return a < 0 ? a + Math.PI * 2 : a; };

function m(geo, mat, x, y, z, g) { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; }

// ---------------------------------------------------------------- modellek (origó: a talp közepe a talajon, eleje +z)
function keverModell() {
  const M = tanyaAnyagok(), g = new THREE.Group();
  m(new THREE.BoxGeometry(1.85, 0.07, 0.75), M.gerenda, 0, 0.86, 0, g);
  for (const [x, z] of [[-0.85, -0.3], [0.85, -0.3], [-0.85, 0.3], [0.85, 0.3]]) m(new THREE.BoxGeometry(0.08, 0.84, 0.08), M.gerenda, x, 0.42, z, g);
  m(new THREE.BoxGeometry(1.75, 0.04, 0.66), M.gerenda, 0, 0.22, 0, g);
  // a pulton: mézesbödön, meggyes üveg, dió a tálban, tölcsér, kancsó
  ph('pot_enamel_01', -0.55, 0.895, -0.1, 0.4, g);
  ph('jug_01', 0.6, 0.895, -0.12, 0.2, g);
  const uveg = new THREE.MeshStandardMaterial({ color: 0xe6f0ea, roughness: 0.06, transparent: true, opacity: 0.3, depthWrite: false });
  const meggy = new THREE.MeshStandardMaterial({ color: 0x7a1424, roughness: 0.4 });
  const mez = new THREE.MeshStandardMaterial({ color: 0xd99a2b, roughness: 0.25, emissive: 0x2a1400 });
  for (const [x, z, mat] of [[0.05, 0.12, meggy], [0.22, 0.14, mez], [-0.12, 0.16, meggy]]) {
    m(new THREE.CylinderGeometry(0.06, 0.06, 0.15, 14), uveg, x, 0.97, z, g);
    m(new THREE.CylinderGeometry(0.053, 0.053, 0.11, 14), mat, x, 0.955, z, g);
  }
  const tal = m(new THREE.CylinderGeometry(0.16, 0.1, 0.07, 18, 1, true), M.gerenda, -0.25, 0.93, 0.15, g); tal.material = M.gerenda;
  for (let i = 0; i < 6; i++) m(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshStandardMaterial({ color: 0x8a6238, roughness: 0.9 }), -0.25 + Math.cos(i) * 0.07, 0.94, 0.15 + Math.sin(i) * 0.07, g);
  return g;
}
function presModell() {
  const M = tanyaAnyagok(), g = new THREE.Group();
  // talp: két tölgy talpgerenda, rajta a csorgós préságy
  m(new THREE.BoxGeometry(0.14, 0.16, 0.95), M.gerenda, -0.32, 0.08, 0, g); m(new THREE.BoxGeometry(0.14, 0.16, 0.95), M.gerenda, 0.32, 0.08, 0, g);
  m(new THREE.BoxGeometry(0.9, 0.08, 0.9), M.gerenda, 0, 0.2, 0, g);
  const csor = m(new THREE.BoxGeometry(0.12, 0.05, 0.22), M.gerenda, 0, 0.19, 0.52, g); csor.rotation.x = 0.25;
  // a kosár: dongák körben, két vasabroncs
  const kosar = new THREE.Group(); kosar.position.y = 0.24; g.add(kosar);
  for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; const d = m(new THREE.BoxGeometry(0.07, 0.55, 0.025), M.gerenda, Math.cos(a) * 0.3, 0.275, Math.sin(a) * 0.3, kosar); d.rotation.y = -a + Math.PI / 2; }
  for (const y of [0.1, 0.45]) { const t = m(new THREE.TorusGeometry(0.315, 0.012, 6, 28), M.vas, 0, y, 0, kosar); t.rotation.x = Math.PI / 2; }
  m(new THREE.CylinderGeometry(0.29, 0.29, 0.3, 22), new THREE.MeshStandardMaterial({ color: 0x5a2a4a, roughness: 0.9 }), 0, 0.17, 0, kosar);   // a zúzott szilva
  m(new THREE.CylinderGeometry(0.27, 0.27, 0.06, 22), M.gerenda, 0, 0.62, 0, g);   // nyomólap
  // kapu: két oszlop, keresztgerenda, orsó, hajtókar
  m(new THREE.BoxGeometry(0.1, 1.25, 0.1), M.gerenda, -0.4, 0.82, 0, g); m(new THREE.BoxGeometry(0.1, 1.25, 0.1), M.gerenda, 0.4, 0.82, 0, g);
  m(new THREE.BoxGeometry(0.96, 0.14, 0.14), M.gerenda, 0, 1.38, 0, g);
  m(new THREE.CylinderGeometry(0.035, 0.035, 0.85, 10), M.vas, 0, 1.02, 0, g);
  const kar = m(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 8), M.vas, 0, 0.82, 0, g); kar.rotation.z = Math.PI / 2;
  // daráló a jobb oldalon: garat négyzetes tölcsérként, hajtókerék
  const allv = new THREE.Group(); allv.position.set(0.0, 0, -0.38); g.add(allv);
  const garat = m(new THREE.CylinderGeometry(0.24, 0.1, 0.25, 4, 1, true), M.gerenda, 0.58, 0.95, 0, allv); garat.rotation.y = Math.PI / 4; garat.material = M.gerenda;
  for (const [x, z] of [[0.46, -0.1], [0.7, -0.1], [0.46, 0.1], [0.7, 0.1]]) m(new THREE.BoxGeometry(0.05, 0.82, 0.05), M.gerenda, x, 0.41, z, allv);
  const ker = m(new THREE.TorusGeometry(0.16, 0.015, 6, 20), M.vas, 0.82, 0.86, 0, allv); ker.rotation.y = Math.PI / 2;
  return g;
}
function kadModell() {
  const M = tanyaAnyagok(), g = new THREE.Group();
  const dongak = 28, r0 = 0.72, r1 = 0.8, h = 1.05;
  for (let i = 0; i < dongak; i++) {
    const a = i / dongak * Math.PI * 2, d = m(new THREE.BoxGeometry(0.16, h, 0.04), M.gerenda, Math.cos(a) * (r0 + r1) / 2, h / 2, Math.sin(a) * (r0 + r1) / 2, g);
    d.rotation.y = -a + Math.PI / 2; d.rotation.x = 0; d.rotation.z = 0;
    d.rotation.order = 'YXZ'; d.rotation.x = -0.04;
  }
  m(new THREE.CylinderGeometry(r0 - 0.02, r0 - 0.02, 0.05, 28), M.gerenda, 0, 0.06, 0, g);
  for (const y of [0.18, 0.55, 0.92]) { const t = m(new THREE.TorusGeometry(r0 + 0.04 + y * 0.07, 0.018, 6, 36), M.vas, 0, y, 0, g); t.rotation.x = Math.PI / 2; }
  const cefre = m(new THREE.CircleGeometry(r0 + 0.02, 28), new THREE.MeshStandardMaterial({ color: 0x4a1f38, roughness: 0.6 }), 0, 0.9, 0, g);
  cefre.rotation.x = -Math.PI / 2; cefre.name = 'cefre'; cefre.visible = false;
  // a kád fedele félig rátolva (deszkák)
  for (let i = 0; i < 4; i++) m(new THREE.BoxGeometry(0.2, 0.035, 1.3 - Math.abs(i - 1.5) * 0.25), M.gerenda, -0.45 + i * 0.21, h + 0.02, 0, g);
  return g;
}
function hordoModell() { const g = new THREE.Group(); ph('wine_barrel_01', 0, 0, 0, 0.3, g); return g; }

export function eszkozModell(id) {
  const g = new THREE.Group(), belso = id === 'kever' ? keverModell() : id === 'pres' ? presModell() : id === 'kad' ? kadModell()
    : id === 'hordo' ? hordoModell() : id === 'ust2' ? ustModell() : id === 'palackozo' ? palackozo() : new THREE.Group();
  g.add(belso);
  // a talp közepe az origó (a modellek saját origója eltérő: a palackozóé a pad eleje)
  belso.updateMatrixWorld(true); _b.setFromObject(belso);
  if (!_b.isEmpty()) { _b.getCenter(_c); belso.position.x -= _c.x; belso.position.z -= _c.z; }
  g.userData.magas = _b.isEmpty() ? 1 : _b.max.y;
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

// ---------------------------------------------------------------- a modul
export class Lerakas {
  constructor(J) {
    this.J = J;
    this.epitett = new Map();   // uid → {g, utk, cimke, kulcs}
    this.mod = null;            // {id, uid?, ry, x, z, y, ok, hiba, szellem, talp}
    this._kulcs = '';
    this.szellemAnyag = new THREE.MeshBasicMaterial({ color: ZOLD, transparent: true, opacity: 0.42, depthWrite: false });
    this.talpAnyag = new THREE.MeshBasicMaterial({ color: ZOLD, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide });
    this.keretAnyag = new THREE.LineBasicMaterial({ color: ZOLD, transparent: true, opacity: 0.95 });
    // görgő: forgatás (a gyorssáv léptetése előtt elkapva)
    addEventListener('wheel', e => { if (!this.mod) return; e.stopPropagation(); this.forgat(Math.sign(e.deltaY) * Math.PI / 12); }, { capture: true, passive: true });
    // egér: bal = lerak, jobb = mégse (a kézben tartott tárgy használata helyett)
    addEventListener('mousedown', e => {
      if (!this.mod || !document.pointerLockElement) return;
      e.stopImmediatePropagation();
      if (e.button === 0) this.lerak(); else if (e.button === 2) this.megse();
    }, true);
    addEventListener('contextmenu', e => { if (this.mod) e.preventDefault(); }, true);
  }
  get aktiv() { return !!this.mod; }
  get V() { return this.J.V; }

  /** A padló magassága: a pajtában a pajta padlója, máshol a terep (V.talaj). */
  padlo(x, z) {
    const T = this.V.tanya, P = T?.pajtaTeglalap;
    if (P && Math.abs(x - P.x) < P.W / 2 - 0.15 && Math.abs(z - P.z) < P.D / 2 - 0.15) return T.pajtaY ?? this.V.talaj(x, z);
    return this.V.talaj(x, z);
  }

  // ------------------------------------------------------------ a lerakott darabok (a sim állapotából)
  szinkron(S = this.J.S) {
    const lista = S?.lerakva || [];
    const kulcs = lista.map(o => `${o.uid}:${o.id}:${o.prop}:${o.x}:${o.z}:${o.ry}:${o.regi ? 1 : 0}`).join('|') + '#' + (S?.ingatlanok?.find(p => p.id === 'tanya')?.hordok.map(h => h.eszkoz + h.allapot).join(',') || '');
    if (kulcs === this._kulcs) return;
    this._kulcs = kulcs;
    const van = new Set();
    for (const o of lista) {
      van.add(o.uid);
      const k = `${o.id}:${o.prop}:${o.x}:${o.z}:${o.ry}:${o.regi ? 1 : 0}`;
      let e = this.epitett.get(o.uid);
      if (e && e.kulcs !== k) { this._bont(o.uid); e = null; }
      if (!e && this.mod?.uid !== o.uid) this._epit(o, k);
      this._celAdat(o, S);
    }
    for (const uid of [...this.epitett.keys()]) if (!van.has(uid)) this._bont(uid);
  }
  _epit(o, k) {
    const J = this.J, D = ESZKOZOK[o.id];
    let g;
    if (o.regi && o.id === 'kever') { g = new THREE.Group(); hitProxy(g, 0.9, 0.9); g.userData.magas = 1; }   // a régi mentés keverőasztala a munkapad maga
    else g = eszkozModell(o.id);
    const y = o.regi ? (this.V.tanya?.pajtaY ?? 0) : this._talpY(o.id, o.x, o.z, o.ry);
    g.position.set(o.x, y, o.z); g.rotation.y = o.ry;
    if (!g.children.some(c => c.isMesh && c.material?.opacity === 0)) hitProxy(g, Math.max(D.meret.w, D.meret.d) * 0.5, 0.7);
    J.scene.add(g);
    J.sz.celoz(g, { kind: D.kind, prop: o.prop, uid: o.uid, eszkoz: o.id });
    const utk = o.regi ? null : this.V.utk.obb(o.x, o.z, D.meret.w * 0.9, D.meret.d * 0.9, o.ry);
    const cimke = J.cimke(g, D.rovid, (g.userData.magas || 1) + 0.45, 13);
    this.epitett.set(o.uid, { g, utk, cimke, kulcs: k });
  }
  _bont(uid) {
    const e = this.epitett.get(uid); if (!e) return;
    this.J.sz.celTorol(e.g); e.g.removeFromParent(); this.V.utk.torol(e.utk); this.J.cimkeTorol(e.cimke);
    this.epitett.delete(uid);
  }
  /** A célzási adat frissen: a második üst indexe, a kád/hordó saját indexe és cefréje. */
  _celAdat(o, S) {
    const e = this.epitett.get(o.uid); if (!e) return;
    const P = S.ingatlanok?.find(p => p.id === o.prop);
    if (o.id === 'ust2') e.g.userData.ustIdx = Math.max(0, P?.ustok.findIndex(u => u.eszkoz === o.uid) ?? 0);
    if (o.id === 'hordo' || o.id === 'kad') {
      const i = P?.hordok.findIndex(h => h.eszkoz === o.uid) ?? -1; e.g.userData.hordoIdx = i;
      const c = e.g.getObjectByName('cefre'); if (c) c.visible = i >= 0 && P.hordok[i].allapot !== 'ures';
    }
  }
  /** A talp magassága: a sarkok és a közép legalacsonyabb pontja (lejtőn a tárgy a földbe ül, nem lebeg). */
  _talpY(id, x, z, ry) {
    let lo = this.padlo(x, z);
    for (const [a, b] of talpSarkok(id, x, z, ry)) lo = Math.min(lo, this.padlo(a, b));
    return lo;
  }
  /** Melyik lerakott darab ez a célpont (null, ha nem az). */
  darab(cel) { const uid = cel?.userData?.uid; return uid ? (this.J.S?.lerakva || []).find(o => o.uid === uid) || null : null; }

  // ------------------------------------------------------------ lerakó mód
  /** id: raktárból (vagy megvéve) lerakni · uid: áthelyezni. */
  indit(id, uid = null) {
    if (this.mod) this.megse(true);
    const J = this.J, D = ESZKOZOK[id]; if (!D) return false;
    const regi = uid ? (J.S.lerakva || []).find(o => o.uid === uid) : null;
    if (uid && !regi) return false;
    const szellem = eszkozModell(id);
    szellem.traverse(o => { if (o.isMesh) { o.material = this.szellemAnyag; o.castShadow = o.receiveShadow = false; o.renderOrder = 3; } });
    const tg = new THREE.PlaneGeometry(D.meret.w, D.meret.d); tg.rotateX(-Math.PI / 2);
    const talp = new THREE.Mesh(tg, this.talpAnyag); talp.position.y = 0.03; talp.renderOrder = 3;
    const keret = new THREE.LineSegments(new THREE.EdgesGeometry(tg), this.keretAnyag); keret.position.y = 0.035; keret.renderOrder = 4;
    szellem.add(talp, keret);
    J.scene.add(szellem);
    const yaw = J.jatekos?.yaw ?? 0;
    this.mod = { id, uid, ry: regi ? regi.ry : racsSzog(yaw + Math.PI), x: 0, z: 0, y: 0, ok: false, hiba: '', szellem, regi };
    if (regi) { this._bont(uid); this._kulcs = ''; }   // a helyén ne álljon ott is (és ne ütközzön önmagával)
    this.update(0);
    J.hang?.play?.('ui_click', { vol: 0.5, pitch: 0.8 });
    return true;
  }
  forgat(d) { if (this.mod) { this.mod.ry = szogNorm(this.mod.ry + d); this.update(0); } }
  megse(csendes = false) {
    const M = this.mod; if (!M) return;
    M.szellem.removeFromParent();
    this.mod = null; this._kulcs = '';
    this.szinkron();   // áthelyezéskor a régi helyén újra felépül
    if (!csendes) this.J.uzen(M.uid ? 'Maradt a régi helyén.' : `${ESZKOZOK[M.id].nev}: raktáron (L: lerakás).`);
  }
  /** Áthelyezés közben: vissza a raktárba. */
  raktarba() {
    const M = this.mod; if (!M?.uid) return;
    const uid = M.uid;
    M.szellem.removeFromParent(); this.mod = null; this._kulcs = '';
    utana(this.J.E.eszkozFelvesz(uid), r => { this.J.S = this.J.E.state; this.szinkron(); if (!r.ok && r.hiba) this.J.uzen(r.hiba, true); });
  }
  lerak() {
    const M = this.mod, J = this.J; if (!M) return false;
    if (!M.ok) { J.uzen(M.hiba || 'Ide nem lehet.', true); J.hang?.play?.('ui_click', { vol: 0.4, pitch: 0.5 }); return false; }
    const { id, x, z, ry, y, uid } = M;
    M.szellem.removeFromParent(); this.mod = null; this._kulcs = '';
    return utana(J.E.eszkozLerak(id, x, z, ry, y, uid), r => {
      J.S = J.E.state; this.szinkron();
      if (r.ok) { J.hang?.play?.('hordo', { pos: new THREE.Vector3(x, y, z), vol: 0.8 }); J.v5k?.frissit?.(); }
      else if (r.hiba) J.uzen(r.hiba, true);
      return r;
    });
  }
  /** A szellemkép helye a nézésből és az érvényesség (minden képkockán, amíg a mód él). */
  update() {
    const M = this.mod; if (!M) return;
    const J = this.J, cam = J.camera, D = ESZKOZOK[M.id];
    cam.getWorldPosition(_o); cam.getWorldDirection(_d);
    const p = J.jatekosPoz();
    let hx = null, hz = null;
    for (let t = 0.4; t <= LERAK.maxTav + 1.5; t += 0.08) {
      const x = _o.x + _d.x * t, y = _o.y + _d.y * t, z = _o.z + _d.z * t;
      if (y <= this.padlo(x, z)) { hx = x; hz = z; break; }
    }
    const h = Math.hypot(_d.x, _d.z) || 1;
    if (hx == null) { hx = p.x + _d.x / h * 3; hz = p.z + _d.z / h * 3; }
    // a játékostól minTav…maxTav (a talp széle ne lógjon a lábára)
    let dx = hx - p.x, dz = hz - p.z, dd = Math.hypot(dx, dz) || 1;
    const min = LERAK.minTav + Math.max(D.meret.w, D.meret.d) / 2;
    const tav = Math.max(min, Math.min(LERAK.maxTav, dd));
    hx = p.x + dx / dd * tav; hz = p.z + dz / dd * tav;
    M.x = racs(hx); M.z = racs(hz);
    M.y = this._talpY(M.id, M.x, M.z, M.ry);
    M.szellem.position.set(M.x, M.y, M.z); M.szellem.rotation.y = M.ry;
    const v = this.ellenoriz(M.id, M.x, M.z, M.ry, M.uid);
    M.ok = v.ok; M.hiba = v.hiba || '';
    const c = M.ok ? ZOLD : PIROS;
    this.szellemAnyag.color.setHex(c); this.talpAnyag.color.setHex(c); this.keretAnyag.color.setHex(c);
  }
  /** A hely érvényessége: a sim szabályai (telek, tiltott zóna, más eszköz) + a világ (ütközők, lejtő, víz, a játékos). */
  ellenoriz(id, x, z, ry, uid = null) {
    const J = this.J, D = ESZKOZOK[id];
    const v = J.E.eszkozEllenoriz(id, x, z, ry, uid);
    if (v && v.ok === false) return v;
    const sarkok = talpSarkok(id, x, z, ry);
    let lo = Infinity, hi = -Infinity;
    for (const [a, b] of [...sarkok, [x, z]]) { const y = this.padlo(a, b); lo = Math.min(lo, y); hi = Math.max(hi, y); }
    if (hi - lo > LERAK.lejto) return { ok: false, hiba: 'Túl lejtős: itt billegne.' };
    // a talp mintapontjai (0,3 m-enként) a világ ütközőiben?
    const c = Math.cos(ry), s = Math.sin(ry), nw = Math.max(2, Math.ceil(D.meret.w / 0.3)), nd = Math.max(2, Math.ceil(D.meret.d / 0.3));
    for (let i = 0; i <= nw; i++) for (let j = 0; j <= nd; j++) {
      const a = (i / nw - 0.5) * D.meret.w, b = (j / nd - 0.5) * D.meret.d, px = x + a * c + b * s, pz = z - a * s + b * c;
      if (this.V.vizben?.(px, pz)) return { ok: false, hiba: 'Vízbe nem.' };
      if (this.V.utk.inside(px, pz, 0.05)) return { ok: false, hiba: 'Útban van valami (fal, kerítés, tárgy).' };
    }
    const p = J.jatekosPoz();
    { const lx = (p.x - x) * c - (p.z - z) * s, lz = (p.x - x) * s + (p.z - z) * c;
      if (Math.abs(lx) < D.meret.w / 2 + 0.4 && Math.abs(lz) < D.meret.d / 2 + 0.4) return { ok: false, hiba: 'Ott állsz.' }; }
    return { ok: true, prop: v?.prop };
  }
  /** A célkereszt alatti felirat lerakó módban. */
  szoveg() {
    const M = this.mod; if (!M) return '';
    const n = ESZKOZOK[M.id].nev;
    const gombok = `[R] forgatás · görgő: finom${M.uid ? ' · [⌫] raktárba' : ''} · [Esc] mégse`;
    return M.ok ? `[E] ${M.uid ? 'áthelyezés' : 'lerakás'}: ${n} · ${gombok}` : `${M.hiba} · ${gombok}`;
  }
  /** Billentyű lerakó módban (az UI előtt kapja: js/ui/ui.js elfogo). true: elnyelve. */
  billentyu(e) {
    if (!this.mod) return false;
    const k = e.key, kk = k.length === 1 ? k.toLowerCase() : k;
    if (e.type !== 'keydown') return true;
    if (k === 'Escape' || kk === 'l') { if (!e.repeat) this.megse(); return true; }
    if (k === 'Backspace' || k === 'Delete') { if (!e.repeat) this.raktarba(); return true; }
    if (kk === 'q') { this.forgat(-LERAK.forgatas); return true; }
    if (kk === 'e' || kk === 'r' || kk === 'w' || kk === 'a' || kk === 's' || kk === 'd' || k === ' ' || k === 'Shift') return false;   // a játéké (mozgás, E, R)
    return true;   // minden más (gyorssáv, Tab, telefon, emote) lerakás közben nem nyílik
  }
}
function racsSzog(a) { return szogNorm(Math.round(a / (Math.PI / 4)) * (Math.PI / 4)); }
