// Kisüsti — v9 MAX (TERV-MAX.md 1., M1d): „Egy hét”, a hatodik nap, a SZOMBAT („Vadászat”). A forgatókönyv gépi formája a
// data/het_szombat.js; ez a motorja, a kedd.js mintájára (lépésgép, átvezetők, figura-díszlet, döntés, HUD-cél és jelölő,
// cetli, kudarc + R, napzárás, tempónapló), és a nap játszható csúcspontja: a HAJTÓVADÁSZAT, AHOL TE VAGY A VAD.
//
// Folyam (K_SZOMBAT): reggel a konyhában a cetli, Feri és Kovács SMS-e, Kovácsné kolbásza → az erdészlak: ATV_FERI → a hajtás:
// Feri hatvanig számol, a négy hajtó vonalban a tisztás felé fésüli az erdőt, Dezső két kutyája a szagodon jön, Feri és Gyuri
// a lesen vár, Tóth doktor az erdészlakban „őrzi a pálinkát” → a pince (a lakat lefeszítve): a Gyári metanolja, Bokor Lajos
// könyvelése (ATV_KONYV; TS.szombat.konyveles = true) → Feri a pince előtt (D_FERI: alku vagy verekedés; ha Feri már
// kiesett, nincs) → haza → ZARAS_SZOMBAT.
//
// Vadász-MI (Vadasz): hajtóvonal / les / őr, látókúp perifériával, látóvonal (domborzat — a horhos fala —, fedezék, fatörzs,
// fal), hallás (léptek, reccsenő rőzse, kő, lakat, ugatás, lövés), gyanú-mérő → odanéz → keres → riaszt („Ott van!”) →
// céloz (a távcső villan) → lő. Kutyák a szagnyomon (110 mp alatt kihűl); kolbász (G): megeszi és elalszik (kutyát bántani nem
// lehet). Kő (X): zaj; két vadászt egy bokorra uszít: az egyik meglövi a másikat. Guggolás (C). Hátulról E: csendes leütés. A
// hármas lesen Feri tartalék golyósa (jobb egér: távcső, bal: lövés, Shift: lélegzet).
// Állapot: E.s.tortenet.szombat. Kemény határok: gyerek az erdőben nincs (rejtve); állat nem sebezhető.
import * as THREE from 'three';
import { Atvezeto } from './atvezeto.js';
import { Figura, q, sor, sorKi, easeInOut } from './kozos.js';
import { CETLI, NAPOK } from '../../data/het.js';
import { SZEREPLOK_SZOMBAT as SZSZ, H6, K_SZOMBAT, REGGEL, ATV_FERI, VADASZ_SOROK, PINCE as PSZ, ATV_KONYV, ATV_FERI_PINCE, D_FERI, FERI_HARC_SOROK,
  KUDARC, HUD6, ZARAS_SZOMBAT, SZAMOL_SOROK } from '../../data/het_szombat.js';
import { V5_TIPUS } from '../szereplok/tipusok.js';
import { kolbasz } from './keddKellek.js';
import { puska, ko, lakat, konyveles, lepes, Kutya, SzPince, SZPINCE } from './szombatKellek.js';
import { fedezekek, HORHOS } from '../vilag/nap_szombat.js';
import { npcAuto } from '../../models/jarmuvek/npcauto.js';

const LI = id => K_SZOMBAT.lepesek.findIndex(l => l.id === id);
const tav = (p, x, z) => Math.hypot(p.x - x, p.z - z);
const rnd = (a, b) => a + Math.random() * (b - a);
const kerek = (x, n = 1) => Math.round(x * 10 ** n) / 10 ** n;
const szog = a => Math.atan2(Math.sin(a), Math.cos(a));
const _v = new THREE.Vector3(), _w = new THREE.Vector3();
const HH = H6.hely, VH = H6.vadasz;
const NEV = Object.fromEntries([...Object.entries(SZSZ).map(([k, v]) => [k, v.nev]), ['cetli', null]]);
const HAJTOK = ['dezso', 'pityu', 'jani', 'laci'];
const DEG = Math.PI / 180;
const HX = (() => { const [ax, az] = HORHOS.a, [bx, bz] = HORHOS.b, L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L; return { ax, az, ux, uz, nx: -uz, nz: ux, L }; })();
const sn = (s, n) => [HX.ax + HX.ux * s + HX.nx * n, HX.az + HX.uz * s + HX.nz * n];

/** A szereplő megjelenése: a 'vadasz' / 'vadasz_rambo' típus (a szereplő-csomagé); ha hiányzik, az 'erdesz' tinttel. */
function figuraSpec(id) {
  const d = SZSZ[id] || {}, B = id === 'feri' ? (V5_TIPUS.vadasz_rambo || V5_TIPUS.vadasz) : V5_TIPUS.vadasz;
  // a vadász-ruha térdig érő narancs köpenyszárnya (M3b) a képen kötényként olvasódik: nálunk lódenzöld vadászkabát (a tint)
  if (B) { const k = d.kinezet || {}; return { ...B, seed: d.seed || B.seed, valtozo: false, ...k, szinek: { ...B.szinek, ...(id !== 'feri' && d.tint ? { koteny: d.tint } : {}), ...(k.szinek || {}) } }; }
  const E = V5_TIPUS.erdesz;
  return { ...E, seed: d.seed, valtozo: false, szinek: { ...E.szinek, felso: d.tint, also: 0x2e2a22 } };
}

const CSS = `
#tt .sz-hud { position: absolute; left: 50%; bottom: 112px; transform: translateX(-50%); display: flex; gap: 10px; align-items: center; opacity: 0; transition: opacity .3s; pointer-events: none; }
#tt .sz-hud.be { opacity: 1; }
#tt .sz-hud > div { background: rgba(14,16,12,.62); border: 1px solid rgba(220,210,180,.18); border-radius: 6px; padding: 5px 10px; font: 600 12px/1.3 system-ui, sans-serif; letter-spacing: .06em; color: #e9e3d2; white-space: nowrap; }
#tt .sz-hud .szem { min-width: 132px; text-align: center; }
#tt .sz-hud .szem i { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 7px; background: #6a8a5a; transition: background .2s, box-shadow .2s; }
#tt .sz-hud .szem.felig i { background: #e8b84a; box-shadow: 0 0 8px #e8b84a; }
#tt .sz-hud .szem.lat i { background: #e0402a; box-shadow: 0 0 12px #e0402a; }
#tt .sz-hud .gug { color: #9fd08a; display: none; } #tt .sz-hud .gug.be { display: block; }
#tt .sz-szamol { position: absolute; top: 160px; left: 50%; transform: translateX(-50%); font: 800 46px/1 Georgia, serif; color: #f3eee4; text-shadow: 0 2px 16px #000; opacity: 0; transition: opacity .3s; pointer-events: none; text-align: center; }
#tt .sz-szamol.be { opacity: 1; } #tt .sz-szamol small { display: block; font: 700 11px/1.6 system-ui, sans-serif; letter-spacing: .2em; color: #e8a54a; }
#tt .sz-jel { position: absolute; width: 30px; height: 30px; margin: -15px 0 0 -15px; pointer-events: none; opacity: 0; transition: opacity .2s; }
#tt .sz-jel.be { opacity: 1; }
#tt .sz-jel svg { width: 30px; height: 30px; overflow: visible; }
#tt .sz-jel .h { fill: none; stroke: rgba(255,255,255,.25); stroke-width: 3; }
#tt .sz-jel .t { fill: none; stroke: #f0e6c8; stroke-width: 3.4; stroke-linecap: round; transform: rotate(-90deg); transform-origin: 15px 15px; }
#tt .sz-jel b { position: absolute; left: 0; top: 7px; width: 30px; text-align: center; font: 900 15px/1 system-ui, sans-serif; color: #f0e6c8; text-shadow: 0 1px 4px #000; }
#tt .sz-jel.keres .t { stroke: #e8b84a; } #tt .sz-jel.keres b { color: #e8b84a; }
#tt .sz-jel.riado .t { stroke: #e8402a; } #tt .sz-jel.riado b { color: #e8402a; }
#tt .sz-jel.riado { animation: sz-pulz .5s ease-in-out infinite alternate; }
@keyframes sz-pulz { from { transform: scale(1); } to { transform: scale(1.25); } }
#tt .sz-tavcso { position: absolute; inset: 0; pointer-events: none; opacity: 0; transition: opacity .12s; background: radial-gradient(circle at 50% 50%, transparent 0, transparent 31vh, rgba(0,0,0,.55) 32vh, #000 33.5vh); }
#tt .sz-tavcso.be { opacity: 1; }
#tt .sz-tavcso::before { content: ""; position: absolute; left: 50%; top: 17vh; bottom: 17vh; width: 1.5px; background: rgba(10,10,10,.85); transform: translateX(-50%); }
#tt .sz-tavcso::after { content: ""; position: absolute; top: 50%; left: calc(50% - 33vh); right: calc(50% - 33vh); height: 1.5px; background: rgba(10,10,10,.85); transform: translateY(-50%); }
#tt .sz-tavcso i { position: absolute; left: 50%; top: 50%; width: 7px; height: 7px; margin: -3.5px 0 0 -3.5px; border-radius: 50%; border: 1.5px solid rgba(200,30,20,.95); }
#tt .sz-talalat { position: absolute; left: 50%; top: 50%; width: 26px; height: 26px; margin: -13px 0 0 -13px; pointer-events: none; opacity: 0; }
#tt .sz-talalat.be { animation: sz-hit .35s ease-out; }
#tt .sz-talalat::before, #tt .sz-talalat::after { content: ""; position: absolute; left: 12px; top: 0; width: 2px; height: 26px; background: #fff; transform: rotate(45deg); }
#tt .sz-talalat::after { transform: rotate(-45deg); }
@keyframes sz-hit { from { opacity: 1; transform: scale(1.4); } to { opacity: 0; transform: scale(1); } }
`;

/** A távcső csillanása: puha, négyágú fénycsillag (a négyzet alakú sprite helyett). */
let _csillan = null;
function csillanTex() {
  if (_csillan) return _csillan;
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d');
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.12, 'rgba(255,240,200,0.85)'); g.addColorStop(0.4, 'rgba(255,220,150,0.18)'); g.addColorStop(1, 'rgba(255,220,150,0)');
  c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  c.globalCompositeOperation = 'lighter';
  for (const [w, h] of [[128, 3], [3, 128]]) { const l = c.createLinearGradient(64 - w / 2, 64 - h / 2, 64 + w / 2, 64 + h / 2); l.addColorStop(0, 'rgba(255,240,210,0)'); l.addColorStop(0.5, 'rgba(255,240,210,0.9)'); l.addColorStop(1, 'rgba(255,240,210,0)'); c.fillStyle = l; c.fillRect(64 - w / 2, 64 - h / 2, w, h); }
  _csillan = new THREE.CanvasTexture(cv); _csillan.colorSpace = THREE.SRGBColorSpace;
  return _csillan;
}

// ================================================================ a vadász
class Vadasz {
  constructor(K, id, szerep, f) {
    this.K = K; this.id = id; this.szerep = szerep; this.f = f;
    const d = SZSZ[id] || {};
    this.lat = d.lat ?? 1; this.hall = d.hall ?? 1;
    this.a = { obj: f.obj, yaw: f.obj.rotation.y, v: 0, zig: Math.random() < 0.5 ? 1 : -1 };
    this.all = 'var'; this.gyanu = 0; this.inger = null; this.lane = null; this.li = 0; this.allT = 0; this.megyT = rnd(...VH.hajtoMegy) / VH.hajtoSeb;
    this.scanT = 0; this.scan0 = 0; this.keres = null; this.celzT = -1; this.latja = false; this.latT = 99; this.utolso = null;
    this.kiesett = null; this.yFix = null; this.barkT = rnd(4, 12); this.percT = Math.random() * 0.1; this.vis = 0; this.alszik = false; this.dokiT = rnd(14, 22); this.bokorT = 0;
    const el = document.createElement('div'); el.className = 'sz-jel';
    el.innerHTML = '<svg viewBox="0 0 30 30"><circle class="h" cx="15" cy="15" r="11"/><circle class="t" cx="15" cy="15" r="11" stroke-dasharray="69.1" stroke-dashoffset="69.1"/></svg><b></b>';
    q('.sz-reteg').appendChild(el); this.jel = el; this.jelT = el.querySelector('.t'); this.jelB = el.querySelector('b');
  }
  get pos() { return this.f.obj.position; }
  szem(out = _w) { const p = this.f.obj.position; return out.set(p.x, (this.yFix ?? p.y) + (this.f.ul ? 1.15 : 1.62), p.z); }
  aktiv() { return !this.kiesett && !!this.f.obj.parent; }
  torol() { this.jel.remove(); this.f.torol(); this.villan?.removeFromParent(); }
}

export class Szombat {
  constructor(J, T) {
    this.J = J; this.T = T; this.id = 'szombat';
    this.atv = new Atvezeto(J);
    { const ind = this.atv.indit.bind(this.atv); this.atv.indit = (d, o) => { this._kartyaKi(); return ind(d, o); }; }
    this.fig = {}; this.v = {}; this.kutyak = []; this.kellek = {}; this.anim = []; this.naplo = []; this.ora = 0; this.belepve = -1; this.rejtett = [];
    this.idoz = []; this.zajok = []; this.nyom = []; this.harcos = new Set(); this.repulo = [];
    const Q = new URLSearchParams(location.search);
    this.auto = !J.TEST || Q.has('hetfo') || Q.has('szombat');
    this.gug = false; this.gugK = 0; this.tavcso = false; this.tavK = 0; this.lelegzet = H6.puska.lelegzet; this.pinceObj = null; this.lesen = 0;
    if (!document.getElementById('sz-css')) { const st = document.createElement('style'); st.id = 'sz-css'; st.textContent = CSS; document.head.appendChild(st); }
    const R = q('.tt-sor').parentElement;
    if (!q('.sz-reteg')) R.insertAdjacentHTML('beforeend', `<div class="sz-reteg"></div><div class="sz-tavcso"><i></i></div><div class="sz-talalat"></div><div class="sz-szamol"><small>FERI SZÁMOL</small><span></span></div>
      <div class="sz-hud"><div class="szem"><i></i><span>rejtve</span></div><div class="gug">GUGGOLSZ (C)</div><div class="lelt"></div></div>`);
    addEventListener('keydown', e => this._billentyu(e), true);
    addEventListener('keyup', e => { if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.shift = false; }, true);
    addEventListener('mousedown', e => this._eger(e, true), true);
    addEventListener('mouseup', e => this._eger(e, false), true);
    q('.tt-valasz').addEventListener('click', e => { const b = e.target.closest('button'); if (b && this.H?.fazis === 'dontes') this.valaszt(+b.dataset.i); });
  }
  get TS() { return this.T.TS; }
  get E() { return this.J.E; }
  get H() { return this.TS?.szombat || null; }
  get L() { const H = this.H; return H && !H.kesz ? K_SZOMBAT.lepesek[H.lepes] || null : null; }
  aktiv() { return !!this.H && !this.H.kesz; }
  get fed() { return this._fed ||= fedezekek(); }

