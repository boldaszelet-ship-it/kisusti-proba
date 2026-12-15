// Kisüsti — emote-kellékek: cigaretta (papír, filter, izzó parázs, fogyó hossz), kupica (a szereplok/kiegeszitok.js-ből,
// fogyó pálinkával), és egy közös füst-/hamu-részecskekészlet (egy Points-rajzhívás a füstnek, egy a hamunak).
import * as THREE from 'three';
import { kupica } from '../szereplok/kiegeszitok.js';

const PAPIR = new THREE.MeshStandardMaterial({ color: 0xeeeae0, roughness: 0.85 });
const FILTER = new THREE.MeshStandardMaterial({ color: 0xc98a4a, roughness: 0.8 });
const HAMU = new THREE.MeshStandardMaterial({ color: 0x6d6a66, roughness: 1 });

/** Cigaretta a kéz terében (a hossza a +Y). hossz(0–1) fogy, izzas(0–2) a parázs fénye. */
/** fenySk: a parázs fényudvarának szorzója (első személyben, karnyújtásnyira 0,3 — különben narancs folt). */
export function cigi(fenySk = 1) {
  const g = new THREE.Group(); g.name = 'cigi';
  const L = 0.07, r = 0.0042;
  const filter = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.02, 8), FILTER); filter.position.y = 0.01; g.add(filter);
  const test = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 8), PAPIR); g.add(test);
  const hamu = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.96, r * 0.9, 1, 8), HAMU); g.add(hamu);
  const parazsAnyag = new THREE.MeshBasicMaterial({ color: 0xff5a14, toneMapped: false });
  const parazs = new THREE.Mesh(new THREE.SphereGeometry(r * 1.05, 8, 6), parazsAnyag); parazs.scale.y = 0.55; g.add(parazs);
  const fenyAnyag = new THREE.SpriteMaterial({ map: korTextura(), color: 0xff6a1e, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const feny = new THREE.Sprite(fenyAnyag); feny.scale.setScalar(0.05); g.add(feny);
  const allapot = { hossz: 1, hamu: 0, izzas: 0.35 };
  g.userData.cigi = allapot;
  g.userData.frissit = () => {
    const h = 0.02 + L * Math.max(0.08, allapot.hossz);            // a parázs csúcsa
    const hamuH = Math.min(0.012, allapot.hamu);
    const testH = h - 0.02 - hamuH;
    test.scale.y = testH; test.position.y = 0.02 + testH / 2;
    hamu.visible = hamuH > 0.0005; hamu.scale.y = Math.max(1e-4, hamuH); hamu.position.y = 0.02 + testH + hamuH / 2;
    parazs.position.y = 0.02 + testH; feny.position.y = parazs.position.y;
    const iz = allapot.izzas;
    parazsAnyag.color.setRGB(1, 0.25 + 0.35 * Math.min(1, iz / 1.6), 0.06 * iz).multiplyScalar(0.6 + iz * 0.9);
    fenyAnyag.opacity = Math.min(1, 0.25 + iz * 0.45); feny.scale.setScalar((0.03 + iz * 0.03) * fenySk);
  };
  g.userData.csucs = parazs;   // a füst innen száll
  g.userData.frissit();
  return g;
}

/** Kupica, a pálinka szintje 0–1. */
export function pohar() {
  const g = kupica();
  const pal = g.children[1];
  g.userData.szint = v => { pal.visible = v > 0.02; pal.scale.y = Math.max(0.02, v); pal.position.y = -0.0275 + 0.0175 * v; };
  return g;
}

let _kor = null;
function korTextura() {
  if (_kor) return _kor;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  _kor = new THREE.CanvasTexture(c); return _kor;
}

const FUST_N = 220, HAMU_N = 40;
/** Füst és hamu: körkörös puffer, egy-egy Points. A füst nő és halványul, a hamu leesik. */
export class Fust {
  constructor(scene) {
    const geo = new THREE.BufferGeometry();
    this.p = new Float32Array(FUST_N * 3); this.v = new Float32Array(FUST_N * 3); this.kor = new Float32Array(FUST_N).fill(1e9);
    this.elet = new Float32Array(FUST_N).fill(1); this.meret0 = new Float32Array(FUST_N); this.sur = new Float32Array(FUST_N);
    this.meret = new Float32Array(FUST_N); this.alfa = new Float32Array(FUST_N);
    geo.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
    geo.setAttribute('meret', new THREE.BufferAttribute(this.meret, 1));
    geo.setAttribute('alfa', new THREE.BufferAttribute(this.alfa, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: korTextura() }, szin: { value: new THREE.Color(0xd9d6d0) }, skala: { value: innerHeight * 0.5 } },
      vertexShader: `attribute float meret; attribute float alfa; varying float vA; uniform float skala;
        void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv; gl_PointSize = meret * skala / max(0.1, -mv.z); vA = alfa; }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 szin; varying float vA;
        void main(){ float a = texture2D(map, gl_PointCoord).a * vA; if (a < 0.01) discard; gl_FragColor = vec4(szin, a); }`,
      transparent: true, depthWrite: false,
    });
    this.pts = new THREE.Points(geo, mat); this.pts.frustumCulled = false; this.pts.name = 'emote:fust'; this.pts.renderOrder = 5;
    scene.add(this.pts);
    this.i = 0;
    // hamu: apró szürke pöttyök
    const hg = new THREE.BufferGeometry();
    this.hp = new Float32Array(HAMU_N * 3); this.hv = new Float32Array(HAMU_N * 3); this.hk = new Float32Array(HAMU_N).fill(1e9);
    hg.setAttribute('position', new THREE.BufferAttribute(this.hp, 3));
    this.hamu = new THREE.Points(hg, new THREE.PointsMaterial({ color: 0x77736e, size: 0.012, sizeAttenuation: true }));
    this.hamu.frustumCulled = false; this.hamu.name = 'emote:hamu'; scene.add(this.hamu);
    this.hi = 0;
    for (let k = 0; k < HAMU_N; k++) this.hp[k * 3 + 1] = -9999;
    this.aktiv = 0;
  }
  /** Füst-pamacs: hely, sebesség (m/s), méret (m), élet (mp), sűrűség (0–1). */
  pamacs(x, y, z, vx, vy, vz, meret = 0.05, elet = 2.5, sur = 0.35) {
    const i = this.i = (this.i + 1) % FUST_N, k = i * 3;
    this.p[k] = x; this.p[k + 1] = y; this.p[k + 2] = z; this.v[k] = vx; this.v[k + 1] = vy; this.v[k + 2] = vz;
    this.kor[i] = 0; this.elet[i] = elet; this.meret0[i] = meret; this.sur[i] = sur;
    this.aktiv = 3;
  }
  /** Kifújás: a száj elől, előre-fel, sűrűbb gomolyag. */
  /** o: { seb, meret, atl } szorzók — első személyben a kamera előtt kisebb, áttetszőbb és gyorsabban távolodik. */
  kifuj(poz, elore, db = 14, o = {}) {
    const SB = o.seb ?? 1, M = o.meret ?? 1, AT = o.atl ?? 1;
    for (let n = 0; n < db; n++) {
      const s = (0.25 + Math.random() * 0.5) * SB;
      this.pamacs(poz.x, poz.y, poz.z, elore.x * s + (Math.random() - 0.5) * 0.12, 0.08 + Math.random() * 0.1 + elore.y * s, elore.z * s + (Math.random() - 0.5) * 0.12,
        (0.06 + Math.random() * 0.05) * M, 2.2 + Math.random() * 1.2, 0.5 * AT);
    }
  }
  hamuz(poz, db = 5) {
    for (let n = 0; n < db; n++) {
      const i = this.hi = (this.hi + 1) % HAMU_N, k = i * 3;
      this.hp[k] = poz.x + (Math.random() - 0.5) * 0.01; this.hp[k + 1] = poz.y; this.hp[k + 2] = poz.z + (Math.random() - 0.5) * 0.01;
      this.hv[k] = (Math.random() - 0.5) * 0.25; this.hv[k + 1] = Math.random() * 0.15; this.hv[k + 2] = (Math.random() - 0.5) * 0.25;
      this.hk[i] = 0;
    }
    this.aktiv = 3;
  }
  update(dt, szel = [0.12, 0.04]) {
    if (this.aktiv <= 0) { this.pts.visible = this.hamu.visible = false; return; }
    this.pts.visible = this.hamu.visible = true;
    let el = false;
    for (let i = 0; i < FUST_N; i++) {
      const t = this.kor[i]; if (t > this.elet[i]) { this.alfa[i] = 0; continue; }
      el = true;
      const k = i * 3, u = t / this.elet[i];
      this.v[k] += (szel[0] - this.v[k]) * dt * 0.6; this.v[k + 2] += (szel[1] - this.v[k + 2]) * dt * 0.6;
      this.v[k + 1] += (0.22 - this.v[k + 1]) * dt * 0.8;
      this.p[k] += this.v[k] * dt; this.p[k + 1] += this.v[k + 1] * dt; this.p[k + 2] += this.v[k + 2] * dt;
      this.meret[i] = this.meret0[i] * (1 + u * 5);
      this.alfa[i] = this.sur[i] * Math.min(1, t * 6) * (1 - u) * (1 - u);
      this.kor[i] = t + dt;
    }
    for (let i = 0; i < HAMU_N; i++) {
      const t = this.hk[i], k = i * 3; if (t > 2.5) { this.hp[k + 1] = -9999; continue; }
      el = true;
      this.hv[k + 1] -= 9.8 * dt * 0.5; this.hv[k] *= 0.98; this.hv[k + 2] *= 0.98;
      this.hp[k] += this.hv[k] * dt; this.hp[k + 1] += this.hv[k + 1] * dt; this.hp[k + 2] += this.hv[k + 2] * dt;
      this.hk[i] = t + dt;
    }
    this.pts.geometry.attributes.position.needsUpdate = true;
    this.pts.geometry.attributes.meret.needsUpdate = true;
    this.pts.geometry.attributes.alfa.needsUpdate = true;
    this.hamu.geometry.attributes.position.needsUpdate = true;
    this.pts.material.uniforms.skala.value = innerHeight * 0.5;
    if (!el) this.aktiv -= dt; else this.aktiv = 3;
  }
}
