// Kisüsti v5 — az üzletágak (Schedule I-szerű birodalom): nyitás, szintek, vevőkörök, eladás, a kocsma mint front,
// az uniós pályázat késleltetett kifizetése. A pálinka a meglévő rendszereken fut; itt csak a forgalma számít.
import { BUSINESSES } from '../data/regions.js';
import { TARGYAK, UZLETAGAK, VEVOKOROK, HELYSZINEK, HATOSAGOK } from '../data/gazdasag.js';
import { NODES } from '../data/regions.js';

const BIZ = Object.fromEntries(BUSINESSES.map(b => [b.id, b]));
const EPS = 1e-9;
export const MAX_SZINT = 3;

export function initUzletag(s) {
  s.agak = Object.fromEntries(Object.keys(UZLETAGAK).map(id => [id, { szint: UZLETAGAK[id].alap ? 1 : 0, forgalom: 0, nyitasNap: UZLETAGAK[id].alap ? 0 : null, szintNap: {} }]));
  s.vk = Object.fromEntries(Object.keys(VEVOKOROK).map(id => [id, { keszlet: 0, frissitve: 0, eladott: 0 }]));
  s.kifizetesek = [];
  s.kocsmaNap = { forgalom: 0 };
  s.kocsmaMult = [];     // az utolsó 7 nap: {mosott (a kocsmán át), forgalom}
}

