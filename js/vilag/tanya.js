// Kisüsti — Nagyapa tanyája (0,0): az index.html v0.2-es udvara modulba emelve, ugyanazzal az elrendezéssel és
// interakciós célpontokkal (tag kind: house, cellar, well, still, barrel, fruit, market). A célzott tárgyak dinamikusak
// (raycastolhatók), a többi statikus (összevonva).
import * as THREE from 'three';
import { prop } from './betolto.js';
import { recolor, PAL, mat } from './paletta.js';
import { haz, kerites, doboz, henger, T } from './epulet.js';
import { talaj } from './terep.js';
import { loca } from '../szereplok/kiegeszitok.js';
import { parasztHaz, pajta as pajta5, leckerites, kapu, kut, kertiAsztal, farakas, tanyaAnyagok } from './tanyahaz.js';
import { faGeo, faCsoport, faPeldanyok } from './fa5.js';
import { ph } from './polyhaven.js';
import { Epito, hengerGeo } from './geo.js';
import { DRINKS, TYPES, ft } from '../../sim.js';

export const ROAD_Z = 16.5;
export const GATE = new THREE.Vector3(0, 0, 13.4);
const FK = n => 'fantasy-town-kit/' + n;

function mesh(geo, m, x, y, z, parent) { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = me.receiveShadow = true; parent.add(me); return me; }
/** Láthatatlan, de célozható gömb a kicsi tárgyak köré. */
/** 2026-12-14 (MAX M2, „a tanya előtt egy sötét korong lebeg”): a gyümölcsös üres ültetőhelyének felásott földkupaca.
 *  A régi kupac sima, egyszínű, 0,22-re lapított félgömb volt (szereplok.js _slot): éles pereme és árnyéka miatt a
 *  képeslapon a fű fölött lebegő barna tányérnak hatott. Ez göröngyös, a pereme 4 cm-rel a talajba fut (nincs látható él),
 *  a közepe nedves-sötét, a széle száraz-világos, körülötte rögök. Origó: a talaj, méretezés nélkül használandó. */
let KUPAC_GEO = null, KUPAC_M = null;
export function ultetoKupac(R0 = 0.62) {
  if (!KUPAC_GEO) {
    const pos = [], col = [], idx = [], RING = 6, SEG = 22, c = new THREE.Color(), sot = new THREE.Color(0x2e2218), vil = new THREE.Color(0x5e4a34), gyep = new THREE.Color(0x56702c);
    const zaj = (a, r) => Math.sin(a * 5.3 + r * 7.1) * 0.5 + Math.sin(a * 11.7 - r * 3.3) * 0.3 + Math.sin(a * 2.1 + 1.7) * 0.2;
    pos.push(0, 0.13, 0); c.copy(sot); col.push(c.r, c.g, c.b);
    for (let i = 1; i <= RING; i++) for (let k = 0; k < SEG; k++) {
      const t = i / RING, a = k / SEG * Math.PI * 2, r = R0 * t * (1 + zaj(a, t) * 0.09);
      const y = i === RING ? -0.05 : 0.13 * Math.pow(1 - t * t, 1.6) + zaj(a * 1.7, t * 3) * 0.03 * (1 - t);
      pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
      // a perem a gyep színébe fut (a fű és a föld határa nem éles vonal: e nélkül barna tányérnak hatott)
      c.copy(sot).lerp(vil, Math.min(1, Math.pow(t, 1.6) + zaj(a * 3, t) * 0.12)).lerp(gyep, Math.max(0, (t - 0.6) / 0.4) ** 1.5); col.push(c.r, c.g, c.b);
    }
    for (let k = 0; k < SEG; k++) idx.push(0, 1 + (k + 1) % SEG, 1 + k);
    for (let i = 1; i < RING; i++) for (let k = 0; k < SEG; k++) {
      const a = 1 + (i - 1) * SEG + k, b = 1 + (i - 1) * SEG + (k + 1) % SEG, d = a + SEG, e = b + SEG;
      idx.push(a, b, d, b, e, d);
    }
    // rögök a kupac szélén és a fűben (a kiásott föld)
    const rog = new THREE.DodecahedronGeometry(1, 0), rp = rog.getAttribute('position'), rogN = 9;
    for (let n = 0; n < rogN; n++) {
      const a = n * 2.4 + 0.3, r = R0 * (0.75 + (n % 3) * 0.18), s = 0.035 + (n % 4) * 0.012, o = pos.length / 3;
      for (let v = 0; v < rp.count; v++) { pos.push(Math.cos(a) * r + rp.getX(v) * s, rp.getY(v) * s * 0.7 + 0.01, Math.sin(a) * r + rp.getZ(v) * s); c.copy(vil).lerp(sot, 0.35); col.push(c.r, c.g, c.b); }
      const ri = rog.getIndex(); if (ri) for (let q = 0; q < ri.count; q++) idx.push(o + ri.getX(q)); else for (let q = 0; q < rp.count; q++) idx.push(o + q);
    }
    KUPAC_GEO = new THREE.BufferGeometry();
    KUPAC_GEO.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); KUPAC_GEO.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    KUPAC_GEO.setIndex(idx); KUPAC_GEO.computeVertexNormals();
    KUPAC_M = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }); KUPAC_M.name = 'foldkupac';
  }
  const m = new THREE.Mesh(KUPAC_GEO, KUPAC_M); m.receiveShadow = true; m.castShadow = false; m.name = 'ultetokupac';
  return m;
}
export function hitProxy(parent, r, y = 0) {
  const h = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  h.position.y = y; parent.add(h); return h;
}
const FRUIT_MODEL = { szilva: ['food-kit/apple', PAL.szilva, [1, 1.12, 1]], barack: ['food-kit/apple', PAL.barack, [1, 1, 1]], korte: ['food-kit/pear', null, [1, 1, 1]] };
/** Gyümölcs (palettacserés alma/körte). */
export function fruitObj(ctx, t, x, y, z, s = 1.5, parent = null) {
  const g = new THREE.Group(); g.position.set(x, y, z); if (parent) parent.add(g); else ctx.dinamikus(g);
  const [key, pal, sh] = FRUIT_MODEL[t];
  const m = prop(key, 0, -0.14, 0, sh.map(v => v * s), ctx.rnd() * 6, g); if (pal) recolor(m, pal);
  return g;
}

