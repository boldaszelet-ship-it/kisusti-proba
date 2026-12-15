// Kisüsti — vezethető járművek (B menet, v5, 2026-11-16): bicikli, MZ-szerű motor, régi kombi, platós.
// Saját modellek (models/jarmuvek/), első személyben műszerfal és a kormányt fogó kezek (js/kezek/), harmadik
// személyben a játékos figurája a nyeregben/ülésben. Árkád, de hihető fizika a domborzaton:
//   - a sebesség világtérben él; kanyarban a karosszéria elfordul alatta, az oldalirányú csúszást a gumik
//     tapadása (felület szerint) csillapítja → kanyarban enyhe sodródás, kéziféknél (Space) farolás;
//   - a tapadás határa (μ·g) a kanyarodást is korlátozza → nagy sebességnél alulkormányoz;
//   - négy (kétkerekűn két) pontban mért talaj: bólintás, dőlés, kerekenkénti rugóút; bukkanón elemelkedik,
//     ballisztikusan repül, a landolás rázza a kamerát;
//   - súlyáthelyeződés: gyorsításkor hátra, fékezéskor előre bólint, kanyarban kifelé dől; a kétkerekű bedől.
// Visszafelé kompatibilis: jarmuvek.lista, .vezet (tipus: 'auto' | 'bicikli' | 'motor', id: 'kombi' | 'platos' |
// 'mz' | 'bicikli'), beszall(tipusVagyId, azonnal), kiszall(eros), sugo(), kameraMod ('kulso' | 'belso' |
// 'motorhazto'), kameraAllit(dt), update(dt). Új: nezet ('elso' | 'harmadik', V vált), kezek (Kezek), lampak(be).
import * as THREE from 'three';
import { peremBe } from './grafika/anyagok.js';
import { TAPADAS, F } from './vilag/adat.js';
import { JarmuFeny } from '../models/jarmuvek/fenyek.js';
import { IDOJARAS } from './grafika/idojaras.js';
import { proxyCsoport, proxyDobj, horpasztas } from '../models/jarmuvek/alap.js';
import { Kezek } from './kezek/kezek.js';
import { kombi, platos, halottas, belsoFeny } from '../models/jarmuvek/auto.js';
import { mz } from '../models/jarmuvek/mz.js';
import { bicikli } from '../models/jarmuvek/bicikli.js';
import { KATYUK } from './vilag/faluhelyek.js';

const G = 9.81;
// földes felület: sár rakódik a festékre, a futómű ráz (a por a faluelet.js-ben)
const SAROS = { [F.FOLDUT]: 1, [F.SZANTO]: 1.3, [F.TARLO]: 0.9, [F.UDVAR]: 0.6, [F.GAZOS]: 0.7, [F.PADKA]: 0.6, [F.SZOLO]: 0.8, [F.REGI]: 0.25, [F.FU]: 0.5 };
const PROXY_TAV = 10;   // m: ezen túl a parkoló jármű összevont proxyként rajzolódik (lodAllit)
/** Járműadatok. Sebesség m/s, gyorsulás m/s². tapadas: oldalirányú csúszás csillapítása (1/s) aszfalton. */
export const SPEC = {
  kombi: { nev: 'kombi', tipus: 'auto', modell: kombi, maxSeb: 33, gyors: 4.4, fek: 9.5, hatra: 4.5, motorfek: 1.3, gurul: 0.25, maxKorm: 0.6, kormSeb: 2.6, tapadas: 7.5, mu: 0.95, kezifek: 0.16, beszallTav: 3.2, fokozat: [8, 14, 21, 33], rugo: 150, dolesK: 0.022, bolintK: 0.012 },
  platos: { nev: 'platós', tipus: 'auto', modell: platos, maxSeb: 26, gyors: 3.4, fek: 8, hatra: 4, motorfek: 1.5, gurul: 0.3, maxKorm: 0.58, kormSeb: 2.2, tapadas: 6.5, mu: 0.85, kezifek: 0.2, beszallTav: 3.4, fokozat: [7, 12, 18, 26], rugo: 110, dolesK: 0.032, bolintK: 0.016 },
  mz: { nev: 'motor', tipus: 'motor', ketkerek: true, modell: mz, maxSeb: 27, gyors: 4.8, fek: 8.5, hatra: 1.2, motorfek: 1.6, gurul: 0.2, maxKorm: 0.5, kormSeb: 3.0, tapadas: 14, mu: 0.9, kezifek: 1, beszallTav: 2.3, fokozat: [8, 13, 19, 27], rugo: 170, dolesK: 0, bolintK: 0.01 },
  bicikli: { nev: 'bicikli', tipus: 'bicikli', ketkerek: true, modell: bicikli, maxSeb: 7.4, sprint: 9.6, gyors: 2.4, fek: 6.5, hatra: 1.2, motorfek: 0.35, gurul: 0.12, maxKorm: 0.55, kormSeb: 2.6, tapadas: 14, mu: 0.8, kezifek: 1, beszallTav: 2.2, fokozat: null, rugo: 190, dolesK: 0, bolintK: 0.006 },
  // 2026-12-11 (temető): a temetkezési vállalkozó fekete kombija — a kombi menetadatai, picit nehezebb, puhább rugózás
  halottas: { nev: 'halottaskocsi', tipus: 'auto', modell: halottas, maxSeb: 33, gyors: 4.0, fek: 9.0, hatra: 4.5, motorfek: 1.3, gurul: 0.25, maxKorm: 0.6, kormSeb: 2.5, tapadas: 7.2, mu: 0.95, kezifek: 0.16, beszallTav: 3.2, fokozat: [8, 14, 21, 33], rugo: 135, dolesK: 0.026, bolintK: 0.014, latoTav: 190 },
};
const SUGO = { kombi: 'E – beszállás a kombiba', platos: 'E – beszállás a platósba', mz: 'E – felülés a motorra', bicikli: 'E – felülés a biciklire', halottas: 'E – beszállás a halottaskocsiba' };

