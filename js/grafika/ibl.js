// Kisüsti — HDRI-alapú környezeti fény (M3a, 2026-12-13). Csak Magas preseten; Közepesen és Alacsonyon a régi félgömbfény.
//
// Mit csinál: a napszakonkénti Poly Haven-HDRI-ket (nappal: countrytrax_midday, alkony: evening_field, éj: clarens_night_02;
// textures/max/hdri/, RGBE-PNG, tools/asset_hdri.py) egy gömbre rajzolja, és PMREM-mel környezeti térképet készít belőle,
// amely minden PBR-anyag (MeshStandard/Physical) szórt és tükröző környezeti fénye lesz (scene.environment).
//  - A HDRI napja/holdja levágva (fénysűrűség-plafon): a közvetlen fényt a játék napja adja, kettős nap ne legyen.
//  - A HDRI a játék napjához forgatva (a kép legfényesebb pontjának azimutja a nap azimutjára), a fénye a játék saját
//    égfényére normálva (eg.hemi színe és ereje, ég/talaj szerint) — az időjárás, a napszak és a hangulat-preset így marad
//    az egyetlen forrás, a HDRI a részletet adja: az irányfüggő égfényt (a nap felőli oldal melegebb, a zenit kékebb), a
//    talaj meleg visszaverődését, és a fémeken, üvegen, nedves felületen a valódi tükörképet.
//  - Az energia megmarad: a PBR-anyagokon a félgömbfény (1 − IBL.w)-re csökken (shader-folt, csak STANDARD + USE_ENVMAP),
//    a környezeti térkép w súllyal lép a helyére. A Lambert-anyagok (néhány régi kellék) a teljes félgömbfényt kapják.
// Frissítés: játékidőben 0,2 óránként vagy 2 valódi másodpercenként (időjárás-váltás), 128-as PMREM (~1 ms GPU).
import * as THREE from 'three';
import { EG_U } from '../vilag/eg.js';

const BASE = new URL('../../textures/max/hdri/', import.meta.url).href;
// a HDRI-k félgömbönkénti normálója (a plafonnál levágott fénysűrűség koszinusz-súlyozott átlaga az ég / a talaj felé) és a
// nap/hold helye a képen (tools/asset_hdri.py → hdri.json; itt beégetve, egy kérés kevesebb)
const META = { nappal: { fel: 0.13653, le: 0.13578, u: 0.6006 }, alkony: { fel: 1.21833, le: 0.08129, u: 0.6045 }, ejjel: { fel: 0.27397, le: 0.19984, u: 0.6006 } };
const PLAFON = 3.0;

// megosztott uniform (vec4-ként, hogy a cloneUniforms hivatkozásként vigye át — lásd KOD_U a hangulat.js-ben): x = a félgömbfény szorzója
export const IBL_U = { hkIbl: { value: { x: 1, y: 0, z: 0, w: 0 } } };
{
  const C = THREE.ShaderChunk;
  if (!C.__kisustiIbl) {
    C.__kisustiIbl = true;
    const regi = 'irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );';
    if (C.lights_fragment_begin.includes(regi)) {
      C.lights_fragment_begin = C.lights_fragment_begin.replace(regi, `#if defined( STANDARD ) && defined( USE_ENVMAP )
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal ) * hkIbl.x;
		#else
			${regi}
		#endif`);
      C.lights_pars_begin = C.lights_pars_begin.replace('uniform vec3 ambientLightColor;', 'uniform vec3 ambientLightColor;\nuniform vec4 hkIbl;');
      for (const k of ['standard', 'physical']) if (THREE.ShaderLib[k]) THREE.ShaderLib[k].uniforms.hkIbl = IBL_U.hkIbl;
    } else console.warn('[ibl] a félgömbfény-folt nem illeszkedett (three-verzió?)');
  }
}