  // ================================================================ indítás, betöltés
  indit(o = {}) {
    const TS = this.TS; if (!TS) return false;
    const J = this.J, E = this.E;
    TS.szombat = { v: 1, lepes: 0, fazis: null, pont: { vadaszat: null }, kudarc: null, ujra: 0, kolbasz: 0, kolbaszFelvett: false, konyveles: false, metanol: null,
      feri: null, ki: {}, kutyak: {}, puska: false, tar: 0, lakat: false, baleset: 0, riado: 0, leutes: 0, loves: 0, cimke: null, kesz: false, nap: null };
    this._torolMind(); this.belepve = -1; this.naplo = []; this.ora = 0; this.idoT = 0; this._napl('indul', true);
    J.kezek?.kezbe(null);
    const megy = () => {
      // a hét hatodik napja: legalább a 6. nap reggele (tesztkampóval az 1. napról indulva is SZO, nem KED)
      const nap0 = Math.floor(E.now() / 1440) * 1440, cel = Math.max(nap0 + 1440, 5 * 1440) + H6.ido.kezd * 60;
      if (E.now() < cel) { E.advance(cel - E.now()); J.idougras(); }
      TS.szombat.nap = E.day(); E.s.idoSzorzo = H6.ido.szorzo;
    };
    if (o.idoNelkul) { TS.szombat.nap = E.day(); E.s.idoSzorzo = H6.ido.szorzo; return true; }
    J.fade ? J.fade(megy, 0.9) : megy();
    return true;
  }
  ujraKot() {
    this._torolMind();
    if (this.atv.fut) { this.atv.fut = null; document.body.classList.remove('tt-atvezeto'); this.J.zar(false); this.J.simAll = false; }
    this.belepve = -1;
    const H = this.H; if (!H || H.kesz) { if (this._sajatHud) this._hudKi(); return; }
    H.kudarc = null;
    // a hajtás közben mentett állás a hajtásban folytatódik (a hajtók a tisztáson / visszafelé); a számolás elölről
    if (H.lepes === LI('vadaszat') && !['hajtas', 'vissza'].includes(H.fazis)) H.fazis = null;
    // a pincében mentett állás: a pinceajtó előtt, a hajtók már visszafelé (a könyvelés, ha megvolt, nálad marad)
    if (H.lepes === LI('pince')) {
      H.lepes = LI('vadaszat'); H.fazis = 'vissza';
      const [ax, az] = this._pinceAjto(), ry = HH.pinceRy;
      try { this.J.jatekos.hely(ax + Math.sin(ry) * 1.2, az + Math.cos(ry) * 1.2, THREE.MathUtils.radToDeg(ry + Math.PI), 0); this.J.jatekos.camY = null; } catch (e) { /* */ }
    }
    if (H.lepes === LI('feri') || H.lepes === LI('erdeszlak')) H.fazis = null;
    q('.h1-zaras').classList.remove('be');
  }
  _torolMind() {
    const J = this.J;
    try { if (this.vk) { this.vk.vege(); this.vk = null; } } catch (e) { /* */ }
    this._puskaKezbol();
    if (this.pinceObj?.bent) { const [ax, az] = this._pinceAjto(); this.pinceObj.ki(ax + 1.2, az, 90); }
    for (const V of Object.values(this.v)) V.torol();
    this.v = {};
    for (const f of Object.values(this.fig)) if (f.obj.parent || f.sz) { try { f.torol(); } catch (e) { /* */ } }
    this.fig = {}; this.harcos.clear();
    for (const k of this.kutyak) k.K.torol();
    this.kutyak = [];
    for (const [k, o] of Object.entries(this.kellek)) { o?.removeFromParent?.(); delete this.kellek[k]; }
    for (const r of this.repulo) r.o.removeFromParent();
    if (this.autoUtk) { J.V?.utk.torol(this.autoUtk); this.autoUtk = null; }
    this.anim = []; this.idoz = []; this.zajok = []; this.nyom = []; this.repulo = [];
    this._tanuVissza(); this._gyerekVissza();
    q('.tt-valasz').classList.remove('be'); sorKi(); this._kartyaKi();
    q('.sz-szamol')?.classList.remove('be'); q('.sz-hud')?.classList.remove('be');
    this.gug = false; this.lesen = 0; this.lakatK = 0; this.hordoK = 0;
  }

  // ================================================================ léptetés
  step(dt) {
    const J = this.J, H = this.H;
    const fut = !!H && !H.kesz;
    if (this._v8Rejt !== fut) { this._v8Rejt = fut; document.body.classList.toggle('v9-nap', fut); }
    if (!H || H.kesz) { if (this._sajatHud) { this._hudKi(); this._sajatHud = false; } return; }
    this._sajatHud = true;
    if (J.mod !== 'jatek') return;
    this.ora += dt;
    for (let i = this.anim.length - 1; i >= 0; i--) { const a = this.anim[i]; a.t += dt; const u = Math.min(1, a.t / a.dur); a.f(u, dt); if (u >= 1) { this.anim.splice(i, 1); a.kesz?.(); } }
    if (!this.erLe && J.eroszak) this.erLe = J.eroszak.on('*', e => this._erEsemeny(e));
    this.pinceObj?.update(dt);
    if (this.atv.fut) { this.atv.lep(dt); this._figurakLep(dt, true); this._hudKi(); this._vadHudKi(); return; }
    this.idoT = (this.idoT || 0) + dt;
    for (let i = this.idoz.length - 1; i >= 0; i--) if (this.idoz[i].t <= this.idoT) { const x = this.idoz.splice(i, 1)[0]; x.f(); }
    this.E.s.idoSzorzo = H6.ido.szorzo;
    const L = this.L; if (!L) return;
    if (this.belepve !== H.lepes) { this.belepve = H.lepes; this.lepesT = 0; this._belep(L.id); }
    this.lepesT += dt;
    this._jatekos(dt);
    switch (L.id) {
      case 'reggel': this._reggel(dt); break;
      case 'vadaszat': this._vadaszat(dt); break;
      case 'pince': this._pince(dt); break;
      case 'feri': this._feri(dt); break;
      case 'este': this._este(dt); break;
    }
    this._figurakLep(dt, false);
    this._repulok(dt);
    this._gyerekRejt(dt);
    this._hud(); this._vadHud(); this._cetliHud();
    if (L.id !== 'vadaszat') this.zajok.length = 0;
  }
  _sorozat(sorok, kesz) {
    let t = 0.2;
    for (const s of sorok) { const tt = t; this._utan(tt, () => this._mond(s.ki, s.szoveg, s.mp || 3.5)); t += (s.mp || 3.5) + 0.25; }
    if (kesz) this._utan(t, kesz);
    return t;
  }
  _utan(mp, f) { this.idoz.push({ t: (this.idoT || 0) + mp, f }); }
  _kov() { const H = this.H; H.lepes++; H.fazis = null; this.J.hang?.play?.('ui_click', { pitch: 1.3, vol: 0.5 }); this._napl('lepes:' + (K_SZOMBAT.lepesek[H.lepes]?.id || 'vege'), true); }
  _napl(mit, akcio = false) { this.naplo.push({ t: kerek(this.ora, 2), mit, akcio }); if (this.naplo.length > 4000) this.naplo.shift(); }
  _belep(id) {
    if (id === 'reggel') this._reggelBe();
    else if (id === 'erdeszlak') this._erdeszlakBe();
    else if (id === 'vadaszat') this._vadaszatBe();
    else if (id === 'pince') this._pinceBe();
    else if (id === 'feri') this._feriBe();
    else if (id === 'este') { this._cetliMutat(7); this._puskaKezbol(); this.J.kezek?.kezbe(null); }
  }
  _mond(id, szoveg, mp = 3.5, kesl = 0) {
    const f = () => { sor(NEV[id] ?? null, szoveg, mp); this._beszel(id, null, true); this._utan(mp - 0.4, () => this._beszel(id, null, false)); };
    kesl ? this._utan(kesl, f) : f();
  }
  _beszel(nev, anim, be) {
    const id = Object.keys(NEV).find(k => NEV[k] === nev || k === nev), f = id ? this.fig[id] : null;
    if (!f || !f.obj.parent || this.harcos.has(f)) return;
    const V = this.v[id]; if (V && (V.kiesett || V.all === 'riado' || V.a.v > 0.1)) return;
    f.nez(be ? this.J.camera : null);
    if (f.ul) { f.sz.anim(be ? 'ul_beszel' : 'ul'); return; }
    f.beszel(be, anim);
  }

  // ================================================================ 1. reggel
  _reggelBe() {
    const J = this.J, E = this.E, K = this.T.hetfo._konyha(), H = this.H;
    this.T.hetfo._nez(K.ebred[0], K.ebred[1], K.fuzet[0], K.fuzet[1], K.fy);
    this._kartya(NAPOK[5].nev.toUpperCase(), NAPOK[5].cim, 'Egy hét · hatodik nap', 4.5);
    J.hang?.play?.('kakas', { vol: 0.5 });
    this._cetliMutat(8);
    if (!H.sms0) {
      H.sms0 = true;
      this._utan(4.2, () => { try { E._sms('feri', REGGEL.smsFeri.ki, REGGEL.smsFeri.szoveg); } catch (x) { /* */ } J.hang?.play?.('sms', { vol: 0.5 }); this._napl('sms', true); });
      this._utan(10.5, () => { try { E._sms('kovacs', REGGEL.smsKovacs.ki, REGGEL.smsKovacs.szoveg); } catch (x) { /* */ } J.hang?.play?.('sms', { vol: 0.5 }); this._napl('sms2', true); });
    }
    if (!H.kolbaszFelvett) {
      const k = new THREE.Group(); for (let i = 0; i < 3; i++) { const s = kolbasz(); s.position.set(i * 0.06 - 0.06, 0, (i % 2) * 0.05); s.rotation.y = 0.3 + i * 0.4; k.add(s); }
      k.position.set(K.fuzet[0] + 0.32, K.fuzet[2] + 0.005, K.fuzet[1] + 0.12); J.scene.add(k); this.kellek.kolbaszAsztal = k;
    }
  }
  _kolbaszFel() {
    const H = this.H, k = this.kellek.kolbaszAsztal; if (!k || H.kolbaszFelvett) return false;
    if (tav(this.J.jatekosPoz(), k.position.x, k.position.z) > H6.tav.kolbasz) return false;
    k.removeFromParent(); delete this.kellek.kolbaszAsztal;
    H.kolbaszFelvett = true; H.kolbasz = H6.kolbasz.db;
    this.J.felirat('KOVÁCSNÉ KOLBÁSZA', REGGEL.kolbaszCetli[this.TS.kedd?.cimke === 'veres' ? 'veres' : 'bekes'], 4.2);
    this._utan(4.4, () => this.J.felirat('KOLBÁSZ', REGGEL.kolbaszFelirat.szoveg, 3.2));
    this.J.hang?.play?.('hordo_fedel', { vol: 0.3, rate: 1.4 });
    this._napl('kolbaszFel', true);
    return true;
  }
  _reggel() {
    const J = this.J, p = J.jatekosPoz(), [x, z] = HH.udvar;
    if (tav(p, x, z) > H6.tav.erkez || J.ust?.()) return;
    if (J.jarmuvek?.vezet) J.jarmuvek.kiszall(true);
    const E = this.E, nap0 = Math.floor(E.now() / 1440) * 1440, cel = nap0 + H6.ido.gyules * 60;
    if (E.now() < cel) { E.advance(cel - E.now()); J.idougras(); }
    this._kov();
  }

