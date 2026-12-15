// Kisüsti UI v5 — a vezérlő: körmenü, leltár (táska + rejtekláda + gyorssáv), crafting, papír/LCD HUD, kontroller.
// A UI-ba építve indul: new UI(E, { v5: { kezbe, onIdo, … } }) → ui.v5 (lásd BEKOTES.md). Önállóan nem példányosítandó.
//
// Bemenet, ha semmi nincs nyitva:
//   Tab nyomva → körmenü (felengedve kézbe); Tab koppintás → elrak / az utolsó tárgy vissza · I leltár · C crafting
//   1–6 gyorssáv (ugyanaz újra: elrak) · 0 (HU billentyűzeten az 1 bal oldalán is) üres kéz · görgő: gyorssáv léptetés, az üres kézzel
//   kontroller: LB nyomva → körmenü, koppintva elrak / vissza · VIEW leltár · Y crafting · d-pad ←/→ gyorssáv léptetés, az üres kézzel
// 2026-11-25 (tulajdonos: „nem lehet visszaváltani puszta kézre”): az üres kéz minden váltási úton elérhető állapot.
import { Tarolo, mozgat, atrak, receptAllapot, elkeszit } from './leltar.js';
import { KorMenu } from './kormenu.js';
import { EmoteKerek } from '../../emote/kerek.js';
import { HE as EMOTE_HE } from '../../emote/emotek.js';
import { LeltarNezet } from './leltarNezet.js';
import { CraftNezet } from './craftNezet.js';
import { Kontroller, PAD } from './bemenet.js';
import { PiacNezet, BirodalomNezet, DontesLap } from './birodalomNezet.js';
import { TARGYAK, KATEGORIAK, RECEPTEK, ALLOMASOK } from '../minta-adat.js';

const TAB_TARTAS = 0.16;   // ennyi mp nyomva tartás után nyílik a körmenü (rövidebb: gyorsváltás)
const GORGO_LEPES = 40;    // görgő-delta (px) egy gyorssáv-lépéshez; egy egérkattanás ~100, a touchpad apránként gyűjt
/** Üres kéz billentyű: '0' (key) vagy a fizikai 1 bal oldali gombja (code Backquote; HU kiosztáson ennek a feliratán is 0 áll). */
export const URES_KEZ = e => e.key === '0' || e.code === 'Backquote' || e.code === 'Digit0' || e.code === 'Numpad0';
// a v5 saját hang-azonosítói → a meglévő hang.js hangjai (amíg az E menet nem ad sajátot)
const HANGOK = { kor_nyit: ['ui_click', 0.5], kor_kattan: ['ui_click', 0.25], kor_lapoz: ['ui_click', 0.4], fog: ['ui_click', 0.35], rak: ['ui_click', 0.45],
  csere: ['ui_click', 0.45], lep: ['ui_click', 0.18], lapoz: ['ui_click', 0.3], hiba: ['gyanu', 0.35], taska_nyit: ['gyumolcs', 0.5], taska_zar: ['ui_click', 0.3],
  lada_nyit: ['hordo_fedel', 0.6], fuzet_nyit: ['ui_click', 0.4], fuzet_zar: ['ui_click', 0.3], keszit_indul: ['ui_click', 0.3], kesz: ['uveg', 0.6], kezbe: ['ui_click', 0.35] };