// ---------------------------------------------------------------- jármű
export class Jarmu {
  constructor(V, scene, id, x, z, yaw) {
    if (id === 'auto') id = 'kombi';
    this.V = V; this.id = id; this.S = SPEC[id]; this.tipus = this.S.tipus;
    this.m = this.S.modell();
    const M = this.m.meret;
    this.L = M.L; this.W = M.W; this.hossz = M.hossz; this.szel = M.szel;
    this.x = x; this.z = z; this.yaw = yaw; this.vx = 0; this.vz = 0; this.w = 0; this.korm = 0;
    this.seb = 0; this.oldal = 0; this.gyorsulas = 0; this.oldalG = 0;
    this.y = V.talaj(x, z); this.vy = 0; this.levegoben = false; this.pitch = 0; this.roll = 0;
    this.dPitch = 0; this.dRoll = 0; this.dPitchV = 0; this.dRollV = 0; this.lean = 0; this.rugY = 0; this.rugV = 0;
    this.pedal = 0; this.razas = 0; this.parkol = true; this.fordulat = 0; this.fokozat = 0; this.gaz = 0;
    this.obj = new THREE.Group(); this.obj.name = 'jarmu:' + id; scene.add(this.obj);
    this.talajG = new THREE.Group(); this.obj.add(this.talajG);
    this.test = this.m.test; this.talajG.add(this.test);
    for (const k of this.m.kerekek) if (!k.nemKulso) this.talajG.add(k.tarto);
    this.obj.traverse(o => { if (o.isMesh) { o.castShadow ??= true; } });
    this.illatSz = { a: 0, v: 0, b: 0, bv: 0 };
    // fények (fényudvar, fényfolt), fék, váltás, sár, horpadás
    const ket = !!this.S.ketkerek;
    this.feny = new JarmuFeny(this.m, this.test, this.talajG, { halo: ket ? 0.55 : 0.95, folt: id === 'bicikli' ? 6 : ket ? 12 : 17 });
    this.lampaBe = false; this.fekEro = 0; this.valtT = 0; this.dyn = this.m.festek?.userData.dyn || null; this.serules = 0;
    this.talajra(0);
    this.allit(0);
  }
  /**
   * Parkoló-proxy (2026-11-23, 60 fps): a parkoló, nem vezetett jármű PROXY_TAV-on túl egyetlen összevont
   * csoportként rajzolódik — az azonos shaderű (kopás-paraméter, textúra, átlátszóság, oldal) részek egy hálóba,
   * a színük csúcsszínbe sütve; a fénylő (lámpa) és átlátszó anyag a saját anyagával, csak összevonva. A 6 cm-nél
   * kisebb sugarú részek (műszerek, csavarok) kimaradnak: ennyiről egy-két pixel. Mérve: a tanyán 4 jármű
   * 175 → lent, „60fps” jegyzőkönyv. Közelről és vezetéskor az eredeti, mozgó részekkel.
   */
  lodAllit(cam, vezetve) {
    const tav = Math.hypot(this.x - cam.x, this.z - cam.z);
    // látótáv (SPEC.latoTav, m): a csak egy helyszínhez tartozó jármű (a temető halottaskocsija) azon túl nem rajzol —
    // a test és a proxy rejtve, az obj.visible a játéklogikáé marad (a kezelő ciklusa azt nézi)
    if (this.S.latoTav) {
      const tavol = !vezetve && tav > this.S.latoTav;
      if (tavol !== !!this._tavol) { this._tavol = tavol; if (tavol) { this.talajG.visible = false; if (this._proxy) this._proxy.visible = false; } else this._proxyBe = null; }
      if (tavol) return;
    }
    const proxy = !vezetve && this._lerakva && tav > (this._proxyBe ? PROXY_TAV - 1.5 : PROXY_TAV);
    if (proxy) {
      const k = [this.x, this.z, this.yaw, this.pitch, this.roll, this.dPitch, this.dRoll, this.rugY, this.parkol, this.dyn ? this.dyn.kosz.value.toFixed(2) : 0, this.serules].map(v => typeof v === 'number' ? v.toFixed(3) : v).join(',');
      if (k !== this._proxyKulcs) { this._proxyEpit(); this._proxyKulcs = k; }
    }
    if (proxy === this._proxyBe) return;
    this._proxyBe = proxy;
    this.talajG.visible = !proxy;
    if (this._proxy) this._proxy.visible = proxy;
  }
  _proxyEpit() {
    if (this._proxy) { this.obj.remove(this._proxy); proxyDobj(this._proxy); }
    const lat = this.talajG.visible; this.talajG.visible = true;
    const g = proxyCsoport(this.talajG, this.obj); g.name = 'jarmu-proxy:' + this.id; g.visible = !!this._proxyBe;
    this.talajG.visible = lat;
    this.obj.add(g); this._proxy = g;
  }
  /** Horpadás a karosszérián (a jármű terében a: előre, b: jobbra mért ütközési pont; sp: m/s). A pont a lemez
   *  magasságában, az irány befelé (a középpont felé). Kétkerekűn és biciklin nincs (ott csak a rázás). */
  horpad(a, b, sp) {
    if (!this.dyn || this.S.ketkerek) return;
    const hl = this.hossz / 2, hw = this.szel / 2;
    const p = new THREE.Vector3(-b * 0.98, this.m.meret.mag * 0.42, THREE.MathUtils.clamp(a, -hl, hl) * 0.98);   // +x a bal oldal
    const ir = new THREE.Vector3(-p.x * (Math.abs(b) >= hw * 0.9 ? 1 : 0.15), 0, -p.z * (Math.abs(a) >= hl * 0.9 ? 1 : 0.15)).normalize();
    horpasztas(this.dyn, p, ir, Math.min(0.7, (sp - 3) / 14));
    this.serules = Math.min(9, this.serules + 1);
  }
  /** Talajmagasság a jármű helyi (előre a, oldalra b) pontjában. */
  _h(a, b) { const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw); return this.V.talaj(this.x + fx * a + rx * b, this.z + fz * a + rz * b); }
  /** Talaj: célmagasság, bólintás és dőlés a kerekeknél mérve; levegőben ballisztikus. */
  talajra(dt) {
    const S = this.S, hl = this.L / 2, hw = this.W / 2;
    let yF, yB, yL, yR;
    if (S.ketkerek) { yF = this._h(hl, 0); yB = this._h(-hl, 0); yL = yR = (yF + yB) / 2; }
    else { const a = this._h(hl, hw), b = this._h(hl, -hw), c = this._h(-hl, hw), d = this._h(-hl, -hw); this._kh = [a, b, c, d]; yF = (a + b) / 2; yB = (c + d) / 2; yL = (a + c) / 2; yR = (b + d) / 2; }
    const cel = (yF + yB) / 2, pT = Math.atan2(yF - yB, this.L), rT = S.ketkerek ? 0 : Math.atan2(yL - yR, this.W);
    if (!dt) { this.y = cel; this.vy = 0; this.pitch = pT; this.roll = rT; this._cel = cel; return; }
    const elozo = this._cel ?? cel; this._cel = cel;
    if (!this.levegoben) {
      // a talajt követi; ha a talaj gyorsabban esik, mint amit a gravitáció követni tud, elemelkedik
      const vyT = (cel - elozo) / dt;
      if (vyT < this.vy - G * dt * 1.5 && Math.hypot(this.vx, this.vz) > 6) { this.levegoben = true; this.y += this.vy * dt; this.vy -= G * dt; }
      else { this.y = cel; this.vy = THREE.MathUtils.clamp(vyT, -15, 15); }
    } else {
      this.vy -= G * dt; this.y += this.vy * dt;
      if (this.y <= cel) {
        const ut = Math.max(0, (cel - elozo) / dt - this.vy);
        this.y = cel; this.vy = 0; this.levegoben = false;
        this.rugV -= Math.min(4, ut * 0.45); this.razas = Math.min(1, this.razas + ut / 9);
        this.landolt = ut;
      }
    }
    const a = Math.min(1, dt * (this.levegoben ? 1.5 : 10));
    this.pitch += (pT - this.pitch) * a; this.roll += (rT - this.roll) * a;
  }
  allit(dt) {
    const S = this.S;
    this.obj.position.set(this.x, this.y, this.z);
    this.obj.rotation.set(0, this.yaw, 0);
    // terep: bólintás és dőlés (kétkerekűn a bedőlés is itt, a kerekekkel együtt)
    this.talajG.rotation.set(-this.pitch, 0, this.roll + (S.ketkerek ? (this.parkol ? 0.14 * (this.id === 'mz' ? -1 : 1) : this.lean) : 0), 'YXZ');
    // karosszéria: súlyáthelyeződés + rugóút
    this.test.rotation.set(-this.dPitch, 0, this.dRoll, 'YXZ'); this.test.position.y = this.rugY;
    const spin = this.seb * dt;
    for (const k of this.m.kerekek) {
      k.w.rotation.x += spin / k.r;
      if (!S.ketkerek) {
        if (k.elso) k.tarto.rotation.y = this.korm;
        // kerekenkénti rugóút: a kerék a saját talajpontjához ér (a test síkjához képest ±12 cm)
        if (this._kh && dt) {
          const i = (k.elso ? 0 : 2) + (k.x > 0 ? 0 : 1), sik = this._cel + (k.elso ? 1 : -1) * Math.tan(this.pitch) * this.L / 2 + (k.x > 0 ? 1 : -1) * Math.tan(this.roll) * this.W / 2;
          k.tarto.position.y = k.r + THREE.MathUtils.clamp(this._kh[i] - sik, -0.12, 0.1) * (this.levegoben ? 0 : 1) - (this.levegoben ? 0.06 : 0);
        }
      }
    }
    const K = this.m.kormany;
    if (this.m.kormanyTipus === 'kerek') K.forgo.rotation.z = -this.korm * 7.5; else K.forgo.rotation.y = this.korm * 0.9;
    if (this.m.hajto) this.m.hajto.rotation.x = this.pedal;
    if (this.m.tamasz) this.m.tamasz.visible = this.parkol;
    const kmh = Math.abs(this.seb) * 3.6, M = this.m.muszer;
    M.seb?.allit(kmh, dt || 1); M.ford?.allit(this.fordulat / 1000, dt || 1);
    // illatosító: inga a gyorsulásokra
    if (this.m.illat && dt) {
      const I = this.illatSz, k = 30, c = 1.6;
      I.v += (-k * I.a - c * I.v - this.oldalG * 2.2) * dt; I.a += I.v * dt;
      I.bv += (-k * I.b - c * I.bv + this.gyorsulas * 0.22) * dt; I.b += I.bv * dt;
      this.m.illat.rotation.set(THREE.MathUtils.clamp(I.b, -0.6, 0.6), 0, THREE.MathUtils.clamp(I.a, -0.7, 0.7));
    }
  }
  /** Egy lépés. inp: {gaz (−1..1), korm (−1..1), kezifek, sprint} vagy null (gazdátlan: gurul, áll). */
  update(dt, inp) {
    const S = this.S, V = this.V;
    if (!inp) { this.parkol = Math.hypot(this.vx, this.vz) < 0.05; inp = { gaz: 0, korm: 0, kezifek: true }; }
    else this.parkol = false;
    this.gaz = inp.gaz;
    const tap = TAPADAS[V.felulet(this.x, this.z)] ?? 0.62;
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    let vF = this.vx * fx + this.vz * fz, vL = this.vx * rx + this.vz * rz;
    const max = (inp.sprint && S.sprint ? S.sprint : S.maxSeb) * (0.55 + 0.45 * tap);
    const talajon = !this.levegoben;
    // ---- hosszirányú: gáz, fék, hátramenet, motorfék, gördülés, lejtő
    let a = 0;
    if (talajon) {
      if (inp.gaz > 0) a = vF < -0.3 ? S.fek : S.gyors * Math.max(0, 1 - Math.max(0, vF / max) ** 2) * (S.ketkerek ? 1 : 0.7 + 0.3 * Math.min(1, Math.abs(vF) / 5));
      else if (inp.gaz < 0) a = vF > 0.3 ? -S.fek * (0.45 + 0.55 * tap) : -S.hatra * Math.max(0, 1 - (vF / (max * 0.3)) ** 2);
      if (inp.gaz) a *= Math.min(1, Math.abs(inp.gaz));   // kontroller-ravasz: részleges gáz/fék (billentyűn ±1, változatlan)
      else a = -Math.sign(vF) * Math.min(Math.abs(vF) / Math.max(dt, 1e-3), S.motorfek + S.gurul * (2 - tap));
      if (inp.kezifek) a += -Math.sign(vF) * Math.min(Math.abs(vF) / Math.max(dt, 1e-3) - Math.abs(a) * 0, S.fek * (S.ketkerek ? 1 : 0.55));
      a -= G * Math.sin(this.pitch) * (S.ketkerek ? 0.8 : 0.6);
      if (vF > max && inp.gaz >= 0) a = Math.min(a, -(vF - max) * 1.5);
      if (this.valtT > 0 && a > 0) a *= 0.25;   // felváltás: a kuplung kinyom, a gyorsulás egy pillanatra megtörik
    }
    vF += a * dt;
    if (Math.abs(vF) < 0.03 && !inp.gaz && Math.abs(vL) < 0.05) vF = 0;
    // ---- kormányzás: sebességfüggő szög, simított, középre visszaáll
    const kc = inp.korm * S.maxKorm / (1 + Math.abs(vF) / (S.ketkerek ? 7 : 11));
    const rate = (Math.abs(kc) < Math.abs(this.korm) ? 1.8 : 1) * S.kormSeb * dt;
    this.korm += THREE.MathUtils.clamp(kc - this.korm, -rate, rate);
    // ---- legyezés: a kinematikus szögsebesség felé, a tapadás határán belül
    const v = Math.hypot(vF, vL), muG = S.mu * G * (0.45 + 0.55 * tap);
    const hb = inp.kezifek && !S.ketkerek && Math.abs(vF) > 4;
    let wCel = vF / this.L * Math.tan(this.korm) * (hb ? 1.5 : 1);
    if (v > 1) wCel = THREE.MathUtils.clamp(wCel, -muG * 1.15 / v, muG * 1.15 / v);
    if (talajon) this.w += (wCel - this.w) * Math.min(1, dt * (hb ? 3 : 9) * (0.4 + 0.6 * tap));
    else this.w *= 1 - Math.min(1, dt * 0.5);
    // ---- oldalirányú csúszás: a gumik tapadása (kéziféknél a hátsó tengely elenged)
    if (talajon) {
      const k = S.tapadas * (0.35 + 0.65 * tap) * (hb ? S.kezifek : 1), dv = vL * (1 - Math.exp(-k * dt));
      const lim = muG * dt * (hb ? 0.6 : 1.25);
      vL -= THREE.MathUtils.clamp(dv, -lim, lim);
    }
    this.gyorsulas = a; this.oldalG = (vF * this.w) / G;
    this.vx = fx * vF + rx * vL; this.vz = fz * vF + rz * vL;
    this.yaw += this.w * dt;
    this.seb = vF; this.oldal = vL;
    // ---- kétkerekű: bedőlés, pedálozás
    if (S.ketkerek) {
      const cel = THREE.MathUtils.clamp(-Math.atan(vF * this.w / G), -0.7, 0.7);
      this.lean += (cel - this.lean) * Math.min(1, dt * 7);
      if (this.id === 'bicikli' && inp.gaz > 0) this.pedal += vF * dt / 0.9;
    }
    // ---- motor: fokozat és fordulatszám (műszerhez, hanghoz)
    if (S.fokozat) {
      const s = Math.abs(vF); let f = S.fokozat.findIndex(x => s < x); if (f < 0) f = S.fokozat.length - 1;
      const lo = f ? S.fokozat[f - 1] * 0.7 : 0, hi = S.fokozat[f];
      const cel = 850 + THREE.MathUtils.clamp((s - lo) / (hi - lo), 0, 1) * 4300 + (inp.gaz > 0 ? 400 : 0) + (this.levegoben && inp.gaz > 0 ? 1200 : 0);
      if (f + 1 > this.fokozat && this.fokozat && inp.gaz > 0) { this.valtT = 0.28; this.valtott = (this.valtott || 0) + 1; }
      this.valtT = Math.max(0, this.valtT - dt);
      const celV = this.valtT > 0 ? cel * 0.72 : cel;   // váltás közben a fordulat leesik, aztán felkapaszkodik
      this.fordulat += (celV - this.fordulat) * Math.min(1, dt * (this.valtT > 0 ? 14 : 8)); this.fokozat = f + 1;
    }
    // ---- fék (féklámpa): lábfék előremenetben, vagy fékezés hátramenetből
    this.fekEro = talajon && ((inp.gaz < 0 && vF > 0.4) || (inp.gaz > 0 && vF < -0.3)) ? Math.min(1, Math.abs(inp.gaz)) : 0;
    // ---- földes felület: sár rakódik (esőben a víz lemossa), a futómű a rögökön ráz
    {
      const fel = V.felulet(this.x, this.z), sr = SAROS[fel] ?? 0, sp = Math.abs(vF);
      if (this.dyn) {
        const K = this.dyn.kosz, eso = IDOJARAS.eso ?? 0;
        K.value = THREE.MathUtils.clamp(K.value + (sr * sp * 0.0009 * (1 + (IDOJARAS.nedv ?? 0) * 2) - eso * 0.004 - 0.00002) * dt * 60, 0, 1);
      }
      if (talajon && sr > 0.2 && sp > 2) { this.rugV += (Math.random() - 0.5) * sr * Math.min(1.6, sp * 0.09) * dt * 60 * 0.06; this.razas = Math.min(1, this.razas + sr * sp * 0.0009); }
    }
    // ---- kátyúk (vilag/faluhelyek.js, 2026-11-29): a kerék beleesik — zökkenés (rugóút lefelé, a kocsi orra vagy fara
    // bólint), rázás, és a sebesség egy része elvész. Kerekenként egyszer egy kátyún (amíg benne van, nem ismétel).
    if (talajon && KATYUK.length) {
      const sp = Math.abs(vF), fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
      const hl = this.hossz * 0.36, hw = S.ketkerek ? 0 : this.szel * 0.4;
      this._katyuBen ||= [false, false, false, false];
      let k = 0;
      for (const [a, b] of [[hl, -hw], [hl, hw], [-hl, -hw], [-hl, hw]]) {
        if (S.ketkerek && k % 2) { k++; continue; }
        const px = this.x + fx * a + rx * b, pz = this.z + fz * a + rz * b;
        let ben = false;
        for (const q of KATYUK) if ((px - q.x) ** 2 + (pz - q.z) ** 2 < q.r * q.r) { ben = true; break; }
        if (ben && !this._katyuBen[k] && sp > 1.2) {
          const e = Math.min(1, sp / 14);
          this.rugV -= 1.6 + e * 2.4; this.dPitchV += (a > 0 ? 1 : -1) * (0.4 + e * 0.8); this.dRollV += (b > 0 ? -1 : 1) * (0.25 + e * 0.5);
          this.razas = Math.min(1, this.razas + 0.25 + e * 0.5);
          this.vx *= 1 - 0.06 * e; this.vz *= 1 - 0.06 * e;
          this.katyuk = (this.katyuk || 0) + 1;   // próbához: hány kerék esett kátyúba
        }
        this._katyuBen[k++] = ben;
      }
    }
    // ---- mozgás + ütközés (a karosszéria sarkai, orra, fara, oldalai)
    const ox = this.x, oz = this.z;
    this.x += this.vx * dt; this.z += this.vz * dt;
    const hl = this.hossz / 2, hw = this.szel / 2, lift = Math.max(0, this.y - V.talaj(this.x, this.z));
    const nfx = Math.sin(this.yaw), nfz = Math.cos(this.yaw), nrx = Math.cos(this.yaw), nrz = -Math.sin(this.yaw);
    let utPont = null;
    const utkozo = (x, z) => {
      let n = 0;
      for (const [a1, b1] of [[hl, -hw], [hl, hw], [-hl, -hw], [-hl, hw], [hl, 0], [-hl, 0], [0, -hw], [0, hw]]) {
        const px = x + nfx * a1 + nrx * b1, pz = z + nfz * a1 + nrz * b1;
        const c = V.utk.inside(px, pz, 0);
        if ((c && c.h > lift + 0.3) || V.vizben(px, pz)) { n++; if (!utPont || (a1 && !utPont[0])) utPont = [a1, b1]; }
      }
      return n;
    };
    // ha a régi helyen is ütközőben volt (belefordult), azt a lépést engedjük, amelyik nem ront (beragadás ellen)
    const most = utkozo(this.x, this.z), volt = most ? utkozo(ox, oz) : 0;
    let hit = most > 0 && (most > volt || volt === 0);
    const B = V.BOUNDS;
    if (this.x < B.x0 + 3 || this.x > B.x1 - 3 || this.z < B.z0 + 3 || this.z > B.z1 - 3) hit = true;
    if (hit) {
      this.x = ox; this.z = oz;
      const sp = Math.hypot(this.vx, this.vz);
      this.razas = Math.min(1, this.razas + sp / 12); this.utes = sp;
      if (sp > 3.5 && utPont) this.horpad(utPont[0], utPont[1], sp);
      this.vx *= -0.25; this.vz *= -0.25; this.w *= -0.3;
    }
    this.talajra(dt);
    // ---- karosszéria-dinamika: súlyáthelyeződés (bólintás, dőlés), rugóút
    const tp = THREE.MathUtils.clamp(-a * S.bolintK, -0.07, 0.07), tr = THREE.MathUtils.clamp(this.oldalG * G * S.dolesK, -0.09, 0.09) * (S.ketkerek ? 0 : 1);
    const kk = S.rugo, cc = 2 * Math.sqrt(kk) * 0.55;
    this.dPitchV += ((tp - this.dPitch) * kk - this.dPitchV * cc) * dt; this.dPitch += this.dPitchV * dt;
    this.dRollV += ((tr - this.dRoll) * kk - this.dRollV * cc) * dt; this.dRoll += this.dRollV * dt;
    this.rugV += ((-this.rugY) * kk - this.rugV * cc) * dt; this.rugY += this.rugV * dt; this.rugY = THREE.MathUtils.clamp(this.rugY, -0.12, 0.1);
    this.razas = Math.max(0, this.razas - dt * 3);
    this.allit(dt);
  }
}

