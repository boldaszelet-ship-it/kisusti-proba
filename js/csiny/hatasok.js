// Kisüsti — csínytevés: a látvány. Részecskék (három Points, egy-egy rajzhívás), foltok (záptojás, korom, dara a földön,
// a falon és a figurán), bűzfelhő legyekkel, a képernyőre kenődő maszat. Fény nem kerül a jelenetbe (a lámpaszám-
// változás minden anyagot újrafordítana): a petárda villanása additív folt.
import * as THREE from 'three';
import { BuzReteg } from './buzfelho.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const _o = new THREE.Object3D();
const vaszon = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

/** Lágy kör a részecskékhez. */
const KOR = vaszon(64, 64, (c, w) => { const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, w); });
const FUST = vaszon(128, 128, (c, w) => {
  for (let i = 0; i < 9; i++) { const x = w / 2 + rnd(-22, 22), y = w / 2 + rnd(-22, 22), r = rnd(22, 40); const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, w); }
});

// ------------------------------------------------------------------ részecskék
class Pool {
  constructor(scene, N, meret, map, additiv = false) {
    this.N = N; this.i = 0;
    const g = new THREE.BufferGeometry();
    this.p = new Float32Array(N * 3).fill(-1e4); this.c = new Float32Array(N * 4);
    this.v = new Float32Array(N * 3); this.ell = new Float32Array(N); this.elet = new Float32Array(N); this.grav = new Float32Array(N); this.alfa = new Float32Array(N);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.c, 4).setUsage(THREE.DynamicDrawUsage));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this.m = new THREE.PointsMaterial({ size: meret, map, vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true,
      blending: additiv ? THREE.AdditiveBlending : THREE.NormalBlending, fog: true });
    this.me = new THREE.Points(g, this.m); this.me.frustumCulled = false; this.me.renderOrder = 5; this.me.name = 'csiny:reszecske';
    scene.add(this.me); this.g = g; this.elo = 0;
  }
  /** Egy részecske: hely, sebesség, szín (THREE.Color), alfa, élettartam (mp), gravitáció-szorzó. */
  add(x, y, z, vx, vy, vz, szin, alfa, mp, grav = 1) {
    const i = this.i; this.i = (i + 1) % this.N;
    this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3);
    this.c.set([szin.r, szin.g, szin.b, alfa], i * 4); this.alfa[i] = alfa; this.ell[i] = mp; this.elet[i] = mp; this.grav[i] = grav;
    this.elo = Math.max(this.elo, mp);
  }
  update(dt, talaj, fenyes) {
    if (this.elo <= 0) return;
    this.elo -= dt;
    const p = this.p, v = this.v, c = this.c;
    for (let i = 0; i < this.N; i++) {
      if (this.elet[i] <= 0) continue;
      this.elet[i] -= dt;
      if (this.elet[i] <= 0) { p[i * 3 + 1] = -1e4; c[i * 4 + 3] = 0; continue; }
      v[i * 3 + 1] -= 9.8 * this.grav[i] * dt;
      if (this.grav[i] < 0.2) { v[i * 3] *= 1 - dt * 0.8; v[i * 3 + 2] *= 1 - dt * 0.8; v[i * 3 + 1] *= 1 - dt * 0.6; }
      p[i * 3] += v[i * 3] * dt; p[i * 3 + 1] += v[i * 3 + 1] * dt; p[i * 3 + 2] += v[i * 3 + 2] * dt;
      if (this.grav[i] >= 0.2) { const ty = talaj(p[i * 3], p[i * 3 + 2]); if (p[i * 3 + 1] < ty + 0.02) { p[i * 3 + 1] = ty + 0.02; v[i * 3] *= 0.3; v[i * 3 + 1] = 0; v[i * 3 + 2] *= 0.3; } }
      const u = this.elet[i] / this.ell[i];
      c[i * 4 + 3] = this.alfa[i] * Math.min(1, u * 3) * fenyes;
    }
    this.g.attributes.position.needsUpdate = true; this.g.attributes.color.needsUpdate = true;
  }
  dispose() { this.me.removeFromParent(); this.g.dispose(); this.m.dispose(); }
}

