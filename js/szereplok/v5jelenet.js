// Kisüsti v5 · G — a szereplő-próba v5-nézetei (szereplo-proba.html?nezet=v5…): típusok 1,5 m-ről, arcok, hatóságok,
// karakteralkotó 5 bőrszínnel, csoportjelenetek (tor, kocsma), mozdulatok, 20 fős falu fps-méréssel.
// A díszlet (asztal, pult, lóca, fal) csak a próbához készül; a játékban a világ (A menet) adja.
import * as THREE from 'three';
import { szereplo } from './szereplo.js';
import { V5_TIPUS, HATOSAGOK, FALUSIAK } from './tipusok.js';
import { kupica, palinkasUveg, loca, pogacsasTanyer, sorosKorso } from './kiegeszitok.js';
import { jatekosSpec, alkotoPanel, BORSZIN5, ALKOTO_ALAP } from './alkoto.js';
import { KIOSZTAS, falusi } from './kiosztas.js';

// ------------------------------------------------------------------ eljárásos díszlet-anyagok
function vaszon(w, h, rajz) { const c = document.createElement('canvas'); c.width = w; c.height = h; rajz(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; }
function rnd(seed) { let a = seed | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function faAnyag(alap = [122, 88, 56], seed = 1, ism = [1, 1]) {
  const R = rnd(seed);
  const t = vaszon(512, 512, (g, w, h) => {
    g.fillStyle = `rgb(${alap})`; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {           // évgyűrű-csíkok (vízszintes rost)
      const y = R() * h, d = (R() - 0.5) * 40, a = 0.05 + R() * 0.12;
      g.strokeStyle = R() < 0.5 ? `rgba(40,24,12,${a})` : `rgba(255,230,190,${a * 0.6})`; g.lineWidth = 0.6 + R() * 2.2;
      g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x / 90 + i) * 3 + d * x / w); g.stroke();
    }
    for (let i = 0; i < 6; i++) { const x = R() * w, y = R() * h; const gr = g.createRadialGradient(x, y, 1, x, y, 10 + R() * 12); gr.addColorStop(0, 'rgba(50,28,12,0.55)'); gr.addColorStop(1, 'rgba(50,28,12,0)'); g.fillStyle = gr; g.fillRect(x - 30, y - 30, 60, 60); }
  });
  t.repeat.set(...ism);
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.78 });
}
function fuAnyag() {
  const R = rnd(7);
  const t = vaszon(512, 512, (g, w, h) => {
    g.fillStyle = '#5d6b33'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const x = R() * w, y = R() * h, l = 3 + R() * 9; const k = R(); g.strokeStyle = k < 0.33 ? '#4a5a28' : k < 0.66 ? '#76853e' : '#8a8a4a'; g.globalAlpha = 0.5; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 3, y - l); g.stroke(); }
    g.globalAlpha = 1;
  });
  t.repeat.set(40, 40);
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 });
}
function vakolatAnyag() {
  const R = rnd(3);
  const t = vaszon(512, 512, (g, w, h) => {
    g.fillStyle = '#d8ccb0'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '120,100,70' : '250,240,220'},${0.05 + R() * 0.08})`; const r = 1 + R() * 6; g.fillRect(R() * w, R() * h, r, r); }
    g.fillStyle = 'rgba(90,70,40,0.18)'; g.fillRect(0, h * 0.82, w, h * 0.18);      // lábazati kosz
  });
  t.repeat.set(3, 1);
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 });
}
const ARNYEK = o => { o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; };

/** Asztal: lap (vastag deszka), négy láb, a torhoz fehér abrosszal (lelógó szélekkel). */
function asztal(hossz, szel, mag, abrosz = false) {
  const g = new THREE.Group();
  const fa = faAnyag([118, 82, 50], 5, [hossz, 1]);
  const lap = new THREE.Mesh(new THREE.BoxGeometry(hossz, 0.045, szel), fa); lap.position.y = mag - 0.0225; g.add(lap);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, mag - 0.045, 0.06), fa); l.position.set(sx * (hossz / 2 - 0.08), (mag - 0.045) / 2, sz * (szel / 2 - 0.08)); g.add(l); }
  if (abrosz) {
    const R = rnd(9);
    const t = vaszon(256, 256, (c, w, h) => { c.fillStyle = '#efeadf'; c.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { c.strokeStyle = `rgba(150,140,120,${0.06 + R() * 0.06})`; c.beginPath(); const y = R() * h; c.moveTo(0, y); c.lineTo(w, y + (R() - 0.5) * 8); c.stroke(); } });
    const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 });
    const top = new THREE.Mesh(new THREE.BoxGeometry(hossz + 0.04, 0.004, szel + 0.04), m); top.position.y = mag + 0.002; g.add(top);
    for (const sz of [-1, 1]) { const f = new THREE.Mesh(new THREE.BoxGeometry(hossz + 0.04, 0.22, 0.004), m); f.position.set(0, mag - 0.11, sz * (szel / 2 + 0.02)); g.add(f); }
    for (const sx of [-1, 1]) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.22, szel + 0.04), m); f.position.set(sx * (hossz / 2 + 0.02), mag - 0.11, 0); g.add(f); }
  }
  return ARNYEK(g);
}
/** Kocsmapult: elöl függőleges lambéria, felül kiálló, kopott könyöklő-lap, mögötte polc üvegekkel. */
function pult(hossz, mag) {
  const g = new THREE.Group();
  const fa = faAnyag([96, 62, 38], 11, [hossz * 0.7, 1]), lamb = faAnyag([110, 74, 44], 12, [1, hossz * 2]);
  lamb.map.rotation = Math.PI / 2;
  const test = new THREE.Mesh(new THREE.BoxGeometry(hossz, mag - 0.05, 0.55), lamb); test.position.set(0, (mag - 0.05) / 2, -0.3); g.add(test);
  const lap = new THREE.Mesh(new THREE.BoxGeometry(hossz + 0.1, 0.05, 0.82), fa); lap.position.set(0, mag - 0.025, -0.2); g.add(lap);
  const talp = new THREE.Mesh(new THREE.BoxGeometry(hossz, 0.04, 0.04), new THREE.MeshStandardMaterial({ color: 0xb08a40, roughness: 0.35, metalness: 0.8 })); talp.position.set(0, 0.2, 0.02); g.add(talp);
  // hátsó polc üvegekkel
  const polc = new THREE.Mesh(new THREE.BoxGeometry(hossz, 0.03, 0.25), fa); polc.position.set(0, 1.45, -1.35); g.add(polc);
  const polc2 = polc.clone(); polc2.position.y = 1.8; g.add(polc2);
  const R = rnd(4);
  for (const y of [1.465, 1.815]) for (let x = -hossz / 2 + 0.15; x < hossz / 2 - 0.1; x += 0.11 + R() * 0.05) {
    const u = palinkasUveg(); u.scale.setScalar(0.85 + R() * 0.4); u.position.set(x, y, -1.35 + (R() - 0.5) * 0.08); g.add(u);
  }
  return ARNYEK(g);
}

// ------------------------------------------------------------------ fény és talaj (OML-hangulat: alacsony meleg nap)
function hangulat(ctx, belter = false) {
  const { scene, renderer, talaj, sun, hemi } = ctx;
  renderer.toneMappingExposure = belter ? 1.0 : 0.95;
  scene.background = new THREE.Color(belter ? 0x3a3028 : 0xa8bfd2);
  scene.fog = new THREE.Fog(scene.background, belter ? 12 : 25, belter ? 30 : 120);
  hemi.color.set(belter ? 0xffe2c0 : 0xd8e6f2); hemi.groundColor.set(belter ? 0x4a3a2a : 0x5a5232); hemi.intensity = belter ? 0.9 : 1.05;
  sun.color.set(belter ? 0xffd8a8 : 0xffe8cc); sun.intensity = belter ? 2.2 : 3.1; sun.position.set(belter ? -4 : 6, belter ? 6 : 4.2, belter ? 5 : 8);
  sun.shadow.mapSize.set(4096, 4096);
  talaj.material = belter ? faAnyag([92, 66, 44], 21, [30, 30]) : fuAnyag();
}

/** Könyöklő figura illesztése: a könyökök (LowerArm) a lapra kerüljenek. Visszaadja a könyök magasságát. */
function konyok(sz) {
  sz.obj.updateMatrixWorld(true);
  const a = sz.cs.LowerArmR.getWorldPosition(new THREE.Vector3()), b = sz.cs.LowerArmL.getWorldPosition(new THREE.Vector3());
  return a.add(b).multiplyScalar(0.5);
}

// ------------------------------------------------------------------ a nézetek
export async function v5Nezet(nezet, ctx) {
  const { scene, Q, tesz, nezo, leptet, renderer, figurak } = ctx;
  let alcim = '', info = {};
  const lepj = (sz, sec) => { for (let t = 0; t < sec; t += 1 / 30) sz.update(1 / 30); };

  if (nezet === 'v5tipus') {
    hangulat(ctx);
    const t = Q.get('tipus') || 'bacsi_macko';
    const spec = V5_TIPUS[t];
    const sz = tesz(spec, 0, 0, 0.32, false);
    const POZ = { bacsi_macko: ['iszik', 1.5], neni_otthonka: ['beszel', 0.6], munkas: ['csipore', 1], kocsmaros: ['gesztikulal', 0.8], fiatal: ['beszel', 1.2], polgarmester: ['gesztikulal', 2.3], neni_macko: ['beszel', 2],
      rendor: ['csipore', 1], penzugyor: ['all', 1], erdesz: ['beszel', 0.7], hataror: ['all_feszes', 1], ellenor: ['all', 1.4] };
    const [anim, t0] = Q.get('anim') ? [Q.get('anim'), 1.3] : (POZ[t] || ['all', 1.3]);
    if (anim === 'iszik') sz.fog(kupica(), 'R');
    sz.anim(anim, { atmenet: 0.01 }); lepj(sz, +(Q.get('t') || t0));
    // 1,5 m: a kamera vízszintesen 1,5 m-re a figurától, mellmagasságban
    const a = 0.32 + 0.25, d = 1.5;
    nezo(Math.sin(a) * d, 1.02, Math.cos(a) * d, 0, 0.96, 0, 76);
    sz.nez(ctx.cam.position); lepj(sz, 0.6);
    alcim = `${spec.nev} — 1,5 m-ről${spec.hatosag ? ' · kitalált egyenruha, embléma és felirat nélkül' : ''}`;
  } else if (nezet === 'v5arc') {
    hangulat(ctx);
    const ids = ['bacsi_macko', 'neni_otthonka', 'rendor', 'fiatal'];
    ids.forEach((id, i) => { const sz = tesz(V5_TIPUS[id], (i - 1.5) * 0.5, 0, 0, `<b>${V5_TIPUS[id].nev}</b>`); lepj(sz, 0.5); });
    nezo(0, 1.6, 2.3, 0, 1.5, 0, 30);
    figurak.forEach(f => f.nez(ctx.cam.position)); leptet(0.8);
    alcim = 'arcok közelről: sima árnyalás, bőrpír (orr, arc), szemöldök, bajusz, sapkák';
  } else if (nezet === 'v5hatosag' || nezet === 'v5falusiak') {
    hangulat(ctx);
    const ids = nezet === 'v5hatosag' ? HATOSAGOK : FALUSIAK;
    ids.forEach((id, i) => {
      const sz = tesz(V5_TIPUS[id], (i - (ids.length - 1) / 2) * 0.82, 0, 0, `<b>${V5_TIPUS[id].nev}</b>`);
      if (id === 'rendor') sz.anim('csipore', { atmenet: 0.01 });
      lepj(sz, 0.7 + i * 0.3);
    });
    nezo(0, 1.25, ids.length * 0.82 * 1.1 + 1.2, 0, 0.92, 0, 34);
    alcim = nezet === 'v5hatosag' ? 'a hatóságok: közrendőr, pénzügyőr, erdész, határőr, élelmiszer-ellenőr — kitalált egyenruhák, felirat és embléma nélkül' : 'falusiak: mackó, otthonka, flanel, trikó + kötény, melegítő, öltöny';
  } else if (nezet === 'v5alkoto') {
    hangulat(ctx);
    const alap = { ...ALKOTO_ALAP, nem: Q.get('nem') || 'f', ruha: Q.get('nem') === 'n' ? 'otthonka' : 'macko', haj: Q.get('nem') === 'n' ? 'felhosszu' : 'rovid' };
    BORSZIN5.forEach((b, i) => { const sz = tesz(jatekosSpec({ ...alap, bor: b.id }), (i - 2) * 0.75, 0, 0, `<b>${b.id} · ${b.nev}</b>`); lepj(sz, 0.5 + i * 0.4); });
    nezo(0, 1.35, 5.4, 0, 1.0, 0, 34);
    alcim = 'karakteralkotó: 5 bőrszín-árnyalat (index 0–4 → sim), azonos arc, alkat és ruha';
    if (!ctx.TESZT) {
      const panel = document.createElement('div'); document.body.appendChild(panel);
      let elo = null;
      const frissit = v => {
        if (elo) { elo.dispose(); figurak.splice(figurak.indexOf(elo), 1); }
        elo = tesz(jatekosSpec(v), 0, 1.6, 0, false); ctx.alkotoValasztas = v;
      };
      alkotoPanel(panel, alap, frissit); frissit(alap);
      nezo(0, 1.2, 4.6, 0, 0.95, 1.0, 34);
    }
  } else if (nezet === 'v5tor') {
    hangulat(ctx);
    // hosszú asztal fehér abrosszal, két oldalt lóca; a tor vendégei ülnek, egymás felé fordulnak, kézben kupica
    const H = 2.6, SZ = 0.82, MAG = 0.76;
    scene.add(asztal(H, SZ, MAG, true));
    for (const sz of [-1, 1]) { const l = ARNYEK(loca(H)); l.position.set(0, 0, sz * (SZ / 2 + 0.2)); scene.add(l); }
    const vendeg = [
      [V5_TIPUS.bacsi_macko, 'ul_iszik'], ['marika', 'ul_beszel'], [V5_TIPUS.munkas, 'ul_konyokol'], ['pista', 'ul'],
      [V5_TIPUS.neni_otthonka, 'ul_konyokol'], [V5_TIPUS.polgarmester, 'ul_beszel'], ['jolan', 'ul_iszik'], [V5_TIPUS.fiatal, 'ul'],
    ];
    const xs = [-0.95, -0.32, 0.32, 0.95];
    const ulok = vendeg.map(([spec, anim], i) => {
      const old = i < 4 ? -1 : 1, x = xs[i % 4] * (old < 0 ? 1 : -1);
      const sz = tesz(spec, x, old * (SZ / 2 - 0.02), old < 0 ? 0 : Math.PI, false);
      sz.anim(anim, { atmenet: 0.01 }); sz.mixer.update(i * 0.77);
      if (anim === 'ul_iszik' || anim === 'ul_beszel' || anim === 'ul') sz.fog(kupica(), 'R');
      return sz;
    });
    // a fejnél álló szónok (koccintásra emeli a poharát), a vendégek felé néznek
    const szonok = tesz(V5_TIPUS.kocsmaros, H / 2 + 0.45, 0, -Math.PI / 2, false);
    szonok.anim('gesztikulal', { atmenet: 0.01 }); szonok.fog(kupica(), 'L', { poz: [0, -0.06, 0.03] });
    ulok.forEach((u, i) => u.nez(i % 3 === 0 ? ulok[(i + 4) % 8].cs.Head : szonok.cs.Head));
    szonok.nez(ulok[2].cs.Head);
    const lap = MAG + 0.005;
    for (const [i, x] of xs.entries()) for (const z of [-1, 1]) { const k = kupica(); k.position.set(x + 0.12 * (i % 2 ? 1 : -1), lap + 0.032, z * 0.24); scene.add(k); }
    for (const x of [-0.6, 0.65]) { const u = palinkasUveg(); u.position.set(x, lap, 0.02); scene.add(u); }
    scene.add(pogacsasTanyer(0.05, lap, 0.0)); scene.add(pogacsasTanyer(-1.1, lap, -0.02));
    leptet(1.2);
    // illesztési mérés: az ülve könyöklők könyöke az asztallaphoz képest
    info.konyok_asztal_cm = ulok.filter((u, i) => vendeg[i][1] === 'ul_konyokol').map(u => +((konyok(u).y - MAG) * 100).toFixed(1));
    if (Q.has('kozel')) nezo(-1.05, 1.22, 1.2, 0.0, 0.85, -0.15, 52);
    else nezo(-2.6, 1.75, 2.6, 0.1, 0.78, 0, 42);
    alcim = 'csoportjelenet: a tor — ülve, könyökölve, egymás felé fordulva, kézben kupica';
  } else if (nezet === 'v5kocsma') {
    hangulat(ctx, true);
    // fal, pult, a pult előtt könyöklők söröskorsóval, a pult mögött a kocsmáros; oldalt egy asztal
    const fal = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.2), vakolatAnyag()); fal.position.set(0, 1.6, -1.6); fal.receiveShadow = true; scene.add(fal);
    const fal2 = fal.clone(); fal2.rotation.y = Math.PI / 2; fal2.position.set(-4, 1.6, 2); scene.add(fal2);
    const lamp = new THREE.PointLight(0xffc88a, 6, 7, 1.6); lamp.position.set(0.3, 2.6, 0.6); scene.add(lamp);
    const kor = [
      [V5_TIPUS.bacsi_macko, 'konyokol'], [V5_TIPUS.munkas, 'konyokol'], [V5_TIPUS.neni_macko, 'gesztikulal'], ['tibi', 'konyokol'],
    ];
    const vend = kor.map(([spec, anim], i) => {
      const sz = tesz(spec, -1.2 + i * 0.78, 0, Math.PI + (i === 2 ? -0.5 : (i - 1.5) * 0.08), false);
      sz.anim(anim, { atmenet: 0.01 }); sz.mixer.update(i * 1.3); sz.update(0);
      if (anim === 'konyokol') sz.fog(sorosKorso(), 'R', { poz: [0, -0.07, 0.04] });
      return sz;
    });
    // a pult magassága és helye a könyöklők könyökéhez (mérve, nem szemre)
    const kon = vend.filter((_, i) => kor[i][1] === 'konyokol').map(konyok);
    const MAG = kon.reduce((a, p) => a + p.y, 0) / kon.length - 0.025;
    const P = pult(4.2, MAG); scene.add(P);
    // a figurákat hátrébb/előrébb toljuk, hogy a könyök a lap első harmadára essen (a lap eleje z=+0.1)
    vend.forEach((sz, i) => { if (kor[i][1] !== 'konyokol') { sz.obj.position.z = 0.75; return; } const k = konyok(sz); sz.obj.position.z = Math.max(0.3, sz.obj.position.z + 0.08 - k.z); info.konyok_pult_cm = (info.konyok_pult_cm || []).concat(+((konyok(sz).y - MAG) * 100).toFixed(1)); });
    info.pult_magassag_m = +MAG.toFixed(3);
    const csapos = tesz(V5_TIPUS.kocsmaros, 0.1, 0, 0, false); csapos.obj.position.z = -0.95; csapos.anim('beszel', { atmenet: 0.01 });
    vend.forEach((v, i) => v.nez(i === 2 ? vend[1].cs.Head : csapos.cs.Head));
    csapos.nez(vend[2].cs.Head);
    // oldalt asztal: két vendég ülve könyököl, kártyázik/beszélget
    const A2 = asztal(1.0, 0.8, 0.76); A2.position.set(-2.7, 0, 1.6); scene.add(A2);
    for (const sz of [-1, 1]) { const l = ARNYEK(loca(1.1)); l.position.set(-2.7, 0, 1.6 + sz * 0.6); scene.add(l); }
    const u1 = tesz(V5_TIPUS.erdesz, -2.7, 1.6 - 0.39, 0, false); u1.anim('ul_konyokol', { atmenet: 0.01 });
    const u2 = tesz(V5_TIPUS.polgarmester, -2.7, 1.6 + 0.39, Math.PI, false); u2.anim('ul_gesztikulal', { atmenet: 0.01 });
    u1.obj.position.set(-2.7, 0, 1.6 - 0.39); u2.obj.position.set(-2.7, 0, 1.6 + 0.39);
    u1.nez(u2.cs.Head); u2.nez(u1.cs.Head);
    const k1 = sorosKorso(); k1.position.set(-2.55, 0.76 + 0.075, 1.5); scene.add(k1);
    const k2 = sorosKorso(); k2.position.set(-2.9, 0.76 + 0.075, 1.75); scene.add(k2);
    leptet(1.0);
    if (Q.has('kozel')) nezo(1.2, 1.5, 2.1, -0.3, 1.05, 0.2, 50);
    else nezo(1.9, 1.85, 4.6, -0.9, 0.95, 0.4, 46);
    alcim = 'csoportjelenet: a kocsma — könyökölve a pulton, söröskorsóval, egymás felé fordulva; oldalt ülve';
  } else if (nezet === 'v5anim') {
    hangulat(ctx);
    const sor = [['konyokol', V5_TIPUS.bacsi_macko], ['gesztikulal', V5_TIPUS.polgarmester], ['csipore', V5_TIPUS.rendor], ['iszik', V5_TIPUS.munkas], ['setal', V5_TIPUS.neni_otthonka], ['ul_iszik', V5_TIPUS.fiatal], ['ul_konyokol', V5_TIPUS.neni_macko]];
    sor.forEach(([a, spec], i) => {
      const sz = tesz(spec, (i - 3) * 0.95, 0, 0.5, `<b>${a}</b>`); sz.anim(a, { atmenet: 0.01 }); sz.mixer.update(1.0 + i * 0.4);
      if (a === 'iszik' || a === 'ul_iszik') sz.fog(kupica(), 'R');
      if (a === 'konyokol') sz.fog(sorosKorso(), 'R', { poz: [0, -0.07, 0.04] });
    });
    leptet(0.5);
    nezo(0.6, 1.4, 8.2, 0, 0.85, 0, 34);
    alcim = 'v5 mozdulatok: könyököl, gesztikulál, csípőre tett kéz, iszik, sétál, ülve iszik, ülve könyököl';
  } else if (nezet === 'v5falu') {
    hangulat(ctx);
    // 20 fős falurészlet: 12 sétál utcán (két sávban, két irányban), 4 beszélget csoportban, 2 könyököl a kerítésen,
    // 2 hatósági (rendőr csípőre tett kézzel, pénzügyőr)
    const n = +(Q.get('n') || 20);
    const tipusok = [...FALUSIAK, ...HATOSAGOK];
    const ut = new THREE.Mesh(new THREE.PlaneGeometry(60, 3.2), new THREE.MeshStandardMaterial({ color: 0x5a5650, roughness: 0.95 })); ut.rotation.x = -Math.PI / 2; ut.position.set(0, 0.005, 0); ut.receiveShadow = true; scene.add(ut);
    const setalok = [];
    for (let i = 0; i < n; i++) {
      const spec = i < tipusok.length ? V5_TIPUS[tipusok[i]] : (Object.keys(KIOSZTAS)[i * 3 % Object.keys(KIOSZTAS).length] || falusi(i));
      if (i < Math.round(n * 0.6)) {
        const sav = i % 2 ? 0.7 : -0.7, x = -12 + (i * 2.1) % 24;
        const sz = tesz(spec, x, sav, sav > 0 ? Math.PI / 2 : -Math.PI / 2, false);
        sz.seb = (0.95 + (i % 4) * 0.1) * (sav > 0 ? 1 : -1); sz.halad(Math.abs(sz.seb)); setalok.push(sz);
      } else {
        const j = i - Math.round(n * 0.6), x = -6 + j * 1.6, z = j % 2 ? 2.6 : -2.6;
        const sz = tesz(spec, x, z, z > 0 ? Math.PI : 0, false);
        sz.anim(['beszel', 'gesztikulal', 'csipore', 'iszik', 'all', 'integet'][j % 6], { atmenet: 0.01 });
        if (j % 6 === 3) sz.fog(kupica(), 'R');
      }
    }
    const lep = dt => { for (const f of setalok) { f.obj.position.x += f.seb * dt; if (f.obj.position.x > 14) f.obj.position.x = -14; if (f.obj.position.x < -14) f.obj.position.x = 14; } for (const f of figurak) f.update(dt); };
    nezo(0, 2.6, 13, 0, 0.9, 0, 44);
    leptet(0.6);
    if (Q.has('meres')) {
      // valódi képkockaidő: requestAnimationFrame-ciklus (a böngésző vsync-je felső korlát), plusz a gl.finish-sel mért
      // „terhelt” képkockaidő (CPU anim + rajzolás + GPU-várakozás), 240 kockán
      for (let i = 0; i < 30; i++) { lep(1 / 60); renderer.render(scene, ctx.cam); }
      const N = 240; let cpu = 0; const gl = renderer.getContext(); const t0 = performance.now();
      for (let i = 0; i < N; i++) { const a = performance.now(); lep(1 / 60); cpu += performance.now() - a; renderer.render(scene, ctx.cam); gl.finish(); }
      const ms = (performance.now() - t0) / N;
      const raf = await new Promise(res => { let k = 0; const t1 = performance.now(); const f = () => { lep(1 / 60); renderer.render(scene, ctx.cam); if (++k < 180) requestAnimationFrame(f); else res((performance.now() - t1) / k); }; requestAnimationFrame(f); });
      info = { n, ms_kepkocka_finish: +ms.toFixed(2), fps_finish: +(1000 / ms).toFixed(1), ms_raf: +raf.toFixed(2), fps_raf: +(1000 / raf).toFixed(1), ms_anim_cpu: +(cpu / N).toFixed(3), rajzhivas: renderer.info.render.calls, haromszog: renderer.info.render.triangles, felbontas: `${renderer.domElement.width}x${renderer.domElement.height}` };
    }
    alcim = `${n} fős falu: sétálók két irányban, beszélgetők, rendőr csípőre tett kézzel` + (info.fps_raf ? ` — ${info.fps_raf} fps (rAF), ${info.fps_finish} fps (finish)` : '');
  }
  return { alcim, info };
}
