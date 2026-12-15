// Kisüsti — v9 MAX (TERV-MAX.md 1. csomag, Csütörtök „Gyónás”): a nap statikus helyszínei.
//   1. Bence atya présháza a Szőlőhegy keleti lankáján (az erdész háza alatt, a szőlőtáblák szélén): meszelt, kőlábazatos ház,
//      kétszárnyú kapu nyitva, bent a rézüst a téglakemencén, a hűtőkád, fekvő hordók bakon, a gyóntatószék a hátsó falnál,
//      a szárítókötél a kimosott bankjegyekkel, lavór, persely, rendelési könyv, a reverenda a szögön, feszület, polcok.
//   2. A Gyári raktára a Major udvarán (a fő csarnok és a romos B csarnok között): drótkerítéses udvar, hullámlemez csarnok (elöl tolókapu, hátul kisajtó),
//      bent raklapállványok a kék kannákkal, a palackozó asztal, az iroda üvegfala; az udvaron a Gyári furgonja, IBC-tartályok,
//      aggregát, raklapok, az őrök asztala, reflektor. A hátsó kerítésen rés (a lopakodás útja).
// A csak aznapi, mozgó díszlet (a láng az üst alatt, a kannák, a benzineshordók, a figurák) a tortenet/csutortok.js-é.
// Ütközők: a falak (a kapu és az ajtó nyitva), a bútorok; a présház padlója sík járható felület (PLATFORMOK + rámpa).
import * as THREE from 'three';
import { doboz, henger, vilagba, kerites, tabla } from './epulet.js';
import { talaj, PLATFORMOK, RAMPAK } from './terep.js';
import { ph } from './polyhaven.js';
import { prop } from './betolto.js';
import { mat } from './paletta.js';
import { FU_KIVAG } from '../grafika/fu.js';

/** Fűmentes téglalap a helyi (épület-) koordinátákból: a négy sarok világhelyének befoglalója (a padlón ne nőjön át fű). */
function fuKivag(X, Z, ry, x0, z0, x1, z1) {
  const c = [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].map(([a, b]) => vilagba(X, Z, ry, a, b));
  FU_KIVAG.push([Math.min(...c.map(v => v[0])), Math.min(...c.map(v => v[1])), Math.max(...c.map(v => v[0])), Math.max(...c.map(v => v[1]))]);
}

/** A helyszínek horgonya (a nap motorja innen olvas): x, z, ry (0 vagy π: a kapu a +z vagy a −z felé). */
export const PRESHAZ = { x: -92, z: -284, ry: 0, W: 9.6, D: 7.0 };
export const RAKTAR = { x: -243, z: 147, ry: Math.PI, W: 18, D: 10, udvarW: 30, udvarD: 26 };

const FAL = 0xe8e0cc, LAB = 0x6e665a, CSEREP = 0x9a4a32, FA = 0x5a3c26, FA2 = 0x3e2a1c, ZOLD = 0x4a6a48;
const _seed = { s: 4711 }; const R = () => { _seed.s = (_seed.s * 16807) % 2147483647; return _seed.s / 2147483647; };

