// Kisüsti UI v5 — leltár: írótáblára csíptetett leltárív (táska) és mellette, ha nyitva, a rejtekláda íve; alatta a gyorssáv.
// Egér: húzd vagy kattints-és-tedd; jobb klikk = fél halom / egy darab le; Shift+klikk = át a másik ívre; dupla klikk = kézbe.
// Billentyű: nyilak/WASD · Enter/Space fog-tesz · F fél · 1–6 gyorssávra · E kézbe · Shift+Enter át · Tab ív · Esc/I bezár.
// Kontroller: kar/d-pad · A fog-tesz · X fél · Y át · LB/RB ív · B vissza.
import { padMod } from './bemenet.js';
import { targyIkon } from './targyikonok.js';
import { kg } from './leltar.js';
import { esc } from '../kozos.js';

export class LeltarNezet {
  constructor(v5, root) {
    this.v5 = v5;
    this.el = document.createElement('div');
    this.el.className = 'k5-leltar';
    this.el.hidden = true;
    this.el.innerHTML = `<div class="k5-fatyol"></div>
      <div class="k5-lelt-test"><div class="k5-tablak"></div>
        <div class="k5-gyors-blokk"><div class="k5-ragaszto kis"><span>GYORSSÁV · 1–6</span></div><div class="k5-gyors-sor"></div></div></div>
      <aside class="k5-cetli" hidden></aside>
      <div class="k5-hibasor" hidden></div>
      <div class="k5-sugo k5-lelt-sugo"></div>
      <div class="k5-szellem" hidden></div>`;
    root.appendChild(this.el);
    const q = s => this.el.querySelector(s);
    this.$ = { tablak: q('.k5-tablak'), gyors: q('.k5-gyors-sor'), cetli: q('.k5-cetli'), hiba: q('.k5-hibasor'), sugo: q('.k5-lelt-sugo'), szellem: q('.k5-szellem') };
    this.nyitva = false; this.f = { t: 0, i: 0 }; this.fog = null; this.lada = null;
    this._pd = e => this._pointerDown(e);
    this.el.addEventListener('pointerdown', this._pd);
    this.el.addEventListener('contextmenu', e => e.preventDefault());
    this.el.addEventListener('dblclick', e => { const c = e.target.closest('.k5-rek'); if (c) { this.f = this._cimbol(c); this.kezbeF(); } });
    this.el.addEventListener('pointerover', e => { const c = e.target.closest('.k5-rek, .k5-gy'); if (c && !this._huz) { this.f = this._cimbol(c); this._jelol(); } });
    this._mozog = e => this._pointerMove(e); this._fel = e => this._pointerUp(e);
  }
  get tarolok() { return this.lada ? [this.v5.taska, this.lada] : [this.v5.taska]; }

  nyit(lada = null) {
    this.lada = lada; this.fog = null; this.nyitva = true; this.el.hidden = false;
    this.f = { t: 0, i: 0 };
    this.el.classList.toggle('ketto', !!lada);
    this.el.classList.remove('ki'); void this.el.offsetWidth; this.el.classList.add('be');
    this.v5.hangot(lada ? 'lada_nyit' : 'taska_nyit');
    this.rajzol();
  }
  zar() {
    if (!this.nyitva) return;
    if (this.fog) { this.fog = null; }
    this.nyitva = false;
    this.el.classList.remove('be'); this.el.classList.add('ki');
    setTimeout(() => { if (!this.nyitva) this.el.hidden = true; }, 180);
    this.v5.hangot('taska_zar');
    this.v5._bezarult?.('leltar');
  }

