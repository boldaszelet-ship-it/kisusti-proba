// Kisüsti UI — Építés (L): a lerakható termelőeszközök a feloldási ív sorrendjében (data/eszkozok.js). Ami zárva van, az
// lakattal és a feltételével látszik (mennyi hiányzik); ami nyitva, az megvehető; ami raktáron, az egy gombbal lerakható.
// A lerakás maga a 3D-ben megy (js/lerakas.js): a panel bezárul, és a szellemkép a nézést követi.
import { esc, ft } from './kozos.js';
import { vj, vjHtml, utana, sav, gomb } from './elemek.js';
import { ikon } from './ikonok.js';

const IKON = { palackozo: 'pohar', hordo: 'hordo', kever: 'csepp', pres: 'kosar', kad: 'hordo', ust2: 'csillag' };

export function epitesLap() {
  return {
    fajta: 'panel', cim: 'Építés', al: () => 'Termelőeszközök a tanyára · ahogy nő a biznisz, úgy nyílnak',
    lab: '<kbd>↑↓</kbd> választás <kbd>Enter</kbd> megveszem / lerakom <kbd>Esc</kbd> bezár · lerakott eszközön <kbd>L</kbd>: áthelyezés',
    html(ui) {
      const lista = ui.S.eszkozok || [];
      const sorok = lista.map(x => {
        let jobb, cls = '';
        if (!x.nyitva) {
          cls = 'zarva';
          jobb = `<div class="ep-feltetel">${ikon('lakat')} <span>Megnyílik: ${esc(x.feltetel)}${x.tartalek ? `<small>vagy ${esc(x.tartalek)}</small>` : ''}</span></div>${sav(x.haladas)}`;
        } else if (x.raktar > 0) jobb = gomb('lerak', x.id, `Lerakom <small>(${x.raktar} raktáron)</small>`, 'fo');
        else if (x.megveheto) jobb = gomb('vesz', x.id, x.ar ? `Megveszem: ${ft(x.ar)}` : 'Elhozom (ingyen)', 'fo', ui.S.penz.kp + ui.S.penz.szamla >= x.ar ? '' : 'disabled');
        else jobb = `<div class="ep-kesz">Mind áll (${x.lerakva}/${x.max})</div>`;
        return `<div class="ep-sor ${cls}"><div class="ep-ikon">${ikon(IKON[x.id] || 'hordo')}</div>
          <div class="ep-test"><b>${esc(x.nev)}</b><small>${esc(x.hatas)}</small>${x.lerakva ? `<em>${x.lerakva} lerakva</em>` : ''}</div>
          <div class="ep-jobb">${jobb}</div></div>`;
      }).join('');
      return `<div class="ep-lista">${sorok}</div>${vjHtml(this)}`;
    },
    act(a, v, ui) {
      const E = ui.E;
      if (a === 'lerak') { ui.lerakIndit?.(v); return; }
      if (a === 'vesz') return utana(E.eszkozVesz(v), r => { vj(this, r, 'Megvan. Most rakd le.'); if (r.ok) { ui.hang?.('hordo'); ui.S = E.state; ui.lerakIndit?.(v); } });
    },
  };
}
