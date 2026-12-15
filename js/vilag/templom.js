// Kisüsti — Kisüstfalva temploma (2026-11-25; a tulajdonos: „épületek pl templom elég rossz”). A régi óratorony
// (primitív dobozok, vallási jelkép nélkül, nem olvasható templomnak) helyén késő barokk / klasszicista egyhajós
// falusi templom homlokzati toronnyal, ahogy az Alföld és a Dunántúl ezernyi falujában áll (1780–1830):
//   – sárga vakolt fal („templomsárga”), fehér lizénák, fríz és profilos főpárkány, kváderkő lábazat;
//   – félköríves ablakok vakolt kerettel és zárókővel, ólombetétes üveggel, kő könyöklővel;
//   – kőkeretes, félköríves kapu kétszárnyú, kazettás tölgyajtóval, kőlépcsővel (a lejtőhöz igazítva);
//   – a torony három szintje párkányokkal tagolva, zsalus harangablakok, négy óralap (fekete lap, arany számok,
//     a mutató a játékidőt követi) íves szemöldökpárkánnyal, patinás rézlemez hagymasisak, aranyozott gömb és kereszt;
//   – nyeregtetős hajó (cserép, oromfal fedőpárkánnyal), alacsonyabb, kontyolt tetős szentély, ereszcsatorna.
// Valós méret: a torony a keresztig ~28,5 m, a hajó 10,4 × 14,6 m (a szentéllyel 21,2 m). Anyagok: ambientCG CC0
// PBR (grafika/anyagok.js), a tanyaház közös anyagaival; egy templom = anyagonként egy háló (geo.js Epito).
import * as THREE from 'three';
import { pbr, koszos } from '../grafika/anyagok.js';
import { Epito, hengerGeo, lapGeo, rudGeo } from './geo.js';
import { tanyaAnyagok } from './tanyahaz.js';
import { talaj } from './terep.js';

const PI = Math.PI;

/** Félköríves nyílás körvonala (y: alja, h: teljes magasság a záradékig). */
function ivUt(p, x, y, w, h) {
  const r = w / 2, ys = y + h - r;
  p.moveTo(x - r, y); p.lineTo(x + r, y); p.lineTo(x + r, ys); p.absarc(x, ys, r, 0, PI, false); p.lineTo(x - r, y);
  return p;
}
/** Fal félköríves (vagy kör) nyílásokkal; a földig érő nyílás (kapu) a körvonal bevágása. Helyi x: −w/2…w/2, y: 0…h, z: −t/2…t/2. */
function falGeoIv(w, h, t, ny = []) {
  const s = new THREE.Shape();
  const kapu = ny.find(N => N.y <= 0.001 && !N.kor);
  s.moveTo(-w / 2, 0);
  if (kapu) {
    const r = kapu.w / 2, ys = kapu.h - r;
    s.lineTo(kapu.x - r, 0); s.lineTo(kapu.x - r, ys); s.absarc(kapu.x, ys, r, PI, 0, true); s.lineTo(kapu.x + r, 0);
  }
  s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.lineTo(-w / 2, 0);
  for (const N of ny) {
    if (N === kapu) continue;
    const p = new THREE.Path();
    if (N.kor) p.absarc(N.x, N.y + N.w / 2, N.w / 2, 0, PI * 2, false); else ivUt(p, N.x, N.y, N.w, N.h);
    s.holes.push(p);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 10 });
  g.translate(0, 0, -t / 2);
  return g;
}
/** Íves keretsáv (fordított U): a nyílás körül b széles, d vastag (z: 0…d). */
function ivKeretGeo(x, y, w, h, b, d) {
  const r = w / 2, ys = y + h - r, s = new THREE.Shape();
  s.moveTo(x - r - b, y); s.lineTo(x - r - b, ys); s.absarc(x, ys, r + b, PI, 0, true); s.lineTo(x + r + b, y);
  s.lineTo(x + r, y); s.lineTo(x + r, ys); s.absarc(x, ys, r, 0, PI, false); s.lineTo(x - r, y); s.lineTo(x - r - b, y);
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 8 });
}
/** Kör keretgyűrű (d vastag). */
function korKeretGeo(x, y, r, b, d) {
  const s = new THREE.Shape(); s.absarc(x, y, r + b, 0, PI * 2, false);
  const p = new THREE.Path(); p.absarc(x, y, r, 0, PI * 2, true); s.holes.push(p);
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 14 });
}
/** Félkörív-sáv (szemöldökpárkány az óra fölött): r…r+b, 0…π. */
function ivSavGeo(x, y, r, b, d) {
  const s = new THREE.Shape(); s.moveTo(x + r + b, y); s.absarc(x, y, r + b, 0, PI, false); s.lineTo(x - r, y); s.absarc(x, y, r, PI, 0, true);
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 8 });
}
// lapGeo (sík tetőlap méteres UV-vel) és rudGeo (henger két pont között): geo.js (2026-11-25 óta a haz5 kontyolt teteje is)

