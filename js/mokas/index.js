// Kisüsti — a mókás réteg (2026-11-28; tulajdonos: „legyen mókás játszani”). Minden tettre azonnali, nevettető
// visszajelzés (felirat-pukkanás, pénzeső, hang, kamerarázás), maguktól történő falusi események (falu.js), kis
// kihívások jutalommal (kihivas.js), és a csíny botránymérője. A gazdarendszereket nem írja át: a sim eseményeiből
// és a csíny horgaiból dolgozik, a saját figuráit a saját kezeli.
//
//   J.mokas = new Mokas(J, { hang, camera });
//   J.mokas.esemeny(e)       // a sim minden eseménye (jatek.js esemeny())
//   J.mokas.csiny(mi, adat)  // a csíny horgai (js/csiny/index.js)
//   J.mokas.update(dt)       // a fő hurokban
//   J.mokas.allapot()        // próbához
import * as THREE from 'three';
import { MokasHangok } from './hangok.js';
import { FaluEsemenyek } from './falu.js';
import { Torzsvendegek } from './torzsvendegek.js';   // a falu törzsvendégei és a pékségi sor (2026-12-10)
import { KalmanPince } from '../vilag/pince.js';      // a pincesor bejárható pincéje (a saját E-promptja itt fut)
import { Kihivasok } from './kihivas.js';
import { vel, FOZES, KOMBO, ELADAS_SZO, CSINY_SZO, HIV_TALALAT, BOTRANY } from './szovegek.js';

export const MH = {
  komboAblak: 150,     // valós mp: ennyin belüli eladások lánca (DUPLA, TRIPLA…)
  popMax: 5,           // egyszerre ennyi pukkanó felirat
  ermeDb: 14,          // érme a pénzesőben
};
const _v = new THREE.Vector3();

