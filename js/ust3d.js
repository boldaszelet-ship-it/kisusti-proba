// Kisüsti — az üst mint tárgy (CORE-KRITIKA 2/B). A főzés jelei a világban élnek, nem a panelen:
//   • a tűz az üst alatt a fűtéssel nő/csökken (részecske-erő, fény), a kémény füstje vastagodik;
//   • mutatós hőmérő az üst oldalán, zöld sáv 88–94 °C között (a HTML-panel egy sorra zsugorodik);
//   • a hűtő csapjából csepegő sugár folyik az edénybe: az előpárlat zavaros-kékes, a szív tiszta, az utó sárgás és lassul;
//   • SPACE = edénycsere: a kis pohár (moslék) félrecsúszik, a nagy üveg a csap alá kerül; a végén a moslékvödör;
//   • 97 °C fölött hab jön a peremen (figyelmeztetés), kifutáskor elönti az üstöt, gőz száll;
//   • a parázs magától is mozog (összeroskad / fellobban, 14–22 mp-enként): ezt a hőmérőn látod, és korrigálsz.
// Csak egyjátékos, nem tesztmódban (a próbák a régi panelt mérik); coopban nincs szinkron (ismert hiány).
import * as THREE from 'three';
import { FORE_END, HEART_END } from '../sim.js';

export const UST_HANGOLAS = {
  homeroPoz: [0, 1.0, 0.625], homeroR: 0.17,   // a műszer az üst elején (az üst saját terében, m)
  csapPoz: [1.55, 0.47, 0.56],                 // a hűtő csapjának vége
  edenyPoz: [1.55, 0, 0.6],                    // a csap alatti hely a padlón
  felre: [[1.12, 0, 0.78], [1.98, 0, 0.8]],    // a lecserélt edények helye (moslék balra, a kész üveg jobbra)
  csereMp: 0.35,
  zavarKoz: [14, 22],                          // mp: a parázs magától változik ennyi időnként
  zavarMeret: 0.13,                            // a fűtés ennyit ugrik (0..1)
  habKuszob: 96.5,                             // °C: e fölött hab a peremen
  nezPont: [0.7, 0.72, 0.25],                  // a kamera ide néz főzéskor (üst + hűtő + edény egy képen)
  allPont: [0.7, 2.15],                        // a játékos ide lép főzéskor (x, z az üsthöz képest)
};
const H = UST_HANGOLAS;
const _v = new THREE.Vector3();

function uvegAnyag() { return new THREE.MeshPhysicalMaterial({ color: 0xdfeff2, roughness: 0.08, metalness: 0, transmission: 0, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }); }
/** Edény: {g, folyadek, max (l), mag (m)}. tipus: 'pohar' | 'uveg' | 'vodor'. */
function edeny(tipus) {
  const g = new THREE.Group();
  let r, h, max, test;
  if (tipus === 'pohar') { r = 0.055; h = 0.11; max = 0.25; test = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.85, h, 18, 1, true), uvegAnyag()); }
  else if (tipus === 'uveg') { r = 0.1; h = 0.27; max = 2.2; test = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 22, 1, true), uvegAnyag()); }
  else { r = 0.13; h = 0.22; max = 3; test = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.8, h, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0x8a8f94, roughness: 0.45, metalness: 0.7, side: THREE.DoubleSide })); }
  test.position.y = h / 2; g.add(test);
  const fenek = new THREE.Mesh(new THREE.CircleGeometry(r * 0.9, 18), test.material); fenek.rotation.x = -Math.PI / 2; fenek.position.y = 0.004; g.add(fenek);
  if (tipus === 'uveg') {   // befőttesüveg-perem és nyak
    const perem = new THREE.Mesh(new THREE.TorusGeometry(r * 0.98, 0.008, 6, 22), uvegAnyag()); perem.rotation.x = Math.PI / 2; perem.position.y = h; g.add(perem);
  }
  const fm = new THREE.MeshStandardMaterial({ color: 0x9fb6c8, roughness: 0.15, transparent: true, opacity: 0.75 });
  const folyadek = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r * 0.92 * (tipus === 'uveg' ? 1 : 0.88), 1, 18), fm);
  folyadek.scale.y = 0.001; folyadek.position.y = 0.0005; folyadek.visible = false; g.add(folyadek);
  g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.renderOrder = 2; } });
  return { g, folyadek, max, mag: h * 0.92, tipus };
}
/** A folyadék színe a párlat szakasza szerint (p: 0..1). */
function szin(p, c = new THREE.Color()) {
  if (p < FORE_END) return c.set(0xa9c3d6);          // zavaros, kékes
  if (p < HEART_END) return c.set(0xeef7fb);         // tiszta
  return c.set(0xd8b350).lerp(new THREE.Color(0xb88a2a), Math.min(1, (p - HEART_END) / 0.3));   // sárgás, egyre barnább
}

