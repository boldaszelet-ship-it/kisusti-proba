// Kisüsti — füst, tűz és vízsugár részecskék. Minden részecske pályája a csúcs-shaderben számolódik az időből
// és a fázisából (nincs CPU-oldali részecske-léptetés); a CPU félmásodpercenként csak azt dönti el, melyik
// kibocsátó van a kamera közelében. Típusonként egy rajzhívás. A köd és a napszak színe rájuk is hat.
import * as THREE from 'three';
import { SZEL } from './szel.js';

const TIPUS = {
  // élettartam (s), részecske/kibocsátó, kapacitás (kibocsátó)
  fust: { elet: 7.5, n: 16, kap: 40 },
  tuz: { elet: 0.75, n: 22, kap: 6 },
  viz: { elet: 1.3, n: 160, kap: 4 },
  goz: { elet: 2.6, n: 14, kap: 6 },   // élő világ: a lepárló hűtőkádja fölött
};

const VERT = `
attribute vec4 aEm; attribute vec4 aPar;
uniform float uIdo, uElet; uniform vec2 uSzelIrany;
varying vec2 vUv; varying float vAge; varying float vEro; varying float vSeed;
#include <fog_pars_vertex>
float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
void main(){
  float seed = aEm.w;
  float age = fract(uIdo / (uElet * (0.85 + 0.3 * h1(seed * 3.1))) + seed);
  vec3 p = aEm.xyz; float size;
  float ero = aPar.x;
#if TIPUS == 0
  // füst: emelkedik, szélirányba sodródik és tágul, kavarog
  float r = age * age;
  p.y += age * 5.5 * (0.8 + 0.4 * h1(seed * 5.0)) * aPar.y;
  p.xz += uSzelIrany * r * 5.0 * aPar.y + vec2(sin(age * 6.0 + seed * 40.0), cos(age * 5.0 + seed * 23.0)) * 0.35 * age;
  size = mix(0.35, 2.6, sqrt(age)) * aPar.y;
#elif TIPUS == 1
  // láng: gyors emelkedés, szűkülés, kis oldalirányú lobogás
  p.y += age * 0.75 * aPar.y;
  p.xz += vec2(h1(seed * 9.0) - 0.5, h1(seed * 7.0) - 0.5) * 0.45 * aPar.y * (1.0 - age) + vec2(sin(uIdo * 11.0 + seed * 30.0), cos(uIdo * 9.0 + seed * 20.0)) * 0.05 * age;
  size = mix(0.32, 0.06, age) * aPar.y;
#elif TIPUS == 3
  // gőz: gyorsan felszáll, hamar szétoszlik, a szél elviszi
  float r = sqrt(age);
  p.y += r * 1.6 * aPar.y;
  p.xz += uSzelIrany * age * age * 2.2 + vec2(sin(age * 7.0 + seed * 31.0), cos(age * 6.0 + seed * 17.0)) * 0.12 * age;
  size = mix(0.12, 0.9, r) * aPar.y;
#else
  // vízsugár: ferde hajítás körben, a medencébe hull vissza
  float a = h1(seed * 13.0) * 6.2831853, v = 2.6 + 0.6 * h1(seed * 17.0), tt = age * 1.1;
  vec3 v0 = vec3(cos(a) * 0.9, v, sin(a) * 0.9) * aPar.y;
  p += v0 * tt + vec3(0.0, -4.9 * tt * tt * aPar.y, 0.0);
  size = 0.16 * aPar.y * (0.7 + 0.6 * h1(seed * 2.0));
#endif
  vec4 mvPosition = viewMatrix * vec4(p, 1.0);
  float rot = seed * 40.0 + age * (TIPUS == 0 ? 0.8 : 0.0);
  vec2 q = position.xy; q = vec2(q.x * cos(rot) - q.y * sin(rot), q.x * sin(rot) + q.y * cos(rot));
  mvPosition.xy += q * size;
  gl_Position = projectionMatrix * mvPosition;
  vUv = position.xy + 0.5; vAge = age; vEro = ero; vSeed = seed;
  #include <fog_vertex>
}`;

