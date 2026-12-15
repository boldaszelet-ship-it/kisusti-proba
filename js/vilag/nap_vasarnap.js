// Kisüsti — v9 MAX (TERV-MAX.md 1. csomag, Vasárnap „Elévülés”): a Vasárnap statikus helyszínei.
//   · A Felső-holtág (a régi tanyavilag.js holtag2 helyett, sűrűbben): víztükör, nád, tavirózsa, deszkás stég résekkel,
//     cölöpökkel, kikötőbakkal és létrával; horgásztanya tornáccal, hálószárító rudakkal, füstölőállvánnyal, tűzrakóval,
//     ládákkal; felfordított ladik a parton, horgászbotok, tábla (és a polgármester engedélye), kavicsos parkoló, füzek.
//   · A Szélső tanya (a rejtek): az elhagyottság nyomai (gaz, rozsdás hordók, abroncsok, eke, kidőlt kerítés).
//   · A Kisvárosi Hírlap szerkesztősége (a főtér északi során a polgári ház): cégtábla, réztábla, újságos doboz.
//   · Horgonyok a motornak (V.anchors['vasarnap:*']): steg, stegVeg, csonak, parkolo, rejtek, kapu, kazal, kut, szerk, hid.
// Minden statikus elem a ctx.statikus / ctx.szoro úton megy (a stream-buborék veszi át); a csak aznapi díszlet (a rejtek
// tábora, Dzsenifer kocsija, a tűz, a csónak, amibe beszállsz) a js/tortenet/vasarnapKellek.js-ben, a nap indulásakor jön.
import * as THREE from 'three';
import { haz, doboz, henger, tabla, pad } from './epulet.js';
import { talaj, terepY, utTav, PLATFORMOK, HOLTAG2_Y } from './terep.js';
import { vizAnyag } from './utak.js';
import { rng, HOLTAG2 } from './adat.js';
import { prop } from './betolto.js';
import { ph } from './polyhaven.js';

const FA = 0x6b4a30, SOTETFA = 0x4a3524, DESZKA = 0x8a6e4e, DESZKA2 = 0x7a6044, VAS = 0x3a3a3a, ROZSDA = 0x6a3a22;
const mat = (c, r = 0.85, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const propBiz = (...a) => { try { return prop(...a); } catch (e) { return null; } };

/** Háló (hálószárító rúdon): áttetsző, csomós rács canvas-textúrával. */
let HALO_M = null;
function haloAnyag() {
  if (HALO_M) return HALO_M;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.strokeStyle = 'rgba(60,64,58,0.95)'; x.lineWidth = 1.6;
  for (let i = -128; i < 256; i += 10) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 128, 128); x.stroke(); x.beginPath(); x.moveTo(i + 128, 0); x.lineTo(i, 128); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2);
  return (HALO_M = new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.95, color: 0x8a8a7a }));
}

