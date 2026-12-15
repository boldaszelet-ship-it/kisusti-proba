// Kisüsti UI v5 — a hat üzletág felülete a sim valódi API-ján (SIM-API.md „v5”):
//   PiacNezet      — bolt és vevőkör ott, ahol a játékos áll (E): vétel E.vesz, eladás E.elad, a kocsma pincéje E.mozgat
//   BirodalomNezet — a birodalom-lap (B): üzletágak, szintek, forgalom a következő szintig, nyitás/fejlesztés/építés,
//                    vevőkörök, és az üzletág küldetésszála (E.szalak)
//   DontesLap      — a küldetésszál döntése (1/2/3), E.szalDontes
// Papír + LCD, a receptfüzet és a leltár stílusában (.k5- előtag, ui.css „v5 birodalom”).
import { targyIkon } from './targyikonok.js';
import { esc, ft } from '../kozos.js';
import { TARGYAK, BOLTOK, VEVOKOROK, UZLETAGAK, ALLOMASOK, HELYSZINEK, SZINT_TEMPO } from '../../../data/gazdasag.js';

const MAX = 3;
const romai = n => ['', 'I', 'II', 'III'][n] || '';
const szazalek = (a, b) => Math.max(0, Math.min(100, b > 0 ? a / b * 100 : 0));

/** Közös váz: fátyol + papírlap, nyit/zár animációval, Esc zár. */
class Lap {
  constructor(v5, root, cls) {
    this.v5 = v5; this.nyitva = false;
    this.el = document.createElement('div'); this.el.className = 'k5-lap ' + cls; this.el.hidden = true;
    this.el.innerHTML = `<div class="k5-fatyol"></div><div class="k5-papir"></div>`;
    root.appendChild(this.el);
    this.$p = this.el.querySelector('.k5-papir');
    this.el.addEventListener('pointerdown', e => {
      if (e.target.classList.contains('k5-fatyol')) { this.zar(); return; }
      const b = e.target.closest('button[data-m]'); if (b && !b.disabled) { e.preventDefault(); this.muvelet(b.dataset.m, b.dataset); }
    });
  }
  get E() { return this.v5.o.E?.(); }
  nyitAlap() {
    this.nyitva = true; this.el.hidden = false;
    this.el.classList.remove('ki'); void this.el.offsetWidth; this.el.classList.add('be');
    this.v5.hangot('fuzet_nyit');
  }
  zar() {
    if (!this.nyitva) return;
    this.nyitva = false; this.el.classList.remove('be'); this.el.classList.add('ki');
    setTimeout(() => { if (!this.nyitva) this.el.hidden = true; }, 180);
    this.v5.hangot('fuzet_zar'); this.v5._bezarult?.();
  }
  /** Rövid pecsét a lapon (eladva, megvéve, fejlesztve). */
  pecset(szoveg, piros = false) {
    const p = document.createElement('div'); p.className = 'k5-lap-pecset' + (piros ? ' piros' : ''); p.textContent = szoveg;
    this.$p.appendChild(p); setTimeout(() => p.remove(), 1600);
  }
  hiba(h) { this.v5.ui.hud.naplo(h, true); this.v5.hangot('hiba'); this.pecset(h.length > 34 ? 'NEM MEGY' : h.toUpperCase(), true); }
  billentyu(e) { if (e.key === 'Escape' || e.key === 'Backspace') { this.zar(); return true; } return true; }
}

/** Mennyi van nálad (táska + csomagtartó + rejtett rekesz) egy tárgyból. */
function nalad(E, t) {
  const L = E.state.leltar; let n = 0;
  for (const l of [L.nalad, L.jarmu, L.rekesz]) for (const r of l?.rekeszek || []) if (r.targy === t) n += r.db;
  return Math.round(n * 100) / 100;
}

