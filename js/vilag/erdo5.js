// Kisüsti — a tanyán kívüli táj fái (v5b): a Kenney nature-kit fák helyén eljárásos fa5-fák valódi kéreg- és
// levélfotóval (ambientCG, CC0). Két részletességi szint: a közeli BatchedMesh-ben (példányonkénti láthatóság és
// látógúla-vágás), a távoli InstancedMesh-ben típusonként × változatonként (a példánylista a látógúlából, képkockánként):
//   közeli (lod 0): teljes ágrendszer, sűrű lomb-kártyák, árnyékot vet — a kamera `kozel` m-es körén belül;
//   távoli (lod 1): 4 oldalú ágak, a kártyák ötöde kétszeres méretben, nem vet árnyékot — a köd határáig.
// A Szoro.add a 'nature-kit/tree_*' és 'plant_bush*' kulcsokat ide irányítja (kotegelo.js), így minden régió
// (falu, felvég, major, kisváros, erdők, fasorok) egy helyen cserélődik.
import * as THREE from 'three';
import { faGeo, faAnyagok } from './fa5.js';
import { LT } from '../grafika/latotav.js';

/** Kenney-modell → [fa5-típus, skálaosztó] (a Kenney-fa s-skálája ~ a fa magassága / osztó). */
const MAP = {
  tree_default: ['tolgy', 6.0], tree_default_dark: ['tolgy', 6.0], tree_oak: ['tolgy', 5.4], tree_oak_dark: ['tolgy', 5.4],
  tree_fat: ['dio', 4.0], tree_small: ['szilva', 3.2], tree_tall: ['nyar', 6.0], tree_thin: ['nyar', 6.5],
  tree_cone: ['nyar', 5.5], tree_pineTallA: ['nyar', 6.5], tree_detailed: ['tolgy', 6.0], tree_simple: ['tolgy', 5.5], tree_plateau: ['akac', 5.0],
  tree_default_fall: ['tolgy', 6.0], tree_oak_fall: ['tolgy', 5.4],
  // 2026-11-28: fafaj szerinti kulcsok (novenyzet.js): akácos szélfogó, diófasor, jegenyesor, fűz a vízparton
  tree_akac: ['akac', 5.0], tree_dio: ['dio', 5.0], tree_fuz: ['fuz', 5.0], tree_nyar: ['nyar', 6.0],
  plant_bushLarge: ['bokor', 5.5], plant_bushDetailed: ['bokor', 6.0], plant_bush: ['bokor', 3.6], plant_bushSmall: ['bokor', 4.0],
};
const VALTOZAT = 3;   // típusonként ennyi különböző fa (seed)
/** Lombszín fajonként (kora ősz, a hangulat ALAP-ja): [árnyalat, telítettség, világosság] — fánként h szerint szórva.
 *  A nyár és az akác egy része már sárgul (sarga: ennyi fölötti h-jú fák), a fűz ezüstös szürkészöld, a dió sötét. */
const LOMB_SZIN = {
  tolgy: [0.21, 0.26, 0.86], dio: [0.245, 0.24, 0.8], akac: [0.19, 0.27, 0.86, 0.8], nyar: [0.16, 0.34, 0.86, 0.62],
  fuz: [0.2, 0.12, 0.92], szilva: [0.2, 0.25, 0.88], barack: [0.2, 0.25, 0.88], bokor: [0.2, 0.25, 0.86, 0.85],
};
function lombSzin(c, f) {
  const [h, s, l, sarga] = LOMB_SZIN[f.tipus] || LOMB_SZIN.tolgy;
  if (sarga && f.h > sarga) { const k = (f.h - sarga) / (1 - sarga); return c.setHSL(h - 0.045 * k - 0.01, s + 0.1 * k, l + 0.02 * k); }
  return c.setHSL(h + (f.h - 0.5) * 0.05, s, l + (f.h - 0.5) * 0.14);
}
/** Kéregszín-szorzó (a Bark007 barnájára): akác sötét, barázdált; nyár, fűz, dió szürkébb-világosabb. */
const KEREG_SZIN = { akac: 0x8c8478, nyar: 0xe6ecf0, fuz: 0xc4c4bc, dio: 0xd8dde0 };

