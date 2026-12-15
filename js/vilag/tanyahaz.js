// Kisüsti — a tanya közelről látott épületei (v5, OML-mérce): parasztház, pajta, léckerítés téglapilléres kapuval,
// kút, terített kerti asztal. Saját geometria valódi CC0 PBR-anyagokkal (ambientCG, grafika/anyagok.js), kopással
// (sárfröccs a fal tövén, csorgás az eresz alatt, hámló festék, rozsdafoltok). Egy épület = anyagonként egy háló.
import * as THREE from 'three';
import { pbr, koszos } from '../grafika/anyagok.js';
import { Epito, falGeo, oromGeo, dobozGeo, hengerGeo } from './geo.js';
import { alap } from './epulet.js';
import { talaj } from './terep.js';
import { rng } from './adat.js';
import { belterKeres, belterHej } from './belter/regiszter.js';

// ---------------------------------------------------------------- közös anyagok (lusta)
let A = null;
function anyag() {
  if (A) return A;
  A = {
    cserep: koszos(pbr('RoofingTiles006', { meret: 1.5, szin: 0xc89a82, normal: 1.4 }), { alapY: -1e4, szin: 0x5a5a32, ero: 2.2 }),
    fehérfa: pbr('PaintedWood009C', { meret: 1.1, szin: 0xece6da }),
    zold: pbr('PaintedWood009C', { meret: 1.1, szin: 0x4a7458 }),
    deszka: pbr('Planks012', { meret: 2.2, forg: Math.PI / 2 }),      // függőleges deszkák (oromzat, pajta)
    gerenda: pbr('Planks012', { meret: 2.2, szin: 0x9a8a78 }),
    lec: pbr('PaintedWood009C', { meret: 1.4, szin: 0xc4c8b4, forg: Math.PI / 2 }),
    tegla: koszos(pbr('Bricks085', { meret: 1.1, szin: 0xe0d0c8 }), { alapY: -1e4, szin: 0x504030, ero: 1.4 }),
    ko: pbr('Bricks076A', { meret: 1.2, szin: 0xd8d2c4 }),
    badog: pbr('CorrugatedSteel005', { meret: 1.4, femes: 1, szin: 0xc8c8c4 }),
    rozsda: pbr('Rust009', { meret: 0.9, femes: 1 }),
    rez: pbr('Metal035', { meret: 0.6, femes: 1, szin: 0xf0d0c0 }),
    keregfa: pbr('Bark007', { meret: 0.9, szin: 0x9a8c7a }),
    uveg: new THREE.MeshStandardMaterial({ name: 'uveg', color: 0x2a3236, roughness: 0.06, metalness: 0.6 }),
    belso: new THREE.MeshStandardMaterial({ name: 'belso', color: 0x17130f, roughness: 1, metalness: 0 }),
    vas: new THREE.MeshStandardMaterial({ name: 'vas', color: 0x26272a, roughness: 0.55, metalness: 0.8 }),
    viz: new THREE.MeshStandardMaterial({ name: 'viz', color: 0x0c1214, roughness: 0.04, metalness: 0.7 }),
  };
  A.rozsdasBadog = koszos(pbr('CorrugatedSteel005', { meret: 1.4, femes: 1, szin: 0xb8b4ac }), { alapY: -1e4, szin: 0x9a4a1c, ero: 3.2 });
  A.badog.userData.alapFem = A.rez.userData.alapFem = A.rozsda.userData.alapFem = A.rozsdasBadog.userData.alapFem = 0.7;
  return A;
}
export function tanyaAnyagok() { return anyag(); }

/** Helyi (lx, ly, lz) → világ, a (X, Y, Z) pontban ry-nal elforgatott rendszerből. */
const vb = (X, Y, Z, ry, lx, ly, lz) => [X + lx * Math.cos(ry) + lz * Math.sin(ry), Y + ly, Z - lx * Math.sin(ry) + lz * Math.cos(ry)];

