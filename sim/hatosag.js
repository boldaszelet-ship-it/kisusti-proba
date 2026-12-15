// Kisüsti v5 — az új hatóságok (rendőr, határőr, erdész, élelmiszer-ellenőr, NAV, uniós ellenőr) és a karakteralkotó
// árnyalatának hatósági paraméterei.
//
// SZABÁLY (TERV-v5): az árnyalatot (s.arnyalat) KIZÁRÓLAG ez a fájl olvassa, és KIZÁRÓLAG a hatóságok három
// paraméterét állítja: igazoltatás gyakorisága, gyanú szorzója, bírság szorzója. Alku, vevő, ár, párbeszéd, recept
// nem látja. A többi modul csak a semleges kérdéseket teheti fel: _hatSzorzo('igazoltatas'|'gyanu'|'birsag'),
// _hatBirsag(osszeg), _szomszedSzol(), _boltAr(ar), _hivatalNap(nap), _keretElfogyott(). 2026-11-18 óta
// (D-topshelf-20261118-02) a csúszka kapcsolható (s.arnyalatBe), és a Hivatal, a gazdabolt és a pályázati keret is
// intézményként kezeli a játékost; a karakter képessége, a vevők, az alku és az eladási ár továbbra sem látja. A tools/probe_gazdasag.mjs kódból és futásból is ellenőrzi.
// A hatóságoknak saját véletlenük van (s.hv), így az árnyalat a többi rendszer véletlenjét sem mozdítja el.
import { PROPERTIES } from '../data/regions.js';
import { TARGYAK, HATOSAGOK, ARNYALATOK, ARNYALAT_SEMLEGES, HATOSAG_SZOVEG as SZ, KIVALTSAG_SOROK } from '../data/gazdasag.js';
import { NODES, ROADS } from '../data/regions.js';
import { clamp } from './kozos.js';

const UTI_NODE = [...new Set(ROADS.flat())];
const sz = (t, o) => t.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '');

export function initHatosag(s) {
  s.hv = (s.v ^ 0x51ed27) >>> 0 || 7;
  s.arnyalat = 0;
  s.arnyalatBe = false;
  s.hat = Object.fromEntries(Object.keys(HATOSAGOK).filter(id => !HATOSAGOK[id].meglevo).map(id => [id, { gyanu: 0, ellenorzes: 0, birsag: 0 }]));
  s.ellenorzopontok = [];
  s.latogatasok = [];       // {hatosag, prop, ido, figyelmeztetve, ...}
  s.standNap = {};          // vevőkör → nap: az élelmiszer-ellenőr naponta egyszer jön standonként
  s.ellentetel = { utalvanyFelhasznalt: 0, jogvedoMegtakaritas: 0, szomszedSzolt: 0 };
}

