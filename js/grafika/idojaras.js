// Kisüsti — időjárás: derült → borult → eső → elálló eső, hajnali és esti köd, folyamatos átmenetekkel.
//
//   import { Idojaras, IDOJARAS } from './grafika/idojaras.js';
//   const idj = new Idojaras(scene, { vilag: V, hang, minoseg });
//   idj.update(dt, { perc: E.now(), seed: E.seed, cam: camera });   // képkockánként, a V.update ELŐTT
//   idj.kenyszer('eso');            // kézi állapot (próba, host); null = a menetrend szerint
//   idj.kotCoop(coop);              // közös játék: a host adja az időjárást, a vendég követi
//   addEventListener('idojaras:valtozott', e => e.detail);   // {allapot, intenzitas, eso, kod, fedes, elozo}
//
// Az időjárás a játékidő (perc) és a világ seedje determinisztikus függvénye (egész szám-hash, nem Math.sin, hogy
// minden böngészőben bitre ugyanaz legyen). Közös játékban a vendég órája a host tükre, így a menetrend magától egyezik;
// a kézi felülírást (kényszer) a host küldi ki 'ce' coop-eseményként (coop/protokoll.js IDOJARAS_ESEMENY).
// Egy játékóra 10 valós mp (TIME_SCALE): egy zápor 2,5–6 játékóra, azaz fél–egy perc, előtte ~20 mp beborulás.
//
// Kimenet: az IDOJARAS tárgy (az eg.js olvassa: ég, fény, köd), a megosztott shader-uniformok (KOD_U: talajköd,
// NEDV_U: nedvesség és tócsa, FELHO_U: vonuló felhőárnyék), az eső-részecskék (idojaras-eso.js) és a hang
// (idojaras-hang.js).
import * as THREE from 'three';
import { KOD_U } from './hangulat.js';
import { LT } from './latotav.js';
import { NEDV_U } from './anyagok.js';
import { EsoReszecske } from './idojaras-eso.js';
import { IdojarasHang } from './idojaras-hang.js';
import { HANGOLAS, IDOJARAS_ESEMENY } from '../coop/protokoll.js';

/** Az aktuális (simított) időjárás. fedes: felhőzet 0–1; eso: 0–1; kod: talajköd 0–1; nedv/tocsa: a felületek. */
export const IDOJARAS = { allapot: 'derult', intenzitas: 1, fedes: 0, eso: 0, kod: 0, nedv: 0, tocsa: 0, szel: [1.6, 0.7], kenyszer: null, latotav: 1 };

/** Az állapotok kézi beállításhoz (kényszer). */
export const ALLAPOTOK = {
  derult: { fedes: 0.05, eso: 0, kod: 0 },
  borult: { fedes: 0.9, eso: 0, kod: 0 },
  eso: { fedes: 1, eso: 0.85, kod: 0 },
  elallo: { fedes: 0.8, eso: 0.22, kod: 0.05 },
  hajnali_kod: { fedes: 0.3, eso: 0, kod: 0.95 },
  esti_kod: { fedes: 0.35, eso: 0, kod: 0.85 },
};

