// Kisüsti — Poly Haven-kellékek (CC0, game/models/polyhaven/<id>/<id>.gltf, letöltő: game/textures/letolt.py).
// Valódi méretűek (méter), saját PBR-anyaggal. A közelről látott udvari tárgyak (hordó, láda, vödör, gázpalack…).
//   await betoltPH(['wine_barrel_01', …]);  const o = ph('wine_barrel_01', x, y, z, ry, parent);
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const BASE = new URL('../../models/polyhaven/', import.meta.url).href;
const loader = new GLTFLoader();
export const PH = {};
export const PH_LISTA = ['wine_barrel_01', 'Barrel_01', 'wooden_bucket_01', 'wooden_crate_01', 'wooden_crate_02', 'propane_tank',
  'plastic_monobloc_chair_01', 'old_tyre', 'rusted_spade_01', 'watering_can_metal_01', 'wicker_basket_01', 'metal_jerrycan',
  'pot_enamel_01', 'wooden_axe', 'can_rusted', 'wooden_ladder', 'painted_wooden_bench', 'jug_01'];

export async function betoltPH(ids = PH_LISTA) {
  await Promise.all(ids.filter(id => !PH[id]).map(async id => {
    try {
      const g = await loader.loadAsync(BASE + id + '/' + id + '.gltf');
      g.scene.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (o.material.map) o.material.map.anisotropy = 4; } });
      const bb = new THREE.Box3().setFromObject(g.scene);
      PH[id] = { scene: g.scene, meret: bb.getSize(new THREE.Vector3()), alj: bb.min.y };
    } catch (e) { console.error('Poly Haven-modell nem töltődött: ' + id + ' ' + e); }
  }));
  return PH;
}

/** Egy kellék példánya: a talpa y-on áll. s: skála (alap 1 = valódi méret). Hiányzó modell: üres csoport. */
export function ph(id, x, y, z, ry = 0, parent = null, s = 1) {
  const src = PH[id];
  const o = src ? src.scene.clone(true) : new THREE.Group();
  o.scale.setScalar(s);
  o.position.set(x, y - (src ? src.alj * s : 0), z); o.rotation.y = ry;
  o.name = 'ph:' + id;
  if (parent) parent.add(o);
  return o;
}
