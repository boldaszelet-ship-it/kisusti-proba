// Kisüsti — falusi helyszínek (2026-11-29, a tulajdonos: „a busz legyen volán, legyen kocsma alkeszekkel, dohánybolt,
// kék közkút, pékség, kisbolt, lottózó, pirosra festett betonlábú padok, kátyúk, melegek kirekesztése, pincesor”).
// A meglévőt bővíti (a kocsma, a vegyesbolt, a posta, a buszváró és a sztori kátyúja a falu.js-ben és a beszelok.js-ben él):
//   · üzletsor a Fő út déli oldalán, a kocsmával szemben: pékség, Nemzeti Füstbolt (dohánybolt), lottózó — kirakattal,
//     nyitvatartással, cégtáblával;
//   · a vegyesbolt (a falu kisboltja) nyitvatartás-táblát és „Hitelbe nem adunk” cédulát kap, előtte sörösrekesz;
//   · kék közkút (öntöttvas nyomós kút, kékre festve) a piactéren a régi zöld helyett, és a Fő út mentén;
//   · pirosra festett betonlábú pad (a falu.js `pad`-ja ezt hívja a faluban);
//   · kátyúk a falu útjain: a KATYUK lista a járműfizikának (jarmu.js: kerekenkénti zökkenés, lassítás);
//   · bádogtáblás buszmegálló menetrenddel (a busz: js/busz.js) és a Hivatal hirdetőtáblája
//     (D-topshelf-20261129-02: a szatíra a hatóságon csattan, meleg szereplő nem céltábla).
// Saját rng (a ctx.rnd sorozata nem tolódik el: a későbbi porták, tárgyak a helyükön maradnak). Minden statikus rész a
// ctx.statikus úton megy (a streaming-cellába kerül), a feliratok a ctx.dinamikus úton (cellánkénti csoport).
import * as THREE from 'three';
import { Epito } from './geo.js';
import { pbr, koszos } from '../grafika/anyagok.js';
import { tanyaAnyagok } from './tanyahaz.js';
import { haz, tabla, T } from './epulet.js';
import { talaj } from './terep.js';
import { rng } from './adat.js';
import { prop } from './betolto.js';

let AN = null;
function A() {
  if (AN) return AN;
  const M = tanyaAnyagok();
  AN = {
    ...M,
    beton: koszos(pbr('PaintedPlaster010', { meret: 0.7, normal: 1.3, szin: 0xb9b2a6, nev: 'beton-padlab' }), { alapY: -1e4, szin: 0x5a5040, ero: 1.1 }),
    piros: pbr('PaintedWood009C', { meret: 0.8, szin: 0xd2301f, nev: 'pad-piros' }),
    kek: new THREE.MeshStandardMaterial({ name: 'kozkut-kek', color: 0x2f62b4, roughness: 0.38, metalness: 0.3 }),
    kekSot: new THREE.MeshStandardMaterial({ name: 'kozkut-kek-sotet', color: 0x1d3f7c, roughness: 0.5, metalness: 0.3 }),
    rács: new THREE.MeshStandardMaterial({ name: 'akna-racs', color: 0x2a2826, roughness: 0.7, metalness: 0.6 }),
    katyuLyuk: new THREE.MeshStandardMaterial({ name: 'katyu-lyuk', color: 0x1c1915, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7 }),
    katyuSzel: new THREE.MeshStandardMaterial({ name: 'katyu-szel', color: 0x57534c, roughness: 0.95, metalness: 0, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }),
    tocsa: new THREE.MeshStandardMaterial({ name: 'katyu-tocsa', color: 0x2e363c, roughness: 0.08, metalness: 0.25, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 }),
    aszfalt: new THREE.MeshStandardMaterial({ name: 'aszfalt-darab', color: 0x3c3a37, roughness: 0.95, metalness: 0 }),
    kenyer: new THREE.MeshStandardMaterial({ name: 'kenyer', color: 0xb8742e, roughness: 0.8, metalness: 0 }),
    kifli: new THREE.MeshStandardMaterial({ name: 'kifli', color: 0xd89a48, roughness: 0.7, metalness: 0 }),
    polc: pbr('Planks012', { meret: 1.2, szin: 0xc8a07a, nev: 'pekseg-polc' }),
    rekeszS: new THREE.MeshStandardMaterial({ name: 'sorosrekesz', color: 0x2f6a3a, roughness: 0.6, metalness: 0 }),
    uvegB: new THREE.MeshStandardMaterial({ name: 'sorosuveg', color: 0x4a2a10, roughness: 0.15, metalness: 0.3 }),
  };
  return AN;
}