  // ------------------------------------------------------------ rajz
  rajzol() {
    const T = this.v5.T;
    const ivek = this.tarolok.map((t, ti) => {
      const s = t.suly(), tele = t.maxSuly < Infinity ? s / t.maxSuly : t.rekeszek.filter(Boolean).length / t.rekeszek.length;
      const cellak = t.rekeszek.map((r, i) => {
        const tg = r && T[r.id];
        const gy = r ? this.v5.gyorssav.indexOf(r.id) : -1;
        return `<button class="k5-rek${r ? ' van' : ''}${this.fog && this.fog.t === ti && this.fog.i === i ? ' fogva' : ''}" data-t="${ti}" data-i="${i}">
          ${r ? targyIkon(tg.ikon) : ''}${r && r.db > 1 ? `<b class="k5-db">${r.db}</b>` : ''}${gy >= 0 && ti === 0 ? `<i class="k5-gyjel">${gy + 1}</i>` : ''}${r && r.id === this.v5.kezben && ti === 0 ? '<s class="k5-kezjel"></s>' : ''}</button>`;
      }).join('');
      const merleg = t.maxSuly < Infinity
        ? `<div class="k5-lcd k5-merleg${tele > 0.9 ? ' tele' : ''}"><span class="k5-lcd-c">SÚLY</span><b data-szellem="88,8 / 88,8">${kg(s).replace(' kg', '')} / ${kg(t.maxSuly).replace(' kg', '')}</b><span class="k5-lcd-c">KG</span></div>`
        : `<div class="k5-lcd k5-merleg"><span class="k5-lcd-c">HELY</span><b data-szellem="88 / 88">${t.rekeszek.filter(Boolean).length} / ${t.rekeszek.length}</b><span class="k5-lcd-c">REK.</span></div>`;
      return `<section class="k5-tabla${this.f.t === ti ? ' aktiv' : ''}" data-tabla="${ti}"><div class="k5-csipesz"></div>
        <div class="k5-iv"><header><span class="k5-iv-szam">${ti ? 'R-02' : 'L-01'}</span><h3>${esc(t.nev)}</h3><span class="k5-kez">${esc(t.alcim)}</span></header>
        <div class="k5-racs" style="--osz:${t.oszlop}">${cellak}</div>
        <footer>${merleg}<span class="k5-tele"><i style="width:${Math.min(100, tele * 100).toFixed(1)}%"></i></span></footer></div></section>`;
    }).join('');
    this.$.tablak.innerHTML = ivek;
    this.$.gyors.innerHTML = this.v5.gyorssav.map((id, i) => {
      const t = T[id], db = id ? this.v5.taska.hany(id) : 0;
      return `<button class="k5-gy${id ? ' van' : ''}${db === 0 && id ? ' nincs' : ''}${id && id === this.v5.kezben ? ' kezben' : ''}" data-t="gy" data-i="${i}"><i>${i + 1}</i>${t ? targyIkon(t.ikon) : ''}${db > 1 ? `<b class="k5-db">${db}</b>` : ''}</button>`;
    }).join('');
    const gp = padMod();
    this.$.sugo.innerHTML = gp
      ? '<span><kbd>A</kbd> fog / tesz</span><span><kbd>X</kbd> fél</span><span><kbd>Y</kbd> át</span><span><kbd>LB</kbd><kbd>RB</kbd> ív</span><span><kbd>B</kbd> vissza</span>'
      : `<span><kbd>húzd</kbd> vagy <kbd>klikk</kbd> fog / tesz</span><span><kbd>jobb klikk</kbd> fél</span>${this.lada ? '<span><kbd>Shift</kbd>+<kbd>klikk</kbd> át</span>' : ''}<span><kbd>1</kbd>–<kbd>6</kbd> gyorssávra</span><span><kbd>E</kbd> kézbe</span><span><kbd>Esc</kbd> bezár</span>`;
    this._jelol();
  }
  _cella(f) { return f.t === 'gy' ? this.$.gyors.children[f.i] : this.$.tablak.querySelector(`.k5-rek[data-t="${f.t}"][data-i="${f.i}"]`); }
  _cimbol(c) { return { t: c.dataset.t === 'gy' ? 'gy' : +c.dataset.t, i: +c.dataset.i }; }
  _jelol() {
    this.el.querySelectorAll('.fokusz').forEach(x => x.classList.remove('fokusz'));
    const c = this._cella(this.f); c?.classList.add('fokusz');
    this.el.querySelectorAll('.k5-tabla').forEach(s => s.classList.toggle('aktiv', +s.dataset.tabla === this.f.t));
    // fogott tárgy: billentyűs módban a fókusz fölött lebeg
    if (!this.fog) this.$.szellem.hidden = true;
    else if (!this._huz && c) { const b = c.getBoundingClientRect(); this._szellem(b.left + b.width * 0.62, b.top + b.height * 0.1); }
    this._cetli();
  }
  _cetli() {
    const T = this.v5.T, f = this.f;
    let id = null, db = 0;
    if (f.t === 'gy') { id = this.v5.gyorssav[f.i]; db = id ? this.v5.taska.hany(id) : 0; }
    else { const r = this.tarolok[f.t]?.rekeszek[f.i]; if (r) { id = r.id; db = r.db; } }
    const c = this.$.cetli;
    if (!id || this.fog) { c.hidden = true; return; }
    const t = T[id];
    const uz = { palinka: 'pálinka', lekvar: '„bio” lekvár', tuzifa: 'fusi tűzifa', cigi: 'határon túli cigi' }[t.uzlet];
    c.innerHTML = `<div class="k5-cetli-lyuk"></div><div class="k5-cetli-fej">${targyIkon(t.ikon)}<div><b>${esc(t.nev)}</b><span>${esc(this.v5.KAT[t.kat]?.nev || '')}${uz ? ' · ' + uz : ''}</span></div></div>
      <p>${esc(t.leiras || '')}</p>
      <dl><dt>darab</dt><dd>${db}</dd><dt>súly</dt><dd>${kg(t.suly * db)}</dd><dt>halom</dt><dd>${t.halom} db</dd></dl>
      ${f.t === 'gy' ? '<small>jobb klikk: levesz a gyorssávról</small>' : t.kezbe ? '<small><kbd>E</kbd> vagy dupla klikk: kézbe</small>' : ''}`;
    c.hidden = false;
    const b = this._cella(f)?.getBoundingClientRect(); if (!b) return;
    const W = innerWidth, cw = c.offsetWidth, ch = c.offsetHeight;
    let x = b.right + 12; if (x + cw > W - 10) x = b.left - cw - 12;
    let y = Math.min(innerHeight - ch - 10, Math.max(10, b.top - 6));
    c.style.left = x + 'px'; c.style.top = y + 'px';
  }
  _szellem(x, y) {
    const s = this.$.szellem;
    if (!this.fog) { s.hidden = true; return; }
    const r = this.tarolok[this.fog.t].rekeszek[this.fog.i]; if (!r) { this.fog = null; s.hidden = true; return; }
    const db = this.fog.db ?? r.db;
    s.innerHTML = targyIkon(this.v5.T[r.id].ikon) + (db > 1 ? `<b class="k5-db">${db}</b>` : '');
    s.hidden = false; s.style.left = x + 'px'; s.style.top = y + 'px';
  }
  hiba(szoveg, cella) {
    const h = this.$.hiba; h.textContent = szoveg; h.hidden = false;
    h.classList.remove('jon'); void h.offsetWidth; h.classList.add('jon');
    clearTimeout(this._ht); this._ht = setTimeout(() => { h.hidden = true; }, 2600);
    const c = cella || this._cella(this.f); if (c) { c.classList.remove('rez'); void c.offsetWidth; c.classList.add('rez'); }
    this.v5.hangot('hiba');
  }

