// Kisüsti — hal a vízben: ha a játékos a víz közelében van, néhány másodpercenként egy hal kiugrik
// (ív, csavarodás, csobbanó gyűrű és fröccs), a horgászat halmodelljével. Egy hal + egy gyűrű + egy fröccs,
// egyszerre egy ugrás: a rajzhívás-többlet legfeljebb 3, és csak a víz közelében.
import * as THREE from 'three';
import { vizben, vizszint } from '../terep.js';
import { halHalo, HorgaszHang } from '../../horgaszat/bot.js';

const FAJOK = [['ponty', 3.5], ['csuka', 4.0], ['keszeg', 1.2], ['harcsa', 6.0], ['ponty', 2.4]];

export class HalUgras {
  constructor(J, scene) {
    this.J = J; this.scene = scene; this.db = 0; this.t = 0;
    this._var = 2 + Math.random() * 3; this._u = null; this._halak = new Map();
    const gm = new THREE.MeshBasicMaterial({ color: 0xdfeef2, transparent: true, opacity: 0, depthWrite: false });
    this.gyuru = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 40), gm); this.gyuru.rotation.x = -Math.PI / 2;
    this.gyuru.visible = false; this.gyuru.renderOrder = 2; this.gyuru.name = 'hal:gyuru'; scene.add(this.gyuru);
    // fröccs: 24 csepp egy Points-ban
    const N = 24, pos = new Float32Array(N * 3); this._cv = Array.from({ length: N }, () => new THREE.Vector3());
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.froccs = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xeaf6f8, size: 0.12, transparent: true, opacity: 0.9, depthWrite: false }));
    this.froccs.visible = false; this.froccs.frustumCulled = false; this.froccs.name = 'hal:froccs'; scene.add(this.froccs);
    this.hang = J.hang ? new HorgaszHang(J.hang) : null;
  }

  _hal(f, kg) {
    const k = f + kg; if (!this._halak.has(k)) {
      const g = halHalo(f, kg); g.rotation.set(0, 0, 0); g.scale.multiplyScalar(1.6); g.visible = false; g.name = 'hal:ugro';   // stilizált: a valódinál nagyobb, hogy messziről is olvasható legyen
      g.traverse(o => { if (o.isMesh) o.castShadow = false; });
      this.scene.add(g); this._halak.set(k, g);
    }
    return this._halak.get(k);
  }

  /** Egy ugrás most, a megadott (vagy a játékos melletti) vízponton. Igaz, ha talált vizet. */
  ugrik(x = null, z = null) {
    const p = this.J.jatekosPoz?.() || this.J.camera.position;
    if (x == null) {
      for (let i = 0; i < 10 && x == null; i++) {
        const a = Math.random() * Math.PI * 2, r = 7 + Math.random() * 28, cx = p.x + Math.sin(a) * r, cz = p.z + Math.cos(a) * r;
        if (vizben(cx, cz) && vizben(cx + 1.2, cz) && vizben(cx - 1.2, cz)) { x = cx; z = cz; }
      }
      if (x == null) return false;
    }
    if (this._u) this._u.hal.visible = false;
    const [f, kg] = FAJOK[this.db % FAJOK.length], hal = this._hal(f, kg), y = vizszint(z);
    // keresztben a nézésre (oldalról látszik az ív), kis szórással
    const cam = this.J.camera.position, oldal = Math.atan2(x - cam.x, z - cam.z) + (Math.random() < 0.5 ? 1 : -1) * Math.PI / 2;
    const T = 0.8 + Math.random() * 0.25, H = 0.7 + Math.random() * 0.5, yaw = oldal + (Math.random() - 0.5) * 0.6, L = 1.3 + Math.random() * 0.7;
    this._u = { hal, x, z, y, T, H, yaw, L, t: 0, be: false };
    hal.visible = true; this.db++;
    this._csobb(x, z, y, 0.6);
    return true;
  }

  _csobb(x, z, y, ero) {
    this._g = { t: 0, ero }; this.gyuru.position.set(x, y + 0.03, z); this.gyuru.visible = true;
    const pa = this.froccs.geometry.attributes.position;
    for (let i = 0; i < this._cv.length; i++) {
      const a = Math.random() * Math.PI * 2, s = 0.6 + Math.random() * 1.4;
      this._cv[i].set(Math.sin(a) * s * ero, (2.2 + Math.random() * 2.2) * ero, Math.cos(a) * s * ero);
      pa.setXYZ(i, x, y + 0.05, z);
    }
    pa.needsUpdate = true; this.froccs.visible = true; this.froccs.material.opacity = 0.9; this._fy = y;
    try { this.hang?.csobban?.(this.gyuru.position, 0.25 + ero * 0.35); } catch (e) { /* nincs hang */ }
  }

  update(dt) {
    this.t += dt;
    const p = this.J.jatekosPoz?.() || this.J.camera.position;
    const u = this._u;
    if (u) {
      u.t += dt; const s = u.t / u.T;
      if (s >= 1) { u.hal.visible = false; this._u = null; this._csobb(u.x + Math.sin(u.yaw) * u.L, u.z + Math.cos(u.yaw) * u.L, u.y, 1); }
      else {
        // parabola-ív, a hal a röppálya érintője mentén dől, közben csavarodik egyet
        const d = (s - 0.5) * u.L, yy = u.y - 0.25 + 4 * u.H * s * (1 - s);
        u.hal.position.set(u.x + Math.sin(u.yaw) * (d + u.L / 2), yy, u.z + Math.cos(u.yaw) * (d + u.L / 2));
        u.hal.rotation.set(-Math.atan2(4 * u.H * (1 - 2 * s), u.L), u.yaw, Math.sin(s * Math.PI * 2) * 0.5, 'YXZ');
      }
    }
    if (this._g) {
      const g = this._g; g.t += dt; const k = g.t / 1.6;
      if (k >= 1) { this.gyuru.visible = false; this._g = null; }
      else { this.gyuru.scale.setScalar(0.25 + k * 1.9 * g.ero); this.gyuru.material.opacity = 0.75 * (1 - k); }
    }
    if (this.froccs.visible) {
      const pa = this.froccs.geometry.attributes.position; let el = 0;
      for (let i = 0; i < this._cv.length; i++) {
        const v = this._cv[i]; v.y -= 9.8 * dt;
        const ny = pa.getY(i) + v.y * dt;
        if (ny > this._fy) { pa.setXYZ(i, pa.getX(i) + v.x * dt, ny, pa.getZ(i) + v.z * dt); el++; } else pa.setY(i, this._fy - 1);
      }
      pa.needsUpdate = true; this.froccs.material.opacity *= Math.max(0, 1 - dt * 1.5);
      if (!el) this.froccs.visible = false;
    }
    // időzítő: csak ha víz van a közelben (gyors előszűrés a folyóra), nappal sűrűbben
    if (!u && (this._var -= dt) <= 0) {
      this._var = 3 + Math.random() * 5;
      if (Math.abs(p.x - 385) < 60) this.ugrik();
    }
  }

  dispose() {
    for (const o of [this.gyuru, this.froccs, ...this._halak.values()]) this.scene.remove(o);
  }
}
