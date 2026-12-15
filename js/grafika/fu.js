// Kisüsti — fűszálmező a kamera körül (közepes és magas minőség). A talaj közelről egy textúra volt; most
// a gyepen, réten, padkán, erdőalján, lucernán és tarlón tízezernyi szál nő, ami szélben hajlik, a tövénél
// sötétebb, a hegyénél napszítta. Egy rajzhívás (InstancedBufferGeometry), árnyékot fogad, nem vet.
// A mező 16 m-es csempékből áll; a csempe tartalma egyszer számolódik (gyorsítótár), a kamera mozgásakor
// csak a puffer áll össze újra. A szélső sávban a szálak összezsugorodnak (nincs látható határ).
import * as THREE from 'three';
import { NEDV_U } from './anyagok.js';
import { F, hash2, fbm } from '../vilag/adat.js';
import { felulet, terepY, vizben } from '../vilag/terep.js';
import { arokSuly } from '../vilag/domborzat.js';
import { SZEL, SZEL_GLSL, szelUniformok } from './szel.js';
import { udvarMaszk } from '../vilag/udvar.js';

const CS = 16;   // csempeméret, m
const C = (r, g, b) => new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
// felület → [sűrűség /m², magasság m, alapszín, szárazság]
const FELULET = {
  [F.FU]: [11, 0.3, C(92, 120, 50), 0.25], [F.RET]: [14, 0.58, C(104, 124, 54), 0.55], [F.PADKA]: [6, 0.26, C(100, 116, 58), 0.45],
  [F.ERDO]: [3.5, 0.34, C(66, 86, 38), 0.15], [F.KERT]: [3, 0.26, C(88, 112, 46), 0.2], [F.LUCERNA]: [9, 0.38, C(80, 120, 46), 0.1],
  [F.SZOLO]: [3, 0.26, C(106, 118, 58), 0.4], [F.TARLO]: [6, 0.14, C(176, 156, 96), 1.0],
  [F.GAZOS]: [4.5, 0.3, C(122, 124, 62), 0.8],
  [F.KASZALT]: [16, 0.11, C(84, 116, 44), 0.18],   // v5: a tanya kaszált udvara — sűrű, rövid
  // v5: a rét (a tanya körül is) magasabb, sűrűbb, kalászos
   // elhanyagolt udvar (major): ritkább, szárazabb, foltos
};

function bladeGeo(db = 3, szeles = 1) {
  // v5: egy példány = 3 szálas csomó (a z koordináta a szál sorszáma): háromszor sűrűbb fű ugyanannyi példányból.
  // 2026-11-23: a távoli sávban 1 szál, szélesebben (fuSz) — a borítottság marad, a háromszög a harmada.
  const g = new THREE.InstancedBufferGeometry();
  const P = [-0.5, 0, 0.5, 0, -0.42, 0.34, 0.42, 0.34, -0.26, 0.68, 0.26, 0.68, 0, 1];
  const pos = new Float32Array(db * 7 * 3), idx = [];
  for (let k = 0; k < db; k++) {
    for (let i = 0; i < 7; i++) { const o = (k * 7 + i) * 3; pos[o] = P[i * 2]; pos[o + 1] = P[i * 2 + 1]; pos[o + 2] = k; }
    for (const t of [0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 4, 5, 6]) idx.push(k * 7 + t);
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(db * 21).map((_, i) => i % 3 === 2 ? 1 : 0), 3));
  g.setAttribute('fuSz', new THREE.BufferAttribute(new Float32Array(db * 7).fill(szeles), 1));
  g.setIndex(idx);
  return g;
}