// ====================================================================== a Felső-holtág
function holtag(ctx, R, out) {
  const H = HOLTAG2, Y = HOLTAG2_Y, pos = [], uv = [], idx = [];
  // víztükör: sarló (a régi vázlat geometriája, a mederhez igazítva)
  const ri = H.R - H.w - 2.5, ro = H.R + H.w + 2.5, N = 72;
  for (let i = 0; i <= N; i++) {
    const a = Math.PI - H.A + 2 * H.A * i / N;
    for (const r of [ri, ro]) { const x = H.cx + r * Math.cos(a), z = H.cz + r * Math.sin(a); pos.push(x, Y, z); uv.push(x / 8, z / 8); }
  }
  for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }   // felfelé néző lapok (a fordított sorrend lefelé nézett: felülről a víz eltűnt)
  for (const s of [-1, 1]) {
    const e = Math.PI + s * H.A, ex = H.cx + H.R * Math.cos(e), ez = H.cz + H.R * Math.sin(e), c = pos.length / 3;
    pos.push(ex, Y, ez); uv.push(ex / 8, ez / 8);
    for (let k = 0; k <= 12; k++) { const b = e + s * Math.PI / 2 - s * Math.PI * k / 12, r = H.w + 2.5, x = ex + r * Math.cos(b), z = ez + r * Math.sin(b); pos.push(x, Y, z); uv.push(x / 8, z / 8); }
    for (let k = 0; k < 12; k++) idx.push(c, c + 1 + k, c + 2 + k, c, c + 2 + k, c + 1 + k);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const viz = new THREE.Mesh(geo, vizAnyag); viz.name = 'holtag2'; viz.receiveShadow = true; ctx.scene.add(viz);
  // nád sűrűn a part mentén (a stég előtere szabad), sások, tavirózsa a csendes íven
  const sz = H.cz;
  for (let i = 0; i < 420; i++) {
    const a = Math.PI - H.A - 0.08 + (2 * H.A + 0.16) * R(), side = R() < 0.55 ? -1 : 1, r = H.R + side * (H.w - 0.6 + R() * 2.6);
    const x = H.cx + r * Math.cos(a), z = H.cz + r * Math.sin(a);
    if (Math.abs(z - sz) < 7 && side > 0 && x < H.cx - H.R + 6) continue;
    ctx.szoro.addKlaszter('nad', x, Math.max(terepY(x, z), Y) - 0.05, z, 0.9 + R() * 0.6, R() * 6);
  }
  for (let i = 0; i < 44; i++) { const a = Math.PI - H.A * 0.92 + 1.84 * H.A * R(), r = H.R + (R() - 0.5) * H.w * 1.2, x = H.cx + r * Math.cos(a), z = H.cz + r * Math.sin(a); if (Math.abs(z - sz) < 3.5 && x < H.cx - H.R + 6) continue; ctx.szoro.add('nature-kit/lily_large', x, Y + 0.02, z, 2.6 + R() * 1.2, R() * 6, { layer: 'kis', shadow: false }); }

  // ---- a stég: deszkák résekkel (nem egy lap), két sor cölöp, kereszttartók, kikötőbakok, létra a vízbe
  const sx0 = H.cx - H.R - H.w - 5, sx1 = H.cx - H.R + 2.5, sy = Y + 0.55, g = new THREE.Group();
  const db = Math.floor((sx1 - sx0) / 0.32);
  // a deszkázat ott kezdődik, ahol a part a deck alá ér (sx0-tól a rézsűbe fúródott: probe_lebeges, 2026-12-15)
  let sxd = sx0; while (sxd < sx1 - 6 && Math.max(terepY(sxd, sz - 1), terepY(sxd, sz), terepY(sxd, sz + 1)) > sy - 0.16) sxd += 0.32;
  for (let i = 0; i < db; i++) {
    const x = sx0 + 0.16 + i * 0.32, hiany = R() < 0.03;
    if (hiany) continue;
    if (x < sxd) { R(); R(); R(); R(); continue; }   // a part alatt: nincs deszka (a véletlen-sorozat ne csússzon el)
    const d = doboz(g, x, sy - 0.04 + (R() - 0.5) * 0.012, sz + (R() - 0.5) * 0.03, 0.28, 0.06, 2.0 + (R() - 0.5) * 0.08, i % 3 ? DESZKA : DESZKA2);
    d.rotation.y = (R() - 0.5) * 0.02;
  }
  for (const s of [-1, 1]) doboz(g, (sxd + sx1) / 2, sy - 0.14, sz + s * 0.82, sx1 - sxd, 0.12, 0.1, SOTETFA);
  // cölöpök: a deszka alól a mederig (0,15 m-rel a fenékbe), külön statikusként — egy darabban a stég doboza a mederbe „süllyedt” (probe_lebeges)
  for (let x = sxd + 0.4; x < sx1; x += 2.1) for (const s of [-1, 1]) {
    const cz = sz + s * 0.92, top = sy - 0.1, bot = Math.min(top - 0.3, terepY(x, cz) - 0.15), c = new THREE.Group();
    c.position.set(x, bot, cz); henger(c, 0, (top - bot) / 2, 0, 0.09, top - bot, SOTETFA, 7); ctx.statikus(c, 'kozep');
  }
  // középső keresztállás a stég közepén: három cölöp és X-merevítés a mederig (a deszkázat erre támaszkodik)
  { const xm = (sxd + sx1) / 2 + 0.04, top = sy - 0.1, bot = Math.min(top - 0.3, Math.min(...Array.from({ length: 30 }, (_, i) => sxd + (sx1 - sxd) * i / 29).flatMap(x => [terepY(x, sz - 1.3), terepY(x, sz), terepY(x, sz + 1.0)])) - 0.15), c = new THREE.Group();   // a stég alatti legmélyebb mederpontig
    c.position.set(xm, bot, sz); for (const dz of [-0.92, 0, 0.92]) henger(c, 0, (top - bot) / 2, dz, 0.09, top - bot, SOTETFA, 7);
    const L = Math.hypot(1.84, top - bot - 0.3); for (const s2 of [-1, 1]) { const m = doboz(c, 0.11 * s2, (top - bot) / 2, 0, 0.05, L, 0.08, SOTETFA); m.rotation.x = s2 * Math.atan2(1.84, top - bot - 0.3); }
    ctx.statikus(c, 'kozep'); }
  for (const s of [-1, 1]) { henger(g, sx1 - 0.3, sy + 0.18, sz + s * 0.86, 0.11, 0.42, SOTETFA, 8); henger(g, sx1 - 0.3, sy + 0.4, sz + s * 0.86, 0.13, 0.04, VAS, 8); }   // kikötőbakok
  for (const s of [-1, 1]) doboz(g, sx1 + 0.05, sy - 0.5, sz + 0.55 + s * 0.22, 0.05, 1.1, 0.05, VAS);   // létra
  for (let k = 0; k < 4; k++) doboz(g, sx1 + 0.05, sy - 0.15 - k * 0.28, sz + 0.55, 0.05, 0.04, 0.44, VAS);
  // kötéltekercs, horgászláda, vödör, csali-doboz a stégen
  { const k = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.04, 6, 18), mat(0xb8a070, 0.95)); k.rotation.x = Math.PI / 2; k.position.set(sx1 - 1.2, sy + 0.04, sz - 0.55); k.castShadow = true; g.add(k);
    const k2 = k.clone(); k2.scale.setScalar(0.8); k2.position.y += 0.06; g.add(k2); }
  doboz(g, sx1 - 2.6, sy + 0.15, sz + 0.55, 0.5, 0.26, 0.3, 0x2e5e3a); doboz(g, sx1 - 2.6, sy + 0.3, sz + 0.55, 0.52, 0.04, 0.32, 0x24482c);
  henger(g, sx1 - 3.4, sy + 0.15, sz - 0.6, 0.15, 0.3, 0x5a6a72, 10);
  // két horgászbot a korlátnak döntve
  for (const [dx, ry] of [[-4.5, 0.2], [-4.9, -0.15]]) { const b = henger(g, sx1 + dx, sy + 1.2, sz - 0.86, 0.012, 2.6, 0x2a2a2a, 5); b.rotation.x = 0.35; b.rotation.y = ry; }
  ctx.statikus(g, 'kozep');
  PLATFORMOK.push([sxd, sx1, sz - 1.0, sz + 1.0, sy]);
  out.steg = { x0: sxd, x1: sx1, z: sz, y: sy };

  // ---- a horgásztanya: deszkaház tornáccal, kéménnyel; előtte tűzrakó, padok, hálószárító, füstölőállvány
  const kx = sx0 - 7.5, kz = sz - 8.5;
  haz(ctx, { x: kx, z: kz, ry: Math.PI / 2, nx: 2, nz: 1, stilus: { fal: 'barna', teto: 'pala', fa: 'barna' }, fa: true, tornac: 1.6, ablakFeny: 0.4 });
  ctx.kemenyek?.push({ x: kx - 1.2, y: talaj(kx, kz) + 5.2, z: kz - 1.2 });
  // a tűzrakó-csoport a ház melletti legsíkabb helyre (10 × 6 m-es lábnyom; a rézsűn 2,6 m-t lebegett, a sarokra igazítva 5 m-t süllyedt)
  const lab = [[-3, -2.6], [6.4, -2.6], [-3, 3], [6.4, 3], [1.7, 0.2]];
  let tx0 = kx + 1.2, tz0 = kz + 5.6, tj = 1e9;
  for (let ax = -14; ax <= 4; ax += 1) for (let az = -6; az <= 12; az += 1) {
    const px = kx + ax, pz = kz + az; if (Math.abs(pz - kz) < 4.5 && Math.abs(px - kx) < 5) continue;   // a ház és a tornác
    const ys = lab.map(([a, c]) => terepY(px + a, pz + c)), rossz = Math.max(...ys) - Math.min(...ys) + Math.hypot(ax, az - 5) * 0.02;
    if (lab.some(([a, c]) => ctx.utk.inside(px + a, pz + c, 0.3) || utTav(px + a, pz + c) < 1.5)) continue;
    if (rossz < tj) { tj = rossz; tx0 = px; tz0 = pz; }
  }
  const t = new THREE.Group(); t.position.set(tx0, talaj(tx0 + 1.7, tz0 + 0.2), tz0);
  // tűzrakó kőkörrel, rajta bogrács háromlábon
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; doboz(t, Math.cos(a) * 0.55, 0.1, Math.sin(a) * 0.55, 0.26, 0.2, 0.2, 0x8a857a, a); }
  doboz(t, 0, 0.02, 0, 0.8, 0.04, 0.8, 0x2a2420);
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2, l = henger(t, Math.cos(a) * 0.45, 0.65, Math.sin(a) * 0.45, 0.02, 1.4, VAS, 5); l.rotation.z = -Math.cos(a) * 0.3; l.rotation.x = Math.sin(a) * 0.3; }
  henger(t, 0, 0.55, 0, 0.24, 0.28, 0x1a1a1a, 12, 0.3);
  // padok a tűz körül (rönkök)
  for (const [x, z, ry] of [[-1.6, 0.3, 0.1], [1.5, 0.5, -0.2], [0.2, -1.6, Math.PI / 2]]) { const r = henger(t, x, 0.22, z, 0.22, 1.5, 0x6a4a30, 9); r.rotation.z = Math.PI / 2; r.rotation.y = ry; }
  // hálószárító: két rúd, közte kifeszített háló
  for (const dx of [2.6, 6.2]) henger(t, dx, 1.2, -2.4, 0.05, 2.4, SOTETFA, 6);
  { const h = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.7, 8, 4), haloAnyag()); const P = h.geometry.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i); P.setZ(i, -0.12 * Math.cos(x * 0.9) * (1 - (y + 0.85) / 1.7)); } h.position.set(4.4, 1.45, -2.4); t.add(h); }
  // füstölőállvány: keret, rajta halak
  { for (const [dx, dz] of [[-2.8, 1.6], [-1.6, 1.6], [-2.8, 2.6], [-1.6, 2.6]]) henger(t, dx, 0.8, dz, 0.035, 1.6, SOTETFA, 5);
    for (const dz of [1.6, 2.6]) { const r = henger(t, -2.2, 1.58, dz, 0.025, 1.3, SOTETFA, 5); r.rotation.z = Math.PI / 2; }
    for (let i = 0; i < 6; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.06, 7, 5), mat(0x8a6a3a, 0.6)); f.scale.set(1, 3.2, 0.5); f.position.set(-2.7 + i * 0.2, 1.36, 1.6 + (i % 2)); f.castShadow = true; t.add(f); } }
  ctx.statikus(t, 'kozep');
  ctx.utk.kor(tx0, tz0, 0.75);
  // ládák, hordó, gázpalack a tanya mellett (Poly Haven, ha be van töltve)
  { const l = new THREE.Group(); l.position.set(kx + 2.2, talaj(kx + 2.2, kz - 2.6), kz - 2.6);
    ph('wooden_crate_01', 0, 0, 0, 0.2, l, 1); ph('wooden_crate_02', 0.9, 0, 0.1, -0.3, l, 1); ph('Barrel_01', -0.9, 0, 0.3, 0, l, 1); ph('propane_tank', 0.4, 0, -0.8, 0, l, 1);
    ctx.statikus(l, 'kozep'); ctx.utk.box(kx + 1.0, kx + 3.6, kz - 3.6, kz - 1.6); }
  // felfordított ladik a parton, bakokon
  { const b = new THREE.Group(), bx = sx0 - 2.5, bz = sz + 5.5; b.position.set(bx, Math.min(...[[-0.7, -1.1], [0.7, -1.1], [-0.7, 1.1], [0.7, 1.1]].map(([a, c]) => talaj(bx + a, bz + c))), bz); b.rotation.y = 0.3;
    for (const dz of [-1.0, 1.0]) { doboz(b, 0, 0.3, dz, 1.2, 0.08, 0.12, SOTETFA); for (const s of [-1, 1]) doboz(b, s * 0.5, 0.15, dz, 0.08, 0.3, 0.08, SOTETFA); }
    const hg = new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2 * 0.9); const P = hg.attributes.position;
    for (let i = 0; i < P.count; i++) { const z = P.getZ(i), hegy = Math.pow(Math.abs(z), 1.6); P.setX(i, P.getX(i) * (1 - 0.55 * hegy)); }
    hg.scale(0.66, 0.42, 2.1); hg.computeVertexNormals();
    const hm = new THREE.Mesh(hg, new THREE.MeshStandardMaterial({ color: 0x8a4a3a, roughness: 0.8, side: THREE.DoubleSide })); hm.position.y = 0.34; hm.castShadow = true; b.add(hm);
    ctx.statikus(b, 'kozep'); ctx.utk.obb(bx, bz, 1.4, 4.4, 0.3); }
  // táblák: a hely neve, és a polgármester engedélye
  tabla(ctx, 'FELSŐ-HOLTÁG', sx0 - 10, talaj(sx0 - 10, sz + 4) + 1.5, sz + 4, Math.PI / 2, 3.0, 0.6, { hatter: '#f2ead2', szin: '#24485a', keret: '#24485a' });
  { const s = new THREE.Group(); s.position.set(sx0 - 10, talaj(sx0 - 10, sz + 4), sz + 4); for (const dz of [-1.3, 1.3]) henger(s, 0, 0.75, dz, 0.05, 1.5, FA, 6); ctx.statikus(s, 'kozep'); }
  tabla(ctx, 'HORGÁSZNI CSAK A POLGÁRMESTER ENGEDÉLYÉVEL', sx0 - 3.6, talaj(sx0 - 3.6, sz - 2.4) + 1.25, sz - 2.4, Math.PI / 2, 2.4, 0.42, { hatter: '#ffffff', szin: '#8a1a12', keret: '#8a1a12' });
  { const s = new THREE.Group(); s.position.set(sx0 - 3.6, talaj(sx0 - 3.6, sz - 2.4), sz - 2.4); henger(s, 0, 0.6, 0, 0.04, 1.2, FA, 6); ctx.statikus(s, 'kozep'); }   // a part tetején (a rézsűn 2,6 m-t lebegett)
  // kavicsos parkoló az út végén: a kavicslap kivéve (síkban a lejtőn lebegett, talajra simítva a mederoldalon süllyedt —
  // probe_lebeges, 2026-12-15); a Lada a földúton áll, a fűcsomók a helyét jelzik. Jó változat: a talaj-shader kavicsfoltja.
  { const px = 238, pz = -688;
    for (let i = 0; i < 26; i++) { const a = R() * 6.28, r = 7 + R() * 3; ctx.szoro.addKlaszter('fu2', px + Math.cos(a) * r, talaj(px + Math.cos(a) * r, pz + Math.sin(a) * r), pz + Math.sin(a) * r, 0.7, R() * 6); }
    out.parkolo = [px, pz]; }
  // füzek a parton (a stég tengelye szabad), bokrok
  for (let i = 0; i < 22; i++) { const a = Math.PI - H.A + 2 * H.A * R(), r = H.R + H.w + 5 + R() * 7, x = H.cx + r * Math.cos(a), z = H.cz + r * Math.sin(a); if (utTav(x, z) < 5 || Math.abs(z - sz) < 11) continue; ctx.szoro.add('nature-kit/tree_fuz', x, talaj(x, z) - 0.05, z, 5.2 + R() * 1.8, R() * 6, { layer: 'fa' }); ctx.utk.kor(x, z, 0.45); }
  for (let i = 0; i < 18; i++) { const x = sx0 - 14 + R() * 10, z = sz - 14 + R() * 28; if (Math.abs(z - sz) < 3 || utTav(x, z) < 3 || ctx.utk.inside(x, z, 1.2)) continue; ctx.szoro.add('nature-kit/plant_bushDetailed', x, talaj(x, z), z, 1.4 + R() * 0.8, R() * 6, { layer: 'kis' }); }
  ctx.horgony('vasarnap:steg', sxd + 0.6, sz, sy, { ry: Math.PI / 2 });          // a stég partfelőli vége; +z → kelet (a víz)
  ctx.horgony('vasarnap:stegVeg', sx1 - 0.6, sz, sy, {});
  ctx.horgony('vasarnap:csonak', sx1 - 3.5, sz + 2.4, Y, { ry: Math.PI / 2 + 0.1 });
  ctx.horgony('vasarnap:parkolo', 238, -688, null, {});
  ctx.horgony('vasarnap:tanya', tx0, tz0, null, {});
}

