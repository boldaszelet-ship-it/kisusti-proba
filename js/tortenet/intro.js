// Kisüsti — az intró lejátszója (data/tortenet.js INTRO, „a tor”). Csak új játéknál, a sim indulása előtt fut: a fő hurok
// addig nem lépteti a simet (J.mod = 'intro'), a kép, a hang és a figurák innen mennek. Sávok: kamera (ease-in-out,
// kemény vágás, elsötétítés), figurák és klipjeik, feliratok (sor/cim/cetli), hang (play/loop/stop/ambient, mozgó forrás),
// a fehér autó útja, a látvány órája. Átugrás: Space / Esc / Enter 1 mp-ig nyomva (bármely gomb megmutatja a jelet).
import * as THREE from 'three';
import { prop } from '../vilag/betolto.js';
import { kupica, palinkasUveg, pogacsasTanyer } from '../szereplok/kiegeszitok.js';
import { INTRO } from '../../data/tortenet.js';
import { TH, easeInOut, gyoker, q, sor, sorKi, sorCsend, cetli, cetliKi, Figura } from './kozos.js';
import { DISZLETEK } from './introV9.js';   // v9 (2026-12-12): a hideg nyitás és az érkezés saját díszlete (adat: data/het_intro.js)

/** A kamera-kulcskockák takarásmentesítése: a nézett pontból a kamera felé sugár; ha útközben épület, sövény,
 *  fa vagy domb van, a kamera a takaró elé (35 cm-rel) húzódik. A pontokat a világ átrendezése után az asztalhoz
 *  igazítjuk, ezért egy fix koordináta falba vagy lombba kerülhet (2026-11-13: a 14,5 mp-es asztalkép teljesen zöld volt). */
function kameraSzabadra(scene, kulcsok) {
  const rc = new THREE.Raycaster(), o = new THREE.Vector3(), d = new THREE.Vector3();
  const takarhat = x => (x.isMesh || x.isInstancedMesh) && x.visible && !x.material?.transparent && !/^(fu|eg|felho|viz)/i.test(x.name || '');
  const jeloltek = []; scene.traverse(x => { if (takarhat(x)) jeloltek.push(x); });
  for (const k of kulcsok) {
    if (!Array.isArray(k.pos) || !Array.isArray(k.nez)) continue;   // a biciklihez kötött beállítás menet közben számol
    o.set(...k.nez); d.set(...k.pos).sub(o); const tav = d.length(); if (tav < 0.5) continue;
    rc.set(o, d.normalize()); rc.near = 0.6; rc.far = tav;
    const h = rc.intersectObjects(jeloltek, false)[0];
    if (h && h.distance < tav - 0.05) {
      const uj = o.clone().addScaledVector(d, Math.max(0.8, h.distance - 0.35));
      k.pos = [uj.x, uj.y, uj.z];
    }
  }
}

// A kerti asztal (vilag/tanya.js): a tableCloth a (-9.4, 8.2) pontban, ry = 0,2, ×2,4 → 2,02 × 0,79 × 1,08 m (glbinfo),
// a modell origója a SARKA (helyi x 0…2,02, z −1,08…0). Az INTRO adata a (-9.4, 8.2)-t tengelyhez igazított középnek vette:
// a lejátszó az asztal 6 m-es körén belüli pontokat (figurák, kamera, asztal-közeli hangok) a valódi középhez és
// forgatáshoz igazítja; a távoli pontok (út, kerítés, Kovácsné, pajta) maradnak.
const ASZTAL = { x: -9.4, z: 8.2, ry: 0.2, hossz: 2.02, szel: 1.08, magas: 0.79 };
const C_ = Math.cos(ASZTAL.ry), S_ = Math.sin(ASZTAL.ry);
const helyibol = (lx, lz) => [ASZTAL.x + lx * C_ + lz * S_, ASZTAL.z - lx * S_ + lz * C_];   // THREE rotation.y
const KOZEP = helyibol(ASZTAL.hossz / 2, -ASZTAL.szel / 2);
const ASZTAL_KOR = 6;
const ATUGRO = new Set(['Space', 'Escape', 'Enter', 'NumpadEnter']);

