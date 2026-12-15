// Kisüsti v5 — karakteralkotó a játékosnak (TERV-v5: 5 bőrszín-árnyalat + arc/haj/ruha).
//
//   import { ALKOTO_ALAP, jatekosSpec, alkotoPanel, BORSZIN5 } from './js/szereplok/alkoto.js';
//   let v = { ...ALKOTO_ALAP };                         // a játékos választása (mentésbe ez kerül, JSON)
//   const sz = szereplo(jatekosSpec(v));                // a figura
//   alkotoPanel(dobozElem, v, uj => { v = uj; ... });   // egyszerű DOM-panel (a C menet átstílusozhatja)
//   sim.jatekos.borIndex = v.bor;                       // 0–4 → a D menet hatósági szorzója (BEKOTES.md)
//
// A bőrszín SEMMI mást nem változtat a figurán (arc, alkat, ruha ugyanaz) — csak a színt; a játékmenet-hatást a sim
// kezeli, kizárólag a hatóságok felől (TERV-v5 „Bőrszín”).
import { BORSZIN5, HAJAK, HAJSZIN, RUHAK } from './katalogus.js';
import { KIVALTSAG_UI as KU } from '../../data/gazdasag.js';
export { BORSZIN5 };

/** A választható értékek (felirat → érték). A sorrend a panel sorrendje. */
export const ALKOTO_OPCIOK = {
  nem: [['férfi', 'f'], ['nő', 'n']],
  kor: [['fiatal', 'fiatal'], ['középkorú', 'kozep'], ['idős', 'idos']],
  alkat: [['vékony', 'vekony'], ['átlagos', 'atlag'], ['testes', 'testes'], ['pocakos', 'pocakos']],
  haj: { f: [['rövid', 'rovid'], ['oldalt fésült', 'oldalt'], ['göndör', 'gondor'], ['tüskés', 'tuskes'], ['szakállas', 'hosszu_szakall'], ['ősz szakáll', 'osz_szakall']],
         n: [['hosszú', 'hosszu'], ['félhosszú', 'felhosszu'], ['konty', 'konty'], ['bubi', 'bubi'], ['barna hosszú', 'barna_hosszu'], ['rövid', 'rovid']] },
  hajszin: Object.entries({ fekete: 'fekete', barna: 'barna', gesztenye: 'gesztenye', szőke: 'szoke', vörös: 'voros', őszes: 'oszes', ősz: 'osz' }),
  bajusz: [['nincs', ''], ['kefe', 'kefe'], ['konya', 'konya']],
  szemuveg: [['nincs', false], ['van', true]],
  kalap: [['nincs', ''], ['svájcisapka', 'svajci'], ['baseballsapka', 'baseball'], ['kalap', 'kalap']],
  ruha: { f: [['mackó + trikó', 'macko'], ['melegítő', 'melegito'], ['flanel munkásruha', 'flanel'], ['kantáros', 'kantaros'], ['ing', 'ing'], ['pulóver', 'pulover'], ['öltöny', 'oltony']],
          n: [['otthonka', 'otthonka'], ['mackó', 'macko'], ['ruha', 'ruha'], ['póló', 'polo'], ['munkásruha', 'munkas'], ['kosztüm', 'kosztum']] },
  felso: [0x1f2a44, 0x5a2230, 0x8a6a4a, 0x6b7a5a, 0x9a3a2e, 0xe4ddcc, 0x5d7aa0, 0x2e2e32],
  also: [0x26314a, 0x5a2230, 0x3d4f66, 0x4a4038, 0x2a2e36, 0x52564a],
};

export const ALKOTO_ALAP = { kivaltsag: false, nem: 'f', kor: 'kozep', alkat: 'atlag', bor: 1, haj: 'rovid', hajszin: 'barna', bajusz: '', szemuveg: false, kalap: '', ruha: 'macko', felso: 0xe4ddcc, also: 0x26314a };

/** A választás → szereplo()-leírás. Ismeretlen/hiányzó mező: az alap. A nemhez nem illő haj/ruha az első lehetőség. */
export function jatekosSpec(be = {}) {
  const v = { ...ALKOTO_ALAP, ...be };
  const nem = v.nem === 'n' ? 'n' : 'f';
  const haj = HAJAK[nem][v.haj] ? v.haj : ALKOTO_OPCIOK.haj[nem][0][1];
  const ruha = RUHAK[nem][v.ruha] ? v.ruha : ALKOTO_OPCIOK.ruha[nem][0][1];
  const bor = BORSZIN5[Math.max(0, Math.min(4, v.bor | 0))];
  return {
    nev: 'jatekos', nem, kor: v.kor, alkat: v.alkat, haj, ruha,
    bajusz: nem === 'f' && v.bajusz ? v.bajusz : undefined,
    kalap: v.kalap || undefined, szemuveg: !!v.szemuveg, seed: 4242,
    // a pír (orr, arc) a bőrszínhez arányos marad — sötét bőrön is látszik, de nem „festék”
    szinek: { bor: bor.hex, haj: HAJSZIN[v.hajszin] ?? HAJSZIN.barna, felso: v.felso, also: v.also, kalap: 0x2a2826, kalap2: 0x1c1a16 },
    borIndex: bor.id,
  };
}