// ---------------------------------------------------------------- ablak-szoba (2026-11-28, „visual level of detail”)
// A nem bejárható házak üvege nem fekete tükör és nem lapos, kiégett fehér négyszög (a korábbi éjjeli ablakfény), hanem
// „interior mapping”: az üveg mögött a shader egy hamis szobát sugárkövet (hátfal tapétával, kredenc, kép, oldalfal,
// padló, mennyezet, lámpa a mennyezet közepén, sarokárnyék), elöl oldalt behúzott függönnyel, alul csipkefüggönnyel.
// Nappal a szoba félhomályos (a fény a mélységgel fogy), este a házak egy része felkapcsol (o.ablakFeny ~ arány),
// éjfél után a legtöbb lekapcsol. Egy négyszög ablakonként, egy anyag az egész világon: távolról olcsó (pár pixel),
// közelről a nézőszöggel változik a szoba. Az ablak adata az UV egész részében utazik (az Epito és a kötegelő csak
// position/normal/uv-t visz): uv.x = 2·(szélesség/5 cm·32 + magasság/5 cm) + helyi u, uv.y = 2·(fény·10 + 11·mag) + helyi v, a helyi u, v 0,02–0,98 közt
// (a floor ne billenjen át a szélen); a mag (0–63) ablakonként JS-ben, mert a pixelenként visszaszámolt ablakközép hash-e
// lebegőpontos zajt adott.
const SZOBA_U = { aNap: { value: 1 }, aEj: { value: 0 }, aKapcs: { value: 1 } };
/** Az este felkapcsolt ablakok aránya (a házak ablakFény-arányát szorozza) az óra szerint. */
function kapcsolt(ora) {
  if (ora >= 16 && ora < 22) return 1;
  if (ora >= 22) return 1 - (ora - 22) / 2.5 * 0.65;            // 22 → 0:30: 1 → 0,35
  if (ora < 0.5) return 0.35 + (0.5 - ora) / 0.5 * 0.13;
  if (ora < 4) return 0.35 - (ora - 0.5) / 3.5 * 0.23;          // → 0,12 hajnali négyre
  if (ora < 6.5) return 0.12 + (ora - 4) / 2.5 * 0.4;           // a korán kelők
  return 0.5;
}
function szobaFrissit(dt, ora) {
  if (ora == null) return;
  const el = Math.sin(((ora - 6) / 12) * Math.PI);
  SZOBA_U.aNap.value = Math.min(1, Math.max(0, el * 2.2));
  SZOBA_U.aEj.value = Math.min(1, Math.max(0, -el * 4 + 0.35));
  SZOBA_U.aKapcs.value = kapcsolt(ora);
}
const SZOBA_GLSL = /* glsl */`
{
  vec2 aid = floor(vAUv * 0.5), lu = clamp((vAUv - aid * 2.0 - 0.02) / 0.96, 0.0, 1.0);
  float wq = floor(aid.x / 32.0 + 0.001), hq = aid.x - wq * 32.0, mag = floor(aid.y / 11.0 + 0.001);
  float w = max(wq * 0.05, 0.3), h = max(hq * 0.05, 0.3), feny = (aid.y - mag * 11.0) / 10.0;
  vec3 N = normalize(vAN), Bv = vec3(0.0, 1.0, 0.0), T = normalize(cross(Bv, N));
  vec2 lp = (lu - 0.5) * vec2(w, h);
  float s1 = aHas(vec2(mag, 1.37)), s2 = aHas(vec2(mag * 2.11, 7.0)), s3 = aHas(vec2(mag * 0.71, 3.3)), s4 = aHas(vec2(mag * 3.3, 1.7));
  vec3 V = normalize(vAW - cameraPosition);
  vec3 d = vec3(dot(V, T), dot(V, Bv), max(dot(V, -N), 0.06));
  float Rw = 3.0 + s2 * 1.8, off = (s1 - 0.5) * max(Rw - w - 0.8, 0.0);
  float x0 = -Rw * 0.5 - off, x1 = Rw * 0.5 - off, yF = -h * 0.5 - 0.95, yC = yF + 2.75, Dz = 3.0 + s3 * 2.2;
  vec3 o = vec3(lp, 0.0);
  float tx = d.x > 0.0 ? (x1 - o.x) / max(d.x, 1e-4) : (x0 - o.x) / min(d.x, -1e-4);
  float ty = d.y > 0.0 ? (yC - o.y) / max(d.y, 1e-4) : (yF - o.y) / min(d.y, -1e-4);
  float tz = Dz / d.z, tt = min(min(tx, ty), tz);
  vec3 p = o + d * tt;
  vec3 fal = mix(vec3(0.64, 0.56, 0.42), vec3(0.50, 0.57, 0.53), s2);
  fal = mix(fal, vec3(0.70, 0.52, 0.44), step(0.72, s3) * 0.6);
  vec3 c;
  if (tt == tz) {
    c = fal * (0.9 + 0.1 * step(0.5, fract(p.x * 6.0 + s1)));                         // csíkos tapéta
    float kx = p.x - (s1 - 0.5) * 1.4;
    if (abs(kx) < 0.62 && p.y < yF + 1.65) c = vec3(0.24, 0.15, 0.09) * (0.8 + 0.2 * step(0.04, abs(kx)));   // kredenc
    float fx = p.x + (s3 - 0.5) * 1.6;
    if (abs(fx) < 0.26 && abs(p.y - yF - 1.85) < 0.2) c = abs(fx) < 0.21 && abs(p.y - yF - 1.85) < 0.15 ? vec3(0.42, 0.40, 0.33) : vec3(0.30, 0.20, 0.10);   // kép kerettel
  } else if (tt == ty) {
    c = d.y > 0.0 ? vec3(0.56, 0.53, 0.48) : vec3(0.30, 0.19, 0.11) * (0.85 + 0.15 * step(0.5, fract(p.x * 5.0)));   // mennyezet / padló
  } else {
    c = fal * 0.86;
    if (p.z > Dz * 0.35 && p.z < Dz * 0.35 + 1.0 && p.y < yF + 0.85) c = vec3(0.32, 0.22, 0.14);                // asztal, ágy széle
  }
  float ao = 0.55 + 0.45 * smoothstep(0.0, 0.55, min(min(p.x - x0, x1 - p.x), min(p.y - yF, yC - p.y)));
  c *= ao;
  vec3 L = vec3((x0 + x1) * 0.5, yC - 0.45, Dz * 0.5);
  float dl = length(p - L), lampa = 1.5 / (1.0 + dl * dl * 0.4);
  if (tt == ty && d.y > 0.0) lampa += 2.5 * smoothstep(0.35, 0.0, length(p.xz - L.xz));                       // a lámpa maga
  float ego = step(s4, feny * aKapcs) * aEj;
  vec3 lsz = mix(vec3(1.0, 0.64, 0.34), vec3(1.0, 0.80, 0.58), s1);
  vec3 nap = vec3(0.86, 0.92, 1.0) * (0.07 + 0.36 * aNap) * (1.0 - 0.72 * clamp(p.z / (Dz + 0.5), 0.0, 1.0));
  vec3 rad = c * (nap + ego * lsz * (lampa * 4.6 + 0.45));
  float cw = 0.13 + 0.1 * s3, oldal = min(lu.x, 1.0 - lu.x);
  if (s2 > 0.25 && oldal < cw) {                                                                                  // behúzott függöny redővel
    vec3 fc = mix(vec3(0.55, 0.20, 0.15), vec3(0.74, 0.67, 0.50), step(0.6, s2)) * (0.62 + 0.38 * sin(lu.x * w * 70.0));
    rad = fc * (nap * 1.4 + ego * lsz * 1.7) * smoothstep(0.0, 0.03, oldal);
  } else if (s1 > 0.3 && lu.y < 0.6) {                                                                             // csipke az alsó szárnyon
    // kör-motívumos horgolt csipke 7 cm-es rácson, csipkés felső szegéllyel; távolról (fwidth) az átlagára simul, nem villog
    vec2 q = lu * vec2(w, h) * 14.0, f = fract(q) - 0.5;
    float r = length(f), mot = max(smoothstep(0.07, 0.0, abs(r - 0.3)), smoothstep(0.12, 0.02, r) * 0.8);
    mot = max(mot, smoothstep(0.05, 0.0, min(abs(f.x), abs(f.y))) * 0.5);
    float cs = mix(0.38, mot, clamp(1.5 - fwidth(q.x) * 3.0, 0.0, 1.0));
    float szel = 0.6 - 0.025 * (1.0 - abs(fract(lu.x * w * 7.0) * 2.0 - 1.0));
    if (lu.y < szel) rad = mix(rad, vec3(0.88, 0.86, 0.80) * (nap * 1.5 + ego * lsz * 1.5), 0.18 + 0.62 * cs);
  }
  float fr = pow(1.0 - clamp(dot(N, -V), 0.0, 1.0), 3.0);
  // nappal az üveg az eget tükrözi (a jelenetben nincs környezeti térkép): felfelé világosodó égszín a súrlódó szögben
  // erősebben, és egy ferde csillanás-sáv; éjjel ez kiesik
  vec3 R = reflect(V, N);
  vec3 egSz = mix(vec3(0.42, 0.47, 0.50), vec3(0.62, 0.74, 0.88), clamp(R.y * 1.5 + 0.4, 0.0, 1.0));
  float sav = smoothstep(0.1, 0.0, abs(fract(lu.x * 0.9 + lu.y * 0.6 + s2) - 0.5) - 0.12) * 0.35;
  totalEmissiveRadiance += rad * (1.0 - 0.8 * fr) + egSz * aNap * (0.03 + 0.09 * lu.y + 0.55 * fr + sav * 0.2);
}`;
let SZOBA = null;
function szobaAnyag() {
  if (SZOBA) return SZOBA;
  SZOBA = new THREE.MeshStandardMaterial({ name: 'ablak-szoba', color: 0x0c0f10, roughness: 0.05, metalness: 0.55 });
  SZOBA.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, SZOBA_U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAW; varying vec3 vAN; varying vec2 vAUv;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvAW = (modelMatrix * vec4(transformed, 1.0)).xyz; vAN = normalize(mat3(modelMatrix) * objectNormal); vAUv = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vAW; varying vec3 vAN; varying vec2 vAUv; uniform float aNap, aEj, aKapcs;
float aHas(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + SZOBA_GLSL);
  };
  SZOBA.customProgramCacheKey = () => 'ablak-szoba';
  return SZOBA;
}

