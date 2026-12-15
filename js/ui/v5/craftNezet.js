// Kisüsti UI v5 — crafting: a kockás receptfüzet. Bal oldalt a kiválasztott munkaállomás receptjei (fülek a lap szélén),
// jobb oldalt a recept: mi kell, mi van, mi hiányzik (piros tollal), eszköz, hely. Elkészítés: nyomva tartva (Space/Enter/A/egér).
import { padMod } from './bemenet.js';
import { targyIkon } from './targyikonok.js';
import { esc } from '../kozos.js';

const szamKi = (db, id, T) => `${db}${T[id]?.halom > 1 && /szilva|barack/.test(id) ? ' kg' : ' db'}`;

export class CraftNezet {
  constructor(v5, root) {
    this.v5 = v5;
    this.el = document.createElement('div');
    this.el.className = 'k5-craft';
    this.el.hidden = true;
    this.el.innerHTML = `<div class="k5-fatyol"></div>
      <div class="k5-fuzet"><div class="k5-spiral"></div>
        <nav class="k5-fulek"></nav>
        <section class="k5-oldal k5-bal"><h2>Receptek</h2><div class="k5-hol"></div><ul class="k5-rlista"></ul></section>
        <section class="k5-oldal k5-jobb"></section>
      </div>
      <div class="k5-sugo k5-craft-sugo"></div>`;
    root.appendChild(this.el);
    const q = s => this.el.querySelector(s);
    this.$ = { fulek: q('.k5-fulek'), hol: q('.k5-hol'), lista: q('.k5-rlista'), jobb: q('.k5-jobb'), sugo: q('.k5-craft-sugo') };
    this.nyitva = false; this.ful = 'kez'; this.sel = 0; this.tart = 0; this.tartva = false;
    this.el.addEventListener('pointerdown', e => {
      if (e.target.classList.contains('k5-fatyol')) { this.zar(); return; }
      const f = e.target.closest('[data-ful]'); if (f) { this.fulre(f.dataset.ful); return; }
      const r = e.target.closest('[data-r]'); if (r) { this.sel = +r.dataset.r; this.tart = 0; this.v5.hangot('lapoz'); this.rajzol(); return; }
      if (e.target.closest('.k5-keszit')) { e.preventDefault(); this.tartva = 'eger'; addEventListener('pointerup', () => { if (this.tartva === 'eger') this.tartva = false; }, { once: true }); }
    });
  }
  get allomas() { return this.v5.allomas || 'kez'; }
  receptek(ful = this.ful) { return Object.values(this.v5.R).filter(r => r.allomas === ful); }

  nyit(allomas) {
    if (allomas) this.v5.allomas = allomas;
    this.ful = this.allomas; this.sel = 0; this.tart = 0; this.tartva = false;
    this.nyitva = true; this.el.hidden = false;
    this.el.classList.remove('ki'); void this.el.offsetWidth; this.el.classList.add('be');
    this.v5.hangot('fuzet_nyit');
    this.rajzol();
  }
  zar() {
    if (!this.nyitva) return;
    this.nyitva = false; this.tartva = false;
    this.el.classList.remove('be'); this.el.classList.add('ki');
    setTimeout(() => { if (!this.nyitva) this.el.hidden = true; }, 180);
    this.v5.hangot('fuzet_zar');
    this.v5._bezarult?.('craft');
  }
  fulre(f) { if (f === this.ful) return; this.ful = f; this.sel = 0; this.tart = 0; this.v5.hangot('lapoz'); this.rajzol(); }

