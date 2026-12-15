// Kisüsti — kontroller a játékmenetben (Gamepad API, „standard” kiosztás). A ui/v5/bemenet.js Kontroller-ét kérdezi le
// (saját példány, saját gomb-élek), és a helyzet szerint a meglévő bemenetre fordítja: a Bemenet virtuális billentyűire
// (padTart), analóg értékeire (bemenet.pad), az egér-elmozdulásra (kamera), vagy szintetikus billentyűeseményre (menük).
//
//   gyalog  bal kar mozgás (analóg) · jobb kar kamera · A ugrás · X használ/beszél (E) · RB másodlagos (R)
//           L3 futás (kapcsoló, megállva elenged) · R3 nézet (V) · RT a kézben tartott tárgy · ↑ telefon · ↓ birodalom · ☰ szünet
//           a v5-ös UI sajátjai: LT nyomva emote-kerék (js/emote/) · LB nyomva körmenü (elengedve kézbe, közben lassított idő;
//           nyitva X = üres kéz) · LB koppintás elrak / vissza · ⧉ leltár · Y receptfüzet · ←/→ gyorssáv, benne az üres kézzel
//   alku    (vevő mellett) ←/→ ár (Z/X), a gyorssáv helyett
//   jármű   RT gáz · LT fék/hátra (analóg) · bal kar kormány · jobb kar kamera · A kézifék · X kiszáll · R3 kamera (C)
//           L3 sprint · RB rádió · ←/→ állomás · ↓ csengő · ↑ telefon · ☰ szünet
//   üst     bal kar / ↑↓ tűz (W/S) · A vágás · Y tűz eloltása (Q) · X vagy B vissza (E)
//   ui.js   (telefon, szünet, panelek) ✚/bal kar léptet · A választ · B vissza · X bezár (E) · ☰ vissza · jobb kar görget
//   DOM     (kezdőkép, karakteralkotó, busz, jelenet-döntés, bolt/birodalom-lap, közös játék) térbeli fókusz · A kattint · B vissza
//   zárolt  (intró, jelenet) A = Enter (tartva: átugrás)
// Gombfeliratok: kontroller-módban (body.pad-mod) minden <kbd> a helyzet szerinti kontrollergombot mutatja; az eredeti
// felirat a data-bill-ben marad, billentyűre váltva visszaáll. A v5 körmenü/leltár/receptfüzet maga rajzolja a sajátját.
import { Kontroller, PAD } from './ui/v5/bemenet.js';

const NEZ_SEB = 2.7;      // rad/s teljes kitérésnél (jobb kar); a beállított egérérzékenység (jatekos.erz) szorozza
const NEZ_FUGG = 0.62;    // függőleges arány
const GORBE = 1.7;        // válaszgörbe: kis kitérésnél finom célzás
const ALAP_ERZ = 0.0022;  // a Jatekos alap egérérzékenysége (rad/px): ezzel lesz a kar-elmozdulás „pixel”
const FOKUSZ = 'button:not([disabled]), [tabindex]:not([tabindex="-1"]), a[href], input:not([type=hidden]), select';

// billentyű-felirat → kontroller-felirat (közös, majd helyzet szerint felülírva)
const FELIRAT = {
  E: 'X', e: 'X', Space: 'A', SPACE: 'A', Enter: 'A', Esc: 'B', Escape: 'B', Backspace: 'B', Tab: 'LB', G: 'LT', F: '↑', I: '⧉',
  R: 'RB', B: '↓', V: 'R3', C: 'Y', Q: 'Y', Shift: 'L3', 'Shift+E': 'L3+X', WASD: 'bal kar', 'W/S': '↑↓', W: '↑', S: '↓',
  Z: '←', X: '→', '↑↓←→': '✚', '↑↓': '✚', '←→': '←→', 'jobb klikk': 'B', 'bal klikk': 'RT', 'görgő': 'RB', 'egér': 'jobb kar',
};
const FELIRAT_HELYZET = {
  gyalog: { Esc: '☰', Escape: '☰' },
  alku: { Esc: '☰', Escape: '☰' },
  jarmu: { W: 'RT', S: 'LT', A: 'bal kar', D: 'bal kar', 'W/S': 'RT/LT', C: 'R3', ',': '←', '.': '→', B: '↓', Esc: '☰', Escape: '☰' },
};
const SAJAT_FELIRAT = '.k5-kor, .k5-leltar, .k5-craft, .ku-irany';   // a v5 nézetei maguk váltanak