// Fényudvar a felkapcsolt ablak körül a külső falon (additív, mélységírás nélkül): a meleg szobafény a káván, a könyöklőn és
// a vakolaton (lefelé erősebb, a párkányra esik). Ugyanazt az UV-kódolást és kapcsolási sorsolást (s4) használja, mint a
// szoba, így pontosan a világító ablakok kapják. Nappal és a lekapcsolt ablaknál nulla; 160 m-en túl elhalványul (olcsó).
const HALO_MX = 0.55, HALO_MY = 0.5;
let HALO = null;
function haloAnyag() {
  if (HALO) return HALO;
  HALO = new THREE.ShaderMaterial({
    name: 'ablak-halo', uniforms: SZOBA_U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    vertexShader: /* glsl */`varying vec2 vAUv; varying float vTav;
      void main() { vAUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vTav = distance(w.xyz, cameraPosition); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`varying vec2 vAUv; varying float vTav; uniform float aNap, aEj, aKapcs;
      float aHas(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec2 aid = floor(vAUv * 0.5), lu = clamp((vAUv - aid * 2.0 - 0.02) / 0.96, 0.0, 1.0);
        float wq = floor(aid.x / 32.0 + 0.001), hq = aid.x - wq * 32.0, mag = floor(aid.y / 11.0 + 0.001);
        float w = max(wq * 0.05, 0.3), h = max(hq * 0.05, 0.3), feny = (aid.y - mag * 11.0) / 10.0;
        float s1 = aHas(vec2(mag, 1.37)), s4 = aHas(vec2(mag * 3.3, 1.7));
        float ego = step(s4, feny * aKapcs) * aEj * (1.0 - smoothstep(90.0, 160.0, vTav));
        if (ego < 0.01) discard;
        vec2 lp = (lu - 0.5) * vec2(w + ${(2 * HALO_MX).toFixed(2)}, h + ${(2 * HALO_MY).toFixed(2)});
        vec2 q = max(abs(lp) - vec2(w, h) * 0.5, 0.0);
        float d = length(q * vec2(1.0, lp.y < 0.0 ? 0.8 : 1.35));
        float g = exp(-d * 5.5) * (1.0 - smoothstep(0.42, 0.55, d)) * step(0.001, d);
        vec3 lsz = mix(vec3(1.0, 0.64, 0.34), vec3(1.0, 0.80, 0.58), s1);
        gl_FragColor = vec4(lsz * g * ego * 0.55, 1.0);
      }`,
  });
  return HALO;
}

/** Ablak a fal nyílásában: keret, kereszt, üveg (mögötte hamis szoba), könyöklő, nyitott zsalugáter lamellákkal. N.feny: 0..1, az este világító ablakok aránya. */
export function ablak(ctx, E, M, X, Y, Z, ry, t, N, zsalu = true, belter = false) {
  const P = (lx, ly, lz) => vb(X, Y, Z, ry, lx, ly, lz);
  const { x, y, w, h } = N, kz = t / 2 - 0.13, fk = 0.065;
  const d = (m, lx, ly, lz, bw, bh, bd, rx = 0) => { const [a, b, c] = P(lx, ly, lz); E.doboz(m, a, b, c, bw, bh, bd, ry, rx); };
  d(M.fa, x, y + h - fk / 2, kz, w, fk, 0.09); d(M.fa, x, y + fk / 2, kz, w, fk, 0.09);
  d(M.fa, x - w / 2 + fk / 2, y + h / 2, kz, fk, h, 0.09); d(M.fa, x + w / 2 - fk / 2, y + h / 2, kz, fk, h, 0.09);
  d(M.fa, x, y + h / 2, kz + 0.01, 0.045, h - fk, 0.05); d(M.fa, x, y + h * 0.62, kz + 0.01, w - fk, 0.045, 0.05);
  // hamis szoba az üveg mögött (fent): egy négyszög, az ablak méretével és fény-arányával az UV egész részében. A bejárható
  // háznál (vilag/belter) is: a négyszög csak kifelé néz, így bentről átlátni rajta, kintről pedig nem fekete tükör és nem
  // a régi, kiégett fehér éjjeli négyszög (az a ctx.ablak-lista volt, amit a bejárható házak még kaptak)
  if (!ctx._szobaFrissito) { ctx._szobaFrissito = true; ctx.frissitok.push(szobaFrissit); }
  const gw = w - 0.05, gh = h - 0.05, idx = Math.round(gw / 0.05) * 32 + Math.min(31, Math.round(gh / 0.05));
  const [a, b, c] = P(x, y + h / 2, kz - 0.02), mag = Math.floor(Math.abs(Math.sin(a * 12.9898 + c * 78.233) * 43758.5453) % 64);
  const idy = Math.round(Math.max(0, Math.min(1, N.feny ?? 0.8)) * 10) + 11 * mag;
  const pg = new THREE.PlaneGeometry(gw, gh), U = pg.attributes.uv;
  for (let i = 0; i < U.count; i++) U.setXY(i, idx * 2 + 0.02 + 0.96 * U.getX(i), idy * 2 + 0.02 + 0.96 * U.getY(i));
  E.add(pg, szobaAnyag(), a, b, c, ry, 0, 0, { arnyek: false });
  { // fényudvar a külső falsíkon (t/2), a zsalu mögött
    const hg = new THREE.PlaneGeometry(gw + 2 * HALO_MX, gh + 2 * HALO_MY), HU = hg.attributes.uv;
    for (let i = 0; i < HU.count; i++) HU.setXY(i, idx * 2 + 0.02 + 0.96 * HU.getX(i), idy * 2 + 0.02 + 0.96 * HU.getY(i));
    const [ha, hb, hc] = P(x, y + h / 2, t / 2 + 0.012);
    E.add(hg, haloAnyag(), ha, hb, hc, ry, 0, 0, { arnyek: false });
  }
  if (!belter) d(A.belso, x, y + h / 2, -t / 2 + 0.03, w, h, 0.02);
  d(M.fa, x, y - 0.03, t / 2 + 0.03, w + 0.14, 0.05, 0.16);   // könyöklő
  if (!zsalu) return;
  for (const s of [-1, 1]) {
    const pw = w / 2 + 0.02, cx = x + s * (w / 2 + pw / 2 + 0.04), z0 = t / 2 + 0.025;
    d(M.zold, cx - pw / 2 + 0.03, y + h / 2, z0, 0.06, h + 0.04, 0.035); d(M.zold, cx + pw / 2 - 0.03, y + h / 2, z0, 0.06, h + 0.04, 0.035);
    d(M.zold, cx, y + h + 0.0, z0, pw, 0.06, 0.035); d(M.zold, cx, y + 0.02, z0, pw, 0.06, 0.035);
    for (let ly = y + 0.1; ly < y + h - 0.06; ly += 0.075) d(M.zold, cx, ly, z0 - 0.004, pw - 0.1, 0.06, 0.012, 0.55);
  }
}

/**
 * Parasztház (helyi gerinc az x mentén, homlokzat +z felé). o: {x, z, W, D, H, R}
 * Visszaad: {g (statikus csoport), ajto (célozható ajtólap), y, W, D}
 */
export function parasztHaz(ctx, o) {
  const M0 = anyag();
  const W = o.W ?? 8.4, D = o.D ?? 5.4, H = o.H ?? 2.75, R = o.R ?? 3.0, t = 0.45, oh = 0.6, ohG = 0.35;
  const X = o.x, Z = o.z;
  const { y: Y } = alap(X, Z, W + 0.6, D + 0.6, 0);
  const B = belterKeres(X, Z);   // vilag/belter: bejárható belső tér (a konyha)
  const M = {
    ...M0,
    fal: koszos(pbr('PaintedPlaster015', { meret: 2.6, szin: 0xf7f3ea }), { alapY: Y, fel: 1.0, eresz: Y + H, szin: 0x5a4a38 }),
    lab: koszos(pbr('PaintedPlaster010', { meret: 1.6, szin: 0xa69c8c }), { alapY: Y, fel: 0.35, szin: 0x4a3a2a }),
    fa: M0.fehérfa,
  };
  const E = new Epito();
  // falak a nyílásokkal
  const elol = [{ x: -2.7, y: 0.95, w: 0.95, h: 1.15 }, { x: 0.2, y: 0, w: 1.05, h: 2.12 }, { x: 2.7, y: 0.95, w: 0.95, h: 1.15 }];
  const hatul = [{ x: 1.9, y: 1.15, w: 0.7, h: 0.8 }];
  const kelet = [{ x: -1.05, y: 0.95, w: 0.85, h: 1.1 }, { x: 1.05, y: 0.95, w: 0.85, h: 1.1 }], nyugat = [{ x: 0, y: 0.95, w: 0.85, h: 1.1 }];
  const falak = [
    [W, elol, 0, 0, D / 2 - t / 2], [W, hatul, Math.PI, 0, -D / 2 + t / 2],
    [D - 2 * t, kelet, Math.PI / 2, W / 2 - t / 2, 0], [D - 2 * t, nyugat, -Math.PI / 2, -W / 2 + t / 2, 0],
  ];
  for (const [L, ny, ry, lx, lz] of falak) {
    // a fal 0,25 m-rel a talaj alá nyúlik (lejtőn se lógjon): a nyílások a fal aljától +0,25 m-rel
    const ny2 = ny.map(N => ({ ...N, y: N.y + 0.25 }));
    E.add(falGeo(L, H + 0.25, t, ny2), M.fal, X + lx, Y - 0.25, Z + lz, ry);
    for (const N of ny2) if (N.y > 0.26) ablak(ctx, E, M, X + lx, Y - 0.25, Z + lz, ry, t, { ...N, feny: 1 }, ry === 0 || ry === Math.PI / 2, !!B);
    if (B) B.oldalak.push({ side: ry === 0 ? 's' : ry === Math.PI ? 'n' : ry > 0 ? 'e' : 'w', L, wx: lx, wz: lz, r: ry, ny: ny.map(N => ({ x: N.x, y: N.y, w: N.w, h: N.h, ajto: N.y < 0.1 })) });
  }
  // ajtó: tok, küszöb, lépcső; az ajtólap külön (célozható)
  {
    const N = elol[1], kz = D / 2 - t / 2 + t / 2 - 0.1;
    E.doboz(M.fa, X + N.x - N.w / 2 + 0.04, Y + N.h / 2 - 0.25 + 0.25, Z + kz, 0.08, N.h, 0.14);
    E.doboz(M.fa, X + N.x + N.w / 2 - 0.04, Y + N.h / 2, Z + kz, 0.08, N.h, 0.14);
    E.doboz(M.fa, X + N.x, Y + N.h - 0.04, Z + kz, N.w, 0.08, 0.14);
    E.doboz(M.lab, X + N.x, Y - 0.06, Z + D / 2 + 0.28, 1.5, 0.24, 0.6);
    E.doboz(M.lab, X + N.x, Y + 0.0, Z + D / 2 - t / 2, N.w, 0.12, t);
  }
  // lábazat (a fal elé 4 cm-rel, az ajtó két oldalán)
  const lh = 0.62, ly = Y + lh / 2 - 0.3;
  const xl = elol[1].x - elol[1].w / 2, xr = elol[1].x + elol[1].w / 2;
  E.doboz(M.lab, X + (-W / 2 - 0.04 + xl) / 2, ly, Z + D / 2 - t / 2, xl + W / 2 + 0.04, lh, t + 0.08);
  E.doboz(M.lab, X + (xr + W / 2 + 0.04) / 2, ly, Z + D / 2 - t / 2, W / 2 + 0.04 - xr, lh, t + 0.08);
  E.doboz(M.lab, X, ly, Z - D / 2 + t / 2, W + 0.08, lh, t + 0.08);
  E.doboz(M.lab, X + W / 2 - t / 2, ly, Z, t + 0.08, lh, D);
  E.doboz(M.lab, X - W / 2 + t / 2, ly, Z, t + 0.08, lh, D);
  // tető: két cserépsík, alattuk deszkázat; gerinccserép; széldeszkák, ereszdeszka, szarufavégek, csatorna
  const th = Math.atan(R / (D / 2)), Rn = D / 2 + oh, L = Rn / Math.cos(th), Wt = W + 2 * ohG;
  for (const s of [1, -1]) {
    const c = Rn / 2, yc = Y + H + R - c * Math.tan(th) + 0.06, zc = Z + s * c;
    E.doboz(M.cserep, X, yc, zc, Wt, 0.07, L, 0, s * th);
    const ny = Math.cos(th) * 0.07, nz = s * Math.sin(th) * 0.07;
    E.doboz(M.gerenda, X, yc - ny, zc - nz, Wt - 0.02, 0.025, L - 0.02, 0, s * th);
    // széldeszka a két oromzaton
    for (const gx of [-1, 1]) E.doboz(M.gerenda, X + gx * (Wt / 2 + 0.015), yc - 0.03, zc, 0.04, 0.2, L + 0.02, 0, s * th);
    // ereszdeszka
    const ye = Y + H - oh * Math.tan(th) + 0.02;
    E.doboz(M.gerenda, X, ye - 0.06, Z + s * (Rn + 0.01), Wt, 0.2, 0.035);
    // szarufavégek az eresz alatt
    for (let k = -W / 2; k <= W / 2 + 0.01; k += 0.9) E.doboz(M.gerenda, X + k, Y + H - (oh / 2) * Math.tan(th) - 0.06, Z + s * (D / 2 + oh / 2), 0.08, 0.12, oh / Math.cos(th), 0, s * th);
    // ereszcsatorna (félcső) — csak elöl, hátul ráfolyik a kertre
    if (s === 1) {
      E.add(hengerGeo(0.07, 0.07, Wt, 10), M.badog, X, ye - 0.14, Z + Rn + 0.06, 0, 0, Math.PI / 2);
      E.add(hengerGeo(0.045, 0.045, H + 0.2, 8), M.badog, X + W / 2 - 0.12, Y + (H - 0.2) / 2, Z + D / 2 + 0.08);
      E.add(hengerGeo(0.05, 0.05, 0.6, 8), M.badog, X + W / 2 - 0.12, ye - 0.38, Z + D / 2 + 0.36, 0, 0.9);
    }
  }
  E.add(hengerGeo(0.14, 0.14, Wt + 0.04, 10), M.cserep, X, Y + H + R + 0.07, Z, 0, 0, Math.PI / 2);
  // oromzat: függőleges deszka a fal fölött, szellőzőnyílás
  for (const gx of [-1, 1]) {
    E.add(oromGeo(D, R, 0.06), M.deszka, X + gx * (W / 2 - 0.08), Y + H, Z, Math.PI / 2);
    for (let k = -D / 2 + 0.2; k < D / 2; k += 0.2) {
      const hh = Math.max(0.05, R * (1 - Math.abs(k) / (D / 2)) - 0.08);
      E.doboz(M.gerenda, X + gx * (W / 2 - 0.035), Y + H + hh / 2, Z + k, 0.025, hh, 0.035);
    }
    E.doboz(A.belso, X + gx * (W / 2 - 0.02), Y + H + 1.15, Z, 0.04, 0.32, 0.5);
    E.doboz(M.fa, X + gx * (W / 2 - 0.01), Y + H + 0.95, Z, 0.05, 0.06, 0.62);
  }
  // kémény (tégla, vakolt fedlap)
  const kx = X - 1.4, kz = Z - 0.5, ky0 = Y + H + R - 1.0, ky1 = Y + H + R + 0.8;
  E.doboz(M.tegla, kx, (ky0 + ky1) / 2, kz, 0.52, ky1 - ky0, 0.52);
  E.doboz(M.lab, kx, ky1 + 0.04, kz, 0.66, 0.08, 0.66);
  ctx.kemenyek?.push({ x: kx, y: ky1 + 0.15, z: kz });
  const g = E.epit('tanyahaz');
  ctx.statikus(g, 'epulet');
  // ajtólap (célozható): zöldre festett deszkák
  const ajto = new THREE.Group(); ajto.position.set(X + elol[1].x, Y, Z + D / 2 - 0.16);
  const ED = new Epito();
  for (let k = 0; k < 5; k++) ED.doboz(M.zold, -0.4 + k * 0.2, 1.02, 0, 0.19, 2.02, 0.05, 0, 0, 0, { uv: [k * 0.37, k * 0.21] });
  for (const yy of [0.35, 1.7]) ED.doboz(M.zold, 0, yy, -0.04, 0.95, 0.14, 0.035);
  ED.doboz(A.vas, 0.38, 1.0, 0.04, 0.03, 0.16, 0.04);
  ajto.add(ED.epit('ajto'));
  if (B) { B.hej = { X, Y, Z, ry: 0, W, D, t, H, em: 1, tetoTipus: 'nyereg', R }; belterHej(ctx, B); }
  else ctx.utk.obb(X, Z, W + 0.1, D + 0.1, 0);
  return { g, ajto, y: Y, W, D, H, R };
}

/** Pajta: oszlopos fa váz, függőleges, résnyire illesztett deszkák, elöl nyitott, rozsdás hullámlemez félnyeregtető. */
export function pajta(ctx, o) {
  const M = anyag();
  const W = o.W ?? 7.8, D = o.D ?? 5.2, X = o.x, Z = o.z, Y = o.y;
  const hE = 3.05, hH = 2.5, R = rng(77);
  const magas = z => hH + (hE - hH) * ((z - (Z - D / 2)) / D);
  const E = new Epito();
  // oszlopok
  for (const [px, pz] of [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2], [0, -D / 2], [-W / 2, 0], [W / 2, 0], [-W / 6, D / 2], [W / 6, D / 2]]) {
    const hh = magas(Z + pz);
    E.doboz(M.gerenda, X + px, Y + hh / 2 - 0.1, Z + pz, 0.16, hh + 0.2, 0.16, 0, 0, 0, { uv: [R() * 3, R() * 3] });
  }
  // deszkafalak: hátul és a két oldalon, résekkel (a fény átszűrődik)
  const bw = 0.2, gap = 0.018;
  for (let x = -W / 2 + bw / 2; x < W / 2; x += bw + gap) {
    const hh = hH + (R() - 0.5) * 0.06;
    E.doboz(M.deszka, X + x, Y + hh / 2 - 0.05, Z - D / 2 - 0.1, bw, hh, 0.025, 0, 0, (R() - 0.5) * 0.01, { uv: [R() * 4, R() * 2] });
  }
  for (const sx of [-1, 1]) for (let z = -D / 2 + bw / 2; z < D / 2 - 0.3; z += bw + gap) {
    const hh = magas(Z + z) - 0.04;
    E.doboz(M.deszka, X + sx * (W / 2 + 0.1), Y + hh / 2 - 0.05, Z + z, 0.025, hh, bw, 0, 0, 0, { uv: [R() * 4, R() * 2] });
  }
  // hevederek belül, szelemenek a tető alatt
  for (const yy of [0.4, 1.9]) {
    E.doboz(M.gerenda, X, Y + yy, Z - D / 2 - 0.03, W, 0.1, 0.06);
    for (const sx of [-1, 1]) E.doboz(M.gerenda, X + sx * (W / 2 + 0.03), Y + yy, Z, 0.06, 0.1, D);
  }
  const th = Math.atan((hE - hH) / D), Lr = (D + 0.8) / Math.cos(th);
  for (const pz of [-D / 2, 0, D / 2]) E.doboz(M.gerenda, X, Y + magas(Z + pz) - 0.02, Z + pz, W + 0.4, 0.14, 0.12);
  E.doboz(M.rozsdasBadog, X, Y + (hE + hH) / 2 + 0.06, Z + 0.1, W + 0.7, 0.025, Lr, 0, -th);
  const g = E.epit('pajta');
  ctx.statikus(g, 'epulet');
  ctx.utk.push({ x0: X - W / 2, x1: X + W / 2, z0: Z - D / 2 - 0.15, z1: Z - D / 2 + 0.1 }, { x0: X - W / 2 - 0.2, x1: X - W / 2 + 0.05, z0: Z - D / 2, z1: Z + D / 2 - 0.3 }, { x0: X + W / 2 - 0.05, x1: X + W / 2 + 0.2, z0: Z - D / 2, z1: Z + D / 2 - 0.3 });
  return { g, y: Y };
}

/** Farakás: hasított hasábok sorokban (kéreg az oldalukon). */
export function farakas(E, M, x, y, z, ry, n = 12, sor = 4) {
  const R = rng(Math.round(x * 13 + z * 7));
  for (let s = 0; s < sor; s++) for (let i = 0; i < n - (s % 2); i++) {
    const r = 0.065 + R() * 0.02, lx = -n * 0.075 + i * 0.15 + (s % 2) * 0.075, ly = r + s * 0.13;
    const [a, b, c] = vb(x, y, z, ry, lx, ly, (R() - 0.5) * 0.06);
    E.add(hengerGeo(r, r, 0.42 + R() * 0.08, 7), M.keregfa, a, b, c, ry, Math.PI / 2, R() * 6);
  }
}

/** Léckerítés (útvonal pontokból): oszlopok, két heveder, kopott festésű lécek (néhol hiányzik, dől). */
export function leckerites(ctx, pts, o = {}) {
  const M = anyag(), E = new Epito(), R = rng(o.mag ?? 5);
  for (let k = 0; k < pts.length - 1; k++) {
    const [x0, z0] = pts[k], [x1, z1] = pts[k + 1], L = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(x1 - x0, z1 - z0) - Math.PI / 2;
    const dx = (x1 - x0) / L, dz = (z1 - z0) / L;
    const nOsz = Math.max(1, Math.round(L / 2.3));
    for (let i = 0; i <= nOsz; i++) {
      const px = x0 + dx * L * i / nOsz, pz = z0 + dz * L * i / nOsz, y = talaj(px, pz);
      E.doboz(M.gerenda, px, y + 0.68, pz, 0.11, 1.5, 0.11, ang, 0, (R() - 0.5) * 0.03, { uv: [R() * 3, R()] });
    }
    for (const hy of [0.32, 1.02]) {
      const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
      E.doboz(M.gerenda, mx, talaj(mx, mz) + hy, mz, L, 0.09, 0.035, ang, 0, 0, { uv: [R() * 3, R()] });
    }
    // lécek a hevederek külső oldalán (a kifelé mutató normál: (dz, −dx) — az udvar a kerítésen belül van)
    const ox = o.kifele ? -dz * 0.04 : dz * 0.04, oz = o.kifele ? dx * 0.04 : -dx * 0.04;
    for (let s = 0.07; s < L - 0.03; s += 0.145) {
      if (R() < 0.035) continue;   // hiányzó léc
      const px = x0 + dx * s + ox, pz = z0 + dz * s + oz, y = talaj(px, pz), hh = 1.22 + (R() - 0.5) * 0.06;
      E.doboz(M.lec, px, y + hh / 2 + 0.02, pz, 0.09, hh, 0.022, ang, 0, (R() - 0.5) * (R() < 0.08 ? 0.12 : 0.025), { uv: [R() * 5, R() * 3] });
    }
    ctx.utk.obb((x0 + x1) / 2, (z0 + z1) / 2, Math.abs(dx) > 0.5 ? L : 0.2, Math.abs(dx) > 0.5 ? 0.2 : L, 0);
  }
  const g = E.epit('kerites'); ctx.statikus(g, 'kozep'); return g;
}

/** Téglapilléres kapu, nyitott, befelé fordított két fakapuszárnnyal; a pilléreken lámpa (üveg: éjjel izzik). */
export function kapu(ctx, x0, x1, z) {
  const M = anyag(), E = new Epito();
  const uvegEj = new THREE.MeshStandardMaterial({ name: 'lampauveg', color: 0x8a7a5a, emissive: 0xffc070, emissiveIntensity: 0, roughness: 0.2 });
  const lampak = [];
  for (const x of [x0, x1]) {
    const y = talaj(x, z);
    E.doboz(M.tegla, x, y + 0.85, z, 0.42, 1.8, 0.42);
    E.doboz(M.ko, x, y + 1.78, z, 0.5, 0.08, 0.5);
    E.doboz(A.vas, x, y + 1.86, z, 0.05, 0.1, 0.05);
    E.doboz(A.vas, x, y + 2.08, z, 0.2, 0.03, 0.2); E.doboz(A.vas, x, y + 1.9, z, 0.16, 0.03, 0.16);
    E.doboz(uvegEj, x, y + 1.99, z, 0.15, 0.16, 0.15, 0, 0, 0, { arnyek: false });
    E.add(new THREE.ConeGeometry(0.15, 0.12, 4), A.vas, x, y + 2.15, z, Math.PI / 4);
    lampak.push([x, y + 2.0, z]);
    ctx.utk.kor(x, z, 0.3);
  }
  // kapuszárnyak: nyitva, befelé
  const R = rng(9), sz = (x1 - x0) / 2 - 0.25;
  for (const [hx, irany] of [[x0 + 0.22, 1], [x1 - 0.22, -1]]) {
    const ry = Math.atan2(Math.cos(0.25), irany * Math.sin(0.25));   // a szárny iránya: (±sin 0,25; −cos 0,25)
    const y = talaj(hx, z);
    for (let s = 0.06; s < sz; s += 0.13) {
      const qx = hx + irany * Math.sin(0.25) * s, qz = z - Math.cos(0.25) * s;
      E.doboz(M.lec, qx, y + 0.66, qz, 0.09, 1.2, 0.022, ry, 0, 0, { uv: [R() * 5, R() * 2] });
    }
    for (const hy of [0.3, 1.0]) {
      const qx = hx + irany * Math.sin(0.25) * sz / 2, qz = z - Math.cos(0.25) * sz / 2;
      E.doboz(M.gerenda, qx, y + hy, qz + 0.0, sz, 0.08, 0.035, ry);
    }
  }
  const g = E.epit('kapu'); ctx.statikus(g, 'kozep');
  ctx.frissitok.push((dt, ora) => { const ej = ora > 19.6 || ora < 5.6 ? 1 : 0; uvegEj.emissiveIntensity = ej * 3.2; });
  return { g, lampak };
}

/** Kút: kőkáva, két ágas oszlop, hengeres csörlő hajtókarral, kis cseréptető, víz a mélyben. */
export function kut(ctx, x, z) {
  const M = anyag(), E = new Epito(), y = talaj(x, z);
  const s = new THREE.Shape(); s.absarc(0, 0, 0.8, 0, Math.PI * 2, false);
  const h = new THREE.Path(); h.absarc(0, 0, 0.56, 0, Math.PI * 2, true); s.holes.push(h);
  const kava = new THREE.ExtrudeGeometry(s, { depth: 0.88, bevelEnabled: false, curveSegments: 20 });
  E.add(kava, M.ko, x, y - 0.05, z, 0, -Math.PI / 2);
  E.add(new THREE.CircleGeometry(0.56, 20), A.viz, x, y + 0.25, z, 0, -Math.PI / 2);
  E.add(hengerGeo(0.82, 0.82, 0.07, 20), M.ko, x, y + 0.86, z);
  for (const sx of [-1, 1]) E.add(hengerGeo(0.075, 0.09, 2.3, 8), M.keregfa, x + sx * 0.7, y + 1.12, z);
  E.add(hengerGeo(0.1, 0.1, 1.3, 10), M.gerenda, x, y + 1.55, z, 0, 0, Math.PI / 2);
  E.doboz(A.vas, x + 0.72, y + 1.55, z, 0.04, 0.04, 0.04);
  E.doboz(A.vas, x + 0.8, y + 1.45, z, 0.03, 0.25, 0.03);
  E.doboz(A.vas, x + 0.84, y + 1.33, z, 0.12, 0.03, 0.03);
  E.add(hengerGeo(0.008, 0.008, 1.0, 4), A.vas, x - 0.1, y + 1.05, z);
  // tetőcske
  const th = 0.7, L = 0.75 / Math.cos(th);
  for (const sz of [1, -1]) {
    E.doboz(M.cserep, x, y + 2.27 + 0.0 - (0.75 / 2) * Math.tan(th) + 0.25, z + sz * 0.75 / 2, 1.9, 0.05, L, 0, sz * th);
    E.doboz(M.gerenda, x, y + 2.27 - (0.75 / 2) * Math.tan(th) + 0.2, z + sz * 0.75 / 2, 1.86, 0.02, L - 0.04, 0, sz * th);
  }
  E.add(hengerGeo(0.08, 0.08, 1.96, 8), M.cserep, x, y + 2.53, z, 0, 0, Math.PI / 2);
  const g = E.epit('kut');
  ctx.utk.kor(x, z, 0.85);
  return g;
}

/** Terített kerti asztal (a tor asztala is): a helyi rendszer az asztal sarka (x 0…2,02, z −1,08…0), ry forgatással. */
export function kertiAsztal(parent) {
  const M = anyag(), E = new Epito();
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d');
  c.fillStyle = '#f2ece2'; c.fillRect(0, 0, 256, 256);
  c.fillStyle = 'rgba(178,40,44,0.78)'; for (let i = 0; i < 8; i += 2) { c.fillRect(i * 32, 0, 32, 256); c.fillRect(0, i * 32, 256, 32); }
  c.fillStyle = 'rgba(120,20,24,0.35)'; for (let i = 0; i < 8; i += 2) for (let j = 0; j < 8; j += 2) c.fillRect(i * 32, j * 32, 32, 32);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2.4, 2.4); tex.anisotropy = 8;
  const terito = new THREE.MeshStandardMaterial({ name: 'viaszosvaszon', map: tex, roughness: 0.38, metalness: 0 });
  const cx = 1.01, cz = -0.54, h = 0.77;
  E.doboz(M.gerenda, cx, h - 0.03, cz, 2.02, 0.05, 1.08);
  for (const [lx, lz] of [[0.08, -0.08], [1.94, -0.08], [0.08, -1.0], [1.94, -1.0]]) E.doboz(M.gerenda, lx, (h - 0.05) / 2, lz, 0.07, h - 0.05, 0.07);
  E.doboz(M.gerenda, cx, 0.2, cz, 1.8, 0.06, 0.05);
  E.doboz(terito, cx, h + 0.003, cz, 2.12, 0.006, 1.18);
  for (const [lx, lz, w, d] of [[cx, 0.09, 2.12, 0.004], [cx, -1.17, 2.12, 0.004], [-0.05, cz, 0.004, 1.18], [2.07, cz, 0.004, 1.18]]) E.doboz(terito, lx, h - 0.1, lz, w, 0.2, d);
  const g = E.epit('asztal'); parent.add(g); return g;
}
