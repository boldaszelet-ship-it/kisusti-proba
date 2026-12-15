// Kisüsti v5 — leltár és crafting: tárgy, halmozás, súly, hely (nálad, jármű, rejtett rekesz, kamra, rejtek, üzlet),
// munkaállomás, recept, munka. A pálinka-tételek (s.tetelek) maradnak a saját API-jukon; a leltár megmutatja őket.
// Szerződés a UI-nak (C menet): SIM-API.md → „Leltár és crafting”.
import { PROPERTIES, BUSINESSES } from '../data/regions.js';
import { TARGYAK, PALINKA_SULY, NALAD, RAKTER, KAMRA, UZLETRAKTAR, BOLTOK, ALLOMASOK, RECEPTEK, UZLETAGAK, SZINT_TEMPO } from '../data/gazdasag.js';

const PROPS = Object.fromEntries(PROPERTIES.map(p => [p.id, p]));
const EPS = 1e-9;
/** Egy állomáson egyszerre egy munka fut, mögötte legfeljebb ennyi várakozik (az anyag a sorba álláskor fogy). */
export const SOR_MAX = 4;

export function initRaktar(s) {
  s.raktar = {};            // hely-kulcs → { tárgy: db }
  s.allomas = {};           // állomás-kulcs ('befozo:tanya', 'pult:kocsma', 'erdo', 'kezben') → { tipus, hely, munka }
  s.rekeszek = {};          // jármű-id → true, ha be van szerelve a rejtett rekesz
}

const nevHely = (e, h) => {
  if (h === 'nalad') return 'Nálad';
  const [k, id] = h.split(':');
  if (k === 'jarmu') return 'Csomagtartó';
  if (k === 'rekesz') return 'Rejtett rekesz';
  if (k === 'prop') return 'Kamra: ' + (PROPS[id]?.nev || id);
  if (k === 'rejtek') return 'Rejtek: ' + (PROPS[id]?.nev || id);
  if (k === 'uzlet') return 'Pince: ' + (BUSINESSES.find(b => b.id === id)?.nev || id);
  return h;
};

