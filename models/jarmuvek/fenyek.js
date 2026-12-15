// Kisüsti — járműfények (2026-11-28, „a járműveket is maxoljuk ki”): fényudvar a lámpákon (additív sprite, a bloom
// felkapja), fényfolt az úton a fényszóró előtt és a hátsó lámpa mögött (additív talajmatrica, valódi fényforrás
// nélkül — a parkoló és az NPC-autó így nem fordítja újra a shadereket, és nem drága). A vezetett jármű ezen felül
// valódi SpotLightot kap (jarmu.js JarmuKezelo.reflektor), akkor a fényfolt kimarad.
import * as THREE from 'three';
// mipmap nélkül: a lapos szögből nézett talajfolt mipmapje kiátlagolódna egyenletes négyzetté
const texLin = t => { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; };

let _halo = null, _folt = null, _hfolt = null;
function haloTex() {
  if (_halo) return _halo;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.12, 'rgba(255,255,255,0.85)'); g.addColorStop(0.35, 'rgba(255,255,255,0.22)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  // vízszintes csillanás (régi szórt üveg)
  const h = x.createLinearGradient(0, 0, 64, 0); h.addColorStop(0, 'rgba(255,255,255,0)'); h.addColorStop(0.5, 'rgba(255,255,255,0.35)'); h.addColorStop(1, 'rgba(255,255,255,0)');
  x.globalCompositeOperation = 'lighter'; x.fillStyle = h; x.fillRect(0, 30, 64, 4);
  _halo = texLin(new THREE.CanvasTexture(c)); return _halo;
}
/** Fényszóró-folt: előre nyúló, a széle felé lágyuló legyező (a kép teteje = előre). */
function foltTex() {
  if (_folt) return _folt;
  const W = 64, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), d = x.createImageData(W, H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const v = 1 - j / H, u = (i + 0.5) / W - 0.5;              // v: 0 a lámpánál, 1 a folt végén
    const szel = 0.12 + v * 0.38, oldal = Math.max(0, 1 - Math.abs(u) / szel);
    const a = Math.pow(oldal, 1.4) * Math.min(1, v * 6) * Math.pow(1 - v, 1.6) * (0.75 + 0.25 * Math.cos(u * 9));
    const k = (j * W + i) * 4; d.data[k] = d.data[k + 1] = d.data[k + 2] = 255; d.data[k + 3] = Math.round(255 * Math.max(0, Math.min(1, a)));
  }
  x.putImageData(d, 0, 0); _folt = texLin(new THREE.CanvasTexture(c)); return _folt;
}
function hFoltTex() {
  if (_hfolt) return _hfolt;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); _hfolt = texLin(new THREE.CanvasTexture(c)); return _hfolt;
}
const spriteM = (szin) => new THREE.SpriteMaterial({ map: haloTex(), color: szin, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: true });
const foltM = (tex, szin) => new THREE.MeshBasicMaterial({ map: tex, color: szin, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: true, polygonOffset: true, polygonOffsetFactor: -4 });

/**
 * Egy jármű fényei. m: a modell (m.pont: elso/hatso [x,y,z] lista a jármű terében), szulo: a test (a karosszéria
 * rugózásával mozog), talaj: a talajcsoport (a fényfolt a talajjal bólint). o: {halo: fényudvar mérete, folt: hossz}.
 */
export class JarmuFeny {
  constructor(m, szulo, talaj, o = {}) {
    const P = m.pont || { elso: [], hatso: [] };
    this.g = new THREE.Group(); this.g.name = 'jarmu-fenyek'; szulo.add(this.g);
    this.elsoM = spriteM(new THREE.Color(1.0, 0.9, 0.72)); this.hatsoM = spriteM(new THREE.Color(1.0, 0.12, 0.06));
    const hs = o.halo ?? 0.9;
    this.elso = P.elso.map(p => { const s = new THREE.Sprite(this.elsoM); s.position.set(p[0], p[1], p[2] + 0.04); s.scale.setScalar(hs); s.renderOrder = 7; this.g.add(s); return s; });
    this.hatso = P.hatso.map(p => { const s = new THREE.Sprite(this.hatsoM); s.position.set(p[0], p[1], p[2] - 0.03); s.scale.setScalar(hs * 0.55); s.renderOrder = 7; this.g.add(s); return s; });
    // talajfoltok
    this.foltG = new THREE.Group(); talaj.add(this.foltG);
    const zE = Math.max(...P.elso.map(p => p[2]), 0.5), zH = Math.min(...P.hatso.map(p => p[2]), -0.5), szel = o.foltSzel ?? (P.elso.length > 1 ? 4.2 : 2.6), hossz = o.folt ?? 16;
    this.foltElsoM = foltM(foltTex(), new THREE.Color(0.55, 0.48, 0.36));
    const fe = new THREE.Mesh(new THREE.PlaneGeometry(szel, hossz), this.foltElsoM); fe.rotation.x = -Math.PI / 2; fe.rotation.z = Math.PI; fe.position.set(0, 0.06, zE + hossz / 2 - 0.3); fe.renderOrder = 4;
    this.foltHatsoM = foltM(hFoltTex(), new THREE.Color(0.5, 0.04, 0.02));
    const fh = new THREE.Mesh(new THREE.PlaneGeometry(szel * 0.75, 2.6), this.foltHatsoM); fh.rotation.x = -Math.PI / 2; fh.position.set(0, 0.06, zH - 1.0); fh.renderOrder = 4;
    this.foltElso = fe; this.foltHatso = fh; this.foltG.add(fe, fh);
    for (const x of [fe, fh]) x.frustumCulled = false;
    this.be = false; this.fek = 0; this.foltKi = false; this.allit(false, 0);
  }
  /** be: fényszóró és helyzetjelző; fek: 0–1; reflektor: a valódi fényszóró viszi (a folt kimarad). */
  allit(be, fek = 0, reflektor = false) {
    this.be = be; this.fek = fek;
    const hatsoE = (be ? 0.55 : 0) + fek * (be ? 1.0 : 0.7);
    for (const s of this.elso) s.visible = be;
    for (const s of this.hatso) s.visible = hatsoE > 0.02;
    this.hatsoM.opacity = Math.min(1, hatsoE);
    this.foltElso.visible = be && !reflektor && !this.foltKi;
    this.foltHatso.visible = hatsoE > 0.02 && !this.foltKi;
    this.foltHatsoM.opacity = Math.min(1, hatsoE * 0.9);
    this.g.visible = be || hatsoE > 0.02;
  }
}
