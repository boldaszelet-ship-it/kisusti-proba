// Kisüsti — NPC-mozgatás az úthálón (data/regions.js NODES/ROADS): útkereső (Dijkstra), gyalogos falusiak
// (Kenney mini-characters, járás/állás animáció) és járművek (jobb oldali sávban, kanyarban lassítva, a játékos
// előtt megállnak). A pénzügyőr-járőr autója ugyanezt használja: npc.jaror(pontok) vagy npc.jaror(ut('kapu','falu_kp')).
import * as THREE from 'three';
import { peremBe } from './grafika/anyagok.js';
import { gpuAlszik, gpuEbred, STREAM } from './vilag/stream.js';
/** Alvás (m): [ébred, elalszik] — a látótáv (gyalogos 160, autó 520 m) fölött, hiszterézissel. ?stream=0: soha. */
const ALVAS = STREAM ? { gyalog: [190, 230], auto: [560, 620] } : { gyalog: [1e9, 1e9], auto: [1e9, 1e9] };
import { Jarokelok, TUDAT } from './jarokelo.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { NODES, ROADS } from '../data/regions.js';
import { npcAuto, CIVIL, JAROR } from '../models/jarmuvek/npcauto.js';
import { MODELS, prop } from './vilag/betolto.js';
import { segDist, MELLEKUTAK } from './vilag/adat.js';
import { szereplo, betoltve } from './szereplok/szereplo.js';
import { KIOSZTAS, falusi } from './szereplok/kiosztas.js';
// élő forgalom (TERV-v7 3. pont): a sziréna elől félreálló civil autó és az odanéző, odakiabáló gyalogos
export const FORGALOM = {
  felreTav: 55,      // m: ezen belül figyel a szirénára a civil autó
  felreKozel: 18,    // m: ennél közelebb akkor is félreáll, ha a járőr már elhaladt mellette / szemből jön
  felreTart: 1.6,    // mp: ennyit vár még, miután a sziréna kiért a hatókörből
  felreM: 2.6,       // m: oldalra húzódás a sávja széléig
  nezTav: 26,        // m: a gyalogos ezen belül odanéz
  nezSzunet: 14,     // mp: ennyi ideig nem néz újra oda
  kialltTav: 20,     // m: ezen belül kiabál
  kialltKozos: 5,    // mp: két kiabálás között (az egész faluban)
  kerulOld: 2.6,     // m: a járőr ennyi oldaltávolságra kerüli ki az előtte lévő civil autót
};
const KIALTAS = ['Hajrá, fiam, hajrá!', 'Na, ezt most elkapják!', 'Lassabban, a tyúkjaim!', 'Megint a pénzügyőrök…',
  'Fussál, fussál!', 'Ki volt az? A Lajos?', 'Jaj, a kerítésem!', 'Ezt a falu még nem látta!', 'Szólok a polgármesternek!'];
const hashStr = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };

// ---------------------------------------------------------------- gráf és útkereső
const ADJ = {};
for (const [a, b] of ROADS) {
  const d = Math.hypot(NODES[a][0] - NODES[b][0], NODES[a][1] - NODES[b][1]);
  (ADJ[a] ||= []).push([b, d]); (ADJ[b] ||= []).push([a, d]);
}
/** A legközelebbi csomópont azonosítója. */
export function legkozelebbiCsomopont(x, z) {
  let best = null, bd = 1e9;
  for (const id in NODES) { const d = Math.hypot(NODES[id][0] - x, NODES[id][1] - z); if (d < bd) { bd = d; best = id; } }
  return best;
}
/** A legközelebbi útpont (vetület a legközelebbi útszakaszra): {x, z, a, b, d}. */
export function utraVetit(x, z) {
  let best = null;
  for (const [a, b] of ROADS) {
    const r = segDist(x, z, NODES[a][0], NODES[a][1], NODES[b][0], NODES[b][1]);
    if (!best || r.d < best.d) best = { x: r.cx, z: r.cz, a, b, d: r.d, t: r.t };
  }
  return best;
}
function dijkstra(from, extra = null) {
  const dist = { [from]: 0 }, prev = {}, open = new Set([from]);
  while (open.size) {
    let u = null; for (const k of open) if (u === null || dist[k] < dist[u]) u = k;
    open.delete(u);
    const nb = [...(ADJ[u] || []), ...(extra?.[u] || [])];
    for (const [v, w] of nb) { const nd = dist[u] + w; if (dist[v] === undefined || nd < dist[v]) { dist[v] = nd; prev[v] = u; open.add(v); } }
  }
  return { dist, prev };
}
/**
 * Útvonal az úthálón. a, b: csomópont-azonosító ('kapu', 'falu_kp' …) vagy [x, z] pont (ilyenkor a legközelebbi
 * útszakaszra vetítjük, és onnan indul / oda érkezik). Visszaad: [[x, z], …] pontlista (az első az indulás).
 */
export function ut(a, b) {
  const pont = p => typeof p === 'string' ? { id: p, x: NODES[p][0], z: NODES[p][1] } : { x: p[0], z: p[1] };
  const A = pont(a), B = pont(b);
  // ideiglenes csomópontok a vetületekre
  const extra = {}, add = (u, v, w) => { (extra[u] ||= []).push([v, w]); };
  let sId = A.id, eId = B.id, sP = null, eP = null;
  if (!sId) {
    const v = utraVetit(A.x, A.z); sId = '_s'; sP = [v.x, v.z];
    for (const n of [v.a, v.b]) { const w = Math.hypot(NODES[n][0] - v.x, NODES[n][1] - v.z); add('_s', n, w); add(n, '_s', w); }
  }
  if (!eId) {
    const v = utraVetit(B.x, B.z); eId = '_e'; eP = [v.x, v.z];
    for (const n of [v.a, v.b]) { const w = Math.hypot(NODES[n][0] - v.x, NODES[n][1] - v.z); add('_e', n, w); add(n, '_e', w); }
    if (sP && ((v.a === utraVetit(A.x, A.z).a && v.b === utraVetit(A.x, A.z).b))) { const w = Math.hypot(sP[0] - eP[0], sP[1] - eP[1]); add('_s', '_e', w); }
  }
  const { prev, dist } = dijkstra(sId, extra);
  if (dist[eId] === undefined) return [];
  const ids = []; for (let u = eId; u !== undefined; u = prev[u]) { ids.unshift(u); if (u === sId) break; }
  const pts = ids.map(id => id === '_s' ? sP : id === '_e' ? eP : [...NODES[id]]);
  if (!A.id) pts.unshift([A.x, A.z]);
  if (!B.id) pts.push([B.x, B.z]);
  // egymás utáni azonos pontok kiszűrése
  return pts.filter((p, i) => i === 0 || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 0.05);
}
/** Pontlista eltolása oldalra (pozitív: jobbra a haladási irányhoz képest), a sarkoknál a szögfelezővel. */
export function eltol(pts, d) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let n1 = [0, 0], n2 = [0, 0];
    if (i > 0) { const dx = p[0] - a[0], dz = p[1] - a[1], L = Math.hypot(dx, dz) || 1; n1 = [-dz / L, dx / L]; }
    if (i < pts.length - 1) { const dx = b[0] - p[0], dz = b[1] - p[1], L = Math.hypot(dx, dz) || 1; n2 = [-dz / L, dx / L]; }
    let nx = n1[0] + n2[0], nz = n1[1] + n2[1]; const L = Math.hypot(nx, nz) || 1; nx /= L; nz /= L;
    const cos = i > 0 && i < pts.length - 1 ? Math.max(0.5, n1[0] * nx + n1[1] * nz) : 1;
    // a haladási irány (dx,dz) jobb oldala (x kelet, z dél, y fel): (-dz, dx)
    out.push([p[0] + nx * d / cos, p[1] + nz * d / cos]);
  }
  return out;
}

