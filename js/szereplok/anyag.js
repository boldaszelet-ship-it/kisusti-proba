// Kisüsti v5 — a szereplők közös anyaga: sima árnyalású PBR (MeshStandardMaterial) eljárásos felületi részlettel.
// Egy anyag minden figurára (figuránként továbbra is 1 rajzhívás); a különbséget csúcsattribútumok hordozzák:
//   kp   (vec3) kötési helyzet méterben (a figura saját tere: talp y=0, előre +z) — a minták és a kopás koordinátája
//   kn   (vec3) kötési normál — a vetítés tengelye (elöl/oldalt/felül) és a csíkok oldala
//   jel  (vec3) x = anyagosztály (ANYAGOSZTALY), y = minta (MINTA), z = kopás 0..1
//   szin2 (vec3) a minta második színe (csík, virág, kocka)
// Textúra nincs: a szövés, kötés, farmer-köper, bőrpórus, hajszál és a kopás a fragment shaderben készül (dFdx/dFdy
// alapú domborítás), a távolsággal elhalványul (fwidth), így nincs moaré és nincs letöltendő kép.
import * as THREE from 'three';

/** anyagosztály → jel.x */
export const ANYAGOSZTALY = { bor: 0, pamut: 1, kotott: 2, farmer: 3, bor_cipo: 4, haj: 5, szem: 6, fem: 7, fenyvissza: 8, muanyag: 9, szovet: 10, gumi: 11, szemfeher: 12, flitter: 13 };
/** minta → jel.y */
export const MINTA = { nincs: 0, ketcsik: 1, virag: 2, kocka: 3, petty: 4, csik: 5, terep: 6, halszalka: 7, savok: 8 };

const VS_FEJ = /* glsl */`
attribute vec3 kp; attribute vec3 kn; attribute vec3 jel; attribute vec3 szin2;
varying vec3 vKp; varying vec3 vKn; varying vec3 vJel; varying vec3 vSzin2;
`;
const VS_TEST = /* glsl */`
vKp = kp; vKn = kn; vJel = jel; vSzin2 = szin2;
`;

const FS_FEJ = /* glsl */`
varying vec3 vKp; varying vec3 vKn; varying vec3 vJel; varying vec3 vSzin2;
float kH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float kH3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float kZaj(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(kH3(i), kH3(i + vec3(1,0,0)), f.x), mix(kH3(i + vec3(0,1,0)), kH3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(kH3(i + vec3(0,0,1)), kH3(i + vec3(1,0,1)), f.x), mix(kH3(i + vec3(0,1,1)), kH3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float kFbm(vec3 p){ return kZaj(p) * 0.55 + kZaj(p * 2.07) * 0.28 + kZaj(p * 4.13) * 0.17; }
// síkbeli koordináta a kötési normál fő tengelye szerint (elöl/hátul: xy, oldalt: zy, felül/alul: xz)
vec2 kSik(vec3 p, vec3 n){
  vec3 a = abs(n);
  if (a.y > a.x && a.y > a.z) return p.xz;
  return a.x > a.z ? vec2(p.z * sign(n.x), p.y) : vec2(p.x * sign(n.z), p.y);
}
// távolsági elhalványítás: f frekvenciájú minta (ciklus/m) — 1 közel, 0 ha egy ciklus < ~1,5 pixel
float kHalvany(vec3 p, float f){ float w = length(fwidth(p)) * f; return 1.0 - smoothstep(0.35, 0.8, w); }
vec3 kPerturb(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDir){
  vec3 vSigmaX = normalize(dFdx(surf_pos)); vec3 vSigmaY = normalize(dFdy(surf_pos));
  vec3 R1 = cross(vSigmaY, surf_norm); vec3 R2 = cross(surf_norm, vSigmaX);
  float fDet = dot(vSigmaX, R1) * faceDir;
  vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2);
  return normalize(abs(fDet) * surf_norm - vGrad);
}
float kMag = 0.0;      // domborítás magassága (m-ben értve, de csak a gradiens számít)
float kRough = 0.8; float kMetal = 0.0; vec3 kEmis = vec3(0.0); float kBor = 0.0;
`;

