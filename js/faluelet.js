// Kisüsti — a falu élete (data/faluelet.js): napszakhoz kötött beszélgető párok, akiknek félmondatait elkapod, ha elmész
// mellettük; ablakból szóló rádió (a Tarló/Szilvás FM dalai, konyharádió-színnel, távolság és irány szerint); nyers táblák.
//
//   J.elet = new FaluElet(J);   // betöltéskor, a Beszelok után (annak helykeresőjét és hangját használja)
//   J.elet.update(dt);          // képkockánként; a napszak-váltás másodpercenként
//
// Teljesítmény: a párok figurái egyszer épülnek (10 figura), a napszakon kívül rejtve és nem frissülnek; a Szereplo.update
// távolság szerint ritkít; a rádió csak a hatótávon belül kap hangerőt (a kontextus már fut, új csomópont nem születik).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { JELENETEK, ABLAK_RADIO, TABLAK, RUHASZARITOK } from '../data/faluelet.js';
import { szereplo } from './szereplok/szereplo.js';
import { V5_TIPUS } from './szereplok/tipusok.js';
import { Radio } from '../audio/radio.js';
import { vaszon, sorok, anyag, doboz } from './beszelok.js';
import { Madarak } from './vilag/allatok.js';
import { Fauna } from './vilag/fauna/index.js';
import { SZEL, szelErosseg, szelLokesItt, szelSzorzo } from './grafika/szel.js';
import { felulet } from './vilag/terep.js';
import { F } from './vilag/adat.js';
import { FEDEL, ernyo } from './npc.js';

// élő világ: a felület porossága (0..1) — a jármű, a futás és a széllökés ennyire kap fel port
const POROS = { [F.FOLDUT]: 1, [F.SZANTO]: 1, [F.TARLO]: 0.8, [F.UDVAR]: 0.7, [F.GAZOS]: 0.6, [F.PADKA]: 0.5, [F.SZOLO]: 0.6, [F.REGI]: 0.2 };

const EH = { hallTav: 14, latotav: 140, sorMin: 3.4, sorKarakter: 15, ritka: 1 };
export { EH as ELET_HANGOLAS };
// köszönések napszak szerint (a falusi magyar köszönés; a tegező alak a fiatal játékosnak szól)
const KOSZ = {
  reggel: ['Jó reggelt!', 'Jó reggelt, fiam!', 'Korán kelünk, mi?', 'Adj’ Isten!'],
  nap: ['Jó napot!', 'Szervusz!', 'Adj’ Isten!', 'Na, megy a munka?', 'Szép napunk van.'],
  este: ['Jó estét!', 'Jó estét, szomszéd!', 'Szép estét!', 'Hazafelé?'],
};
const ido = (h, tol, ig) => (tol <= ig ? h >= tol && h < ig : h >= tol || h < ig);

// ------------------------------------------------------------ összevont, csúcsszínes testek (állatok, piaci áru): egy anyag, kevés rajzhívás
let _vcMat = null;
const _tmp = new THREE.Object3D(), _szin = new THREE.Color(), _irany = new THREE.Vector3();
/** reszek: [geometria, szín, x, y, z, rz, sx, sy, sz, rx, ry] → egy Mesh a szülőben (a részek egy geometriába vonva). */
function osszevon(reszek, szulo, arnyek = true) {
  _vcMat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const gs = reszek.map(([geo, c, px, py, pz, rz = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0]) => {
    _tmp.position.set(px, py, pz); _tmp.rotation.set(rx, ry, rz); _tmp.scale.set(sx, sy, sz); _tmp.updateMatrix();
    const g = geo.clone().applyMatrix4(_tmp.matrix); _szin.setHex(c);
    const n = g.attributes.position.count, cs = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { cs[i * 3] = _szin.r; cs[i * 3 + 1] = _szin.g; cs[i * 3 + 2] = _szin.b; }
    g.setAttribute('color', new THREE.BufferAttribute(cs, 3)); return g;
  });
  const m = new THREE.Mesh(mergeGeometries(gs), _vcMat); m.castShadow = arnyek; m.receiveShadow = true; szulo.add(m); return m;
}
const CAP = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10), GOMB = (r, w = 12, h = 9) => new THREE.SphereGeometry(r, w, h);
const HENGER = (r1, r2, h) => new THREE.CylinderGeometry(r1, r2, h, 8), DOBOZ = (w, h, d) => new THREE.BoxGeometry(w, h, d);

