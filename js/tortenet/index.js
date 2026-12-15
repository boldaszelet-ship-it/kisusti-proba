// Kisüsti — a történeti réteg belépési pontja: intró, tutorial („Nagyapa cetlijei”), történeti jelenetek, reggeli Hírmondó.
// A jatek.js-ből három hívás köti be: ujJatek(E) az új játék végén, esemeny(e) a sim eseményeire, step(dt) a fő hurok végén;
// a próbák kampói a window.__teszt-be kerülnek (tesztKampok). Az állapot az E.s.tortenet-ben él (mentéssel együtt megy);
// régi mentésnél nincs ilyen mező: ott sem intró, sem tutorial nem indul újra, a jelenetek viszont élesíthetők.
import { Intro } from './intro.js';
import { Tutorial } from './tutorial.js';
import { Jelenetek } from './jelenet.js';
import { Fejezetek } from './kuldetes.js';   // v8: fejezetek, küldetések, rendezett átvezetők (TERV-v8)
import { Titkok } from './titkok.js';         // TERV-v7 6.: a négy családi titok mint sztori-küldetés
import { Hetfo } from './hetfo.js';           // v9 (TERV-v9 3.): „Egy hét”, a Hétfő (data/het.js)
import { Kedd } from './kedd.js';             // v9: a Kedd (a Hétfő zárókártyája után magától indul)
// v9 MAX (TERV-MAX.md 1.): Szerda–Vasárnap; mindegyik az előző nap zárása után magától indul (amíg csonk, auto = false)
import { Szerda } from './szerda.js';
import { Csutortok } from './csutortok.js';
import { Pentek } from './pentek.js';
import { Szombat } from './szombat.js';
import { Vasarnap } from './vasarnap.js';
import { JELENETEK } from '../../data/tortenet.js';
import { gyoker, hirmondo, TH } from './kozos.js';
import { HIRMONDO_FUZET } from '../../data/tortenet.js';
import { INTRO_V9_GEP } from '../../data/het_intro.js';   // v9 intró: hideg nyitás, cím, érkezés (2026-12-12)

const Q = new URLSearchParams(location.search);
/** v9 (D-topshelf-20261211-01..03): az új játék az „Egy hét” Hétfőjével indul; a v8 folyam (tor-intró, tutorial,
 *  I. fejezet, titkok) a ?v8 kapcsolóval érhető el. */
export const V9 = !Q.has('v8');

export class Tortenet {
  constructor(J) {
    this.J = J; this.E = null;
    gyoker();
    this.intro = new Intro(J);
    this.tut = new Tutorial(J, this);
    this.jel = new Jelenetek(J, this);
    this.f = new Fejezetek(J, this);
    this.titok = new Titkok(J, this);
    this.hetfo = new Hetfo(J, this);
    this.kedd = new Kedd(J, this);
    /** A nap-lánc a Kedd után (sorrendben); a felület a kedd.js-é (napCsonk.js). */
    this.napok = [Szerda, Csutortok, Pentek, Szombat, Vasarnap].map(C => new C(J, this));
    // v9: a v8 I. fejezete (Ernő a kapuban, a fuvar) magától nem indul; a próbák kampói (f1Indit…) továbbra is működnek
    if (V9) this.f.auto_ = false;
    // tesztmódban a jelenetek nem élesednek maguktól (a probe_jatek determinisztikus marad); a kampó vagy ?jelenetek=1 igen
    this.jel.auto = !J.TEST || Q.has('jelenetek');
  }
  /** A mentett történeti állapot (a sim állapotában, így a mentés viszi). */
  get TS() { return this.E?.s?.tortenet || null; }
  _kot(E) {
    this.E = E;
    if (!E?.s) return;   // coop-vendég (proxy): a történetet a gazda futtatja
    const TS = E.s.tortenet ||= {};
    TS.flag ||= {}; TS.jel ||= {}; TS.hirSor ||= []; TS.masnap ||= [];
    this.tut.ujraKot(); this.jel.ujraKot(); this.f.ujraKot(); this.titok.ujraKot(); this.hetfo.ujraKot(); this.kedd.ujraKot();
    for (const n of this.napok) n.ujraKot();
  }

