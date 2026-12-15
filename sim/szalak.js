// Kisüsti v5 — az üzletágak küldetésszálai (F menet: data/tortenet.js KULDETESSZALAK) a simben.
// Egy szál akkor élesedik, amikor az üzletága megnyílik; a lépései sorban jönnek, a cél a sim eseményeiből teljesül
// (craft, sale, a játékos helye). A döntés (dontes) megállítja a szálat, amíg a UI nem választ: E.szalDontes(id, i).
// A korrupt polgármester betétei (POLGARMESTER: plakát, beszéd, reel) a szálak nyitásához és zárásához kötve jönnek.
// Események a UI-nak: {type:'szal', fazis:'nyit'|'lepes'|'kesz'|'dontes'|'zaras'|'polgi', szal, cim, sorok?, hirmondo?, radio?, szoveg?}
import { KULDETESSZALAK, POLGARMESTER } from '../data/tortenet.js';
import { TARGYAK, VEVOKOROK } from '../data/gazdasag.js';

/** A szöveg üzlet-id-je → a sim üzletág-id-je. */
export const SZAL_UZLET = { palinka: 'palinka', tuzifa: 'fa', lekvar: 'lekvar', cigi: 'cigi', kocsma: 'kocsma', palyazat: 'palyazat' };
/** A bekötött szálak (a többi cél-típusa még horgot vár: narrativ/BEKOTES.md). */
export const SZAL_BEKOTVE = ['sz_lekvar', 'sz_tuzifa'];
/** A polgármester betétei: szál + mikor → a POLGARMESTER melyik sora, milyen formában. */
export const POLGI_BETET = [
  { szal: 'sz_lekvar', mikor: 'nyit', forma: 'plakat', i: 0 },
  { szal: 'sz_lekvar', mikor: 'zaras', forma: 'reel', i: 4 },
  { szal: 'sz_tuzifa', mikor: 'nyit', forma: 'plakat', i: 4 },
  { szal: 'sz_tuzifa', mikor: 'zaras', forma: 'beszed', i: 0 },
];
const HELY_NEV = { falu_kp: 'Kisüstfalva, a piactér', felveg_kp: 'a Felvég', kv_kp: 'a kisváros főtere', hegy_ut1: 'a szőlőhegyi út, az „állami” erdő', kapu: 'a tanya kapuja', fout_k: 'a határ' };
const SZAL = Object.fromEntries(KULDETESSZALAK.map(z => [z.id, z]));

export function initSzalak(s) { s.szalak = { allapot: {}, flag: {}, ar: {} }; }

