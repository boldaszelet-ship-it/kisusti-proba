// Kisüsti UI v5 — HUD papír- és LCD-stílusban (One More Lawn-mérce: szerény, tárgyszerű, nem játékos panel).
// A régi Hud logikáját (pénz rugózva, gyanú, járőr, razzia, napló, toast, banner, prompt) változatlanul örökli: ugyanazok
// az osztálynevek, más elrendezés és bőr. Bal lent ragasztószalag + nagy szám (zsebpénz), jobb lent LCD-s kis készülék
// (óra, nap, rádió, telefon), jobb fent hatósági határozat (gyanú), középen lent a gyorssáv, a toastok nyugták.
import { Hud } from '../hud.js';
import { ikon } from '../ikonok.js';
import { targyIkon } from './targyikonok.js';
import { esc, ora as oraSz } from '../kozos.js';
import { Minimap } from '../minimap.js';
const ftE = v => new Intl.NumberFormat('hu-HU').format(Math.round(v)).replace(/\s/g, '\u00a0') + '\u00a0Ft';

export class Hud5 extends Hud {
  constructor(ui, root) {
    super(ui, root);
    this.el.className = 'ku-hud k5-hud';
    this.el.innerHTML = `
      <div class="k5-bl">
        <div class="ku-naplo"></div>
        <div class="k5-ragaszto"><span>ZSEB — SZÁMLA</span></div>
        <div class="k5-nagy ku-zseb"><b>0 Ft</b></div>
        <div class="k5-al ku-mas"><span>számlán <i class="ku-szamla">0 Ft</i></span><span>dunyhában <i class="ku-dunyha">0 Ft</i></span></div>
        <div class="k5-ma"><span>ma</span><b>±0 Ft</b><em></em></div>
        <div class="k5-rang"><b class="ku-rangnev">Kontár I</b><span class="ku-xpsav"><i></i></span><span class="ku-xp"></span></div>
      </div>
      <div class="k5-teendo">
        <div class="k5-td-fej"><b>TEENDŐK</b><span class="k5-td-nap"></span></div>
        <div class="k5-td-cel" hidden><i></i><div><b></b><span></span></div><em></em></div>
        <div class="k5-td-ma"></div>
        <div class="k5-het" hidden></div>
        <div class="ku-kuldetes k5-cel"></div>
        <div class="k5-td-lab"><kbd>F</kbd> telefon · Füzet: a hét teljes listája</div>
      </div>
      <div class="k5-tr">
        <div class="ku-gyanu k5-hatarozat">
          <div class="k5-hat-fej"><span>HATÓSÁGI FIGYELEM</span><span class="ku-gy-reg"></span></div>
          <div class="k5-hat-sor"><b class="ku-gy-szam">0</b><span class="k5-hat-pct">%</span><span class="ku-gy-sav"><i></i><s style="left:40%"></s><s style="left:60%"></s></span></div>
          <div class="ku-gy-szoveg"></div>
          <div class="k5-hat-pecset"></div>
        </div>
        <div class="ku-riaszt ku-jaror" hidden>${ikon('auto')}<span></span></div>
        <div class="ku-riaszt ku-razzia" hidden>${ikon('figyelem')}<span></span></div>
        <div class="ku-toastok" aria-live="polite"></div>
      </div>
      <div class="k5-also">
        <div class="k5-kezben"><span class="k5-kezben-n"></span></div>
        <div class="k5-hud-gyors"></div>
      </div>
      <div class="k5-felirat"></div>
      <div class="ku-prompt"></div>
      <div class="k5-keszulek">
        <div class="k5-gombok"><i></i><i></i><i></i></div>
        <div class="k5-lcd k5-kijelzo">
          <div class="k5-lcd-s1"><span class="ku-napjel"></span><b class="ku-ora" data-szellem="88:88">06:00</b><span class="ku-nap">1. nap</span></div>
          <div class="k5-lcd-s2"><span class="k5-radio"><span>RÁDIÓ KIKAPCSOLVA</span></span></div>
        </div>
        <div class="ku-teljel"><span class="k5-tel-ik">${targyIkon('telefon')}</span><b class="ku-olv" hidden>0</b><span class="k5-tel-k"><kbd>F</kbd></span></div>
        <div class="k5-tekero"></div>
      </div>
      <div class="ku-banner" hidden></div>`;
    const q = s => this.el.querySelector(s);
    this.$ = { ora: q('.ku-ora'), nap: q('.ku-nap'), napjel: q('.ku-napjel'), zseb: q('.ku-zseb b'), zsebDoboz: q('.ku-zseb'), dunyha: q('.ku-dunyha'), szamla: q('.ku-szamla'),
      rang: q('.ku-rangnev'), xp: q('.ku-xp'), xpsav: q('.ku-xpsav i'), kuld: q('.ku-kuldetes'), gyReg: q('.ku-gy-reg'), gySzam: q('.ku-gy-szam'),
      gySav: q('.ku-gy-sav i'), gySzov: q('.ku-gy-szoveg'), gyanu: q('.ku-gyanu'), jaror: q('.ku-jaror'), razzia: q('.ku-razzia'), toast: q('.ku-toastok'),
      naplo: q('.ku-naplo'), prompt: q('.ku-prompt'), olv: q('.ku-olv'), banner: q('.ku-banner'), teljel: q('.ku-teljel'),
      gyors: q('.k5-hud-gyors'), kezben: q('.k5-kezben'), kezbenN: q('.k5-kezben-n'), felirat: q('.k5-felirat'), radio: q('.k5-radio span'), pecset: q('.k5-hat-pecset'), het: q('.k5-het'),
      tdNap: q('.k5-td-nap'), tdCel: q('.k5-td-cel'), tdMa: q('.k5-td-ma'), ma: q('.k5-ma b'), maAl: q('.k5-ma em'), teendo: q('.k5-teendo') };
    this._napjelElozo = null;
    this.mini = null; this.forras = null; this.maNap = null; this.maKezdo = 0;
  }
  update(S, dt) {
    super.update(S, dt);
    // a napjel ikont a régi kód cseréli; a nap nevét (hétfő…) mi tesszük hozzá a kijelzőhöz
    const nap = S.ido.nap, het = ['HÉT', 'KED', 'SZE', 'CSÜ', 'PÉN', 'SZO', 'VAS'][(nap - 1) % 7];
    const t = `${het} ${nap}.`;
    if (this.$.nap.textContent !== t) this.$.nap.textContent = t;
    const fok = +this.$.gyanu.dataset.fok;
    const p = ['', '', 'FIGYELMEZTETÉS', 'MEGFIGYELÉS ALATT', 'ELJÁRÁS INDULT'][fok] || '';
    if (this.$.pecset.textContent !== p) { this.$.pecset.textContent = p; this.$.pecset.classList.toggle('lat', !!p); }
    this._het(S.het, S.ido.perc, S.ido.nap);
    this._teendok(S);
    this._mai(S);
    this.mini?.frissit(S, dt, !this.el.classList.contains('halvany'));
  }
  /** A jatek.js köti be: a minitérkép és a teendőlista forrása (a játékos helye, iránya, a mostani cél, a pálya felülete). */
  minimapBekot(forras) {
    this.forras = forras;
    if (!this.mini) this.mini = new Minimap(this.el, forras);
  }
  /** Ma keresett / költött pénz: a három vagyon (zseb, számla, dunyha) összegének változása a nap kezdete óta. */
  _mai(S) {
    const ossz = S.penz.kp + S.penz.szamla + S.penz.dunyha;
    if (this.maNap !== S.ido.nap) { this.maNap = S.ido.nap; this.maKezdo = ossz; }
    const d = Math.round(ossz - this.maKezdo);
    const t = (d > 0 ? '+' : d < 0 ? '−' : '±') + ftE(Math.abs(d));
    if (this.$.ma.textContent !== t) { this.$.ma.textContent = t; this.$.ma.parentElement.dataset.elojel = d > 0 ? 'p' : d < 0 ? 'm' : ''; }
    const eladva = (S.rendelesek || []).filter(r => r.allapot === 'elfogadva').length;
    const al = eladva ? `${eladva} vállalt rendelés vár` : '';
    if (this.$.maAl.textContent !== al) this.$.maAl.textContent = al;
  }
  /** Teendők (bal fent): a mostani cél távolsággal, a mai vállalt rendelések időablakkal, a hét célja egy sorban. */
  _teendok(S) {
    const $ = this.$, most = S.ido.perc;
    const nap = S.ido.nap, hn = ['hétfő', 'kedd', 'szerda', 'csütörtök', 'péntek', 'szombat', 'vasárnap'][(nap - 1) % 7];
    const nt = `${nap}. nap · ${hn}`; if ($.tdNap.textContent !== nt) $.tdNap.textContent = nt;
    // a cél
    const cel = this.forras?.cel?.() || null;
    if (cel) {
      const p = this.forras.poz();
      const tav = cel.x != null ? Math.round(Math.hypot(cel.x - p[0], cel.z - p[1])) : null;
      const tt = tav == null ? '' : tav > 999 ? (tav / 1000).toFixed(1).replace('.', ',') + ' km' : tav + ' m';
      const k = [cel.cim, cel.szoveg, tt, !!cel.uldoz].join('|');
      if (this._celK !== k) {
        this._celK = k;
        $.tdCel.querySelector('b').textContent = cel.cim || 'Cél';
        $.tdCel.querySelector('span').textContent = cel.szoveg || '';
        $.tdCel.querySelector('em').textContent = tt;
        $.tdCel.classList.toggle('uldoz', !!cel.uldoz);
      }
      if ($.tdCel.hidden) $.tdCel.hidden = false;
    } else if (!$.tdCel.hidden) { $.tdCel.hidden = true; this._celK = null; }
    // a mai (vállalt) rendelések: a legkorábban lejáró elöl, legfeljebb három; az új rendelés csak egy számlálósor
    const p = this.forras?.poz?.() || this.ui.jatekosPos(S);
    const vall = (S.rendelesek || []).filter(r => r.allapot === 'elfogadva').sort((a, b) => a.ablak[1] - b.ablak[1]);
    const uj = (S.rendelesek || []).filter(r => r.allapot === 'uj').length;
    const tavSz = pos => { if (!pos) return ''; const d = Math.round(Math.hypot(pos[0] - p[0], pos[1] - p[1]) / 10) * 10; return d > 999 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : d + ' m'; };
    const sorok = vall.slice(0, 3).map(r => {
      const nyitva = most >= r.ablak[0], hatra = r.ablak[1] - most;
      const mikor = nyitva ? (hatra < 60 ? `még ${Math.max(0, Math.round(hatra))} perc` : `${oraSz(r.ablak[1])}-ig`) : `${oraSz(r.ablak[0])}-tól`;
      const tetel = r.l ? `${String(r.l).replace('.', ',')} l ${r.gyumolcs || ''}`.trim() : '';
      return `<div class="k5-td-sor${nyitva ? ' nyitva' : ''}${nyitva && hatra < 60 ? ' surgos' : ''}"><i></i><span>${esc(String(r.nev || '').split(',')[0])}${tetel ? ` · ${esc(tetel)}` : ''}</span><small>${esc(mikor)}${r.ar ? ` · ${ftE(r.ar)}` : ''}</small><em>${tavSz(r.pos)}</em></div>`;
    });
    if (vall.length > 3) sorok.push(`<div class="k5-td-tobb">+${vall.length - 3} további vállalt rendelés</div>`);
    if (uj) sorok.push(`<div class="k5-td-sor uj"><i></i><span>${uj} új rendelés vár válaszra</span><small>Üzenetek</small><em></em></div>`);
    const html = sorok.length ? `<div class="k5-td-cim">RENDELÉSEK</div>${sorok.join('')}` : '';
    if (this._maHtml !== html) { this._maHtml = html; $.tdMa.innerHTML = html; }
  }
  /** A hét célja: nagyapa füzetének lapja bal fent (hét név, pipa, ami hiányzik, mennyi idő van). */
  _het(H, most, maNap) {
    const el = this.$.het;
    // a lezárt lap a lezárás napján még látszik, másnaptól eltűnik
    if (!H || (H.allapot !== 'fut' && maNap > H.zarNap)) { if (!el.hidden) el.hidden = true; return; }
    const lit = l => String(l).replace('.', ',');
    const p = H.hatraPerc, nap = Math.floor(p / 1440), ora = Math.floor((p % 1440) / 60);
    const ido = H.allapot === 'kesz' ? 'KÉSZ' : H.allapot === 'zarva' ? 'LEJÁRT' : nap ? `MÉG ${nap} NAP ${ora} ÓRA` : `MÉG ${ora} ÓRA`;
    // a teljes lista a telefon Füzet appjában van; itt egy sor: hány pipa, mennyi hiányzik, mennyi idő van, és ki a következő
    const kov = H.tetelek.find(t => t.allapot !== 'kesz' && t.allapot !== 'elmaradt' && t.ablak && most >= t.ablak[0] - 30 && most <= t.ablak[1])
      || H.tetelek.find(t => t.allapot !== 'kesz' && t.allapot !== 'elmaradt');
    const html = `<div class="k5-het-fej"><b>A HÉT CÉLJA</b><span>${H.kesz}/${H.osszes}</span><em>${ido}</em></div>
      <div class="k5-het-sav"><i style="width:${Math.round(H.kesz / Math.max(1, H.osszes) * 100)}%"></i></div>
      ${H.allapot === 'fut' && kov ? `<div class="k5-het-kov">${kov.ablak && most >= kov.ablak[0] - 30 && most <= kov.ablak[1] ? '<b>MOST</b> ' : 'Következő: '}${esc(kov.nev)} · ${lit(kov.l)} l ${esc(kov.gyumolcs)}${H.hianyL > 0 ? ` <small>· hiányzik ${lit(H.hianyL)} l</small>` : ''}</div>` : ''}`;
    if (this._hetHtml !== html) { this._hetHtml = html; el.innerHTML = html; }
    if (el.hidden) el.hidden = false;
    el.classList.toggle('kesz', H.allapot === 'kesz'); el.classList.toggle('zarva', H.allapot === 'zarva');
  }
  /** A hét célja: események (sim/hetcel.js). */
  hetEsemeny(e) {
    const t = (cim, szov, ms = 6500) => this.toast(`${ikon('fuzet', 'ku-t-ik')}<div><div class="ku-t-cim">${esc(cim)}</div><div class="ku-t-szov">${esc(szov)}</div></div>`, 'kuld', ms);
    if (e.mit === 'indul') t(e.cim, e.szoveg, 9000);
    else if (e.mit === 'kipipalva') t(`Kipipálva: ${e.nev}`, `A boríték a tiéd: ${ftE(e.boritek)}${e.raadas ? `, ráadás ${ftE(e.raadas)}` : ''}.`);
    else if (e.mit === 'kesz') { t('A hét célja: kész', e.szoveg, 10000); }
    else if (e.mit === 'zarva') t('Vasárnap este', e.szoveg, 10000);
  }
  /** v5-ben a Tab a körmenüé, a telefon az F. */
  toast(html, cls, ms) { return super.toast(String(html).replace(/<kbd>Tab<\/kbd>/g, '<kbd>F</kbd>'), cls, ms); }
  /** A gyorssáv (1–6) és a kézben lévő tárgy. */
  gyorssav(v5) {
    const T = v5.T;
    // a 0. hely az üres kéz: mindig ott van, és világít, ha semmi sincs a kézben (0 / Tab-koppintás / görgő / LB / ←→)
    this.$.gyors.innerHTML = `<div class="k5-hgy k5-hgy-0${v5.kezben ? '' : ' ez'}" title="üres kéz"><i>0</i>${targyIkon('ures')}</div>` + v5.gyorssav.map((id, i) => {
      const db = id ? (T[id]?.mindig ? 1 : v5.taska.hany(id)) : 0;
      return `<div class="k5-hgy${id ? ' van' : ''}${id && !db ? ' nincs' : ''}${id && id === v5.kezben ? ' ez' : ''}"><i>${i + 1}</i>${id ? targyIkon(T[id].ikon) : ''}${db > 1 ? `<b>${db}</b>` : ''}</div>`;
    }).join('');
    const t = T[v5.kezben];
    this.$.kezbenN.textContent = t ? t.nev : 'üres kéz';
    this.$.kezben.classList.toggle('ures', !t);
    this.$.kezben.classList.remove('valt'); void this.$.kezben.offsetWidth; this.$.kezben.classList.add('valt');
  }
  /** Felirat (OML-féle „— …” sor középen lent). */
  felirat(szoveg, ms = 3800) {
    const f = this.$.felirat;
    f.textContent = szoveg ? '— ' + szoveg : '';
    f.classList.toggle('lat', !!szoveg);
    clearTimeout(this._ft); if (szoveg) this._ft = setTimeout(() => f.classList.remove('lat'), ms);
  }
  /** Rádió-sor az LCD-n (az E menet rádiója hívja: állomás + műsor). */
  radio(szoveg) {
    const r = this.$.radio; const t = (szoveg || 'RÁDIÓ KIKAPCSOLVA').toUpperCase();
    if (r.textContent === t) return;
    r.textContent = t; r.parentElement.classList.toggle('fut', t.length > 22);
    r.style.setProperty('--hossz', t.length);
  }
  /** Nyugta: a crafting és az eladás papírszelete (a toast-sorba kerül). */
  nyugta({ cim, sorok = [], osszeg, lab, cls = '' }, ms = 5200) {
    const vonal = Array.from({ length: 34 }, (_, i) => `<i style="width:${[1, 2, 1, 3, 1, 1, 2][(i * 7 + (cim?.length || 0)) % 7]}px"></i>`).join('');
    return this.toast(`<div class="k5-ny"><div class="k5-ny-cim">${esc(cim)}</div>${sorok.map(([a, b]) => `<div class="k5-ny-sor"><span>${esc(a)}</span><span>${esc(b ?? '')}</span></div>`).join('')}
      ${osszeg ? `<div class="k5-ny-ossz"><span>ÖSSZESEN</span><b>${esc(osszeg)}</b></div>` : ''}${lab ? `<div class="k5-ny-lab">${esc(lab)}</div>` : ''}<div class="k5-vonalkod">${vonal}</div></div>`, 'k5-nyugta ' + cls, ms);
  }
}
