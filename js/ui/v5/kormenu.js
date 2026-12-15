// Kisüsti UI v5 — körmenü: nyolc rekesz egy zománctál körül. Tab (nyomva tartva) / kontroller LB nyitja; egérirány,
// kar vagy nyilak választanak; görgő, Q/E, RB/LT-RT lapoz kategóriát; felengedésre kézbe veszi. Nyitva az idő lassul.
// A tál (közép) = üres kéz: egérrel visszahúzva, nyilakkal a kör egy állomásaként, 0-val / kontrolleren X-szel azonnal.
import { padMod } from './bemenet.js';
import { targyIkon } from './targyikonok.js';
import { esc } from '../kozos.js';

const N = 8, R1 = 94, R0 = 47, RI = 70, RES = 1.6;   // szeletszám, külső/belső sugár, ikonsugár, rés (fok)
const KOZEP = 0.22;   // egérirány-hossz (a kerék sugarához mérve), ami alatt a tál = üres kéz; ~ a tál pereme (R0 / R1 ≈ 0.5) fele
const rad = f => (f - 90) * Math.PI / 180;
const pont = (r, f) => [r * Math.cos(rad(f)), r * Math.sin(rad(f))];
function szelet(i) {
  const a = i * 360 / N - 180 / N + RES / 2, b = (i + 1) * 360 / N - 180 / N - RES / 2;
  const [x1, y1] = pont(R1, a), [x2, y2] = pont(R1, b), [x3, y3] = pont(R0, b), [x4, y4] = pont(R0, a);
  return `M${x1.toFixed(2)} ${y1.toFixed(2)}A${R1} ${R1} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}L${x3.toFixed(2)} ${y3.toFixed(2)}A${R0} ${R0} 0 0 0 ${x4.toFixed(2)} ${y4.toFixed(2)}Z`;
}

export class KorMenu {
  constructor(v5, root) {
    this.v5 = v5;
    this.el = document.createElement('div');
    this.el.className = 'k5-kor';
    this.el.hidden = true;
    const szeletek = Array.from({ length: N }, (_, i) => {
      const [x, y] = pont(RI, i * 360 / N);
      return `<g class="k5-sz" data-i="${i}"><path class="k5-sz-alap" d="${szelet(i)}"/><path class="k5-sz-perem" d="${szelet(i)}"/>
        <g class="k5-sz-ik" transform="translate(${(x - 15).toFixed(2)} ${(y - 15).toFixed(2)})"></g>
        <text class="k5-sz-db" x="${(x + 14).toFixed(1)}" y="${(y + 17).toFixed(1)}"></text></g>`;
    }).join('');
    this.el.innerHTML = `
      <div class="k5-kor-fatyol"></div>
      <div class="k5-kor-test">
        <div class="k5-ragaszto k5-kor-kat"><span></span></div>
        <div class="k5-kor-kerek">
          <svg class="k5-kor-svg" viewBox="-104 -104 208 208">
            <defs><radialGradient id="k5-zom" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#fbf8ef"/><stop offset=".75" stop-color="#ece5d2"/><stop offset="1" stop-color="#d6ccb2"/></radialGradient></defs>
            ${szeletek}
            <g class="k5-tal"><circle r="${R0 - 4}" fill="url(#k5-zom)"/><circle class="k5-tal-perem" r="${R0 - 5.2}"/>
              <path class="k5-csorba" d="M-30 -27.5a2.2 1.6 20 1 0 3 1.2zM34.2 18.6a1.5 1.1 0 1 0 1.6 1z"/></g>
            <path class="k5-kor-mutato" d="M0 ${-R0 + 1}l-5 7h10z"/>
          </svg>
          <div class="k5-tal-tart"><div class="k5-tal-ik"></div><div class="k5-tal-nev"></div><div class="k5-tal-al"></div></div>
        </div>
        <div class="k5-kor-lapok"></div>
        <div class="k5-sugo"></div>
      </div>`;
    root.appendChild(this.el);
    const q = s => this.el.querySelector(s);
    this.$ = { kat: q('.k5-kor-kat span'), svg: q('.k5-kor-svg'), mut: q('.k5-kor-mutato'), lapok: q('.k5-kor-lapok'), sugo: q('.k5-sugo'),
      talIk: q('.k5-tal-ik'), talNev: q('.k5-tal-nev'), talAl: q('.k5-tal-al'), kerek: q('.k5-kor-kerek'), sz: [...this.el.querySelectorAll('.k5-sz')] };
    this.nyitva = false; this.lap = 0; this.sel = -1; this.vek = [0, 0];
    // egér: nyitva a kerék közepétől mért irány (szabad egérnél), zárolt egérnél a mozgás összegzése
    this._mm = e => {
      if (!this.nyitva) return;
      if (document.pointerLockElement) { this.vek[0] += e.movementX / 90; this.vek[1] += e.movementY / 90; }
      else { const b = this.$.kerek.getBoundingClientRect(); this.vek = [(e.clientX - b.left - b.width / 2) / (b.width / 2), (e.clientY - b.top - b.height / 2) / (b.height / 2)]; }
      const h = Math.hypot(...this.vek); if (h > 1) this.vek = this.vek.map(v => v / h);
      // az egér nem rugózik vissza: ha kifelé járt és visszahúzod a tál fölé, a közép = üres kéz (a kar nem így működik, ott X)
      if (h > 0.45) this._kint = true;
      else if (h < KOZEP && this._kint && this.sel !== -1) { this.sel = -1; this.v5.hangot('kor_kattan'); this._jelol(); }
      this._iranybol(this.vek, 0.32);
    };
    addEventListener('mousemove', this._mm);
    this._wh = e => { if (!this.nyitva) return; e.preventDefault(); this._gorgoT = (this._gorgoT || 0) + e.deltaY; if (Math.abs(this._gorgoT) > 40) { this.lapoz(Math.sign(this._gorgoT)); this._gorgoT = 0; } };
    addEventListener('wheel', this._wh, { passive: false });
    this.el.addEventListener('pointerdown', e => {
      if (!this.nyitva) return;
      if (e.button === 2) { this.zar(false); return; }
      const g = e.target.closest('.k5-sz'); if (g) { this.sel = +g.dataset.i; this.zar(true); return; }
      if (e.target.closest('.k5-tal-tart, .k5-tal')) { this.sel = -1; this.zar(true); return; }
      const l = e.target.closest('[data-lap]'); if (l) this.ugrik(+l.dataset.lap);
    });
    this.el.addEventListener('contextmenu', e => e.preventDefault());
  }