export const szalak = {
  _szalS() { return (this.s.szalak ??= { allapot: {}, flag: {}, ar: {} }); },
  /** A cél ember által olvasható alakja (a birodalom-lap és a HUD célsáv). */
  szalCelSzoveg(cel) {
    const hely = HELY_NEV[cel.hely] || cel.hely;
    switch (cel.tipus) {
      case 'beszel': return `Menj ide: ${hely}`;
      case 'craft': return `Készíts ${cel.db} × ${TARGYAK[cel.recept]?.nev || cel.recept}`;
      case 'stand': return `Adj el ${cel.db} üveget a standon`;
      case 'vagas': return `Vágj ${cel.m3} köbméter fát${cel.ejjel ? ' éjjel' : ''} az „állami” erdőben`;
      case 'szallit': return cel.aru === 'tuzifa' ? `Adj el ${cel.m3} kaloda tűzifát a nyugdíjasoknak` : `Vigyél ${cel.l} liter pálinkát ide: ${hely}`;
      default: return cel.tipus;
    }
  },
  /** A szálak állapota a UI-nak. */
  szalak() {
    const S = this._szalS();
    return KULDETESSZALAK.filter(z => SZAL_BEKOTVE.includes(z.id)).map(z => {
      const a = S.allapot[z.id], l = a && !a.kesz ? z.lepesek[a.idx] : null;
      return { id: z.id, cim: z.cim, uzletag: SZAL_UZLET[z.uzlet], kulcs: z.kulcs, csavar: z.csavar, nyitva: !!a, kesz: !!a?.kesz,
        lepes: l && { idx: a.idx, osszes: z.lepesek.length, cel: this.szalCelSzoveg(l.cel), haladas: this._szalHaladas(z.id, l), sorok: l.sorok || [] },
        dontes: l && a.dontes ? l.dontes.opciok.map((o, i) => ({ i, szoveg: o.szoveg })) : null };
    });
  },
  _szalHaladas(id, l) {
    const a = this._szalS().allapot[id], c = l.cel, n = a.szamlalo || 0;
    if (c.tipus === 'craft' || c.tipus === 'stand') return { van: Math.min(n, c.db), kell: c.db };
    if (c.tipus === 'vagas' || (c.tipus === 'szallit' && c.aru === 'tuzifa')) return { van: Math.min(n, c.m3), kell: c.m3 };
    return null;
  },
  /** Az üzletág nyitása után: a hozzá tartozó szál élesedik (a palinka-szál a régi tutorialé, itt nincs). */
  _szalNyitas() {
    const S = this._szalS();
    for (const id of SZAL_BEKOTVE) {
      if (S.allapot[id]) continue;
      const z = SZAL[id]; if (!z) continue;
      if (!(this.s.agak?.[SZAL_UZLET[z.uzlet]]?.szint >= 1)) continue;
      S.allapot[id] = { idx: -1, szamlalo: 0, nap: this.day() };
      this.emit({ type: 'szal', fazis: 'nyit', szal: id, cim: z.cim, csavar: z.csavar });
      this._polgi(id, 'nyit');
      this._szalLep(id);
    }
  },
  _szalLep(id) {
    const z = SZAL[id], a = this._szalS().allapot[id];
    a.idx++; a.szamlalo = 0; a.dontes = false;
    const l = z.lepesek[a.idx];
    if (!l) return this._szalZar(id);
    this.emit({ type: 'szal', fazis: 'lepes', szal: id, cim: z.cim, lepes: a.idx, cel: this.szalCelSzoveg(l.cel), sorok: l.sorok || [] });
    this._szalNez(id);
  },
  _szalZar(id) {
    const z = SZAL[id], a = this._szalS().allapot[id];
    a.kesz = true; a.keszNap = this.day();
    this.emit({ type: 'szal', fazis: 'zaras', szal: id, cim: z.cim, sorok: z.zaras?.sorok || [], hirmondo: z.zaras?.hirmondo, radio: z.zaras?.radio });
    this.msg(`Küldetésszál kész: ${z.cim}.`);
    this.addXp(40);
    this._polgi(id, 'zaras');
  },
  _polgi(id, mikor) {
    for (const b of POLGI_BETET.filter(x => x.szal === id && x.mikor === mikor)) {
      const szoveg = { plakat: POLGARMESTER.plakatok, reel: POLGARMESTER.reelek, beszed: POLGARMESTER.beszedek }[b.forma][b.i];
      if (!szoveg) continue;
      (this._szalS().polgi ??= []).push({ szal: id, forma: b.forma, nap: this.day() });
      if (b.forma === 'reel') this._sms('polgi', 'Kerekes Ádám (polgármester) · új reel', szoveg);
      this.emit({ type: 'szal', fazis: 'polgi', szal: id, forma: b.forma, szoveg });
    }
  },
  /** Teljesült-e a mostani lépés célja; ha igen, kész-sorok, döntés vagy a következő lépés. */
  _szalNez(id) {
    const z = SZAL[id], a = this._szalS().allapot[id];
    if (!a || a.kesz || a.dontes) return;
    const l = z.lepesek[a.idx]; if (!l) return;
    const c = l.cel, n = a.szamlalo || 0;
    let ok = false;
    if (c.tipus === 'beszel') ok = this.s.hol === c.hely;
    else if (c.tipus === 'craft' || c.tipus === 'stand') ok = n >= c.db;
    else if (c.tipus === 'vagas' || (c.tipus === 'szallit' && c.aru === 'tuzifa')) ok = n >= c.m3;
    if (!ok) return;
    if (l.kesz?.length) this.emit({ type: 'szal', fazis: 'kesz', szal: id, cim: z.cim, sorok: l.kesz });
    if (l.dontes) { a.dontes = true; this.emit({ type: 'szal', fazis: 'dontes', szal: id, cim: z.cim, opciok: l.dontes.opciok.map((o, i) => ({ i, szoveg: o.szoveg })) }); return; }
    this._szalLep(id);
  },
  /** A döntés: a választott opció hatása, válasz-sorai, aztán a következő lépés. */
  szalDontes(id, i) {
    const z = SZAL[id], a = this._szalS().allapot[id];
    if (!a || !a.dontes) return this.err('Most nincs miről dönteni.');
    const o = z.lepesek[a.idx].dontes.opciok[i]; if (!o) return this.err('Nincs ilyen válasz.');
    for (const h of o.hatas || []) this._szalHatas(h);
    a.valasz = { ...(a.valasz || {}), [z.lepesek[a.idx].id]: i };
    this.emit({ type: 'szal', fazis: 'kesz', szal: id, cim: z.cim, sorok: o.valasz || [] });
    this._szalLep(id);
    return this.ok({ szal: id, valasz: i });
  },
  _szalHatas(h) {
    const S = this._szalS();
    if (h.flag) S.flag[h.flag] = h.ertek;
    else if (h.api === 'addSuspicion') this.addSuspicion(...h.args);
    else if (h.horog === 'arSzorzo') { const [targy, sz, nap] = h.args; S.ar[targy] = { sz, eddig: this.now() + nap * 1440 }; }
    else if (h.horog === 'hatarGyanu') this.hatGyanu('hataror', h.args[0], 'szal');
    else if (h.horog === 'husegNo') S.flag[h.args[0] + '_huseg'] = (S.flag[h.args[0] + '_huseg'] || 0) + h.args[1];
  },
  /** A szál hatása az eladási árra (arSzorzo): × sz a lejáratig. */
  _szalArSzorzo(targy) { const x = this._szalS().ar[targy]; return x && this.now() < x.eddig ? x.sz : 1; },
  /** A sim eseményei → a szálak számlálói (az Empire.emit hívja). */
  _szalEsemeny(e) {
    if (e.type === 'szal' || e.type === 'msg' || e.type === 'sfx') return;
    const S = this._szalS();
    if (e.type === 'unlock' && e.mit === 'uzletag') { this._szalNyitas(); return; }
    for (const [id, a] of Object.entries(S.allapot)) {
      if (a.kesz || a.dontes) continue;
      const l = SZAL[id].lepesek[a.idx]; if (!l) continue;
      const c = l.cel;
      if (e.type === 'craft' && c.tipus === 'craft' && e.recept === c.recept) a.szamlalo = (a.szamlalo || 0) + (e.ki?.[c.recept] || e.n);
      else if (e.type === 'craft' && c.tipus === 'vagas' && e.recept === 'favagas' && (!c.ejjel || !this.isDay() || e.ejjel)) a.szamlalo = (a.szamlalo || 0) + e.n;
      else if (e.type === 'sale' && c.tipus === 'stand' && e.uzletag === SZAL_UZLET[SZAL[id].uzlet] && VEVOKOROK[e.vevo]) a.szamlalo = (a.szamlalo || 0) + e.db;
      else if (e.type === 'sale' && c.tipus === 'szallit' && c.aru === 'tuzifa' && e.targy === 'kaloda') a.szamlalo = (a.szamlalo || 0) + e.db;
      else continue;
      this._szalNez(id);
    }
  },
  /** Óránként és helyváltáskor: a „menj ide” lépések. */
  _szalOra() { for (const id of Object.keys(this._szalS().allapot)) this._szalNez(id); },
};