/** Adatpont (az asztal feltételezett, tengelyhez igazított középpontjához mérve) → a valódi asztalhoz igazított pont. */
function asztalhoz([x, z]) {
  const dx = x - ASZTAL.x, dz = z - ASZTAL.z;
  return [KOZEP[0] + dx * C_ + dz * S_, KOZEP[1] - dx * S_ + dz * C_];
}
const asztalKozeli = (x, z) => Math.hypot(x - ASZTAL.x, z - ASZTAL.z) < ASZTAL_KOR;
/** [x, y, z]: ha az asztal közelében van, átvisszük; különben marad. (A 'bicikli' és {…} alakú, menet közben
 *  számolt pontok érintetlenek.) */
const pont3 = p => { if (!Array.isArray(p) || !asztalKozeli(p[0], p[2])) return p; const [x, z] = asztalhoz([p[0], p[2]]); return [x, p[1], z]; };

/** A bicikli útja: időbélyeges pontok Catmull–Rom görbén (a pontok között az idő egyenletes). → [x, z] */
function biciklUt(P, t) {
  if (t <= P[0].t) return [P[0].x, P[0].z];
  const n = P.length - 1; if (t >= P[n].t) return [P[n].x, P[n].z];
  let i = 0; while (i < n - 1 && P[i + 1].t <= t) i++;
  const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(n, i + 2)];
  const u = (t - p1.t) / (p2.t - p1.t), u2 = u * u, u3 = u2 * u;
  const cr = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3);
  return [cr(p0.x, p1.x, p2.x, p3.x), cr(p0.z, p1.z, p2.z, p3.z)];
}
/** Ül-e még a játékos teste a biciklin (jatekos.js figJarmu). */
const J_ULO = (J, b) => J.jatekos?.figJarmu === b;
/** Kézikamera: lassú, nem ismétlődő ringás (szinuszok összege), méterben a nézett ponton. */
const kezi = (t, a) => [a * (Math.sin(t * 0.83) * 0.6 + Math.sin(t * 2.1 + 1.3) * 0.25), a * (Math.sin(t * 1.17 + 0.4) * 0.45 + Math.sin(t * 2.9) * 0.15), a * Math.sin(t * 0.61 + 2.2) * 0.5];

export class Intro {
  constructor(J) {
    this.J = J; this.fut = false; this.t = 0;
    gyoker();
    // a billentyűk az intró alatt csak ide jutnak (a UI Tab/Esc kezelője elé, rögzítő fázisban)
    addEventListener('keydown', e => this._le(e), true);
    addEventListener('keyup', e => this._fel(e), true);
    addEventListener('mousemove', () => { if (this.fut) this._mutat(); });
  }