export const hatosag = {
  // ------------------------------------------------------------ az árnyalat: az egyetlen olvasó
  /** A karakteralkotó hívja (1–5). be: a kiváltság-csúszka be van-e kapcsolva (D-topshelf-20261118-02: nem kötelező,
   *  új játékban alapból ki). Kikapcsolva a szint megmarad, de minden intézmény semlegesen bánik a játékossal. */
  setArnyalat(id, be = true) {
    const a = ARNYALATOK.find(x => x.id === id); if (!a) return this.err('Ismeretlen árnyalat.');
    this.s.arnyalat = id;
    return this.kivaltsagKapcsol(be);
  },
  /** A Beállítások kapcsolója: játék közben is ki/be. Az Hivatali Bocsánatkérő Utalványt csak az első bekapcsoláskor adja. */
  kivaltsagKapcsol(be) {
    if (this.s.arnyalatBe === undefined && this.s.arnyalat) this.s.ellentetel.utalvanyKiadva = true;   // v5-mentés: már kapott
    this.s.arnyalatBe = !!be;
    const a = this._arny();
    if (be && a.utalvany && !this.s.ellentetel.utalvanyKiadva) { this.s.ellentetel.utalvanyKiadva = true; this._rAd('nalad', 'utalvany', a.utalvany); }
    return this.ok({ be: !!be });
  },
  /** A UI-nak: be van-e kapcsolva (a szint nincs benne). */
  kivaltsagBe() { return !!this.s.arnyalat && this.s.arnyalatBe === true; },
  // régi (v5) mentés (arnyalatBe nincs): a csúszka nem kötelező, ezért ott is KI; a Beállításokban bekapcsolható
  _arny() { return (this.s.arnyalatBe === true && ARNYALATOK.find(x => x.id === this.s.arnyalat)) || ARNYALAT_SEMLEGES; },
  /** Semleges kérdés a többi intézményi kódnak: 'igazoltatas' | 'gyanu' | 'birsag' | 'varakozas' | 'felar' | 'keretElfogy'. */
  _hatSzorzo(k) { return this._arny()[k]; },
  /** A gazdabolt ára a kiskirály „kockázati árjegyzéke” szerint (felár 10 Ft-ra kerekítve); naponta egyszer szól róla. */
  _boltAr(ar) {
    const f = this._hatSzorzo('felar'); if (!(f > 1)) return ar;
    if (this.s.ellentetel.felarNap !== this.day()) { this.s.ellentetel.felarNap = this.day(); this.msg(sz(this._kvSor('boltFelar'), { felar: '+' + Math.round((f - 1) * 100) + '%' })); }
    const uj = Math.round(ar * f / 10) * 10; this.s.ellentetel.felarFt = (this.s.ellentetel.felarFt || 0) + uj - ar;
    return uj;
  },
  /** A Hivatal elbírálási ideje (nap). Ha hosszabb a szokásosnál, a hivatalnok megindokolja. */
  _hivatalNap(nap) {
    const n = Math.ceil(nap * this._hatSzorzo('varakozas') - 1e-9);
    if (n > nap) { this.msg(sz(this._kvSor('hivatalVar'), { nap: n })); this.s.ellentetel.varakozasNap = (this.s.ellentetel.varakozasNap || 0) + n - nap; }
    return n;
  },
  /** A pályázati keret „épp most fogyott el”: naponta egy döntés a hatósági véletlenből, és az egész napra szól
   *  (ha elfogyott, aznap nem fogadják be; holnap újra próbálható). → true: most nem fogadják be. */
  _keretElfogyott() {
    const p = this._hatSzorzo('keretElfogy'), e = this.s.ellentetel; if (!(p > 0)) return false;
    if (e.keretNap !== this.day()) {
      e.keretNap = this.day(); e.keretMa = this._hr() < p;
      if (e.keretMa) e.keretElfogyott = (e.keretElfogyott || 0) + 1;
    }
    if (e.keretMa) this.msg(this._kvSor('keretElfogyott'));
    return !!e.keretMa;
  },
  _kvSor(k) { const t = KIVALTSAG_SOROK[k]; return Array.isArray(t) ? t[Math.floor(this._hr() * t.length)] : t; },
  _szomszedSzol() { return this._arny().szomszed; },
  /** Az ellentételezés a UI-nak (a bőrszín maga nincs benne). */
  ellentetelezes() {
    const a = this._arny();
    return { utalvany: this._osszDb(['nalad', ...PROPERTIES.filter(p => this.s.props[p.id].owned).map(p => 'prop:' + p.id)], 'utalvany'),
      jogvedo: a.jogvedo, szomszed: a.szomszed, ...this.s.ellentetel };
  },
  /** Minden bírság ezen megy át: szorzó, civil jogvédő, Hivatali Bocsánatkérő Utalvány. → a ténylegesen kiszabott összeg */
  _hatBirsag(osszeg) {
    if (!(osszeg > 0)) return 0;
    const a = this._arny();
    let v = osszeg * a.birsag;
    const utH = ['nalad', ...PROPERTIES.filter(p => this.s.props[p.id].owned).map(p => 'prop:' + p.id)].find(h => this._rDb(h, 'utalvany') >= 1);
    if (utH) {
      this._rVesz(utH, 'utalvany', 1); this.s.ellentetel.utalvanyFelhasznalt++;
      this.msg(SZ.utalvany);
      return 0;
    }
    if (a.jogvedo > 0) {
      const le = Math.round(v * a.jogvedo / 100) * 100;
      v -= le; this.s.ellentetel.jogvedoMegtakaritas += le;
      this.msg(sz(SZ.jogvedo, { osszeg: this.ft(le) }));
    }
    return v;
  },
  _hr() { let x = this.s.hv >>> 0 || 1; x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0; this.s.hv = x; return x / 4294967296; },

  // ------------------------------------------------------------ figyelem
  hatGyanu(id, v, ok = '') {
    const h = this.s.hat[id]; if (!h) return;
    if (v > 0) v *= this._hatSzorzo('gyanu');
    const elotte = h.gyanu;
    h.gyanu = clamp(h.gyanu + v, 0, 100);
    if (elotte < 75 && h.gyanu >= 75) this.msg(`${HATOSAGOK[id].nev}: egyre többet kérdezősködik rólad a faluban.`);
    if (h.gyanu >= 100) this._hatKuszob(id, ok);
  },
  hatosagok() {
    return Object.entries(HATOSAGOK).map(([id, d]) => ({ id, nev: d.nev, uzletag: d.uzletag,
      gyanu: Math.round(d.meglevo ? Math.max(...Object.values(this.s.gyanu)) : this.s.hat[id].gyanu),
      latogatas: this.s.latogatasok.filter(l => l.hatosag === id && l.figyelmeztetve).map(l => ({ prop: l.prop, ido: l.ido })) }));
  },
  _hatKuszob(id, ok) {
    if (this.day() <= 1) return;
    if (this.s.latogatasok.some(l => l.hatosag === id)) return;
    if (id === 'erdesz') this._latogatasTerv('erdesz', 'tanya', 120);
    if (id === 'nav' && this.s.uzletek.kocsma) this._latogatasTerv('nav', 'kocsma', 24 * 60);
    if (id === 'rendor') this._ellenorzopont(true);
  },
  /** Előre bejelentett ellenőrzés: a szomszéd (ellentételezés) vagy egy hűséges vevő szól. */
  _latogatasTerv(hat, prop, kesik, extra = {}) {
    const ido = this.now() + kesik;
    const barat = Object.values(this.s.vevok).some(st => st.allapot === 'aktiv' && st.huseg >= 60);
    const szol = this._szomszedSzol() || barat;
    this.s.latogatasok.push({ hatosag: hat, prop, ido, figyelmeztetve: szol, ...extra });
    if (szol) {
      if (this._szomszedSzol()) this.s.ellentetel.szomszedSzolt++;
      if (this._szomszedSzol()) this._sms('szomszed', 'Margit néni', sz(SZ.szomszed, { kik: HATOSAGOK[hat].nev.toLowerCase() + 'ék' }), { figyelmeztetes: true });
      else this._sms('torzsvevo', 'Egy törzsvevőd', `„Holnapra ${HATOSAGOK[hat].nev.toLowerCase()} jön hozzád. Nem tőlem tudod.”`, { figyelmeztetes: true });
    }
  },

  // ------------------------------------------------------------ rendőr: igazoltatás
  /** Óránként: ellenőrzőpont nyílhat az úthálón (gyakoriság × árnyalat × a rendőr figyelme). A világ ide teszi a rendőrautót. */
  _ellenorzopont(biztos = false) {
    const d = HATOSAGOK.rendor;
    const p = d.igazoltatasOra * this._hatSzorzo('igazoltatas') * (1 + this.s.hat.rendor.gyanu / 100);
    if (!biztos && this._hr() > p) return null;
    const node = UTI_NODE[Math.floor(this._hr() * UTI_NODE.length)];
    const e = { id: 'e' + (++this.s.nextId), node, pos: NODES[node], vege: this.now() + 60 };
    this.s.ellenorzopontok.push(e);
    this.emit({ type: 'checkpoint', ellenorzopont: { ...e } });
    return e;
  },
  ellenorzopontok() { return this.s.ellenorzopontok.map(e => ({ ...e, hatra: Math.max(0, e.vege - this.now()) })); },
  /** A tiltott áru a nálad és a csomagtartóban lévőben; a rejtett rekesz csak néha (esély). */
  _latszoAru(rekeszEsely) {
    const h = ['nalad', this._hk('jarmu')].filter(x => !this._helyHiba(x));
    const rk = this._hk('rekesz');
    if (!this._helyHiba(rk) && this._hr() < rekeszEsely) h.push(rk);
    let cigi = 0, fa = 0;
    for (const x of h) for (const [t, db] of Object.entries(this.s.raktar[x] || {})) {
      if (TARGYAK[t].tiltott === 'cigi') cigi += db * TARGYAK[t].doboz;
      if (TARGYAK[t].tiltott === 'fa') fa += db * (t === 'kaloda' ? 1 : 0.5);
    }
    const level = this._osszDb(h, 'szallitolevel');
    return { helyek: h, cigi, fa, level };
  },
  _elkoboz(helyek, fajta) { for (const x of helyek) for (const t of Object.keys(this.s.raktar[x] || {})) if (TARGYAK[t].tiltott === fajta) this._rVesz(x, t, this._rDb(x, t)); },
  /** Igazoltatás (a világ hívja, ha a játékos ellenőrzőponton halad át; a bot a travelTo-ban). Húsz perc telik. */
  igazoltatas() {
    const d = HATOSAGOK.rendor;
    this.advance(d.igazoltatasPerc);
    const a = this._latszoAru(0.12 + this.s.hat.rendor.gyanu / 400);
    const okok = []; let birsag = 0;
    if (a.cigi > HATOSAGOK.hataror.vammentesDoboz) { okok.push(`${a.cigi} doboz zárjegy nélküli cigaretta`); birsag += HATOSAGOK.hataror.birsag.alap + HATOSAGOK.hataror.birsag.doboz * a.cigi; this._elkoboz(a.helyek, 'cigi'); }
    if (a.fa > a.level + 1e-9) { okok.push(`${a.fa} kaloda fa szállítólevél nélkül`); birsag += HATOSAGOK.erdesz.birsag.alap + HATOSAGOK.erdesz.birsag.kaloda * a.fa; this._elkoboz(a.helyek, 'fa'); }
    this.s.hat.rendor.ellenorzes++;
    this.s.stat.igazoltatas = (this.s.stat.igazoltatas || 0) + 1;
    if (!okok.length) { this.msg(SZ.igazoltatasTiszta); this.emit({ type: 'search', talalt: false, okok: [], hatosag: 'rendor', elkobzottL: 0, elkobzottKp: 0 }); return this.ok({ talalt: false, birsag: 0 }); }
    const f = this._birsag(birsag);
    this.s.hat.rendor.birsag += f; this.s.stat.birsag++; this.s.stat.birsagFt += f;
    this.hatGyanu('rendor', 20, 'igazoltatas');
    this.msg(sz(SZ.igazoltatasTalalt, { mit: okok.join(', '), birsag: this.ft(f) }));
    this.s.nap.esemenyek.push(`Igazoltatás: ${okok.join(', ')}; bírság ${this.ft(f)}.`);
    this.emit({ type: 'search', talalt: true, okok, hatosag: 'rendor', elkobzottL: 0, elkobzottKp: 0 });
    return this.ok({ talalt: true, birsag: f, okok });
  },

  // ------------------------------------------------------------ határőr
  /** Átkelés a határon (oda vagy vissza). A világ hívja a sorompónál; a bot is. */
  hatarAtkeles() {
    const d = HATOSAGOK.hataror, h = this.s.hat.hataror;
    const a0 = this._latszoAru(0);
    if (a0.cigi > 0) this.hatGyanu('hataror', 3 + a0.cigi / 40, 'atkeles');
    const p = d.atkelesEsely * this._hatSzorzo('igazoltatas') * (1 + h.gyanu / 100);
    if (this._hr() > p) return this.ok({ ellenorzes: false, talalt: false, birsag: 0 });
    h.ellenorzes++;
    this.advance(15);
    const a = this._latszoAru(0.1 + h.gyanu / 300);
    if (a.cigi <= d.vammentesDoboz) { this.msg(SZ.hatarTiszta); return this.ok({ ellenorzes: true, talalt: false, birsag: 0 }); }
    const f = this._birsag(d.birsag.alap + d.birsag.doboz * a.cigi);
    this._elkoboz(a.helyek, 'cigi');
    h.birsag += f; this.s.stat.birsag++; this.s.stat.birsagFt += f;
    this.hatGyanu('hataror', 25, 'talalt');
    const mit = `${a.cigi} doboz cigaretta`;
    this.msg(sz(SZ.hatarTalalt, { mit, birsag: this.ft(f) }));
    this.s.nap.esemenyek.push(`Határ: ${mit}; bírság ${this.ft(f)}.`);
    this.emit({ type: 'search', talalt: true, okok: [mit], hatosag: 'hataror', elkobzottL: 0, elkobzottKp: 0 });
    return this.ok({ ellenorzes: true, talalt: true, birsag: f });
  },

  // ------------------------------------------------------------ élelmiszer-ellenőr a standnál
  _standEllenorzes(vkId, forras) {
    const d = HATOSAGOK.elelmiszer, h = this.s.hat.elelmiszer;
    if (this.s.standNap[vkId] === this.day()) return null;
    this.s.standNap[vkId] = this.day();
    const p = d.standEsely * this._hatSzorzo('igazoltatas') * (1 + h.gyanu / 50);
    if (this._hr() > p) return null;
    h.ellenorzes++;
    const hamis = forras.reduce((x, hk) => x + Object.entries(this.s.raktar[hk] || {}).filter(([t]) => TARGYAK[t].hamis).reduce((y, [, db]) => y + db, 0), 0);
    if (!hamis) { this.msg(SZ.elelmiszerTiszta); h.gyanu = Math.max(0, h.gyanu - 10); return { talalt: false }; }
    for (const hk of forras) for (const t of Object.keys(this.s.raktar[hk] || {})) if (TARGYAK[t].hamis) this._rVesz(hk, t, this._rDb(hk, t));
    const f = this._birsag(d.birsag.alap + d.birsag.uveg * hamis);
    h.birsag += f; this.s.stat.birsag++; this.s.stat.birsagFt += f;
    this.hatGyanu('elelmiszer', 30, 'talalt');
    const mit = `${hamis} üveg „házi” méz`;
    this.msg(sz(SZ.elelmiszerTalalt, { mit, birsag: this.ft(f) }));
    this.s.nap.esemenyek.push(`Élelmiszer-ellenőrzés: ${mit}; bírság ${this.ft(f)}.`);
    return { talalt: true, birsag: f };
  },

  // ------------------------------------------------------------ uniós ellenőr
  _uniosEllenorzesTerv(k) {
    const d = HATOSAGOK.unios, h = this.s.hat.unios;
    const p = d.helyszinEsely * this._hatSzorzo('igazoltatas') * (1 + h.gyanu / 100);
    if (this._hr() > p) return;
    this._latogatasTerv('unios', 'tanya', 24 * 60, { osszeg: k.osszeg });
  },

  // ------------------------------------------------------------ esedékes látogatások és a napi felejtés
  _hatosagTick() {
    const now = this.now();
    this.s.ellenorzopontok = this.s.ellenorzopontok.filter(e => e.vege > now);
    for (const l of [...this.s.latogatasok]) if (now >= l.ido) { this.s.latogatasok = this.s.latogatasok.filter(x => x !== l); this._latogatas(l); }
  },
  _hatosagOra() {
    if (this.day() <= 1) return;
    const h = this.hour();
    if (h >= 6 && h <= 22 && this.s.ellenorzopontok.length < 2) this._ellenorzopont();
  },
  _hatosagNap() {
    for (const [id, h] of Object.entries(this.s.hat)) h.gyanu = Math.max(0, h.gyanu - HATOSAGOK[id].csokkenNap);
  },
  _latogatas(l) {
    const h = this.s.hat[l.hatosag];
    h.ellenorzes++;
    if (l.hatosag === 'erdesz') {
      const kamra = 'prop:' + l.prop;
      const fa = this._rDb(kamra, 'kaloda') + this._rDb(kamra, 'ronk') * 0.5, level = this._rDb(kamra, 'szallitolevel');
      h.gyanu = 40;
      if (fa <= level + 1e-9) { this.msg(SZ.erdeszTiszta); return; }
      for (const t of ['kaloda', 'ronk']) this._rVesz(kamra, t, this._rDb(kamra, t));
      const f = this._birsag(HATOSAGOK.erdesz.birsag.alap + HATOSAGOK.erdesz.birsag.kaloda * fa);
      h.birsag += f; this.s.stat.birsag++; this.s.stat.birsagFt += f;
      const mit = `${fa} kaloda fa a kamrában`;
      this.msg(sz(SZ.erdeszTalalt, { mit, birsag: this.ft(f) }));
      this.s.nap.esemenyek.push(`Erdész: ${mit}; bírság ${this.ft(f)}.`);
    }
    if (l.hatosag === 'nav') {
      const mosott = this.s.kocsmaMult.reduce((a, d) => a + d.mosott, 0);
      const f = this._birsag(HATOSAGOK.nav.birsag.alap + HATOSAGOK.nav.birsag.arany * mosott);
      h.gyanu = 30; h.birsag += f; this.s.stat.birsag++; this.s.stat.birsagFt += f;
      this.msg(sz(SZ.nav, { birsag: this.ft(f) }));
      this.s.nap.esemenyek.push(`NAV-revízió: bírság ${this.ft(f)}.`);
    }
    if (l.hatosag === 'unios') {
      const van = Object.values(this.s.allomas).some(a => a.tipus === 'latogatokozpont');
      if (van) { this.msg(SZ.uniosRendben); h.gyanu = Math.max(0, h.gyanu - 20); return; }
      const vissza = Math.min(l.osszeg, this.s.szamla + this.cash());
      this._birsagLevon(vissza);
      const f = this._birsag(HATOSAGOK.unios.birsag.arany * l.osszeg);
      h.birsag += f + vissza; this.s.stat.birsag++; this.s.stat.birsagFt += f;
      this.s.agak.palyazat.forgalom = Math.max(0, this.s.agak.palyazat.forgalom - l.osszeg);
      this.msg(sz(SZ.unios, { vissza: this.ft(vissza), birsag: this.ft(f) }));
      this.s.nap.esemenyek.push(`Uniós ellenőrzés: visszafizetés ${this.ft(vissza)}, bírság ${this.ft(f)}.`);
    }
  },

  /** Bot és próba: az ellenőrzőpontok az útvonalon (a travelTo hívja). */
  _utEllenorzes(nodes) {
    const set = new Set(nodes);
    const e = this.s.ellenorzopontok.find(x => set.has(x.node));
    if (!e) return null;
    this.s.ellenorzopontok = this.s.ellenorzopontok.filter(x => x !== e);
    return this.igazoltatas();
  },
};
