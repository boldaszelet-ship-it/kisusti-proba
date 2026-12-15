// Kisüsti — v9, a Hétfő kellékei (js/tortenet/hetfo.js használja): a 3 literes fonott demizson (a pajtában, a kézben és
// a verekedésben ütőeszköz), a seprős dézsa tartalma (a hordó alján talált letört köröm és töltényhüvely), a napraforgós
// tábla az árok mellett (ahová nagyapa landol), és nagyapa figurájának leírása. Saját geometria, vászon-textúra; a
// napraforgó példányháló (3 rajzhívás + talaj), a többi egy-egy kis csoport.
import * as THREE from 'three';
import { vaszon, rnd } from '../../models/jarmuvek/alap.js';
import { SPEC } from '../jarmu.js';
import { koporsoMasolat } from '../vilag/temeto.js';

const V2 = (a, b) => new THREE.Vector2(a, b);

// ------------------------------------------------------------------ demizson (3 l, fonott kosárban, füllel)
let DEMI_M = null;
function demiAnyag() {
  if (DEMI_M) return DEMI_M;
  // fonat: vízszintes vesszők, függőleges bordák közt váltakozva; világos és sötét szálak, kopott szélek
  const fonat = vaszon(256, 256, (c, w, h) => {
    c.fillStyle = '#6b4a28'; c.fillRect(0, 0, w, h);
    const R = rnd(5), sor = 10, oszl = 16;
    for (let j = 0; j < h / sor; j++) for (let i = 0; i < oszl; i++) {
      const x = i * w / oszl, y = j * sor, fel = (i + j) % 2;
      const g = c.createLinearGradient(0, y, 0, y + sor);
      const a = 150 + R() * 40 | 0;
      g.addColorStop(0, `rgb(${a * 0.62 | 0},${a * 0.45 | 0},${a * 0.24 | 0})`);
      g.addColorStop(0.5, `rgb(${a * 0.92 | 0},${a * 0.7 | 0},${a * 0.42 | 0})`);
      g.addColorStop(1, `rgb(${a * 0.55 | 0},${a * 0.38 | 0},${a * 0.2 | 0})`);
      c.fillStyle = g; c.fillRect(x + (fel ? 1 : 0), y + 1, w / oszl - 2, sor - 2);
    }
    c.fillStyle = 'rgba(40,24,10,.55)'; for (let i = 0; i < oszl; i++) c.fillRect(i * w / oszl - 1, 0, 2, h);
  });
  fonat.wrapS = fonat.wrapT = THREE.RepeatWrapping; fonat.repeat.set(3, 1.4);
  DEMI_M = {
    uveg: new THREE.MeshStandardMaterial({ color: 0x4f7a48, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }),
    ital: new THREE.MeshStandardMaterial({ color: 0xe9d49a, roughness: 0.06, transparent: true, opacity: 0.62, depthWrite: false }),
    fonat: new THREE.MeshStandardMaterial({ map: fonat, color: 0xffffff, roughness: 0.95 }),
    fonatSotet: new THREE.MeshStandardMaterial({ map: fonat, color: 0x9a8a78, roughness: 0.95 }),
    dugo: new THREE.MeshStandardMaterial({ color: 0x9a7448, roughness: 0.95 }),
  };
  return DEMI_M;
}
/** A demizson. Visszaad: Group (origó a talpán), userData.ital (a folyadék hálója: scale.y a szint 0–1), userData.fogas
 *  (a fül teteje, helyi y) — a kézben ehhez igazítjuk. s: méretszorzó. */
export function demizsonObj(s = 1) {
  const M = demiAnyag(), g = new THREE.Group(); g.name = 'kellek:demizson';
  // az üveg profilja (m): talp, has, váll, nyak, perem
  const P = [[0, 0], [0.072, 0], [0.088, 0.012], [0.1, 0.06], [0.102, 0.11], [0.094, 0.165], [0.07, 0.2], [0.034, 0.228], [0.022, 0.25], [0.021, 0.305], [0.026, 0.312], [0.026, 0.322], [0.019, 0.326]].map(([a, b]) => V2(a, b));
  const test = new THREE.Mesh(new THREE.LatheGeometry(P, 28), M.uveg); test.renderOrder = 2; g.add(test);
  // a pálinka: a has belsejében (a szint a scale.y, 0..1 a vállig)
  const IP = [[0, 0.006], [0.068, 0.006], [0.084, 0.016], [0.095, 0.06], [0.097, 0.11], [0.089, 0.16], [0.0, 0.16]].map(([a, b]) => V2(a, b));
  const ital = new THREE.Mesh(new THREE.LatheGeometry(IP, 24), M.ital); ital.renderOrder = 1; g.add(ital);
  // fonott kosár az alsó kétharmadon (kicsit a has fölött), felső szegéllyel
  const FP = [[0.074, -0.002], [0.093, 0.01], [0.106, 0.06], [0.108, 0.11], [0.1, 0.15]].map(([a, b]) => V2(a, b));
  const fon = new THREE.Mesh(new THREE.LatheGeometry(FP, 28), M.fonat); g.add(fon);
  const alj = new THREE.Mesh(new THREE.CircleGeometry(0.075, 20), M.fonatSotet); alj.rotation.x = Math.PI / 2; alj.position.y = 0.0; g.add(alj);
  const szegely = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.008, 6, 28), M.fonatSotet); szegely.rotation.x = Math.PI / 2; szegely.position.y = 0.15; g.add(szegely);
  // a fül: két oldalt a szegélyből indul, a nyak fölött ível át (vesszőfonat)
  const ful = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.0085, 7, 22, Math.PI), M.fonat); ful.position.y = 0.15; ful.scale.set(1, 2.45, 1); g.add(ful);
  // a nyakon körbefont kötés a fülhöz
  const kot = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.005, 6, 14), M.fonatSotet); kot.rotation.x = Math.PI / 2; kot.position.y = 0.27; g.add(kot);
  const dugo = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.016, 0.03, 12), M.dugo); dugo.position.y = 0.333; g.add(dugo);
  g.traverse(o => { if (o.isMesh && o !== ital && o !== test) { o.castShadow = true; o.receiveShadow = true; } });
  g.scale.setScalar(s);
  g.userData.ital = ital; g.userData.fogas = 0.15 + 0.1 * 2.45;
  return g;
}
/** A demizson a kézben (kezek/targyak.js leírás-formája): a fül tetejét markolja, a test lefelé lóg. */
export function demizsonKezben() {
  const g = new THREE.Group(), d = demizsonObj(1);
  d.userData.ital.scale.y = 1;
  d.position.y = -d.userData.fogas;   // a fül teteje az origóban (a markolat)
  g.add(d);
  g.traverse(o => { if (o.isMesh) o.castShadow = false; });
  return g;
}