/** A gyümölcs helye a fa saját lombjából: a lomb alsó harmadának csúcsai közül azimutonként a legkülső, egy kicsit
 *  befelé és lejjebb (a gyümölcs a levél alatt lóg, nem a levegőben). Fa-helyi koordináták [x, y, z]. */
function lombAlja(lomb, azimutok) {
  const P = lomb.getAttribute('position'); let y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const hatar = y0 + (y1 - y0) * 0.38;
  return azimutok.map(a => {
    let leg = null, legR = -1, kozel = null, kozelD = Infinity;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (y > hatar) continue;
      let d = Math.atan2(z, x) - a; d = Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
      if (d < kozelD) { kozelD = d; kozel = [x, y, z]; }
      const r = Math.hypot(x, z); if (d < 0.7 && r > legR) { legR = r; leg = [x, y, z]; }
    }
    const [x, y, z] = leg || kozel || [Math.cos(a), y0, Math.sin(a)];
    return [x * 0.72, y - 0.04, z * 0.72];   // a kártya külső csúcsa a levél hegye: a gyümölcs beljebb, a lomb alatt
  });
}

function haz0Y(x, z, W, D) { let hi = -1e9; for (const [a, b] of [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2], [0, 0]]) hi = Math.max(hi, talaj(x + a, z + b)); return hi + 0.04; }

/** A kisüst (a játék főszereplője): téglapadka, rézüst, sisak, páracső, hűtő, kémény. A második üst is ez (js/lerakas.js). */
export function ustModell(M5 = tanyaAnyagok()) {
  const still = new THREE.Group(), copper = M5.rez;
  mesh(new THREE.BoxGeometry(1.5, 0.5, 1.5), M5.tegla, 0, 0.25, 0, still);
  mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.9, 20), copper, 0, 0.95, 0, still);
  mesh(new THREE.SphereGeometry(0.55, 20, 14), copper, 0, 1.42, 0, still).scale.y = 0.75;
  mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.5, 20), copper, 0, 1.95, 0, still);
  const pipe = mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 20), copper, 0.75, 2.12, 0, still); pipe.rotation.z = Math.PI / 2 - 0.15;
  mesh(hengerGeo(0.4, 0.4, 1.2, 20), M5.rozsda, 1.55, 0.6, 0, still);
  mesh(hengerGeo(0.12, 0.12, 2.4, 14), M5.rozsda, 0, 3.2, -0.5, still);
  return still;
}