export const uzletag = {
  // ------------------------------------------------------------ üzletágak
  _agHiany(id) {
    const d = UZLETAGAK[id], h = [];
    if (this.rankIdx() < d.rank) h.push(`rang: ${this.rangNev(d.rank)}`);
    for (const [m, sz] of Object.entries(d.feltetel || {})) if ((this.s.agak[m]?.szint || 0) < sz) h.push(`${UZLETAGAK[m].nev} (${sz}. szint)`);
    if (d.feltetelFront && !this.s.uzletek[d.feltetelFront]) h.push(`előbb vedd meg: ${BIZ[d.feltetelFront].nev}`);
    return h;
  },
  /** Az üzletágak állapota (a UI „birodalom” lapja). */
  uzletagak() {
    return Object.entries(UZLETAGAK).map(([id, d]) => {
      const a = this.s.agak[id];
      const kov = d.szintek && a.szint >= 1 && a.szint < MAX_SZINT ? d.szintek[a.szint] : null;
      const hiany = a.szint ? [] : this._agHiany(id);
      return { id, nev: d.nev, leiras: d.leiras, kockazat: d.kockazat, hatosag: d.hatosag, hatosagNev: HATOSAGOK[d.hatosag].nev,
        szint: id === 'palinka' ? Math.min(MAX_SZINT, 1 + Math.floor(this.rankIdx() / 2)) : a.szint, maxSzint: MAX_SZINT,
        nyitva: a.szint >= 1, nyithato: !a.szint && !hiany.length, nyitasAr: d.nyitasAr, hiany,
        forgalom: Math.round(id === 'palinka' ? this.s.stat.bevetel : a.forgalom),
        kovetkezo: kov && { szint: a.szint + 1, nev: kov.nev, forgalom: kov.forgalom, ar: kov.ar, kesz: a.forgalom >= kov.forgalom },
        gyanu: d.hatosag === 'penzugyor' ? Math.round(Math.max(...Object.values(this.s.gyanu))) : Math.round(this.s.hat[d.hatosag]?.gyanu || 0) };
    });
  },
  /** Üzletág nyitása (készpénzből): az alapállomások a tanyára épülnek, a kezdő eszközök a tanya kamrájába kerülnek. */
  nyit(id) {
    const d = UZLETAGAK[id]; if (!d) return this.err('Ismeretlen üzletág.');
    const a = this.s.agak[id]; if (a.szint >= 1) return this.err('Ez már megy.');
    const h = this._agHiany(id); if (h.length) return this.err(`${d.nev}: ${h.join(', ')}.`);
    if (!this._fizet(d.nyitasAr, 'kp')) return this.err(`A nyitáshoz ${this.ft(d.nyitasAr)} kell készpénzben.`);
    a.szint = 1; a.nyitasNap = this.day(); a.szintNap[1] = this.day();
    for (const t of d.allomasok || []) this._allomasAd(t, 'prop:tanya');
    if (id === 'fa') this._allomasAd('erdo', 'helyszin:erdo');
    if (id === 'kocsma') this._allomasAd('pult', 'uzlet:kocsma');
    for (const [t, n] of Object.entries(d.targyak || {})) this._rAd('prop:tanya', t, n);
    // a hír gyorsan terjed: az első vevők egynapnyi kereslettel már várnak
    for (const [vid, v] of Object.entries(VEVOKOROK)) if (v.uzletag === id && (v.minSzint || 1) <= 1) { this.s.vk[vid].keszlet = v.kereslet[0]; this.s.vk[vid].frissitve = this.now(); }
    this.emit({ type: 'unlock', mit: 'uzletag', id, nev: d.nev });
    this.msg(`Új üzletág: ${d.nev}. ${d.leiras}`);
    return this.ok({ id, szint: 1 });
  },
  /** Következő szint: az üzletág eddigi forgalma és a szint ára kell hozzá. */
  fejleszt(id) {
    const d = UZLETAGAK[id], a = this.s.agak[id];
    if (!d?.szintek || !a || a.szint < 1) return this.err('Ezt nem lehet fejleszteni.');
    if (a.szint >= MAX_SZINT) return this.err('Ez már a legfelső szint.');
    const k = d.szintek[a.szint];
    if (a.forgalom < k.forgalom) return this.err(`${d.nev}: még ${this.ft(k.forgalom - a.forgalom)} forgalom kell a következő szinthez.`);
    if (!this._fizet(k.ar, 'barmely')) return this.err(`A fejlesztés ${this.ft(k.ar)}.`);
    a.szint++; a.szintNap[a.szint] = this.day();
    this.emit({ type: 'unlock', mit: 'uzletagSzint', id, szint: a.szint, nev: k.nev });
    this.msg(`${d.nev}: ${a.szint}. szint — ${k.nev}.`);
    return this.ok({ id, szint: a.szint });
  },
  /** A kocsma mint front: a mosási kapacitás szintenként nő (2. szint +1×, 3. szint +3× az alap kapacitás). */
  _kocsmaBonusz() { const sz = this.s.uzletek.kocsma ? this.s.agak.kocsma?.szint || 0 : 0; return BIZ.kocsma.mosas * [0, 0, 1, 3][sz]; },

  // ------------------------------------------------------------ vevőkörök
  _vkFrissit(id) {
    const v = VEVOKOROK[id], st = this.s.vk[id], ag = this.s.agak[v.uzletag];
    const now = this.now(), dt = Math.max(0, now - st.frissitve) / 1440;
    st.frissitve = now;
    const sz = ag.szint;
    if (sz < (v.minSzint || 1)) { st.keszlet = 0; return 0; }
    const k = v.kereslet[sz - 1];
    st.keszlet = Math.min(k * (v.plafon || 1), st.keszlet + k * dt);
    return k;
  },
  _vkAr(id, targy) {
    const v = VEVOKOROK[id], st = this.s.vk[id], sz = Math.max(1, this.s.agak[v.uzletag].szint);
    const k = v.kereslet[sz - 1] * (v.plafon || 1);
    const tel = k > 0 ? Math.min(1, st.keszlet / k) : 0;
    return Math.round(v.veszi[targy] * (v.arSzorzo?.[sz - 1] ?? [1, 1.1, 1.2][sz - 1]) * (0.8 + 0.2 * tel) * (this._szalArSzorzo?.(targy) ?? 1));
  },
  /** A vevőkörök a UI-nak: hol, mit, mennyiért, mennyit vennének most. */
  vevokorok(uzletagId = null) {
    return Object.entries(VEVOKOROK).filter(([, v]) => !uzletagId || v.uzletag === uzletagId).map(([id, v]) => {
      const napi = this._vkFrissit(id), st = this.s.vk[id], hsz = HELYSZINEK[v.helyszin];
      return { id, nev: v.nev, uzletag: v.uzletag, helyszin: v.helyszin, helyNev: hsz.nev, node: hsz.node, pos: hsz.pos || NODES[hsz.node],
        aktiv: napi > 0, napiKereslet: Math.round(napi * 100) / 100, most: Math.floor(st.keszlet + EPS), automata: !!v.automata, kifizetesNap: v.kifizetesNap || 0,
        arak: Object.fromEntries(Object.keys(v.veszi).map(t => [t, this._vkAr(id, t)])), minSzint: v.minSzint || 1 };
    });
  },
  /** Eladás egy vevőkörnek a nálad (és a csomagtartóban) lévőből. A sim nem nézi, hol állsz: a UI igen.
   *  → {eladott, fizetett, egysegar, marad (még vennének)}; a pályázatnál a pénz kifizetesNap múlva jön a számlára. */
  elad(targy, db, vevokorId, honnan = null) {
    const v = VEVOKOROK[vevokorId]; if (!v) return this.err('Ismeretlen vevő.');
    if (v.automata) return this.err('Itt a csapos árul: tedd a kocsma pincéjébe.');
    if (!(targy in v.veszi)) return this.err(`${v.nev}: „Ilyet nem veszünk.”`);
    if (!this._vkFrissit(vevokorId)) return this.err(`${v.nev}: még nem ismernek.`);
    const st = this.s.vk[vevokorId];
    const forras = honnan ? [this._hk(honnan)] : ['nalad', this._hk('jarmu'), this._hk('rekesz')].filter(h => !this._helyHiba(h));
    const van = this._osszDb(forras, targy);
    const n = Math.min(Math.floor(db ?? van), Math.floor(van + EPS), Math.floor(st.keszlet + EPS));
    if (n < 1) return this.err(van < 1 ? `Nincs nálad: ${TARGYAK[targy].nev}.` : `${v.nev}: „Mára elég volt, jöjjön holnap.”`);
    // a pályázati keret „épp most fogyott el” (intézményi bánásmód, hatosag.js); a dosszié nálad marad
    if (v.uzletag === 'palyazat' && this._keretElfogyott()) return this.ok({ eladott: 0, fizetett: 0, keretElfogyott: true, marad: Math.floor(st.keszlet + EPS) });
    // élelmiszer-ellenőr a standnál (a hamisat a pultról viszi)
    if (v.uzletag === 'lekvar') { const e = this._standEllenorzes(vevokorId, forras); if (e?.talalt && TARGYAK[targy].hamis) return this.ok({ eladott: 0, fizetett: 0, ellenorzes: e }); }
    let osszeg = 0;
    for (let i = 0; i < n; i++) { osszeg += this._vkAr(vevokorId, targy); st.keszlet -= 1; }
    this._elvesz(forras, targy, n);
    st.eladott += n;
    const egysegar = Math.round(osszeg / n);
    if (v.kifizetesNap) {
      const nap = this._hivatalNap(v.kifizetesNap);   // a Hivatal elbírálási ideje (intézményi bánásmód, hatosag.js)
      const ido = this.now() + nap * 1440;
      this.s.kifizetesek.push({ id: 'k' + (++this.s.nextId), vevokor: vevokorId, uzletag: v.uzletag, osszeg, ido, db: n });
      this.msg(`${v.nev}: „Beérkezett. Az elbírálás ${nap} nap.” (${this.ft(osszeg)}, a számládra)`);
      return this.ok({ eladott: n, fizetett: 0, varhato: osszeg, egysegar, ido, nap, marad: Math.floor(st.keszlet + EPS) });
    }
    this._agBevetel(v.uzletag, osszeg, 'kp');
    this._eladasGyanu(v.uzletag, targy, n);
    this.emit({ type: 'sale', vevo: vevokorId, ar: osszeg, l: 0, db: n, targy, uzletag: v.uzletag, regio: null });
    this.emit({ type: 'sfx', id: 'penz', pos: HELYSZINEK[v.helyszin].pos });
    return this.ok({ eladott: n, fizetett: osszeg, egysegar, marad: Math.floor(st.keszlet + EPS) });
  },
  _agBevetel(ag, osszeg, hova) {
    if (hova === 'szamla') { this.s.szamla += osszeg; this.s.nap.bevetel += osszeg; this.s.stat.bevetel += osszeg; }
    else this._bevetel(osszeg);
    this.s.agak[ag].forgalom += osszeg;
    this.s.stat.agBevetel = this.s.stat.agBevetel || {};
    this.s.stat.agBevetel[ag] = (this.s.stat.agBevetel[ag] || 0) + osszeg;
    this.s.nap.agak = this.s.nap.agak || {};
    this.s.nap.agak[ag] = (this.s.nap.agak[ag] || 0) + osszeg;
    this.addXp(Math.max(1, Math.round(osszeg / 8000)));
  },
  _eladasGyanu(ag, targy, n) {
    if (ag === 'cigi') this.hatGyanu('rendor', n * 0.06, 'cigi');
    if (ag === 'fa') this.hatGyanu('erdesz', n * 1.5, 'fa');
    if (TARGYAK[targy].hamis) this.hatGyanu('elelmiszer', n * 0.5, 'hamis');
  },

  // ------------------------------------------------------------ idő: a kocsma pultja, kifizetések, NAV
  _uzletagOra() {
    // a kocsma 10 és 23 óra között a pincéből árul (a csapos), a bevétel könyvelt: a számlára megy
    const h = this.hour();
    if (this.s.uzletek.kocsma && this.s.agak.kocsma.szint >= 1 && h >= 10 && h <= 23) {
      const id = 'kocsma_vendeg', v = VEVOKOROK[id];
      this._vkFrissit(id);
      const st = this.s.vk[id];
      let osszeg = 0;
      for (const t of Object.keys(v.veszi)) {
        const n = Math.min(this._rDb('uzlet:kocsma', t), Math.floor(st.keszlet / 2 + EPS) || Math.floor(st.keszlet + EPS));
        for (let i = 0; i < n; i++) { osszeg += this._vkAr(id, t); st.keszlet -= 1; }
        if (n > 0) { this._rVesz('uzlet:kocsma', t, n); st.eladott += n; }
      }
      if (osszeg > 0) { this._agBevetel('kocsma', osszeg, 'szamla'); this.s.kocsmaNap.forgalom += osszeg; }
    }
  },
  _uzletagTick() {
    const now = this.now();
    for (const k of [...this.s.kifizetesek]) if (now >= k.ido) {
      this.s.kifizetesek = this.s.kifizetesek.filter(x => x !== k);
      this._agBevetel(k.uzletag, k.osszeg, 'szamla');
      this.emit({ type: 'sale', vevo: k.vevokor, ar: k.osszeg, l: 0, db: k.db, targy: 'dosszie', uzletag: k.uzletag, regio: null });
      this.msg(`Megjött az uniós támogatás: ${this.ft(k.osszeg)} a számládon. „Agroturisztikai fejlesztés”, ahogy a nagykönyvben meg van írva.`);
      this._uniosEllenorzesTerv(k);
    }
  },
  /** Napi zárás (a _mosasNap után): a kocsmán át mosott pénz és a pult valós forgalma a NAV-nak. */
  _uzletagNap() {
    if (this.s.uzletek.kocsma) {
      const kap = this.launderCapacity();
      const kocsmaResz = kap > 0 ? this.s.nap.mosott * (BIZ.kocsma.mosas + this._kocsmaBonusz()) / kap : 0;
      this.s.kocsmaMult.push({ mosott: kocsmaResz, forgalom: this.s.kocsmaNap.forgalom });
      if (this.s.kocsmaMult.length > 7) this.s.kocsmaMult.shift();
      const hiheto = BIZ.kocsma.mosas + HATOSAGOK.nav.hihetoSzorzo * this.s.kocsmaNap.forgalom;
      const tobblet = Math.max(0, kocsmaResz - hiheto);
      if (tobblet > 0) this.hatGyanu('nav', tobblet / 4000, 'mosas');
    }
    this.s.kocsmaNap = { forgalom: 0 };
  },
};
