// Kisüsti — horgászat (2026-11-18). A Holtág-stégen (vilag/holtag.js) dobsz, vársz, bevágsz, fárasztasz; a fogást a halőrnek
// adod el (aki egy személyben jegypénztár, halfelvásárló és hatóság), vagy halászlét főzöl belőle a tanyaház konyhájában.
//
//   J.horg = new Horgaszat(J)     // egyszer, a jatek.js-ben, a renderer.compile ELŐTT (a helyszín anyagai)
//   J.horg.update(dt)             // frame-enként, a társ-figurák (J.kj.update) után
//   J.horg.allapot()              // tesztkampó
//
// Irányítás (billentyű / kontroller):
//   H / LB            bot elő / el (a stégen); a bódénál: jegy, eladás; a konyhában: halászlé
//   bal klikk / RT   nyomva tartva: dobóerő; elengedve: dobás (a kamera irányába). Kapáskor: bevágás. Fárasztáskor
//                    nyomva: tekerés (a feszülés nő), elengedve: a hal húz, a fék enged (a feszülés csökken).
//   Ha a feszülés-sáv pirosban marad (> 1 kb. 0,45 mp-ig), a damil elszakad.
// Rezgés: Gamepad API vibrationActuator (kapás: erős, fárasztás: a feszüléssel, szakadás: erős, hosszú).
//
// Coop: minden állapotváltás egy 'hg' üzenet (coop/protokoll.js HORGASZ_UZENET); mindenki látja a többiek botját, úszóját,
// fárasztását és fogását. A „ki fogta a nagyobbat” tábla a szobában közös (minden gép a fogás-üzenetekből építi).
// A pénz, a jegy, a szák és a halőr ítélete a simben (sim/horgaszat.js) — coopban a host hajtja végre.
//
// Időjárás: az 'idojaras:valtozott' eseményre iratkozik fel (eső, köd → gyorsabb kapás, más fajták); a napszak a sim órájából.
import * as THREE from 'three';
import { epitHoltag, STEG, BODE } from '../vilag/holtag.js';
import { Szerelek, HorgaszHang } from './bot.js';
import { HALAK, KACATOK, HAL, SZOVEG, veletlen, kapasSzorzo, fajtaSulyok, sulySorsol, kacat, nevNagy, sulySzoveg } from './halak.js';
import { Kontroller } from '../ui/v5/bemenet.js';
import { szereplo } from '../szereplok/szereplo.js';
import { V5_TIPUS } from '../szereplok/tipusok.js';
import { IDOJARAS } from '../grafika/idojaras.js';

const EN = 'en';
/** Hangolható értékek (játékérzet). */
export const HH = {
  toltesIdo: 1.1,           // mp: ennyi alatt telik a dobóerő
  dobasMin: 3, dobasMax: 13, // m: a dobás hossza (erő 0 → 1); a folyó itt 22 m széles
  repulIdo: [0.55, 1.15],   // mp: az úszó repülése (közel → messze)
  varMin: 4, varMax: 17,    // mp: a kapásig (a napszak- és időjárás-szorzó osztja)
  kapasAblak: 1.05,         // mp: ennyi időd van bevágni
  tekeres: 2.7,             // m/mp: tekerés húzás nélkül
  szakadasIdo: 0.45,        // mp: ennyi ideig bírja a damil a túlfeszülést
  partra: 2.2,              // m: ennyire a stégtől a hal szákba kerül
  elvisz: 36,               // m: ennél messzebb a hal elvitte a zsinórt
  bodeTav: 3.4,             // m: a pult előtt ennyire kell állni
  halorLat: 9,              // m: ennyiről veszi észre a halőr, hogy horgászol
  halorCiklus: 360,         // játékperc: a halőr körútja (bódé → stég vége → vissza)
};
// a halőr körútja: [játékperc a ciklusban, x, z]
const KORUT = [[0, BODE.x - 0.45, BODE.z], [140, BODE.x - 0.45, BODE.z], [150, BODE.x - 2.1, BODE.z - 0.6], [190, STEG.x0 - 0.6, STEG.z], [236, STEG.x1 - 1.2, STEG.z + 1.2],
  [266, STEG.x1 - 1.2, STEG.z + 1.2], [312, STEG.x0 - 0.6, STEG.z], [350, BODE.x - 2.1, BODE.z - 0.6], [360, BODE.x - 0.45, BODE.z]];
const tv = new THREE.Vector3(), tv2 = new THREE.Vector3(), tv3 = new THREE.Vector3();
const r2 = v => Math.round(v * 100) / 100;
const ft = v => `${Math.round(v).toLocaleString('hu-HU').replace(/ /g, ' ')} Ft`;

