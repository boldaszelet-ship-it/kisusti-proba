// Kisüsti — lerakható termelőeszközök: feloldás (fejezet / bevétel / rang), vásárlás, lerakás, felvétel, áthelyezés.
// Az adat: data/eszkozok.js. Az állapot az s.eszkozok-ban él (a mentés viszi, a coop deltája szórja):
//   nyitva {id: perc}     — mikor nyílt meg (a felirat egyszer szól)
//   raktar {id: db}       — megvett, de le nem rakott darabok
//   lerakva [{uid, id, prop, x, z, ry, y, regi?}] — a világban álló darabok (a világ ebből épít: js/lerakas.js)
// A sim hatásai: hordó/kád → +1 hordó a props[prop].hordok-ban (eszkoz: uid, cap); ust2 → +1 üst; prés → a hordó töltésekor
// több cefre. A palackozó és a keverőasztal a világban nyitja a munkapadot (ott a tárgy kell hozzá, nem a sim).
// A helyet a sim is ellenőrzi (telek, tiltott zóna, egymásra rakás); a világ ütközőit (falak, kerítés) a js/lerakas.js.
import { ESZKOZOK, ESZKOZ_SOR, LERAK, TILTOTT, feltetelSzoveg, feltetelTeljesul, feltetelHaladas } from '../data/eszkozok.js';
import { PROPERTIES } from '../data/regions.js';

const PROPS = Object.fromEntries(PROPERTIES.map(p => [p.id, p]));
function ujHordo(cap) { const h = { allapot: 'ures', gyumolcs: null, l: 0, q: 0, kesz: 0, kihozatal: 1, adalek: [] }; if (cap) h.cap = cap; return h; }
function ujUst() { return { szint: 'kisusti', csiga: false, allapot: 'all', vege: 0, toltet: null, pecset: 0, technika: 0 }; }

/** Új játék: semmi nincs nyitva. regi = true: a lerakás előtti mentés (a palackozó és a keverőasztal ott állt, ahol mindig). */
export function initEszkozok(s, regi = false) {
  s.eszkozok = { nyitva: {}, raktar: {}, lerakva: [], uid: 0 };
  if (regi) {
    const E = s.eszkozok;
    E.nyitva.palackozo = 0; E.nyitva.kever = 0;
    E.lerakva.push({ uid: 'e' + (++E.uid), id: 'palackozo', prop: 'tanya', x: 4.0, z: -5.6, ry: 0, regi: true });
    E.lerakva.push({ uid: 'e' + (++E.uid), id: 'kever', prop: 'tanya', x: 9.7, z: -5.4, ry: 0, regi: true });
  }
}

/** Két elforgatott téglalap átfedése (szétválasztó tengelyek), hezag méter ráhagyással. */
export function teglaFed(a, b, hezag = 0) {
  const sarok = t => { const c = Math.cos(t.ry), s = Math.sin(t.ry), w = t.w / 2 + hezag / 2, d = t.d / 2 + hezag / 2;
    return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, z]) => [t.x + x * c + z * s, t.z - x * s + z * c]); };
  const A = sarok(a), B = sarok(b);
  for (const P of [A, B]) for (let i = 0; i < 4; i++) {
    const [x1, z1] = P[i], [x2, z2] = P[(i + 1) % 4], nx = z1 - z2, nz = x2 - x1;
    const vet = Q => Q.map(([x, z]) => x * nx + z * nz);
    const a1 = vet(A), b1 = vet(B);
    if (Math.max(...a1) < Math.min(...b1) || Math.max(...b1) < Math.min(...a1)) return false;
  }
  return true;
}
/** A talp négy sarka (világ x, z). */
export function talpSarkok(id, x, z, ry) {
  const m = ESZKOZOK[id].meret, c = Math.cos(ry), s = Math.sin(ry), w = m.w / 2, d = m.d / 2;
  return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]);
}

