// Kisüsti UI v5 — leltármodell: rekeszek, halmozás, súly- és helykorlát, mozgatás két tároló között, crafting.
// DOM-ot nem érint; Node-ban is fut. Ha a D menet sim-je saját leltár-API-t ad, a nézet (leltarNezet.js) ugyanezt a
// felületet várja: { nev, rekeszek[], maxSuly, suly(), targy(id), mozgat(), … } — lásd BEKOTES.md.

export class Tarolo {
  /** @param {object} o { nev, hely: rekeszszám, maxSuly: kg | Infinity, targyak: katalógus, alcim } */
  constructor(o) {
    this.nev = o.nev; this.alcim = o.alcim || ''; this.oszlop = o.oszlop || 6;
    this.maxSuly = o.maxSuly ?? Infinity;
    this.T = o.targyak;
    this.rekeszek = Array.from({ length: o.hely }, () => null);
    this.figyelok = new Set();
  }
  on(f) { this.figyelok.add(f); return () => this.figyelok.delete(f); }
  _jelez(e) { for (const f of this.figyelok) f(e); }
  targy(id) { return this.T[id]; }
  suly() { let s = 0; for (const r of this.rekeszek) if (r) s += (this.T[r.id]?.suly || 0) * r.db; return s; }
  hany(id) { let n = 0; for (const r of this.rekeszek) if (r?.id === id) n += r.db; return n; }
  szabad() { return this.rekeszek.filter(r => !r).length; }
  /** Hány darab fér még be id-ből (súly + hely + halom). */
  ferMeg(id) {
    const t = this.T[id]; if (!t) return 0;
    const sulyra = t.suly > 0 ? Math.floor((this.maxSuly - this.suly()) / t.suly + 1e-9) : Infinity;
    let helyre = 0;
    for (const r of this.rekeszek) helyre += !r ? t.halom : r.id === id ? Math.max(0, t.halom - r.db) : 0;
    return Math.max(0, Math.min(sulyra, helyre));
  }
  /** Betesz db darabot: előbb a meglévő halmokra, aztán üres rekeszbe. Visszaadja, mennyi maradt kint. */
  betesz(id, db = 1) {
    const t = this.T[id]; if (!t) return { ok: false, hiba: 'Ismeretlen tárgy: ' + id, maradt: db };
    const fer = Math.min(db, this.ferMeg(id));
    if (fer <= 0) return { ok: false, hiba: this._miertNem(id), maradt: db };
    let m = fer;
    for (const r of this.rekeszek) if (m && r?.id === id && r.db < t.halom) { const k = Math.min(m, t.halom - r.db); r.db += k; m -= k; }
    for (let i = 0; m && i < this.rekeszek.length; i++) if (!this.rekeszek[i]) { const k = Math.min(m, t.halom); this.rekeszek[i] = { id, db: k }; m -= k; }
    this._jelez({ type: 'valtozas' });
    return { ok: true, maradt: db - fer };
  }
  /** Kivesz db darabot (a legkisebb halmokból kezdve). */
  kivesz(id, db = 1) {
    if (this.hany(id) < db) return { ok: false, hiba: `Nincs elég: ${this.T[id]?.nev || id}` };
    let m = db;
    const sor = this.rekeszek.map((r, i) => [r, i]).filter(([r]) => r?.id === id).sort((a, b) => a[0].db - b[0].db);
    for (const [r, i] of sor) { const k = Math.min(m, r.db); r.db -= k; m -= k; if (!r.db) this.rekeszek[i] = null; if (!m) break; }
    this._jelez({ type: 'valtozas' });
    return { ok: true };
  }
  _miertNem(id) {
    const t = this.T[id];
    if (this.suly() + t.suly > this.maxSuly + 1e-9) return `Túl nehéz: ${kg(this.suly() + t.suly)} / ${kg(this.maxSuly)}`;
    return `Nincs hely: ${this.nev}`;
  }
}

export const kg = v => (Math.round(v * 10) / 10).toFixed(1).replace('.', ',') + ' kg';

/**
 * Mozgatás rekeszből rekeszbe (akár két tároló között). db: hány darab (alap: mind).
 * Szabályok: azonos tárgy → halmoz (a halom-korlátig, a maradék a helyén marad); üres cél → átrak; más tárgy → csere
 * (ha a súlykorlát mindkét oldalon engedi). Mindig {ok, hiba?} — a nézet a hibát kiírja.
 */