export class Horgaszat {
  constructor(J) {
    this.J = J;
    this.H = epitHoltag(J.scene, J.V);
    this.hang = new HorgaszHang(J.hang);
    this.H.bekaHang = (pos, est) => { try { J.hang?.play('g_beka', { pos, vol: est ? 0.9 : 0.55, pitch: 0.85 + Math.random() * 0.35 }); } catch (e) { /* nincs hang */ } };
    this.K = new Kontroller();
    this.sajat = new Szerelek(J.scene);
    this.tarsak = new Map();   // coop-id → {sz: Szerelek, a, x, z, f, t}
    this.rekordok = new Map(); // név → {f, kg}  (a szoba „ki fogta a nagyobbat” táblája)
    this.ido = { eso: 0, kod: 0 };
    this.s = { mod: 'nincs', t: 0, ero: 0, cel: null, honnan: null, var: 0, piszkal: [], hal: null, d: 0, fesz: 0, tulT: 0, lazitT: 0 };
    this.stat = { dobas: 0, kapas: 0, fogas: 0, szakadt: 0, lekeste: 0, kontrollerRezges: 0 };
    this._le = null; this._kj = null; this._lmb = false; this._rt = false; this._kattT = 0; this._rezgT = 0; this._halorEll = -1;
    this._ui();
    this._halor();
    addEventListener('idojaras:valtozott', e => {
      const d = e.detail; if (d == null) return;
      const eso = typeof d === 'number' ? d : d.eso ?? d.csapadek ?? 0, kod = typeof d === 'object' ? d.kod ?? 0 : 0;
      const elozo = this.ido.eso;
      this.ido = { eso: +eso || 0, kod: +kod || 0 };
      if (this.s.mod !== 'nincs' && eso > 0.3 && elozo <= 0.3) this.J.uzen?.('Eleredt az eső. A hal ilyenkor kapós — csak a halőr nem jön ki a bódéból.');
    });
    addEventListener('keydown', e => {
      if (e.code !== 'KeyH' || e.repeat || !this._szabad()) return;
      this.gomb();
    });
    addEventListener('mousedown', e => { if (e.button === 0 && document.pointerLockElement && this._szabad()) { this._lmb = true; this._le_(); } });
    addEventListener('mouseup', e => { if (e.button === 0) { if (this._lmb) this._fel_(); this._lmb = false; } });
  }
  _szabad() { const J = this.J; return J.mod === 'jatek' && !J.ui?.isOpen?.() && !J.ui?.v5?.nyitva?.() && !J.jarmuvek?.vezet && !J.I?.ust && !J.zarolva && !J.buszNyitva; }
  get S() { return this.J.E?.state?.horgasz || { jegy: false, szak: [], le: 0 }; }
  _ora() { const p = this.J.S?.ido?.perc ?? 600; return (p % 1440) / 60; }
  _idoAll() { return { eso: Math.max(this.ido.eso, IDOJARAS.eso || 0), kod: Math.max(this.ido.kod, IDOJARAS.kod || 0) }; }

  // ------------------------------------------------------------ H / LB: a helyzet szerinti egy gomb
  /** A helyzettől függő gomb (H / LB). Visszaadja, mit csinált. */
  gomb() {
    const J = this.J, p = J.jatekos.pos, s = this.s;
    if (s.mod !== 'nincs') { this._elrak(s.mod === 'farad' ? 'Elengedted a halat. A bot a válladon.' : null); return 'el'; }
    if (this.H.stegen(p.x, p.z)) return this._elo() ? 'bot' : null;
    if (this._bodeNal()) return this._bode();
    if (J.belter?.hol?.() === 'konyha') return this._konyha();
    return null;
  }
  _bodeNal() { const p = this.J.jatekos.pos; return Math.hypot(p.x - (BODE.x - 1.9), p.z - BODE.z) < HH.bodeTav; }
  _halorBent() { return this.halor && this.halor.hol === 'bode' && this.halor.obj.visible; }
  _bode() {
    const J = this.J, E = J.E, S = this.S;
    if (!this._halorBent()) { J.uzen?.(this.halor?.obj.visible ? 'A pulton cetli: „Terepen vagyok. Hatóság.” A halőr a stégen jár.' : 'A bódé zárva. Éjjel a halőr nem dolgozik — ilyenkor a sógora hálózik.'); return 'zarva'; }
    if (!S.jegy) {
      return this._vegre(E.horgaszJegy(), r => { if (r?.ok) { J.felirat?.('HALŐR', veletlen(SZOVEG.halor.jegy), 3.5); this.halor.sz.anim('beszel'); } }) || 'jegy';
    }
    if (S.szak.length || S.le) {
      const db = S.szak.length, le = S.le;
      return this._vegre(E.halElad(), r => {
        if (!r?.ok) return;
        const mit = [db ? `${db} hal` : '', le ? `${le} adag halászlé` : ''].filter(Boolean).join(' és ');
        J.felirat?.('HALFELVÁSÁRLÁS', SZOVEG.halor.elad(mit, ft(r.fizetett)) + (le ? ' ' + SZOVEG.halor.halaszle : ''), 4.5);
        this.halor.sz.anim('beszel');
      }) || 'elad';
    }
    J.uzen?.(SZOVEG.halor.ures); return 'ures';
  }
  _konyha() {
    const J = this.J;
    if (!this.S.szak.some(h => HALAK[h.f])) { J.uzen?.('Nincs nálad hal. A halászléhez hal kell — ez a recept egyetlen kötelező eleme.'); return 'nincsHal'; }
    return this._vegre(J.E.halaszle(), r => {
      if (!r?.ok) { J.uzen?.(r?.hiba || SZOVEG.konyha.keves, true); return; }
      J.fade?.(() => {}, 0.9);
      try { const l = J.hang?.loop('forras', { pos: [J.jatekos.pos.x, 1.2, J.jatekos.pos.z], ho: 0.8 }); setTimeout(() => l?.stop(1.2), 2600); } catch (e) { /* nincs hang */ }
      J.felirat?.('HALÁSZLÉ', SZOVEG.konyha.fott(r.adag), 4.5);
    }) || 'halaszle';
  }
  /** A sim-hívás eredménye lehet ígéret (coop-vendég) vagy azonnali; mindkettőt kezeli. */
  _vegre(r, f) {
    if (r && typeof r.then === 'function') { r.then(f, e => console.warn('[horgászat]', e)); return null; }
    f(r); return null;
  }