  /** Indítás. o.kezi: a próba lépteti (introLep), nincs saját képkocka-hurok. vege(): a lejátszás után (átugrás után is).
   *  o.adat: a lejátszandó intró (alap: a v8 tor, data/tortenet.js INTRO; v9: data/het_intro.js INTRO_V9_GEP). A tor-
   *  specifikus részek (az asztalhoz igazítás, a tor díszlete, a fehér autó) csak a tornál futnak; más intró díszletét
   *  a DISZLETEK[adat.diszlet] modul építi, lépteti és bontja (introV9.js). */
  indit({ kezi = false, vege = null, adat = INTRO } = {}) {
    if (this.fut) return false;
    const J = this.J;
    if (adat !== INTRO) return this._inditMas(adat, { kezi, vege });
    this.tor = true; this.dsz = null;
    // az asztal-közeli pontok a valódi asztalhoz (lásd ASZTAL fent)
    const D = { ...INTRO,
      kamera: INTRO.kamera.map(k => ({ ...k, pos: pont3(k.pos), nez: pont3(k.nez) })),
      anim: INTRO.anim.map(a => ({ ...a, nez: a.nez && pont3(a.nez), cel: a.cel && (asztalKozeli(...a.cel) ? asztalhoz(a.cel) : a.cel) })).sort((a, b) => a.t - b.t),   // _animok időrendet vár
      hang: INTRO.hang.map(h => ({ ...h, pos: h.pos && pont3(h.pos) })) };
    this.D = D; this.vege = vege; this.kezi = kezi;
    kameraSzabadra(J.scene, D.kamera);
    this.t = 0; this.fut = true; this.tartas = null; this.atugrasT = TH.intro.atugrasMutat; this.ugras = false;
    this.elozoMod = J.mod; J.mod = 'intro';
    cetliKi(); sorKi();
    document.body.classList.add('tt-intro');
    if (J.ui?.el) J.ui.el.style.display = 'none';
    document.exitPointerLock?.();
    this.fov0 = J.camera.fov;
    this.ora = D.latvanyOra;
    // díszlet: a tor asztala (poharak, üveg; ülő változatban még egy pad és egy rövid pad a fejnél)
    const ulnek = TH.intro.ulnek;
    this.diszlet = new THREE.Group(); this.diszlet.name = 'tortenet:tor'; J.scene.add(this.diszlet);
    // a lócák a világ része (vilag/tanya.js): az 'ul' klipben a csípő ~0,24 m-rel a figura talppontja mögött és
    // 0,50 m magasan van, ezért az ülőlap teteje 0,43 m, a közepe a talppont mögött 0,22 m-rel (2026-11-14, mérve)
    // kupicák a két hosszanti szél mentén (a vendégek előtt), a fejnél egy, középen a fél literes pálinkásüveg és egy
    // tányér pogácsa — valódi méretben (a Kenney-pohár 16 cm-es, az üveg 56 cm-es volt: a tor asztala babaháznak látszott)
    const lap = ASZTAL.magas + 0.005;
    for (const [lx, lz] of [[0.35, -0.24], [1.01, -0.22], [1.67, -0.24], [0.35, -0.84], [1.01, -0.86], [1.67, -0.84], [0.14, -0.54]]) {
      const [gx, gz] = helyibol(lx, lz);
      const k = kupica(); k.position.set(gx, lap + 0.032, gz); this.diszlet.add(k);
    }
    for (const [i, [lx, lz]] of [[1.25, -0.5], [0.8, -0.6]].entries()) {
      const [bx, bz] = helyibol(lx, lz);
      const u = palinkasUveg(); u.position.set(bx, lap, bz); u.rotation.y = i * 2.1; this.diszlet.add(u);
    }
    { const [tx, tz] = helyibol(0.55, -0.55); this.diszlet.add(pogacsasTanyer(tx, lap, tz)); }
    this.diszlet.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    // figurák
    this.fig = {};
    for (const s of D.szereplok) {
      if (s.ki === 'nagyapa') continue;
      const asztalnal = s.anim === 'sit', ul = asztalnal && ulnek;
      let pos = s.pos;
      if (asztalnal && !ulnek) {   // állva: az ülőhelynél kicsit kijjebb az asztaltól (a hosszanti oldalon z, a fejnél x)
        const lx = pos[0] - ASZTAL.x, lz = pos[1] - ASZTAL.z, k = TH.intro.allvaKifele;
        pos = Math.abs(lz) > 0.5 ? [pos[0], pos[1] + Math.sign(lz) * k] : [pos[0] + Math.sign(lx) * k, pos[1]];
      }
      const [x, z] = asztalnal || asztalKozeli(...pos) ? asztalhoz(pos) : pos;
      const f = new Figura(J, s.ki, x, z, s.ry + (asztalnal ? ASZTAL.ry : 0));
      f.asztalnal = asztalnal;
      if (ul) f.ultet();
      if (asztalnal) { f.sz.fog(kupica(), 'R'); f.kupica = true; }   // a tor: mindenki kezében egy kupica (ülve is)
      if (s.rejtve) f.obj.visible = false;
      f.rejtve = !!s.rejtve;
      this.fig[s.ki] = f;
    }
    // a fehér szolgálati autó (a világ járőr-modellje), a saját útján
    this.auto = J.npc.jaror([[D.auto[0].x, D.auto[0].z], [D.auto[0].x + 1, D.auto[0].z]], { seb: 0.01, sav: 0 });
    this.auto.var = 1e9; this.auto.obj.visible = false;
    // az unoka a világ saját biciklijén érkezik (D.bicikli útja); a végén ott marad, ahol leállt
    this.bic = D.bicikli ? J.jarmuvek?.lista.find(v => v.tipus === 'bicikli') || null : null;
    this.bicHang = [];
    if (this.bic) {
      // a játékos teste (jatekos.js figura) ül a nyeregben; a POV-ban rejtve
      J.jatekos.csatol?.(J.scene); J.jatekos.ulj?.(this.bic); this.bicFig = J.jatekos.figura || null;
      this._bicikli(0, 0);
    }
    this.hangok = {}; this.hi = 0; this.ai = 0; this.fi = 0; this.aktFelirat = null; this.cimek = []; this.mindenkiNez = false;
    this.kamIdx = -1;
    this._kamera(0, true);
    q('.tt-fekete').style.opacity = 1;
    J.hang.ambient({ napszak: D.ambient.napszak, regio: D.ambient.regio });
    this._mutat();
    if (!kezi && !J.TEST) { this._last = performance.now(); requestAnimationFrame(n => this._kocka(n)); }
    return true;
  }
  /** Nem a tor: az adat pontjai úgy, ahogy vannak; figurák a leírásukból (spec), díszlet a DISZLETEK-ből. */
  _inditMas(adat, { kezi, vege }) {
    const J = this.J;
    const D = { ...adat, kamera: adat.kamera.map(k => ({ ...k, fov: k.fov === 'jatek' ? J.camera.fov : k.fov })),   // 'jatek': a játékos látószöge (folyamatos átadás) anim: [...adat.anim].sort((a, b) => a.t - b.t), hang: [...adat.hang].sort((a, b) => a.t - b.t),
      feliratok: [...adat.feliratok].sort((a, b) => a.t - b.t) };
    this.D = D; this.vege = vege; this.kezi = kezi; this.tor = false;
    kameraSzabadra(J.scene, D.kamera.filter(k => !k.szabad));   // a `szabad: true` beállítás szándékosan áll takaró mögött/benne (belső tér)
    this.t = 0; this.fut = true; this.tartas = null; this.atugrasT = TH.intro.atugrasMutat; this.ugras = false;
    this.elozoMod = J.mod; J.mod = 'intro';
    cetliKi(); sorKi();
    document.body.classList.add('tt-intro');
    if (J.ui?.el) J.ui.el.style.display = 'none';
    document.exitPointerLock?.();
    this.fov0 = J.camera.fov;
    this.ora = D.latvanyOra;
    this.diszlet = new THREE.Group(); this.diszlet.name = 'tortenet:' + D.id; J.scene.add(this.diszlet);
    this.fig = {};
    for (const s of D.szereplok) {
      const spec = s.spec === 'jatekos' ? (J.jatekos?.testSpec || s.alap || s.ki) : s.spec || s.ki;
      const f = new Figura(J, spec, s.pos[0], s.pos[1], s.ry || 0);
      f.ki = s.ki; f.asztalnal = false; f.kameraTav = s.kameraTav ?? TH.intro.kameraTav; f.nemGesztus = !!s.nemGesztus;
      if (s.alap) { f.alapKlip = s.alap; f.sz.anim(s.alap, { atmenet: 0.01 }); }
      if (s.rejtve) f.obj.visible = false;
      f.rejtve = !!s.rejtve;
      this.fig[s.ki] = f;
    }
    this.auto = null; this.bic = null; this.bicHang = []; this.bicFig = null;
    this.hangok = {}; this.hi = 0; this.ai = 0; this.fi = 0; this.aktFelirat = null; this.cimek = []; this.mindenkiNez = false;
    this.dsz = DISZLETEK[D.diszlet] ? new DISZLETEK[D.diszlet](J, this) : null;
    this.dsz?.epit?.();
    this.kamIdx = -1;
    this._kamera(0, true);
    q('.tt-fekete').style.opacity = 1;
    J.hang.ambient({ napszak: D.ambient.napszak, regio: D.ambient.regio });
    this._mutat();
    if (!kezi && !J.TEST) { this._last = performance.now(); requestAnimationFrame(n => this._kocka(n)); }
    return true;
  }
  _kocka(now) {
    if (!this.fut) return;
    const dt = Math.min(0.05, (now - this._last) / 1000); this._last = now;
    this.lep(dt);
    if (this.fut) requestAnimationFrame(n => this._kocka(n));
  }

