// Kisüsti — belső terek anyagai: valódi CC0 PBR-textúrák (grafika/anyagok.js), és egy közös „belső” tompítás.
// A belső tér ugyanabban a jelenetben áll, mint a kinti világ, ezért ugyanaz az égbolt-fény (HemisphereLight) érné,
// és a szoba olyan világos lenne, mint a rét. A belső anyagok shaderében a szórt (környezeti) fény BELSO_AMB-szeresre
// csökken: így a szobát a valódi napfény (az ablakon át, árnyékkal), a lámpák és a tompa visszavert fény adja.
import * as THREE from 'three';
import { pbr } from '../../grafika/anyagok.js';

/** A belső terek szórt fényének szorzója (a Belter napszak szerint állítja). */
export const BELSO_AMB = { value: 0.42 };

const TOMPIT = `
irradiance *= uBelsoAmb;
#if defined( RE_IndirectSpecular )
radiance *= uBelsoAmb; iblIrradiance *= uBelsoAmb;
#endif
#include <lights_fragment_end>`;

/** Az anyag szórt fénye a BELSO_AMB szerint (a meglévő onBeforeCompile megmarad). */
export function belso(m) {
  if (m.userData.belso) return m;
  const elozo = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    elozo?.call(m, sh, r);
    sh.uniforms.uBelsoAmb = BELSO_AMB;
    sh.fragmentShader = 'uniform float uBelsoAmb;\n' + sh.fragmentShader.replace('#include <lights_fragment_end>', TOMPIT);
  };
  const kulcs = m.customProgramCacheKey.bind(m);
  m.customProgramCacheKey = () => kulcs() + '|belso1';
  m.userData.belso = true;
  return m;
}

const C = new Map();
const A = (k, f) => { if (!C.has(k)) C.set(k, belso(f())); return C.get(k); };
const sima = (szin, o = {}) => new THREE.MeshStandardMaterial({ color: szin, roughness: o.r ?? 0.85, metalness: o.m ?? 0, ...(o.x || {}) });

/** Vászonra rajzolt textúra (felirat, csempe, abrosz). */
export function vaszonTex(w, h, rajz, ism = null) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'); rajz(g, w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (ism) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(ism[0], ism[1]); }
  return t;
}