const FRAG = `
uniform vec3 uSzin, uSzin2; uniform float uIdo;
varying vec2 vUv; varying float vAge; varying float vEro; varying float vSeed;
#include <fog_pars_fragment>
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
void main(){
  vec2 c = vUv - 0.5; float r = length(c) * 2.0;
  if (r > 1.0) discard;
#if TIPUS == 0
  float n = vn(vUv * 3.0 + vSeed * 17.0) * 0.6 + vn(vUv * 7.0 - vSeed * 9.0) * 0.4;
  float a = smoothstep(1.0, 0.15, r) * (0.55 + 0.6 * n);
  a *= smoothstep(0.0, 0.08, vAge) * pow(1.0 - vAge, 1.5) * 0.42 * vEro;
  // alul (frissen) melegebb-sötétebb, fent a fény színét veszi fel
  vec3 col = mix(uSzin2, uSzin, smoothstep(0.0, 0.5, vAge) * 0.7 + (1.0 - r) * 0.3);
  gl_FragColor = vec4(col, a);
#elif TIPUS == 1
  float a = smoothstep(1.0, 0.0, r);
  vec3 col = mix(vec3(6.0, 3.6, 1.2), vec3(2.6, 0.55, 0.08), smoothstep(0.0, 0.7, vAge));
  gl_FragColor = vec4(col * a * (1.0 - vAge) * vEro, 1.0);
#elif TIPUS == 3
  float n = vn(vUv * 3.0 + vSeed * 13.0);
  float a = smoothstep(1.0, 0.1, r) * (0.5 + 0.7 * n) * smoothstep(0.0, 0.1, vAge) * pow(1.0 - vAge, 2.0) * 0.38 * vEro;
  gl_FragColor = vec4(uSzin * 1.35 + 0.12, a);
#else
  float a = smoothstep(1.0, 0.2, r) * 0.8 * (1.0 - vAge * 0.5) * vEro;
  gl_FragColor = vec4(uSzin * 1.25 + 0.15, a);
#endif
  #include <fog_fragment>
}`;

export class Reszecskek {
  constructor(scene) {
    this.scene = scene; this.emitterek = []; this.t = 0; this.valT = 1; this.meshes = {};
    this.u = { uIdo: { value: 0 }, uSzin: { value: new THREE.Color(0.8, 0.8, 0.8) }, uSzin2: { value: new THREE.Color(0.35, 0.33, 0.32) } };
    const quad = [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0];
    Object.entries(TIPUS).forEach(([nev, T], ti) => {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(quad, 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
      const N = T.n * T.kap;
      const aEm = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), aPar = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4);
      aEm.setUsage(THREE.DynamicDrawUsage); aPar.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('aEm', aEm); g.setAttribute('aPar', aPar); g.instanceCount = 0;
      const m = new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uElet: { value: T.elet } }]), vertexShader: VERT, fragmentShader: FRAG,
        defines: { TIPUS: ti }, transparent: true, depthWrite: false, fog: true,
        blending: ti === 1 ? THREE.AdditiveBlending : THREE.NormalBlending,
      });
      Object.assign(m.uniforms, this.u, { uSzelIrany: SZEL.irany });
      const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = 5; me.name = 'reszecske:' + nev; me.matrixAutoUpdate = false;
      scene.add(me);
      this.meshes[nev] = { me, g, aEm, aPar, T };
    });
    this._v = new THREE.Vector3();
  }
  /** Kibocsátó: tipus 'fust'|'tuz'|'viz'|'goz'; hely: {x,y,z} vagy {obj, off:[x,y,z]} (követi a tárgyat); ero: 0..1+; meret: skála. */
  add(tipus, hely, ero = 1, meret = 1) { const e = { tipus, ...hely, ero, meret, aktiv: true }; this.emitterek.push(e); this.valT = 1; return e; }
  hely(e, out) {
    if (e.obj) { out.set(...(e.off || [0, 0, 0])); e.obj.updateWorldMatrix(true, false); return e.obj.localToWorld(out); }
    return out.set(e.x, e.y, e.z);
  }
  /** cam: kamera helye; szin: a füst megvilágított színe (THREE.Color), szin2: az árnyékos. */
  update(dt, cam, szin, szin2) {
    this.t += dt; this.u.uIdo.value = this.t;
    if (szin) this.u.uSzin.value.copy(szin); if (szin2) this.u.uSzin2.value.copy(szin2);
    this.valT += dt;
    // a kibocsátók kiválasztása (és a követett tárgyak helye) félmásodpercenként; közben csak az idő lép
    if (this.valT < 0.5) return;
    this.valT = 0;
    for (const [nev, M] of Object.entries(this.meshes)) {
      const v = this._v;
      const list = this.emitterek.filter(e => e.tipus === nev && e.aktiv).map(e => { this.hely(e, v); return [e, v.x, v.y, v.z, (v.x - cam.x) ** 2 + (v.z - cam.z) ** 2]; })
        .filter(r => r[4] < (nev === 'fust' ? 260 * 260 : nev === 'goz' ? 60 * 60 : 90 * 90)).sort((a, b) => a[4] - b[4]).slice(0, M.T.kap);
      const E = M.aEm.array, P = M.aPar.array; let k = 0;
      for (const [e, x, y, z] of list) for (let i = 0; i < M.T.n; i++, k++) {
        E[k * 4] = x; E[k * 4 + 1] = y; E[k * 4 + 2] = z; E[k * 4 + 3] = ((i + 0.5) / M.T.n + (e.seed ??= Math.random())) % 1;
        P[k * 4] = e.ero; P[k * 4 + 1] = e.meret;
      }
      M.g.instanceCount = k;
      M.aEm.needsUpdate = true; M.aPar.needsUpdate = true;
    }
  }
  dispose() { for (const M of Object.values(this.meshes)) { M.me.removeFromParent(); M.g.dispose(); M.me.material.dispose(); } }
}

