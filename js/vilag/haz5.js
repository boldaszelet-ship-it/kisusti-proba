// Kisüsti — falusi és kisvárosi ház (v5b): a Kenney Fantasy Town / City Kit dobozházak helyén saját geometria
// valódi CC0 PBR-anyagokkal (ambientCG; grafika/anyagok.js), a tanyaház elemeivel (zsalus ablak, könyöklő,
// ajtótok, széldeszka, ereszcsatorna, téglakémény). Az epulet.js haz() és cityHaz() ezt hívja, a régi
// paraméterekkel (nx, nz, emelet, falak{n,s,w,e} Kenney-elemnevekkel, stilus{fal, teto, fa}, teto, tornac, lab…).
// Az anyagok falszín / tetőszín szerint közösek: a kötegelő cellánként anyagonként egy hálóba vonja a falut.
import { falMatricak } from '../grafika/matrica.js';
import * as THREE from 'three';
import { pbr, koszos } from '../grafika/anyagok.js';
import { Epito, falGeo, oromGeo, hengerGeo, lapGeo, rudGeo } from './geo.js';
import { tanyaAnyagok, ablak } from './tanyahaz.js';
import { FAL, TETO, FA } from './paletta.js';

const C = new Map();
const rgbHex = a => (a[0] << 16) | (a[1] << 8) | a[2];
/** Közös anyagok kulcs szerint (egyszer jönnek létre). */
function A(kulcs, gyart) { if (!C.has(kulcs)) C.set(kulcs, gyart()); return C.get(kulcs); }
const vakolat = fal => A('fal:' + fal, () => koszos(pbr('PaintedPlaster015', { meret: 4.2, normal: 0.7, szin: rgbHex((FAL[fal] || FAL.meszel).map(v => Math.min(255, v * 1.1))) }), { alapY: -1e4, szin: 0x6a5a48, ero: 0.45 }));
const vakolatSima = fal => A('falS:' + fal, () => { const m = koszos(pbr('PaintedPlaster015', { meret: 3.6, normal: 0.6, szin: rgbHex((FAL[fal] || FAL.meszel).map(v => Math.min(255, v * 1.1))), nev: 'haz-fal-sima-' + fal }), { alapY: -1e4, szin: 0x6a5a48, ero: 0.8 }); m.map = null; return m; });
const lab = szin => A('lab:' + szin, () => pbr('PaintedPlaster010', { meret: 1.6, szin }));
const deszka = () => A('deszka', () => koszos(pbr('Planks012', { meret: 2.2, forg: Math.PI / 2, szin: 0xb8a490 }), { alapY: -1e4, szin: 0x3a3020, ero: 1.2 }));
const fakeret = fa => A('fa:' + fa, () => pbr('PaintedWood009C', { meret: 1.1, szin: fa ? rgbHex(FA[fa]) : 0xece6da }));
const zsaluA = fa => A('zs:' + fa, () => pbr('PaintedWood009C', { meret: 1.1, szin: rgbHex(FA[fa || 'zold']) }));
function cserep(t) {
  return A('teto:' + t, () => {
    if (t === 'hullam') return koszos(pbr('CorrugatedSteel005', { meret: 1.4, femes: 1, szin: 0xb8b4ac }), { alapY: -1e4, szin: 0x9a4a1c, ero: 2.4 });
    if (t === 'pala' || t === 'sotet') return koszos(pbr('RoofingTiles012A', { meret: 1.6, szin: t === 'pala' ? 0x9aa0ac : 0x6a605a }), { alapY: -1e4, szin: 0x404830, ero: 1.4 });
    const c = TETO[t] || TETO.cserep, k = 1.25 / (Math.max(...c) / 255);   // a RoofingTiles006 maga is vörös: a tetőszín arányát visszük át
    const sz = new THREE.Color(rgbHex(c.map(v => Math.min(255, v * k * 0.9))));
    sz.lerp(new THREE.Color(0xc89a82), 0.45);
    return koszos(pbr('RoofingTiles006', { meret: 1.5, szin: sz.getHex(), normal: 1.4 }), { alapY: -1e4, szin: t === 'moha' ? 0x5a6a32 : 0x5a5a32, ero: t === 'moha' ? 3.2 : 2.0 });
  });
}
// homlokzat-tagolás (o.tagolas): fehér vakolt tagozat (lizéna, keretsáv, párkány) és kváderkő lábazat. A PaintedPlaster
// albedója nagy felületen foltos (templom.js): a tagozatnál a színt a kosz-shader adja, a térkép kimarad.
const tagozat = () => A('tagozat', () => { const m = koszos(pbr('PaintedPlaster015', { meret: 2.4, normal: 0.45, szin: 0xf6f2e8, nev: 'haz-tagozat' }), { alapY: -1e4, szin: 0x6a5a48, ero: 0.6 }); m.map = null; return m; });
const kvader = () => A('kvader', () => koszos(pbr('Bricks076A', { meret: 1.5, szin: 0xe2d8c6, nev: 'haz-kvader' }), { alapY: -1e4, szin: 0x4a4030, ero: 0.9 }));
const LABSZ = { szurke: 0xb0a698, sotet: 0x948c82, tegla: 0xa8705a, ko: 0xb4ae9e, sarga: 0xc8b088 };