const CSS = `
#mokas{position:fixed;inset:0;pointer-events:none;z-index:40;overflow:hidden;font-family:"Arial Black","Helvetica Neue",Arial,sans-serif}
.mk-pop{position:absolute;transform:translate(-50%,-50%);white-space:nowrap;font-weight:900;letter-spacing:.02em;color:#ffd84a;
  -webkit-text-stroke:2px #2a1606;paint-order:stroke fill;text-shadow:0 4px 0 #2a1606,0 0 18px rgba(0,0,0,.35);animation:mk-pop var(--mp,1.4s) cubic-bezier(.2,1.6,.4,1) forwards}
.mk-pop small{display:block;font-family:Georgia,serif;font-style:italic;font-weight:700;font-size:.42em;letter-spacing:0;color:#fff7e0;-webkit-text-stroke:1px #2a1606;text-align:center;margin-top:.15em}
.mk-pop.piros{color:#ff6a4a}.mk-pop.zold{color:#9ef07a}.mk-pop.feher{color:#fff7e0}.mk-pop.kek{color:#8ad0ff}
@keyframes mk-pop{0%{opacity:0;transform:translate(-50%,-50%) scale(.2) rotate(var(--r,-6deg))}14%{opacity:1;transform:translate(-50%,-50%) scale(1.18) rotate(var(--r,-6deg))}
  24%{transform:translate(-50%,-50%) scale(1) rotate(var(--r,-6deg))}78%{opacity:1;transform:translate(-50%,calc(-50% - 26px)) scale(1) rotate(var(--r,-6deg))}
  100%{opacity:0;transform:translate(-50%,calc(-50% - 46px)) scale(.9) rotate(var(--r,-6deg))}}
.mk-erme{position:absolute;width:18px;height:18px;margin:-9px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff6b0,#f2c230 45%,#9a6a10);
  box-shadow:0 0 0 2px #5a3a08 inset,0 2px 3px rgba(0,0,0,.4);transition:transform .75s cubic-bezier(.5,-0.4,.7,1),opacity .75s ease-in}
.mk-botrany{position:absolute;left:50%;top:14%;transform:translateX(-50%);min-width:220px;padding:6px 12px 8px;background:rgba(30,18,8,.78);border:2px solid #2a1606;
  border-radius:10px;color:#fff3d6;font:700 13px Georgia,serif;text-align:center;opacity:0;transition:opacity .4s}
.mk-botrany.be{opacity:1}
.mk-botrany i{display:block;height:9px;margin-top:5px;border-radius:5px;background:#3a2a1a;overflow:hidden}
.mk-botrany i b{display:block;height:100%;width:0;background:linear-gradient(90deg,#f0c040,#ff5a2a);transition:width .25s}
.mk-botrany.rendor{animation:mk-villog .5s infinite alternate}
@keyframes mk-villog{to{border-color:#ff3a2a;box-shadow:0 0 18px #ff3a2a}}
.mk-kihivas{position:absolute;right:18px;top:38%;width:250px;padding:9px 12px 10px;background:rgba(246,239,220,.95);color:#2a2116;border:3px solid #2a2116;
  border-radius:12px;font:14px Georgia,serif;box-shadow:0 6px 0 rgba(42,33,22,.6);transform:translateX(300px) rotate(2deg);transition:transform .45s cubic-bezier(.2,1.4,.4,1)}
.mk-kihivas.be{transform:translateX(0) rotate(1.2deg)}
.mk-kihivas .cim{font:900 12px "Arial Black",Arial,sans-serif;letter-spacing:.12em;color:#b8401a}
.mk-kihivas .nev{font-weight:700;font-size:16px;margin:2px 0 3px}
.mk-kihivas .jut{font-style:italic;font-size:12.5px;color:#5a4a2a}
.mk-kihivas .hal{height:7px;margin-top:6px;border-radius:4px;background:#d8ccae;overflow:hidden}.mk-kihivas .hal b{display:block;height:100%;width:0;background:#b8401a;transition:width .3s}
.mk-kihivas.kesz{border-color:#3a8a2a}.mk-kihivas.kesz .cim{color:#3a8a2a}
.mk-prompt{position:absolute;left:50%;top:62%;transform:translateX(-50%);padding:5px 12px;background:rgba(20,14,8,.82);color:#fff3d6;border-radius:8px;
  font:700 15px Georgia,serif;opacity:0;transition:opacity .2s}
.mk-prompt.be{opacity:1}.mk-prompt kbd{display:inline-block;min-width:18px;padding:0 5px;margin-right:6px;border:2px solid #fff3d6;border-radius:5px;font:900 13px Arial,sans-serif}
.mk-bemondo{position:absolute;left:50%;top:7%;transform:translate(-50%,-30px);max-width:640px;padding:9px 16px 11px 50px;background:#f2e6c4;color:#2a2116;border:3px solid #2a2116;
  border-radius:6px;font:italic 15px/1.35 Georgia,serif;box-shadow:0 5px 0 rgba(42,33,22,.55);opacity:0;transition:opacity .35s,transform .35s}
.mk-bemondo.be{opacity:1;transform:translate(-50%,0)}
.mk-bemondo::before{content:'📢';position:absolute;left:12px;top:8px;font-size:24px;font-style:normal}
.mk-bemondo b{display:block;font:900 11px "Arial Black",Arial,sans-serif;letter-spacing:.14em;font-style:normal;color:#8a2a10;margin-bottom:2px}
.lbl.cs-bub.mk-kiabal{font-size:17px;font-weight:700;background:#fff8d0}
.lbl.cs-bub.mk-enek{background:#f0e4ff}
`;

export class Mokas {
  constructor(J, { hang, camera }) {
    this.J = J; this.camera = camera; this.hang = hang;
    this.hangok = new MokasHangok(hang, camera);
    this.kombo = { n: 0, t: -1e9 };
    this.naplo = (window.__mokasNaplo = window.__mokasNaplo || []);
    this.stat = { pop: 0, esemeny: 0, kihivas: 0, penz: 0 };
    this._promptCel = null;
    if (typeof document !== 'undefined' && !J.TEST) this._dom();
    this.falu = new FaluEsemenyek(J, this);
    this.torzs = new Torzsvendegek(J, this);
    this.pince = new KalmanPince(J, this);
    this.kihivas = new Kihivasok(J, this);
    if (typeof addEventListener !== 'undefined') addEventListener('keydown', e => this._billentyu(e), true);
  }