// ================================================================ élő világ (2026-11-18)
// Nyomok: mozgó kibocsátók (autó a földúton, széllökés a szántón, lehulló levél) gyűrűpufferes részecskéi. Minden
// részecske a születése helyét, idejét és kezdősebességét kapja; a pálya a csúcs-shaderben számolódik. Egy rajzhívás.
const NYOM_VERT = `
attribute vec4 aA; attribute vec4 aB;
uniform float uIdo; uniform vec2 uSzelIrany;
varying vec2 vUv; varying float vAge; varying float vFaj; varying float vSeed;
#include <fog_pars_vertex>
float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
void main(){
  float faj = floor(aB.w); float seed = fract(aB.w) * 10.0 + aA.x * 0.37;
  float elet = faj < 0.5 ? 3.2 : faj < 1.5 ? 7.0 : faj < 2.5 ? 1.4 : faj < 3.5 ? 3.0 : 4.2;
  float t = uIdo - aA.w, age = t / elet;
  vAge = age; vFaj = faj; vSeed = seed; vUv = position.xy + 0.5;
  if (age < 0.0 || age > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 p = aA.xyz; float size; vec2 v = aB.xy;
  float rot = seed * 40.0;
  if (faj < 0.5) {            // por: a kezdősebesség gyorsan lecseng, lassan száll, szélirányba sodródik, tágul
    float k = 1.0 - exp(-t * 1.6);
    p.xz += v / 1.6 * k + uSzelIrany * t * 0.9;
    p.y += 0.25 * t + 0.6 * k;
    size = mix(0.5, 2.8, sqrt(age)) * aB.z;
    rot += t * 0.4;
  } else if (faj < 1.5) {     // levél: billegve hull, a szél viszi, pörög
    p.xz += (v + uSzelIrany * 2.2) * t + vec2(sin(t * 2.3 + seed * 9.0), cos(t * 1.9 + seed * 5.0)) * 0.6;
    p.y += aB.z * 1.5 * t - 0.55 * t * t * 0.5 + sin(t * 3.1 + seed) * 0.15;
    p.y = max(p.y, aA.y - 6.0);
    size = 0.075;
    rot += t * (3.0 + 4.0 * h1(seed));
  } else if (faj > 3.5) {     // jármű-por (2026-11-28, 2. kör): a kerék mögött gomolygó felhő, magasra csap, lassan ül el
    float k = 1.0 - exp(-t * 1.3);
    p.xz += v / 1.3 * k + uSzelIrany * t * 0.8 + vec2(sin(t * 1.7 + seed * 13.0), cos(t * 1.4 + seed * 5.0)) * 0.35 * k;
    p.y += 0.35 * t + 1.4 * k * (0.6 + 0.8 * h1(seed));
    size = mix(1.2, 6.2, sqrt(age)) * aB.z;
    rot += t * 0.3;
  } else if (faj > 2.5) {     // kipufogófüst (2026-11-28): a kezdősebesség lecseng, felszáll, a szél viszi, kavarog, tágul
    float k = 1.0 - exp(-t * 2.2);
    p.xz += v / 2.2 * k + uSzelIrany * t * 0.7 + vec2(sin(t * 3.0 + seed * 11.0), cos(t * 2.6 + seed * 7.0)) * 0.12 * t;
    p.y += 0.3 * t + 0.12 * t * t;
    size = mix(0.2, 1.9, sqrt(age)) * aB.z;
    rot += t * 0.9;
  } else {                    // lépés-por: kicsi, gyors pamacs
    p.xz += v * (1.0 - exp(-t * 3.0)) / 3.0; p.y += 0.15 * t;
    size = mix(0.15, 0.6, sqrt(age)) * aB.z;
  }
  vec4 mv = viewMatrix * vec4(p, 1.0);
  vec2 q = position.xy; if (faj > 0.5 && faj < 1.5) q.x *= 0.55 + 0.45 * sin(t * 6.0 + seed * 3.0);
  q = vec2(q.x * cos(rot) - q.y * sin(rot), q.x * sin(rot) + q.y * cos(rot));
  mv.xy += q * size;
  gl_Position = projectionMatrix * mv;
  vec4 mvPosition = mv;
  #include <fog_vertex>
}`;
const NYOM_FRAG = `
uniform vec3 uPor, uFeny;
varying vec2 vUv; varying float vAge; varying float vFaj; varying float vSeed;
#include <fog_pars_fragment>
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
void main(){
  vec2 c = vUv - 0.5; float r = length(c) * 2.0;
  if (vFaj > 0.5 && vFaj < 1.5) {
    // levél: hegyes ellipszis, ősz-zöld/sárga/barna, a fény színével
    float e = length(vec2(c.x * 1.0, c.y * 1.9)) * 2.0;
    if (e > 1.0) discard;
    float h = fract(vSeed * 3.7);
    vec3 col = h < 0.4 ? vec3(0.36, 0.42, 0.14) : h < 0.75 ? vec3(0.62, 0.48, 0.12) : vec3(0.45, 0.26, 0.10);
    gl_FragColor = vec4(col * uFeny, 1.0 - smoothstep(0.85, 1.0, vAge));
  } else {
    if (r > 1.0) discard;
    float n = vn(vUv * 3.0 + vSeed * 7.0) * 0.6 + vn(vUv * 6.0 - vSeed * 5.0) * 0.4;
    float a = smoothstep(1.0, 0.1, r) * (0.45 + 0.7 * n) * smoothstep(0.0, 0.06, vAge) * pow(1.0 - vAge, 1.6);
    a *= vFaj < 0.5 ? 0.32 : vFaj > 3.5 ? 0.72 : vFaj > 2.5 ? 0.7 * (1.0 - vAge * 0.45) : 0.4;
    vec3 col = vFaj > 3.5 ? uPor * (0.78 + 0.22 * n) : vFaj > 2.5 ? mix(vec3(0.2, 0.21, 0.25), vec3(0.56, 0.57, 0.61), smoothstep(0.0, 0.7, vAge)) : uPor;
    gl_FragColor = vec4(col * uFeny, a);
  }
  #include <fog_fragment>
}`;