/** 2026-12-14 (MAX M2): nap-helyszínek tiltott zónái — itt nem nő fa (a nap díszlete áll ott, és futás közbeni rejtés
 *  helyett a fa eleve nincs ott). [x0, x1, z0, z1] világkoordinátában, a díszlet téglalapja + 2 m tartalék; a fa
 *  koronája (≈ 2,2 m × méret) sem lóghat be. Új nap-helyszín: ide egy sor (a nap_*.js-ben rögzített téglalappal). */
export const TILTOTT_ZONAK = [
  [240 - 7 - 2, 240 + 7 + 2, 82 - 11 - 2, 82 + 11 + 2],   // Péntek: a lagzisátor (nap_pentek.js 240, 82; pentekKellek.js SATOR 14 × 22 m)
];
const tiltott = (x, z, r) => TILTOTT_ZONAK.some(([x0, x1, z0, z1]) => x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r);
export class FaKezelo {
  constructor(scene) { this.scene = scene; this.lista = []; this.kozel = 110; this.kozep = 240; this.tav = LT.faTav; this.keszult = false; }
  /** Elfogadja-e a Kenney-kulcsot (pl. 'nature-kit/tree_oak'). */
  elfog(key) { const n = key.split('/')[1]; return key.startsWith('nature-kit/') && !!MAP[n]; }
  add(key, x, y, z, s, ry, o = {}) {
    const [tipus, oszto] = MAP[key.split('/')[1]];
    const sk = typeof s === 'number' ? s : s[1];
    const sc = THREE.MathUtils.clamp(sk / oszto, 0.55, 1.6);
    if (tiltott(x, z, 2.2 * sc)) return;
    const h = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
    this.lista.push({ tipus, x, y, z, s: sc * (0.9 + h * 0.2), ry, v: Math.floor(h * VALTOZAT) % VALTOZAT, arnyek: o.shadow !== false, h, tav2: tipus === 'bokor' ? 280 * 280 : 0 });
  }
  build() {
    if (!this.lista.length) return 0;
    const { kereg, lomb } = faAnyagok();
    const tipusok = [...new Set(this.lista.map(f => f.tipus))];
    const geok = { 0: {}, 1: {}, 2: {} };
    for (const lod of [0, 1, 2]) for (const t of tipusok) geok[lod][t] = [...Array(VALTOZAT)].map((_, i) => faGeo(i * 31 + t.length * 7 + 5, { tipus: t, lod }));
    this.hal = {};
    const N = this.lista.length;
    for (const lod of [0]) {
      for (const [resz, mat] of [['kereg', kereg], ['lomb', lomb]]) {
        let nv = 0;
        for (const t of tipusok) for (const F of geok[lod][t]) nv += F[resz].attributes.position.count;
        const bm = new THREE.BatchedMesh(N, nv, 0, mat);
        bm.name = 'erdo5-' + resz + lod; bm.castShadow = lod === 0; bm.receiveShadow = true;
        bm.perObjectFrustumCulled = true; bm.sortObjects = false;
        const ids = {};
        for (const t of tipusok) ids[t] = geok[lod][t].map(F => bm.addGeometry(F[resz]));
        this.hal[resz + lod] = { bm, ids };
        this.scene.add(bm);
      }
    }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), FEL = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    this.pid = [];
    for (const f of this.lista) {
      m.compose(p.set(f.x, f.y, f.z), q.setFromAxisAngle(FEL, f.ry), sc.setScalar(f.s));
      // lombszín: a fajta alapszíne, fánként kicsit más (sárgásabb/sötétebb) — lombSzin()
      const id = {};
      for (const k of Object.keys(this.hal)) {
        const H = this.hal[k], i = H.bm.addInstance(H.ids[f.tipus][f.v]);
        H.bm.setMatrixAt(i, m);
        if (k.startsWith('lomb')) H.bm.setColorAt(i, lombSzin(c, f));
        else H.bm.setColorAt(i, c.set(KEREG_SZIN[f.tipus] ?? 0xffffff));
        H.bm.setVisibleAt(i, false);
        id[k] = i;
      }
      f.id = id; f.lod = -1;
    }
    for (const H of Object.values(this.hal)) H.bm.computeBoundingSphere();
    // 2026-11-18 (smooth): a távoli szint valódi példányolás (InstancedMesh típusonként × változatonként × részenként).
    // A BatchedMesh multi-draw-ját az ANGLE/Metal fánként külön rajzhívásra bontja (~1500 látott távoli fa ≈ 3000 hívás):
    // ez volt a képkocka legnagyobb tétele. A példánylistát a látógúlába eső távoli fákból a tavoli() tölti képkockánként.
    // 2026-11-23: a távoli szint két sávban: lod 1 (kozel..kozep m) és lod 2 (kozep m-en túl, a lod 1 ötöde háromszögben)
    this.tav1 = [];
    const db = {};
    for (const f of this.lista) { const k = f.tipus + ':' + f.v; db[k] = (db[k] || 0) + 1; }
    for (const lod of [1, 2]) for (const t of tipusok) for (let v = 0; v < VALTOZAT; v++) {
      const n = db[t + ':' + v]; if (!n) continue;
      const F = geok[lod][t][v], cs = { kulcs: lod + ':' + t + ':' + v, n: 0, hal: [] };
      for (const [resz, mat] of [['kereg', kereg], ['lomb', lomb]]) {
        const im = new THREE.InstancedMesh(F[resz], mat, n);
        im.name = 'erdo5-' + resz + lod + ':' + t + v; im.count = 0; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true;
        if (resz === 'lomb') { im.setColorAt(0, c.set(0xffffff)); cs.szines = im; }
        this.scene.add(im); cs.hal.push(im);
      }
      this.tav1.push(cs);
    }
    // 2026-11-24 (grafika/latotav.js): lod 3 = impostor-kártya a faImpostor m-en túl, a térkép széléig. Típusonként ×
    // változatonként egy atlasz-cella (a lod 1-es fa oldalnézete, az impostorSut() süti a renderelővel), két metsző lap.
    if (Number.isFinite(LT.faImpostor)) {
      const S = IMP_CELLA, rt = this.impRt = new THREE.WebGLRenderTarget(S * VALTOZAT, S * tipusok.length, { samples: 4 });
      rt.texture.generateMipmaps = true; rt.texture.minFilter = THREE.LinearMipmapLinearFilter; rt.texture.colorSpace = THREE.NoColorSpace;
      const impMat = this.impMat = new THREE.MeshLambertMaterial({ map: rt.texture, alphaTest: 0.4, side: THREE.DoubleSide });
      this.impSutni = [];
      tipusok.forEach((t, ti) => { for (let v = 0; v < VALTOZAT; v++) {
        const F = geok[1][t][v], bb = new THREE.Box3();
        for (const g of [F.kereg, F.lomb]) { g.computeBoundingBox(); bb.union(g.boundingBox); }
        const cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
        const meret = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z, bb.max.y - bb.min.y) * 1.02;
        const u0 = v / VALTOZAT, v0 = 1 - (ti + 1) / tipusok.length, du = 1 / VALTOZAT, dv = 1 / tipusok.length;
        this.impSutni.push({ F, cx, cz, y0: bb.min.y, meret, cella: [v * S, (tipusok.length - 1 - ti) * S] });
        const n = db[t + ':' + v]; if (!n) continue;
        const geo = impGeo(cx, cz, bb.min.y, meret, u0, v0, du, dv);
        const im = new THREE.InstancedMesh(geo, impMat, n);
        im.name = 'erdo5-imp:' + t + v; im.count = 0; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false;
        im.setColorAt(0, c.set(0xffffff));
        this.scene.add(im);
        this.tav1.push({ kulcs: '3:' + t + ':' + v, n: 0, hal: [im], szines: im });
      } });
    }
    this._tav1 = Object.fromEntries(this.tav1.map(cs => [cs.kulcs, cs]));
    for (const f of this.lista) {
      m.compose(p.set(f.x, f.y, f.z), q.setFromAxisAngle(FEL, f.ry), sc.setScalar(f.s));
      f.m = m.toArray(new Float32Array(16)); lombSzin(c, f); f.c = [c.r, c.g, c.b];
    }
    this._tavPiszkos = true;
    // a távoli szint nem vet árnyékot: a közeli fák árnyékának nem az árnyékkamera ±44 m-én kívüli része a gond
    this.keszult = true;
    this.stat = { fak: N, tipusok, haromszog: Object.fromEntries(tipusok.map(t => [t, [0, 1, 2].map(l => (geok[l][t][0].lomb.attributes.position.count + geok[l][t][0].kereg.attributes.position.count) / 3)])) };
    return N;
  }
  /** Minőség: a közeli kör sugara (m). */
  minoseg(q) { this.kozel = q === 'alacsony' ? 50 : q === 'kozepes' ? 70 : 80; this.utolso = null; }
  /** Láthatóság (0,2 mp-enként elég): közeli kör, távoli gyűrű, a köd mögött semmi. mult: távolság-szorzó (éj). */
  update(cam, mult = 1) {
    if (!this.keszult) return;
    const K = this.kozel, K2a = (K - 4) ** 2, K2b = (K + 4) ** 2, T2 = (this.tav * mult) ** 2;
    const M = Math.max(K + 20, this.kozep), M2a = (M - 8) ** 2, M2b = (M + 8) ** 2;
    const I = this.impRt ? Math.max(M + 40, LT.faImpostor) : 0, I2a = I && (I - 10) ** 2, I2b = I && (I + 10) ** 2;
    const H0k = this.hal.kereg0.bm, H0l = this.hal.lomb0.bm;
    for (const f of this.lista) {
      const d2 = (f.x - cam.x) ** 2 + (f.z - cam.z) ** 2;
      let L = d2 > (f.tav2 || T2) ? -1 : d2 < K2a ? 0 : d2 > K2b ? 1 : (f.lod < 0 ? 1 : f.lod);   // hiszterézis a határon
      if (L >= 1) L = d2 > M2b ? 2 : d2 < M2a ? 1 : (f.lod === 1 || f.lod === 2 ? f.lod : f.lod === 3 ? 2 : 1);
      if (L === 2 && I2a && f.tipus !== 'bokor') L = d2 > I2b ? 3 : d2 < I2a ? 2 : (f.lod === 3 ? 3 : 2);   // impostor (lod 3)
      if (L === f.lod) continue;
      const volt0 = f.lod === 0;
      f.lod = L;
      if (volt0 !== (L === 0)) { H0k.setVisibleAt(f.id.kereg0, L === 0); H0l.setVisibleAt(f.id.lomb0, L === 0); }
      this._tavPiszkos = true;
    }
  }
  /**
   * A távoli fák példánylistája (képkockánként, a grafika/culling.js hívja): a lod 1-es fák közül a látógúlába esők.
   * frustum: THREE.Frustum vagy null (= mind). Csak akkor ír, ha a kamera vagy a lod-állapot változott.
   */
  tavoli(frustum, camera) {
    if (!this.keszult || !this.tav1) return;
    // újraépítés csak elfordulásnál (> 6°) / elmozdulásnál (> 6 m) / lod-váltáskor; addig a 2×12°-kal szélesebb gúla fedez
    let valt = this._tavPiszkos || !frustum !== !this._frVolt;
    const k = this._kk ||= { x: 1e9, z: 0, fx: 0, fy: 0, fz: 0, fov: 0 };
    let fx = 0, fy = 0, fz = 0;
    if (camera) {
      const e = camera.matrixWorld.elements; fx = -e[8]; fy = -e[9]; fz = -e[10];
      const p = camera.position;
      if ((p.x - k.x) ** 2 + (p.z - k.z) ** 2 > 36 || fx * k.fx + fy * k.fy + fz * k.fz < 0.9945 || camera.fov !== k.fov) valt = true;
    }
    if (!valt) return;
    this._tavPiszkos = false; this._frVolt = !!frustum;
    if (camera) {
      Object.assign(k, { x: camera.position.x, z: camera.position.z, fx, fy, fz, fov: camera.fov });
      // szélesített gúla: a kamera másolata nagyobb látószöggel
      const wc = this._wc ||= new THREE.PerspectiveCamera();
      wc.copy(camera, false); wc.fov = Math.min(170, camera.fov + 24); wc.aspect = camera.aspect * 1.25; wc.updateProjectionMatrix(); wc.updateMatrixWorld(true);
      const fr = this._wfr ||= new THREE.Frustum();
      fr.setFromProjectionMatrix((this._wm ||= new THREE.Matrix4()).multiplyMatrices(wc.projectionMatrix, camera.matrixWorldInverse));
      if (frustum) frustum = fr;
    }
    for (const cs of this.tav1) cs.n = 0;
    const sp = this._sp ||= new THREE.Sphere();
    for (const f of this.lista) {
      if (f.lod < 1) continue;
      if (frustum) { sp.center.set(f.x, f.y + 3.5 * f.s, f.z); sp.radius = 5.5 * f.s; if (!frustum.intersectsSphere(sp)) continue; }
      const cs = this._tav1[f.lod + ':' + f.tipus + ':' + f.v], i = cs.n++;
      for (const im of cs.hal) im.instanceMatrix.array.set(f.m, i * 16);
      cs.szines.instanceColor.array.set(f.c, i * 3);
    }
    for (const cs of this.tav1) {
      for (const im of cs.hal) {
        im.count = cs.n;
        if (cs.n) { im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.addUpdateRange(0, cs.n * 16); im.instanceMatrix.needsUpdate = true; }
      }
      if (cs.n) { const ic = cs.szines.instanceColor; ic.clearUpdateRanges(); ic.addUpdateRange(0, cs.n * 3); ic.needsUpdate = true; }
    }
  }
  /**
   * Az impostor-atlasz sütése (egyszer, a világ felépítése után; jatek.js). A lod 1-es fát oldalról, ortografikus
   * kamerával, szórt fényben rajzolja a cellájába: a kártyát a jelenet napja és égfénye világítja meg (Lambert, felfelé
   * döntött normál), így napszakkal együtt változik. A sütött kép lineáris (a render target nem kap kimeneti átalakítást).
   */
  impostorSut(renderer) {
    if (!this.impRt || this.impKesz) return;
    const sc = new THREE.Scene(), { kereg, lomb } = faAnyagok();
    sc.add(new THREE.AmbientLight(0xffffff, IMP_FENY));
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
    const elozo = { rt: renderer.getRenderTarget(), auto: renderer.autoClear, sz: renderer.getClearColor(new THREE.Color()), a: renderer.getClearAlpha(), sm: renderer.shadowMap.enabled };
    const rt = this.impRt, S = IMP_CELLA;
    rt.viewport.set(0, 0, rt.width, rt.height); rt.scissor.set(0, 0, rt.width, rt.height); rt.scissorTest = false;
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.autoClear = false; renderer.shadowMap.enabled = false;
    renderer.clear(true, true, true);
    for (const s of this.impSutni) {
      const mk = new THREE.Mesh(s.F.kereg, kereg), ml = new THREE.Mesh(s.F.lomb, lomb);
      sc.add(mk, ml);
      const h = s.meret / 2;
      cam.left = -h; cam.right = h; cam.bottom = 0; cam.top = s.meret; cam.updateProjectionMatrix();
      cam.position.set(s.cx, s.y0, s.cz + 100); cam.lookAt(s.cx, s.y0, s.cz); cam.updateMatrixWorld();
      rt.viewport.set(s.cella[0], s.cella[1], S, S); rt.scissor.set(s.cella[0], s.cella[1], S, S); rt.scissorTest = true;
      renderer.setRenderTarget(rt);
      renderer.render(sc, cam);
      sc.remove(mk, ml);
    }
    rt.viewport.set(0, 0, rt.width, rt.height); rt.scissor.set(0, 0, rt.width, rt.height); rt.scissorTest = false;
    renderer.setRenderTarget(elozo.rt); renderer.autoClear = elozo.auto; renderer.setClearColor(elozo.sz, elozo.a); renderer.shadowMap.enabled = elozo.sm;
    this.impKesz = true;
  }
}

const IMP_CELLA = 256;   // px: egy fa-oldalnézet az atlaszban (460 m-en túl egy fa ~20–40 px magas 1080p-n)
const IMP_FENY = Math.PI;   // a sütés szórt fénye: Lambert × π = az albedó (a kártyát a jelenet fénye világítja meg)
/** Két metsző függőleges lap (X–Y és Z–Y), az atlasz-cellára illesztett UV-vel, felfelé döntött normállal. */
function impGeo(cx, cz, y0, m, u0, v0, du, dv) {
  const h = m / 2, e = 0.004;
  const pos = [], uv = [], nor = [], idx = [];
  const lap = (ax, az) => {
    const b = pos.length / 3;
    for (const [s, t] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) {
      pos.push(cx + ax * s * h, y0 + t * m, cz + az * s * h);
      uv.push(u0 + e + (s + 1) / 2 * (du - 2 * e), v0 + e + t * (dv - 2 * e));
      nor.push(0, 1, 0);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  lap(1, 0); lap(0, 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}
