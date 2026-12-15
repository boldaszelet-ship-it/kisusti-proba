// Kisüsti v6 — „A hét célja”: nagyapa füzetének hét előre kifizetett rendelése (data/hetcel.js).
// A rendelések a piac rendes rendelései (cimke: 'fuzet'), így a kapunál a vevő ugyanúgy megjelenik és átvehető,
// mint bármelyik másik. A különbség: az ár a boríték (nem alkuképes), az ablak napról napra továbbcsúszik
// vasárnap 20:00-ig, és a hét végén a füzet kiértékelődik (jutalom vagy vevőnkénti következmény).
import { HET_RENDELESEK, HET_CEL } from '../data/hetcel.js';

const ora = m => { const x = Math.floor(((m % 1440) + 1440) % 1440); return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };
const NAPNEV = ['hétfő', 'kedd', 'szerda', 'csütörtök', 'péntek', 'szombat', 'vasárnap'];

export function initHet(s) {
  s.het = { allapot: 'fut', indult: false, tetelek: Object.fromEntries(HET_RENDELESEK.map(t => [t.vevo, { allapot: 'var', rendeles: null, boritek: 0 }])) };
}

export const hetcel = {
  _hetHatarido() { return (HET_CEL.hataridoNap - 1) * 1440 + HET_CEL.hataridoOra * 60; },
  /** A nap ablaka (abszolút perc); vasárnap a határidőig tart. */
  _hetAblak(nap) {
    const t0 = (nap - 1) * 1440;
    return [t0 + HET_CEL.ablak[0] * 60, Math.min(t0 + HET_CEL.ablak[1] * 60 + (nap === HET_CEL.hataridoNap ? (HET_CEL.hataridoOra - HET_CEL.ablak[1]) * 60 : 0), this._hetHatarido())];
  },
  /** Óránként (empire tick): indítás, a napi vevők, a lekésett ablak továbbcsúsztatása, a határidő. */
  _hetOra() {
    if (!this.s.het) { if (this.day() > 1) return; initHet(this.s); }
    const H = this.s.het;
    if (H.allapot !== 'fut') return;
    const now = this.now(), nap = this.day();
    if (!H.indult) {
      H.indult = true;
      this.s.uzenetek.push({ id: 'm' + (++this.s.nextId), kitol: 'nagyapa', nev: 'Nagyapa füzete', szoveg: HET_CEL.nyito, ido: now, olvasva: false });
      this.emit({ type: 'het', mit: 'indul', cim: HET_CEL.cim, szoveg: HET_CEL.inditas });
    }
    if (now >= this._hetHatarido()) return this._hetZar();
    for (const t of HET_RENDELESEK) {
      const T = H.tetelek[t.vevo];
      if (T.allapot === 'kesz' || T.allapot === 'elmaradt') continue;
      const r = T.rendeles && this.s.rendelesek[T.rendeles];
      // a történeti réteg (forceOrder) lezárhatta: újranyitjuk
      if (T.allapot === 'nyitott' && (!r || (r.allapot !== 'elfogadva' && r.allapot !== 'uj'))) { T.allapot = 'var'; T.rendeles = null; }
      if (T.allapot === 'var') {
        if (nap < t.nap) continue;
        const ab = this._hetAblak(nap);
        if (now >= ab[1]) continue;              // a mai ablak már elment: holnap reggel nyílik
        if (this.hour() < HET_CEL.ablak[0] - 1) continue;   // az SMS reggel 7-kor jön, nem éjfélkor
        this._hetNyit(t, T, ab);
      } else if (r && now > r.ablak[1]) {
        const ab = this._hetAblak(nap + 1);
        if (ab[0] >= this._hetHatarido()) continue;   // nincs több nap: a határidő zár
        r.ablak = ab;
        if (!r.kesett) this._sms(t.vevo, r.nev, HET_CEL.kesik);   // egyszer szól, utána csak jön
        r.kesett = true;
      }
    }
  },
  _hetNyit(t, T, ab) {
    const st = this.s.vevok[t.vevo];
    if (!st) return;
    if (st.nyitott && this.s.rendelesek[st.nyitott]) { this.s.rendelesek[st.nyitott].allapot = 'elutasitva'; st.nyitott = null; }
    if (st.allapot !== 'aktiv') st.allapot = 'aktiv';
    const r = this._ujRendeles(t.vevo, { l: t.l, minQ: t.minQ, minFok: t.minFok ?? null, hely: HET_CEL.hely, ablak: ab, csendes: true, cimke: 'fuzet' });
    r.gyumolcs = t.gyumolcs; r.maxFok = t.maxFok ?? null; r.hatas = null;
    T.boritek = T.boritek || r.ar;
    r.ar = T.boritek;
    T.allapot = 'nyitott'; T.rendeles = r.id;
    const vasarnap = ab[1] >= this._hetHatarido();
    this._sms(t.vevo, r.nev, `${t.jon} Füzet: ${this.wishText(r)}. A kapunál, ${ora(ab[0])}–${ora(ab[1])}. Átadáskor a tiéd a boríték: ${this.ft(r.ar)}.${vasarnap ? ' Ez az utolsó nap.' : ''}`, { rendeles: r.id });
    this.emit({ type: 'het', mit: 'jon', vevo: t.vevo, nev: r.nev });
  },
  /** A piac deliver() hívja a sikeres átadás után. */
  _hetSzallitva(r) {
    const H = this.s.het; if (!H || H.allapot !== 'fut') return;
    const T = H.tetelek[r.vevo]; if (!T || T.rendeles !== r.id) return;
    T.allapot = 'kesz';
    const hatra = Object.values(H.tetelek).filter(x => x.allapot !== 'kesz').length;
    this.emit({ type: 'het', mit: 'kipipalva', vevo: r.vevo, nev: r.nev, boritek: r.ar, raadas: Math.max(0, (r.fizetett ?? r.ar) - r.ar), hatra });
    if (!hatra) {
      H.allapot = 'kesz'; H.nap = this.day();
      const J = HET_CEL.jutalom;
      for (const t of HET_RENDELESEK) { const st = this.s.vevok[t.vevo]; if (st) st.huseg = Math.min(100, st.huseg + J.huseg); }
      this.addXp(J.xp);
      this.s.uzenetek.push({ id: 'm' + (++this.s.nextId), kitol: 'nagyapa', nev: 'Nagyapa füzete', szoveg: HET_CEL.kesz, ido: this.now(), olvasva: false });
      this.emit({ type: 'het', mit: 'kesz', szoveg: HET_CEL.kesz, xp: J.xp, huseg: J.huseg });
      this.emit({ type: 'sfx', id: 'kuldetes' });
    }
  },
  _hetZar() {
    const H = this.s.het, B = HET_CEL.buntetes, elmaradt = [];
    for (const t of HET_RENDELESEK) {
      const T = H.tetelek[t.vevo];
      if (T.allapot === 'kesz') continue;
      const r = T.rendeles && this.s.rendelesek[T.rendeles];
      if (r && (r.allapot === 'elfogadva' || r.allapot === 'uj')) r.allapot = 'lejart';
      T.allapot = 'elmaradt';
      const st = this.s.vevok[t.vevo];
      if (st) { st.huseg = Math.max(0, st.huseg - B.huseg); if (st.nyitott === T.rendeles) st.nyitott = null; st.kov = this.now() + B.szunetNap * 1440; }
      this._sms(t.vevo, r?.nev || t.vevo, HET_CEL.elmaradt);
      elmaradt.push(t.vevo);
    }
    H.allapot = 'zarva'; H.nap = this.day();
    const szoveg = HET_CEL.bukas(elmaradt.length);
    this.msg(szoveg);
    this.emit({ type: 'het', mit: 'zarva', elmaradt, szoveg });
  },
  /** Pillanatkép a UI-nak. */
  hetCel() {
    const H = this.s.het;
    if (!H) return null;
    const now = this.now(), hat = this._hetHatarido();
    const tetelek = HET_RENDELESEK.map(t => {
      const T = H.tetelek[t.vevo], r = T.rendeles && this.s.rendelesek[T.rendeles];
      return { vevo: t.vevo, nev: r?.nev || this.s.vevok[t.vevo] && (this.customers().find(c => c.id === t.vevo)?.nev) || t.vevo,
        nap: t.nap, napNev: NAPNEV[(t.nap - 1) % 7], l: t.l, gyumolcs: t.gyumolcs, allapot: T.allapot, boritek: T.boritek,
        ablak: r && (r.allapot === 'elfogadva' || r.allapot === 'uj') ? [...r.ablak] : null };
    });
    const kesz = tetelek.filter(t => t.allapot === 'kesz').length;
    return { allapot: H.allapot, zarNap: H.nap ?? null, cim: HET_CEL.cim, hatarido: hat, hatraPerc: Math.max(0, hat - now), kesz, osszes: tetelek.length,
      hianyL: tetelek.filter(t => t.allapot !== 'kesz').reduce((a, t) => a + t.l, 0),
      boritekKesz: tetelek.filter(t => t.allapot === 'kesz').reduce((a, t) => a + t.boritek, 0), tetelek };
  },
};