export function mozgat(A, i, B, j, db) {
  const r = A.rekeszek[i]; if (!r) return { ok: false, hiba: 'Üres rekesz' };
  if (A === B && i === j) return { ok: true };
  db = Math.min(db ?? r.db, r.db);
  const t = A.T[r.id], cel = B.rekeszek[j];
  const atSuly = A === B ? 0 : t.suly * db;
  if (!cel || cel.id === r.id) {
    const helyBen = cel ? t.halom - cel.db : t.halom;
    let k = Math.min(db, helyBen);
    if (A !== B && t.suly > 0) k = Math.min(k, Math.floor((B.maxSuly - B.suly()) / t.suly + 1e-9));
    if (k <= 0) return { ok: false, hiba: cel ? `Ez a halom tele (${t.halom} db)` : B._miertNem(r.id) };
    if (cel) cel.db += k; else B.rekeszek[j] = { id: r.id, db: k };
    r.db -= k; if (!r.db) A.rekeszek[i] = null;
    A._jelez({ type: 'valtozas' }); if (B !== A) B._jelez({ type: 'valtozas' });
    return { ok: true, db: k, reszben: k < db };
  }
  // csere: csak teljes halommal
  if (db < r.db) return { ok: false, hiba: 'Ide csak üres vagy azonos rekeszbe tehetsz részt' };
  if (A !== B) {
    const t2 = B.T[cel.id];
    const ujA = A.suly() - atSuly + t2.suly * cel.db, ujB = B.suly() + atSuly - t2.suly * cel.db;
    if (ujA > A.maxSuly + 1e-9) return { ok: false, hiba: `Túl nehéz: ${kg(ujA)} / ${kg(A.maxSuly)}` };
    if (ujB > B.maxSuly + 1e-9) return { ok: false, hiba: `Túl nehéz: ${kg(ujB)} / ${kg(B.maxSuly)}` };
  }
  A.rekeszek[i] = cel; B.rekeszek[j] = r;
  A._jelez({ type: 'valtozas' }); if (B !== A) B._jelez({ type: 'valtozas' });
  return { ok: true, csere: true };
}

/** Gyors áttétel: az egész halom a másik tárolóba (halmozva, ami fér). */
export function atrak(A, i, B) {
  const r = A.rekeszek[i]; if (!r) return { ok: false, hiba: 'Üres rekesz' };
  const fer = Math.min(r.db, B.ferMeg(r.id));
  if (fer <= 0) return { ok: false, hiba: B._miertNem(r.id) };
  B.betesz(r.id, fer);
  r.db -= fer; if (!r.db) A.rekeszek[i] = null;
  A._jelez({ type: 'valtozas' });
  return { ok: true, db: fer, reszben: fer < r.db + fer };
}

/** Recept-ellenőrzés: mi hiányzik, a jó állomásnál van-e a játékos, megvan-e az eszköz. */
export function receptAllapot(R, tarolok, allomas) {
  const van = id => tarolok.reduce((n, t) => n + t.hany(id), 0);
  const sorok = R.be.map(([id, db]) => ({ id, db, van: van(id), hiany: Math.max(0, db - van(id)) }));
  const eszkozVan = !R.eszkoz || van(R.eszkoz) > 0;
  const joHely = R.allomas === 'kez' || R.allomas === allomas;
  const hianyzik = sorok.some(s => s.hiany > 0);
  return { sorok, eszkozVan, joHely, hianyzik, mehet: !hianyzik && eszkozVan && joHely, hanyszor: hianyzik ? 0 : Math.min(...sorok.map(s => Math.floor(s.van / s.db))) };
}

/** Elkészít: kivesz (előbb a táskából, aztán a többi tárolóból), a kimenetet a táskába teszi (ha nem fér: a következő tárolóba).
 *  Ha a kimenet sehova nem fér el, semmi nem változik: {ok:false, hiba}. szaraz=true: csak kipróbálja, nem változtat. */
export function elkeszit(R, tarolok, allomas, szaraz = false) {
  const a = receptAllapot(R, tarolok, allomas);
  if (!a.joHely) return { ok: false, hiba: 'Ezt nem itt kell csinálni' };
  if (!a.eszkozVan) return { ok: false, hiba: 'Hiányzik az eszköz' };
  if (a.hianyzik) return { ok: false, hiba: 'Hiányzik alapanyag' };
  const mentes = tarolok.map(t => t.rekeszek.map(r => r && { ...r }));
  const csendben = tarolok.map(t => { const f = t.figyelok; t.figyelok = new Set(); return f; });
  for (const [id, db] of R.be) {
    let m = db;
    for (const t of tarolok) { const k = Math.min(m, t.hany(id)); if (k) { t.kivesz(id, k); m -= k; } if (!m) break; }
  }
  const [kid, kdb] = R.ki;
  let m = kdb;
  for (const t of tarolok) { if (!m) break; m = t.betesz(kid, m).maradt; }
  tarolok.forEach((t, i) => { t.figyelok = csendben[i]; });
  if (m || szaraz) {
    tarolok.forEach((t, i) => { t.rekeszek = mentes[i]; });
    if (!m) return { ok: true, szaraz: true };
    return { ok: false, hiba: `Nem fér el: ${R.ki[1]} × ${tarolok[0].T[kid]?.nev || kid}` };
  }
  tarolok.forEach(t => t._jelez({ type: 'valtozas' }));
  return { ok: true, ki: [kid, kdb] };
}