  // ------------------------------------------------------------ műveletek
  /** Fog-tesz a fókuszon (klikk, Enter, A). */
  fogTesz(f = this.f, egyet = false) {
    if (f.t === 'gy') {
      if (this.fog) { const r = this.tarolok[this.fog.t].rekeszek[this.fog.i]; this.v5.gyorsra(f.i, r.id); this.fog = null; this.v5.hangot('rak'); this.rajzol(); }
      else { const id = this.v5.gyorssav[f.i]; if (id) this.v5.kezbe(id); }
      return;
    }
    const T = this.tarolok[f.t];
    if (!this.fog) {
      const r = T.rekeszek[f.i]; if (!r) return;
      this.fog = { t: f.t, i: f.i, db: egyet ? Math.ceil(r.db / 2) : null };
      this.v5.hangot('fog'); this.rajzol(); return;
    }
    const F = this.tarolok[this.fog.t];
    if (this.fog.t === f.t && this.fog.i === f.i) { if (!egyet) { this.fog = null; this.rajzol(); } return; }
    const res = this.v5.M.mozgat(F, this.fog.i, T, f.i, egyet ? 1 : this.fog.db ?? undefined);
    if (!res.ok) { this.hiba(res.hiba, this._cella(f)); return; }
    this.v5.hangot(res.csere ? 'csere' : 'rak');
    const marad = F.rekeszek[this.fog.i];
    if (egyet && marad && (this.fog.db ?? 2) > 1) this.fog.db = this.fog.db ? this.fog.db - 1 : null;
    else if (res.reszben && marad) this.fog.db = null;
    else this.fog = null;
    if (res.reszben) this.hiba(this.fog ? 'Nem fért el mind — a maradék a kezedben' : 'Nem fért el mind');
    this.v5.valtozott();
  }
  felez() { this.fogTesz(this.f, true); }
  at(f = this.f) {
    if (!this.lada || f.t === 'gy') return;
    const A = this.tarolok[f.t], B = this.tarolok[1 - f.t];
    const res = this.v5.M.atrak(A, f.i, B);
    if (!res.ok) { this.hiba(res.hiba); return; }
    if (res.reszben) this.hiba('Nem fért át mind');
    this.v5.hangot('rak'); this.v5.valtozott();
  }
  gyorsra(n) {
    if (this.f.t === 'gy') return;
    const r = this.tarolok[this.f.t].rekeszek[this.f.i]; if (!r) return;
    if (this.f.t !== 0) { this.hiba('Gyorssávra csak a táskából'); return; }
    this.v5.gyorsra(n, r.id); this.v5.hangot('rak'); this.rajzol();
  }
  kezbeF() {
    const id = this.f.t === 'gy' ? this.v5.gyorssav[this.f.i] : this.f.t === 0 ? this.v5.taska.rekeszek[this.f.i]?.id : null;
    if (this.f.t === 1) { this.hiba('Előbb tedd a táskába'); return; }
    // a már kézben lévőre újra: elrakja (üres kéz), mint a gyorssáv-szám újranyomása
    if (id && this.v5.T[id].kezbe) { this.v5.kezbe(id === this.v5.kezben ? null : id); this.rajzol(); } else if (id) this.hiba('Ezt nem lehet kézbe venni');
  }