  /** Egy lépés (valós mp). */
  lep(dt) {
    if (!this.fut) return;
    const J = this.J, D = this.D;
    this.t += dt;
    const t = this.t;
    // átugrás: a nyomva tartás kitölti a kört, 1 mp után ugrik
    if (this.tartas != null) {
      const a = Math.min(1, (performance.now() - this.tartas) / 1000 / D.kihagyasTartas);
      q('.tt-atugras .t').style.strokeDashoffset = String(75.4 * (1 - a));
      if (a >= 1) { this.ugrik(); return; }
    }
    if (this.atugrasT > 0) { this.atugrasT -= dt; if (this.atugrasT <= 0 && this.tartas == null) q('.tt-atugras').classList.remove('be'); }
    if (this.bic) this._bicikli(t, dt);
    this._kamera(t);
    this._animok(t);
    this._feliratok(t);
    this._hangok(t);
    if (this.auto) this._autoLep(t);
    // aki a kamerához 0,75 m-nél közelebb kerül (pl. a D-beállítás a kocsmáros helyéről néz az útra), az nem látszik:
    // a figura nem takarhatja a kamerát, és a közelsík nem vághat bele
    const cam = J.camera.position;
    for (const f of Object.values(this.fig)) {
      if (f.rejtve) continue;
      const p = f.obj.position, d = Math.hypot(p.x - cam.x, p.y + 1.1 - cam.y, p.z - cam.z);
      f.obj.visible = d > (f.kameraTav ?? TH.intro.kameraTav);
      if (f.obj.visible) f.update(dt);
    }
    this.dsz?.lep?.(t, dt);
    J.V.update(dt, this.ora, J.camera.position, J.camera);
    J.G?.update(dt, this.ora);
    if (t >= D.hossz) this._befejez();
  }