export class Nyomok {
  constructor(scene, N = 1400) {
    this.N = N; this.k = 0; this.t = 0; this.lo = N; this.hi = -1; this.wrap = false;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const A = new Float32Array(N * 4); for (let i = 0; i < N; i++) A[i * 4 + 3] = -1e4;
    this.aA = new THREE.InstancedBufferAttribute(A, 4); this.aB = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4);
    this.aA.setUsage(THREE.DynamicDrawUsage); this.aB.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aA', this.aA); g.setAttribute('aB', this.aB); g.instanceCount = N;
    this.u = { uIdo: { value: 0 }, uPor: { value: new THREE.Color(0.62, 0.52, 0.38) }, uFeny: { value: new THREE.Color(1, 1, 1) } };
    const m = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]), vertexShader: NYOM_VERT, fragmentShader: NYOM_FRAG, transparent: true, depthWrite: false, fog: true });
    Object.assign(m.uniforms, this.u, { uSzelIrany: SZEL.irany });
    this.me = new THREE.Mesh(g, m); this.me.frustumCulled = false; this.me.renderOrder = 6; this.me.name = 'reszecske:nyom'; this.me.matrixAutoUpdate = false;
    scene.add(this.me); this.g = g; this.db = 0;
    this.me.onBeforeRender = () => this._feltolt();
  }
  /** faj: 0 por, 1 levél, 2 lépés-por, 3 kipufogófüst, 4 jármű-por; v: kezdősebesség xz (m/s); meret: por skála / levél: felfelé lökés. */
  kibocsat(faj, x, y, z, vx = 0, vz = 0, meret = 1) {
    const i = this.k, A = this.aA.array, B = this.aB.array;
    A[i * 4] = x; A[i * 4 + 1] = y; A[i * 4 + 2] = z; A[i * 4 + 3] = this.t;
    B[i * 4] = vx; B[i * 4 + 1] = vz; B[i * 4 + 2] = meret; B[i * 4 + 3] = faj + Math.random() * 0.099;
    this.lo = Math.min(this.lo, i); this.hi = Math.max(this.hi, i);
    this.k = (i + 1) % this.N; this.db++;
  }
  update(dt, feny) {
    this.t += dt; this.u.uIdo.value = this.t;
    if (feny) this.u.uFeny.value.copy(feny);
  }
  /** A feltöltés a rajzolás előtt (2026-11-28): eddig az update() minden lépésben lecserélte a feltöltési tartományt,
   *  így ha két rajzolás közt több lépés futott (a képkészítő mindig, a játék lassú gépen), csak az utolsó lépés
   *  részecskéi jutottak a GPU-ra — a jármű pora és füstje a képeken egyáltalán nem látszott. Most a tartomány gyűlik,
   *  és a háló onBeforeRender-je tölti fel. */
  _feltolt() {
    if (this.hi < 0) return;
    for (const a of [this.aA, this.aB]) { a.clearUpdateRanges(); a.addUpdateRange(this.lo * 4, (this.hi - this.lo + 1) * 4); a.needsUpdate = true; }
    this.lo = this.N; this.hi = -1;
  }
  dispose() { this.me.removeFromParent(); this.g.dispose(); this.me.material.dispose(); }
}