/** Óralap-textúra: fekete lap, aranyozott római számok és mutatók (a mutató a játékidőt követi). */
function oraTextura() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const c = cv.getContext('2d');
  const rom = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  const rajz = ora => {
    c.fillStyle = '#e8e0cc'; c.fillRect(0, 0, 512, 512);
    c.fillStyle = '#16191b'; c.beginPath(); c.arc(256, 256, 250, 0, 7); c.fill();
    c.strokeStyle = '#c9a24a'; c.lineWidth = 10; c.beginPath(); c.arc(256, 256, 236, 0, 7); c.stroke();
    c.lineWidth = 3; c.beginPath(); c.arc(256, 256, 160, 0, 7); c.stroke();
    for (let i = 0; i < 60; i++) { const a = i / 60 * PI * 2; c.lineWidth = i % 5 ? 3 : 7; c.beginPath(); c.moveTo(256 + Math.sin(a) * 214, 256 - Math.cos(a) * 214); c.lineTo(256 + Math.sin(a) * (i % 5 ? 226 : 230), 256 - Math.cos(a) * (i % 5 ? 226 : 230)); c.stroke(); }
    c.fillStyle = '#d8b25a'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * PI * 2; c.save(); c.translate(256 + Math.sin(a) * 186, 256 - Math.cos(a) * 186); c.rotate(a);
      c.font = `bold ${rom[i].length > 2 ? 34 : 42}px Georgia, 'Times New Roman', serif`; c.fillText(rom[i], 0, 0); c.restore();
    }
    const ha = (ora % 12) / 12 * PI * 2, ma = (ora % 1) * PI * 2;
    c.fillStyle = c.strokeStyle = '#d8b25a'; c.lineCap = 'round';
    c.lineWidth = 16; c.beginPath(); c.moveTo(256 - Math.sin(ha) * 30, 256 + Math.cos(ha) * 30); c.lineTo(256 + Math.sin(ha) * 112, 256 - Math.cos(ha) * 112); c.stroke();
    c.lineWidth = 9; c.beginPath(); c.moveTo(256 - Math.sin(ma) * 40, 256 + Math.cos(ma) * 40); c.lineTo(256 + Math.sin(ma) * 170, 256 - Math.cos(ma) * 170); c.stroke();
    c.beginPath(); c.arc(256, 256, 14, 0, 7); c.fill();
  };
  rajz(10.2);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return { tex, rajz };
}

/**
 * A templom: a torony homlokzata +z (dél, a Fő út) felé néz. o: {x (tengely), zElo (a torony homlokzati síkja)}
 * Visszaad: {ajto: [x, z] (a lépcső előtt), y (padlószint), harang: [x, y, z]}
 */