export class V5 {
  constructor(ui, o = {}) {
    this.ui = ui; this.o = o;
    this.T = o.targyak || TARGYAK; this.KAT = o.kategoriak || KATEGORIAK; this.R = o.receptek || RECEPTEK; this.ALL = o.allomasok || ALLOMASOK;
    this.taska = o.taska || new Tarolo({ nev: 'Táska', alcim: 'vászon, kétszer foltozott', hely: 24, oszlop: 6, maxSuly: o.maxSuly ?? 30, targyak: this.T });
    // a leltár- és crafting-műveletek: alapból a saját modell (leltar.js); a játék a sim API-jára cserélheti (o.muveletek)
    this.M = { mozgat, atrak, receptAllapot, elkeszit, ...(o.muveletek || {}) };
    this.gyorssav = [null, null, null, null, null, null];
    this.kezben = null; this.elozo = null;
    this.allomas = 'kez'; this.kozeliLada = null;
    this.kontroller = new Kontroller();
    // billentyű ↔ kontroller váltáskor a nyitott nézet gombfeliratai újra
    PAD.figyelok.add(() => { if (this.emoteKor?.nyitva) this.emoteKor.rajzol(); if (this.kor.nyitva) this.kor.rajzol(); if (this.leltar.nyitva) this.leltar.rajzol(); if (this.craft.nyitva) this.craft.rajzol(); });
    this._idok = {};
    this.el = document.createElement('div');
    this.el.className = 'k5-reteg';
    ui.el.appendChild(this.el);
    this.kor = new KorMenu(this, this.el);
    // emote-kerék (js/emote/): G / LT nyomva; a választást a játék kapja (o.onEmote), az aktív emote-ot o.emoteAktiv adja
    this.emoteKor = new EmoteKerek(this, this.el, { valaszt: id => this.o.onEmote?.(id), aktiv: () => this.o.emoteAktiv?.() || null });
    this.gLe = null; this._ltLe = null;
    this.leltar = new LeltarNezet(this, this.el);
    this.craft = new CraftNezet(this, this.el);
    // a hat üzletág: bolt/vevőkör (E a helyszínen), birodalom-lap (B), küldetésszál-döntés
    this.piac = new PiacNezet(this, this.el);
    this.birod = new BirodalomNezet(this, this.el);
    this.dontes = new DontesLap(this, this.el);
    this.taska.on(() => { if (this.kezben && !this.T[this.kezben]?.mindig && !this.taska.hany(this.kezben)) this.kezbe(null); });
    this._ku = e => this._billFel(e);
    addEventListener('keyup', this._ku, true);
    // görgő gyalog: a gyorssáv léptetése, benne az üres kézzel (a nyitott körmenü a sajátját kezeli, kormenu.js)
    this._gorgoT = 0;
    this._wh = e => {
      if (this.nyitva() || this.ui.modal || (this.o.padJatek?.() ?? 'gyalog') === 'tilt') { this._gorgoT = 0; return; }
      this._gorgoT += e.deltaY;
      if (Math.abs(this._gorgoT) >= GORGO_LEPES) { this.leptet(Math.sign(this._gorgoT)); this._gorgoT = 0; }
    };
    addEventListener('wheel', this._wh, { passive: true });
    this.tabLe = null;
    ui.hud.gyorssav?.(this);
  }