// a felület-részlet: a diffuseColor (csúcsszín) után fut
const FS_SZIN = /* glsl */`
{
  float osz = floor(vJel.x + 0.5), mnt = floor(vJel.y + 0.5), kop = vJel.z;
  vec3 p = vKp, n = normalize(vKn);
  vec2 s = kSik(p, n);
  vec3 c = diffuseColor.rgb;
  float lab = 1.0 - smoothstep(0.55, 0.75, p.y);           // láb-zóna (térd, sár)
  // ---------------------------------------------------- minták (a ruhára)
  if (mnt > 0.5) {
    float m = 0.0;
    if (mnt < 1.5) {                       // két oldalcsík (mackó, melegítő): a kötési normál kifelé-oldalra néz
      float ang = atan(n.z, n.x * sign(p.x + 1e-4));
      m = max(1.0 - smoothstep(0.05, 0.065, abs(ang - 0.11)), 1.0 - smoothstep(0.05, 0.065, abs(ang + 0.11)));
      m *= step(abs(n.y), 0.6) * step(0.0, cos(ang));
    } else if (mnt < 2.5) {                // virágos (otthonka): rácsban, cellánként elforgatott ötszirom
      vec2 q = s * 26.0; vec2 id = floor(q); vec2 f = fract(q) - 0.5;
      float r = kH(id); f += (vec2(kH(id + 3.1), kH(id + 7.7)) - 0.5) * 0.35;
      float a = atan(f.y, f.x) + r * 6.28; float d = length(f);
      float szirom = 0.22 + 0.09 * cos(a * 5.0);
      m = (1.0 - smoothstep(szirom - 0.03, szirom, d)) * step(0.25, r);
      float bibe = 1.0 - smoothstep(0.05, 0.07, d);
      c = mix(c, mix(vSzin2, vec3(0.95, 0.85, 0.4), bibe), m * kHalvany(p, 26.0));
      m = 0.0;
    } else if (mnt < 3.5) {                // kockás (flanel): két irányú csíkok, a metszésben sötétebb
      vec2 q = s * 7.0;
      float cx = smoothstep(0.42, 0.46, abs(fract(q.x) - 0.5)), cy = smoothstep(0.42, 0.46, abs(fract(q.y) - 0.5));
      float vx = 1.0 - smoothstep(0.08, 0.1, abs(fract(q.x * 3.0) - 0.5)), vy = 1.0 - smoothstep(0.08, 0.1, abs(fract(q.y * 3.0) - 0.5));
      float h = kHalvany(p, 21.0);
      c = mix(c, vSzin2, (max(cx, cy) * 0.55 + cx * cy * 0.35) * kHalvany(p, 7.0));
      c *= 1.0 - 0.1 * max(vx, vy) * h;
    } else if (mnt < 4.5) {                // pöttyös
      vec2 q = s * 30.0; q.x += floor(q.y) * 0.5; vec2 f = fract(q) - 0.5;
      m = 1.0 - smoothstep(0.17, 0.21, length(f));
      m *= kHalvany(p, 30.0);
    } else if (mnt < 5.5) {                // vízszintes csíkok
      m = smoothstep(0.35, 0.4, abs(fract(p.y * 14.0) - 0.5)) * kHalvany(p, 14.0);
    } else if (mnt < 6.5) {                // kitalált „határ-terep”: három foltszín, nagy foltok
      float t1 = kFbm(p * 7.0), t2 = kFbm(p * 9.0 + 13.0);
      c = mix(c, vSzin2, smoothstep(0.52, 0.56, t1));
      c = mix(c, c * 0.55, smoothstep(0.58, 0.62, t2));
    } else if (mnt > 7.5) {                // fényvisszaverő sávok (tűzoltókabát): mellen, a kabát alján, a karon
      float ax = abs(p.x);
      m = (1.0 - smoothstep(0.016, 0.022, abs(p.y - 1.22))) * step(ax, 0.3) + (1.0 - smoothstep(0.016, 0.022, abs(p.y - 0.76)))
        + (1.0 - smoothstep(0.016, 0.022, abs(ax - 0.5))) * step(1.3, p.y);
      m = min(m, 1.0); kEmis = vSzin2 * 0.25 * m;
    } else if (mnt < 7.5) {                // halszálka (öltöny, kabát): átlós V-sorok
      float v = abs(fract(s.x * 60.0) - 0.5); float l = fract(s.y * 120.0 + (v * 2.0) * sign(fract(s.x * 30.0) - 0.5));
      c *= 1.0 - 0.07 * smoothstep(0.4, 0.6, l) * kHalvany(p, 120.0);
    }
    c = mix(c, vSzin2, m);
  }
  // ---------------------------------------------------- anyagosztályok
  if (osz < 0.5) {                         // bőr: foltosság, pórus, pír az orron/arcon a csúcsszínben
    float f = kFbm(p * 38.0);
    c *= 0.94 + 0.12 * f;
    kMag = (kZaj(p * 900.0) - 0.5) * 0.00008 * kHalvany(p, 900.0) + (f - 0.5) * 0.0004;
    kRough = 0.52 + 0.12 * f; kBor = 1.0;
  } else if (osz < 1.5 || osz > 9.5 && osz < 10.5) {  // pamut / szövet: sima vászonkötés
    float fr = osz < 1.5 ? 420.0 : 700.0;
    vec2 q = s * fr; float w = sin(q.x * 6.2832) * sin(q.y * 6.2832);
    float h = kHalvany(p, fr);
    kMag = w * 0.00016 * h + (kFbm(p * 18.0) - 0.5) * 0.0012;
    c *= 0.96 + 0.08 * kFbm(p * 9.0);
    kRough = 0.88;
  } else if (osz < 2.5) {                  // kötött / velúr (mackó, pulóver): függőleges bordák, bolyhos
    vec2 q = s * vec2(220.0, 300.0);
    float bord = abs(sin(q.x * 3.1416));
    float h = kHalvany(p, 220.0);
    kMag = (bord * 0.00035 + (kZaj(p * 600.0) - 0.5) * 0.0001) * h + (kFbm(p * 14.0) - 0.5) * 0.0018;
    c *= 0.93 + 0.1 * kFbm(p * 11.0) + 0.04 * bord * h;
    kRough = 0.97;
  } else if (osz < 3.5) {                  // farmer / munkásvászon: köper (átlós) + kifakulás
    vec2 q = s * 380.0; float t = fract((q.x + q.y) * 0.5);
    float h = kHalvany(p, 380.0);
    kMag = (smoothstep(0.3, 0.5, t) - smoothstep(0.5, 0.7, t)) * 0.00015 * h + (kFbm(p * 16.0) - 0.5) * 0.0014;
    float fak = kFbm(p * 5.0 + 3.0);
    c = mix(c, c * 1.35 + 0.03, 0.25 * fak);
    kRough = 0.9;
  } else if (osz < 4.5) {                  // bőr cipő/öv: fényesebb, karcos, a csúcsokon kopott
    float f = kFbm(p * 60.0);
    kMag = (f - 0.5) * 0.0005;
    c *= 0.85 + 0.25 * f;
    kRough = 0.42 + 0.3 * kFbm(p * 25.0);
  } else if (osz < 5.5) {                  // haj: tincsek iránya függőleges (a fej körül), csillogó szálak
    float u = atan(p.x, p.z) * 0.12;
    float szal = kZaj(vec3(u * 900.0, p.y * 40.0, 0.0));
    float tincs = kZaj(vec3(u * 120.0, p.y * 8.0, 1.0));
    float h = kHalvany(p, 140.0);
    kMag = ((szal - 0.5) * 0.0004 * h + (tincs - 0.5) * 0.0012);
    c *= 0.8 + 0.35 * tincs + 0.12 * (szal - 0.5) * h;
    kRough = 0.5;
  } else if (osz < 6.5) {                  // szem (írisz): nedves
    kRough = 0.12;
  } else if (osz < 7.5) {                  // fém: gomb, jelvény, csat
    kRough = 0.32; kMetal = 0.5;
  } else if (osz < 8.5) {                  // fényvisszaverő csík: fénylik a szórt fényben is
    kRough = 0.35; kEmis = c * 0.28;
  } else if (osz < 9.5) {                  // műanyag (szemüvegkeret, kellék)
    kRough = 0.38;
  } else if (osz < 11.5) {                 // gumi (csizma, talp)
    kRough = 0.75; c *= 0.9 + 0.1 * kFbm(p * 30.0);
  } else if (osz < 12.5) {                 // szemfehér
    kRough = 0.2;
  } else {                                 // flitter (fellépő ruha): apró pikkelyek, matt alap — nem műanyag fény
    vec2 q = s * 260.0; q.x += floor(q.y) * 0.5; vec2 fq = fract(q) - 0.5;
    float pik = 1.0 - smoothstep(0.32, 0.42, length(fq));
    float h = kHalvany(p, 260.0);
    kMag = pik * 0.00018 * h + (kFbm(p * 16.0) - 0.5) * 0.0012;
    float cs = step(0.93, kH(floor(q) + 7.0)) * h;
    c *= 0.9 + 0.1 * pik * h; kRough = 0.72 - 0.25 * cs; kMetal = 0.15 + 0.35 * cs;
  }
  // M3b 2. kör: ruharedők a kötési helyzetből (T-póz: a kar az x mentén) — könyökhajlat, térdhajlat, a nadrág alja,
  // a derékon gyűrődő ing, és lágy, nagy esés mindenhol. Csak domborítás (normál), a színt nem bántja.
  if ((osz > 0.5 && osz < 3.5) || (osz > 9.5 && osz < 10.5) || osz > 12.5) {
    float ax = abs(p.x), zr = kZaj(p * 30.0) * 3.0;
    float ranc = exp(-pow((ax - 0.335) / 0.035, 2.0)) * step(1.3, p.y) * sin(ax * 260.0 + zr);
    float labz = step(ax, 0.25) * step(p.y, 0.95);
    ranc += labz * exp(-pow((p.y - 0.5) / 0.05, 2.0)) * sin(p.y * 220.0 + zr);
    ranc += labz * (1.0 - smoothstep(0.08, 0.2, p.y)) * sin(p.y * 160.0 + zr * 0.8);
    ranc += exp(-pow((p.y - 1.02) / 0.05, 2.0)) * step(ax, 0.25) * sin(atan(p.x, p.z - 0.04) * 22.0 + zr) * 0.8;
    ranc += (kFbm(p * vec3(14.0, 5.0, 14.0)) - 0.5) * 1.4;
    kMag += ranc * 0.0011 * kHalvany(p, 40.0);
  }
  // ---------------------------------------------------- kopás (ruhán): sár a lábon, kifakult térd/könyök, foltok
  if ((osz > 0.5 && osz < 4.5) || (osz > 9.5 && osz < 11.5)) {
    float sar = (1.0 - smoothstep(0.02, 0.10 + 0.22 * kop, p.y)) * (0.4 + 0.6 * kFbm(p * 40.0));
    c = mix(c, vec3(0.24, 0.19, 0.13), sar * (0.25 + 0.6 * kop));
    // térd (elöl, ~0,45–0,55 m) és ülep: kifényesedett / kifakult
    float terd = exp(-pow((p.y - 0.5) / 0.07, 2.0)) * smoothstep(0.0, 0.6, n.z);
    float ulep = exp(-pow((p.y - 0.86) / 0.08, 2.0)) * smoothstep(0.0, 0.6, -n.z) * lab;
    c = mix(c, c * 1.25 + 0.05, (terd + ulep * 0.7) * kop * 0.7);
    // szennyfoltok
    float folt = smoothstep(0.66, 0.72, kFbm(p * 9.0 + floor(vJel.z * 17.0)));
    c = mix(c, c * 0.6 + vec3(0.04, 0.03, 0.0), folt * kop * 0.55);
    // általános kifakulás és por
    c = mix(c, vec3(dot(c, vec3(0.3, 0.55, 0.15))) * 1.05, 0.22 * kop);
  }
  diffuseColor.rgb = c;
}
`;