  rajzol() {
    const A = this.v5.ALL, T = this.v5.T, tarolok = this.v5.craftTarolok();
    const fulek = Object.keys(A);
    this.$.fulek.innerHTML = fulek.map((k, i) => `<button data-ful="${k}" class="k5-ful${k === this.ful ? ' ez' : ''}${k === this.allomas ? ' itt' : ''}" style="--i:${i}">
      <span>${esc(A[k].nev)}</span>${k === this.allomas && k !== 'kez' ? '<i>itt vagy</i>' : ''}</button>`).join('');
    const lista = this.receptek();
    this.sel = Math.min(this.sel, Math.max(0, lista.length - 1));
    const itt = this.ful === 'kez' || this.ful === this.allomas;
    this.$.hol.innerHTML = this.ful === 'kez' ? 'Bárhol, kézben megcsinálod.' : itt ? `Itt vagy: <b>${esc(A[this.ful].nev)}</b> · ${esc(A[this.ful].hol)}` : `Ehhez menj ide: <b>${esc(A[this.ful].hol)}</b>`;
    this.$.lista.innerHTML = lista.map((R, i) => {
      const a = this.v5.M.receptAllapot(R, tarolok, this.allomas);
      const jel = !a.joHely ? '<em class="mashol">máshol</em>' : a.mehet ? `<em class="mehet">×${a.hanyszor}</em>` : !a.eszkozVan ? '<em class="hiany">eszköz</em>' : '<em class="hiany">hiányzik</em>';
      return `<li><button data-r="${i}" class="${i === this.sel ? 'ez' : ''}${a.mehet ? '' : ' halvany'}">${targyIkon(T[R.ki[0]].ikon)}<span>${esc(R.nev)}</span>${jel}</button></li>`;
    }).join('') || '<li class="k5-ures">Ide még nincs recepted.</li>';
    const R = lista[this.sel];
    if (!R) { this.$.jobb.innerHTML = '<p class="k5-ures">Üres oldal. A nagyapád ide csak annyit írt: „majd”.</p>'; this._sugo(); return; }
    const a = this.v5.M.receptAllapot(R, tarolok, this.allomas);
    const fer = !a.mehet || this.v5.M.elkeszit(R, tarolok, this.allomas, true).ok;
    if (!fer) a.mehet = false;
    const sorok = a.sorok.map(s => `<li class="${s.hiany ? 'hiany' : 'ok'}">${targyIkon(T[s.id].ikon)}<span class="nev">${esc(T[s.id].nev)}</span>
      <span class="db"><b>${s.van}</b> / ${szamKi(s.db, s.id, T)}</span>${s.hiany ? `<span class="toll">még ${s.hiany}</span>` : '<span class="pipa"></span>'}</li>`).join('');
    const eszk = R.eszkoz ? `<li class="${a.eszkozVan ? 'ok' : 'hiany'} eszk">${targyIkon(T[R.eszkoz].ikon)}<span class="nev">${esc(T[R.eszkoz].nev)}</span><span class="db">eszköz</span>${a.eszkozVan ? '<span class="pipa"></span>' : '<span class="toll">nincs nálad</span>'}</li>` : '';
    const ok = !a.joHely ? `<div class="k5-pecset">CSAK ITT:<br>${esc(A[R.allomas].nev.toUpperCase())}</div>` : '';
    const gp = padMod();
    this.$.jobb.innerHTML = `${ok}<div class="k5-r-fej">${targyIkon(T[R.ki[0]].ikon)}<div><h2>${esc(R.nev)}</h2><span>lesz belőle: <b>${R.ki[1]} × ${esc(T[R.ki[0]].nev)}</b> · ${R.ido.toString().replace('.', ',')} mp</span></div></div>
      <h4>Kell hozzá</h4><ul class="k5-kell">${sorok}${eszk}</ul>
      <p class="k5-r-leiras">${esc(R.leiras || '')}</p>
      <button class="k5-keszit${a.mehet ? '' : ' tilos'}"><i class="k5-tolt"></i><span>${a.mehet ? `${gp ? '<kbd>A</kbd>' : '<kbd>Space</kbd>'} tartsd nyomva: elkészít` : !a.joHely ? 'Nem itt készül' : !a.eszkozVan ? 'Hiányzik az eszköz' : !fer ? 'Nem fér el a táskában — pakolj ki' : 'Hiányzik alapanyag'}</span>${a.mehet && a.hanyszor > 1 ? `<em>×${a.hanyszor}</em>` : ''}</button>`;
    this._sugo();
  }
  _sugo() {
    this.$.sugo.innerHTML = padMod()
      ? '<span><kbd>LB</kbd><kbd>RB</kbd> állomás</span><span><kbd>↑</kbd><kbd>↓</kbd> recept</span><span><kbd>A</kbd> tartsd: elkészít</span><span><kbd>B</kbd> vissza</span>'
      : '<span><kbd>Q</kbd><kbd>E</kbd> állomás</span><span><kbd>↑</kbd><kbd>↓</kbd> recept</span><span><kbd>Space</kbd> tartsd: elkészít</span><span><kbd>Esc</kbd> bezár</span>';
  }
  /** Frame: a nyomva tartás tölti a csíkot; teli csíknál elkészül, és ha még tartod és még megy, kezdi a következőt. */
  update(dt) {
    if (!this.nyitva) return;
    const R = this.receptek()[this.sel];
    const btn = this.$.jobb.querySelector('.k5-keszit'); if (!R || !btn) return;
    if (!this.tartva) { if (this.tart) { this.tart = 0; btn.querySelector('.k5-tolt').style.width = '0%'; } return; }
    if (btn.classList.contains('tilos')) { if (!this._tilosJelzett) { this._tilosJelzett = true; btn.classList.remove('rez'); void btn.offsetWidth; btn.classList.add('rez'); this.v5.hangot('hiba'); } return; }
    this._tilosJelzett = false;
    if (!this.tart) this.v5.hangot('keszit_indul');
    this.tart += dt;
    btn.querySelector('.k5-tolt').style.width = Math.min(100, this.tart / R.ido * 100).toFixed(1) + '%';
    if (this.tart >= R.ido) {
      this.tart = 0;
      const r = this.v5.M.elkeszit(R, this.v5.craftTarolok(), this.allomas);
      if (r.ok) this.v5.elkeszult(R, r);
      else { this.tartva = false; this.v5.ui.hud.naplo(r.hiba, true); this.v5.hangot('hiba'); }
      this.v5.valtozott();
    }
  }
  billentyu(e, le = true) {
    const k = e.key, kk = k.length === 1 ? k.toLowerCase() : k;
    if (k === ' ' || k === 'Enter') { this.tartva = le ? 'bill' : false; return true; }
    if (!le) return true;
    const lista = this.receptek(), fulek = Object.keys(this.v5.ALL);
    if (kk === 'ArrowUp' || kk === 'w') { this.sel = Math.max(0, this.sel - 1); this.tart = 0; this.v5.hangot('lep'); this.rajzol(); }
    else if (kk === 'ArrowDown' || kk === 's') { this.sel = Math.min(lista.length - 1, this.sel + 1); this.tart = 0; this.v5.hangot('lep'); this.rajzol(); }
    else if (kk === 'q' || kk === 'ArrowLeft' || kk === 'a') this.fulre(fulek[(fulek.indexOf(this.ful) - 1 + fulek.length) % fulek.length]);
    else if (kk === 'e' || kk === 'ArrowRight' || kk === 'd' || k === 'Tab') this.fulre(fulek[(fulek.indexOf(this.ful) + 1) % fulek.length]);
    else if (k === 'Escape' || k === 'Backspace' || kk === 'c') this.zar();
    return true;
  }
  kontroller(le, fel, K) {
    const fulek = Object.keys(this.v5.ALL);
    for (const g of le) {
      if (g === 'N_FEL') this.billentyu({ key: 'ArrowUp' });
      else if (g === 'N_LE') this.billentyu({ key: 'ArrowDown' });
      else if (g === 'LB' || g === 'N_BAL') this.fulre(fulek[(fulek.indexOf(this.ful) - 1 + fulek.length) % fulek.length]);
      else if (g === 'RB' || g === 'N_JOBB') this.fulre(fulek[(fulek.indexOf(this.ful) + 1) % fulek.length]);
      else if (g === 'B' || g === 'Y') this.zar();
    }
    if (le.has('A')) this.tartva = 'pad';
    if (this.tartva === 'pad' && !K.le.A) this.tartva = false;
  }
}
