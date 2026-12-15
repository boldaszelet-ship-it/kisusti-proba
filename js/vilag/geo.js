// Kisüsti — geometria-segéd a v5-ös, közelről nézett épületekhez: méterben mért UV (a PBR-textúra így minden
// felületen azonos léptékű), nyílásos fal (ablak, ajtó), nyeregtető, és egy „Épitő”, ami a részeket anyagonként
// egy hálóba vonja (egy épület = anyagonként egy rajzhívás).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Doboz méteres UV-vel (minden lapon a lap valódi mérete). */
export function dobozGeo(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv, n = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    const [su, sv] = ax > 0.5 ? [d, h] : ay > 0.5 ? [w, d] : [w, h];
    uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  }
  return g;
}
/** Henger méteres UV-vel (u: kerület, v: magasság). */
export function hengerGeo(r1, r2, h, seg = 16, nyitott = false) {
  const g = new THREE.CylinderGeometry(r1, r2, h, seg, 1, nyitott);
  const uv = g.attributes.uv, n = g.attributes.normal;
  const k = Math.PI * (r1 + r2);
  for (let i = 0; i < uv.count; i++) {
    if (Math.abs(n.getY(i)) > 0.9) { const p = g.attributes.position; uv.setXY(i, p.getX(i), p.getZ(i)); }
    else uv.setXY(i, uv.getX(i) * k, uv.getY(i) * h);
  }
  return g;
}
/**
 * Fal nyílásokkal: a helyi x mentén w hosszú, h magas, t vastag (a helyi z: −t/2 … t/2), alja y = 0.
 * nyilasok: [{x (közép), y (alja), w, h}]. UV: méterben (a lyukak bélése is).
 */
export function falGeo(w, h, t, nyilasok = []) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.lineTo(-w / 2, 0);
  for (const N of nyilasok) {
    const p = new THREE.Path();
    const x0 = N.x - N.w / 2, x1 = N.x + N.w / 2, y0 = Math.max(N.y, 0.001), y1 = N.y + N.h;
    p.moveTo(x0, y0); p.lineTo(x0, y1); p.lineTo(x1, y1); p.lineTo(x1, y0); p.lineTo(x0, y0);
    s.holes.push(p);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 1 });
  g.translate(0, 0, -t / 2);
  return g;
}
/** Oromfal (háromszög), alja w széles, csúcsa h magasan; t vastag. */
export function oromGeo(w, h, t) {
  const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false });
  g.translate(0, 0, -t / 2);
  return g;
}

/** Sík sokszög (3–4 csúcs, világkoordinátában) méteres UV-vel: u az első él mentén, v rá merőlegesen a síkban.
 *  A normál a `fel` irány felé fordul (tető: kifelé-fölfelé). alja > 0: a lap alsó (lefelé néző) párja ennyivel lejjebb.
 *  (A templom.js-ből, 2026-11-25: a kontyolt tető (haz5.js) is ezt használja.) */
export function lapGeo(pts, fel, alja = 0) {
  let P = pts.map(p => new THREE.Vector3(...p));
  const n = new THREE.Vector3().subVectors(P[1], P[0]).cross(new THREE.Vector3().subVectors(P[2], P[0])).normalize();
  if (n.dot(new THREE.Vector3(...fel)) < 0) { P = P.reverse(); n.negate(); }
  if (alja) { P = P.map(p => p.clone().addScaledVector(n, -alja)).reverse(); n.negate(); }
  const u = new THREE.Vector3().subVectors(P[1], P[0]).normalize(), v = new THREE.Vector3().crossVectors(n, u);
  const tri = P.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2];
  const pos = [], nor = [], uv = [];
  for (const i of tri) { const p = P[i], d = new THREE.Vector3().subVectors(p, P[0]); pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uv.push(d.dot(u), d.dot(v)); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
/** Henger két világpont között (gerinccserép, élgerinc, ereszcsatorna, lefolyó). */
export function rudGeo(a, b, r, seg = 8, nyitott = false) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = new THREE.Vector3().subVectors(B, A), L = d.length();
  const g = hengerGeo(r, r, L, seg, nyitott);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  return g;
}

/** Az Építő: részek (geometria + mátrix + anyag) gyűjtése, a végén anyagonként egy háló. */
export class Epito {
  constructor() { this.reszek = new Map(); this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); }
  /** geo hozzáadása (x,y,z helyen, rx/ry/rz forgatással, s skálával) az m anyaggal. o: {arnyek: false} */
  add(geo, m, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (o.uv) { const U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) + o.uv[0], U.getY(i) + o.uv[1]); }
    this._e.set(rx, ry, rz, 'YXZ'); this._q.setFromEuler(this._e);
    g.applyMatrix4(this._m.compose(new THREE.Vector3(x, y, z), this._q, new THREE.Vector3(1, 1, 1)));
    const kulcs = m.uuid + (o.arnyek === false ? '|n' : '');
    if (!this.reszek.has(kulcs)) this.reszek.set(kulcs, { m, arnyek: o.arnyek !== false, list: [] });
    this.reszek.get(kulcs).list.push(g);
    return this;
  }
  doboz(m, x, y, z, w, h, d, ry = 0, rx = 0, rz = 0, o) { return this.add(dobozGeo(w, h, d), m, x, y, z, ry, rx, rz, o); }
  henger(m, x, y, z, r1, r2, h, seg = 12, ry = 0, rx = 0, rz = 0, o) { return this.add(hengerGeo(r1, r2, h, seg), m, x, y, z, ry, rx, rz, o); }
  /** A gyűjtött részek → csoport (anyagonként egy háló). */
  epit(nev = 'epito') {
    const grp = new THREE.Group(); grp.name = nev;
    for (const { m, arnyek, list } of this.reszek.values()) {
      const geo = mergeGeometries(list, false); geo.computeBoundingSphere();
      for (const g of list) g.dispose();
      const me = new THREE.Mesh(geo, m); me.castShadow = arnyek; me.receiveShadow = true; me.matrixAutoUpdate = false; me.updateMatrix();
      grp.add(me);
    }
    this.reszek.clear();
    return grp;
  }
}