const gorbe = v => Math.sign(v) * Math.abs(v) ** GORBE;
const lathato = el => !!el && el.offsetParent !== null && getComputedStyle(el).visibility !== 'hidden';

export class KontrollerJatek {
  /** J: a játék állapota (jatek.js); o: { bemenet, jatekos, jarmuvek, I, hasznal() }. */
  constructor(J, o) {
    this.J = J; this.o = o; this.K = new Kontroller();
    this.helyzet = null; this.futas = false; this.allT = 0; this.enterLe = false;
    this._tartott = new Set();
    // gombfeliratok: módváltáskor és új <kbd> megjelenésekor
    PAD.figyelok.add(() => this.feliratok());
    const kbdValtozas = x => x.target.nodeName === 'KBD' || x.target.parentElement?.nodeName === 'KBD' || [...x.addedNodes].some(n => n.nodeName === 'KBD' || n.querySelector?.('kbd'));
    this._mo = new MutationObserver(m => { if (PAD.mod && m.some(kbdValtozas)) this.feliratok(); });
    if (document.body) this._mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    addEventListener('focusout', e => e.target?.classList?.remove('pad-fokusz'));
  }

  /** Hol tart a játék: ebből jön a kiosztás. */
  _helyzet() {
    const J = this.J, { jarmuvek, I } = this.o, ui = J.ui;
    if (J.mod === 'alkoto') return ['dom', document.getElementById('alkoto')];
    if (J.mod === 'start') {
      const coop = document.getElementById('coop');
      if (coop && !coop.hidden && lathato(coop)) return ['dom', coop];
      return ['dom', document.querySelector('#start .gombok')];
    }
    if (J.mod === 'intro') return ['zarolt'];   // intró: A nyomva = Enter tartva (átugrás)
    if (J.mod !== 'jatek') return ['semmi'];
    if (ui?.modal) return ['ui'];
    const v5 = ui?.v5;
    if (v5 && (v5.nyitva('kormenu') || v5.nyitva('leltar') || v5.nyitva('craft'))) return ['v5'];
    if (v5?.nyitva('lap')) return ['dom', [...document.querySelectorAll('.k5-lap')].find(x => !x.hidden)];
    const busz = document.getElementById('busz');
    if (J.buszNyitva && busz?.classList.contains('be')) return ['dom', busz];
    const valasz = document.querySelector('.tt-valasz.be');
    if (valasz && lathato(valasz)) return ['dom', valasz];
    if (I.ust) return ['ust'];
    if (jarmuvek.vezet) return ['jarmu'];
    if (J.zarolva || J.buszNyitva) return ['zarolt'];
    return [J.alkuItt ? 'alku' : 'gyalog'];
  }

  /** A v5 UI ezt kérdezi, mielőtt a saját „üresjárati” gombjait (LB, ⧉, Y, ←/→) kezelné. */
  v5Jatek() { const h = this.helyzet; return h === 'gyalog' || h === 'alku' ? h : 'tilt'; }

