// Kisüsti — a v9 intró díszlete (data/het_intro.js INTRO_V9_GEP; a lejátszó: intro.js). A lejátszó a kamerát, a
// figurák klipjeit, a feliratokat és a hangot viszi; ez a modul azt, ami csak ehhez az intróhoz kell:
//  · a hideg nyitás: a hordó fedele le, benne a cefre felszíne (a Hétfő seprője, hetfoKellek.js sepro), a parázs fénye
//    az üst alatt, a csobbanás cseppjei, a hordóba hulló töltényhüvely (ugyanaz a 7,62 × 39-es, amit a Hétfőn a seprő
//    alján találsz), a távoli fényszóró; a gyilkos kesztyűje (a kéz csúcsai bőrbarnára festve, saját geometrián);
//  · a figurák csontpózai (`pozok`: a klip fölé, a lejátszó léptetése után; a görnyedés a hordó fölé, a fej a hordóban);
//  · az érkezés: a busz (js/busz.js modellje, saját, időzített útján), a kipufogófüst, a bőrönd és az üveg a kézben,
//    a cetli a pajta oszlopán, a helyszín-felirat és a telefon SMS-e; a konyhában a belső tér léptetése (J.belter).
// Minden itt épített tárgy a lejátszó `diszlet` csoportjába kerül; amit a világból kölcsönzünk (fedél, tűz), azt a
// bont() visszaadja — átugráskor is.
import * as THREE from 'three';
import { buszModell } from '../busz.js';
import { Epito } from '../vilag/geo.js';
import { sepro } from './hetfoKellek.js';
import { palinkasUveg, kupica } from '../szereplok/kiegeszitok.js';
import { ph } from '../vilag/polyhaven.js';
import { easeInOut, q } from './kozos.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const KEZ = /^(Wrist|Index|Middle|Ring|Pinky|Thumb)/;

// ------------------------------------------------------------------ kellékek
/** Kabinbőrönd (55 × 38 × 20 cm), bordó kemény héj, bordák, teleszkópos fogantyú behúzva, a felső fül a kézben.
 *  Origó: a felső fül (a kézbe fogáshoz). */
function borond() {
  const E = new Epito(), M = {
    hej: new THREE.MeshStandardMaterial({ color: 0x7a2c34, roughness: 0.38, metalness: 0.05 }),
    borda: new THREE.MeshStandardMaterial({ color: 0x64222a, roughness: 0.45 }),
    fekete: new THREE.MeshStandardMaterial({ color: 0x0e0f11, roughness: 0.7 }),
    krom: new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.3, metalness: 0.8 }),
  };
  const h = 0.55, w = 0.38, d = 0.2, y0 = -h - 0.04;
  E.doboz(M.hej, 0, y0 + h / 2, 0, w, h, d);
  for (const s of [-1, 1]) for (const k of [-0.11, 0, 0.11]) E.doboz(M.borda, k, y0 + h / 2, s * (d / 2 + 0.004), 0.03, h - 0.06, 0.008);
  E.doboz(M.fekete, 0, y0 + h / 2, 0, w + 0.006, h - 0.02, 0.02);                    // a cipzár-sáv körben
  E.doboz(M.fekete, 0, -0.012, 0, 0.16, 0.024, 0.03); for (const s of [-1, 1]) E.doboz(M.fekete, s * 0.075, -0.03, 0, 0.02, 0.04, 0.03);   // fül
  for (const s of [-1, 1]) E.doboz(M.krom, s * 0.13, y0 + h + 0.005, d / 2 - 0.03, 0.025, 0.012, 0.025);   // a teleszkóp csövei
  for (const s of [-1, 1]) E.henger(M.fekete, s * (w / 2 - 0.04), y0 - 0.02, d / 2 - 0.04, 0.025, 0.025, 0.03, 12, 0, 0, Math.PI / 2);
  const g = E.epit('kellek:borond'); g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
