// Kisüsti — horgászat: a bot, a damil, az úszó, a kifogott hal (hálók), és a saját szintetizált hangok (csobbanás, orsó,
// szakadás, piszkálás). Egy Szerelek = egy játékos felszerelése (a sajátod és minden társé).
import * as THREE from 'three';
import { HALAK } from './halak.js';

const Y = new THREE.Vector3(0, 1, 0);
const tv = new THREE.Vector3(), tv2 = new THREE.Vector3(), tq = new THREE.Quaternion();
const VONAL_N = 28;

let ANYAG = null;
function anyagok() {
  if (ANYAG) return ANYAG;
  ANYAG = {
    bot: new THREE.MeshStandardMaterial({ color: 0x2a3a2e, roughness: 0.35, metalness: 0.2 }),
    nyel: new THREE.MeshStandardMaterial({ color: 0xb08a5a, roughness: 0.9 }),
    orso: new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.35, metalness: 0.8 }),
    piros: new THREE.MeshStandardMaterial({ color: 0xe0321e, roughness: 0.5, emissive: 0x3a0800 }),
    feher: new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.5 }),
    damil: new THREE.LineBasicMaterial({ color: 0xe8e8e0, transparent: true, opacity: 0.75 }),
  };
  return ANYAG;
}

/** A bot (3,2 m, a +Y tengely mentén; a töve az origó). */
function botHalo() {
  const A = anyagok(), g = new THREE.Group(); g.name = 'horgasz:bot';
  const nyel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.42, 8), A.nyel); nyel.position.y = 0.21;
  const szar = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.012, 2.8, 6), A.bot); szar.position.y = 0.42 + 1.4;
  const orso = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.035, 12), A.orso); orso.rotation.z = Math.PI / 2; orso.position.set(0.04, 0.34, 0);
  const kar = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, 0.05), A.orso); kar.position.set(0.06, 0.34, 0.025); orso.userData.kar = kar;
  for (const m of [nyel, szar, orso, kar]) { m.castShadow = true; g.add(m); }
  g.userData.orso = orso; g.userData.hossz = 3.22;
  return g;
}
function uszoHalo() {
  const A = anyagok(), g = new THREE.Group(); g.name = 'horgasz:uszo';
  const test = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), A.feher); test.scale.y = 1.5;
  const fej = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.06, 10), A.piros); fej.position.y = 0.06;
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.08, 5), A.piros); antenna.position.y = 0.12;
  g.add(test, fej, antenna); g.scale.setScalar(1.6);   // kicsit nagyobb a valódinál: 15 m-ről is látszódjon
  return g;
}
/** A kifogott hal (egyszerű, de faj szerint színezett és arányos test + farok). */
export function halHalo(f, kg) {
  const H = HALAK[f], g = new THREE.Group(); g.name = 'horgasz:hal';
  if (!H) {   // kacat: egy doboz a megfelelő színnel
    const szin = { gumicsizma: 0x1d2a1d, kerekpar: 0x6b2a22, jegyzokonyv: 0xd8d2b8, projekttabla: 0x2d4f9e }[f] || 0x555555;
    const m = f === 'kerekpar' ? new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.025, 6, 20), new THREE.MeshStandardMaterial({ color: szin, roughness: 0.8 }))
      : new THREE.Mesh(new THREE.BoxGeometry(f === 'jegyzokonyv' ? 0.21 : f === 'projekttabla' ? 0.9 : 0.12, f === 'gumicsizma' ? 0.42 : f === 'projekttabla' ? 0.6 : 0.3, f === 'gumicsizma' ? 0.28 : 0.01), new THREE.MeshStandardMaterial({ color: szin, roughness: 0.7 }));
    m.position.y = -0.25; g.add(m); return g;
  }
  const sk = Math.cbrt(kg / ((H.min + H.max) / 2)) * H.hossz, c = new THREE.Color(...H.szin);
  const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.25 });
  const has = new THREE.MeshStandardMaterial({ color: c.clone().lerp(new THREE.Color(0xf0e8d0), 0.55), roughness: 0.4 });
  const test = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), m);
  const lapos = f === 'keszeg' ? [0.12, 0.42, 1] : f === 'csuka' ? [0.13, 0.16, 1] : f === 'harcsa' ? [0.2, 0.18, 1] : [0.2, 0.3, 1];
  test.scale.set(...lapos); g.add(test);
  const alj = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), has); alj.scale.set(lapos[0] * 0.9, lapos[1] * 0.6, 0.85); alj.position.y = -lapos[1] * 0.18; g.add(alj);
  const farok = new THREE.Mesh(new THREE.ConeGeometry(lapos[1] * 0.55, 0.22, 4), m); farok.rotation.x = -Math.PI / 2; farok.scale.x = 0.25; farok.position.z = -0.56; g.add(farok);
  if (f === 'harcsa' || f === 'ponty') for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.002, f === 'harcsa' ? 0.35 : 0.06, 4), m); b.rotation.z = s * 1.1; b.position.set(s * 0.05, -0.02, 0.47); g.add(b); }
  const szem = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.2 }));
  szem.position.set(lapos[0] * 0.45, lapos[1] * 0.12, 0.36); g.add(szem);
  for (const ch of g.children) ch.castShadow = true;
  g.scale.setScalar(sk);
  // a horgon lóg: fejjel fölfelé
  g.rotation.x = Math.PI / 2; g.userData.lent = 0.5 * sk;
  return g;
}

