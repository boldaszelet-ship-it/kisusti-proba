// Kisüsti — matrica-réteg (G grafika-tippcsomag, 2026-12-10; tulajdonos: „de még mindig nem elég látványos”).
// Egy közös, vászonra rajzolt atlasz (4 × 4 cella, 256 px): 8 plakát, 5 graffiti, féknyom, olajfolt, sárfolt.
//  - Fal: a ház-építő (vilag/haz5.js) a vak falszakaszokra (ablak és ajtó nélkül) tesz plakátot vagy graffitit, a
//    kosz-matricák mintájára EGY közös anyaggal — a kötegelő összevonja, így nincs új rajzhívás.
//  - Talaj: a települések útjain olajfolt, féknyom és sár; a major betonján olajfolt (egy InstancedMesh, egy rajzhívás).
//  - Nedves aszfalt éjjel: a közeli lámpák fénye hosszú, a kamera felé nyúló csíkként tükröződik (additív lap a talajon,
//    a nedvesség és az éj szorozza). A tócsák saját tükröződése (az ég) a grafika/anyagok.js-ben él.
// Minden matrica 110–150 m-en elhalványul; alacsony preseten a talaj-matrica és a tükörcsík ki.
import * as THREE from 'three';

const C = 256, N = 4;
let ATL = null;
function r(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

/** Szakadt papírszél: a cella keretén belül egy enyhén cikcakkos sokszög (alfa), a sarkokon néha hiányzó darab. */
function papir(c, x, y, w, h, R, szin) {
  c.beginPath(); const p = [];
  const el = (ax, ay, bx, by, n) => { for (let i = 0; i < n; i++) { const t = i / n; p.push([ax + (bx - ax) * t + (R() - 0.5) * 3, ay + (by - ay) * t + (R() - 0.5) * 3]); } };
  const sz = R() < 0.5 ? 18 + R() * 20 : 0;   // leszakadt sarok
  el(x, y + sz, x + sz, y, 2); el(x + sz, y, x + w, y, 9); el(x + w, y, x + w, y + h, 12); el(x + w, y + h, x, y + h, 9); el(x, y + h, x, y + sz, 12);
  p.forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b)); c.closePath(); c.fillStyle = szin; c.fill();
}
function szoveg(c, t, x, y, meret, szin, o = {}) {
  c.font = `${o.dolt ? 'italic ' : ''}${o.vekony ? '600' : '900'} ${meret}px ${o.csalad || 'Impact, "Arial Narrow", Arial, sans-serif'}`;
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = szin;
  const w = c.measureText(t).width, max = o.max || 220; c.save(); c.translate(x, y); if (w > max) c.scale(max / w, 1); c.fillText(t, 0, 0); c.restore();
}
const PLAKAT = [
  ['#efe2c0', '#b0281f', 'SZÜRETI', 'BÁL', 'szombat 20 órától · Kultúrház', '#2a2a2a'],
  ['#f3d34a', '#1d1d1d', 'PÁLINKA', 'VERSENY', 'Kisüstfalva · nevezés a kocsmában', '#7a1d12'],
  ['#ffffff', '#202020', 'ELVESZETT', 'BODRI', 'kutya · fekete-fehér · jutalom!', '#333'],
  ['#c8352a', '#f8e05a', 'CIRKUSZ', 'KIRÁLY', 'csak 3 napig! · a piactéren', '#fff2c0'],
  ['#2c4f8a', '#ffffff', 'VÁLASSZ', 'BÉLÁT!', 'Rend · Biztonság · Csend', '#ffd24a'],
  ['#e9e4d6', '#3b5d2a', 'DISZNÓ-', 'VÁGÁS', 'hurka, kolbász · vasárnap reggel', '#5a2a10'],
  ['#f0ead8', '#222', 'KIADÓ', 'SZOBA', 'érd.: Irénke néni, Fő u. 3.', '#444'],
  ['#7a2a6a', '#fbe3f4', 'DISZKÓ', 'BÁL', 'DJ Feri · belépő 500 Ft', '#ffe14a'],
];
const GRAFFITI = [
  ['KISÜST', '#f2c23a', '#2a1a0a'], ['LE A FINÁNCCAL', '#e0473a', '#1a1a1a'], ['J+K', '#ff6fae', '#2a0a1a'],
  ['PÁLINKA = ÉLET', '#5ad1c8', '#0a1a1a'], ['BRUMM', '#9be25a', '#0f2a0a'],
];