  /** Frame-enként, a step előtt (valós dt). */
  frissit(dt) {
    const { bemenet: B } = this.o, K = this.K, { le, fel } = K.lekerdez(dt);
    const [h, kont] = this._helyzet();
    if (h !== this.helyzet || kont !== this.kont) {
      this.helyzet = h; this.kont = kont;
      this._elenged();
      // a váltáskor még nyomott gombok csak felengedés után élnek újra (beszálló X ne szálljon ki rögtön)
      this._blokk = new Set(Object.keys(K.le).filter(n => K.le[n]));
      if (PAD.mod) this.feliratok();
      if (h === 'dom' && PAD.mod) this._domFokusz(kont, null);
    }
    B.pad.mozgas = [0, 0]; B.pad.gaz = 0; B.pad.korm = 0;
    if (!K.van) { this._elenged(); return; }
    for (const n of this._blokk || []) if (!K.le[n]) this._blokk.delete(n);
    for (const n of this._blokk || []) le.delete(n);
    const G = n => !!K.le[n] && !this._blokk?.has(n);
    for (const g of le) B.pad.le.add(g);
    const tart = (code, b) => { B.padTart(code, b); if (b) this._tartott.add(code); else this._tartott.delete(code); };
    const nez = () => {
      const [rx, ry] = K.jobb, sk = NEZ_SEB * dt / ALAP_ERZ;
      B.dx += gorbe(rx) * sk; B.dy += gorbe(ry) * sk * NEZ_FUGG;
    };
    const menuGombok = () => { if (le.has('MENU') && this.J.ui && !this.J.ui.isOpen()) this.J.ui.open('szunet');   // a játék Esc-je a pointer lockot engedi; a szünet a lock elvesztésén nyílik
      if (le.has('FEL')) this.billKuld('f', 'KeyF'); };

    if (h === 'gyalog' || h === 'alku') {
      const [mx, my] = K.bal, m = Math.hypot(mx, my);
      B.pad.mozgas = [mx, my];
      // virtuális WASD (a tutorial és a lépéshang ezt nézi; a Jatekos az analóg értéket használja)
      tart('KeyW', my < -0.5); tart('KeyS', my > 0.5); tart('KeyA', mx < -0.5); tart('KeyD', mx > 0.5);
      if (le.has('LS')) this.futas = !this.futas;
      if (m < 0.2) { this.allT += dt; if (this.allT > 0.35) this.futas = false; } else this.allT = 0;
      tart('ShiftLeft', this.futas);
      nez();
      tart('Space', G('A')); tart('KeyE', G('X')); tart('KeyR', G('RB')); tart('KeyV', G('RS'));
      if (h === 'alku') { tart('KeyZ', G('BAL')); tart('KeyX', G('JOBB')); }
      if (K.ravasz[1] > 0.5 && !this._rt) this.o.hasznal?.();
      this._rt = K.ravasz[1] > 0.5;
      this.J.fegyver?.celoz(K.ravasz[0] > 0.5, 'pad');   // fegyver kézben: LT céloz (RT lő, RB = R újratölt)
      if (le.has('LE')) this.billKuld('b', 'KeyB');
      menuGombok();
      return;
    }
    if (h === 'jarmu') {
      B.pad.gaz = K.ravasz[1] - K.ravasz[0];
      B.pad.korm = -K.bal[0];
      nez();
      tart('Space', G('A')); tart('KeyE', G('X')); tart('KeyR', G('RB')); tart('KeyC', G('RS'));
      tart('ShiftLeft', G('LS')); tart('Comma', G('BAL')); tart('Period', G('JOBB')); tart('KeyB', G('LE'));
      menuGombok();
      return;
    }
    if (h === 'ust') {
      tart('KeyW', K.bal[1] < -0.4 || G('FEL')); tart('KeyS', K.bal[1] > 0.4 || G('LE'));
      tart('Space', G('A')); tart('KeyQ', G('Y')); tart('KeyE', G('X') || G('B'));
      if (le.has('MENU')) this.billKuld('Escape');
      return;
    }
    this._elenged(false);
    if (h === 'ui') {
      for (const [n, k] of [['N_FEL', 'ArrowUp'], ['N_LE', 'ArrowDown'], ['N_BAL', 'ArrowLeft'], ['N_JOBB', 'ArrowRight']]) if (le.has(n)) this.billKuld(k);
      if (le.has('A')) {
        const m = this.J.ui.modal, f = document.activeElement;
        if (f && m?.el.contains(f) && f.matches('button, [data-a]') && !f.dataset.st) f.click(); else this.billKuld('Enter');
      }
      if (le.has('B') || le.has('MENU')) this.billKuld('Escape');
      if (le.has('X')) this.billKuld('e', 'KeyE');
      if (le.has('FEL') && this.J.ui.modal?.fajta === 'telefon' && !this._fokuszVan()) this.billKuld('f', 'KeyF');
      // jobb kar: a hosszú lap görgetése (pl. Irányítás), ahol a fókusz nem viszi le
      const ry = this.K.jobb[1];
      if (ry) { const g = [...(this.J.ui.modal?.el?.querySelectorAll('.ku-gorget') || [])].find(e => e.scrollHeight > e.clientHeight + 2); if (g) g.scrollTop += gorbe(ry) * 1100 * dt; }
      return;
    }
    if (h === 'dom') {
      if (!kont) return;
      for (const [n, ir] of [['N_FEL', 'up'], ['N_LE', 'down'], ['N_BAL', 'left'], ['N_JOBB', 'right']]) if (le.has(n)) this._domFokusz(kont, ir);
      if (le.has('A')) { const f = document.activeElement; if (f && kont.contains(f) && f.matches(FOKUSZ)) f.click(); else this._domFokusz(kont, null); }
      if (le.has('B')) {
        const vissza = kont.querySelector('#alkoto-vissza, #coop-vissza');
        if (vissza && lathato(vissza)) vissza.click(); else this.billKuld('Escape');
      }
      return;
    }
    if (h === 'zarolt') {
      if (G('A') && !this.enterLe) { this.enterLe = true; this.billKuld('Enter', 'Enter', 'keydown'); }
      if (!G('A') && this.enterLe) { this.enterLe = false; this.billKuld('Enter', 'Enter', 'keyup'); }
      if (le.has('MENU')) this.billKuld('Escape');
    }
  }
  _fokuszVan() { const f = document.activeElement; return f && f !== document.body && this.J.ui.modal?.el.contains(f); }
  /** Helyzetváltáskor a tartott virtuális gombok elengedése (ne ragadjon be a gáz vagy a futás). */
  _elenged(enterIs = true) {
    const B = this.o.bemenet;
    for (const c of this._tartott) B.padTart(c, false);
    this._tartott.clear(); this.futas = false; this._rt = false;
    if (enterIs && this.enterLe) { this.enterLe = false; this.billKuld('Enter', 'Enter', 'keyup'); }
  }
  /** Szintetikus billentyű (a menük a meglévő billentyűkezelőiket kapják). tipus: 'mindketto' | 'keydown' | 'keyup'. */
  billKuld(key, code = key, tipus = 'mindketto') {
    const cel = document.activeElement && document.activeElement !== document.body ? document.activeElement : document.body;
    const ev = t => cel.dispatchEvent(new KeyboardEvent(t, { key, code, bubbles: true, cancelable: true }));
    if (tipus !== 'keyup') ev('keydown');
    if (tipus !== 'keydown') ev('keyup');
  }
  /** Térbeli fókuszléptetés egy DOM-konténerben (irány null: az első / a már fókuszban lévő). */
  _domFokusz(kont, irany) {
    if (!kont) return;
    const els = [...kont.querySelectorAll(FOKUSZ)].filter(lathato);
    if (!els.length) return;
    const f = document.activeElement;
    let cel = null;
    if (!f || !els.includes(f)) cel = els.find(x => x.id === 'alkoto-indul') || els[0];
    else if (irany) {
      const r0 = f.getBoundingClientRect(), cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2;
      const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[irany];
      let bs = Infinity;
      for (const x of els) {
        if (x === f) continue;
        const r = x.getBoundingClientRect(), vx = r.left + r.width / 2 - cx, vy = r.top + r.height / 2 - cy;
        const fo = dx ? vx * dx : vy * dy;
        if (fo <= 2) continue;
        const s = fo + Math.abs(dx ? vy : vx) * 2.2;
        if (s < bs) { bs = s; cel = x; }
      }
      if (!cel && dy) { const i = els.indexOf(f); cel = els[(i + dy + els.length) % els.length]; }
    } else cel = f;
    if (!cel) return;
    if (cel !== f) { f?.classList?.remove('pad-fokusz'); cel.focus({ preventScroll: true }); cel.scrollIntoView?.({ block: 'nearest' }); this.J.ui?.hang?.('ui_click', { pitch: 1.6, vol: 0.35 }); }
    cel.classList.add('pad-fokusz');
  }