  // ------------------------------------------------------------ bot elő / el
  _elo() {
    const J = this.J, s = this.s;
    if (J.emote?.allasok?.get?.(EN)) J.emote.indit(null);
    if (J.kezek?.targyId) { this._kezben = J.kezek.targyId; J.kezek.kezbe(null); }
    s.mod = 'bot'; s.t = 0; s.ero = 0;
    this.sajat.mutat(true, false);
    J.uzen?.(veletlen(SZOVEG.botElo));
    if (!this.S.jegy && this._halorAktiv()) J.uzen?.('Jegyed nincs. A bódénál veheted (3 000 Ft) — vagy kockáztatsz.');
    this._kuld({ a: 'bot' });
    this.tipp(SZOVEG.dobasTipp);
    return true;
  }
  _elrak(uzenet) {
    const J = this.J;
    if (this.s.mod === 'farad') this._kuld({ a: 'szakadt' });
    this.s.mod = 'nincs'; this.s.hal = null;
    this.sajat.mutat(false, false); this.sajat.halTorol();
    this._kuld({ a: 'el' });
    if (this._kezben) { J.kezek?.kezbe(this._kezben); this._kezben = null; }
    if (uzenet) J.uzen?.(uzenet);
    this.tipp('');
  }

  // ------------------------------------------------------------ bal klikk / RT
  _le_() {
    const s = this.s;
    if (s.mod === 'bot') { s.mod = 'tolt'; s.t = 0; s.ero = 0; }
    else if (s.mod === 'var') this._behuz();
    else if (s.mod === 'kapas') this._bevag();
  }
  _fel_() { if (this.s.mod === 'tolt') this._dob(this.s.ero); }
  _nyomva() { return this._lmb || this._tesztNyom || this.K.ravasz[1] > 0.4; }
  // tesztkampók (Playwright): a bal klikk lenyomása / felengedése
  le() { this._le_(); return this.s.mod; }
  fel() { this._fel_(); return this.s.mod; }
  nyom(b) { this._tesztNyom = !!b; if (b) this._le_(); else this._fel_(); return this.s.mod; }
  kapasMost() { if (this.s.mod === 'var') this.s.t = this.s.var; return this.s.mod; }

  /** Dobás: erő 0–1, a kamera vízszintes irányába. */
  _dob(ero) {
    const J = this.J, s = this.s, p = J.jatekos.pos, cam = J.camera;
    cam.getWorldDirection(tv); tv.y = 0; if (tv.lengthSq() < 1e-6) tv.set(1, 0, 0); tv.normalize();
    const tav = HH.dobasMin + (HH.dobasMax - HH.dobasMin) * ero;
    let cx = p.x + tv.x * tav, cz = p.z + tv.z * tav;
    // a túlpartra nem dobsz át: a víz utolsó pontjáig visszahúzva (fél méteres lépésekkel)
    for (let k = tav; k > HH.dobasMin && !this.H.vizben(cx, cz); k -= 0.5) { cx = p.x + tv.x * k; cz = p.z + tv.z * k; if (this.H.vizben(cx, cz)) break; }
    s.honnan = this.sajat.hegy.clone(); s.cel = new THREE.Vector3(cx, this.H.viz, cz); s.tav = tav; s.ero = ero;
    s.mod = 'repul'; s.t = 0; s.dur = HH.repulIdo[0] + (HH.repulIdo[1] - HH.repulIdo[0]) * ero; s.vizben = this.H.vizben(cx, cz) && !this.H.stegen(cx, cz);
    if (!s.vizben) s.cel.y = J.V.talaj(cx, cz) + 0.05;
    s.allas = p.clone();
    this.sajat.mutat(true, true);
    this.hang.suhint(ero);
    this.stat.dobas++;
  }
  _becsapodik() {
    const J = this.J, s = this.s;
    if (!s.vizben) { J.uzen?.(this.H.stegen(J.jatekos.pos.x, J.jatekos.pos.z) && s.cel.x < 375 ? 'Beakadt a nádba. Kiszabadítod, és újra próbálod.' : SZOVEG.nincsViz); s.mod = 'bot'; this.sajat.mutat(true, false); return; }
    this.hang.csobban(s.cel, 0.25 + s.ero * 0.3);
    s.mod = 'var'; s.t = 0;
    const k = kapasSzorzo(this._ora(), this._idoAll());
    s.var = (HH.varMin + Math.random() * (HH.varMax - HH.varMin)) / k;
    s.piszkal = Array.from({ length: Math.floor(Math.random() * 3.4) }, () => s.var * (0.25 + Math.random() * 0.6)).sort((a, b) => a - b);
    s.billen = 0;
    this._kuld({ a: 'dob', x: s.cel.x, z: s.cel.z });
    this.tipp(veletlen(SZOVEG.kapasVar));
  }
  _behuz() { const s = this.s; s.mod = 'bot'; this.sajat.mutat(true, false); this._kuld({ a: 'bot' }); this.tipp(SZOVEG.dobasTipp); }
  _kapas() {
    const s = this.s, ora = this._ora(), ido = this._idoAll();
    const w = fajtaSulyok(ora, ido, s.tav || 10);
    let r = Math.random() * Object.values(w).reduce((a, b) => a + b, 0), f = 'keszeg';
    for (const [k, v] of Object.entries(w)) { r -= v; if (r <= 0) { f = k; break; } }
    s.hal = { f, kg: sulySorsol(f, Math.random()) };
    s.mod = 'kapas'; s.t = 0;
    this.hang.plip(s.cel); this.hang.csobban(s.cel, 0.15);
    this._rezeg(0.9, 0.6, 260);
    this._kuld({ a: 'kapas' });
    this.tipp(SZOVEG.kapas, true);
    this.stat.kapas++;
  }
  _bevag() {
    const s = this.s, H = HALAK[s.hal.f];
    s.mod = 'farad'; s.t = 0; s.d = s.cel.distanceTo(s.allas) || s.tav; s.fesz = 0.3; s.tulT = 0;
    const meret = H ? Math.min(1, (s.hal.kg - H.min) / (H.max - H.min) * 2.2) : 0;
    s.ero = H ? H.ero * (0.65 + 0.35 * meret) : 0.08;
    s.kit0 = s.kit = H ? H.kitartas * (0.55 + meret) : 2; s.meret = meret;
    // bevágásra a hal elindul: az első rántás a nagy halnál teljes erejű
    s.lokes = s.ero > 0.5 ? 1 : 0.4; s.lokesT = s.ero > 0.5 ? 1.0 + meret : 0.6; s.oldal = (Math.random() - 0.5) * 0.6; s.oldalV = 0;
    s.nehez = kacat(s.hal.f) ? KACATOK[s.hal.f].kg : 0;
    this.hang.csobban(s.cel, 0.6);
    this.tipp(SZOVEG.farad);
  }
  _szakad(szoveg) {
    const s = this.s;
    this.hang.pattan(); this._rezeg(1, 1, 420);
    this.J.felirat?.('ELSZAKADT', szoveg || veletlen(SZOVEG.szakadt), 3);
    this.J.razas?.(0.5);
    s.mod = 'bot'; s.hal = null; this.sajat.mutat(true, false);
    this._kuld({ a: 'szakadt' });
    this.stat.szakadt++;
  }
  _fogott() {
    const J = this.J, s = this.s, { f, kg } = s.hal, E = J.E;
    s.mod = 'fogott'; s.t = 0;
    this.sajat.halMutat(f, kg);
    this.hang.csobban(this.sajat.uszoPoz, 0.9);
    this._rezeg(0.4, 0.8, 200);
    const sz = veletlen(SZOVEG.fogas[f] || ['Megvan!']);
    J.felirat?.(`${nevNagy(f).toUpperCase()}${HALAK[f] ? ' — ' + sulySzoveg(kg) : ''}`, sz, 4.2);
    this._vegre(E.halFog(f, kg, this._nev()), r => { if (r && r.ok === false && r.hiba) J.uzen?.(r.hiba, true); });
    this._kuld({ a: 'fogott', h: f, kg });
    if (HALAK[f]) this._rekord(this._nev(), f, kg, true);
    this.stat.fogas++;
  }
  _nev() { return this.J.coop ? (this.J.coop.jatekosok?.find?.(j => j.id === this.J.coop.te)?.nev || 'Te') : 'Te'; }
  _rekord(nev, f, kg, sajat) {
    const most = this.rekordok.get(nev);
    if (!most || kg > most.kg) this.rekordok.set(nev, { f, kg });
    let elso = null; for (const [n, r] of this.rekordok) if (!elso || r.kg > elso[1].kg) elso = [n, r];
    if (elso && elso[0] === nev && this.rekordok.size > 1 && (!most || kg > most.kg)) {
      const t = SZOVEG.rekord(nev === this._nev() ? 'Te' : nev, nevNagy(f).toLowerCase(), sulySzoveg(kg));
      this.J.uzen?.(sajat ? SZOVEG.sajatRekord(nevNagy(f).toLowerCase(), sulySzoveg(kg)) : t);
    }
    this._tablaFrissit();
  }