export const raktar = {
  // ------------------------------------------------------------ helyek
  /** 'jarmu' és 'rekesz' az aktív járműre mutat; minden más hely-kulcs változatlan. */
  _hk(hely) {
    if (hely === 'jarmu') return 'jarmu:' + this.s.jarmu;
    if (hely === 'rekesz') return 'rekesz:' + this.s.jarmu;
    return hely;
  },
  /** Elérhető-e a hely (saját ingatlan, megvett üzlet, van jármű, be van szerelve a rekesz). → hiba-szöveg vagy null */
  _helyHiba(hk) {
    if (hk === 'nalad') return null;
    const [k, id] = hk.split(':');
    if (k === 'jarmu') return !id || id === 'gyalog' ? 'Gyalog nincs csomagtartó.' : (this.s.jarmuvek.includes(id) ? null : 'Nincs ilyen járműved.');
    if (k === 'rekesz') return this.s.rekeszek[id] ? null : 'Ebben a járműben nincs rejtett rekesz.';
    if (k === 'prop' || k === 'rejtek') return this.s.props[id]?.owned ? null : 'Ez nem a te ingatlanod.';
    if (k === 'uzlet') return this.s.uzletek[id] ? null : 'Ez az üzlet nem a tiéd.';
    return 'Ismeretlen hely.';
  },
  /** A hely mérete: {rekesz, kg} (a rejteknél csak kg = l). */
  _kap(hk) {
    if (hk === 'nalad') return { ...NALAD };
    const [k, id] = hk.split(':');
    if (k === 'jarmu') { const r = RAKTER[id] || RAKTER.kocka; return { rekesz: r.rekesz, kg: r.kg }; }
    if (k === 'rekesz') { const r = RAKTER[id] || RAKTER.kocka; return { rekesz: 99, kg: r.rejtettKg }; }
    if (k === 'prop') return { ...(KAMRA[id] || { rekesz: 40, kg: 1500 }) };
    if (k === 'rejtek') return { rekesz: 99, kg: PROPS[id]?.rejtek || 0 };
    if (k === 'uzlet') return { ...(UZLETRAKTAR[id] || { rekesz: 20, kg: 500 }) };
    return { rekesz: 0, kg: 0 };
  },
  /** A helyen lévő pálinka-tételek (a régi hely-kulcsok: 'nalad', 'prop:x', 'rejtek:x'). */
  _tetelHely(hk) { return hk === 'nalad' || hk.startsWith('prop:') || hk.startsWith('rejtek:') ? this.tetelekItt(hk) : []; },
  _foglalt(hk) {
    let rekesz = 0, kg = 0;
    for (const [t, db] of Object.entries(this.s.raktar[hk] || {})) { rekesz += Math.ceil(db / TARGYAK[t].halom - EPS); kg += db * TARGYAK[t].suly; }
    // a pálinka a kamrában a saját hordóiban, demizsonjaiban áll (nem foglal rekeszt); nálad és a rejtekben igen
    if (!hk.startsWith('prop:')) for (const t of this._tetelHely(hk)) { rekesz += 1; kg += t.l * PALINKA_SULY; }
    return { rekesz, kg };
  },
  /** Elfér-e: {tárgy: db} hozzáadva (a halmok a meglévőhöz adódnak). */
  _elfer(hk, plusz) {
    const k = this._kap(hk), f = this._foglalt(hk), most = this.s.raktar[hk] || {};
    let rekesz = f.rekesz, kg = f.kg;
    for (const [t, db] of Object.entries(plusz)) {
      const d = TARGYAK[t]; const regi = most[t] || 0;
      rekesz += Math.ceil((regi + db) / d.halom - EPS) - Math.ceil(regi / d.halom - EPS);
      kg += db * d.suly;
    }
    if (hk.startsWith('rejtek:') || hk.startsWith('rekesz:')) return kg <= k.kg + EPS;
    return rekesz <= k.rekesz && kg <= k.kg + EPS;
  },
  _rDb(hk, t) { return this.s.raktar[hk]?.[t] || 0; },
  /** A rejtekben lévő tárgyak súlya (a pálinka rejtek-helyét is fogyasztja: torveny.hide és raid). */
  _rejtekTargyKg(propId) { return Object.entries(this.s.raktar['rejtek:' + propId] || {}).reduce((a, [t, db]) => a + db * TARGYAK[t].suly, 0); },
  _rAd(hk, t, n) { if (n <= 0) return; const r = (this.s.raktar[hk] ??= {}); r[t] = (r[t] || 0) + n; },
  _rVesz(hk, t, n) {
    const r = this.s.raktar[hk]; if (!r) return;
    r[t] = (r[t] || 0) - n;
    if (r[t] <= EPS) delete r[t];
    if (!Object.keys(r).length) delete this.s.raktar[hk];
  },
  /** Ennyi van összesen a megadott helyeken. */
  _osszDb(helyek, t) { return helyek.reduce((a, h) => a + this._rDb(h, t), 0); },
  /** Elvesz n darabot a helyekről, sorrendben. */
  _elvesz(helyek, t, n) { for (const h of helyek) { const x = Math.min(this._rDb(h, t), n); if (x > 0) { this._rVesz(h, t, x); n -= x; } if (n <= 0) break; } },
  /** Hova kerül, amit a játékos kap: nálad, ha elfér, különben a csomagtartóba. → hely-kulcs vagy null */
  _hovaKap(plusz) {
    if (this._elfer('nalad', plusz)) return 'nalad';
    const j = this._hk('jarmu');
    if (!this._helyHiba(j) && this._elfer(j, plusz)) return j;
    return null;
  },

  /** Egy hely leltára a rácshoz: rekeszenként egy sor (a halom szerint feldarabolva). */
  leltar(hely = 'nalad') {
    const hk = this._hk(hely);
    const hiba = this._helyHiba(hk);
    const k = this._kap(hk), f = this._foglalt(hk);
    const rekeszek = [];
    for (const [t, db] of Object.entries(this.s.raktar[hk] || {})) {
      const d = TARGYAK[t];
      for (let marad = db; marad > EPS; marad -= d.halom) {
        const n = Math.min(marad, d.halom);
        rekeszek.push({ targy: t, nev: d.nev, kat: d.kat, db: n, halom: d.halom, suly: Math.round(n * d.suly * 100) / 100, tiltott: d.tiltott || null, hamis: !!d.hamis });
      }
    }
    for (const t of this._tetelHely(hk)) rekeszek.push({ targy: 'palinka', tetel: t.id, nev: t.nev || 'Pálinka', kat: 'termek', db: Math.round(t.l * 100) / 100, halom: 1,
      suly: Math.round(t.l * PALINKA_SULY * 100) / 100, tiltott: 'palinka', hamis: false });
    return { hely: hk, nev: nevHely(this, hk), elerheto: !hiba, rekesz: k.rekesz, kg: k.kg, foglaltRekesz: f.rekesz, foglaltKg: Math.round(f.kg * 100) / 100, rekeszek };
  },
  /** Minden hely, ami most elérhető (a rácsok fülei). */
  helyek() {
    const h = ['nalad'];
    if (this.s.jarmu && this.s.jarmu !== 'gyalog') { h.push('jarmu:' + this.s.jarmu); if (this.s.rekeszek[this.s.jarmu]) h.push('rekesz:' + this.s.jarmu); }
    for (const p of PROPERTIES) if (this.s.props[p.id].owned) h.push('prop:' + p.id, 'rejtek:' + p.id);
    for (const b of Object.keys(this.s.uzletek)) if (UZLETRAKTAR[b]) h.push('uzlet:' + b);
    return h.map(x => { const l = this.leltar(x); return { hely: x, nev: l.nev, rekesz: l.rekesz, kg: l.kg, foglaltRekesz: l.foglaltRekesz, foglaltKg: l.foglaltKg }; });
  },
  /** Tárgy áthelyezése (a pálinka-tételhez a carry/store/hide való). A sim nem nézi, hol áll a játékos: a UI igen. */
  mozgat(targy, db, honnan, hova) {
    if (!TARGYAK[targy]) return this.err('Ismeretlen tárgy.');
    const a = this._hk(honnan), b = this._hk(hova);
    const ha = this._helyHiba(a) || this._helyHiba(b); if (ha) return this.err(ha);
    db = db ?? this._rDb(a, targy);
    if (!(db > 0) || this._rDb(a, targy) + EPS < db) return this.err('Nincs ennyi belőle.');
    if (!this._elfer(b, { [targy]: db })) return this.err(`Nem fér el: ${nevHely(this, b)}.`);
    this._rVesz(a, targy, db); this._rAd(b, targy, db);
    return this.ok({ targy, db, honnan: a, hova: b });
  },
  /** Bolti vásárlás készpénzért; a nálad lévőbe, ha nem fér, a csomagtartóba. */
  vesz(targy, db, boltId) {
    const bolt = BOLTOK[boltId], d = TARGYAK[targy];
    if (!bolt || !bolt.arul.includes(targy)) return this.err('Itt ilyet nem árulnak.');
    if (bolt.uzletag && !(this.s.agak[bolt.uzletag]?.szint >= 1)) return this.err(`${bolt.nev}: „Magát nem ismerem.”`);
    if (!(db >= 1)) return this.err('Legalább egy darab.');
    const hova = this._hovaKap({ [targy]: db }); if (!hova) return this.err('Nem fér el se nálad, se a csomagtartóban.');
    const ar = this._boltAr(d.ar * db);   // az intézményi felár (kiváltság-csúszka) a hatosag.js-ben
    if (!this._fizet(ar, 'kp')) return this.err(`Nincs ${this.ft(ar)} a zsebedben.`);
    this._rAd(hova, targy, db);
    return this.ok({ targy, db, ar, hova });
  },
  /** A rejtett rekesz beszerelése az aktív járműbe (a nálad vagy a kamrában lévő 'rejtett_rekesz' tárgyból). */
  szerelRekesz() {
    const j = this.s.jarmu; if (!j || j === 'gyalog') return this.err('Előbb ülj járműbe.');
    if (this.s.rekeszek[j]) return this.err('Ebben már van rejtett rekesz.');
    if (!((RAKTER[j] || RAKTER.kocka).rejtettKg > 0)) return this.err('Ebbe nem fér rejtett rekesz.');
    const h = ['nalad', 'jarmu:' + j, ...PROPERTIES.filter(p => this.s.props[p.id].owned).map(p => 'prop:' + p.id)].find(x => this._rDb(x, 'rejtett_rekesz') >= 1);
    if (!h) return this.err('Nincs beszerelhető rejtett rekeszed.');
    this._rVesz(h, 'rejtett_rekesz', 1); this.s.rekeszek[j] = true;
    this.msg('A csomagtartó padlója alatt most van egy második padló. Kopogtatva is ugyanúgy szól. Majdnem.');
    return this.ok({ jarmu: j, kg: (RAKTER[j] || RAKTER.kocka).rejtettKg });
  },

  // ------------------------------------------------------------ munkaállomások
  /** Állomás építése egy saját ingatlanra (készpénz + anyag a kamrából vagy nálad). */
  epit(tipus, propId) {
    const a = ALLOMASOK[tipus]; if (!a || a.hol !== 'prop' || a.sajatApi) return this.err('Ezt nem lehet ingatlanra építeni.');
    if (!this.s.props[propId]?.owned) return this.err('Ez nem a te ingatlanod.');
    if (a.uzletag && !(this.s.agak[a.uzletag]?.szint >= 1)) return this.err(`Előbb nyisd meg az üzletágat: ${UZLETAGAK[a.uzletag].nev}.`);
    const kulcs = tipus + ':' + propId; if (this.s.allomas[kulcs]) return this.err('Ez már áll itt.');
    const forras = ['nalad', 'prop:' + propId];
    for (const [t, n] of Object.entries(a.anyag || {})) if (this._osszDb(forras, t) < n) return this.err(`Kell hozzá: ${n} × ${TARGYAK[t].nev}.`);
    if (!this._fizet(a.ar, 'kp')) return this.err(`Nincs ${this.ft(a.ar)} a zsebedben.`);
    for (const [t, n] of Object.entries(a.anyag || {})) this._elvesz(forras, t, n);
    this._allomasAd(tipus, 'prop:' + propId);
    this.msg(`Elkészült: ${a.nev} (${PROPS[propId].nev}).`);
    return this.ok({ allomas: kulcs });
  },
  _allomasAd(tipus, hely) {
    const kulcs = ALLOMASOK[tipus].hol === 'prop' ? tipus + ':' + hely.split(':')[1] : ALLOMASOK[tipus].hol === 'helyszin:erdo' ? 'erdo' : tipus + ':' + hely.split(':')[1];
    this.s.allomas[kulcs] ??= { tipus, hely, munka: null };
    return kulcs;
  },
  /** Az állomás anyagforrásai és kimenete. */
  _allomasHelyek(kulcs) {
    if (kulcs === 'kezben') return { forras: ['nalad'], ki: null };
    const a = this.s.allomas[kulcs]; if (!a) return null;
    const hol = ALLOMASOK[a.tipus].hol;
    if (hol === 'prop') return { forras: ['nalad', a.hely], ki: a.hely };
    if (hol.startsWith('uzlet:')) return { forras: [a.hely, 'nalad'], ki: a.hely };
    return { forras: ['nalad', this._hk('jarmu')].filter(h => !this._helyHiba(h)), ki: null };
  },
  /** A munkaállomások listája (a „kezben” mindig ott van). */
  allomasok() {
    const now = this.now();
    const sor = [{ kulcs: 'kezben', tipus: 'kezben', nev: ALLOMASOK.kezben.nev, hely: 'nalad', munka: null }];
    for (const [kulcs, a] of Object.entries(this.s.allomas)) sor.push({ kulcs, tipus: a.tipus, nev: ALLOMASOK[a.tipus].nev, uzletag: ALLOMASOK[a.tipus].uzletag, hely: a.hely,
      munka: a.munka && { recept: a.munka.recept, nev: RECEPTEK[a.munka.recept].nev, n: a.munka.n, hatra: Math.max(0, a.munka.vege - now), haladas: Math.min(1, (now - a.munka.kezd) / Math.max(1, a.munka.vege - a.munka.kezd)) },
      sor: (a.sor || []).map(m => ({ recept: m.recept, nev: RECEPTEK[m.recept].nev, n: m.n })) });
    return sor;
  },
  /** Építhető állomások (a UI „építés” listája). */
  epithetoAllomasok() {
    return Object.entries(ALLOMASOK).filter(([, a]) => a.hol === 'prop' && !a.sajatApi).map(([id, a]) => ({ id, nev: a.nev, uzletag: a.uzletag, ar: a.ar, anyag: a.anyag || {},
      nyitva: !a.uzletag || this.s.agak[a.uzletag]?.szint >= 1, leiras: a.leiras || '' }));
  },

  // ------------------------------------------------------------ receptek és crafting
  _palinkaForras(forras) { return forras.filter(h => h === 'nalad' || h.startsWith('prop:')).flatMap(h => this.tetelekItt(h)).filter(t => !t.erleles); },
  /** A receptek a UI-nak; allomas (kulcs vagy típus) szűr. Minden sorban: van-e minden, mi hiányzik. */
  receptek(allomas = null) {
    const tipusa = k => k === 'kezben' ? 'kezben' : (this.s.allomas[k]?.tipus || k);
    const szuro = allomas ? tipusa(allomas) : null;
    return Object.entries(RECEPTEK).filter(([, r]) => !szuro || r.allomas === szuro).map(([id, r]) => {
      const kulcs = allomas && (allomas === 'kezben' || this.s.allomas[allomas]) ? allomas : this._allomasKeres(r.allomas);
      const hiany = this._receptHiany(id, kulcs, 1);
      return { id, nev: r.nev, uzletag: r.uzletag, allomas: r.allomas, allomasKulcs: kulcs, ido: r.allomas === 'kezben' || ALLOMASOK[r.allomas].hol.startsWith('helyszin:') ? r.ido : Math.max(1, Math.round(r.ido * this.receptTempo(id))),
        be: Object.entries(r.be).map(([t, db]) => ({ targy: t, nev: TARGYAK[t].nev, db, van: kulcs ? this._osszDb(this._allomasHelyek(kulcs).forras, t) : 0 })),
        kell: (r.kell || []).map(t => ({ targy: t, nev: TARGYAK[t].nev })), palinkaL: r.palinkaL || 0,
        ki: Object.entries(r.ki).map(([t, db]) => ({ targy: t, nev: TARGYAK[t].nev, db })),
        nyitva: this._receptNyitva(r), elkeszitheto: !hiany.length, hiany };
    });
  },
  _allomasKeres(tipus) {
    if (tipus === 'kezben') return 'kezben';
    if (tipus === 'erdo') return this.s.agak.fa?.szint >= 1 ? 'erdo' : null;
    return Object.keys(this.s.allomas).find(k => this.s.allomas[k].tipus === tipus) || null;
  },
  /** Az állomáson futó recept ideje szorzóval: a fejlesztett üzletág gyorsabban gyárt (SZINT_TEMPO). */
  receptTempo(id) { const r = RECEPTEK[id]; const sz = this.s.agak[r.uzletag]?.szint || 1; return SZINT_TEMPO[Math.min(SZINT_TEMPO.length, Math.max(1, sz)) - 1]; },
  _receptNyitva(r) { const ag = this.s.agak[r.uzletag]; return !!ag && ag.szint >= 1 && ag.szint >= (r.szint || 1); },
  _receptHiany(id, kulcs, n) {
    const r = RECEPTEK[id], h = [];
    if (!this._receptNyitva(r)) { h.push(r.szint > 1 ? `${UZLETAGAK[r.uzletag].nev}: ${r.szint}. szint kell` : `Zárva: ${UZLETAGAK[r.uzletag].nev}`); return h; }
    if (!kulcs) { h.push(`Nincs munkaállomás: ${ALLOMASOK[r.allomas].nev}`); return h; }
    const a = kulcs === 'kezben' ? null : this.s.allomas[kulcs];
    if (kulcs !== 'kezben' && (!a || a.tipus !== r.allomas)) { h.push(`Ezt itt nem lehet: ${ALLOMASOK[r.allomas].nev} kell`); return h; }
    if (a && (a.sor?.length || 0) >= SOR_MAX) h.push('Tele a munkasor');
    const { forras } = this._allomasHelyek(kulcs);
    for (const [t, db] of Object.entries(r.be)) if (this._osszDb(forras, t) + EPS < db * n) h.push(`${db * n} × ${TARGYAK[t].nev}`);
    for (const t of r.kell || []) if (this._osszDb(forras, t) < 1) h.push(`eszköz: ${TARGYAK[t].nev}`);
    if (r.palinkaL && this._palinkaForras(forras).reduce((x, t) => x + t.l, 0) + EPS < r.palinkaL * n) h.push(`${r.palinkaL * n} l pálinka`);
    return h;
  },
  /** Elkészít n adagot az állomáson. Az anyag azonnal fogy, a termék az idő végén jön (esemény: 'craft').
   *  A „kezben” és a helyszíni recept kimenete a nálad lévőbe megy (ha nem fér, a csomagtartóba), az állomásé az állomás helyére. */
  craft(id, allomas, n = 1) {
    const r = RECEPTEK[id]; if (!r) return this.err('Ismeretlen recept.');
    n = Math.max(1, Math.floor(n));
    const kulcs = allomas || this._allomasKeres(r.allomas);
    const hiany = this._receptHiany(id, kulcs, n);
    if (hiany.length) return this.err(`${r.nev}: ${hiany.join(', ')}.`);
    const { forras, ki } = this._allomasHelyek(kulcs);
    const kimenet = Object.fromEntries(Object.entries(r.ki).map(([t, db]) => [t, db * n]));
    if (!ki && !this._hovaKap(kimenet)) return this.err(`${r.nev}: a termék nem férne el nálad.`);
    for (const [t, db] of Object.entries(r.be)) this._elvesz(forras, t, db * n);
    if (r.palinkaL) {
      let kell = r.palinkaL * n;
      for (const t of this._palinkaForras(forras).sort((a, b) => this._ertek(a, a.l, null) / a.l - this._ertek(b, b.l, null) / b.l)) {
        const x = Math.min(t.l, kell); const d = this._valaszt(t, x); delete this.s.tetelek[d.id]; kell -= x; if (kell <= EPS) break;
      }
      this._torolUres();
    }
    if (r.gyanu) this.hatGyanu(r.gyanu.hatosag, (!this.isDay() && r.gyanu.ejjel != null ? r.gyanu.ejjel : r.gyanu.v) * n, id);
    const helyszini = kulcs === 'kezben' || ALLOMASOK[r.allomas].hol.startsWith('helyszin:');
    const ido = Math.max(1, Math.round(r.ido * (helyszini ? 1 : this.receptTempo(id)))) * n;
    const munka = { recept: id, n, kezd: this.now(), vege: this.now() + ido, ki: ki || null, ejjel: !this.isDay() };
    if (helyszini) {
      // kézben és a helyszínen a játékos maga dolgozik: az idő telik, a termék a végén nála van
      this.advance(ido);
      this._craftKesz(munka, kulcs);
      return this.ok({ recept: id, n, kesz: true, ki: kimenet });
    }
    const a = this.s.allomas[kulcs];
    if (a.munka) { (a.sor ??= []).push(munka); const ido = a.munka.vege + [...a.sor].reduce((x, m) => x + (m.vege - m.kezd), 0); return this.ok({ recept: id, n, kesz: false, sorban: a.sor.length, vege: ido, ki: kimenet }); }
    a.munka = munka;
    this.emit({ type: 'sfx', id: 'craft', pos: null });
    return this.ok({ recept: id, n, kesz: false, vege: munka.vege, ki: kimenet });
  },
  _craftKesz(m, kulcs) {
    const r = RECEPTEK[m.recept];
    const kimenet = Object.fromEntries(Object.entries(r.ki).map(([t, db]) => [t, db * m.n]));
    const hova = m.ki || this._hovaKap(kimenet) || 'nalad';
    for (const [t, db] of Object.entries(kimenet)) this._rAd(hova, t, db);
    this.s.stat.craft = (this.s.stat.craft || 0) + m.n;
    this.emit({ type: 'craft', recept: m.recept, allomas: kulcs, n: m.n, hova, ki: kimenet, ejjel: !!m.ejjel });
    this.msg(`Kész: ${r.nev}${m.n > 1 ? ` (${m.n}×)` : ''}.`);
  },
  _raktarTick() {
    const now = this.now();
    for (const [kulcs, a] of Object.entries(this.s.allomas)) while (a.munka && now >= a.munka.vege) {
      const m = a.munka; a.munka = null; this._craftKesz(m, kulcs);
      const k = a.sor?.shift();
      if (k) { const hossz = k.vege - k.kezd; k.kezd = m.vege; k.vege = m.vege + hossz; a.munka = k; }
    }
  },
};