// ---------------------------------------------------------------- feliratok (vászon)
/** Vászontextúrás lap (átlátszó háttérrel is): a csoport helyi terében, a +z felé néz. */
function vaszonLap(parent, w, h, rajz, x, y, z, ry = 0, o = {}) {
  const S = o.S || 160, cv = document.createElement('canvas'); cv.width = Math.round(w * S); cv.height = Math.round(h * S);
  const c = cv.getContext('2d'); rajz(c, cv.width, cv.height);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.MeshLambertMaterial({ map: t, transparent: !!o.atlatszo, alphaTest: o.atlatszo ? 0.05 : 0, depthWrite: !o.atlatszo });
  if (o.fenylik) { m.emissive = new THREE.Color(0xffffff); m.emissiveMap = t; m.emissiveIntensity = o.fenylik; }
  const lap = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); lap.position.set(x, y, z); lap.rotation.y = ry;
  lap.castShadow = false; lap.receiveShadow = !o.atlatszo; parent.add(lap); return lap;
}
/** Sortörő szöveg: a sorokat `\n` választja, és a szélességhez tördel. */
function sorok(c, szoveg, x, y, maxW, lh) {
  let yy = y;
  for (const bek of szoveg.split('\n')) {
    let sor = '';
    for (const szo of bek.split(' ')) { const p = sor ? sor + ' ' + szo : szo; if (c.measureText(p).width > maxW && sor) { c.fillText(sor, x, yy); yy += lh; sor = szo; } else sor = p; }
    c.fillText(sor, x, yy); yy += lh;
  }
  return yy;
}
const papir = (c, w, h, szin = '#f3eedf') => { c.fillStyle = szin; c.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(90,70,40,${Math.random() * 0.05})`; c.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 14, 1 + Math.random() * 3); } };

// ---------------------------------------------------------------- piros betonlábú pad
/** Köztéri pad: két előre gyártott betonláb (oldalnézetben „h”: ülőtömb és háttámla-tartó), rajta öt pirosra festett,
 *  kopott léc (három ülő, két támla) csavarfejekkel. 1,9 m; a helyi +z felé néz. A régi öntöttvas pad (epulet.js) helyén
 *  a faluban. */
export function padBeton(ctx, x, z, ry, layer = 'kozep') {
  const M = A(), E = new Epito(), L = 1.9, R = rng(Math.round(x * 31 + z * 17) + 5);
  const g = new THREE.Group(); g.position.set(x, talaj(x, z) - 0.02, z); g.rotation.y = ry;
  for (const sx of [-L / 2 + 0.22, L / 2 - 0.22]) {
    E.doboz(M.beton, sx, 0.2, 0.02, 0.14, 0.4, 0.46);                      // ülőtömb
    E.doboz(M.beton, sx, 0.03, 0.02, 0.2, 0.06, 0.56);                     // talp
    E.doboz(M.beton, sx, 0.62, -0.2, 0.12, 0.5, 0.1, 0, -0.14);            // támlatartó, hátra dőlve
    E.doboz(M.beton, sx, 0.41, 0.19, 0.15, 0.03, 0.06);                    // élvédő peremecske
  }
  for (let i = 0; i < 3; i++) {
    const zz = 0.17 - i * 0.135;
    E.doboz(M.piros, 0, 0.425 + (R() - 0.5) * 0.006, zz, L, 0.045, 0.115, 0, 0, (R() - 0.5) * 0.008, { uv: [R() * 4, R() * 3] });
    for (const sx of [-L / 2 + 0.22, L / 2 - 0.22]) E.doboz(M.rozsda, sx, 0.449, zz, 0.022, 0.004, 0.022);
  }
  for (let i = 0; i < 2; i++) {
    const yy = 0.6 + i * 0.16, zz = -0.255 - i * 0.022;
    E.doboz(M.piros, 0, yy, zz, L - 0.04, 0.11, 0.04, 0, -0.14, 0, { uv: [R() * 4, R() * 3] });
  }
  g.add(E.epit('padBeton'));
  ctx.statikus(g, layer); ctx.utk.obb(x, z, L, 0.6, ry, 0.5);
  return g;
}

// ---------------------------------------------------------------- kék közkút
let KUT_GEO = null;
function kutGeo() {
  if (KUT_GEO) return KUT_GEO;
  // a test esztergált profilja (r, y): talpgyűrű, karcsú, bordás oszlop két gallérral, kiszélesedő fej, kupola, gomb
  const p = [[0, 0], [0.17, 0], [0.17, 0.07], [0.14, 0.1], [0.125, 0.16], [0.1, 0.24], [0.092, 0.3], [0.088, 0.55], [0.1, 0.57], [0.1, 0.6],
    [0.087, 0.62], [0.084, 0.92], [0.097, 0.94], [0.097, 0.97], [0.086, 0.99], [0.09, 1.08], [0.125, 1.13], [0.13, 1.18], [0.118, 1.2],
    [0.1, 1.27], [0.07, 1.33], [0.035, 1.36], [0.03, 1.38], [0.045, 1.41], [0.04, 1.45], [0, 1.46]].map(([r, y]) => new THREE.Vector2(r, y));
  KUT_GEO = new THREE.LatheGeometry(p, 20);
  return KUT_GEO;
}
/** A budapesti mintájú kék közkút: öntöttvas oszlop, oldalt hajlított nyomókar gombbal, elöl kifolyócső, alatta
 *  rácsos víznyelő a betonalapon, körülötte vizes folt. ry: a kifolyó iránya (helyi +z). */
export function kozkut(ctx, x, z, ry = 0, id = null) {
  const M = A(), E = new Epito(), g = new THREE.Group(); g.position.set(x, talaj(x, z) - 0.03, z); g.rotation.y = ry;
  E.doboz(M.beton, 0, 0.04, 0.18, 0.86, 0.1, 1.1);                           // betonalap
  E.add(kutGeo(), M.kek, 0, 0.09, 0);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; E.doboz(M.kekSot, Math.sin(a) * 0.088, 0.77, Math.cos(a) * 0.088, 0.02, 0.28, 0.02, a); }   // bordák
  // kifolyó: vízszintes cső, lefelé hajló vég, peremes tartólap
  E.doboz(M.kekSot, 0, 0.83, 0.09, 0.1, 0.13, 0.03);
  E.henger(M.kek, 0, 0.82, 0.2, 0.032, 0.032, 0.22, 10, 0, Math.PI / 2);
  E.henger(M.kek, 0, 0.77, 0.31, 0.03, 0.034, 0.1, 10);
  // nyomókar: a fej oldalán csapágy, onnan előre-lefelé ívelő kar, a végén gomb
  E.henger(M.kekSot, 0.11, 1.12, 0, 0.04, 0.04, 0.06, 10, 0, 0, Math.PI / 2);
  E.add(new THREE.TorusGeometry(0.3, 0.018, 6, 14, Math.PI * 0.55), M.kek, 0.15, 0.83, 0.03, -Math.PI / 2, 0, 0);
  E.add(new THREE.SphereGeometry(0.045, 10, 8), M.kek, 0.15, 0.95, 0.3);
  // víznyelő rács a kifolyó alatt
  E.doboz(M.rács, 0, 0.095, 0.38, 0.42, 0.02, 0.34);
  for (let i = 0; i < 6; i++) E.doboz(M.beton, -0.18 + i * 0.072, 0.1, 0.38, 0.018, 0.016, 0.32);
  E.add(new THREE.CircleGeometry(0.42, 18), M.tocsa, 0, 0.1, 0.52, 0, -Math.PI / 2);
  g.add(E.epit('kozkut'));
  ctx.statikus(g, 'kozep'); ctx.utk.kor(x, z, 0.3);
  if (id) ctx.horgony(id, x + Math.sin(ry) * 1.1, z + Math.cos(ry) * 1.1, null, { tipus: 'pont' });
  return g;
}

// ---------------------------------------------------------------- kátyúk
/** A falu útjain a kátyúk: x, z, r (m). A járműfizika (jarmu.js) kerekenként ezt kérdezi. A sztori kátyúja (beszelok.js,
 *  m_katyu, a falu bejáratánál, x 150) külön él, ezért a lista azt kihagyja. */
export const KATYUK = [];
function katyu(ctx, E, x, z, r, R) {
  const y = talaj(x, z), n = 14;
  const forma = (s) => { const sh = new THREE.Shape(); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, rr = r * s * (0.72 + R() * 0.45) * (1 + 0.25 * Math.cos(a * 2)); const px = Math.cos(a) * rr, pz = Math.sin(a) * rr * 0.8; i ? sh.lineTo(px, pz) : sh.moveTo(px, pz); } return new THREE.ShapeGeometry(sh); };
  const rot = R() * Math.PI;
  E.add(forma(1.25), M_().katyuSzel, x, y + 0.025, z, rot, -Math.PI / 2);
  E.add(forma(1.0), M_().katyuLyuk, x, y + 0.03, z, rot, -Math.PI / 2);
  if (R() < 0.7) E.add(forma(0.55), M_().tocsa, x + (R() - 0.5) * r * 0.3, y + 0.034, z + (R() - 0.5) * r * 0.3, rot, -Math.PI / 2);
  for (let k = 0; k < 6; k++) { const a = R() * Math.PI * 2, d = r * (1.05 + R() * 0.5); E.doboz(M_().aszfalt, x + Math.cos(a) * d, y + 0.03, z + Math.sin(a) * d * 0.8, 0.06 + R() * 0.12, 0.03 + R() * 0.03, 0.05 + R() * 0.1, R() * 3); }
  KATYUK.push({ x, z, r: r * 0.95 });
}
const M_ = () => A();

// ---------------------------------------------------------------- üzletsor
const KOZ = { falH: 3.3, teto: 'konty', tagolas: true, rise: 2.0 };
/** Kis üzlet a Fő út déli oldalán, az út felé néző homlokzattal: ház, cégtábla, kirakat-matricák, ajtó melletti
 *  nyitvatartás. o: { x, nx, stilus, nev, tabla, kirakat(c,w,h,i), nyitva, ponyva } */
function uzlet(ctx, o) {
  const zK = 24.6, D = 2 * T, front = zK - D / 2;            // a homlokzat síkja (az út felé, −z)
  const ajtoI = o.ajtoI ?? Math.floor(o.nx / 2);
  const falak = { s: [...Array(o.nx)].map((_, i) => i === ajtoI ? 'wall-door' : 'wall-window-glass') };
  const H = haz(ctx, { x: o.x, z: zK, ry: Math.PI, nx: o.nx, nz: 2, ...KOZ, stilus: o.stilus, lab: 'sotet', ablak: 'wall-window-glass', ablakFeny: 1, falak });
  tabla(ctx, o.nev, o.x, H.y + 2.72, front - 0.06, Math.PI, Math.min(o.nx * T - 0.6, 4.6), 0.5, o.tabla);
  const g = new THREE.Group(); g.position.set(o.x, H.y, front); g.rotation.y = Math.PI;   // helyi +z: kifelé, az út felé
  // a falelemek a helyi x mentén: az i. elem közepe (i − (nx−1)/2)·T, a forgatás miatt tükrözve
  for (let i = 0; i < o.nx; i++) {
    const lx = -((i - (o.nx - 1) / 2) * T);
    if (i === ajtoI) {
      vaszonLap(g, 0.34, 0.46, (c, w, h) => { papir(c, w, h, '#fbfaf4'); c.fillStyle = '#1d1d1d'; c.textAlign = 'center'; c.font = `bold ${h * 0.12}px system-ui`; c.fillText('NYITVA', w / 2, h * 0.15); c.font = `${h * 0.085}px system-ui`; sorok(c, o.nyitva, w / 2, h * 0.3, w * 0.9, h * 0.1); }, lx + 0.72, 1.45, 0.07, 0, { S: 400 });
      continue;
    }
    if (o.kirakat) vaszonLap(g, 1.5, 1.15, (c, w, h) => o.kirakat(c, w, h, i), lx, 1.42, 0.045, 0, { atlatszo: true, S: 260 });
  }
  if (o.ponyva) { /* a vegyesbolt ponyvája a falu.js-ben él; itt csak egyszerű előtető */ }
  ctx.dinamikus(g);
  return { H, front, g };
}

// a „18” matrica, piros-fehér-zöld szegéllyel (a dohányboltok jelzése; kitalált, nem a hivatalos embléma)
function tizennyolc(c, x, y, r) {
  c.save(); c.translate(x, y);
  c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
  c.lineWidth = r * 0.16; c.strokeStyle = '#c8202a'; c.beginPath(); c.arc(0, 0, r * 0.9, Math.PI * 0.5, Math.PI * 1.17); c.stroke();
  c.strokeStyle = '#2b7a3a'; c.beginPath(); c.arc(0, 0, r * 0.9, Math.PI * 1.83, Math.PI * 2.5); c.stroke();
  c.fillStyle = '#c8202a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 ${r * 1.05}px system-ui`; c.fillText('18', 0, r * 0.05);
  c.restore();
}

