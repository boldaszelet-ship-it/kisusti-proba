// Kisüsti — csínytevés: a bűzfelhő látványa. Egyetlen rajzhívás minden felhőre: kamera felé forduló négyszögek
// (InstancedBufferGeometry), saját árnyalóval. A pamacsok textúrája egy 4×2-es atlasz (négy karfiolos gomoly + két
// rajzfilmes „bűzcsík”), a sűrűség az alfa, a felső fény a zöld csatorna, a csík jele a kék — így a szín a shaderben
// dől el (rothadt sárgászöld, alul olajzöld), és nappal, este is olvasható marad: éjjel sem sötétedik feketére, enyhén
// „világít”, mint a rajzfilmekben a mérgező gáz. A köd (scene.fog) rendesen hat rá.
import * as THREE from 'three';

const rnd = (a, b) => a + Math.random() * (b - a);
const MAX = 192;   // egyszerre látható pamacs + csík (kb. 8 felhő)

// ------------------------------------------------------------------ atlasz (DataTexture: nincs előszorzott alfa)
function atlasz() {
  const W = 512, H = 256, C = 128, d = new Uint8Array(W * H * 4);
  const sur = new Float32Array(C * C);
  const cella = (col, row, fill) => {
    sur.fill(0); fill(sur);
    const x0 = col * C, y0 = (1 - row) * C;   // DataTexture: a 0. sor alul van; a shader v = (uv.y + 1 - row) / 2
    for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
      const s = sur[y * C + x];
      // felső fény: a sűrűség lejtése a fény (bal fent) felé + függőleges árnyalás
      const s2 = sur[Math.max(0, y - 5) * C + Math.min(C - 1, x + 4)];
      const feny = Math.min(1, Math.max(0, 0.42 + (s - s2) * 1.6 + (y / C - 0.5) * 0.55));
      const i = ((y0 + y) * W + x0 + x) * 4;
      d[i] = 255; d[i + 1] = feny * 255; d[i + 2] = 0; const ss = Math.min(1, s); d[i + 3] = ss * ss * (3 - 2 * ss) * 0.9 * 255;   // lágy szél
    }
  };
  // gomoly: lágy körök halmaza, a szélük zajos (karfiol)
  const gomoly = (n, seed) => sur => {
    let R = seed; const r = () => (R = (R * 16807) % 2147483647) / 2147483647;
    const b = [];
    for (let i = 0; i < n; i++) { const a = r() * 6.283, dd = Math.sqrt(r()) * 30; b.push([64 + Math.cos(a) * dd, 60 + Math.sin(a) * dd * 0.8, 16 + r() * 18]); }
    for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
      let s = 0;
      for (const [bx, by, br] of b) { const q = ((x - bx) ** 2 + (y - by) ** 2) / (br * br); if (q < 1) s += (1 - q) * (1 - q) * 0.9; }
      const e = Math.hypot(x - 64, y - 64) / 62; s *= Math.max(0, 1 - e * e * e);   // a cella széle tiszta
      sur[y * C + x] = Math.min(1.15, s);
    }
  };
  // bűzcsík: három hullámzó függőleges vonal, alul-felül elhalványul
  const csik = (fazis) => sur => {
    for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
      const v = y / C, fade = Math.sin(Math.min(1, Math.max(0, (v - 0.06) / 0.88)) * Math.PI);
      let s = 0;
      for (let k = 0; k < 3; k++) {
        const cx = 34 + k * 30 + Math.sin(v * 9.5 + k * 1.7 + fazis) * 9 * (0.5 + v);
        const dd = Math.abs(x - cx); s = Math.max(s, Math.min(1, Math.max(0, 1.6 - dd / 3.6)));
      }
      sur[y * C + x] = s * fade;
    }
  };
  cella(0, 0, gomoly(9, 11)); cella(1, 0, gomoly(11, 97)); cella(2, 0, gomoly(8, 4242)); cella(3, 0, gomoly(12, 777));
  cella(0, 1, csik(0)); cella(1, 1, csik(2.1));
  // a csíkcellák kék csatornája 1 (a shader külön színnel festi)
  for (let y = 0; y < C; y++) for (let x = 0; x < 2 * C; x++) d[(y * W + x) * 4 + 2] = 255;
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat);
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