// ---------------------------------------------------------------- üldözés: navigációs gráf (A*)
// A ROADS csomópontjai + a látványbeli mellékutcák (MELLEKUTAK): a mellékutca útközeli végét a legközelebbi
// útszakaszra kötjük (a szakaszt a vetületnél kettévágva), a másik vége zsákutca. Az üldöző ezen keres utat.
const NAV = (() => {
  const P = {}, E = [];
  for (const id in NODES) P[id] = [...NODES[id]];
  for (const [a, b] of ROADS) E.push([a, b]);
  let k = 0;
  const kozel = (x, z) => { let best = null; E.forEach((e, i) => { const r = segDist(x, z, P[e[0]][0], P[e[0]][1], P[e[1]][0], P[e[1]][1]); if (!best || r.d < best.d) best = { i, x: r.cx, z: r.cz, d: r.d }; }); return best; };
  const csp = (x, z) => { for (const id in P) if (Math.hypot(P[id][0] - x, P[id][1] - z) < 1.5) return id; return null; };
  const vag = v => {   // a v vetület helyén csomópont (meglévő, vagy a szakasz kettévágva)
    const m = csp(v.x, v.z); if (m) return m;
    const id = '_m' + k++, [a, b] = E[v.i]; P[id] = [v.x, v.z]; E.splice(v.i, 1, [a, id], [id, b]); return id;
  };
  for (const [ax, az, bx, bz] of MELLEKUTAK) {
    const va = kozel(ax, az), vb = kozel(bx, bz), elol = va.d <= vb.d;
    const [nx, nz, v] = elol ? [ax, az, va] : [bx, bz, vb], [fx, fz] = elol ? [bx, bz] : [ax, az];
    let be = csp(nx, nz); if (!be) { be = '_m' + k++; P[be] = [nx, nz]; const c = vag(v); if (c !== be) E.push([be, c]); }
    const ki = '_m' + k++; P[ki] = [fx, fz]; E.push([be, ki]);
  }
  const ADJ = {};
  for (const [a, b] of E) { const d = Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]); (ADJ[a] ||= []).push([b, d]); (ADJ[b] ||= []).push([a, d]); }
  return { P, E, ADJ };
})();
/** A* a navigációs gráfon, két tetszőleges pont között (mindkettőt a legközelebbi szakaszra vetítve).
 *  Visszaad: [[x, z], …] — a vetületek és a csomópontok, a végén maga a cél. */
export function navUt(ax, az, bx, bz) {
  const { P, E, ADJ } = NAV;
  const vet = (x, z) => { let best = null; for (const e of E) { const r = segDist(x, z, P[e[0]][0], P[e[0]][1], P[e[1]][0], P[e[1]][1]); if (!best || r.d < best.d) best = { a: e[0], b: e[1], x: r.cx, z: r.cz, d: r.d }; } return best; };
  const s = vet(ax, az), g = vet(bx, bz);
  const pos = id => id === '_S' ? [s.x, s.z] : id === '_G' ? [g.x, g.z] : P[id];
  const szomszed = u => {
    const out = u === '_S' ? [s.a, s.b].map(v => [v, Math.hypot(P[v][0] - s.x, P[v][1] - s.z)]) : u === '_G' ? [] : [...ADJ[u]];
    if (u === g.a || u === g.b) out.push(['_G', Math.hypot(P[u][0] - g.x, P[u][1] - g.z)]);
    if (u === '_S' && ((s.a === g.a && s.b === g.b) || (s.a === g.b && s.b === g.a))) out.push(['_G', Math.hypot(s.x - g.x, s.z - g.z)]);
    return out;
  };
  const h = id => { const q = pos(id); return Math.hypot(q[0] - g.x, q[1] - g.z); };
  const gs = { _S: 0 }, prev = {}, open = new Map([['_S', h('_S')]]), zart = new Set();
  while (open.size) {
    let u = null, uf = Infinity; for (const [id, f] of open) if (f < uf) { uf = f; u = id; }
    open.delete(u); if (u === '_G') break; zart.add(u);
    for (const [v, w] of szomszed(u)) {
      if (zart.has(v)) continue;
      const ng = gs[u] + w; if (gs[v] === undefined || ng < gs[v]) { gs[v] = ng; prev[v] = u; open.set(v, ng + h(v)); }
    }
  }
  if (gs._G === undefined) return [[bx, bz]];
  const ids = []; for (let u = '_G'; u !== undefined; u = prev[u]) ids.unshift(u);
  const pts = ids.map(id => [...pos(id)]); pts.push([bx, bz]);
  return pts.filter((p, i) => i === 0 || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 0.5);
}

// ---------------------------------------------------------------- figurák és járművek
const CHARS = ['character-male-a', 'character-female-b', 'character-male-c', 'character-female-a', 'character-male-e', 'character-female-c', 'character-male-b', 'character-female-d'];
/**
 * Figura: a valós arányú szereplő (szereplok/szereplo.js), ha a sablonok betöltődtek; különben a régi Kenney-figura.
 * be: szám (névtelen falusi a sorszámból), tartalom-id ('kovacs', 'penzugyor', …) vagy teljes leírás-objektum.
 */
function figura(be, regio = 'falu') {
  if (betoltve()) {
    let spec = be;
    if (typeof be === 'number') spec = falusi(be, regio);
    else if (typeof be === 'string' && !KIOSZTAS[be]) spec = falusi(hashStr(be), regio);
    const sz = szereplo(spec);
    sz.obj.userData.npcFigura = true;
    return sz.obj;
  }
  const idx = typeof be === 'number' ? be : hashStr(String(be));
  const key = 'mini-characters/' + CHARS[idx % CHARS.length];
  const g = new THREE.Group();
  const m = SkeletonUtils.clone(MODELS[key].scene); m.scale.setScalar(2.4); g.add(m);
  m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const mixer = new THREE.AnimationMixer(m), clips = MODELS[key].animations;
  let cur = null;
  g.userData.anim = name => { const c = clips.find(a => a.name === name); if (!c) return; const act = mixer.clipAction(c); if (cur === act) return; act.reset().fadeIn(0.25).play(); if (cur) cur.fadeOut(0.25); cur = act; };
  g.userData.mixer = mixer;
  return g;
}
// NPC-autók (2026-11-28): a Kenney car-kit helyett a saját kombi és platós, színben, kopásban, rendszámban eltérve
// (models/jarmuvek/npcauto.js). A pénzügyőr autója fehér, zöld csíkkal és felirattal: a szöveg mindenhol „a fehér autó”.
const AUTOK = CIVIL;
function autoObj(spec) { const o = npcAuto(spec); peremBe(o); return o; }   // G: peremfény (grafika/anyagok.js)