  /** Új játék (a jatek.js ujJatek() végén): intró a sim indulása előtt, utána a tutorial. Tesztmódban egyik sem indul
   *  magától (?intro=1 / ?tutorial=1 vagy a kampók). */
  ujJatek(E) {
    this._kot(E);
    if (!this.TS) return;
    // v9: nincs tor-intró (a temetés ma van); a v9 intró (nagyapa halála, a busz, a konyha) a sim előtt fut, a végén a
    // kamera a konyhában a játékos szeme, és a Hétfő az ébredéssel folytatódik (a lépés a játék első képkockáján lép be)
    if (V9 && this.hetfo.auto) { this.hetfo.indit(); if (!this.J.TEST || Q.has('intro')) this.intro.indit({ adat: INTRO_V9_GEP }); return; }
    const J = this.J, intro = !J.TEST || Q.has('intro'), tutorial = !J.TEST || Q.has('tutorial');
    if (tutorial) this.tut.indit();
    // átugrás után a kihagyás-cetli 5,5 mp-ig látszik: a tutorial első cetlije utána jön, nem helyette
    // az intró vége: a tutorial indul, és a reggeli nyitány-zene (js/menuzene.js) egyszer végigszól az udvaron
    if (intro) this.intro.indit({ vege: atugorva => { this.tut.indulT = atugorva ? TH.intro.kihagyasCetliMp + 0.6 : TH.tut.elsoKesleltetes; window.__menuzene?.reggel?.(); } });
  }
  esemeny(e) {
    if (!this.TS || this.J.E !== this.E) return;
    this.tut.esemeny(e);
    this.jel.esemeny(e);
    this.f.esemeny(e);
    this.titok.esemeny(e);
    if (e.type === 'het') this._hetHir(e);
  }
  /** v6, a hét célja: a kipipált név és a vasárnapi zárás a másnapi Hírmondóba kerül. */
  _hetHir(e) {
    const H = HIRMONDO_FUZET, nap = this.E.day() + 1;
    const cim = e.mit === 'kipipalva' ? H.kipipalva[e.vevo] : e.mit === 'kesz' ? H.kesz : e.mit === 'zarva' ? H.zarva(e.elmaradt.length) : null;
    if (cim) this.TS.hirSor.push({ nap, cim });
  }
  step(dt) {
    if (this.J.E !== this.E) this._kot(this.J.E);
    if (!this.TS || this.J.mod !== 'jatek') return;
    // a Hétfő alatt csak a főzés tutorialja és a Hétfő fut (a v8 jelenetei, fejezete és titkai hallgatnak)
    if (this.hetfo.aktiv()) { this.tut.step(dt); this.tut._hir(); this.hetfo.step(dt); return; }
    // a Kedd: a Hétfő zárókártyájának bezárása után magától indul (a közös DOM a Keddé, a Hétfő step-je nem fut)
    if (V9 && this.hetfo.H?.kesz && !this.TS.kedd && this.kedd.auto) this.kedd.indit();
    if (this.kedd.aktiv()) { this.tut._hir(); this.kedd.step(dt); return; }
    // Szerda–Vasárnap: az előző nap zárása (H.kesz) után a következő magától indul; az aktív nap viszi a képkockát
    let elozo = this.kedd;
    for (const n of this.napok) {
      if (V9 && elozo.H?.kesz && !this.TS[n.id] && n.auto) n.indit();
      if (n.aktiv()) { this.tut._hir(); n.step(dt); return; }
      elozo = n;
    }
    for (const n of this.napok) n.step(dt);
    this.kedd.step(dt);
    this.hetfo.step(dt);
    this.tut.step(dt);
    this.jel.step(dt);
    this.tut._hir();
    this.f.step(dt);   // utolsó (a titkokkal): az átvezető a rajzolás előtt írja felül a kamerát
    this.titok.step(dt);
  }
  hirmondoMutat(cim) { hirmondo(cim); }
  /** A mostani cél (küldetés lépése, különben a tutorial cetlije): a HUD teendőlistája és a minitérkép olvassa. */
  aktivCel() {
    if (!this.TS) return null;
    // a Hétfő alatt csak a Hétfő célja (és a főzés alatt a tutorialé) — a v8 fejezet és a titkok hallgatnak
    if (this.hetfo.aktiv()) { try { return this.hetfo.aktivCel() || (this.TS.tut?.aktiv ? this.tut.aktivCel?.() : null) || null; } catch { return null; } }
    if (this.kedd.aktiv()) { try { return this.kedd.aktivCel() || null; } catch { return null; } }
    for (const n of this.napok) if (n.aktiv()) { try { return n.aktivCel() || null; } catch { return null; } }
    try { return this.hetfo.aktivCel?.() || this.f.aktivCel?.() || this.titok.aktivCel?.() || this.tut.aktivCel?.() || null; } catch { return null; }
  }