  _dom() {
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const el = this.el = document.createElement('div'); el.id = 'mokas';
    el.innerHTML = `<div class="mk-botrany"><span class="sz">Botrány</span><i><b></b></i></div>
      <div class="mk-kihivas"><div class="cim">KIHÍVÁS</div><div class="nev"></div><div class="jut"></div><div class="hal"><b></b></div></div>
      <div class="mk-prompt"></div><div class="mk-bemondo"><b>KÖZLEMÉNY</b><span></span></div>`;
    document.body.appendChild(el);
    const q = s => el.querySelector(s);
    this.$ = { bot: q('.mk-botrany'), botSz: q('.mk-botrany .sz'), botB: q('.mk-botrany b'), kih: q('.mk-kihivas'), kihNev: q('.mk-kihivas .nev'), kihJut: q('.mk-kihivas .jut'),
      kihHal: q('.mk-kihivas .hal b'), kihCim: q('.mk-kihivas .cim'), prompt: q('.mk-prompt'), bem: q('.mk-bemondo'), bemSz: q('.mk-bemondo span') };
  }
  /** Napló a mérőnek (tools/mokas_mero.py) és a próbáknak. */
  log(mi) { this.naplo.push(mi); if (this.naplo.length > 400) this.naplo.shift(); }

  // ---------------------------------------------------------------- vizuális építőkockák
  /** Képernyőpont egy világpontból; null, ha a kamera mögött van. */
  vetit(p) {
    _v.set(p.x, p.y, p.z).project(this.camera);
    if (_v.z > 1 || Math.abs(_v.x) > 1.1 || Math.abs(_v.y) > 1.1) return null;
    return { x: (_v.x + 1) / 2 * innerWidth, y: (1 - _v.y) / 2 * innerHeight };
  }
  /** Pukkanó felirat. o: {pos (világ), x/y (képernyő 0..1), meret px, szin: ''|'piros'|'zold'|'feher'|'kek', alcim, mp, hang} */
  pop(szoveg, o = {}) {
    this.stat.pop++; this.log('pop:' + szoveg);
    if (!this.el) return;
    let x = (o.x ?? 0.5) * innerWidth, y = (o.y ?? 0.38) * innerHeight;
    if (o.pos) { const s = this.vetit(o.pos); if (s) { x = s.x; y = s.y; } }
    const d = document.createElement('div'); d.className = 'mk-pop ' + (o.szin || '');
    d.style.left = x + 'px'; d.style.top = y + 'px'; d.style.fontSize = (o.meret ?? 44) + 'px';
    d.style.setProperty('--r', ((Math.random() - 0.5) * 12).toFixed(1) + 'deg'); d.style.setProperty('--mp', (o.mp ?? 1.5) + 's');
    d.textContent = szoveg;
    if (o.alcim) { const s = document.createElement('small'); s.textContent = o.alcim; d.appendChild(s); }
    this.el.appendChild(d);
    const pops = this.el.querySelectorAll('.mk-pop'); if (pops.length > MH.popMax) pops[0].remove();
    setTimeout(() => d.remove(), (o.mp ?? 1.5) * 1000 + 100);
    if (o.hang) this.hangok.play(o.hang, null, o.hangO || {});
  }
  /** Pénzeső: érmék a képpontból a pénz-kártyáig. */
  penzeso(x0 = 0.5, y0 = 0.45, db = MH.ermeDb) {
    if (!this.el) return;
    const cel = document.querySelector('.ku-penz')?.getBoundingClientRect(), tx = cel ? cel.left + cel.width / 2 : innerWidth - 120, ty = cel ? cel.top + cel.height / 2 : 60;
    for (let i = 0; i < db; i++) {
      const e = document.createElement('div'); e.className = 'mk-erme';
      const sx = x0 * innerWidth + (Math.random() - 0.5) * 160, sy = y0 * innerHeight + (Math.random() - 0.5) * 80;
      e.style.left = sx + 'px'; e.style.top = sy + 'px'; e.style.transitionDelay = (i * 0.035).toFixed(3) + 's';
      this.el.appendChild(e);
      requestAnimationFrame(() => requestAnimationFrame(() => { e.style.transform = `translate(${tx - sx}px, ${ty - sy}px) scale(.6)`; e.style.opacity = '0.2'; }));
      setTimeout(() => e.remove(), 1300 + i * 35);
    }
  }
  /** Jutalom: pénz a kasszába (a sim saját bevételként könyveli), pénzeső, csing. */
  jutalom(ft, miert) {
    const E = this.J.E; if (!E || !(ft > 0)) return;
    if (typeof E._bevetel === 'function') E._bevetel(ft); else if (E.core) E.core.money += ft;
    this.stat.penz += ft; this.log('jutalom:' + ft + ':' + miert);
    this.penzeso(0.5, 0.42, 10); this.hangok.play('csing');
    this.J.ui?.update?.(0);
  }
  /** Saját E-prompt (csak ha a játék saját célkeresztje épp nem mutat semmit). */
  promptKer(cel) { this._promptCel = cel; }
  bemondo(szoveg, mp = 9) {
    this.log('bemondo'); if (!this.el) return;
    this.$.bemSz.textContent = szoveg; this.$.bem.classList.add('be');
    clearTimeout(this._bemT); this._bemT = setTimeout(() => this.$.bem.classList.remove('be'), mp * 1000);
  }
  /** Szövegbuborék egy figurán (a csíny buborékstílusa). → L (J.cimke) */
  buborek(obj, szoveg, mp = 3, cls = '') {
    const J = this.J; if (!J.cimke || !obj) return null;
    const L = J.cimke(obj, szoveg, 2.25, 15); L.tav = 40; L.el?.classList.add('cs-bub'); if (cls) L.el?.classList.add(cls);
    this.log('bub:' + szoveg.slice(0, 30));
    setTimeout(() => J.cimkeTorol(L), mp * 1000);
    return L;
  }
  /** Szabad-e most visszajelezni és eseményt indítani (játékmód, nincs menü, átvezető, intro). */
  szabad() {
    const J = this.J;
    return J.mod === 'jatek' && !J.simAll && !J.zarolva && !J.ui?.isOpen?.() && !(J.T?.intro?.fut);
  }