// ---------------------------------------------------------------- élő világ (2026-11-18): a lakók napi rutinja
// Reggel munkába mennek (major, szőlőhegy, Felvég, kisváros, falusi boltok), délben a piacon vannak, délután
// vissza a munkába, este a kocsma sörkertjében, éjjel otthon (rejtve). Esőben a közeli fedél alá állnak (kocsma
// tornáca, buszmegálló, nagypiaci csarnok), messzebb esernyőt nyitnak. Ha a játékos messze van, a lakó a
// helyére „ugrik” (közben úgyis odasétált volna); a látótávon belül gyalog megy az úton.
const MUNKA = [['major_kp', 14], ['hegy_kp', 16], ['felveg_kp', 12], ['kv_kp', 18], [[246, 10], 6], [[268, 10], 5], ['major_le', 10], ['hegy_ut1', 14]];
const PIAC = { falu: [[241, 31], 9], kisvaros: [[546, 287], 10] };
const KOCSMA = [[213, 11], 6];
export const FEDEL = [{ x: 213, z: 7.2, r: 5.5 }, { x: 222.6, z: 10.9, r: 1.4 }, { x: 548, z: 292, r: 7 }, { x: 241, z: 50, r: 4 }];
// 2026-11-28 („az npc-ket is” maxoljuk ki): templom. A templom (vilag/falu.js, x 254, homlokzat z −4) előtti tér a
// gyülekező, az ajtó a lépcső előtt. Vasárnap a hívők 7:30-tól gyülekeznek, 9:15–10:15 bent vannak (mise), utána
// délig a téren beszélgetnek (a játékidő hatszoros: egy játékóra 10 valós mp, ennél rövidebb ablakba nem érnek oda); hétköznap délelőtt az idős hívők egy része a templom előtt pletykál.
const TEMPLOM = { ter: [254, 4.5], r: 6, ajto: [254, 1.0] };
/** Beszélgető körök: ennyi fő fér egy körbe; a beszélő ennyi mp-enként vált. */
export const KOROK = { max: 5, valt: [3, 7], pletykaTav: 9, pletykaKozos: 7, pletykaIdo: 3.4 };
// elkapott félmondatok a beszélgető körökből (ha a játékos 9 m-en belül van; az egész faluban 7 mp-enként egy)
const PLETYKA = [
  'És akkor mondom neki: Józsikám, ez nem kerítés, ez ideológia.', 'A Terka unokája Pesten tanul. Valami internetet.',
  'Idén olyan a szilva, hogy a fa is szégyelli.', 'A polgármester megint új táblát rakatott. Arra, hogy tilos táblát rakni.',
  'Nem mondom, kinek a fia, de a traktor az árokban van.', 'A buszt megint kihagyták a menetrendből. A buszt magát.',
  'Az orvos azt mondta, kevesebb pálinka. Mondom, akkor kisebb pohár.', 'Láttad a fehér autót? Kétszer is erre jött.',
  'A kocsmáros felesége szerint a kocsmáros szerint minden rendben.', 'Na, ha az eső jön, legalább a kertet nem kell locsolni.',
  'A Kovács-féle pálinkától még a kutya is kiegyenesedik.', 'Ötven éve lakom itt, és még sose láttam ilyet. Tavaly óta.',
  'A posta reggel volt nyitva. Kettőtől háromig reggel.', 'Kérdezte a pap, miért nem jövök. Mondom, jövök, csak a kocsmába.',
  'Az a szomszéd megint a szomszéd szilváját szedi. A szomszéd meg az övét.', 'Hallom, a gyerek kitalált valamit. Mondom, csak ne a kazánt.',
  'Régen minden jobb volt. Csak akkor még nem tudtuk.', 'Mennyi a kenyér? Ne is mondd, már a fele is sok.',
];
/** Állás közbeni mozdulatok: magányos ácsorgó (a sorszám szerint) és a körben hallgató. */
const ALL_EGYEDUL = ['all', 'all_feszes', 'all', 'csipore', 'all'], ALL_HALLGAT = ['all', 'csipore', 'all', 'all_feszes'];
/** Lakói rutin: hol legyen a lakó ebben az órában? {kulcs, pont: csomópont-id vagy [x, z], r: szórás (m), var: [min, max] mp}. */
function rutinCel(n, ora, nap = 1) {
  if (ora < 5.5 || ora >= 23) return { kulcs: 'alszik' };
  const vasarnap = nap % 7 === 0;   // az 1. nap hétfő
  if (vasarnap && n.hivo) {
    if (ora >= 7.5 && ora < 9.25) return { kulcs: 'templom', pont: TEMPLOM.ter, r: TEMPLOM.r, v: [25, 60] };
    if (ora >= 9.25 && ora < 10.25) return { kulcs: 'mise', pont: TEMPLOM.ajto, r: 1, mise: true };
    if (ora >= 10.25 && ora < 12.5) return { kulcs: 'templom_utan', pont: TEMPLOM.ter, r: TEMPLOM.r, v: [25, 60] };
  }
  if (vasarnap && ora >= 7.5 && ora < 18.5) return n.kocsmas && ora >= 12 ? { kulcs: 'kocsma', pont: KOCSMA[0], r: KOCSMA[1], v: [15, 40] } : { kulcs: 'otthon' };
  if (!vasarnap && n.hivo && n.idos && ora >= 8.75 && ora < 11.5) return { kulcs: 'templom', pont: TEMPLOM.ter, r: TEMPLOM.r, v: [20, 50] };
  if (ora < 7.5) return n.korai ? { kulcs: 'munka', pont: n.munka[0], r: n.munka[1], v: [3, 12] } : { kulcs: 'otthon' };
  if (ora < 11.5) return { kulcs: 'munka', pont: n.munka[0], r: n.munka[1], v: [3, 12] };
  if (ora < 13.5 && n.piacos) { const P = PIAC[n.kv ? 'kisvaros' : 'falu']; return { kulcs: 'piac', pont: P[0], r: P[1], v: [4, 14] }; }
  if (ora < 17) return { kulcs: 'munka', pont: n.munka[0], r: n.munka[1], v: [3, 12] };
  if (ora < 18.5) return { kulcs: 'otthon' };
  if (n.kocsmas) return { kulcs: 'kocsma', pont: KOCSMA[0], r: KOCSMA[1], v: [10, 30] };
  return { kulcs: 'otthon' };
}
let _ernyoGeo = null;
function ernyo(seed) {
  _ernyoGeo ||= { lap: new THREE.ConeGeometry(0.62, 0.3, 8, 1, true), bot: new THREE.CylinderGeometry(0.012, 0.012, 1.05, 5) };
  const g = new THREE.Group(); g.name = 'esernyo';
  const szin = [0x1a1a1e, 0x6a1a1a, 0x1a2a4a, 0x2a4a2a, 0x8a6a2a][seed % 5];
  const lap = new THREE.Mesh(_ernyoGeo.lap, new THREE.MeshStandardMaterial({ color: szin, roughness: 0.6, side: THREE.DoubleSide }));
  lap.position.y = 2.05; lap.castShadow = true; g.add(lap);
  const bot = new THREE.Mesh(_ernyoGeo.bot, new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 0.7 })); bot.position.y = 1.5; g.add(bot);
  g.position.set(0.16, 0, 0.12); g.rotation.z = -0.06;
  return g;
}
export { ernyo };