export class Ust3D {
  constructor(J) {
    this.J = J;
    this.root = J.V.tanya?.still;
    this.aktivVolt = false;
    if (!this.root) return;
    const R = this.root;
    // ---- mutatós hőmérő
    const cv = document.createElement('canvas'); cv.width = cv.height = 256;
    this.cv = cv; this.ctx = cv.getContext('2d'); this.tex = new THREE.CanvasTexture(cv); this.tex.colorSpace = THREE.SRGBColorSpace;
    const lap = new THREE.Mesh(new THREE.CircleGeometry(H.homeroR, 40), new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false }));
    const keret = new THREE.Mesh(new THREE.TorusGeometry(H.homeroR, 0.016, 10, 40), new THREE.MeshStandardMaterial({ color: 0xb8913c, roughness: 0.3, metalness: 0.9 }));
    const tok = new THREE.Mesh(new THREE.CylinderGeometry(H.homeroR, H.homeroR, 0.05, 32), new THREE.MeshStandardMaterial({ color: 0x3a3028, roughness: 0.6 }));
    tok.rotation.x = Math.PI / 2; tok.position.z = -0.026;
    this.homero = new THREE.Group(); this.homero.add(tok, lap, keret); this.homero.position.set(...H.homeroPoz); R.add(this.homero);
    this._homeroT = null; this._rajzol(20);
    // ---- csap a hűtőn
    const rez = new THREE.MeshStandardMaterial({ color: 0xc8763f, roughness: 0.35, metalness: 0.75 });
    const cso = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.2, 10), rez); cso.rotation.x = Math.PI / 2; cso.position.set(H.csapPoz[0], H.csapPoz[1] + 0.04, H.csapPoz[2] - 0.1); R.add(cso);
    const kifolyo = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.07, 10), rez); kifolyo.position.set(H.csapPoz[0], H.csapPoz[1] + 0.02, H.csapPoz[2]); R.add(kifolyo);
    // ---- sugár és cseppek
    this.sugarAnyag = new THREE.MeshBasicMaterial({ color: 0xeef7fb, transparent: true, opacity: 0.55, depthWrite: false });
    this.sugar = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 8, 1, true), this.sugarAnyag); this.sugar.visible = false; R.add(this.sugar);
    this.cseppek = [];
    const cg = new THREE.SphereGeometry(0.011, 6, 4);
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(cg, this.sugarAnyag); m.visible = false; m.userData.t = -1; R.add(m); this.cseppek.push(m); }
    this._cseppIdo = 0;
    // ---- edények: pohár (előpárlat), nagy üveg (szív), vödör (utó)
    this.ed = { elo: edeny('pohar'), sziv: edeny('uveg'), uto: edeny('vodor') };
    this.ed.elo.g.position.set(...H.edenyPoz);
    this.ed.sziv.g.position.set(H.felre[0][0] - 0.28, 0, H.felre[0][2] + 0.05);   // várakozik a csap mellett
    this.ed.uto.g.position.set(H.edenyPoz[0] + 0.5, 0, H.edenyPoz[2] - 0.15);
    for (const e of Object.values(this.ed)) { e.g.visible = false; R.add(e.g); }
    this.csere = null;   // {e, honnan, hova, t}[]
    this.edenyMost = 'elo';
    // ---- hab a peremen
    this.hab = new THREE.Mesh(new THREE.SphereGeometry(0.6, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf2eee4, roughness: 0.95, transparent: true, opacity: 0.9 }));
    this.hab.position.y = 1.33; this.hab.scale.set(1, 0.12, 1); this.hab.visible = false; R.add(this.hab);
    this.habT = 0;
    this.zavarT = this._zavarKov();
    this.uzenetT = 0;
  }
  aktiv() { return !!this.root && !this.J.TEST && !this.J.coop; }
  _zavarKov() { return H.zavarKoz[0] + Math.random() * (H.zavarKoz[1] - H.zavarKoz[0]); }

  /** A kamera célpontja és a játékos helye főzéskor (világ). */
  nezPont(out = new THREE.Vector3()) { return this.root.localToWorld(out.set(...H.nezPont)); }
  allPont(out = new THREE.Vector3()) { return this.root.localToWorld(out.set(H.allPont[0], 0, H.allPont[1])); }

  /** SPACE után (a sim már vágott): az edény cseréje animálva. */
  vagas(uj) {
    if (!this.aktiv() || uj === this.edenyMost) return;
    const regi = this.ed[this.edenyMost], ide = this.ed[uj];
    const felre = this.edenyMost === 'elo' ? H.felre[0] : H.felre[1];
    this.csere = [
      { e: regi, honnan: regi.g.position.clone(), hova: new THREE.Vector3(...felre), t: 0 },
      { e: ide, honnan: ide.g.position.clone(), hova: new THREE.Vector3(...H.edenyPoz), t: 0 },
    ];
    ide.g.visible = true;
    this.edenyMost = uj;
  }
  /** Kifutás: hab ömlik, gőz (a rázás az interakcio.js-é). */
  kifutott() { this.habT = 3.2; this.J.gozT = 1; }

  /** Minden képkockán (jatek.js). */
  update(dt) {
    if (!this.root) return;
    const J = this.J, S = J.S, c = J.E?.core?.still;
    const kezi = !!(S?.keziUst && S.keziUst.propId === 'tanya' && (S.keziUst.ustIdx ?? 0) === 0);   // a második (lerakott) üst nem ez
    const latszik = this.aktiv() && kezi && c;
    if (!latszik) {
      if (this.aktivVolt) this._lezar();
      this.homero.visible = this.aktiv();
      if (this.aktiv()) this._rajzol(c?.temp ?? 20);
      this.sugar.visible = false; this.hab.visible = this.habT > 0; this.habT = Math.max(0, this.habT - dt);
      for (const d of this.cseppek) d.visible = false;
      return;
    }
    if (!this.aktivVolt) this._indul(c);
    this.aktivVolt = true;
    const fut = c.running;
    // tűz és füst a fűtés szerint
    const G = J.G, em = G?.ustEmitterek;
    if (em) { if (em[0]) { em[0].ero = 0.35 + c.heat * 1.1; } if (em[1]) { em[1].ero = 0.15 + c.heat * 1.5; em[1].meret = 0.6 + c.heat * 0.7; } }
    // hőmérő
    this._rajzol(c.temp);
    // a parázs magától is mozog: összeroskad vagy fellobban (látszik a tűzön, hallatszik, a műszer mutatja)
    if (fut) {
      this.zavarT -= dt;
      if (this.zavarT <= 0) {
        this.zavarT = this._zavarKov();
        const fel = c.temp < 91 ? Math.random() < 0.65 : Math.random() < 0.35;
        J.E.setHeat(c.heat + (fel ? 1 : -1) * H.zavarMeret);
        J.hang.play('g_ropog', { pos: this.root, vol: fel ? 1 : 0.6, pitch: fel ? 1.15 : 0.6 });
        if (em?.[1]) { em[1].ero += fel ? 1.2 : -0.1; }
        J.uzen(fel ? 'Fellobbant egy akácfa-hasáb: szalad a hő.' : 'Összeroskadt a parázs: hűl az üst.');
      }
    }
    // sugár / cseppek: a sebesség a hőfokból (ugyanaz a képlet, mint a simben), a szín a szakaszból
    const seb = c.temp < 80 || !fut ? 0 : Math.min(1.5, (c.temp - 80) / 11);
    szin(c.p, this.sugarAnyag.color);
    this.sugarAnyag.opacity = c.p < FORE_END ? 0.75 : c.p < HEART_END ? 0.5 : 0.7;
    const e = this.ed[this.edenyMost];
    // folyadékszintek
    const elo = this.ed.elo, sziv = this.ed.sziv, uto = this.ed.uto;
    this._szint(elo, Math.min(elo.max, c.vessel === 'elo' ? c.waste : this._eloL ?? c.waste), 0xa9c3d6);
    if (c.vessel !== 'elo' && this._eloL == null) this._eloL = c.waste;
    this._szint(sziv, c.prodL, 0xeef7fb);
    this._szint(uto, c.vessel === 'uto' ? c.waste - (this._eloL ?? 0) : 0, 0xc9a040);
    const felszin = e.folyadek.visible ? e.folyadek.scale.y : 0;
    const csap = _v.set(...H.csapPoz);
    const alja = e.g.position.y + Math.max(0.005, felszin);
    if (seb > 0.25) {
      const r = 0.004 + seb * 0.006, hossz = csap.y - alja;
      this.sugar.visible = !this.csere;
      this.sugar.scale.set(r, hossz, r);
      this.sugar.position.set(csap.x + Math.sin(performance.now() * 0.02) * 0.002, alja + hossz / 2, csap.z);
      for (const d of this.cseppek) d.visible = false;
    } else {
      this.sugar.visible = false;
      // ritka cseppek
      this._cseppIdo -= dt;
      if (seb > 0.02 && this._cseppIdo <= 0) {
        this._cseppIdo = 0.25 / seb;
        const d = this.cseppek.find(x => x.userData.t < 0); if (d) { d.userData.t = 0; d.position.copy(csap); d.visible = true; }
      }
      for (const d of this.cseppek) {
        if (d.userData.t < 0) continue;
        d.userData.t += dt; d.position.y = csap.y - 4.9 * d.userData.t ** 2;
        if (d.position.y <= alja) { d.userData.t = -1; d.visible = false; }
      }
    }
    // edénycsere animáció
    if (this.csere) {
      let kesz = true;
      for (const m of this.csere) {
        m.t = Math.min(1, m.t + dt / H.csereMp); const a = 1 - (1 - m.t) ** 3;
        m.e.g.position.lerpVectors(m.honnan, m.hova, a); m.e.g.position.y = Math.sin(m.t * Math.PI) * 0.06;
        if (m.t < 1) kesz = false;
      }
      if (kesz) this.csere = null;
    }
    // hab: 96,5 °C fölött nő (figyelmeztetés), kifutáskor elönt
    const habCel = this.habT > 0 ? 1 : Math.max(0, Math.min(1, (c.temp - H.habKuszob) / 2.5)) * 0.55;
    this.habT = Math.max(0, this.habT - dt);
    this._hab = (this._hab || 0) + (habCel - (this._hab || 0)) * Math.min(1, dt * 4);
    this.hab.visible = this._hab > 0.02;
    this.hab.scale.set(1.02 + this._hab * 0.06, 0.1 + this._hab * 0.55, 1.02 + this._hab * 0.06);
  }
  _szint(e, l, szinHex) {
    const a = Math.max(0, Math.min(1, l / e.max));
    e.folyadek.visible = a > 0.004 && e.g.visible;
    e.folyadek.scale.y = Math.max(0.001, a * e.mag);
    e.folyadek.position.y = e.folyadek.scale.y / 2 + 0.004;
    if (szinHex != null) e.folyadek.material.color.setHex(szinHex);
  }
  _indul(c) {
    this.edenyMost = c.vessel;
    this._eloL = c.vessel === 'elo' ? null : c.waste;
    this.ed.elo.g.position.set(...(c.vessel === 'elo' ? H.edenyPoz : H.felre[0]));
    this.ed.sziv.g.position.set(...(c.vessel === 'sziv' ? H.edenyPoz : c.vessel === 'uto' ? H.felre[1] : [H.felre[0][0] - 0.28, 0, H.felre[0][2] + 0.05]));
    this.ed.uto.g.position.set(...(c.vessel === 'uto' ? H.edenyPoz : [H.edenyPoz[0] + 0.5, 0, H.edenyPoz[2] - 0.15]));
    this.ed.elo.g.visible = true; this.ed.sziv.g.visible = true; this.ed.uto.g.visible = c.vessel === 'uto';
    this.zavarT = this._zavarKov();
  }
  _lezar() {
    this.aktivVolt = false;
    for (const e of Object.values(this.ed)) e.g.visible = false;
    this.sugar.visible = false; this.csere = null;
    const em = this.J.G?.ustEmitterek; if (em) { if (em[0]) em[0].ero = 0.85; if (em[1]) { em[1].ero = 1; em[1].meret = 0.75; } }
  }
  /** A hőmérő számlapja (csak ha a mutató érezhetően mozdult). */
  _rajzol(T) {
    if (this._homeroT != null && Math.abs(T - this._homeroT) < 0.15) return;
    this._homeroT = T;
    const x = this.ctx, W = 256, cx = 128, cy = 136, R = 108;
    const szog = t => Math.PI * 0.75 + (Math.max(20, Math.min(110, t)) - 20) / 90 * Math.PI * 1.5;
    x.clearRect(0, 0, W, W);
    x.fillStyle = '#f1e7cf'; x.beginPath(); x.arc(128, 128, 127, 0, Math.PI * 2); x.fill();
    // sávok: hideg (kék), jó (zöld), forró (piros)
    const iv = (a, b, col, w = 20) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.arc(cx, cy, R - 14, szog(a), szog(b)); x.stroke(); };
    iv(20, 80, '#9db3c9', 10); iv(80, 88, '#d8c27a', 14); iv(88, 94, '#3f9a3a', 24); iv(94, 99, '#d88a3a', 14); iv(99, 110, '#c0392b', 20);
    // skála
    x.strokeStyle = '#2b1d12'; x.fillStyle = '#2b1d12'; x.font = 'bold 22px Georgia'; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let t = 20; t <= 110; t += 10) {
      const a = szog(t), h = t % 30 === 20 ? 18 : 10;
      x.lineWidth = 3; x.beginPath(); x.moveTo(cx + Math.cos(a) * (R - 2), cy + Math.sin(a) * (R - 2)); x.lineTo(cx + Math.cos(a) * (R - 2 - h), cy + Math.sin(a) * (R - 2 - h)); x.stroke();
      if (t === 20 || t === 50 || t === 80 || t === 110) x.fillText(String(t), cx + Math.cos(a) * (R - 42), cy + Math.sin(a) * (R - 42));
    }
    x.font = 'bold 26px Georgia'; x.fillText(`${Math.round(T)}°`, cx, cy + 46);
    // mutató
    const a = szog(T);
    x.strokeStyle = T > 96 ? '#b3261e' : '#1a1410'; x.lineWidth = 6; x.lineCap = 'round';
    x.beginPath(); x.moveTo(cx - Math.cos(a) * 14, cy - Math.sin(a) * 14); x.lineTo(cx + Math.cos(a) * (R - 18), cy + Math.sin(a) * (R - 18)); x.stroke();
    x.fillStyle = '#7a5a2a'; x.beginPath(); x.arc(cx, cy, 10, 0, Math.PI * 2); x.fill();
    this.tex.needsUpdate = true;
  }
}