function bankjegyTextura(szin, ertek) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d');
  x.fillStyle = szin; x.fillRect(0, 0, 128, 64);
  x.strokeStyle = 'rgba(255,255,255,0.55)'; x.lineWidth = 2; x.strokeRect(4, 4, 120, 56);
  x.fillStyle = 'rgba(255,255,255,0.25)'; x.beginPath(); x.arc(92, 32, 18, 0, Math.PI * 2); x.fill();
  x.fillStyle = 'rgba(20,20,20,0.75)'; x.font = 'bold 18px serif'; x.fillText(ertek, 12, 26); x.font = '10px serif'; x.fillText('FORINT', 12, 48);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function feliratTex(sorok, { w = 256, h = 128, alap = '#efe8d4', toll = '#2a2420', meret = 30 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = alap; x.fillRect(0, 0, w, h); x.fillStyle = toll; x.textAlign = 'center'; x.textBaseline = 'middle';
  sorok.forEach((s, i) => { x.font = (i ? '' : 'bold ') + Math.round(meret * (i ? 0.62 : 1)) + 'px sans-serif'; x.fillText(s, w / 2, h / 2 + (i - (sorok.length - 1) / 2) * meret * 1.05); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function lap(parent, tex, x, y, z, w, h, ry = 0, rx = 0) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0, 'YXZ'); m.receiveShadow = true; parent.add(m); return m; }

// ==================================================================================================== a présház
function preshaz(ctx, P) {
  const { x: X, z: Z, ry, W, D } = P, out = {};
  const c = Math.cos(ry), s = Math.sin(ry);
  // a padló: a lábnyom legmagasabb pontja (+5 cm); a kőlábazat a legalsóig ér
  let hi = -1e9, lo = 1e9;
  // 6×6-os rács a lábnyomon (+ a kapu előtt): a sarkok közti domb se bújhasson át a padlón
  const MINTA = []; for (let i = 0; i <= 5; i++) for (let k = 0; k <= 5; k++) MINTA.push([-W / 2 + W * i / 5, -D / 2 + D * k / 5]); MINTA.push([0, D / 2 + 1.6]);
  for (const [lx, lz] of MINTA) { const y = talaj(X + lx * c + lz * s, Z - lx * s + lz * c); hi = Math.max(hi, y); lo = Math.min(lo, y); }
  const Y = hi + 0.05; out.Y = Y;
  const g = new THREE.Group(); g.name = 'csutortok:preshaz'; g.position.set(X, Y, Z); g.rotation.y = ry;
  const HF = 2.9, t = 0.35, kapuW = 3.0, kapuH = 2.5;
  // lábazat (kő) és padló (döngölt föld, téglasorral a kapunál)
  // (a lábazat teteje 3 cm-rel a padló alatt, a téglasor 2 cm-rel fölötte: nincs közös sík, nincs z-harc a padlón)
  const lh = Y - lo + 0.35; doboz(g, 0, -lh / 2 - 0.03, 0, W + 0.2, lh, D + 0.2, LAB);
  doboz(g, 0, -0.03, 0, W - 2 * t, 0.06, D - 2 * t, 0x6a5440);
  doboz(g, 0, -0.01, D / 2 - 0.5, kapuW + 0.4, 0.06, 0.9, 0x8a4a34);
  // falak: hátsó, két oldalsó, elöl a kapunyílás két oldalán és fölötte
  doboz(g, 0, HF / 2, -D / 2 + t / 2, W, HF, t, FAL);
  for (const sx of [-1, 1]) doboz(g, sx * (W / 2 - t / 2), HF / 2, 0, t, HF, D, FAL);
  const ow = (W - kapuW) / 2; for (const sx of [-1, 1]) doboz(g, sx * (kapuW / 2 + ow / 2), HF / 2, D / 2 - t / 2, ow, HF, t, FAL);
  doboz(g, 0, kapuH + (HF - kapuH) / 2, D / 2 - t / 2, kapuW, HF - kapuH, t, FAL);
  // sötét lábazati sáv kívül (fröccsenő sár), a kapukeret és a szemöldökfa
  for (const [px, pz, w, d] of [[0, -D / 2 - 0.01, W + 0.02, 0.06], [-W / 2 - 0.01, 0, 0.06, D], [W / 2 + 0.01, 0, 0.06, D]]) doboz(g, px, 0.25, pz, w, 0.5, d, 0x9a917f);
  for (const sx of [-1, 1]) doboz(g, sx * (W / 2 - ow / 2 + 0.01), 0.25, D / 2 + 0.01, ow, 0.5, 0.06, 0x9a917f);
  doboz(g, 0, kapuH + 0.08, D / 2 + 0.02, kapuW + 0.4, 0.18, 0.12, FA2);
  for (const sx of [-1, 1]) doboz(g, sx * (kapuW / 2 + 0.06), kapuH / 2, D / 2 + 0.02, 0.12, kapuH, 0.12, FA2);
  // a kapuszárnyak kifelé nyitva (zöldre festett deszka, kovácsolt pántok)
  for (const sx of [-1, 1]) {
    const sz = new THREE.Group(); sz.position.set(sx * kapuW / 2, 0, D / 2 + 0.06); sz.rotation.y = sx * -1.95; g.add(sz);
    doboz(sz, -sx * kapuW / 4, kapuH / 2, 0, kapuW / 2 - 0.04, kapuH - 0.06, 0.06, ZOLD);
    for (let q = 0; q < 6; q++) doboz(sz, -sx * (0.12 + q * 0.24), kapuH / 2, 0.035, 0.015, kapuH - 0.1, 0.01, 0x3a5638);
    for (const h of [0.45, kapuH - 0.45]) doboz(sz, -sx * kapuW / 4, h, 0.04, kapuW / 2 - 0.2, 0.06, 0.012, 0x2a2a2a);
  }
  // kis ablak a kapu bal oldalán és az oldalfalakon (mély káva, zöld spaletta, sötét üveg)
  for (const [px, pz, ryy] of [[-3.3, D / 2, 0], [-W / 2, -0.8, Math.PI / 2], [W / 2, 1.0, -Math.PI / 2]]) {
    const w = new THREE.Group(); w.position.set(px, 1.65, pz); w.rotation.y = ryy; g.add(w);
    doboz(w, 0, 0, 0.0, 0.7, 0.6, t + 0.04, 0x2a2420); doboz(w, 0, 0, 0.05, 0.62, 0.52, 0.02, 0x3a4a52);
    doboz(w, 0, -0.34, 0.12, 0.86, 0.06, 0.2, 0xb8b0a0);
    for (const sx of [-1, 1]) doboz(w, sx * 0.55, 0, 0.2, 0.3, 0.62, 0.03, ZOLD);
  }
  // tető: nyeregtető (a gerinc x mentén), cserép-sávokkal, ereszdeszka; az oromfalak háromszöge
  const RISE = 2.1, eres = 0.5, Lr = Math.hypot(D / 2 + eres, RISE);
  for (const sz of [-1, 1]) {
    const tg = new THREE.Group(); tg.position.set(0, HF + RISE / 2 - 0.05, sz * (D / 4 + eres / 4)); tg.rotation.x = sz * Math.atan2(RISE, D / 2 + eres); g.add(tg);
    doboz(tg, 0, 0, 0, W + 2 * eres, 0.12, Lr, CSEREP);
    for (let q = -Lr / 2 + 0.2; q < Lr / 2; q += 0.32) doboz(tg, 0, 0.075, q, W + 2 * eres, 0.035, 0.05, 0x7a3624);
    doboz(tg, 0, -0.1, 0, W - 0.2, 0.04, Lr - 0.3, 0x5a4434);   // a deszkázat alulról (bentről nézve)
  }
  doboz(g, 0, HF + RISE + 0.02, 0, W + 2 * eres + 0.1, 0.16, 0.26, 0x6a2c1c);
  { const sh = new THREE.Shape(); sh.moveTo(-D / 2, 0); sh.lineTo(D / 2, 0); sh.lineTo(0, RISE); sh.lineTo(-D / 2, 0);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false }); geo.translate(0, 0, -t / 2);
    for (const sx of [-1, 1]) { const m = new THREE.Mesh(geo, mat(FAL)); m.rotation.y = Math.PI / 2; m.position.set(sx * (W / 2 - t / 2), HF, 0); m.castShadow = m.receiveShadow = true; g.add(m); } }
  // kémény a hátsó bal sarokban (az üst fölött)
  doboz(g, -3.2, HF + RISE * 0.55, -D / 2 + 0.75, 0.55, RISE * 1.2 + 1.2, 0.55, 0xd8cfbc); doboz(g, -3.2, HF + RISE * 1.15 + 0.62, -D / 2 + 0.75, 0.68, 0.1, 0.68, 0x8a8070);
  // mennyezeti gerendák (bentről a tető alatt)
  for (let q = -W / 2 + 1.2; q < W / 2 - 0.6; q += 1.6) doboz(g, q, HF - 0.08, 0, 0.16, 0.16, D - 0.3, FA2);

  // ---------------------------------------------------------------- berendezés
  // a rézüst a téglakemencén (hátsó bal), a sisak, a páracső a hűtőkádba
  { const k = new THREE.Group(); k.position.set(-3.1, 0, -2.15); g.add(k);
    doboz(k, 0, 0.42, 0, 1.15, 0.84, 1.1, 0x8a4a34);
    for (let q = 0; q < 6; q++) doboz(k, 0, 0.07 + q * 0.14, 0.555, 1.16, 0.012, 0.01, 0xc8b8a0);   // fugák
    doboz(k, 0, 0.3, 0.556, 0.42, 0.32, 0.02, 0x1a0e08);                                         // tüzelőnyílás (a láng a motoré)
    const rez = mat(0xb8733a, { roughness: 0.32, metalness: 0.85 });
    henger(k, 0, 1.18, 0, 0.46, 0.7, rez, 22); { const d = new THREE.Mesh(new THREE.SphereGeometry(0.46, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2), rez); d.position.y = 1.53; d.castShadow = true; k.add(d); }
    henger(k, 0, 1.98, 0, 0.13, 0.5, rez, 14, 0.06);
    const cs = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.7, 8), rez); cs.position.set(0.82, 1.92, 0.15); cs.rotation.z = -1.25; cs.castShadow = true; k.add(cs);
    henger(k, 0, 0.94, 0, 0.5, 0.06, 0x5a3a24, 22);                                               // a rézüst gallérja
    // hűtőkád: dongás fakád vízzel, a cső spirálja a vízből kilóg
    const kd = new THREE.Group(); kd.position.set(1.7, 0, 0.05); k.add(kd);
    henger(kd, 0, 0.5, 0, 0.42, 1.0, FA, 16, 0.38); for (const h of [0.18, 0.82]) henger(kd, 0, h, 0, 0.43, 0.05, 0x3a3a3a, 16);
    henger(kd, 0, 0.97, 0, 0.36, 0.02, mat(0x2a3a3a, { roughness: 0.1, metalness: 0.3 }), 16);
    const sp = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 6, 16), rez); sp.rotation.x = Math.PI / 2; sp.position.y = 1.0; kd.add(sp);
    const ki = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 6), rez); ki.position.set(0.38, 0.5, 0.25); ki.rotation.z = 1.2; kd.add(ki);
    ph('wooden_bucket_01', 0.62, 0, 0.42, 0.4, kd, 0.9);                                           // a párlat a vödörbe csöpög
    ph('jug_01', -0.7, 0, 0.75, 1.2, k, 1.0);
    out.ust = vilagba(X, Z, ry, -3.1, -2.15);
    out.tuzNyilas = { lx: -3.1, ly: 0.3, lz: -2.15 + 0.6 };
  }
  // fekvő hordók bakon a bal fal mentén, előttük álló hordók és demizsonok
  { for (let q = 0; q < 3; q++) { const zz = -0.6 + q * 1.15;
      doboz(g, -W / 2 + t + 0.55, 0.12, zz, 0.9, 0.24, 0.16, FA2);
      const b = ph('wine_barrel_01', -W / 2 + t + 0.55, 0.24, zz, Math.PI / 2, g, 0.95); b.rotation.set(0, 0, Math.PI / 2); b.position.y = 0.24 + 0.3; }
    for (const [px, pz, sc] of [[-2.2, 2.4, 0.85], [-2.9, 2.6, 0.75]]) ph('Barrel_01', px, 0, pz, R() * 6, g, sc);
  }
  // a gyóntatószék a hátsó falnál jobbra: a pap fülkéje (középen, lila függöny), a gyónó térdeplője a jobb oldalon a ráccsal
  { const gy = new THREE.Group(); gy.position.set(2.85, 0, -D / 2 + t + 0.55); g.add(gy);
    const sot = mat(0x3a2414, { roughness: 0.45 }), keret = mat(0x2a180c, { roughness: 0.4 });
    doboz(gy, 0, 0.06, 0, 2.3, 0.12, 1.0, keret);                       // talp
    doboz(gy, 0, 1.15, -0.47, 2.3, 2.2, 0.06, sot);                      // hátfal
    for (const sx of [-1.15, -0.4, 1.15]) doboz(gy, sx, 1.15, 0, 0.07, 2.2, 1.0, sot);   // oldal- és válaszfalak
    // a gyónó felőli válaszfal: valódi ablak a rács mögött (y 1,05–1,6; z −0,3-tól a fülke elejéig), hogy a térdeplőből látszódjon a pap arca
    doboz(gy, 0.4, 0.55, 0, 0.07, 1.1, 1.0, sot); doboz(gy, 0.4, 1.9, 0, 0.07, 0.6, 1.0, sot);
    doboz(gy, 0.4, 1.325, -0.4, 0.07, 0.55, 0.2, sot);
    doboz(gy, 0, 2.3, 0, 2.42, 0.12, 1.1, keret); doboz(gy, 0, 2.42, 0, 1.2, 0.18, 0.9, keret);   // párkány, korona
    for (const sx of [-1.12, 1.12]) for (const h of [0.6, 1.4]) doboz(gy, sx, h, 0.5, 0.05, 0.5, 0.02, keret);   // tükrök (díszlécek)
    // a pap fülkéje: ülőpad, félrehúzott lila függöny
    doboz(gy, 0, 0.5, -0.22, 0.72, 0.08, 0.4, keret);
    const fg = mat(0x4a1e5a, { roughness: 0.9 }); for (let q = 0; q < 5; q++) { const f = doboz(gy, -0.33 + q * 0.05, 1.25, 0.47, 0.07, 1.9, 0.05, fg); f.rotation.y = q * 0.3; }
    doboz(gy, 0, 2.18, 0.49, 0.8, 0.03, 0.03, 0x8a7a4a);
    // a gyónó fülkéje (jobb): térdeplő, a válaszfalon a rács (ritka lécezés, hogy a pap arca látsszon)
    doboz(gy, 0.78, 0.22, 0.18, 0.62, 0.12, 0.3, keret); doboz(gy, 0.78, 0.95, -0.25, 0.62, 0.06, 0.25, keret);
    for (let q = 0; q < 3; q++) doboz(gy, 0.4, 1.1 + q * 0.225, 0.05, 0.075, 0.025, 0.7, keret);       // a rács: ritka vízszintes…
    for (let q = 0; q < 4; q++) doboz(gy, 0.4, 1.325, -0.25 + q * 0.2, 0.075, 0.55, 0.02, keret);      // …és függőleges lécek
    out.gyonoszek = vilagba(X, Z, ry, 2.85, -D / 2 + t + 0.55);
    out.papUl = { lx: 2.85, lz: -D / 2 + t + 0.5 }; out.gyonoTerdel = { lx: 2.85 + 0.78, lz: -D / 2 + t + 0.95 };
  }
  // a reverenda a szögön (jobb fal, elöl): fekete, hosszú, a vállfán
  { const rv = new THREE.Group(); rv.position.set(W / 2 - t - 0.1, 0, 1.9); rv.rotation.y = -Math.PI / 2; g.add(rv);
    const fek = mat(0x141416, { roughness: 0.92 });
    doboz(rv, 0, 2.06, 0, 0.5, 0.03, 0.04, FA); henger(rv, 0, 2.14, 0.02, 0.012, 0.12, 0x6a6a6a, 6);
    { const geo = new THREE.CylinderGeometry(0.2, 0.34, 1.55, 14, 1, true); const m = new THREE.Mesh(geo, fek); m.scale.z = 0.35; m.position.y = 1.27; m.castShadow = true; rv.add(m); }
    for (let q = 0; q < 9; q++) henger(rv, 0, 1.95 - q * 0.17, 0.075, 0.009, 0.01, 0x3a3a3a, 6);   // gombsor
    doboz(rv, 0, 1.98, 0.06, 0.07, 0.04, 0.01, 0xf2f0ea);                                         // a fehér gallér-betét
  }
  // a szárítókötél a bankjegyekkel (a gerendák alatt, keresztben), csipeszekkel
  { const k0 = [-2.3, 2.12, 0.95], k1 = [1.9, 2.12, 0.75];
    const L = Math.hypot(k1[0] - k0[0], k1[2] - k0[2]), kot = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, L, 5), mat(0xd8d0b8));
    kot.position.set((k0[0] + k1[0]) / 2, k0[1] - 0.04, (k0[2] + k1[2]) / 2); kot.rotation.set(0, Math.atan2(k1[0] - k0[0], k1[2] - k0[2]), Math.PI / 2, 'YXZ'); kot.rotation.z = 0; kot.rotation.x = Math.PI / 2; kot.rotation.y = Math.atan2(k1[0] - k0[0], k1[2] - k0[2]); g.add(kot);
    const TX = [bankjegyTextura('#7a6aa8', '20 000'), bankjegyTextura('#5a8a6a', '10 000'), bankjegyTextura('#b8865a', '5 000'), bankjegyTextura('#a85a5a', '2 000')];
    for (let q = 0; q < 13; q++) { const u = (q + 0.5) / 13, px = k0[0] + (k1[0] - k0[0]) * u, pz = k0[2] + (k1[2] - k0[2]) * u, sag = Math.sin(u * Math.PI) * 0.12;
      lap(g, TX[q % 4], px, k0[1] - 0.15 - sag, pz, 0.16, 0.08 * 2.0 * 0.5 + 0.06, Math.atan2(k1[0] - k0[0], k1[2] - k0[2]) + Math.PI / 2 + (R() - 0.5) * 0.3, (R() - 0.5) * 0.2);
      doboz(g, px, k0[1] - 0.07 - sag, pz, 0.012, 0.04, 0.01, 0xc8a87a); }
    for (const k of [k0, k1]) doboz(g, k[0], k[1], k[2], 0.06, 0.06, 0.06, 0x3a3a3a);
  }
  // a lavór a sámlin: szappanos víz, benne úszó bankjegyek, mellette mosópor
  { const lv = new THREE.Group(); lv.position.set(-0.9, 0, 0.55); g.add(lv);
    for (const [px, pz] of [[-0.18, -0.15], [0.18, -0.15], [-0.18, 0.15], [0.18, 0.15]]) doboz(lv, px, 0.24, pz, 0.05, 0.48, 0.05, FA);
    doboz(lv, 0, 0.5, 0, 0.5, 0.05, 0.42, FA);
    ph('pot_enamel_01', 0, 0.525, 0, 0, lv, 2.1);
    henger(lv, 0, 0.66, 0, 0.21, 0.01, mat(0xe8eef0, { roughness: 0.25, transparent: true, opacity: 0.85 }), 18);
    const TX = bankjegyTextura('#7a6aa8', '20 000'); for (let q = 0; q < 3; q++) lap(lv, TX, (R() - 0.5) * 0.18, 0.672, (R() - 0.5) * 0.14, 0.12, 0.06, R() * 6, -Math.PI / 2);
    doboz(lv, 0.42, 0.06, 0.1, 0.18, 0.26, 0.12, 0xe8d24a); lap(lv, feliratTex(['MOSÓPOR'], { w: 128, h: 64, alap: '#e8d24a', meret: 22 }), 0.42, 0.1, 0.161, 0.16, 0.1);
  }
  // asztal: demizsonok, üvegek, a rendelési könyv, a persely (lakatos fadoboz réssel), mellette szék
  { const a = new THREE.Group(); a.position.set(0.9, 0, -2.45); g.add(a);
    doboz(a, 0, 0.76, 0, 1.6, 0.06, 0.8, FA); for (const [px, pz] of [[-0.72, -0.33], [0.72, -0.33], [-0.72, 0.33], [0.72, 0.33]]) doboz(a, px, 0.38, pz, 0.06, 0.76, 0.06, FA2);
    prop('food-kit/wine-red', -0.5, 0.79, 0.1, 1.0, 0, a); prop('food-kit/wine-red', -0.35, 0.79, -0.15, 1.0, 1, a); prop('food-kit/glass', -0.15, 0.79, 0.2, 1.5, 0, a);
    doboz(a, 0.25, 0.8, 0.05, 0.3, 0.03, 0.22, 0x6a2a1a); lap(a, feliratTex(['RENDELÉSEK', 'Teca 5 l barack', 'Bokor-lagzi 40 l'], { w: 256, h: 160, meret: 26 }), 0.25, 0.817, 0.05, 0.28, 0.2, 0, -Math.PI / 2);
    doboz(a, 0.6, 0.92, -0.1, 0.26, 0.26, 0.2, 0x6a4a2a); doboz(a, 0.6, 1.055, -0.1, 0.12, 0.012, 0.02, 0x0a0a0a); doboz(a, 0.6, 0.86, 0.004, 0.05, 0.06, 0.02, 0xb89a40);
    lap(a, feliratTex(['PERSELY'], { w: 128, h: 48, alap: '#6a4a2a', toll: '#e8d8a8', meret: 26 }), 0.6, 0.97, 0.002, 0.2, 0.06);
    ph('plastic_monobloc_chair_01', 0.3, 0, 0.75, Math.PI + 0.3, a, 1.0);
    for (let q = 0; q < 2; q++) ph('jug_01', -0.95 + q * 0.3, 0, -0.1, q, a, 1.6);
  }
  // polc a hátsó falon üvegekkel, befőttekkel; feszület; falinaptár
  { doboz(g, -0.9, 1.6, -D / 2 + t + 0.15, 1.8, 0.04, 0.28, FA); doboz(g, -0.9, 2.05, -D / 2 + t + 0.15, 1.8, 0.04, 0.28, FA);
    for (let q = 0; q < 7; q++) prop('food-kit/wine-red', -1.65 + q * 0.25, 1.62, -D / 2 + t + 0.15, 0.85, q, g);
    for (let q = 0; q < 5; q++) henger(g, -1.6 + q * 0.32, 2.15, -D / 2 + t + 0.15, 0.06, 0.16, mat(q % 2 ? 0xc89a3a : 0x8a3a2a, { roughness: 0.3, transparent: true, opacity: 0.85 }), 10);
    doboz(g, 0.95, 2.1, -D / 2 + t + 0.03, 0.06, 0.62, 0.04, FA2); doboz(g, 0.95, 2.22, -D / 2 + t + 0.03, 0.36, 0.06, 0.04, FA2);
    lap(g, feliratTex(['2026', 'DECEMBER', 'Szőlősgazdák'], { w: 128, h: 180, meret: 22 }), 1.6, 1.65, -D / 2 + t + 0.02, 0.32, 0.45);
  }
  // kint: tűzifa a fal mentén, padka, rekeszek, egy kis lugas a kapu mellett
  { for (let q = 0; q < 2; q++) prop('nature-kit/log_stack', W / 2 + 0.7, 0, -1.5 + q * 2.2, 2.6, Math.PI / 2, g);
    ph('painted_wooden_bench', -2.6, 0, D / 2 + 0.7, 0, g, 1.0);
    for (let q = 0; q < 3; q++) ph('wooden_crate_01', 2.6 + (q % 2) * 0.1, q === 2 ? 0.45 : 0, D / 2 + 0.6 + (q % 2) * 0.55, q * 0.4, g, 0.9);
    ph('wicker_basket_01', 1.9, 0, D / 2 + 0.55, 0.3, g, 1.0);
    for (const sx of [-1, 1]) henger(g, -W / 2 - 1.5 + sx * 0.0, 1.1, D / 2 - 1 + sx * 1.6, 0.05, 2.2, FA, 6);
    doboz(g, -W / 2 - 1.5, 2.2, D / 2 - 1, 0.06, 0.06, 3.4, FA);
  }
  ctx.statikus(g, 'epulet');
  fuKivag(X, Z, ry, -W / 2 - 0.2, -D / 2 - 0.2, W / 2 + 0.2, D / 2 + 0.4);   // a présház padlója
  // ütközők (a kapunyílás szabad); a padló sík (PLATFORMOK), a kapu előtt rámpa a talajra
  const B = (lx, lz, w, d) => { const [a, b] = vilagba(X, Z, ry, lx, lz); ctx.utk.obb(a, b, w, d, ry); };
  B(0, -D / 2 + t / 2, W, t); B(-W / 2 + t / 2, 0, t, D); B(W / 2 - t / 2, 0, t, D);
  for (const sx of [-1, 1]) B(sx * (kapuW / 2 + ow / 2), D / 2 - t / 2, ow, t);
  B(-3.1, -2.15, 1.25, 1.2); B(-1.4, -2.1, 0.9, 0.9); B(2.85, -D / 2 + t + 0.55, 2.4, 1.0); B(0.9, -2.45, 1.7, 0.9);
  B(-W / 2 + t + 0.55, 0.55, 1.0, 3.6); B(-2.5, 2.5, 1.3, 0.8); B(-0.9, 0.55, 0.55, 0.5); B(W / 2 + 0.7, -0.4, 1.2, 4.4);
  const ex = Math.abs(s) > 0.5 ? D / 2 : W / 2, ez = Math.abs(s) > 0.5 ? W / 2 : D / 2;
  PLATFORMOK.push([X - ex + 0.2, X + ex - 0.2, Z - ez + 0.2, Z + ez - 0.05, Y]);
  // a kapu előtti rámpa (a +z vagy a −z felé, a kapu iránya szerint): a padlótól a talajig
  const kz = Z + (c > 0 ? 1 : -1) * D / 2, kint = kz + (c > 0 ? 1 : -1) * 2.2, yk = talaj(X, kint);
  if (c > 0) RAMPAK.push([X - kapuW / 2 - 0.4, X + kapuW / 2 + 0.4, kz - 0.05, kint, Y, yk]);
  else RAMPAK.push([X - kapuW / 2 - 0.4, X + kapuW / 2 + 0.4, kint, kz + 0.05, yk, Y]);
  ctx.lampa(...(() => { const [a, b] = vilagba(X, Z, ry, 0, 0.3); return [a, Y + HF - 0.3, b]; })(), 7, 'utca');
  // a tájszórás (a korábban lerakott szőlőtőkék, fűcsomók) a ház és az udvar téglalapjából ki
  const x0 = X - ex - 2.5, x1 = X + ex + 2.5, z0 = Z - ez - 2.5, z1 = Z + ez + 3.5;
  for (const gr of ctx.szoro.groups.values()) gr.list = gr.list.filter(r => !(r[0] > x0 && r[0] < x1 && r[2] > z0 && r[2] < z1));
  ctx.utk.box(x0 + 2.4, x0 + 2.5, z0, z1, 0.01);   // jelölő (alacsony, nem akadály): a később futó tájszórás ide se tegyen
  ctx.horgony('csutortok:preshaz', ...vilagba(X, Z, ry, 0, D / 2 + 1.2), null, { tipus: 'pont', Y, ry });
  return { ...out, X, Z, ry, W, D, kapu: vilagba(X, Z, ry, 0, D / 2 + 1.0) };
}

