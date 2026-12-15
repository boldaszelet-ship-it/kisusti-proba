// Kisüsti UI v5 — tárgyikonok: saját, pecsétszerű vonalrajzok (48×48, currentColor), árnyék = áttetsző kitöltés (.a).
// Papíron tintának, sötét alapon krétának látszanak; semmi átvett jelkép, semmi valódi márka.
const uveg = (jel = '') => `<path class="a" d="M20 4h8v7c0 2 6 4 6 11v20a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3V22c0-7 6-9 6-11z"/>
  <path d="M20 4h8v7c0 2 6 4 6 11v20a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3V22c0-7 6-9 6-11zM19.5 7.5h9"/><path class="p" d="M15.5 25h17v12h-17z"/>${jel}`;
const kulcs = () => `<circle cx="13" cy="15" r="7"/><circle cx="13" cy="15" r="2.4"/><path d="M19 19l14 14M27 27l3-3M31 31l3-3"/>
  <path class="a" d="M28 30l10 2 4 8-9-1z"/><path d="M33 32.5l5-.5 4 8-9-1z"/>`;
const P = {
  kasza: `<path d="M9 44L33 8"/><path d="M15.5 34.5l6 3.5M25.5 19l-5-2.5"/><path class="a" d="M33 8C24 3 12 4 4 12c10-3.5 19-3.5 27-1z"/><path d="M33 8C24 3 12 4 4 12c10-3.5 19-3.5 27-1"/>`,
  metszoollo: `<path class="a" d="M22 24c-4-7-4-14-1-19 5 3 7 10 5 17z"/><path d="M22 24c-4-7-4-14-1-19 5 3 7 10 5 17M26 22c3-4 8-7 13-7-2 5-7 9-13 9"/>
    <circle cx="24" cy="24" r="1.6"/><path d="M23 26l-9 15c-1 2 1 4 3 3l8-14M26 26l5 15c1 2 4 2 4-1l-6-15"/>`,
  fejsze: `<path d="M13 44l19-34"/><path class="a" d="M27 9l12-5c4 6 4 15 0 21l-12-6z"/><path d="M27 9l12-5c4 6 4 15 0 21l-12-6z"/><path d="M16 38.5l3 1.8"/>`,
  furesz: `<path class="a" d="M8 14h28l-4 18H12z"/><path d="M8 14h28l-4 18H12z"/><path d="M12 32l1.5 2.5 1.5-2.5 1.5 2.5 1.5-2.5 1.5 2.5 1.5-2.5 1.5 2.5 1.5-2.5 1.5 2.5 1.5-2.5 1.5 2.5 1.5-2.5 1.5 2.5 1.5-2.5"/>
    <path d="M36 14h4c3 0 5 2 5 5v4c0 3-2 5-5 5h-6"/><path d="M38 18h2v6h-3"/>`,
  zseblampa: `<path class="a" d="M8 20h18l8-6v20l-8-6H8z"/><path d="M8 20h18l8-6v20l-8-6H8zM14 20v8M18 22.5h4"/><path d="M38 17l6-3M38 24h7M38 31l6 3"/>`,
  alkoholmero: `<path d="M22 4h4v18"/><path d="M22 4v18"/><path class="a" d="M18 30a6 6 0 0 1 4-8h4a6 6 0 0 1 4 8v8a6 6 0 0 1-12 0z"/>
    <path d="M18 30a6 6 0 0 1 4-8h4a6 6 0 0 1 4 8v8a6 6 0 0 1-12 0z"/><path d="M22 8h2M22 11.5h3M22 15h2M22 18.5h3"/><circle cx="24" cy="38" r="2.3"/>`,
  szilvapalinka: uveg(`<ellipse cx="24" cy="31" rx="3" ry="3.8"/><path d="M24 27.2c.4-1.4 1.4-2.2 2.6-2.4"/>`),
  barackpalinka: uveg(`<circle cx="24" cy="31.3" r="3.6"/><path d="M24 27.7c-.9 1.2-.9 6 0 7.2"/>`),
  mezes: uveg(`<path d="M20 29h8M21 32h6M22 35h4"/>`),
  sor: `<path class="a" d="M14 10c0-2 4.5-3 10-3s10 1 10 3v30c0 2-4.5 3-10 3s-10-1-10-3z"/><path d="M14 10c0-2 4.5-3 10-3s10 1 10 3v30c0 2-4.5 3-10 3s-10-1-10-3zM14 10c0 2 4.5 3 10 3s10-1 10-3"/>
    <path d="M14 14.5c0 2 4.5 3 10 3s10-1 10-3M14 36c0 2 4.5 3 10 3s10-1 10-3"/><path d="M21 9.5c1-1.5 5-1.5 6 0-1 1.3-5 1.3-6 0z"/><path class="p" d="M18 21h12v11H18z"/><path d="M21 26.5c2-2.4 4-2.4 6 0"/>`,
  szoda: `<path class="a" d="M15 18h16v23a3 3 0 0 1-3 3H18a3 3 0 0 1-3-3z"/><path d="M15 18h16v23a3 3 0 0 1-3 3H18a3 3 0 0 1-3-3zM15 24h16"/>
    <path d="M16 18v-5c0-3 2-5 5-5h5l9 3-1 3-7-1v5"/><path d="M27 8l3-4h6"/><path d="M19 30v8M23 28v11M27 31v6"/>`,
  szilva: `<path class="a" d="M24 12c9 0 14 8 14 17s-6 15-14 15-14-6-14-15 5-17 14-17z"/><path d="M24 12c9 0 14 8 14 17s-6 15-14 15-14-6-14-15 5-17 14-17z"/>
    <path d="M24 13c-2 6-2 21 0 30"/><path d="M24 12c0-3 1-6 3-8"/><path class="a" d="M27 7c4-3 9-3 12 0-4 3-9 3-12 0z"/><path d="M27 7c4-3 9-3 12 0-4 3-9 3-12 0z"/><path d="M15 24c1-3 3-5 5-6"/>`,
  barack: `<circle class="a" cx="24" cy="28" r="15"/><circle cx="24" cy="28" r="15"/><path d="M24 13c-4 5-4 25 0 30"/><path d="M24 13c1-3 3-6 6-7"/>
    <path class="a" d="M26 10c5-4 11-3 13 1-5 3-10 3-13-1z"/><path d="M26 10c5-4 11-3 13 1-5 3-10 3-13-1z"/>`,
  cukor: `<path class="a" d="M11 12h26v30H11z"/><path d="M11 12h26v30H11zM11 12l4-6h18l4 6"/><path class="p" d="M15 20h18v12H15z"/><path d="M19 23l5-2 5 2v6l-5 2-5-2zM19 23l5 2 5-2M24 25v6"/>`,
  eleszto: `<path class="a" d="M8 20l16-8 16 8v14l-16 8-16-8z"/><path d="M8 20l16-8 16 8v14l-16 8-16-8zM8 20l16 8 16-8M24 28v14"/><path d="M14 26.5v6M18 28.5v6"/>`,
  mez: `<path class="a" d="M12 16h24v24a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4z"/><path d="M12 16h24v24a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4z"/><path d="M11 10h26v6H11z"/>
    <path d="M14 16v5c0 2 3 2 3 0v-2c0-1.5 3-1.5 3 0v7c0 2 3 2 3 0v-4"/><path class="p" d="M17 29h14v9H17z"/><path d="M21 32l3-1.5 3 1.5v3l-3 1.5-3-1.5z"/>`,
  uveg: `<path d="M20 4h8v7c0 2 6 4 6 11v20a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3V22c0-7 6-9 6-11zM19.5 7.5h9"/><path d="M18 24v14" opacity=".55"/>`,
  cimke: `<path class="a" d="M8 14h32v20H8z"/><path d="M8 14c2 0 2 2 4 2s2-2 4-2 2 2 4 2 2-2 4-2 2 2 4 2 2-2 4-2 2 2 4 2 2-2 4-2v20c-2 0-2-2-4-2s-2 2-4 2-2-2-4-2-2 2-4 2-2-2-4-2-2 2-4 2-2-2-4-2-2 2-4 2z"/>
    <path d="M14 21h20M17 25h14M20 29h8"/>`,
  befotes: `<path class="a" d="M12 14h24v26a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4z"/><path d="M12 14h24v26a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4z"/><path d="M11 7h26v7H11zM15 7v7M20 7v7M25 7v7M30 7v7"/><path d="M16 20v18" opacity=".55"/>`,
  biomatrica: `<circle class="a" cx="24" cy="24" r="18"/><circle cx="24" cy="24" r="18"/><circle cx="24" cy="24" r="14" stroke-dasharray="2 2.6"/>
    <path d="M16 31c0-10 7-16 17-16 0 10-6 17-17 16z"/><path d="M16 31l11-10"/>`,
  ronk: `<path class="a" d="M14 12h22c4 0 7 5 7 12s-3 12-7 12H14z"/><path d="M14 12h22c4 0 7 5 7 12s-3 12-7 12H14"/><ellipse cx="14" cy="24" rx="7" ry="12"/>
    <ellipse cx="14" cy="24" rx="3.5" ry="6.5"/><path d="M14 22.5v3M24 16h8M27 30h9"/>`,
  deszka: `<path class="a" d="M4 14h40v8H4zM4 26h40v8H4z"/><path d="M4 14h40v8H4zM4 26h40v8H4z"/><path d="M10 18c4-1.5 8-1.5 12 0M28 30c4-1.5 8-1.5 12 0"/><circle cx="38" cy="18" r="1.2"/><circle cx="9" cy="30" r="1.2"/>`,
  szog: `<path class="a" d="M8 22h32v18H8z"/><path d="M8 22h32v18H8zM8 22l5-6h22l5 6"/><path d="M15 6v18M12 6h6M24 3v19M21 3h6M33 8v16M30 8h6"/><path class="p" d="M14 28h20v7H14z"/>`,
  cigaretta: `<path class="a" d="M4 18l26-8 14 6v14l-26 8-14-6z"/><path d="M4 18l26-8 14 6-26 8zM4 18v14l14 6V24M44 16v14l-26 8"/><path d="M10 20.5l26-8M24 24.5l-2 0"/>
    <path class="p" d="M22 28l14-4.5v5L22 33z"/>`,
  telefon: `<path class="a" d="M15 4h18a3 3 0 0 1 3 3v34a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z"/><path d="M15 4h18a3 3 0 0 1 3 3v34a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z"/>
    <path class="p" d="M16 9h16v12H16z"/><path d="M17 26h3M23 26h2M28 26h3M17 31h3M23 31h2M28 31h3M17 36h3M23 36h2M28 36h3"/>`,
  radio: `<path class="a" d="M6 16h36v24H6z"/><path d="M6 16h36v24H6zM12 16L30 5"/><circle cx="17" cy="28" r="6.5"/><circle cx="17" cy="28" r="2"/>
    <path class="p" d="M28 21h10v6H28z"/><path d="M28 32h10M28 35.5h10"/>`,
  lekvar: `<path class="a" d="M12 18h24v22a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4z"/><path d="M12 18h24v22a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4z"/>
    <path d="M9 13c5-3 25-3 30 0l-2 5H11z"/><path class="a" d="M9 13c5-3 25-3 30 0l-2 5H11z"/><path d="M13 13l2 5M19 11.5l1 6.5M24 11v7M29 11.5l-1 6.5M35 13l-2 5"/>
    <path d="M10 20h28" stroke-dasharray="1.6 2"/><path class="p" d="M16 26h16v10H16z"/><path d="M21 33c0-4 3-6 7-6 0 4-3 6-7 6z"/>`,
  tuzifa: `<path class="a" d="M6 14l26-6 4 8-26 6zM6 26l28-2 2 9-28 2zM10 36l28 3-1 7-28-2z"/>
    <path d="M6 14l26-6 4 8-26 6zM6 26l28-2 2 9-28 2zM10 36l28 3-1 7-28-2z"/><ellipse cx="8" cy="18" rx="2.6" ry="4"/><ellipse cx="7" cy="30.5" rx="2.4" ry="4.5"/>
    <path d="M18 8v38M28 6v40" stroke-dasharray="3 2.2"/>`,
  cefre: `<path class="a" d="M10 14h28l-3 28H13z"/><path d="M10 14h28l-3 28H13zM8 14h32"/><path d="M10 14c0-8 28-8 28 0" opacity=".7"/>
    <circle cx="19" cy="24" r="2.4"/><circle cx="27" cy="21" r="1.6"/><circle cx="29" cy="30" r="2.8"/><circle cx="20" cy="34" r="1.5"/>`,
  rejtekdoboz: `<path class="a" d="M6 14h36v26H6z"/><path d="M6 14h36v26H6zM6 22h36M6 31h36"/><path d="M6 34h36" stroke-dasharray="3 2.4"/>
    <path d="M14 14v26M34 14v26"/><path d="M18 10c1-3 4-4 6-3M27 9c2-2 5-1 6 1"/>`,
  ures: `<path class="a" d="M14 26V14a3 3 0 0 1 6 0v8V9a3 3 0 0 1 6 0v13V11a3 3 0 0 1 6 0v14-8a3 3 0 0 1 6 0v12c0 9-6 15-14 15-6 0-9-3-13-9l-5-7c-1.5-2.4 1.5-5 4-3z"/>
    <path d="M14 26V14a3 3 0 0 1 6 0v8V9a3 3 0 0 1 6 0v13V11a3 3 0 0 1 6 0v14-8a3 3 0 0 1 6 0v12c0 9-6 15-14 15-6 0-9-3-13-9l-5-7c-1.5-2.4 1.5-5 4-3z"/>`,
};
// a kulcsok kulcstartóján a jármű kis sziluettje
P.kulcs_bicikli = kulcs() + `<circle cx="36" cy="9" r="3.4"/><circle cx="44" cy="9" r="3.4"/><path d="M36 9l3-4h3l2 4M39 5l-1-1.5"/>`;
P.kulcs_motor = kulcs() + `<circle cx="35.5" cy="10" r="3.3"/><circle cx="44" cy="10" r="3.3"/><path d="M35.5 10l4-5h3.5M39 7.5h5l0 2.5"/>`;
P.kulcs_kombi = kulcs() + `<path d="M32 11V7l3-3h7l4 4v3z"/><circle cx="35.5" cy="11.5" r="1.8"/><circle cx="42.5" cy="11.5" r="1.8"/>`;
P.kulcs_platos = kulcs() + `<path d="M31 11V5h6l2 3h7v3z"/><circle cx="34.5" cy="11.5" r="1.8"/><circle cx="42.5" cy="11.5" r="1.8"/>`;

export function targyIkon(nev, cls = '') {
  return `<svg class="k5-ti ${cls}" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${P[nev] || P.ures}</svg>`;
}
export const VAN_IKON = id => !!P[id];
/** Új ikon a játék saját tárgyaihoz (pl. a sim tárgyai, amelyeknek itt nincs rajza). */
export function ikonRegisztral(nev, svg) { P[nev] = svg; }