// ------------------------------------------------------------------ foltok
function foltTex(fajta) {
  return vaszon(256, 256, (c, w) => {
    const R = Math.random;
    const blob = (x, y, r, n = 14, egyen = 0.35) => { c.beginPath(); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, rr = r * (1 - egyen / 2 + R() * egyen); const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr; if (i) c.lineTo(px, py); else c.moveTo(px, py); } c.closePath(); c.fill(); };
    if (fajta === 'tojas') {
      c.fillStyle = 'rgba(232,226,190,.55)'; blob(128, 128, 92, 18, 0.55);                 // a fehérje, áttetszőn
      for (let i = 0; i < 9; i++) { const a = R() * 7, d = rnd(70, 118); c.fillStyle = 'rgba(232,226,190,.5)'; blob(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, rnd(6, 16), 9); }
      const g = c.createRadialGradient(118, 118, 4, 128, 128, 46); g.addColorStop(0, '#ffe36a'); g.addColorStop(0.6, '#e9a91c'); g.addColorStop(1, '#a8761a');
      c.fillStyle = g; blob(128, 128, 40, 14, 0.4);                                         // a sárgája szétkenve
      c.fillStyle = 'rgba(120,140,40,.45)'; blob(150, 140, 18, 10);                         // záp: zöldes foltok
      c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.ellipse(112, 112, 9, 5, -0.6, 0, 7); c.fill();   // csillanás
      for (let i = 0; i < 7; i++) { c.fillStyle = '#efe7d6'; c.save(); c.translate(rnd(70, 190), rnd(70, 190)); c.rotate(R() * 7); c.fillRect(-5, -3, rnd(6, 13), rnd(4, 8)); c.restore(); }   // héjdarabok
    } else if (fajta === 'korom') {
      const g = c.createRadialGradient(128, 128, 5, 128, 128, 120); g.addColorStop(0, 'rgba(10,8,6,.85)'); g.addColorStop(0.5, 'rgba(25,20,15,.45)'); g.addColorStop(1, 'rgba(30,25,20,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, w);
      for (let i = 0; i < 10; i++) { c.fillStyle = `rgba(${150 + R() * 60 | 0},20,20,.8)`; c.fillRect(rnd(60, 190), rnd(60, 190), rnd(3, 9), rnd(2, 5)); }   // piros papírfoszlány
    } else if (fajta === 'dara') {
      for (let i = 0; i < 420; i++) { const a = R() * 7, d = Math.sqrt(R()) * 110; c.fillStyle = `hsl(${42 + R() * 10},${80 + R() * 15}%,${45 + R() * 20}%)`; c.beginPath(); c.arc(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, rnd(1.5, 3.4), 0, 7); c.fill(); }
    } else if (fajta === 'nedves') {
      c.fillStyle = 'rgba(40,36,30,.45)'; blob(128, 128, 100, 20, 0.5);
      for (let i = 0; i < 10; i++) { const a = R() * 7, d = rnd(80, 120); blob(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, rnd(5, 12), 8); }
    }
  });
}