/** Viharlámpa (petróleum): bádog talp és tető, üvegcilinder, benne a láng, drótfül. Origó: a fül akasztója. */
function viharlampa() {
  const E = new Epito(), M = {
    badog: new THREE.MeshStandardMaterial({ color: 0x3a3e3a, roughness: 0.55, metalness: 0.6 }),
    rozsda: new THREE.MeshStandardMaterial({ color: 0x5a3a26, roughness: 0.8, metalness: 0.3 }),
  };
  E.henger(M.badog, 0, -0.33, 0, 0.065, 0.075, 0.06, 18);            // tartály
  E.henger(M.rozsda, 0, -0.295, 0, 0.05, 0.065, 0.012, 18);
  E.henger(M.badog, 0, -0.105, 0, 0.03, 0.06, 0.05, 16);              // tető
  E.henger(M.badog, 0, -0.07, 0, 0.012, 0.025, 0.035, 10);
  for (const a of [0, 2.1, 4.2]) E.henger(M.badog, Math.cos(a) * 0.058, -0.21, Math.sin(a) * 0.058, 0.004, 0.004, 0.2, 5);   // védőrács
  const g = new THREE.Group(); g.name = 'kellek:viharlampa';
  g.add(E.epit('viharlampa'));
  const uveg = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.05, 0.17, 18, 1, true), new THREE.MeshStandardMaterial({ color: 0xffe0a8, emissive: 0xffa040, emissiveIntensity: 0.9, transparent: true, opacity: 0.55, roughness: 0.1, side: THREE.DoubleSide, depthWrite: false }));
  uveg.position.y = -0.215; g.add(uveg);
  const lang = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd27a })); lang.scale.set(1, 2.2, 1); lang.position.y = -0.235; g.add(lang);
  const ful = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.003, 5, 20, Math.PI), M.badog); ful.position.y = -0.07; g.add(ful);
  g.traverse(o => { if (o.isMesh && o !== uveg && o !== lang) o.castShadow = true; });
  g.userData.lang = lang;
  return g;
}
/** Telefon (fekete, a képernyő világít). */
function telefon() {
  const g = new THREE.Group(); g.name = 'kellek:telefon';
  const t = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.15, 0.009), new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.3, metalness: 0.4 }));
  const k = new THREE.Mesh(new THREE.PlaneGeometry(0.064, 0.138), new THREE.MeshBasicMaterial({ color: 0x9fc3e8 }));
  k.position.z = 0.0047; g.add(t, k); return g;
}
/** A cetli a pajta oszlopán: kockás füzetlap, golyóstoll-kézírás, rajzszög. */
function pajtaCetli(szoveg) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 360;
  const c = cv.getContext('2d');
  c.fillStyle = '#f1ede2'; c.fillRect(0, 0, 512, 360);
  c.strokeStyle = 'rgba(80,120,170,.28)'; c.lineWidth = 1;
  for (let x = 0; x < 512; x += 22) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 360); c.stroke(); }
  for (let y = 0; y < 360; y += 22) { c.beginPath(); c.moveTo(0, y); c.lineTo(512, y); c.stroke(); }
  c.fillStyle = 'rgba(120,90,40,.10)'; c.fillRect(0, 300, 512, 60);   // nedvesség-folt alul
  c.fillStyle = '#1c2a6a'; c.textBaseline = 'alphabetic';
  const [a, b, d] = szoveg;
  c.font = 'italic 600 68px "Bradley Hand", "Segoe Print", "Comic Sans MS", cursive'; c.fillText(a, 40, 130);
  c.font = 'italic 500 50px "Bradley Hand", "Segoe Print", "Comic Sans MS", cursive'; c.fillText(b, 150, 225);
  c.font = 'italic 400 34px "Bradley Hand", "Segoe Print", "Comic Sans MS", cursive'; c.fillText(d, 150, 280);
  c.strokeStyle = '#1c2a6a'; c.lineWidth = 3; c.beginPath(); c.moveTo(150, 240); c.bezierCurveTo(260, 232, 330, 246, 420, 236); c.stroke();
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const g = new THREE.Group(); g.name = 'kellek:pajtacetli';
  const geo = new THREE.PlaneGeometry(0.21, 0.148, 6, 4);
  const P = geo.getAttribute('position'); for (let i = 0; i < P.count; i++) P.setZ(i, Math.sin((P.getX(i) + 0.1) * 18) * 0.002 + (P.getY(i) < -0.05 ? (P.getY(i) + 0.05) * -0.12 : 0));
  geo.computeVertexNormals();
  const lap = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide }));
  lap.castShadow = true; lap.receiveShadow = true; g.add(lap);
  const szog = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.006, 12), new THREE.MeshStandardMaterial({ color: 0xb02a22, roughness: 0.4, metalness: 0.3 }));
  szog.rotation.x = Math.PI / 2; szog.position.set(0, 0.058, 0.004); g.add(szog);
  return g;
}

