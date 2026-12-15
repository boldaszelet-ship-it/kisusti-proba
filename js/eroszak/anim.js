// Kisüsti — erőszak: a verekedés és a halál mozdulatai (anim_harc_ferfi.json / anim_harc_no.json, a Quaternius Universal
// Animation Library CC0 klipjei retargetelve: szereplok/atvitel.js --harc). Lustán, a játék indulása után töltődik, és a
// figuragyár sablonjába kerül: utána bármelyik figura sz.anim('ut_jab' | 'ut_kereszt' | 'lendit' | 'talalat_fej' |
// 'talalat_test' | 'hal')-t kaphat. A régi 32 klip fájlja érintetlen.
import * as THREE from 'three';
import { SABLON } from '../szereplok/szereplo.js';

const BASE = new URL('../../models/szereplok/', import.meta.url).href;
let _p = null;
export const HARC_KLIPEK = ['ut_jab', 'ut_kereszt', 'lendit', 'talalat_fej', 'talalat_test', 'hal'];

/** Egyszer: a két nem klipjei a sablonba (Promise<boolean>). Ha a sablon még nincs betöltve, megvárja. */
export function harcAnimBetolt() {
  if (_p) return _p;
  _p = (async () => {
    for (let i = 0; i < 400 && !(SABLON.f && SABLON.n); i++) await new Promise(ok => setTimeout(ok, 50));
    await Promise.all([['f', 'ferfi'], ['n', 'no']].map(async ([nem, fajl]) => {
      const S = SABLON[nem]; if (!S) return;
      const a = await fetch(BASE + 'anim_harc_' + fajl + '.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
      for (const j of a.klipek) { const c = THREE.AnimationClip.parse(j); S.klipek[c.name] = c; S.egyszeri.add(c.name); }
    }));
    return true;
  })().catch(e => { console.warn('[eroszak] harc-animáció:', e?.message || e); return false; });
  return _p;
}
export const harcAnimKesz = () => !!(SABLON.f?.klipek?.hal && SABLON.n?.klipek?.hal);
/** A klip hossza (mp) egy figurán. */
export const klipHossz = (sz, nev) => sz?.S?.klipek?.[nev]?.duration || 1;