// ======================================================================== bolt + vevőkör
export class PiacNezet extends Lap {
  constructor(v5, root) { super(v5, root, 'k5-piac'); this.db = {}; this.hely = null; }
  /** hely: {cim, boltok: [id], vevokorok: [id]} — a kötés adja a játékos helyéből. */
  nyit(hely) { this.hely = hely; this.nyitAlap(); this.rajzol(); }
  rajzol() {
    const E = this.E; if (!E || !this.hely) return;
    const S = E.state, ag = Object.fromEntries(S.uzletagak.map(a => [a.id, a]));
    const boltok = this.hely.boltok.map(id => {
      const b = BOLTOK[id], zarva = b.uzletag && !ag[b.uzletag]?.nyitva;
      const sorok = b.arul.map(t => {
        const d = TARGYAK[t], n = this.db[t] || 1;
        return `<li>${targyIkon(this.v5.T[t]?.ikon || t)}<span class="nev">${esc(d.nev)}<small>nálad: ${nalad(E, t)}</small></span>
          <span class="k5-lcd ar">${ft(d.ar)}</span>
          <span class="db"><button data-m="db" data-t="${t}" data-d="-1">−</button><b>${n}</b><button data-m="db" data-t="${t}" data-d="1">+</button><button data-m="db" data-t="${t}" data-d="5">+5</button></span>
          <button class="k5-gomb" data-m="vesz" data-t="${t}" data-b="${id}" ${zarva ? 'disabled' : ''}>Megveszem · ${ft(d.ar * n)}</button></li>`;
      }).join('');
      return `<section class="k5-bolt"><h3>${esc(b.nev)}</h3>${zarva ? `<p class="k5-toll">„Magát nem ismerem.” Előbb nyisd meg: ${esc(UZLETAGAK[b.uzletag].nev)} (B)</p>` : ''}<ul class="k5-sorok">${sorok}</ul></section>`;
    }).join('');
    const vk = E.vevokorok().filter(v => this.hely.vevokorok.includes(v.id)).sort((a, b) => b.aktiv - a.aktiv);
    const vevok = vk.map(v => {
      const V = VEVOKOROK[v.id];
      if (!v.aktiv) return `<section class="k5-vevo zarva"><h3>${esc(v.nev)}</h3><p class="k5-toll">${ag[v.uzletag]?.nyitva ? `Csak ${v.minSzint}. szinttől: ${esc(UZLETAGAK[v.uzletag].szintek?.[v.minSzint - 1]?.nev || '')}` : `Még nem ismernek. Nyisd meg: ${esc(UZLETAGAK[v.uzletag].nev)}`}</p></section>`;
      const keszlet = `<span class="k5-lcd kereslet">${v.most}</span><small>ma még ennyit vennének · napi ${Math.round(v.napiKereslet * 10) / 10}</small>`;
      if (V.automata) {
        const pince = E.leltar('uzlet:kocsma');
        const sorok = Object.keys(V.veszi).concat(['sor_hordo']).map(t => {
          const van = nalad(E, t), bent = (pince?.rekeszek || []).filter(r => r.targy === t).reduce((a, r) => a + r.db, 0);
          return `<li>${targyIkon(this.v5.T[t]?.ikon || t)}<span class="nev">${esc(TARGYAK[t].nev)}<small>nálad: ${van} · a pincében: ${bent}</small></span>
            ${v.arak[t] ? `<span class="k5-lcd ar">${ft(v.arak[t])}</span>` : '<span></span>'}<button class="k5-gomb" data-m="pince" data-t="${t}" ${van < 1 ? 'disabled' : ''}>A pincébe</button></li>`;
        }).join('');
        return `<section class="k5-vevo"><h3>${esc(v.nev)}</h3><div class="k5-keresl">${keszlet}</div><p class="k5-megj">A csapos 10 és 23 óra között a pincéből árul, a pénz a számládra megy (tisztán).</p><ul class="k5-sorok">${sorok}</ul></section>`;
      }
      const sorok = Object.entries(v.arak).map(([t, ar]) => {
        const van = nalad(E, t), mehet = van >= 1 && v.most >= 1;
        return `<li>${targyIkon(this.v5.T[t]?.ikon || t)}<span class="nev">${esc(TARGYAK[t].nev)}<small>nálad: ${van}${TARGYAK[t].hamis ? ' · <em>az ellenőr kiszagolja</em>' : ''}</small></span>
          <span class="k5-lcd ar">${ft(ar)}</span>
          <span class="db"><button class="k5-gomb" data-m="elad" data-t="${t}" data-v="${v.id}" data-n="1" ${mehet ? '' : 'disabled'}>Egyet</button><button class="k5-gomb fo" data-m="elad" data-t="${t}" data-v="${v.id}" ${mehet ? '' : 'disabled'}>Amennyit vesznek</button></span></li>`;
      }).join('');
      return `<section class="k5-vevo"><h3>${esc(v.nev)}</h3><div class="k5-keresl">${keszlet}</div>${v.kifizetesNap ? `<p class="k5-megj">Elbírálás ${v.kifizetesNap} nap: a pénz a számládra jön.</p>` : ''}<ul class="k5-sorok">${sorok}</ul></section>`;
    }).join('');
    const p = S.penz;
    this.$p.innerHTML = `<header><span class="k5-ragaszto">Piac</span><h2>${esc(this.hely.cim)}</h2>
        <div class="k5-lcd penz"><small>zsebben</small><b>${ft(p.kp)}</b><small>dunyha ${ft(p.dunyha)} · számla ${ft(p.szamla)}</small></div></header>
      <div class="k5-piac-test">${boltok ? `<div class="k5-oszlop"><h4>Veszel</h4>${boltok}</div>` : ''}${vevok ? `<div class="k5-oszlop"><h4>Eladsz</h4>${vevok}</div>` : ''}</div>
      <footer class="k5-sugo"><span><kbd>B</kbd> birodalom</span><span><kbd>Esc</kbd> bezár</span></footer>`;
  }
  muvelet(m, d) {
    const E = this.E; if (!E) return;
    if (m === 'db') { this.db[d.t] = Math.max(1, Math.min(99, (this.db[d.t] || 1) + +d.d)); this.v5.hangot('lep'); this.rajzol(); return; }
    let r;
    if (m === 'vesz') { r = E.vesz(d.t, this.db[d.t] || 1, d.b); if (r.ok) { this.v5.ui.hang('penz_erme'); this.pecset(`MEGVÉVE −${ft(r.ar)}`); } }
    else if (m === 'elad') {
      r = E.elad(d.t, d.n ? +d.n : null, d.v);
      if (r.ok && r.eladott > 0) this.pecset(r.fizetett ? `ELADVA ${r.eladott} DB · +${ft(r.fizetett)}` : `BEADVA · ${ft(r.varhato)} JÖN`);
      else if (r.ok && r.ellenorzes) this.pecset('ELLENŐRZÉS!', true);
      else if (r.ok && r.keretElfogyott) this.pecset('A KERET ELFOGYOTT', true);   // intézményi bánásmód (bőrszín-csúszka)
    } else if (m === 'pince') {
      const van = nalad(E, d.t), h = ['nalad', 'jarmu', 'rekesz'];
      let n = 0; for (const x of h) { let db = 0; try { db = E._rDb(E._hk(x), d.t); } catch (e) { db = 0; } if (db > 0) { const q = E.mozgat(d.t, db, x, 'uzlet:kocsma'); if (q.ok) n += db; else r = q; } }
      if (n > 0) { r = { ok: true }; this.v5.hangot('rak'); this.pecset(`${n} A PINCÉBEN`); } else r ??= { ok: false, hiba: van ? 'Nem fér a pincébe.' : 'Nincs nálad.' };
    }
    if (r && !r.ok) this.hiba(r.hiba);
    this.v5.o.frissit?.();
    this.rajzol();
  }
}