// ---------------------------------------------------------------- vonuló felhőárnyék (shader-folt)
// A nap (irányfény) fényét egy lassan sodródó, világ-xz zajmező szorozza: a felhők árnyéka végigúszik a tájon.
// FELHO_U.hkFelho: x, z = a mező eltolása (m, a széllel nő), z = fedés (0–1), w = az árnyék ereje (0–1).
export const FELHO_U = { hkFelho: { value: { x: 0, y: 0, z: 0.3, w: 0 } } };
{
  const C = THREE.ShaderChunk;
  if (!C.__kisustiFelho) {
    C.__kisustiFelho = true;
    C.lights_pars_begin = `uniform vec4 hkFelho;
float hkFh( vec2 p ) { return fract( sin( dot( p, vec2( 269.5, 183.3 ) ) ) * 43758.5453 ); }
float hkFn( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( hkFh( i ), hkFh( i + vec2( 1, 0 ) ), f.x ), mix( hkFh( i + vec2( 0, 1 ) ), hkFh( i + vec2( 1, 1 ) ), f.x ), f.y ); }
float hkFelhoArny( vec3 vp ) {
  if ( hkFelho.w <= 0.001 ) return 1.0;
  vec2 w = ( transpose( mat3( viewMatrix ) ) * ( vp - viewMatrix[3].xyz ) ).xz + hkFelho.xy;
  float n = hkFn( w * 0.011 ) * 0.68 + hkFn( w * 0.029 + 5.2 ) * 0.32;
  float t = 1.0 - hkFelho.z;
  return 1.0 - hkFelho.w * smoothstep( t - 0.08, t + 0.08, n );
}
` + C.lights_pars_begin;
    C.lights_fragment_begin = C.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );',
      'getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color *= hkFelhoArny( geometryPosition );');
    for (const k in THREE.ShaderLib) if (THREE.ShaderLib[k].uniforms) THREE.ShaderLib[k].uniforms.hkFelho = FELHO_U.hkFelho;
  }
}