  // ------------------------------------------------------------ API az integrátornak
  /** Kézbe veszi (null = üres kéz). A B menet `kezbe(targyId)` API-ját hívja; a telefon a telefont is nyitja. */
  kezbe(id) {
    if (id && !this.T[id]?.kezbe) return false;
    if (id === this.kezben) { if (id === 'telefon') this.ui.open('telefon'); return true; }
    if (this.kezben) this.elozo = this.kezben;   // az utolsó TÁRGY (nem az üres kéz): a koppintás ezt veszi vissza
    this.kezben = id;
    try { this.o.kezbe?.(id); } catch (e) { console.error(e); }
    this.hangot('kezbe');
    this.ui.hud.gyorssav?.(this);
    if (this.leltar.nyitva) this.leltar.rajzol();
    if (id === 'telefon' && this.o.telefonNyit !== false) this.ui.open('telefon');
    return true;
  }
  /** Nálad van-e (a csíny-eszközök „mindig” nálad vannak, a táskában nem foglalnak helyet). */
  elerheto(id) { return !!id && (!!this.T[id]?.mindig || this.taska.hany(id) > 0); }
  /** Elrak (üres kéz). */
  elrak() { return this.kezbe(null); }
  /** Koppintás (Tab / LB): kézben van valami → elrak; üres a kéz → az utolsó tárgy vissza. */
  koppint() { return this.kezbe(this.kezben ? null : (this.elerheto(this.elozo) ? this.elozo : null)); }
  /** Gyorssáv-léptetés (görgő, d-pad ←/→): az üres kéz a sor eleje, utána a nálad lévő gyorssáv-tárgyak.
   *  A telefont átugorja: kézbe véve megnyílik (modal), és elnyelné a görgetés folytatását; neki saját gombja van (F / ↑). */
  leptet(d) {
    const sor = [null, ...this.gyorssav.filter(id => this.elerheto(id) && !(id === 'telefon' && this.o.telefonNyit !== false))];
    if (sor.length < 2 && !this.kezben) return false;
    const most = Math.max(0, sor.indexOf(this.kezben));
    return this.kezbe(sor[(most + d + sor.length) % sor.length]);
  }
  gyorsra(n, id) {
    if (id) this.gyorssav = this.gyorssav.map(x => (x === id ? null : x));
    this.gyorssav[n] = id;
    this.ui.hud.gyorssav?.(this);
  }
  /** Rejtekláda megnyitása (a játék hívja, ha a játékos a ládánál E-t nyom). */
  nyitLada(lada) { this.kozeliLada = lada; this.kor.zar(false); this.craft.zar(); this.leltar.nyit(lada); }
  nyitLeltar() { this.kor.zar(false); this.craft.zar(); this.leltar.nyit(null); }
  /** Birodalom-lap (B); fokusz: üzletág-id. */
  nyitBirodalom(fokusz = null) { if (!this.o.E) return; this.kor.zar(false); this.craft.zar(); this.leltar.zar(); this.piac.zar(); this.birod.nyit(fokusz); }
  /** Bolt és vevőkör ott, ahol a játékos áll (a kötés adja: kozeliPiac). */
  nyitPiac(hely) { if (!this.o.E || !hely) return; this.kor.zar(false); this.craft.zar(); this.leltar.zar(); this.birod.zar(); this.piac.nyit(hely); }
  /** Küldetésszál-döntés (sim esemény: szal/dontes). */
  nyitDontes(e) { this.kor.zar(false); this.craft.zar(); this.leltar.zar(); this.piac.zar(); this.birod.zar(); this.dontes.nyit(e); }
  /** Crafting: a munkaállomás azonosítója (ALLOMASOK kulcsa), amelyiknél a játékos áll; nélküle 'kez'. */
  nyitCraft(allomas) { this.kor.zar(false); this.leltar.zar(); this.craft.nyit(allomas || this.allomas); }
  /** A játék frame-enként megmondhatja, melyik állomásnál / ládánál áll a játékos (null: semelyiknél). */
  hol({ allomas = 'kez', lada = null } = {}) { this.allomas = allomas || 'kez'; this.kozeliLada = lada; }
  nyitva(nev) {
    if (nev === 'kormenu') return this.kor.nyitva || this.emoteKor.nyitva;
    if (nev === 'emote') return this.emoteKor.nyitva;
    if (nev === 'leltar') return this.leltar.nyitva;
    if (nev === 'craft') return this.craft.nyitva;
    if (nev === 'piac') return this.piac.nyitva;
    if (nev === 'birod') return this.birod.nyitva;
    if (nev === 'dontes') return this.dontes.nyitva;
    if (nev === 'lap') return this.piac.nyitva || this.birod.nyitva || this.dontes.nyitva;
    return this.kor.nyitva || this.emoteKor.nyitva || this.leltar.nyitva || this.craft.nyitva || this.piac.nyitva || this.birod.nyitva || this.dontes.nyitva;
  }
  craftTarolok() { return this.kozeliLada ? [this.taska, this.kozeliLada] : [this.taska]; }

  // ------------------------------------------------------------ belső
  ido(szorzo, ki) {
    this._idok[ki] = szorzo;
    const sz = Math.min(1, ...Object.values(this._idok));
    if (sz !== this._idoSz) { this._idoSz = sz; this.o.onIdo?.(sz); }
  }
  hangot(id) { const h = HANGOK[id]; if (h) this.ui.hang(h[0], { vol: h[1] }); }
  valtozott() {
    if (this.leltar.nyitva) this.leltar.rajzol();
    if (this.craft.nyitva) this.craft.rajzol();
    if (this.piac.nyitva) this.piac.rajzol();
    if (this.birod.nyitva) this.birod.rajzol();
    this.kor.frissit();
    this.ui.hud.gyorssav?.(this);
  }
  elkeszult(R, r) {
    const [id, db] = r.ki;
    this.hangot('kesz');
    this.ui.hud.nyugta?.({ cim: r.cim || 'ELKÉSZÜLT', sorok: [[`${db} × ${this.T[id].nev}`, ''], ...R.be.map(([b, n]) => [`− ${n} × ${this.T[b].nev}`, ''])], lab: this.ALL[R.allomas].nev + ' · ' + this.ALL[R.allomas].hol });
    if (r.figy) this.ui.hud.naplo(r.figy, true);
    this.o.onKeszult?.(R.id, r);
  }
  _bezarult() { this.ui.hud.gyorssav?.(this); }

