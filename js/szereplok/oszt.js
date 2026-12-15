// Kisüsti v5 — Loop-felosztás bőrözött hálóra (a fejbőr szögletességének eltüntetése). Egy szint: minden háromszögből 4.
// A perem (nyak, hajvonal, szemgödör széle) csúcsai HELYBEN maradnak, a peremélek felezőpontja egyenes felezés —
// így a szomszédos, fel nem osztott részekhez (test nyaka, haj, szem) nem nyílik rés. A bőrözés súlyai a végpontok
// átlagából (a 4 legnagyobb, normálva).
import * as THREE from 'three';

export function loopOszt(geo) {
  const pos = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  const ix = geo.index ? geo.index.array : [...Array(pos.count).keys()];
  // 1) összevarrás hely szerint
  const map = new Map(), regi = [], P = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const k = Math.round(x * 1e6) + ',' + Math.round(y * 1e6) + ',' + Math.round(z * 1e6);
    let id = map.get(k); if (id === undefined) { id = P.length / 3; map.set(k, id); P.push(x, y, z); regi.push(i); }
    regi[-1 - i] = id;   // tárolás: régi → új (negatív kulcson, külön tömb nélkül)
  }
  const uj = i => regi[-1 - i];
  const F = [];
  for (let t = 0; t < ix.length; t += 3) { const a = uj(ix[t]), b = uj(ix[t + 1]), c = uj(ix[t + 2]); if (a !== b && b !== c && a !== c) F.push(a, b, c); }
  const nV = P.length / 3;
  // 2) élek
  const el = new Map(), ek = (a, b) => a < b ? a * 1048576 + b : b * 1048576 + a;
  for (let t = 0; t < F.length; t += 3) for (let k = 0; k < 3; k++) {
    const a = F[t + k], b = F[t + (k + 1) % 3], c = F[t + (k + 2) % 3], key = ek(a, b);
    let e = el.get(key); if (!e) el.set(key, e = { a, b, szemben: [] }); e.szemben.push(c);
  }
  const szomszed = Array.from({ length: nV }, () => new Set()), perem = new Uint8Array(nV);
  for (const e of el.values()) { szomszed[e.a].add(e.b); szomszed[e.b].add(e.a); if (e.szemben.length !== 2) { perem[e.a] = 1; perem[e.b] = 1; } }
  // 3) régi csúcsok új helye
  const NP = new Float64Array((nV + el.size) * 3);
  for (let v = 0; v < nV; v++) {
    const n = szomszed[v].size;
    if (perem[v] || n < 3) { NP[v * 3] = P[v * 3]; NP[v * 3 + 1] = P[v * 3 + 1]; NP[v * 3 + 2] = P[v * 3 + 2]; continue; }
    const beta = n > 3 ? 3 / (8 * n) : 3 / 16;
    let x = 0, y = 0, z = 0; for (const u of szomszed[v]) { x += P[u * 3]; y += P[u * 3 + 1]; z += P[u * 3 + 2]; }
    NP[v * 3] = (1 - n * beta) * P[v * 3] + beta * x; NP[v * 3 + 1] = (1 - n * beta) * P[v * 3 + 1] + beta * y; NP[v * 3 + 2] = (1 - n * beta) * P[v * 3 + 2] + beta * z;
  }
  // 4) élközéppontok
  let k = nV;
  for (const e of el.values()) {
    e.id = k;
    const { a, b } = e;
    if (e.szemben.length === 2) {
      const [c, d] = e.szemben;
      for (let q = 0; q < 3; q++) NP[k * 3 + q] = 0.375 * (P[a * 3 + q] + P[b * 3 + q]) + 0.125 * (P[c * 3 + q] + P[d * 3 + q]);
    } else for (let q = 0; q < 3; q++) NP[k * 3 + q] = 0.5 * (P[a * 3 + q] + P[b * 3 + q]);
    k++;
  }
  // 5) bőrözés
  const nN = k, I = new Uint16Array(nN * 4), W = new Float32Array(nN * 4);
  for (let v = 0; v < nV; v++) for (let q = 0; q < 4; q++) { I[v * 4 + q] = si.getComponent(regi[v], q); W[v * 4 + q] = sw.getComponent(regi[v], q); }
  for (const e of el.values()) {
    const m = new Map();
    for (const v of [e.a, e.b]) for (let q = 0; q < 4; q++) { const w = W[v * 4 + q]; if (w > 0) m.set(I[v * 4 + q], (m.get(I[v * 4 + q]) || 0) + w * 0.5); }
    const top = [...m.entries()].sort((x, y) => y[1] - x[1]).slice(0, 4), sum = top.reduce((s, x) => s + x[1], 0) || 1;
    top.forEach(([bi, w], q) => { I[e.id * 4 + q] = bi; W[e.id * 4 + q] = w / sum; });
  }
  // 6) háromszögek
  const NF = [];
  for (let t = 0; t < F.length; t += 3) {
    const a = F[t], b = F[t + 1], c = F[t + 2];
    const ab = el.get(ek(a, b)).id, bc = el.get(ek(b, c)).id, ca = el.get(ek(c, a)).id;
    NF.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(NP), 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
  g.setIndex(NF);
  return g;
}