export function epitFaluHelyek(ctx, padFn = padBeton) {
  const R = rng(20261129), M = A();

  // ---------------- pékség (reggeli sor: js/mokas/torzsvendegek.js)
  {
    const P = uzlet(ctx, {
      x: 186, nx: 3, nev: 'PÉKSÉG', stilus: { fal: 'meszel', teto: 'cserep', fa: 'barna' },
      tabla: { hatter: '#f6ecd2', szin: '#7a3a12', keret: '#7a3a12' },
      nyitva: 'H–Szo 5:00–12:00\nV: zárva\nA kifli 7-re elfogy.',
      kirakat: (c, w, h, i) => {
        c.clearRect(0, 0, w, h); c.textAlign = 'center';
        c.fillStyle = 'rgba(255,250,235,0.92)'; c.fillRect(w * 0.08, h * 0.04, w * 0.84, h * 0.2);
        c.fillStyle = '#7a3a12'; c.font = `bold ${h * 0.11}px Georgia, serif`;
        c.fillText(i === 0 ? 'Friss kenyér' : 'Kifli · Pogácsa', w / 2, h * 0.18);
        // a kirakat polcai: két deszka, rajtuk cipók (alul) és kiflik, pogácsák (felül), festve
        for (const [py, kenyer] of [[0.52, false], [0.74, true]]) {
          c.fillStyle = '#8a5a32'; c.fillRect(w * 0.04, h * py, w * 0.92, h * 0.025);
          for (let k = 0; k < (kenyer ? 5 : 8); k++) {
            const cx = w * (0.1 + k * (kenyer ? 0.19 : 0.11)), cy = h * py - (kenyer ? h * 0.06 : h * 0.03);
            const gr = c.createRadialGradient(cx - w * 0.01, cy - h * 0.02, 1, cx, cy, kenyer ? w * 0.08 : w * 0.05);
            gr.addColorStop(0, kenyer ? '#e0a45a' : '#f0c070'); gr.addColorStop(1, kenyer ? '#8a4a1a' : '#b8702a'); c.fillStyle = gr;
            c.beginPath(); c.ellipse(cx, cy, kenyer ? w * 0.08 : w * 0.045, kenyer ? h * 0.06 : h * 0.03, kenyer ? 0 : 0.3, 0, 7); c.fill();
            if (kenyer) { c.strokeStyle = 'rgba(80,40,10,0.6)'; c.lineWidth = 2; for (const d of [-1, 0, 1]) { c.beginPath(); c.moveTo(cx + d * w * 0.025 - w * 0.01, cy - h * 0.035); c.lineTo(cx + d * w * 0.025 + w * 0.01, cy + h * 0.01); c.stroke(); } }
          }
        }
        c.fillStyle = 'rgba(255,250,235,0.9)'; c.fillRect(w * 0.6, h * 0.8, w * 0.36, h * 0.15);
        c.fillStyle = '#2a2014'; c.font = `${h * 0.075}px system-ui`; c.fillText(i === 0 ? 'Fehér 1 kg 690 Ft' : 'Kifli 59 Ft', w * 0.78, h * 0.9);
      },
    });
    ctx.horgony('pekseg', 186, P.front - 1.4, null, { tipus: 'pont' });
  }

  // ---------------- Nemzeti Füstbolt (dohánybolt): sötétített üveg, 18-as jelzés, félig leengedett redőny
  {
    const D = uzlet(ctx, {
      x: 195.6, nx: 2, ajtoI: 1, nev: 'NEMZETI FÜSTBOLT', stilus: { fal: 'kekes', teto: 'barna', fa: 'barna' },
      tabla: { hatter: '#3a2a20', szin: '#f2e6cc', keret: '#c9a85a' },
      nyitva: 'H–P 7:00–19:00\nSzo 7:00–13:00\nKizárólag 18 év felett.\nA Hivatal dolgozóinak soron kívül.',
      kirakat: (c, w, h) => {
        c.fillStyle = 'rgba(14,14,18,0.9)'; c.fillRect(0, 0, w, h);                                       // sötétített fólia
        tizennyolc(c, w * 0.5, h * 0.38, h * 0.24);
        c.fillStyle = '#e8e2d2'; c.textAlign = 'center'; c.font = `bold ${h * 0.07}px system-ui`;
        c.fillText('18 ÉVEN ALULIAKNAK', w / 2, h * 0.75); c.fillText('BELÉPNI TILOS', w / 2, h * 0.84);
        c.font = `${h * 0.05}px system-ui`; c.fillStyle = '#9a9488'; c.fillText('Koncessziós jogosult: a polgármester sógora', w / 2, h * 0.94);
      },
    });
    // nemzeti színű szalag a cégtábla alatt
    vaszonLap(D.g, 4.4, 0.09, (c, w, h) => { c.fillStyle = '#c8202a'; c.fillRect(0, 0, w / 3, h); c.fillStyle = '#f4f4f0'; c.fillRect(w / 3, 0, w / 3, h); c.fillStyle = '#2b7a3a'; c.fillRect(2 * w / 3, 0, w / 3, h); }, 0, 2.38, 0.05);
    ctx.horgony('dohanybolt', 195.6, D.front - 1.4, null, { tipus: 'pont' });
  }

  // ---------------- lottózó (a gazdabolt felé vezető gyalogút után, a piac előtt)
  {
    const L = uzlet(ctx, {
      x: 214.5, nx: 2, ajtoI: 0, nev: 'LOTTÓZÓ', stilus: { fal: 'sarga', teto: 'cserep', fa: 'zold' },
      tabla: { hatter: '#1f4f9a', szin: '#ffd23a', keret: '#ffd23a' },
      nyitva: 'H–Szo 8:00–18:00\nNyerni csak nyitvatartási időben lehet.',
      kirakat: (c, w, h) => {
        c.clearRect(0, 0, w, h); c.textAlign = 'center';
        c.fillStyle = '#ffd23a'; c.fillRect(w * 0.06, h * 0.05, w * 0.88, h * 0.42);
        c.fillStyle = '#1f2f6a'; c.font = `900 ${h * 0.08}px system-ui`; c.fillText('A HÉT FŐNYEREMÉNYE', w / 2, h * 0.15);
        c.fillStyle = '#c8202a'; c.font = `900 ${h * 0.16}px system-ui`; c.fillText('2 MILLIÁRD', w / 2, h * 0.32);
        c.fillStyle = '#1f2f6a'; c.font = `bold ${h * 0.065}px system-ui`; c.fillText('+ egy kecske', w / 2, h * 0.43);
        c.fillStyle = 'rgba(250,246,232,0.95)'; c.fillRect(w * 0.12, h * 0.56, w * 0.76, h * 0.36);
        c.fillStyle = '#2a2014'; c.font = `${h * 0.06}px Georgia, serif`;
        sorok(c, 'Itt nyert 1998-ban\nKovács Béla\n(5000 Ft-ot)', w / 2, h * 0.65, w * 0.7, h * 0.08);
      },
    });
    ctx.horgony('lottozo', 214.5, L.front - 1.4, null, { tipus: 'pont' });
  }
  // pad és szemetes az üzletsor előtt (itt várják a buszt is, ha a buszváróban nincs hely)
  padFn(ctx, 201.2, 21.0, Math.PI);
  padFn(ctx, 208.4, 21.0, Math.PI);

  // ---------------- a vegyesbolt (a falu kisboltja): nyitvatartás, cédula, sörösrekeszek a fal mellett
  {
    const g = new THREE.Group(); g.position.set(244, talaj(244, 9), 4.6 + T); g.add(new THREE.Object3D());
    vaszonLap(g, 0.36, 0.5, (c, w, h) => { papir(c, w, h, '#fbfaf4'); c.fillStyle = '#1d1d1d'; c.textAlign = 'center'; c.font = `bold ${h * 0.1}px system-ui`; c.fillText('ABC – KISBOLT', w / 2, h * 0.13); c.font = `${h * 0.075}px system-ui`; sorok(c, 'H–P 6:00–20:00\nSzo 6:00–14:00\nV 7:00–11:00\nHITELBE NEM ADUNK!\n(Csak Jóskának.)', w / 2, h * 0.27, w * 0.9, h * 0.11); }, 0.82, 1.45, 0.08, 0, { S: 400 });
    ctx.dinamikus(g);
    const E = new Epito();
    for (let k = 0; k < 3; k++) {
      const rx = 247.4 + (k % 2) * 0.45, ry0 = Math.floor(k / 2) * 0.3, rz = 4.6 + T + 0.35;
      const y = talaj(rx, rz) + ry0;
      E.doboz(M.rekeszS, rx, y + 0.14, rz, 0.4, 0.28, 0.3);
      for (let b = 0; b < 4; b++) E.henger(M.uvegB, rx - 0.12 + (b % 2) * 0.24, y + 0.3, rz - 0.07 + Math.floor(b / 2) * 0.14, 0.032, 0.032, 0.14, 8);
    }
    const rg = new THREE.Group(); rg.add(E.epit('sorosrekesz')); ctx.statikus(rg, 'kozep'); ctx.utk.box(247.1, 248.1, 4.6 + T + 0.15, 4.6 + T + 0.55);
    // a Hivatal táblája oszlopon a sörösrekeszek mellett — alatta reggelente a törzsvendégek (js/mokas/torzsvendegek.js)
    const tg = new THREE.Group(); tg.position.set(246.55, talaj(246.55, 7.75), 7.75);
    { const E = new Epito(); E.henger(M.vas, 0, 1.1, -0.03, 0.03, 0.03, 2.2, 8); tg.add(E.epit('tilos-oszlop')); }
    vaszonLap(tg, 0.7, 0.46, (c, w, h) => {
      c.fillStyle = '#f2f0e6'; c.fillRect(0, 0, w, h); c.strokeStyle = '#b8201a'; c.lineWidth = h * 0.05; c.strokeRect(h * 0.04, h * 0.04, w - h * 0.08, h - h * 0.08);
      c.fillStyle = '#b8201a'; c.textAlign = 'center'; c.font = `900 ${h * 0.12}px system-ui`;
      c.fillText('KÖZTERÜLETEN', w / 2, h * 0.21); c.fillText('SZESZESITAL-FOGYASZTÁS', w / 2, h * 0.36); c.font = `900 ${h * 0.17}px system-ui`; c.fillText('TILOS!', w / 2, h * 0.56);
      c.fillStyle = '#3a3a3a'; c.font = `${h * 0.055}px system-ui`; c.fillText('Kisüstfalva Község Önkormányzata · 12/2019. rendelet', w / 2, h * 0.68);
      c.save(); c.translate(w * 0.52, h * 0.84); c.rotate(-0.06); c.fillStyle = '#1a2a6a'; c.font = `bold ${h * 0.09}px "Marker Felt", "Comic Sans MS", cursive`; c.fillText('kivéve reggel', 0, 0); c.restore();
      for (let i = 0; i < 14; i++) { c.fillStyle = `rgba(${120 + Math.random() * 40},${60 + Math.random() * 20},20,${0.15 + Math.random() * 0.3})`; c.beginPath(); c.arc(Math.random() * w, Math.random() < 0.5 ? Math.random() * h * 0.1 : h - Math.random() * h * 0.1, 1 + Math.random() * 3, 0, 7); c.fill(); }
    }, 0, 1.9, 0.0, 0, { S: 420 });
    ctx.dinamikus(tg); ctx.utk.kor(246.55, 7.75, 0.1);
  }

  // ---------------- kék közkutak
  kozkut(ctx, 229.5, 36, 0, 'kozkut');                // a piactéren, a régi zöld kút helyén
  kozkut(ctx, 180.8, 21.4, -Math.PI / 2);              // a pékség sarkán
  kozkut(ctx, 283.2, 11.6, Math.PI);                   // a posta után, az északi oldalon
  kozkut(ctx, 233.6, -24, -Math.PI / 2);               // a Felvég felé vezető utcában

  // ---------------- buszmegálló: bádogtábla és menetrend (a falu.js zöld „BUSZ” táblája helyett)
  {
    const x = 225.2, z = 11.7, y = talaj(x, z), g = new THREE.Group(); g.position.set(x, y, z);
    const E = new Epito();
    E.henger(M.vas, 0, 1.3, 0, 0.035, 0.035, 2.6, 8);
    E.doboz(M.badog, 0, 2.38, 0.03, 0.62, 0.46, 0.02);
    E.doboz(M.badog, 0, 1.38, 0.03, 0.56, 0.72, 0.02);
    g.add(E.epit('megallo-oszlop'));
    vaszonLap(g, 0.58, 0.42, (c, w, h) => {
      c.fillStyle = '#f2f0e8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1f4fa0'; c.lineWidth = h * 0.06; c.strokeRect(h * 0.04, h * 0.04, w - h * 0.08, h - h * 0.08);
      // busz-piktogram
      c.fillStyle = '#1f4fa0'; const bx = w * 0.2, by = h * 0.2, bw = w * 0.6, bh = h * 0.42; c.fillRect(bx, by, bw, bh);
      c.fillStyle = '#f2f0e8'; for (let i = 0; i < 4; i++) c.fillRect(bx + bw * 0.06 + i * bw * 0.23, by + bh * 0.14, bw * 0.18, bh * 0.38);
      c.fillStyle = '#1f4fa0'; for (const wx of [0.3, 0.72]) { c.beginPath(); c.arc(bx + bw * wx, by + bh, h * 0.07, 0, 7); c.fill(); }
      c.textAlign = 'center'; c.font = `bold ${h * 0.13}px system-ui`; c.fillText('AUTÓBUSZ', w / 2, h * 0.86);
      // rozsdafoltok
      for (let i = 0; i < 18; i++) { c.fillStyle = `rgba(${120 + Math.random() * 40},${60 + Math.random() * 20},20,${0.15 + Math.random() * 0.3})`; c.beginPath(); c.arc(Math.random() * w, Math.random() < 0.5 ? Math.random() * h * 0.15 : h - Math.random() * h * 0.15, 1 + Math.random() * 4, 0, 7); c.fill(); }
    }, 0, 2.38, 0.045, 0, { S: 300 });
    vaszonLap(g, 0.52, 0.66, (c, w, h) => {
      papir(c, w, h, '#f4f1e6'); c.fillStyle = '#1f4fa0'; c.fillRect(0, 0, w, h * 0.12);
      c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `bold ${h * 0.065}px system-ui`; c.fillText('MENETREND · Kisüstfalva, buszváró', w / 2, h * 0.08);
      c.fillStyle = '#1d1d1d'; c.font = `bold ${h * 0.05}px system-ui`; c.textAlign = 'left';
      c.fillText('→ Megyeszékhely', w * 0.06, h * 0.2); c.fillText('→ Kisváros', w * 0.55, h * 0.2);
      c.font = `${h * 0.045}px ui-monospace, Menlo, monospace`;
      const ora = [5, 6, 7, 8, 10, 12, 14, 16, 18, 20];
      ora.forEach((o, i) => { c.fillText(`${String(o).padStart(2, '0')}:10`, w * 0.08, h * 0.28 + i * h * 0.055); c.fillText(`${String(o).padStart(2, '0')}:40`, w * 0.57, h * 0.28 + i * h * 0.055); });
      // kézzel: áthúzott járat és a megjegyzés
      c.strokeStyle = '#c8202a'; c.lineWidth = 3; c.beginPath(); c.moveTo(w * 0.06, h * 0.28 + 4 * h * 0.055 - 6); c.lineTo(w * 0.3, h * 0.28 + 4 * h * 0.055 - 10); c.stroke();
      c.fillStyle = '#1a3a8a'; c.font = `italic ${h * 0.048}px "Bradley Hand", "Comic Sans MS", cursive`;
      c.save(); c.translate(w * 0.5, h * 0.88); c.rotate(-0.05); c.textAlign = 'center'; c.fillText('kb. ± 20 perc, ha a sofőr nem ebédel', 0, 0); c.restore();
      c.fillStyle = '#5a5246'; c.font = `${h * 0.032}px system-ui`; c.textAlign = 'center'; c.fillText('A menetrend tájékoztató jellegű. A késésért a Hivatal nem felel.', w / 2, h * 0.96);
    }, 0, 1.38, 0.045, 0, { S: 520 });
    ctx.dinamikus(g); ctx.utk.kor(x, z, 0.12);
  }

  // ---------------- a Hivatal hirdetőtáblája a buszváró mellett (D-topshelf-20261129-02: a hatóság szatírája)
  {
    const x = 229.0, z = 11.3, y = talaj(x, z), g = new THREE.Group(); g.position.set(x, y, z);
    const E = new Epito();
    for (const sx of [-0.95, 0.95]) E.doboz(M.gerenda, sx, 1.05, 0, 0.09, 2.1, 0.09);
    E.doboz(M.deszka, 0, 1.45, -0.03, 1.86, 1.15, 0.05);
    E.doboz(M.cserep, 0, 2.18, 0.02, 2.2, 0.06, 0.42, 0, 0.18);
    g.add(E.epit('hirdetotabla'));
    // a fő hirdetmény
    vaszonLap(g, 0.82, 0.98, (c, w, h) => {
      papir(c, w, h, '#f7f4ea'); c.textAlign = 'center'; c.fillStyle = '#1d1d1d';
      c.font = `bold ${h * 0.075}px Georgia, serif`; c.fillText('HIRDETMÉNY', w / 2, h * 0.09);
      c.font = `${h * 0.032}px Georgia, serif`; c.fillText('Kisüstfalva Község Polgármesteri Hivatala', w / 2, h * 0.14);
      c.font = `${h * 0.04}px Georgia, serif`;
      sorok(c, 'A község hagyományos értékrendjének védelmében a szivárvány közterületen engedélyköteles.\nAz engedélyt eső után 15 percen belül kell kérni, a 2-es ablaknál, hétfőn 8:00–8:15 között.\nAz engedély nélküli szivárványt a Hivatal elkobozza.', w / 2, h * 0.23, w * 0.86, h * 0.052);
      c.font = `italic ${h * 0.036}px Georgia, serif`; c.fillText('a Polgármester', w * 0.7, h * 0.8);
      c.fillStyle = 'rgba(40,40,140,0.7)'; c.beginPath(); c.arc(w * 0.25, h * 0.79, h * 0.06, 0, 7); c.fill();     // pecsét
      c.fillStyle = '#f7f4ea'; c.font = `bold ${h * 0.02}px system-ui`; c.fillText('KÖZSÉGI', w * 0.25, h * 0.795);
      // a falu válasza: filctoll, ferdén
      c.save(); c.translate(w * 0.5, h * 0.91); c.rotate(-0.07); c.fillStyle = '#c8202a'; c.font = `bold ${h * 0.05}px "Marker Felt", "Comic Sans MS", cursive`;
      c.fillText('Az ég nem kért engedélyt.', 0, 0); c.restore();
    }, -0.42, 1.48, 0.0, 0, { S: 520 });
    // mellette: apróhirdetések
    vaszonLap(g, 0.44, 0.5, (c, w, h) => { papir(c, w, h, '#fbf4c8'); c.fillStyle = '#2a2014'; c.textAlign = 'center'; c.font = `bold ${h * 0.09}px system-ui`; c.fillText('ELADÓ', w / 2, h * 0.13); c.font = `${h * 0.068}px system-ui`; sorok(c, 'Kis üst, alig használt.\nCsak komoly érdeklődőnek, aki nem pénzügyőr.\nTel.: kérdezze a kocsmában', w / 2, h * 0.27, w * 0.88, h * 0.09); }, 0.48, 1.68, 0.0, 0.05, { S: 400 });
    vaszonLap(g, 0.44, 0.38, (c, w, h) => { papir(c, w, h, '#eef4fb'); c.fillStyle = '#1d2a4a'; c.textAlign = 'center'; c.font = `bold ${h * 0.11}px system-ui`; c.fillText('BÚCSÚ', w / 2, h * 0.16); c.font = `${h * 0.085}px system-ui`; sorok(c, 'Vasárnap, a templomkertben.\nTánc, lángos, mindenkit szeretettel várunk.', w / 2, h * 0.34, w * 0.88, h * 0.11); }, 0.5, 1.12, 0.0, -0.04, { S: 400 });
    ctx.dinamikus(g); ctx.utk.obb(x, z, 2.0, 0.25, 0);
    ctx.horgony('hirdetotabla', x, z + 1.2, null, { tipus: 'pont' });
  }

  // ---------------- kátyúk a falu útjain (a sztori kátyúja az x 150-nél külön él)
  {
    const E = new Epito();
    for (const [x, z, r] of [[176, 15.2, 0.75], [198.5, 17.6, 0.6], [237.5, 15.4, 0.85], [262, 17.8, 0.65], [301, 15.6, 0.7], [327, 17.2, 0.9],
      [229.2, -6, 0.6], [230.8, -27, 0.75], [229.6, -47, 0.65]]) katyu(ctx, E, x, z, r, R);
    const g = new THREE.Group(); g.add(E.epit('katyuk')); g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
    ctx.statikus(g, 'kozep');
  }
}