  /** keydown (a UI hívja elsőként). true → elnyelte. */
  billentyu(e) {
    if (this.ui.modal) return false;
    if (e.target?.matches?.('input, textarea')) return false;
    if (this.dontes.nyitva) return this.dontes.billentyu(e);
    if (this.birod.nyitva) return this.birod.billentyu(e);
    if (this.piac.nyitva) { if ((e.key || '').toLowerCase() === 'b') { this.piac.zar(); this.nyitBirodalom(); return true; } return this.piac.billentyu(e); }
    if (this.leltar.nyitva) return this.leltar.billentyu(e);
    if (this.craft.nyitva) return this.craft.billentyu(e, true);
    const k = e.key, kk = k.length === 1 ? k.toLowerCase() : k;
    if (this.emoteKor.nyitva) {
      if (kk === 'g') return true;
      if (k === 'Escape') { this.emoteKor.zar(false); return true; }
      if (k === 'ArrowRight' || kk === 'd' || k === 'ArrowDown' || kk === 's') { this.emoteKor.lep(1); return true; }
      if (k === 'ArrowLeft' || kk === 'a' || k === 'ArrowUp' || kk === 'w') { this.emoteKor.lep(-1); return true; }
      if (k === 'Enter' || k === ' ') { this.emoteKor.zar(true); return true; }
      return true;
    }
    if (this.kor.nyitva) {
      if (k === 'Tab') return true;
      if (k === 'Escape') { this.kor.zar(false); return true; }
      if (URES_KEZ(e)) { this.kor.uresKez(); return true; }
      if (kk === 'q') { this.kor.lapoz(-1); return true; }
      if (kk === 'e') { this.kor.lapoz(1); return true; }
      if (kk === 'arrowright' || k === 'ArrowRight' || kk === 'd' || k === 'ArrowDown' || kk === 's') { this.kor.lep(1); return true; }
      if (k === 'ArrowLeft' || kk === 'a' || k === 'ArrowUp' || kk === 'w') { this.kor.lep(-1); return true; }
      if (k === 'Enter' || k === ' ') { this.kor.zar(true); return true; }
      return true;
    }
    if (k === 'Tab') { if (!e.repeat && this.tabLe == null) this.tabLe = 0; return true; }
    if (kk === 'g' && this.o.onEmote) { if (!e.repeat && this.gLe == null) this.gLe = 0; return true; }
    if (e.repeat) return false;
    if (kk === 'i') { this.nyitLeltar(); return true; }
    if (kk === 'c') { this.nyitCraft(); return true; }
    if (kk === 'b') { this.nyitBirodalom(); return true; }
    if (/^[1-6]$/.test(k)) { const id = this.gyorssav[+k - 1]; if (this.elerheto(id)) this.kezbe(id === this.kezben ? null : id); return true; }
    if (URES_KEZ(e)) { this.elrak(); return true; }
    return false;
  }
  _billFel(e) {
    if (e.key === 'Tab') {
      if (this.kor.nyitva) { e.preventDefault(); this.kor.zar(true); }
      else if (this.tabLe != null && !this.ui.modal) this.koppint();   // koppintás: elrak / az utolsó tárgy vissza
      this.tabLe = null;
    }
    if ((e.key || '').toLowerCase() === 'g') {
      if (this.emoteKor.nyitva) { e.preventDefault(); this.emoteKor.zar(true); }
      else if (this.gLe != null && !this.ui.modal) this.o.onEmote?.('tap');   // koppintás: az utolsó emote újra / abbahagyja
      this.gLe = null;
    }
    if ((e.key === ' ' || e.key === 'Enter') && this.craft.nyitva) this.craft.billentyu(e, false);
  }
  /** Frame (a UI.update hívja, valós dt). */
  update(dt) {
    const ny = this.nyitva();
    if (ny !== this._nyElozo) { this._nyElozo = ny; this.ui.el.classList.toggle('k5-nyitva', ny); }
    if (this.tabLe != null && !this.kor.nyitva) { this.tabLe += dt; if (this.tabLe >= TAB_TARTAS) this.kor.nyit(); }
    if (this.gLe != null && !this.emoteKor.nyitva && !this.kor.nyitva) { this.gLe += dt; if (this.gLe >= EMOTE_HE.kerekTartas) this.emoteKor.nyit(); }
    const K = this.kontroller, { le, fel } = K.lekerdez(dt);
    if (le.size || fel.size || K.van) this._pad(le, fel, K, dt);
    this.craft.update(dt);
  }
  _pad(le, fel, K, dt) {
    if (this.ui.modal) return;
    if (this.dontes.nyitva || this.birod.nyitva || this.piac.nyitva) { if (le.has('B')) { this.piac.zar(); this.birod.zar(); } return; }
    if (this.leltar.nyitva) { this.leltar.kontroller(le); return; }
    if (this.craft.nyitva) { this.craft.kontroller(le, fel, K); return; }
    if (this.emoteKor.nyitva) {
      this._ltVolt = K.ravasz[0] > 0.5;
      const v = Math.hypot(...K.jobb) > Math.hypot(...K.bal) ? K.jobb : K.bal;
      this.emoteKor.kar(v);
      if (le.has('B')) { this.emoteKor.zar(false); this._ltLe = null; return; }
      if (le.has('A')) { this.emoteKor.zar(true); this._ltLe = null; return; }
      if (K.ravasz[0] < 0.3 && this._ltLe != null) { this.emoteKor.zar(true); this._ltLe = null; }
      return;
    }
    if (this.kor.nyitva) {
      const v = Math.hypot(...K.jobb) > Math.hypot(...K.bal) ? K.jobb : K.bal;
      this.kor.kar(v);
      if (le.has('RB') || le.has('RT')) this.kor.lapoz(1);
      if (le.has('LT')) this.kor.lapoz(-1);
      if (le.has('B')) { this.kor.zar(false); this._lbLe = null; return; }
      if (le.has('X')) { this.kor.uresKez(); this._lbLe = null; return; }   // X: üres kéz (a kar visszarugózik, a közép nem célozható)
      if (le.has('A')) { this.kor.zar(true); this._lbLe = null; return; }
      if (fel.has('LB')) { this.kor.zar(true); this._lbLe = null; }
      return;
    }
    // a játék mondja meg, szabad-e (járműben, üstnél, jelenetben nem; alkunál a ←/→ az áré)
    const jatek = this.o.padJatek?.() ?? 'gyalog';
    if (jatek === 'tilt') { this._lbLe = null; return; }
    if (le.has('LB')) this._lbLe = 0;
    // LT nyomva: emote-kerék; koppintás: az utolsó emote újra / abbahagyja
    if (this.o.onEmote && !this.o.fegyverKezben?.()) {   // fegyver kézben: az LT a célzásé (kontroller.js)
      const lt = K.ravasz[0] > 0.5;
      if (lt && this._ltLe == null && !this._ltVolt) this._ltLe = 0;
      if (this._ltLe != null) {
        if (lt) { this._ltLe += dt; if (this._ltLe >= EMOTE_HE.kerekTartas) this.emoteKor.nyit(); }
        else if (K.ravasz[0] < 0.3) { this._ltLe = null; this.o.onEmote('tap'); }
      }
      this._ltVolt = lt;
    }
    if (this._lbLe != null) {
      if (K.le.LB) { this._lbLe += dt; if (this._lbLe >= TAB_TARTAS) this.kor.nyit(); }
      else { this._lbLe = null; this.koppint(); }
    }
    if (le.has('VIEW')) this.nyitLeltar();
    if (le.has('Y')) this.nyitCraft();
    if (jatek !== 'alku' && (le.has('BAL') || le.has('JOBB'))) this.leptet(le.has('JOBB') ? 1 : -1);
  }
}