// ------------------------------------------------------------------ a seprős dézsa tartalma: seprő, köröm, hüvely
/** A dézsába (r: belső sugár a szint magasságában) való seprő-felszín, rajta a letört köröm és a töltényhüvely.
 *  Visszaad: Group (origó a seprő felszínén, középen), userData.korom / .huvely (külön elvehetők). */
export function sepro(r = 0.15) {
  const g = new THREE.Group(); g.name = 'kellek:sepro';
  const tex = vaszon(256, 256, (c, w, h) => {
    const R = rnd(17);
    c.fillStyle = '#2c1820'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { const a = R(); c.fillStyle = a < 0.4 ? '#4a2632' : a < 0.7 ? '#3a1e1c' : a < 0.9 ? '#5a3a2a' : '#6a2e44'; c.globalAlpha = 0.35 + R() * 0.5; c.beginPath(); c.ellipse(R() * w, R() * h, 2 + R() * 7, 1.5 + R() * 4, R() * 3, 0, 7); c.fill(); }
    // szilvamagok (barna, hosszúkás) és héjdarabok (sötétlila, fényes)
    for (let i = 0; i < 26; i++) { c.globalAlpha = 0.95; c.fillStyle = '#8a6040'; const x = R() * w, y = R() * h; c.beginPath(); c.ellipse(x, y, 7, 4, R() * 3, 0, 7); c.fill(); c.fillStyle = 'rgba(255,230,200,.25)'; c.beginPath(); c.ellipse(x - 2, y - 1, 3, 1.4, R() * 3, 0, 7); c.fill(); }
    c.globalAlpha = 1;
  });
  const fel = new THREE.Mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35, metalness: 0, color: 0xffffff }));
  fel.rotation.x = -Math.PI / 2; fel.receiveShadow = true; g.add(fel);
  // pár kiálló szilvamag (3D) a felszínen
  const mag = new THREE.MeshStandardMaterial({ color: 0x7a5232, roughness: 0.6 }), mg = new THREE.SphereGeometry(0.0065, 8, 6);
  const R = rnd(3);
  for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(mg, mag); const a = R() * 6.28, d = r * (0.35 + R() * 0.5); m.position.set(Math.cos(a) * d, 0.003, Math.sin(a) * d); m.scale.set(1.5, 0.7, 1); m.rotation.y = R() * 3; g.add(m); }
  // a letört köröm: enyhén ívelt szaruhéj, a tövénél tépett, a szélén sötét csík (kosz és alvadt vér)
  const korTex = vaszon(128, 128, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ead8c8'); gr.addColorStop(0.75, '#d8b8a4'); gr.addColorStop(1, '#5a2a22');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(120,80,60,.35)'; c.lineWidth = 1.4; for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(14 + i * 15, 8); c.lineTo(16 + i * 15, h - 18); c.stroke(); }
    c.fillStyle = '#3a1a16'; c.beginPath(); c.moveTo(0, h - 14); for (let x = 0; x <= w; x += 8) c.lineTo(x, h - 14 - (x * 13 % 9)); c.lineTo(w, h); c.lineTo(0, h); c.fill();
  });
  // lekerekített téglalap (1,4 × 1,1 cm), keresztben enyhén ívelt, a felszínen fekve; a tépett tő a +z oldalon
  const ks = new THREE.Shape(), w = 0.007, h = 0.0055, rr = 0.004;
  ks.moveTo(-w + rr, -h); ks.lineTo(w - rr, -h); ks.quadraticCurveTo(w, -h, w, -h + rr); ks.lineTo(w, h - rr * 0.4); ks.quadraticCurveTo(w, h, w - rr, h);
  ks.lineTo(-w + rr, h); ks.quadraticCurveTo(-w, h, -w, h - rr * 0.4); ks.lineTo(-w, -h + rr); ks.quadraticCurveTo(-w, -h, -w + rr, -h);
  const kg = new THREE.ShapeGeometry(ks, 6), KP = kg.getAttribute('position'), KU = kg.getAttribute('uv');
  for (let i = 0; i < KP.count; i++) { const x = KP.getX(i), y = KP.getY(i); KP.setZ(i, -(x * x) * 28); KU.setXY(i, (x + w) / (2 * w), (y + h) / (2 * h)); }
  kg.computeVertexNormals(); kg.rotateX(-Math.PI / 2);
  const korom = new THREE.Mesh(kg, new THREE.MeshStandardMaterial({ map: korTex, color: 0xc9ad9b, roughness: 0.35, side: THREE.DoubleSide }));
  korom.position.set(-0.03, 0.0035, 0.022); korom.rotation.set(0.12, 0.9, 0.06); korom.scale.setScalar(1.9);
  g.add(korom);
  // töltényhüvely (7,62 × 39, palacknyakú): sárgaréz, a perem és a gyutacs a fenéken, kis zöldes oxidfolt
  const HP = [[0, 0], [0.0056, 0], [0.0056, 0.0012], [0.0049, 0.0016], [0.0049, 0.0026], [0.0056, 0.0031], [0.0052, 0.03], [0.0046, 0.033], [0.0042, 0.034], [0.0041, 0.039], [0.0036, 0.039]].map(([a, b]) => V2(a, b));
  const sarga = new THREE.MeshStandardMaterial({ color: 0xd9ab52, roughness: 0.32, metalness: 0.55, emissive: 0x2a1c06, emissiveIntensity: 0.6 });
  const huvely = new THREE.Group();
  const hm = new THREE.Mesh(new THREE.LatheGeometry(HP, 24), sarga); huvely.add(hm);
  const gyut = new THREE.Mesh(new THREE.CircleGeometry(0.0021, 14), new THREE.MeshStandardMaterial({ color: 0xb08a58, roughness: 0.35, metalness: 0.5 })); gyut.rotation.x = Math.PI / 2; gyut.position.y = -0.0002; huvely.add(gyut);
  huvely.rotation.set(Math.PI / 2 - 0.08, 0, 0.6); huvely.position.set(0.03, 0.0052, -0.012);
  huvely.scale.setScalar(1.6);
  g.add(huvely);
  g.traverse(o => { if (o.isMesh && o !== fel) { o.castShadow = true; o.receiveShadow = true; } });
  g.userData.korom = korom; g.userData.huvely = huvely;
  return g;
}