// ======================================================================== birodalom-lap
export class BirodalomNezet extends Lap {
  constructor(v5, root) { super(v5, root, 'k5-birod'); this.szintek = {}; this.sel = null; }
  nyit(fokusz = null) { if (fokusz) this.sel = fokusz; this.nyitAlap(); this.rajzol(); }
  rajzol() {
    const E = this.E; if (!E) return;
    const S = E.state, agak = S.uzletagak, vk = E.vevokorok(), szalak = Object.fromEntries((S.szalak || []).map(z => [z.uzletag, z]));
    const tegnap = S.osszesito?.agak || {}, mai = E.s?.nap?.agak || {};
    const nyitva = agak.filter(a => a.nyitva).length, osszSzint = agak.reduce((a, g) => a + (g.nyitva ? g.szint : 0), 0);
    const ujForg = agak.filter(a => a.id !== 'palinka').reduce((a, g) => a + g.forgalom, 0);
    this.sel = this.sel && agak.find(a => a.id === this.sel) ? this.sel : (agak.find(a => a.nyithato) || agak.find(a => a.kovetkezo?.kesz) || agak.find(a => a.id !== 'palinka' && a.nyitva) || agak[1]).id;
    // a fa: hat oszlop, a nyitott szintek tégláiból (a „birodalom nő” egy pillantásra)
    const fa = agak.map(a => `<button data-m="sel" data-id="${a.id}" class="k5-oszlopfa${a.id === this.sel ? ' ez' : ''}${a.nyithato || a.kovetkezo?.kesz ? ' jelez' : ''}">
        <span class="teglak">${[3, 2, 1].map(i => `<i class="${a.nyitva && a.szint >= i ? 'van' : ''}${this.szintek[a.id] != null && this.szintek[a.id] < i && a.szint >= i ? ' uj' : ''}"></i>`).join('')}</span>
        <b>${esc(a.nev.replace(/ \(front\)/, ''))}</b><small>${a.nyitva ? romai(a.szint) + '. szint' : a.nyithato ? 'nyitható' : 'zárva'}</small></button>`).join('');
    const a = agak.find(x => x.id === this.sel), D = UZLETAGAK[a.id];
    const k = a.kovetkezo;
    const elore = !a.nyitva ? '' : k ? `<div class="k5-kov"><div class="fej"><span>Következő: <b>${romai(k.szint)}. ${esc(k.nev)}</b></span><span>${ft(k.ar)}</span></div>
        <div class="k5-sav"><i style="width:${szazalek(a.forgalom, k.forgalom).toFixed(1)}%"></i></div>
        <div class="lab"><span>forgalom ${ft(a.forgalom)} / ${ft(k.forgalom)}</span><span>${this._szintAd(a.id, k.szint)}</span></div>
        <button class="k5-gomb fo" data-m="fejleszt" data-id="${a.id}" ${k.kesz ? '' : 'disabled'}>${k.kesz ? `Fejlesztés · ${ft(k.ar)}` : `Még ${ft(k.forgalom - a.forgalom)} forgalom`}</button></div>`
      : a.id === 'palinka' ? '<p class="k5-megj">A pálinka szintje a rangoddal nő.</p>' : '<div class="k5-kov kesz"><b>Legfelső szint.</b> Ez már birodalom.</div>';
    const nyitGomb = a.nyitva ? '' : a.nyithato
      ? `<button class="k5-gomb fo nagy" data-m="nyit" data-id="${a.id}">Megnyitom · ${ft(a.nyitasAr)} készpénz</button><p class="k5-megj">Ezért kapod: ${esc(this._kezdo(a.id))}</p>`
      : `<p class="k5-toll">Még kell: ${esc(a.hiany.join(', '))}</p>${a.hiany.some(h => /előbb vedd meg/.test(h)) ? `<button class="k5-gomb" data-m="front" data-id="kocsma">A kocsmát megveszem</button>` : ''}`;
    const vevok = vk.filter(v => v.uzletag === a.id).map(v => `<li class="${v.aktiv ? '' : 'halvany'}"><span class="nev">${esc(v.nev)}<small>${esc(v.helyNev)}</small></span>
        <span>${v.aktiv ? `${Math.round(v.napiKereslet * 10) / 10}/nap` : `${v.minSzint}. szinttől`}</span><span class="k5-lcd ar">${Object.entries(v.arak).map(([t, x]) => ft(x)).slice(0, 1).join('')}</span></li>`).join('');
    const epit = Object.entries(ALLOMASOK).filter(([id, s]) => s.hol === 'prop' && !s.sajatApi && (s.uzletag === a.id || (id === 'iroasztal' && ['fa', 'palyazat'].includes(a.id))))
      .map(([id, s]) => { const van = !!E.s?.allomas?.[id + ':tanya']; return `<li class="${van ? 'kesz' : ''}"><span class="nev">${esc(s.nev)}<small>${van ? 'áll a tanyán' : esc(s.leiras || 'a tanyára épül')}</small></span>${van ? '<span class="pipa"></span>' : `<button class="k5-gomb" data-m="epit" data-id="${id}" ${a.nyitva ? '' : 'disabled'}>Építés · ${ft(s.ar)}</button>`}</li>`; }).join('');
    const z = szalak[a.id];
    const szal = !z ? '' : `<section class="k5-szal${z.kesz ? ' kesz' : ''}"><h4>Küldetésszál: ${esc(z.cim)}</h4>${z.kesz ? '<p>Lezárva. A falu még beszél róla.</p>' : !z.nyitva ? `<p class="k5-megj">Az üzletág nyitásakor indul.</p>`
      : z.lepes ? `<p class="cel"><b>${z.lepes.idx + 1}/${z.lepes.osszes}</b> ${esc(z.lepes.cel)}${z.lepes.haladas ? ` <span class="k5-lcd">${z.lepes.haladas.van}/${z.lepes.haladas.kell}</span>` : ''}</p>
        ${z.dontes ? `<div class="k5-dont">${z.dontes.map(o => `<button class="k5-gomb" data-m="dontes" data-id="${z.id}" data-i="${o.i}"><kbd>${o.i + 1}</kbd> ${esc(o.szoveg)}</button>`).join('')}</div>` : ''}` : ''}</section>`;
    const fej = `<header><span class="k5-ragaszto">A birodalom</span>
      <div class="k5-lcd osszeg"><span><small>üzletág</small><b>${nyitva}/${agak.length}</b></span><span><small>szint</small><b>${osszSzint}/${agak.length * MAX}</b></span>
        <span><small>tegnap az új üzletekből</small><b>${ft(Object.entries(tegnap).reduce((x, [g, v]) => x + (g === 'palinka' ? 0 : v), 0))}</b></span><span><small>eddig összesen</small><b>${ft(ujForg)}</b></span></div></header>`;
    this.$p.innerHTML = `${fej}<nav class="k5-fa">${fa}</nav>
      <div class="k5-birod-test">
        <section class="k5-ag"><h2>${esc(a.nev)}</h2><p class="leiras">${esc(a.leiras)}</p>
          <p class="kock"><b>Kockázat:</b> ${esc(a.kockazat)} <span class="hat">${esc(a.hatosagNev)} · figyelem ${a.gyanu}</span></p>
          ${a.nyitva && a.id !== 'palinka' ? `<p class="ma">Ma eddig: <b>${ft(mai[a.id] || 0)}</b> · tegnap: <b>${ft(tegnap[a.id] || 0)}</b> · tempó: ×${(1 / SZINT_TEMPO[a.szint - 1]).toFixed(1).replace('.', ',')}</p>` : ''}
          ${nyitGomb}${elore}</section>
        <section class="k5-ag-jobb">${vevok ? `<h4>Vevőkörök</h4><ul class="k5-vlista">${vevok}</ul>` : ''}${epit ? `<h4>A tanyán</h4><ul class="k5-vlista">${epit}</ul>` : ''}${szal}</section>
      </div>
      <footer class="k5-sugo"><span><kbd>←</kbd><kbd>→</kbd> üzletág</span><span><kbd>Enter</kbd> nyit / fejleszt</span><span><kbd>B</kbd><kbd>Esc</kbd> bezár</span></footer>`;
    this.szintek = Object.fromEntries(agak.map(x => [x.id, x.nyitva ? x.szint : 0]));
  }
  _kezdo(id) {
    const D = UZLETAGAK[id], s = [];
    for (const a of D.allomasok || []) s.push(ALLOMASOK[a].nev.toLowerCase());
    for (const [t, n] of Object.entries(D.targyak || {})) s.push(`${n} × ${TARGYAK[t].nev.toLowerCase()}`);
    const v = Object.values(VEVOKOROK).filter(x => x.uzletag === id && (x.minSzint || 1) === 1).map(x => x.nev.toLowerCase());
    if (v.length) s.push('vevők: ' + v.join(', '));
    return s.join(', ') || 'a lehetőséget';
  }
  _szintAd(id, sz) {
    const v = Object.values(VEVOKOROK).filter(x => x.uzletag === id && x.minSzint === sz).map(x => x.nev);
    return [v.length ? 'új vevő: ' + v.join(', ') : 'több vevő, jobb ár', `gyártás ×${(1 / SZINT_TEMPO[sz - 1]).toFixed(1).replace('.', ',')}`].join(' · ');
  }
  muvelet(m, d) {
    const E = this.E; if (!E) return;
    if (m === 'sel') { this.sel = d.id; this.v5.hangot('lapoz'); this.rajzol(); return; }
    let r;
    if (m === 'nyit') { r = E.nyit(d.id); if (r.ok) { this.v5.ui.hang('rangemeles'); this.pecset('MEGNYITVA'); } }
    else if (m === 'fejleszt') { r = E.fejleszt(d.id); if (r.ok) { this.v5.ui.hang('rangemeles'); this.pecset(`${romai(r.szint)}. SZINT`); } }
    else if (m === 'epit') { r = E.epit(d.id, 'tanya'); if (r.ok) { this.v5.hangot('kesz'); this.pecset('FELÉPÜLT'); } }
    else if (m === 'front') { r = E.buyBusiness(d.id); if (r.ok) this.pecset('MEGVETTED'); }
    else if (m === 'dontes') { r = E.szalDontes(d.id, +d.i); if (r.ok) this.v5.hangot('kesz'); }
    if (r && !r.ok) this.hiba(r.hiba);
    this.v5.o.frissit?.();
    this.rajzol();
  }
  billentyu(e) {
    const k = e.key, kk = k.length === 1 ? k.toLowerCase() : k;
    if (k === 'Escape' || kk === 'b' || k === 'Backspace') { this.zar(); return true; }
    const ids = (this.E?.state.uzletagak || []).map(a => a.id), i = ids.indexOf(this.sel);
    if (kk === 'ArrowRight' || kk === 'd' || kk === 'e') { this.sel = ids[(i + 1) % ids.length]; this.v5.hangot('lep'); this.rajzol(); }
    else if (kk === 'ArrowLeft' || kk === 'a' || kk === 'q') { this.sel = ids[(i - 1 + ids.length) % ids.length]; this.v5.hangot('lep'); this.rajzol(); }
    else if (k === 'Enter') { const b = this.$p.querySelector('.k5-ag .k5-gomb.fo:not([disabled])'); if (b) this.muvelet(b.dataset.m, b.dataset); }
    else if (/^[1-3]$/.test(k)) { const b = this.$p.querySelector(`.k5-dont [data-i="${+k - 1}"]`); if (b) this.muvelet('dontes', b.dataset); }
    return true;
  }
}