// ---------------------------------------------------------------- jármű–jármű ütközés
// Minden jármű hossztengelye mentén két kör (orr- és farrész, sugár = fél szélesség); a legmélyebb átfedés dönt.
// Szétválasztás tömegarányosan, ütközési impulzus a normális mentén (rugalmatlan, e = 0,2); a meglökött parkoló
// jármű elgurul (a saját update-je fékezi le).
const TOMEG = { auto: 1000, motor: 150, bicikli: 20, busz: 12000 };   // busz: js/busz.js (nem tolható el)
function korok(v) {
  const r = v.szel / 2, a = Math.max(0, v.hossz / 2 - r), fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
  return [[v.x + fx * a, v.z + fz * a, r], [v.x - fx * a, v.z - fz * a, r]];
}
export function jarmuUtkozes(lista) {
  for (let i = 0; i < lista.length; i++) for (let j = i + 1; j < lista.length; j++) {
    const a = lista[i], b = lista[j];
    if (Math.hypot(a.x - b.x, a.z - b.z) > (a.hossz + b.hossz) / 2 + 0.5) continue;
    if (Math.abs((a.y ?? 0) - (b.y ?? 0)) > 1.4) continue;   // ugratás: fölötte átrepül
    let best = null;
    for (const [ax, az, ar] of korok(a)) for (const [bx, bz, br] of korok(b)) {
      const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz), pen = ar + br - d;
      if (pen > 0 && (!best || pen > best.pen)) best = { pen, nx: d > 1e-4 ? dx / d : 1, nz: d > 1e-4 ? dz / d : 0 };
    }
    if (!best) continue;
    const ma = a.parkol === false ? TOMEG[a.tipus] : TOMEG[a.tipus] * 1.5, mb = b.parkol === false ? TOMEG[b.tipus] : TOMEG[b.tipus] * 1.5;
    const { pen, nx, nz } = best, s = ma + mb;
    a.x -= nx * pen * mb / s; a.z -= nz * pen * mb / s; b.x += nx * pen * ma / s; b.z += nz * pen * ma / s;
    const vr = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
    if (vr < 0) {
      const J = -1.2 * vr / (1 / ma + 1 / mb);
      a.vx -= J / ma * nx; a.vz -= J / ma * nz; b.vx += J / mb * nx; b.vz += J / mb * nz;
      for (const v of [a, b]) { v.utes = Math.max(v.utes || 0, -vr); v.razas = Math.min(1, (v.razas || 0) - vr / 12); v._lerakva = false; }
      // horpadás mindkettőn, az érintkezés felőli oldalon (a jármű terébe forgatva: a előre, b jobbra)
      if (-vr > 3.5) for (const [v, sx, sz] of [[a, nx, nz], [b, -nx, -nz]]) {
        const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), el = sx * fx + sz * fz, ol = sx * Math.cos(v.yaw) - sz * Math.sin(v.yaw);
        const k = Math.max(Math.abs(el) / (v.hossz / 2), Math.abs(ol) / (v.szel / 2));
        v.horpad?.(el / k, ol / k, -vr);
      }
    }
  }
}