export class Hatasok {
  /** J: a játék állapota (scene, camera, V). */
  constructor(J) {
    this.J = J; const sc = J.scene;
    this.csepp = new Pool(sc, 900, 0.07, KOR);              // fröccs, víz, dara, szikra, toll
    this.pamacs = new Pool(sc, 220, 1.6, FUST);             // bűz, füst, por
    this.villan = new Pool(sc, 24, 4.5, KOR, true);         // a petárda villanása (additív)
    this.foltok = [];
    this.tex = {}; this.anyag = {};
    for (const f of ['tojas', 'korom', 'dara', 'nedves']) {
      this.tex[f] = foltTex(f);
      this.anyag[f] = new THREE.MeshStandardMaterial({ map: this.tex[f], transparent: true, depthWrite: false, roughness: f === 'tojas' || f === 'nedves' ? 0.25 : 0.9,
        polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    }
    this.sik = new THREE.PlaneGeometry(1, 1);
    this.felhok = [];
    this.buzReteg = new BuzReteg(sc, () => J.G?.minoseg || 'magas');
    this.kep = new Kepernyo(J.renderer?.domElement || document.querySelector('body > canvas'));
    this._c = new THREE.Color();
  }
  /** A napszak szerinti fényesség (éjjel a részecskék sem világítanak). */
  _fenyes() { const o = ((this.J.S?.ido?.perc ?? 720) % 1440) / 60; return o > 6.5 && o < 18.5 ? 1 : o > 5.5 && o < 19.5 ? 0.65 : 0.38; }

  // ---------------------------------------------------------------- kibocsátók
  /** Fröccs egy pontból (n részecske, szín, sebesség, irány-elfogultság). */
  froccs(p, n, szin, seb = 2.5, { fel = 1.5, alfa = 1, mp = 1.2, grav = 1, irany = null, szoras = 1 } = {}) {
    const c = this._c.set(szin);
    for (let i = 0; i < n; i++) {
      let vx = rnd(-1, 1) * seb * szoras, vy = rnd(0.3, 1) * fel * seb * 0.6, vz = rnd(-1, 1) * seb * szoras;
      if (irany) { vx += irany.x * seb; vy += irany.y * seb; vz += irany.z * seb; }
      const cc = c.clone().offsetHSL(0, 0, rnd(-0.08, 0.08));
      this.csepp.add(p.x, p.y, p.z, vx, vy, vz, cc, alfa, mp * rnd(0.6, 1.2), grav);
    }
  }
  /** Füst/bűz/por pamacsok. */
  pamacsok(p, n, szin, { r = 0.6, fel = 0.4, mp = 3, alfa = 0.55, seb = 0.5 } = {}) {
    const c = this._c.set(szin);
    for (let i = 0; i < n; i++) this.pamacs.add(p.x + rnd(-r, r), p.y + rnd(0, r), p.z + rnd(-r, r), rnd(-seb, seb), rnd(0.1, fel), rnd(-seb, seb), c.clone().offsetHSL(0, 0, rnd(-0.05, 0.05)), alfa, mp * rnd(0.7, 1.2), 0.02);
  }
  villanas(p) {
    this.villan.add(p.x, p.y + 0.3, p.z, 0, 0, 0, this._c.set(0xfff0c0), 1, 0.12, 0);
    this.villan.add(p.x, p.y + 0.3, p.z, 0, 0.5, 0, this._c.set(0xff9a40), 0.8, 0.22, 0);
  }

  // ---------------------------------------------------------------- foltok
  /**
   * Folt egy felületen. p: a pont (világ), n: a felület normálja, fajta: 'tojas'|'korom'|'dara'|'nedves', meret (m),
   * szulo: ha figura, hozzá ragad (a folt vele megy); mp: élettartam.
   */
  folt(p, n, fajta, meret = 0.5, szulo = null, mp = 40) {
    const m = new THREE.Mesh(this.sik, this.anyag[fajta].clone());
    m.name = 'csiny:folt'; m.renderOrder = 3; m.receiveShadow = true;
    m.scale.set(meret * rnd(0.85, 1.15), meret * rnd(0.85, 1.15), 1);
    // a világbeli tájolás: a sík +z-je a normál felé néz
    _o.position.copy(p); _o.up.set(Math.abs(n.y) > 0.9 ? 1 : 0, Math.abs(n.y) > 0.9 ? 0 : 1, 0); _o.lookAt(p.clone().add(n)); _o.updateMatrixWorld();
    if (szulo) {
      szulo.updateWorldMatrix(true, false);
      szulo.add(m);
      m.position.copy(szulo.worldToLocal(p.clone().addScaledVector(n, 0.03)));
      m.quaternion.copy(szulo.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(_o.quaternion));
      const s = szulo.getWorldScale(new THREE.Vector3()); m.scale.divide(s);
    } else {
      this.J.scene.add(m); m.position.copy(p).addScaledVector(n, 0.015); m.quaternion.copy(_o.quaternion);
    }
    m.rotateZ(Math.random() * 7);
    const f = { m, t: 0, mp };
    this.foltok.push(f);
    while (this.foltok.length > 36) this._foltKi(this.foltok.shift());
    return f;
  }
  _foltKi(f) { f.m.removeFromParent(); f.m.material.dispose(); }

  // ---------------------------------------------------------------- bűzfelhő
  /** Bűzfelhő: zöldes pamacsok és legyek; követheti a figurát (obj). Visszaad: a felhő ({p, r, mp}). */
  buzfelho(p, { r = 2.2, mp = 9, obj = null } = {}) {
    const f = { p: p.clone(), r, mp, t: 0, obj, kib: 0, legy: Array.from({ length: 7 }, () => ({ a: rnd(0, 7), b: rnd(0, 7), s: rnd(2, 4) })) };
    this.felhok.push(f); return f;
  }

  update(dt) {
    const V = this.J.V, fenyes = this._fenyes();
    const talaj = (x, z) => V.talaj(x, z);
    this.csepp.update(dt, talaj, fenyes); this.pamacs.update(dt, talaj, fenyes); this.villan.update(dt, talaj, 1);
    for (let i = this.foltok.length - 1; i >= 0; i--) {
      const f = this.foltok[i]; f.t += dt;
      if (f.t > f.mp - 3) f.m.material.opacity = Math.max(0, (f.mp - f.t) / 3);
      if (f.t >= f.mp) { this._foltKi(f); this.foltok.splice(i, 1); }
    }
    for (let i = this.felhok.length - 1; i >= 0; i--) {
      const f = this.felhok[i]; f.t += dt;
      if (f.obj) f.p.set(f.obj.position.x, f.obj.position.y + 0.6, f.obj.position.z);
      // legyek: apró fekete pontok cikázó körpályán (a gomolyt a BuzReteg rajzolja)
      if (f.t < f.mp - 1.5) for (const l of f.legy) { l.a += dt * l.s; l.b += dt * l.s * 1.7; if (Math.random() < 0.6) this.csepp.add(f.p.x + Math.cos(l.a) * f.r * 0.45, f.p.y + 0.5 + Math.sin(l.b) * 0.35, f.p.z + Math.sin(l.a) * f.r * 0.45, 0, 0, 0, this._c.set(0x111111), 1, 0.06, 0); }
      if (f.t >= f.mp) this.felhok.splice(i, 1);
    }
    this.buzReteg.update(dt, this.felhok, fenyes, talaj, this.J.camera);
    this.kep.update(dt);
  }
  /** Benne van-e a pont egy bűzfelhőben (a lakók elfordulnak). Visszaad: a felhő vagy null. */
  buzben(x, z, plusz = 0) { for (const f of this.felhok) if (f.t < f.mp - 1 && Math.hypot(x - f.p.x, z - f.p.z) < f.r + plusz) return f; return null; }
  dispose() { for (const P of [this.csepp, this.pamacs, this.villan]) P.dispose(); this.buzReteg.dispose(); for (const f of this.foltok) this._foltKi(f); this.foltok = []; this.kep.dispose(); }
}

// ------------------------------------------------------------------ a képernyőre kenődő maszat (DOM, SVG)
const STILUS = `
.cs-kep{position:fixed;inset:0;pointer-events:none;z-index:6;overflow:hidden}
.cs-folt{position:absolute;will-change:transform,opacity;transition:opacity 1.6s ease}
.cs-folt.le{animation:cs-le var(--mp,7s) cubic-bezier(.4,.05,.8,.6) forwards}
@keyframes cs-le{from{transform:translateY(0) scale(var(--sc,1))}to{transform:translateY(var(--le,120px)) scale(var(--sc,1))}}
.cs-buz{position:absolute;inset:0;opacity:0;transition:opacity .35s ease}
.cs-buz>i{position:absolute;display:block}
.cs-buz .kod{inset:-8%;background:radial-gradient(ellipse 62% 58% at 50% 52%,rgba(170,195,50,.16) 0%,rgba(150,180,40,.30) 48%,rgba(105,135,25,.66) 80%,rgba(70,95,12,.86) 100%);animation:cs-hullam 2.4s ease-in-out infinite alternate}
.cs-buz .g1,.cs-buz .g2,.cs-buz .g3{width:70vmax;height:70vmax;border-radius:50%;background:radial-gradient(circle,rgba(190,205,60,.42) 0%,rgba(160,185,45,.22) 40%,rgba(140,170,40,0) 70%)}
.cs-buz .g1{left:-25vmax;top:-20vmax;animation:cs-sod1 7s ease-in-out infinite alternate}
.cs-buz .g2{right:-28vmax;bottom:-30vmax;animation:cs-sod2 9s ease-in-out infinite alternate}
.cs-buz .g3{left:20vw;bottom:-45vmax;opacity:.8;animation:cs-sod1 11s ease-in-out infinite alternate-reverse}
.cs-buz .csik{width:120px;height:160px;opacity:.75;animation:cs-csik 2.6s ease-in infinite}
.cs-buz .csik.b{left:7vw;bottom:10vh}.cs-buz .csik.j{right:8vw;bottom:14vh;animation-delay:-1.3s}
@keyframes cs-hullam{from{transform:scale(1) rotate(-.8deg)}to{transform:scale(1.06) rotate(.8deg)}}
@keyframes cs-sod1{from{transform:translate(0,0) scale(1)}to{transform:translate(14vw,8vh) scale(1.2)}}
@keyframes cs-sod2{from{transform:translate(0,0) scale(1.1)}to{transform:translate(-12vw,-10vh) scale(.9)}}
@keyframes cs-csik{0%{transform:translateY(30px);opacity:0}25%{opacity:.8}100%{transform:translateY(-90px);opacity:0}}
.cs-fuj{position:absolute;left:50%;top:30%;font:italic 900 64px/1 Georgia,serif;color:#c8db3c;letter-spacing:.02em;
  -webkit-text-stroke:3px #2c3a08;text-shadow:4px 5px 0 rgba(30,40,5,.55);transform:translate(-50%,-50%) scale(.2);opacity:0;pointer-events:none;will-change:transform,opacity}
.cs-villan{position:absolute;inset:0;background:#fff8e6;opacity:0;transition:opacity .45s ease-out}
.lbl.cs-bub{background:#f6efdc;color:#2a2116;border:2px solid #2a2116;border-radius:12px;padding:3px 9px 4px;font-family:Georgia,serif;font-style:italic;
  text-shadow:none;white-space:nowrap;transform:translate(-50%,-100%);box-shadow:2px 3px 0 rgba(0,0,0,.25)}
.lbl.cs-bub::after{content:'';position:absolute;left:50%;bottom:-9px;margin-left:-6px;border:6px solid transparent;border-top:7px solid #2a2116}
.lbl.cs-bub.hiv{background:#e8eef8}
`;
let _stilus = false;
class Kepernyo {
  /** vaszon: a WebGL-vászon (a bűzben enyhén hullámzik, „kavarog a gyomor”). */
  constructor(vaszon = null) {
    if (!_stilus) { const s = document.createElement('style'); s.textContent = STILUS; document.head.appendChild(s); _stilus = true; }
    this.el = document.createElement('div'); this.el.className = 'cs-kep'; document.body.appendChild(this.el);
    this.vaszon = vaszon; this._torz = '';
    const csik = '<svg viewBox="0 0 120 160" width="120" height="160" fill="none" stroke="#5f7a10" stroke-width="7" stroke-linecap="round">'
      + [20, 60, 100].map((x, i) => `<path d="M${x} 150 C${x - 18} 120 ${x + 18} 95 ${x} 70 S${x - 16} 25 ${x + 4} 6" opacity="${0.75 + i * 0.08}"/>`).join('') + '</svg>';
    this.vig = document.createElement('div'); this.vig.className = 'cs-buz';
    this.vig.innerHTML = `<i class="kod"></i><i class="g1"></i><i class="g2"></i><i class="g3"></i><i class="csik b">${csik}</i><i class="csik j">${csik}</i>`;
    this.el.appendChild(this.vig);
    this.fl = document.createElement('div'); this.fl.className = 'cs-villan'; this.el.appendChild(this.fl);
    this.buzT = 0; this.n = 0; this.fujok = []; this.ido = 0;
  }
  _svgBlob(r, n, egyen) {
    let d = ''; const pts = [];
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, rr = r * (1 - egyen / 2 + Math.random() * egyen); pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
    for (let i = 0; i < n; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % n]; const mx = (x0 + x1) / 2, my = (y0 + y1) / 2; d += (i ? '' : `M${mx.toFixed(1)} ${my.toFixed(1)}`) + `Q${x1.toFixed(1)} ${y1.toFixed(1)} ${((x1 + pts[(i + 2) % n][0]) / 2).toFixed(1)} ${((y1 + pts[(i + 2) % n][1]) / 2).toFixed(1)}`; }
    return d + 'Z';
  }
  /** Egy maszat a képernyőn. fajta: 'tojas'|'viz'|'dara'|'sar'. */
  maszat(fajta, db = 1) {
    for (let k = 0; k < db; k++) {
      const id = 'cs' + (this.n++), x = rnd(8, 78), y = rnd(6, 60), sc = fajta === 'viz' ? rnd(0.25, 0.6) : rnd(0.8, 1.35);
      const d = document.createElement('div'); d.className = 'cs-folt le';
      d.style.left = x + 'vw'; d.style.top = y + 'vh';
      d.style.setProperty('--sc', sc); d.style.setProperty('--le', (fajta === 'viz' ? rnd(120, 300) : rnd(30, 110)) + 'px'); d.style.setProperty('--mp', rnd(5, 9) + 's');
      let svg = '';
      if (fajta === 'tojas') {
        const csorgo = Array.from({ length: 4 }, () => { const xx = rnd(-55, 55), h = rnd(40, 130), w = rnd(5, 11); return `<path d="M${xx - w} 10 Q${xx - w} ${h} ${xx} ${h + 10} Q${xx + w} ${h} ${xx + w} 10Z" fill="url(#${id}f)" opacity=".85"/>`; }).join('');
        svg = `<svg width="300" height="300" viewBox="-150 -150 300 300"><defs>
          <radialGradient id="${id}s" cx="40%" cy="38%" r="65%"><stop offset="0" stop-color="#fff2a0"/><stop offset=".35" stop-color="#ffd23e"/><stop offset="1" stop-color="#d08b12"/></radialGradient>
          <radialGradient id="${id}f" cx="50%" cy="50%" r="60%"><stop offset="0" stop-color="rgba(250,246,220,.55)"/><stop offset="1" stop-color="rgba(220,215,170,.35)"/></radialGradient></defs>
          <path d="${this._svgBlob(120, 16, 0.6)}" fill="url(#${id}f)" stroke="rgba(255,255,255,.35)" stroke-width="2"/>${csorgo}
          <path d="${this._svgBlob(46, 12, 0.35)}" fill="url(#${id}s)"/>
          <path d="${this._svgBlob(14, 8, 0.4)}" transform="translate(30 22)" fill="rgba(110,130,30,.55)"/>
          <ellipse cx="-14" cy="-16" rx="12" ry="6" fill="rgba(255,255,255,.8)" transform="rotate(-30)"/>
          <rect x="40" y="-60" width="16" height="9" fill="#efe7d6" transform="rotate(25)"/><rect x="-70" y="30" width="12" height="7" fill="#efe7d6" transform="rotate(-40)"/></svg>`;
      } else if (fajta === 'viz') {
        svg = `<svg width="120" height="120" viewBox="-60 -60 120 120"><defs><radialGradient id="${id}v" cx="45%" cy="40%" r="60%"><stop offset="0" stop-color="rgba(255,255,255,.05)"/><stop offset=".8" stop-color="rgba(200,225,240,.18)"/><stop offset="1" stop-color="rgba(255,255,255,.65)"/></radialGradient></defs>
          <path d="${this._svgBlob(42, 10, 0.25)}" fill="url(#${id}v)"/><ellipse cx="-14" cy="-16" rx="9" ry="5" fill="rgba(255,255,255,.75)"/></svg>`;
      } else if (fajta === 'dara') {
        svg = `<svg width="200" height="200" viewBox="-100 -100 200 200">${Array.from({ length: 40 }, () => `<circle cx="${rnd(-80, 80).toFixed(0)}" cy="${rnd(-80, 80).toFixed(0)}" r="${rnd(2.5, 6).toFixed(1)}" fill="hsl(${rnd(40, 50) | 0},90%,${rnd(45, 65) | 0}%)"/>`).join('')}</svg>`;
      } else if (fajta === 'sar') {   // papucs-nyom: a talp lenyomata
        svg = `<svg width="220" height="220" viewBox="-110 -110 220 220"><g transform="rotate(${rnd(-30, 30).toFixed(0)})" fill="rgba(70,52,35,.55)">
          <path d="M-34 -90 Q0 -110 34 -90 Q48 -40 30 0 Q22 40 30 80 Q0 104 -30 80 Q-22 40 -30 0 Q-48 -40 -34 -90Z"/>
          ${Array.from({ length: 12 }, (_, i) => `<rect x="-26" y="${-80 + i * 13}" width="52" height="4" fill="rgba(40,28,18,.4)"/>`).join('')}</g></svg>`;
      }
      d.innerHTML = svg;
      this.el.appendChild(d);
      const meddig = fajta === 'viz' ? rnd(2.5, 4.5) : rnd(4.5, 7);
      setTimeout(() => { d.style.opacity = '0'; }, meddig * 1000);
      setTimeout(() => d.remove(), meddig * 1000 + 1800);
    }
  }
  buz(mp = 5) { this.buzT = Math.max(this.buzT, mp); }
  /** A „FÚJ!” felirat (amikor a bűzbe lépsz, vagy a nyakadba kapod). */
  fuj() {
    const d = document.createElement('div'); d.className = 'cs-fuj';
    d.textContent = ['FÚJ!', 'PFUJ!', 'FÚÚÚJ!', 'ÖHH!'][Math.floor(Math.random() * 4)];
    this.el.appendChild(d); this.fujok.push({ d, t: 0 });
  }
  /** A felirat mozgása játékidőben (szünetben áll, gyorsított próbában is a helyén van): kipattan, megbillen, felúszik. */
  _fujUpdate(dt) {
    for (let i = this.fujok.length - 1; i >= 0; i--) {
      const f = this.fujok[i]; f.t += dt; const u = f.t / 1.5;
      if (u >= 1) { f.d.remove(); this.fujok.splice(i, 1); continue; }
      let sc, y, op, rot;
      if (u < 0.18) { const k = u / 0.18, b = 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2; sc = 0.2 + 0.95 * b; y = -50; op = Math.min(1, k * 2); rot = -8 + 4 * k; }
      else if (u < 0.7) { const k = (u - 0.18) / 0.52; sc = 1.15 - 0.15 * k; y = -50 - 10 * k; op = 1; rot = -4 - 2 * k; }
      else { const k = (u - 0.7) / 0.3; sc = 1 - 0.05 * k; y = -60 - 25 * k; op = 1 - k; rot = -6 - 3 * k; }
      f.d.style.transform = `translate(-50%,${y.toFixed(1)}%) rotate(${rot.toFixed(1)}deg) scale(${sc.toFixed(3)})`; f.d.style.opacity = op.toFixed(2);
    }
  }
  villanas(ero = 1) { this.fl.style.transition = 'none'; this.fl.style.opacity = String(0.85 * ero); void this.fl.offsetWidth; this.fl.style.transition = ''; this.fl.style.opacity = '0'; }
  update(dt) {
    if (this.buzT > 0) this.buzT -= dt;
    this.ido += dt; if (this.fujok.length) this._fujUpdate(dt);
    const o = this.buzT > 0 ? Math.min(1, this.buzT / 1.2) : 0;
    if (Math.abs((+this.vig.style.opacity || 0) - o) > 0.02) this.vig.style.opacity = o.toFixed(2);
    // torzulás: a vászon lassan imbolyog (csak transform, a kompozitor viszi, nem kerül képkockába)
    if (this.vaszon) {
      let tr = '';
      if (o > 0.02) { const t = this.ido; tr = `scale(${(1 + 0.022 * o).toFixed(4)}) rotate(${(Math.sin(t * 1.25) * 0.55 * o).toFixed(3)}deg) skewX(${(Math.sin(t * 0.85 + 1) * 0.9 * o).toFixed(3)}deg)`; }
      if (tr !== this._torz) { this.vaszon.style.transform = tr; this._torz = tr; }
    }
  }
  dispose() { if (this.vaszon && this._torz) this.vaszon.style.transform = ''; this.el.remove(); }
}