  // ------------------------------------------------------------ navigáció
  lep(irany) {
    const f = this.f;
    if (f.t === 'gy') {
      if (irany === 'fel') { const T = this.tarolok[0]; const o = T.oszlop; this.f = { t: 0, i: Math.min(T.rekeszek.length - 1, (Math.ceil(T.rekeszek.length / o) - 1) * o + Math.min(f.i, o - 1)) }; }
      else if (irany === 'bal') this.f = { t: 'gy', i: Math.max(0, f.i - 1) };
      else if (irany === 'jobb') this.f = { t: 'gy', i: Math.min(5, f.i + 1) };
    } else {
      const T = this.tarolok[f.t], o = T.oszlop, n = T.rekeszek.length, x = f.i % o, y = Math.floor(f.i / o);
      if (irany === 'bal') { if (x > 0) f.i--; else if (f.t === 1) this.f = { t: 0, i: Math.min(this.tarolok[0].rekeszek.length - 1, y * this.tarolok[0].oszlop + this.tarolok[0].oszlop - 1) }; }
      else if (irany === 'jobb') { if (x < o - 1 && f.i + 1 < n) f.i++; else if (f.t === 0 && this.lada) this.f = { t: 1, i: Math.min(this.lada.rekeszek.length - 1, y * this.lada.oszlop) }; }
      else if (irany === 'fel') { if (y > 0) f.i -= o; }
      else if (irany === 'le') { if (f.i + o < n) f.i += o; else if (f.t === 0) this.f = { t: 'gy', i: Math.min(5, x) }; }
    }
    this.v5.hangot('lep');
    this._jelol();
  }
  ivValt(d = 1) {
    if (!this.lada) { this.f = this.f.t === 'gy' ? { t: 0, i: 0 } : { t: 'gy', i: 0 }; this._jelol(); return; }
    const sor = [0, 1, 'gy'], k = (sor.indexOf(this.f.t) + d + 3) % 3;
    this.f = { t: sor[k], i: 0 }; this._jelol();
  }
  billentyu(e) {
    const k = e.key, kk = k.length === 1 ? k.toLowerCase() : k;
    const irany = { ArrowUp: 'fel', ArrowDown: 'le', ArrowLeft: 'bal', ArrowRight: 'jobb', w: 'fel', s: 'le', a: 'bal', d: 'jobb' }[kk];
    if (irany) { this.lep(irany); return true; }
    if (k === 'Enter' || k === ' ') { if (e.shiftKey) this.at(); else this.fogTesz(); return true; }
    if (kk === 'f') { this.felez(); return true; }
    if (kk === 'e') { this.kezbeF(); return true; }
    if (/^[1-6]$/.test(k)) { this.gyorsra(+k - 1); return true; }
    if (k === 'Tab') { this.ivValt(e.shiftKey ? -1 : 1); return true; }
    if (k === 'Escape' || k === 'Backspace') { if (this.fog) { this.fog = null; this.rajzol(); } else this.zar(); return true; }
    if (kk === 'i') { this.zar(); return true; }
    return true;   // nyitva minden billentyű a leltáré
  }
  kontroller(le) {
    for (const g of le) {
      if (g.startsWith('N_')) this.lep({ N_FEL: 'fel', N_LE: 'le', N_BAL: 'bal', N_JOBB: 'jobb' }[g]);
      else if (g === 'A') this.fogTesz();
      else if (g === 'X') this.felez();
      else if (g === 'Y') this.at();
      else if (g === 'RB') this.ivValt(1);
      else if (g === 'LB') this.ivValt(-1);
      else if (g === 'B') { if (this.fog) { this.fog = null; this.rajzol(); } else this.zar(); }
      else if (g === 'VIEW') this.zar();
    }
  }