// Légkör: a kamera körüli apró élet, irányfüggetlenül — nappal napfényben csillogó pollen és por (a nap felé nézve
// erősebb), lepkék a fű fölött; éjjel szentjánosbogarak. A helyek a kamerához kötött, ismétlődő dobozban
// számolódnak a shaderben (nincs CPU-léptetés), a talajmagasság a kamera alatti talaj. Két rajzhívás.
const LEG_VERT = `
attribute vec4 aR;
uniform float uIdo, uTalajY, uNap, uEj; uniform vec3 uCam, uNapIrany; uniform vec2 uSzelIrany, uLejt;
varying vec2 vUv; varying float vA; varying float vEj; varying float vSeed;
#include <fog_pars_vertex>
void main(){
  float seed = aR.w;
  float ej = step(0.5, fract(seed * 7.13)) ;   // a példányok fele szentjánosbogár, fele pollen
  float B = mix(26.0, 34.0, ej);
  vec3 drift = vec3(uSzelIrany.x, 0.0, uSzelIrany.y) * uIdo * mix(0.55, 0.12, ej)
    + vec3(sin(uIdo * 0.7 + seed * 50.0), 0.0, cos(uIdo * 0.6 + seed * 31.0)) * mix(0.25, 1.4, ej);
  vec3 p = aR.xyz * B + drift;
  p.xz = uCam.xz + mod(p.xz - uCam.xz + B * 0.5, B) - B * 0.5;
  p.y = uTalajY + dot(p.xz - uCam.xz, uLejt) + mix(0.25 + aR.y * 4.5, 0.2 + aR.y * 1.8, ej) + sin(uIdo * mix(0.8, 1.7, ej) + seed * 20.0) * mix(0.25, 0.35, ej);
  float d = distance(p.xz, uCam.xz) / (B * 0.5);
  float elek = 1.0 - smoothstep(0.7, 1.0, d);
  vec3 vd = normalize(p - cameraPosition);
  float a;
  if (ej < 0.5) a = uNap * elek * (0.3 + 2.2 * pow(max(dot(vd, uNapIrany), 0.0), 3.0));
  else a = uEj * elek * pow(max(0.0, sin(uIdo * (0.9 + fract(seed * 3.3)) + seed * 40.0)), 6.0);
  vA = a; vEj = ej; vSeed = seed;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float px = -mv.z * 0.0016;   // legalább ~1,5 képpont
  mv.xy += position.xy * max(mix(0.03, 0.08, ej), px);
  gl_Position = a > 0.003 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
  vUv = position.xy + 0.5;
  vec4 mvPosition = mv;
  #include <fog_vertex>
}`;
const LEG_FRAG = `
uniform vec3 uNapSzin;
varying vec2 vUv; varying float vA; varying float vEj; varying float vSeed;
#include <fog_pars_fragment>
void main(){
  float r = length(vUv - 0.5) * 2.0; if (r > 1.0) discard;
  float k = pow(1.0 - r, 2.0);
  vec3 col = vEj > 0.5 ? vec3(1.6, 1.9, 0.5) : uNapSzin * 1.4;
  gl_FragColor = vec4(col * k * vA, 1.0);
  #include <fog_fragment>
}`;
// lepke: két szárnylap a törzs körül csapkod, vándorló pályán a fű fölött
const LEPKE_VERT = `
attribute vec4 aR; attribute float aSzarny;
uniform float uIdo, uTalajY, uNap; uniform vec3 uCam; uniform vec2 uSzelIrany, uLejt;
varying vec3 vCol; varying float vA; varying vec2 vUv;
#include <fog_pars_vertex>
float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
void main(){
  float seed = aR.w, B = 20.0, t = uIdo * (0.35 + 0.2 * h1(seed));
  vec3 p = aR.xyz * B + vec3(sin(t + seed * 9.0) * 3.0 + sin(t * 2.7 + seed) * 0.8, 0.0, cos(t * 0.8 + seed * 4.0) * 3.0 + cos(t * 2.3) * 0.7)
    + vec3(uSzelIrany.x, 0.0, uSzelIrany.y) * uIdo * 0.25;
  p.xz = uCam.xz + mod(p.xz - uCam.xz + B * 0.5, B) - B * 0.5;
  p.y = uTalajY + dot(p.xz - uCam.xz, uLejt) + 0.35 + aR.y * 1.1 + abs(sin(uIdo * 2.2 + seed * 7.0)) * 0.35;
  vec2 dir = normalize(vec2(cos(t + seed * 9.0) * 3.0, -sin(t * 0.8 + seed * 4.0) * 2.4) + 1e-4);
  float d = distance(p.xz, uCam.xz) / (B * 0.5);
  vA = uNap * (1.0 - smoothstep(0.75, 1.0, d));
  float flap = sin(uIdo * (16.0 + 6.0 * h1(seed * 3.0)) + seed * 30.0) * 1.1;
  vec3 lp = position;   // x: szárny kifelé (0..±1), z: előre
  float ang = flap * sign(aSzarny);
  vec3 w = vec3(lp.x * cos(ang), abs(lp.x) * sin(abs(ang)) * 1.0, lp.z);
  w *= 0.032;   // 2026-11-25: 17 cm-es szárnyfesztáv helyett ~6,5 cm (káposztalepke) — nagyban papírtányérnak látszott
  vec3 fw = vec3(dir.x, 0.0, dir.y), rt = vec3(-dir.y, 0.0, dir.x);
  vec3 wp = p + rt * w.x + vec3(0.0, w.y, 0.0) + fw * w.z;
  float h = h1(seed * 5.0);
  vCol = h < 0.22 ? vec3(0.82, 0.8, 0.66) : h < 0.62 ? vec3(0.9, 0.76, 0.22) : h < 0.85 ? vec3(0.86, 0.42, 0.12) : vec3(0.4, 0.5, 0.88);
  vUv = vec2(abs(lp.x), lp.z * 0.5 + 0.5);
  vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
  // a kamerához 1,6 m-nél közelebbi lepke képernyőnyi fehér folt volt: ott eltűnik
  if (distance(wp, cameraPosition) < 1.6) vA = 0.0;
  gl_Position = vA > 0.01 ? projectionMatrix * mvPosition : vec4(2.0, 2.0, 2.0, 1.0);
  #include <fog_vertex>
}`;
const LEPKE_FRAG = `
uniform vec3 uFeny;
varying vec3 vCol; varying float vA; varying vec2 vUv;
#include <fog_pars_fragment>
void main(){
  vec2 q = vUv - vec2(0.45, 0.5); if (length(q * vec2(1.0, 1.25)) > 0.55) discard;
  vec3 c = vCol * uFeny * (0.8 + 0.25 * smoothstep(0.1, 0.4, vUv.x));
  if (length(q - vec2(0.12, 0.1)) < 0.09) c *= 0.35;   // szemfolt
  gl_FragColor = vec4(c, 1.0);
  #include <fog_fragment>
}`;