  // ================================================================ 2. az erdészlak
  _ux(x, z) { const [ux, uz] = HH.udvar; return [ux + x, uz + z]; }
  _talaj(x, z) { return this.J.V.talaj(x, z); }
  _uj(id, x, z, ry) {
    this.fig[id]?.torol();
    [x, z] = this.T.hetfo._szabad(x, z);
    const f = new Figura(this.J, figuraSpec(id), x, z, ry);
    f.obj.name = 'szombat:' + id; f.obj.userData.cim = NEV[id]; f.id = id; f.ry = ry; f.obj.rotation.y = ry;
    this.fig[id] = f; this.atv.sajat(f.obj);
    return f;
  }
  _kellek(nev, o, x, z, y = 0, ry = 0) { this.kellek[nev]?.removeFromParent?.(); o.position.set(x, this._talaj(x, z) + y, z); o.rotation.y = ry; this.J.scene.add(o); this.kellek[nev] = o; this.atv.sajat(o); return o; }
  _udvar() {
    const J = this.J, H = this.H;
    if (!Object.keys(this.fig).length) {
      const [jx, jz] = this._ux(4.4, 8.2);
      const helyek = { feri: [1.9, 8.6], dezso: [-3.2, 9.4], pityu: [-1.2, 10.6], jani: [-3.6, 7.2], laci: [-0.4, 11.4], gyuri: [-2.4, 11.6] };
      for (const [id, [x, z]] of Object.entries(helyek)) { if (H.ki[id] === 'halott') continue; const [wx, wz] = this._ux(x, z); this._uj(id, wx, wz, Math.atan2(jx - wx, jz - wz)); }
      if (H.ki.doki !== 'halott') { const [ax, az] = HH.asztal; const f = this._uj('doki', ax + 0.1, az - 0.78, 0.12); f.obj.position.set(ax + 0.1, this._talaj(ax, az), az - 0.78); f.ultet(); }
      for (const f of Object.values(this.fig)) f.sz.mixer.update(Math.random() * 2);
      J.csiny?.lakok?.frissit?.();
    }
    if (!this.kutyak.length) {
      const [dx, dz] = this._ux(-5.4, 11.1), [d2x, d2z] = this._ux(-5.3, 7.7), [kx, kz] = HH.kennel;
      this._kutyaUj('bodri', 0, dx, dz, 1.2, 'vadasz'); this._kutyaUj('vitez', 3, d2x, d2z, 1.6, 'vadasz');
      this._kutyaUj('morzsa', 1, kx - 1.0, kz + 0.4, 0.4, 'kennel'); this._kutyaUj('betyar', 2, kx + 1.1, kz + 0.2, -0.6, 'kennel');
    }
    if (!this.kellek.platos) {
      const a = npcAuto({ fajta: 'platos', szin: 0x35402c, kopas: 0.75, rsz: 'VAD-042' }); a.name = 'szombat:platos';
      const [px, pz] = HH.nyiva; this._kellek('platos', a, px, pz, 0, HH.nyivaRy);
      this.autoUtk = J.V.utk.obb(px, pz, 2.0, 4.8, HH.nyivaRy);
    }
    if (!this.kellek.asztalCucc) {
      const [ax, az] = HH.asztal, g = new THREE.Group(), uv = o => new THREE.MeshStandardMaterial({ roughness: 0.08, transparent: true, ...o });
      const u = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.26, 12), uv({ color: 0xd8e4dc, opacity: 0.55 })); u.position.set(-0.2, 0.13, 0.05); g.add(u);
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.049, 0.11, 12), uv({ color: 0xe8d8a0, opacity: 0.75 })); t.position.set(-0.2, 0.06, 0.05); g.add(t);
      for (const [x, z] of [[0.1, 0.18], [0.25, -0.1], [-0.45, -0.12]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.06, 10), uv({ color: 0xdde8e0, opacity: 0.5 })); p.position.set(x, 0.03, z); g.add(p); }
      const d = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.14), new THREE.MeshStandardMaterial({ color: 0x8a2a1c, roughness: 0.7 })); d.position.set(0.55, 0.045, 0.05); d.rotation.y = 0.4; g.add(d);
      g.traverse(o => { if (o.isMesh) o.castShadow = true; });
      this._kellek('asztalCucc', g, ax, az, 0.82, 0.12);
    }
    if (!H.lakat && !this.kellek.lakat) {
      const [px, pz] = HH.pince, ry = HH.pinceRy, c = Math.cos(ry), s = Math.sin(ry), lx = 0.42, lz = 0.24;
      this._kellek('lakat', lakat(), px + lx * c + lz * s, pz - lx * s + lz * c, 1.02, ry);
    }
    this._tanuKi();
  }
  _kutyaUj(id, v, x, z, ry, szerep) {
    const K = new Kutya(this.J, v, x, z, ry, id);
    const k = { id, K, szerep, all: this.H.kutyak[id] === 'jollakott' ? 'alszik' : szerep === 'kennel' ? 'kennel' : 'ul', ti: 0, ugatT: 0, hangT: 0, eszikT: 0, cel: null, a: { obj: K.obj, yaw: ry, v: 0, zig: 1 } };
    this.kutyak.push(k); this.atv.sajat(K.obj);
    return k;
  }
  _relDef(def) {
    const [ux, uz] = HH.udvar;
    return { ...def, kamera: def.kamera?.map(k => ({ ...k, pos: [ux + k.pos[0], k.pos[1], uz + k.pos[2]], nez: [ux + k.nez[0], k.nez[1], uz + k.nez[2]] })),
      sorok: (def.sorok || []).map(s => ({ ...s, ki: NEV[s.ki] ?? null, id: s.ki })), takar: { pos: [ux + 2, uz + 6], r: 34 } };
  }
  _erdeszlakBe() {
    const J = this.J; this._udvar();
    if (J.jarmuvek?.vezet) J.jarmuvek.kiszall(true);
    const [jx, jz] = this._ux(4.4, 8.2), [fx, fz] = this._ux(1.9, 8.6);
    this.T.hetfo._nez(jx, jz, fx, fz, 1.55);
    this._napl('atv+feri');
    this.atv.indit(this._relDef(ATV_FERI), {
      sajat: [...Object.values(this.fig).map(f => f.obj), ...Object.values(this.kellek), ...this.kutyak.map(k => k.K.obj)].filter(Boolean),
      esemeny: e => { if (e.mit === 'kutyakUgat') for (const k of this.kutyak) k.ugatT = 2.5; },
      beszel: (ki, anim, be) => this._beszel(ki, anim, be),
      vege: () => { this._napl('atv-feri', true); this.T.hetfo._nez(jx, jz, jx + 6, jz + 1, 1.6); this._kov(); },
    });
  }

  // ================================================================ 3. a hajtás
  _vadaszatBe() {
    const H = this.H;
    this._udvar(); this._vadaszok(); this._puskaVissza();
    if (H.fazis === 'hajtas' || H.fazis === 'vissza') { this._hajtasIndit(true); return; }
    H.fazis = 'szamol'; this.szamolT = H6.szamol; this.szamolSor = {};
    this.nyom = []; this.nyomT = 0;
    HAJTOK.forEach((id, i) => { const V = this.v[id]; if (V) { V.cel = this._ux(8 + i * 0.2, -2 + i * 2.2); V.all = 'var'; } });
    for (const id of ['feri', 'gyuri']) {   // a platós mellé (a vezetőoldali ajtóhoz és a plató végéhez), nem bele
      const V = this.v[id]; if (!V) continue; const [px, pz] = HH.nyiva, ry = HH.nyivaRy, c = Math.cos(ry), s = Math.sin(ry);
      const [lx, lz] = id === 'feri' ? [-2.2, 0.9] : [-2.0, -1.6]; V.cel = [px + lx * c + lz * s, pz - lx * s + lz * c]; V.all = 'var'; }
    this._cetliMutat(5);
    this._napl('szamol+', true);
  }
  _vadaszok() {
    for (const id of [...HAJTOK, 'feri', 'gyuri', 'doki']) {
      if (this.v[id] || !this.fig[id]) continue;
      const szerep = HAJTOK.includes(id) ? 'hajto' : id === 'doki' ? 'or' : 'les';
      const V = new Vadasz(this, id, szerep, this.fig[id]);
      if (this.H.ki[id]) V.kiesett = this.H.ki[id];
      if (id === 'doki') V.all = 'or';
      this.v[id] = V;
    }
  }
  _hajtasIndit(csendben = false) {
    const H = this.H, J = this.J;
    if (H.fazis !== 'vissza') H.fazis = 'hajtas';
    this.hajtasT = 0;
    q('.sz-szamol').classList.remove('be');
    const offs = { dezso: -24, pityu: -10, jani: 11, laci: 25 };
    for (const id of HAJTOK) {
      const V = this.v[id]; if (!V || V.kiesett) continue;
      const o = offs[id], lane = [];
      for (let s = -6; s <= 200; s += 13) lane.push(sn(s, o + Math.sin(s * 0.05 + o) * 3));
      lane.push(sn(214, -28 + o * 0.55)); lane.push(sn(226, -28 + o * 0.5));
      V.lane = lane; V.li = 0; V.all = 'hajt'; V.gyanu = 0; V.inger = null;
      if (csendben) { const [x, z] = lane[lane.length - 1]; V.f.obj.position.set(x, this._talaj(x, z), z); V.li = lane.length; V.all = 'vege'; }
    }
    for (const [id, li] of [['feri', 0], ['gyuri', 1]]) {
      const V = this.v[id]; if (!V || V.kiesett) continue;
      const [lx, lz, ry] = HH.les[li], fent = this._lesFent(li);
      V.f.obj.position.set(lx, fent, lz); V.yFix = fent; V.a.yaw = ry; V.f.obj.rotation.y = ry; V.all = 'les'; V.scan0 = ry; V.scanT = 0;
    }
    const pl = this.kellek.platos; if (pl) { const x = -606, z = -694; pl.position.set(x, this._talaj(x, z), z); pl.rotation.y = 2.6; if (this.autoUtk) J.V.utk.torol(this.autoUtk); this.autoUtk = J.V.utk.obb(x, z, 2.0, 4.8, 2.6); }
    const D = this.v.doki; if (D && !D.kiesett) D.all = 'or';
    for (const k of this.kutyak) if (k.szerep === 'vadasz' && k.all !== 'alszik') { k.all = 'nyom'; k.ti = 0; }
    if (!csendben) { this._mond('feri', SZAMOL_SOROK.indul.szoveg, 3.6); J.hang?.play?.('kutya', { pos: this.kutyak[0]?.K.obj, vol: 0.9 }); }
    this._napl('hajtas+', true);
  }
  _lesFent(i) { const [x, z] = HH.les[i]; return this.J.V.anchors?.['szombat:les' + (i + 1)]?.position.y ?? (this._talaj(x, z) + H6.les.magas + 0.05); }
  _vadaszat(dt) {
    const H = this.H;
    if (H.kudarc) return;
    if (H.fazis === 'szamol') {
      this.szamolT -= dt;
      const el = q('.sz-szamol'); el.classList.add('be'); el.querySelector('span').textContent = String(Math.min(H6.szamol, Math.floor(H6.szamol - this.szamolT)));
      for (const s of SZAMOL_SOROK.lista) if (!this.szamolSor[s.id] && H6.szamol - this.szamolT >= s.t) { this.szamolSor[s.id] = true; this._mond('feri', s.szoveg, 3.2); }
      this._nyomRogzit(dt);
      if (this.szamolT <= 0) this._hajtasIndit();
      return;
    }
    this.hajtasT = (this.hajtasT || 0) + dt;
    this._nyomRogzit(dt);
    this._kutyakLep(dt);
    this._aiLep(dt);
    this._lakatLep(dt);
    if (H.fazis === 'hajtas') {
      const hajtok = HAJTOK.map(id => this.v[id]).filter(V => V && V.aktiv());
      if (hajtok.length && hajtok.every(V => V.all === 'vege')) {
        H.fazis = 'vissza'; this._mond('feri', VADASZ_SOROK.feri[1].szoveg, 3.6); this._napl('vissza', false);
        for (const V of hajtok) { V.lane = V.lane.slice().reverse(); V.li = 1; V.all = 'hajt'; V.megyT = rnd(...VH.hajtoMegy) / VH.hajtoSeb; }
      }
    }
  }
  _nyomRogzit(dt) {
    this.nyomT = (this.nyomT || 0) - dt; if (this.nyomT > 0) return;
    this.nyomT = H6.kutya.nyomLepes;
    const p = this.J.jatekosPoz(), u = this.nyom[this.nyom.length - 1];
    if (u && Math.hypot(u.x - p.x, u.z - p.z) < 0.6) { u.t = this.ora; return; }
    this.nyom.push({ x: p.x, z: p.z, t: this.ora }); if (this.nyom.length > 600) this.nyom.shift();
  }

  // ---------------------------------------------------------------- a játékos: guggolás, zaj, láthatóság
  _jatekos(dt) {
    const J = this.J, P = J.jatekos, L = this.L;
    const vadL = L && (L.id === 'vadaszat' || L.id === 'feri');
    if (!vadL || J.jarmuvek?.vezet || this.pinceObj?.bent) this.gug = false;
    const p = P.pos;
    if (!this.pPrev) this.pPrev = p.clone();
    if (this.gug && dt > 0) {
      const dx = p.x - this.pPrev.x, dz = p.z - this.pPrev.z, d = Math.hypot(dx, dz), max = H6.guggol.seb * dt;
      if (d > max && d < 5) { p.x = this.pPrev.x + dx * max / d; p.z = this.pPrev.z + dz * max / d; if (P.foldon) p.y = J.V.talaj(p.x, p.z); }
    }
    const seb = dt > 0 ? Math.min(12, Math.hypot(p.x - this.pPrev.x, p.z - this.pPrev.z) / dt) : 0;
    this.seb = (this.seb || 0) + (seb - (this.seb || 0)) * Math.min(1, dt * 8);
    this.pPrev.copy(p);
    this.gugK += ((this.gug ? 1 : 0) - this.gugK) * Math.min(1, dt * 10);
    if (this.gugK > 0.01) { const d = H6.guggol.szem * easeInOut(this.gugK); J.camera.position.y -= d; if (J.kezek?.g) J.kezek.g.position.y -= d; }
    this._puskaLep(dt);
    if (!vadL || this.pinceObj?.bent) return;
    this.lepT = (this.lepT || 0) - dt;
    if (this.lepT <= 0 && !J.jarmuvek?.vezet) {
      this.lepT = 0.3;
      const r = this.gug ? H6.zaj.guggol : this.seb > 5.2 ? H6.zaj.fut : this.seb > 0.6 ? H6.zaj.setal : 0;
      if (r > 0) this._zaj(p.x, p.z, r, 'lepes');
      if (!this.gug && this.seb > 0.6) for (const f of this.fed) if (f.tip === 'rozse' && Math.hypot(p.x - f.x, p.z - f.z) < f.r && (this.agT || 0) < this.ora) {
        this.agT = this.ora + 0.9; this._zaj(p.x, p.z, H6.zaj.ag, 'ag');
        J.eroszak?.hangok.play('suhog', null, { rate: 0.55, vol: 0.9 });
        this._napl('ag', true);
      }
    }
  }
  _bokorban(x, z) { for (const f of this.fed) if (f.tip === 'bokor' && Math.hypot(x - f.x, z - f.z) < f.r * 0.92) return f; return null; }
  _horhosMely(x, z) {
    const s = (x - HX.ax) * HX.ux + (z - HX.az) * HX.uz, n = (x - HX.ax) * HX.nx + (z - HX.az) * HX.nz;
    if (s < 10 || s > HX.L - 10 || Math.abs(n) > 5) return 0;
    const V = this.J.V, y = V.talaj(x, z), [lx, lz] = sn(s, n - 8), [rx, rz] = sn(s, n + 8);
    return Math.max(0, Math.min(V.talaj(lx, lz), V.talaj(rx, rz)) - y);
  }
  _jatekosVis() {
    const p = this.J.jatekosPoz();
    if (this.pinceObj?.bent) return 0;
    if (this.lesen) return this.gug ? 0 : 0.6;
    const LH = H6.lathatosag, b = this._bokorban(p.x, p.z);
    let v = b ? (this.gug ? LH.bokorGuggol : LH.bokor) : this.gug ? LH.guggol : 1;
    if (this._horhosMely(p.x, p.z) > 2) v *= LH.horhosLe;
    if (this.seb > 5.2) v *= LH.fut;
    return v;
  }
  _zaj(x, z, r, tip) { this.zajok.push({ x, z, r, tip }); }
  /** Látóvonal: a domborzat (a horhos fala), a fedezékek és a fatörzsek, falak takarnak. */
  _rala(e, c) {
    const V = this.J.V, dx = c.x - e.x, dy = c.y - e.y, dz = c.z - e.z, d = Math.hypot(dx, dz);
    if (d < 0.5) return true;
    const n = Math.ceil(d / 1.4);
    for (let i = 1; i < n; i++) {
      const t = i / n, x = e.x + dx * t, z = e.z + dz * t, y = e.y + dy * t, g = V.talaj(x, z);
      if (g > y - 0.05) return false;
      if (d * t > 1.2 && d * (1 - t) > 1.2 && i % 2 === 0) { const u = V.utk.inside(x, z, 0); if (u && (u.h ?? 99) > y - g) return false; }
    }
    for (const f of this.fed) {
      if (f.h <= 0) continue;
      const fx = f.x - e.x, fz = f.z - e.z, t = Math.max(0, Math.min(1, (fx * dx + fz * dz) / (d * d)));
      const px = e.x + dx * t - f.x, pz = e.z + dz * t - f.z;
      if (px * px + pz * pz > f.r * f.r * 0.7) continue;
      if (Math.hypot(c.x - f.x, c.z - f.z) < f.r * 0.92 || Math.hypot(e.x - f.x, e.z - f.z) < f.r) continue;
      if (e.y + dy * t < V.talaj(f.x, f.z) + f.h) return false;
    }
    return true;
  }

  // ---------------------------------------------------------------- a vadászok léptetése
  _aiLep(dt) {
    const J = this.J, p = J.jatekosPoz(), cel = new THREE.Vector3(p.x, p.y + (this.gug ? 1.0 : 1.5), p.z);
    const vis = this._jatekosVis(), Hd = this.H;
    // az előző képkocka óta keletkezett zajok (a kő landolása, a lövés a ciklus után jön: a következő képkockán hallják)
    const Z = this.zajok; this.zajok = [];
    for (const V of Object.values(this.v)) {
      if (!V.aktiv()) { this._kiesettLep(V, dt); continue; }
      V.percT -= dt;
      if (V.percT <= 0) {
        V.percT = 0.1;
        const e = V.szem(new THREE.Vector3()), d = Math.hypot(cel.x - e.x, cel.z - e.z);
        const rng = (V.yFix != null ? (V.id === 'feri' ? VH.feriLatTav : VH.lesLatTav) : VH.latTav) * V.lat * (V.alszik ? 0 : 1);
        let latja = false, w = 0;
        if (d < rng && vis > 0.01) {
          const da = Math.abs(szog(Math.atan2(cel.x - e.x, cel.z - e.z) - V.a.yaw)) / DEG;
          w = da < VH.fov ? 1 : da < VH.perifer ? VH.periferSuly : 0;
          if (w > 0 && this._rala(e, cel)) latja = true;
        }
        // mély fedezékben (guggolva a bokorban) csak közelről vesznek észre: a halvány jel nem tölti a gyanút
        if (latja && vis * w < VH.rejtKuszob && d > VH.rejtTav) latja = false;
        V.latja = latja; V.vis = latja ? vis * w : 0;
        if (latja) {
          V.latT = 0; V.utolso = { x: p.x, z: p.z };
          const k = Math.pow(Math.max(0, 1 - d / rng), 0.6);
          if (d < VH.kozelAzonnal && w === 1 && vis > 0.1) V.gyanu = 1.05;
          else V.gyanu = Math.min(1.1, V.gyanu + VH.gyanuSeb * V.vis * (0.35 + k) * 0.1 * (V.all === 'keres' || V.all === 'riado' ? 1.4 : 1) * (Hd.fazis === 'vissza' ? 1.3 : 1));
          V.inger = { x: p.x, z: p.z };
        } else V.latT += 0.1;
      }
      for (const z of Z) {
        const d = Math.hypot(z.x - V.pos.x, z.z - V.pos.z), r = z.r * V.hall * (V.alszik ? 0.3 : 1);
        if (d > r) continue;
        if (z.tip === 'puska') { this._riaszt(V, z.x, z.z); continue; }
        const add = { lepes: 0.08, ag: 0.42, ko: 0.55, kobokor: 0.78, kutya: 0.75, lakat: 0.5, kialt: 0.8 }[z.tip] ?? 0.3;
        V.gyanu = Math.min(V.all === 'riado' ? 1.1 : 0.98, V.gyanu + add * (1 - d / r * 0.5));
        // zörög a bokor: aki épp benne áll, megdermed és körülnéz (nem mozdul); a közeli többi hajtó vadat sejt benne,
        // és odafordul célozni (ebből lesz a vadászbaleset)
        if (z.tip === 'kobokor' && d < 3.6) { V.gyanu = Math.max(V.gyanu, VH.dermedGyanu); V.inger = { x: V.pos.x + rnd(-6, 6), z: V.pos.z + rnd(-6, 6) }; if (V.yFix == null && V.szerep === 'hajto') this._allit(V, 'gyanu'); continue; }
        if (z.tip === 'kobokor' && d < r * 0.8) V.gyanu = Math.max(V.gyanu, VH.kobokorGyanu);
        V.inger = z.tip === 'kobokor' ? { x: z.x, z: z.z } : { x: z.x + rnd(-1.5, 1.5), z: z.z + rnd(-1.5, 1.5) };
        if (V.alszik && V.gyanu > VH.gyanuKuszob) { V.alszik = false; V.dokiT = rnd(18, 26); }
      }
      this._vadaszAll(V, dt, p);
    }
    this._balesetNez(dt);
  }
  _riaszt(V, x, z) {
    if (!V.aktiv()) return;
    V.inger = { x, z }; V.gyanu = Math.max(V.gyanu, 0.97); V.alszik = false;
    if (V.yFix != null) { V.a.yaw = Math.atan2(x - V.pos.x, z - V.pos.z); return; }
    if (V.all !== 'riado') { this._allit(V, 'keres'); V.keres.fut = true; }
  }
  _allit(V, all) {
    const elotte = V.all; V.all = all; V.allT = 0;
    if (all === 'keres') V.keres = { pontok: [[V.inger?.x ?? V.pos.x, V.inger?.z ?? V.pos.z]], i: 0, t: 0, fut: false };
    if (all === 'riado') { V.celzT = VH.celzMp; this.H.riado++; this._bark(V, 'riado', true); this._napl('riado:' + V.id, false); this._riasztMind(V); }
    if (all === 'gyanu' && elotte !== 'keres') this._bark(V, V.id === 'doki' && this.kutyaUgatT > this.ora ? 'kennel' : 'gyanu');
    if (all === 'keres' && elotte === 'gyanu') this._bark(V, 'keres');
  }
  _riasztMind(V) {
    const u = V.utolso || V.inger; if (!u) return;
    for (const W of Object.values(this.v)) {
      if (W === V || !W.aktiv() || W.all === 'riado') continue;
      if (Math.hypot(W.pos.x - V.pos.x, W.pos.z - V.pos.z) > VH.riasztTav * W.hall) continue;
      W.inger = { x: u.x, z: u.z }; W.gyanu = Math.max(W.gyanu, 0.85); W.alszik = false;
      if (W.yFix == null) { this._allit(W, 'keres'); W.keres.fut = true; } else W.a.yaw = Math.atan2(u.x - W.pos.x, u.z - W.pos.z);
    }
  }
  _bark(V, mit, mindenkepp = false) {
    if (!mindenkepp && (V.barkT > 0 || this.ora < (this.barkKozos || 0))) return;
    const L = (VADASZ_SOROK[mit] || []).filter(s => s.ki === '*' || s.ki === V.id); if (!L.length) return;
    this.barkUtolso ||= [];
    const jo = L.filter(s => !this.barkUtolso.includes(s.id)), lista = jo.length ? jo : L, s = lista[(Math.random() * lista.length) | 0];
    if (tav(this.J.jatekosPoz(), V.pos.x, V.pos.z) > 48 && !mindenkepp) return;
    this.barkUtolso.push(s.id); if (this.barkUtolso.length > 6) this.barkUtolso.shift();
    sor(NEV[V.id], s.szoveg, 3.0); V.barkT = rnd(9, 16); this.barkKozos = this.ora + 3.4; this.bark = (this.bark || 0) + 1;
  }
  _alap(V) { return V.yFix != null ? 'les' : V.szerep === 'or' ? 'or' : V.lane ? 'hajt' : 'var'; }
  _vadaszAll(V, dt, p) {
    V.allT += dt; V.barkT -= dt;
    const fokSeb = V.yFix != null ? 1.6 : 3.2;
    let v = 0, yawCel = V.a.yaw;
    if (!V.latja) V.gyanu = Math.max(0, V.gyanu - VH.felejt * dt * (V.all === 'keres' ? 0.45 : V.all === 'riado' ? 0.3 : 1));
    if (V.all !== 'riado' && V.gyanu >= 1 && V.latja) this._allit(V, 'riado');
    else if (['hajt', 'les', 'or', 'vege'].includes(V.all) && V.gyanu >= VH.gyanuKuszob && V.inger) this._allit(V, 'gyanu');
    switch (V.all) {
      case 'var': if (V.cel) { const d = Math.hypot(V.cel[0] - V.pos.x, V.cel[1] - V.pos.z); if (d > 0.5) { v = 1.3; yawCel = Math.atan2(V.cel[0] - V.pos.x, V.cel[1] - V.pos.z); } else { V.cel = null; if (V.visszaUl) { V.visszaUl = false; V.all = 'or'; V.a.yaw = 0.12; V.f.obj.rotation.y = 0.12; V.f.ultet(); } } } break;
      case 'hajt': {
        if (!V.lane || V.li >= V.lane.length) { V.all = 'vege'; break; }
        const [tx, tz] = V.lane[V.li], d = Math.hypot(tx - V.pos.x, tz - V.pos.z);
        if (d < 1.5) { V.li++; break; }
        V.megyT -= dt;
        if (V.megyT <= 0) {
          if (!V.scanT) { V.scanT = rnd(...VH.hajtoAll); V.scanDur = V.scanT; V.scan0 = V.a.yaw; }
          V.scanT = Math.max(0.0001, V.scanT - dt);
          yawCel = V.scan0 + Math.sin((1 - V.scanT / V.scanDur) * Math.PI * 2) * 1.0;
          if (V.scanT <= 0.001) { V.scanT = 0; V.megyT = rnd(...VH.hajtoMegy) / VH.hajtoSeb; }
          if (V.barkT <= 0 && Math.random() < dt * 0.4) this._bark(V, 'hajt');
        } else { v = VH.hajtoSeb; yawCel = Math.atan2(tx - V.pos.x, tz - V.pos.z); }
        break;
      }
      case 'vege': { const [cx, cz] = HH.tisztas; yawCel = Math.atan2(V.pos.x - cx, V.pos.z - cz); break; }
      case 'les': V.scanT += dt; yawCel = V.scan0 + Math.sin(V.scanT * 0.35) * 0.8; break;
      case 'or': {
        V.dokiT -= dt;
        if (V.dokiT <= 0) { V.alszik = !V.alszik; V.dokiT = V.alszik ? rnd(14, 19) : rnd(20, 27); if (V.alszik) this._bark(V, 'doki'); }
        break;
      }
      case 'gyanu': {
        const I = V.inger; if (I) yawCel = Math.atan2(I.x - V.pos.x, I.z - V.pos.z);
        if (V.gyanu >= VH.keresKuszob) { if (V.yFix == null) this._allit(V, 'keres'); }
        else if (V.gyanu < 0.12) { V.all = this._alap(V); if (Math.random() < 0.5) this._bark(V, 'elveszit'); }
        break;
      }
      case 'keres': {
        if (V.yFix != null) { const I = V.inger; if (I) yawCel = Math.atan2(I.x - V.pos.x, I.z - V.pos.z); if (V.allT > VH.keresMp && V.gyanu < 0.5) { V.all = 'les'; V.scan0 = V.a.yaw; V.scanT = 0; } break; }
        if (V.f.ul) { V.f.ul = false; V.f.alapKlip = 'all'; V.f.sz.anim('all'); }
        const K = V.keres; K.t += dt;
        if (V.inger && K.i === 0 && Math.hypot(V.inger.x - K.pontok[0][0], V.inger.z - K.pontok[0][1]) > 3) K.pontok[0] = [V.inger.x, V.inger.z];
        const pt = K.pontok[K.i];
        if (pt) {
          const d = Math.hypot(pt[0] - V.pos.x, pt[1] - V.pos.z);
          if (d > 1.4) { v = K.fut ? VH.futSeb : VH.keresSeb; yawCel = Math.atan2(pt[0] - V.pos.x, pt[1] - V.pos.z); }
          else {
            K.nez = (K.nez || 0) + dt; yawCel = V.a.yaw + Math.sin(K.nez * 1.6) * 0.5;
            if (K.nez > 2.6) { K.nez = 0; K.i++; K.fut = false; if (K.pontok.length < VH.keresPont) { const a = Math.random() * 6.28, r = rnd(3, 7); K.pontok.push([pt[0] + Math.cos(a) * r, pt[1] + Math.sin(a) * r]); } }
          }
        }
        if (K.t > VH.keresMp + (K.fut ? 6 : 0) || K.i >= K.pontok.length) {
          if (V.gyanu < 0.55) { this._bark(V, 'elveszit'); this._visszaFeladat(V); }
          else { K.t = VH.keresMp * 0.5; K.i = Math.max(0, K.pontok.length - 1); }
        }
        break;
      }
      case 'riado': {
        const u = V.utolso; if (u) yawCel = Math.atan2(u.x - V.pos.x, u.z - V.pos.z);
        if (V.f.ul && V.yFix == null) { V.f.ul = false; V.f.alapKlip = 'all'; V.f.sz.anim('all_feszes'); }
        if (V.latja) {
          V.celzT -= dt;
          this._villan(V, V.celzT > 0 ? 1 - V.celzT / VH.celzMp : 0);
          if (V.celzT <= 0) { this._lo(V, p); V.celzT = VH.lovesKoz; }
          if (V.yFix == null && tav(p, V.pos.x, V.pos.z) > 22) v = VH.keresSeb;
        } else {
          this._villan(V, 0);
          if (V.latT > VH.elveszitMp) { V.gyanu = 0.9; this._allit(V, 'keres'); V.keres.fut = true; this._napl('elrejt', true); }
        }
        break;
      }
    }
    if (V.yFix != null) { V.a.yaw += Math.max(-fokSeb * dt, Math.min(fokSeb * dt, szog(yawCel - V.a.yaw))); V.f.obj.rotation.y = V.a.yaw; V.f.obj.position.y = V.yFix; V.a.v = 0; }
    else if (!V.f.ul) lepes(this.J.V, V.a, dt, yawCel, v, fokSeb);
    if (!V.f.ul) {
      if (V.a.v > 0.08) V.f.sz.halad(V.a.v);
      else { const anim = ['riado', 'gyanu', 'keres'].includes(V.all) ? 'all_feszes' : 'all'; if (V.f.sz.aktNev !== anim && V.f.sz.aktNev !== 'beszel') V.f.sz.anim(anim, { atmenet: 0.25 }); }
    } else if (V.f.sz.aktNev !== 'ul' && V.f.sz.aktNev !== 'ul_beszel') V.f.sz.anim('ul');
    const nez = ['gyanu', 'keres', 'riado'].includes(V.all) ? (V.latja && V.utolso ? new THREE.Vector3(V.utolso.x, p.y + 1.4, V.utolso.z) : V.inger ? new THREE.Vector3(V.inger.x, this._talaj(V.inger.x, V.inger.z) + 1.0, V.inger.z) : null) : null;
    V.f.nez(nez);
  }
  _visszaFeladat(V) {
    V.keres = null; V.gyanu = Math.min(V.gyanu, 0.2);
    if (V.szerep === 'or') { const [ax, az] = HH.asztal; V.all = 'var'; V.cel = [ax + 0.1, az - 0.78]; V.visszaUl = true; return; }
    if (!V.lane) { V.all = 'var'; return; }
    let bi = V.li, bd = 1e9; for (let i = Math.max(0, V.li - 2); i < V.lane.length; i++) { const d = Math.hypot(V.lane[i][0] - V.pos.x, V.lane[i][1] - V.pos.z); if (d < bd) { bd = d; bi = i; } }
    V.li = bi; V.all = 'hajt'; V.megyT = rnd(...VH.hajtoMegy) / VH.hajtoSeb;
  }
  /** A távcső villanása (a célzás jele). */
  _villan(V, k) {
    if (!V.villan) { V.villan = new THREE.Sprite(new THREE.SpriteMaterial({ map: csillanTex(), color: 0xfff2c8, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); this.J.scene.add(V.villan); }
    const e = V.szem(_w); V.villan.position.set(e.x + Math.sin(V.a.yaw) * 0.45, e.y - 0.05, e.z + Math.cos(V.a.yaw) * 0.45);
    const o = k > 0 ? (0.35 + 0.65 * Math.abs(Math.sin(this.ora * 22))) * Math.min(1, k * 2) : 0;
    V.villan.material.opacity = o; V.villan.visible = o > 0.01; V.villan.scale.setScalar(0.35 + 0.5 * k);
    if (k > 0 && !V.kattant) { V.kattant = true; this.J.fegyver?.hangok?.play('kattan', V.pos.clone()); }
    if (k === 0) V.kattant = false;
  }
  _lo(V, p) {
    const J = this.J, e = V.szem(new THREE.Vector3()), d = Math.hypot(p.x - e.x, p.z - e.z);
    J.fegyver?.hangok?.play('soretes', e.clone());
    const fl = new THREE.PointLight(0xffc070, 6, 9, 2); fl.position.set(e.x + Math.sin(V.a.yaw) * 0.8, e.y - 0.1, e.z + Math.cos(V.a.yaw) * 0.8); J.scene.add(fl);
    setTimeout(() => fl.removeFromParent(), 70);
    let esely = THREE.MathUtils.lerp(VH.talalatKozel, VH.talalatMessze, Math.min(1, d / VH.talalatTav));
    if (this.seb > 4) esely *= 0.7;
    if (this.gug) esely *= 0.75;
    if (this.lesen && this.gug) esely = 0;
    const Er = J.eroszak;
    if (Math.random() < esely && Er) { Er._jatekosKap(Er._F(V.f.obj) || { obj: V.f.obj }, V.id === 'feri' ? VH.feriSebzes : VH.sebzes); this._napl('kap:' + V.id, false); }
    else { const a = Math.atan2(p.x - e.x, p.z - e.z) + rnd(-0.12, 0.12), r = d + rnd(-1.5, 0.5), x = e.x + Math.sin(a) * r, z = e.z + Math.cos(a) * r;
      J.csiny?.hat?.pamacsok?.(new THREE.Vector3(x, this._talaj(x, z) + 0.15, z), 4, 0x7a6a52, { r: 0.35, fel: 0.6, mp: 1.2, alfa: 0.4, seb: 0.6 }); }
    this._zaj(e.x, e.z, 140, 'kialt');
  }
  _kiesettLep(V, dt) {
    V.jel.classList.remove('be'); if (V.villan) V.villan.visible = false;
    if (!V.f.obj.parent || V.kiesett === 'halott' || this.harcos.has(V.f)) return;
    const h = this.J.eroszak?.hp(V.f.obj);
    if (h?.ki === 'halott') return;
    if (h?.ki && h.ki !== 'felall') return;
    if (!V.ulve) { V.ulve = true; V.f.alapKlip = 'all_feszes'; V.f.sz.anim('all_feszes', { atmenet: 0.4 }); }   // áll, megszeppenve (az ülő klip ülőke nélkül a levegőben ülne, guggolásban a hátipuska lebeg)
  }
  /** Két vadász ugyanarra a bokorra: az egyik meglövi a másikat. */
  _balesetNez(dt) {
    // A (a gyanakvó hajtó) a bokrot nézi, ahonnan a zörgést hallotta; B (bármelyik hajtó) épp abban a bokorban áll:
    // ha A elég sokáig célozza a bokrot, belelő — és B-t találja. (Kovács bácsi: „az egyik mindig a másik”.)
    const hajtok = Object.values(this.v).filter(V => V.aktiv() && V.szerep === 'hajto');
    const L = hajtok.filter(V => (V.all === 'keres' || V.all === 'gyanu') && V.gyanu > 0.5 && V.inger);
    const celoz = new Set();
    for (const A of L) for (const B of hajtok) {
      if (A === B) continue;
      const dAB = Math.hypot(A.pos.x - B.pos.x, A.pos.z - B.pos.z); if (dAB > 18 || dAB < 3) continue;
      const bok = this.fed.find(f => f.tip === 'bokor' && Math.hypot(B.pos.x - f.x, B.pos.z - f.z) < f.r + 1.6); if (!bok) continue;
      if (Math.hypot(A.inger.x - bok.x, A.inger.z - bok.z) > bok.r + 2.5) continue;
      if (Math.abs(szog(Math.atan2(B.pos.x - A.pos.x, B.pos.z - A.pos.z) - A.a.yaw)) / DEG > VH.fov) continue;
      celoz.add(A); A.bokorT += dt;
      this._villan(A, Math.min(1, A.bokorT / VH.balesetMp));
      if (A.bokorT > VH.balesetMp) { this._villan(A, 0); this._baleset(A, B); return; }
    }
    for (const A of hajtok) if (!celoz.has(A) && A.bokorT > 0) { A.bokorT = Math.max(0, A.bokorT - dt); if (A.all !== 'riado') this._villan(A, 0); }
  }
  _baleset(A, B) {
    const J = this.J, Er = J.eroszak, H = this.H;
    A.a.yaw = Math.atan2(B.pos.x - A.pos.x, B.pos.z - A.pos.z); A.f.obj.rotation.y = A.a.yaw;
    J.fegyver?.hangok?.play('soretes', A.pos.clone());
    { const e = A.szem(new THREE.Vector3()), fl = new THREE.PointLight(0xffc070, 7, 10, 2); fl.position.set(e.x + Math.sin(A.a.yaw) * 0.8, e.y - 0.1, e.z + Math.cos(A.a.yaw) * 0.8); J.scene.add(fl); setTimeout(() => fl.removeFromParent(), 80);
      J.csiny?.hat?.pamacsok?.(fl.position.clone(), 6, 0xb8b0a0, { r: 0.25, fel: 0.4, mp: 1.6, alfa: 0.45, seb: 0.5 });
      const bp = B.pos; J.csiny?.hat?.pamacsok?.(new THREE.Vector3(bp.x, this._talaj(bp.x, bp.z) + 0.9, bp.z), 8, 0x5a7a3a, { r: 0.3, fel: 0.8, mp: 1.0, alfa: 0.6, seb: 1.2 }); }
    const F = Er?._F(B.f.obj);
    if (F) Er.serul(F, { sebz: 999, fegyver: 'okol', tipus: 'kozelharc', tompa: true, irany: new THREE.Vector3(B.pos.x - A.pos.x, 0, B.pos.z - A.pos.z).normalize(), zona: 'test', tamado: Er._F(A.f.obj), loki: 1.2, stop: 0.05, ver: 0.35, ledont: true });
    B.kiesett = 'baleset'; H.ki[B.id] = 'baleset'; A.kiesett = 'szegyen'; H.ki[A.id] = 'szegyen'; H.baleset++;
    const lovo = VADASZ_SOROK.baleset.filter(s => s.ki === 'lovo'), aldozat = VADASZ_SOROK.baleset.find(s => s.ki === 'aldozat');
    sor(NEV[A.id], lovo[0].szoveg, 3.2);
    this._utan(3.4, () => sor(NEV[B.id], aldozat.szoveg, 3.4));
    this._utan(7.0, () => sor(NEV[A.id], lovo[1].szoveg, 3.4));
    this._zaj(A.pos.x, A.pos.z, 140, 'kialt');
    A.f.sz.anim('all_feszes', { atmenet: 0.4 }); A.f.alapKlip = 'all_feszes'; A.ulve = true;
    J.felirat('VADÁSZBALESET', `${NEV[A.id]} meglőtte ${NEV[B.id]} vadásztársát. Sörét a fenekébe. Mindketten kiestek a hajtásból.`, 4.5);
    this._napl('baleset', true);
  }

  // ---------------------------------------------------------------- a kutyák
  _kutyakLep(dt) {
    const J = this.J, p = J.jatekosPoz(), KU = H6.kutya;
    for (const k of this.kutyak) {
      const o = k.K.obj.position;
      k.hangT -= dt; k.ugatT -= dt;
      if (!['alszik', 'eszik', 'csal'].includes(k.all)) {
        const kb = this.repulo.find(r => r.tip === 'kolbasz' && r.lent && !r.foglalt && Math.hypot(r.o.position.x - o.x, r.o.position.z - o.z) < (k.szerep === 'kennel' ? 7 : KU.csalTav));
        if (kb) { kb.foglalt = k; k.all = 'csal'; k.cel = kb; this._napl('kutyaCsal:' + k.id, true); }
      }
      let v = 0, yaw = k.a.yaw, poz = {};
      const lat = (y = 1.2) => this._rala(new THREE.Vector3(o.x, this._talaj(o.x, o.z) + 0.6, o.z), new THREE.Vector3(p.x, p.y + y, p.z));
      switch (k.all) {
        case 'ul': poz = { ul: 1 }; break;
        case 'kennel': {
          poz = { fek: 0.6 };
          const d = tav(p, o.x, o.z);
          if (d < KU.kennelTav && !this.pinceObj?.bent && lat()) { k.ugatT = 1.5; yaw = Math.atan2(p.x - o.x, p.z - o.z); }
          if (k.ugatT > 0) { poz = { ugat: 1, figyel: 1 }; this._kutyaUgat(k, d); }
          break;
        }
        case 'nyom': {
          let N = this.nyom[k.ti];
          while (N && Math.hypot(N.x - o.x, N.z - o.z) < 1.6 && k.ti < this.nyom.length - 1) { k.ti++; N = this.nyom[k.ti]; }
          const d = tav(p, o.x, o.z);
          if (N && this.ora - N.t > KU.nyomKor) { k.all = 'elveszit'; k.t = 6; break; }
          if (d < KU.ugatTav && lat(1.0)) { k.all = 'ugat'; this._napl('kutyaTalal:' + k.id, false); break; }
          if (N) { v = KU.nyomSeb; yaw = Math.atan2(N.x - o.x, N.z - o.z); poz = { fejLe: 1 }; }
          break;
        }
        case 'ugat': {
          const d = tav(p, o.x, o.z); yaw = Math.atan2(p.x - o.x, p.z - o.z);
          if (d > 12) { k.all = 'nyom'; k.ti = Math.max(0, this.nyom.length - 8); break; }
          if (d > 4) v = 2.4;
          poz = { ugat: 1, figyel: 1 }; this._kutyaUgat(k, d);
          break;
        }
        case 'elveszit': {
          k.t -= dt; poz = { fejLe: 1 }; v = 0.8; yaw += Math.sin(this.ora * 1.3 + k.id.length) * 0.05;
          const N = [...this.nyom].reverse().find(n => this.ora - n.t < KU.nyomKor * 0.5 && Math.hypot(n.x - o.x, n.z - o.z) < 10);
          if (N) { k.all = 'nyom'; k.ti = this.nyom.indexOf(N); } else if (k.t <= 0) k.all = 'ul';
          break;
        }
        case 'csal': {
          const r = k.cel; if (!r?.o.parent) { k.all = k.szerep === 'kennel' ? 'kennel' : 'nyom'; break; }
          const d = Math.hypot(r.o.position.x - o.x, r.o.position.z - o.z); yaw = Math.atan2(r.o.position.x - o.x, r.o.position.z - o.z);
          let eszik = d <= 0.7;
          if (!eszik) {
            v = k.szerep === 'kennel' ? 1.6 : 3.4;
            if (k.szerep === 'kennel') { const [kx, kz] = HH.kennel, nx = o.x + Math.sin(yaw) * v * dt, nz = o.z + Math.cos(yaw) * v * dt; if (Math.abs(nx - kx) > 2.0 || Math.abs(nz - kz) > 1.4) { v = 0; eszik = true; } }
          }
          if (eszik) {
            k.all = 'eszik'; k.eszikT = KU.eszikMp; this._napl('kutyaEszik:' + k.id, true);
            if (k.szerep === 'vadasz' && this.v.dezso?.aktiv() && tav(this.v.dezso.pos, o.x, o.z) < 40) this._bark(this.v.dezso, 'kutyaEszik', true);
          }
          poz = { fejLe: 0.4 };
          break;
        }
        case 'eszik': {
          k.eszikT -= dt; poz = { legel: 1 }; k.K.M.csovalas = 1;
          if (k.eszikT <= 0) {
            k.cel?.o.removeFromParent(); this.repulo = this.repulo.filter(r => r !== k.cel);
            k.all = 'alszik'; this.H.kutyak[k.id] = 'jollakott';
            this.J.felirat('JÓLLAKOTT', `${k.id[0].toUpperCase() + k.id.slice(1)} megette a kolbászt, és elaludt. Ma már senkit nem keres.`, 3.4); this._napl('kutyaAlszik:' + k.id, true);
          }
          break;
        }
        case 'alszik': poz = { fek: 1, alszik: 1 }; k.K.M.csovalas = 0.2; break;
      }
      if (k.szerep === 'kennel' && k.all !== 'csal') v = 0;
      lepes(J.V, k.a, dt, yaw, v, 5.5, 0.28);
      k.K.v = k.a.v; k.K.poz(poz); k.K.update(dt);
    }
  }
  _kutyaUgat(k, d) {
    if (k.hangT > 0) return;
    k.hangT = 0.7 + Math.random() * 0.5;
    this.J.hang?.play?.('kutya', { pos: k.K.obj, vol: d < 30 ? 0.8 : 0.5 });
    const o = k.K.obj.position; this._zaj(o.x, o.z, H6.zaj.kutyaUgat, 'kutya');
    this.kutyaUgatT = this.ora + 2;
    if (!k.ugatNaplo || this.ora - k.ugatNaplo > 8) { k.ugatNaplo = this.ora; this._napl('ugat:' + k.id, false); }
  }

  // ---------------------------------------------------------------- dobás: kolbász (G), kő (X)
  _dob(tip) {
    const J = this.J, H = this.H, L = this.L;
    if (!L || !['vadaszat', 'feri'].includes(L.id) || J.jarmuvek?.vezet || this.pinceObj?.bent || J.zarolva) return false;
    if (tip === 'kolbasz' && !(H.kolbasz > 0)) { J.uzen?.('Nincs több kolbász.'); return false; }
    if (tip === 'ko' && this.ora < (this.koT || 0)) return false;
    const cam = J.camera; cam.updateMatrixWorld();
    const o = cam.getWorldPosition(new THREE.Vector3()), d = cam.getWorldDirection(new THREE.Vector3());
    const max = tip === 'ko' ? H6.ko.tav : H6.kolbasz.dobTav;
    let cel = null;
    // a röppálya a talajba vagy egy bokorba fut (a bokorba dobott kő a bokorban marad, és megzörgeti)
    for (let t = 1; t <= max; t += 0.5) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t, g = J.V.talaj(x, z);
      if (y <= g) { cel = new THREE.Vector3(x, g, z); break; }
      if (t > 2.5) { const b = this._bokorban(x, z); if (b && y < g + b.h) { cel = new THREE.Vector3(x, g, z); break; } }
    }
    if (!cel) { const h = Math.hypot(d.x, d.z) || 1, x = o.x + d.x / h * max, z = o.z + d.z / h * max; cel = new THREE.Vector3(x, J.V.talaj(x, z), z); }
    const obj = tip === 'ko' ? ko() : kolbasz(); J.scene.add(obj); this.atv.sajat(obj);
    this.repulo.push({ tip, o: obj, from: o.clone().add(new THREE.Vector3(0, -0.25, 0)), to: cel, t: 0, dur: Math.max(0.35, o.distanceTo(cel) / 15), lent: false });
    if (tip === 'kolbasz') { H.kolbasz--; this._napl('kolbaszDob', true); } else { this.koT = this.ora + H6.ko.hutes; this._napl('koDob', true); }
    J.eroszak?.hangok.play('suhog', null, { rate: 1.3, vol: 0.5 });
    return true;
  }
  _repulok(dt) {
    const R = this.repulo;
    for (let i = R.length - 1; i >= 0; i--) {
      const r = R[i]; if (r.lent) continue;
      r.t += dt; const u = Math.min(1, r.t / r.dur);
      r.o.position.lerpVectors(r.from, r.to, u); r.o.position.y += Math.sin(u * Math.PI) * Math.min(3, r.from.distanceTo(r.to) * 0.18) + 0.04;
      r.o.rotation.x += dt * 9; r.o.rotation.z += dt * 5;
      if (u >= 1) {
        r.lent = true; r.o.rotation.set(0, Math.random() * 6, 0); r.o.position.y = this._talaj(r.to.x, r.to.z) + 0.04;
        if (r.tip === 'ko') { const bok = this._bokorban(r.to.x, r.to.z) || this.fed.find(f => f.tip === 'bokor' && Math.hypot(r.to.x - f.x, r.to.z - f.z) < f.r + 0.8);
          if (bok) { this._zaj(bok.x, bok.z, H6.zaj.ko, 'kobokor'); this.J.eroszak?.hangok.play('suhog', r.to.clone(), { rate: 0.7, vol: 0.8 }); this._napl('koBokor', true); } else this._zaj(r.to.x, r.to.z, H6.zaj.ko, 'ko'); this.J.eroszak?.hangok.play('zuhan', r.to.clone(), { rate: 2.2, vol: 0.5 }); R.splice(i, 1); this._utan(20, () => r.o.removeFromParent()); }
      }
    }
  }

  // ---------------------------------------------------------------- les, golyós, leütés, lakat
  _lesKozel() {
    const p = this.J.jatekosPoz();
    for (let i = 0; i < 3; i++) {
      const [x, z, ry] = HH.les[i], lz = -H6.les.w / 2 - 1.75, fx = x + lz * Math.sin(ry), fz = z + lz * Math.cos(ry);
      if (this.lesen === i + 1) return { i, fel: false, fx, fz };
      if (!this.lesen && Math.hypot(p.x - fx, p.z - fz) < H6.tav.les && p.y < this._talaj(fx, fz) + 1.5) return { i, fel: true, fx, fz };
    }
    return null;
  }
  _les(L) {
    const J = this.J, [x, z, ry] = HH.les[L.i];
    if (L.fel) {
      const ul = L.i === 0 ? this.v.feri : L.i === 1 ? this.v.gyuri : null;
      if (ul && ul.yFix != null && ul.aktiv()) return false;
      J.fade(() => { J.jatekos.hely(x - Math.sin(ry) * 0.3, z - Math.cos(ry) * 0.3, THREE.MathUtils.radToDeg(ry + Math.PI), -4); J.jatekos.pos.y = this._lesFent(L.i); J.jatekos.camY = null; this.lesen = L.i + 1; }, 0.4);
      this._napl('lesFel:' + (L.i + 1), true);
    } else {
      J.fade(() => { J.jatekos.hely(L.fx, L.fz, THREE.MathUtils.radToDeg(ry), 0); J.jatekos.camY = null; this.lesen = 0; this.gug = false; }, 0.4);
      this._napl('lesLe', true);
    }
    return true;
  }
  _puskaVissza() {
    const H = this.H; if (H.puska || this.kellek.lesPuska) return;
    const [x, z, ry] = HH.les[2], g = puska(true), lz = -0.5;
    g.rotation.set(0, ry + Math.PI / 2, Math.PI / 2 - 0.05);
    this.J.scene.add(g); g.position.set(x + lz * Math.sin(ry), this._lesFent(2) + 0.47, z + lz * Math.cos(ry)); this.kellek.lesPuska = g; this.atv.sajat(g);
  }
  _puskaFel() {
    const H = this.H, g = this.kellek.lesPuska; if (!g || H.puska || this.lesen !== 3) return false;
    g.removeFromParent(); delete this.kellek.lesPuska;
    H.puska = true; H.tar = H6.puska.tar; this.J.kezek?.kezbe(null);
    this.J.fegyver?.hangok?.play('csuk');
    this.J.felirat('FERI TARTALÉK GOLYÓSA', 'A tuson bevésve: „Lajos bácsinak, hálával.” Öt töltény. Jobb egér: távcső.', 4.5);
    this._napl('puskaFel', true);
    return true;
  }
  _puskaLep(dt) {
    const J = this.J, H = this.H, kell = H?.puska && !J.jarmuvek?.vezet && !this.pinceObj?.bent && !this.atv.fut && this.L && ['vadaszat', 'feri'].includes(this.L.id);
    if (!kell) { if (this.vm) this._puskaKezbol(); return; }
    if (!this.vm) { this.vm = puska(true); this.vm.traverse(o => { if (o.isMesh) o.castShadow = false; }); J.scene.add(this.vm); this.rug = 0; }
    this.tavK += ((this.tavcso ? 1 : 0) - this.tavK) * Math.min(1, dt * 14);
    this.rug = Math.max(0, (this.rug || 0) - dt * 4);
    const cam = J.camera; cam.updateMatrixWorld();
    const k = easeInOut(this.tavK);
    _v.set(0.2 * (1 - k), -0.21 * (1 - k) - 0.12 * k, -0.42 + this.rug * 0.08).applyMatrix4(cam.matrixWorld); this.vm.position.copy(_v);
    this.vm.quaternion.copy(cam.quaternion); this.vm.rotateY(Math.PI); this.vm.rotateX(-this.rug * 0.25);
    this.vm.visible = this.tavK < 0.6;
    const fov0 = this.fov0 ||= cam.fov;
    if (this.tavK > 0.02) {
      const fov = THREE.MathUtils.lerp(fov0, H6.puska.fov, k); if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
      const tart = this.shift && this.lelegzet > 0;
      this.lelegzet = tart ? this.lelegzet - dt : Math.min(H6.puska.lelegzet, this.lelegzet + dt * 0.6);
      const im = H6.puska.imbolyog * (tart ? 0.15 : 1) * k;
      J.jatekos.yaw += Math.sin(this.ora * 0.9) * im * dt * 6; J.jatekos.pitch += Math.cos(this.ora * 1.3) * im * dt * 5;
    } else if (cam.fov !== fov0) { cam.fov = fov0; cam.updateProjectionMatrix(); }
    q('.sz-tavcso').classList.toggle('be', this.tavK > 0.6);
    if (this.tavK > 0.6) document.getElementById('jelenet')?.classList.remove('be');   // a távcsőbe nem írunk feliratot
  }
  _puskaKezbol() { this.vm?.removeFromParent(); this.vm = null; this._tavcsoKi(); }
  _tavcsoKi() {
    this.tavcso = false; this.tavK = 0; q('.sz-tavcso')?.classList.remove('be');
    if (this.fov0 && this.J.camera.fov !== this.fov0 && !this.atv.fut) { this.J.camera.fov = this.fov0; this.J.camera.updateProjectionMatrix(); }
  }
  /** Lövés a golyóssal: a kamera középpontjából, az erőszak-modul sugarán; a hang az egész erdőnek elárul. */
  lo() {
    const J = this.J, H = this.H; if (!H?.puska || !this.vm) return false;
    if (this.ora < (this.puskaT || 0)) return false;
    if (!(H.tar > 0)) { J.fegyver?.hangok?.play('kattan'); J.uzen?.('Kifogyott. Feri öt töltényt hagyott a lesen.'); return false; }
    H.tar--; H.loves++; this.puskaT = this.ora + H6.puska.ujra; this.rug = 1;
    const cam = J.camera; cam.updateMatrixWorld();
    const o = cam.getWorldPosition(new THREE.Vector3()), d = cam.getWorldDirection(new THREE.Vector3());
    J.fegyver?.hangok?.play('soretes', null); J.razas?.(0.25);
    J.jatekos.pitch = Math.min(1.45, J.jatekos.pitch + 0.045);
    this._utan(0.55, () => J.fegyver?.hangok?.play('csuk'));
    const Er = J.eroszak; let talalt = null;
    const h = Er?.sugar(o, d, H6.puska.tav);
    if (h?.F) {
      let fal = false; for (let t = 2; t < h.t; t += 1.5) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (J.V.talaj(x, z) > y) { fal = true; break; } }
      if (!fal) {
        const r = Er.serul(h.F, { sebz: H6.puska.sebz, fegyver: 'golyos', tipus: 'loves', tompa: false, irany: d.clone(), pont: o.clone().addScaledVector(d, h.t), zona: h.zona, tamado: 'jatekos', loki: 1.4, stop: 0.06, ver: 1.0 });
        talalt = r?.ki || null;
        const el = q('.sz-talalat'); el.classList.remove('be'); void el.offsetWidth; el.classList.add('be');
      }
    }
    const pp = J.jatekosPoz(); this._zaj(pp.x, pp.z, H6.zaj.puska, 'puska');
    if (!this.feriLovesSor && this.v.feri?.aktiv()) { this.feriLovesSor = true; this._utan(1.2, () => this._mond('feri', VADASZ_SOROK.feri[2].szoveg, 3.6)); }
    this._napl('loves' + (talalt ? ':' + talalt : ''), true);
    return true;
  }
  _eger(e, le) {
    const J = this.J, H = this.H;
    if (!H?.puska || !this.vm || J.mod !== 'jatek' || J.zarolva || this.atv.fut) return;
    if (!document.pointerLockElement && !J.TEST) return;
    if (e.button === 2) { this.tavcso = le; e.preventDefault(); e.stopImmediatePropagation(); if (le) this._napl('tavcso', true); return; }
    if (e.button === 0 && le) { e.preventDefault(); e.stopImmediatePropagation(); this.lo(); }
  }
  _leutesCel() {
    const p = this.J.jatekosPoz();
    for (const V of Object.values(this.v)) {
      if (!V.aktiv() || V.yFix != null || V.all === 'riado' || this.H.fazis === 'szamol') continue;
      if (tav(p, V.pos.x, V.pos.z) > H6.leutes.tav) continue;
      const a = Math.abs(szog(Math.atan2(p.x - V.pos.x, p.z - V.pos.z) - V.a.yaw)) / DEG;
      if (a > H6.leutes.hatSzog || V.alszik) return V;
    }
    return null;
  }
  _leut(V) {
    const J = this.J, Er = J.eroszak, H = this.H, F = Er?._F(V.f.obj); if (!F) return false;
    const p = J.jatekosPoz();
    if (V.f.ul) { V.f.ul = false; V.f.alapKlip = 'all'; V.f.sz.anim('all'); }
    Er.serul(F, { sebz: 999, fegyver: 'okol', tipus: 'kozelharc', tompa: true, irany: new THREE.Vector3(V.pos.x - p.x, 0, V.pos.z - p.z).normalize(), zona: 'fej', tamado: 'jatekos', loki: 0.6, stop: 0.08, ver: 0.15, ledont: true });
    J.hang?.play?.('orautes_3', { vol: 0.7 }); J.razas?.(0.12);
    V.kiesett = 'ko'; H.ki[V.id] = 'ko'; H.leutes++;
    this._utan(0.8, () => sor(NEV[V.id], VADASZ_SOROK.kiutve[Math.random() < 0.5 ? 0 : 1].szoveg, 2.6));
    this._napl('leutes:' + V.id, true);
    return true;
  }
  _pinceAjto() { const [px, pz] = HH.pince, ry = HH.pinceRy; return [px + Math.sin(ry) * 1.05, pz + Math.cos(ry) * 1.05]; }
  _lakatLep(dt) {
    const H = this.H, J = this.J; if (H.lakat) return;
    const [ax, az] = this._pinceAjto(), p = J.jatekosPoz();
    const tart = tav(p, ax, az) < H6.tav.ajto && J.bemenet?.keys?.has('KeyE') && !J.zarolva;
    this.lakatK = Math.max(0, (this.lakatK || 0) + (tart ? dt : -dt * 0.8));
    if (tart) { this.lakatZajT = (this.lakatZajT || 0) - dt; if (this.lakatZajT <= 0) { this.lakatZajT = 0.5; this._zaj(ax, az, H6.zaj.lakat, 'lakat'); J.fegyver?.hangok?.play('kattan', new THREE.Vector3(ax, p.y + 1, az)); } if (!this.lakatNapl) { this.lakatNapl = true; this._napl('lakat', true); } }
    if (this.lakatK >= H6.lakat.tartMp) {
      H.lakat = true; const l = this.kellek.lakat;
      if (l) { const y0 = l.position.y, g = this._talaj(l.position.x, l.position.z); this.anim.push({ t: 0, dur: 0.5, f: u => { l.position.y = y0 - (y0 - g - 0.03) * u * u; l.rotation.z = u * 1.4; } }); }
      J.fegyver?.hangok?.play('csuk'); J.felirat('LAKAT', PSZ.feltores.szoveg, 3.4); this._napl('lakatLe', true);
    }
  }

  // ================================================================ 4. a pince
  _pinceObjKell() {
    if (!this.pinceObj) { const [px, pz] = HH.pince; this.pinceObj = new SzPince(this.J, { x: px, z: pz, ry: HH.pinceRy, Y: this._talaj(px, pz) }); }
    return this.pinceObj;
  }
  _pinceBe() {
    const P = this._pinceObjKell(), J = this.J;
    this._tavcsoKi(); this.gug = false;
    if (!P.bent) J.fade(() => { P.be(); this._napl('pinceBe', true); }, 0.6);
  }
  _pince(dt) {
    const H = this.H, J = this.J, P = this.pinceObj; if (!P?.bent) return;
    if (!this.kellek.konyv && P.g && !H.konyveles) { const k = konyveles(); k.position.copy(P.konyvHely).add(new THREE.Vector3(0, 0.005, 0)); P.g.add(k); this.kellek.konyv = k; }
    if (H.metanol) return;
    const h = P.helyek(), p = J.jatekosPoz();
    const tart = [h.hordo, h.hordo2].some(([x, z]) => tav(p, x, z) < H6.tav.hordo) && J.bemenet?.keys?.has('KeyE') && !J.zarolva;
    this.hordoK = Math.max(0, (this.hordoK || 0) + (tart ? dt : -dt));
    if (tart && !this.hordoHang) { this.hordoHang = true; J.hang?.play?.('csepeges_gyors', { vol: 0.6 }); }
    if (!tart) this.hordoHang = false;
    if (this.hordoK >= H6.hordo.tartMp) { H.metanol = 'kiontve'; J.felirat('METANOL', PSZ.kiontve.szoveg, 4); this._napl('metanol', true); }
  }
  _konyvAtv() {
    const H = this.H, J = this.J, P = this.pinceObj; if (H.konyveles || this.atv.fut || !P?.bent) return false;
    const k = this.kellek.konyv; P.g.updateMatrixWorld(true);
    const w = k ? k.getWorldPosition(new THREE.Vector3()) : P.konyvHely.clone().applyMatrix4(P.g.matrixWorld);
    const fx = w.x, fz = w.z, [ex, ez] = P._vil(0, -SZPINCE.lepcso - SZPINCE.L + 2.0), up = w.y - P.padloY;
    const dx = ex - fx, dz = ez - fz, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
    const def = { ...ATV_KONYV, takar: null,
      kamera: [
        { t: 0, pos: [fx + ux * 0.62, up + 0.55, fz + uz * 0.62], nez: [fx, up, fz], fov: 44 },
        { t: 6.3, pos: [fx + ux * 0.45, up + 0.5, fz + uz * 0.45], nez: [fx, up, fz], fov: 40 },
        { t: 6.4, vagas: true, pos: [fx + ux * 0.2 + uz * 0.05, up + 0.42, fz + uz * 0.2 - ux * 0.05], nez: [fx + uz * 0.09, up, fz - ux * 0.09], fov: 34 },
        { t: 18.5, pos: [fx + ux * 0.18 + uz * 0.05, up + 0.38, fz + uz * 0.18 - ux * 0.05], nez: [fx + uz * 0.09, up, fz - ux * 0.09], fov: 31 },
        { t: 18.6, vagas: true, pos: [fx + ux * 0.25 - uz * 0.05, up + 0.4, fz + uz * 0.25 + ux * 0.05], nez: [fx - uz * 0.09, up, fz + ux * 0.09], fov: 34 },
        { t: 26, pos: [fx + ux * 0.22 - uz * 0.05, up + 0.37, fz + uz * 0.22 + ux * 0.05], nez: [fx - uz * 0.09, up, fz + ux * 0.09], fov: 31 },
      ],
      sorok: ATV_KONYV.sorok.map(s => ({ ...s, ki: null })) };
    this._napl('atv+konyv');
    this.atv.indit(def, {
      sajat: [P.g, k].filter(Boolean), esemeny: () => {}, beszel: () => {},
      vege: () => {
        this._napl('atv-konyv', true);
        H.konyveles = true; this.TS.szombat.konyveles = true; H.pont.vadaszat = true; this.TS.flag.konyveles = true;
        J.felirat('BOKOR LAJOS KÖNYVELÉSE', 'Nálad van. Holnap vasárnap.', 4);
        this._cetliMutat(6);
      },
    });
    return true;
  }
  _pinceKi() {
    const H = this.H, J = this.J, P = this.pinceObj; if (!P?.bent) return false;
    const [ax, az] = this._pinceAjto();
    J.fade(() => {
      P.ki(ax + Math.sin(HH.pinceRy) * 1.2, az + Math.cos(HH.pinceRy) * 1.2, THREE.MathUtils.radToDeg(HH.pinceRy + Math.PI));
      this._napl('pinceKi', true);
      if (H.konyveles) this._kov();
      else { H.lepes = LI('vadaszat'); H.fazis = 'hajtas'; this.belepve = H.lepes; }
    }, 0.6);
    return true;
  }

  // ================================================================ 5. Feri a pince előtt
  _feriBe() {
    const H = this.H, J = this.J;
    this._tanuKi();
    // betöltés / ugrás után: Feri (ha nem esett ki) újra a díszletben
    if (!this.v.feri && !H.ki.feri) { const [x, z] = this._pinceAjto(); this._uj('feri', x + 5, z, 0); this.v.feri = new Vadasz(this, 'feri', 'les', this.fig.feri); J.csiny?.lakok?.frissit?.(); }
    const F = this.v.feri;
    for (const id of HAJTOK.concat('gyuri')) { const V = this.v[id]; if (V && V.aktiv()) { V.torol(); delete this.v[id]; delete this.fig[id]; } }
    for (const k of this.kutyak.filter(k => k.szerep === 'vadasz' && k.all !== 'alszik')) { k.K.torol(); this.kutyak.splice(this.kutyak.indexOf(k), 1); }
    if (!F || !F.aktiv() || H.ki.feri) {
      H.feri ||= H.ki.feri || 'nincs';
      J.felirat('AZ ERDÉSZLAK', 'Feri nincs sehol. A platósa a tisztás szélén áll. A hajtók még az erdőben kiabálnak.', 4.5);
      this._utan(1.0, () => this._kov());
      return;
    }
    const [ax, az] = this._pinceAjto(), ry = HH.pinceRy, fx = ax + Math.sin(ry) * 4.6 + Math.cos(ry) * 0.8, fz = az + Math.cos(ry) * 4.6 - Math.sin(ry) * 0.8;
    const jx = ax + Math.sin(ry) * 1.0, jz = az + Math.cos(ry) * 1.0;
    F.f.obj.position.set(fx, this._talaj(fx, fz), fz); F.yFix = null; F.all = 'var'; F.cel = null; F.a.yaw = Math.atan2(jx - fx, jz - fz); F.f.obj.rotation.y = F.a.yaw; F.f.ry = F.a.yaw; F.gyanu = 0; F.jel.classList.remove('be');
    F.f.sz.anim('all');
    this.T.hetfo._nez(jx, jz, fx, fz, 1.6);
    const mx = (fx + jx) / 2, mz = (fz + jz) / 2, nl = Math.hypot(fz - jz, fx - jx) || 1, nx = -(fz - jz) / nl, nz = (fx - jx) / nl;
    const def = { ...ATV_FERI_PINCE, takar: { pos: [mx, mz], r: 24 },
      kamera: [
        { t: 0, pos: [mx + nx * 5.5, 1.9, mz + nz * 5.5], nez: [mx, 1.3, mz], fov: 44 },
        { t: 4.9, pos: [mx + nx * 4.8, 1.85, mz + nz * 4.8], nez: [mx, 1.35, mz], fov: 40 },
        { t: 5.0, vagas: true, pos: [jx + (fx - jx) * 0.42, 1.62, jz + (fz - jz) * 0.42], nez: [fx, 1.7, fz], fov: 32 },
        { t: 15, pos: [jx + (fx - jx) * 0.48, 1.62, jz + (fz - jz) * 0.48], nez: [fx, 1.72, fz], fov: 27 },
      ],
      sorok: ATV_FERI_PINCE.sorok.map(s => ({ ...s, ki: NEV[s.ki] ?? null })) };
    this._napl('atv+feriPince');
    this.atv.indit(def, {
      sajat: [F.f.obj], esemeny: () => {}, beszel: (ki, anim, be) => this._beszel(ki, anim, be),
      vege: () => { this._napl('atv-feriPince'); this.T.hetfo._nez(jx, jz, fx, fz, 1.6); this._dontesMutat(D_FERI); },
    });
  }
  _dontesMutat(D) {
    const J = this.J, H = this.H, el = q('.tt-valasz');
    H.fazis = 'dontes'; this.dontesD = D;
    el.innerHTML = '';
    D.valaszok.forEach((o, i) => { const b = document.createElement('button'); b.dataset.i = i; b.innerHTML = `<kbd>${i + 1}</kbd><span></span>`; b.querySelector('span').textContent = o.szoveg; el.appendChild(b); });
    const tipp = document.createElement('div'); tipp.className = 'tt-tipp'; tipp.textContent = '1–' + D.valaszok.length; el.appendChild(tipp);
    el.classList.add('be');
    sor(null, D.kerdes);
    J.zar(true);
    this._napl('dontes+');
  }
  valaszt(i) {
    const J = this.J, H = this.H; if (H?.fazis !== 'dontes') return false;
    const o = (this.dontesD || D_FERI).valaszok[i]; if (!o) return false;
    q('.tt-valasz').classList.remove('be'); sorKi();
    J.hang?.play?.('ui_click', { pitch: 1.2, vol: 0.6 });
    J.zar(false);
    this._napl('valasz:' + o.id, true);
    H.feriValasz = o.id; H.fazis = 'akcio'; this.idoz = [];
    if (o.cimke) J.emlekezet?.cimke(J.E.day(), o.cimke, 'feri');
    this._mond(o.sor.ki, o.sor.szoveg, 4.0);
    const F = this.v.feri;
    if (o.id === 'alku') {
      H.feri = 'alku';
      this._utan(4.3, () => this._sorozat(o.utana, () => {
        if (F) { F.all = 'var'; F.cel = [F.pos.x + 30, F.pos.z + 12]; this._utan(8, () => { F.torol(); delete this.v.feri; delete this.fig.feri; }); }
        this._kov();
      }));
      return true;
    }
    this._utan(1.2, () => this._harcIndit());
    return true;
  }
  _harcIndit() {
    const J = this.J, H = this.H, Er = J.eroszak, F = this.v.feri; if (!Er || this.vk || !F) return;
    J.csiny?.lakok?.frissit?.();
    const Fo = Er._F(F.f.obj); if (Fo) { const A = Er._A(Fo); if (A.ki !== 'halott') { A.hp = A.max = H6.feriHarc.hp; A.ki = null; } }
    F.f.nez(null);
    this.vk = Er.verekedes([F.f.obj], { jatekos: true, egymas: false, csapatok: [[F.f.obj]], frissit: false, kovetkezmeny: false, sebzes: H6.feriHarc.npcSebzes });
    this.harcos.add(F.f);
    const Vk = Er.verekedesek.find(v => v.id === this.vk.id); if (Vk) for (const b of Vk.B) b.harag = 'jatekos';
    H.fazis = 'harc'; this.harcT = 0; this.sorT = 2.5;
    this._napl('harc+', true);
  }
  _feri(dt) {
    const H = this.H, J = this.J;
    if (H.kudarc || H.fazis !== 'harc') return;
    this.harcT += dt; this.sorT -= dt;
    const F = this.v.feri, h = F ? J.eroszak?.hp(F.f.obj) : null;
    if (this.sorT <= 0) { this.sorT = rnd(4.5, 7); const s = FERI_HARC_SOROK[(Math.random() * FERI_HARC_SOROK.length) | 0]; if (s.ki !== 'doki' || this.v.doki?.aktiv()) sor(NEV[s.ki], s.szoveg, 3.0); }
    if (!F || !F.f.obj.parent || h?.ki === 'ko' || h?.ki === 'halott') {
      try { this.vk?.vege(); } catch (e) { /* */ } this.vk = null;
      H.feri = h?.ki === 'ko' ? 'ko' : 'halott'; H.ki.feri = H.feri;
      if (F) F.kiesett = H.feri;
      H.harc = { mp: kerek(this.harcT) }; H.fazis = 'vege';
      this._napl('harc-', true);
      this._utan(3.5, () => this._kov());
    } else if (this.harcT > H6.feriHarc.maxMp) this._kudarc(KUDARC.feri);
  }

  // ================================================================ kudarc, újra
  _erEsemeny(e) {
    const H = this.H; if (!H || H.kesz) return;
    const sajat = e.tamado === 'jatekos';
    if (sajat || e.tipus === 'jatekosTalalat') this._napl('er:' + e.tipus, true);
    const V = Object.values(this.v).find(W => W.f.obj === e.F?.obj);
    if (e.tipus === 'halal' && V) {
      V.kiesett = 'halott'; H.ki[V.id] = 'halott'; if (V.id === 'feri') H.feri = 'halott';
      V.jel.classList.remove('be'); if (V.villan) V.villan.visible = false;
      if (sajat) for (const W of Object.values(this.v)) if (W !== V && W.aktiv() && Math.hypot(W.pos.x - V.pos.x, W.pos.z - V.pos.z) < 60) this._riaszt(W, V.pos.x, V.pos.z);
    }
    if (e.tipus === 'talalat' && sajat && V && !V.kiesett && this.L?.id === 'vadaszat') {
      const h = this.J.eroszak.hp(V.f.obj);
      if (h?.ki === 'ko') { V.kiesett = 'ko'; H.ki[V.id] = 'ko'; } else { V.gyanu = 1.05; const p = this.J.jatekosPoz(); V.utolso = { x: p.x, z: p.z }; V.latja = true; if (V.all !== 'riado') this._allit(V, 'riado'); }
    }
    if (e.tipus === 'jatekosKo') {
      if (this.L?.id === 'vadaszat') this._kudarc(KUDARC.lelottek);
      else if (this.L?.id === 'feri') this._kudarc(KUDARC.feri);
    }
  }
  _kudarc(K) {
    const H = this.H; if (H.kudarc) return;
    H.kudarc = K.ok; H.kudarcDb = (H.kudarcDb || 0) + 1;
    try { this.vk?.vege(); } catch (e) { /* */ } this.vk = null;
    this._tavcsoKi();
    this._kartya('Elbukott', K.ok, K.alatta, 0, true);
    this.J.hang?.play?.('ui_click', { pitch: 0.5, vol: 0.6 });
    this._napl('kudarc', true);
  }
  ujra() {
    const H = this.H; if (!H?.kudarc) return false;
    const vissza = () => {
      H.ujra = (H.ujra || 0) + 1; H.kudarc = null; this._kartyaKi();
      const J = this.J, Er = J.eroszak;
      if (Er) { const P = Er.jatekosAll; P.hp = P.max; P.ko = false; Er.hud?.ko.classList.remove('be'); if (Er._zaroltuk) { J.zarolva = false; Er._zaroltuk = false; } }
      if (this.L?.id === 'vadaszat') {
        this._torolMind();
        const [x, z] = this._ux(12, 6); this.T.hetfo._nez(x, z, x + 10, z + 2, 1.6);
        H.fazis = null; this.belepve = -1;
      } else if (this.L?.id === 'feri') {
        this.harcos.clear(); const F = this.v.feri; if (F && Er) Er.eleszt(F.f.obj);
        this._harcIndit();
      }
      this._napl('ujra', true);
    };
    this.J.fade ? this.J.fade(vissza) : vissza();
    return true;
  }

  // ================================================================ 6. haza, napzárás
  _este() {
    const J = this.J, H = this.H, p = J.jatekosPoz();
    if (H.fazis === 'zaras') { if (q('.h1-zaras').classList.contains('be')) J.zarolva = true; return; }
    const [ux, uz] = HH.udvar;
    if ((Object.keys(this.fig).length || this.kutyak.length) && tav(p, ux, uz) > 220) this._disztletLe();
    const [hx, hz] = HH.haza;
    if (tav(p, hx, hz) < H6.tav.haza) this.zaras();
  }
  _disztletLe() {
    for (const V of Object.values(this.v)) V.torol(); this.v = {};
    for (const f of Object.values(this.fig)) { try { f.torol(); } catch (e) { /* */ } } this.fig = {}; this.harcos.clear();
    for (const k of this.kutyak) k.K.torol(); this.kutyak = [];
    for (const k of ['platos', 'asztalCucc', 'lakat', 'lesPuska']) { this.kellek[k]?.removeFromParent(); delete this.kellek[k]; }
    if (this.autoUtk) { this.J.V.utk.torol(this.autoUtk); this.autoUtk = null; }
    this._tanuVissza();
  }
  zaras() {
    const J = this.J, H = this.H, E = this.E; if (!H || H.fazis === 'zaras') return false;
    H.fazis = 'zaras';
    const megy = () => {
      const nap0 = Math.floor(E.now() / 1440) * 1440, cel = nap0 + H6.ido.este * 60;
      if (E.now() < cel) { E.advance(cel - E.now()); J.idougras(); }
      const Sz = J.emlekezet?.szamok() || { ma: { oles: 0, ko: 0 } };
      const oles = Sz.ma.oles || 0, ko = Sz.ma.ko || 0, kutya = Object.values(H.kutyak).filter(x => x === 'jollakott').length;
      const c = oles >= H6.veresHatar ? 'veres' : (ko > 0 || H.baleset > 0 || H.feri === 'ko') ? 'vegyes' : 'bekes';
      H.cimke = c; H.szam = { oles, ko, kutya, baleset: H.baleset, riado: H.riado, penz: Math.round(J.E.core.money) };
      J.emlekezet?.cimke(E.day(), c === 'veres' ? 'veres' : 'bekes');
      const el = q('.h1-zaras'), Z = ZARAS_SZOMBAT;
      el.querySelector('small').textContent = Z.cim;
      el.querySelector('b').textContent = { bekes: 'Békés nap', vegyes: 'Vegyes nap', veres: 'Véres nap' }[c];
      el.querySelector('.sms').innerHTML = '';
      el.querySelector('.itelet').textContent = Z.falu[c];
      const reszek = [`kiütve ${ko}`, `halott ${oles}`, kutya ? `${kutya} kutya jóllakva` : null, H.baleset ? `${H.baleset} vadászbaleset` : null, H.konyveles ? 'Bokor Lajos könyvelése nálad' : 'a könyvelés a pincében maradt', H.metanol ? 'a metanol a lefolyóban' : null];
      el.querySelector('.szam').textContent = reszek.filter(Boolean).join(' · ').replace(/^./, c => c.toUpperCase());
      el.querySelector('.kov').textContent = Z.kovetkezo;
      el.dataset.cimke = c;
      el.classList.add('be'); this.zarasT = performance.now();
      J.zar(true); if (J.ui?.el) J.ui.el.style.display = 'none';
      [...Z.sms, Z.smsKovacs[kutya ? 'kutya' : 'nincs']].forEach((m, i) => setTimeout(() => {
        try { E._sms(['erno', 'dzsenifer', 'kovacs'][i] || 'kovacs', m.ki, m.szoveg); } catch (x) { /* */ }
        const d = document.createElement('div'); d.className = 'uz'; d.innerHTML = '<b></b><span></span>';
        d.querySelector('b').textContent = m.ki; d.querySelector('span').textContent = m.szoveg;
        el.querySelector('.sms').appendChild(d); requestAnimationFrame(() => d.classList.add('be'));
        J.hang?.play?.('sms', { vol: 0.5 });
      }, 1000 + i * 1500));
      this._napl('zaras', true);
    };
    J.fade ? J.fade(megy) : megy();
    return true;
  }
  zarasCsuk() {
    const H = this.H; if (H?.fazis !== 'zaras' || !q('.h1-zaras').classList.contains('be')) return false;
    q('.h1-zaras').classList.remove('be'); this.J.zar(false); if (this.J.ui?.el) this.J.ui.el.style.display = '';
    H.kesz = true; H.lepes = K_SZOMBAT.lepesek.length; this.E.s.idoSzorzo = 1;
    this._torolMind(); this._disztletLe(); this._hudKi(); this._vadHudKi(); q('.h1-cetli').classList.remove('be');
    return true;
  }

  // ================================================================ billentyűk
  _billentyu(e) {
    const H = this.H, J = this.J; if (!H || H.kesz || J.mod !== 'jatek') return;
    const elnyel = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (H.fazis === 'zaras' && q('.h1-zaras').classList.contains('be')) { if (['KeyE', 'Space', 'Escape', 'Enter'].includes(e.code) && performance.now() - this.zarasT > 1500) { elnyel(); this.zarasCsuk(); } return; }
    if (H.fazis === 'dontes') { const n = (this.dontesD || D_FERI).valaszok.length, m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code); if (m && +m[1] <= n) { elnyel(); this.valaszt(+m[1] - 1); } return; }
    if (this.atv.fut) return;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.shift = true;
    if (e.code === 'KeyR' && H.kudarc) { elnyel(); this.ujra(); return; }
    if (H.kudarc || J.zarolva) return;
    const L = this.L?.id;
    if (e.code === 'KeyC' && !e.repeat && (L === 'vadaszat' || L === 'feri') && !J.jarmuvek?.vezet && !this.pinceObj?.bent) { elnyel(); this.gug = !this.gug; this._napl(this.gug ? 'guggol' : 'feláll', true); return; }
    if (e.code === 'KeyG' && !e.repeat) { if (this._dob('kolbasz')) elnyel(); return; }
    if (e.code === 'KeyX' && !e.repeat) { if (this._dob('ko')) elnyel(); return; }
    if (e.code !== 'KeyE') return;
    if (e.repeat) { if (this._eTartas()) elnyel(); return; }
    if (L === 'reggel' && this._kolbaszFel()) { elnyel(); return; }
    if ((L === 'vadaszat' && H.fazis !== 'szamol') || L === 'feri') {
      if (this.lesen === 3 && this._puskaFel()) { elnyel(); return; }
      const ls = this._lesKozel(); if (ls && this._les(ls)) { elnyel(); return; }
      const V = this._leutesCel(); if (V && this._leut(V)) { elnyel(); return; }
    }
    if (L === 'vadaszat' && H.lakat) { const [ax, az] = this._pinceAjto(); if (tav(J.jatekosPoz(), ax, az) < H6.tav.ajto) { elnyel(); H.lepes = LI('pince'); H.fazis = null; this._napl('pinceAjto', true); return; } }
    if (L === 'pince' && this.pinceObj?.bent) {
      const h = this.pinceObj.helyek(), p = J.jatekosPoz();
      if (!H.konyveles && tav(p, h.asztal[0], h.asztal[1]) < H6.tav.konyv + 0.4) { elnyel(); this._konyvAtv(); return; }
      const [, lz] = this.pinceObj._lok(p.x, p.z); if (lz > -SZPINCE.lepcso + 0.2) { elnyel(); this._pinceKi(); return; }
    }
    if (this._eTartas()) { elnyel(); J.bemenet?.keys?.add('KeyE'); }
  }
  _eTartas() {
    const H = this.H, p = this.J.jatekosPoz(), L = this.L?.id;
    if (L === 'vadaszat' && !H.lakat && H.fazis !== 'szamol') { const [ax, az] = this._pinceAjto(); if (tav(p, ax, az) < H6.tav.ajto) return true; }
    if (L === 'pince' && this.pinceObj?.bent && !H.metanol) { const h = this.pinceObj.helyek(); if ([h.hordo, h.hordo2].some(([x, z]) => tav(p, x, z) < H6.tav.hordo)) return true; }
    return false;
  }

  // ================================================================ a figurák léptetése
  _figurakLep(dt, atv) {
    const H = this.H, ai = !atv && this.L?.id === 'vadaszat' && H.fazis !== 'szamol' && !H.kudarc;
    if (!atv && this.L?.id === 'vadaszat' && H.fazis === 'szamol') for (const V of Object.values(this.v)) if (V.aktiv() && V.szerep !== 'or') this._vadaszAll(V, dt, this.J.jatekosPoz());
    if (!atv && this.L?.id === 'feri') for (const V of Object.values(this.v)) if (V.aktiv() && !this.harcos.has(V.f) && V.all === 'var') this._vadaszAll(V, dt, this.J.jatekosPoz());
    for (const f of Object.values(this.fig)) {
      if (!f.obj.parent) continue;
      const V = this.v[f.id];
      if (this.harcos.has(f) || (V && (ai || !atv))) { f.sz.update(dt); continue; }
      if (V?.yFix != null) { f.obj.position.y = V.yFix; f.sz.update(dt); continue; }
      f.update(dt);
    }
    if (atv || this.L?.id === 'erdeszlak' || H?.fazis === 'szamol') for (const k of this.kutyak) {
      k.hangT -= dt;
      if (k.ugatT > 0) { k.ugatT -= dt; k.K.poz({ ugat: 1, figyel: 1 }); this._kutyaUgat(k, 20); }
      else k.K.poz(k.all === 'alszik' ? { fek: 1, alszik: 1 } : k.szerep === 'kennel' ? { fek: 0.7 } : { ul: 1 });
      k.K.v = 0; k.K.update(dt);
    }
    else if (this.L?.id === 'feri' || this.L?.id === 'pince' || this.L?.id === 'este') for (const k of this.kutyak) { k.K.v = 0; k.K.poz(k.all === 'alszik' ? { fek: 1, alszik: 1 } : { fek: 0.7 }); k.K.update(dt); }
  }

  // ================================================================ gyerekek: rejtve (kemény határ); tanúk ki
  _kozep() { const L = this.L; if (!L || L.id === 'reggel' || L.id === 'este') return null; return [-650, -600]; }
  _gyerekRejt(dt) {
    const K = this._kozep(); if (!K) { if (this.rejtett.length) this._gyerekVissza(); return; }
    this.gyT = (this.gyT || 0) - dt; if (this.gyT > 0) return;
    this.gyT = 0.5;
    const Er = this.J.eroszak; if (!Er) return;
    for (const F of Er.lakok?.lista || []) {
      if (!Er.gyerek(F)) continue;
      const w = F.obj.getWorldPosition(_v); if (Math.hypot(w.x - K[0], w.z - K[1]) > 320) continue;
      if (this.rejtett.some(r => r.o === F.obj)) continue;
      if (F.n) F.n.rejt = true;
      F.obj.visible = false; this.rejtett.push({ o: F.obj, n: F.n });
    }
    for (const r of this.rejtett) if (r.o.visible) r.o.visible = false;
  }
  _gyerekVissza() { for (const r of this.rejtett) { if (r.n) r.n.rejt = false; r.o.visible = true; } this.rejtett = []; }
  _tanuKi() { const Er = this.J.eroszak; if (!Er || this._tanu0) return; this._tanu0 = Er._tanuk; Er._tanuk = () => 0; }
  _tanuVissza() { const Er = this.J.eroszak; if (Er && this._tanu0) { Er._tanuk = this._tanu0; this._tanu0 = null; } }

  // ================================================================ HUD
  _kartya(fent, cim, alatta = '', mp = 4, marad = false) {
    const el = q('.kd-kartya');
    el.querySelector('small').textContent = fent; el.querySelector('b').textContent = cim; el.querySelector('span').textContent = alatta;
    el.classList.toggle('kudarc', marad); el.classList.add('be');
    clearTimeout(this.kartyaT); clearTimeout(this.T.hetfo?.kartyaT); clearTimeout(this.T.kedd?.kartyaT);
    if (!marad) this.kartyaT = setTimeout(() => el.classList.remove('be'), mp * 1000);
  }
  _kartyaKi() { q('.kd-kartya')?.classList.remove('be', 'kudarc'); }
  _cel() {
    const J = this.J, H = this.H, L = this.L; if (!L) return null;
    const p = J.jatekosPoz();
    switch (L.id) {
      case 'reggel': {
        const k = this.kellek.kolbaszAsztal;
        if (k && tav(p, k.position.x, k.position.z) < 4) return [tav(p, k.position.x, k.position.z) < H6.tav.kolbasz ? 'E: Kovácsné kolbásza (öt szál)' : 'Kovácsné kolbásza az asztalon.', k.position.x, k.position.z];
        return [L.cel, ...HH.udvar];
      }
      case 'vadaszat': {
        if (H.fazis === 'szamol') return [HUD6.cel.szamol, null, null];
        if (this.lesen === 3 && this.kellek.lesPuska) return [HUD6.puskaFel, this.kellek.lesPuska.position.x, this.kellek.lesPuska.position.z];
        const ls = this._lesKozel(); if (ls) return [ls.fel ? HUD6.lesFel : HUD6.lesLe, null, null];
        if (this._leutesCel()) return [HUD6.leutes, null, null];
        const [ax, az] = this._pinceAjto(), dp = tav(p, ax, az);
        if (dp < H6.tav.ajto) return [H.lakat ? HUD6.pinceLe : this.lakatK > 0.05 ? `A lakat enged… ${Math.round(Math.min(1, this.lakatK / H6.lakat.tartMp) * 100)}%` : HUD6.lakat, ax, az];
        if (Object.values(this.v).some(V => V.all === 'riado' && V.latja)) return [HUD6.cel.riado, null, null];
        return [dp < 60 || this.hajtasT > 90 ? HUD6.cel.vissza : HUD6.cel.vadaszat, ax, az];
      }
      case 'pince': {
        const P = this.pinceObj; if (!P?.bent) return null;
        const h = P.helyek();
        if (!H.metanol && [h.hordo, h.hordo2].some(([x, z]) => tav(p, x, z) < H6.tav.hordo)) return [this.hordoK > 0.05 ? `Folyik a metanol… ${Math.round(Math.min(1, this.hordoK / H6.hordo.tartMp) * 100)}%` : HUD6.hordo, null, null];
        if (!H.konyveles) return [tav(p, h.asztal[0], h.asztal[1]) < H6.tav.konyv + 0.4 ? HUD6.konyv : 'Az asztal a pince végében.', h.asztal[0], h.asztal[1]];
        const [, lz] = P._lok(p.x, p.z); return [lz > -SZPINCE.lepcso + 0.2 ? HUD6.pinceFel : 'Fel a lépcsőn, ki a pincéből.', ...P._vil(0, -0.6)];
      }
      case 'feri': return H.fazis === 'harc' ? ['Rambó Feri. Vagy ő, vagy te.', null, null] : null;
      case 'este': return [L.cel, ...HH.haza];
    }
    return null;
  }
  aktivCel() {
    const c = this._cel(); if (!c || this.atv.fut) return null;
    return { cim: 'Szombat · Vadászat', szoveg: c[0], x: c[1] ?? undefined, z: c[2] ?? undefined, uldoz: Object.values(this.v).some(V => V.all === 'riado'), kuldetes: true };
  }
  _hudKi() { q('.kd-cel')?.classList.remove('be'); q('.kd-jel')?.classList.remove('be'); }
  _hud() {
    const J = this.J, H = this.H, cel = q('.kd-cel'), jel = q('.kd-jel');
    const c = this._cel();
    if (!c || J.mod !== 'jatek' || this.atv.fut || J.ui?.isOpen?.() || H.kudarc || H.fazis === 'dontes' || H.fazis === 'zaras' || this.tavK > 0.5) { cel.classList.remove('be'); jel.classList.remove('be'); return; }
    cel.querySelector('b').textContent = 'Szombat · Vadászat';
    const sp = cel.querySelector('span'); if (sp.textContent !== c[0]) sp.textContent = c[0];
    cel.classList.toggle('uldoz', Object.values(this.v).some(V => V.all === 'riado' && V.latja));
    cel.classList.add('be');
    const [, x, z] = c;
    if (x == null) { jel.classList.remove('be'); return; }
    _v.set(x, J.V.talaj(x, z) + 1.6, z).project(J.camera);
    const mogott = _v.z > 1; let sx = _v.x, sy = _v.y;
    if (mogott) { sx = -sx; sy = -sy; }
    const szelen = mogott || Math.abs(sx) > 0.92 || Math.abs(sy) > 0.85;
    if (szelen) { const k = 1 / Math.max(Math.abs(sx) / 0.92, Math.abs(sy) / 0.85, 1e-3); sx *= k; sy *= k; if (mogott) sy = Math.min(sy, -0.6); }
    jel.style.left = ((sx + 1) / 2 * innerWidth) + 'px'; jel.style.top = ((1 - sy) / 2 * innerHeight) + 'px';
    jel.classList.toggle('szelen', szelen);
    const d = Math.round(tav(J.jatekosPoz(), x, z)), sm = jel.querySelector('small'), t = d > 999 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : d + ' m';
    if (sm.textContent !== t) sm.textContent = t;
    jel.classList.add('be');
  }
  _vadHudKi() { q('.sz-hud')?.classList.remove('be'); for (const V of Object.values(this.v)) V.jel.classList.remove('be'); }
  _vadHud() {
    const J = this.J, H = this.H, L = this.L?.id;
    const be = ((L === 'vadaszat' && H.fazis !== 'szamol') || L === 'feri') && !this.pinceObj?.bent && !H.kudarc && !J.ui?.isOpen?.();
    const hud = q('.sz-hud');
    if (!be) { this._vadHudKi(); return; }
    hud.classList.add('be');
    const akt = Object.values(this.v).filter(V => V.aktiv());
    const max = Math.max(0, ...akt.map(V => V.latja ? V.vis : 0)), lat = akt.some(V => V.latja && V.gyanu > 0.6);
    const szem = hud.querySelector('.szem'), st = lat ? 2 : max > 0.05 ? 1 : 0;
    szem.classList.toggle('felig', st === 1); szem.classList.toggle('lat', st === 2);
    if (szem.querySelector('span').textContent !== HUD6.lathato[st]) szem.querySelector('span').textContent = HUD6.lathato[st];
    hud.querySelector('.gug').classList.toggle('be', this.gug);
    const lelt = [H.kolbasz > 0 ? HUD6.kolbasz(H.kolbasz) : null, HUD6.ko, H.puska ? HUD6.puska(H.tar, H6.puska.tar) : null].filter(Boolean).join('   ·   ');
    const le = hud.querySelector('.lelt'); if (le.textContent !== lelt) le.textContent = lelt;
    for (const V of Object.values(this.v)) {
      if (!V.aktiv() || (V.gyanu < 0.04 && V.all !== 'riado')) { V.jel.classList.remove('be'); continue; }
      const e = V.szem(_w); _v.set(e.x, e.y + 0.55, e.z).project(J.camera);
      const mogott = _v.z > 1; let sx = _v.x, sy = _v.y; if (mogott) { sx = -sx; sy = -sy; }
      if (mogott || Math.abs(sx) > 0.95 || Math.abs(sy) > 0.9) { const k = 1 / Math.max(Math.abs(sx) / 0.95, Math.abs(sy) / 0.9, 1e-3); sx *= k; sy *= k; if (mogott) sy = Math.min(sy, -0.5); }
      V.jel.style.left = ((sx + 1) / 2 * innerWidth) + 'px'; V.jel.style.top = ((1 - sy) / 2 * innerHeight) + 'px';
      V.jelT.setAttribute('stroke-dashoffset', String(69.1 * (1 - Math.min(1, V.gyanu))));
      V.jel.classList.toggle('keres', V.all === 'keres' || V.all === 'gyanu');
      V.jel.classList.toggle('riado', V.all === 'riado');
      const b = V.all === 'riado' ? '!' : V.all === 'keres' || V.all === 'gyanu' ? '?' : ''; if (V.jelB.textContent !== b) V.jelB.textContent = b;
      V.jel.classList.add('be');
    }
  }
  _cetliRajz(h, ol, al) {
    const C = CETLI.szombat, P = this.H?.pont || {};
    h.textContent = C.cim; ol.innerHTML = '';
    for (const p of C.pontok) {
      const li = document.createElement('li'), v = P[p.id];
      li.className = v === true ? 'jo' : v === false ? 'rossz' : '';
      const j = document.createElement('i'); j.textContent = v === true ? '✓' : v === false ? '✗' : ''; li.appendChild(j);
      const s = document.createElement('span'); s.textContent = p.szoveg; li.appendChild(s);
      if (p.utana) { const u = document.createElement('small'); u.textContent = p.utana; li.appendChild(u); }
      ol.appendChild(li);
    }
    al.textContent = C.alairas;
  }
  _cetliMutat(mp = 6) { this.cetliIg = performance.now() + mp * 1000; this.cetliKulcs = null; }
  _cetliHud() {
    const el = q('.h1-cetli'), H = this.H, J = this.J;
    const mutat = !!H && performance.now() < (this.cetliIg || 0) && !this.atv.fut && J.mod === 'jatek' && !J.ui?.isOpen?.() && H.fazis !== 'zaras' && H.fazis !== 'dontes';
    if (!mutat) { el.classList.remove('be'); return; }
    const k = JSON.stringify(H.pont); if (k !== this.cetliKulcs) { this.cetliKulcs = k; this._cetliRajz(el.querySelector('h4'), el.querySelector('ol'), el.querySelector(':scope > i')); }
    el.classList.add('be');
  }

  // ================================================================ próbakampók
  kampok() {
    const K = this, J = this.J;
    const elokeszit = id => {
      const H = K.H, i = LI(id);
      if (i > LI('reggel')) { const E = K.E, nap0 = Math.floor(E.now() / 1440) * 1440, cel = nap0 + H6.ido.gyules * 60; if (E.now() < cel) { E.advance(cel - E.now()); J.idougras(); } if (!H.kolbaszFelvett) { H.kolbaszFelvett = true; H.kolbasz = H6.kolbasz.db; } }
      if (i > LI('vadaszat')) H.lakat = true;
      if (i > LI('pince')) { H.konyveles = true; K.TS.szombat.konyveles = true; H.pont.vadaszat = true; }
      if (i > LI('feri')) H.feri ||= 'alku';
    };
    const V = id => K.v[id];
    return {
      szombatIndit() { if (K.T.E !== J.E) K.T._kot(J.E); K.indit(); return true; },
      szombatLepes(id, o = {}) {
        const H = K.H; if (!H) return false;
        if (K.atv.fut) { K.atv.fut.o = { esemeny() {} }; K.atv.vege(true); }
        elokeszit(id); K._torolMind();
        H.lepes = LI(id); H.fazis = o.fazis ?? null; H.kudarc = null; K.belepve = -1;
        return true;
      },
      szombatAtvezeto: t => { if (!K.atv.fut) return -1; K.atv.lep(Math.max(0, t - K.atv.fut.t)); return K.atv.fut ? K.atv.fut.t : -1; },
      szombatUgrik() { if (K.atv.fut) { K.atv.vege(true); return true; } return false; },
      szombatValaszt: i => K.valaszt(i),
      szombatHajtas() { if (K.H?.fazis === 'szamol') K.szamolT = 0.01; return true; },
      szombatVadasz(id) { const W = V(id); return W ? { all: W.all, gyanu: kerek(W.gyanu, 2), latja: W.latja, kiesett: W.kiesett, pos: [kerek(W.pos.x, 2), kerek(W.pos.z, 2)], yaw: kerek(W.a.yaw, 3), li: W.li, lane: W.lane?.length || 0, les: W.yFix != null, alszik: W.alszik } : null; },
      szombatVadaszHely(id, x, z, yaw, all = null) { const W = V(id); if (!W) return false; if (W.f.ul) { W.f.ul = false; W.f.alapKlip = 'all'; } W.f.obj.position.set(x, K._talaj(x, z), z); W.a.yaw = yaw; W.f.obj.rotation.y = yaw; if (all) { W.all = all; W.allT = 0; } W.gyanu = 0; W.inger = null; W.megyT = 999; W.scanT = 0; W.alszik = false; return true; },
      szombatHajtoHaladas(u) { for (const id of HAJTOK) { const W = V(id); if (!W?.lane || !W.aktiv()) continue; const i = Math.min(W.lane.length - 1, Math.floor(W.lane.length * u)); const [x, z] = W.lane[i]; W.f.obj.position.set(x, K._talaj(x, z), z); W.li = i + 1; } return true; },
      szombatKutya(id) { const k = K.kutyak.find(k => k.id === id); return k ? { all: k.all, pos: [kerek(k.K.obj.position.x, 2), kerek(k.K.obj.position.z, 2)], ti: k.ti, nyom: K.nyom.length } : null; },
      szombatKutyaHely(id, x, z) { const k = K.kutyak.find(k => k.id === id); if (!k) return false; k.K.obj.position.set(x, K._talaj(x, z), z); return true; },
      szombatGuggol(be) { K.gug = !!be; return K.gug; },
      szombatLo: () => K.lo(),
      szombatTavcso(be) { K.tavcso = !!be; return true; },
      szombatLeut(id) { const W = V(id); return W ? K._leut(W) : false; },
      szombatZaras: () => K.zaras(),
      szombatZarasCsuk: () => K.zarasCsuk(),
      szombatUjra: () => K.ujra(),
      szombatFedezek: () => K.fed.map(f => ({ ...f })),
      szombatLat(id) { const W = V(id); if (!W) return null; const p = J.jatekosPoz(); return K._rala(W.szem(new THREE.Vector3()), new THREE.Vector3(p.x, p.y + (K.gug ? 1.0 : 1.5), p.z)); },
      szombatHorhos: (x, z) => K._horhosMely(x, z),
      szombatSN: (s, n) => sn(s, n),
      szombatPince: () => { const P = K.pinceObj; return P ? { bent: P.bent, ...P.helyek(), ajto: K._pinceAjto() } : { ajto: K._pinceAjto() }; },
      szombatTempo() {
        const N = K.naplo, ak = N.filter(x => x.akcio);
        let max = { mp: 0, tol: null, ig: null };
        for (let i = 1; i < ak.length; i++) { const d = ak[i].t - ak[i - 1].t; if (d > max.mp) max = { mp: kerek(d, 2), tol: ak[i - 1].mit, ig: ak[i].mit, t: ak[i - 1].t }; }
        return { ora: kerek(K.ora, 1), akcio: ak.length, leghosszabb: max, naplo: N.filter(x => !x.akcio || !/^(er:)/.test(x.mit)) };
      },
      szombatAllapot() {
        const H = K.H; if (!H) return null;
        const Er = J.eroszak;
        let gyerek = 0; const kozep = K._kozep(); if (kozep) for (const F of Er?.lakok?.lista || []) if (Er.gyerek(F) && F.obj.visible && F.obj.parent) { const w = F.obj.getWorldPosition(new THREE.Vector3()); if (Math.hypot(w.x - kozep[0], w.z - kozep[1]) < 300) gyerek++; }
        return { lepes: K.L?.id || (H.kesz ? 'kesz' : null), fazis: H.fazis, pont: { ...H.pont }, kudarc: H.kudarc, ujra: H.ujra || 0, kesz: !!H.kesz, cimke: H.cimke, szam: H.szam || null,
          kolbasz: H.kolbasz, kolbaszFelvett: H.kolbaszFelvett, konyveles: !!H.konyveles, tsKonyveles: !!K.TS?.szombat?.konyveles, metanol: H.metanol, feri: H.feri, feriValasz: H.feriValasz || null, ki: { ...H.ki }, kutyak: { ...H.kutyak },
          puska: H.puska, tar: H.tar, lakat: H.lakat, baleset: H.baleset, riado: H.riado, leutes: H.leutes, loves: H.loves, lesen: K.lesen || 0, gug: K.gug, tavcso: K.tavK > 0.6, pinceBent: !!K.pinceObj?.bent,
          szamol: H.fazis === 'szamol' ? kerek(K.szamolT, 1) : null,
          atv: K.atv.fut ? { id: K.atv.fut.def.id, t: kerek(K.atv.fut.t, 2), hossz: K.atv.fut.def.hossz } : null,
          cetliLatszik: q('.h1-cetli').classList.contains('be'), dontesLatszik: q('.tt-valasz').classList.contains('be'), dontesGomb: q('.tt-valasz').querySelectorAll('button').length, zarasLatszik: q('.h1-zaras').classList.contains('be'),
          zarasSzoveg: q('.h1-zaras').classList.contains('be') ? q('.h1-zaras').innerText : null, kartya: q('.kd-kartya').classList.contains('be') ? q('.kd-kartya').innerText : null,
          cel: q('.kd-cel').classList.contains('be') ? q('.kd-cel span').textContent : null, celCim: q('.kd-cel').classList.contains('be') ? q('.kd-cel b').textContent : null, jelolo: q('.kd-jel').classList.contains('be'),
          hud: q('.sz-hud').classList.contains('be') ? q('.sz-hud').innerText : null, jelek: [...document.querySelectorAll('#tt .sz-jel.be')].length,
          fig: Object.keys(K.fig), vadasz: Object.fromEntries(Object.entries(K.v).map(([id, W]) => [id, { all: W.all, gyanu: kerek(W.gyanu, 2), kiesett: W.kiesett }])),
          kutya: Object.fromEntries(K.kutyak.map(k => [k.id, k.all])), harc: H.fazis === 'harc' ? { t: kerek(K.harcT), aktiv: !!K.vk?.allapot?.().aktiv } : H.harc || null,
          jatekosHp: Er?.jatekosHp?.() || null, gyerekKozel: gyerek, ido: J.E.state.ido.szoveg, perc: J.E.now(), idoSzorzo: K.E.s.idoSzorzo };
      },
    };
  }
}