// ---------------------------------------------------------------- kosz-matricák (2026-11-28, „visual level of detail”)
// A falusi házak közös falanyagán a kosz-shader nem tudja a ház padlószintjét (alapY: −1e4), így a vakolat tiszta volt.
// Helyette házanként néhány átlátszó négyszög a falsík előtt, EGY közös anyaggal (a kötegelő így is összevonja):
// fröccsenő sár és felszívódott nedvesség a fal tövén, rozsdás-poros csorgás a könyöklők alatt, esőcsorgás az eresz
// alatt. A minta világkoordinátából jön (nem ismétlődik házról házra); 140 m-en túl elhalványul és eldobódik (LOD).
// uv.x = vízszintes méter a fal mentén (+ házankénti eltolás), uv.y = típus (0 tő, 1 könyöklő, 2 eresz) + helyi v (0,01–0,99).
let KD = null;
function koszDekal() {
  if (KD) return KD;
  KD = new THREE.MeshStandardMaterial({ name: 'kosz-dekal', color: 0x4a3c2c, roughness: 0.95, metalness: 0, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  KD.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vDUv; varying float vDTav;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvDUv = uv; vDTav = distance((modelMatrix * vec4(transformed, 1.0)).xyz, cameraPosition);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vDUv; varying float vDTav;
float dHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float dZaj(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(dHash(i), dHash(i + vec2(1, 0)), f.x), mix(dHash(i + vec2(0, 1)), dHash(i + vec2(1, 1)), f.x), f.y); }
float dFbm(vec2 p) { return dZaj(p) * 0.55 + dZaj(p * 2.3 + 7.1) * 0.3 + dZaj(p * 5.1 - 3.7) * 0.15; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  {
    float tip = floor(vDUv.y), v = fract(vDUv.y), x = vDUv.x, a = 0.0;
    if (tip < 0.5) {            // tő: hullámos felső szélű sötét sáv, alul sűrű fröccs
      float n = dFbm(vec2(x * 2.2, 0.5));
      a = (1.0 - smoothstep(0.15, 0.5 + 0.4 * n, v)) * 0.5;
      a += step(0.86, dHash(floor(vec2(x * 55.0, v * 40.0)))) * (1.0 - smoothstep(0.0, 0.55, v)) * 0.35;
      diffuseColor.rgb *= 0.85 + 0.3 * n;
    } else if (tip < 1.5) {     // könyöklő alatt: függőleges csíkok, felül a legerősebbek
      float cs = dZaj(vec2(x * 11.0, v * 0.6));
      a = smoothstep(0.45, 0.8, cs) * pow(v, 1.6) * 0.55 + smoothstep(0.9, 0.99, v) * 0.25;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.28, 0.16), 0.5);
    } else {                    // eresz alatt: szürkés esőcsorgás
      float cs = dZaj(vec2(x * 4.5, v * 0.45));
      a = (smoothstep(0.5, 0.85, cs) * pow(v, 2.0) * 0.4 + v * v * 0.14) * (0.7 + 0.6 * dFbm(vec2(x, v * 3.0)));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.30, 0.27), 0.6);
    }
    a *= 1.0 - smoothstep(90.0, 140.0, vDTav);
    if (a < 0.01) discard;
    diffuseColor.a = a;
  }`);
  };
  KD.customProgramCacheKey = () => 'kosz-dekal';
  return KD;
}
/** Vízszintes sáv-matrica a falon (L hossz, cy közép, h magas), a nyílások előtt kivágva (ott a matrica a levegőben lógna). */
function dekalSav(E, P, ryW, L, cy, z, h, tip, u0, ny) {
  let szak = [[-L / 2, L / 2]];
  for (const N of ny) {
    if (N.y > cy + h / 2 || N.y + N.h < cy - h / 2) continue;
    const a = N.x - N.w / 2 - 0.03, b = N.x + N.w / 2 + 0.03;
    szak = szak.flatMap(([p, q]) => (b <= p || a >= q) ? [[p, q]] : [[p, Math.min(q, a)], [Math.max(p, b), q]].filter(([m, n]) => n - m > 0.05));
  }
  for (const [p, q] of szak) dekal(E, P, ryW, (p + q) / 2, cy, z, q - p, h, tip, u0 + (p + q) / 2);
}
/** Matrica-négyszög a fal síkjában: (cx, cy) a fal helyi rendszerében, w × h, típus, uv-eltolás. */
function dekal(E, P, ryW, cx, cy, z, w, h, tip, u0) {
  const g = new THREE.PlaneGeometry(w, h), U = g.attributes.uv;
  for (let i = 0; i < U.count; i++) U.setXY(i, u0 + (U.getX(i) - 0.5) * w, tip + 0.01 + 0.98 * U.getY(i));
  const [a, b, c] = P(cx, cy, z); E.add(g, koszDekal(), a, b, c, ryW, 0, 0, { arnyek: false });
}

/** Kenney-elemnév → nyílás egy 2,6 m-es falmezőben (helyi x a mező közepéhez), vagy null. */
function nyilas(name, f) {
  if (!name || name === 'wall' || name === 'wall-wood') return null;
  if (/door/.test(name)) return f ? { w: 0.95, h: 1.2, y: 0.9, ablak: true, zsalu: false } : /doorway/.test(name) ? { w: 1.5, h: 2.25, y: 0, ajto: true, nyitott: true } : { w: 1.05, h: 2.12, y: 0, ajto: true };
  if (/small/.test(name)) return { w: 0.6, h: 0.7, y: 1.3, ablak: true, zsalu: false };
  if (/glass|round/.test(name)) return { w: 1.25, h: 1.45, y: 0.75, ablak: true, zsalu: false };
  return { w: 0.95, h: 1.2, y: 0.9, ablak: true, zsalu: true };
}

/**
 * Ház a helyi rendszerben (közép 0,0; gerinc a helyi x mentén, homlokzat +z), elforgatva ry-nal.
 * o: {x, z, ry, Y (padlószint), lo (a talaj legalja), T (mezőméret), nx, nz, emelet, falak, falak2, def (alap-elemnevek),
 *     stilus:{fal, teto, fa}, teto, kemeny, kemenyX, tornac, fa, oromfa, lab, rise, ajtoOldal}
 * Visszaad: {g, ajto: [x,z], gerinc}
 */
export function haz5(ctx, o) {
  const M0 = tanyaAnyagok();
  const T = o.T, nx = o.nx, nz = o.nz, em = o.emelet, ry = o.ry, X = o.x, Z = o.z, Y = o.Y;
  // o.falH: a földszint falmagassága (alap: a mezőméret, 2,6 m). A középületek (bolt, posta) magasabbak, hogy az ablakok
  // fölött a szemöldökpárkánynak és a főpárkány frízének is legyen helye.
  const W = nx * T, D = nz * T, P = o.tornac || 0, t = 0.4, H = o.falH || T;
  const st = o.stilus, wood = !!o.fa;
  const TG = o.tagolas && !wood, MT = TG ? tagozat() : null;
  // a tagolt középület egyszínű vakolata térkép nélkül (a PaintedPlaster015 hámló foltjai a 7,8 m-es homlokzaton barna
  // leopárdmintává ismétlődnek — a templomnál ugyanez); a fakulást és a csorgást a kosz-shader adja
  const M = { ...M0, fal: wood ? deszka() : TG ? vakolatSima(st.fal) : vakolat(st.fal), fa: fakeret(st.fa), zold: zsaluA(st.fa) };
  const Mlab = TG && o.lab ? kvader() : o.lab ? lab(LABSZ[o.lab] ?? o.lab) : null;
  const E = new Epito();
  const vb = (lx, ly, lz) => [X + lx * Math.cos(ry) + lz * Math.sin(ry), Y + ly, Z - lx * Math.sin(ry) + lz * Math.cos(ry)];
  const box = (m, lx, ly, lz, w, h, d, r = 0, rx = 0) => { const [a, b, c] = vb(lx, ly, lz); E.doboz(m, a, b, c, w, h, d, ry + r, rx); };
  const cx = i => -W / 2 + T / 2 + T * i, cz = j => -D / 2 + T / 2 + T * j;
  // oldal: [falhossz, falközép lx, lz, forgatás, mező → fal-helyi x]
  const OLD = {
    s: [W, 0, D / 2 - t / 2, 0, k => cx(k)], n: [W, 0, -D / 2 + t / 2, Math.PI, k => -cx(k)],
    e: [D - 2 * t, W / 2 - t / 2, 0, Math.PI / 2, k => -cz(k)], w: [D - 2 * t, -W / 2 + t / 2, 0, -Math.PI / 2, k => cz(k)],
  };
  let ajtoHely = null;
  const B = o.belter || null;   // vilag/belter: bejárható belső tér (nyitott ajtó, átlátszó ablak, sötét doboz nélkül)
  for (let f = 0; f < em; f++) {
    const F = f === 0 ? { ...o.def, ...(o.falak || {}) } : { ...o.def, ...(o.falak2 || {}) };
    for (const side of ['s', 'n', 'e', 'w']) {
      const [L, lx, lz, r, hx] = OLD[side];
      const ny = [];
      (F[side] || []).forEach((name, k) => {
        const N = nyilas(f && /door/.test(name || '') ? (o.ablak2 || 'wall-window-glass') : f ? (o.ablak2 || name) : name, f);
        if (!N) return;
        // a mezőn belüli véletlenszerűség nélkül, de a sarokmezők nyílása a fal belseje felé tolva (a sarok ne lyukadjon)
        let x = hx(k); const lim = L / 2 - N.w / 2 - 0.35; x = Math.max(-lim, Math.min(lim, x));
        ny.push({ ...N, x });
      });
      const [wx, wy, wz] = vb(lx, f * H - (f ? 0 : 0.3), lz);
      const ny2 = ny.map(N => ({ ...N, y: N.y + (f ? 0 : 0.3) }));
      const bel = !!B && f === 0;
      if (bel) B.oldalak.push({ side, L, wx: lx, wz: lz, r, ny: ny.map(N => ({ x: N.x, y: N.y, w: N.w, h: N.h, ajto: !!N.ajto })) });
      E.add(falGeo(L, H + (f ? 0 : 0.3), t, ny2), M.fal, wx, wy, wz, ry + r);
      if (!wood) {   // kosz-matricák a falsík előtt (deszkafalon nem)
        const c0 = Math.cos(ry + r), s0 = Math.sin(ry + r), Pw = (ax, ay, az) => [wx + ax * c0 + az * s0, wy + ay, wz - ax * s0 + az * c0];
        const u0 = (X * 0.37 + Z * 0.61 + lx * 1.3 + lz * 0.7) % 97, zf = t / 2 + 0.006;
        if (f === 0) { const y0 = Mlab ? 0.3 + 0.5 : 0.25; dekalSav(E, Pw, ry + r, L, y0 + 0.45, zf, 0.9, 0, u0, ny2); }
        for (const N of ny2) if (N.ablak) dekal(E, Pw, ry + r, N.x, N.y - 0.55, zf, N.w + 0.08, 1.0, 1, u0 + N.x);
        // G (2026-12-10): plakát és graffiti a vak falszakaszokon (a tanyán nem; a kisvárosban és a majorban több graffiti)
        if (f === 0 && Math.hypot(X, Z) > 45) falMatricak(E, Pw, ry + r, L, ny2, zf + 0.004, u0 * 13.1 + 0.37, X > 430 ? 0.32 : X < -180 && Z > 60 ? 0.6 : 0.1);
        if (f === em - 1) dekalSav(E, Pw, ry + r, L, H + (f ? 0 : 0.3) - 0.45, zf, 0.9, 2, u0 + 13, ny2);
      }
      for (const N of ny2) {
        if (N.ablak) ablak(ctx, E, M, wx, wy, wz, ry + r, t, { ...N, feny: o.ablakFeny ?? 0.6 }, N.zsalu, bel);
        else if (N.ajto) {
          // tok, küszöb, ajtólap (zárt) vagy sötét átjáró (boltíves bejárat, üzlet)
          const P2 = (ax, ay, az) => { const c = Math.cos(ry + r), s = Math.sin(ry + r); return [wx + ax * c + az * s, wy + ay, wz - ax * s + az * c]; };
          const d = (m, ax, ay, az, bw, bh, bd) => { const [a, b, c] = P2(ax, ay, az); E.doboz(m, a, b, c, bw, bh, bd, ry + r); };
          d(M.fa, N.x - N.w / 2 + 0.04, N.y + N.h / 2, t / 2 - 0.08, 0.08, N.h, 0.14); d(M.fa, N.x + N.w / 2 - 0.04, N.y + N.h / 2, t / 2 - 0.08, 0.08, N.h, 0.14);
          d(M.fa, N.x, N.y + N.h - 0.04, t / 2 - 0.08, N.w, 0.08, 0.14);
          if (bel) { /* belső tér: az ajtólapot a belter teszi be, kitárva */ }
          else if (N.nyitott) { d(M0.uveg, N.x, N.y + 0.25 + (N.h - 0.25) / 2, -0.02, N.w - 0.12, N.h - 0.3, 0.02); d(M.fa, N.x, N.y + 0.12, 0, N.w - 0.1, 0.24, 0.06); }
          else for (let q = 0; q < 5; q++) d(M.zold, N.x - N.w / 2 + 0.11 + q * (N.w - 0.12) / 5 + 0.0, N.y + N.h / 2, 0.02, (N.w - 0.14) / 5 - 0.01, N.h - 0.06, 0.05);
          if (f === 0) d(Mlab || M0.ko, N.x, 0.05, t / 2 + 0.3, N.w + 0.4, 0.2, 0.6);   // lépcső
          if (f === 0 && side === (o.ajtoOldal || 's') && !ajtoHely) { const [a, , c] = P2(N.x, 0, t / 2 + 1.1); ajtoHely = [a, c]; }
        }
      }
      // homlokzat-tagolás: vakolt keretsáv a nyílás körül (a zsalus ablaknál a nyitott zsalu fekszik a helyén, ott csak a
      // szemöldökpárkány), fölötte profilos szemöldökpárkány; a falsík elé 3–12 cm-re
      if (TG && f === 0) {
        const c = Math.cos(ry + r), s = Math.sin(ry + r);
        const dd = (m, ax, ay, az, bw, bh, bd) => E.doboz(m, wx + ax * c + az * s, wy + ay, wz - ax * s + az * c, bw, bh, bd, ry + r);
        const z0 = t / 2, b = 0.14;
        for (const N of ny2) {
          const fent = N.y + N.h, keret = !N.zsalu;
          if (keret) {
            const y0 = N.ajto ? N.y : N.y - 0.02;
            for (const sx of [-1, 1]) dd(MT, N.x + sx * (N.w / 2 + b / 2), (y0 + fent + b) / 2, z0 + 0.02, b, fent + b - y0, 0.04);
            dd(MT, N.x, fent + b / 2, z0 + 0.02, N.w + 2 * b, b, 0.04);
          }
          const yk = fent + (keret ? b : 0.04);
          dd(MT, N.x, yk + 0.05, z0 + 0.05, N.w + 2 * b + 0.12, 0.1, 0.1);          // szemöldökpárkány
          dd(MT, N.x, yk + 0.125, z0 + 0.07, N.w + 2 * b + 0.22, 0.05, 0.14);        // vízvető
        }
      }
    }
    // belső tér: sötét doboz (az ablakon, átjárón át ne látszódjon üreg) és párkány az emeletek között
    if (!(B && f === 0)) box(M0.belso, 0, f * H + H / 2, 0, W - 2 * t - 0.04, H - 0.05, D - 2 * t - 0.04);
    if (f > 0) box(Mlab || M.fa, 0, f * H, 0, W + 0.14, 0.18, D + 0.14);
  }
  const top = em * H;
  // homlokzat-tagolás: sarok-lizénák a lábazattól a főpárkányig, és profilos főpárkány (fríz, pálcatag, vízvető) körben,
  // az eresz deszkázata alatt (a tetőlap 14 cm-nél nem lóg bele)
  if (TG) {
    const lb = 0.56, lp = 0.06, y0 = 0.5, yP = top - 0.2;
    for (const [sx, sz] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) box(MT, sx * (W / 2 - lb / 2 + lp), (y0 + yP) / 2, sz * (D / 2 - lb / 2 + lp), lb, yP - y0, lb);
    let yy = yP - 0.34;
    for (const [h, p] of [[0.2, 0.08], [0.06, 0.12], [0.08, 0.16]]) { box(MT, 0, yy + h / 2, 0, W + 2 * p, h, D + 2 * p); yy += h; }
    box(MT, 0, y0 + 0.04, 0, W + 0.1, 0.08, D + 0.1);   // lábazati osztópárkány
  }
  // lábazat (lejtőn lejjebb ér)
  if (Mlab) {
    const h0 = o.lo - Y - 0.3, lh = 0.55 - h0;
    for (const [lx, lz, w, d] of [[0, D / 2 - t / 2, W + 0.08, t + 0.08], [0, -D / 2 + t / 2, W + 0.08, t + 0.08], [W / 2 - t / 2, 0, t + 0.08, D], [-W / 2 + t / 2, 0, t + 0.08, D]]) {
      // az ajtók elé nem kell lábazat-kiszakítás: a küszöb + lépcső a lábazat elé ül
      box(Mlab, lx, h0 + lh / 2, lz, w, lh, d);
    }
  }
  // tornác: padló, fehér oszlopok, a tető lenyúlik fölé
  if (P) {
    box(Mlab || M0.ko, 0, 0.05, D / 2 + P / 2, W, 0.2, P);
    for (let i = 0; i <= nx; i++) {
      const px = Math.max(-W / 2 + 0.15, Math.min(W / 2 - 0.15, -W / 2 + i * T));
      box(vakolat('meszel'), px, top / 2, D / 2 + P - 0.18, 0.26, top, 0.26);
    }
  }
  const tt = o.teto, Dr = D + P, zc = P / 2;
  let gerinc = top;
  const Mt = cserep(st.teto || 'cserep');
  if (tt === 'nyereg' || tt === 'sator') {
    const R = tt === 'sator' ? (o.rise || 2.6) : o.rise || 2.4, oh = 0.5, ohG = 0.3;
    const th = Math.atan(R / (Dr / 2)), Rn = Dr / 2 + oh, L = Rn / Math.cos(th), Wt = W + 2 * ohG;
    for (const s of [1, -1]) {
      const c = Rn / 2, yc = top + R - c * Math.tan(th) + 0.06, z = zc + s * c;
      box(Mt, 0, yc, z, Wt, 0.07, L, 0, s * th);
      box(M0.gerenda, 0, yc - Math.cos(th) * 0.07, z - s * Math.sin(th) * 0.07, Wt - 0.02, 0.025, L - 0.02, 0, s * th);
      for (const gx of [-1, 1]) box(M0.gerenda, gx * (Wt / 2 + 0.015), yc - 0.03, z, 0.04, 0.2, L + 0.02, 0, s * th);
      const ye = top - oh * Math.tan(th) + 0.02;
      box(M0.gerenda, 0, ye - 0.06, zc + s * (Rn + 0.01), Wt, 0.2, 0.035);
      if (s === 1) { const [a, b, cc] = vb(0, ye - 0.14, zc + Rn + 0.06); E.add(hengerGeo(0.07, 0.07, Wt, 8), M0.badog, a, b, cc, ry, 0, Math.PI / 2); }
    }
    { const [a, b, c] = vb(0, top + R + 0.07, zc); E.add(hengerGeo(0.13, 0.13, Wt + 0.04, 8), Mt, a, b, c, ry, 0, Math.PI / 2); }
    // oromzat: a fal anyaga, vagy deszka (oromfa / deszkafal); padlásszellőző
    const om = o.oromfa || wood ? deszka() : M.fal;
    for (const gx of [-1, 1]) {
      const [a, b, c] = vb(gx * (W / 2 - t / 2), top, zc);
      E.add(oromGeo(Dr + 0.02, R, t), om, a, b, c, ry + Math.PI / 2);
      box(M0.belso, gx * (W / 2 + 0.005), top + R * 0.42, zc, 0.04, 0.4, 0.5);
      box(M.fa, gx * (W / 2 + 0.02), top + R * 0.42 - 0.24, zc, 0.06, 0.06, 0.6);
    }
    gerinc = top + R;
  } else if (tt === 'konty') {
    // kontyolt tető (2026-11-25, a falusi bolt és posta): négy cseréplap, a hosszanti gerinc két végén egyforma hajlású
    // kontylap, élgerinccserép, ereszdeszka és ereszcsatorna körben, két lefolyó elöl. W ≥ D-re (különben gúla).
    const R = o.rise || 2.4, oh = 0.5, tn = R / (Dr / 2);
    const ex = W / 2 + oh, ez = Dr / 2 + oh, rl = Math.max(0, ex - ez);
    const ye = top - oh * tn + 0.06, yr = ye + ez * tn;
    const p = (lx, ly, lz) => vb(lx, ly, zc + lz);
    const lapok = [
      [p(-ex, ye, ez), p(ex, ye, ez), p(rl, yr, 0), p(-rl, yr, 0)], [p(ex, ye, -ez), p(-ex, ye, -ez), p(-rl, yr, 0), p(rl, yr, 0)],
      [p(ex, ye, ez), p(ex, ye, -ez), p(rl, yr, 0)], [p(-ex, ye, -ez), p(-ex, ye, ez), p(-rl, yr, 0)],
    ];
    for (const L of lapok) { E.add(lapGeo(L, [0, 1, 0]), Mt); E.add(lapGeo(L, [0, 1, 0], 0.07), M0.gerenda); }
    if (rl > 0) E.add(rudGeo(p(-rl - 0.06, yr + 0.05, 0), p(rl + 0.06, yr + 0.05, 0), 0.13, 8), Mt);
    for (const [sx, sz] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) E.add(rudGeo(p(sx * (ex + 0.02), ye + 0.04, sz * (ez + 0.02)), p(sx * rl, yr + 0.05, 0), 0.1, 8), Mt);
    for (const s of [1, -1]) {
      box(M0.gerenda, 0, ye - 0.06, zc + s * (ez + 0.01), 2 * ex, 0.2, 0.035);
      box(M0.gerenda, s * (ex + 0.01), ye - 0.06, zc, 0.035, 0.2, 2 * ez);
      E.add(rudGeo(p(-ex - 0.06, ye - 0.14, s * (ez + 0.06)), p(ex + 0.06, ye - 0.14, s * (ez + 0.06)), 0.07, 8), M0.badog);
      E.add(rudGeo(p(s * (ex + 0.06), ye - 0.14, -ez - 0.06), p(s * (ex + 0.06), ye - 0.14, ez + 0.06), 0.07, 8), M0.badog);
      // lefolyó a homlokzat két sarkán: a csatornától a falhoz, onnan a földig
      const lx = s * (W / 2 + 0.2), zf = D / 2 + 0.1, yl = o.lo - Y + 0.12;
      E.add(rudGeo(vb(lx, ye - 0.14, zc + ez + 0.06), vb(lx, ye - 0.62, zf), 0.045, 6), M0.badog);
      E.add(rudGeo(vb(lx, ye - 0.62, zf), vb(lx, yl, zf), 0.045, 6), M0.badog);
    }
    gerinc = yr;
  } else if (tt === 'lapos') {
    box(M0.ko, 0, top + 0.1, 0, W + 0.1, 0.2, D + 0.1);
    for (const [lx, lz, w, d] of [[0, -D / 2, W + 0.3, 0.25], [0, D / 2, W + 0.3, 0.25], [-W / 2, 0, 0.25, D], [W / 2, 0, 0.25, D]]) box(M.fal, lx, top + 0.35, lz, w, 0.7, d);
    for (const [lx, lz, w, d] of [[0, -D / 2, W + 0.42, 0.37], [0, D / 2, W + 0.42, 0.37], [-W / 2, 0, 0.37, D + 0.42], [W / 2, 0, 0.37, D + 0.42]]) box(Mlab || M0.ko, lx, top + 0.73, lz, w, 0.08, d);
    gerinc = top + 0.77;
  }
  if (o.kemeny !== false && tt !== 'lapos' && tt !== 'nincs') {
    const kx = o.kemenyX ?? (W / 2 - T * 0.75), kz = zc - Dr * 0.18, R = gerinc - top;
    const ky1 = gerinc + 0.7;
    box(M0.tegla, kx, (top + ky1) / 2, kz, 0.5, ky1 - top, 0.5);
    box(Mlab || M0.ko, kx, ky1 + 0.04, kz, 0.64, 0.08, 0.64);
    const [a, , c] = vb(kx, 0, kz); ctx.kemenyek?.push({ x: a, y: Y + ky1 + 0.15, z: c });
  }
  if (B) B.hej = { X, Y, Z, ry, W, D, t, H, em, tetoTipus: tt };
  return { g: E.epit('haz5'), ajto: ajtoHely, gerinc };
}