  // ------------------------------------------------------------ rezgés (Gamepad API)
  _rezeg(eros, gyenge, ms) {
    try {
      const g = (navigator.getGamepads?.() || []).find(x => x && x.connected);
      const v = g?.vibrationActuator;
      if (v?.playEffect) { v.playEffect('dual-rumble', { startDelay: 0, duration: ms, strongMagnitude: Math.min(1, eros), weakMagnitude: Math.min(1, gyenge) })?.catch?.(() => {}); this.stat.kontrollerRezges++; }
      else if (g?.hapticActuators?.[0]?.pulse) { g.hapticActuators[0].pulse(Math.max(eros, gyenge), ms); this.stat.kontrollerRezges++; }
    } catch (e) { /* nincs rezgés */ }
  }

  // ------------------------------------------------------------ coop
  _kuld(o) {
    const c = this.J.kj?.coop;
    if (!c || c.allapot === 'vege' || !c.horgasz) return;
    try { c.horgasz(o); } catch (e) { console.error('[horgászat]', e); }
  }
  _esemeny(e) {
    if (e.type !== 'horgasz' || !e.ki) return;
    const c = this.J.kj?.coop; if (e.ki === c?.te) return;
    let t = this.tarsak.get(e.ki);
    if (!t) { t = { sz: new Szerelek(this.J.scene), a: 'el', x: 0, z: 0, f: 0, t: 0, hal: null }; this.tarsak.set(e.ki, t); }
    t.a = e.a; t.t = 0;
    if (e.x != null) { t.x = e.x; t.z = e.z; }
    if (e.f != null) t.f = e.f;
    if (e.a === 'el') { t.sz.torol(); this.tarsak.delete(e.ki); return; }
    if (e.a === 'dob') this.hang.csobban(new THREE.Vector3(t.x, this.H.viz, t.z), 0.3);
    if (e.a === 'kapas') this.hang.plip(new THREE.Vector3(t.x, this.H.viz, t.z));
    if (e.a === 'szakadt') { this.hang.pattan(); t.a = 'bot'; }
    if (e.a === 'fogott' && e.h) {
      t.sz.halMutat(e.h, e.kg || 1); t.halT = 3.2; t.a = 'bot';
      const nev = this.J.kj?.nevE?.(e.ki) || 'A társad';
      if (HALAK[e.h]) { this.J.uzen?.(`${nev} kifogott egy ${{ keszeg: 'keszeget', ponty: 'pontyot', csuka: 'csukát', harcsa: 'harcsát' }[e.h]}: ${sulySzoveg(e.kg)}.`); this._rekord(nev, e.h, e.kg, false); }
      else this.J.uzen?.(`${nev} kifogott egy ${KACATOK[e.h]?.nev || 'valamit'}. ${veletlen(SZOVEG.fogas[e.h] || [''])}`);
    }
  }
  _tarsLep(dt) {
    for (const [ki, t] of this.tarsak) {
      const tars = this.J.kj?.tarsak?.get(ki), o = tars?.obj;
      if (!o || !o.visible) { t.sz.mutat(false, false); continue; }
      t.t += dt;
      // a bot a társ jobb kezéből, előre-fel
      if (!t.kez) { t.kez = new THREE.Object3D(); t.kezSz = tars.sz; tars.sz?.fog?.(t.kez, 'R', { poz: [0, -0.06, 0.03] }); }
      if (t.kezSz !== tars.sz) { t.kez = null; continue; }
      t.kez.getWorldPosition(tv);
      if (tv.y < o.position.y + 0.4) tv.set(o.position.x, o.position.y + 1.05, o.position.z);
      const yaw = o.rotation.y;
      tv2.set(Math.sin(yaw), 0, Math.cos(yaw));
      const uszoban = t.a !== 'bot';
      const vege = tv3.set(t.x, this.H.viz, t.z);
      if (uszoban) { tv2.set(vege.x - tv.x, 0, vege.z - tv.z).normalize(); }
      tv2.multiplyScalar(0.62).add(new THREE.Vector3(0, 0.78, 0)).normalize();
      t.sz.botAllit(tv, tv2, t.a === 'farad' ? Math.min(1, t.f) : 0, vege);
      t.sz.mutat(true, uszoban);
      if (uszoban) {
        const bil = t.a === 'kapas' ? -0.09 : t.a === 'farad' ? -0.05 + Math.sin(t.t * 9) * 0.03 : Math.sin(t.t * 1.7) * 0.008;
        t.sz.uszoPoz.set(t.x, this.H.viz + 0.02 + bil, t.z);
        t.sz.uszo.position.copy(t.sz.uszoPoz);
        t.sz.vonalAllit(t.a === 'farad' ? Math.max(0, 0.35 - t.f * 0.35) : 0.35, this.H.viz);
      }
      if (t.sz.hal) {
        t.halT -= dt; t.sz.hal.position.copy(t.sz.hegy).add(new THREE.Vector3(0, -0.35 - (t.sz.hal.userData.lent || 0.2), 0)); t.sz.hal.rotation.z = Math.sin(t.t * 4) * 0.4;
        if (t.halT <= 0) t.sz.halTorol();
      }
    }
  }