// ---------------------------------------------------------------- menetrend (determinisztikus)
/** 32 bites egész hash → [0, 1). Ugyanaz minden JS-motorban. */
function u(seed, nap, k) {
  let h = (Math.imul(seed | 0, 0x9e3779b1) ^ Math.imul(nap | 0, 0x85ebca6b) ^ Math.imul(k | 0, 0xc2b2ae35)) >>> 0;
  h ^= h >>> 16; h = Math.imul(h, 0x7feb352d); h ^= h >>> 15; h = Math.imul(h, 0x846ca68b); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const napCache = new Map();
const ELSO_REGGEL_KOD = 0.5;   // az első reggel talajköde (0–1): ennél sűrűbben eltűnik a nap és a pajta háttere
/** Egy nap eseményei (abszolút órában). */
function napTerv(seed, D) {
  const kulcs = seed + ':' + D; let t = napCache.get(kulcs);
  if (t) return t;
  t = { D };
  if (u(seed, D, 1) < 0.45) {
    const S = D * 24 + 7 + u(seed, D, 2) * 12, L = 2.5 + u(seed, D, 3) * 3.5;
    t.eso = { S, L, P: 0.45 + 0.55 * u(seed, D, 4) };
  }
  t.alap = u(seed, D, 5) < 0.35 ? 0.35 + 0.4 * u(seed, D, 6) : 0.12 * u(seed, D, 6);
  t.fazis = u(seed, D, 10) * 6.283;
  const tegnapEsett = u(seed, D - 1, 1) < 0.45;
  if (u(seed, D, 7) < (tegnapEsett ? 0.8 : 0.45)) t.hajnal = 0.55 + 0.45 * u(seed, D, 8);
  if (u(seed, D, 9) < 0.3) t.este = 0.5 + 0.4 * u(seed, D, 11);
  // az első nap (D = 0, a játék 06:50-kor indul) nem a kocka dönti el: talajköd ül az udvaron és fél tízig felszáll, a felhőzet
  // vékony, eső nincs. Az első tíz perc ezen a reggelen fut (a tutorial ×0,2 idővel), a hangulatot ez adja.
  if (D === 0) { delete t.eso; t.alap = 0.08; t.hajnal = ELSO_REGGEL_KOD; }
  if (napCache.size > 64) napCache.clear();
  napCache.set(kulcs, t);
  return t;
}
/** A menetrend szerinti időjárás a T abszolút órában: {fedes, eso, kod}. */
export function elorejelzes(seed, T) {
  const D = Math.floor(T / 24);
  let fedes = 0, eso = 0, kod = 0;
  for (const d of [D - 1, D]) {
    const t = napTerv(seed, d), h0 = d * 24;
    if (t.eso) {
      const { S, L, P } = t.eso;
      const e = P * ss(S, S + 0.6, T) * (1 - ss(S + L - 1.6, S + L, T));
      eso = Math.max(eso, e);
      fedes = Math.max(fedes, 0.97 * ss(S - 2.5, S - 0.4, T) * (1 - ss(S + L - 0.3, S + L + 2.5, T)));
    }
    if (d === D) fedes = Math.max(fedes, t.alap * (0.75 + 0.25 * Math.sin(T * 0.7 + t.fazis)));
    if (t.hajnal) kod = Math.max(kod, t.hajnal * ss(h0 + 3.5, h0 + 5.5, T) * (1 - ss(h0 + 8.5, h0 + 10.5, T)));
    if (t.este) kod = Math.max(kod, t.este * ss(h0 + 19.5, h0 + 21.5, T) * (1 - ss(h0 + 23.8, h0 + 26.0, T)));
  }
  return { fedes: Math.max(fedes, kod * 0.5), eso, kod: kod * (1 - Math.min(1, eso * 3)) };
}

function cimke(w, T, trend) {
  const ora = ((T % 24) + 24) % 24;
  if (w.kod > 0.35 && w.eso < 0.1) return { allapot: ora < 14 ? 'hajnali_kod' : 'esti_kod', intenzitas: w.kod };
  if (w.eso > 0.06) return { allapot: trend < -0.002 ? 'elallo' : 'eso', intenzitas: w.eso };   // trend: a cél és a mostani különbsége is
  if (w.fedes > 0.5) return { allapot: 'borult', intenzitas: w.fedes };
  return { allapot: 'derult', intenzitas: 1 - w.fedes };
}

/** A felületek nedvessége: esőben gyorsan ázik, utána lassan szárad (napon gyorsabban). dt valós mp. */
function nedvLep(n, w, dt) {
  if (w.eso > 0.04) n.nedv = Math.min(1, n.nedv + dt * (0.08 + 0.25 * w.eso));
  else n.nedv = Math.max(0, n.nedv - dt * (0.006 + 0.012 * (1 - w.fedes)));
  if (w.eso > 0.2) n.tocsa = Math.min(1, n.tocsa + dt * 0.035 * w.eso * n.nedv);
  else n.tocsa = Math.max(0, n.tocsa - dt * (0.003 + 0.004 * (1 - w.fedes)));
}

const URL_K = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('idojaras') : null;

export class Idojaras {
  /** o: {vilag (V: talaj, eg), hang (Hang), minoseg ('alacsony'|'kozepes'|'magas')} */
  constructor(scene, o = {}) {
    this.scene = scene; this.V = o.vilag; this.hangMotor = o.hang; this._cull = o.culling || null;   // () => Culling | null (grafika/culling.js)
    this.eso = new EsoReszecske(scene, { n: o.minoseg === 'alacsony' ? 2600 : o.minoseg === 'magas' ? 9000 : 6000 });
    this.hang = o.hang ? new IdojarasHang(o.hang, o.vilag) : null;
    this.cel = { fedes: 0, eso: 0, kod: 0 };
    this.cur = { fedes: 0, eso: 0, kod: 0 };
    this.n = { nedv: 0, tocsa: 0 };
    this._kenyszer = ALLAPOTOK[URL_K] ? URL_K : null;
    this._elso = true; this.t = 0; this._kuldT = 0; this.coop = null;
    this._utolso = null; this._fold = 0; this._felhoOff = [0, 0];
    this.stat = { esemenyek: 0 };
  }

  /** Kézi állapot (próba vagy a host döntése); null: vissza a menetrendhez. Közös játékban csak a host állíthatja. */
  kenyszer(k, azonnal = false) {
    if (k != null && !ALLAPOTOK[k]) throw new Error('Ismeretlen időjárás: ' + k);
    if (this.coop && this.coop.szerep !== 'host') return false;
    this._kenyszer = k ?? null;
    if (azonnal) { this._elso = true; this.n.nedv = 0; this.n.tocsa = 0; }   // próbához: átmenet nélkül, a nedvesség is kész
    this._coopKuld();
    return true;
  }

  /** Közös játék: a host időnként és változáskor kiküldi a felülírást; a vendég a hostét követi. */
  kotCoop(coop) {
    this._leiratkoz?.(); this.coop = coop || null; this._leiratkoz = null;
    if (!coop) return;
    if (coop.szerep !== 'host') {
      this._kenyszer = null;
      const f = e => { if (e && e.type === IDOJARAS_ESEMENY) { this._kenyszer = ALLAPOTOK[e.k] ? e.k : null; this._hostPerc = e.perc; } };
      this._leiratkoz = coop.on(f);
    } else this._coopKuld();
  }
  _coopKuld() {
    const c = this.coop; if (!c || c.szerep !== 'host' || !c._mindenkinek) return;
    try { c._mindenkinek({ t: 'ce', e: { type: IDOJARAS_ESEMENY, k: this._kenyszer, perc: this._perc ?? null } }); } catch (e) { /* a szoba bezárult */ }
    this._kuldT = 0;
  }

  /** dt: valós mp; perc: abszolút játékperc; seed: a világ seedje; cam: a kamera. */
  update(dt, { perc, seed = 1, cam } = {}) {
    this.t += dt; this._perc = perc;
    const T = (perc ?? 0) / 60;
    // célállapot: kényszer vagy menetrend
    let trend = 0;
    if (this._kenyszer) Object.assign(this.cel, ALLAPOTOK[this._kenyszer]);
    else {
      const w = elorejelzes(seed, T), w2 = elorejelzes(seed, T + 0.25);
      Object.assign(this.cel, w); trend = Math.min(w2.eso - w.eso, w.eso - this.cur.eso + 0.015);
      if (this._utolso?.allapot === 'elallo' && trend < 0.002) trend = Math.min(trend, -0.003);   // ha már eláll, nem ugrik vissza
    }
    // első képkocka (vagy betöltés): azonnal a célra, a nedvesség az elmúlt 8 játékórából visszaszámolva
    if (this._elso) {
      this._elso = false; Object.assign(this.cur, this.cel);
      if (!this._kenyszer) for (let h = T - 8; h < T; h += 0.25) nedvLep(this.n, elorejelzes(seed, h), 2.5);
      else if (this.cel.eso > 0.1) { this.n.nedv = 1; this.n.tocsa = 0.85; }
    }
    const tau = this._kenyszer ? 6 : 2.5, a = 1 - Math.exp(-dt / tau);
    for (const k of ['fedes', 'eso', 'kod']) this.cur[k] += (this.cel[k] - this.cur[k]) * a;
    nedvLep(this.n, this.cur, dt);
    const W = IDOJARAS, c = this.cur;
    W.fedes = c.fedes; W.eso = c.eso; W.kod = c.kod; W.nedv = this.n.nedv; W.tocsa = this.n.tocsa; W.kenyszer = this._kenyszer;
    W.latotav = (1 - 0.45 * c.eso) * (1 - 0.65 * c.kod);   // a culling ennyivel rövidítheti a látótávot (1 = teljes)
    const kk = this._kenyszer, L = kk === 'elallo' || kk === 'hajnali_kod' || kk === 'esti_kod' ? { allapot: kk, intenzitas: kk === 'elallo' ? c.eso : c.kod } : cimke(c, T, trend);
    W.allapot = L.allapot; W.intenzitas = L.intenzitas;
    // esemény: állapotváltáskor vagy ha az intenzitás 0,1-et lépett
    const u0 = this._utolso;
    if (!u0 || u0.allapot !== L.allapot || Math.abs(u0.intenzitas - L.intenzitas) > 0.1) {
      const detail = { allapot: L.allapot, intenzitas: Math.round(L.intenzitas * 100) / 100, eso: c.eso, kod: c.kod, fedes: c.fedes, elozo: u0?.allapot ?? null };
      this._utolso = { allapot: L.allapot, intenzitas: L.intenzitas };
      this.stat.esemenyek++;
      if (typeof dispatchEvent === 'function') dispatchEvent(new CustomEvent('idojaras:valtozott', { detail }));
    }
    // shader-uniformok
    const camP = cam?.position;
    if (camP && this.V?.talaj) {
      const g = this.V.talaj(camP.x, camP.z);
      this._fold = this._fold ? this._fold + (g - this._fold) * Math.min(1, dt * 2) : g;
    }
    const K = KOD_U.hkKod.value, sum = c.kod + c.eso + 1e-4;
    // 2026-11-24 (grafika/latotav.js): a talajköd ritkább és sosem takar teljesen (régen 0,075/m × kod, 97 % fedés:
    // az első reggel ~18 m-en felezte a látást — „creepy köd”); ?latotav=regi: a régi értékek
    K.x = (0.075 * c.kod + 0.005 * c.eso) * LT.talajkod; K.y = this._fold - 1; K.z = (0.03 * c.eso + 0.09 * c.kod) / sum; K.w = K.x > 1e-4 ? LT.talajkodMax : 0;
    const N = NEDV_U.hkNedv.value; N.x = this.n.nedv; N.y = this.n.tocsa; N.z = c.eso; N.w = this.t;
    NEDV_U.hkNedv2.value.x = this._fold;
    const eg = this.V?.eg;
    if (eg) { const h = eg.u.hor.value, e = NEDV_U.hkEg.value; e.r = h.r; e.g = h.g; e.b = h.b; }
    // felhőárnyék: a szél viszi; derült időben is van néhány vonuló felhő, borultban az egész ég takar (ott a nap
    // fénye is gyenge, ezért az árnyék ereje a teljes fedés felé elhalványul)
    const sz = W.szel, sebK = 1 + 2 * c.eso;
    this._felhoOff[0] += sz[0] * dt * 2.2 * sebK; this._felhoOff[1] += sz[1] * dt * 2.2 * sebK;
    const F = FELHO_U.hkFelho.value; F.x = this._felhoOff[0]; F.y = this._felhoOff[1];
    F.z = 0.34 + 0.6 * c.fedes; F.w = 0.62 * (1 - ss(0.75, 1, c.fedes));
    this._latotav(W.latotav);
    // részecskék és hang
    if (cam) this.eso.update(dt, cam, c.eso, sz, eg);
    this.hang?.update(dt, { eso: c.eso, kod: c.kod, nedv: this.n.nedv, cam });
    if (this.coop?.szerep === 'host' && (this._kuldT += dt) * 1000 > HANGOLAS.idojarasMs) this._coopKuld();
  }

  /**
   * A köd és az eső rövidíti a látótávot a cullingban: a távoli fák (vilag/erdo5.js, ctx.fak.tav) és a culling.js
   * csempés példányai (csempesek[].tav) távolsága × latotav, de sosem a teljes ködfal elé (a chunks.js ködje
   * fogFar × 1,12-nél zár; × 1,15 / 0,8 tartalékkal, mert az éjjeli LOD-szorzó 0,8). Derült időben (latotav 1) változatlan.
   * A culling.js-t védekezően kezeli: ha még nincs (vagy más az alakja), csak a fák távja rövidül.
   */
  _latotav(lt) {
    const fog = this.scene.fog, fal = fog ? fog.far * 1.15 / 0.8 : Infinity;
    const allit = (o, k) => {
      if (!o || typeof o[k] !== 'number') return;
      const alap = o['_alap_' + k] ??= o[k];
      o[k] = lt >= 0.999 ? alap : Math.min(alap, Math.max(alap * lt, fal));
    };
    allit(this.V?.ctx?.fak, 'tav');
    const cull = typeof this._cull === 'function' ? this._cull() : this._cull;
    if (cull && Array.isArray(cull.csempesek)) for (const cs of cull.csempesek) {
      if (Array.isArray(cs?.csempek)) for (const t of cs.csempek) allit(t, 'tav');
      else allit(cs, 'tav');
    }
    this._lt = { lt, fakTav: this.V?.ctx?.fak?.tav ?? null, cull: !!(cull && cull.csempesek) };
  }

  /** Állapot méréshez és próbához. */
  info() { return { ...IDOJARAS, szel: undefined, culling: this._lt, cel: { ...this.cel }, perc: this._perc, cseppek: this.eso.lathato(), esemenyek: this.stat.esemenyek }; }
  dispose() { this.eso.dispose(); this.hang?.dispose(); this.kotCoop(null); }
}