// ------------------------------------------------------------------ napraforgós tábla
let NF = null;
function nfAnyag() {
  if (NF) return NF;
  const fej = vaszon(256, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2, R = rnd(9);
    // két sor szirom, hegyes, sárgától narancsig, a tövüknél sötétebb
    for (const [n, rr, sz, ff] of [[26, 0.49, 0.11, 0.0], [24, 0.44, 0.1, 0.13]]) for (let i = 0; i < n; i++) {
      const a = (i + ff) / n * Math.PI * 2 + R() * 0.06, l = rr * w * (0.9 + R() * 0.12);
      c.save(); c.translate(cx, cy); c.rotate(a);
      const g = c.createLinearGradient(0, 0, l, 0); g.addColorStop(0.3, '#c87810'); g.addColorStop(0.55, '#f2b51c'); g.addColorStop(1, '#f8cf3a');
      c.fillStyle = g; c.beginPath(); c.moveTo(w * 0.17, 0); c.quadraticCurveTo(l * 0.62, -sz * w * 0.55, l, 0); c.quadraticCurveTo(l * 0.62, sz * w * 0.55, w * 0.17, 0); c.fill();
      c.strokeStyle = 'rgba(150,80,10,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(w * 0.2, 0); c.lineTo(l * 0.9, 0); c.stroke();
      c.restore();
    }
    // a tányér: barna magok Fibonacci-spirálban, a közepe sötétebb
    const gr = c.createRadialGradient(cx, cy, 2, cx, cy, w * 0.21); gr.addColorStop(0, '#2a1a0c'); gr.addColorStop(0.75, '#4a2c12'); gr.addColorStop(1, '#6a4416');
    c.fillStyle = gr; c.beginPath(); c.arc(cx, cy, w * 0.21, 0, 7); c.fill();
    for (let i = 0; i < 520; i++) { const r = Math.sqrt(i / 520) * w * 0.2, a = i * 2.39996; c.fillStyle = i % 3 ? '#1e1208' : '#5a3a18'; c.beginPath(); c.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1.6, 0, 7); c.fill(); }
  });
  const level = vaszon(128, 128, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    const g = c.createLinearGradient(0, h, w, 0); g.addColorStop(0, '#3a5a22'); g.addColorStop(1, '#5a7a2e');
    c.fillStyle = g; c.beginPath(); c.moveTo(w / 2, h * 0.98); c.bezierCurveTo(w * 0.02, h * 0.7, w * 0.0, h * 0.22, w * 0.3, h * 0.1); c.quadraticCurveTo(w / 2, h * 0.2, w / 2, h * 0.04);
    c.quadraticCurveTo(w / 2, h * 0.2, w * 0.7, h * 0.1); c.bezierCurveTo(w, h * 0.22, w * 0.98, h * 0.7, w / 2, h * 0.98); c.fill();
    c.strokeStyle = 'rgba(200,220,150,.35)'; c.lineWidth = 2; c.beginPath(); c.moveTo(w / 2, h * 0.96); c.lineTo(w / 2, h * 0.12); c.stroke();
    c.lineWidth = 1; for (let i = 1; i < 6; i++) { const y = h * (0.85 - i * 0.12); c.beginPath(); c.moveTo(w / 2, y); c.lineTo(w * 0.22, y - 14); c.moveTo(w / 2, y); c.lineTo(w * 0.78, y - 14); c.stroke(); }
  });
  const fold = vaszon(256, 256, (c, w, h) => {
    const R = rnd(21); c.fillStyle = '#4a3a28'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) { const g = c.createLinearGradient(0, y, 0, y + 32); g.addColorStop(0, '#3a2c1e'); g.addColorStop(0.5, '#5e4a34'); g.addColorStop(1, '#3a2c1e'); c.fillStyle = g; c.fillRect(0, y, w, 32); }
    for (let i = 0; i < 1600; i++) { c.fillStyle = R() < 0.5 ? 'rgba(30,22,14,.45)' : 'rgba(110,92,64,.35)'; c.fillRect(R() * w, R() * h, 1 + R() * 3, 1 + R() * 2); }
    for (let i = 0; i < 90; i++) { c.fillStyle = 'rgba(70,96,40,.55)'; c.fillRect(R() * w, R() * h, 2, 5 + R() * 6); }
  });
  fold.wrapS = fold.wrapT = THREE.RepeatWrapping;
  NF = {
    szar: new THREE.MeshStandardMaterial({ color: 0x5a7a34, roughness: 0.8 }),
    level: new THREE.MeshStandardMaterial({ map: level, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.75 }),
    fej: new THREE.MeshStandardMaterial({ map: fej, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.7 }),
    hat: new THREE.MeshStandardMaterial({ color: 0x4a6a2a, roughness: 0.8, side: THREE.DoubleSide }),
    fold: new THREE.MeshStandardMaterial({ map: fold, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  };
  return NF;
}
/** Egy növény geometriái (helyi, 1,8 m magas): szár, levelek (4), a tányér és a hátoldala (előre bókol). */
function nfGeo() {
  const szar = new THREE.CylinderGeometry(0.014, 0.024, 1.8, 6); szar.translate(0, 0.9, 0);
  const lev = [];
  for (const [y, a, s] of [[0.45, 0.3, 1.0], [0.78, 2.4, 0.95], [1.1, 4.3, 0.85], [1.38, 1.4, 0.75]]) {
    const p = new THREE.PlaneGeometry(0.3 * s, 0.34 * s); p.translate(0, 0.16 * s, 0); p.rotateX(-1.0); p.rotateY(a); p.translate(Math.sin(a) * 0.02, y, Math.cos(a) * 0.02); lev.push(p);
  }
  const levelek = mergeGeos(lev);
  const fej = new THREE.CircleGeometry(0.2, 20); fej.rotateX(-0.35); fej.translate(0, 1.84, 0.1);
  const hat = new THREE.CircleGeometry(0.13, 14); hat.rotateX(-0.35 + Math.PI); hat.translate(0, 1.83, 0.085);
  return { szar, levelek, fej: mergeGeos([fej, hat]), fejCsak: fej, hat };
}
function mergeGeos(list) {
  const g = new THREE.BufferGeometry(); let n = 0;
  const pos = [], nor = [], uv = [], idx = [];
  for (const x of list) {
    const P = x.getAttribute('position'), N = x.getAttribute('normal'), U = x.getAttribute('uv'), I = x.getIndex();
    for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); uv.push(U.getX(i), U.getY(i)); }
    if (I) for (let i = 0; i < I.count; i++) idx.push(I.getX(i) + n); else for (let i = 0; i < P.count; i++) idx.push(i + n);
    n += P.count;
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
/**
 * Napraforgós tábla: a talajon felszántott sávos föld (a domborzatot követi), rajta sorokban napraforgók.
 * o: { talaj(x,z), x, z (a tábla közepe), irany (rad: a sorok iránya), hossz, szel (m), kihagy: [[x, z, r], …] (letaposott
 *   foltok: ott nincs növény, körülötte megdőlnek), seed, nez (rad: a tányérok iránya, alap: kelet) }
 * Visszaad: Group (dispose: userData.torol()).
 */
export function napraforgoTabla(o) {
  const M = nfAnyag(), G = nfGeo(), R = rnd(o.seed || 7), g = new THREE.Group(); g.name = 'kellek:napraforgo';
  const ca = Math.cos(o.irany), sa = Math.sin(o.irany);   // a sor iránya: (sin, cos) — x kelet, z dél
  const hossz = o.hossz ?? 22, szel = o.szel ?? 10, sorKoz = 0.7, toKoz = 0.55;
  const tav = (x, z) => { let m = 1e9; for (const [kx, kz, kr] of o.kihagy || []) m = Math.min(m, Math.hypot(x - kx, z - kz) - kr); return m; };
  const mats = [];
  for (let u = -szel / 2; u <= szel / 2; u += sorKoz) for (let v = -hossz / 2; v <= hossz / 2; v += toKoz) {
    const du = u + (R() - 0.5) * 0.18, dv = v + (R() - 0.5) * 0.22;
    const x = o.x + sa * dv + ca * du, z = o.z + ca * dv - sa * du;
    const d = tav(x, z); if (d < 0) continue;
    const s = 0.82 + R() * 0.32, dol = d < 1.4 ? (1.4 - d) / 1.4 * 1.1 : (R() - 0.5) * 0.12;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion();
    // a tányér kelet felé (o.nez), szórással; a letaposott szélen kifelé dől
    let ny = (o.nez ?? Math.PI / 2) + (R() - 0.5) * 0.7;
    let dx = 0, dz = 0; if (d < 1.4) { for (const [kx, kz] of o.kihagy || []) { const l = Math.hypot(x - kx, z - kz) || 1; dx += (x - kx) / l; dz += (z - kz) / l; } }
    const e = new THREE.Euler((R() - 0.5) * 0.08, ny, (R() - 0.5) * 0.08, 'YXZ'); q.setFromEuler(e);
    if (dol > 0.2) { const ax = new THREE.Vector3(dz, 0, -dx).normalize(); q.premultiply(new THREE.Quaternion().setFromAxisAngle(ax, dol)); }
    m.compose(new THREE.Vector3(x, o.talaj(x, z) - 0.03, z), q, new THREE.Vector3(s, s * (0.9 + R() * 0.2), s));
    mats.push(m);
  }
  const db = mats.length;
  for (const [geo, mat, arnyek] of [[G.szar, M.szar, true], [G.levelek, M.level, true], [G.fejCsak, M.fej, true], [G.hat, M.hat, false]]) {
    const im = new THREE.InstancedMesh(geo, mat, db); im.name = 'napraforgo';
    mats.forEach((m, i) => im.setMatrixAt(i, m)); im.instanceMatrix.needsUpdate = true;
    im.castShadow = arnyek; im.receiveShadow = true; im.computeBoundingSphere?.();
    g.add(im);
  }
  // a szántott föld: rács a tábla alatt (a domborzatot követi, 2 cm-rel fölötte), a barázdák a sor irányában
  const N = 24, K = 12, fg = new THREE.PlaneGeometry(1, 1, N, K), P = fg.getAttribute('position'), U = fg.getAttribute('uv');
  for (let i = 0; i < P.count; i++) {
    const v = P.getX(i) * (hossz + 2), u = P.getY(i) * (szel + 2);
    const x = o.x + sa * v + ca * u, z = o.z + ca * v - sa * u;
    P.setXYZ(i, x, o.talaj(x, z) + 0.025, z); U.setXY(i, (u + szel / 2) / sorKoz / 8, (v + hossz / 2) / 4);
  }
  fg.computeVertexNormals();
  // a normálok felfelé (a rács az XY síkból jött: a háromszögek iránya fordított lehet)
  const Nn = fg.getAttribute('normal'); for (let i = 0; i < Nn.count; i++) if (Nn.getY(i) < 0) Nn.setXYZ(i, -Nn.getX(i), -Nn.getY(i), -Nn.getZ(i));
  const fm = new THREE.Mesh(fg, M.fold); fm.receiveShadow = true; fm.material.side = THREE.DoubleSide; g.add(fm);
  g.userData.db = db;
  g.userData.torol = () => { g.removeFromParent(); for (const c of g.children) c.geometry?.dispose?.(); };
  return g;
}

/** Egy szál koszorú (a sírról): fenyőág-gyűrű, pár fehér és piros virág, fekete szalag — nagyapa kezében. */
export function koszoru() {
  const g = new THREE.Group(); g.name = 'kellek:koszoru';
  const gyuru = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.032, 8, 18), new THREE.MeshStandardMaterial({ color: 0x2f4a26, roughness: 0.85 }));
  g.add(gyuru);
  const R = rnd(31), vir = [0xf1ece0, 0xb02a2a, 0xf1ece0, 0xe8d24a], vg = new THREE.SphereGeometry(0.022, 8, 6);
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + R() * 0.3, m = new THREE.Mesh(vg, new THREE.MeshStandardMaterial({ color: vir[i % 4], roughness: 0.7 })); m.position.set(Math.cos(a) * 0.11, Math.sin(a) * 0.11, 0.025); g.add(m); }
  const szalag = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.22), new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6, side: THREE.DoubleSide }));
  szalag.position.set(0.02, -0.17, 0.01); szalag.rotation.z = 0.25; g.add(szalag);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

