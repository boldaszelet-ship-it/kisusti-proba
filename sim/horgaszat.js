// Kisüsti — horgászat a simben (2026-11-18). A kliens (js/horgaszat/) a dobást, a kapást és a fárasztást számolja; a sim
// a pénzt, a jegyet, a szákot és a halőr ítéletét. Coopban a host hajtja végre (coop/protokoll.js PARANCS), a vendég a
// tükörből látja (s.horgasz a mentésben van, a delta viszi).
//
// Állapot: s.horgasz = {jegyNap, szak: [{f, kg, ki?}], le (halászlé-adag), fogott (db), rekord: {f, kg}} — régi mentésben
// lustán jön létre.
import { HALAK, KACATOK, HAL } from '../js/horgaszat/halak.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const kerek = v => Math.round(v);

export const horgaszat = {
  _horgS() { return (this.s.horgasz ??= { jegyNap: -1, szak: [], le: 0, fogott: 0, rekord: null }); },
  /** {jegy, szak, le, fogott, rekord, ertek} — a UI és a halőr ehhez igazodik. */
  horgaszAllapot() {
    const S = this._horgS();
    return { jegy: S.jegyNap === this.day(), szak: S.szak.map(h => ({ ...h })), le: S.le, fogott: S.fogott, rekord: S.rekord, ertek: this._szakErtek() };
  },
  _szakErtek() {
    const S = this._horgS();
    let ft = 0;
    for (const h of S.szak) ft += HALAK[h.f] ? HALAK[h.f].ar * h.kg : (KACATOK[h.f]?.ar || 0);
    return kerek(ft + S.le * HAL.halaszleAdagAr);
  },
  /** Napijegy a halőrtől. */
  horgaszJegy() {
    const S = this._horgS();
    if (S.jegyNap === this.day()) return this.err('Mára már van jegyed.', true);
    if (!this._fizet(HAL.jegyAr, 'kp')) return this.err(`A napijegy ${this.ft(HAL.jegyAr)}. Nincs ennyi a zsebedben.`);
    S.jegyNap = this.day();
    return this.ok({ jegy: true });
  },
  /** Egy fogás a szákba (a kliens sorsolta; a host a tábla szerint ellenőrzi a súlyt). ki: a fogó neve (coop). */
  halFog(f, kg, ki = null) {
    const S = this._horgS(), H = HALAK[f], K = KACATOK[f];
    if (!H && !K) return this.err('Ilyen hal nincs a holtágban.', true);
    kg = H ? clamp(+kg || H.min, H.min, H.max) : K.kg;
    if (f === 'jegyzokonyv') {   // az elázott jegyzőkönyvvel egy ügy eltűnik: a pénzügyőr figyelme (régiós gyanú) csökken
      for (const r of Object.keys(this.s.gyanu || {})) this.s.gyanu[r] = clamp(this.s.gyanu[r] + HAL.jegyzokonyvGyanu, 0, 100);
      S.fogott++;
      return this.ok({ szak: S.szak.length, gyanu: HAL.jegyzokonyvGyanu });
    }
    if (K && !K.ar) { S.fogott++; return this.ok({ szak: S.szak.length, eldobva: true }); }   // a csizmát nem viszed haza
    if (S.szak.length >= HAL.szakMax) return this.err('Tele a szák. Add el a halőrnél, vagy főzz belőle halászlét.');
    S.szak.push({ f, kg: Math.round(kg * 100) / 100, ...(ki ? { ki: String(ki).slice(0, 24) } : {}) });
    S.fogott++;
    if (H && (!S.rekord || kg > S.rekord.kg)) S.rekord = { f, kg: Math.round(kg * 100) / 100 };
    return this.ok({ szak: S.szak.length });
  },
  /** A szák és a halászlé eladása a halőrnek (a bódéban). → {fizetett, db, le} */
  halElad() {
    const S = this._horgS();
    if (!S.szak.length && !S.le) return this.err('A szákod üres.', true);
    const ft = this._szakErtek(), db = S.szak.length, le = S.le;
    S.szak = []; S.le = 0;
    this._bevetel(ft);
    this.emit({ type: 'sfx', id: 'penz' });
    return this.ok({ fizetett: ft, db, le });
  },
  /** Halászlé a tanyaház konyhájában: a szák halaiból (kacat nem megy bele). → {adag, kg} */
  halaszle() {
    const S = this._horgS();
    const halak = S.szak.filter(h => HALAK[h.f]), kg = halak.reduce((s, h) => s + h.kg, 0);
    if (kg < HAL.halaszleMinKg) return this.err(`Ennyi halból nem jön ki egy bogrács. Legalább ${String(HAL.halaszleMinKg).replace('.', ',')} kg kell.`, true);
    const adag = Math.min(HAL.halaszleMax - S.le, Math.floor(kg / HAL.halaszleKgAdag));
    if (adag <= 0) return this.err('A fazék tele: előbb add el a halászlét.', true);
    S.szak = S.szak.filter(h => !HALAK[h.f]);
    S.le += adag;
    if (this.addXp) this.addXp(Math.round(adag * 2));
    return this.ok({ adag, kg: Math.round(kg * 100) / 100 });
  },
  /** A halőr ellenőriz. jegy → rendben; jegy nélkül 0–1 hal: „csak egyet vittem” (elviszi a halat, bírság nincs);
   *  több: bírság + a szák elkobozva. → {itelet: 'rendben'|'csakEgy'|'birsag'|'nincsHal', birsag?, elvitt} */
  halorEllenoriz() {
    const S = this._horgS();
    if (S.jegyNap === this.day()) return this.ok({ itelet: 'rendben', elvitt: 0 });
    const n = S.szak.length;
    if (n === 0) return this.ok({ itelet: 'nincsHal', elvitt: 0 });
    if (n === 1) { S.szak = []; return this.ok({ itelet: 'csakEgy', elvitt: 1 }); }
    const kp = this.core.money + this.s.dunyha, b = Math.min(HAL.birsag, Math.round(kp * 0.6));   // a zseb 60 %-a, legfeljebb 15 000
    if (b > 0) this._fizet(b, 'kp');
    S.szak = [];
    if (this.s.stat) this.s.stat.birsag = (this.s.stat.birsag || 0) + b;
    return this.ok({ itelet: 'birsag', birsag: b, elvitt: n });
  },
};