// ==================================================================================================== a Gyári raktára
function raktar(ctx, P) {
  const { x: X, z: Z, ry, W, D, udvarW: UW, udvarD: UD } = P, out = {};
  const Y = talaj(X, Z);
  const g = new THREE.Group(); g.name = 'csutortok:raktar'; g.position.set(X, Y, Z); g.rotation.y = ry;
  const HF = 5.0, t = 0.2, LEMEZ = 0x8c9290, LEMEZ2 = 0x6e7472, ROZSDA = 0x8a5a3e, BETON = 0x9a968c;
  const kapuW = 4.6, kapuH = 3.9, ajtoX = 5.0;
  doboz(g, 0, -0.15, 0, W + 0.8, 0.36, D + 0.8, BETON);                                    // betonlemez
  doboz(g, 0, -0.14, D / 2 + 3.2, kapuW + 2, 0.32, 6.0, 0x8a867c);                         // a kapu előtti beton
  // hullámlemez falak: függőleges bordák (sötétebb csíkok), rozsdafoltok alul
  const fal = (lx, lz, w, d, ryy) => { const f = new THREE.Group(); f.position.set(lx, 0, lz); f.rotation.y = ryy; g.add(f);
    doboz(f, 0, HF / 2, 0, w, HF, t, LEMEZ);
    for (let q = -w / 2 + 0.15; q < w / 2; q += 0.3) doboz(f, q, HF / 2, t / 2 + 0.012, 0.06, HF - 0.05, 0.025, LEMEZ2);
    for (let q = 0; q < Math.floor(w / 3); q++) doboz(f, -w / 2 + 1 + q * 3 + R(), 0.35, t / 2 + 0.03, 0.8 + R(), 0.5 + R() * 0.4, 0.01, ROZSDA);
    return f; };
  fal(0, -D / 2, W, 0, 0);                                                                  // hátsó (kisajtóval)
  for (const sx of [-1, 1]) fal(sx * W / 2, 0, D, 0, Math.PI / 2);
  const ow = (W - kapuW) / 2; for (const sx of [-1, 1]) fal(sx * (kapuW / 2 + ow / 2), D / 2, ow, 0, 0);
  doboz(g, 0, kapuH + (HF - kapuH) / 2, D / 2, kapuW, HF - kapuH, t, LEMEZ);
  // a hátsó kisajtó: nyílás (a fal fölé tett sötét keret, a résben nincs fal-ütköző), félig nyitott acélajtó
  doboz(g, ajtoX, 1.05, -D / 2 - 0.02, 1.1, 2.15, 0.26, 0x2a2e30);
  { const a = new THREE.Group(); a.position.set(ajtoX - 0.5, 0, -D / 2 - 0.12); a.rotation.y = 1.2; g.add(a); doboz(a, 0.5, 1.03, 0, 1.0, 2.05, 0.05, 0x5a6a5e); doboz(a, 0.85, 1.0, -0.04, 0.12, 0.04, 0.03, 0x1a1a1a); }
  // a tolókapu félrehúzva (a fal előtt), a sínnel
  { const k = new THREE.Group(); k.position.set(kapuW / 2 + 2.4, 0, D / 2 + 0.25); g.add(k);
    doboz(k, 0, kapuH / 2, 0, kapuW, kapuH, 0.08, 0x7a8280); for (let q = -kapuW / 2 + 0.2; q < kapuW / 2; q += 0.3) doboz(k, q, kapuH / 2, 0.05, 0.06, kapuH - 0.05, 0.02, 0x5e6664); }
  doboz(g, 0, kapuH + 0.12, D / 2 + 0.25, W - 1, 0.12, 0.12, 0x3a3e40);
  // ablaksor fent (sötét, poros üveg)
  for (const sx of [-1, 1]) for (let q = -3; q <= 3; q += 1.5) doboz(g, sx * (W / 2 + 0.01), 3.9, q, 0.04, 0.6, 1.1, 0x2a3236);
  // alacsony nyeregtető (a gerinc x mentén), rácsos tartók bentről
  const RISE = 1.4, Lr = Math.hypot(D / 2 + 0.4, RISE);
  for (const sz of [-1, 1]) { const tg = new THREE.Group(); tg.position.set(0, HF + RISE / 2, sz * (D / 4 + 0.1)); tg.rotation.x = sz * Math.atan2(RISE, D / 2 + 0.4); g.add(tg);
    doboz(tg, 0, 0, 0, W + 0.6, 0.08, Lr, 0x7a7e7a); for (let q = -W / 2; q < W / 2; q += 0.4) doboz(tg, q, 0.05, 0, 0.05, 0.03, Lr, 0x666a68); }
  { const sh = new THREE.Shape(); sh.moveTo(-D / 2, 0); sh.lineTo(D / 2, 0); sh.lineTo(0, RISE); sh.lineTo(-D / 2, 0); const geo = new THREE.ShapeGeometry(sh);
    for (const sx of [-1, 1]) { const m = new THREE.Mesh(geo, mat(LEMEZ)); m.rotation.y = sx * Math.PI / 2; m.position.set(sx * W / 2, HF, 0); g.add(m); } }
  for (let q = -W / 2 + 2; q < W / 2; q += 3) { doboz(g, q, HF - 0.1, 0, 0.12, 0.2, D, 0x4a4e50); }
  // raklapállványok (két sor) a kék kannákkal (a polcokon statikusan; a LAGZI-tétel a motoré)
  const KEK = mat(0x1f4f9a, { roughness: 0.55 }), NARANCS = 0xc86a2a;
  const allvany = (lx, lz, L) => {
    for (const sx of [-L / 2, 0, L / 2]) for (const sz of [-0.5, 0.5]) doboz(g, lx + sx, 1.5, lz + sz, 0.08, 3.0, 0.08, NARANCS);
    for (const h of [0.15, 1.45, 2.75]) { doboz(g, lx, h, lz - 0.5, L, 0.1, 0.06, 0x2a4a8a); doboz(g, lx, h, lz + 0.5, L, 0.1, 0.06, 0x2a4a8a); doboz(g, lx, h + 0.07, lz, L, 0.04, 1.0, 0x8a6a44); }
    for (const h of [0.27, 1.57]) for (let q = -L / 2 + 0.25; q < L / 2 - 0.1; q += 0.36) for (const qz of [-0.25, 0.22]) if (R() > 0.12) { const k = doboz(g, lx + q, h + 0.21, lz + qz, 0.3, 0.42, 0.2, KEK); k.rotation.y = (R() - 0.5) * 0.2; }
    for (let q = -L / 2 + 0.4; q < L / 2; q += 0.6) if (R() > 0.4) ph('wooden_crate_02', lx + q, 2.82, lz, R() * 0.3, g, 0.8);
  };
  allvany(-4.2, -3.6, 5.2); allvany(-4.2, 0.4, 5.2);
  out.allvanyok = [[-4.2, -3.6, 5.6, 1.2], [-4.2, 0.4, 5.6, 1.2]];
  // palackozó asztal tölcsérrel, üres üvegek ládákban, címketekercs
  { const a = new THREE.Group(); a.position.set(1.4, 0, 0.6); g.add(a);
    doboz(a, 0, 0.88, 0, 2.2, 0.06, 0.8, 0x7a7a72); for (const [px, pz] of [[-1, -0.35], [1, -0.35], [-1, 0.35], [1, 0.35]]) doboz(a, px, 0.44, pz, 0.06, 0.88, 0.06, 0x4a4a4a);
    for (let q = 0; q < 8; q++) prop('food-kit/wine-red', -0.85 + q * 0.18, 0.91, -0.15 + (q % 2) * 0.12, 0.9, q, a);
    henger(a, 0.6, 1.15, 0.15, 0.14, 0.24, 0x9a9a92, 12, 0.02);
    lap(a, cimkeTex(), 0.1, 0.915, 0.25, 0.3, 0.2, 0, -Math.PI / 2);
    for (let q = 0; q < 2; q++) ph('wooden_crate_01', -0.6 + q * 0.9, 0, 0.75, q, a, 0.8);
  }
  // az iroda (jobb első sarok): üvegfal fakerettel, asztal, naptár — „ITT DOHÁNYOZNI TILOS” a benzin mellett
  { const o = new THREE.Group(); o.position.set(6.6, 0, 2.6); g.add(o);
    doboz(o, -1.2, 1.2, 0, 0.08, 2.4, 3.2, 0x5a4a3a); doboz(o, 0.4, 1.2, -1.6, 3.2, 2.4, 0.08, 0x5a4a3a);
    doboz(o, -1.2, 1.5, 0.3, 0.04, 1.0, 2.2, mat(0x8aa0a8, { roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.35 }));
    doboz(o, 0.6, 0.75, 0.2, 1.4, 0.05, 0.7, FA); doboz(o, 0.6, 0.38, 0.2, 1.3, 0.72, 0.6, 0x4a3a2a);
    ph('plastic_monobloc_chair_01', 0.4, 0, 0.9, Math.PI, o, 1.0);
    lap(o, feliratTex(['ITT DOHÁNYOZNI TILOS', 'a benzin mellett is'], { w: 256, h: 96, alap: '#c8322a', toll: '#f2efe6', meret: 22 }), -1.15, 1.9, -0.5, 0.6, 0.22, -Math.PI / 2);
  }
  // a benzines hordók helye (a hordók a motoré: felrobbannak) — csak a padlón az olajfolt
  out.hordok = [[-7.6, 3.0], [0.8, -3.7], [6.4, -0.6]];
  for (const [hx, hz] of out.hordok) { const m = new THREE.Mesh(new THREE.CircleGeometry(1.1, 18), mat(0x2a2620, { roughness: 0.2 })); m.rotation.x = -Math.PI / 2; m.position.set(hx, 0.035, hz); g.add(m); }
  out.lagzi = [5.8, -3.6];           // a LAGZI-raklap (a kannák a motoré)
  out.ajto = [ajtoX, -D / 2];
  // lámpák a csarnokban (este a fény) — a motor kapcsol rájuk PointLightot a tűzhöz
  for (const q of [-5, 0, 5]) { doboz(g, q, HF - 0.6, 0, 0.6, 0.08, 0.3, 0x2a2a2a); henger(g, q, HF - 0.35, 0, 0.01, 0.5, 0x2a2a2a, 4); }
  // ---------------------------------------------------------------- az udvar
  // a Gyári furgonja (doboz-karosszéria, kitalált felirat)
  { const f = new THREE.Group(); f.position.set(8.6, 0, 10.2); f.rotation.y = -0.25; g.add(f);   // az orra (z ≈ 12,5) a kerítésen belül marad
    const FEH = mat(0xe8e6e0, { roughness: 0.45, metalness: 0.2 });
    doboz(f, 0, 1.35, -0.6, 2.0, 1.9, 3.4, FEH); doboz(f, 0, 1.0, 1.75, 1.95, 1.2, 1.3, FEH); doboz(f, 0, 1.75, 1.55, 1.9, 0.6, 0.9, 0x2a3640);
    doboz(f, 0, 0.55, 2.45, 1.9, 0.3, 0.1, 0x3a3a3a); for (const sx of [-0.75, 0.75]) doboz(f, sx, 0.95, 2.42, 0.25, 0.14, 0.03, 0xf2eccc);
    for (const [px, pz] of [[-0.95, 1.6], [0.95, 1.6], [-0.95, -1.4], [0.95, -1.4]]) { const k = henger(f, px, 0.36, pz, 0.36, 0.26, 0x1a1a1a, 14); k.rotation.z = Math.PI / 2; }
    for (const sx of [-1, 1]) lap(f, feliratTex(['GYÁRI', 'pálinka-jellegű szeszesital', 'Bokor és Társa'], { w: 512, h: 160, alap: '#e8e6e0', toll: '#7a1e1a', meret: 58 }), sx * 1.011, 1.45, -0.6, 2.8, 0.88, sx * Math.PI / 2);
    out.furgon = vilagba(X, Z, ry, 8.6, 10.2);
  }
  // IBC-tartályok (fehér tartály rácskeretben), aggregát, raklapok, az őrök asztala sörösüvegekkel, kártyával
  { for (const [px, pz] of [[-8.5, 9.0], [-8.5, 10.4]]) { const t2 = new THREE.Group(); t2.position.set(px, 0, pz); g.add(t2);
      doboz(t2, 0, 0.12, 0, 1.2, 0.24, 1.0, 0x5a5a5a); doboz(t2, 0, 0.72, 0, 1.08, 0.96, 0.92, mat(0xe8e8dc, { roughness: 0.4, transparent: true, opacity: 0.9 }));
      for (const sx of [-0.56, 0.56]) for (const h of [0.5, 0.95]) doboz(t2, sx, h, 0, 0.03, 0.03, 1.0, 0x8a8a8a); }
    { const a = new THREE.Group(); a.position.set(-5.5, 0, 12.5); g.add(a); doboz(a, 0, 0.45, 0, 1.3, 0.8, 0.7, 0xc8a020); doboz(a, 0, 0.9, 0, 1.0, 0.1, 0.5, 0x2a2a2a); henger(a, 0.7, 1.1, -0.2, 0.04, 0.6, 0x3a3a3a, 6); }
    for (let q = 0; q < 4; q++) { const r0 = new THREE.Group(); r0.position.set(-11 + (q % 2) * 0.3, q * 0.15, 4 + Math.floor(q / 2) * 1.4); r0.rotation.y = R() * 0.2; g.add(r0);
      for (const sz of [-0.45, 0, 0.45]) doboz(r0, 0, 0.05, sz, 1.2, 0.1, 0.12, 0x9a7a52); for (let k = 0; k < 5; k++) doboz(r0, -0.5 + k * 0.25, 0.12, 0, 0.1, 0.03, 1.0, 0xa88a5e); }
    const o = new THREE.Group(); o.position.set(-2.6, 0, 9.4); g.add(o);
    ph('plastic_monobloc_chair_01', -0.6, 0, 0, 0.6, o, 1.0); ph('plastic_monobloc_chair_01', 0.7, 0, 0.2, -2.4, o, 1.0);
    doboz(o, 0, 0.7, 0.1, 0.9, 0.04, 0.6, 0xe8e8e0); for (const [px, pz] of [[-0.4, -0.2], [0.4, -0.2], [-0.4, 0.4], [0.4, 0.4]]) doboz(o, px, 0.35, pz, 0.04, 0.7, 0.04, 0xd8d8d0);
    for (let q = 0; q < 3; q++) prop('food-kit/wine-red', -0.3 + q * 0.2, 0.72, 0.2, 0.7, q, o);
    for (let q = 0; q < 5; q++) { const k = doboz(o, -0.15 + q * 0.07, 0.725, -0.05 + (q % 2) * 0.05, 0.06, 0.004, 0.09, 0xf2efe6); k.rotation.y = q * 0.5; }
    ph('metal_jerrycan', 1.4, 0, -0.6, 0.4, o, 1.0); ph('old_tyre', -1.6, 0, -0.9, 0, o, 1.0);
  }
  // reflektor az oszlopon (a kapu bal oldalán) — este ez világítja meg az udvart
  { const px = -4.2, pz = D / 2 + 4.2; henger(g, px, 3.4, pz, 0.08, 6.8, 0x4a4a4a, 8); doboz(g, px, 6.7, pz + 0.2, 0.5, 0.32, 0.25, 0x2a2a2a); doboz(g, px, 6.7, pz + 0.33, 0.44, 0.26, 0.01, 0xfff2c0);
    const [lx, lz] = vilagba(X, Z, ry, px, pz + 1.0); ctx.lampa(lx, Y + 6.4, lz, 16, 'utca'); }
  // tábla a kapunál
  lap(g, feliratTex(['GYÁRI KFT. — RAKTÁR', 'Idegeneknek belépni tilos', 'A kutya harap. A kutyát eladtuk.'], { w: 512, h: 200, alap: '#e8e4d8', toll: '#2a2420', meret: 44 }), 3.2, 1.6, UD / 2 - 0.15 + 0.0, 1.8, 0.7, 0);
  { henger(g, 2.4, 0.9, UD / 2 - 0.15, 0.04, 1.8, 0x5a5a5a, 6); henger(g, 4.0, 0.9, UD / 2 - 0.15, 0.04, 1.8, 0x5a5a5a, 6); }
  // gaz a fal tövében és a kerítés mentén (kis bokrok a nature-kitből)
  for (let q = 0; q < 26; q++) { const side = q % 4, u = R(); let px, pz;
    if (side === 0) { px = -W / 2 - 0.4 - R() * 0.6; pz = -D / 2 + u * D; } else if (side === 1) { px = W / 2 + 0.4 + R() * 0.6; pz = -D / 2 + u * D; } else if (side === 2) { px = -UW / 2 + 0.6 + u * (UW - 1.2); pz = -UD / 2 + 0.6; } else { px = -UW / 2 + 0.6; pz = -UD / 2 + u * UD; }
    prop(R() < 0.5 ? 'nature-kit/grass_large' : 'nature-kit/plant_bushSmall', px, 0, pz, 1.6 + R() * 1.2, R() * 6, g); }
  ctx.statikus(g, 'epulet');
  fuKivag(X, Z, ry, -W / 2 - 0.1, -D / 2 - 0.1, W / 2 + 0.1, D / 2 + 6.3);   // a csarnok betonja és a kapu előtti beton
  // ütközők: a falak (kapu és kisajtó nyitva), állványok, asztal, iroda, furgon, IBC, aggregát
  const B = (lx, lz, w, d, r2 = 0) => { const [a, b] = vilagba(X, Z, ry, lx, lz); ctx.utk.obb(a, b, w, d, ry + r2); };
  B((-W / 2 + ajtoX - 0.55) / 2, -D / 2, ajtoX - 0.55 + W / 2, t + 0.1); B((ajtoX + 0.55 + W / 2) / 2, -D / 2, W / 2 - ajtoX - 0.55, t + 0.1);
  for (const sx of [-1, 1]) { B(sx * W / 2, 0, t + 0.1, D); B(sx * (kapuW / 2 + ow / 2), D / 2, ow, t + 0.1); }
  for (const [lx, lz, w, d] of out.allvanyok) B(lx, lz, w, d);
  B(1.4, 0.6, 2.3, 0.9); B(6.6 - 1.2, 2.6, 0.2, 3.2); B(6.6 + 0.4, 2.6 - 1.6, 3.2, 0.2); B(7.2, 2.8, 1.5, 0.8);
  B(8.6, 10.2, 2.2, 4.8, -0.25); B(-8.5, 9.7, 1.3, 2.6); B(-5.5, 12.5, 1.4, 0.8); B(-2.6, 9.5, 1.0, 0.7); B(-10.9, 4.7, 1.4, 2.6);
  B(kapuW / 2 + 2.4, D / 2 + 0.25, kapuW, 0.2);
  // a drótkerítés az udvar körül: elöl kapu (nyitva), hátul rés a lopakodáshoz (a rejtek a rés mögött)
  const KP = [[-UW / 2, -UD / 2], [UW / 2, -UD / 2], [UW / 2, UD / 2], [-UW / 2, UD / 2], [-UW / 2, -UD / 2]].map(([lx, lz]) => vilagba(X, Z, ry, lx, lz));
  const resT = (ajtoX + UW / 2) / UW;   // a hátsó szakasz (0. pont → 1.) rése a kisajtó vonalában
  kerites(ctx, KP, 'drot', { kapu: [[0, resT - 0.03, resT + 0.03], [2, 0.42, 0.58]], utk: true });
  out.res = [ajtoX, -UD / 2]; out.rejtek = [ajtoX + 0.6, -UD / 2 - 2.6]; out.kapuKint = [0, UD / 2 + 3];
  // a tájszórás a telekről ki
  const ex = UW / 2 + 3, ez = UD / 2 + 4;
  for (const gr of ctx.szoro.groups.values()) gr.list = gr.list.filter(r => !(Math.abs(r[0] - X) < ex && Math.abs(r[2] - Z) < ez));
  ctx.horgony('csutortok:raktar', ...vilagba(X, Z, ry, 0, UD / 2 + 4), null, { tipus: 'pont', ry });
  return { ...out, X, Z, Y, ry, W, D, UW, UD };
}
let CIMKE_T = null;
function cimkeTex() { return CIMKE_T ||= feliratTex(['GYÁRI', 'PÁLINKA-JELLEGŰ', 'SZESZESITAL'], { w: 256, h: 160, alap: '#efe8d4', toll: '#7a1e1a', meret: 34 }); }

export function epit(ctx) {
  const p = preshaz(ctx, PRESHAZ);
  const r = raktar(ctx, RAKTAR);
  return { preshaz: p, raktar: r };
}