/** Az anyagkészlet (lusta, közös minden belső térre). */
export const M = {
  get padlo() { return A('padlo', () => pbr('Planks012', { meret: 1.3, szin: 0x9a7656, normal: 1.2 })); },
  get padloSotet() { return A('padloS', () => pbr('Planks012', { meret: 1.3, szin: 0x6e4c32, normal: 1.2 })); },
  get vakolat() { return A('vak', () => pbr('PaintedPlaster015', { meret: 2.2, szin: 0xf2ebdc })); },
  get vakolatSarga() { return A('vakS', () => pbr('PaintedPlaster015', { meret: 2.2, szin: 0xeedcb0 })); },
  get vakolatZold() { return A('vakZ', () => pbr('PaintedPlaster015', { meret: 2.2, szin: 0xd6dcc4 })); },
  get olajZold() { return A('olajZ', () => pbr('PaintedPlaster010', { meret: 1.4, szin: 0x587a68, erdes: 0.55 })); },
  get olajKek() { return A('olajK', () => pbr('PaintedPlaster010', { meret: 1.4, szin: 0x5a7896, erdes: 0.55 })); },
  get olajBarna() { return A('olajB', () => pbr('PaintedPlaster010', { meret: 1.4, szin: 0x8a6440, erdes: 0.55 })); },
  get fa() { return A('fa', () => pbr('Planks012', { meret: 1.6, szin: 0x9a6a44 })); },
  get faSotet() { return A('faS', () => pbr('Planks012', { meret: 1.6, szin: 0x5e3e26 })); },
  get faVilagos() { return A('faV', () => pbr('Planks012', { meret: 1.6, szin: 0xc8a47a })); },
  get lambéria() { return A('lamb', () => pbr('Planks012', { meret: 1.1, forg: Math.PI / 2, szin: 0x8a5a36 })); },
  get festettZold() { return A('fZ', () => pbr('PaintedWood009C', { meret: 1.0, szin: 0x5e8a6c })); },
  get festettKek() { return A('fK', () => pbr('PaintedWood009C', { meret: 1.0, szin: 0x7a9ab4 })); },
  get festettFeher() { return A('fF', () => pbr('PaintedWood009C', { meret: 1.0, szin: 0xf0e8d8 })); },
  get festettKrem() { return A('fC', () => pbr('PaintedWood009C', { meret: 1.0, szin: 0xe6d4aa })); },
  get festettBarna() { return A('fB', () => pbr('PaintedWood009C', { meret: 1.0, szin: 0xa87a52 })); },
  get tegla() { return A('tegla', () => pbr('Bricks085', { meret: 1.0, szin: 0xe8d8cc })); },
  get rez() { return A('rez', () => pbr('Metal035', { meret: 0.5, femes: 1, szin: 0xffb88a })); },
  get femSzurke() { return A('femSz', () => pbr('Metal035', { meret: 0.6, femes: 1, szin: 0x9aa0a6 })); },
  get rozsda() { return A('rozsda', () => pbr('Rust009', { meret: 0.8, femes: 1 })); },
  get vas() { return A('vas', () => sima(0x2a2a2c, { r: 0.5, m: 0.75 })); },
  get krom() { return A('krom', () => sima(0xc8ccd0, { r: 0.18, m: 1 })); },
  get fekete() { return A('fekete', () => sima(0x1a1918, { r: 0.6 })); },
  get muanyagFeher() { return A('mFeh', () => sima(0xe8e6e0, { r: 0.45 })); },
  get muanyagPiros() { return A('mPir', () => sima(0xb02a22, { r: 0.4 })); },
  get textilPiros() { return A('tPir', () => sima(0x9a2a24, { r: 1 })); },
  get textilZold() { return A('tZol', () => sima(0x3e5a3a, { r: 1 })); },
  get textilFeher() { return A('tFeh', () => sima(0xeee8dc, { r: 1 })); },
  get textilBarna() { return A('tBar', () => sima(0x6a4a34, { r: 1 })); },
  get papir() { return A('papir', () => sima(0xf2eee2, { r: 0.95 })); },
  get papirSarga() { return A('papirS', () => sima(0xe8d89a, { r: 0.95 })); },
  get kerámia() { return A('ker', () => sima(0xf4f0e6, { r: 0.25 })); },
  get zomanc() { return A('zom', () => sima(0xe8eef0, { r: 0.3, m: 0.1 })); },
  get cserepZold() { return A('csZ', () => sima(0x3f6a52, { r: 0.35 })); },
  get noveny() { return A('nov', () => sima(0x3a5e2a, { r: 0.8, x: { side: THREE.DoubleSide } })); },
  get kenyér() { return A('keny', () => sima(0xb07a3a, { r: 0.9 })); },
  get paprika() { return A('papr', () => sima(0xa8201a, { r: 0.55 })); },
  get fokhagyma() { return A('fokh', () => sima(0xe8e0cc, { r: 0.8 })); },
  get bor() { return A('bor', () => sima(0xc23a24, { r: 0.6 })); },
  get uvegZold() { return A('uZ', () => sima(0x2f5a2a, { r: 0.08, m: 0.1, x: { transparent: true, opacity: 0.72 } })); },
  get uvegBarna() { return A('uB', () => sima(0x5a3214, { r: 0.08, m: 0.1, x: { transparent: true, opacity: 0.78 } })); },
  get uvegTiszta() { return A('uT', () => sima(0xdfe8e4, { r: 0.04, m: 0.1, x: { transparent: true, opacity: 0.32, depthWrite: false } })); },
  get palinka() { return A('pal', () => sima(0xf0d070, { r: 0.05, m: 0, x: { transparent: true, opacity: 0.55, depthWrite: false } })); },
  get sor() { return A('sor', () => sima(0xd08a1c, { r: 0.1, x: { transparent: true, opacity: 0.85 } })); },
  get hab() { return A('hab', () => sima(0xf6f0e0, { r: 0.9 })); },
  get csempe() {
    return A('csempe', () => {
      const m = sima(0xffffff, { r: 0.3 });
      m.map = vaszonTex(256, 256, (g, w, h) => {
        g.fillStyle = '#b8b0a0'; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
          const v = 236 + Math.floor(Math.random() * 12);
          g.fillStyle = (i + j) % 7 === 3 ? '#9ab4c4' : `rgb(${v},${v - 2},${v - 8})`; g.fillRect(i * 64 + 3, j * 64 + 3, 58, 58);
        }
      });
      return m;
    });
  },
  get abrosz() {
    return A('abrosz', () => {
      const m = sima(0xffffff, { r: 0.55 });   // viaszosvászon: piros-fehér kockás
      m.map = vaszonTex(128, 128, (g, w, h) => {
        g.fillStyle = '#f2ece0'; g.fillRect(0, 0, w, h);
        g.fillStyle = 'rgba(178,34,30,0.55)'; for (let i = 0; i < 8; i += 2) { g.fillRect(i * 16, 0, 16, h); g.fillRect(0, i * 16, w, 16); }
      });
      return m;
    });
  },
  get linoleum() {
    return A('lino', () => {
      const m = sima(0xffffff, { r: 0.4 });
      m.map = vaszonTex(256, 256, (g, w, h) => {
        for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? '#c9c2b0' : '#8a8274'; g.fillRect(i * 32, j * 32, 32, 32); }
        for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(40,30,20,${Math.random() * 0.06})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
      });
      return m;
    });
  },
  // fénylő (nem tompított, nem tónusleképzett: a bloom megfogja)
  get izzo() { return C.get('izzo') || (C.set('izzo', new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false })), C.get('izzo')); },
  get neon() { return C.get('neon') || (C.set('neon', new THREE.MeshBasicMaterial({ color: 0xeaf4ff, toneMapped: false })), C.get('neon')); },
  get parazs() { return C.get('parazs') || (C.set('parazs', new THREE.MeshBasicMaterial({ color: 0xff7a2a, toneMapped: false })), C.get('parazs')); },
};