/** A kesztyű: a csukló és az ujjak csúcsai (a súlyuk többsége a kézen) sötét bőr színt és bőr-anyagosztályt kapnak.
 *  A geometria klónozott: a gyorsítótárban osztozó más figurák keze nem változik. */
function kesztyu(sz, szin = 0x1e1712) {
  const S = sz.S, kezIdx = new Set(S.csontok.map((n, i) => (KEZ.test(n) ? i : -1)).filter(i => i >= 0));
  const g = sz.mesh.geometry = sz.mesh.geometry.clone();
  const SI = g.getAttribute('skinIndex'), SW = g.getAttribute('skinWeight'), C = g.getAttribute('color'), J = g.getAttribute('jel');
  const c = new THREE.Color(szin); let n = 0;
  for (let i = 0; i < SI.count; i++) {
    let w = 0; for (let k = 0; k < 4; k++) if (kezIdx.has(SI.getComponent(i, k))) w += SW.getComponent(i, k);
    if (w < 0.5) continue;
    if (C) C.setXYZ(i, c.r, c.g, c.b);
    if (J) J.setX(i, 4);   // bor_cipo: bőr
    n++;
  }
  if (C) C.needsUpdate = true; if (J) J.needsUpdate = true;
  return n;
}

/** A csont helyi tengelye a figura x / y / z irányához (a nyugalmi világforgatásból; a szereplo.js `tengely`-e csak a
 *  törzs és a fej csontjaira van meg). Sablononként gyorsítótárazva. */
const TENGELY = new WeakMap();
function tengely(S, n, ax) {
  let m = TENGELY.get(S); if (!m) TENGELY.set(S, m = {});
  const k = n + '.' + ax; if (m[k]) return m[k];
  const ny = S.nyug[n]; if (!ny) return null;
  return (m[k] = V(ax === 'x' ? 1 : 0, ax === 'y' ? 1 : 0, ax === 'z' ? 1 : 0).applyQuaternion(ny.q.clone().invert()).normalize());
}

// ------------------------------------------------------------------ a díszlet
export class V9Diszlet {
  constructor(J, I) { this.J = J; this.I = I; this.D = I.D; this.X = I.D.diszletAdat || {}; }