// szúnyograj (2026-11-22, atmoszféra): alkonyatkor és hajnalban apró rovarfelhők táncolnak fejmagasságban a játékos
// körül. Rajonként 40 pötty egy fél méteres gömbben; a nap felé nézve aranyosan felizzanak (ellenfény), máskor sötét
// pöttyök. A rajok helye a kamerához kötött, ismétlődő 22 m-es dobozban van (mint a pollen). Egy rajzhívás.
const RAJ_N = 7, RAJ_DB = 90;   // 2026-11-23: 40 → 90 pötty, sűrűbb raj és erősebb ellenfény (mérve: 2,2 m-ről a raj a zaj szintjén volt)
const RAJ_VERT = `
attribute vec4 aR;
uniform float uIdo, uTalajY, uRaj; uniform vec3 uCam, uNapIrany; uniform vec2 uLejt;
varying float vA; varying float vFeny; varying vec2 vUv;
#include <fog_pars_vertex>
float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
void main(){
  float si = floor(aR.w), s = fract(aR.w) * 50.0, B = 22.0;
  vec3 c = vec3(h1(si * 1.31 + 0.2), 0.0, h1(si * 2.77 + 0.7)) * B + vec3(sin(uIdo * 0.13 + si) * 1.5, 0.0, cos(uIdo * 0.11 + si * 2.0) * 1.5);
  c.xz = uCam.xz + mod(c.xz - uCam.xz + B * 0.5, B) - B * 0.5;
  c.y = uTalajY + dot(c.xz - uCam.xz, uLejt) + 1.55 + h1(si * 3.1) * 0.9 + sin(uIdo * 0.7 + si * 4.0) * 0.12;
  // a raj tánca: lassú körök egy lapos gömbben, gyors cikázással
  float r = 0.1 + 0.24 * aR.x * aR.x;
  vec3 p = c + vec3(sin(uIdo * (1.3 + aR.y) + s), sin(uIdo * (2.1 + aR.z) + s * 1.7) * 0.7, cos(uIdo * (1.1 + aR.y * 0.8) + s * 0.6)) * r
    + vec3(sin(uIdo * 23.0 + s * 3.0), sin(uIdo * 19.0 + s * 5.0), cos(uIdo * 21.0 + s * 7.0)) * 0.035;
  float d = distance(p.xz, uCam.xz) / (B * 0.5);
  vec3 vd = normalize(p - cameraPosition);
  vFeny = pow(max(dot(vd, uNapIrany), 0.0), 2.5);
  vA = uRaj * (1.0 - smoothstep(0.65, 1.0, d));
  vec4 mv = viewMatrix * vec4(p, 1.0);
  mv.xy += position.xy * max(0.02, -mv.z * 0.0026);
  gl_Position = vA > 0.01 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
  vUv = position.xy + 0.5;
  vec4 mvPosition = mv;
  #include <fog_vertex>
}`;
const RAJ_FRAG = `
uniform vec3 uNapSzin, uFeny;
varying float vA; varying float vFeny; varying vec2 vUv;
#include <fog_pars_fragment>
void main(){
  float r = length(vUv - 0.5) * 2.0; if (r > 1.0) discard;
  vec3 col = mix(vec3(0.03, 0.028, 0.025) * uFeny, uNapSzin * 3.2, vFeny);
  float m = 1.0 - r * r; gl_FragColor = vec4(col, vA * m * m * mix(0.95, 1.0, vFeny));
  #include <fog_fragment>
}`;