/** Az atlasz (egyszer készül). Cellák: 0–7 plakát, 8–12 graffiti, 13 féknyom, 14 olajfolt, 15 sár. */
export function atlasz() {
  if (ATL) return ATL;
  const cv = document.createElement('canvas'); cv.width = cv.height = C * N; const c = cv.getContext('2d');
  c.clearRect(0, 0, cv.width, cv.height);
  PLAKAT.forEach(([hat, fo, s1, s2, kis, kisSz], i) => {
    const x = (i % N) * C, y = Math.floor(i / N) * C, R = r(17 + i * 31);
    c.save(); c.beginPath(); c.rect(x, y, C, C); c.clip();
    papir(c, x + 6, y + 6, C - 12, C - 12, R, hat);
    // kifakult csík és ráncok
    c.globalAlpha = 0.18; c.fillStyle = '#000'; for (let k = 0; k < 3; k++) c.fillRect(x + 6, y + 30 + R() * 190, C - 12, 1 + R() * 2); c.globalAlpha = 1;
    if (i === 2) { c.fillStyle = '#222'; c.beginPath(); c.ellipse(x + 128, y + 150, 46, 30, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(x + 170, y + 128, 18, 16, 0, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x + 112, y + 146, 18, 14, 0.4, 0, 7); c.fill(); }
    if (i === 4) { c.fillStyle = '#e8c8a8'; c.beginPath(); c.arc(x + 128, y + 150, 34, 0, 7); c.fill(); c.fillStyle = '#3a2a1a'; c.fillRect(x + 98, y + 112, 60, 14); c.fillRect(x + 108, y + 160, 40, 6); }
    if (i === 6) { c.strokeStyle = '#999'; c.lineWidth = 1; for (let k = 0; k < 7; k++) { c.beginPath(); c.moveTo(x + 22 + k * 31, y + 200); c.lineTo(x + 22 + k * 31, y + 246); c.stroke(); } }
    const kep = i === 2 || i === 4;
    szoveg(c, s1, x + 128, y + 52, 58, fo); szoveg(c, s2, x + 128, y + (kep ? 98 : 118), kep ? 46 : 74, fo);
    szoveg(c, kis, x + 128, y + (i === 6 ? 180 : 214), 22, kisSz, { vekony: true, csalad: 'Arial, sans-serif' });
    // ragasztószalag a sarkokon
    c.fillStyle = 'rgba(235,225,190,0.7)'; c.save(); c.translate(x + 18, y + 14); c.rotate(-0.6); c.fillRect(-14, -6, 28, 12); c.restore(); c.save(); c.translate(x + C - 18, y + 14); c.rotate(0.6); c.fillRect(-14, -6, 28, 12); c.restore();
    c.restore();
  });
  GRAFFITI.forEach(([t, sz, kont], j) => {
    const i = 8 + j, x = (i % N) * C, y = Math.floor(i / N) * C, R = r(91 + j * 7);
    c.save(); c.beginPath(); c.rect(x, y, C, C); c.clip();
    // a lap 2 : 1 arányú a falon → a cellában vízszintesen fele szélességgel rajzolva (a nyújtás kiegyenlíti)
    c.translate(x + 128, y + 128); c.scale(1, 1.9); c.rotate(-0.05 + R() * 0.1);
    c.font = '900 62px Impact, "Arial Black", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const w = c.measureText(t).width, sk = Math.min(1, 236 / w); c.scale(sk, 1);
    c.lineJoin = 'round'; c.lineWidth = 12; c.strokeStyle = kont; c.strokeText(t, 0, 0);
    c.lineWidth = 4; c.strokeStyle = '#ffffff'; c.globalAlpha = 0.85; c.strokeText(t, 0, 0); c.globalAlpha = 1;
    c.fillStyle = sz; c.fillText(t, 0, 0);
    // csorgás
    c.fillStyle = sz; for (let k = 0; k < 6; k++) { const dx = (R() - 0.5) * w * 0.9; c.fillRect(dx, 14, 3, 8 + R() * 24); }
    c.restore();
  });
  { // 13 féknyom: két párhuzamos, ívelt, foltos csík
    const x = 1 * C, y = 3 * C; c.save(); c.beginPath(); c.rect(x, y, C, C); c.clip(); const R = r(5);
    for (const o of [-34, 34]) for (let k = 0; k < 60; k++) { const t = k / 60; c.fillStyle = `rgba(12,10,8,${0.55 * Math.sin(t * Math.PI) * (0.6 + 0.4 * R())})`; c.fillRect(x + 128 + o + Math.sin(t * 2.4) * 18 - 11, y + t * C, 22, 6); }
    c.restore();
  }
  { // 14 olajfolt: sötét, szabálytalan, szivárványos széllel
    const x = 2 * C, y = 3 * C, R = r(9); c.save(); c.beginPath(); c.rect(x, y, C, C); c.clip();
    for (let k = 0; k < 14; k++) {
      const px = x + 128 + (R() - 0.5) * 90, py = y + 128 + (R() - 0.5) * 90, rr = 30 + R() * 50, g = c.createRadialGradient(px, py, 0, px, py, rr);
      g.addColorStop(0, 'rgba(8,8,10,0.75)'); g.addColorStop(0.7, 'rgba(20,18,30,0.45)'); g.addColorStop(0.86, 'rgba(70,40,110,0.25)'); g.addColorStop(0.93, 'rgba(40,110,90,0.18)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(x, y, C, C);
    }
    c.restore();
  }
  { // 15 sár: barna foltok és fröccs
    const x = 3 * C, y = 3 * C, R = r(13); c.save(); c.beginPath(); c.rect(x, y, C, C); c.clip();
    for (let k = 0; k < 22; k++) {
      const px = x + 128 + (R() - 0.5) * 150, py = y + 128 + (R() - 0.5) * 150, rr = 10 + R() * 40, g = c.createRadialGradient(px, py, 0, px, py, rr);
      g.addColorStop(0, 'rgba(70,50,28,0.7)'); g.addColorStop(1, 'rgba(70,50,28,0)'); c.fillStyle = g; c.fillRect(x, y, C, C);
    }
    c.restore();
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
  return (ATL = tex);
}
export const cellaUv = i => [(i % N) / N, 1 - (Math.floor(i / N) + 1) / N, 1 / N, 1 / N];   // [u0, v0, su, sv] (a vászon y-a fordított)

/** Távolsággal halványuló matrica-anyag (fal: polygonOffset, talaj: instanced aCel cellaváltással). */
function anyag(nev, talaj) {
  const m = new THREE.MeshStandardMaterial({ name: nev, map: atlasz(), roughness: 0.82, metalness: 0, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: talaj ? -4 : -3, polygonOffsetUnits: talaj ? -4 : -3 });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying float vMTav;${talaj ? '\nattribute vec4 aCel;' : ''}`)
      .replace('#include <uv_vertex>', talaj ? '#include <uv_vertex>\nvMapUv = aCel.xy + uv * aCel.zw;' : '#include <uv_vertex>')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvMTav = distance((modelMatrix * ' + (talaj ? 'instanceMatrix * ' : '') + 'vec4(transformed, 1.0)).xyz, cameraPosition);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vMTav;')
      .replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
  diffuseColor.a *= 1.0 - smoothstep(${talaj ? '70.0, 110.0' : '110.0, 150.0'}, vMTav);
  if (diffuseColor.a < 0.02) discard;`);
  };
  m.customProgramCacheKey = () => nev;
  return m;
}
let FAL = null;
export function matricaFalAnyag() { return FAL ||= anyag('matrica-fal', false); }

/**
 * Plakát és graffiti a ház vak falszakaszain (vilag/haz5.js hívja a földszinti falakra). E: Epito, P: fal-helyi → világ,
 * ryW: a fal forgatása, L: falhossz, ny: a nyílások ({x, y, w, h}), z: a falsík előtti távolság, mag: házankénti hash-mag,
 * grafEsely: a graffiti esélye (kisváros, major: nagyobb). Visszaad: a felrakott matricák száma.
 */
export function falMatricak(E, P, ryW, L, ny, z, mag, grafEsely = 0.25) {
  let szak = [[-L / 2 + 0.35, L / 2 - 0.35]];
  for (const Nn of ny) {
    if (Nn.y > 2.4 || Nn.y + Nn.h < 0.5) continue;
    const a = Nn.x - Nn.w / 2 - 0.15, b = Nn.x + Nn.w / 2 + 0.15;
    szak = szak.flatMap(([p, q]) => (b <= p || a >= q) ? [[p, q]] : [[p, Math.min(q, a)], [Math.max(p, b), q]].filter(([m, n]) => n - m > 0.2));
  }
  const R = r(Math.floor(Math.abs(mag) * 1000) + 7); let db = 0;
  for (const [p, q] of szak) {
    const len = q - p; if (len < 1.0) continue;
    const h = R();
    if (len >= 2.0 && h < grafEsely) {   // graffiti: 2 : 1 lap, a fal tövéhez közel
      const w = Math.min(len - 0.2, 2.2 + R() * 1.0), cx = (p + q) / 2 + (R() - 0.5) * (len - w);
      lap(E, P, ryW, cx, 1.05 + R() * 0.2, z, w, w * 0.5, 8 + Math.floor(R() * GRAFFITI.length), 0); db++;
    } else if (h < grafEsely + 0.6) {   // plakát (néha kettő-három egymás mellett, régi a frissebb alatt)
      const n = Math.min(Math.floor(len / 1.05), 1 + Math.floor(R() * 4)); let x0 = (p + q) / 2 - (n - 1) * 0.5;
      for (let k = 0; k < n; k++) { const w = 0.86 + R() * 0.14; lap(E, P, ryW, x0 + k * 1.0 + (R() - 0.5) * 0.1, 1.5 + (R() - 0.5) * 0.15, z + k * 0.002, w, w * 1.32, Math.floor(R() * PLAKAT.length), (R() - 0.5) * 0.08); db++; }
    }
  }
  return db;
}
function lap(E, P, ryW, cx, cy, z, w, h, cella, rz) {
  const g = new THREE.PlaneGeometry(w, h), U = g.attributes.uv, [u0, v0, su, sv] = cellaUv(cella);
  for (let i = 0; i < U.count; i++) U.setXY(i, u0 + (0.01 + U.getX(i) * 0.98) * su, v0 + (0.01 + U.getY(i) * 0.98) * sv);
  const [a, b, c] = P(cx, cy, z); E.add(g, matricaFalAnyag(), a, b, c, ryW, 0, rz, { arnyek: false });
}

/** Talaj-matricák és a nedves aszfalt lámpa-tükröződése. o: {talaj(x, z), utak: [[ax, az, bx, bz], …], teruletek: [{x, z, w, d, ry}], lampak} */
export class Matricak {
  constructor(scene, o) {
    this.scene = scene; this.lampak = o.lampak || []; const talaj = o.talaj, R = r(4242), lista = [];
    for (const [ax, az, bx, bz] of o.utak || []) {
      const L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L;
      for (let s = 4; s < L - 4; s += 6) {
        const h = R(), x = ax + dx * s, z = az + dz * s, ry = Math.atan2(dx, dz);
        if (h > 0.5 || (o.bent && !o.bent(x, z))) continue;
        if (h < 0.2) { const o2 = (R() < 0.5 ? -1 : 1) * (1.4 + R() * 0.8); lista.push([x - dz * o2, z + dx * o2, ry + R() * 6, 1.6 + R() * 1.6, 1.6 + R() * 1.6, 14]); }          // olajfolt a sáv közepén
        else if (h < 0.32) { const o2 = (R() < 0.5 ? -1 : 1) * (0.9 + R() * 1.2); lista.push([x - dz * o2, z + dx * o2, ry + (R() - 0.5) * 0.25, 1.9, 7 + R() * 7, 13]); }   // féknyom
        else { const o2 = (R() < 0.5 ? -1 : 1) * (3.0 + R() * 0.6); lista.push([x - dz * o2, z + dx * o2, R() * 6, 2.2 + R() * 2, 2.2 + R() * 2, 15]); }                       // sár a padkán
      }
    }
    for (const t of o.teruletek || []) {
      const n = Math.round(t.w * t.d / 90), c = Math.cos(t.ry || 0), s = Math.sin(t.ry || 0);
      for (let i = 0; i < n; i++) { const lx = (R() - 0.5) * t.w * 0.9, lz = (R() - 0.5) * t.d * 0.9; lista.push([t.x + lx * c + lz * s, t.z - lx * s + lz * c, R() * 6, 1.5 + R() * 2.2, 1.5 + R() * 2.2, R() < 0.8 ? 14 : 13]); }
    }
    const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
    const cel = new Float32Array(lista.length * 4);
    this.im = new THREE.InstancedMesh(g, anyag('matrica-talaj', true), Math.max(1, lista.length)); this.im.count = lista.length;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
    lista.forEach(([x, z, ry, w, d, k], i) => {
      m4.compose(p.set(x, talaj(x, z) + 0.07, z), q.setFromEuler(e.set(0, ry, 0)), sc.set(w, 1, d)); this.im.setMatrixAt(i, m4);
      cel.set(cellaUv(k), i * 4);
    });
    g.setAttribute('aCel', new THREE.InstancedBufferAttribute(cel, 4));
    this.im.receiveShadow = true; this.im.castShadow = false; this.im.renderOrder = 1; this.im.name = 'matrica-talaj';
    this.im.computeBoundingSphere(); this.im.frustumCulled = false; scene.add(this.im);
    this.db = lista.length;
    // lámpa-tükörcsík: hosszú, lágy, a kamera felé nyúló lap; additív
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 256; const c = cv.getContext('2d');
    for (let y = 0; y < 256; y++) { const t = y / 255, a = Math.pow(1 - t, 1.6) * Math.min(1, t * 8 + 0.3); const gr = c.createLinearGradient(0, 0, 64, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, y, 64, 1); }
    const tex = new THREE.CanvasTexture(cv);
    const tg = new THREE.PlaneGeometry(1, 1); tg.translate(0, -0.5, 0); tg.rotateX(-Math.PI / 2);   // a lap a lámpa talppontjától indul (+z irány: a kamera felé)
    this.csikMat = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(0xffc27a).multiplyScalar(2.1), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
    this.CSIK = 40; this.csik = new THREE.InstancedMesh(tg, this.csikMat, this.CSIK); this.csik.count = 0; this.csik.frustumCulled = false; this.csik.renderOrder = 4; this.csik.name = 'lampa-tukor';
    scene.add(this.csik); this.talaj = talaj; this._m = m4; this._q = q; this._e = e; this._p = p; this._s = sc;
    this.csikBe = true;
  }
  /** cam: a kamera helye; lit: égnek-e a lámpák; nedv: 0–1 (IDOJARAS.nedv); k: HDR-szorzó. */
  update(cam, lit, nedv, k = 1) {
    const a = this.csikBe && lit ? THREE.MathUtils.smoothstep(nedv, 0.15, 0.7) : 0;
    this.csikMat.opacity = a * (k > 1 ? 0.95 : 0.7);
    if (a <= 0.01) { this.csik.count = 0; return; }
    const best = [];
    for (const L of this.lampak) { const d = (L.x - cam.x) ** 2 + (L.z - cam.z) ** 2; if (d < 110 * 110 && d > 1) best.push([d, L]); }
    best.sort((x, y) => x[0] - y[0]);
    const n = Math.min(this.CSIK, best.length);
    for (let i = 0; i < n; i++) {
      const L = best[i][1], d = Math.sqrt(best[i][0]), dx = (cam.x - L.x) / d, dz = (cam.z - L.z) / d;
      const hossz = Math.min(d * 0.85, 4 + (L.y - this.talaj(L.x, L.z)) * 2.6), sz = 1.1 + Math.min(1.3, d * 0.022);
      this._m.compose(this._p.set(L.x, this.talaj(L.x, L.z) + 0.09, L.z), this._q.setFromEuler(this._e.set(0, Math.atan2(dx, dz), 0)), this._s.set(sz, 1, hossz));
      this.csik.setMatrixAt(i, this._m);
    }
    this.csik.count = n; this.csik.instanceMatrix.needsUpdate = true;
  }
  minoseg(q) { this.im.visible = q !== 'alacsony'; this.csikBe = q !== 'alacsony'; }
  dispose() { for (const m of [this.im, this.csik]) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } }
}