  epit() {
    const J = this.J, X = this.X, G = this.I.diszlet, T = J.V.tanya;
    this.kolcson = [];
    // a hangminták (ütés, loccsanás, hüvely) betöltése most: a 25. mp-re készen vannak
    try { J.eroszak?.hangok?.betolt?.(); J.fegyver?.hangok?.betolt?.(); } catch (e) { /* hang nélkül is megy */ }
    // ---- a hordó: fedél le, cefre-felszín (a Hétfő seprője), a hüvely elrejtve (az esés hozza elő)
    if (T?.barrel) {
      T.barrel.traverse(o => { if (o.isMesh && /lid|bung/i.test(o.name || '') && o.visible) { o.visible = false; this.kolcson.push(() => { o.visible = true; }); } });
      const s = sepro(X.cefreR ?? 0.3); s.name = 'intro:cefre';
      T.barrel.updateMatrixWorld(true);
      const p = T.barrel.localToWorld(V(0, X.cefreY ?? 0.78, 0));
      s.position.copy(p); s.userData.korom.visible = false;
      G.add(s); this.cefre = s;
      // a hüvely a cefréből kiemelve: saját csoportban esik (a seprő-felszín helyi rendszerében marad a kép)
      const h = s.userData.huvely; this.huvely = h; this.huvely0 = h.position.clone(); h.visible = false;
      this.hordoTeteje = p.clone();
    }
    // ---- a tűz az üst alatt (a játék tűzfénye, ld. jatek.js tanyaLatvany): parázs
    if (T?.fire) { const f0 = T.fire.intensity, g0 = T.fireGlow.visible; this.kolcson.push(() => { T.fire.intensity = f0; T.fireGlow.visible = g0; }); }
    // ---- a viharlámpa a pajta hátsó falán: a jelenet kulcsfénye (a belső terek két közös pontfényének egyikét kölcsönözzük:
    //      új fény minden shadert újrafordítana; a konyhában a belter.update úgyis visszaveszi)
    if (X.lampas) {
      const l = viharlampa(); l.position.set(...X.lampas.pos); G.add(l); this.lampas = l;
      const F = J.belter?.fenyek?.[0];
      if (F) { const p0 = F.position.clone(), i0 = F.intensity, d0 = F.distance, c0 = F.color.clone(); this.kolcson.push(() => { if (!this.belterBe) { F.position.copy(p0); F.intensity = i0; F.distance = d0; F.color.copy(c0); } });   this.lampaFeny = F; }   // a visszaadás: a konyhában már a belteré
    }
    // ---- a csobbanás cseppjei (sötétlila, félig fényes)
    { const geo = new THREE.SphereGeometry(0.011, 6, 5), mat = new THREE.MeshStandardMaterial({ color: 0x3a1a2a, roughness: 0.25, metalness: 0 });
      this.cseppek = new THREE.InstancedMesh(geo, mat, 70); this.cseppek.visible = false; this.cseppek.frustumCulled = false; G.add(this.cseppek); this.cseppAdat = []; }
    // ---- a gyilkos kesztyűje
    if (X.kesztyu) for (const ki of X.kesztyu) { const f = this.I.fig[ki]; if (f) kesztyu(f.sz); }
    // ---- a távoli fényszóró (az éjszakai totál végén kialszik)
    if (X.fenyszoro) {
      const mat = new THREE.SpriteMaterial({ color: 0xfff1c8, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending, map: this._folt() });
      this.fsz = new THREE.Group(); for (const dx of [-0.75, 0.75]) { const s = new THREE.Sprite(mat); s.scale.setScalar(1.4); s.position.set(dx, 0, 0); this.fsz.add(s); }
      this.fsz.position.set(...X.fenyszoro.pos); this.fsz.visible = false; this.fszMat = mat; G.add(this.fsz);
    }
    // ---- a busz (js/busz.js modellje), a saját útján; a kipufogó füstje
    if (this.D.busz) {
      const m = buszModell(); this.busz = m; m.g.visible = false; G.add(m.g);
      const fm = new THREE.MeshStandardMaterial({ color: 0x55524e, transparent: true, opacity: 0.0, depthWrite: false, roughness: 1 });
      this.fust = []; const fg = new THREE.SphereGeometry(0.35, 10, 8);
      for (let i = 0; i < 16; i++) { const s = new THREE.Mesh(fg, fm.clone()); s.visible = false; G.add(s); this.fust.push({ m: s, t: -1 }); }
    }
    // ---- a cetli a pajtán
    if (X.pajtaCetli) { const c = pajtaCetli(X.pajtaCetli.szoveg); c.position.set(...X.pajtaCetli.pos); c.rotation.y = X.pajtaCetli.ry; G.add(c); }
    // ---- kellékek a kézben (időzítve), pózok
    this.kellekIdx = 0; this.kellekek = [...(X.kellekek || [])].sort((a, b) => a.t - b.t); this.kellekObj = {};
    this.pozIdx = 0; this.pozok = [...(X.pozok || [])].sort((a, b) => a.t - b.t); this.poz = {};   // ki → {from, to, t0, mp}
    // ---- a DOM: helyszín-sor és telefon
    const R = q('.tt-cetli').parentElement;
    if (!q('.tt-hely')) R.insertAdjacentHTML('beforeend', '<div class="tt-hely"></div><div class="tt-tel"><div class="kij"><small><span class="ora"></span><span class="jel">▂▄▆ 4G ▮</span></small><div class="uz"><b></b><span></span></div></div></div><div class="tt-cim2"><b></b><span></span></div>');
    this.belterBe = false;
  }
  _folt() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d');
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,240,200,.55)'); g.addColorStop(1, 'rgba(255,220,160,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(cv); return t;
  }

  /** A lejátszó minden lépése után (a figurák már léptek). */
  lep(t, dt) {
    const J = this.J, X = this.X, T = J.V.tanya;
    // tűz: a hideg nyitás alatt parázs, utána ki
    if (T?.fire && X.tuz) {
      const be = t >= X.tuz[0] && t < X.tuz[1], n = performance.now();
      T.fire.intensity = be ? X.tuzEro * (0.8 + 0.2 * Math.sin(t * 13.1) * Math.sin(t * 7.3 + 1)) : 0;
      T.fireGlow.visible = be;
    }
    if (this.lampaFeny) {
      const L = X.lampas, be = t < L.ig, F = this.lampaFeny;
      F.position.set(L.pos[0] + (L.fenyEltol?.[0] ?? 0), L.pos[1] - 0.22 + (L.fenyEltol?.[1] ?? 0), L.pos[2] + (L.fenyEltol?.[2] ?? 0.25));
      F.color.set(0xffb468); F.distance = L.tav ?? 7; F.intensity = be ? L.ero * (0.93 + 0.07 * Math.sin(t * 17.3) * Math.sin(t * 5.1 + 2)) : 0;
      // fény-csalás beállításonként (filmes „cheat”): a padlószintű csizma-képen a lámpa fénye a csizmák útjára esik
      const C = L.csalas?.find(c => t >= c.t0 && t < c.t1);
      if (C) { F.position.set(...C.pos); F.distance = C.tav; F.intensity = C.ero * (0.93 + 0.07 * Math.sin(t * 17.3) * Math.sin(t * 5.1 + 2)); }
      this.lampas.visible = be;
    }
    this._domLep(t);
    this._kellekek(t);
    this._pozok(t, dt);
    this._csobbanas(t, dt);
    this._huvely(t);
    if (this.fsz) { const F = X.fenyszoro; this.fsz.visible = t >= F.be && t < F.ki + 0.4; this.fszMat.opacity = t < F.ki ? 1 : Math.max(0, 1 - (t - F.ki) / 0.4); }
    if (this.busz) this._busz(t, dt);
    this._urit(t);
    // a konyha: a belső tér láthatósága, lámpái, hangja a kamerához (a fő hurok intró alatt nem lépteti)
    if (X.belter && t >= X.belter) { J.belter?.update?.(dt); this.belterBe = true; }
  }

  // ---- kellékek: {t, ki, mit: 'borond'|'uveg'|'telefon'|null, oldal, poz, rot}
  _kellekek(t) {
    while (this.kellekIdx < this.kellekek.length && this.kellekek[this.kellekIdx].t <= t) {
      const k = this.kellekek[this.kellekIdx++], f = this.I.fig[k.ki]; if (!f) continue;
      const kulcs = k.ki + (k.oldal || 'R');
      if (!k.mit) { f.sz.elenged(k.oldal || 'R'); delete this.kellekObj[kulcs]; continue; }
      const o = k.mit === 'borond' ? borond() : k.mit === 'uveg' ? palinkasUveg() : k.mit === 'telefon' ? telefon() : k.mit === 'kupica' ? kupica()
        : k.mit === 'locsolo' ? ph('watering_can_metal_01', 0, 0, 0, 0, null) : null; if (!o) continue;
      if (k.le) { o.position.set(...k.le); o.rotation.y = k.ry || 0; this.I.diszlet.add(o); continue; }   // a földre téve (nem kézben)
      if (k.meret) o.scale.setScalar(k.meret);
      f.sz.fog(o, k.oldal || 'R', { poz: k.poz || [0, -0.06, 0.03], rot: k.rot || [0, 0, 0] });
      this.kellekObj[kulcs] = o;
    }
  }

  // ---- csontpózok: {t, ki, mp, poz: {Csont: [tengely, szög] | [[tengely, szög], …]}} — a pózok között ease-in-out
  _pozok(t, dt) {
    while (this.pozIdx < this.pozok.length && this.pozok[this.pozIdx].t <= t) {
      const p = this.pozok[this.pozIdx++], akt = this.poz[p.ki];
      const most = akt ? this._pozMost(akt, t) : {};
      this.poz[p.ki] = { from: most, to: this._pozNorm(p.poz), t0: p.t, mp: p.mp ?? 0.4, ease: p.ease };
    }
    for (const [ki, P] of Object.entries(this.poz)) {
      const f = this.I.fig[ki]; if (!f || !f.obj.visible) continue;
      const cur = this._pozMost(P, t), S = f.sz, Tg = S.S.tengely;
      for (const [kulcs, a] of Object.entries(cur)) {
        if (Math.abs(a) < 1e-4) continue;
        const [n, ax] = kulcs.split('.'), b = S.cs[n]; if (!b) continue;
        const tg = Tg[n]?.[ax] || tengely(S.S, n, ax); if (!tg) continue;
        if (!S._tiszta.has(b)) S._tiszta.set(b, b.quaternion.clone());
        b.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(tg, a));
      }
    }
  }
  _pozNorm(p) { const o = {}; for (const [n, v] of Object.entries(p || {})) { const L = Array.isArray(v[0]) ? v : [v]; for (const [ax, a] of L) o[n + '.' + ax] = a; } return o; }
  _pozMost(P, t) {
    let u = P.mp > 0 ? Math.min(1, Math.max(0, (t - P.t0) / P.mp)) : 1;
    u = P.ease === 'ki' ? 1 - Math.pow(1 - u, 3) : P.ease === 'be' ? u * u * u : easeInOut(u);
    const o = {}, kk = new Set([...Object.keys(P.from), ...Object.keys(P.to)]);
    for (const k of kk) o[k] = (P.from[k] || 0) + ((P.to[k] || 0) - (P.from[k] || 0)) * u;
    return o;
  }

  // ---- a csobbanás: X.csobbanas = {t, pos?} — cseppek a hordó tetejéről, ballisztikusan, a perem alá hullva eltűnnek
  _csobbanas(t, dt) {
    const C = this.X.csobbanas; if (!C || !this.hordoTeteje) return;
    const L = Array.isArray(C) ? C : [C];
    for (const c of L) if (!c.volt && t >= c.t) {
      c.volt = true; const p0 = this.hordoTeteje, n = c.db ?? 46;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, r = Math.random() * 0.22, v = (c.ero ?? 2.4) * (0.45 + Math.random() * 0.7);
        this.cseppAdat.push({ p: V(p0.x + Math.cos(a) * r, p0.y + 0.03, p0.z + Math.sin(a) * r), v: V(Math.cos(a) * v * 0.45 + (c.irany?.[0] ?? 0), v * (0.9 + Math.random() * 0.6), Math.sin(a) * v * 0.45 + (c.irany?.[1] ?? 0)), s: 0.5 + Math.random() * 1.1, el: 1 });
      }
    }
    const A = this.cseppAdat; if (!A.length) { this.cseppek.visible = false; return; }
    const m = new THREE.Matrix4(), q4 = new THREE.Quaternion(), s = V(1, 1, 1);
    let k = 0;
    for (const d of A) {
      if (!d.el) continue;
      d.v.y -= 9.81 * dt; d.p.addScaledVector(d.v, dt);
      const padlo = (this.J.V.tanya ? this.J.V.talaj(d.p.x, d.p.z) : 0) + 0.005;
      if (d.p.y < padlo) { d.p.y = padlo; d.v.set(0, 0, 0); d.el -= dt * 0.4; if (d.el <= 0) { d.el = 0; continue; } }
      s.set(d.s, d.s * (d.v.lengthSq() > 1 ? 1.6 : 0.35), d.s);
      m.compose(d.p, q4, s); this.cseppek.setMatrixAt(k++, m); if (k >= 70) break;
    }
    this.cseppek.count = k; this.cseppek.instanceMatrix.needsUpdate = true; this.cseppek.visible = k > 0;
  }

  // ---- a hüvely: X.huvely = {t, mp} — a perem fölül esik, koppan a vasabroncson, a cefrébe hull, elmerül
  _huvely(t) {
    const H = this.X.huvely, h = this.huvely; if (!H || !h) return;
    const u = (t - H.t) / (H.mp ?? 1.6);
    if (u < 0) { h.visible = false; return; }
    h.visible = u < 1.25;
    const p0 = this.huvely0;
    if (u < 0.35) {            // esés a perem fölé (felülről, forogva)
      const a = u / 0.35; h.position.set(p0.x + 0.21 * (1 - a), p0.y + 0.55 * (1 - a * a) + 0.06, p0.z - 0.12 * (1 - a));
      h.rotation.set(Math.PI / 2 - 0.08 + a * 5, a * 2, 0.6 + a * 3);
    } else if (u < 0.55) {     // koppan, felpattan, befelé gurul
      const a = (u - 0.35) / 0.2; h.position.set(p0.x + 0.04 * (1 - a), p0.y + 0.06 + Math.sin(a * Math.PI) * 0.05, p0.z);
      h.rotation.set(Math.PI / 2 - 0.08 + 5 + a * 2, 2 + a, 3.6 + a);
    } else {                   // a felszínen, aztán lassan elmerül (a seprőbe)
      const a = Math.min(1, (u - 0.55) / 0.7); h.position.set(p0.x, p0.y + 0.004 - a * 0.03, p0.z);
      h.rotation.set(Math.PI / 2 - 0.08, 0, 0.6 + a * 0.3);
    }
  }

  // ---- a busz: D.busz = [{t, x, z}] (a pontok között ease-in-out a sebességben: fékez és indul), lámpák, kerekek, füst
  _busz(t, dt) {
    const P = this.D.busz, B = this.busz, g = B.g;
    if (t < P[0].t || t > P[P.length - 1].t) { g.visible = false; } else {
      let i = 0; while (i < P.length - 2 && P[i + 1].t <= t) i++;
      const a = P[i], b = P[i + 1], u0 = (t - a.t) / (b.t - a.t), u = b.mod === 'fek' ? 1 - Math.pow(1 - u0, 2) : b.mod === 'indul' ? u0 * u0 : b.mod === 'all' ? 0 : u0;
      const x = a.x + (b.x - a.x) * u, z = a.z + (b.z - a.z) * u, V0 = this.J.V;
      const yaw = Math.atan2(b.x - a.x, b.z - a.z) || this.bYaw || 0; if (b.mod !== 'all') this.bYaw = yaw;
      const fx = Math.sin(this.bYaw), fz = Math.cos(this.bYaw), hE = V0.talaj(x + fx * 3.4, z + fz * 3.4), hH = V0.talaj(x - fx * 3.4, z - fz * 3.4);
      g.visible = true; g.position.set(x, (hE + hH) / 2, z); g.rotation.set(0, this.bYaw, 0, 'YXZ'); g.rotateX(-Math.atan2(hE - hH, 6.8));
      const seb = this.bPrev ? Math.hypot(x - this.bPrev[0], z - this.bPrev[1]) / Math.max(1e-4, dt) : 0; this.bPrev = [x, z];
      for (const k of B.kerekek) k.rotation.x += seb * dt / 0.5;
      B.M.lampa.emissiveIntensity = 2.2; B.M.uveg.emissiveIntensity = 0.25;
      B.M.hatso.emissiveIntensity = b.mod === 'fek' || b.mod === 'all' ? 1.6 : 0.6;
      // a kipufogó (hátul, jobbra lent): induláskor sűrű, lassú, a busz mögött terül
      if (b.mod === 'indul' && Math.random() < dt * 18) {
        const f = this.fust.find(x => x.t < 0); if (f) { f.t = 0; f.m.position.set(x - fx * 5.6 + fz * 0.7, g.position.y + 0.45, z - fz * 5.6 - fx * 0.7); f.v = V(-fx * 0.6 + (Math.random() - 0.5) * 0.4, 0.25, -fz * 0.6 + (Math.random() - 0.5) * 0.4); }
      }
    }
    for (const f of this.fust || []) {
      if (f.t < 0) continue; f.t += dt; const L = 3.2;
      if (f.t > L) { f.t = -1; f.m.visible = false; continue; }
      f.m.visible = true; f.m.position.addScaledVector(f.v, dt); f.m.scale.setScalar(0.6 + f.t * 1.1); f.m.material.opacity = 0.42 * (1 - f.t / L) * Math.min(1, f.t * 4);
    }
  }

  // ---- a forgatás helyszínének kiürítése: X.urit = [{t0, t1, x, z, r}] — a világ falusi figurái (J.npc gyalogosai,
  //      J.bsz beszélői, J.elet párjai) az időablakban a körön belül rejtve, utána (és átugráskor, bont) vissza. A megállóban így csak
  //      Kovács és az unoka áll: idegen fej nem takarja a közelit, és a kettős jelenet a kettejüké.
  _urit(t) {
    const L = this.X.urit; if (!L) return;
    const J = this.J; this.rejtett ||= new Map();
    const be = L.filter(u => t >= u.t0 && t < u.t1);
    if (!be.length) { if (this.rejtett.size) this._uritVissza(); return; }
    const figurak = [...(J.npc?.lista || []).filter(n => n.tipus !== 'auto' && n.tipus !== 'jaror'), ...(J.bsz?.lista || []),
      ...(J.elet?.parok || []).flatMap(p => p.figurak || [])];   // a falu élete (faluelet.js): a megálló melletti asztal társasága
    for (const n of figurak) {
      const o = n.obj; if (!o) continue;
      if (!be.some(u => Math.hypot(o.position.x - u.x, o.position.z - u.z) < u.r)) continue;
      if (!this.rejtett.has(o)) this.rejtett.set(o, { v: o.visible, p: n.proxy, pv: n.proxy?.visible });
      o.visible = false; if (n.proxy) n.proxy.visible = false;
    }
  }
  _uritVissza() {
    for (const [o, r] of this.rejtett || []) { o.visible = r.v; if (r.p) r.p.visible = r.pv; }
    this.rejtett?.clear();
  }

  // ---- hangok: tipus 'eroszak' | 'fegyver' (a két hangbank saját mintái), különben a lejátszóé
  hang(h) {
    const J = this.J;
    if (h.tipus === 'eroszak') { try { J.eroszak?.hangok?.play(h.id, h.pos ? V(...h.pos) : null, h.param || {}); } catch (e) { /* */ } return true; }
    if (h.tipus === 'loop' && h.ut === 'busz' && this.busz) { this.I.hangok[h.id] = J.hang.loop(h.id, { pos: this.busz.g.position, vol: h.vol ?? 1, doppler: true, ...(h.param || {}) }); return true; }
    if (h.tipus === 'fegyver') { try { J.fegyver?.hangok?.play(h.id, h.pos ? V(...h.pos) : null, h.param || {}); } catch (e) { /* */ } return true; }
    return false;
  }

  // ---- feliratok: 'hely' (helyszín és idő, bal alul, írógép), 'sms' (a telefon), 'cim2' (cím + alcím). Az eltűnés és az
  //      írógép az intró idejéhez kötött (nem valós időzítő): a próba léptetése és a valódi lejátszás ugyanazt mutatja.
  felirat(f) {
    const sel = { hely: '.tt-hely', sms: '.tt-tel', cim2: '.tt-cim2' }[f.tipus]; if (!sel) return false;
    const el = q(sel);
    if (f.tipus === 'sms') { el.querySelector('.ora').textContent = f.ora || ''; el.querySelector('.uz b').textContent = f.felado || ''; el.querySelector('.uz span').textContent = f.szoveg; this.J.hang?.play?.('sms', { vol: 0.55 }); }
    if (f.tipus === 'cim2') { el.querySelector('b').textContent = f.szoveg; el.querySelector('span').textContent = f.alcim || ''; }
    if (f.tipus === 'hely') el.textContent = '';
    el.classList.add('be');
    (this.domFel ||= []).push({ el, f });
    return true;
  }
  _domLep(t) {
    for (const d of this.domFel || []) {
      if (d.f.tipus === 'hely') { const n = Math.min(d.f.szoveg.length, Math.floor((t - d.f.t) / 0.045) + 1); if (d.el.textContent.length !== n) d.el.textContent = d.f.szoveg.slice(0, n); }
      if (t >= d.f.ig) { d.el.classList.remove('be'); d.kesz = true; }
    }
    if (this.domFel?.some(d => d.kesz)) this.domFel = this.domFel.filter(d => !d.kesz);
  }

  bont() {
    for (const f of this.kolcson.splice(0)) { try { f(); } catch (e) { /* */ } }
    this._uritVissza();
    for (const s of ['.tt-hely', '.tt-tel', '.tt-cim2']) q(s)?.classList.remove('be');
    // a belső tér: a következő játék-képkocka a játékos helyéhez igazítja (J.belter.update a fő hurokban)
  }
}

export const DISZLETEK = { v9: V9Diszlet };