  /** A próbák kampói (window.__teszt). render: a jatek.js rajzolója. */
  tesztKampok({ render }) {
    const T = this, J = this.J;
    return {
      ...this.f.kampok(),
      ...this.titok.kampok(),
      ...this.hetfo.kampok(),
      ...this.kedd.kampok(),
      ...Object.assign({}, ...this.napok.map(n => n.kampok())),
      /** A nap-lánc állapota (a próbáknak): melyik nap fut, melyik kész. */
      napLanc: () => ['hetfo', 'kedd', ...this.napok.map(n => n.id)].map(id => ({ id, aktiv: id === 'hetfo' ? T.hetfo.aktiv() : id === 'kedd' ? T.kedd.aktiv() : !!T.napok.find(n => n.id === id)?.aktiv(), kesz: !!T.TS?.[id]?.kesz, csonk: !!T.napok.find(n => n.id === id)?.csonk })),
      /** Az intró indítása kézi léptetéssel (tesztben nincs saját képkocka-hurok). */
      introIndit(mi) { if (T.E !== J.E) T._kot(J.E); return T.intro.indit({ kezi: true, adat: mi === 'v9' ? INTRO_V9_GEP : undefined }); },
      /** Az intró léptetése sec mp-cel (30 Hz), utána rajzolás. */
      introLep(sec, rajz = true) { const n = Math.max(1, Math.round(sec * 30)); for (let i = 0; i < n && T.intro.fut; i++) T.intro.lep(1 / 30); if (rajz) render(); return T.intro.fut ? T.intro.t : -1; },
      /** Ugrás az intró adott idejére (t mp), a köztes sávok lefutnak (hang nélkül nem számít). */
      introIdo(t, rajz = true) { while (T.intro.fut && T.intro.t < t) T.intro.lep(Math.min(1 / 30, t - T.intro.t + 1e-6)); if (rajz) render(); return T.intro.fut ? T.intro.t : -1; },
      introUgrik() { T.intro.ugrik(); render(); return { fut: T.intro.fut, mod: J.mod, atugorva: !!T.intro.atugorva }; },
      introAllapot: () => ({ fut: T.intro.fut, t: T.intro.t, mod: J.mod, fov: J.camera.fov, id: T.intro.D?.id || null, hossz: T.intro.D?.hossz ?? null, atugorva: !!T.intro.atugorva }),
      tutorialIndit() { if (T.E !== J.E) T._kot(J.E); T.tut.indit(); T.tut.indulT = 0; return true; },
      tutorialKihagy() { T.tut.kihagy(); return true; },
      tutorialAllapot() {
        const t = T.TS?.tut, a = T.tut.akt;
        return t ? { aktiv: t.aktiv, fejezet: t.fejezet, lepes: a?.id || null, utasitas: T.tut.utas ? a?.utasitas : null, kesz: Object.keys(t.kesz).filter(k => !t.kihagyva[k]),
          kihagyva: Object.keys(t.kihagyva), horog: { ...t.horog }, idoSzorzo: J.E.s.idoSzorzo || 1, flag: { ...T.TS.flag } } : null;
      },
      /** Egy jelenet élesítése és indítása (a feltételtől függetlenül). o.helyben: a játékost a helyszínre teszi. */
      jelenetInditas(id, o = {}) {
        if (T.E !== J.E) T._kot(J.E);
        const j = JELENETEK.find(x => x.id === id); if (!j) return false;
        delete T.TS.jel[id];
        T.jel._leallit(false);
        T.jel.elesit(j, o.ev || null);
        if (o.helyben !== false) { const [x, z] = T.jel._pos(j, T.TS.jel[id]); J.hely(x + (o.dx ?? 0), z + (o.dz ?? -5), o.yaw ?? 180, -4); }
        T.jel._helyszinTorol(id);
        T.jel._helyszin(j, T.TS.jel[id]);
        for (const f of Object.values(T.jel.helyszin[id]?.figurak || {})) if (f.seta) { f.seta.t = f.seta.dur; f.update(0); }
        if (T.jel.helyszin[id]) { T.jel.helyszin[id].kesz = true; T.jel.helyszin[id].autoLep?.(99); }
        return T.jel.indit(id);
      },
      jelenetValaszt: i => T.jel.valaszt(i),
      jelenetAllapot() {
        const F = T.jel.fut;
        return { fut: F ? { id: F.id, fazis: F.fazis, sor: F.i, sorok: F.sorok.length } : null, jel: JSON.parse(JSON.stringify(T.TS?.jel || {})), flag: { ...(T.TS?.flag || {}) }, nagy: T.TS?.nagy || null, hirSor: [...(T.TS?.hirSor || [])] };
      },
      tortenetAllapot: () => JSON.parse(JSON.stringify(T.TS || null)),
    };
  }
}
