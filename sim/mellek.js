// Kisüsti — mellékküldetések a simben (data/beszelok.js MELLEK, deklaratív). A kliens (js/beszelok.js) a párbeszédből
// hívja: E.mellekAkcio(kuldetes, akcio). A sim ellenőrzi a feltételt (fázis, pálinka nálad, készpénz, napszak),
// levonja az árat, kiosztja a jutalmat, és beállítja a flaget, amiből a világ a következményt rajzolja.
// Állapot: s.mellek = {q: {id: {fazis, nap}}, flag: {}} — a mentésben van; régi mentésben lustán jön létre.
// Esemény a UI-nak: {type: 'mellek', kuldetes, akcio, fazis, cim, flag}.
import { MELLEK } from '../data/beszelok.js';

const EPS = 1e-6;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const mellek = {
  _mellekS() { return (this.s.mellek ??= { q: {}, flag: {} }); },
  /** A mellékküldetések állapota (a state.mellek-ben is): {q: {id: fazis}, flag, lista: [{id, cim, fazis, cel, npc}]}. */
  mellekAllapot() {
    const S = this._mellekS();
    const q = Object.fromEntries(Object.keys(MELLEK).map(id => [id, S.q[id]?.fazis || 'nincs']));
    return {
      q, flag: { ...S.flag },
      lista: Object.entries(MELLEK).filter(([id]) => q[id] !== 'nincs').map(([id, m]) => ({
        id, cim: m.cim, npc: m.npc, fazis: q[id], kesz: q[id] === 'kesz', cel: q[id] === 'kesz' ? null : m.celok?.[q[id]] || null })),
    };
  },
  /** Fél liter (vagy l) pálinka nálad? A legolcsóbb tételből adunk (a falu úgyse kóstolja meg). */
  _mellekPalinka(l) {
    const tetelek = this.tetelekItt('nalad').filter(t => t.l > EPS).sort((a, b) => (this._ertek(a, 1, null) || 0) - (this._ertek(b, 1, null) || 0));
    return { van: tetelek.reduce((s, t) => s + t.l, 0) >= l - EPS, tetelek };
  },
  /** Ellenőrzi és végrehajtja a küldetés akcióját. → {ok, fazis, flag?} vagy {ok:false, hiba} */
  mellekAkcio(id, akcio) {
    const m = MELLEK[id]; if (!m) return this.err('Nincs ilyen küldetés.');
    const a = m.akciok[akcio]; if (!a) return this.err('Nincs ilyen lépés.');
    const S = this._mellekS(), fazis = S.q[id]?.fazis || 'nincs', k = a.kell || {};
    if (k.fazis && k.fazis !== fazis) return this.err('Ez most nem aktuális.', true);
    if (k.kp && this.core.money < k.kp) return this.err(`Nincs ${this.ft(k.kp)} a zsebedben.`);
    let pal = null;
    if (k.palinka) { pal = this._mellekPalinka(k.palinka); if (!pal.van) return this.err(`Nincs nálad ${String(k.palinka).replace('.', ',')} liter pálinka.`); }
    // ár
    if (k.kp) { this._fizet(k.kp, 'kp'); if (this.s.nap) this.s.nap.kiadas = (this.s.nap.kiadas || 0) + k.kp; }
    if (pal) {
      let kell = k.palinka;
      for (const t of pal.tetelek) { const x = Math.min(t.l, kell); const d = this._valaszt(t, x); delete this.s.tetelek[d.id]; kell -= x; if (kell <= EPS) break; }
      this._torolUres?.();
    }
    // jutalom
    const ad = a.ad || {};
    if (ad.kp) this.core.money += ad.kp;
    if (ad.xp) this.addXp(ad.xp);
    for (const [r, d] of Object.entries(ad.gyanu || {})) if (this.s.gyanu?.[r] !== undefined) this.s.gyanu[r] = clamp(this.s.gyanu[r] + d, 0, 100);
    S.q[id] = { fazis: a.uj || fazis, nap: this.day() };
    if (a.flag) Object.assign(S.flag, a.flag);
    if (a.msg) this.msg(a.msg);
    if (a.uj === 'kesz') this.msg(`Mellékküldetés kész: ${m.cim}.`);
    else if (fazis === 'nincs') this.msg(`Új mellékküldetés: ${m.cim}.`);
    if (a.sms) this._sms?.(...a.sms);
    this.emit({ type: 'mellek', kuldetes: id, akcio, fazis: S.q[id].fazis, cim: m.cim, flag: a.flag || null });
    return this.ok({ fazis: S.q[id].fazis, flag: a.flag || null });
  },
};