// ======================================================================== döntés (küldetésszál)
export class DontesLap extends Lap {
  constructor(v5, root) { super(v5, root, 'k5-dontes'); }
  nyit(e) { this.e = e; this.nyitAlap(); this.rajzol(); }
  rajzol() {
    const e = this.e; if (!e) return;
    this.$p.innerHTML = `<span class="k5-ragaszto">${esc(e.cim)}</span><h2>Mit mondasz?</h2>
      <div class="k5-dont">${e.opciok.map(o => `<button class="k5-gomb" data-m="dontes" data-i="${o.i}"><kbd>${o.i + 1}</kbd> ${esc(o.szoveg)}</button>`).join('')}</div>`;
  }
  muvelet(m, d) {
    const r = this.E?.szalDontes(this.e.szal, +d.i);
    if (r && !r.ok) { this.hiba(r.hiba); return; }
    this.v5.hangot('kesz'); this.e = null; this.zar(); this.v5.o.frissit?.();
  }
  billentyu(e) { if (/^[1-3]$/.test(e.key)) { const b = this.$p.querySelector(`[data-i="${+e.key - 1}"]`); if (b) this.muvelet('dontes', b.dataset); } return true; }
  zar() { if (this.e) return; super.zar(); }   // a döntés nem hagyható ki
}

/** A játékos helyéből: melyik bolt és vevőkör van a közelben (a sim BOLTOK/VEVOKOROK helyszínei). */
export function kozeliPiac(pos, tav) {
  const kozel = id => { const h = HELYSZINEK[id]; return h?.pos && Math.hypot(pos.x - h.pos[0], pos.z - h.pos[1]) <= tav; };
  const boltok = Object.keys(BOLTOK).filter(id => kozel(BOLTOK[id].helyszin));
  const vevokorok = Object.keys(VEVOKOROK).filter(id => kozel(VEVOKOROK[id].helyszin));
  if (!boltok.length && !vevokorok.length) return null;
  const hsz = [...new Set([...boltok.map(b => BOLTOK[b].helyszin), ...vevokorok.map(v => VEVOKOROK[v].helyszin)])];
  return { cim: hsz.map(h => HELYSZINEK[h].nev).join(' · '), boltok, vevokorok, kulcs: boltok.join() + '/' + vevokorok.join() };
}