const VERT = 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const FRAG = `precision highp float;
varying vec3 vD;
uniform sampler2D tA, tB, tC; uniform vec3 wABC, rotABC, nFel, nLe, egF, foldF; uniform float plafon, sajatSzin;
const float PI = 3.141592653589793;
vec3 rgbe(sampler2D t, vec3 d, float rot){
  float u = fract(atan(d.z, d.x) / (2.0 * PI) + 0.5 + rot), v = acos(clamp(d.y, -1.0, 1.0)) / PI;
  vec4 c = texture2D(t, vec2(u, v));
  return c.a > 0.0 ? c.rgb * exp2(c.a * 255.0 - 128.0) : vec3(0.0);
}
vec3 vag(vec3 c){ float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); return l > plafon ? c * (plafon / l) : c; }
void main(){
  vec3 d = normalize(vD);
  vec3 h = vec3(0.0), n = mix(nLe, nFel, smoothstep(-0.06, 0.06, d.y));
  if (wABC.x > 0.001) h += vag(rgbe(tA, d, rotABC.x) / n.x) * wABC.x;
  if (wABC.y > 0.001) h += vag(rgbe(tB, d, rotABC.y) / n.y) * wABC.y;
  if (wABC.z > 0.001) h += vag(rgbe(tC, d, rotABC.z) / n.z) * wABC.z;
  // a HDRI fénye a játék égfényére normálva; a saját színéből sajatSzin arány marad (iránytól függő meleg/hideg)
  float l = dot(h, vec3(0.2126, 0.7152, 0.0722));
  vec3 c = mix(vec3(l), h, sajatSzin);
  float fel = smoothstep(-0.25, 0.2, d.y);
  c *= mix(foldF, egF, fel);
  gl_FragColor = vec4(c, 1.0);
}`;