  // ------------------------------------------------------------ a halőr
  _halor() {
    try {
      const sz = szereplo({ ...(V5_TIPUS.erdesz || {}), nev: 'Halőr', seed: 4711 });
      sz.obj.name = 'holtag:halor'; this.J.scene.add(sz.obj); sz.anim('all');
      this.halor = { sz, obj: sz.obj, hol: 'bode', fazis: 0 };
    } catch (e) { this.halor = null; }
  }
  _halorAktiv() { const o = this._ora(); return o >= 5.5 && o < 21.5; }
  _halorLep(dt) {
    const h = this.halor; if (!h) return;
    const J = this.J, cam = J.camera.position;
    const tavol = Math.hypot(cam.x - BODE.x, cam.z - BODE.z) > 260;
    h.obj.visible = this._halorAktiv() && !tavol;
    if (!h.obj.visible) return;
    // a körút a sim órájából (coopban mindenkinél ugyanott jár); esőben a bódéban marad
    const perc = J.S?.ido?.perc ?? 0, eso = this._idoAll().eso > 0.35;
    const ph = eso ? 0 : perc % HH.halorCiklus;
    h.ciklus = Math.floor(perc / HH.halorCiklus);
    let i = 0; while (i < KORUT.length - 2 && ph >= KORUT[i + 1][0]) i++;
    const a = KORUT[i], b = KORUT[i + 1], u = Math.min(1, Math.max(0, (ph - a[0]) / Math.max(1, b[0] - a[0])));
    const x = a[1] + (b[1] - a[1]) * u, z = a[2] + (b[2] - a[2]) * u;
    const megy = Math.hypot(b[1] - a[1], b[2] - a[2]) > 0.1 && u < 1;
    h.obj.position.set(x, J.V.talaj(x, z), z);
    if (megy) h.obj.rotation.y = Math.atan2(b[1] - a[1], b[2] - a[2]);
    else h.obj.rotation.y = ph < 145 ? -Math.PI / 2 : Math.PI / 2 + 0.6;
    h.hol = ph < 140 || ph >= 358 ? 'bode' : 'jaror';
    const anim = megy ? 'setal' : h.hol === 'bode' ? (h.sz.aktNev === 'beszel' ? 'beszel' : 'all') : 'csipore';
    if (h.sz.aktNev !== anim && !(anim === 'all' && h.sz.aktNev === 'beszel' && (h.beszelT = (h.beszelT || 0) + dt) < 3)) { h.sz.anim(anim); h.beszelT = 0; }
    h.sz.update(dt);
    // ellenőrzés: ha horgászol, és a halőr a körúton 9 m-en belül meglát (körutanként egyszer)
    const p = J.jatekos.pos;
    if (h.hol === 'jaror' && this.s.mod !== 'nincs' && this._halorEll !== h.ciklus && Math.hypot(p.x - x, p.z - z) < HH.halorLat) {
      this._halorEll = h.ciklus;
      this.ellenoriz();
    }
  }
  /** A halőr ellenőriz (a körúton magától; tesztből kézzel). */
  ellenoriz() {
    const J = this.J;
    return this._vegre(J.E.halorEllenoriz(), r => {
      if (!r?.ok) return;
      const t = SZOVEG.halor, sor = { rendben: t.jegyVan, csakEgy: t.csakEgy, birsag: t.birsag, nincsHal: t.nincsHal }[r.itelet] || t.jegyVan;
      J.felirat?.(r.itelet === 'birsag' ? `HALŐR — BÍRSÁG ${ft(r.birsag)}` : 'HALŐR', veletlen(sor), 4.5);
      if (r.itelet === 'birsag') { J.razas?.(0.6); this.hang.pattan(); }
      this._utolsoItelet = r.itelet;
    });
  }

