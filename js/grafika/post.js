// Kisüsti — utófeldolgozás egyetlen jelenetpasszra építve (WebGL2, three r186).
// Miért nem az addonok GTAOPass/SAOPass-a: azok normál-passzt is rajzolnak, ami ezen a világon (~2 M háromszög,
// 300+ rajzhívás) még egy teljes jelenetrajzolás. Itt a környezeti takarás a mélységpufferből készül
// (normál a mélység szomszédaiból), fél felbontásban, ezért a költsége a felbontással arányos, nem a jelenettel.
//
// Lánc: jelenet → HDR (HalfFloat, magason 4× MSAA, mélységtextúrával)
//       → AO (fél felbontás, Alchemy-féle becslés, 4×4 átlapolt zaj) → mélységérzékeny elmosás
//       → bloom (küszöb + kettős szűrő: 5 lefelé, 5 felfelé lépés)
//       → kompozit (AO, bloom, napfény-szórás a párában, expozíció, fehéregyensúly, ACES, kontraszt,
//         telítettség, árnyék/csúcsfény tónus, vignetta, dither) → [FXAA] → képernyő
import * as THREE from 'three';

const LUT_URL = new URL('../../textures/max/lut/kisusti_lut.png', import.meta.url).href;
const VERT = `out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

function anyag(frag, uniforms, defines = {}) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: frag, uniforms, defines,
    depthTest: false, depthWrite: false, blending: THREE.NoBlending,
  });
}

// ---------------------------------------------------------------- AO (mélységből)
// 1. lineáris mélység fél felbontásban (R32F, legközelebbi szűrés): a mintavétel így 4× kevesebb texelt jár be,
//    és a nézeti pozíció mátrixszorzás nélkül áll elő (mérve: a teljes felbontású mélységből mintázó első
//    változat 7,5 ms GPU volt a faluban — a távoli minták szétverték a textúra-gyorsítótárat).
const LINZ_FRAG = `precision highp float;
in vec2 vUv; out vec4 outC;
uniform sampler2D tDepth; uniform float cameraNear, cameraFar;
void main(){
  float d = texture(tDepth, vUv).x;
  float z = d * 2.0 - 1.0;
  float lz = 2.0 * cameraNear * cameraFar / (cameraFar + cameraNear - z * (cameraFar - cameraNear));
  outC = vec4(d >= 0.99999 ? 1e5 : lz, 0.0, 0.0, 1.0);
}`;
// 2. Alchemy-féle becslés: aranyszög-spirál, 4×4 átlapolt zajjal forgatva; normál a szomszéd-mélységekből
const AO_FRAG = `precision highp float;
in vec2 vUv; out vec4 outC;
uniform sampler2D tLin; uniform vec2 texel, projXY; uniform float radius, projScale, intensity, maxDist;
// a z a texel közepéről jön (legközelebbi szűrés), ezért az xy-t is a texel közepéből kell számolni — különben a sík
// lépcsőzetesnek látszik, és a talajon vízszintes AO-csíkok futnak (mérve, 01/02 képpár, első változat)
vec3 viewPos(vec2 uv){ uv = (floor(uv / texel) + 0.5) * texel; float z = texture(tLin, uv).x; return vec3((uv * 2.0 - 1.0) * projXY * z, -z); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main(){
  vec3 P = viewPos(vUv);
  float dist = -P.z;
  if (dist > maxDist) { outC = vec4(1.0); return; }
  vec3 pr = viewPos(vUv + vec2(texel.x, 0.0)), pl = viewPos(vUv - vec2(texel.x, 0.0));
  vec3 pu = viewPos(vUv + vec2(0.0, texel.y)), pd = viewPos(vUv - vec2(0.0, texel.y));
  vec3 dx = abs(pr.z - P.z) < abs(P.z - pl.z) ? pr - P : P - pl;
  vec3 dy = abs(pu.z - P.z) < abs(P.z - pd.z) ? pu - P : P - pd;
  vec3 N = normalize(cross(dx, dy));
  float rS = min(radius * projScale / dist, 48.0);   // a világ-sugár pixelben (felülről vágva: gyorsítótár)
  float ang = ign(gl_FragCoord.xy) * 6.2831853, sum = 0.0;
  float bias = 0.004 * dist + 0.02, r2 = radius * radius;
  for (int i = 0; i < SAMPLES; i++) {
    float t = (float(i) + 0.5) / float(SAMPLES);
    float a = ang + float(i) * 2.3999632;
    vec3 v = viewPos(vUv + vec2(cos(a), sin(a)) * rS * sqrt(t) * texel) - P;
    float vv = dot(v, v);
    // szögküszöb (sin 17° ≈ 0,3): a terep 2 m-es rácsának enyhe gyűrődése nem takarás (különben sorokban csíkoz)
    sum += max(0.0, dot(v, N) - 0.3 * sqrt(vv) - bias) / (vv + 0.02) * (1.0 - smoothstep(r2 * 0.6, r2 * 1.6, vv));
  }
  float ao = max(0.38, 1.0 - 2.0 * intensity * sum / float(SAMPLES));   // padló: a sűrű fű és a vékony tárgy ne feketedjen
  ao = mix(ao, 1.0, smoothstep(maxDist * 0.6, maxDist, dist));
  outC = vec4(ao, ao, ao, 1.0);
}`;

const BLUR_FRAG = `precision highp float;
in vec2 vUv; out vec4 outC;
uniform sampler2D tAO, tLin; uniform vec2 texel;
void main(){
  float z0 = texture(tLin, vUv).x, s = 0.0, w = 0.0;
  for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) {
    vec2 uv = vUv + (vec2(x, y) + 0.5) * texel;
    float k = max(0.0, 1.0 - abs(texture(tLin, uv).x - z0) / (0.04 * z0 + 0.05));
    s += texture(tAO, uv).x * k; w += k;
  }
  float ao = w > 0.001 ? s / w : 1.0;
  outC = vec4(ao, ao, ao, 1.0);
}`;

// ---------------------------------------------------------------- bloom
const PREFILTER_FRAG = `precision highp float;
in vec2 vUv; out vec4 outC;
uniform sampler2D tSrc; uniform vec2 texel; uniform float threshold, knee;
vec3 s(vec2 o){ return texture(tSrc, vUv + o * texel).rgb; }
void main(){
  // 4 mintás doboz (lefelé mintavétel) + puha küszöb; a fényerő-súlyozás eltünteti a villódzó egyes pixeleket
  vec3 a = s(vec2(-1,-1)), b = s(vec2(1,-1)), c = s(vec2(-1,1)), d = s(vec2(1,1));
  vec4 w = 1.0 / (1.0 + vec4(dot(a, vec3(0.2126,0.7152,0.0722)), dot(b, vec3(0.2126,0.7152,0.0722)), dot(c, vec3(0.2126,0.7152,0.0722)), dot(d, vec3(0.2126,0.7152,0.0722))));
  vec3 col = (a * w.x + b * w.y + c * w.z + d * w.w) / (w.x + w.y + w.z + w.w);
  col = min(col, vec3(40.0));
  float br = max(col.r, max(col.g, col.b));
  float rq = clamp(br - threshold + knee, 0.0, 2.0 * knee); rq = rq * rq / (4.0 * knee + 1e-4);
  float k = max(rq, br - threshold) / max(br, 1e-4);
  outC = vec4(col * k, 1.0);
}`;
const DOWN_FRAG = `precision highp float;
in vec2 vUv; out vec4 outC; uniform sampler2D tSrc; uniform vec2 texel;
void main(){
  vec3 c = texture(tSrc, vUv).rgb * 4.0;
  c += texture(tSrc, vUv + vec2(-1,-1) * texel).rgb + texture(tSrc, vUv + vec2(1,-1) * texel).rgb;
  c += texture(tSrc, vUv + vec2(-1,1) * texel).rgb + texture(tSrc, vUv + vec2(1,1) * texel).rgb;
  outC = vec4(c / 8.0, 1.0);
}`;
const UP_FRAG = `precision highp float;
in vec2 vUv; out vec4 outC; uniform sampler2D tSrc, tPrev; uniform vec2 texel; uniform float mixK;
void main(){
  vec3 c = vec3(0.0);
  c += texture(tSrc, vUv + vec2(-2, 0) * texel).rgb + texture(tSrc, vUv + vec2(2, 0) * texel).rgb;
  c += texture(tSrc, vUv + vec2(0, -2) * texel).rgb + texture(tSrc, vUv + vec2(0, 2) * texel).rgb;
  c += (texture(tSrc, vUv + vec2(-1, -1) * texel).rgb + texture(tSrc, vUv + vec2(1, -1) * texel).rgb
     + texture(tSrc, vUv + vec2(-1, 1) * texel).rgb + texture(tSrc, vUv + vec2(1, 1) * texel).rgb) * 2.0;
  outC = vec4(texture(tPrev, vUv).rgb + c / 12.0 * mixK, 1.0);
}`;

// ---------------------------------------------------------------- napsugár (2026-11-28, látvány-átdolgozás)
// Képtérbeli fénycsóva a nap felé: negyed felbontáson 1. maszk (csak az ég pixelei, a nap köré súlyozva, a felhő és a
// lomb így magától kitakar), 2. sugárirányú elmosás a nap képpontja felé (24 minta, lecsengéssel). A kompozit a nap
// színével adja hozzá; az erősséget a napszak (szin.js „sugar”) és a nap képernyő-helyzete adja.
const SUGAR_MASZK_FRAG = `precision highp float;
in vec2 vUv; out vec4 outC;
uniform sampler2D tSrc, tDepth; uniform vec2 sunUv, aspect;
void main(){
  float d = texture(tDepth, vUv).x;
  vec3 c = min(texture(tSrc, vUv).rgb, vec3(6.0));
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  vec2 q = (vUv - sunUv) * aspect;
  float m = step(0.99999, d) * l * exp(-dot(q, q) * 5.0);
  outC = vec4(m, m, m, 1.0);
}`;
const SUGAR_FRAG = `precision highp float;
in vec2 vUv; out vec4 outC;
uniform sampler2D tSrc; uniform vec2 sunUv;
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main(){
  vec2 dt = (sunUv - vUv) / 24.0 * 0.92;
  vec2 uv = vUv + dt * ign(gl_FragCoord.xy);
  float s = 0.0, w = 1.0;
  for (int i = 0; i < 24; i++) { s += texture(tSrc, uv).x * w; w *= 0.955; uv += dt; }
  s /= 12.0;
  outC = vec4(s, s, s, 1.0);
}`;

// ---------------------------------------------------------------- kompozit
const COMP_FRAG = `precision highp float;
in vec2 vUv; out vec4 outC;
uniform sampler2D tScene, tAO, tBloom, tDepth, tSugar; uniform float sugarK;
uniform float aoK, bloomK, exposure, contrast, saturation, vignette, grain, ido, szorasK;
uniform vec3 wb, shadowTint, highTint, lift;
uniform mat4 projInv, camWorld; uniform vec3 sunDir, sunCol; uniform float cameraNear, cameraFar;
vec3 kRRTFit(vec3 v){ vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
vec3 aces(vec3 c){
  const mat3 i = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 o = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  c *= 1.0 / 0.6; c = i * c; c = kRRTFit(c); c = o * c; return clamp(c, 0.0, 1.0);
}
vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
#ifdef LUT
//__LUT__
#endif
#ifdef DOF
uniform sampler2D tDof; uniform float dofMix;
#endif
void main(){
  vec3 c = texture(tScene, vUv).rgb;
  float d = texture(tDepth, vUv).x;
  float dofA = 0.0;
  #ifdef DOF
    if (dofMix > 0.001) { vec4 db = texture(tDof, vUv); dofA = smoothstep(0.08, 0.5, db.a) * dofMix; c = mix(c, db.rgb, dofA); }
  #endif
  #ifdef AO
    float ao = texture(tAO, vUv).x;
    float lum0 = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c *= mix(1.0, ao, aoK * (1.0 - smoothstep(1.2, 3.0, lum0)) * (1.0 - dofA));   // a világító felület (ablak, izzó) nem sötétül
  #endif
  // napfény-szórás a párában: a nap felé néző, távoli rész felizzik (aranyóra, hajnal)
  {
    vec4 vp = projInv * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); vp.xyz /= vp.w;
    vec3 dir = normalize((camWorld * vec4(vp.xyz, 0.0)).xyz);
    float dist = d >= 0.99999 ? 4000.0 : length(vp.xyz);
    float mie = pow(max(dot(dir, sunDir), 0.0), 6.0);
    c += sunCol * mie * szorasK * (1.0 - exp(-dist * 0.0011));
  }
  #ifdef BLOOM
    c += texture(tBloom, vUv).rgb * bloomK;
  #endif
  #ifdef SUGAR
    c += sunCol * texture(tSugar, vUv).x * sugarK;
  #endif
  c *= exposure * wb;
  c = aces(c);
  // osztott tónus: árnyék hűvösebb / melegebb, csúcsfény a napszak színe felé
  float L = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c *= mix(shadowTint, highTint, smoothstep(0.05, 0.75, L));
  c = c + lift * (1.0 - c);
  c = clamp((c - 0.5) * contrast + 0.5 + (contrast - 1.0) * 0.06, 0.0, 1.0);
  L = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = clamp(mix(vec3(L), c, saturation), 0.0, 1.0);
  vec2 q = vUv - 0.5; q.x *= 1.15;
  c *= 1.0 - vignette * smoothstep(0.25, 0.85, dot(q, q) * 2.2);
  c = srgb(c);
  #ifdef LUT
    // M3a: színkorrekciós LUT (kijelző-térben, 3 × 32³: nyár / aranyóra / éj, a nap magassága szerint keverve)
    c = mix(c, lutMinta(c, lutW), lutK);
  #endif
  #ifdef SZEMCSE
    // M3a: filmszemcse — képkockánként új, a középtónusban a legerősebb (a csúcsfény és a mély árnyék tiszta marad)
    { float sL = dot(c, vec3(0.299, 0.587, 0.114));
      float n = ign(gl_FragCoord.xy * 1.37 + fract(ido * 13.1) * 97.0) + ign(gl_FragCoord.yx * 0.91 + fract(ido * 5.3) * 53.0) - 1.0;
      c += n * szemcseK * (sL * (1.0 - sL) * 4.0) * vec3(1.0, 0.97, 0.94); }
  #endif
  c += (ign(gl_FragCoord.xy + fract(ido * 7.0) * 61.0) - 0.5) * grain;   // dither: az ég átmenete nem sávosodik
  outC = vec4(c, 1.0);
}`;

// M3a: 3D-LUT mintavétel egy 1024×96-os csíkból (3 sor × 32 szelet, szelet = kék; tools/asset_lut.py), kézi trilineáris
const LUT_GLSL = `
uniform sampler2D tLut; uniform vec3 lutW; uniform float lutK, szemcseK;
vec3 lutSor(vec3 c, float sor){
  c = clamp(c, 0.0, 1.0) * 31.0;
  float b0 = floor(c.b), b1 = min(b0 + 1.0, 31.0), fb = c.b - b0;
  vec2 xy = vec2((c.r + 0.5) / 1024.0, (c.g + 0.5 + sor * 32.0) / 96.0);
  vec3 a = texture(tLut, xy + vec2(b0 / 32.0, 0.0)).rgb, b = texture(tLut, xy + vec2(b1 / 32.0, 0.0)).rgb;
  return mix(a, b, fb);
}
vec3 lutMinta(vec3 c, vec3 w){
  vec3 o = vec3(0.0);
  if (w.x > 0.001) o += lutSor(c, 0.0) * w.x;
  if (w.y > 0.001) o += lutSor(c, 1.0) * w.y;
  if (w.z > 0.001) o += lutSor(c, 2.0) * w.z;
  return o / max(w.x + w.y + w.z, 1e-3);
}`;

// ---------------------------------------------------------------- mélységélesség (M3a, csak átvezetőben)
// 1. fókusz: 1×1-es célba a kép közepének 9 lineáris mélységéből a középső kettő átlaga, időben simítva (két 1×1-es cél
//    felváltva) — vágásnál fél mp alatt áll be, svenkben nem ugrál. 2. elmosás: fél felbontáson 24 mintás aranyszög-korong,
//    a mintát a SAJÁT szóródási köre súlyozza (az éles előtér nem folyik szét a háttérre). 3. a kompozit a szóródási kör
//    szerint kever. Költség csak akkor, ha dofK > 0 (átvezető): ~0,6 ms GPU a fél felbontáson (mérés: tools/asset_meres.py).
const LINZ = `float linz(float d){ float z = d * 2.0 - 1.0; return 2.0 * cameraNear * cameraFar / (cameraFar + cameraNear - z * (cameraFar - cameraNear)); }`;
const FOKUSZ_FRAG = `precision highp float;
in vec2 vUv; out vec4 outC;
uniform sampler2D tDepth, tPrev; uniform float cameraNear, cameraFar, simit;
${LINZ}
void main(){
  float m[9]; int k = 0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { m[k] = min(linz(texture(tDepth, vec2(0.5) + vec2(x, y) * vec2(0.06, 0.08)).x), 400.0); k++; }
  for (int i = 0; i < 9; i++) for (int j = 0; j < 8; j++) if (m[j] > m[j + 1]) { float t = m[j]; m[j] = m[j + 1]; m[j + 1] = t; }
  float f = (m[3] + m[4]) * 0.5;   // a közép kicsit előre húzva: a szereplő (előtér) nyer a mögötte lévő fal ellen
  float p = texture(tPrev, vec2(0.5)).x;
  outC = vec4(p <= 0.0 ? f : mix(p, f, simit), 0.0, 0.0, 1.0);
}`;
const DOF_FRAG = `precision highp float;
in vec2 vUv; out vec4 outC;
uniform sampler2D tScene, tDepth, tFok; uniform vec2 texel; uniform float cameraNear, cameraFar, dofK, dofMax, aspect;
${LINZ}
float coc(float z, float f){ return clamp(abs(z - f) / max(z, 0.1) * dofK * 2.2, 0.0, 1.0); }
void main(){
  float f = texture(tFok, vec2(0.5)).x;
  float z0 = linz(texture(tDepth, vUv).x), c0 = coc(z0, f);
  vec3 s = texture(tScene, vUv).rgb; float w = 1.0;
  for (int i = 0; i < 24; i++) {
    float t = (float(i) + 0.5) / 24.0, a = float(i) * 2.3999632;
    vec2 o = vec2(cos(a) / aspect, sin(a)) * sqrt(t) * dofMax;
    vec2 uv = vUv + o;
    float zi = linz(texture(tDepth, uv).x), ci = coc(zi, f);
    // a minta akkor számít, ha a saját köre elér idáig; a mögöttünk (távolabb) lévő éles minta nem folyik ránk
    float r = sqrt(t), wi = smoothstep(r - 0.15, r, ci) * (zi < z0 ? 1.0 : smoothstep(r - 0.15, r, c0) * 0.9 + 0.1);
    s += min(texture(tScene, uv).rgb, vec3(16.0)) * wi; w += wi;
  }
  outC = vec4(s / w, c0);
}`;

// FXAA 3.11 (konzol-változat, egyszerűsített) — a tónusleképezett, sRGB képen fut
const FXAA_FRAG = `precision highp float;
in vec2 vUv; out vec4 outC; uniform sampler2D tSrc; uniform vec2 texel;
#ifdef MBLUR
uniform sampler2D tDepth; uniform mat4 projInv, camWorld, prevVP; uniform float mblurK;
#endif
float lu(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
void main(){
  vec3 rgbNW = texture(tSrc, vUv + vec2(-1.0, -1.0) * texel).rgb, rgbNE = texture(tSrc, vUv + vec2(1.0, -1.0) * texel).rgb;
  vec3 rgbSW = texture(tSrc, vUv + vec2(-1.0, 1.0) * texel).rgb, rgbSE = texture(tSrc, vUv + vec2(1.0, 1.0) * texel).rgb;
  vec3 rgbM = texture(tSrc, vUv).rgb;
  float lNW = lu(rgbNW), lNE = lu(rgbNE), lSW = lu(rgbSW), lSE = lu(rgbSE), lM = lu(rgbM);
  float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE))), lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
  vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), ((lNW + lSW) - (lNE + lSE)));
  float red = max((lNW + lNE + lSW + lSE) * 0.25 * 0.125, 1.0 / 128.0);
  float rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + red);
  dir = clamp(dir * rcp, -8.0, 8.0) * texel;
  vec3 A = 0.5 * (texture(tSrc, vUv + dir * (1.0 / 3.0 - 0.5)).rgb + texture(tSrc, vUv + dir * (2.0 / 3.0 - 0.5)).rgb);
  vec3 B = A * 0.5 + 0.25 * (texture(tSrc, vUv + dir * -0.5).rgb + texture(tSrc, vUv + dir * 0.5).rgb);
  float lB = lu(B);
  outC = vec4((lB < lMin || lB > lMax) ? A : B, 1.0);
  #ifdef ELES
    // stilizált élesítés (2026-11-28): a szomszéd-átlagtól való eltérés felerősítve, fényerő-határolva (glória nélkül)
    vec3 atl = (rgbNW + rgbNE + rgbSW + rgbSE) * 0.25;
    outC.rgb = clamp(outC.rgb + clamp(outC.rgb - atl, -0.06, 0.06) * ELES, 0.0, 1.0);
  #endif
  #ifdef MBLUR
    // G (2026-12-10): kamera-mozgási elmosás vezetés közben — a pixel világpontja (mélységből) az előző képkocka
    // kamerájával visszavetítve adja a sebességet; a közeli rész (a saját jármű, 9 m-en belül) nem mosódik
    if (mblurK > 0.001) {
      float d = texture(tDepth, vUv).x;
      vec4 vp = projInv * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); vp.xyz /= vp.w;
      vec4 pc = prevVP * (camWorld * vec4(vp.xyz, 1.0));
      vec2 vel = (vUv - (pc.xy / pc.w * 0.5 + 0.5)) * mblurK * smoothstep(9.0, 18.0, length(vp.xyz));
      float L = length(vel); if (L > 0.03) vel *= 0.03 / L;
      if (L > 0.0015) {
        vec3 acc = outC.rgb;
        for (int i = 1; i <= 6; i++) acc += texture(tSrc, vUv - vel * (float(i) / 6.0 - 0.5)).rgb;
        outC.rgb = acc / 7.0;
      }
    }
  #endif
}`;

/** Utófeldolgozó lánc. o: {msaa, ao, aoMinta, bloom, fxaa, felbontas (ao-skála)} */
export class Post {
  constructor(renderer, o) {
    this.r = renderer; this.o = o;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); this.quad.frustumCulled = false;
    this.qScene = new THREE.Scene(); this.qScene.add(this.quad); this.qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const sz = renderer.getDrawingBufferSize(new THREE.Vector2());
    this.w = sz.x; this.h = sz.y;
    this.sceneRT = new THREE.WebGLRenderTarget(this.w, this.h, { type: THREE.HalfFloatType, samples: o.msaa ? 4 : 0, depthBuffer: true });
    // v5c: R11G11B10F (32 bit/pixel, alfa nélkül) a 64 bites RGBA16F helyett — a jelenetpassz írása és a bloom/kompozit
    // olvasása fele akkora sávszélesség (TBDR-en a csempe kiírása); az alfát a lánc nem használja
    if (o.r11) { this.sceneRT.texture.internalFormat = 'R11F_G11F_B10F'; this.sceneRT.texture.format = THREE.RGBFormat; }
    this.sceneRT.depthTexture = new THREE.DepthTexture(this.w, this.h, THREE.UnsignedIntType);   // 24 bit: a 32 bites lebegőpontos mérve +4 ms AO-t adott, csíkot nem javított
    const half = (f = THREE.UnsignedByteType) => new THREE.WebGLRenderTarget(1, 1, { type: f, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.aoRT = half(); this.aoRT2 = half();
    this.linRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.FloatType, format: THREE.RedFormat, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.mips = []; this.ups = [];
    for (let i = 0; i < 5; i++) { this.mips.push(half(THREE.HalfFloatType)); this.ups.push(half(THREE.HalfFloatType)); }
    this.ldrRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.UnsignedByteType, depthBuffer: false });
    this.u = {
      tScene: { value: this.sceneRT.texture }, tDepth: { value: this.sceneRT.depthTexture }, tAO: { value: this.aoRT2.texture }, tBloom: { value: null },
      aoK: { value: 1 }, bloomK: { value: 0.12 }, exposure: { value: 1 }, contrast: { value: 1.05 }, saturation: { value: 1.05 }, vignette: { value: 0.22 },
      grain: { value: 1.6 / 255 }, ido: { value: 0 }, szorasK: { value: 0 }, wb: { value: new THREE.Vector3(1, 1, 1) },
      shadowTint: { value: new THREE.Vector3(1, 1, 1) }, highTint: { value: new THREE.Vector3(1, 1, 1) }, lift: { value: new THREE.Vector3() },
      projInv: { value: new THREE.Matrix4() }, camWorld: { value: new THREE.Matrix4() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Vector3() },
      cameraNear: { value: 0.1 }, cameraFar: { value: 2000 }, tSugar: { value: null }, sugarK: { value: 0 },
    };
    this.sugarAlap = 0;   // a Grafika napszakonként állítja (szin.js „sugar” × a nap ereje)
    this.bloomSzorzo = o.bloomNegyed ? 1.25 : 1;   // a kimaradó legfinomabb szint energiája (5 helyett 4 szint összege)
    // M3a: LUT, filmszemcse, mélységélesség (preset-kapcsolók: o.lut, o.szemcse, o.dof)
    Object.assign(this.u, { tLut: { value: null }, lutW: { value: new THREE.Vector3(1, 0, 0) }, lutK: { value: o.lut ?? 0 }, szemcseK: { value: o.szemcse ?? 0 },
      tDof: { value: null }, dofMix: { value: 0 } });
    if (o.lut) {
      const t = new THREE.TextureLoader().load(LUT_URL, () => { this.lutKesz = true; });
      t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace;
      this.u.tLut.value = t;
    }
    this.mComp = anyag(COMP_FRAG.replace('//__LUT__', LUT_GLSL), this.u, { ...(o.ao ? { AO: 1 } : {}), ...(o.bloom ? { BLOOM: 1 } : {}), ...(o.sugar ? { SUGAR: 1 } : {}),
      ...(o.lut ? { LUT: 1 } : {}), ...(o.szemcse ? { SZEMCSE: 1 } : {}), ...(o.dof ? { DOF: 1 } : {}) });
    this.dofCel = 0; this.dofK = 0;
    if (o.dof) {
      const f1 = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.FloatType, format: THREE.RedFormat, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      this.fokRT = [f1(), f1()]; this.fokI = 0;
      this.dofRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      this.mFok = anyag(FOKUSZ_FRAG, { tDepth: this.u.tDepth, tPrev: { value: null }, cameraNear: this.u.cameraNear, cameraFar: this.u.cameraFar, simit: { value: 0.12 } });
      this.mDof = anyag(DOF_FRAG, { tScene: { value: this.sceneRT.texture }, tDepth: this.u.tDepth, tFok: { value: null }, texel: { value: new THREE.Vector2() },
        cameraNear: this.u.cameraNear, cameraFar: this.u.cameraFar, dofK: { value: 0 }, dofMax: { value: 0.012 }, aspect: { value: 1 } });
      this.u.tDof.value = this.dofRT.texture;
    }
    const U = this.u;
    this.mLin = anyag(LINZ_FRAG, { tDepth: U.tDepth, cameraNear: U.cameraNear, cameraFar: U.cameraFar });
    this.mAO = anyag(AO_FRAG, { tLin: { value: this.linRT.texture }, texel: { value: new THREE.Vector2() }, projXY: { value: new THREE.Vector2(1, 1) }, radius: { value: 1.1 }, projScale: { value: 500 }, intensity: { value: 1.1 }, maxDist: { value: 110 } }, { SAMPLES: o.aoMinta || 8 });
    this.mBlur = anyag(BLUR_FRAG, { tAO: { value: this.aoRT.texture }, tLin: { value: this.linRT.texture }, texel: { value: new THREE.Vector2() } });
    this.mPre = anyag(PREFILTER_FRAG, { tSrc: { value: this.sceneRT.texture }, texel: { value: new THREE.Vector2() }, threshold: { value: 1.6 }, knee: { value: 0.6 } });
    this.mDown = anyag(DOWN_FRAG, { tSrc: { value: null }, texel: { value: new THREE.Vector2() } });
    this.mUp = anyag(UP_FRAG, { tSrc: { value: null }, tPrev: { value: null }, texel: { value: new THREE.Vector2() }, mixK: { value: 1 } });
    this.mblurK = 0; this.prevVP = new THREE.Matrix4(); this._vp = new THREE.Matrix4(); this._pp = null;
    this.mFxaa = anyag(FXAA_FRAG, { tSrc: { value: this.ldrRT.texture }, texel: { value: new THREE.Vector2() },
      ...(o.mblur ? { tDepth: U.tDepth, projInv: U.projInv, camWorld: U.camWorld, prevVP: { value: this.prevVP }, mblurK: { value: 0 } } : {}) },
      { ...(o.eles ? { ELES: o.eles.toFixed(2) } : {}), ...(o.mblur ? { MBLUR: 1 } : {}) });
    if (o.sugar) {
      const q = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.UnsignedByteType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      this.sugRT = q(); this.sugRT2 = q(); U.tSugar.value = this.sugRT2.texture;
      this.sunUv = new THREE.Vector2(0.5, 2); this._sv = new THREE.Vector3();
      this.mSugM = anyag(SUGAR_MASZK_FRAG, { tSrc: { value: this.sceneRT.texture }, tDepth: U.tDepth, sunUv: { value: this.sunUv }, aspect: { value: new THREE.Vector2(1, 1) } });
      this.mSug = anyag(SUGAR_FRAG, { tSrc: { value: this.sugRT.texture }, sunUv: { value: this.sunUv } });
    }
    this.setSize(this.w, this.h);
  }
  setSize(w, h) {
    this.w = w; this.h = h;
    this.sceneRT.setSize(w, h);
    const hw = Math.max(1, Math.round(w / 2)), hh = Math.max(1, Math.round(h / 2));
    this.aoRT.setSize(hw, hh); this.aoRT2.setSize(hw, hh); this.linRT.setSize(hw, hh);
    this.mAO.uniforms.texel.value.set(1 / hw, 1 / hh); this.mBlur.uniforms.texel.value.set(1 / hw, 1 / hh);
    // v5c (bloomNegyed): a piramis negyed felbontásról indul, 4 szinttel (1/4 … 1/32 — a legszélesebb szint ugyanaz):
    // a prefilter 4 bilineáris mintája így pontosan a 4×4-es forrásblokkot fedi; 2 passz és a két legnagyobb cél elmarad
    let mw = this.o.bloomNegyed ? Math.max(1, Math.round(w / 4)) : hw, mh = this.o.bloomNegyed ? Math.max(1, Math.round(h / 4)) : hh;
    for (let i = 0; i < 5; i++) { this.mips[i].setSize(mw, mh); this.ups[i].setSize(mw, mh); mw = Math.max(1, mw >> 1); mh = Math.max(1, mh >> 1); }
    this.mPre.uniforms.texel.value.set(1 / w, 1 / h);
    this.ldrRT.setSize(w, h); this.mFxaa.uniforms.texel.value.set(1 / w, 1 / h);
    if (this.dofRT) { this.dofRT.setSize(hw, hh); this.mDof.uniforms.texel.value.set(1 / hw, 1 / hh); this.mDof.uniforms.aspect.value = w / h; }
    if (this.sugRT) { const qw = Math.max(1, Math.round(w / 4)), qh = Math.max(1, Math.round(h / 4)); this.sugRT.setSize(qw, qh); this.sugRT2.setSize(qw, qh); this.mSugM.uniforms.aspect.value.set(w / h, 1); }
  }
  pass(m, target) { this.quad.material = m; this.r.setRenderTarget(target); this.r.render(this.qScene, this.qCam); }
  render(scene, camera) {
    const r = this.r, U = this.u, o = this.o;
    U.projInv.value.copy(camera.projectionMatrixInverse); U.camWorld.value.copy(camera.matrixWorld);
    U.cameraNear.value = camera.near; U.cameraFar.value = camera.far;
    const prevAuto = r.autoClear;
    r.setRenderTarget(this.sceneRT); r.clear(); r.render(scene, camera);
    r.autoClear = false;
    if (o.ao) {
      // vetítési skála: 1 m világ 1 m távolságban hány fél-felbontású pixel
      const pe = camera.projectionMatrix.elements;
      this.mAO.uniforms.projScale.value = pe[5] * this.aoRT.height * 0.5;
      this.mAO.uniforms.projXY.value.set(1 / pe[0], 1 / pe[5]);
      this.pass(this.mLin, this.linRT); this.pass(this.mAO, this.aoRT); this.pass(this.mBlur, this.aoRT2);
    }
    if (o.bloom) {
      const N = o.bloomNegyed ? 4 : 5;
      this.pass(this.mPre, this.mips[0]);
      for (let i = 1; i < N; i++) { this.mDown.uniforms.tSrc.value = this.mips[i - 1].texture; this.mDown.uniforms.texel.value.set(1 / this.mips[i - 1].width, 1 / this.mips[i - 1].height); this.pass(this.mDown, this.mips[i]); }
      // felfelé: ups[i] = mips[i] + felskálázott ups[i+1]
      let src = this.mips[N - 1];
      for (let i = N - 2; i >= 0; i--) {
        this.mUp.uniforms.tSrc.value = src.texture; this.mUp.uniforms.tPrev.value = this.mips[i].texture;
        this.mUp.uniforms.texel.value.set(1 / src.width, 1 / src.height);
        this.pass(this.mUp, this.ups[i]); src = this.ups[i];
      }
      U.tBloom.value = this.ups[0].texture;
    }
    if (this.sugRT) {
      // a nap képpontja: a napirány vetítve; a kép mögött vagy messze kívül nincs sugár
      const v = this._sv.copy(U.sunDir.value).multiplyScalar(1000).add(camera.position).project(camera);
      const elol = this._sv.copy(U.sunDir.value).dot(camera.getWorldDirection(this._sv2 ||= new THREE.Vector3())) > 0;
      const ki = Math.max(Math.abs(v.x), Math.abs(v.y));
      const k = elol ? 1 - THREE.MathUtils.smoothstep(ki, 1.1, 1.9) : 0;
      this.sunUv.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5);
      U.sugarK.value = this.sugarAlap * k;
      if (U.sugarK.value > 0.001) { this.pass(this.mSugM, this.sugRT); this.pass(this.mSug, this.sugRT2); }
    }
    if (this.dofRT) {   // M3a: mélységélesség — az átvezető kapcsolja (Grafika.update: dofCel), fél mp alatt úszik be/ki
      this.dofK += (this.dofCel - this.dofK) * 0.08; if (Math.abs(this.dofK - this.dofCel) < 0.002) this.dofK = this.dofCel;
      U.dofMix.value = this.dofK;
      if (this.dofK > 0.001) {
        const a = this.fokRT[this.fokI], b = this.fokRT[1 - this.fokI]; this.fokI = 1 - this.fokI;
        this.mFok.uniforms.tPrev.value = this._fokVolt ? b.texture : null; this.mFok.uniforms.simit.value = this._fokVolt ? 0.12 : 1;
        if (!this._fokVolt) { this.mFok.uniforms.tPrev.value = b.texture; }
        this.pass(this.mFok, a); this._fokVolt = true;
        this.mDof.uniforms.tFok.value = a.texture; this.mDof.uniforms.dofK.value = this.dofK;
        this.pass(this.mDof, this.dofRT);
      } else this._fokVolt = false;
    }
    U.ido.value += 1 / 60;
    if (o.mblur) {   // az előző képkocka nézet-vetítése; kameraugrásnál (teleport, beszállás) nincs elmosás
      const vp = this._vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), ugras = !this._pp || this._pp.distanceToSquared(camera.position) > 25;
      if (ugras) this.prevVP.copy(vp);
      this.mFxaa.uniforms.mblurK.value = ugras ? 0 : this.mblurK * o.mblur;
      (this._pp ||= new THREE.Vector3()).copy(camera.position);
    }
    if (o.fxaa) { this.pass(this.mComp, this.ldrRT); this.pass(this.mFxaa, null); }
    else this.pass(this.mComp, null);
    if (o.mblur) this.prevVP.copy(this._vp);
    r.autoClear = prevAuto;
  }
  dispose() {
    for (const t of [this.sceneRT, this.linRT, this.aoRT, this.aoRT2, this.ldrRT, ...this.mips, ...this.ups, this.sugRT, this.sugRT2, this.dofRT, ...(this.fokRT || [])]) t?.dispose();
    this.u.tLut.value?.dispose(); this.mFok?.dispose(); this.mDof?.dispose();
    this.mSugM?.dispose(); this.mSug?.dispose();
    for (const m of [this.mComp, this.mLin, this.mAO, this.mBlur, this.mPre, this.mDown, this.mUp, this.mFxaa]) m.dispose();
    this.quad.geometry.dispose();
  }
}