  // ------------------------------------------------------------ kamera
  /** Egy kulcskocka kamerája a t pillanatban: rögzített pont, vagy a biciklihez kötve.
   *  kovet: 'pov' (az unoka szeme a nyeregből) | [oldal, fel, előre] (a bicikli menetirányához kötött eltolás);
   *  nez: [x, y, z] | 'bicikli' (a kerékpáros) | 'elore' (12 m-rel a bicikli előtt). → {pos, nez} */
  _poz(k, t) {
    const b = this.bic;
    if (!b || (!k.kovet && typeof k.nez !== 'string')) return { pos: k.pos, nez: k.nez };
    // a menetirány a görbéből, simítva (a kanyarban a követő kamera nem rángat)
    const P = this.D.bicikli, [x0, z0] = biciklUt(P, t - 0.7), [x1, z1] = biciklUt(P, t + 0.7);
    const yaw = Math.hypot(x1 - x0, z1 - z0) > 0.05 ? Math.atan2(x1 - x0, z1 - z0) : b.yaw;
    const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    let pos = k.pos, nez = k.nez;
    if (k.kovet === 'pov') {
      const bob = Math.sin(b.pedal * 2) * 0.014;
      pos = [b.x - fx * 0.3, b.y + 1.62 + bob, b.z - fz * 0.3];
      nez = [pos[0] + fx * 10, pos[1] - 10 * Math.tan(k.lefele ?? 0.12), pos[2] + fz * 10];
    } else if (Array.isArray(k.kovet)) {
      const [o, f, e] = k.kovet, px = b.x + rx * o + fx * e, pz = b.z + rz * o + fz * e;
      pos = [px, Math.max(this.J.V.talaj(px, pz) + 0.4, b.y + f), pz];
    }
    if (nez === 'bicikli') nez = [b.x, b.y + 1.15, b.z];
    else if (nez === 'elore') nez = [b.x + fx * 12, b.y + 1.2, b.z + fz * 12];
    return { pos, nez };
  }

