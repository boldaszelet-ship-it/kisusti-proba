// Kisüsti — erőszak: vér. Három réteg, mind olcsó:
//   1. fröccs a találatnál (a csíny-modul részecske-készlete: J.csiny.hat.froccs) és földi cseppfoltok a lövés / ütés
//      irányában — 4 InstancedMesh (négy foltforma), összesen 4 rajzhívás, legfeljebb EH.foltMax folt;
//   2. tócsa a holttest alatt: egy sík, a terep lejtésére fektetve, lassulva nő (EH.tocsaNo mp alatt), nedves fényű;
//   3. a ruha átázik: a figura saját (klónozott) hálóján a seb körüli csúcsszínek sötétvörösre váltanak — nincs új
//      anyag, nincs új rajzhívás. A seb helyét a csontváz kötési teréből számoljuk vissza (a csont, amelyikhez közel van).
import * as THREE from 'three';
import { EH } from './adat.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _o = new THREE.Object3D();
const FEL = new THREE.Vector3(0, 1, 0);
const BURKOLT = new Set([1, 2, 3, 4, 8, 9, 13, 20]);   // vilag/adat.js F: aszfalt, régi út, földút, padka, udvar, burkolat, beton, kavics

/** Szabálytalan vérfolt (alfa a formában): fő paca + csepp-szatellitek + a szélén fröccs-ujjak. sima: tócsa (lekerekebb). */
function foltTex(seed, sima = false) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  let s = seed * 9301 + 49297; const R = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const paca = (x, y, r, a) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(74,5,4,${a})`); gr.addColorStop(0.55, `rgba(104,9,6,${a})`); gr.addColorStop(0.88, `rgba(126,15,9,${a * 0.9})`); gr.addColorStop(1, 'rgba(126,15,9,0)');
    g.fillStyle = gr; g.beginPath();
    const n = 18; for (let i = 0; i <= n; i++) { const t = i / n * Math.PI * 2, rr = r * (sima ? 0.88 + R() * 0.12 : 0.7 + R() * 0.3); g.lineTo(x + Math.cos(t) * rr, y + Math.sin(t) * rr); }
    g.fill();
  };
  paca(128, 128, sima ? 112 : 70, 0.96);
  if (!sima) {
    for (let i = 0; i < 9; i++) { const a = R() * 7, d = 60 + R() * 55; paca(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 5 + R() * 14, 0.9); }
    // fröccs-ujjak: vékony, kifutó csíkok
    g.strokeStyle = 'rgba(80,6,5,0.85)'; g.lineCap = 'round';
    for (let i = 0; i < 6; i++) { const a = R() * 7; g.lineWidth = 2 + R() * 4; g.beginPath(); g.moveTo(128 + Math.cos(a) * 50, 128 + Math.sin(a) * 50); g.lineTo(128 + Math.cos(a) * (95 + R() * 25), 128 + Math.sin(a) * (95 + R() * 25)); g.stroke(); }
  } else {
    for (let i = 0; i < 7; i++) { const a = R() * 7, d = 70 + R() * 35; paca(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 18 + R() * 22, 0.95); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function verAnyag(map) {
  return new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.22, metalness: 0.05, color: 0xffffff,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
}
/** A terep normálja (x, z)-ben, a talajfüggvényből. */
export function terepNormal(talaj, x, z, e = 0.35, out = new THREE.Vector3()) {
  const hx = talaj(x + e, z) - talaj(x - e, z), hz = talaj(x, z + e) - talaj(x, z - e);
  return out.set(-hx / (2 * e), 1, -hz / (2 * e)).normalize();
}

export class Ver {
  constructor(J) {
    this.J = J;
    const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);   // a sík +y felé néz
    this.N = Math.ceil(EH.foltMax / 4);
    this.retegek = [0, 1, 2, 3].map(i => {
      const m = new THREE.InstancedMesh(geo, verAnyag(foltTex(11 + i * 7)), this.N);
      m.name = 'eroszak:verfolt'; m.count = 0; m.visible = false; m.frustumCulled = false;   // üresen nem rajzol (0 rajzhívás) m.receiveShadow = true; m.renderOrder = 3;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); J.scene.add(m);
      return { m, kov: 0, db: 0 };
    });
    this.tocsaGeo = geo;
    this.tocsaTex = [foltTex(101, true), foltTex(131, true)];
    this.tocsak = [];
    this.stat = { folt: 0, tocsa: 0, ruha: 0 };
  }
  get talaj() { return this.J.V.talaj; }
  /** A matrica magassága. Az utak és a burkolt terek külön hálók a terep fölött (vilag/utak.js: főút +7, régi út +5,5,
   *  tér +5 cm), a terepháló pedig cellánként egyenesekkel közelíti a talajfüggvényt — ezért a felület szerint emelünk
   *  (a grafika/matrica.js mintájára); a lejtést a terep normáljához döntés követi. */
  _y(x, z) { const k = this.J.V.felulet?.(x, z); return this.talaj(x, z) + (BURKOLT.has(k) ? 0.1 : 0.055); }

  /** Fröccs a levegőben (a találat pontján, az irányban). n: erő 0–1. */
  froccs(p, irany, n = 0.5) {
    const hat = this.J.csiny?.hat; if (!hat) return;
    const db = Math.round(6 + 22 * n);
    hat.froccs(p, db, 0x6a0806, 1.2 + 2.2 * n, { mp: 0.9, fel: 0.7, irany: irany ? _v.copy(irany).multiplyScalar(0.55 + n * 0.5) : null, szoras: 0.55 });
    hat.froccs(p, Math.round(db * 0.4), 0x3e0302, 0.8 + n, { mp: 1.2, fel: 0.4, szoras: 0.4 });
  }
  /** Cseppfoltok a földön: a pontból az irányban, 0,3–2,4 m-en szétszórva (n: erő 0–1). */
  foltok(p, irany, n = 0.5) {
    const db = Math.max(1, Math.round(1 + n * 4));
    for (let i = 0; i < db; i++) {
      const d = rnd(0.2, 0.6 + n * 1.8), szor = rnd(-0.5, 0.5) * (0.3 + d * 0.4);
      const ix = irany ? irany.x : 0, iz = irany ? irany.z : 0, il = Math.hypot(ix, iz) || 1;
      const x = p.x + ix / il * d - iz / il * szor, z = p.z + iz / il * d + ix / il * szor;
      this.folt(x, z, rnd(0.12, 0.28) * (0.6 + n * 0.8));
    }
  }
  /** Egy földi folt (x, z, sugár m). */
  folt(x, z, r) {
    const L = this.retegek[(Math.random() * 4) | 0], i = L.kov; L.kov = (L.kov + 1) % this.N; L.db = Math.min(this.N, L.db + 1);
    const y = this._y(x, z, r);
    terepNormal(this.talaj, x, z, 0.2, _n); _q.setFromUnitVectors(FEL, _n);
    _o.quaternion.copy(_q); _o.rotateY(Math.random() * 7); _o.position.set(x, y, z); _o.scale.set(r * 2, 1, r * 2 * rnd(0.7, 1.2)); _o.updateMatrix();
    L.m.setMatrixAt(i, _o.matrix); L.m.count = L.db; L.m.visible = true; L.m.instanceMatrix.needsUpdate = true;
    this.stat.folt++;
  }
  /** Tócsa egy pontban: lassulva nő max sugárig (mp alatt). Visszaad: a fogantyú ({m, kesz()}). */
  tocsa(p, max, mp = EH.tocsaNo, azonnal = false) {
    const mat = verAnyag(this.tocsaTex[this.tocsak.length % 2]); mat.roughness = 0.12; mat.metalness = 0.1;
    const m = new THREE.Mesh(this.tocsaGeo, mat); m.name = 'eroszak:tocsa'; m.renderOrder = 2; m.receiveShadow = true;
    const y = this._y(p.x, p.z, max * 0.8) - 0.01;
    terepNormal(this.talaj, p.x, p.z, 0.45, _n); m.quaternion.setFromUnitVectors(FEL, _n); m.rotateY(Math.random() * 7);
    m.position.set(p.x, y, p.z); m.scale.setScalar(0.01);
    this.J.scene.add(m);
    const T = { m, t: azonnal ? mp : 0, mp, max };
    this._meret(T); this.tocsak.push(T); this.stat.tocsa++;
    return T;
  }
  _meret(T) { const u = Math.min(1, T.t / T.mp), k = 1 - (1 - u) ** 2.4; const r = Math.max(0.05, T.max * k) * 2; T.m.scale.set(r, 1, r * 0.86); }
  tocsaTorol(T) { if (!T) return; T.m.removeFromParent(); T.m.material.dispose(); this.tocsak = this.tocsak.filter(x => x !== T); }

  /**
   * A ruha átázik a seb körül: a figura (Szereplo) hálóján a pont körüli csúcsszínek sötétvörösek lesznek. A háló
   * geometriáját először klónozzuk (a figuragyár ugyanazt a geometriát több figurán is használja).
   */
  ruhaFolt(sz, pont, r = EH.ruhaFoltR) {
    const mesh = sz?.mesh; if (!mesh || !sz.skel) return false;
    if (!mesh.userData.sajatGeo) { mesh.geometry = mesh.geometry.clone(); mesh.userData.sajatGeo = true; }
    const geo = mesh.geometry, pos = geo.attributes.position, col = geo.attributes.color; if (!col) return false;
    // a legközelebbi fő csont (a seb ehhez tartozik) — világtérben
    const B = sz.skel.bones; let bi = -1, bd = 1e9;
    for (let i = 0; i < B.length; i++) {
      const b = B[i]; if (!/^(Hips|Abdomen|Torso|Chest|Neck|Head|UpperArm|LowerArm|UpperLeg|LowerLeg)/.test(b.name)) continue;
      b.getWorldPosition(_v); const d = _v.distanceToSquared(pont); if (d < bd) { bd = d; bi = i; }
    }
    if (bi < 0) return false;
    // világ → kötési (geometria-) tér: v = bindMatrix⁻¹ · boneInverse⁻¹ · boneWorld⁻¹ · p
    const b = B[bi]; b.updateWorldMatrix(true, false);
    _m.copy(b.matrixWorld).multiply(sz.skel.boneInverses[bi]).multiply(mesh.bindMatrix);
    const sk = Math.cbrt(Math.abs(_m.determinant())) || 1;
    const inv = _m.clone().invert(), lp = pont.clone().applyMatrix4(inv), rr = r / sk, rr2 = rr * rr;
    let db = 0;
    for (let i = 0; i < pos.count; i++) {
      const dx = pos.getX(i) - lp.x, dy = pos.getY(i) - lp.y, dz = pos.getZ(i) - lp.z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > rr2) continue;
      // a szél felé gyengül, szabálytalanul (a szövet szívja)
      const k = Math.min(1, (1 - Math.sqrt(d2) / rr) * 1.6 + (Math.sin(i * 12.9898) * 0.5 + 0.5) * 0.25);
      const cr = col.getX(i), cg = col.getY(i), cb = col.getZ(i);
      col.setXYZ(i, cr + (0.16 - cr) * k * 0.92, cg + (0.012 - cg) * k * 0.96, cb + (0.01 - cb) * k * 0.96);
      db++;
    }
    col.needsUpdate = true; this.stat.ruha += db;
    return db > 0;
  }

  update(dt) {
    for (const T of this.tocsak) if (T.t < T.mp) { T.t += dt; this._meret(T); }
  }
  /** Minden vér le (napváltás, betöltés). */
  torolMind() {
    for (const L of this.retegek) { L.m.count = 0; L.db = 0; L.kov = 0; L.m.visible = false; }
    for (const T of [...this.tocsak]) this.tocsaTorol(T);
  }
  allapot() { return { foltok: this.retegek.reduce((n, L) => n + L.db, 0), tocsak: this.tocsak.length, ...this.stat }; }
}
