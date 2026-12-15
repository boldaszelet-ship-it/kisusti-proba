// Kisüsti UI v5 — kontroller (Gamepad API, „standard” kiosztás): frame-enkénti lekérdezés → gomb-élek és karok.
// Gomb-nevek: A B X Y LB RB LT RT VIEW MENU LS RS FEL LE BAL JOBB. A karok holtjátékkal: bal [lx, ly], jobb [rx, ry].
const NEVEK = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'VIEW', 'MENU', 'LS', 'RS', 'FEL', 'LE', 'BAL', 'JOBB'];
const HOLT = 0.22;

/** Az utoljára használt eszköz: kontroller (true) vagy billentyű+egér (false). A gombfeliratok ehhez igazodnak;
 *  a body `pad-mod` osztályt kap. Valódi billentyű/egérgomb vagy nagyobb egérmozdulat visszavált. */
export const PAD = { mod: false, figyelok: new Set() };
export const padMod = () => PAD.mod;
export function padModAllit(b) {
  if (PAD.mod === b) return;
  PAD.mod = b; document.body?.classList.toggle('pad-mod', b);
  for (const f of PAD.figyelok) try { f(b); } catch (e) { console.error(e); }
}
if (typeof addEventListener === 'function') {
  addEventListener('keydown', e => { if (e.isTrusted) padModAllit(false); }, true);
  addEventListener('mousedown', e => { if (e.isTrusted) padModAllit(false); }, true);
  addEventListener('mousemove', e => { if (e.isTrusted && Math.abs(e.movementX) + Math.abs(e.movementY) > 12) padModAllit(false); }, true);
}

export class Kontroller {
  constructor() { this.elozo = {}; this.le = {}; this.bal = [0, 0]; this.jobb = [0, 0]; this.ravasz = [0, 0]; this.van = false; this._ism = {}; }
  /** Minden frame-ben egyszer. Visszaadja a frissen lenyomott / felengedett gombokat: {le: Set, fel: Set}. */
  lekerdez(dt = 1 / 60) {
    const lista = (navigator.getGamepads?.() || []).filter(Boolean);
    const g = lista.find(x => x.mapping === 'standard') || lista[0];
    const le = new Set(), fel = new Set();
    this.van = !!g;
    if (!g) { this.bal = [0, 0]; this.jobb = [0, 0]; this.ravasz = [0, 0]; return { le, fel }; }
    NEVEK.forEach((n, i) => {
      const b = g.buttons[i]; const most = !!b && (b.pressed || b.value > 0.5);
      if (most && !this.elozo[n]) le.add(n);
      if (!most && this.elozo[n]) fel.add(n);
      this.elozo[n] = most; this.le[n] = most;
    });
    const tengely = (x, y) => { const h = Math.hypot(x, y); if (h < HOLT) return [0, 0]; const k = (h - HOLT) / (1 - HOLT) / h; return [x * k, y * k]; };
    this.bal = tengely(g.axes[0] || 0, g.axes[1] || 0);
    this.jobb = tengely(g.axes[2] || 0, g.axes[3] || 0);
    const rv = i => { const b = g.buttons[i]; const v = b ? (b.value || (b.pressed ? 1 : 0)) : 0; return v < 0.06 ? 0 : Math.min(1, (v - 0.06) / 0.9); };
    this.ravasz = [rv(6), rv(7)];
    if (le.size || this.bal[0] || this.bal[1] || this.jobb[0] || this.jobb[1] || this.ravasz[0] || this.ravasz[1]) padModAllit(true);
    // menü-léptetés: a bal kar és a d-pad ismétléssel ad irányt (0,35 s után 9/s)
    for (const [irany, aktiv] of [['FEL', this.le.FEL || this.bal[1] < -0.6], ['LE', this.le.LE || this.bal[1] > 0.6], ['BAL', this.le.BAL || this.bal[0] < -0.6], ['JOBB', this.le.JOBB || this.bal[0] > 0.6]]) {
      const t = this._ism[irany];
      if (!aktiv) { this._ism[irany] = null; continue; }
      if (t == null) { this._ism[irany] = 0.35; le.add('N_' + irany); continue; }
      this._ism[irany] = t - dt;
      if (this._ism[irany] <= 0) { this._ism[irany] = 1 / 9; le.add('N_' + irany); }
    }
    return { le, fel };
  }
}