  /** Lapok: kategóriánként a nálad lévő, kézbe vehető tárgyak, nyolcasával. */
  _lapok() {
    const T = this.v5.T, kat = this.v5.KAT, lapok = [];
    const nalad = {};
    for (const r of this.v5.taska.rekeszek) if (r && T[r.id]?.kezbe) nalad[r.id] = (nalad[r.id] || 0) + r.db;
    for (const [id, t] of Object.entries(T)) if (t.mindig && t.kezbe) nalad[id] ||= 1;   // mindig nálad (csíny-eszközök, js/csiny/)
    for (const [k, K] of Object.entries(kat)) {
      const ids = Object.keys(nalad).filter(id => T[id].kat === k);
      const n = Math.max(1, Math.ceil(ids.length / N));
      for (let p = 0; p < n; p++) lapok.push({ kat: k, nev: K.nev + (n > 1 ? ` ${p + 1}/${n}` : ''), ids: ids.slice(p * N, p * N + N) });
    }
    return lapok.map(l => ({ ...l, db: l.ids.map(id => nalad[id]) }));
  }
  nyit() {
    if (this.nyitva) return;
    this.lapokL = this._lapok();
    const kez = this.v5.kezben;
    const hol = this.lapokL.findIndex(l => l.ids.includes(kez));
    this.lap = hol >= 0 ? hol : Math.min(this.lap, this.lapokL.length - 1);
    this.sel = hol >= 0 ? this.lapokL[hol].ids.indexOf(kez) : -1;
    this.vek = [0, 0]; this._kint = false;
    this.nyitva = true; this.el.hidden = false;
    this.el.classList.remove('ki'); void this.el.offsetWidth; this.el.classList.add('be');
    this.v5.ido(0.25, 'kormenu');
    this.v5.hangot('kor_nyit');
    this.rajzol();
  }
  /** valaszt: true → a kijelölt kézbe kerül; false → elvetve (Esc, jobb klikk, B). */
  zar(valaszt = true) {
    if (!this.nyitva) return;
    this.nyitva = false;
    this.v5.tabLe = null;   // a még lenyomott Tab ne nyissa újra; a felengedése se váltson
    if (valaszt) {
      const id = this.sel >= 0 ? this.lapokL[this.lap].ids[this.sel] ?? null : null;
      if (this.sel < 0 || id) this.v5.kezbe(id);
    }
    this.v5.ido(1, 'kormenu');
    this.el.classList.remove('be'); this.el.classList.add('ki');
    clearTimeout(this._zt); this._zt = setTimeout(() => { if (!this.nyitva) this.el.hidden = true; }, 160);
  }
  lapoz(d) {
    if (!this.lapokL) return;
    this.ugrik((this.lap + d + this.lapokL.length) % this.lapokL.length);
  }
  ugrik(i) {
    if (i === this.lap) return;
    this.lap = i; this.sel = this.lapokL[i].ids.length ? Math.min(Math.max(this.sel, 0), this.lapokL[i].ids.length - 1) : -1;
    this.$.kerek.classList.remove('lapoz'); void this.$.kerek.offsetWidth; this.$.kerek.classList.add('lapoz');
    this.v5.hangot('kor_lapoz');
    this.rajzol();
  }
  /** Irány (kar, egér) → szelet. [x, y], y lefelé pozitív. */
  _iranybol([x, y], kuszob = 0.45) {
    if (Math.hypot(x, y) < kuszob) return;
    let f = Math.atan2(x, -y) * 180 / Math.PI; if (f < 0) f += 360;
    const i = Math.round(f / (360 / N)) % N;
    if (i !== this.sel && this.lapokL[this.lap].ids[i]) { this.sel = i; this.v5.hangot('kor_kattan'); this._jelol(); }
  }
  /** Billentyűs léptetés (nyilak / WASD): az óramutató szerint; a kör egyik állomása a tál közepe (üres kéz). */
  lep(d) {
    const ids = this.lapokL[this.lap].ids; if (!ids.length) return;
    const n = ids.length + 1, most = this.sel + 1;   // 0 = közép, 1..n-1 = szeletek
    this.sel = (most + d + n) % n - 1;
    this.v5.hangot('kor_kattan'); this._jelol();
  }
  /** Üres kéz: kijelöli a közepet, és bezár választással (0 / Backquote, kontrolleren X). */
  uresKez() { if (!this.nyitva) return; this.sel = -1; this._jelol(); this.zar(true); }
  kar(v) { if (this.nyitva) this._iranybol(v); }