  // ------------------------------------------------------------ kijelző
  _ui() {
    const d = document.createElement('div'); d.id = 'horgasz';
    d.innerHTML = `<div class="hg-tipp"></div><div class="hg-sav hg-ero"><i></i><b>DOBÓERŐ</b></div><div class="hg-sav hg-fesz"><i></i><u></u><b>ZSINÓR</b></div><div class="hg-tabla"></div>`;
    const st = document.createElement('style');
    st.textContent = `#horgasz{position:fixed;left:50%;bottom:120px;transform:translateX(-50%);z-index:30;pointer-events:none;font:600 15px/1.3 system-ui,sans-serif;color:#f4efe2;text-align:center;width:min(520px,90vw)}
#horgasz .hg-tipp{text-shadow:0 1px 3px #000c;margin-bottom:8px;min-height:20px}#horgasz .hg-tipp.sur{color:#ffd24a;font-size:20px}
#horgasz .hg-sav{position:relative;height:14px;border-radius:7px;background:#0008;border:1px solid #fff5;margin:6px auto;width:320px;display:none;overflow:hidden}
#horgasz .hg-sav i{position:absolute;left:0;top:0;bottom:0;width:0;background:linear-gradient(90deg,#7cc46a,#e8c84a)}
#horgasz .hg-fesz u{position:absolute;right:0;top:0;bottom:0;width:15%;background:#c0302a66}
#horgasz .hg-fesz i{background:linear-gradient(90deg,#6ab0d8,#e8c84a 70%,#e0402a)}
#horgasz .hg-sav b{position:absolute;inset:0;font-size:10px;letter-spacing:.12em;line-height:14px;color:#fffc}
#horgasz-tabla{z-index:30;pointer-events:none;color:#f4efe2;font:600 13px/1.35 system-ui,sans-serif;position:fixed;right:18px;top:120px;text-align:left;background:#1b1a16cc;border:1px solid #ffffff22;border-radius:8px;padding:8px 12px;font-size:13px;display:none;min-width:190px}
#horgasz-tabla h4{margin:0 0 4px;font-size:11px;letter-spacing:.14em;color:#e8c84a}`;
    document.head.appendChild(st); document.body.appendChild(d);
    const tabla = d.querySelector('.hg-tabla'); tabla.id = 'horgasz-tabla'; document.body.appendChild(tabla);   // a transzformált konténeren kívül
    this.el = { gy: d, tipp: d.querySelector('.hg-tipp'), ero: d.querySelector('.hg-ero'), eroI: d.querySelector('.hg-ero i'), fesz: d.querySelector('.hg-fesz'), feszI: d.querySelector('.hg-fesz i'), tabla: document.getElementById('horgasz-tabla') };
  }
  tipp(t, surgos = false) { if (this._tipp === t + surgos) return; this._tipp = t + surgos; this.el.tipp.textContent = t || ''; this.el.tipp.classList.toggle('sur', !!surgos); }
  _tablaFrissit() {
    const sor = [...this.rekordok].sort((a, b) => b[1].kg - a[1].kg).slice(0, 5)
      .map(([n, r], i) => `<div>${i === 0 ? '🏆 ' : ''}${n}: ${nevNagy(r.f).toLowerCase()}, ${sulySzoveg(r.kg)}</div>`).join('');
    this.el.tabla.innerHTML = `<h4>KI FOGTA A NAGYOBBAT?</h4>${sor || '<div>Még senki semmit.</div>'}`;
  }
  _kijelzo() {
    const s = this.s, p = this.J.jatekos.pos, J = this.J;
    const stegen = this.H.stegen(p.x, p.z) || Math.hypot(p.x - STEG.x0, p.z - STEG.z) < 6;
    this.el.gy.style.display = J.mod === 'jatek' && !J.ui?.isOpen?.() ? '' : 'none';
    this.el.ero.style.display = s.mod === 'tolt' ? 'block' : 'none';
    if (s.mod === 'tolt') this.el.eroI.style.width = (s.ero * 100).toFixed(0) + '%';
    this.el.fesz.style.display = s.mod === 'farad' ? 'block' : 'none';
    if (s.mod === 'farad') this.el.feszI.style.width = Math.min(100, s.fesz / 1.15 * 100).toFixed(0) + '%';
    this.el.tabla.style.display = (stegen || s.mod !== 'nincs') && (this.rekordok.size || this.J.coop) ? 'block' : 'none';
    if (s.mod === 'nincs') {
      let t = '';
      if (this._szabad()) {
        if (this.H.stegen(p.x, p.z)) t = `H / LB: bot elő${this.S.jegy ? '' : ' (jegy nélkül)'}`;
        else if (this._bodeNal()) t = !this._halorBent() ? 'A bódé most üres.' : !this.S.jegy ? `H / LB: napijegy (${ft(HAL.jegyAr)})` : this.S.szak.length || this.S.le ? `H / LB: a fogás eladása (${ft(this.S.ertek || 0)})` : 'A halőr a pult mögött. Jegyed van.';
        else if (J.belter?.hol?.() === 'konyha' && this.S.szak.some(h => HALAK[h.f])) t = 'H / LB: halászlé főzése a sparhelten';
      }
      this.tipp(t);
    }
  }