/** Nagyapa (a koporsóban, ünneplőben): ősz, borotvált, fekete öltöny, fehér ing, sápadt bőr. */
export const NAGYAPA_SPEC = { nem: 'f', kor: 'idos', alkat: 'atlag', ruha: 'oltony', haj: 'oldalt', bajusz: 'konya', seed: 1941,
  szinek: { haj: 0xd8d4cc, felso: 0x17181b, also: 0x17181b, ing: 0xeeeae2, nyakkendo: 0x1a1a1c, cipo: 0x111111, bor: 0xd8bfae } };

// ================================================================== a halottaskocsi (M3a, 2026-12-13)
// A régi halottaskocsi egy fekete kombi volt, a hátsó ablakokon teljes, homályos függönnyel: a raktér nem látszott, a hátsó
// ülés a helyén maradt, és a kocsi pont olyan hosszú volt, mint a falu bármelyik kombija. Itt ugyanabból a karosszériából
// (models/jarmuvek/auto.js halottas()) valódi temetkezési kocsi lesz — a modellt a jarmu.js SPEC-jén át burkoljuk, a motorhoz
// (jarmu.js, auto.js) nem nyúlunk:
//   1. nyújtás: a B-oszlop mögött 0,7 m-rel hosszabb (a koporsó 1,98 m, a raktér így 2,03 m), a tengelytáv is, a kocsi a
//      közepén marad (a fizika és az ütközés szimmetrikus hosszt feltételez); a meret és a fénypontok követik;
//   2. a hátsó ülés kivágva (háromszögenként, a kárpit közös hálójából), a helyén válaszfal és koporsótartó: fekete lakkozott
//      dobogó, két krómsín görgőkkel, homlok-ütköző és rögzítőcsapok;
//   3. a raktér üvegezett: a teljes függöny helyett sötétített üveg maratott (matt) pálmaág–kereszt mintával és felső
//      maratott sávval; belül redőzött fehér drapéria a felső élen és összekötött függöny az ablak elején;
//   4. a berakott koporsó LÁTSZIK a raktérben (a Hétfő elrablásától az árokig): ha a temetői koporsót a jelenet a kocsi
//      közelében elrejti, a raktérben megjelenik a másolata; amikor a jelenet újra megmutatja (kirepül az árokban,
//      újrakezdés), a másolat eltűnik.
// nyujt: a B-oszlop mögött (hatar); far: a hátsó kerék mögött még ennyi (farHatar) — a kombi rövid fara volt a „kombi-jel”
const HK = { nyujt: 0.7, hatar: -0.8, far: 0.3, farHatar: -1.62 };   // hatar −0,8: az első ülések mögött (−0,2-nél az ülések a raktérbe csúsztak)
let HK_ANYAG = null;
function hkAnyagok() {
  if (HK_ANYAG) return HK_ANYAG;
  // maratott üveg: sötétített alap, matt minta (a minta világos és érdes, az üveg sötét és sima — egy textúra adja mindkettőt)
  // 2026-12-14 (bírálat): a felirat 19 px-es sötét betű volt a világos sávon — kívülről olvashatatlan. Most magasabb sáv,
  // kétszer akkora, tömör betű, sötétebb üveg (a matt minta jobban elválik), vastagabb pálmaág.
  const marat = (szoveg) => (c, w, h) => {
    c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(10,11,13,0.66)'; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(236,236,230,0.95)'; c.fillRect(0, 0, w, h * 0.24);   // felső maratott sáv
    c.fillStyle = 'rgba(236,236,230,0.9)'; c.fillRect(0, h * 0.26, w, 3); c.fillRect(0, h - 8, w, 8);   // keretcsík
    if (szoveg) { c.font = `bold ${Math.round(h * 0.17)}px Georgia, "Times New Roman", serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(12,12,14,0.96)'; c.fillText(szoveg, w / 2, h * 0.125); }
    else { c.fillStyle = 'rgba(12,12,14,0.9)'; for (let x = 14; x < w; x += 26) c.fillRect(x, h * 0.07, 14, h * 0.1); }
    // (2026-12-14, 3. kör: a pálmaág–kereszt a kétoldalas üvegen át a túloldali ablakon „X”-ként és a felirat betűin idegen
    // jelként látszott — kivéve; a minta a felső maratott sáv és a felirat)
  };
  const uvegT = (szoveg, tukor) => { const t = vaszon(512, 256, marat(szoveg)); if (tukor) { t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1; } return t; };
  const uveg = t => new THREE.MeshStandardMaterial({ name: 'halottas-uveg', map: t, roughnessMap: t, roughness: 1, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.3 });
  // redőzött drapéria: elefántcsont, függőleges redők, csipkés alsó él
  const drap = vaszon(256, 64, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, 0); for (let i = 0; i <= 32; i++) g.addColorStop(i / 32, i % 2 ? '#cfc8b8' : '#f2eee4');
    c.fillStyle = g; c.fillRect(0, 0, w, h - 10); c.fillStyle = '#f4f1ea'; for (let x = 0; x < w; x += 8) { c.beginPath(); c.arc(x + 4, h - 10, 4, 0, Math.PI); c.fill(); }
  });
  drap.wrapS = THREE.RepeatWrapping;
  HK_ANYAG = {
    uvegJ: uveg(uvegT('TEMETKEZÉS', false)), uvegB: uveg(uvegT('TEMETKEZÉS', true)), uvegH: uveg(uvegT('', false)),
    krom: new THREE.MeshStandardMaterial({ name: 'halottas-krom', color: 0xd6d8da, metalness: 1, roughness: 0.16 }),
    lakk: new THREE.MeshStandardMaterial({ name: 'halottas-lakk', color: 0x0a0a0c, metalness: 0.1, roughness: 0.2 }),
    barsony: new THREE.MeshStandardMaterial({ name: 'halottas-barsony', color: 0x3a0e14, roughness: 0.95, metalness: 0 }),
    drap: new THREE.MeshStandardMaterial({ name: 'halottas-drapéria', map: drap, roughness: 0.92, metalness: 0, side: THREE.DoubleSide }),
  };
  return HK_ANYAG;
}
/** Háromszögek törlése egy dobozból (a hátsó ülés a kárpit közös hálójában). */
function kivag(geo, min, max) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone(), P = g.attributes.position, tart = [];
  for (let i = 0; i < P.count; i += 3) {
    let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { x += P.getX(i + k) / 3; y += P.getY(i + k) / 3; z += P.getZ(i + k) / 3; }
    if (!(x > min[0] && x < max[0] && y > min[1] && y < max[1] && z > min[2] && z < max[2])) tart.push(i);
  }
  const ki = new THREE.BufferGeometry();
  for (const [n, a] of Object.entries(g.attributes)) {
    const arr = new a.array.constructor(tart.length * 3 * a.itemSize);
    tart.forEach((i, j) => { for (let k = 0; k < 3 * a.itemSize; k++) arr[j * 3 * a.itemSize + k] = a.array[i * a.itemSize + k]; });
    ki.setAttribute(n, new THREE.BufferAttribute(arr, a.itemSize, a.normalized));
  }
  return { geo: ki, torolt: P.count / 3 - tart.length };
}
export function halottasMax(m) {
  // a fényezés: a polírozott fekete a HDRI-égbolt alatt szemből szürkére tükrözött (kor2/hk_szembol) — a környezeti tükör tompítva
  // 2026-12-14 (3. kör, mérve): a kocsi orra szemből fehér volt — a motorháztető és a homlokfal a közös festék (0x0b0c0e,
  // érdesség 0,22, fémesség 0,25) volt, a fehér a HDRI-ég súroló tükörképe. A példány saját fekete lakkot kap (klón, az
  // auto.js közös anyaga érintetlen): kevésbé tükrös, és a környezeti tükör 35%-ra tompítva, így minden oldalról egy fekete.
  if (m.festek) {
    const regi = m.festek, uj = new THREE.MeshStandardMaterial({ name: 'halottas-festek', color: 0x07080a, roughness: 0.34, metalness: 0.05 });
    // a peremfény (grafika/anyagok.js PEREM) a sziluett-közeli lapokra albedótól független fényt ad: a fekete motorháztetőt
    // és homlokfalat súroló nézetből ez festette fehérre (a kombi alapszínén nem tűnt fel) — ezen az anyagon kikapcsolva
    uj.onBeforeCompile = sh => { sh.fragmentShader = '#undef PEREM\n' + sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.indirectSpecular *= 0.35;'); };
    uj.customProgramCacheKey = () => 'halottas-festek2';
    m.test.traverse(o => { if (o.isMesh && o.material === regi) o.material = uj; });
    m.festek = uj;
  }
  const A = hkAnyagok(), D = HK.nyujt, Z0 = HK.hatar, R = HK.far, Z1 = HK.farHatar, el = (D + R) / 2, test = m.test;
  const fz = z => (z < Z1 ? z - D - R : z < Z0 ? z - D : z) + el;   // eredeti z → nyújtott, középre igazított z
  test.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(test.matrixWorld).invert(), Mx = new THREE.Matrix4(), I = new THREE.Matrix4();
  let torolt = 0;
  // a hátsó ülés a kárpit-hálóban: az a karosszéria-háló, amelynek a legtöbb háromszöge esik az ülés dobozába
  // (a kerékdob és a padló más anyag, azokat nem vágjuk)
  const ULES = [[-0.7, 0.33, -1.72], [0.7, 1.05, -0.95]];
  let ulesHalo = null, ulesDb = 0;
  test.traverse(o => { if (!o.isMesh || !/kombi:karosszeria/.test(o.parent?.name || '')) return; const r = kivag(o.geometry, ...ULES); if (r.torolt > ulesDb) { ulesDb = r.torolt; ulesHalo = o; } r.geo.dispose(); });
  test.traverse(o => {
    if (!o.isMesh) return;
    Mx.multiplyMatrices(inv, o.matrixWorld);
    const ident = Mx.elements.every((v, i) => Math.abs(v - I.elements[i]) < 1e-6);
    if (!ident) { const wp = new THREE.Vector3().setFromMatrixPosition(Mx); o.position.z += fz(wp.z) - wp.z; return; }
    let g = o.geometry.clone();
    // 2026-12-14 (bírálat): a hátsó sárfogó a nyújtott farral a kerékív mögül kilógott — törölve (a karosszéria közös hálóiból)
    for (const sx of [-1, 1]) { const x0 = sx > 0 ? 0.55 : -0.79, x1 = sx > 0 ? 0.79 : -0.55; const r = kivag(g, [x0, 0.08, -1.67], [x1, 0.32, -1.57]); if (r.torolt) { g.dispose(); g = r.geo; torolt += r.torolt; } else r.geo.dispose(); }
    // a középső oldalablak (hátsó ajtó) sima üvege helyett is maratott üveg jön (lent): a sima üveg ott kivágva
    const mt0 = o.material;
    if (mt0 && !Array.isArray(mt0) && mt0.transparent && !mt0.map && Math.abs(mt0.opacity - 0.22) < 1e-3)
      for (const sx of [-1, 1]) { const r = kivag(g, sx > 0 ? [0.55, 0.85, -1.02] : [-0.9, 0.85, -1.02], sx > 0 ? [0.9, 1.42, -0.12] : [-0.55, 1.42, -0.12]); if (r.torolt) { g.dispose(); g = r.geo; } else r.geo.dispose(); }
    // 2. a hátsó ülés (párna és háttámla) a kárpit-hálóból; az ajtókárpit (|x| > 0,7) és az első ülések (z > −0,75) maradnak
    if (o === ulesHalo) { const r = kivag(g, ...ULES); g.dispose(); g = r.geo; torolt += r.torolt; }
    const P = g.attributes.position;
    for (let i = 0; i < P.count; i++) P.setZ(i, fz(P.getZ(i)));
    P.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere();
    o.geometry = g;
    // 3. a függönyös ablakok helyén maratott üveg
    const mt = o.material;
    if (mt && !Array.isArray(mt) && mt.side === THREE.DoubleSide && mt.map?.image?.width === 512 && mt.emissive?.getHex() === 0x1a1a18) {
      const bb = g.boundingBox; o.material = bb.max.x < 0.1 && bb.min.x < -0.5 ? A.uvegB : bb.min.x > -0.1 && bb.max.x > 0.5 ? A.uvegJ : A.uvegH;
      o.castShadow = false; o.renderOrder = 2;
    }
  });
  for (const k of m.kerekek) { const d = fz(k.z) - k.z; k.z += d; k.tarto.position.z += d; }
  m.meret = { ...m.meret, L: m.meret.L + D, hossz: m.meret.hossz + D + R };
  const zz = p => [p[0], p[1], fz(p[2])];
  m.szem = zz(m.szem); m.ules = zz(m.ules);
  m.pont = { ...m.pont, elso: m.pont.elso.map(zz), hatso: m.pont.hatso.map(zz), kipufogo: zz(m.pont.kipufogo) };
  // ---- a raktér berendezése (a végső, nyújtott koordinátában): válaszfal, dobogó, sínek, görgők, ütköző, csapok, drapéria
  const be = new THREE.Group(); be.name = 'halottas:rakter';
  const box = (w, h, d, mat, x, y, z) => { const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); me.position.set(x, y, z); me.castShadow = false; me.receiveShadow = true; be.add(me); return me; };
  const zElo = -0.22, zHat = -2.51, zk = (zElo + zHat) / 2, hossz = zElo - zHat;
  box(1.42, 0.98, 0.03, A.lakk, 0, 0.84, zElo + 0.01);                           // válaszfal a vezetőfülke mögött
  const dobogo = box(1.14, 0.16, hossz, A.lakk, 0, 0.4, zk);                   // dobogó
  box(1.1, 0.012, hossz - 0.04, A.barsony, 0, 0.486, zk);                       // bársony borítás
  // (sínek, görgők, csapok, ütköző kivéve, 2026-12-14: a raktérben a dobogón csak a koporsó látszik)
  // 4. a berakott koporsó (rejtve, amíg a temetői koporsó a sír mellett van)
  const kop = koporsoMasolat(); kop.position.set(0, 0.5, zk + 0.02); kop.rotation.y = Math.PI; kop.visible = false; be.add(kop);
  kop.traverse(o => { if (o.isMesh) o.castShadow = false; });
  const fig = dobogo;   // a dobogó minden képkockán rajzolódik, ha a kocsi látszik — innen figyeljük a koporsót
  let vilagKop = null, rakva = false;
  fig.onBeforeRender = (r, scene) => {
    vilagKop ||= scene.getObjectByName('temeto:koporso');
    if (!vilagKop) return;
    if (vilagKop.visible) rakva = false;
    else if (!rakva) { const p = new THREE.Vector3(), q = new THREE.Vector3(); vilagKop.getWorldPosition(p); be.getWorldPosition(q); rakva = p.distanceTo(q) < 6; }
    kop.visible = rakva;
  };
  test.add(be);
  // talajárnyék a kocsi alatt (érintkezési árnyék): a kerekek a talajon vannak (mért rés 0 cm), de a karosszéria alja
  // és az út között a napfényes aszfalt látszott, ettől „lebegett” — sötét, lágy szélű folt a padlólemez alatt
  { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 64, 4, 32, 64, 64); g.addColorStop(0, 'rgba(0,0,0,0.85)'); g.addColorStop(0.55, 'rgba(0,0,0,0.6)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 128);
    const t = new THREE.CanvasTexture(c), folt = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 5.6), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    folt.rotation.x = -Math.PI / 2; folt.position.y = 0.015; folt.renderOrder = 1; folt.castShadow = folt.receiveShadow = false; folt.name = 'halottas:talajarnyek'; test.add(folt); }
  // tetőél-díszléc krómból a raktér hosszán (a halottaskocsik jellegzetes csillogó vonala)
  for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.022, 2.8), A.krom); l.position.set(s * 0.705, 1.39, -1.15); test.add(l); }
  // az üvegdoboz: a hátsó ajtó ablaka is maratott, és a két hosszú üvegmezőt egy-egy lakkozott, krómszegélyes oszlop osztja
  // (a temetkezési kocsik „vitrin”-oldala; e nélkül a nyújtott kombi egy hosszú ablaksor volt)
  const xb = 0.765, xt = 0.69, yb = 0.9, yt = 1.37;
  const lap = (s, za, zb, mat) => { const x0 = s * (xb + 0.004), x1 = s * (xt + 0.007), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([x0, yb + 0.02, za, x0, yb + 0.02, zb, x1, yt - 0.03, zb, x1, yt - 0.03, za], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(s > 0 ? [0, 0, 1, 0, 1, 1, 0, 1] : [1, 0, 0, 0, 0, 1, 1, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals();
    const me = new THREE.Mesh(g, mat);   /* az irányt az uv adja: mindkét oldalon kívülről olvasható */ me.renderOrder = 2; me.castShadow = false; test.add(me); };
  const oszlop = (s, z) => { const h = yt - yb, dl = Math.hypot(h, xb - xt), a = Math.atan2(xb - xt, h);
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.05, dl, 0.07), A.lakk); p.position.set(s * (xb + xt) / 2, (yb + yt) / 2, z); p.rotation.z = s * a; test.add(p);
    for (const dz of [-0.04, 0.04]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.055, dl, 0.008), A.krom); c.position.set(s * ((xb + xt) / 2 + 0.003), (yb + yt) / 2, z + dz); c.rotation.z = s * a; test.add(c); } };
  // (3. kör: az oszlop a felirat közepén állt, a „K”-ra idegen jelként lógott — a hosszú mező most két lap: az elsőn a
  // felirat, a másodikon a díszsáv, köztük az oszlop; a hátsó, eredeti üvegmezőn nincs oszlop)
  for (const s of [-1, 1]) { const za = fz(-0.17), zb = fz(-0.99), zm = (za + zb) / 2;
    lap(s, za, zm + 0.035, A.uvegJ); lap(s, zm - 0.035, zb, A.uvegH); oszlop(s, zm); }
  m.halottasMax = { nyujt: D, toroltHaromszog: torolt, koporso: kop };
  return m;
}
// a jarmu.js a modellt a SPEC-ből kéri: a halottaskocsié a fenti átalakítással (a modul betöltésekor, a játék indulása előtt)
// (késleltetve: ha a jarmu.js egy import-körben még nincs kiértékelve, a SPEC elérése TDZ-hibát dobna és a modul elhalna;
// a járművek a világ aszinkron építése után jönnek létre, addig a setTimeout(0) rég lefut)
function halottasBurkol() {
  try {
    if (SPEC.halottas && !SPEC.halottas.__max) { const regi = SPEC.halottas.modell; SPEC.halottas.modell = (o) => halottasMax(regi(o)); SPEC.halottas.__max = true; }
  } catch (e) { setTimeout(halottasBurkol, 0); }
}
setTimeout(halottasBurkol, 0);