  // ---------------------------------------------------------------- a sim eseményei
  esemeny(e) {
    const J = this.J;
    if (e.type === 'sale' && !e.terjeszto && e.ar > 0) this._eladas(e);
    else if (e.type === 'sfx' && e.id === 'ust_kesz') this._fozesKesz();
    else if (e.type === 'rankUp') { this.pop('RANGLÉPÉS!', { meret: 56, alcim: 'A falu már suttog rólad.', hang: 'tusch', mp: 2.2 }); this.penzeso(0.5, 0.4, 20); J.razas?.(0.4); }
    else if (e.type === 'search') {
      if (e.talalt) this.pop('LEBUKTÁL!', { szin: 'piros', meret: 54, alcim: 'A Hivatal jegyzőkönyvez.', hang: 'wahwah', mp: 2.2 });
      else this.pop('MEGÚSZTAD!', { szin: 'zold', meret: 50, alcim: 'Ernő üres kézzel megy haza.', hang: 'tusch', mp: 2 });
    } else if (e.type === 'msg' && /KIFUTOTT/.test(e.text || '')) this.pop('KIFUTOTT!', { szin: 'piros', meret: 50, alcim: 'Fújd le, mielőtt a falu megszagolja!', hang: 'wahwah', mp: 1.8 });
    else if (e.type === 'quest' || e.type === 'mellek') this.pop('KIPIPÁLVA!', { szin: 'zold', meret: 40, y: 0.3, hang: 'pop', hangO: { f: 700 }, mp: 1.2 });
    this.kihivas.esemeny(e);
  }
  _eladas(e) {
    const most = performance.now() / 1000;
    this.kombo.n = most - this.kombo.t < MH.komboAblak ? this.kombo.n + 1 : 1; this.kombo.t = most;
    const n = this.kombo.n, k = KOMBO[Math.min(n, KOMBO.length - 1)];
    this.pop('+' + Math.round(e.ar).toLocaleString('hu-HU') + ' Ft', { meret: 58, alcim: k ? k : vel(ELADAS_SZO), y: 0.42, mp: 1.9 });
    this.penzeso(0.5, 0.42, MH.ermeDb + Math.min(4, n) * 4);
    this.hangok.play('csing'); if (n >= 2) setTimeout(() => this.hangok.play('tusch', null, { vol: 0.7 }), 260);
    this.J.razas?.(0.15 + Math.min(0.3, n * 0.08));
  }
  _fozesKesz() {
    const lb = this.J.E?.core?.lastBatch, q = lb?.q ?? 50;
    const F = FOZES.find(f => q >= f.min);
    this.pop(F.cim, { meret: 46, alcim: `Minőség ${q} · ${vel(F.sor)}`, szin: q >= 60 ? '' : q >= 40 ? 'feher' : 'piros', hang: q >= 60 ? 'tusch' : q >= 40 ? 'pop' : 'wahwah', mp: 2.4 });
    if (q >= 60) this.J.razas?.(0.25);
  }