const FS_ROUGH = /* glsl */`
#include <roughnessmap_fragment>
roughnessFactor = kRough;
`;
const FS_METAL = /* glsl */`
#include <metalnessmap_fragment>
metalnessFactor = kMetal;
`;
const FS_NORMAL = /* glsl */`
#include <normal_fragment_maps>
normal = kPerturb(-vViewPosition, normal, vec2(dFdx(kMag), dFdy(kMag)) * 1.0, faceDirection);
`;
// bőr: olcsó bőr alatti szórás (a terminátornál vöröses „wrap” fény) és puha peremfény (pihe) — MeshPhysical nélkül
const FS_FENY = /* glsl */`
#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
if (kBor > 0.5) {
  float nl = dot(normal, directionalLights[0].direction);
  float wrap = max(0.0, (nl + 0.5) / 1.5) - max(0.0, nl);
  reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * vec3(0.9, 0.34, 0.22) * wrap * 0.55;
  float pihe = pow(1.0 - saturate(dot(normal, geometryViewDir)), 3.0);
  reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(1.0, 0.72, 0.6) * pihe * 0.22;
}
#endif
`;
const FS_EMIS = /* glsl */`
#include <emissivemap_fragment>
totalEmissiveRadiance += kEmis;
`;

/** A közös anyag (egy példány). Árnyékhoz a three a saját mélységanyagát használja (bőrözve), ez nem kell külön. */
export function szereploAnyag() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });
  m.side = THREE.FrontSide;
  m.name = 'szereplo_v5';
  m.defines = { PEREM: '' };   // G (2026-12-10): peremfény és enyhe kontúr (grafika/anyagok.js)
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + VS_FEJ)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VS_TEST);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FS_FEJ)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + FS_SZIN)
      .replace('#include <roughnessmap_fragment>', FS_ROUGH)
      .replace('#include <metalnessmap_fragment>', FS_METAL)
      .replace('#include <normal_fragment_maps>', FS_NORMAL)
      .replace('#include <emissivemap_fragment>', FS_EMIS)
      .replace('#include <lights_fragment_end>', FS_FENY);
  };
  m.customProgramCacheKey = () => 'szereplo_v5_2';
  return m;
}
