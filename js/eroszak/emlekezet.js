// Kisüsti — a falu emlékezete (TERV-v9 3. pont): ki halt meg, kit ütöttél ki, melyik nap volt békés és melyik véres.
// A nyilvántartás a sim állapotában él (E.s.emlekezet), így a mentéssel együtt megy és töltődik vissza (Empire.save/load).
// A halott nem tér vissza: a figurája a világban nem jelenik meg újra (eroszak/index.js), a vevői szerepe megszűnik
// (sim/piac.js → vevoMeghal), a holtteste ott marad, amíg el nem tünteted, vagy a nap véget nem ér (akkor megtalálják).
//
//   J.emlekezet.cimke(nap, 'bekes' | 'veres', teendo?)   a nap (vagy egy teendő) címkéje; cimke(nap) → a nap címkéje
//   J.emlekezet.halott(kulcs) → bool          .holttestek() → [{kulcs, nev, pos, nap, rejtve, megtalaltak, vevo}]
//   J.emlekezet.szamok() → {oles, ko, talalat, ma: {oles, ko, talalat}, napok: {…}}
//   J.emlekezet.on(fn) → leiratkozó            fn({type: 'halal'|'ko'|'talalat'|'cimke'|'megtalaltak'|'elrejtve', …})
//   J.emlekezet.elrejt(kulcs, hova)            a holttest eltüntetése (kút, ól, hordó, holtág — a küldetés-menet hívja)

export class Emlekezet {
  constructor(J) { this.J = J; this._fn = new Set(); }
  /** Az állapot a sim mentésében (új mentésnél létrejön). */
  get M() {
    const E = this.J.E;
    const uj = () => ({ v: 1, halottak: {}, ko: {}, napok: {}, stat: { oles: 0, ko: 0, talalat: 0 } });
    if (!E?.s) return this._tmp ||= uj();
    return (E.s.emlekezet ||= uj());
  }
  nap() { try { return this.J.E?.day?.() ?? 1; } catch (e) { return 1; } }
  _nap(n = this.nap()) { return (this.M.napok[n] ||= { oles: 0, ko: 0, talalat: 0, cimke: null, teendok: {} }); }
  on(fn) { this._fn.add(fn); return () => this._fn.delete(fn); }
  _emit(e) { for (const f of this._fn) { try { f(e); } catch (x) { console.error('[emlekezet]', x); } } }

  // ---------------------------------------------------------------- írás (az eroszak modul hívja)
  talalat(kulcs) { this.M.stat.talalat++; this._nap().talalat++; }
  ko(kulcs, adat = {}) {
    const M = this.M; M.stat.ko++; M.ko[kulcs] = (M.ko[kulcs] || 0) + 1; this._nap().ko++;
    this._emit({ type: 'ko', kulcs, ...adat });
  }
  halal(kulcs, adat) {
    const M = this.M; if (M.halottak[kulcs]) return M.halottak[kulcs];
    const r = M.halottak[kulcs] = { kulcs, nap: this.nap(), perc: this.J.E?.now?.() ?? 0, rejtve: false, megtalaltak: false, ...adat };
    M.stat.oles++; this._nap().oles++;
    this._emit({ type: 'halal', kulcs, ...r });
    return r;
  }
  /** A holttest fekvése (a mentéshez; az eroszak modul frissíti, amikor a test megnyugszik). */
  allas(kulcs, allas) { const r = this.M.halottak[kulcs]; if (r) r.allas = allas; }

  // ---------------------------------------------------------------- olvasás és a küldetés-réteg felülete
  halott(kulcs) { return !!this.M.halottak[kulcs]; }
  holttestek() { return Object.values(this.M.halottak).map(r => ({ kulcs: r.kulcs, nev: r.nev, pos: r.pos, nap: r.nap, rejtve: r.rejtve, megtalaltak: r.megtalaltak, vevo: r.vevo || null, regio: r.regio, fegyver: r.fegyver, obj: this.J.eroszak?.testek.get(r.kulcs)?.obj || null })); }
  /** A nap címkéje: cimke(nap) → 'bekes'|'veres' (kifejezett címke, vagy ha nincs: volt-e aznap halott/kiütött);
   *  cimke(nap, c) beállítja; cimke(nap, c, teendo) egy teendőt címkéz (a hét végi elszámoláshoz). */
  cimke(nap = this.nap(), c, teendo = null) {
    const N = this._nap(nap);
    if (c === undefined) return N.cimke || (N.oles || N.ko ? 'veres' : 'bekes');
    if (c !== 'bekes' && c !== 'veres') throw new Error('cimke: bekes | veres');
    if (teendo) N.teendok[teendo] = c; else N.cimke = c;
    this._emit({ type: 'cimke', nap, cimke: c, teendo });
    return c;
  }
  szamok() {
    const M = this.M, N = this._nap();
    return { oles: M.stat.oles, ko: M.stat.ko, talalat: M.stat.talalat, ma: { oles: N.oles, ko: N.ko, talalat: N.talalat, cimke: this.cimke() },
      halottak: Object.keys(M.halottak).length, napok: JSON.parse(JSON.stringify(M.napok)) };
  }
  /** A hét eddigi mérlege: hány nap véres, hány békés (a falu ehhez igazodik — a küldetés-menet olvassa). */
  merleg() { const n = Object.keys(this.M.napok).map(Number); let veres = 0; for (const k of n) if (this.cimke(k) === 'veres') veres++; return { veres, bekes: n.length - veres }; }
  elrejt(kulcs, hova = 'ismeretlen') {
    const r = this.M.halottak[kulcs]; if (!r || r.rejtve) return false;
    r.rejtve = hova; this.J.eroszak?._testKi(kulcs);
    this._emit({ type: 'elrejtve', kulcs, hova });
    return true;
  }
  /** Napváltáskor: a nem eltüntetett holttesteket megtalálják. Visszaad: a megtaláltak listája. */
  _megtalal(elottiNap) {
    const ki = [];
    for (const r of Object.values(this.M.halottak)) if (!r.rejtve && !r.megtalaltak && r.nap <= elottiNap) { r.megtalaltak = true; ki.push(r); }
    if (ki.length) this._emit({ type: 'megtalaltak', lista: ki.map(r => r.kulcs) });
    return ki;
  }
}