  // ------------------------------------------------------------ frame
  update(dt) {
    const J = this.J, s = this.s;
    s.t += dt;
    // coop-kapcsolat
    if (J.kj !== this._kj) {
      this._le?.(); this._le = null; this._kj = J.kj || null;
      for (const t of this.tarsak.values()) t.sz.torol(); this.tarsak.clear();
      if (this._kj) this._le = this._kj.coop.on(e => this._esemeny(e));
    }
    this.H.update(dt, this._ora(), J.camera.position);
    if (J.mod !== 'jatek') return;
    // kontroller: LB = H (az Y a receptfüzeté), RT = bal klikk
    this.K.lekerdez(dt);
    if (this.K.van) {
      if (this.K.le.LB && !this._y && this._szabad()) this.gomb();
      this._y = !!this.K.le.LB;
      const rt = this.K.ravasz[1] > 0.4;
      if (rt && !this._rt && this._szabad()) this._le_();
      if (!rt && this._rt) this._fel_();
      this._rt = rt;
    }
    this._halorLep(dt);
    this._tarsLep(dt);
    if (s.mod !== 'nincs') this._lep(dt);
    this._kijelzo();
  }
  _lep(dt) {
    const J = this.J, s = this.s, jt = J.jatekos, p = jt.pos, cam = J.camera;
    // a stégről lelépve / járműbe szállva / modal: a bot el
    if (J.jarmuvek?.vezet || J.I?.ust || (!this.H.stegen(p.x, p.z) && s.mod !== 'fogott')) { this._elrak('A botot a válladra veszed.'); return; }
    if (s.allas && (s.mod === 'var' || s.mod === 'kapas' || s.mod === 'farad') && Math.hypot(p.x - s.allas.x, p.z - s.allas.z) > 1.6) {
      if (s.mod === 'farad') this._szakad('Elindultál a bottal, a hal meg a másik irányba.'); else this._behuz();
    }
    // a bot helye: első személyben a kamera előtt jobbra; harmadik személyben a figura kezében
    const harmadik = jt.nezet === 'harmadik' && jt.figura?.obj?.visible;
    if (harmadik) {
      if (!this._kez || this._kezSz !== jt.figura) { this._kez = new THREE.Object3D(); this._kezSz = jt.figura; jt.figura.fog?.(this._kez, 'R', { poz: [0, -0.06, 0.03] }); }
      this._kez.getWorldPosition(tv);
    } else {
      tv.set(0.3, -0.46, -0.62).applyMatrix4(cam.matrixWorld);
    }
    cam.getWorldDirection(tv2); tv2.y = 0; tv2.normalize();
    const fel = s.mod === 'tolt' ? 0.55 + s.ero * 0.5 : s.mod === 'repul' ? 0.35 : s.mod === 'fogott' ? 0.42 : 0.62;   // töltéskor hátrahúzod
    const dir = tv3.copy(tv2).multiplyScalar(s.mod === 'tolt' ? 0.45 - s.ero * 0.6 : 0.7).add(new THREE.Vector3(0, fel, 0)).normalize();
    const ered = s.mod === 'farad' ? Math.min(1, s.fesz) : 0;
    this.sajat.botAllit(tv, dir, ered, this.sajat.uszoPoz);
    const viz = this.H.viz;
    switch (s.mod) {
      case 'tolt': s.ero = Math.min(1, s.ero + dt / HH.toltesIdo); if (!this._nyomva() && !J.TEST) this._dob(s.ero); break;
      case 'repul': {
        const u = Math.min(1, s.t / s.dur);
        this.sajat.uszoPoz.lerpVectors(s.honnan, s.cel, u); this.sajat.uszoPoz.y += Math.sin(u * Math.PI) * (1.5 + s.tav * 0.25) * (1 - u * 0.25);
        this.sajat.uszo.position.copy(this.sajat.uszoPoz); this.sajat.vonalAllit(0.05);
        if (u >= 1) this._becsapodik();
        break;
      }
      case 'var': {
        // ringás, piszkálás, aztán a kapás
        while (s.piszkal.length && s.t >= s.piszkal[0]) { s.piszkal.shift(); s.billen = 1; this.hang.plip(s.cel); this._rezeg(0, 0.25, 70); this.tipp(veletlen(SZOVEG.piszkal)); }
        s.billen = Math.max(0, s.billen - dt * 3.5);
        this.sajat.uszoPoz.set(s.cel.x, viz + 0.02 + Math.sin(s.t * 1.7) * 0.008 - s.billen * 0.035, s.cel.z);
        if (s.t >= s.var) this._kapas();
        break;
      }
      case 'kapas': {
        this.sajat.uszoPoz.set(s.cel.x + Math.sin(s.t * 13) * 0.05, viz - 0.1 - Math.min(0.08, s.t * 0.2), s.cel.z + s.t * 0.25);
        if (s.t > HH.kapasAblak) {
          this.hang.csobban(s.cel, 0.1); s.mod = 'var'; s.t = 0; s.var = (HH.varMin + Math.random() * HH.varMax) / kapasSzorzo(this._ora(), this._idoAll()); s.piszkal = [];
          J.uzen?.(veletlen(SZOVEG.lekeste)); this.stat.lekeste++; this._kuld({ a: 'mellett', x: s.cel.x, z: s.cel.z }); this.tipp(veletlen(SZOVEG.kapasVar));
        }
        break;
      }
      case 'farad': this._farad(dt); break;
      case 'fogott': {
        const hal = this.sajat.hal;
        if (hal) { hal.position.copy(this.sajat.hegy).add(new THREE.Vector3(0, -0.4 - (hal.userData.lent || 0.2), 0)); hal.rotation.z = Math.sin(s.t * 5) * 0.5 * Math.max(0, 1 - s.t / 3); }
        this.sajat.uszoPoz.copy(this.sajat.hegy).add(new THREE.Vector3(0, -0.35, 0));
        if (s.t > 3.2) { this.sajat.halTorol(); s.mod = 'bot'; this.sajat.mutat(true, false); this.tipp(SZOVEG.dobasTipp); }
        break;
      }
      default: break;
    }
    if (s.mod === 'var' || s.mod === 'kapas' || s.mod === 'farad' || s.mod === 'fogott') {
      this.sajat.uszo.position.copy(this.sajat.uszoPoz);
      this.sajat.vonalAllit(s.mod === 'farad' ? Math.max(0, 0.4 - s.fesz * 0.4) : s.mod === 'fogott' ? 0 : 0.3, s.mod === 'fogott' ? null : viz);
    }
  }
  /** Fárasztás: a hal húz (lökésekben), te tekersz; a feszülés a kettő különbsége. */
  _farad(dt) {
    const s = this.s, viz = this.H.viz, nyom = this._nyomva();
    s.lokesT -= dt;
    if (s.lokesT <= 0) {
      const nagy = Math.random() < 0.33;
      s.lokes = nagy ? 1 : 0.2 + Math.random() * 0.35; s.lokesT = nagy ? 0.6 + Math.random() * 1.1 : 0.5 + Math.random() * 1.4;
      s.oldalV = (Math.random() - 0.5) * (nagy ? 1.4 : 0.5);
      if (nagy && s.ero > 0.2) { this.hang.csobban(this.sajat.uszoPoz, 0.35 * s.ero); this._rezeg(0.7 * s.ero, 0.4, 180); }
    }
    const faradt = 0.3 + 0.7 * Math.max(0, s.kit / s.kit0);
    const huz = s.ero * s.lokes * faradt;
    const cel = nyom ? 0.22 + huz * 1.05 + s.nehez / 45 : huz * 0.32;
    s.fesz += (cel - s.fesz) * Math.min(1, dt * 5);
    if (nyom) s.d -= (HH.tekeres * (1 - 0.55 * (s.meret || 0)) - huz * 2.6 - s.nehez * 0.09) * dt;   // a nagy halat lassabban hozod
    else s.d += huz * 1.7 * dt;
    s.kit -= (nyom ? 1 : 0.55) * huz * dt;
    // a hal oldalra is úszik (az úszó vonalát húzza)
    s.oldal = Math.max(-1.2, Math.min(1.2, s.oldal + s.oldalV * dt));
    const a = s.allas, dirx = s.cel.x - a.x, dirz = s.cel.z - a.z, L = Math.hypot(dirx, dirz) || 1;
    const ux = dirx / L, uz = dirz / L, px = -uz, pz = ux;
    let x = a.x + ux * s.d + px * s.oldal * Math.min(1, s.d / 8) * 4, z = a.z + uz * s.d + pz * s.oldal * Math.min(1, s.d / 8) * 4;
    if (!this.H.vizben(x, z)) { s.oldal *= 0.9; s.oldalV = -s.oldalV; x = a.x + ux * s.d; z = a.z + uz * s.d; }
    this.sajat.uszoPoz.set(x, viz - 0.06 + Math.sin(s.t * 11) * 0.02 * s.lokes, z);
    // hang, rezgés
    this._kattT -= dt;
    if (this._kattT <= 0) { this._kattT = nyom ? 0.075 : 0.11; if (nyom || huz > 0.3) this.hang.kattan(nyom ? 0 : huz); }
    if (nyom) this.sajat.orsoForog(dt, 18);
    this._rezgT -= dt;
    if (this._rezgT <= 0) { this._rezgT = 0.12; if (s.fesz > 0.45) this._rezeg(Math.max(0, s.fesz - 0.7) * 1.5, s.fesz * 0.5, 130); }
    if (Math.floor(s.t * 4) !== this._feszKuldT) { this._feszKuldT = Math.floor(s.t * 4); this._kuld({ a: 'farad', x, z, f: s.fesz }); }
    // vége?
    if (s.fesz > 1) { s.tulT += dt; if (s.tulT > HH.szakadasIdo) { this._szakad(); return; } } else s.tulT = Math.max(0, s.tulT - dt * 2);
    this.tipp(s.fesz > 0.95 ? 'ENGEDJ! Mindjárt elszakad!' : s.d < 6 ? 'Mindjárt kint van…' : SZOVEG.farad, s.fesz > 0.95);
    if (s.d > HH.elvisz) { this._szakad(SZOVEG.elvitte); return; }
    if (s.d <= HH.partra) this._fogott();
  }