// ---------------------------------------------------------------- kezelő: beszállás, vezetés, kamera, kezek
export class JarmuKezelo {
  /** o: {kombi: [x, z, yaw], bicikli: [...], mz: [...], platos: [...]} — a megadottak jönnek létre; o.auto a kombi
   *  régi neve. Alapból (paraméter nélkül) a régi két jármű a régi helyén: kombi (az „auto” helyén) és bicikli. */
  constructor(V, jatekos, camera, bemenet, scene, o = {}) {
    this.V = V; this.j = jatekos; this.camera = camera; this.in = bemenet; this.scene = scene;
    const hely = { kombi: o.kombi ?? o.auto ?? [-8.5, 13.25, Math.PI / 2], bicikli: o.bicikli ?? [-1.4, 5.6, 0.12], mz: o.mz, platos: o.platos };
    // a halottaskocsi a temető parkolójában áll (vilag/temeto.js horgonya; userData.ry: a menetirány), ha a világban van temető
    { const H = V.anchors?.['temeto:halottaskocsi']; if (o.halottas !== false && (o.halottas || H)) hely.halottas = o.halottas || [H.position.x, H.position.z, H.userData.ry ?? 0]; }
    this.lista = [];
    for (const id of ['kombi', 'platos', 'mz', 'bicikli']) if (hely[id]) this.lista.push(new Jarmu(V, scene, id, ...hely[id]));
    this.osszes = [...this.lista];   // a még meg nem vett (listából kivett) jármű is áll a helyén: a proxy-LOD őt is kezeli
    // a halottaskocsi a temető parkolójában áll, de nem a játékosé: csak a küldetés (a Hétfő üldözése) teszi vezethetővé —
    // jarmuvek.halottasVezetheto(true) a listába teszi (beszállás, ütközés, sugó), false kiveszi
    this.halottas = hely.halottas ? new Jarmu(V, scene, 'halottas', ...hely.halottas) : null;
    if (this.halottas) this.osszes.push(this.halottas);
    this.vezet = null; this.kameraMod = null;
    this.cam = { pos: new THREE.Vector3(), yaw: 0, nezYaw: 0, nezPitch: 0, nezIdo: 0, fej: new THREE.Vector3() };
    this.fov0 = camera.fov;
    // kezek és a játékos teste (harmadik személy): a kezelő köti be, így a jatek.js változatlanul fut
    this.kezek = jatekos.kezek ??= new Kezek(camera, scene, { bor: o.bor });
    jatekos.csatol?.(scene);
    // a vezetett jármű fényszórója: egyetlen, árnyék nélküli SpotLight, kezdettől a jelenetben (0 erővel), így a
    // be-/kikapcsolás nem fordítja újra a shadereket. A többi jármű fényfoltot kap (fenyek.js).
    this.reflektor = new THREE.SpotLight(0xffe6bf, 0, 62, 0.5, 0.55, 1.25); this.reflektor.name = 'jarmu:reflektor';
    this.reflektor.position.set(0, -500, 0); scene.add(this.reflektor); scene.add(this.reflektor.target);
    this.ejjel = false; this.G = null; this._fustAcc = 0; this._v = new THREE.Vector3(); this._v2 = new THREE.Vector3();
  }
  /** A halottaskocsi vezethetősége (küldetés-kapcsoló): be → a vezethető listába kerül, ki → kikerül (ha épp nem ül benne a játékos). */
  halottasVezetheto(be = true) {
    const a = this.halottas; if (!a) return false;
    const benne = this.lista.includes(a);
    if (be && !benne) this.lista.push(a);
    if (!be && benne && this.vezet !== a) this.lista.splice(this.lista.indexOf(a), 1);
    return true;
  }
  get nezet() { return this.j.nezet ?? 'elso'; }
  set nezet(n) { this.j.nezet = n; }
  kozeli() {
    let best = null, bd = 1e9;
    for (const v of this.lista) { const d = Math.hypot(v.x - this.j.pos.x, v.z - this.j.pos.z); if (d < v.S.beszallTav && d < bd) { bd = d; best = v; } }
    return best;
  }
  sugo() {
    if (this.vezet) return Math.abs(this.vezet.seb) < 2 ? 'E – kiszállás\nV – nézet' : '';
    const k = this.kozeli(); return k ? SUGO[k.id] : '';
  }
  beszall(tipus = null, azonnal = false) {
    const v = tipus ? (this.lista.find(x => x.id === tipus) || this.lista.find(x => x.tipus === tipus) || (tipus === 'auto' ? this.lista.find(x => x.id === 'kombi') : null)) : this.kozeli();
    if (!v) return false;
    if (azonnal) this.j.pos.set(v.x, v.y, v.z);
    this.vezet = v; this.j.aktiv = false;
    this.kameraMod = this.nezet === 'harmadik' ? 'kulso' : 'belso';
    const C = this.cam; C.yaw = v.yaw; C.pos.set(v.x - Math.sin(v.yaw) * 6, v.y + 2.4, v.z - Math.cos(v.yaw) * 6); C.nezYaw = 0; C.nezPitch = 0; C.nezIdo = 0;
    v.parkol = false;
    this.kezek.kormanyra(v.m);
    this.j.ulj?.(v);
    this.kameraAllit(0);
    return true;
  }
  kiszall(eros = false) {
    const v = this.vezet; if (!v) return;
    if (!eros && Math.abs(v.seb) > 2) return;
    const rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw);
    for (const s of [1, -1, 1.6, -1.6]) {
      const p = { x: v.x + rx * s * (v.szel / 2 + 0.6), z: v.z + rz * s * (v.szel / 2 + 0.6) };
      if (!this.V.utk.inside(p.x, p.z, 0.3) && !this.V.vizben(p.x, p.z)) { this.j.pos.set(p.x, this.V.talaj(p.x, p.z), p.z); break; }
    }
    this.j.yaw = v.yaw + Math.PI; this.j.pitch = -0.1; this.j.aktiv = true; this.j.camY = null;
    this.j.vel?.set(0, 0, 0);
    this.kezek.kormanyrol();
    this.j.felall?.();
    this.vezet = null; this.camera.fov = this.fov0; this.camera.updateProjectionMatrix();
    this.j.kamera(0);
  }
  /** Lámpák (este): minden jármű első és hátsó lámpája. */
  lampak(be) { this.ejjel = be; }
  /** Fények képkockánként: éjjel a vezetett jármű fényszórója ég (a bicikli dinamója csak menet közben), a parkolóé
   *  nem; a féklámpa nappal is. A vezetett járműnél a valódi fényszóró világít, a fényfolt helyett. */
  _fenyek() {
    const R = this.reflektor; let refl = null;
    for (const v of this.osszes) {
      if (!v.obj.visible) continue;
      const vez = v === this.vezet, be = this.ejjel && vez && (v.id !== 'bicikli' || Math.abs(v.seb) > 1.2);
      const fek = vez ? v.fekEro : 0;
      if (be !== v.lampaBe || fek !== v._fek0) { v.lampaBe = be; v._fek0 = fek; v.m.lampa?.(be); v.m.fek?.(fek); }
      v.feny.allit(be, fek, be && v.tipus !== 'bicikli');
      if (be && v.tipus !== 'bicikli') refl = v;
    }
    if (!refl) { if (R.intensity) { R.intensity = 0; R.position.set(0, -500, 0); } return; }
    const P = refl.m.pont.elso, n = P.length, lp = this._v.set(0, 0, 0);
    for (const p of P) lp.x += p[0] / n, lp.y += p[1] / n, lp.z += p[2] / n;
    refl.test.updateWorldMatrix(true, false);
    R.position.copy(lp).applyMatrix4(refl.test.matrixWorld);
    R.target.position.copy(this._v2.set(lp.x, lp.y - 2.0, lp.z + 16)).applyMatrix4(refl.test.matrixWorld); R.target.updateMatrixWorld();
    R.intensity = refl.S.ketkerek ? 80 : 130; R.angle = refl.S.ketkerek ? 0.42 : 0.52;
  }
  /** Kipufogófüst a vezetett motoros járműből: alapjáraton ritkás, gázra sűrű és nagyobb, hidegindításkor pöffen. */
  _fust(dt) {
    const v = this.vezet, N = this.G?.nyomok, kp = v?.m.pont?.kipufogo;
    if (!v || !N || !kp || !this.G.ki?.elo) return;
    const g = Math.max(0, v.gaz), r = THREE.MathUtils.clamp((v.fordulat - 850) / 4600, 0, 1);
    if (v._indult !== this.vezet) { v._indult = this.vezet; this._fustAcc += 18; }
    this._fustAcc += dt * (8 + g * 30 + r * 12);
    if (this._fustAcc < 1) return;
    v.test.updateWorldMatrix(true, false);
    const p = this._v.set(...kp).applyMatrix4(v.test.matrixWorld);
    const hx = -Math.sin(v.yaw), hz = -Math.cos(v.yaw);
    while (this._fustAcc >= 1) {
      this._fustAcc--;
      N.kibocsat(3, p.x, p.y, p.z, v.vx * 0.55 + hx * (0.6 + g * 1.4) + (Math.random() - 0.5) * 0.4, v.vz * 0.55 + hz * (0.6 + g * 1.4) + (Math.random() - 0.5) * 0.4, 0.55 + g * 0.6 + r * 0.3);
    }
  }
  update(dt) {
    const I = this.in;
    if (I.most('KeyE')) { if (this.vezet) this.kiszall(); else this.beszall(); }
    if (I.most('KeyV')) {
      this.nezet = this.nezet === 'elso' ? 'harmadik' : 'elso';
      if (this.vezet) this.kameraMod = this.nezet === 'harmadik' ? 'kulso' : 'belso';
    }
    if (this.vezet && I.most('KeyC')) {
      const m = this.vezet.tipus === 'auto' ? ['kulso', 'belso', 'motorhazto'] : ['kulso', 'belso'];
      this.kameraMod = m[(m.indexOf(this.kameraMod) + 1) % m.length];
      this.nezet = this.kameraMod === 'belso' ? 'elso' : 'harmadik';
    }
    for (const v of this.lista) {
      if (v === this.vezet) {
        const inp = { gaz: (I.van('KeyW') ? 1 : 0) - (I.van('KeyS') ? 1 : 0), korm: (I.van('KeyA') ? 1 : 0) - (I.van('KeyD') ? 1 : 0), kezifek: I.van('Space'), sprint: I.van('ShiftLeft', 'ShiftRight') };
        // kontroller: RT gáz, LT fék/hátra, bal kar kormány (analóg; a billentyű elsőbbséget élvez)
        if (!inp.gaz && I.pad.gaz) inp.gaz = I.pad.gaz;
        if (!inp.korm && I.pad.korm) inp.korm = I.pad.korm;
        v.update(dt, inp);
        this.j.pos.set(v.x, v.y, v.z);
      } else if (Math.hypot(v.vx, v.vz) > 0.01 || !v._lerakva) { v.update(dt, null); v._lerakva = Math.hypot(v.vx, v.vz) < 0.01; }
      v.obj.visible = v === this.vezet || Math.hypot(v.x - this.camera.position.x, v.z - this.camera.position.z) < 300;
      if (v.obj.visible) v.lodAllit(this.camera.position, v === this.vezet);
    }
    for (const v of this.osszes) if (!v._perem) { v._perem = true; peremBe(v.obj); }   // G: peremfény (grafika/anyagok.js)
    // v.ai: küldetés vezeti (a Hétfő halottaskocsija): a mozgó kocsira nem épül parkoló-proxy, a LOD-ját a küldetés állítja
    for (const v of this.osszes) if (!this.lista.includes(v) && v.obj.visible && !v.ai) { v._lerakva = true; v.lodAllit(this.camera.position, false); }
    jarmuUtkozes(this.lista);
    this._fenyek(); this._fust(dt);
    // belső derítés: első személyben, autóban (a fülke a tető árnyékában van); éjjel csak a műszerfal halvány fénye
    const bk = this.vezet && this.kameraMod === 'belso' && !this.vezet.S.ketkerek ? (this.ejjel ? 0.04 : 0.32) : 0;
    if (bk !== this._belsoK) { this._belsoK = bk; belsoFeny(bk); }
    if (this.vezet) this.kameraAllit(dt);
    else this._kezek(dt);
  }
  _kezek(dt) {
    const fp = this.vezet ? this.kameraMod === 'belso' : this.nezet === 'elso';
    this.kezek.lathato(fp);
    const j = this.j;
    this.kezek.update(dt, { bob: j.bob, seb: Math.hypot(j.vel?.x || 0, j.vel?.z || 0), gaz: this.vezet?.gaz || 0 });
  }
  kameraAllit(dt) {
    const v = this.vezet, C = this.cam, cam = this.camera;
    // szabad nézelődés egérrel; harmadik személyben 1,2 mp tétlenség után visszaáll a menetirányba
    const [dx, dy] = this.in.egerKi(), erz = this.j.erz ?? 0.0022;
    if (dx || dy) { C.nezYaw -= dx * erz; C.nezPitch = THREE.MathUtils.clamp(C.nezPitch - dy * erz, -0.9, 0.6); C.nezIdo = 0; }
    else { C.nezIdo += dt; if (C.nezIdo > 1.2 && this.kameraMod !== 'belso') { C.nezYaw *= Math.max(0, 1 - dt * 2.5); C.nezPitch *= Math.max(0, 1 - dt * 2.5); } }
    C.nezYaw = THREE.MathUtils.clamp(C.nezYaw, this.kameraMod === 'belso' ? -2.0 : -3.1, this.kameraMod === 'belso' ? 2.0 : 3.1);
    const shake = v.razas * v.razas * 0.12, sx = (Math.random() - 0.5) * shake, sy = (Math.random() - 0.5) * shake;
    const kmh = Math.abs(v.seb) * 3.6;
    // G (2026-12-10): dinamikus kamera — gyorsulás (simított km/h/s) a FOV-rúgáshoz; üldözés (this.uldozo() → {x, z} vagy
    // null, a jatek.js köti) a filmszerű kamerához: alacsonyabb, hátrébb, enyhén dől a kanyarban, és az üldözőt is képbe hozza
    const gy = dt ? (kmh - (C.kmh0 ?? kmh)) / dt : 0; C.kmh0 = kmh; C.gyors = (C.gyors ?? 0) + (gy - (C.gyors ?? 0)) * Math.min(1, dt * 4);
    const ul = this.dinKamera !== false ? this.uldozo?.() : null; C.film = (C.film ?? 0) + ((ul ? 1 : 0) - (C.film ?? 0)) * Math.min(1, dt * 1.5);
    if (this.kameraMod === 'kulso') {
      // GTA-szerű ráfutó kamera: a menetirány (csúszáskor a sebesség iránya felé húz), késve követ
      const sp = Math.hypot(v.vx, v.vz), irany = sp > 3 && v.seb > 0 ? Math.atan2(v.vx, v.vz) : v.yaw;
      let dyaw = irany - C.yaw; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
      C.yaw += dyaw * Math.min(1, dt ? dt * 3.5 : 1);
      const auto = v.tipus === 'auto', yy = C.yaw + C.nezYaw;
      const tav = (auto ? v.hossz * 1.25 + 1.0 : 3.6) + Math.min(2.2, kmh * 0.018) + C.film * 1.6, mag = (auto ? v.m.meret.mag + 0.75 : 1.95) - C.film * 0.45;
      const pv = v.y + mag - C.nezPitch * tav * 0.8;
      let cx = v.x - Math.sin(yy) * tav, cz = v.z - Math.cos(yy) * tav;
      for (let k = 1; k <= 10; k++) {
        const t = k / 10, px = v.x + (cx - v.x) * t, pz = v.z + (cz - v.z) * t, c = this.V.utk.inside(px, pz, 0.25);
        if (c && c.h > pv - this.V.talaj(px, pz) - 0.3) { const tt = Math.max(0.2, (k - 1) / 10); cx = v.x + (cx - v.x) * tt; cz = v.z + (cz - v.z) * tt; break; }
      }
      const cy = Math.max(this.V.talaj(cx, cz) + 0.5, pv);
      const cel = new THREE.Vector3(cx, cy, cz);
      if (!dt) C.pos.copy(cel); else C.pos.lerp(cel, Math.min(1, dt * 10));   // 7 → 10: gyorsításkor kevésbé marad le
      cam.position.set(C.pos.x + sx, C.pos.y + sy, C.pos.z);
      const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
      let lx = v.x + fx * 2.2, lz = v.z + fz * 2.2;
      if (ul && C.film > 0.01) {   // az üldöző felé húzott nézőpont (a kocsi marad a kép közepe közelében: legfeljebb 18%)
        const d = Math.hypot(ul.x - v.x, ul.z - v.z), k = C.film * 0.18 * THREE.MathUtils.smoothstep(d, 6, 14) * (1 - THREE.MathUtils.smoothstep(d, 60, 90));
        lx += (ul.x - v.x) * k; lz += (ul.z - v.z) * k;
      }
      cam.lookAt(lx, v.y + (auto ? 1.0 : 1.2) + Math.max(0, -C.nezPitch) * 0, lz);
      const ys = dt ? Math.atan2(Math.sin(dyaw), Math.cos(dyaw)) : 0; C.dol = (C.dol ?? 0) + (THREE.MathUtils.clamp(-ys * 0.5, -0.07, 0.07) * C.film - (C.dol ?? 0)) * Math.min(1, dt * 3);
      if (Math.abs(C.dol) > 1e-4) cam.rotateZ(C.dol);
    } else {
      // első személy (a vezető szeme a karosszériához rögzítve) vagy motorháztető
      const m = v.m, haz = this.kameraMod === 'motorhazto';
      const p = haz ? new THREE.Vector3(0, m.meret.mag * 0.7, v.hossz * 0.32) : new THREE.Vector3(...m.szem);
      v.test.updateWorldMatrix(true, false);
      p.applyMatrix4(v.test.matrixWorld);
      // a fej késve követi a rugózást (nem rázza szét a képet), plusz rázás
      C.fej.copy(p);   // világtérben nem simítunk (mozgó járműnél lemaradna); a rugózás maga csillapított
      cam.position.set(C.fej.x + sx * 0.5, C.fej.y + sy * 0.5, C.fej.z);
      // nézés: a jármű iránya (+z) felé; a terep- és súlyáthelyeződés-dőlés követve, a kétkerekű bedőlése félig
      const ket = v.S.ketkerek, lean = ket ? (v.parkol ? 0 : v.lean) : 0;
      const qv = new THREE.Quaternion().setFromEuler(new THREE.Euler(-(v.pitch + v.dPitch) * 0.85, v.yaw, (v.roll + v.dRoll + lean) * (ket ? 0.45 : 0.9), 'YXZ'));
      qv.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(C.nezPitch - (ket ? 0.22 : 0.05), Math.PI + C.nezYaw, 0, 'YXZ')));
      cam.quaternion.copy(qv);
    }
    const fov = this.fov0 + Math.min(9, kmh * 0.09) + (this.dinKamera !== false ? THREE.MathUtils.clamp(C.gyors * 0.22, 0, 6) + C.film * 3 : 0);   // G: gyorsuláskor és üldözéskor tágabb
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * Math.min(1, (dt || 1) * 3); cam.updateProjectionMatrix(); }
    this.j.vezetesNezet?.(v, this.kameraMod);
    this._kezek(dt);
  }
}