const VS = `
attribute vec3 iPos; attribute vec4 iPar; // méret, forgás, alfa, cella
attribute float iSzin;
varying vec2 vUv; varying float vAlfa; varying float vSzin;
#include <fog_pars_vertex>
void main() {
  float cel = iPar.w, col = mod(cel, 4.0), row = floor(cel / 4.0);
  vUv = vec2((col + uv.x) / 4.0, (uv.y + 1.0 - row) / 2.0);
  vAlfa = iPar.z; vSzin = iSzin;
  float c = cos(iPar.y), s = sin(iPar.y);
  vec2 q = vec2(c * position.x - s * position.y, s * position.x + c * position.y) * iPar.x;
  vec4 mvPosition = viewMatrix * vec4(iPos, 1.0);
  mvPosition.xy += q;
  gl_Position = projectionMatrix * mvPosition;
  // a kamera előtt 2,2 m-en belül elhalványul: benne állva a képernyő-köd beszél, a világ olvasható marad
  vAlfa *= smoothstep(0.35, 2.2, -mvPosition.z) * 0.85 + 0.15 * smoothstep(0.1, 0.6, -mvPosition.z);
  #include <fog_vertex>
}`;
const FS = `
uniform sampler2D map; uniform vec3 uVil; uniform vec3 uSot; uniform vec3 uCsik; uniform float uFeny;
varying vec2 vUv; varying float vAlfa; varying float vSzin;
#include <fog_pars_fragment>
void main() {
  vec4 t = texture2D(map, vUv);
  float a = t.a * vAlfa;
  if (a < 0.006) discard;
  vec3 col = mix(uSot, uVil, t.g);
  col = mix(col, col * vec3(1.1, 0.95, 0.6), vSzin * 0.7);   // némelyik pamacs sárgásabb, rothadtabb
  col = mix(col, uCsik, t.b);
  gl_FragColor = vec4(col * uFeny, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

export class BuzReteg {
  /** scene: ide kerül a háló; minoseg(): 'alacsony'|'kozepes'|'magas' (a pamacsszámhoz). */
  constructor(scene, minoseg = () => 'magas') {
    this.minoseg = minoseg;
    const g = new THREE.InstancedBufferGeometry();
    const q = new THREE.PlaneGeometry(1, 1);
    g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.aPar = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.aSzin = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPos', this.aPos); g.setAttribute('iPar', this.aPar); g.setAttribute('iSzin', this.aSzin);
    g.instanceCount = 0;
    this.tex = atlasz();
    this.m = new THREE.ShaderMaterial({
      vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, fog: true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
        map: { value: null }, uVil: { value: new THREE.Color(0xb9cc52) }, uSot: { value: new THREE.Color(0x56691c) },
        uCsik: { value: new THREE.Color(0x46560c) }, uFeny: { value: 1 },
      }]),
    });
    this.m.uniforms.map.value = this.tex;
    this.me = new THREE.Mesh(g, this.m); this.me.frustumCulled = false; this.me.renderOrder = 6; this.me.name = 'csiny:buzfelho';
    scene.add(this.me); this.g = g;
    this._v = new THREE.Vector3(); this._sor = []; this._buf = [];
  }
  /** Egy felhő pamacsai és csíkjai (a Hatasok felhő-objektumára akasztva). */
  uj(f) {
    const q = this.minoseg(), n = q === 'alacsony' ? 11 : q === 'kozepes' ? 14 : 18;
    f.pam = Array.from({ length: n }, (_, i) => this._pamacs({}, i / n * 1.5));   // elcsúsztatott korok: azonnal gomolyog
    f.csik = Array.from({ length: q === 'alacsony' ? 2 : 3 }, (_, i) => ({ a: rnd(0, 6.28), d: rnd(0.15, 0.55), kor: -i * 0.9, el: rnd(2.2, 2.8), cel: 4 + (i % 2) }));
  }
  _pamacs(p, kor = 0) {
    const a = rnd(0, 6.283), r = Math.sqrt(Math.random());
    p.ox = Math.cos(a) * r; p.oz = Math.sin(a) * r; p.oy = rnd(-0.1, 0.9);
    p.kor = kor; p.el = rnd(2.6, 3.8); p.s0 = rnd(0.75, 1.15); p.rot = rnd(0, 6.28); p.rs = rnd(-0.35, 0.35);
    p.cel = Math.floor(rnd(0, 4)); p.szin = Math.random() < 0.35 ? rnd(0.4, 1) : rnd(0, 0.2); p.fz = rnd(0, 6.28);
    return p;
  }
  /** felhok: a Hatasok felhői ({p, r, mp, t, pam, csik}); fenyes: 0,38–1 (napszak); talaj(x,z); kamera. */
  update(dt, felhok, fenyes, talaj, camera) {
    // éjjel se fulladjon a sötétbe: a rajzfilmes méreggáz enyhén dereng
    this.m.uniforms.uFeny.value = 0.44 + 0.42 * fenyes;
    const buf = this._buf; buf.length = 0;
    for (const f of felhok) {
      if (!f.pam) this.uj(f);
      const t = f.t, be = Math.min(1, t / 0.35), ki = Math.max(0, Math.min(1, (f.mp - t) / 2.5)), A = be * ki;
      const sz = 0.38 + 0.62 * (1 - Math.exp(-t * 1.3)) + (1 - ki) * 0.45;   // gyorsan kitágul, a végén szétoszlik
      const R = f.r * sz, ty = talaj(f.p.x, f.p.z);
      const alj = Math.max(f.p.y - 0.35, ty + 0.25);
      for (const p of f.pam) {
        p.kor += dt;
        if (p.kor >= p.el) { if (f.mp - t > 1.6) this._pamacs(p, 0); else { p.halt = true; continue; } }
        if (p.halt || p.kor < 0) continue;
        const k = p.kor / p.el;
        const meret = p.s0 * f.r * 0.95 * (0.6 + 0.6 * k) * (0.7 + 0.3 * sz);
        const fel = k * 0.55 + Math.sin(t * 0.9 + p.fz) * 0.08;
        const x = f.p.x + p.ox * R + Math.sin(t * 0.6 + p.fz) * 0.12;
        const z = f.p.z + p.oz * R + Math.cos(t * 0.5 + p.fz) * 0.12;
        const y = Math.max(alj + p.oy * R * 0.7 + fel, ty + meret * 0.32);
        const al = A * Math.min(1, k / 0.18) * (1 - Math.max(0, (k - 0.6) / 0.4)) * 0.7;
        p.rot += p.rs * dt;
        buf.push(x, y, z, meret, p.rot, al, p.cel, p.szin);
      }
      for (const c of f.csik) {
        c.kor += dt; if (c.kor >= c.el) { c.kor = 0; c.a = rnd(0, 6.28); c.d = rnd(0.15, 0.55); }
        if (c.kor < 0 || ki < 0.3) continue;
        const k = c.kor / c.el;
        buf.push(f.p.x + Math.cos(c.a) * c.d * R, alj + 0.6 + R * 0.45 + k * 1.4, f.p.z + Math.sin(c.a) * c.d * R,
          f.r * 0.55, 0, A * Math.sin(k * Math.PI), c.cel, 0);
      }
    }
    const n = Math.min(MAX, buf.length / 8);
    // hátulról előre (átlátszó, mélységírás nélkül): a kamera-távolság szerint rendezve
    const sor = this._sor; sor.length = n;
    const cp = camera.position;
    for (let i = 0; i < n; i++) { const o = i * 8; sor[i] = i; this._d = this._d || new Float32Array(MAX); this._d[i] = (buf[o] - cp.x) ** 2 + (buf[o + 1] - cp.y) ** 2 + (buf[o + 2] - cp.z) ** 2; }
    const dd = this._d; sor.sort((a, b) => dd[b] - dd[a]);
    const P = this.aPos.array, Q = this.aPar.array, S = this.aSzin.array;
    for (let j = 0; j < n; j++) {
      const o = sor[j] * 8;
      P[j * 3] = buf[o]; P[j * 3 + 1] = buf[o + 1]; P[j * 3 + 2] = buf[o + 2];
      Q[j * 4] = buf[o + 3]; Q[j * 4 + 1] = buf[o + 4]; Q[j * 4 + 2] = buf[o + 5]; Q[j * 4 + 3] = buf[o + 6];
      S[j] = buf[o + 7];
    }
    if (n || this.g.instanceCount) { this.aPos.needsUpdate = true; this.aPar.needsUpdate = true; this.aSzin.needsUpdate = true; }
    this.g.instanceCount = n; this.me.visible = n > 0;
  }
  dispose() { this.me.removeFromParent(); this.g.dispose(); this.m.dispose(); this.tex.dispose(); }
}
