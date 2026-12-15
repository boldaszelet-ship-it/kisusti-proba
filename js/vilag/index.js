// Kisüsti — a világ összerakása. Az integrátor ezt hívja:
//   const V = await epitVilag(scene, { onProgress });
//   V.update(dt, ora, kameraPozicio)  — napszak, LOD, animált részek
//   V.anchors[id], V.interact, V.cimkek, V.utk (ütközők), V.talaj(x,z), V.felulet(x,z), V.vizben(x,z), V.tanya.{still, barrel, …}
import * as THREE from 'three';
import { betolt, MODELS } from './betolto.js';
import { MODELLEK } from './modellek.js';
import { Kontextus } from './kontextus.js';
import { epitTerep, talaj, felulet, vizben, vizszint, HID } from './terep.js';
import { epitUtak, epitOszlopok } from './utak.js';
import { epitTanya } from './tanya.js';
import { epitFalu } from './falu.js';
import { epitFelveg } from './felveg.js';
import { epitSzolohegy } from './szolohegy.js';
import { epitMajor } from './major.js';
import { epitKisvaros } from './kisvaros.js';
import { epitTanyavilag } from './tanyavilag.js';
import { epitTemeto } from './temeto.js';
// v9 MAX (TERV-MAX.md 1.): a Szerda–Vasárnap statikus helyszínei, napi fájlonként (a nap írójáé)
import * as NAP_SZERDA from './nap_szerda.js';
import * as NAP_CSUTORTOK from './nap_csutortok.js';
import * as NAP_PENTEK from './nap_pentek.js';
import * as NAP_SZOMBAT from './nap_szombat.js';
import * as NAP_VASARNAP from './nap_vasarnap.js';
import { epitNovenyzet } from './novenyzet.js';
import { Egbolt } from './eg.js';
import { betoltPH } from './polyhaven.js';
import { anyagokKesz } from '../grafika/anyagok.js';
import { Streamer, STREAM } from './stream.js';
import { REGIONS, PROPERTIES, BUSINESSES, SUPPLIERS, BOUNDS } from '../../data/regions.js';

export { talaj, felulet, vizben, vizszint, HID };

/** A régió, amelyben a pont van (a legközelebbi középpontú, amelynek sugarán belül van), vagy null. */
export function regioNal(x, z) {
  let best = null, bd = 1e9;
  for (const r of REGIONS) { const d = Math.hypot(x - r.center[0], z - r.center[1]); if (d < r.r * 1.15 && d < bd) { bd = d; best = r; } }
  return best;
}

/**
 * A teljes világ felépítése. o: {onProgress(fazis, kesz, osszes), arnyekMeret, fenyKeszlet}
 * Visszaad: {ctx, anchors, interact, cimkek, utk, tanya, eg, update, idok, stat}
 */