/** Egyszerű DOM-panel: gombsorok minden opcióhoz, bőrszín-korongok. onChange(új választás) minden kattintásra. */
export function alkotoPanel(el, kezdo, onChange) {
  let v = { ...ALKOTO_ALAP, ...kezdo };
  const rajzol = () => {
    el.innerHTML = '';
    el.classList.add('alkoto');
    const sor = (cim, elemek) => {
      const d = document.createElement('div'); d.className = 'alkoto-sor';
      const c = document.createElement('span'); c.className = 'alkoto-cim'; c.textContent = cim; d.appendChild(c);
      for (const e of elemek) d.appendChild(e);
      el.appendChild(d);
    };
    const gomb = (felirat, mezo, ertek) => {
      const b = document.createElement('button'); b.textContent = felirat; b.dataset.mezo = mezo;
      if (v[mezo] === ertek) b.className = 'on';
      b.onclick = () => { v = { ...v, [mezo]: ertek }; if (mezo === 'nem') { v.haj = ALKOTO_OPCIOK.haj[ertek][0][1]; v.ruha = ALKOTO_OPCIOK.ruha[ertek][0][1]; v.bajusz = ''; } rajzol(); onChange({ ...v }); };
      return b;
    };
    // Nehézségválasztó (D-topshelf-20261118-02): a bőrszín-csúszka nem kötelező, alapból ki. Bekapcsolva a csúszka
    // ugyanazt a bőrszínt állítja, mint a korongok, és a sim-ben KIZÁRÓLAG az intézmények bánásmódját (hatosag.js).
    const nehezseg = () => {
      const d = document.createElement('div'); d.className = 'alkoto-sor alkoto-nehezseg' + (v.kivaltsag ? ' be' : '');
      const c = document.createElement('span'); c.className = 'alkoto-cim'; c.textContent = KU.cim; d.appendChild(c);
      const k = document.createElement('label'); k.className = 'alkoto-kapcs';
      const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = !!v.kivaltsag; cb.dataset.mezo = 'kivaltsag';
      cb.onchange = () => { v = { ...v, kivaltsag: cb.checked }; rajzol(); onChange({ ...v }); };
      k.append(cb, document.createTextNode(' ' + KU.kapcsolo)); d.appendChild(k);
      const tovabb = document.createElement('div'); tovabb.className = 'alkoto-csuszka';
      if (v.kivaltsag) {
        const r = document.createElement('input'); r.type = 'range'; r.min = 0; r.max = 4; r.step = 1; r.value = v.bor | 0; r.dataset.mezo = 'bor';
        r.setAttribute('aria-label', KU.kapcsolo);
        r.style.background = `linear-gradient(90deg, ${BORSZIN5.map(b => '#' + b.hex.toString(16).padStart(6, '0')).join(', ')})`;
        r.oninput = () => { v = { ...v, bor: +r.value }; onChange({ ...v }); el.querySelectorAll('button.korong[data-mezo="bor"]').forEach((b, i) => b.classList.toggle('on', i === +r.value)); };
        r.onchange = () => rajzol();
        const vg = document.createElement('div'); vg.className = 'alkoto-vegek';
        vg.innerHTML = `<span>${KU.vegek[0]}</span><span>${KU.vegek[1]}</span>`;
        tovabb.append(r, vg);
      }
      const p = document.createElement('p'); p.className = 'alkoto-kisero'; p.textContent = v.kivaltsag ? KU.kisero : KU.kiSzoveg;
      tovabb.appendChild(p); d.appendChild(tovabb);
      el.appendChild(d);
    };
    const korong = (hex, mezo, ertek, cim) => {
      const b = document.createElement('button'); b.className = 'korong' + (v[mezo] === ertek ? ' on' : ''); b.title = cim || '';
      b.style.background = '#' + hex.toString(16).padStart(6, '0'); b.dataset.mezo = mezo;
      b.onclick = () => { v = { ...v, [mezo]: ertek }; rajzol(); onChange({ ...v }); };
      return b;
    };
    nehezseg();
    sor('bőrszín', BORSZIN5.map(b => korong(b.hex, 'bor', b.id, b.nev)));
    for (const k of ['nem', 'kor', 'alkat']) sor(k, ALKOTO_OPCIOK[k].map(([f, e]) => gomb(f, k, e)));
    sor('haj', ALKOTO_OPCIOK.haj[v.nem].map(([f, e]) => gomb(f, 'haj', e)));
    sor('hajszín', ALKOTO_OPCIOK.hajszin.map(([f, e]) => korong(HAJSZIN[e], 'hajszin', e, f)));
    if (v.nem === 'f') sor('bajusz', ALKOTO_OPCIOK.bajusz.map(([f, e]) => gomb(f, 'bajusz', e)));
    sor('szemüveg', ALKOTO_OPCIOK.szemuveg.map(([f, e]) => gomb(f, 'szemuveg', e)));
    sor('sapka', ALKOTO_OPCIOK.kalap.map(([f, e]) => gomb(f, 'kalap', e)));
    sor('ruha', ALKOTO_OPCIOK.ruha[v.nem].map(([f, e]) => gomb(f, 'ruha', e)));
    sor('felső', ALKOTO_OPCIOK.felso.map(h => korong(h, 'felso', h)));
    sor('alsó', ALKOTO_OPCIOK.also.map(h => korong(h, 'also', h)));
  };
  rajzol();
  return { get: () => ({ ...v }), set: uj => { v = { ...ALKOTO_ALAP, ...uj }; rajzol(); } };
}