export function templom(ctx, o = {}) {
  const X = o.x ?? 254, Z0 = o.zElo ?? -4.0;
  const M0 = tanyaAnyagok();
  // ---------------------------------------------------------------- méretek (m)
  const TW = 5.6, TD = 5.6, tCz = Z0 - TD / 2;                 // torony (alsó szint)
  const NW = 10.4, nF = Z0 - 2.0, nR = nF - 14.6, nCz = (nF + nR) / 2, NH = 7.5;    // hajó
  const SW = 7.4, sR = nR - 4.6, sCz = (nR + sR) / 2, SH = 6.6;                  // szentély
  // padlószint: a lábnyom legmagasabb pontja fölött (a lejtős oldalon a kváderkő lábazat lenyúlik a legalsó sarokig)
  let hi = -1e9, lo = 1e9;
  for (const [dx, z] of [[-TW / 2, Z0], [TW / 2, Z0], [0, Z0], [-NW / 2, nF], [NW / 2, nF], [-NW / 2, nCz], [NW / 2, nCz], [-NW / 2, nR], [NW / 2, nR], [0, nCz], [-SW / 2, sR], [SW / 2, sR], [0, sR]]) {
    const y = talaj(X + dx, z); hi = Math.max(hi, y); lo = Math.min(lo, y);
  }
  const Y = hi + 0.3;
  const ALJ = lo - Y - 0.35;            // a lábazat alja (helyi y)
  // ---------------------------------------------------------------- anyagok (a templomé saját: a kosz-shader az ereszhez igazodik)
  const kp = { alapY: -1e4, eresz: Y + NH, szin: 0x6a5a48 };
  const M = {
    fal: koszos(pbr('PaintedPlaster015', { meret: 3.6, normal: 0.6, szin: 0xe6bf78, nev: 'templom-fal' }), { ...kp, ero: 0.9 }),
    tag: koszos(pbr('PaintedPlaster015', { meret: 2.4, normal: 0.45, szin: 0xfaf7ef, nev: 'templom-tagozat' }), { ...kp, ero: 0.6 }),
    ko: koszos(pbr('Bricks076A', { meret: 1.5, szin: 0xe6dccb, nev: 'templom-kvader' }), { alapY: lo - 0.2, fel: 0.8, szin: 0x4a4030, ero: 0.8 }),
    homokko: pbr('PaintedPlaster015', { meret: 1.1, normal: 0.8, szin: 0xd2c4a2, nev: 'templom-homokko' }),
    patina: pbr('PaintedPlaster015', { meret: 1.3, normal: 0.35, szin: 0x86b0a0, erdes: 0.75, nev: 'templom-patina' }),
    arany: pbr('Metal035', { meret: 0.6, femes: 1, szin: 0xffe39a, erdes: 0.45, nev: 'templom-arany' }),
    tolgy: pbr('Planks012', { meret: 1.2, szin: 0x7a5236, nev: 'templom-tolgy' }),
    zsalu: pbr('PaintedWood009C', { meret: 1.0, szin: 0x6a5a48, nev: 'templom-zsalu' }),
    cserep: M0.cserep, vas: M0.vas, uveg: M0.uveg, belso: M0.belso, badog: M0.badog,
  };
  M.arany.userData.alapFem = 0.8;
  // a PaintedPlaster015 albedója hámló foltos: a templom nagy, egyszínű falán leopárdmintává ismétlődik — a felület
  // érdessége és normálja marad, a színfoltot a kosz-shader (fakulás, ereszcsorgás) adja
  for (const m of [M.fal, M.tag, M.homokko]) m.map = null;
  const ORA = oraTextura();
  M.ora = new THREE.MeshStandardMaterial({ name: 'templom-ora', map: ORA.tex, roughness: 0.55, metalness: 0.1 });

  const E = new Epito();
  // falkeret: a homlokzat külső síkjának közepe (ox, oz), elforgatás ry (helyi +z = kifelé), alapmagasság y0
  const keret = (ox, oz, ry, y0 = 0) => ({ ox, oz, ry, y0, c: Math.cos(ry), s: Math.sin(ry) });
  const P = (F, lx, ly, lz) => [F.ox + lx * F.c + lz * F.s, Y + F.y0 + ly, F.oz - lx * F.s + lz * F.c];
  const ad = (geo, m, F, lx = 0, ly = 0, lz = 0, o2) => E.add(geo, m, ...P(F, lx, ly, lz), F.ry, 0, 0, o2);
  const bx = (m, F, lx, ly, lz, w, h, d, rx = 0, rz = 0) => E.doboz(m, ...P(F, lx, ly, lz), w, h, d, F.ry, rx, rz);
  const vb = (m, x, y, z, w, h, d) => E.doboz(m, X + x, Y + y, z, w, h, d);   // tengelyhez igazított doboz (helyi x, helyi y, világ z)

  /** Egy tömb négy fala (közép cx, cz; W × D; y0-tól h magasan; t vastag), oldalanként nyílásokkal; a homlokzati keretek. */
  const tomb = (cx, cz, W, D, y0, h, t, ny = {}, oldalak = 'snew') => {
    const F = {
      s: keret(X + cx, cz + D / 2, 0, y0), n: keret(X + cx, cz - D / 2, PI, y0),
      e: keret(X + cx + W / 2, cz, PI / 2, y0), w: keret(X + cx - W / 2, cz, -PI / 2, y0),
    };
    for (const k of oldalak) {
      const L = k === 's' || k === 'n' ? W : D - 2 * t;
      ad(falGeoIv(L, h, t, ny[k] || []), M.fal, F[k], 0, 0, -t / 2);
    }
    vb(M0.belso, cx, y0 + h / 2, cz, W - 2 * t - 0.04, h - 0.04, D - 2 * t - 0.04);
    F.W = W; F.D = D; F.t = t; F.h = h;
    return F;
  };
  /** Sarokpilaszter (lizéna) a tömb négy sarkán: mindkét homlokzaton p-vel kiáll. */
  const sarkok = (cx, cz, W, D, y0, h, p = 0.07, b = 0.62, csak = [1, 1, 1, 1]) => {
    [[-1, 1], [1, 1], [1, -1], [-1, -1]].forEach(([sx, sz], i) => { if (csak[i]) vb(M.tag, cx + sx * (W / 2 - b / 2 + p), y0 + h / 2, cz + sz * (D / 2 - b / 2 + p), b, h, b); });
  };
  /** Profilos párkány (fríz + tagozatok) a tömb körül, y-tól fölfelé; visszaad: a teteje. */
  const parkany = (cx, cz, W, D, y, profil) => {
    let yy = y;
    for (const [h, p] of profil) { vb(M.tag, cx, yy + h / 2, cz, W + 2 * p, h, D + 2 * p); yy += h; }
    return yy;
  };
  const FOPARKANY = [[0.42, 0.03], [0.08, 0.1], [0.14, 0.17], [0.1, 0.26], [0.06, 0.32]];   // fríz, pálcatag, vízvető
  const OSZTO = [[0.12, 0.08], [0.16, 0.16], [0.06, 0.22]];

  /** Félköríves ablak: keretsáv zárókővel, ólombetétes üveg a falmélységben, kő könyöklő. */
  const ivesAblak = (F, t, x, y, w, h, o2 = {}) => {
    const b = o2.b ?? 0.2, r = w / 2, ys = y + h - r;
    ad(ivKeretGeo(x, y, w, h, b, 0.06), M.tag, F, 0, 0, 0);
    bx(M.tag, F, x, y + h + b - 0.1, 0.07, 0.3, 0.42, 0.14);                       // zárókő
    bx(M.homokko, F, x, y - 0.06, 0.1, w + 2 * b + 0.16, 0.12, 0.32);               // könyöklő
    if (o2.zsalu) {   // harangablak: ferde deszkazsalu, az ívben sötét
      for (let yy = y + 0.14; yy < ys - 0.05; yy += 0.21) bx(M.zsalu, F, x, yy, -t * 0.42, w - 0.04, 0.035, 0.24, 0.62);
      for (const sx of [-1, 1]) bx(M.zsalu, F, x + sx * (r - 0.06), (y + ys) / 2, -t * 0.42, 0.1, ys - y, 0.14);
      const fel = new THREE.Shape(); fel.moveTo(x + r, ys); fel.absarc(x, ys, r, 0, PI, false); fel.lineTo(x + r, ys);
      ad(new THREE.ShapeGeometry(fel, 12), M.zsalu, F, 0, 0, -t * 0.42);
      return;
    }
    const sh = ivUt(new THREE.Shape(), x, y, w, h);
    ad(new THREE.ShapeGeometry(sh, 12), M.uveg, F, 0, 0, -t * 0.4);
    // ólombetét / vasrács: két függőleges osztó (az ívig), vízszintes pálcák
    const lz = -t * 0.4 + 0.02;
    for (const dx of [-w / 6, w / 6]) { const top = ys + Math.sqrt(r * r - dx * dx); bx(M.vas, F, x + dx, (y + top) / 2, lz, 0.035, top - y, 0.03); }
    for (let yy = y + 0.45; yy < ys + r * 0.8; yy += 0.45) { const dy = yy - ys, hw = dy > 0 ? Math.sqrt(Math.max(0, r * r - dy * dy)) : r; bx(M.vas, F, x, yy, lz, hw * 2, 0.03, 0.03); }
    bx(M.tolgy, F, x, y + 0.04, -t * 0.4 + 0.03, w, 0.08, 0.06);
  };
  const korAblak = (F, t, x, y, d) => {
    const r = d / 2;
    ad(korKeretGeo(x, y + r, r, 0.18, 0.06), M.tag, F);
    const s = new THREE.Shape(); s.absarc(x, y + r, r, 0, PI * 2, false);
    ad(new THREE.ShapeGeometry(s, 20), M.uveg, F, 0, 0, -t * 0.4);
    bx(M.vas, F, x, y + r, -t * 0.4 + 0.02, 0.035, d, 0.03); bx(M.vas, F, x, y + r, -t * 0.4 + 0.02, d, 0.035, 0.03);
  };

  // ================================================================ HAJÓ
  const nyH = [-4.85, 0, 4.85].map(dz => ({ x: dz, y: 3.0, w: 1.4, h: 3.7 }));
  const nyFront = [{ x: -3.95, y: 3.3, w: 0.9, h: 2.7 }, { x: 3.95, y: 3.3, w: 0.9, h: 2.7 }];
  const Fn = tomb(0, nCz, NW, nF - nR, 0, NH, 0.8, { e: nyH, w: nyH, s: nyFront });
  for (const k of ['e', 'w']) for (const N of nyH) ivesAblak(Fn[k], 0.8, N.x, N.y, N.w, N.h);
  for (const N of nyFront) ivesAblak(Fn.s, 0.8, N.x, N.y, N.w, N.h, { b: 0.16 });
  sarkok(0, nCz, NW, nF - nR, 0, NH);
  for (const sx of [-1, 1]) for (const dz of [-2.42, 2.42]) vb(M.tag, sx * (NW / 2 + 0.035), NH / 2, nCz + dz, 0.07, NH, 0.6);   // lizénák a hajó oldalán
  const nTop = parkany(0, nCz, NW, nF - nR, NH, FOPARKANY);
  // lábazat: kváderkő, felül fehér lábazati párkány
  const LH = 0.95;
  vb(M.ko, 0, (ALJ + LH) / 2, nCz, NW + 0.16, LH - ALJ, nF - nR + 0.16);
  vb(M.tag, 0, LH + 0.04, nCz, NW + 0.26, 0.08, nF - nR + 0.26);

  // ================================================================ SZENTÉLY (alacsonyabb, kontyolt tető)
  const nyS = [{ x: 0, y: 2.8, w: 1.2, h: 3.1 }];
  const Fs = tomb(0, sCz, SW, nR - sR, 0, SH, 0.8, { e: nyS, w: nyS, n: [{ x: 0, y: 4.3, w: 0.9, kor: true }] }, 'new');
  for (const k of ['e', 'w']) ivesAblak(Fs[k], 0.8, 0, 2.8, 1.2, 3.1);
  korAblak(Fs.n, 0.8, 0, 4.3, 0.9);
  sarkok(0, sCz, SW, nR - sR, 0, SH, 0.07, 0.62, [0, 0, 1, 1]);
  const sTop = parkany(0, sCz, SW, nR - sR, SH, FOPARKANY);
  vb(M.ko, 0, (ALJ + LH) / 2, sCz, SW + 0.16, LH - ALJ, nR - sR + 0.16);
  vb(M.tag, 0, LH + 0.04, sCz, SW + 0.26, 0.08, nR - sR + 0.26);

  // ================================================================ TORONY
  // 1. szint: kapu, fölötte karzatablak; a hajó főpárkánya körbefut rajta
  const kapuW = 1.7, kapuH = 3.45;
  const Ft1 = tomb(0, tCz, TW, TD, 0, NH, 0.9, { s: [{ x: 0, y: 0, w: kapuW, h: kapuH }, { x: 0, y: 4.75, w: 1.0, h: 2.1 }] }, 'sew');
  ivesAblak(Ft1.s, 0.9, 0, 4.75, 1.0, 2.1, { b: 0.18 });
  sarkok(0, tCz, TW, TD, 0, NH);
  parkany(0, tCz, TW, TD, NH, FOPARKANY);
  {
    const t = 0.9, F = Ft1.s, r = kapuW / 2, ys = kapuH - r;
    // kőkeret (kiálló, profilos), zárókő, szemöldökpárkány
    ad(ivKeretGeo(0, 0, kapuW, kapuH, 0.34, 0.12), M.homokko, F);
    ad(ivKeretGeo(0, 0, kapuW + 0.68, kapuH + 0.34, 0.08, 0.05), M.homokko, F);
    bx(M.homokko, F, 0, kapuH + 0.24, 0.1, 0.42, 0.62, 0.22);
    bx(M.tag, F, 0, kapuH + 0.72, 0.12, kapuW + 1.5, 0.1, 0.26); bx(M.tag, F, 0, kapuH + 0.82, 0.16, kapuW + 1.7, 0.1, 0.34);
    // kétszárnyú kazettás tölgyajtó (a falmélységben), az ívben deszkatimpanon vasráccsal
    const dz = -t * 0.55;
    for (const sx of [-1, 1]) {
      bx(M.tolgy, F, sx * r / 2, ys / 2, dz, r - 0.02, ys, 0.08);
      for (const [py, ph] of [[0.55, 0.8], [1.55, 0.9]]) bx(M.tolgy, F, sx * r / 2, py + ph / 2, dz + 0.05, r - 0.26, ph, 0.04);
      bx(M.vas, F, sx * 0.1, 1.15, dz + 0.08, 0.04, 0.22, 0.04);   // kilincs
    }
    bx(M.vas, F, 0, ys / 2, dz + 0.05, 0.03, ys, 0.03);
    const fel = new THREE.Shape(); fel.moveTo(r, ys); fel.absarc(0, ys, r, 0, PI, false); fel.lineTo(r, ys);
    ad(new THREE.ShapeGeometry(fel, 14), M.tolgy, F, 0, 0, dz);
    for (let i = 1; i < 6; i++) { const a = i / 6 * PI; bx(M.vas, F, Math.cos(a) * r / 2, ys + Math.sin(a) * r / 2, dz + 0.05, 0.03, r, 0.03, 0, a - PI / 2); }
    bx(M.homokko, F, 0, 0.04, -t / 2, kapuW, 0.08, t);   // küszöb
    // lépcső a tér szintjéig (a lejtőn több fok)
    const yt = talaj(X, Z0 + 1.5) - Y, n = Math.max(2, Math.ceil(-yt / 0.17)), mely = 0.34;
    vb(M.ko, 0, ALJ / 2, Z0 + 0.3, 3.4, -ALJ, 0.6);   // pihenő a kapu előtt (padlószint)
    for (let i = 0; i < n; i++) {
      const top = -(i + 1) * (-yt) / (n + 1), d = 0.6 + (i + 1) * mely;
      vb(M.ko, 0, (ALJ + top) / 2, Z0 + d / 2, 3.4 + (i + 1) * 0.3, top - ALJ, d);
    }
  }
  // a torony lábazata (a kapu két oldalán)
  {
    const bw = (TW - kapuW - 0.9) / 2;
    for (const sx of [-1, 1]) vb(M.ko, sx * (TW / 2 - bw / 2 + 0.04), (ALJ + LH) / 2, Z0 + 0.02, bw + 0.08, LH - ALJ, 0.2);
    for (const sx of [-1, 1]) vb(M.ko, sx * (TW / 2 + 0.04), (ALJ + LH) / 2, (Z0 + nF) / 2, 0.16, LH - ALJ, Z0 - nF + 0.16);
    for (const sx of [-1, 1]) vb(M.tag, sx * (TW / 2 - bw / 2 + 0.06), LH + 0.04, Z0 + 0.05, bw + 0.14, 0.08, 0.26);
  }
  // 2. szint (a tető fölött): ökörszem-ablak, osztópárkány
  const t2y = nTop + 0.02, T2W = 5.3, t2h = 13.8 - t2y;
  const Ft2 = tomb(0, tCz, T2W, T2W, t2y, t2h, 0.7, { s: [{ x: 0, y: 2.4, w: 1.0, kor: true }] }, 'snew');
  korAblak(Ft2.s, 0.7, 0, 2.4, 1.0);
  sarkok(0, tCz, T2W, T2W, t2y, t2h, 0.06, 0.56);
  const t3y = parkany(0, tCz, T2W, T2W, t2y + t2h, OSZTO);
  // 3. szint: harangablakok (zsalu) mind a négy oldalon, fölöttük az óralap íves szemöldökpárkánnyal
  const T3W = 5.0, t3h = 5.66;
  const hny = { x: 0, y: 0.55, w: 1.3, h: 2.75 };
  const Ft3 = tomb(0, tCz, T3W, T3W, t3y, t3h, 0.6, { s: [hny], n: [hny], e: [hny], w: [hny] });
  sarkok(0, tCz, T3W, T3W, t3y, t3h, 0.06, 0.52);
  const oraY = 4.42, oraR = 0.7;
  const korong = new THREE.CircleGeometry(oraR, 40);
  for (const k of ['s', 'n', 'e', 'w']) {
    const F = Ft3[k];
    ivesAblak(F, 0.6, hny.x, hny.y, hny.w, hny.h, { zsalu: true, b: 0.16 });
    ad(korong, M.ora, F, 0, oraY, 0.025);
    ad(korKeretGeo(0, oraY, oraR, 0.1, 0.06), M.arany, F);
    ad(ivSavGeo(0, oraY, oraR + 0.16, 0.16, 0.14), M.tag, F);
  }
  // csúcspárkány (a sisak talpa), bádogfedés
  const tTop = parkany(0, tCz, T3W, T3W, t3y + t3h, [[0.3, 0.04], [0.08, 0.12], [0.12, 0.2], [0.08, 0.3]]);
  vb(M.patina, 0, tTop + 0.06, tCz, T3W + 0.5, 0.12, T3W + 0.5);
  // hagymasisak: harangtest – nyak – hagyma – lámpás-gallér – tű (esztergált profil, patinás rézlemez)
  {
    const pr = [[2.45, 0], [2.3, 0.3], [1.95, 0.8], [1.5, 1.45], [1.15, 1.95], [0.95, 2.3], [1.05, 2.5], [1.42, 2.85], [1.66, 3.3], [1.6, 3.7],
      [1.25, 4.15], [0.7, 4.55], [0.34, 4.85], [0.3, 5.0], [0.42, 5.12], [0.42, 5.26], [0.26, 5.36], [0.18, 5.9], [0.11, 6.5], [0.05, 6.9]];
    const curve = new THREE.SplineCurve(pr.map(([r, y]) => new THREE.Vector2(r, y * 0.9)));
    const lathe = new THREE.LatheGeometry(curve.getPoints(46), 16);
    // méteres UV: u a kerület, v a profil mentén
    const uv = lathe.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 * PI * 1.6, uv.getY(i) * 7.2);
    E.add(lathe, M.patina, X, Y + tTop + 0.12, tCz);
    // korcolt lemezvarratok: 8 borda a hagyma körül (a fény megcsillan rajtuk)
    const bordaPts = curve.getPoints(22);
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * PI * 2 + PI / 8;
      for (let i = 0; i < bordaPts.length - 1; i += 1) {
        const p = bordaPts[i], q = bordaPts[i + 1];
        if (p.y > 4.75) break;
        const A2 = [X + Math.sin(a) * (p.x + 0.015), Y + tTop + 0.12 + p.y, tCz + Math.cos(a) * (p.x + 0.015)];
        const B2 = [X + Math.sin(a) * (q.x + 0.015), Y + tTop + 0.12 + q.y, tCz + Math.cos(a) * (q.x + 0.015)];
        E.add(rudGeo(A2, B2, 0.024, 3, true), M.patina);
      }
    }
    // aranyozott gömb és kovácsoltvas kereszt (háromkaréjos végekkel)
    const gy = Y + tTop + 0.12 + 6.21 + 0.28;
    E.add(new THREE.SphereGeometry(0.32, 14, 10), M.arany, X, gy, tCz);
    const kz = tCz, ky = gy + 0.3;
    E.doboz(M.arany, X, ky + 0.72, kz, 0.09, 1.44, 0.09);
    E.doboz(M.arany, X, ky + 1.0, kz, 0.9, 0.09, 0.09);
    for (const [dx, dy] of [[0, 1.48], [-0.48, 1.0], [0.48, 1.0]]) E.add(new THREE.SphereGeometry(0.075, 8, 6), M.arany, X + dx, ky + dy, kz);
    // villámhárító
    E.add(rudGeo([X + 0.12, gy - 0.2, kz], [X + 0.12, gy + 2.6, kz], 0.012, 4), M.vas);
  }

  // ================================================================ TETŐK
  {
    // hajó: nyeregtető, elöl és hátul fedőpárkányos oromfal (az oromfal a tető fölé ér)
    const ye = nTop - 0.06, Eh = NW / 2 + 0.45, R = 6.0, yr = ye + R, zf = nF - 0.45, zr = nR + 0.45;
    for (const sx of [-1, 1]) {
      const lap = [[X + sx * Eh, ye, zf], [X + sx * Eh, ye, zr], [X, yr, zr], [X, yr, zf]];
      E.add(lapGeo(lap, [sx, 1, 0]), M.cserep); E.add(lapGeo(lap, [sx, 1, 0], 0.07), M0.gerenda);
      E.add(rudGeo([X + sx * (Eh + 0.06), ye - 0.1, nF - 0.1], [X + sx * (Eh + 0.06), ye - 0.1, nR + 0.1], 0.08, 8), M.badog);   // eresz
      for (const z of [nF - 0.95, nR + 0.95]) {   // lefolyó: könyök a párkány alatt, aztán a fal mentén le
        const xw = X + sx * (NW / 2 + 0.14);
        E.add(rudGeo([X + sx * (Eh + 0.06), ye - 0.12, z], [xw, ye - 0.75, z], 0.05, 6), M.badog);
        E.add(rudGeo([xw, ye - 0.75, z], [xw, talaj(xw, z) + 0.15, z], 0.05, 6), M.badog);
      }
    }
    E.add(rudGeo([X, yr + 0.05, zf], [X, yr + 0.05, zr], 0.15, 8), M.cserep);
    for (const sx of [-1, 1]) E.doboz(M0.gerenda, X + sx * (Eh + 0.01), ye - 0.03, (zf + zr) / 2, 0.05, 0.16, zf - zr);
    const th = Math.atan2(R, Eh);
    for (const [zc, dir] of [[nF - 0.3, 1], [nR + 0.3, -1]]) {
      const s = new THREE.Shape([new THREE.Vector2(-Eh - 0.15, 0), new THREE.Vector2(Eh + 0.15, 0), new THREE.Vector2(0, R + 0.15 * Math.tan(th) + 0.25)]);
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.6, bevelEnabled: false }); g.translate(0, 0, -0.3);
      E.add(g, M.fal, X, ye - 0.02, zc);
      // fedőpárkány a két ferde élen
      const L = Math.hypot(Eh + 0.15, R + 0.25) + 0.1;
      for (const sx of [-1, 1]) E.doboz(M.tag, X + sx * (Eh + 0.15) / 2, ye + (R + 0.25) / 2 + 0.12, zc + dir * 0.03, L, 0.16, 0.8, 0, 0, -sx * th);
      E.doboz(M.tag, X, ye + R + 0.4, zc + dir * 0.03, 0.5, 0.22, 0.85);
    }
    // szentély: a hajó hátsó oromfalához futó nyeregtető, hátul konty
    const yes = sTop - 0.06, Es = SW / 2 + 0.45, Rs = Es * R / Eh, yrs = yes + Rs, zb = nR + 0.1, ze = sR - 0.45, zk = ze + Es;
    for (const sx of [-1, 1]) {
      const lap = [[X + sx * Es, yes, zb], [X + sx * Es, yes, ze], [X, yrs, zk], [X, yrs, zb]];
      E.add(lapGeo(lap, [sx, 1, 0]), M.cserep); E.add(lapGeo(lap, [sx, 1, 0], 0.07), M0.gerenda);
      E.add(rudGeo([X + sx * Es, yes + 0.05, ze], [X, yrs + 0.05, zk], 0.13, 8), M.cserep);   // élgerinc
      E.add(rudGeo([X + sx * (Es + 0.06), yes - 0.1, nR], [X + sx * (Es + 0.06), yes - 0.1, ze + 0.1], 0.08, 8), M.badog);
      { const xw = X + sx * (SW / 2 + 0.14), z = sR + 0.95;
        E.add(rudGeo([X + sx * (Es + 0.06), yes - 0.12, z], [xw, yes - 0.75, z], 0.05, 6), M.badog);
        E.add(rudGeo([xw, yes - 0.75, z], [xw, talaj(xw, z) + 0.15, z], 0.05, 6), M.badog); }
    }
    { const lap = [[X - Es, yes, ze], [X + Es, yes, ze], [X, yrs, zk]];
      E.add(lapGeo(lap, [0, 1, -1]), M.cserep); E.add(lapGeo(lap, [0, 1, -1], 0.07), M0.gerenda); }
    E.add(rudGeo([X - Es - 0.06, yes - 0.1, ze - 0.06], [X + Es + 0.06, yes - 0.1, ze - 0.06], 0.08, 8), M.badog);
    E.add(rudGeo([X, yrs + 0.05, zb], [X, yrs + 0.05, zk], 0.13, 8), M.cserep);
    for (const sx of [-1, 1]) E.doboz(M0.gerenda, X + sx * (Es + 0.01), yes - 0.03, (zb + ze) / 2, 0.05, 0.16, zb - ze);
    E.doboz(M0.gerenda, X, yes - 0.03, ze - 0.01, 2 * Es, 0.16, 0.05);
  }

  const g = E.epit('templom');
  ctx.statikus(g, 'epulet');
  // ütközők: torony (a lépcsővel), hajó, szentély
  ctx.utk.obb(X, (Z0 + 1.0 + nF) / 2, TW + 0.4, Z0 + 1.0 - nF + 0.4, 0);
  ctx.utk.obb(X, nCz, NW + 0.4, nF - nR + 0.3, 0);
  ctx.utk.obb(X, sCz, SW + 0.4, nR - sR + 0.4, 0);
  // az óralapok mutatója a játékidőt követi (5 percenként rajzol)
  let utolso = -1;
  ctx.frissitok.push((dt, ora) => { if (ora == null) return; const p = Math.floor(ora * 12); if (p !== utolso) { utolso = p; ORA.rajz(ora); ORA.tex.needsUpdate = true; } });
  return { ajto: [X, Z0 + 2.4], y: Y, harang: [X, Y + t3y + 1.8, tCz] };
}