/** M3a: fűmentes téglalapok (világ, [x0, z0, x1, z1]) — pl. a nyitott sír szája; a szál helye dönt, nem a cella közepe. */
export const FU_KIVAG = [];
export class FuMezo {
  /** o: {sugar (m), max (szálak), utk (ütközők: épületbe ne nőjön), suruseg (szorzó)} */
  constructor(scene, o = {}) {
    this.R = o.sugar ?? 44; this.max = o.max ?? 90000; this.utk = o.utk || null; this.sur = o.suruseg ?? 1;
    this.cache = new Map(); this.kulcs = '';
    // a közeli sáv (a kamera csempéje és a 16 m-en belül érintett szomszédai) 3 szálas csomó, a távoli 1 szálas
    this.kozel = o.kozel ?? 16;
    const g = bladeGeo(3, 1), g2 = bladeGeo(1, 1.75);
    const attr = () => { const a = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); return a; };
    this.aPos = attr(); this.aCol = attr(); this.aPos2 = attr(); this.aCol2 = attr();
    g.setAttribute('aPos', this.aPos); g.setAttribute('aCol', this.aCol); g.instanceCount = 0;
    g2.setAttribute('aPos', this.aPos2); g2.setAttribute('aCol', this.aCol2); g2.instanceCount = 0;
    this.geo = g; this.geo2 = g2;
    this.u = { uSugar: { value: this.R } };
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, this.u); szelUniformok(sh);
    // G (2026-12-10): eső után a talaj és a fű sötétebb, telítettebb (nedves föld; a Lambert-anyagot a közös nedvesség-
    // shader nem éri el); a NEDV_U megosztott (grafika/idojaras.js hajtja)
    sh.uniforms.hkNedv = NEDV_U.hkNedv;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 hkNedv;')
      .replace('#include <emissivemap_fragment>', '{ float hkW = hkNedv.x; vec3 c0 = diffuseColor.rgb; float l0 = dot(c0, vec3(0.299, 0.587, 0.114)); diffuseColor.rgb = mix(c0, mix(vec3(l0), c0, 1.25) * 0.72, hkW); }\n#include <emissivemap_fragment>');
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
attribute vec4 aPos; attribute vec4 aCol; attribute float fuSz; uniform float uSugar; varying vec3 vFuSzin; varying float vFuY; varying float vFuLok;
${SZEL_GLSL}`)
        .replace('#include <beginnormal_vertex>', `
  float fuK = position.z;
  float fuA = aPos.w * 6.2831853 + fuK * 2.17;
  vec3 objectNormal = normalize(mix(vec3(sin(fuA), 0.0, cos(fuA)), vec3(0.0, 1.0, 0.0), 0.72));`)
        .replace('#include <begin_vertex>', `
  float fuD = distance(cameraPosition.xz, aPos.xz);
  float fuF = 1.0 - smoothstep(uSugar * 0.62, uSugar, fuD);
  float fuH = aCol.w * fuF * (0.7 + 0.6 * fract(aPos.w * 7.31 + fuK * 0.37)) * (1.0 - 0.18 * fuK);
  float fuW = 0.045 * fuSz * (0.8 + 0.5 * fract(aPos.w * 3.7)) * (fuF > 0.0 ? 1.0 : 0.0);
  float fuY = position.y;
  vec2 fuDir = vec2(cos(fuA), -sin(fuA));
  vec3 transformed = vec3(aPos.x, aPos.y, aPos.z);
  float fuB = aPos.w * 40.0 + fuK * 2.4;
  transformed.xz += vec2(cos(fuB), sin(fuB)) * (fuK > 0.5 ? 0.055 : 0.0);
  transformed.xz += fuDir * position.x * fuW;
  // hajlás: saját dőlés + szél, a hegy felé négyzetesen; a magasság ennyivel csökken (a szál hossza ~állandó)
  vec2 lean = vec2(cos(aPos.w * 41.0 + fuK * 1.9), sin(aPos.w * 41.0 + fuK * 1.9)) * 0.35;
  // a szélhullám egyszer számolódik (hajlás és lökés-fény közösen) — a szelEltol(p, 1, 1, t).xz kifejtve
  float fuWh = szelHullam(aPos.xz, uSzelIdo) * uSzelEro;
  vec2 sz = (uSzelIrany * fuWh + vec2(-uSzelIrany.y, uSzelIrany.x) * 0.25 * sin(uSzelIdo * 1.3 + aPos.x * 0.7)) * 0.35;
  vec2 hj = (lean + sz) * fuY * fuY * fuH;
  transformed.xz += hj;
  transformed.y += fuY * fuH - dot(hj, hj) * 0.5 / max(fuH, 0.05);
  // élő világ: a széllökés alatt a szálak visszája (világosabb, ezüstös) fordul a nap felé — a hullám látszik a mezőn
  vFuLok = clamp(fuWh - 1.0, 0.0, 1.6);
  vFuY = fuY; vFuSzin = aCol.rgb;`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vFuSzin; varying float vFuY; varying float vFuLok;')
        .replace('#include <color_fragment>', `#include <color_fragment>
  diffuseColor.rgb = vFuSzin * (0.72 + 0.5 * vFuY);
  // 2026-12-14 (bírálat: „neon citromzöld fű”): a szál albedója az út és a fák telítettségére fakítva, olajzöld felé
  { float fuL = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)); diffuseColor.rgb = mix(vec3(fuL), diffuseColor.rgb, 0.68) * vec3(1.02, 0.97, 0.9); }
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.28, 1.26, 1.05) + vec3(0.03, 0.035, 0.02), min(1.0, vFuLok * vFuY * 0.9));`)
        // a kétoldalas lap hátoldala ne kapjon lefelé fordított normált (attól lett fekete a szál): a normál mindig a csúcsé
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize( vNormal );');
    };
    m.customProgramCacheKey = () => 'fumezo2';
    this.mat = m;
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.castShadow = false; this.mesh.matrixAutoUpdate = false;
    this.mesh.name = 'fumezo';
    scene.add(this.mesh);
    this.mesh2 = new THREE.Mesh(g2, m);
    this.mesh2.frustumCulled = false; this.mesh2.receiveShadow = true; this.mesh2.castShadow = false; this.mesh2.matrixAutoUpdate = false;
    this.mesh2.name = 'fumezo-tav';
    scene.add(this.mesh2);
  }
  /** Egy csempe szálai: Float32Array [x,y,z,rnd, r,g,b,h] szálanként. */
  csempe(i, j) {
    const k = i + ':' + j; let t = this.cache.get(k); if (t) return t;
    const x0 = i * CS, z0 = j * CS, out = [];
    const hy = new Float32Array(9 * 9);
    for (let b = 0; b <= 8; b++) for (let a = 0; a <= 8; a++) hy[b * 9 + a] = terepY(x0 + a * 2, z0 + b * 2);
    const col = new THREE.Color();
    for (let cz = 0; cz < CS; cz++) for (let cx = 0; cx < CS; cx++) {
      const px = x0 + cx + 0.5, pz = z0 + cz + 0.5;
      const fk = FELULET[felulet(px, pz)]; if (!fk) continue;
      if (this.utk && this.utk.inside(px, pz, 0.25)) continue;
      if (vizben(px, pz)) continue;
      // 2026-11-25: meredek rézsűn, löszfalon (horhos, bevágás) nem nő fű — ott csupasz föld látszik (terep.js szin)
      { const a = cx >> 1, b = cz >> 1, o = b * 9 + a, sl = Math.hypot(hy[o + 1] - hy[o], hy[o + 9] - hy[o]) / 2;
        if (sl > 0.75 || (sl > 0.5 && ((cx * 7 + cz * 13) % 10) * 0.1 < (sl - 0.5) * 4)) continue; }
      const um = udvarMaszk(px, pz);   // v5: a tanya udvarán az ösvényen nincs fű, a taposott részen rövidebb
      const umF = um ? um[0] + um[1] : 0, umT = um ? um[2] : 0;
      if (umF > 0.7) continue;
      // foltosság: a sűrűség zajjal változik (kopott és dús foltok)
      const folt = fbm(px * 0.09, pz * 0.09);
      const ar = arokSuly(px, pz);   // 2026-11-28: az út menti árokban magasabb, sűrűbb, zöldebb a fű
      const n = Math.round(fk[0] * this.sur * (1 + ar * 0.5) * (0.45 + folt * 0.9) * (0.75 + hash2(cx + i * 31, cz + j * 17) * 0.5) * (1 - umF) * (1 - umT * 0.35));
      for (let q = 0; q < n; q++) {
        const r1 = hash2(Math.floor(px * 13) + q * 7, Math.floor(pz * 11) - q * 3), r2 = hash2(Math.floor(pz * 17) + q, Math.floor(px * 7) + q * 13);
        const x = px - 0.5 + r1, z = pz - 0.5 + r2;
        if (FU_KIVAG.length && FU_KIVAG.some(k => x > k[0] && x < k[2] && z > k[1] && z < k[3])) continue;
        const ax = (x - x0) / 2, az = (z - z0) / 2, ia = Math.min(7, Math.floor(ax)), ib = Math.min(7, Math.floor(az)), fx = ax - ia, fz = az - ib;
        const y = (hy[ib * 9 + ia] * (1 - fx) + hy[ib * 9 + ia + 1] * fx) * (1 - fz) + (hy[(ib + 1) * 9 + ia] * (1 - fx) + hy[(ib + 1) * 9 + ia + 1] * fx) * fz - 0.03;
        const dry = (1 - ar * 0.75) * Math.min(1, fk[3] * (0.5 + fbm(x * 0.05 + 7, z * 0.05) * 1.1) + hash2(q, Math.floor(x * 5)) * 0.15);
        col.copy(fk[2]).lerp(C(150, 140, 74), dry * 0.55).multiplyScalar(0.85 + hash2(Math.floor(x * 9), q) * 0.3);
        if (umT > 0) col.lerp(C(150, 138, 76), umT * 0.45);
        out.push(x, y, z, hash2(Math.floor(x * 31), Math.floor(z * 29)), col.r, col.g, col.b, fk[1] * (0.6 + folt * 0.8) * (1 - umT * 0.45) * (1 + ar * 0.8));
      }
    }
    t = new Float32Array(out); this.cache.set(k, t);
    if (this.cache.size > 400) this.cache.delete(this.cache.keys().next().value);
    return t;
  }
  /**
   * cam: a kamera helye. budget: legfeljebb ennyi új csempe számolódik egy hívásban. kamera (opcionális): v5c — csak a
   * látómezőbe eső csempék kerülnek a pufferbe (a kamera mögötti fél kör elmarad). A nézési irány 16 szektorra
   * kerekítve része a kulcsnak; a vágási szög a vízszintes fél látószög + fél szektor + 10° ráhagyás, a 12 m-en belüli
   * csempék mindig bent vannak — a látott fű így ugyanaz, a csúcsárnyaló munkája kb. a fele.
   */
  update(cam, budget = 3, kamera = null) {
    const ci = Math.floor(cam.x / CS), cj = Math.floor(cam.z / CS), r = Math.ceil(this.R / CS);
    let fx = 0, fz = 0, cosT = -2, szektor = '';
    if (kamera) {
      const f = this._f ||= new THREE.Vector3(); kamera.getWorldDirection(f);
      const SZ = Math.PI / 8, a = Math.round(Math.atan2(f.x, f.z) / SZ) * SZ;
      fx = Math.sin(a); fz = Math.cos(a); szektor = ':' + Math.round(a / SZ);
      const hf = Math.atan(Math.tan(THREE.MathUtils.degToRad(kamera.fov) / 2) * kamera.aspect);
      // lefelé/felfelé nézésnél a vízszintes irány bizonytalan: ott nincs vágás
      cosT = Math.abs(f.y) > 0.85 ? -2 : Math.cos(Math.min(Math.PI, hf + SZ / 2 + THREE.MathUtils.degToRad(10)));
    }
    const kulcs = ci + ':' + cj + szektor;
    if (kulcs === this.kulcs && !this.hianyos) return;
    const list = [];
    let uj = 0, hianyos = false;
    for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
      // a csempe legközelebbi pontja a sugáron belül?
      const dx = Math.max(i * CS - cam.x, 0, cam.x - (i + 1) * CS), dz = Math.max(j * CS - cam.z, 0, cam.z - (j + 1) * CS);
      if (dx * dx + dz * dz > this.R * this.R) continue;
      if (cosT > -2 && dx * dx + dz * dz > 144) {
        // a csempe négy sarka közül legalább egy a vágási kúpon belül (a kamera helyéről nézve)?
        let bent = false;
        for (let c = 0; c < 4 && !bent; c++) { const vx = (i + (c & 1)) * CS - cam.x, vz = (j + (c >> 1)) * CS - cam.z; bent = vx * fx + vz * fz >= Math.hypot(vx, vz) * cosT; }
        if (!bent) continue;
      }
      if (!this.cache.has(i + ':' + j)) { if (uj >= budget) { hianyos = true; continue; } uj++; }
      list.push([dx * dx + dz * dz, this.csempe(i, j)]);
    }
    list.sort((a, b) => a[0] - b[0]);
    this.hianyos = hianyos; this.kulcs = kulcs;
    // a lista távolság szerint rendezett: elöl a közeli csempék (3 szálas puffer), utánuk a távoliak (1 szálas)
    const K2 = this.kozel * this.kozel, cel = [[this.aPos.array, this.aCol.array, 0], [this.aPos2.array, this.aCol2.array, 0]];
    let ossz = 0;
    for (const [d2, t] of list) {
      const C = cel[d2 < K2 ? 0 : 1], [P, Cc] = C;
      const m = Math.min(t.length / 8, this.max - C[2], this.max - ossz);
      for (let q = 0; q < m; q++) {
        const s = q * 8, d = (C[2] + q) * 4;
        P[d] = t[s]; P[d + 1] = t[s + 1]; P[d + 2] = t[s + 2]; P[d + 3] = t[s + 3];
        Cc[d] = t[s + 4]; Cc[d + 1] = t[s + 5]; Cc[d + 2] = t[s + 6]; Cc[d + 3] = t[s + 7];
      }
      C[2] += m; ossz += m; if (ossz >= this.max) break;
    }
    const n = cel[0][2], n2 = cel[1][2];
    this.geo.instanceCount = n; this.geo2.instanceCount = n2; this.n = n + n2;
    for (const [a, k] of [[this.aPos, n], [this.aCol, n], [this.aPos2, n2], [this.aCol2, n2]]) { a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(1, k) * 4); a.needsUpdate = true; }
  }
  /** Az összes csempe azonnali kiszámítása (betöltéskor, teleport után). */
  mostMind(cam, kamera = null) { this.kulcs = ''; this.update(cam, 1e9, kamera); }
  dispose() { this.mesh.removeFromParent(); this.mesh2.removeFromParent(); this.geo.dispose(); this.geo2.dispose(); this.mat.dispose(); }
}