export class FaluElet {
  constructor(J) {
    this.J = J; this.V = J.V; const B = J.bsz;
    this.parok = [];
    this._acc = EH.ritka;
    for (const [id, j] of Object.entries(JELENETEK)) {
      const h = B._slotHely(j.hely, id);
      const fx = Math.sin(h.ry), fz = Math.cos(h.ry), rx = Math.cos(h.ry), rz = -Math.sin(h.ry);
      const figurak = j.kik.map((k, i) => {
        const sz = szereplo({ ...V5_TIPUS[k], seed: (V5_TIPUS[k]?.seed || 1) * 7 + i * 13 + id.length, valtozo: true });
        const s = i ? 1 : -1;
        let x, z, ry;
        if (j.ul === 'pad') { x = h.x + rx * 0.36 * s; z = h.z + rz * 0.36 * s; ry = h.ry + s * 0.12; }            // egymás mellett, az út felé
        else if (j.ul === 'asztal') { x = h.x + rx * 0.62 * s; z = h.z + rz * 0.62 * s; ry = Math.atan2(-rx * s, -rz * s); }   // szemben, az asztal két oldalán
        else if (j.bolt) {   // piaci stand: az eladó mögötte, a vevő oldalt előtte, egymás felé fordulva
          if (i) { x = h.x - fx * 0.8; z = h.z - fz * 0.8; ry = h.ry; }
          else { x = h.x + rx * 1.15 + fx * 0.5; z = h.z + rz * 1.15 + fz * 0.5; ry = Math.atan2(-fx * 0.8 - (x - h.x), -fz * 0.8 - (z - h.z)); }
        }
        else { x = h.x + rx * 0.65 * s + fx * 0.2; z = h.z + rz * 0.65 * s + fz * 0.2; ry = Math.atan2(-rx * s, -rz * s) + (i ? -0.5 : 0.5); }   // egymás felé, kicsit az út felé nyitva
        sz.obj.position.set(x, this.V.talaj(x, z), z);
        sz.obj.rotation.y = ry;
        sz.obj.name = 'elet:' + id + ':' + i;
        J.scene.add(sz.obj); sz.anim(j.anim[i] || 'all');
        return sz;
      });
      if (j.ul) this._ulohely(j.ul, h);
      if (j.bolt) this._stand(h);
      this.parok.push({ id, j, h, figurak, aktiv: true, i: Math.floor(Math.random() * j.sorok.length), t: Math.random() * 3, hallott: false });
    }
    // nyers táblák
    const fa = anyag(0x6a4a30), sotet = anyag(0x3e2c1c);
    for (const tb of TABLAK) {
      const h = B._slotHely(tb.hely, 'tabla');
      const g = new THREE.Group(); g.position.set(h.x, this.V.talaj(h.x, h.z), h.z); g.rotation.y = h.ry; J.scene.add(g);
      const { t } = vaszon(384, 256, c => {
        c.fillStyle = tb.szin; c.fillRect(0, 0, 384, 256); c.fillStyle = 'rgba(80,50,20,.15)'; for (let i = 0; i < 30; i++) c.fillRect(Math.random() * 384, Math.random() * 256, 40, 1.5);
        c.fillStyle = '#6a1a10'; c.textAlign = 'center'; c.font = 'bold 40px Georgia, serif'; c.fillText(tb.cim, 192, 52);
        c.fillStyle = '#2a1a0c'; c.font = '25px Georgia, serif'; sorok(c, tb.szoveg, 192, 100, 350, 34);
      });
      doboz(0.07, 1.4, 0.07, sotet, -0.48, 0.7, -0.03, g); doboz(0.07, 1.4, 0.07, sotet, 0.48, 0.7, -0.03, g);
      doboz(1.08, 0.74, 0.04, fa, 0, 1.25, -0.02, g);
      const lap = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 0.68), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 }));
      lap.position.set(0, 1.25, 0.005); g.add(lap);
    }
    this._ruhak();
    // állatok (2026-11-29): vilag/fauna — háziállat, vad, gólya; a fegyver-modul a J.elet.fauna felületen lő rájuk
    this.fauna = new Fauna(J, this.V);
    // élő világ (2026-11-18): madarak, por és levél, időjárás
    this.madarak = new Madarak(this.V, J.scene);
    this.eso = 0; this.eloBe = true; this._jm = new Map(); this._lev = 0; this._lp = null; this._lpAcc = 0;
    this._feny = new THREE.Color(1, 1, 1); this._c = new THREE.Color();
    addEventListener('idojaras:valtozott', e => this.idojaras(e.detail));
    // próba az időjárás-menet nélkül: ?eso=1 (0..1)
    const qe = new URLSearchParams(location.search).get('eso');
    if (qe != null) setTimeout(() => dispatchEvent(new CustomEvent('idojaras:valtozott', { detail: { eso: +qe, forras: 'url' } })), 300);
    // az ablakrádió helye
    const rh = B._helyNode(ABLAK_RADIO.node, ABLAK_RADIO.d, ABLAK_RADIO.el);
    this.radioPos = new THREE.Vector3(rh.x, this.V.talaj(rh.x, rh.z) + 1.4, rh.z);
    // a félmondat-buborék
    const st = document.createElement('style');
    st.textContent = `#elet-bub,#elet-kosz{position:fixed;left:0;top:0;max-width:300px;background:rgba(250,244,230,.88);color:#2a2014;padding:5px 9px;border-radius:10px;
      font:italic 13.5px/1.3 Georgia,serif;pointer-events:none;opacity:0;transition:opacity .35s;z-index:54;box-shadow:0 3px 12px rgba(0,0,0,.3)}
      #elet-bub.be,#elet-kosz.be{opacity:1} #elet-kosz{font-style:normal;font-weight:600} #elet-bub::after,#elet-kosz::after{content:'';position:absolute;left:50%;bottom:-6px;border:6px solid transparent;border-bottom:0;border-top-color:rgba(250,244,230,.88)}`;
    document.head.appendChild(st);
    this.bub = document.createElement('div'); this.bub.id = 'elet-bub'; document.body.appendChild(this.bub);
    this.kbub = document.createElement('div'); this.kbub.id = 'elet-kosz'; document.body.appendChild(this.kbub);
    // a játékos körüli közeli élet (2026-11-22): hangidőzítők, a közeli fák és tyúkok gyorsítótára, köszönések
    this._kh = { frissit: 0, riadt: 0, f: null };
    this.kozeliHangok = 0; this.koszonesek = 0; this._kb = null;
    this._v = new THREE.Vector3();
  }

  update(dt) {
    const J = this.J, cam = J.camera.position, S = J.S;
    if (!S) return;
    const ora = ((S.ido?.perc ?? 600) % 1440) / 60;
    this._acc += dt;
    if (this._acc >= EH.ritka) {
      this._acc = 0;
      for (const p of this.parok) {
        const akt = ido(ora, p.j.tol, p.j.ig);
        if (akt !== p.aktiv) { p.aktiv = akt; for (const f of p.figurak) f.obj.visible = akt; }
      }
      this._radio(ora, cam);
    }
    let kozel = null, kd = 1e9;
    for (const p of this.parok) {
      if (!p.aktiv) continue;
      const d = Math.hypot(p.h.x - cam.x, p.h.z - cam.z);
      const lat = d < EH.latotav;
      const ki = lat && !p.esoRejt;
      for (const f of p.figurak) { f.obj.visible = ki; if (ki) f.update(dt); }
      if (!lat) continue;
      p.t -= dt;
      if (p.t <= 0) {   // a következő sor (akkor is pörög, ha nem hallod: félmondatot kapsz el, ha odaérsz)
        p.i = (p.i + 1) % p.j.sorok.length;
        const [ki, sor] = p.j.sorok[p.i];
        p.t = Math.max(EH.sorMin, sor.length / EH.sorKarakter);
        p.figurak.forEach((f, i) => f.anim(i === ki ? (p.j.ul ? 'ul_beszel' : 'beszel') : (p.j.ul || p.j.anim[i] === 'iszik' ? p.j.anim[i] : 'all')));
        if (d < EH.hallTav) this._mond(p, ki, sor, d);
      }
      if (d < kd) { kd = d; kozel = p; }
    }
    this._buborek(kozel, kd);
    this._ruhaLep(dt, cam);
    this.radio?.tick?.();
    this._eloLep(dt, cam, ora);
    this._kozeliHang(dt, ora);
    this._koszon(dt, ora);
  }
  /**
   * Az időjárás-menet eseménye (`idojaras:valtozott`). Elfogadott alakok: szám (eső 0..1), {eso|csapadek: 0..1,
   * szel: szorzó}, {tipus: 'derult'|'felhos'|'kod'|'eso'|'zapor'|'vihar', erosseg?}.
   */
  idojaras(d) {
    let eso = 0, szel = null;
    if (typeof d === 'number') eso = d;
    else if (d && typeof d === 'object') {
      eso = d.eso ?? d.csapadek ?? ({ eso: 0.7, zapor: 1, vihar: 1, szitalas: 0.4 }[d.tipus] ?? 0) * (d.erosseg ?? 1);
      szel = d.szel ?? ({ vihar: 2, zapor: 1.5 }[d.tipus] ?? null);
    } else if (typeof d === 'string') eso = { eso: 0.7, zapor: 1, vihar: 1, szitalas: 0.4 }[d] ?? 0;
    this.eso = Math.max(0, Math.min(1, +eso || 0));
    szelSzorzo(szel ?? 1 + this.eso * 0.6);
    if (this.J.G) this.J.G.eso = this.eso;
    if (this.J.npc) this.J.npc.eso = this.eso;
    // a beszélgető párok: fedél alatt maradnak; a padon ülők esőben bemennek, az állók esernyőt nyitnak
    const esik = this.eso > 0.3;
    for (const p of this.parok) {
      const fedett = FEDEL.some(F => Math.hypot(F.x - p.h.x, F.z - p.h.z) < F.r + 1);
      p.esoRejt = esik && !fedett && !!p.j.ul;
      p.figurak.forEach((f, i) => {
        const kell = esik && !fedett && !p.j.ul;
        if (kell && !f.ernyo) { f.ernyo = ernyo(i + p.id.length); f.obj.add(f.ernyo); }
        if (f.ernyo) f.ernyo.visible = kell;
      });
    }
  }
  /** Méréshez: az élő világ rétegei ki/be (madarak, por, levél, légkör, széllökés). A rutin és az állatok maradnak. */
  eloKapcs(be) { this.eloBe = be; this.madarak.be = be; this.J.G?.kapcsol('elo', be); }
  /** A régi felület (eszközök: probe_tengely, hangulat_mero): [{A: {tipus}, g}] — a g az állat gyökér-objektuma. */
  get allatok() { return this.fauna.lista.map(a => ({ A: { tipus: a.faj }, g: a.obj, a })); }
  eloAllapot() {
    return { madarak: this.madarak.allapot(), eso: this.eso, nyomok: this.J.G?.nyomok?.db ?? null, rutin: this.J.npc?.rutinAllapot?.() ?? null,
      tyukMenekul: this.fauna.stat.tyukMenekul, kutyaJon: this.fauna.stat.kutyaJon, fauna: this.fauna.allapot() };
  }
  _eloLep(dt, cam, ora) {
    const J = this.J, G = J.G, V = this.V, p = J.jatekosPoz?.() || cam, vezet = J.jarmuvek?.vezet;
    const eg = V.eg;
    if (eg) {
      this._feny.copy(eg.hemi.color).multiplyScalar(eg.hemi.intensity * 0.75).add(this._c.copy(eg.nap.color).multiplyScalar(eg.nap.intensity * 0.3));
    }
    this.madarak.update(dt, J.camera, p, { ora, eso: this.eso, jarmu: !!vezet, feny: this._feny });
    this.fauna.update(dt, { ora, eso: this.eso });
    if (J.npc) { J.npc.ora = ora; J.npc.eso = this.eso; J.npc.nap = J.E?.day?.() ?? 1; }
    if (!G?.nyomok || !this.eloBe || !G.ki.elo) return;
    const N = G.nyomok, szaraz = 1 - this.eso;
    // ---- járművek pora a földúton (a sebességet a helyváltozásból mérjük: a játékosé és az NPC-autóké egyformán)
    const objs = [];
    for (const n of J.npc?.lista || []) if (n.tipus === 'auto' || n.tipus === 'jaror') objs.push(n.obj);
    for (const j of J.jarmuvek?.lista || []) if (j.obj) objs.push(j.obj);
    for (const o of objs) {
      const q = o.position;
      if ((q.x - cam.x) ** 2 + (q.z - cam.z) ** 2 > 150 * 150 || !o.visible) { this._jm.delete(o); continue; }
      const e = this._jm.get(o);
      if (!e) { this._jm.set(o, { x: q.x, z: q.z, acc: 0 }); continue; }
      const vx = (q.x - e.x) / dt, vz = (q.z - e.z) / dt, v = Math.hypot(vx, vz);
      e.x = q.x; e.z = q.z;
      if (v < 2.5 || v > 70) continue;
      const por = (POROS[felulet(q.x, q.z)] ?? 0) * szaraz; if (!por) continue;
      e.acc += dt * v * 3.2 * por;   // 2026-11-28, 2. kör: sűrűbb és nagyobb (4-es faj: jármű-por), hogy a felhő a kocsi mögött látsszon
      const fx = vx / v, fz = vz / v;
      while (e.acc >= 1) {
        e.acc--;
        const s = Math.random() < 0.5 ? -1 : 1, x = q.x - fx * 1.9 - fz * 0.75 * s, z = q.z - fz * 1.9 + fx * 0.75 * s;
        N.kibocsat(4, x, V.talaj(x, z) + 0.25, z, -fx * v * 0.35 + (Math.random() - 0.5) * 2.2, -fz * v * 0.35 + (Math.random() - 0.5) * 2.2, 0.6 + Math.min(0.7, v * 0.035));
      }
    }
    // ---- a gyalogos játékos futás közben port rúg a földes talajon
    if (!vezet && J.jatekos?.pos) {
      const q = J.jatekos.pos, lp = this._lp ||= { x: q.x, z: q.z };
      const v = Math.hypot(q.x - lp.x, q.z - lp.z) / dt; lp.x = q.x; lp.z = q.z;
      const por = (POROS[felulet(q.x, q.z)] ?? 0) * szaraz;
      if (v > 3.2 && v < 15 && por > 0.3) {
        this._lpAcc += dt * 3.2;
        if (this._lpAcc >= 1) { this._lpAcc = 0; N.kibocsat(2, q.x, V.talaj(q.x, q.z) + 0.05, q.z, (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8, 1); }
      }
    }
    // ---- széllökés: port kap fel a szántón és a földúton, levelet sodor a kamera körül
    this._lev += dt;
    if (this._lev > 0.06) {
      this._lev = 0;
      const ir = SZEL.irany.value;
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * 6.283, r = 3 + Math.random() * 32, x = cam.x + Math.sin(a) * r, z = cam.z + Math.cos(a) * r;
        const L = szelLokesItt(x, z) * (1 - this.eso * 0.7);
        if (L < 0.3) continue;
        const por = (POROS[felulet(x, z)] ?? 0) * szaraz;
        if (por >= 0.6 && Math.random() < L * 0.7) N.kibocsat(0, x, V.talaj(x, z) + 0.15, z, ir.x * L * 3.5, ir.y * L * 3.5, 0.9 + L * 0.6);
        else if (Math.random() < L * 0.45) N.kibocsat(1, x, V.talaj(x, z) + 1.2 + Math.random() * 5, z, ir.x * L * 1.4, ir.y * L * 1.4, Math.random() * 0.7);
      }
    }
  }
  // ------------------------------------------------------------ a játékos körüli közeli élet (2026-11-22, atmoszféra)
  /** Térbe helyezett egyszeri hang a környezeti buszon (a környezeti hangerő-állítás rá is hat). */
  _hangItt(id, x, y, z, o = {}) {
    const H = this.J.hang; if (!H?.play || !H.ctx) return null;
    H.kozeliDb = (H.kozeliDb || 0) + 1;
    return H.play(id, { ...o, pos: { x, y, z }, bus: H.ambBus });
  }
  /**
   * A közeli hangok forrásai a hang.js-nek (_kozeliPump ütemez és helyez térbe): a 26 m-en belüli tyúkok, a 32 m-en
   * belüli fák (bokor nélkül), a fej helye, gyalog-e. 3 mp-enként; a fej helye minden kockán (a rovar a fej mellett szól).
   */
  _kozeliHang(dt, ora) {
    const K = this._kh, J = this.J, V = this.V, H = J.hang;
    if (!H?.kozeliForras) return;
    const p = J.jatekosPoz?.(); if (!p) return;
    K.riadt -= dt;
    if (!this.eloBe) { H.kozeliForras({ ki: true }); K.frissit = 0; return; }
    const F = K.f ||= { tyukok: [], fak: [], fej: { x: 0, y: 0, z: 0 }, gyalog: true };
    F.fej.x = p.x; F.fej.y = V.talaj(p.x, p.z) + 1.5; F.fej.z = p.z; F.gyalog = !J.jarmuvek?.vezet;
    if ((K.frissit -= dt) <= 0) {
      K.frissit = 3;
      F.fak = (V.ctx?.fak?.lista || []).filter(f => f.tipus !== 'bokor' && (f.x - p.x) ** 2 + (f.z - p.z) ** 2 < 32 * 32);
      F.tyukok = J.scene.children.filter(o => o.visible && o.name === 'allat:tyuk' && (o.position.x - p.x) ** 2 + (o.position.z - p.z) ** 2 < 26 * 26).map(o => o.position);
      H.kozeliForras(F);
    }
    this.kozeliHangok = H.kozeliDb || 0;
  }
  /**
   * Járókelők, akik reagálnak rád: a gyalogos falusi 5 m-en belül megáll, feléd fordul és köszön (napszak szerint);
   * a beszélgető pár egyik tagja int, ha 6 m-en belül elmész mellettük (szó nélkül: a buborékban az ő félmondatuk marad). Fejenként 2 percenként egyszer.
   */
  _koszon(dt, ora) {
    const J = this.J, p = J.jatekosPoz?.(), most = performance.now() / 1000;
    if (this._kb && most > this._kb.ig) { this.kbub.classList.remove('be'); this._kb = null; }
    if (this._kb) {
      const v = this._v.copy(this._kb.o.position); v.y += 2.05; v.project(J.camera);
      if (v.z > 1 || Math.abs(v.x) > 1.1) this.kbub.classList.remove('be');
      else { this.kbub.classList.add('be'); this.kbub.style.transform = `translate(-50%, -100%) translate(${(v.x * 0.5 + 0.5) * innerWidth}px, ${(-v.y * 0.5 + 0.5) * innerHeight}px)`; }
    }
    if (!p || J.jarmuvek?.vezet || J.bsz?.nyitva || J.ui?.isOpen?.()) return;
    const fordul = (o, k) => { const cel = Math.atan2(p.x - o.position.x, p.z - o.position.z); let dr = cel - o.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); o.rotation.y += dr * Math.min(1, dt * k); };
    const szoveg = () => { const L = ora >= 4 && ora < 9.5 ? KOSZ.reggel : ora >= 18.5 || ora < 4 ? KOSZ.este : KOSZ.nap; return L[Math.floor(Math.random() * L.length)]; };
    const mond = (o, seed, sor) => {
      this._kb = { o, ig: most + 2.6 }; this._kovKosz = most + 12; this.kbub.textContent = sor; this.koszonesek++;   // köszönések között legalább 12 mp: a kocsma előtt különben sorban köszön mindenki
      const B = J.bsz; if (B && B.hangMod !== 'ki' && B._motyog) B._motyog({ d: { hang: { pitch: seed % 2 ? 0.86 : 1.08, rate: 1.05, alap: [130, 170, 210, 240][seed % 4] } } }, sor, 0.14);
    };
    for (const n of J.npc?.lista || []) {
      if (n.tipus !== 'gyalogos' || n.uldoz || n.alszik || !n.obj.visible) continue;
      const o = n.obj, d = Math.hypot(o.position.x - p.x, o.position.z - p.z);
      if (n.harag > 0 || n.rohan > 0) continue;   // jarokelo.js: aki elől épp elhajtottál, nem köszön
      if (d < 5 && !(most < (n.koszT || 0)) && !this._kb && !this._bubP && !(most < (this._kovKosz || 0))) { n.koszT = most + 120; n.var = Math.max(n.var || 0, 2.6); n.nez = 2.6; mond(o, n.idx || 0, szoveg()); }
      if (n.nez > 0) { n.nez -= dt; if (n.var > 0) fordul(o, 6); }
      else if (n.var > 0 && d < 7) fordul(o, 2.5);   // ácsorgás közben odanéz
    }
    for (const q of this.parok) {
      if (!q.aktiv || q.esoRejt) continue;
      const d = Math.hypot(q.h.x - p.x, q.h.z - p.z);
      if (d < 6 && !(most < (q.koszT || 0)) && !this._kb && !(most < (this._kovKosz || 0)) && !q.j.ul) {
        q.koszT = most + 150;
        const i = 1 - (q.mondo ?? q.j.sorok[q.i][0]), f = q.figurak[i] || q.figurak[0];
        f.anim('integet', { utana: q.j.anim[i] || 'all' }); this.koszonesek++;   // csak int: a buborékban az ő félmondatuk marad
      }
    }
  }
  _mond(p, ki, sor, d) {
    const B = this.J.bsz; if (!B || B.nyitva || this.J.jarmuvek?.vezet) return;
    // v6: előre generált beszéd (js/beszed.js); a beszélő típusa a szerep (pl. neni_otthonka), ha nincs fájl: néma
    const vol = Math.max(0.05, 1 - d / EH.hallTav);
    if (B.hangMod !== 'ki' && !B.beszed.szol('npc')) B.beszed.mond(p.j.kik[ki], sor, { csatorna: 'elet', vol: vol * 0.75 });
    p.hallott = true; p.mondo = ki; p.mondT = p.t;
  }
  _buborek(p, d) {
    const el = this.bub;
    // átvezető és történeti jelenet alatt a járókelők buboréka nem lóg bele a képbe (2026-11-23: az Ernő-átvezetőben látszott)
    const tortenet = document.body.classList.contains('tt-atvezeto') || document.body.classList.contains('tt-jelenet');
    if (!p || d > EH.hallTav || this.J.bsz?.nyitva || this.J.jarmuvek?.vezet || tortenet) { el.classList.remove('be'); this._bubP = null; return; }
    const [ki, sor] = p.j.sorok[p.i];
    if (this._bubP !== p || this._bubI !== p.i) { this._bubP = p; this._bubI = p.i; el.textContent = '„' + sor + '”'; }
    const v = this._v.copy(p.figurak[ki].obj.position); v.y += 2.05; v.project(this.J.camera);
    if (v.z > 1 || Math.abs(v.x) > 1.1) { el.classList.remove('be'); return; }
    el.classList.add('be');
    el.style.transform = `translate(-50%, -100%) translate(${(v.x * 0.5 + 0.5) * innerWidth}px, ${(-v.y * 0.5 + 0.5) * innerHeight}px)`;
  }
  /** Ablakrádió: a hangkontextus első feloldása után épül; hangerő és panoráma a kamerához képest, nappal szól. */
  _radio(ora, cam) {
    const H = this.J.hang, R = ABLAK_RADIO;
    if (!H?.ctx || H.ctx.state !== 'running') return;
    const c = H.ctx;
    if (!this.radio) {
      this.rG = c.createGain(); this.rG.gain.value = 0; this.rP = c.createStereoPanner();
      this.rG.connect(this.rP); this.rP.connect(H.sfxBus || H.out || c.destination);
      this.radio = new Radio({ ctx: c, dest: this.rG, hely: 'konyha', seed: 11 });
      this.radio.be();
    }
    const d = this.radioPos.distanceTo(cam), szol = ido(ora, R.tol, R.ig) && !this.J.jarmuvek?.vezet;
    const g = szol ? R.hangero * Math.max(0, 1 - d / R.hatotav) ** 1.6 : 0;
    this.rCel = g; this.rG.gain.setTargetAtTime(g, c.currentTime, 0.4);
    const yaw = this.J.jatekos?.yaw ?? 0, dx = this.radioPos.x - cam.x, dz = this.radioPos.z - cam.z;
    const jobb = dx * Math.cos(yaw) - dz * Math.sin(yaw);   // a kamera jobb tengelye (x kelet, z dél; yaw 0 = észak felé néz)
    this.rP.pan.setTargetAtTime(Math.max(-0.8, Math.min(0.8, jobb / (Math.hypot(dx, dz) || 1))), c.currentTime, 0.2);
  }
  /** Pad (ülőlap 0,43 m, támla) vagy asztal két lócával a jelenet helyén. */
  _ulohely(tipus, h) {
    const g = new THREE.Group(); g.position.set(h.x, this.V.talaj(h.x, h.z), h.z); g.rotation.y = h.ry; this.J.scene.add(g);
    const fa = anyag(0x7a5a3a), sotet = anyag(0x3e2c1c);
    if (tipus === 'pad') {
      doboz(1.5, 0.05, 0.42, fa, 0, 0.43, -0.12, g); doboz(1.5, 0.3, 0.04, fa, 0, 0.72, -0.34, g);
      for (const x of [-0.65, 0.65]) { doboz(0.06, 0.43, 0.38, sotet, x, 0.215, -0.12, g); doboz(0.05, 0.75, 0.05, sotet, x, 0.6, -0.34, g); }
    } else {
      doboz(0.8, 0.05, 1.3, fa, 0, 0.76, 0, g);
      for (const [x, z] of [[-0.33, -0.55], [0.33, -0.55], [-0.33, 0.55], [0.33, 0.55]]) doboz(0.05, 0.76, 0.05, sotet, x, 0.38, z, g);
      for (const s of [-1, 1]) { doboz(0.32, 0.05, 1.3, fa, s * 0.62, 0.43, 0, g); doboz(0.05, 0.43, 0.05, sotet, s * 0.62, 0.215, -0.5, g); doboz(0.05, 0.43, 0.05, sotet, s * 0.62, 0.215, 0.5, g); }
      const pohar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.1, 8), anyag(0xe8d080, { roughness: 0.2 }));
      pohar.position.set(0.15, 0.835, 0.1); g.add(pohar); const p2 = pohar.clone(); p2.position.set(-0.12, 0.835, -0.15); g.add(p2);
      const uveg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.26, 8), anyag(0x8ab890, { roughness: 0.15 }));
      uveg.position.set(0, 0.91, 0); g.add(uveg);
    }
  }
  /** Piaci stand: asztal, három láda áruval (alma, paprika, krumpli, hagyma), csíkos ponyva két oszlopon. 3 rajzhívás. */
  _stand(h) {
    const g = new THREE.Group(); g.position.set(h.x, this.V.talaj(h.x, h.z), h.z); g.rotation.y = h.ry; this.J.scene.add(g);
    const fa = 0x7a5a3a, sot = 0x4a3422, lada = 0xa88458;
    const v = [[DOBOZ(1.7, 0.05, 0.8), fa, 0, 0.8, 0], [DOBOZ(1.72, 0.22, 0.02), 0xe8e0cc, 0, 0.7, 0.41]];   // asztallap, elöl lelógó abrosz
    for (const [x, z] of [[-0.8, -0.35], [0.8, -0.35], [-0.8, 0.35], [0.8, 0.35]]) v.push([DOBOZ(0.05, 0.8, 0.05), sot, x, 0.4, z]);
    for (const x of [-0.85, 0.85]) v.push([DOBOZ(0.06, 2.25, 0.06), sot, x, 1.125, -0.42]);                // a ponyva oszlopai
    const ladak = [[-0.55, 0.05, 0.12], [0.0, -0.05, -0.08], [0.55, 0.05, 0.1]];
    for (const [x, z, r] of ladak) {
      v.push([DOBOZ(0.48, 0.03, 0.34), lada, x, 0.84, z, 0, 1, 1, 1, 0, r]);
      for (const [dx, dz, w, d] of [[0, 0.16, 0.48, 0.02], [0, -0.16, 0.48, 0.02], [0.23, 0, 0.02, 0.34], [-0.23, 0, 0.02, 0.34]])
        v.push([DOBOZ(w, 0.14, d), lada, x + dx * Math.cos(r) + dz * Math.sin(r), 0.9, z - dx * Math.sin(r) + dz * Math.cos(r), 0, 1, 1, 1, 0, r]);
    }
    osszevon(v, g);
    // áru: halmok a ládákban (determinisztikus elrendezés)
    const aru = [];
    const fajtak = [[0xb82a20, 0.045, 1, 1], [0xd8c040, 0.04, 0.8, 1.5], [0x9a7048, 0.045, 0.85, 1.15]];   // alma, sárga paprika, krumpli
    ladak.forEach(([lx, lz, r], li) => {
      const [c, rr, sy, sx] = fajtak[li];
      for (let k = 0; k < 16; k++) {
        const u = ((k % 4) - 1.5) * 0.1, w = (Math.floor(k / 4) - 1.5) * 0.068, dom = 0.035 * (1 - (u * u + w * w) * 12);
        const x = lx + u * Math.cos(r) + w * Math.sin(r), z = lz - u * Math.sin(r) + w * Math.cos(r);
        const cc = new THREE.Color(c).multiplyScalar(0.85 + ((k * 37) % 10) / 33).getHex();
        aru.push([GOMB(rr, 8, 6), cc, x, 0.9 + dom, z, (k % 3) * 0.6, sx, sy, 1]);
      }
    });
    for (let k = 0; k < 5; k++) aru.push([GOMB(0.05, 8, 6), 0xc89a5a, -0.2 + k * 0.1, 0.86, 0.3, 0, 1, 0.85, 1]);   // hagymafüzér az asztal szélén
    osszevon(aru, g);
    // csíkos ponyva: hátul magasabb, előre lejt
    const p = [];
    for (let k = 0; k < 7; k++) p.push([DOBOZ(0.27, 0.015, 1.25), k % 2 ? 0xf0ebe0 : 0xb83a2e, -0.81 + k * 0.27, 2.08, 0.1, 0, 1, 1, 1, 0.32]);
    for (let k = 0; k < 7; k++) p.push([DOBOZ(0.27, 0.16, 0.012), k % 2 ? 0xf0ebe0 : 0xb83a2e, -0.81 + k * 0.27, 1.83, 0.72]);   // elöl lelógó fodor
    osszevon(p, g);
  }
  /** A ruhák a közös szélmezőben lengenek (a régi _allatLep végéről; az állatok: vilag/fauna). */
  _ruhaLep(dt, cam) {
    // élő világ: a ruhák a közös szélmezőben lengenek — lökésnél kifeszülnek szélirányba és csapkodnak
    const ir = SZEL.irany.value;
    for (const r of this.ruhak) {
      if (Math.hypot(r.g.position.x - cam.x, r.g.position.z - cam.z) > 60) continue;
      const w = szelErosseg(r.g.position.x, r.g.position.z), ry = r.g.rotation.y, ki = ir.x * Math.sin(ry) + ir.y * Math.cos(ry);
      r.t += dt * (0.8 + w * 1.1);
      r.lapok.forEach((l, i) => { l.rotation.x = -ki * w * 0.32 + Math.sin(r.t * 1.6 + i * 0.9) * (0.06 + 0.14 * w) + Math.sin(r.t * 5.3 + i * 2.1) * 0.05 * Math.max(0, w - 0.9); });
    }
  }
  _ruhak() {
    this.ruhak = [];
    const fa = anyag(0x5a4a3a), kotel = anyag(0xd8d0c0);
    for (const R of RUHASZARITOK) {
      const g = new THREE.Group(); g.position.set(R.pos[0], this.V.talaj(R.pos[0], R.pos[1]), R.pos[1]); g.rotation.y = R.ry; this.J.scene.add(g);
      const hossz = 4;
      doboz(0.08, 1.9, 0.08, fa, -hossz / 2, 0.95, 0, g); doboz(0.08, 1.9, 0.08, fa, hossz / 2, 0.95, 0, g);
      const k = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, hossz, 4), kotel); k.rotation.z = Math.PI / 2; k.position.y = 1.82; g.add(k);
      const lapok = R.ruhak.map((c, i) => {
        const piv = new THREE.Group(); piv.position.set(-hossz / 2 + 0.55 + i * (hossz - 1.1) / Math.max(1, R.ruhak.length - 1), 1.82, 0); g.add(piv);
        const w = 0.45 + (i % 3) * 0.15, h = 0.5 + (i % 2) * 0.25;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, side: THREE.DoubleSide }));
        m.position.y = -h / 2; m.castShadow = true; piv.add(m);
        return piv;
      });
      this.ruhak.push({ g, lapok, t: Math.random() * 5 });
    }
  }
  allapot() {
    return { parok: this.parok.map(p => ({ id: p.id, aktiv: p.aktiv, sor: p.j.sorok[p.i][1], x: +p.h.x.toFixed(1), z: +p.h.z.toFixed(1), hallott: p.hallott })),
      radio: this.radio ? { szol: this.rCel ?? 0, most: this.rG.gain.value, felirat: this.radio.felirat?.cim || this.radio.felirat?.szoveg || null } : null };
  }
}