  // ---------------------------------------------------------------- a csíny horgai
  csiny(mi, a = {}) {
    if (mi === 'talal') {
      const sz = a.hiv ? vel(HIV_TALALAT) : vel(CSINY_SZO[a.fajta] || ['TALÁLT!']);
      this.pop(sz, { pos: a.pos, meret: a.hiv ? 40 : 34, szin: a.hiv ? 'kek' : '', mp: 1.1, hang: 'pop', hangO: { f: 380 + Math.random() * 300, vol: 0.6 } });
      this.kihivas.csiny(mi, a);
    } else if (mi === 'durr') { this.pop('BUMM!', { pos: a.pos, meret: 62, szin: 'piros', mp: 1.2 }); this.kihivas.csiny(mi, a); }
    else if (mi === 'kapott') {
      const sz = { papucs: ['PAPUCS!', 'Ezt megérdemelted.'], tojas: ['PFUJ!', 'Most te vagy a záptojás.'], csuzli: ['AU!', 'Csíp, mi?'], dara: ['KOT-KOT?!', 'Jönnek a tyúkok…'], viz: ['SPRICC!', 'Ingyen fürdő.'] }[a.fajta] || ['AU!', ''];
      this.pop(sz[0], { meret: 64, szin: 'piros', alcim: sz[1], hang: a.fajta === 'papucs' ? 'boing' : null, mp: 1.5 });
    } else if (mi === 'kikerul') { this.pop('KIKERÜLTED!', { meret: 46, szin: 'zold', alcim: 'Mint a Mátrixban, csak papuccsal.', hang: 'boing', mp: 1.6 }); this.kihivas.csiny(mi, a); }
    else if (mi === 'papucsFel') this.pop('PAPUCS A KEZEDBEN!', { meret: 36, szin: 'feher', alcim: 'Bal klikk: vissza a gazdájának!', hang: 'pop', mp: 2.2 });
    else if (mi === 'visszakapta') { this.pop('VISSZAKAPTA!', { pos: a.pos, meret: 54, alcim: 'Ami jár, az jár.', hang: 'tusch', mp: 1.8 }); this.kihivas.csiny(mi, a); }
    else if (mi === 'pocsai') this.pop('JÖN POCSAI!', { meret: 54, szin: 'kek', alcim: 'Tüntesd el a csúzlit, és nézz ártatlanul.', hang: 'wahwah', mp: 2.4 });
  }
  _botranyMero() {
    const cs = this.J.csiny; if (!this.el || !cs) return;
    const b = cs.botrany || 0, max = 8, be = b > 0.25;
    this.$.bot.classList.toggle('be', be);
    if (!be) return;
    const fok = BOTRANY.filter(x => b >= x[0]).pop();
    this.$.botSz.textContent = 'Botrány · ' + fok[1];
    this.$.botB.style.width = Math.min(100, b / max * 100).toFixed(0) + '%';
    this.$.bot.classList.toggle('rendor', b >= 6);
  }

  // ---------------------------------------------------------------- saját E-prompt
  _billentyu(e) {
    if (e.code !== 'KeyE' || e.repeat || !this._promptAktiv) return;
    const c = this._promptAktiv; if (!c) return;
    e.stopImmediatePropagation(); e.preventDefault();
    this._promptCel = null; this._promptAktiv = null;
    try { c.fn(); } catch (err) { console.warn('mokas prompt', err); }
  }
  _promptFrissit() {
    const c = this._promptCel;
    const sajat = document.querySelector('.ku-prompt')?.textContent?.trim();
    const akt = !!c && this.szabad() && !this.J.jarmuvek?.vezet && !sajat;
    this._promptAktiv = akt ? c : null;
    if (!this.el) return;
    if (akt) this.$.prompt.innerHTML = `<kbd>E</kbd>${c.szoveg}`;
    this.$.prompt.classList.toggle('be', akt);
    this._promptCel = null;   // minden képkockán újra kell kérni (a falu.js a közelség szerint)
  }

  update(dt) {
    this.falu.update(dt);
    try { this.torzs.update(dt); } catch (e) { if (!this._torzsHiba) { this._torzsHiba = true; console.error('[torzsvendegek]', e); } }
    try { this.pince.update(dt); } catch (e) { if (!this._pinceHiba) { this._pinceHiba = true; console.error('[pince]', e); } }
    this.kihivas.update(dt);
    this._botranyMero();
    if (typeof document !== 'undefined') this._promptFrissit();
  }
  allapot() { return { ...this.stat, kombo: this.kombo.n, falu: this.falu.allapot(), torzs: this.torzs.allapot(), pince: this.pince.allapot(), kihivas: this.kihivas.allapot() }; }
}