  _kamera(t, elso = false) {
    const J = this.J, K = this.D.kamera, cam = J.camera;
    let i = 0; while (i < K.length - 1 && K[i + 1].t <= t) i++;
    const a = K[i], b = K[i + 1];
    let u = 0;
    if (b && !b.vagas) u = easeInOut(Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))));
    const B = b && !b.vagas ? b : a;
    const L = (x, y) => x + (y - x) * u;
    const pa = this._poz(a, t), pb = B === a ? pa : this._poz(B, t);
    const kz = kezi(t, L(a.kezi ?? 0, B.kezi ?? a.kezi ?? 0));
    cam.position.set(L(pa.pos[0], pb.pos[0]), L(pa.pos[1], pb.pos[1]), L(pa.pos[2], pb.pos[2]));
    cam.lookAt(L(pa.nez[0], pb.nez[0]) + kz[0], L(pa.nez[1], pb.nez[1]) + kz[1], L(pa.nez[2], pb.nez[2]) + kz[2]);
    // a nyeregből a kép a bicikli dőlésével billen (a kanyarban)
    this.pov = a.kovet === 'pov' || B.kovet === 'pov';
    if (this.bic && this.pov) cam.rotateZ(-this.bic.lean * 0.5 * ((a.kovet === 'pov' ? 1 - u : 0) + (B.kovet === 'pov' ? u : 0)));
    const fa = a.fov ?? 60, fb = B.fov ?? fa, fov = L(fa, fb);
    if (Math.abs(cam.fov - fov) > 1e-3) { cam.fov = fov; cam.updateProjectionMatrix(); }
    // elsötétítés: az utolsó megadott érték öröklődik; két kulcskocka között ease-in-out
    const sot = k => { for (let j = k; j >= 0; j--) if (K[j].elsotet != null) return K[j].elsotet; return 0; };
    const sa = sot(i), sb = b && !b.vagas ? sot(i + 1) : sa;
    q('.tt-fekete').style.opacity = String(L(sa, sb));
    if (i !== this.kamIdx) {
      this.kamIdx = i;
      for (let j = i; j >= 0; j--) if (K[j].latvanyOra != null) { this.ora = K[j].latvanyOra; break; }
      if (a.vagas || elso) J.V.lodMost(cam.position);
    }
  }

  // ------------------------------------------------------------ bicikli
  /** A bicikli a D.bicikli útján: hely, irány, kormány, dőlés, pedál a görbe deriváltjából (a jármű saját
   *  fizikája nem fut: a lejátszó a mestere). A pont `gurul: true`-ja: onnan nem teker, csak gurul. */
  _bicikli(t, dt) {
    const b = this.bic, P = this.D.bicikli, n = P.length - 1, vege = t >= P[n].t;
    const h = 0.05, [x, z] = biciklUt(P, t), [x2, z2] = biciklUt(P, t + h);
    const d = Math.hypot(x2 - x, z2 - z), seb = vege ? 0 : d / h;
    if (d > 1e-3) {
      const yaw = Math.atan2(x2 - x, z2 - z);
      let dy = yaw - b.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      const korm = dt && seb > 0.3 ? THREE.MathUtils.clamp(Math.atan(dy / dt * b.L / seb), -0.55, 0.55) : 0;
      b.korm += (korm - b.korm) * Math.min(1, (dt || 1) * 8);
      b.yaw = yaw;
    }
    b.x = x; b.z = z; b.seb = seb;
    const cel = THREE.MathUtils.clamp(-seb * seb / b.L * Math.tan(b.korm) / 9.81, -0.5, 0.5);
    b.lean += (cel - b.lean) * Math.min(1, (dt || 1) * 6);
    let i = 0; while (i < n && P[i + 1].t <= t) i++;
    const teker = !vege && !P[i].gurul;
    if (teker && seb > 0.3) b.pedal += seb * dt / 0.9;
    b.parkol = vege; if (vege) { b.lean = 0; b.korm = 0; }
    b.talajra(0); b.allit(dt);
    b.lodAllit?.(this.J.camera.position, true);   // menet közben a valódi modell (nem a parkoló-proxy)
    const f = this.bicFig;
    if (f) {
      if (vege && J_ULO(this.J, b)) this.J.jatekos.felall?.();
      f.obj.visible = !vege && !this.pov;
      if (f.obj.visible && dt) f.update(dt);
    }
    for (const id of this.bicHang) this.hangok[id]?.set({ seb: Math.min(1, seb / 7.4), teker });
  }
  /** Átugráskor: a bicikli az út végére, leállítva. */
  _biciklLe() {
    const b = this.bic; if (!b) return;
    const P = this.D.bicikli, n = P.length - 1;
    this.pov = false; b.yaw = Math.atan2(P[n].x - P[n - 1].x, P[n].z - P[n - 1].z);
    this._bicikli(P[n].t + 1, 0);
    b.seb = 0; b._lerakva = true;
    if (this.bicFig) { if (J_ULO(this.J, b)) this.J.jatekos.felall?.(); this.bicFig.obj.visible = false; }
    this.bicFig = null;
  }

  // ------------------------------------------------------------ figurák
  _animok(t) {
    const A = this.D.anim;
    while (this.ai < A.length && A[this.ai].t <= t) {
      const e = A[this.ai++];
      const kik = e.ki === '*asztal' ? Object.values(this.fig).filter(f => f.asztalnal) : [this.fig[e.ki]].filter(Boolean);
      for (const f of kik) {
        if (e.anim === 'rejt') { f.obj.visible = false; f.rejtve = true; continue; }
        if (e.pos) { f.seta = null; f.obj.position.set(e.pos[0], this.J.V.talaj(e.pos[0], e.pos[1]) + (e.dy || 0), e.pos[1]); if ('ry' in e) { f.ry = e.ry; f.obj.rotation.y = e.ry; } }
        if (f.rejtve) { f.obj.visible = true; f.rejtve = false; }
        if (e.alap) { f.alapKlip = e.alap; f.gesztusIg = 0; f.sz.anim(e.alap, { atmenet: e.atmenet ?? 0.28, sebesseg: e.sebesseg }); if (e.nez) { f.nez(e.nez); f.sajatNezIg = t + 1e9; } continue; }
        if (e.cel && e.seb) { if (e.nez) { f.nez(e.nez); f.sajatNezIg = t + 6; } f.setal(e.cel[0], e.cel[1], 'ry' in e ? e.ry : f.ry, null, e.seb); continue; }
        if (e.pos && !e.anim) { if (e.nez) { f.nez(e.nez); f.sajatNezIg = t + 1e9; } continue; }
        if (e.nez) { f.nez(e.nez); f.sajatNezIg = t + 6; }
        if (e.cel) { f.setal(e.cel[0], e.cel[1], 'ry' in e ? e.ry : f.ry); continue; }
        if (e.ki === '*asztal') { f.alapKlip = f.ul ? 'ul' : 'all'; f.anim(f.alapKlip); this.mindenkiNez = true; continue; }
        if (e.anim === 'idle') { f.alapKlip = f.ul ? 'ul' : 'all'; f.anim(f.alapKlip); continue; }
        f.beszel(true, e.anim); f.gesztusT = e.t;
        f.gesztusIg = t + (e.mp ?? 4.2);
      }
    }
    for (const f of Object.values(this.fig)) if (f.gesztusIg && t > f.gesztusIg) { f.gesztusIg = 0; f.beszel(false); }
  }

  // ------------------------------------------------------------ feliratok
  _feliratok(t) {
    const F = this.D.feliratok;
    while (this.fi < F.length && F[this.fi].t <= t) {
      const f = F[this.fi++];
      this._felBe(f);
    }
    const a = this.aktFelirat;
    if (a && t >= a.ig) { this._felKi(a); this.aktFelirat = null; }
    for (const c of this.cimek || []) if (!c.ki && t >= c.ig) { c.ki = true; q('.tt-cim').classList.remove('be'); }
  }
  _felBe(f) {
    if (f.tipus === 'cim') { const el = q('.tt-cim'); el.textContent = f.szoveg; el.classList.add('be'); (this.cimek ||= []).push({ ig: f.ig }); return; }
    if (f.tipus === 'cetli') { const m = f.szoveg.match(/\s*(— [^\n]+)$/); cetli(m ? f.szoveg.slice(0, m.index) : f.szoveg, f.ig - f.t, { alairas: m ? m[1] : '' }); return; }
    if (f.tipus !== 'sor' && this.dsz?.felirat?.(f)) return;   // a díszlet saját feliratai (helyszín-sor, SMS)
    if (this.aktFelirat) this._felKi(this.aktFelirat);
    sor(f.ki, f.szoveg);
    if (f.nev != null) { const b = q('.tt-sor b'); b.textContent = f.nev; b.style.display = f.nev ? '' : 'none'; }
    q('.tt-sor').classList.toggle('belso', !!f.belso);
    this.aktFelirat = f;
    if (!this.tor) { const b = this.fig[f.ki]; if (b && !b.nemGesztus && f.gesztus !== false && !b.seta) { b.beszel(true); b.gesztusIg = f.ig - 0.2; } return; }
    // a beszélő gesztikulál, az asztal többi tagja felé fordul
    const b = this.fig[f.ki];
    if (b) {
      if (b.gesztusT !== f.t) b.beszel(true);   // ha a sor egy saját klippel indul (koccintás), az marad
      b.gesztusIg = f.ig - 0.2;
      const fej = b.obj.position.clone(); fej.y += b.ul ? 1.15 : 1.6;
      for (const o of Object.values(this.fig)) if (o !== b && o.asztalnal && !this.mindenkiNez) o.nez(fej);
      if (!(b.sajatNezIg > f.t)) b.nez([ASZTAL.x, 1.05, ASZTAL.z]);
    }
  }
  _felKi() { sorKi(); }

  // ------------------------------------------------------------ hang és autó
  _hangok(t) {
    const J = this.J, H = this.D.hang;
    while (this.hi < H.length && H[this.hi].t <= t) {
      const h = H[this.hi++];
      if (h.tipus === 'ambient') { J.hang.ambient({ napszak: h.napszak, regio: h.regio }); continue; }
      if (h.tipus === 'stop') { this.hangok[h.id]?.stop(h.mp ?? 1.2); delete this.hangok[h.id]; continue; }
      if (this.dsz?.hang?.(h)) continue;   // a díszlet saját hangjai (eroszak/fegyver mintái, a busz)
      const pos = h.ut === 'auto' ? this.auto.obj.position : h.ut === 'bicikli' && this.bic ? this.bic.obj.position : h.pos;
      if (h.tipus === 'loop') {
        this.hangok[h.id] = J.hang.loop(h.id, { pos, vol: h.vol ?? 1, doppler: true, rpm: 0.3, gaz: 0.35, ...(h.param || {}) });
        if (h.ut === 'bicikli') this.bicHang.push(h.id);
        continue;
      }
      J.hang.play(h.id, { pos, vol: h.vol ?? 1, ...(h.param || {}) });
    }
  }
  _autoLep(t) {
    const P = this.D.auto, o = this.auto.obj;
    if (t < P[0].t || t > P[P.length - 1].t) { o.visible = false; return; }
    let i = 0; while (i < P.length - 2 && P[i + 1].t <= t) i++;
    const a = P[i], b = P[i + 1], u = (t - a.t) / (b.t - a.t);   // a kocsi egyenletesen halad (8 m/s), nem lassít
    const x = a.x + (b.x - a.x) * u, z = a.z + (b.z - a.z) * u;
    o.visible = true;
    o.position.set(x, this.J.V.talaj(x, z), z);
    o.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
  }

  // ------------------------------------------------------------ átugrás és vége
  _mutat() { this.atugrasT = TH.intro.atugrasRejt; q('.tt-atugras').classList.add('be'); }
  _le(e) {
    if (!this.fut) return;
    e.preventDefault(); e.stopImmediatePropagation();
    this._mutat();
    if (ATUGRO.has(e.code) && this.tartas == null && !e.repeat) this.tartas = performance.now();
  }
  _fel(e) {
    if (!this.fut) return;
    if (ATUGRO.has(e.code)) { this.tartas = null; q('.tt-atugras .t').style.strokeDashoffset = '75.4'; }
  }
  /** Átugrás: elsötétül, a lényeg egy cetlin marad. */
  ugrik() {
    if (!this.fut || this.ugras) return;
    this.ugras = true;
    this._befejez(true);
  }
  _befejez(atugorva = false) {
    const J = this.J;
    this.fut = false;
    this.tartas = null;
    for (const h of Object.values(this.hangok)) h?.stop(0.4);
    this.hangok = {};
    sorKi(); sorCsend(); cetliKi();
    q('.tt-cim').classList.remove('be'); q('.tt-atugras').classList.remove('be');
    for (const f of Object.values(this.fig)) f.torol();
    this.fig = {};
    try { this.dsz?.bont?.(atugorva); } catch (e) { console.error('[intro] díszlet-bontás: ' + e.stack); }
    this.dsz = null;
    q('.tt-sor').classList.remove('belso');
    this.diszlet.removeFromParent(); this.diszlet = null;
    if (this.auto && J.npc.lista.includes(this.auto)) J.npc.torol(this.auto);
    this._biciklLe(); this.bic = null; this.bicHang = [];
    J.camera.fov = this.fov0; J.camera.updateProjectionMatrix();
    J.mod = this.elozoMod === 'intro' ? 'jatek' : this.elozoMod || 'jatek';
    document.body.classList.remove('tt-intro');
    if (J.ui?.el) J.ui.el.style.display = '';
    J.bemenet.keys.clear(); J.bemenet.egerKi(); J.bemenet.kockaVege();
    if (this.tor) J.hely(2, 2.5, -22, -5);   // más intró végén a hely a folytatásé (v9: a Hétfő ébredése a konyhában)
    // az egér visszakérése (az átugró gombnyomás friss felhasználói gesztus; ha nem megy, a vászonra kattintás kéri)
    if (!J.TEST) try { J.renderer.domElement.requestPointerLock?.()?.catch?.(() => {}); } catch (e) { /* gesztus nélkül nem megy */ }
    const fek = q('.tt-fekete');
    if (this.tor || atugorva || this.D.vegFekete !== false) {
      fek.style.transition = 'none'; fek.style.opacity = '1';
      void fek.offsetWidth;
      fek.style.transition = `opacity ${atugorva ? 0.9 : 1.2}s ease-in-out`; fek.style.opacity = '0';
      setTimeout(() => { fek.style.transition = ''; }, 1400);
    } else fek.style.opacity = '0';   // a folyamatos átadás: az utolsó kép már a játékos szeme
    if (atugorva && this.D.kihagyasCetli) cetli(this.D.kihagyasCetli.replace(/\s*— Nagyapa$/, ''), TH.intro.kihagyasCetliMp, { alairas: '— Nagyapa' });
    this.atugorva = atugorva;
    this.vege?.(atugorva);
  }
}