  /** Tesztkampó. */
  allapot() {
    const s = this.s, h = this.halor;
    return {
      mod: s.mod, ero: r2(s.ero), tav: r2(s.tav || 0), d: r2(s.d || 0), fesz: r2(s.fesz || 0), hal: s.hal, var: r2(s.var || 0),
      uszo: this.sajat.uszo.visible ? [r2(this.sajat.uszoPoz.x), r2(this.sajat.uszoPoz.y), r2(this.sajat.uszoPoz.z)] : null,
      bot: this.sajat.bot.visible, sim: this.S, stat: { ...this.stat }, ido: this._idoAll(), kapasSzorzo: r2(kapasSzorzo(this._ora(), this._idoAll())),
      tarsak: [...this.tarsak].map(([ki, t]) => ({ ki, a: t.a, uszo: t.sz.uszo.visible ? [r2(t.sz.uszoPoz.x), r2(t.sz.uszoPoz.z)] : null, bot: t.sz.bot.visible, hal: !!t.sz.hal })),
      rekordok: Object.fromEntries(this.rekordok), halor: h ? { hol: h.hol, x: r2(h.obj.position.x), z: r2(h.obj.position.z), latszik: h.obj.visible } : null,
      itelet: this._utolsoItelet || null, tipp: this.el.tipp.textContent,
    };
  }
}