export function epitTanya(ctx) {
  const R = ctx.rnd, st = (o, l = 'kozep') => ctx.statikus(o, l);
  const S = { add: (...o) => o.forEach(x => (x.isLight ? ctx.scene.add(x) : ctx.dinamikus(x))) };   // a fények a jelenet gyökerében maradnak
  const out = { fruits: [], gateLights: [], piac: [] };

  // ---- ház (v5): saját parasztház valódi anyagokkal (tanyahaz.js); az ajtólap célozható
  const M5 = tanyaAnyagok();
  const H = parasztHaz(ctx, { x: -8, z: -5.7, W: 8.4, D: 5.4 });
  const door = H.ajto; S.add(door);
  ctx.tag(door, { kind: 'house' }); ctx.cimke(door, 'HÁZ', 2.4);
  out.door = door; out.haz = H;
  st(ph('painted_wooden_bench', -10.6, H.y, -2.25, 0), 'kozep');
  st(ph('plastic_monobloc_chair_01', -5.3, H.y, -1.9, 2.6), 'kozep');
  st(ph('propane_tank', -3.95, H.y, -7.9, 0.4), 'kozep');
  st(ph('wooden_ladder', -12.45, H.y, -6.2, Math.PI / 2), 'kozep').rotation.z = 0.32;
  // pinceajtó, kút
  // 2026-11-28 („visual level of detail”): a lapos barna doboz helyén kétszárnyú, a ház felé enyhén emelkedő pinceajtó
  // téglakáván — résekkel álló deszkák, vasalt hevederek, rozsdás pántok, karika és lakat; egy Epito, anyagonként egy háló
  const hatch = new THREE.Group(); hatch.position.set(-3.2, talaj(-3.2, -2.4) + 0.06, -2.4); S.add(hatch);
  {
    const E = new Epito(), lejt = -0.07;
    for (const z of [0.6, -0.6]) E.doboz(M5.tegla, 0, -0.03, z, 1.74, 0.28, 0.14);
    for (const x of [0.8, -0.8]) E.doboz(M5.tegla, x, -0.03, 0, 0.14, 0.28, 1.06);
    E.doboz(M5.belso, 0, 0.02, 0, 1.46, 0.02, 1.06);                                    // a rések mögött sötét
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) E.doboz(M5.gerenda, s * (0.105 + i * 0.178), 0.125 + i * 0.002, 0, 0.168, 0.045, 1.1, 0, lejt, (i % 2 ? 0.012 : -0.01));
      for (const z of [0.36, -0.36]) E.doboz(M5.vas, s * 0.37, 0.153, z, 0.66, 0.012, 0.055, 0, lejt);
      E.doboz(M5.vas, s * 0.37, 0.155, 0, 0.05, 0.012, 0.74, 0, lejt, s * 0.0);
      for (const z of [0.36, -0.36]) E.doboz(M5.rozsda, s * 0.79, 0.15, z, 0.16, 0.02, 0.07);   // pánt a kávára
    }
    E.add(new THREE.TorusGeometry(0.045, 0.008, 6, 14), M5.vas, 0.09, 0.165, 0.18, 0, Math.PI / 2);
    E.doboz(M5.rozsda, 0, 0.165, 0.18, 0.06, 0.016, 0.04);
    E.doboz(M5.rez, -0.02, 0.15, 0.27, 0.05, 0.06, 0.02);                                // lakat
    hatch.add(E.epit('pinceajto'));
  }
  ctx.tag(hatch, { kind: 'cellar' }); ctx.cimke(hatch, 'PINCE', 0.8); out.hatch = hatch;
  const well = new THREE.Group(); well.position.set(-11, talaj(-11, 3), 3);
  { const kg = kut(ctx, -11, 3); kg.position.set(11, -well.position.y, -3); well.add(kg); }
  S.add(well);
  ph('wooden_bucket_01', 0.55, 0.93, 0.2, 0.4, well);
  st(ph('watering_can_metal_01', -9.9, talaj(-9.9, 3.9), 3.9, 1.2), 'kozep');
  ctx.tag(well, { kind: 'well' }); ctx.cimke(well, 'KÚT', 2.6); out.well = well;

  // ---- pajta: 3 × 2 rács, fa falak, elöl nyitott, deszkatető
  // a pajta padlószintje a lejtő legmagasabb sarka + 4 cm (epulet.js alap); minden, ami benne áll (üst, hordó, munkapad,
  // farakás, palackozó), ehhez kerül (out.pajtaY). 2026-11-14: lab: null = valóban nincs lábazat (addig 0,42 m-es betontömb volt).
  const pajtaY = haz0Y(7, -7.2, 7.8, 5.2);
  const pajta = pajta5(ctx, { x: 7, z: -7.2, W: 7.8, D: 5.2, y: pajtaY });
  {
    out.pajtaY = pajta.y;
    const E = new Epito();
    farakas(E, M5, 4.3, pajta.y, -9.2, 0, 14, 5);
    farakas(E, M5, 4.3, pajta.y, -8.65, 0, 13, 4);
    // munkapad: vastag deszkalap, lábak, alsó polc
    E.doboz(M5.gerenda, 9.75, pajta.y + 0.86, -5.6, 0.75, 0.07, 1.9); for (const [dx, dz] of [[-0.3, -0.85], [0.3, -0.85], [-0.3, 0.85], [0.3, 0.85]]) E.doboz(M5.gerenda, 9.75 + dx, pajta.y + 0.42, -5.6 + dz, 0.08, 0.84, 0.08);
    E.doboz(M5.gerenda, 9.75, pajta.y + 0.2, -5.6, 0.68, 0.04, 1.8);
    const g = E.epit('pajta-berendezes');
    for (const [id, x, z, ry, y] of [['wooden_axe', 9.6, -5.3, 0.4, 0.9], ['jug_01', 9.9, -6.1, 0, 0.9], ['metal_jerrycan', 10.3, -9.0, 0.3, 0], ['wooden_crate_01', 3.9, -5.4, 0.2, 0], ['wooden_crate_02', 3.95, -5.4, 0.5, 0.52],
      ['Barrel_01', 10.3, -8.0, 0, 0], ['can_rusted', 9.6, -6.35, 0, 0.9], ['wicker_basket_01', 1.8, 5.2, 0.6, 0]]) ph(id, x, (y ? pajta.y + y : talaj(x, z)), z, ry, g);
    const asó = ph('rusted_spade_01', 10.85, pajta.y, -4.75, -0.3, g); asó.rotation.z = 0.25;
    st(g);
  }
  // ---- üst (saját modell: a játék főszereplője)
  const still = ustModell(); still.position.set(6.2, pajta.y, -7.6); S.add(still);
  ctx.utk.kor(6.2, -7.6, 0.9); ctx.utk.kor(7.75, -7.6, 0.45);
  ctx.tag(still, { kind: 'still' }); out.stillLbl = ctx.cimke(still, 'ÜST', 2.5); out.still = still;
  // a tűz fénye a jelenet gyökerében (ha a távolsági csoporttal együtt eltűnne, a fényszám változna: minden shader újrafordulna)
  const fire = new THREE.PointLight(0xff7a26, 0, 5, 1.5); fire.position.set(6.2, 0.35, -6.75); ctx.scene.add(fire); out.fire = fire;
  const fireGlow = mesh(new THREE.BoxGeometry(0.7, 0.18, 0.05), new THREE.MeshBasicMaterial({ color: 0xff6a1a }), 0, 0.22, 0.76, still);
  fireGlow.visible = false; out.fireGlow = fireGlow;
  // füst
  out.smoke = [];
  const smokeMat = new THREE.MeshBasicMaterial({ color: 0xcfcfcf, transparent: true, opacity: 0.35, depthWrite: false });
  const sg = new THREE.SphereGeometry(0.35, 8, 6);
  for (let i = 0; i < 18; i++) { const s = new THREE.Mesh(sg, smokeMat.clone()); s.visible = false; s.userData.t = i / 18; S.add(s); out.smoke.push(s); }
  // hordó
  const barrel = new THREE.Group(); barrel.position.set(9.4, pajta.y, -7.9); S.add(barrel);
  ph('wine_barrel_01', 0, 0, 0, 0.3, barrel);
  ctx.utk.kor(9.4, -7.9, 0.5);
  ctx.tag(barrel, { kind: 'barrel' }); out.barrelLbl = ctx.cimke(barrel, 'HORDÓ', 1.7); out.barrel = barrel;

  // ---- gyümölcsfák (a gyümölcs célozható)
  const TREES = [{ x: -7, z: 5, t: 'szilva' }, { x: -2.5, z: 8.5, t: 'szilva' }, { x: 4.5, z: 6.5, t: 'barack' }];
  for (const [i, Tr] of TREES.entries()) {
    const FG = faGeo(31 + i * 17, { tipus: Tr.t === 'barack' ? 'barack' : 'szilva' });
    const g = faCsoport(FG);
    g.position.set(Tr.x, talaj(Tr.x, Tr.z), Tr.z); g.rotation.y = R() * 6; S.add(g);
    (out.fak ??= []).push(g);   // a rázás (szedes3d.js) ezt rezegteti
    ctx.utk.kor(Tr.x, Tr.z, 0.3);
    const anchor = new THREE.Object3D(); anchor.position.set(Tr.x, 0, Tr.z); S.add(anchor);
    ctx.cimke(anchor, { szilva: 'SZILVAFA', barack: 'BARACKFA' }[Tr.t], 4.2, 13);
    // a gyümölcs a lomb alsó szélén lóg (2026-11-23: a fix 1,5 m-es kör és 2,0–2,4 m-es magasság a lomb alá esett,
    // és a szilvák a levegőben lebegtek az Ernő-átvezető nyitóképén)
    for (const [lx, ly, lz] of lombAlja(FG.lomb, [0.6, 2.7, 4.6])) {
      R();   // a régi magasság-sorsolás helye: a véletlensor ne csússzon el (a környék fái, füvei ugyanott maradnak)
      const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y);
      const f = fruitObj(ctx, Tr.t, Tr.x + lx * c + lz * s, g.position.y + ly, Tr.z - lx * s + lz * c, 0.55);
      hitProxy(f, 0.32);
      ctx.tag(f, { kind: 'fruit', tipus: Tr.t }); out.fruits.push(f);
    }
  }
  // a kerti asztal (a tor asztala is): a modell origója a sarka (helyi x 0…2,02, z −1,08…0). Körülötte valódi méretű
  // lócák a két hosszanti oldalon és a fejnél — az intró ülő vendégeinek csípője pontosan ezekre esik (tortenet/intro.js).
  // (2026-11-14: a Kenney-pad 2,4×-esen 1,1 m magas volt, az olajosüveg 50 cm-es — a tor babaháznak látszott.)
  { const g = new THREE.Group();
    const a = new THREE.Group(); a.position.set(-9.4, talaj(-9.4, 8.2), 8.2); a.rotation.y = 0.2; g.add(a); kertiAsztal(a);
    ph('pot_enamel_01', 0.7, 0.775, -0.5, 0.3, a); ph('jug_01', 1.45, 0.775, -0.6, 0, a);
    for (const [x, z, h, ry] of [[1.01, -1.66, 2.5, 0], [1.01, 0.58, 2.5, 0], [-1.41, -0.54, 0.8, Math.PI / 2]]) { const l = loca(h); l.position.set(x, 0, z); l.rotation.y = ry; a.add(l); }
    st(g); }

  // ---- kerítés (elemekből), kapu lámpásokkal
  leckerites(ctx, [[-14, 12], [-14, -12], [14, -12], [14, 12], [2.55, 12]], { mag: 5 });
  leckerites(ctx, [[-2.55, 12], [-14, 12]], { mag: 6 });
  const K = kapu(ctx, -2.3, 2.3, 12.2);
  for (const [x, y, z] of K.lampak) {
    const L = new THREE.PointLight(0xffc77a, 0, 9, 1.6); L.position.set(x, y, z + 0.15); S.add(L); out.gateLights.push(L);
    ctx.fenyek.push({ light: L, ejjel: 14 });
  }
  st(ph('old_tyre', 13.2, talaj(13.2, 9.5), 9.5, 0.3), 'kozep');
  const yardLamp = new THREE.PointLight(0xffd59a, 0, 22, 1.4); yardLamp.position.set(0, 3.6, -2.6); S.add(yardLamp);
  ctx.fenyek.push({ light: yardLamp, ejjel: 26 }); out.yardLamp = yardLamp;

  // ---- piac: két stand és egy szekér az út túloldalán (a szélesebb út miatt 0,8 m-rel délebbre)
  const PZ = 20.6;
  const MARKET = { szilva: [FK('stall-red'), 3.0], barack: [FK('cart'), 6.4], korte: [FK('stall-green'), 9.8] };
  for (const t of TYPES) {
    if (!MARKET[t]) continue;
    const [key, x] = MARKET[t];
    const sg2 = new THREE.Group(); sg2.position.set(x, talaj(x, PZ), PZ); S.add(sg2);
    prop(key, 0, 0, 0, key.endsWith('cart') ? 2.2 : 2.4, Math.PI, sg2);
    const top = key.endsWith('cart') ? 1.05 : 0.9;
    for (let k = 0; k < 5; k++) fruitObj(ctx, t, -0.7 + k * 0.35, top + 0.14, -0.55 + (k % 2) * 0.18, 1.3, sg2);
    ctx.utk.box(x - 1.2, x + 1.2, PZ - 1.2, PZ + 1.2);
    hitProxy(sg2, 1.0, 0.9);
    ctx.tag(sg2, { kind: 'market', tipus: t });
    ctx.cimke(sg2, `PIAC · ${DRINKS[t].gyumolcs}\n${ft(DRINKS[t].piac)} / 10 kg`, 3.2, 13);
    out.piac.push(sg2);
  }

  // ---- a szomszédok (a régi elrendezés helyén, de mind más: szín, tornác, kerítés, tájolás az út felé)
  haz(ctx, { x: -23.1, z: -3.4, nx: 3, nz: 2, stilus: { fal: 'kekes', teto: 'barna', fa: 'kek' }, tornac: 1.8, oromfa: true });
  haz(ctx, { x: 22.9, z: -3.4, nx: 4, nz: 2, stilus: { fal: 'okker', teto: 'cserep', fa: 'barna' }, lab: 'tegla' });
  haz(ctx, { x: -20.1, z: 28.6, ry: Math.PI, nx: 3, nz: 2, stilus: { fal: 'meszel', teto: 'moha', fa: 'zold' }, tornac: 1.6 });
  haz(ctx, { x: 21.6, z: 28.6, ry: Math.PI, nx: 3, nz: 2, stilus: { fal: 'rozsa', teto: 'cserep', fa: 'szurke' }, oromfa: true });
  kerites(ctx, [[-31, 22], [-10, 22]], 'lec', { kapu: [[0, 0.45, 0.6]] }); kerites(ctx, [[13, 22], [32, 22]], 'fal', { szin: 0xe8d6c0, kapu: [[0, 0.4, 0.55]] });
  kerites(ctx, [[-33, -12], [-33, 8]], 'lec'); kerites(ctx, [[34, -12], [34, 8]], 'drot');

  // ---- közvetlen környék: fák a kerítésen kívül, fűcsomók, virágok (az udvaron és az úton nincs)
  const outside = (x, z, m = 0) => (Math.abs(x) > 14.8 + m || z < -12.8 - m || z > 12.6 + m) && Math.abs(z - ROAD_Z) > 4.2 + m && !(z > 18 && z < 22.5 && x > 1 && x < 11.5);
  const houses = [[-23.1, -3.4, 6, 4], [22.9, -3.4, 7, 4], [-20.1, 28.6, 6, 4], [21.6, 28.6, 6, 4]];
  const nearHouse = (x, z) => houses.some(([hx, hz, w, d]) => Math.abs(x - hx) < w && Math.abs(z - hz) < d + 1.5);
  {
    const lista = [];
    for (let k = 0, n = 0; n < 26 && k < 600; k++) {
      const x = (R() - 0.5) * 70, z = (R() - 0.5) * 70;
      if (!outside(x, z, 3) || Math.hypot(x, z) < 19 || nearHouse(x, z)) continue;
      lista.push([x, talaj(x, z) - 0.05, z, 0.9 + R() * 0.35, R() * 6]); n++;
    }
    const V = [faGeo(101, { tipus: 'dio' }), faGeo(202, { tipus: 'akac' }), faGeo(303, { tipus: 'dio' }), faGeo(404, { tipus: 'szilva' })];
    const cs = ctx.lod.cell('epulet', 0, 0).g;
    faPeldanyok(V, lista, cs);
  }
  for (let k = 0, n = 0; n < 90 && k < 3000; k++) {
    const x = (R() - 0.5) * 70, z = (R() - 0.5) * 70;
    if (!outside(x, z) || nearHouse(x, z)) continue;
    ctx.szoro.addKlaszter(['fu', 'fu2', 'virag', 'bokor', 'fu'][Math.floor(R() * 5)], x, talaj(x, z) - 0.03, z, 0.8 + R() * 0.4, R() * 6); n++;
  }
  for (const [x, z] of [[-13, -10.5], [-12.6, 10.6], [13, 10.8], [12.6, -10.6], [-1, -10.8], [1.5, 10.8]]) ctx.szoro.add('nature-kit/grass_large', x, 0, z, 2.6, R() * 6, { layer: 'kis', shadow: false });

  ctx.horgony('tanya', 0, 13.4, null, { tipus: 'ingatlan' });
  out.GATE = GATE; out.ROAD_Z = ROAD_Z;
  out.pajtaTeglalap = { x: 7, z: -7.2, W: 7.8, D: 5.2 };   // a lerakásnál a pajtán belül a padló (pajtaY) a talaj
  return out;
}