export class IBL {
  constructor(G) {
    this.G = G; this.r = G.r; this.aktiv = false; this.w = 0.7;   // a környezeti térkép súlya a félgömbfény helyén
    this.pmrem = new THREE.PMREMGenerator(this.r);
    const L = new THREE.TextureLoader();
    const tex = n => { const t = L.load(BASE + n + '.png', () => { this._kesz++; this._ora = -99; }); t.flipY = false; t.generateMipmaps = false;
      t.minFilter = t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.NoColorSpace; return t; };
    this._kesz = 0;
    this.u = {
      tA: { value: tex('nappal') }, tB: { value: tex('alkony') }, tC: { value: tex('ejjel') },
      wABC: { value: new THREE.Vector3(1, 0, 0) }, rotABC: { value: new THREE.Vector3() },
      nFel: { value: new THREE.Vector3(META.nappal.fel, META.alkony.fel, META.ejjel.fel) }, nLe: { value: new THREE.Vector3(META.nappal.le, META.alkony.le, META.ejjel.le) },
      egF: { value: new THREE.Color() }, foldF: { value: new THREE.Color() }, plafon: { value: PLAFON }, sajatSzin: { value: 0.35 },
    };
    this.mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG });
    this.envScene = new THREE.Scene();
    this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), this.mat));
    this.rt = null; this._ora = -99; this._t = 0; this.db = 0;
  }
  /** be: Magas preset. Kikapcsolva a félgömbfény teljes, a környezet a régi (a Grafika égbolt-PMREM-je a fémeken). */
  kapcsol(be) {
    this.aktiv = be;
    const S = this.G.scene;
    if (!be) { IBL_U.hkIbl.value.x = 1; if (S.environment === this.rt?.texture) S.environment = null; this._ora = -99; return; }
    this._ora = -99;
  }
  /** Képkockánként (Grafika.update): napszak-súlyok, forgatás, normálás; ritkán új PMREM. */
  update(dt, ora) {
    if (!this.aktiv || this._kesz < 3) return false;
    this._t += dt;
    const eg = this.G.V?.eg; if (!eg) return false;
    if (Math.abs(ora - this._ora) < 0.2 && this._t < 2) return false;
    this._ora = ora; this._t = 0;
    const sd = EG_U.sunDir.value, y = sd.y, sm = THREE.MathUtils.smoothstep;
    const nap = sm(y, 0.12, 0.42), ej = 1 - sm(y, -0.14, 0.0), alk = Math.max(0, 1 - nap - ej);
    this.u.wABC.value.set(nap, alk, ej);
    // a HDRI legfényesebb pontja (nap/hold) a játék napjának azimutjára (éjjel a nap a horizont alatt: a hold a túloldalon)
    const az = Math.atan2(sd.z, sd.x) / (2 * Math.PI);
    const forg = k => (META[k].u - 0.5) - az;
    this.u.rotABC.value.set(forg('nappal'), forg('alkony'), forg('ejjel') + 0.5);
    // a játék égfénye (félgömbfény) a sugársűrűség mértékegységében (π-vel osztva: a three IBL-je π·L-t ad besugárzásnak)
    const H = eg.hemi, k = H.intensity / Math.PI;
    this.u.egF.value.copy(H.color).multiplyScalar(k);
    this.u.foldF.value.copy(H.groundColor).multiplyScalar(k);
    // 2026-12-14 (bírálat: naplementében a PBR-tárgyak fekete-bordók): aranyórán a játék égfénye mély bíbor és gyenge — a
    // HDRI-kitöltés ilyenkor a semleges felé fakul, és legalább a nappali égfény 35%-át adja, hogy az albedó látsszon
    if (alk > 0.01) {
      const minL = 0.35 * (this._napL ?? 0.25) * alk;
      for (const c of [this.u.egF.value, this.u.foldF.value]) {
        const l = c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722, sz = 0.5 * alk;
        c.setRGB(c.r + (l - c.r) * sz, c.g + (l - c.g) * sz, c.b + (l - c.b) * sz);
        if (l < minL) c.multiplyScalar(minL / Math.max(l, 1e-4));
      }
    } else if (nap > 0.9) this._napL = this.u.egF.value.r * 0.2126 + this.u.egF.value.g * 0.7152 + this.u.egF.value.b * 0.0722;
    const uj = this.pmrem.fromScene(this.envScene, 0, 0.1, 100, { size: 128 });
    // a kész PMREM egy ÁLLANDÓ célba másolódik: a scene.environment mindig ugyanaz a textúra-objektum, így a több száz
    // anyag nem kér programváltást kétmásodpercenként (új textúra-objektumnál a three minden anyagot újraellenőriz)
    if (!this.rt || this.rt.width !== uj.width || this.rt.height !== uj.height) {
      this.rt?.dispose();
      this.rt = new THREE.WebGLRenderTarget(uj.width, uj.height, { type: uj.texture.type, format: uj.texture.format, depthBuffer: false,
        minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, colorSpace: uj.texture.colorSpace });
      this.rt.texture.mapping = THREE.CubeUVReflectionMapping; this.rt.texture.name = 'kisusti-ibl';
      this.masol ||= new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: 'uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor = texture2D(t, vUv); }' }));
      this.masol.frustumCulled = false; this.mScene ||= new THREE.Scene(); this.mScene.add(this.masol); this.mCam ||= new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    }
    this.masol.material.uniforms.t.value = uj.texture;
    const r = this.r, elozo = r.getRenderTarget(); r.setRenderTarget(this.rt); r.render(this.mScene, this.mCam); r.setRenderTarget(elozo);
    uj.dispose(); this.db++;
    const S = this.G.scene;
    S.environment = this.rt.texture; S.environmentIntensity = this.w;
    IBL_U.hkIbl.value.x = 1 - this.w;
    return true;
  }
  dispose() { this.rt?.dispose(); this.masol?.material.dispose(); this.pmrem.dispose(); this.mat.dispose(); for (const k of ['tA', 'tB', 'tC']) this.u[k].value.dispose(); }
}