// ====================================================================== a Szélső tanya (az elhagyottság nyomai)
function szelsoTanya(ctx, R, out) {
  const x = -884, z = 306;   // tanyavilag.js: tanya(ctx, R, -884, 306, 'n'): ház (x−5, z−4), pajta (x+8, z−5), kút (x−9, z+6), kazal (x+10, z+9)
  const szabad = (px, pz, r = 1) => !ctx.utk.inside(px, pz, r) && utTav(px, pz) > 2;
  const g = new THREE.Group(); g.position.set(0, 0, 0);
  // rozsdás hordók és abroncsok a ház mögött, eke a kerítésnél, kidőlt kerítésszakasz
  const rozsda = mat(ROZSDA, 0.9, 0.3);
  for (const [px, pz, fekszik] of [[-897, 304, false], [-896.2, 305.1, true], [-897.6, 305.6, false]]) {
    if (!szabad(px, pz, 0.6)) continue;
    const h = henger(g, px, talaj(px, pz) + (fekszik ? 0.3 : 0.45), pz, 0.3, 0.9, ROZSDA, 14); h.material = rozsda; if (fekszik) { h.rotation.z = Math.PI / 2; h.rotation.y = 0.6; }   // a hordó a talajon (abszolút 0,45-ön 16 m-rel a domb alatt volt)
    ctx.utk.kor(px, pz, 0.35);
  }
  for (const [px, pz] of [[-871.5, 296.5], [-870.8, 297.8]]) { if (!szabad(px, pz, 0.5)) continue; const t = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.12, 8, 18), mat(0x1a1a1a, 0.9)); t.rotation.x = Math.PI / 2; t.position.set(px, talaj(px, pz) + 0.12 + (pz > 297 ? 0.22 : 0), pz); t.castShadow = true; g.add(t); }
  { const px = -899, pz = 318; if (szabad(px, pz, 1)) { const e = new THREE.Group(); e.position.set(px, talaj(px, pz), pz); e.rotation.y = 0.8;
    doboz(e, 0, 0.5, 0, 0.08, 0.08, 2.2, rozsda.color.getHex()); const k = henger(e, 0, 0.35, 1.0, 0.03, 0.8, VAS, 5); k.rotation.x = 0.7;
    const lap = doboz(e, 0.12, 0.18, 1.2, 0.04, 0.3, 0.5, 0x5a5048); lap.rotation.y = 0.4; for (const s of [-1, 1]) { const f = henger(e, s * 0.3, 0.6, -0.9, 0.025, 1.0, SOTETFA, 5); f.rotation.x = -0.6; }
    g.add(e); ctx.utk.obb(px, pz, 1.0, 2.6, 0.8); } }
  // gaz és csalán a ház körül, a kút körül: a szórás sűrű, a tanya „nem lakott”
  for (let i = 0; i < 80; i++) { const px = x - 15 + R() * 30, pz = z - 15 + R() * 30; if (!szabad(px, pz, 0.5)) continue; ctx.szoro.addKlaszter(R() < 0.7 ? 'nad' : 'fu2', px, talaj(px, pz), pz, 0.8 + R() * 0.6, R() * 6); }
  ctx.statikus(g, 'kozep');
  // horgonyok: a rejtek (a pajta déli fala előtt), a kapu (északon), a kazal, a kút
  out.rejtek = [x + 8, z - 5 + 5.2 / 2 + 2.9];
  ctx.horgony('vasarnap:rejtek', out.rejtek[0], out.rejtek[1], null, { ry: 0 });
  ctx.horgony('vasarnap:kapu', x - 2.5, z - 16, null, { ry: Math.PI });   // a tanyából kinézve +z → észak (a dűlő)
  ctx.horgony('vasarnap:kazal', x + 10, z + 9, null, {});
  ctx.horgony('vasarnap:kut', x - 9, z + 6, null, {});
}