/** Egy játékos felszerelése: bot, damil, úszó. Világtérben él (a scene-ben), a pozíciót a hívó adja meg frame-enként. */
export class Szerelek {
  constructor(scene) {
    this.scene = scene;
    this.bot = botHalo(); this.uszo = uszoHalo();
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(VONAL_N * 3), 3));
    this.vonal = new THREE.Line(geo, anyagok().damil); this.vonal.frustumCulled = false; this.vonal.name = 'horgasz:damil';
    this.hegy = new THREE.Vector3(); this.uszoPoz = new THREE.Vector3(); this.lathato = false; this.hal = null;
    this.bot.visible = this.uszo.visible = this.vonal.visible = false;
    scene.add(this.bot, this.uszo, this.vonal);
  }
  /** A bot töve és iránya (világ); a hegy kiszámolódik. hajlas: 0–1 (fárasztáskor a hegy lehajlik az úszó felé). */
  botAllit(alap, irany, hajlas = 0, cel = null) {
    const b = this.bot, d = tv.copy(irany).normalize();
    if (cel && hajlas > 0) { tv2.copy(cel).sub(alap).normalize(); d.lerp(tv2, Math.min(0.55, hajlas * 0.5)).normalize(); }
    b.position.copy(alap); b.quaternion.setFromUnitVectors(Y, d);
    this.hegy.copy(alap).addScaledVector(d, b.userData.hossz * (1 - hajlas * 0.06));
    b.userData.orso.userData.kar && (b.userData.orso.rotation.x += 0);
  }
  orsoForog(dt, seb) { const k = this.bot.userData.orso; k.rotation.x += dt * seb; }
  /** A damil: a hegytől az úszóig, belógással (laza: 0–1). */
  vonalAllit(laza = 0.3, mely = null) {
    const a = this.vonal.geometry.attributes.position, h = this.hegy, u = this.uszoPoz, L = h.distanceTo(u), sag = laza * Math.min(2.2, L * 0.09);
    for (let i = 0; i < VONAL_N; i++) {
      const t = i / (VONAL_N - 1), x = h.x + (u.x - h.x) * t, z = h.z + (u.z - h.z) * t;
      let y = h.y + (u.y - h.y) * t - sag * 4 * t * (1 - t);
      if (mely != null && y < mely) y = mely;
      a.setXYZ(i, x, y, z);
    }
    a.needsUpdate = true;
  }
  mutat(bot, uszo) { this.bot.visible = bot; this.uszo.visible = uszo; this.vonal.visible = bot && uszo; }
  halMutat(f, kg) {
    this.halTorol();
    if (!f) return;
    this.hal = halHalo(f, kg); this.scene.add(this.hal);
  }
  halTorol() { if (this.hal) { this.scene.remove(this.hal); this.hal.traverse(o => { o.geometry?.dispose?.(); }); this.hal = null; } }
  torol() { this.halTorol(); this.scene.remove(this.bot, this.uszo, this.vonal); }
}