export class NpcRendszer {
  constructor(V, scene) { this.V = V; this.scene = scene; this.lista = []; this.rnd = mulberry(77); this.jatekosPoz = null; this.jatekosVezet = false; this.ora = 10; this.eso = 0; this.cam = null; this.rutin = true; this.ido = 0; this.tudat = new Jarokelok(this); this.nap = 1; this.csop = []; this.pletykaDb = 0; this._pletykaT = 0; }
  /** Véletlen NPC-k indítása: gyalogos falusiak a lakott részeken, autók és traktor az utakon. */
  indit({ gyalogos = 12, auto = 4, arusok = true } = {}) {
    const R = this.rnd;
    if (arusok) (this.V.arusok || []).forEach((a, i) => this.allo(a.x, a.z, a.ry, i));
    const lakott = ['falu_kp', 'felveg_le', 'felveg_kp', 'kapu', 'kv_kp', 'kv_be', 'hegy_kp', 'falu_kp', 'kv_kp'];
    for (let i = 0; i < gyalogos; i++) {
      const home = lakott[i % lakott.length];
      const o = figura(i, home.startsWith('kv_') ? 'kisvaros' : 'falu'); this.scene.add(o);
      const n = { tipus: 'gyalogos', obj: o, seb: 1.25 + R() * 0.35, home, oldal: R() < 0.5 ? -1 : 1, var: 0, pts: [], i: 0,
        munka: MUNKA[(i * 3) % MUNKA.length], piacos: R() < 0.7, kocsmas: R() < 0.6, korai: R() < 0.5, kv: home.startsWith('kv_'), rutT: R() * 4, idx: i };
      if (n.kv) n.munka = MUNKA[3];
      // hívő-e, idős-e (külön véletlensorból, hogy a meglévő NPC-k és autók sorsolása ne változzon)
      const R2 = mulberry(i * 31 + 5);
      n.idos = o.userData.szereplo?.spec.kor === 'idos'; n.hivo = R2() < (n.idos ? 0.85 : 0.45);
      n.csopLat = new THREE.Vector3();
      const [x, z] = NODES[home]; o.position.set(x + (R() - 0.5) * 30, 0, z + (R() - 0.5) * 6);
      this._ujCel(n, true);
      this.lista.push(n);
    }
    for (let i = 0; i < auto; i++) {
      const spec = AUTOK[i % AUTOK.length];
      const o = autoObj(spec); this.scene.add(o); o.userData.lampak(this.lampaBe);
      const ids = Object.keys(NODES), start = ids[Math.floor(R() * ids.length)];
      const n = { tipus: 'auto', obj: o, max: spec.fajta === 'platos' ? 10 + R() * 2 : 12 + R() * 3, seb: 0, sav: 1.35, pts: [], i: 0, start };
      o.position.set(NODES[start][0], 0, NODES[start][1]);
      this._ujCel(n, true);
      this.lista.push(n);
    }
  }
  _ujCel(n, elso = false) {
    const R = this.rnd, ids = Object.keys(NODES);
    const p = n.obj.position;
    let cel;
    if (n.tipus === 'gyalogos') { this._csopKilep(n); n.marad = 0; }
    if (n.tipus === 'gyalogos' && this.rutin && this._rutinLep(n, elso)) return;
    if (n.tipus === 'gyalogos') {
      // a gyalogos a lakóhelye körül sétál: a szomszédos csomópontok felé, vagy egy véletlen pontra a közelben
      const nb = ADJ[n.home].map(e => e[0]);
      cel = R() < 0.5 ? n.home : nb[Math.floor(R() * nb.length)];
      const [cx, cz] = NODES[cel];
      const L = Math.hypot(cx - p.x, cz - p.z);
      const pts = ut([p.x, p.z], L > 140 ? [p.x + (cx - p.x) * 140 / L, p.z + (cz - p.z) * 140 / L] : cel);
      n.pts = eltol(pts, n.oldal * 3.6); n.i = 1;
      n.var = elso ? R() * 4 : 2 + R() * 6;
    } else {
      do { cel = ids[Math.floor(R() * ids.length)]; } while (Math.hypot(NODES[cel][0] - p.x, NODES[cel][1] - p.z) < 60);
      n.pts = eltol(ut([p.x, p.z], cel), n.sav); n.i = 1;
      n.var = elso ? 0 : 1 + R() * 3;
    }
  }
  /** A rutin szerinti következő cél; false: otthon van (a régi séta a lakóhelye körül). */
  _rutinLep(n, elso) {
    const R = this.rnd, p = n.obj.position;
    let c = rutinCel(n, this.ora, this.nap);
    // eső: a közeli fedél alá (80 m-en belül), különben esernyővel megy tovább (a misén bent marad)
    n.fedett = false;
    if (c.kulcs !== 'mise') n.bent = false;
    if (this.eso > 0.3 && c.kulcs !== 'alszik' && c.kulcs !== 'mise') {
      let f = null, fd = 80;
      for (const F of FEDEL) { const d = Math.hypot(F.x - p.x, F.z - p.z); if (d < fd) { fd = d; f = F; } }
      if (f) c = { kulcs: 'fedel' + f.x, pont: [f.x, f.z], r: f.r, v: [20, 40], fedel: true };
    }
    if (c.kulcs !== n.celKulcs) { n.celKulcs = c.kulcs; n.ott = false; }
    if (c.kulcs === 'alszik' && !elso && !n.alszik) {
      // éjjel haza: ha a játékos látja (150 m-en belül), előbb hazasétál, és csak otthon tűnik el (eddig a szeme
      // előtt vált semmivé a kocsma sörkertjéből 23 órakor); amint kiér a látómezőből, otthon van (rutin-ütemben nézve)
      const [hx, hz] = NODES[n.home];
      if (this._latja(p.x, p.z) && Math.hypot(hx - p.x, hz - p.z) > 25) {
        const pts = ut([p.x, p.z], n.home);
        n.pts = pts.length > 2 ? eltol(pts, n.oldal * 3.6) : pts; n.i = 1; n.var = 0.2 + R() * 1.2; return true;
      }
    }
    n.alszik = c.kulcs === 'alszik';
    if (n.alszik) {
      // éjjel otthon: rejtve, a lakóhelyén
      const [hx, hz] = NODES[n.home]; p.set(hx + (R() - 0.5) * 20, 0, hz + (R() - 0.5) * 6); p.y = this.V.talaj(p.x, p.z);
      n.pts = []; n.var = 30; return true;
    }
    if (c.mise) {
      // mise: ha a játékos látja, az ajtóig sétál és ott bemegy (rejtve); ha nem látja, már bent van
      const tav = this.cam ? Math.hypot(p.x - this.cam.x, p.z - this.cam.z) : 1e9, d = Math.hypot(c.pont[0] - p.x, c.pont[1] - p.z);
      if (elso || d < 4 || !this._latja(p.x, p.z)) {
        p.set(c.pont[0] + (R() - 0.5) * 1.5, 0, c.pont[1]); p.y = this.V.talaj(p.x, p.z);
        n.bent = true; n.pts = []; n.var = 20; return true;
      }
      const pts = this._utvonal(n, c.pont[0], c.pont[1], d);
      n.pts = pts.length > 2 ? eltol(pts.slice(0, -1), n.oldal * 3.6).concat([pts[pts.length - 1]]) : pts; n.i = 1; n.var = 0.2 + R(); return true;
    }
    if (c.kulcs === 'otthon') {
      const [hx, hz] = NODES[n.home], tav = this.cam ? Math.hypot(p.x - this.cam.x, p.z - this.cam.z) : 1e9;
      if (Math.hypot(hx - p.x, hz - p.z) > 60 && !this._latja(p.x, p.z) && !this._latja(hx, hz)) { p.set(hx + (R() - 0.5) * 30, 0, hz + (R() - 0.5) * 6); p.y = this.V.talaj(p.x, p.z); }
      return false;
    }
    const [cx, cz] = typeof c.pont === 'string' ? NODES[c.pont] : c.pont;
    const d = Math.hypot(cx - p.x, cz - p.z);
    const tav = this.cam ? Math.hypot(p.x - this.cam.x, p.z - this.cam.z) : 1e9;
    if (!n.ott && d > c.r) {
      const tx = cx + (R() - 0.5) * c.r, tz = cz + (R() - 0.5) * c.r;
      // messze a játékostól: azonnal ott van (közben úgyis odasétált volna)
      // (2026-11-28: a „messze” helyett „nem látja”: a látómezőn kívül, 25 m-en túl; a kamera mögött is)
      if (elso || (!this._latja(p.x, p.z) && !this._latja(tx, tz)) || (tav > 170 && d > 400)) {
        p.set(tx, this.V.talaj(tx, tz), tz); n.ott = true; n.pts = []; n.var = elso ? R() * 6 : 1 + R() * 3; n.fedett = !!c.fedel; return true;
      }
      const pts = this._utvonal(n, tx, tz, d);
      n.pts = pts.length > 2 ? eltol(pts.slice(0, -1), n.oldal * 3.6).concat([pts[pts.length - 1]]) : pts; n.i = 1;
      n.var = 0.3 + R() * 1.5; n.ott = d < c.r * 2; return true;
    }
    n.ott = true; n.fedett = !!c.fedel;
    // a célterületen: odasétál egy beszélgető körhöz (vagy újat nyit), és ott ácsorog (kocsmában, fedél alatt hosszabban).
    // Eddig a várakozás a séta ELŐTT volt, egy véletlen ponton, egyedül: a tér szétszórt, egymásra nem néző emberekből állt.
    let t = R() < 0.82 ? this._csopHely(n, c.kulcs, cx, cz, c.r) : null;
    if (!t) { const a = R() * 6.283, r = R() * c.r; t = [cx + Math.sin(a) * r, cz + Math.cos(a) * r]; }
    n.pts = [[p.x, p.z], t]; n.i = 1;
    n.var = 0.2 + R() * 0.8;
    n.marad = c.v[0] + R() * (c.v[1] - c.v[0]);
    return true;
  }
  // ------------------------------------------------ beszélgető körök (2026-11-28)
  /** Kör a célterületen: csatlakozik egy (azonos célú, nem teli) körhöz, vagy újat nyit; a kör helye a szabad
   *  helyre esik. Visszaadja a saját helyét a körön (a többiektől a lehető legnagyobb szögtávolságra), vagy null-t. */
  _csopHely(n, kulcs, cx, cz, r) {
    const R = this.rnd;
    let g = null, gdb = 1e9;
    for (const q of this.csop) {
      if (q.kulcs !== kulcs || q.tagok.size >= KOROK.max || Math.hypot(q.x - cx, q.z - cz) > r + 2) continue;
      if (q.tagok.size < gdb) { gdb = q.tagok.size; g = q; }
    }
    // nyitott kör mellett is nyílik néha új (két-három kör egy téren életszerűbb, mint egy nagy)
    if (!g || (g.tagok.size >= 2 && R() < 0.3)) {
      let x = 0, z = 0, jo = false;
      for (let k = 0; k < 8 && !jo; k++) { const a = R() * 6.283, rr = Math.sqrt(R()) * r; x = cx + Math.sin(a) * rr; z = cz + Math.cos(a) * rr; jo = !this._foglalt(x, z, 1.3); }
      if (!jo) return null;
      g = { x, z, kulcs, tagok: new Set(), beszelo: null, t: 1 + R() * 2, szog: R() * 6.283 };
      this.csop.push(g);
    }
    const sugar = 0.6 + 0.13 * Math.min(g.tagok.size + 1, KOROK.max);
    let best = null, bd = -1;
    for (let k = 0; k < 12; k++) {
      const a = g.szog + k * Math.PI / 6, x = g.x + Math.sin(a) * sugar, z = g.z + Math.cos(a) * sugar;
      if (this._foglalt(x, z, 0.3)) continue;
      let m = 7; for (const t of g.tagok) { const da = Math.abs(Math.atan2(Math.sin(a - t.csopSzog), Math.cos(a - t.csopSzog))); m = Math.min(m, da); }
      if (m > bd) { bd = m; best = a; }
    }
    if (best == null) { if (!g.tagok.size) this.csop.splice(this.csop.indexOf(g), 1); return null; }
    g.tagok.add(n); n.csop = g; n.csopSzog = best;
    return [g.x + Math.sin(best) * sugar, g.z + Math.cos(best) * sugar];
  }
  _home(n) { return NODES[n.home]; }
  /** Látja-e a játékos a pontot: 170 m-en belül, és 25 m-en belül bárhol, azon túl a kamera ±65°-os látómezejében. */
  _latja(x, z) {
    const c = this.cam; if (!c) return false;
    const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz);
    if (d > 170) return false; if (d < 25 || !this.kameraObj) return true;
    const f = this._kf ||= new THREE.Vector3(); this.kameraObj.getWorldDirection(f);
    const fl = Math.hypot(f.x, f.z) || 1;
    return (dx * f.x + dz * f.z) / (d * fl) > 0.42;
  }
  /** Útvonal a célig: 40 m-en belül, ha rálát, egyenesen (az útgráf legközelebbi csomópontja messze lehet), különben
   *  az útgráfon, a látómezőn kívülről indulva rövidítve. */
  _utvonal(n, tx, tz, d) {
    const p = n.obj.position;
    if (d < 40 && this._lat(p.x, p.z, tx, tz, 0.4)) return [[p.x, p.z], [tx, tz]];
    return this._kozelebb(n, ut([p.x, p.z], [tx, tz]), tx, tz, d);
  }
  /** A látómezőn kívülről induló, messzi (> 40 m) útnál a gyalogos az út utolsó olyan pontjára ugrik, amelyet a játékos
   *  nem lát és legalább 18 m-re van a céltól — onnan sétál be (a játékidő hatszoros: gyalog egy órányi gyülekezőbe
   *  14 m-ről érne oda). Visszaadja a (rövidített) útvonalat. */
  _kozelebb(n, pts, tx, tz, d) {
    const p = n.obj.position;
    if (d < 40 || pts.length < 3 || this._latja(p.x, p.z)) return pts;
    for (let k = pts.length - 2; k >= 1; k--) {
      const q = pts[k]; if (Math.hypot(q[0] - tx, q[1] - tz) < 18 || this._latja(q[0], q[1])) continue;
      p.set(q[0], this.V.talaj(q[0], q[1]), q[1]); return pts.slice(k).map((v, i) => i ? v : [q[0], q[1]]);
    }
    return pts;
  }
  _csopKilep(n) {
    const g = n.csop; n.allCsop = false;
    const sz = n.obj.userData.szereplo; if (sz && sz.nezCel === n.csopLat) sz.nez(null);
    if (!g) return;
    g.tagok.delete(n); n.csop = null; if (g.beszelo === n) g.beszelo = null;
    if (!g.tagok.size) this.csop.splice(this.csop.indexOf(g), 1);
  }
  /** A körök beszélőváltása (képkockánként, a körök száma kicsi) és az elkapott félmondat a közelben. */
  _korok(dt) {
    const R = this.rnd, jp = this.jatekosPoz;
    if (this._pletykaT > 0) this._pletykaT -= dt;
    for (const g of this.csop) {
      if ((g.t -= dt) > 0) continue;
      let db = 0; for (const m of g.tagok) if (m.allCsop) db++;
      if (db < 2) { g.beszelo = null; g.t = 1; continue; }
      let k = Math.floor(R() * db), uj = null;
      for (const m of g.tagok) if (m.allCsop && k-- <= 0 && m !== g.beszelo) { uj = m; break; }
      g.beszelo = uj || g.beszelo; g.t = KOROK.valt[0] + R() * (KOROK.valt[1] - KOROK.valt[0]);
      const b = g.beszelo;
      if (b && jp && this.onKiallt && !this.jatekosVezet && this._pletykaT <= 0 && b.obj.visible && Math.hypot(b.obj.position.x - jp.x, b.obj.position.z - jp.z) < KOROK.pletykaTav) {
        if (this.onKiallt(b, PLETYKA[Math.floor(R() * PLETYKA.length)], KOROK.pletykaIdo) !== false) { this._pletykaT = KOROK.pletykaKozos; this.pletykaDb++; }
      }
    }
  }
  /** Ácsorgás: a körben a beszélő felé (vagy a kör közepe felé) fordul, a beszélő gesztikulál, a többi hallgat;
   *  egyedül a sorszáma szerinti mozdulattal áll (nem mindenki ugyanazt a tétlen klipet játssza, egy ütemben). */
  _allo(n, dt) {
    const o = n.obj, sz = o.userData.szereplo;
    if (!sz) { o.userData.anim('idle'); return; }
    const g = n.allCsop ? n.csop : null;
    const fazis = (n.idx * 0.377) % 1;
    if (g && g.tagok.size >= 2) {
      const b = g.beszelo;
      sz.anim(b === n ? (n.idx % 2 ? 'gesztikulal' : 'beszel') : ALL_HALLGAT[n.idx % ALL_HALLGAT.length], { fazis });
      if (!(n.nezC && n.nezT > FORGALOM.nezSzunet - 4) && !n.fordulC) {
        const tx = b && b !== n ? b.obj.position.x : g.x, tz = b && b !== n ? b.obj.position.z : g.z;
        let dr = Math.atan2(tx - o.position.x, tz - o.position.z) - o.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr));
        o.rotation.y += dr * Math.min(1, dt * 2.5);
        if (b && b !== n && (!sz.nezCel || sz.nezCel === n.csopLat)) { n.csopLat.set(b.obj.position.x, b.obj.position.y + 1.55, b.obj.position.z); sz.nez(n.csopLat); }
        else if (sz.nezCel === n.csopLat) sz.nez(null);
      }
    } else sz.anim(ALL_EGYEDUL[n.idx % ALL_EGYEDUL.length], { fazis });
  }
  /** Álló figura (árus, kocsmáros): helyben áll, néha körülnéz. */
  allo(x, z, ry = 0, idx = 0) {
    const o = figura(typeof idx === 'number' ? idx + 3 : idx); o.position.set(x, this.V.talaj(x, z), z); o.rotation.y = ry; this.scene.add(o);
    o.userData.anim('idle');
    const n = { tipus: 'allo', obj: o, ry0: ry, t: this.rnd() * 10, idx };   // idx: az árus sorszáma vagy a vevő id-je (js/eroszak/ kulcsa)
    this.lista.push(n); return n;
  }
  /** Járőrautó a megadott útvonalon (pontlista vagy ut() eredménye). o: {seb, sav, kesz()}. Visszaad egy NPC-leírót. */
  jaror(pontok, o = {}) {
    const obj = autoObj(JAROR); this.scene.add(obj); obj.userData.lampak(this.lampaBe); obj.userData.ejjel = this.lampaBe;
    const pts = eltol(pontok, o.sav ?? 1.35);
    obj.position.set(pts[0][0], this.V.talaj(pts[0][0], pts[0][1]), pts[0][1]);
    const n = { tipus: 'jaror', obj, max: o.seb ?? 11, seb: 0, pts, i: 1, var: 0, kesz: o.kesz, egyszer: true };
    this.lista.push(n);
    return n;
  }
  /** A rutin állapota (méréshez, próbához): {kulcs: db}. */
  rutinAllapot() {
    const db = {}; for (const n of this.lista) if (n.tipus === 'gyalogos') { const k = n.alszik ? 'alszik' : n.fedett ? 'fedel' : (n.celKulcs || 'otthon'); db[k] = (db[k] || 0) + 1; }
    return { ora: this.ora, eso: this.eso, db, ernyo: this.lista.filter(n => n.ernyo?.visible).length };
  }
  torol(n) { n._alszik = null; n.obj.removeFromParent(); this.lista.splice(this.lista.indexOf(n), 1); }
  /** Az üldöző autónak foglalt-e a pont (ház, fa, kút, víz); pad: ráhagyás m-ben. */
  _foglalt(x, z, pad = 0.9) { const c = this.V.utk?.inside(x, z, pad); return !!((c && !(c.h != null && c.h < 0) && !c.belter) || this.V.vizben?.(x, z)); }
  /** Rálátás: az a→b egyenes 1,5 m-enként szabad-e (pad: ráhagyás; 1,5 m = a kocsi fél szélessége + kanyarráhagyás). */
  _lat(ax, az, bx, bz, pad = 1.5) {
    const d = Math.hypot(bx - ax, bz - az), k = Math.ceil(d / 1.5);
    for (let i = 1; i <= k; i++) { const t = i / k; if (this._foglalt(ax + (bx - ax) * t, az + (bz - az) * t, pad)) return false; }
    return true;
  }
  /** Helyi rács-A* (1,5 m-es cella, 1,4 m ráhagyás, 8 szomszéd, sarkot nem vág) a két pont köré húzott ablakban.
   *  A foglaltságot lustán, csak a kibontott cellákra kérdezi. Visszaad: kihúzott pontlista (az indulás nélkül) vagy null. */
  _racsUt(ax, az, bx, bz) {
    const C = 1.5, M = 14, x0 = Math.min(ax, bx) - M, z0 = Math.min(az, bz) - M;
    const W = Math.ceil((Math.max(ax, bx) + M - x0) / C) + 1, H = Math.ceil((Math.max(az, bz) + M - z0) / C) + 1, N = W * H;
    if (N > 12000) return null;
    const blk = new Uint8Array(N), cx = i => x0 + (i % W) * C, cz = i => z0 + Math.floor(i / W) * C;
    const szabad = i => { if (!blk[i]) blk[i] = this._foglalt(cx(i), cz(i), 1.4) ? 2 : 1; return blk[i] === 1; };
    const ci = (x, z) => Math.round((z - z0) / C) * W + Math.round((x - x0) / C);
    const s = ci(ax, az); let g = ci(bx, bz); blk[s] = 1;
    if (!szabad(g)) {   // a cél foglalt (útpont a tér zsúfoltjában): a legközelebbi szabad cella
      const gx = g % W, gz = Math.floor(g / W); let best = -1, bd = 1e9;
      for (let r = 1; r <= 6 && best < 0; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        const X = gx + dx, Z = gz + dz; if (X < 0 || Z < 0 || X >= W || Z >= H) continue;
        const j = Z * W + X; if (szabad(j) && dx * dx + dz * dz < bd) { bd = dx * dx + dz * dz; best = j; }
      }
      if (best < 0) return null; g = best;
    }
    const gS = new Float32Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), zart = new Uint8Array(N);
    const hp = [], hf = [];   // bináris kupac (index, f)
    const push = (i, f) => { let k = hp.length; hp.push(i); hf.push(f); while (k) { const q = (k - 1) >> 1; if (hf[q] <= f) break; hp[k] = hp[q]; hf[k] = hf[q]; k = q; } hp[k] = i; hf[k] = f; };
    const pop = () => { const top = hp[0], li = hp.pop(), lf = hf.pop(); if (hp.length) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= hp.length) break; if (c + 1 < hp.length && hf[c + 1] < hf[c]) c++; if (hf[c] >= lf) break; hp[k] = hp[c]; hf[k] = hf[c]; k = c; } hp[k] = li; hf[k] = lf; } return top; };
    const gx = g % W, gz = Math.floor(g / W);
    const h = i => { const dx = Math.abs(i % W - gx), dz = Math.abs(Math.floor(i / W) - gz); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
    gS[s] = 0; push(s, h(s)); let lepes = 0;
    while (hp.length && lepes++ < 6000) {
      const u = pop(); if (zart[u]) continue; zart[u] = 1; if (u === g) break;
      const ux = u % W, uz = Math.floor(u / W);
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue; const X = ux + dx, Z = uz + dz; if (X < 0 || Z < 0 || X >= W || Z >= H) continue;
        const v = Z * W + X; if (zart[v] || !szabad(v)) continue;
        if (dx && dz && (!szabad(uz * W + X) || !szabad(Z * W + ux))) continue;
        const ng = gS[u] + (dx && dz ? 1.414 : 1); if (ng < gS[v]) { gS[v] = ng; prev[v] = u; push(v, ng + h(v)); }
      }
    }
    if (!zart[g]) return null;
    const cel = []; for (let u = g; u !== -1 && u !== s; u = prev[u]) cel.unshift([cx(u), cz(u)]);
    // kihúzás: mindig a legtávolabbi, egyenesen elérhető rácspontra
    const out = []; let px = ax, pz = az, i = 0;
    while (i < cel.length) { let j = cel.length - 1; while (j > i && !this._lat(px, pz, cel[j][0], cel[j][1])) j--; out.push(cel[j]); [px, pz] = cel[j]; i = j + 1; }
    return out;
  }
  /** Útterv az üldözéshez: ha a célra van rálátás (nyílt terep, tér), toronyiránt (n.ut = null); különben az útgráfon
   *  (A*, 25 m-en belül csak a cél), és ha az első útpontra sincs rálátás, odáig helyi rács-A*. A cél maga nincs a
   *  listában: a lista végén a mozgó célt követi. */
  _utTerv(n, tx, tz) {
    const p = n.obj.position, t0 = performance.now();
    n.utT = 1.2; n.utCel = [tx, tz]; n.ut = null; n.wi = 0;
    if (!this._lat(p.x, p.z, tx, tz)) {
      const d = Math.hypot(tx - p.x, tz - p.z);
      let W = d < 25 ? [] : navUt(p.x, p.z, tx, tz).slice(0, -1);
      const L = [...W, [tx, tz]];
      let k = -1; for (let i = Math.min(L.length - 1, 4); i >= 0; i--) if (this._lat(p.x, p.z, L[i][0], L[i][1])) { k = i; break; }
      if (k === L.length - 1) W = [];          // a cél mégis látszik egy útponton át: toronyiránt
      else if (k >= 0) W = W.slice(k);
      else {                                    // az első útpont sem látszik: helyi rács-A* odáig (legfeljebb 70 m-re)
        let [gx, gz] = L[0]; const l = Math.hypot(gx - p.x, gz - p.z), kurt = l > 70;
        if (kurt) { gx = p.x + (gx - p.x) / l * 70; gz = p.z + (gz - p.z) / l * 70; }
        const r = this._racsUt(p.x, p.z, gx, gz);
        if (r) W = [...r, ...(kurt ? W : W.slice(1))];
      }
      if (W.length) n.ut = W;
    }
    const ms = performance.now() - t0; n.terv = (n.terv || 0) + 1; n.tervMs = (n.tervMs || 0) + ms; n.tervMax = Math.max(n.tervMax || 0, ms);
  }
  /** Üldözés: n.uldoz() → {x, z, vx, vz} (a cél és a sebessége). A cél elé tart (előretartás); 1,2 mp-enként vagy
   *  15 m-es célelmozdulásnál újratervez (_utTerv): toronyiránt, ha rálát, különben az útgráfon / a rácson át.
   *  Véges kormányzás (nem fordul helyben), a célhoz közel a sebességéhez igazodik. Az útvonalra a hívó vezeti
   *  vissza (uldozVege). */
  _uldoz(n, dt) {
    const o = n.obj, p = o.position, c = n.uldoz(); if (!c) { n.uldoz = null; return; }
    const dCel = Math.hypot(c.x - p.x, c.z - p.z);
    n.utT = (n.utT ?? 0) - dt;
    if (n.utT <= 0 || !n.utCel || Math.hypot(c.x - n.utCel[0], c.z - n.utCel[1]) > 15) this._utTerv(n, c.x, c.z);
    // útpont-követés: továbblép, ha a következőre (illetve a célra) már egyenesen rálát (0,25 mp-enként nézi), vagy
    // 1,8 m-re elérte az útpontot. Ha elhaladt mellette, és a következő nem látszik, újratervez (nem köröz).
    if (n.ut) {
      n.latT = (n.latT || 0) - dt;
      const w0 = n.ut[n.wi], wd = Math.hypot(w0[0] - p.x, w0[1] - p.z);
      if (wd < 1.8) n.wi++;
      else if (n.latT <= 0 || wd < 5) {
        n.latT = 0.25; const q = n.ut[n.wi + 1] || [c.x, c.z];
        if (this._lat(p.x, p.z, q[0], q[1])) n.wi++;
        else if (wd < 5 && Math.sin(o.rotation.y) * (w0[0] - p.x) + Math.cos(o.rotation.y) * (w0[1] - p.z) < 0) n.utT = Math.min(n.utT, 0.1);
      }
      if (n.wi >= n.ut.length) n.ut = null;
    }
    const w = n.ut?.[n.wi];
    let tx, tz;
    if (w) { tx = w[0]; tz = w[1]; }
    else { const elo = Math.min(1.2, dCel / Math.max(8, n.seb)); tx = c.x + (c.vx || 0) * elo; tz = c.z + (c.vz || 0) * elo; }   // előretartás: ahová a cél ér
    {   // élő forgalom: az előtte (14 m-en belül) a nyomvonalán álló civil autót kikerüli — a célpontot oldalra tolja
      const hy = Math.sin(o.rotation.y), hz = Math.cos(o.rotation.y);
      for (const m of this.lista) {
        if (m.tipus !== 'auto') continue;
        const rx = m.obj.position.x - p.x, rz = m.obj.position.z - p.z, el = rx * hy + rz * hz;
        if (el < 1 || el > 14) continue;
        const ol = rx * hz - rz * hy;   // + : a civil a bal oldalán (x kelet, z dél)
        if (Math.abs(ol) >= FORGALOM.kerulOld) continue;
        const tol = (FORGALOM.kerulOld - Math.abs(ol)) * (ol >= 0 ? -1 : 1) * 1.6;
        tx += hz * tol; tz -= hy * tol;
      }
    }
    const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
    // akadálykerülés: a cél felé eső irányból kifelé legyezve az első, amerre 3/6/9 m-en nincs ütköző (ház, fa, kút, víz)
    const ry0 = Math.atan2(dx, dz);
    const foglalt = (x, z) => this._foglalt(x, z, 0.9);
    const szabad = a => { for (const s of [3, 6, 9]) { if (s > d + 2) break; if (foglalt(p.x + Math.sin(a) * s, p.z + Math.cos(a) * s)) return false; } return true; };
    let ry = null;
    for (const k of [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2]) { const a = ry0 + k * (n.kerul || 1); if (szabad(a)) { ry = a; if (k) n.kerul = Math.sign(k * (n.kerul || 1)); break; } }
    const elakadt = ry === null; if (elakadt) ry = ry0 + Math.PI * 0.5 * (n.kerul || 1);
    let dr = ry - o.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr));
    const fordul = 1.7 * Math.min(1, 0.75 + n.seb / 12);   // rad/s, árkád-kormány: állva is fordul (így jön ki a sarokból)
    o.rotation.y += THREE.MathUtils.clamp(dr, -fordul * dt, fordul * dt);
    // nagy szögnél lassít (kanyar), közel a cél sebességére áll be, hogy ne lökje el
    const cs = Math.hypot(c.vx || 0, c.vz || 0);
    let cel2 = n.max * (Math.abs(dr) > 1.2 ? 0.35 : Math.abs(dr) > 0.5 ? 0.7 : 1);
    if (w) {   // útpont előtt a következő szakasz törése szerint lassít (kanyar)
      const q = n.ut[n.wi + 1] || [c.x, c.z], ex = q[0] - w[0], ez = q[1] - w[1], el = Math.hypot(ex, ez) || 1;
      const tores = Math.acos(THREE.MathUtils.clamp((dx * ex + dz * ez) / ((d || 1) * el), -1, 1));
      if (d < 8 + n.seb * 0.9) cel2 = Math.min(cel2, Math.max(7, n.max * Math.cos(tores / 2) ** 2));
    }
    if (dCel < 14) cel2 = Math.min(cel2, cs + (dCel - 7) * 0.8);
    if (elakadt) cel2 = Math.min(cel2, 3);
    // féktáv: a mostani menetirányban mért szabad út szerint (9 m/s² lassítással meg tudjon állni a fal előtt)
    const sy = Math.sin(o.rotation.y), cy = Math.cos(o.rotation.y);
    let szabadUt = 16; for (let s = 2.5; s <= 16; s += 1.5) if (foglalt(p.x + sy * s, p.z + cy * s)) { szabadUt = s; break; }
    cel2 = Math.min(cel2, Math.sqrt(2 * 9 * Math.max(0, szabadUt - 2.4)));
    n.seb += THREE.MathUtils.clamp(Math.max(0, cel2) - n.seb, -9 * dt, 4.5 * dt);
    // tolatás: ha 0,25–0,5 mp-nél tovább fal előtt áll, 1,1 mp-ig hátramenet, közben az orra a cél felé fordul
    if (n.hatra > 0) {
      n.hatra -= dt; n.seb = 0;
      o.rotation.y += THREE.MathUtils.clamp(dr, -fordul * dt, fordul * dt) * 0.6;   // hátrálva is a cél felé fordul az orra
      const bx = p.x - Math.sin(o.rotation.y) * 4.5 * dt, bz = p.z - Math.cos(o.rotation.y) * 4.5 * dt;
      if (!foglalt(bx - Math.sin(o.rotation.y) * 2.2, bz - Math.cos(o.rotation.y) * 2.2)) { p.x = bx; p.z = bz; } else n.hatra = 0;
    } else {
      const v = n.seb * dt, nx = p.x + Math.sin(o.rotation.y) * v, nz = p.z + Math.cos(o.rotation.y) * v;
      if (foglalt(nx + Math.sin(o.rotation.y) * 1.2, nz + Math.cos(o.rotation.y) * 1.2)) {   // az orra előtt fal: megáll, csak fordul
        n.seb = 0; n.blokk = (n.blokk || 0) + dt;
        if (n.blokk > (Math.abs(dr) > 0.6 ? 0.25 : 0.5)) { n.hatra = 1.1; n.blokk = 0; n.utT = 0; }
      } else {
        p.x = nx; p.z = nz;
        // a féktáv-korlát is megállíthatja a fal előtt: ugyanúgy számít beragadásnak
        if (n.seb < 0.8 && szabadUt < 4.5) { n.blokk = (n.blokk || 0) + dt; if (n.blokk > 0.4) { n.hatra = 1.1; n.blokk = 0; n.utT = 0; } } else n.blokk = 0;
      }
    }
    p.y = this.V.talaj(p.x, p.z);
    // villogó: a tetőn két kék búra kettős villanással, kék fényudvar és talajvillanás (npcauto.js)
    if (!o.userData.villogoBe?.()) o.userData.villogo?.(true);
  }
  /** Az üldözés vége: a kék fény le, a járőr a legközelebbi hátralévő útpont felé indul vissza. */
  uldozVege(n) {
    n.uldoz = null; n.ut = null; n.utCel = null; n.obj.userData.villogo?.(false);
    let best = n.i, bd = Infinity;
    for (let i = n.i; i < n.pts.length; i++) { const d = Math.hypot(n.pts[i][0] - n.obj.position.x, n.pts[i][1] - n.obj.position.z); if (d < bd) { bd = d; best = i; } }
    n.i = best;
  }
  /** Élő forgalom (TERV-v7 3. pont): a szirénázó járőr elől a civil autó félrehúzódik és megáll, a gyalogos odanéz és
   *  odakiabál. A szirénák listája képkockánként egyszer épül. */
  _szirenak() {
    const L = this._szL ||= []; L.length = 0;
    for (const m of this.lista) if (m.uldoz) L.push(m);
    return L;
  }
  /** A civil autó a sín (a sávja) helyére: a félrehúzódás oldaleltolását leveszi a pozícióról. */
  _felreLe(n) { if (n.felre) { n.obj.position.x -= n.fpx * n.felre; n.obj.position.z -= n.fpz * n.felre; } }
  /** Eldönti, kell-e félreállni, és visszateszi az oldaleltolást (a menetirány jobb oldalára, az út széle felé). */
  _felreFel(n, dt, SZ) {
    const o = n.obj, p = o.position, sy = Math.sin(o.rotation.y), cy = Math.cos(o.rotation.y);
    for (const s of SZ) {
      const q = s.obj.position, rx = p.x - q.x, rz = p.z - q.z, d = Math.hypot(rx, rz);
      if (d > FORGALOM.felreTav) continue;
      // a járőr mögötte jön, vagy szemből/oldalról közel van: mindkét esetben félreáll (a sziréna mindenkit leszorít)
      const elotte = rx * Math.sin(s.obj.rotation.y) + rz * Math.cos(s.obj.rotation.y);
      if (elotte > -6 || d < FORGALOM.felreKozel) { n.felreT = FORGALOM.felreTart; break; }
    }
    let cel = 0;
    if (n.felreT > 0) {
      n.felreT -= dt;
      // csak annyira húzódik, amennyi hely van (ház, fa, víz): 2,6 / 1,8 / 1,0 m
      for (const f of [FORGALOM.felreM, 1.8, 1.0]) { if (!this._foglalt(p.x - cy * (f + 0.9), p.z + sy * (f + 0.9), 0.6)) { cel = f; break; } }
      if (!n.felreBe && cel) { n.felreBe = true; this.felreDb = (this.felreDb || 0) + 1; }
    } else n.felreBe = false;
    n.felre = (n.felre || 0) + THREE.MathUtils.clamp(cel - (n.felre || 0), -1.2 * dt, 2.2 * dt);
    n.fpx = -cy; n.fpz = sy;   // a haladási irány jobb oldala: (-cos, sin)
    if (n.felre) { p.x += n.fpx * n.felre; p.z += n.fpz * n.felre; p.y = this.V.talaj(p.x, p.z); }
  }
  /** Gyalogos: ha szirénázó autó jön a közelben, megáll, odafordul, és (ritkán, egyszerre egy) odakiabál. */
  _gyalogNez(n, SZ) {
    if (n.nezT > 0 || n.alszik) return;
    for (const s of SZ) {
      const q = s.obj.position, d = Math.hypot(n.obj.position.x - q.x, n.obj.position.z - q.z);
      if (d > FORGALOM.nezTav) continue;
      n.nezC = s.obj; n.nezT = FORGALOM.nezSzunet; n.var = Math.max(n.var, 2.2 + this.rnd() * 1.6);
      if (this.onKiallt && n.obj.visible && (this._kialltT || 0) <= 0 && d < FORGALOM.kialltTav) {
        this._kialltT = FORGALOM.kialltKozos; this.kialltDb = (this.kialltDb || 0) + 1;
        this.onKiallt(n, KIALTAS[Math.floor(this.rnd() * KIALTAS.length)]);
      }
      return;
    }
  }
  /** Éjjel a forgalom és a járőr fényszórója ég (jatek.js a napszakkal hívja). */
  lampak(be) { this.lampaBe = be; for (const n of this.lista) if (n.obj.userData.npcAuto) { n.obj.userData.lampak(be); n.obj.userData.ejjel = be; } }
  update(dt, cam) {
    const V = this.V; this.cam = cam;
    const SZ = this._szirenak();
    if (this._kialltT > 0) this._kialltT -= dt;
    this.ido += dt;
    this.tudat?.update(dt);   // a járókelők tudata: odanéz, köszön, kitér, ugrik az autó elől (jarokelo.js)
    if (this.csop.length) this._korok(dt);
    for (const n of [...this.lista]) {
      const o = n.obj, p = o.position;
      if (n.halott) { o.visible = false; continue; }   // js/eroszak/: halott — a figurája nem jár és nem látszik (a holtteste külön)
      const tav = cam ? Math.hypot(p.x - cam.x, p.z - cam.z) : 0;
      // streaming-buborék (vilag/stream.js): a messzi figura kikerül a jelenetből (GPU-puffer szabadul), a rutinja fut tovább
      if (!n._reg) { n._reg = true; gpuEbred(o); }
      const al = n.tipus === 'auto' || n.tipus === 'jaror' ? ALVAS.auto : ALVAS.gyalog;
      if (!n._alszik && tav > al[1] && o.parent) { n._alszik = o.parent; o.removeFromParent(); gpuAlszik(o); }
      else if (n._alszik && tav < al[0]) { n._alszik.add(o); n._alszik = null; gpuEbred(o); }
      // js/eroszak/: rándul, fekszik, verekszik — a helyét és a mozdulatát az erőszak-modul vezeti, itt csak a mixer lép
      if (n.kulso) { o.visible = !n.rejt && tav < 160; if (o.visible) o.userData.mixer?.update(dt); continue; }
      if (n.tipus === 'gyalogos' && this.rutin) {
        // a rutin váltását (óra, eső) 4 mp-enként nézi; esernyő esőben, fedél alatt nem
        n.rutT -= dt;
        if (n.rutT <= 0) {
          n.rutT = 2; const c = rutinCel(n, this.ora, this.nap); const k = this.eso > 0.3 && c.kulcs !== 'alszik' && c.kulcs !== 'mise' ? 'eso' : c.kulcs;
          if (k !== n.rutK) { n.rutK = k; this._ujCel(n); }
          else if (k === 'alszik' && !n.alszik && !this._latja(p.x, p.z)) this._ujCel(n);   // hazafelé: már nem látja → otthon van
          else if (k === 'mise' && !n.bent && Math.hypot(p.x - TEMPLOM.ajto[0], p.z - TEMPLOM.ajto[1]) < 4) this._ujCel(n);   // az ajtónál: bemegy
        }
        const kell = this.eso > 0.3 && !n.fedett && !n.alszik;
        if (kell && !n.ernyo) { n.ernyo = ernyo(n.idx); o.add(n.ernyo); }
        if (n.ernyo) n.ernyo.visible = kell;
        if (n.alszik || n.bent) { o.visible = false; continue; }
      }
      o.visible = !n.rejt && tav < (n.tipus === 'gyalogos' || n.tipus === 'allo' ? 160 : 520);
      if (n.tipus === 'allo') { n.t += dt; o.rotation.y = n.ry0 + Math.sin(n.t * 0.4) * 0.35; if (o.visible) o.userData.mixer?.update(dt); continue; }
      if (n.tipus === 'gyalogos') { if (n.nezT > 0) n.nezT -= dt; if (SZ.length) this._gyalogNez(n, SZ); }
      if (n.var > 0) {
        n.var -= dt; if (n.tipus === 'gyalogos' && !(n.reag > 0)) this._allo(n, dt);
        if (n.nezC && n.nezT > FORGALOM.nezSzunet - 4) {   // a sziréna felé fordul, amíg áll
          let dr = Math.atan2(n.nezC.position.x - p.x, n.nezC.position.z - p.z) - o.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr));
          o.rotation.y += dr * Math.min(1, dt * 6);
        }
        if (n.tipus === 'auto' && (n.felre || SZ.length)) { this._felreLe(n); this._felreFel(n, dt, SZ); }
        if (o.visible) o.userData.mixer?.update(dt); n.seb0 = 0; continue;
      }
      if (n.uldoz) { this._uldoz(n, dt); continue; }
      const cel = n.pts[n.i];
      if (!cel) {
        if (n.egyszer) { n.kesz?.(n); this.torol(n); continue; }
        if (n.tuUtana) { const f = n.tuUtana; n.tuUtana = null; f(); continue; }
        if (n.marad > 0) { n.var = n.marad; n.marad = 0; n.allCsop = !!n.csop; continue; }   // megérkezett a körhöz: ott ácsorog
        this._ujCel(n); continue;
      }
      const civil = n.tipus === 'auto' && (n.felre || SZ.length);
      if (civil) this._felreLe(n);
      const dx = cel[0] - p.x, dz = cel[1] - p.z, d = Math.hypot(dx, dz);
      let v;
      if (n.tipus === 'gyalogos') { v = n.rohan > 0 ? TUDAT.rohanSeb : n.seb * (this.eso > 0.3 && !n.fedett ? 1.3 : 1); if (o.userData.szereplo) o.userData.szereplo.halad(v); else o.userData.anim('walk'); }
      else {
        // kanyar előtt lassít (a következő szakasz iránya szerint), a játékos / más jármű előtt megáll
        const nx2 = n.pts[n.i + 1];
        let cel2 = n.max;
        if (nx2) { const ex = nx2[0] - cel[0], ez = nx2[1] - cel[1], c = (dx * ex + dz * ez) / ((d || 1) * (Math.hypot(ex, ez) || 1)); if (c < 0.9 && d < 30) cel2 = Math.max(4, n.max * (0.35 + 0.65 * (c + 1) / 2)); }
        else if (d < 25) cel2 = Math.max(2, d * 0.5);
        const fx = dx / (d || 1), fz = dz / (d || 1);
        const elol = (qx, qz) => { const rx = qx - p.x, rz = qz - p.z, el = rx * fx + rz * fz, ol = Math.abs(rx * fz - rz * fx); return el > 0 && el < 14 && ol < 2.6; };
        n.jatekosMiatt = !!(this.jatekosPoz && elol(this.jatekosPoz.x, this.jatekosPoz.z)); if (n.jatekosMiatt) cel2 = 0;
        for (const m of this.lista) if (m !== n && (m.tipus === 'auto' || m.tipus === 'jaror') && elol(m.obj.position.x, m.obj.position.z)) { const mf = Math.sin(m.obj.rotation.y) * fx + Math.cos(m.obj.rotation.y) * fz; if (mf > 0.3) cel2 = Math.min(cel2, Math.max(0, m.seb * 0.9)); }
        if (n.felreT > 0) cel2 = 0;   // félreállva vár, amíg a sziréna elhalad
        n.seb += THREE.MathUtils.clamp(cel2 - n.seb, -8 * dt, 3 * dt);
        v = n.seb;
      }
      const step = Math.min(d, v * dt);
      if (d < 0.3 || step >= d - 1e-4) { p.x = cel[0]; p.z = cel[1]; n.i++; }
      else { p.x += dx / d * step; p.z += dz / d * step; }
      p.y = V.talaj(p.x, p.z);
      if (d > 0.05 && v > 0.01) {
        const ry = Math.atan2(dx, dz); let dr = ry - o.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr));
        o.rotation.y += dr * Math.min(1, dt * (n.tipus === 'gyalogos' ? 8 : 5));
      }
      if (civil) this._felreFel(n, dt, SZ);
      if (o.visible) o.userData.mixer?.update(dt);
    }
    // NPC-autók: kerék, kormány, rugózás, féklámpa, villogó (a láthatók; a messzi csak a kerekét pörgeti)
    for (const n of this.lista) {
      const ud = n.obj.userData; if (!ud.kinez) continue;
      if (n.obj.visible) ud.kinez(dt, cam && Math.hypot(n.obj.position.x - cam.x, n.obj.position.z - cam.z) < 160 ? this.V : null, n.seb || 0);
    }
  }
}
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