/** Felirat-anyag (tábla, plakát, kijelző). o: {hatter, szin, betu, keret, sorok, fenylo} */
export function felirat(szoveg, pxW, pxH, o = {}) {
  const tex = vaszonTex(pxW, pxH, (g, w, h) => {
    g.fillStyle = o.hatter || '#f2ead6'; g.fillRect(0, 0, w, h);
    if (o.keret) { g.strokeStyle = o.keret; g.lineWidth = Math.max(4, h * 0.04); g.strokeRect(g.lineWidth, g.lineWidth, w - 2 * g.lineWidth, h - 2 * g.lineWidth); }
    const sorok = Array.isArray(szoveg) ? szoveg : [szoveg];
    const meret = o.betu || Math.min(h / (sorok.length + 0.6), 64);
    g.fillStyle = o.szin || '#2a2420'; g.textAlign = 'center'; g.textBaseline = 'middle';
    sorok.forEach((s, i) => {
      const [t, k] = Array.isArray(s) ? s : [s, 1];
      g.font = `${o.vastag === false ? '' : 'bold '}${Math.round(meret * k)}px ${o.font || 'Georgia, serif'}`;
      g.fillText(t, w / 2, h / 2 + (i - (sorok.length - 1) / 2) * meret * 1.15, w * 0.92);
    });
    o.rajz?.(g, w, h);
  });
  const m = o.fenylo ? new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }) : belso(sima(0xffffff, { r: 0.8 }));
  if (!o.fenylo) m.map = tex;
  return m;
}
