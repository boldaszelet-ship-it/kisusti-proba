// Kisüsti — szél a növényzeten. A példányosított fák, bokrok, fűcsomók anyagának másolata kap egy csúcs-
// shader-részt: a példány talppontjától mért magasság négyzetével arányos hajlás + széllökés-hullám, ami
// végigfut a tájon (a szomszéd fák nem egyszerre hajolnak), és apró levélrezgés. Rajzhívást nem ad hozzá.
//
// Élő világ (2026-11-18): közös szélmező széllökésekkel. A lökés egy, a szélirányra merőleges sáv, ami a kamera
// szél felőli oldaláról indul, és 7–11 m/s-mal végigsöpör a tájon: a fű, a lomb, a kukorica, a ruhák és a por
// egyszerre és ugyanott kapja el. Az alap-erősség lassan hullámzik; az időjárás szorzót adhat (szelSzorzo).
// A szelErosseg(x, z) a GLSL CPU-oldali tükre (ruhaszárító, részecskék).
import * as THREE from 'three';

/** Közös idő- és erősség-uniform (a Grafika.update lépteti a szelLep-pel). lokes: (front s, félszélesség, erő, –). */
export const SZEL = {
  ido: { value: 0 }, ero: { value: 1 }, irany: { value: new THREE.Vector2(0.86, 0.5) },
  lokes: { value: new THREE.Vector4(-1e4, 25, 0, 0) },
};

/** GLSL: a szél elmozdulása világtérben (p: a példány/pont helye xz; h: magasság a talp fölött, m). */
export const SZEL_GLSL = `
uniform float uSzelIdo, uSzelEro; uniform vec2 uSzelIrany; uniform vec4 uSzelLokes;
float szelLokes(vec2 p){
  float s = dot(p, uSzelIrany) + 6.0 * sin(dot(p, vec2(-uSzelIrany.y, uSzelIrany.x)) * 0.03);
  float q = (s - uSzelLokes.x) / max(uSzelLokes.y, 1.0);
  return uSzelLokes.z * exp(-q * q) * (0.75 + 0.25 * sin(dot(p, vec2(0.13, 0.11))));
}
float szelHullam(vec2 p, float t){
  float s = dot(p, uSzelIrany);
  // lassú, a tájon átfutó lökés + két gyorsabb rezgés + a végigsöprő széllökés-sáv
  float g = 0.55 + 0.45 * sin(s * 0.045 - t * 0.9) * sin(s * 0.011 + t * 0.31);
  return g * (0.7 + 0.3 * sin(t * 1.9 + s * 0.35)) + 0.12 * sin(t * 4.3 + p.x * 1.7 + p.y * 1.3) + szelLokes(p);
}
vec3 szelEltol(vec2 p, float h, float k, float t){
  float w = szelHullam(p, t) * uSzelEro;
  vec2 d = uSzelIrany * w + vec2(-uSzelIrany.y, uSzelIrany.x) * 0.25 * sin(t * 1.3 + p.x * 0.7);
  float b = k * h * h;
  return vec3(d.x * b, -b * 0.18 * abs(w), d.y * b);
}`;

/** A szél-uniformok bekötése egy onBeforeCompile shaderbe. */
export function szelUniformok(sh) {
  sh.uniforms.uSzelIdo = SZEL.ido; sh.uniforms.uSzelEro = SZEL.ero; sh.uniforms.uSzelIrany = SZEL.irany; sh.uniforms.uSzelLokes = SZEL.lokes;
}