  /** Folyó szövegbe írt billentyűnév (üst-tippek): kontroller-módban a gomb neve. */
  szoveg(t) { return PAD.mod ? t.replace(/\bSPACE\b/g, 'A').replace(/: W\b/g, ': ↑').replace(/: S\b/g, ': ↓').replace(/\. S$/, '. ↓') : t; }

  /** Minden <kbd> felirata a mód és a helyzet szerint. */
  feliratok() {
    const pad = PAD.mod, tabla = { ...FELIRAT, ...(FELIRAT_HELYZET[this.helyzet] || {}) };
    this._mo.disconnect();
    for (const k of document.querySelectorAll('kbd')) {
      if (k.closest(SAJAT_FELIRAT)) continue;
      const most = k.textContent;
      if (k.dataset.pad != null && most !== k.dataset.pad) { delete k.dataset.pad; delete k.dataset.bill; }   // az app átírta
      if (pad) {
        const eredeti = k.dataset.bill ?? most, uj = tabla[eredeti.trim()];
        if (uj == null) continue;
        k.dataset.bill = eredeti; k.dataset.pad = uj; k.classList.add('k-pad');
        if (most !== uj) k.textContent = uj;
      } else if (k.dataset.bill != null) {
        k.textContent = k.dataset.bill; delete k.dataset.bill; delete k.dataset.pad; k.classList.remove('k-pad');
      }
    }
    if (document.body) this._mo.observe(document.body, { childList: true, subtree: true, characterData: true });
  }
}