export async function epitVilag(scene, o = {}) {
  const T0 = performance.now(), idok = {};
  const lap = (nev) => { idok[nev] = Math.round(performance.now() - T0); };
  // a szakaszok között visszaadjuk a vezérlést: a korai főmenü (index.html) addig is kattintható, a csík halad
  const enged = (k, n) => { o.onProgress?.('epites', k, n); return new Promise(r => setTimeout(r, 0)); };
  await Promise.all([betolt(MODELLEK, (k, n) => o.onProgress?.('modellek', k, n)), betoltPH()]);
  lap('modellek');
  const ctx = new Kontextus(scene);
  await enged(0, 9);
  const terep = epitTerep(scene); lap('terep'); await enged(1, 9);
  const utak = epitUtak(ctx); lap('utak');
  const tanya = epitTanya(ctx); lap('tanya'); await enged(2, 9);
  const regiok = {};
  for (const [nev, fn] of [['falu', epitFalu], ['felveg', epitFelveg], ['szolohegy', epitSzolohegy], ['major', epitMajor], ['kisvaros', epitKisvaros]]) {
    regiok[nev] = fn(ctx); lap(nev); await enged(3 + Object.keys(regiok).length - 1, 9);
  }
  // 2026-11-29 (nagyobb térkép, B): a nyugati tanyavilág, az északi erdő és a Felső-holtág (saját rng: a régi sorozat nem tolódik)
  regiok.tanyavilag = epitTanyavilag(ctx); lap('tanyavilag');
  regiok.napok = {};
  for (const [id, M] of [['szerda', NAP_SZERDA], ['csutortok', NAP_CSUTORTOK], ['pentek', NAP_PENTEK], ['szombat', NAP_SZOMBAT], ['vasarnap', NAP_VASARNAP]]) { regiok.napok[id] = M.epit(ctx); lap('nap_' + id); }
  // 2026-12-11: a falu temetője (a Hétfő: a temetés, a tor, a halottaskocsis üldözés) — V.regiok.temeto.koporso, 'temeto:*' horgonyok
  regiok.temeto = epitTemeto(ctx); lap('temeto');
  epitOszlopok(ctx); lap('oszlopok');
  const noveny = epitNovenyzet(ctx); lap('novenyzet');
  regiok.temeto.kivett = regiok.temeto.tisztit();   // a tájszórás bokra, fűcsomója ne nőjön a sírok közé, a parkolóba
  // hiányzó horgonyok: minden ingatlan, üzlet, beszállító és régió kap egy pontot (ha a régióépítő nem adott)
  for (const p of PROPERTIES) if (!ctx.anchors[p.id]) ctx.horgony(p.id, p.pos[0], p.pos[1], null, { tipus: 'ingatlan' });
  for (const p of BUSINESSES) if (!ctx.anchors[p.id]) ctx.horgony(p.id, p.pos[0], p.pos[1], null, { tipus: 'uzlet' });
  for (const p of SUPPLIERS) if (!ctx.anchors[p.id]) ctx.horgony(p.id, p.pos[0], p.pos[1], null, { tipus: 'beszallito' });
  for (const r of REGIONS) if (!ctx.anchors['regio:' + r.id]) ctx.horgony('regio:' + r.id, r.center[0], r.center[1], null, { tipus: 'regio' });
  await enged(8, 9);
  const stat = ctx.veglegesit(); lap('osszevonas');
  // streaming-buborék (vilag/stream.js): a kezdő buborék (a tanya, a főmenü kamerája) most, egyben épül; a többi a játék közben
  const stream = STREAM ? new Streamer(ctx, terep) : null;
  if (stream) { stream.most({ x: 0, z: 0 }); lap('stream'); stat.stream = stream.stat(); }
  const eg = new Egbolt(scene, ctx, o); lap('eg');
  await anyagokKesz(); lap('anyagok');   // v5: a PBR-textúrák betöltve (az első kép már teljes)
  stat.novenyzet = noveny;
  let lodT = 1;
  const camV = new THREE.Vector3();
  return {
    ctx, stream, anchors: ctx.anchors, interact: ctx.interact, cimkek: ctx.cimkek, utk: ctx.utk, arusok: ctx.arusok, tanya, regiok, eg, utak, terep,
    talaj, felulet, vizben, regioNal, BOUNDS, idok, stat,
    /** dt: mp; ora: 0–24; cam: Vector3 (a kamera helye); camera: opcionális (a fénykoronák a kamera felé fordulnak) */
    update(dt, ora, cam, camera) {
      lodT += dt;
      if (lodT > 0.2) { lodT = 0; ctx.lod.update(cam, eg.ej > 0.5 ? 0.8 : 1); ctx.fak.update(cam, eg.ej > 0.5 ? 0.8 : 1); }
      stream?.update(dt, cam);
      if (camera) eg.kamera(camera);
      const r = eg.set(ora, cam, dt);
      for (const f of ctx.frissitok) f(dt, ora, cam);
      return r;
    },
    /** A LOD azonnali frissítése (teleport után). */
    lodMost(cam) { stream?.most(cam, 140); ctx.lod.update(cam, eg.ej > 0.5 ? 0.8 : 1); ctx.fak.update(cam, eg.ej > 0.5 ? 0.8 : 1); },
  };
}
export { MODELS };