// ====================================================================== a Kisvárosi Hírlap
function hirlap(ctx, out) {
  // kisvaros.js: polgari(ctx, 508, 243.6, 0, 3, …) — kétszintes polgári ház, a homlokzat (+z) a főtér felé; az ajtó középen
  const hx = 508, hz = 243.6, D = 2 * 2.6, fz = hz + D / 2 + 0.06, y0 = talaj(hx, fz + 1);
  tabla(ctx, 'KISVÁROSI HÍRLAP · SZERKESZTŐSÉG', hx, y0 + 3.05, fz + 0.04, 0, 4.4, 0.55, { hatter: '#1e2a3a', szin: '#efe6cc', keret: '#c8a050' });
  // réztábla az ajtó mellett
  tabla(ctx, 'Hírlap · 1. emelet', hx + 1.25, y0 + 1.5, fz + 0.03, 0, 0.42, 0.16, { hatter: '#c8a050', szin: '#2a1a0a', keret: '#8a6a2a' });
  // újságos doboz (fém, üvegajtós) a járdán
  { const g = new THREE.Group(), bx = hx - 2.4, bz = fz + 1.4; g.position.set(bx, talaj(bx, bz), bz);
    doboz(g, 0, 0.45, 0, 0.5, 0.9, 0.42, 0x1e3a5a); doboz(g, 0, 0.62, 0.215, 0.4, 0.34, 0.01, 0xd8e8f0); henger(g, 0, 0.1, 0, 0.04, 0.2, VAS, 6);
    ctx.statikus(g, 'kozep'); ctx.utk.box(bx - 0.3, bx + 0.3, bz - 0.25, bz + 0.25); }
  ctx.horgony('vasarnap:szerk', hx, fz + 0.6, null, { ry: 0 });   // az ajtó előtt; +z → a tér felé
  out.szerk = [hx, fz + 0.6];
}

export function epit(ctx) {
  const R = rng(2911 + 7), out = {};
  holtag(ctx, R, out);
  szelsoTanya(ctx, R, out);
  hirlap(ctx, out);
  // a híd a Fő úton (adat.js NODES: hid_ny [370, 16.5], hid_k [400, 16.5]); +z → kelet (a Kisváros felé)
  ctx.horgony('vasarnap:hid', 370, 16.5, null, { ry: Math.PI / 2 });
  out.hid = [370, 16.5];
  return out;
}
