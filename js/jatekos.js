// Kisüsti — gyalogos irányítás: WASD, futás (Shift), ugrás (Space, coyote time + bemeneti puffer), egér-nézelődés
// (pointer lock), a domborzaton jár (y = talaj), ütközik az épületekkel, nem megy vízbe.
// v5 (B menet): első és harmadik személy (V vált; jatekos.nezet = 'elso' | 'harmadik'). Harmadik személyben a
// játékos figurája (szereplok/szereplo.js, ha betöltött) a mozgás irányába fordul, a kamera váll fölött, ütközéssel.
// A figura a járműben is ül (ulj/felall); a jarmu.js JarmuKezelo hívja a csatol(scene)-t.
import * as THREE from 'three';
import { Szereplo, betoltve } from './szereplok/szereplo.js';

/** Billentyű- és egérbemenet (közös a gyalogos és a jármű között). */
export class Bemenet {
  constructor(dom) {
    this.keys = new Set(); this.dx = 0; this.dy = 0; this.lenyomva = new Set(); this.dom = dom;
    // kontroller (kontroller.js tölti frame-enként): tartott virtuális gombok, analóg mozgás/gáz/kormány, gomb-élek
    this.padKeys = new Set(); this.pad = { mozgas: [0, 0], gaz: 0, korm: 0, le: new Set() };
    addEventListener('keydown', e => { if (!this.keys.has(e.code)) this.lenyomva.add(e.code); this.keys.add(e.code); if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    addEventListener('mousemove', e => { if (document.pointerLockElement === dom) { this.dx += e.movementX; this.dy += e.movementY; } });
    dom?.addEventListener('click', () => { if (document.pointerLockElement !== dom) dom.requestPointerLock?.(); });
  }
  van(...codes) { return codes.some(c => this.keys.has(c) || this.padKeys.has(c)); }
  /** Kontroller: virtuális billentyű tartása (élre a most() is igaz lesz). */
  padTart(code, le) { if (le) { if (!this.padKeys.has(code)) { this.padKeys.add(code); this.lenyomva.add(code); } } else this.padKeys.delete(code); }
  /** Egyszeri lenyomás (a képkocka végén törlődik). */
  most(code) { return this.lenyomva.has(code); }
  egerKi() { const r = [this.dx, this.dy]; this.dx = this.dy = 0; return r; }
  kockaVege() { this.lenyomva.clear(); this.pad.le.clear(); }
}

const WALK = 4.3, RUN = 7.2, ACC_G = 16, ACC_AIR = 3, JUMP = 4.6, GRAV = 13, R = 0.34, EYE = 1.65;
const COYOTE = 0.1, BUFFER = 0.12;   // 6 képkocka 60 fps-en; 7 képkocka

export class Jatekos {
  /** vilag: az epitVilag() eredménye (talaj, utk, vizben, BOUNDS) */
  constructor(camera, vilag, bemenet) {
    this.camera = camera; this.V = vilag; this.in = bemenet;
    this.pos = new THREE.Vector3(0, 0, 4); this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0; this.vy = 0; this.foldon = true; this.aktiv = true;
    this.coyote = 0; this.buffer = 0; this.bob = 0; this.camY = null; this.zarolva = false;
    this.erz = 0.0022; this.nezet = 'elso'; this.figura = null; this.tpCam = null; this.figYaw = 0;
  }
  /** A játékos teste harmadik személyhez (a JarmuKezelo hívja). spec: a karakteralkotó leírása. */
  csatol(scene, spec = null) {
    this.scene = scene;
    if (!betoltve() || this.figura) return;
    try { this.figura = new Szereplo(spec || this.testSpec || { nem: 'f', kor: 'kozep', alkat: 'atlag', seed: 4242, nev: 'jatekos' }); } catch (e) { return; }
    this.figura.obj.name = 'jatekos:test'; this.figura.obj.visible = false; scene.add(this.figura.obj);
  }
  /** Beszállás: a figura a jármű ülésére (vezető póz). */
  ulj(v) {
    const f = this.figura; if (!f) return;
    v.test.add(f.obj); f.obj.position.set(v.m.ules[0], v.m.ules[1] - 0.47, v.m.ules[2] - 0.05); f.obj.rotation.set(0, 0, 0);
    // biciklin a 'vezet' (autós) póz csípője 0,26 m-rel a nyereg mögé esne — a csomagtartón ült (mérve 2026-11-25,
    // tools/kerekpar_kep.py): előrébb, hogy az ülőcsont a nyereg közepén legyen
    if (v.tipus === 'bicikli') f.obj.position.z += 0.24;
    f.anim('vezet'); this.figJarmu = v;
    f.kerekparra?.(v.tipus === 'bicikli' ? v : null);   // pedálozó láb, markolatot fogó kéz (szereplo.js)
  }
  felall() { const f = this.figura; if (!f) return; this.scene.add(f.obj); f.obj.rotation.set(0, 0, 0); this.figJarmu = null; f.kerekparra?.(null); f.anim('all'); }
  /** Vezetés közben: a figura csak harmadik személyben látszik. */
  vezetesNezet(v, mod) { if (this.figura) { this.figura.obj.visible = mod !== 'belso'; this.figura.update(1 / 60); } }
  hely(x, z, yawFok = 0, pitchFok = 0) {
    this.pos.set(x, this.V.talaj(x, z), z); this.vel.set(0, 0, 0); this.vy = 0;
    this.yaw = yawFok * Math.PI / 180; this.pitch = pitchFok * Math.PI / 180; this.camY = null;
    this.kamera();
  }
  /** Egér-nézelődés (a jármű is hívhatja). */
  nez(dt) {
    const [dx, dy] = this.in.egerKi();
    this.yaw -= dx * this.erz; this.pitch = THREE.MathUtils.clamp(this.pitch - dy * this.erz, -1.45, 1.45);
    if (this.in.van('ArrowLeft')) this.yaw += 1.8 * dt;
    if (this.in.van('ArrowRight')) this.yaw -= 1.8 * dt;
    if (this.in.van('ArrowUp')) this.pitch = Math.min(1.45, this.pitch + 1.2 * dt);
    if (this.in.van('ArrowDown')) this.pitch = Math.max(-1.45, this.pitch - 1.2 * dt);
  }
  update(dt) {
    if (!this.aktiv) return;
    const I = this.in, V = this.V;
    if (!this.zarolva) this.nez(dt);
    let f = this.zarolva ? 0 : (I.keys.has('KeyW') ? 1 : 0) - (I.keys.has('KeyS') ? 1 : 0);
    let r = this.zarolva ? 0 : (I.keys.has('KeyD') ? 1 : 0) - (I.keys.has('KeyA') ? 1 : 0);
    // kontroller bal kar: analóg (félig döntve lassabban megy); a billentyű elsőbbséget élvez
    if (!f && !r && !this.zarolva && I.pad) { r = I.pad.mozgas[0]; f = -I.pad.mozgas[1]; }
    const run = I.van('ShiftLeft', 'ShiftRight');
    const sp = run ? RUN : WALK;
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    let tx = fx * f + Math.cos(this.yaw) * r, tz = fz * f - Math.sin(this.yaw) * r;
    const n = Math.hypot(tx, tz); if (n > 0) { const k = sp * Math.min(1, n) / n; tx *= k; tz *= k; }
    const a = Math.min(1, (this.foldon ? ACC_G : ACC_AIR) * dt);
    this.vel.x += (tx - this.vel.x) * a; this.vel.z += (tz - this.vel.z) * a;
    // ugrás: coyote time és bemeneti puffer
    if (I.most('Space')) this.buffer = BUFFER; else this.buffer = Math.max(0, this.buffer - dt);
    this.coyote = this.foldon ? COYOTE : Math.max(0, this.coyote - dt);
    if (this.buffer > 0 && this.coyote > 0 && !this.zarolva) { this.vy = JUMP; this.buffer = 0; this.coyote = 0; this.foldon = false; }
    // mozgás + ütközés + víz + határ
    const ox = this.pos.x, oz = this.pos.z;
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    const g0 = V.talaj(this.pos.x, this.pos.z);
    V.utk.resolve(this.pos, R, Math.max(0, this.pos.y - g0));
    if (V.vizben(this.pos.x, this.pos.z)) { this.pos.x = ox; this.pos.z = oz; this.vel.x = this.vel.z = 0; }
    const B = V.BOUNDS;
    this.pos.x = THREE.MathUtils.clamp(this.pos.x, B.x0 + 2, B.x1 - 2); this.pos.z = THREE.MathUtils.clamp(this.pos.z, B.z0 + 2, B.z1 - 2);
    // függőleges: talajkövetés lejtőn (lefelé ráhúz, ha közel), gravitáció
    const g = V.talaj(this.pos.x, this.pos.z);
    this.vy -= GRAV * dt; this.pos.y += this.vy * dt;
    if (this.pos.y <= g || (this.foldon && this.vy <= 0 && this.pos.y - g < 0.35)) { this.pos.y = g; this.vy = 0; this.foldon = true; }
    else this.foldon = false;
    // fejbillegés járás közben (finom: 3 cm)
    const hs = Math.hypot(this.vel.x, this.vel.z);
    if (this.foldon && hs > 0.5) this.bob += dt * hs * 1.9; else this.bob *= 0.9;
    this.kamera(dt);
  }
  kamera(dt = 0) {
    if (this.nezet === 'harmadik' && this.aktiv) return this.kameraTP(dt);
    if (this.figura && this.aktiv) this.figura.obj.visible = false;
    const yEye = this.pos.y + EYE + (this.foldon ? Math.sin(this.bob * 2) * 0.03 * Math.min(1, Math.hypot(this.vel.x, this.vel.z) / 4) : 0);
    // a lépcsős talajon a kamera magassága simítva (a szem nem ugrál)
    this.camY = this.camY == null || !dt ? yEye : this.camY + (yEye - this.camY) * Math.min(1, dt * 18);
    this.camera.position.set(this.pos.x, this.camY, this.pos.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }
  /** Harmadik személy: váll fölötti kamera (jobbra 0,45 m), ütközéssel; a figura a mozgás irányába fordul. */
  kameraTP(dt = 0) {
    const f = this.figura, hs = Math.hypot(this.vel.x, this.vel.z);
    if (f) {
      f.obj.visible = true; f.obj.position.copy(this.pos);
      if (hs > 0.3) { const cel = Math.atan2(this.vel.x, this.vel.z); let d = cel - this.figYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.figYaw += d * Math.min(1, (dt || 1) * 10); }
      f.obj.rotation.y = this.figYaw; f.halad(hs); if (dt) f.update(dt);
    }
    const cam = this.camera, tav = 3.3, oldal = 0.45;
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    const piv = new THREE.Vector3(this.pos.x + rx * oldal, this.pos.y + 1.6, this.pos.z + rz * oldal);
    const dir = new THREE.Vector3(-fx * Math.cos(this.pitch), -Math.sin(this.pitch), -fz * Math.cos(this.pitch));
    let t = tav;
    for (let k = 1; k <= 12; k++) {
      const u = k / 12 * tav, px = piv.x + dir.x * u, pz = piv.z + dir.z * u, py = piv.y + dir.y * u, c = this.V.utk.inside(px, pz, 0.2);
      if ((c && c.h > py - this.V.talaj(px, pz) - 0.2) || py < this.V.talaj(px, pz) + 0.25) { t = Math.max(0.4, (k - 1) / 12 * tav); break; }
    }
    this.tpT = this.tpT == null || !dt || t < this.tpT ? t : this.tpT + (t - this.tpT) * Math.min(1, dt * 4);
    cam.position.copy(piv).addScaledVector(dir, this.tpT);
    cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }
}