export class Legkor {
  constructor(scene, N = 520, NL = 26) {
    const quad = [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0];
    const rnd = () => Math.random();
    const mk = (n) => { const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { a[i * 4] = rnd(); a[i * 4 + 1] = rnd(); a[i * 4 + 2] = rnd(); a[i * 4 + 3] = rnd(); } return new THREE.InstancedBufferAttribute(a, 4); };
    this.u = { uIdo: { value: 0 }, uTalajY: { value: 0 }, uLejt: { value: new THREE.Vector2() }, uNap: { value: 1 }, uEj: { value: 0 }, uCam: { value: new THREE.Vector3() },
      uNapSzin: { value: new THREE.Color(1, 0.95, 0.8) }, uNapIrany: { value: new THREE.Vector3(0, 1, 0) }, uFeny: { value: new THREE.Color(1, 1, 1) } };
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(quad, 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aR', mk(N)); g.instanceCount = N;
    const m = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]), vertexShader: LEG_VERT, fragmentShader: LEG_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true });
    Object.assign(m.uniforms, this.u, { uSzelIrany: SZEL.irany });
    this.por = new THREE.Mesh(g, m); this.por.frustumCulled = false; this.por.renderOrder = 7; this.por.name = 'legkor:por'; this.por.matrixAutoUpdate = false;
    // lepkék: példányonként két szárnylap (bal, jobb)
    const lg = new THREE.InstancedBufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -1, 1, 0, -1, 1, 0, 1, 0, 0, 1, 0, 0, -1, -1, 0, -1, -1, 0, 1, 0, 0, 1], 3));
    lg.setAttribute('aSzarny', new THREE.Float32BufferAttribute([1, 1, 1, 1, -1, -1, -1, -1], 1));
    lg.setIndex([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6]);
    lg.setAttribute('aR', mk(NL)); lg.instanceCount = NL;
    const lm = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]), vertexShader: LEPKE_VERT, fragmentShader: LEPKE_FRAG, side: THREE.DoubleSide, fog: true });
    Object.assign(lm.uniforms, this.u, { uSzelIrany: SZEL.irany });
    this.lepke = new THREE.Mesh(lg, lm); this.lepke.frustumCulled = false; this.lepke.name = 'legkor:lepke'; this.lepke.matrixAutoUpdate = false;
    // szúnyograj: példányonként aR.w = rajindex + fázis
    this.u.uRaj = { value: 0 };
    const rg = new THREE.InstancedBufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute(quad, 3)); rg.setIndex([0, 1, 2, 0, 2, 3]);
    const ra = new Float32Array(RAJ_N * RAJ_DB * 4);
    for (let i = 0; i < RAJ_N * RAJ_DB; i++) { ra[i * 4] = rnd(); ra[i * 4 + 1] = rnd(); ra[i * 4 + 2] = rnd(); ra[i * 4 + 3] = Math.floor(i / RAJ_DB) + rnd() * 0.999; }
    rg.setAttribute('aR', new THREE.InstancedBufferAttribute(ra, 4)); rg.instanceCount = RAJ_N * RAJ_DB;
    const rm = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]), vertexShader: RAJ_VERT, fragmentShader: RAJ_FRAG, transparent: true, depthWrite: false, fog: true });
    Object.assign(rm.uniforms, this.u);
    this.raj = new THREE.Mesh(rg, rm); this.raj.frustumCulled = false; this.raj.renderOrder = 7; this.raj.name = 'legkor:raj'; this.raj.matrixAutoUpdate = false; this.raj.visible = false;
    this.rajBe = true;
    scene.add(this.por, this.lepke, this.raj);
  }
  /** Méréshez: a pillanatnyilag élő rajok (hangulat_mero.js). */
  extraAllapot() { return { szunyograj: this.raj.visible ? RAJ_N : 0 }; }
  /** cam: kamera helye; talajY: a talaj a kamera alatt; nap: 0..1 (nappali erősség, esőben kisebb); ej: 0..1 (éjszaka). */
  update(dt, cam, talajY, nap, ej, napSzin, feny, napIrany, raj = 0, talajFn = null) {
    const u = this.u;
    // a talaj dőlése a kamera körül (±5 m): a részecskék egy ferde síkon ülnek, nem a kamera alatti magasságon
    if (talajFn) { const gx = (talajFn(cam.x + 5, cam.z) - talajFn(cam.x - 5, cam.z)) / 10, gz = (talajFn(cam.x, cam.z + 5) - talajFn(cam.x, cam.z - 5)) / 10;
      u.uLejt.value.set(Math.max(-0.6, Math.min(0.6, gx)), Math.max(-0.6, Math.min(0.6, gz))); } if (napIrany) u.uNapIrany.value.copy(napIrany); u.uIdo.value += dt; u.uCam.value.copy(cam); u.uTalajY.value = talajY;
    u.uNap.value = nap; u.uEj.value = ej; u.uRaj.value = raj;
    if (napSzin) u.uNapSzin.value.copy(napSzin); if (feny) u.uFeny.value.copy(feny);
    this.por.visible = nap > 0.01 || ej > 0.01; this.lepke.visible = nap > 0.05; this.raj.visible = this.rajBe && raj > 0.02;
  }
  dispose() { for (const m of [this.por, this.lepke, this.raj]) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } }
}