  // ------------------------------------------------------------ egér
  _pointerDown(e) {
    const c = e.target.closest('.k5-rek, .k5-gy');
    if (!c) { if (e.target.classList.contains('k5-fatyol')) { if (this.fog) { this.fog = null; this.rajzol(); } else this.zar(); } return; }
    e.preventDefault();
    const f = this._cimbol(c); this.f = f;
    if (e.button === 2) {
      if (f.t === 'gy') { this.v5.gyorsra(f.i, null); this.rajzol(); return; }
      this.fogTesz(f, true); return;
    }
    if (e.shiftKey && f.t !== 'gy') { this.at(f); return; }
    if (this.fog) { this.fogTesz(f); return; }
    if (f.t === 'gy') { this.fogTesz(f); return; }
    if (!this.tarolok[f.t].rekeszek[f.i]) return;
    this._le = { x: e.clientX, y: e.clientY, f };
    addEventListener('pointermove', this._mozog); addEventListener('pointerup', this._fel, { once: true });
  }
  _pointerMove(e) {
    if (!this._le) return;
    if (!this._huz && Math.hypot(e.clientX - this._le.x, e.clientY - this._le.y) > 6) {
      this._huz = true; this.fog = { t: this._le.f.t, i: this._le.f.i, db: null }; this.el.classList.add('huz'); this.v5.hangot('fog');
      this._cella(this._le.f)?.classList.add('fogva'); this.$.cetli.hidden = true;
    }
    if (this._huz) {
      this._szellem(e.clientX, e.clientY);
      const c = document.elementFromPoint(e.clientX, e.clientY)?.closest('.k5-rek, .k5-gy');
      this.el.querySelectorAll('.cel').forEach(x => x.classList.remove('cel')); c?.classList.add('cel');
    }
  }
  _pointerUp(e) {
    removeEventListener('pointermove', this._mozog);
    const le = this._le; this._le = null;
    if (!this._huz) { this.fogTesz(le.f); return; }
    this._huz = false; this.el.classList.remove('huz');
    const c = document.elementFromPoint(e.clientX, e.clientY)?.closest('.k5-rek, .k5-gy');
    if (c) { this.f = this._cimbol(c); this.fogTesz(this.f); if (this.fog) { this.fog = null; this.rajzol(); } }
    else { this.fog = null; this.rajzol(); }
    this.$.szellem.hidden = true;
  }
}