export const eszkozok = {
  /** A feloldás mércéi. */
  _eszMerce() {
    const T = this.s.tortenet;
    return { fejezet: T?.f1?.allapot === 'kesz' ? 1 : 0, bevetel: this.s.stat?.bevetel || 0, rang: this.rankIdx() };
  },
  eszkozNyitva(id) { return this.s.eszkozok?.nyitva[id] != null; },
  /** Minden szeletben (olcsó): ami most nyílt meg, arról üzenet és esemény. */
  _eszkozTick() {
    const E = this.s.eszkozok; if (!E) return;
    const m = this._eszMerce();
    for (const id of ESZKOZ_SOR) {
      if (E.nyitva[id] != null) continue;
      const D = ESZKOZOK[id];
      if (!D.nyit.some(c => feltetelTeljesul(c, m))) continue;
      E.nyitva[id] = this.now();
      if (!D.ar) E.raktar[id] = (E.raktar[id] || 0) + 1;   // ajándék: rögtön raktáron
      this.msg(`Új eszköz: ${D.nev}. ${D.ajandek || D.hatas} (L: építés)`);
      this.s.uzenetek?.push({ id: 'esz_' + id, kitol: 'nagyapa', nev: 'Nagyapa füzete', szoveg: `Új eszköz: ${D.nev}. ${D.hatas}${D.ajandek ? ' ' + D.ajandek : ''} Az L gombbal rakod le, ahová akarod.`, ido: this.now(), olvasva: false });
      this.emit({ type: 'unlock', mit: 'eszkoz', id, nev: D.nev, ar: D.ar });
    }
  },
  /** A G-panel listája: feloldás, ár, készlet, lerakott darabok. */
  eszkozok() {
    const E = this.s.eszkozok; if (!E) return [];
    const m = this._eszMerce(), rn = i => this.rangNev(i);
    return ESZKOZ_SOR.map(id => {
      const D = ESZKOZOK[id], nyitva = E.nyitva[id] != null;
      const lerakva = E.lerakva.filter(x => x.id === id).length, raktar = E.raktar[id] || 0;
      const fo = D.nyit[0];
      const best = D.nyit.reduce((b, c) => (feltetelHaladas(c, m) > feltetelHaladas(b, m) ? c : b), fo);
      return { id, nev: D.nev, ar: D.ar, max: D.max, hatas: D.hatas, nyitva, raktar, lerakva, ossz: raktar + lerakva,
        megveheto: nyitva && raktar + lerakva < this._eszMax(id), feltetel: feltetelSzoveg(fo, rn), haladas: feltetelHaladas(best, m),
        tartalek: D.nyit.length > 1 ? feltetelSzoveg(D.nyit[1], rn) : null };
    });
  },
  _eszMax(id) { return ESZKOZOK[id].max * Math.max(1, Object.values(this.s.props).filter(p => p.owned).length); },
  /** Lerakott darabok (a világ ebből épít). */
  lerakott() { return (this.s.eszkozok?.lerakva || []).map(x => ({ ...x })); },
  eszkozVan(propId, id) { return !!this.s.eszkozok?.lerakva.some(x => x.prop === propId && x.id === id); },

  eszkozVesz(id) {
    const D = ESZKOZOK[id], E = this.s.eszkozok;
    if (!D || !E) return this.err('Ismeretlen eszköz.');
    if (E.nyitva[id] == null) return this.err(`${D.nev}: még nem nyílt meg (${feltetelSzoveg(D.nyit[0], i => this.rangNev(i))}).`);
    const ossz = (E.raktar[id] || 0) + E.lerakva.filter(x => x.id === id).length;
    if (ossz >= this._eszMax(id)) return this.err(`${D.nev}: ennyi elég (legfeljebb ${this._eszMax(id)}).`);
    if (D.ar && !this._fizet(D.ar, 'barmely')) return this.err(`Nincs ${this.ft(D.ar)} (készpénz vagy számla).`);
    E.raktar[id] = (E.raktar[id] || 0) + 1;
    this.msg(`Megvetted: ${D.nev}${D.ar ? ` (${this.ft(D.ar)})` : ''}. Most rakd le.`);
    this.emit({ type: 'sfx', id: 'vasarlas' });
    return this.ok({ id });
  },

  /** A hely jó-e (a sim része: telek, tiltott zóna, más eszköz). {ok, hiba, prop}. A világ ütközőit a js/lerakas.js nézi. */
  eszkozEllenoriz(id, x, z, ry, uid = null) {
    const D = ESZKOZOK[id]; if (!D) return { ok: false, hiba: 'Ismeretlen eszköz.' };
    const sarkok = talpSarkok(id, x, z, ry);
    let prop = null;
    const T = LERAK.tanya;
    if (this.s.props.tanya?.owned && sarkok.every(([a, b]) => a > T.x0 && a < T.x1 && b > T.z0 && b < T.z1)) prop = 'tanya';
    else for (const p of PROPERTIES) {
      if (p.id === 'tanya' || !this.s.props[p.id]?.owned) continue;
      if (sarkok.every(([a, b]) => Math.hypot(a - p.pos[0], b - p.pos[1]) < LERAK.korSugar)) { prop = p.id; break; }
    }
    if (!prop) return { ok: false, hiba: 'Csak a saját telkedre.' };
    for (const [x0, x1, z0, z1, ok] of TILTOTT[prop] || []) {
      if (teglaFed({ x, z, ry, w: D.meret.w, d: D.meret.d }, { x: (x0 + x1) / 2, z: (z0 + z1) / 2, ry: 0, w: x1 - x0, d: z1 - z0 })) return { ok: false, hiba: ok, prop };
    }
    for (const o of this.s.eszkozok.lerakva) {
      if (o.uid === uid) continue;
      const M = ESZKOZOK[o.id].meret;
      if (teglaFed({ x, z, ry, w: D.meret.w, d: D.meret.d }, { x: o.x, z: o.z, ry: o.ry, w: M.w, d: M.d }, LERAK.hezag)) return { ok: false, hiba: `Útban van: ${ESZKOZOK[o.id].nev}.`, prop };
    }
    return { ok: true, prop };
  },

  /** Lerakás a raktárból (uid nélkül) vagy áthelyezés (uid). y: a talp magassága (a világ számolja a terepből). */
  eszkozLerak(id, x, z, ry = 0, y = 0, uid = null) {
    const E = this.s.eszkozok, D = ESZKOZOK[id];
    if (!D || !E) return this.err('Ismeretlen eszköz.');
    const regi = uid ? E.lerakva.find(o => o.uid === uid) : null;
    if (uid && !regi) return this.err('Ez az eszköz már nincs meg.');
    if (!uid && !(E.raktar[id] > 0)) return this.err(`${D.nev}: nincs raktáron. Előbb vedd meg (L).`);
    const v = this.eszkozEllenoriz(id, x, z, ry, uid);
    if (!v.ok) return this.err(v.hiba);
    if (regi && regi.prop !== v.prop) {   // más ingatlanra csak üresen
      const baj = this._eszFoglalt(regi); if (baj) return this.err(baj);
      this._eszLeszed(regi); regi.prop = v.prop; this._eszFelallit(regi);
    }
    const r6 = a => Math.round(a * 1000) / 1000;
    if (regi) { Object.assign(regi, { x: r6(x), z: r6(z), ry: r6(ry), y: r6(y) }); delete regi.regi; }
    else {
      E.raktar[id]--;
      const o = { uid: 'e' + (++E.uid), id, prop: v.prop, x: r6(x), z: r6(z), ry: r6(ry), y: r6(y) };
      E.lerakva.push(o); this._eszFelallit(o);
      uid = o.uid;
    }
    this.msg(regi ? `Áthelyezve: ${D.nev}.` : `Lerakva: ${D.nev}. ${D.hatas}`);
    this.emit({ type: 'eszkoz', mit: regi ? 'athelyez' : 'lerak', id, uid, prop: v.prop });
    this._questCheck?.();
    return this.ok({ uid, prop: v.prop });
  },
  /** Felvétel a raktárba (üres hordó, álló üst). */
  eszkozFelvesz(uid) {
    const E = this.s.eszkozok, o = E?.lerakva.find(x => x.uid === uid);
    if (!o) return this.err('Ez az eszköz már nincs meg.');
    const baj = this._eszFoglalt(o); if (baj) return this.err(baj);
    this._eszLeszed(o);
    E.lerakva = E.lerakva.filter(x => x !== o);
    E.raktar[o.id] = (E.raktar[o.id] || 0) + 1;
    this.msg(`Felvetted: ${ESZKOZOK[o.id].nev} (raktáron, L: újra lerakod).`);
    this.emit({ type: 'eszkoz', mit: 'felvesz', id: o.id, uid });
    return this.ok({ id: o.id });
  },
  /** Miért nem mozdítható (null: mozdítható). */
  _eszFoglalt(o) {
    const p = this.s.props[o.prop];
    if (o.id === 'hordo' || o.id === 'kad') { const h = p.hordok.find(x => x.eszkoz === o.uid); if (h && h.allapot !== 'ures') return 'Tele van: előbb főzd le a cefrét.'; }
    if (o.id === 'ust2') { const u = p.ustok.find(x => x.eszkoz === o.uid); if (u && (u.allapot !== 'all' || u.pecset > this.now())) return 'Az üst dolgozik (vagy pecsét van rajta).'; }
    return null;
  },
  _eszFelallit(o) {
    const p = this.s.props[o.prop], D = ESZKOZOK[o.id];
    if (o.id === 'hordo' || o.id === 'kad') { const h = ujHordo(D.cap); h.eszkoz = o.uid; p.hordok.push(h); }
    if (o.id === 'ust2') { const u = ujUst(); u.eszkoz = o.uid; p.ustok.push(u); }
  },
  _eszLeszed(o) {
    const p = this.s.props[o.prop];
    if (o.id === 'hordo' || o.id === 'kad') p.hordok = p.hordok.filter(x => x.eszkoz !== o.uid);
    if (o.id === 'ust2') p.ustok = p.ustok.filter(x => x.eszkoz !== o.uid);
  },
  /** A hordó töltésekor: a prés szorzója az ingatlanon (1, ha nincs). */
  _presSzorzo(propId) { return this.eszkozVan(propId, 'pres') ? ESZKOZOK.pres.kihozatal : 1; },
};