  rajzol() {
    const L = this.lapokL[this.lap], T = this.v5.T;
    this.$.kat.textContent = L.nev;
    this.$.lapok.innerHTML = this.lapokL.map((l, i) => `<button data-lap="${i}" class="${i === this.lap ? 'ez' : ''}${l.ids.length ? '' : ' ures'}">${targyIkon(this.v5.KAT[l.kat].ikon)}</button>`).join('');
    this.$.sz.forEach((g, i) => {
      const id = L.ids[i], t = T[id];
      g.classList.toggle('van', !!id); g.classList.toggle('kezben', !!id && id === this.v5.kezben);
      g.querySelector('.k5-sz-ik').innerHTML = id ? targyIkon(t.ikon).replace('<svg', '<svg width="30" height="30"') : '<circle cx="15" cy="15" r="1.6" class="k5-pont"/>';
      g.querySelector('.k5-sz-db').textContent = id && L.db[i] > 1 ? '×' + L.db[i] : '';
    });
    const gp = padMod();
    this.$.sugo.innerHTML = gp
      ? '<span><kbd>LB</kbd> elenged: kézbe</span><span><kbd>X</kbd> üres kéz</span><span><kbd>RB</kbd> lapoz</span><span><kbd>B</kbd> mégse</span>'
      : '<span><kbd>Tab</kbd> elenged: kézbe</span><span><kbd>0</kbd> vagy a tál: üres kéz</span><span><kbd>görgő</kbd><kbd>Q</kbd><kbd>E</kbd> lapoz</span><span><kbd>jobb klikk</kbd> mégse</span>';
    this._jelol();
  }
  /** Csak a kijelölés: szelet-osztály, mutató, a tál tartalma (forgatás közben ez fut, nem a teljes rajz). */
  _jelol() {
    const L = this.lapokL[this.lap], T = this.v5.T;
    this.$.sz.forEach((g, i) => g.classList.toggle('ki', i === this.sel));
    const id = this.sel >= 0 ? L.ids[this.sel] : null, t = T[id];
    this.$.mut.style.display = this.sel >= 0 ? '' : 'none';
    if (this.sel >= 0) this.$.mut.setAttribute('transform', `rotate(${this.sel * 360 / N})`);
    const ik = t ? t.ikon : 'ures';
    if (this._talIk !== ik) { this._talIk = ik; this.$.talIk.innerHTML = targyIkon(ik); }
    this.$.talNev.textContent = t ? t.nev : 'Üres kéz';
    this.$.talAl.textContent = t ? (L.db[this.sel] > 1 ? `${L.db[this.sel]} db nálad` : (id === this.v5.kezben ? 'most is ez van kézben' : '')) : (L.ids.length ? 'mindent zsebre' : 'ebből nincs nálad semmi');
  }
  /** Tárgyak listája változott (felvett, eldobott): nyitva újraépít. */
  frissit() { if (this.nyitva) { const k = this.lapokL[this.lap]?.kat; this.lapokL = this._lapok(); this.lap = Math.max(0, this.lapokL.findIndex(l => l.kat === k)); this.rajzol(); } }
  html(s) { return esc(s); }
}