// ---------------------------------------------------------------- hangok (Web Audio, a játék hangmotorjának buszán)
/** Rövid szintetizált hangok: a hang.js AudioContextjén és sfx-buszán, távolsággal halkulva. */
export class HorgaszHang {
  constructor(hang) { this.hang = hang; this._zaj = null; }
  _ctx() { const h = this.hang; if (!h || !h._ready?.()) return null; return h.ctx; }
  _ki(c) { return this.hang.sfxBus || c.destination; }
  _zajBuf(c) {
    if (this._zaj) return this._zaj;
    const b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return (this._zaj = b);
  }
  _vol(pos, vol) {
    if (!pos) return vol;
    const L = this.hang._lp || { x: 0, z: 0 }, d = Math.hypot(pos.x - L.x, pos.z - L.z);
    return vol * Math.max(0, 1 - d / 40) / (1 + d * 0.08);
  }
  /** Csobbanás: szűrt zaj-löket (erő: 0–1, a nagy hal / a dobás nagyobbat csobban). */
  csobban(pos, ero = 0.5) {
    const c = this._ctx(); if (!c) return; const v = this._vol(pos, 0.5 + ero * 0.6); if (v < 0.01) return;
    const t = c.currentTime, s = c.createBufferSource(); s.buffer = this._zajBuf(c);
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(1800 - ero * 900, t); f.frequency.exponentialRampToValueAtTime(380, t + 0.35); f.Q.value = 0.9;
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25 + ero * 0.35);
    s.connect(f); f.connect(g); g.connect(this._ki(c)); s.start(t, Math.random() * 0.5); s.stop(t + 0.8);
    // „blubb”: lefelé csúszó szinusz
    const o = c.createOscillator(), og = c.createGain(); o.frequency.setValueAtTime(420 - ero * 200, t); o.frequency.exponentialRampToValueAtTime(110, t + 0.18);
    og.gain.setValueAtTime(v * 0.35, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.2); o.connect(og); og.connect(this._ki(c)); o.start(t); o.stop(t + 0.25);
  }
  /** Piszkálás: apró „plip”. */
  plip(pos) {
    const c = this._ctx(); if (!c) return; const v = this._vol(pos, 0.35); if (v < 0.01) return;
    const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(380, t + 0.07);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.09); o.connect(g); g.connect(this._ki(c)); o.start(t); o.stop(t + 0.12);
  }
  /** A dobás suhintása. */
  suhint(ero = 0.5) {
    const c = this._ctx(); if (!c) return;
    const t = c.currentTime, s = c.createBufferSource(); s.buffer = this._zajBuf(c);
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2; f.frequency.setValueAtTime(600, t); f.frequency.exponentialRampToValueAtTime(2600, t + 0.18);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.18 + ero * 0.25, t + 0.07); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    s.connect(f); f.connect(g); g.connect(this._ki(c)); s.start(t); s.stop(t + 0.35);
    // a damil zúgása az orsóról
    const o = c.createOscillator(), og = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(1400, t + 0.05); o.frequency.exponentialRampToValueAtTime(700, t + 0.7);
    og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(0.02, t + 0.1); og.gain.exponentialRampToValueAtTime(0.0005, t + 0.8);
    o.connect(og); og.connect(this._ki(c)); o.start(t); o.stop(t + 0.85);
  }
  /** Orsó-kattogás (tekerés közben hívd ~12-szer mp-enként) és a fék visítása (ha a hal húz). */
  kattan(fek = 0) {
    const c = this._ctx(); if (!c) return;
    const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = 'square'; o.frequency.value = fek > 0.3 ? 2200 + fek * 900 : 3200;
    g.gain.setValueAtTime(fek > 0.3 ? 0.03 + fek * 0.03 : 0.025, t); g.gain.exponentialRampToValueAtTime(0.0005, t + (fek > 0.3 ? 0.05 : 0.018));
    o.connect(g); g.connect(this._ki(c)); o.start(t); o.stop(t + 0.06);
  }
  /** A damil elpattan. */
  pattan() {
    const c = this._ctx(); if (!c) return;
    const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(2400, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.12);
    g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25); o.connect(g); g.connect(this._ki(c)); o.start(t); o.stop(t + 0.3);
  }
}
