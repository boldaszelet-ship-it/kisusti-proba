// Kisüsti — kis kihívások jutalommal (2026-11-28). Egyszerre egy kártya a jobb szélen; teljesítéskor tusch, pénzeső,
// és a sim saját bevételként könyveli a jutalmat. A falusi események saját kihívást is hoznak (felsegít, felráz):
// azok akkor is fizetnek, ha épp más kártya áll kint.
import { vel } from './szovegek.js';

export const KIH = [
  { id: 'kivalo', nev: 'Főzz 60-as minőség fölött', jut: 400, leiras: 'Nagyapa füzete szerint: a hőt tartsd, és jókor vágj.', cel: 1 },
  { id: 'kombo', nev: 'Két eladás 150 mp-en belül', jut: 500, leiras: 'Házhoz megy a birodalom.', cel: 2 },
  { id: 'lerazas', nev: 'Rázd le az üldöző pénzügyőrt', jut: 800, leiras: 'Kerülőúton. Nagyapa piros rongyai mutatják.', cel: 1 },
  { id: 'hivatal', nev: 'Találd el a Hivatal emberét', jut: 600, leiras: 'Csúzli, tojás, szifon: a jegyzőkönyv úgyis megírja magát.', cel: 1 },
  { id: 'visszadob', nev: 'Dobd vissza a papucsot', jut: 500, leiras: 'Ha egy lakó papuccsal dob meg: vedd fel, és küldd vissza.', cel: 1 },
  { id: 'kikerul', nev: 'Kerülj ki egy repülő papucsot', jut: 300, leiras: 'Kétszer bosszants fel valakit, aztán ugorj.', cel: 1 },
];
const ESEMENY = {
  felsegit: { nev: 'Segíts fel Józsi postást', jut: 250, leiras: 'A kátyú megint áldozatot szedett.' },
  ebreszt: { nev: 'Rázd fel Sanyit', jut: 200, leiras: 'Mielőtt a pénzügyőr talál rá.' },
};
const LEJAR = 180;   // mp játékmódban: ennyi után a nem teljesített kártya lejár
const TELJESITVE = ['Nagyapa büszke lenne.', 'A falu beszél rólad.', 'Ezt a Hírmondó is megírja.', 'Szép munka, öcsém.'];

export class Kihivasok {
  constructor(J, M) {
    this.J = J; this.M = M; this.i = 0; this.akt = null; this.halad = 0; this.varT = 35; this.kesz_ = new Set(); this.db = 0; this.eladT = [];
    this.kartyaT = 0;
    // a lerázás a szereplok.js feliratából derül ki (nincs saját eseménye)
    const f = J.felirat;
    if (typeof f === 'function') J.felirat = (cim, ...r) => { if (/^LERÁZTAD/.test(cim || '')) this._ker('lerazas', 1); return f(cim, ...r); };
  }
  get $() { return this.M.$; }
  _mutat(k, ujra = false) {
    if (!this.$) return;
    this.$.kih.classList.remove('kesz'); this.$.kihCim.textContent = 'KIHÍVÁS · ' + k.jut.toLocaleString('hu-HU') + ' Ft';
    this.$.kihNev.textContent = k.nev; this.$.kihJut.textContent = k.leiras; this.$.kihHal.style.width = (k.cel > 1 ? this.halad / k.cel * 100 : 0) + '%';
    this.$.kih.classList.add('be');
    if (!ujra) this.M.hangok.play('pop', null, { f: 440 });
  }
  _elrejt() { this.$?.kih.classList.remove('be'); }
  /** Haladás egy kihívásban (ha az a kint lévő). */
  _ker(id, n = 1) {
    const k = this.akt; if (!k || k.id !== id) return;
    this.halad += n;
    if (this.$) this.$.kihHal.style.width = Math.min(100, this.halad / k.cel * 100) + '%';
    if (this.halad >= k.cel) this._teljesit(k);
  }
  _teljesit(k) {
    this.kesz_.add(k.id); this.db++; this.M.stat.kihivas++; this.M.log('kihivas:' + k.id);
    this.M.pop('KIHÍVÁS TELJESÍTVE!', { meret: 42, szin: 'zold', alcim: `${k.nev} · +${k.jut.toLocaleString('hu-HU')} Ft · ${vel(TELJESITVE)}`, hang: 'tusch', mp: 2.6, y: 0.3 });
    this.M.jutalom(k.jut, k.id);
    if (this.$) { this.$.kih.classList.add('kesz'); this.$.kihCim.textContent = 'TELJESÍTVE · +' + k.jut.toLocaleString('hu-HU') + ' Ft'; this.$.kihHal.style.width = '100%'; }
    if (k === this.akt) { this.akt = null; this.varT = 6; this.kartyaT = 0; }
    setTimeout(() => { if (!this.akt) this._elrejt(); }, 3800);
  }
  /** A falusi esemény saját kihívása teljesült (felsegit, ebreszt). */
  kesz(id) {
    const k = ESEMENY[id]; if (!k) return;
    const elozo = this.akt; this._mutat({ ...k, cel: 1 }); this._teljesit({ id, ...k });
    if (elozo) { this.akt = elozo; this.varT = 0; setTimeout(() => this.akt === elozo && this._mutat(elozo, true), 4200); }
  }
  esemeny(e) {
    if (e.type === 'sale' && !e.terjeszto && e.ar > 0) {
      const most = performance.now() / 1000; this.eladT = this.eladT.filter(t => most - t < 150); this.eladT.push(most);
      if (this.akt?.id === 'kombo') { this.halad = Math.max(this.halad, this.eladT.length - 1); this._ker('kombo', 1); }
    }
    if (e.type === 'sfx' && e.id === 'ust_kesz' && (this.J.E?.core?.lastBatch?.q ?? 0) >= 60) this._ker('kivalo', 1);
  }
  csiny(mi, a) {
    if (mi === 'talal' && a.hiv && a.en) this._ker('hivatal', 1);
    if (mi === 'visszakapta') this._ker('visszadob', 1);
    if (mi === 'kikerul') this._ker('kikerul', 1);
  }
  update(dt) {
    if (!this.M.szabad()) return;
    if (this.akt) {
      // 2026-11-28 (képpár: a „két eladás” kártya fél fejezeten át kint állt): 3 perc után csendben lejár, és jön a következő
      if ((this.kartyaT += dt) > LEJAR) { this.akt = null; this.kartyaT = 0; this.varT = 45; this._elrejt(); }
      return;
    }
    this.varT -= dt; if (this.varT > 0) return;
    const k = KIH.slice(this.i).concat(KIH.slice(0, this.i)).find(x => !this.kesz_.has(x.id));
    if (!k) return;
    this.i = (KIH.indexOf(k) + 1) % KIH.length;
    this.akt = k; this.halad = 0; this.kartyaT = 0; this._mutat(k);
  }
  allapot() { return { akt: this.akt?.id || null, halad: this.halad, kesz: [...this.kesz_], db: this.db }; }
}