// ---------------------------------------------------------------- a szélmező léptetése (CPU)
const SL = { alapT: 0, kov: 3, aktiv: false, front: 0, seb: 9, w: 25, e: 0, cel: 0, vege: 0, szorzo: 1, lokesBe: true, ido: 0 };
/** Időjárás-szorzó (1 = derült; eső/vihar: 1,4–2). A lökések gyakoribbak és erősebbek tőle. */
export function szelSzorzo(k) { SL.szorzo = k; }
/** Méréshez: a lökések ki/be (az alap-szél marad). */
export function szelLokesBe(be) { SL.lokesBe = be; if (!be) { SL.aktiv = false; SZEL.lokes.value.z = 0; } }
/** dt: mp; cam: a kamera helye (a lökés a kamera szél felőli oldaláról indul, hogy a játékos lássa). */
export function szelLep(dt, cam) {
  SZEL.ido.value += dt; SL.ido += dt;
  const t = SL.ido, ir = SZEL.irany.value;
  // alap-erősség: lassú hullámzás 0,75…1,15 között; a szélirány is lassan forog (±12°)
  const alap = 0.95 + 0.2 * Math.sin(t * 0.05) * Math.sin(t * 0.017 + 1.3);
  const a = 0.527 + 0.21 * Math.sin(t * 0.009);
  ir.set(Math.cos(a), Math.sin(a));
  if (SZEL.ero.value > 0) SZEL.ero.value = alap * (0.85 + 0.15 * SL.szorzo);
  if (!SL.lokesBe || !cam) return;
  const s0 = cam.x * ir.x + cam.z * ir.y;
  if (!SL.aktiv) {
    SL.kov -= dt;
    if (SL.kov <= 0) {
      SL.aktiv = true; SL.front = s0 - 90 - Math.random() * 40; SL.seb = 7 + Math.random() * 4;
      SL.w = 16 + Math.random() * 20; SL.cel = (0.55 + Math.random() * 0.8) * SL.szorzo; SL.vege = s0 + 140;
    }
  } else {
    SL.front += SL.seb * dt;
    // ha a kamera közben elmozdult, a sáv vége vele megy (autóval is utoléri a lökés)
    SL.vege = Math.max(SL.vege, s0 + 60);
    if (SL.front > SL.vege) { SL.aktiv = false; SL.kov = (5 + Math.random() * 11) / Math.sqrt(SL.szorzo); }
  }
  SL.e += ((SL.aktiv ? SL.cel : 0) - SL.e) * Math.min(1, dt * 1.5);
  SZEL.lokes.value.set(SL.front, SL.w, SL.e, 0);
}
/** A szél pillanatnyi erőssége egy pontban (0 … ~2,5): a GLSL szelHullam·ero tükre. */
export function szelErosseg(x, z) {
  const t = SZEL.ido.value, ir = SZEL.irany.value, L = SZEL.lokes.value;
  const s = x * ir.x + z * ir.y;
  const g = 0.55 + 0.45 * Math.sin(s * 0.045 - t * 0.9) * Math.sin(s * 0.011 + t * 0.31);
  const sl = s + 6 * Math.sin((-ir.y * x + ir.x * z) * 0.03), q = (sl - L.x) / Math.max(L.y, 1);
  return (g * (0.7 + 0.3 * Math.sin(t * 1.9 + s * 0.35)) + L.z * Math.exp(-q * q)) * SZEL.ero.value;
}
/** A lökés-összetevő egy pontban (0 … ~1,5) — por és levél felkapásához. */
export function szelLokesItt(x, z) {
  const ir = SZEL.irany.value, L = SZEL.lokes.value;
  const sl = x * ir.x + z * ir.y + 6 * Math.sin((-ir.y * x + ir.x * z) * 0.03), q = (sl - L.x) / Math.max(L.y, 1);
  return L.z * Math.exp(-q * q);
}

const cache = new Map();
/** Anyagmásolat széllel. k: hajlékonyság (fa ~0.0045, bokor ~0.02, fű ~0.12); rezges: levélrezgés (m). */
export function szelesAnyag(src, k, rezges = 0) {
  const key = src.uuid + '|' + k + '|' + rezges;
  if (cache.has(key)) return cache.get(key);
  const m = src.clone();
  m.userData = { ...src.userData, szel: k };
  m.onBeforeCompile = sh => {
    szelUniformok(sh);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + SZEL_GLSL)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
  {
    vec3 ip = instanceMatrix[3].xyz;
    float isc = length(instanceMatrix[0].xyz);
    float hh = max(position.y, 0.0) * isc;
    vec3 dw = szelEltol(ip.xz, hh, ${k.toFixed(5)}, uSzelIdo);
    ${rezges ? `dw += vec3(sin(uSzelIdo * 7.1 + position.x * 9.0 + ip.x), sin(uSzelIdo * 6.3 + position.z * 8.0 + ip.z) * 0.6, cos(uSzelIdo * 7.7 + position.y * 7.0)) * ${rezges.toFixed(4)} * min(hh, 3.0) * uSzelEro * (1.0 + szelLokes(ip.xz));` : ''}
    // világ-eltolás a példány helyi terébe (egyenletes skála + forgatás: inverz = transzponált / skála²)
    transformed += transpose(mat3(instanceMatrix)) * dw / (isc * isc);
  }
#endif`);
  };
  m.customProgramCacheKey = () => 'szel2|' + k + '|' + rezges;
  cache.set(key, m);
  return m;
}

/** A kukoricatábla oldalfalai: a textúra felső része (uv.y) hajlik. */
export function szelesKukorica(m) {
  if (m.userData.szel) return m;
  m.userData.szel = 1;
  m.onBeforeCompile = sh => {
    szelUniformok(sh);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + SZEL_GLSL)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  transformed += szelEltol(position.xz, uv.y * 2.3, 0.05, uSzelIdo);`);
  };
  m.customProgramCacheKey = () => 'szel2-kukorica';
  m.needsUpdate = true;
  return m;
}
