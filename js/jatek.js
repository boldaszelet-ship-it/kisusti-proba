// Kisüsti v0.3 — a fő hurok és a bekötés: világ (vilag/), játékos és járművek, NPC-k, birodalmi szimuláció (sim/empire),
// UI (js/ui/ui.js), hangmotor (hang.js), interakció és üst (interakcio.js), élő szereplők (szereplok.js),
// mentés/betöltés, kezdőképernyő, tesztkampók (window.__teszt).
//
// Idő: a sim TIME_SCALE-je (1 valós mp = 6 játékperc) változatlan. A nagy térképet a járművek (a bicikli az elején a
// tanyán áll), a buszmegállók fizetős gyorsutazása (szereplok.js) és az éjszakai alvás (reggelig ugrik) oldja meg.
import * as THREE from 'three';
import { epitVilag, regioNal } from './vilag/index.js';
import { Jatekos, Bemenet } from './jatekos.js';
import { JarmuKezelo } from './jarmu.js';
import { NpcRendszer } from './npc.js';
import { Busz } from './busz.js';
import { Hang } from './hang.js';
import { Empire } from '../sim/empire.js';
import { YIELD } from '../sim.js';
import { NODES, PROPERTIES } from '../data/regions.js';
import { UI } from './ui/ui.js';
import { Interakcio } from './interakcio.js';
import { Beszelok } from './beszelok.js';
import { FaluElet } from './faluelet.js';
import { Szereplok } from './szereplok.js';
import { szereplokBetolt, Szereplo } from './szereplok/szereplo.js';
import { Grafika, MINOSEGEK } from './grafika/index.js';
import { Coop } from './coop/coop.js';
import { kezdoPanel, KozosJatek, COOP_MENTES } from './kozosJatek.js';
import { Hangcsevego, mikrofonKer } from './coop/hangcsevego.js';   // közelségi hangcsevegés (WebRTC, P2P)
import { utana } from './ui/elemek.js';
import { Tortenet } from './tortenet/index.js';
import { Ust3D } from './ust3d.js';
import { Lerakas } from './lerakas.js';   // lerakható termelőeszközök: szellemkép, rács, áthelyezés (data/eszkozok.js)
// v5 (TERV-v5, integráció 2026-11-16): körmenü/leltár/receptfüzet a sim API-ján, rádió, karakteralkotó, hatósági pontok
import { V5Kotes, KEZBE, fegyverKot } from './v5kotes.js';
import { Radio } from '../audio/radio.js';
import { ALKOTO_ALAP, jatekosSpec, alkotoPanel, BORSZIN5 } from './szereplok/alkoto.js';
import { V5_TIPUS } from './szereplok/tipusok.js';
import { szereplo } from './szereplok/szereplo.js';
import { HELYSZINEK } from '../data/gazdasag.js';
import { HATOSAG_SOROK } from '../data/tortenet.js';
import { KontrollerJatek } from './kontroller.js';
import { Idojaras } from './grafika/idojaras.js';
import { Belter } from './vilag/belter/index.js';
import { Emote } from './emote/emote.js';
import { Fegyverek } from './fegyver/index.js';   // fegyverek (js/fegyver/, FEGYVEREK.md): Zsuzsi, Sólyom légpuska, Riasztó
import { Helyek as FegyverHelyek } from './fegyver/helyek.js';
import { Eroszak } from './eroszak/index.js';   // v9: közelharc, sebzés, halál, vér, a falu emlékezete (js/eroszak/)
import { Csiny } from './csiny/index.js';   // csínytevő-eszközök (js/csiny/): csúzli, záptojás, szifon, petárda, dara
import { Mokas } from './mokas/index.js';   // mókás réteg (2026-11-28): visszajelzés, falusi események, kihívások
import { Horgaszat } from './horgaszat/index.js';
import { Culling } from './grafika/culling.js';

performance.mark('k:modul');   // fázisjelek a betöltésméréshez (tools/betoltes_elo.py)
const Q = new URLSearchParams(location.search);
const TEST = Q.has('teszt') || navigator.webdriver;
const $ = id => document.getElementById(id);
const MENTES = 'kisusti.mentes.';

/** Hangolható értékek (játékérzet). */
const H = {
  cimkeTav: 14,              // m: a 3D-feliratok eddig látszanak
  kozelTav: 14,              // m: a UI „ott vagy-e" kérdésére (találkozó, leadási pont)
  lepesHangero: 0.5,
  ustHangTav: 70,            // m: az üst hurkai eddig szólnak
  ambientIdo: 0.5,           // mp: a környezeti réteg frissítése
  razasLecseng: 3.2,
  // v5
  igazoltatasTav: 15,        // m: ennyin belül halad el a játékos a rendőr-ellenőrzőpont mellett → igazoltatás (sim/BEKOTES 2.)
  hatarSav: 14,              // m: a határ sorompójának szélessége (z-ben a Fő út körül); x = HELYSZINEK.hatar átlépése
  radioJarmuvek: ['kombi', 'platos'],
  zsebRadioHangero: 0.6,                 // gyalog a zsebrádió (KS-74) ennyivel halkabb az autórádiónál   // ezekben van autórádió (a motoron és a biciklin nincs)
  lampaEste: 19.5, lampaReggel: 6,      // óra: a járműlámpák ekkor kapcsolnak
};
/** A négy vezethető jármű helye a tanyán (x, z, yaw): kombi és bicikli a régi helyén, a platós a kapu másik oldalán, a motor az udvaron. */
const JARMU_HELY = { kombi: [-8.5, 13.25, Math.PI / 2], bicikli: [-1.4, 5.6, 0.12], platos: [8.6, 13.4, -Math.PI / 2], mz: [-4.4, 9.6, 0.5] };
/** A világ járműve → a sim járműve (SIM-API: gyalog | bicikli | kocka | traktor | furgon). A motorhoz a simben nincs jármű. */
const SIM_JARMU = { bicikli: ['bicikli'], kombi: ['kocka'], platos: ['furgon', 'traktor'], mz: [] };

// ================================================================ renderer, jelenet
const renderer = new THREE.WebGLRenderer({ antialias: !TEST || Q.has('aa'), preserveDrawingBuffer: TEST, powerPreference: 'high-performance' });
renderer.setPixelRatio(Q.has('pr') ? +Q.get('pr') : TEST ? 1 : Math.min(devicePixelRatio, 1.5));   // ?pr=1.5: a tesztben is a Retina-felbontás (60fps-mérés)
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;           // (PCFSoft a nagy térképen túl drága)
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.info.autoReset = false;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.08, 2300);   // a far a teljes térképhez kell
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); J.G?.resize(); });

/** A közös állapot: minden modul ezen át éri el a többit. */
const J = { scene, camera, renderer, TEST, celok: [], tweenek: [], cimkeLista: [], mod: 'start', E: null, S: null, ui: null, zarolva: false };
window.__hiba = null;
addEventListener('error', e => { window.__hiba = String(e.message || e); });

// ================================================================ betöltés
const t0 = performance.now();
const V = await epitVilag(scene, { onProgress: (f, k, n) => { $('tolt-i').style.width = ((f === 'modellek' ? 0 : 50) + k / n * 50) + '%'; $('tolt-f').textContent = f === 'modellek' ? 'A falu ébredezik…' : 'Még egy pillanat…'; } });
J.V = V; performance.mark('k:vilag');
await szereplokBetolt();          // a valós arányú figurák sablonjai (ferfi.glb, no.glb, animációk)
performance.mark('k:szereplok');
Szereplo.kamera = camera.position;
const bemenet = new Bemenet(renderer.domElement);
const jatekos = new Jatekos(camera, V, bemenet);
jatekos.hely(2, 2.5, -22, -5);
const jarmuvek = new JarmuKezelo(V, jatekos, camera, bemenet, scene, { ...JARMU_HELY, bor: BORSZIN5[ALKOTO_ALAP.bor].hex });
// G (2026-12-10): filmszerű kamera üldözéskor — az üldöző járőr helye (vagy null)
jarmuvek.uldozo = () => { for (const x of J.sz?.jarorok?.values?.() || []) if (x.uld) return x.n.obj.position; return null; };
const kezek = jarmuvek.kezek;
const npc = new NpcRendszer(V, scene);
J.busz = new Busz(J, V, scene, { jatekos, jarmuvek });   // a helyközi busz (2026-11-29): menetrend, késés, a falu megállója
J.npc = npc;   // élő világ: a FaluElet adja át neki az órát és az esőt (napi rutin)
npc.kameraObj = camera;   // a rutin „látja-e a játékos” döntéséhez (npc.js _latja)
npc.indit({ gyalogos: 20, auto: 5 });   // 2026-11-28: 14 → 20 (tömeg a kocsmánál, a piacon és a templomnál)
const hang = new Hang();
const radio = new Radio({ hang, hely: 'auto' });   // csak járműben szól (H.radioJarmuvek); a felirat a HUD LCD-jén
hang.helyek({ kocsma: V.anchors.kocsma ? [V.anchors.kocsma.position.x, 1.5, V.anchors.kocsma.position.z] : undefined, torony: V.anchors.torony ? [V.anchors.torony.position.x, 18, V.anchors.torony.position.z] : undefined });
Object.assign(J, { bemenet, jatekos, jarmuvek, npc, hang, radio, kezek });
const I = new Interakcio(J); J.I = I;
J.belter = new Belter(J);   // bejárható belső terek (vilag/belter/): a renderer.compile előtt (lámpakészlet, anyagok)
J.bsz = new Beszelok(J); J.elet = new FaluElet(J);
npc.onKiallt = (n, sor, ido) => J.bsz.kiallt(n, sor, ido);   // élő forgalom: a járókelő odakiabál a szirénázó autó láttán
J.emote = new Emote(J);
J.horg = new Horgaszat(J);   // horgászat a Holtág-stégen (js/horgaszat/, vilag/holtag.js): a renderer.compile előtt
   // emote-k: tánc, cigi, pálinka (js/emote/)   // beszélő NPC-k és mellékküldetés-díszletek (js/beszelok.js): egyszer, a renderer.compile előtt
// kontroller (Gamepad API): mozgás, kamera, jármű, üst, menük, gombfeliratok — kontroller.js
J.csiny = new Csiny(J, { hang, kezek, jatekos, camera });   // a kézben lévő csíny-eszköz a bal klikket / RT-t magának veszi
J.fegyver = new Fegyverek(J, { hang, kezek, jatekos, camera });   // a kézben lévő fegyver a bal klikket / RT-t a csíny előtt veszi
J.fegyver.palya = new FegyverHelyek(J, J.fegyver); fegyverKot(J.fegyver);   // Zsuzsi a pajtában, célba lövő deszka, a gazdabolt pult alatti ládája
J.eroszak = new Eroszak(J, { hang, kezek, jatekos, camera });   // a fegyver után, a csíny előtt veszi a bal klikket: ütés, ha nincs lőfegyver / csíny-eszköz a kézben
J.pad = new KontrollerJatek(J, { bemenet, jatekos, jarmuvek, I, hasznal: () => {
  if (J.mod !== 'jatek' || J.ui?.isOpen() || jarmuvek.vezet || I.ust || J.zarolva) return;
  if (J.fegyver?.hasznal(true)) return;
  if (J.eroszak?.hasznal()) return;
  if (J.csiny?.hasznal(true)) return;
  kezek.hasznal();
} });
J.T = new Tortenet(J);   // a történeti réteg (js/tortenet/): intró, tutorial, jelenetek
// streaming-buborék (vilag/stream.js): a játékos mellett a futó cél (küldetés, tutorial, titok) és a coop-társak is
// tartanak egy kisebb buborékot — a távoli célpont épülete és ütközője kész, mire odaér valaki
if (V.stream) V.stream.fokuszok = () => {
  const L = [], c = J.mod === 'jatek' ? J.T?.aktivCel?.() : null, p = J.jatekosPoz?.();
  if (p && J.mod === 'jatek') L.push({ x: p.x, z: p.z, k: 1 });   // a kamera mellett a játékos (a jármű) maga is teljes fókusz
  if (c) L.push({ x: c.x, z: c.z });
  for (const t of J.kj?.allapot?.() || []) if (t.online !== false) L.push({ x: t.x, z: t.z, k: 0.8 });
  return L;
};
for (const L of V.cimkek) cimkeDom(L);
// a Grafika (utófeldolgozás, fű, szél, füst, kontaktárnyék): ?grafika= felülírja; tesztben (swiftshader) alacsony
const grafikaAlap = () => { try { return JSON.parse(localStorage.getItem('kisusti.beallitasok') || '{}').grafika; } catch (e) { return null; } };
const GQ = Q.get('grafika') || (TEST ? 'alacsony' : grafikaAlap() || 'kozepes');
// 60fps (2026-11-23): ha a játékos nem választott minőséget, gyenge gépen a grafika magától egy fokkal lejjebb lép
const MIN_NEV = { magas: 'Magas', kozepes: 'Közepes', alacsony: 'Alacsony' };
const autoLe = Q.has('autole') || (!TEST && !Q.get('grafika') && !grafikaAlap());
const G = J.G = MINOSEGEK.includes(GQ) ? new Grafika(renderer, scene, camera, { minoseg: GQ, vilag: V, autoLe,
  onAutoLe: q => { J.autoLeNaplo = (J.autoLeNaplo || []).concat(q); J.ui?.hud?.toast?.(`<div><div class="ku-t-cim">Grafika: ${MIN_NEV[q]}</div><div class="ku-t-szov">a gépedhez igazítva · Beállítások</div></div>`, '', 4200); } }) : null;
// időjárás (grafika/idojaras.js): eső, köd, felhőárnyék, nedves felületek; a menetrend a játékidőből és a seedből
jarmuvek.G = G; npc.G = G;   // járművek: kipufogófüst a G.nyomok pufferébe
J.idj = new Idojaras(scene, { vilag: V, hang, minoseg: GQ, culling: () => J.cull || null });   // a culling.js (ha bent van) a köddel rövidül
if (G) {
  for (const n of npc.lista) G.kontakt(n.obj, n.tipus === 'gyalogos' || n.tipus === 'allo' ? 0.42 : 1.1, n.tipus === 'gyalogos' || n.tipus === 'allo' ? 0.42 : 2.2);
  for (const v of jarmuvek.lista || []) G.kontakt(v.obj, v.tipus === 'auto' ? 1.05 : 0.35, v.tipus === 'auto' ? 2.1 : 0.95);
}
// csak a látott rész rajzolódik (grafika/culling.js): takarás, portál, coop-társ; ?culling=0 kikapcsolja (A/B mérés)
J.cull = new Culling({ scene, camera, V });
if (Q.get('culling') === '0') J.cull.kapcsol(false);
V.ctx?.fak?.impostorSut(renderer);   // a távoli fák impostor-atlasza (vilag/erdo5.js, grafika/latotav.js)
V.update(0, 10, camera.position, camera);
V.lodMost(camera.position);
G?.update(0, 10);
performance.mark('k:rendszerek');
await new Promise(r => setTimeout(r, 0));   // a korai menü kattintása ne várjon a compile-ig
const elomeleg = V.stream?.elomelegit();   // a streamelt cellák shaderei is most fordulnak (vilag/stream.js)
if (elomeleg) scene.add(elomeleg);
renderer.compile(scene, camera); performance.mark('k:compile');
if (G) G.render(); else renderer.render(scene, camera);
elomeleg?.removeFromParent();
J.betoltes = Math.round(performance.now() - t0); performance.mark('k:elsokep');

// ================================================================ segédfüggvények a moduloknak
J.uzen = (t, hiba = false) => J.E?.emit({ type: 'msg', text: t, hiba });
J.jatekosPoz = () => (jarmuvek.vezet ? jarmuvek.vezet.obj.position : jatekos.pos);
J.regioId = () => { const p = J.jatekosPoz(); return regioNal(p.x, p.z)?.id || null; };
J.ust = () => !!I.ust;
J.zar = b => { J.zarolva = b; if (b) bemenet.keys.clear(); };
J.razas = a => { J.razasA = Math.max(J.razasA || 0, a); };
J.hely = (x, z, yawFok = 0, pitchFok = 0) => { if (jarmuvek.vezet) jarmuvek.kiszall(true); jatekos.hely(x, z, yawFok, pitchFok); V.lodMost(camera.position); };
J.nezRa = (x, y, z, dt) => {
  if (jarmuvek.vezet) return;
  const c = camera.position, dx = x - c.x, dy = y - c.y, dz = z - c.z;
  const yaw = Math.atan2(-dx, -dz), pitch = Math.atan2(dy, Math.hypot(dx, dz));
  let d = yaw - jatekos.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
  const a = 1 - Math.exp(-dt * 6);
  jatekos.yaw += d * a; jatekos.pitch += (pitch - jatekos.pitch) * a; jatekos.kamera();
};
J.cimke = (obj, text, off = 2, size = 15) => { const L = { obj, text, off, size }; cimkeDom(L); return L; };
J.cimkeTorol = L => { if (!L) return; L.el?.remove(); const i = J.cimkeLista.indexOf(L); if (i >= 0) J.cimkeLista.splice(i, 1); };
J.felirat = (cim, szoveg, mp = 3) => {
  const el = $('jelenet'); el.querySelector('h2').textContent = cim; el.querySelector('p').textContent = szoveg || '';
  el.classList.add('be'); J.feliratT = mp;
  document.body.classList.add('felirat-be');   // 2026-11-23: a célcsík és a fejezetkártya kitér előle (nem íródnak egymásra)
};
J.mokas = new Mokas(J, { hang, camera });   // a J.felirat után: a kihívások a lerázás feliratára figyelnek
/** Elsötétítés: elsötétül, lefut fn, kivilágosodik. Tesztben azonnal (determinisztikus). */
J.fade = (fn, mp = 0.5) => {
  if (TEST) { fn(); return; }
  const el = $('elsot'); el.classList.add('be'); J.zar(true);
  setTimeout(() => { try { fn(); } finally { setTimeout(() => { el.classList.remove('be'); J.zar(false); }, 120); } }, mp * 500);
};
J.menuNyitva = b => { J.buszNyitva = b; if (b) { document.exitPointerLock?.(); bemenet.keys.clear(); } else zarEger(); };
/** Időugrás után (alvás, busz, ledőlés, betöltés): a világ a sim mostani állapotához igazodik. */
J.idougras = () => { J.S = J.E.state; J.sz?.ujraszinkron(); platosSzinkron(); V.lodMost(camera.position); };
/** A platós a sim traktorjának/furgonjának világbeli alakja: csak megvéve vezethető (a kombi = a sim kockája, szereplok.js
 *  jarmuSzinkron). Amíg nincs meg, a helyén áll, és célozva a Birodalom-lapra küld. A motor (mz) nagyapáé, mint a bicikli. */
function platosSzinkron() {
  const a = jarmuvek.lista.find(v => v.id === 'platos') || J.platos; if (!a || !J.S) return;
  J.platos = a;
  const van = (J.S.jarmuvek?.sajat || []).some(id => SIM_JARMU.platos.includes(id));
  const benne = jarmuvek.lista.includes(a);
  if (van && !benne) { jarmuvek.lista.push(a); J.sz?.celTorol(a.obj); a.obj.userData.kind = null; }
  if (!van && benne && jarmuvek.vezet !== a) jarmuvek.lista.splice(jarmuvek.lista.indexOf(a), 1);
  if (!van && !J.celok.includes(a.obj)) J.sz?.celoz(a.obj, { kind: 'jarmu_elado_platos' });
}
J.alvas = () => {
  // közös játék: az alvás szavazás — reggel akkor lesz, ha mindenki lefeküdt; újra az ágyon: mégse
  if (J.coop) {
    if (J.coop.meta.alvas?.igen.includes(J.coop.te)) { utana(J.E.alvasMegse(), () => J.uzen('Mégsem fekszel le.')); return; }
    J.uzen('Lefeküdtél. Ha mindenki lefekszik, reggel lesz.');
    utana(J.ui.alvas(), r => { if (r?.ok) { J.idougras(); ment(); } });
    return;
  }
  J.fade(() => {
    const r = J.ui.alvas();
    if (r && r.ok === false) return;
    J.idougras(); ment();
  }, 0.9);
};

function cimkeDom(L) {
  const el = document.createElement('div'); el.className = 'lbl'; el.style.fontSize = (L.size || 15) + 'px'; el.style.display = 'none';
  $('labels').appendChild(el); L.el = el; L._t = null; J.cimkeLista.push(L); return L;
}
const _v = new THREE.Vector3();
function cimkek() {
  const nyitott = J.ui?.isOpen() || I.ust;
  for (const L of J.cimkeLista) {
    if (nyitott || !L.text) { if (L.el.style.display !== 'none') L.el.style.display = 'none'; continue; }
    let lathato = true;
    for (let p = L.obj; p; p = p.parent) if (!p.visible) { lathato = false; break; }
    L.obj.getWorldPosition(_v); _v.y += L.off;
    const d = _v.distanceTo(camera.position);
    _v.project(camera);
    const tav = L.tav || H.cimkeTav;   // a társak neve messzebbről is látszik (kozosJatek.js)
    const vis = lathato && L.obj.parent && d < tav && _v.z < 1 && Math.abs(_v.x) < 0.9 && _v.y < 0.85 && _v.y > -0.9;   // a képszélen csonka felirat nem látszik
    if (!vis) { if (L.el.style.display !== 'none') L.el.style.display = 'none'; continue; }
    if (L._t !== L.text) { L.el.textContent = L.text; L._t = L.text; }
    L.el.style.display = '';
    L.el.style.left = ((_v.x + 1) / 2 * innerWidth) + 'px'; L.el.style.top = ((1 - _v.y) / 2 * innerHeight) + 'px';
    L.el.style.opacity = Math.min(1, (tav - d) / 4);
    L.el.style.fontSize = Math.round((L.size || 15) * Math.max(0.8, Math.min(1.25, 7 / d))) + 'px';
  }
}

// ================================================================ hang
/** A sim hangjelei → a hangmotor hangjai (ami a hangmotorban nincs, annak a legközelebbi megfelelője). */
const SFX = {
  ultetes: ['gyumolcs', { pitch: 0.7 }], ontozes: ['vodor'], kut: ['vodor'], ust_indul: ['hordo_fedel'], ust_kesz: ['dugo'],
  keveres: ['toltes'], palack: ['dugo'], razzia: ['gyanu'], kuldetes: ['ui_click', { pitch: 0.8 }], szedes: ['gyumolcs'], hordo: ['hordo'],
  vagas: null,     // a vágás hangját az üstmód adja (azonnali visszajelzés), ne szóljon kétszer
  jaror: null,     // a járőrt a motorja jelzi, közelről
};
function hangEsemeny(e) {
  if (e.type === 'sfx') {
    if (e.id === 'penz' || e.id === 'rang') { if (!J.uiValodi) hang.esemeny(e); return; }   // a UI is megszólaltatja
    const m = SFX[e.id];
    if (m === null) return;
    if (!m) { hang.esemeny(e); return; }
    hang.play(m[0], { ...(m[1] || {}), pos: e.pos });
    return;
  }
  if (e.type === 'search' || e.type === 'raid') { hang.esemeny(e); return; }
  if (!J.uiValodi && (e.type === 'sms' || e.type === 'sale' || e.type === 'rankUp')) hang.esemeny(e);
}
const HURKOK = {};   // 'prop:idx' → {tuz, forras, csepeges}
let lepesFazis = 0, ambT = 0, jarmuHang = null, jarmuHangTipus = null, civilHang = null, civilHangN = null;
const FELULET = { 0: 'fu', 10: 'fu', 11: 'fu', 14: 'fu', 15: 'fu', 17: 'fu', 1: 'aszfalt', 2: 'aszfalt', 9: 'aszfalt', 13: 'aszfalt', 16: 'aszfalt' };
const feluletHang = (x, z) => FELULET[V.felulet(x, z)] || 'fold';
function hangLep(dt) {
  const S = J.S;
  // környezet: napszak és régió
  ambT += dt;
  if (ambT > H.ambientIdo) { ambT = 0; hang.ambient({ napszak: (S.ido.perc % 1440) / 1440, regio: J.regioId() || 'tanya' }); }
  // lépések a fejbillegés ütemére
  if (!jarmuvek.vezet && jatekos.foldon && Math.hypot(jatekos.vel.x, jatekos.vel.z) > 0.6) {
    const f = Math.floor(jatekos.bob / Math.PI);
    if (f !== lepesFazis) { lepesFazis = f; hang.lepes(feluletHang(jatekos.pos.x, jatekos.pos.z), { vol: H.lepesHangero * (bemenet.van('ShiftLeft', 'ShiftRight') ? 1.15 : 1) }); }
  }
  // üstök: tűz, forrás, csepegés
  const cam = camera.position;
  for (const u of J.sz.ustHelyek()) {
    const P = S.ingatlanok.find(p => p.id === u.prop), us = P?.ustok[u.idx], k = u.prop + ':' + u.idx;
    u.obj.getWorldPosition(_v);
    const fut = us && us.allapot !== 'all' && _v.distanceTo(cam) < H.ustHangTav;
    let h = HURKOK[k];
    if (fut && !h) {
      const pos = [_v.x, 0.6, _v.z];
      h = HURKOK[k] = { tuz: hang.loop('tuz', { pos, ero: 0.3 }), forras: hang.loop('forras', { pos: [_v.x, 1.2, _v.z], ho: 0.2 }), csepeges: hang.loop('csepeges', { pos: [_v.x + 1.5, 0.6, _v.z], seb: 0, tele: 0, vol: 0 }) };
    }
    if (!fut && h) { for (const l of Object.values(h)) l.stop(0.6); delete HURKOK[k]; continue; }
    if (!h) continue;
    const kezi = S.keziUst && S.keziUst.propId === u.prop && S.keziUst.ustIdx === u.idx;
    const c = J.E.core.still;
    const ero = kezi ? c.heat : 0.6, ho = kezi ? THREE.MathUtils.clamp((c.temp - 55) / 45, 0, 1) : 0.75;
    const seb = kezi ? (c.temp >= 80 ? Math.min(1, (c.temp - 80) / 11) : 0) : 0.5;
    const tele = kezi ? Math.min(1, c.prodL / Math.max(0.1, c.charge * YIELD * 0.6)) : 0.5;
    h.tuz.set({ ero, vol: 0.3 + 0.7 * ero });
    h.forras.set({ ho, vol: ho > 0.05 ? 1 : 0 });
    h.csepeges.set({ seb, tele, vol: seb > 0.02 ? 1 : 0 });
  }
  // a játékos járműve
  const v = jarmuvek.vezet, tip = v?.tipus || null;
  if (tip !== jarmuHangTipus) {
    jarmuHang?.stop(0.4); jarmuHang = null;
    if (tip === 'auto') { hang.play('ajto_csapas', { vol: 0.8 }); hang.play('kisauto_indit', { vol: 0.8 }); jarmuHang = hang.loop('motor_kisauto', { rpm: 0.05, gaz: 0.15, vol: 0.85 }); }
    if (jarmuHangTipus === 'auto' && !tip) hang.play('ajto_csapas', { vol: 0.8 });
    if (tip === 'bicikli') jarmuHang = hang.loop('bicikli', { seb: 0, teker: 0, vol: 0 });
    if (tip === 'motor') { hang.play('kisauto_indit', { vol: 0.5, pitch: 1.6 }); jarmuHang = hang.loop('motor_mz', { rpm: 0.05, gaz: 0.15, vol: 0.85 }); }
    jarmuHangTipus = tip;
  }
  if (v && jarmuHang) {
    const s = Math.abs(v.seb), gaz = bemenet.van('KeyW') ? 1 : Math.max(0, bemenet.pad.gaz);
    // motorhang a sebességfokozat szerinti fordulatból (jarmu.js): felváltáskor leesik és újra felhúz; a platós mélyebb
    if (tip === 'auto' || tip === 'motor') jarmuHang.set({ rpm: Math.min(1, Math.max(0.02, (v.fordulat - 850) / 4700)), gaz: v.valtT > 0 ? 0.12 : gaz ? 0.55 + 0.35 * gaz : 0.15, pitch: v.id === 'platos' ? 0.84 : 1 });
    else jarmuHang.set({ seb: Math.min(1, s / 9), teker: gaz, vol: s > 0.3 ? 1 : 0 });
    if (tip === 'bicikli' && bemenet.most('KeyB')) hang.play('bicikli_csengo', { vol: 0.8 });
  }
  // a legközelebbi civil autó motorja (45 m-en belül), térben, Doppler-rel; a fordulat a sebességéből
  {
    const c = camera.position; let best = null, bd = 45;
    for (const n of npc.lista) if (n.tipus === 'auto' && n.obj.visible) { const d = Math.hypot(n.obj.position.x - c.x, n.obj.position.z - c.z); if (d < bd) { bd = d; best = n; } }
    if (best !== civilHangN) { civilHang?.stop(0.5); civilHang = best ? hang.loop('motor_kisauto', { pos: best.obj, doppler: true, rpm: 0.1, gaz: 0.3, vol: 0.55, pitch: best.obj.userData.hangPitch ?? 1 }) : null; civilHangN = best; }
    if (best && civilHang) { const r = best.seb / Math.max(4, best.max); civilHang.set({ rpm: 0.04 + ((r * 3.2) % 1) * 0.55 + r * 0.15, gaz: best.gyorsit ? 0.7 : 0.25 }); }
  }
}

// ================================================================ a tanya látványa (tűz, füst, feliratok)
function tanyaLatvany(dt) {
  (J.ust3d ??= new Ust3D(J)).update(dt);   // az üst mint tárgy: hőmérő, sugár, edények, hab (CORE-KRITIKA B)
  const S = J.S, T = V.tanya, P = S.ingatlanok.find(p => p.id === 'tanya');
  const u = P.ustok[0], kezi = S.keziUst && S.keziUst.propId === 'tanya';
  const c = J.E.core.still, fut = u.allapot !== 'all';
  const ero = kezi ? c.heat : fut ? 0.6 : 0;
  T.fire.intensity = ero * 9 * (0.85 + 0.15 * Math.sin(performance.now() * 0.013) * Math.sin(performance.now() * 0.0071));
  T.fireGlow.visible = ero > 0.05;
  const fust = fut && (!kezi || c.temp > 60);
  if (G) G.ustFust(fust);
  for (const s of T.smoke) {
    s.userData.t += dt * 0.25; if (s.userData.t > 1) s.userData.t -= 1;
    const t = s.userData.t;
    s.visible = fust && !G;   // a Grafika saját részecskefüstje helyettesíti
    s.position.set(6.2 + t * 1.6, 4.4 + t * 4.0, -8.1 + Math.sin(t * 9 + s.id) * 0.3);
    s.scale.setScalar((0.5 + t * 2.0) * (1 + (J.gozT || 0)));
    s.material.opacity = 0.4 * (1 - t);
  }
  if (J.gozT > 0) J.gozT = Math.max(0, J.gozT - dt * 1.5);
  T.stillLbl.text = u.pecset > 0 ? 'ÜST · lepecsételve' : kezi ? `ÜST · ${Math.round(c.temp)} °C` : fut ? 'ÜST · magától fő' : 'ÜST';
  const erj = P.hordok.filter(h => h.allapot === 'erjed').length, kesz = P.hordok.filter(h => h.allapot === 'kesz').length;
  T.barrelLbl.text = kesz ? 'HORDÓ · kész cefre' : erj ? 'HORDÓ · erjed' : 'HORDÓ';
  // a többi ingatlan üstje: a tűz izzása
  for (const x of J.sz.ustHelyek()) {
    if (x.prop === 'tanya') continue;
    const us = S.ingatlanok.find(p => p.id === x.prop)?.ustok[x.idx];
    x.obj.traverse(o => { if (o.isMesh && o.material?.isMeshBasicMaterial && o.material.color.getHex() === 0xff6a1a) o.visible = !!us && us.allapot !== 'all'; });
  }
}

// ================================================================ az Empire és a UI
let leiratkozik = null;
function esemeny(e) {
  radio.esemeny(e);   // sale, raid, search, rankUp, patrol (a rádió maga szűr; audio/BEKOTES 2.)
  hangEsemeny(e);
  hatosagEsemeny(e);
  J.sz?.esemeny(e);
  J.v5k?.esemeny(e);   // küldetésszálak: feliratok, döntés
  if (e.type === 'msg' && /KIFUTOTT/.test(e.text)) { I.kifutott(); J.ust3d?.kifutott(); J.gozT = 1.6; J.razas(0.8); }
  J.mokas?.esemeny(e);   // mókás réteg: pukkanó felirat, pénzeső, kihívások
  J.T.esemeny(e);   // történet: tutorial-lépések, jelenetek élesítése, horgok
}
/** A hatóság egy sora feliratként (narrativ: HATOSAG_SOROK), ha a sim ellenőrzést jelez; a v5 leltár azonnal frissül. */
function hatosagEsemeny(e) {
  if (e.type === 'search' && e.hatosag && HATOSAG_SOROK[e.hatosag]) {
    const S = HATOSAG_SOROK[e.hatosag], tomb = e.talalt ? S.talalt : S.ures;
    const sor = tomb?.[Math.floor(Math.random() * tomb.length)];
    if (sor) J.ui?.hud?.felirat?.('„' + sor + '”', 4200);
  }
  if (['craft', 'search', 'raid', 'sale', 'unlock'].includes(e.type)) J.v5k?.frissit();
}
function bekot(E) {
  leiratkozik?.();
  J.E = E; J.S = E.state;
  leiratkozik = E.on(esemeny);
}
/** A UI betöltött egy mentést (szünet → betöltés): a világ az új állapothoz igazodik. */
function csere(E2) {
  bekot(E2);
  J.lerak?.megse(true);
  I.ustKi();
  J.hely(2, 2.5, -22, -5);
  J.idougras();
}
function kozel(cel) {
  const p = J.jatekosPoz();
  let x, z;
  if (cel?.pos) [x, z] = cel.pos;
  else if (cel?.node && NODES[cel.node]) [x, z] = NODES[cel.node];
  else if (cel?.prop) { const a = V.anchors[cel.prop]?.position; if (a) { x = a.x; z = a.z; } }
  if (x == null) return true;
  return Math.hypot(p.x - x, p.z - z) < H.kozelTav;
}
function zarEger() {
  if (TEST || J.mod !== 'jatek' || J.ui?.isOpen() || J.buszNyitva) return;
  try { renderer.domElement.requestPointerLock?.()?.catch?.(() => {}); } catch (e) { /* gesztus nélkül nem megy */ }
}
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement || TEST || J.mod !== 'jatek') return;
  if (!J.ui?.isOpen() && !J.buszNyitva && !I.ust) J.ui.open('szunet');
});

/** Mentés a localStorage-ba (a UI formátumában, plusz a játékos helye). */
function ment(hely = 'auto') {
  if (!J.E || J.mod !== 'jatek') return;
  if (J.coop?.szerep === 'kliens') return;   // vendég: a tükör nem írja felül a saját egyjátékos-mentést
  const S = J.E.state, p = J.jatekosPoz();
  const meta = { nap: S.ido.nap, ora: S.ido.szoveg.split(/\s+/).pop(), rang: S.rang.nev, kp: S.penz.kp + S.penz.dunyha, szamla: S.penz.szamla, receptek: S.receptekSzama, mentve: Date.now() };
  try { localStorage.setItem(MENTES + hely, JSON.stringify({ meta, adat: J.E.save(), jatek: { pos: [p.x, p.z], yaw: jatekos.yaw * 180 / Math.PI, karakter: J.karakter || null, gyorssav: J.ui?.v5?.gyorssav || null, radio: { be: J.radioBe !== false, allomas: J.radioAllomas || null } } })); } catch (e) { console.warn('[mentés]', e.message); }
}
function legujabbMentes() {
  let best = null;
  for (const id of ['auto', '1', '2', '3']) {
    try { const raw = localStorage.getItem(MENTES + id); if (!raw) continue; const d = JSON.parse(raw); if (d?.adat && (!best || (d.meta?.mentve || 0) > (best.meta?.mentve || 0))) best = d; } catch (e) { /* sérült hely */ }
  }
  return best;
}
addEventListener('pagehide', () => ment());
addEventListener('beforeunload', () => ment());

/** A HUD minitérképének és teendőlistájának forrása: a játékos (vagy a jármű) helye, a nézés iránya, a mostani cél, a pálya. */
const _mmIrany = new THREE.Vector3();
function minimapForras() {
  return {
    poz: () => { const p = J.jatekosPoz(); return [p.x, p.z]; },
    irany: () => { camera.getWorldDirection(_mmIrany); const h = Math.hypot(_mmIrany.x, _mmIrany.z) || 1; return [_mmIrany.x / h, _mmIrany.z / h]; },
    lathato: () => J.mod === 'jatek' && !J.T?.intro?.fut && !document.body.classList.contains('tt-atvezeto'),
    jarmuben: () => !!jarmuvek.vezet,
    cel: () => J.T?.aktivCel?.() || null,
    felulet: (x, z) => V.felulet(x, z), talaj: (x, z) => V.talaj(x, z), viz: (x, z) => V.vizben(x, z),
    epuletMaszk: (W, H, B) => epuletMaszk(W, H, B),
  };
}
/** Az épületek alaprajza felülről: egyszeri ortografikus rajzolás csak az 'epulet:' csoportokkal (a világ darabonként
 *  összevont házai), egyszínű anyaggal, W × H képpontba a B tartományon. → Uint8Array (0/1, soronként felülről), vagy null. */
function epuletMaszk(W, H, B) {
  try {
    const rt = new THREE.WebGLRenderTarget(W, H);
    const cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2, w = B.x1 - B.x0, h = B.z1 - B.z0;
    const cam = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 1, 900);
    cam.up.set(0, 0, -1); cam.position.set(cx, 600, cz); cam.lookAt(cx, 0, cz); cam.updateMatrixWorld();
    const lathato = new Map();
    for (const o of scene.children) { lathato.set(o, o.visible); o.visible = /^epulet:/.test(o.name || ''); }
    // a darabok belső láthatóságát (látótávolság, takarás) is felülírjuk erre az egy rajzolásra
    const bel = [];
    for (const o of scene.children) if (o.visible) o.traverse(c => { if (!c.visible) { bel.push(c); c.visible = true; } });
    const anyag = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    const regiOv = scene.overrideMaterial, regiBg = scene.background, regiFog = scene.fog, regiRt = renderer.getRenderTarget(), regiSh = renderer.shadowMap.autoUpdate;
    const regiCc = renderer.getClearColor(new THREE.Color()), regiCa = renderer.getClearAlpha();
    scene.overrideMaterial = anyag; scene.background = null; scene.fog = null; renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, cam);
    const px = new Uint8Array(W * H * 4); renderer.readRenderTargetPixels(rt, 0, 0, W, H, px);
    renderer.setRenderTarget(regiRt); renderer.setClearColor(regiCc, regiCa);
    scene.overrideMaterial = regiOv; scene.background = regiBg; scene.fog = regiFog; renderer.shadowMap.autoUpdate = regiSh;
    for (const [o, v] of lathato) o.visible = v;
    for (const c of bel) c.visible = false;
    anyag.dispose(); rt.dispose();
    const out = new Uint8Array(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) out[j * W + i] = px[((H - 1 - j) * W + i) * 4 + 3] > 0 || px[((H - 1 - j) * W + i) * 4] > 0 ? 1 : 0;
    return out;
  } catch (e) { console.warn('minitérkép: épületmaszk nem készült', e); return null; }
}

async function indit(E, jatekAdat = null, coop = null) {
  coopBekot(coop);   // közös játék: coop.E (HostKapu / EmpireProxy) ugyanolyan alakú, mint az Empire
  bekot(E);
  if (!J.ui) {
    const K = J.v5k ??= new V5Kotes(J);
    const ui = new UI(E, {
      hang, kozel, autoMentes: true,
      v5: {
        ...K.uiOpciok(),
        kezbe: id => kezek.kezbe(KEZBE[id] ?? null),   // B menet: kezek.kezbe('pohar' | 'uveg' | 'telefon' | 'kulcs' | null)
        onIdo: sz => { J.idoSzorzo = sz; },          // körmenü nyitva: 0,25 (GTA-lassítás), zárva: 1
        padJatek: () => J.pad.v5Jatek(),             // kontroller: járműben/üstnél/jelenetben a körmenü-gombok tiltva
        onEmote: id => J.emote?.indit(id),           // emote-kerék (G / LT): tánc, cigi, pálinka — js/emote/
        emoteAktiv: () => J.emote?.allasok.get('en')?.id || null,
        fegyverKezben: () => !!J.fegyver?.kezben(),   // fegyver kézben: az LT célzás, nem emote-kerék
      },
      onBeallitas: b => { jatekos.erz = 0.0022 * (b.eger ?? 1); if (G && b.grafika && b.grafika !== G.minoseg && !Q.get('grafika')) { G.autoLe = false; G.setMinoseg(b.grafika); } },
      onOpen: () => { document.body.classList.add('modal'); document.exitPointerLock?.(); bemenet.keys.clear(); },
      onClose: () => { document.body.classList.remove('modal'); zarEger(); },
      onLoad: E2 => csere(E2),
      onQuit: () => { ment(); kilep(); },
    });
    J.ui = ui; J.uiValodi = true;
    K.csatol(ui.v5);
    ui.hud.minimapBekot?.(minimapForras());
    radio.onFelirat = f => { ui.hud.radio(f ? `${f.allomas.nev} ${f.allomas.frekvencia} · ${f.cim ? f.cim + (f.eloado ? ' – ' + f.eloado : '') : f.beszelo || f.tipus || ''}` : '');
      // a rádió reakciója (hír a te üldözésedről, razziáról, eladásról): a szöveg feliratként is, mert a beszéd helyőrző
      if (f?.reakcio && f.szoveg && f.tipus !== 'rendkivuli') ui.hud.felirat?.(`${f.allomas.nev}: ${f.szoveg}`, Math.max(5000, f.szoveg.length * 65)); };
    jatekos.erz = 0.0022 * (ui.beallitasok?.eger ?? 1);
  } else J.ui.setEmpire(E, true);
  J.ui.opts.coop = coop ? (coop.szerep === 'host' ? 'host' : 'vendeg') : null;
  if (!J.sz) { J.sz = new Szereplok(J); J.sz.epit(); } else J.sz.ujraszinkron();
  if (!J.lerak) {
    J.lerak = new Lerakas(J);
    J.ui.elfogo = e => lerakBillentyu(e);
    J.ui.lerakIndit = id => { J.ui.close(); J.lerak.indit(id); };   // az Építés panel (ui/epites.js)
  }
  J.lerak.megse(true); J.lerak.szinkron(E.state);
  if (jatekAdat?.karakter) karakterAlkalmaz(jatekAdat.karakter);   // a figura és a kezek; az árnyalat a sim mentésében van
  if (jatekAdat?.gyorssav && J.ui.v5) J.ui.v5.gyorssav = jatekAdat.gyorssav.slice(0, 6);
  if (jatekAdat?.radio) { J.radioBe = jatekAdat.radio.be; J.radioAllomas = jatekAdat.radio.allomas || undefined; }
  if (jatekAdat?.pos) jatekos.hely(jatekAdat.pos[0], jatekAdat.pos[1], jatekAdat.yaw || 0, -4);
  else jatekos.hely(2, 2.5, -22, -5);   // az udvar közepe, szemben a pajta és az üst
  V.lodMost(camera.position);
  J.mod = 'jatek';
  J.idougras();
  $('start').classList.add('ki');
  J.ui.el?.style && (J.ui.el.style.display = '');
}
function ujJatek(seed = TEST ? 7 : (Date.now() & 0x7fffffff), karakter = J.karakter || ALKOTO_ALAP) {
  karakterAlkalmaz(karakter);
  const E = ujEmpire(seed);
  // a karakteralkotó árnyalata → KIZÁRÓLAG a sim intézményi paraméterei (SIM-API: 1–5; a G menet bor-indexe 0–4);
  // a bőrszín-csúszka (nehézségválasztó) nem kötelező: kikapcsolva minden intézmény semleges (D-topshelf-20261118-02)
  E.setArnyalat(arnyalat(karakter), !!karakter?.kivaltsag);
  return indit(E).then(() => J.T.ujJatek(J.E));   // történet: intró (a sim indulása előtt), tutorial
}
/** Az alkotó bor-indexe (0–4) → a sim árnyalata (1–5). Ez az egyetlen hely, ahol a játék a választott árnyalatot továbbadja. */
const arnyalat = k => Math.max(0, Math.min(4, (k?.bor ?? ALKOTO_ALAP.bor) | 0)) + 1;

// ================================================================ karakteralkotó (G menet: szereplok/alkoto.js)
/** A választás a játékos figurájára (harmadik személy) és a kezekre: csak szín és forma, játékmenet-hatás nincs. */
function karakterAlkalmaz(v) {
  J.karakter = { ...ALKOTO_ALAP, ...v };
  const spec = jatekosSpec(J.karakter);
  jatekos.testSpec = spec;
  if (jatekos.figura) { jatekos.figura.obj.parent?.remove(jatekos.figura.obj); jatekos.figura = null; }
  jatekos.csatol(scene, spec);
  kezek.borszin(spec.szinek.bor);
}
/** Az alkotó képernyője: balra az adatlap, jobbra a figura a tanyán, lassan forog. Visszaad: a választás (Indulás). */
const ALKOTO_HELY = { x: 3.2, z: 4.6 };   // az udvaron, a pajta előtt; a kamera délről néz rá
let alkotoForgas = 0;
function alkotoMutat() {
  return new Promise(kesz => {
    const el = $('alkoto');
    let v = { ...ALKOTO_ALAP, ...(J.karakter || {}) };
    karakterAlkalmaz(v);
    alkotoPanel($('alkoto-panel'), v, uj => { v = uj; karakterAlkalmaz(v); });
    J.mod = 'alkoto'; alkotoForgas = 0;
    $('start').classList.add('ki'); el.hidden = false; void el.offsetWidth; el.classList.add('be');
    const indul = $('alkoto-indul');
    indul.onclick = () => {
      egerZarKattintasra();
      el.classList.remove('be'); setTimeout(() => { el.hidden = true; }, 250);
      kesz(v);
    };
    $('alkoto-vissza').onclick = () => { el.classList.remove('be'); el.hidden = true; J.mod = 'start'; startMutat(); };
    indul.focus({ preventScroll: true });
  });
}
function alkotoKep(dt) {
  const f = jatekos.figura; if (!f) return;
  const { x, z } = ALKOTO_HELY, y = V.talaj(x, z);
  alkotoForgas += dt * 0.35;
  f.obj.visible = true; f.obj.position.set(x, y, z); f.obj.rotation.set(0, 0.25 + Math.sin(alkotoForgas) * 0.6, 0);
  if (f._alkotoAnim !== true) { f.anim('all'); f._alkotoAnim = true; }
  f.update(dt);
  // a figura a kép jobb harmadában: a kamera a figura bal oldala felé néz
  camera.position.set(x - 0.55, y + 1.45, z + 3.1);
  camera.lookAt(x - 1.05, y + 1.0, z);
}
/** Új birodalom a nyitánnyal (az egyjátékos új játék és a közös játék házigazdája is ezzel indul). */
function ujEmpire(seed = TEST ? 7 : (Date.now() & 0x7fffffff)) {
  const E = new Empire(seed);
  if (!E.s.jarmuvek.includes('bicikli')) E.s.jarmuvek.push('bicikli');   // nagyapa biciklije: az elejétől a tanyán áll
  // nyitány (KRITIKA-v3 4.): nagyapa utolsó főzete kész cefreként vár a 2. hordóban (az első főzés 2 percen belül
  // indulhat), az első napon egyetlen vevő ír (Kovács bácsi, a kapuhoz), a többiek a második naptól.
  Object.assign(E.s.props.tanya.hordok[1], { allapot: 'kesz', gyumolcs: 'szilva', l: 24, q: 70, kesz: E.now(), kihozatal: 1, adalek: [] });
  let k = 0;
  for (const [id, st] of Object.entries(E.s.vevok)) if (st.allapot === 'aktiv' && id !== 'kovacs') st.kov = 1440 + 8 * 60 + (k++) * 70;
  if (E.s.vevok.kovacs) E.s.vevok.kovacs.kov = 8 * 60 + 30;   // 8:30-kor SMS, a találkozó 9:00-tól a kapuban
  // 2026-11-22 („a játék eleje olyan üres”): 06:50, nem 08:00. Hatkor a tanya még szürke, nyolckor lapos a fény és a kakas
  // már hallgat (hang.js: 4,6–7,8 óra). Fél hétkor alacsony, aranyló a nap, hosszú az árnyék, szól a hajnali madárkórus és a
  // kakas, az udvaron talajköd ül (grafika/idojaras.js: az első nap reggele rögzített). Kovács bácsi rendje (8:30) nem változik.
  E.advance(50);
  return E;
}
/** Gyalog: a zsebrádió kis hangszóróval, halkabban (TERV-v7 5. pont: a gyalog néma rádió helyett). */
function zsebRadioBe() { radio.szin('zseb'); radio.hangero(H.zsebRadioHangero); radio.be(J.radioAllomas); }
function kilep() {
  J.mod = 'start'; I.ustKi();
  document.exitPointerLock?.();
  J.coop?.kilep();   // a host bezárja a szobát (a relé a mentést megkapja), a vendég kilép
  startMutat();
}

// ================================================================ közös játék (kozosJatek.js; a hálózat: coop/, server/BEKOTES.md)
let coopVar = null;   // a megnyitott, még el nem indított host-szoba: {coop, jatekAdat}
function coopBekot(coop) {
  if (J.kj && J.kj.coop !== coop) { J.kj.lebont(); J.kj = null; }
  if (J.hcs && J.hcs.coop !== coop) { J.hcs.lebont(); J.hcs = null; }
  J.coop = coop || null;
  J.idj?.kotCoop(J.coop);   // közös játék: az időjárást a host adja
  J.csiny?.kotCoop(J.coop);   // csíny: a dobások 'csiny' coop-eseményként mennek
  if (coop && !J.kj) J.kj = new KozosJatek(J, coop, { onVege: coopVege });
  if (coop && !J.hcs) J.hcs = new Hangcsevego(J, coop, hang);
}
/** Host: szobát nyit a legutóbbi mentéssel (vagy új birodalommal); a játék még nem indul. Visszaad: a szobakód. */
async function coopNyit(url, nev, { uj = false, seed } = {}, lista = null) {
  if (coopVar) { const v = coopVar; coopVar = null; await v.coop.kilep(); }
  const m = uj ? null : legujabbMentes();
  let E = null;
  try { if (m) E = Empire.load(m.adat); } catch (e) { console.warn('[coop] a mentés nem tölthető:', e.message); }
  const coop = new Coop({ url, nev });
  const kod = await coop.hostol(null, E || ujEmpire(seed));
  if (lista) { coop.on(e => { if (e.type === 'jatekosok') lista(e.lista); }); lista(coop.jatekosok); }
  coopVar = { coop, jatekAdat: E ? m.jatek : null };
  return kod;
}
async function coopIndit() {
  const v = coopVar; if (!v) throw new Error('Nincs nyitott szoba.');
  coopVar = null;
  await indit(v.coop.E, v.jatekAdat, v.coop);
}
/** Vendég: belép, megvárja a teljes tükröt, és indul (a host figurája a szobakód mellett). */
async function coopBelep(url, kod, nev) {
  const coop = new Coop({ url, nev });
  await coop.csatlakozik(kod);
  await indit(coop.E, null, coop);
}
/** A szoba bezárult (host kilépett / kiesett, kapcsolat elveszett, vagy mi léptünk ki). */
function coopVege(e) {
  const coop = J.coop; if (!coop) return;
  const host = coop.szerep === 'host';
  coopBekot(null);
  if (J.ui) J.ui.opts.coop = null;
  if (host) {   // a házigazda a saját birodalmával egyedül megy tovább
    bekot(coop.Ev); J.ui?.setEmpire(coop.Ev, true); J.idougras();
    if (J.mod === 'jatek') { ment(); J.uzen('A közös játék véget ért. Egyedül folytatod.'); }
    return;
  }
  if (e.mentes) try { localStorage.setItem(COOP_MENTES, JSON.stringify({ mentve: Date.now(), kod: coop.kod, adat: e.mentes })); } catch (x) { /* tele */ }
  if (e.ok === 'kilepett') return;
  J.ui?.close(); I.ustKi();
  J.mod = 'start'; document.exitPointerLock?.();
  startMutat();
  coopPanel.mutat().then(() => coopPanel.allapot('A szoba bezárult. A közös állás külön elmentve, a saját mentésed érintetlen.'));
}

// ================================================================ kezdőképernyő
function startMutat() {
  const m = legujabbMentes();
  $('start').classList.remove('ki');
  $('start').classList.add('vilag');   // v6: a betöltés után a lap áttetsző, mögötte él a tanya (menuKep)
  $('start').querySelector('.tolt').hidden = true;
  $('start').querySelector('.gombok').hidden = false;
  if (J.ui?.el) J.ui.el.style.display = 'none';
  const f = $('folytatas');
  f.hidden = !m;
  if (m) $('folytatas-al').textContent = `${m.meta?.nap ?? '?'}. nap, ${m.meta?.ora ?? ''} · ${m.meta?.rang ?? ''}`;
  $('uj').innerHTML = 'Új játék';
  $('uj').dataset.biztos = '';
  (m ? f : $('uj')).focus({ preventScroll: true });
}
$('uj').addEventListener('click', async () => {
  const b = $('uj');
  if (legujabbMentes() && !b.dataset.biztos) { b.dataset.biztos = '1'; b.innerHTML = 'Új játék<small>A régi mentés az első alváskor felülíródik. Még egy kattintás.</small>'; return; }
  hang.unlock(); hang.listener(camera); J.fegyver?.hangok.betolt();
  const karakter = await alkotoMutat();   // az Indulás gombja kéri az egérzárat (gesztus)
  await ujJatek(undefined, karakter);
});
$('folytatas').addEventListener('click', async () => {
  const m = legujabbMentes(); if (!m) return;
  hang.unlock(); hang.listener(camera); J.fegyver?.hangok.betolt();
  renderer.domElement.requestPointerLock?.();
  try { await indit(Empire.load(m.adat), m.jatek); } catch (e) { console.warn('[betöltés]', e.message); await ujJatek(); }
});
startMutat(); performance.mark('k:menu');
// korai főmenü (index.html): ami a betöltés alatt kattintott, azt most lejátsszuk
window.__jatekKesz = true;
for (const b of document.querySelectorAll('#start .gombok button')) { b.classList.remove('var'); b.querySelector('.varsz')?.remove(); }
if (window.__szandek) { const sz = window.__szandek; window.__szandek = null; setTimeout(() => $(sz)?.click(), 0); }
/** Egérzár a kattintás gesztusából (az új Chrome ígéretet ad; elutasítás — pl. fej nélkül — ne legyen kezeletlen hiba). */
const egerZarKattintasra = () => { try { renderer.domElement.requestPointerLock?.()?.catch?.(() => {}); } catch (e) { /* */ } };
const coopPanel = kezdoPanel($('start'), {
  nyit: (url, nev, lista) => coopNyit(url, nev, {}, lista),
  indul: () => { hang.unlock(); hang.listener(camera); mikrofonKer(); egerZarKattintasra(); return coopIndit(); },
  megse: () => { const v = coopVar; coopVar = null; return v?.coop.kilep(); },
  belep: async (url, kod, nev) => {
    hang.unlock(); hang.listener(camera); mikrofonKer(); egerZarKattintasra();
    try { await coopBelep(url, kod, nev); } catch (e) { document.exitPointerLock?.(); throw e; }
  },
  hostInfo: () => { const m = legujabbMentes(); return m ? `A mentésed jön: ${m.meta?.nap ?? '?'}. nap` : 'Új birodalommal indultok'; },
});
$('kozos').addEventListener('click', () => coopPanel.mutat());

// ================================================================ fő hurok
let setPosT = 0, utolsoJarmu = null, promptSzoveg = null, v5Eger = false, lampaBe = null;
J.idoSzorzo = 1;
function step(dtValos) {
  if (J.mod !== 'jatek') return;
  const E = J.E, ui = J.ui;
  // a körmenü nyitva: a világ negyed sebességgel megy (GTA-lassítás, ui/BEKOTES 2.); a UI a valós dt-vel
  const dt = dtValos * (J.idoSzorzo ?? 1);
  const modal = ui.isOpen(), menu = modal && ui.modal?.fajta === 'menu';
  const szunet = menu || J.buszNyitva;
  // leltár és receptfüzet: az egér szabad (húzás); körmenü: a pointer lock marad, csak a kamera áll
  const v5ny = !!ui.v5 && (ui.v5.nyitva('leltar') || ui.v5.nyitva('craft') || ui.v5.nyitva('lap'));
  if (v5ny !== v5Eger) { v5Eger = v5ny; document.body.classList.toggle('modal', v5ny); if (v5ny) { document.exitPointerLock?.(); bemenet.keys.clear(); } else zarEger(); }
  if ((!szunet || J.coop) && !J.simAll) E.step(dt);   // v8: átvezető alatt (J.simAll) a sim órája áll; közös játékban az idő nem áll meg a szünetben (mindenkié)
  J.S = E.state;
  // bemenet → interakció (felület vagy busz-menü nyitva: a játék nem kap gombot)
  let cel = null;
  J.lerak?.szinkron(J.S);
  const lerakMod = !!J.lerak?.aktiv && !modal && !J.buszNyitva && !J.zarolva && !I.ust && !jarmuvek.vezet;
  if (J.lerak?.aktiv && (jarmuvek.vezet || I.ust)) J.lerak.megse(true);
  if (lerakMod) {
    if (bemenet.most('KeyE')) { J.lerak.lerak(); bemenet.lenyomva.delete('KeyE'); }
    if (bemenet.most('KeyR')) J.lerak.forgat(Math.PI / 4);
    J.lerak.update(dt);
  } else if (!modal && !J.buszNyitva && !J.zarolva && !I.ust) {
    cel = jarmuvek.vezet ? null : I.celzott();
    if (bemenet.most('KeyE') && cel && I.vegrehajt(cel, 'E', bemenet.van('ShiftLeft', 'ShiftRight'))) bemenet.lenyomva.delete('KeyE');
    else if (bemenet.most('KeyE') && !cel && !jarmuvek.vezet && J.v5k?.piacNyit()) bemenet.lenyomva.delete('KeyE');   // bolt / vevőkör a helyszínen
    if (bemenet.most('KeyR') && J.fegyver?.kezben() && !jarmuvek.vezet) J.fegyver.ujratolt();   // fegyver kézben: R = újratöltés
    else if (bemenet.most('KeyR') && cel) I.vegrehajt(cel, 'R');
    else if (bemenet.most('KeyR') && !jarmuvek.vezet) { J.zsebRadio = !radio._on; if (J.zsebRadio) zsebRadioBe(); else radio.ki(); }   // zsebrádió gyalog
    if (!jarmuvek.vezet && radio._on && (bemenet.most('Period') || bemenet.most('Comma'))) { radio.valt(bemenet.most('Period') ? 1 : -1); J.radioAllomas = radio.allomas.id; }
    J.S = E.state;   // a művelet után friss pillanatkép (pl. az üst most indult)
  }
  $('cross').classList.toggle('cel', !!cel);
  jatekos.zarolva = modal || !!I.ust || J.zarolva || !!J.buszNyitva;
  if (jatekos.zarolva) bemenet.lenyomva.delete('KeyE');
  if (!jarmuvek.vezet) jatekos.update(dt);
  if (!modal && !J.buszNyitva) I.ustUpdate(dt);
  if (!modal && !J.zarolva && !J.buszNyitva) jarmuvek.update(dt);
  else if (jarmuvek.vezet) { jarmuvek.vezet.update(dt, null); jarmuvek.kameraAllit(dt); }
  // a sim tudja, min közlekedsz (a motozásnál a rejtett csomagtér számít). A világ járműve → a sim járműve (SIM_JARMU);
  // amit a sim nem ismer vagy nem a tiéd, azon a sim szerint gyalog vagy (nincs csomagtartó).
  const jid = jarmuvek.vezet?.id || null;
  if (jid !== utolsoJarmu) {
    utolsoJarmu = jid;
    const sid = jid ? (SIM_JARMU[jid] || []).find(x => E.s?.jarmuvek?.includes(x)) : null;
    if (sid) E.useVehicle(sid); else if (E.s) E.s.jarmu = 'gyalog';
    // autórádió: csak a kombiban és a platósban. Gyalog a zsebrádió (a KS-74 rádió-óra) szól, ha bekapcsoltad (R)
    if (jid && H.radioJarmuvek.includes(jid) && J.radioBe !== false) { radio.szin('auto'); radio.hangero(1); radio.be(J.radioAllomas); }
    else if (!jid && J.zsebRadio) zsebRadioBe();
    else if (radio._on) radio.ki();
    // vezetés közben mindkét kéz a kormányon: a kézben tartott tárgy elrakva, kiszálláskor vissza
    if (jid && kezek.targyId) { J.kezbenVolt = kezek.targyId; kezek.kezbe(null); }
    else if (!jid && J.kezbenVolt) { kezek.kezbe(J.kezbenVolt); J.kezbenVolt = null; }
    J.v5k?.frissit();
  }
  if (jid && !modal && !J.zarolva) {
    if (bemenet.most('KeyR') && H.radioJarmuvek.includes(jid)) { J.radioBe = !radio._on; if (radio._on) radio.ki(); else { radio.szin('auto'); radio.be(J.radioAllomas); } }
    if (bemenet.most('Period') || bemenet.most('Comma')) { radio.valt(bemenet.most('Period') ? 1 : -1); J.radioAllomas = radio.allomas.id; J.radioBe = true; }
  }
  const ora = (J.S.ido.perc % 1440) / 60, lb = ora < H.lampaReggel || ora > H.lampaEste;
  if (lb !== lampaBe) { lampaBe = lb; jarmuvek.lampak(lb); npc.lampak?.(lb); }
  const p = J.jatekosPoz();
  J.v5k?.hol({ pos: p, jarmuben: !!jarmuvek.vezet });
  J.v5k?.tick(dtValos);
  hatosagiPontok(dt, p);
  npc.jatekosPoz = p; npc.jatekosVezet = !!jarmuvek.vezet;
  npc.update(dt, camera.position);
  J.busz?.update(dt, ora);
  J.belter?.update(dt);
  J.sz.update(dt);
  J.bsz?.update(dt);
  J.elet?.update(dt);
  J.kj?.update(dt);   // közös játék: a saját hely ki, a többiek figurája be
  J.emote?.update(dt);   // emote: tánc-rétegek, kellékek, füst, coop-szinkron (a társ-figurák után)
  J.hcs?.update(dt);  // hangcsevegés: távolság, irány, fal
  J.fegyver?.update(dt);   // fegyverek: célzás, újratöltés, hüvelyek, HUD, a helyek (fegyver/helyek.js)
  J.csiny?.update(dt);   // csíny: lövedékek, a lakók reakciója, tyúkok, Pocsai (a gazdák update-je után: a reakció felülírja)
  J.eroszak?.update(dt);   // erőszak: ütés, verekedés, fekvő / kiütött lakók, holttestek, vér (a csíny után)
  J.mokas?.update(dt);   // mókás réteg: falusi események, kihívások, botránymérő
  J.horg?.update(dt);    // horgászat: stég, úszó, kapás, fárasztás, halőr, coop (js/horgaszat/)
  for (let i = J.tweenek.length - 1; i >= 0; i--) { const t = J.tweenek[i]; t.t += dt; const a = Math.min(1, t.t / t.dur); t.f(a); if (a >= 1) { J.tweenek.splice(i, 1); t.kesz?.(); } }
  J.idj?.update(dtValos, { perc: J.S.ido.perc, seed: E.seed, cam: camera });
  V.update(dt, (J.S.ido.perc % 1440) / 60, camera.position, camera);
  if (G) G.jarmuSeb = jarmuvek.vezet ? Math.abs(jarmuvek.vezet.seb) * 3.6 : 0;   // G: mozgási elmosás vezetés közben
  G?.update(dt, (J.S.ido.perc % 1440) / 60);
  tanyaLatvany(dt);
  hangLep(dt);
  setPosT += dt;
  if (setPosT > 0.5) { setPosT = 0; E.setPlayerPos(p.x, p.z); ui.setPlayer(p.x, p.z); platosSzinkron(); }
  let sz = lerakMod ? J.lerak.szoveg() : I.ust ? '' : (I.szoveg(cel) || (!cel && J.v5k?.piacSzoveg()) || '');
  if (!lerakMod && !I.ust && J.lerak?.darab(cel)) sz += (sz ? ' · ' : '') + '[L] áthelyezés';   // lerakott eszköz: mozdítható
  if (sz !== promptSzoveg) { promptSzoveg = sz; ui.prompt(sz); }
  ui.update(dtValos);
  // kamerarázás (kifutás, bírság), jelenet-felirat
  if (J.razasA > 0) { const a = J.razasA * 0.03; camera.rotation.x += (Math.random() - 0.5) * a; camera.rotation.y += (Math.random() - 0.5) * a; J.razasA = Math.max(0, J.razasA - dt * H.razasLecseng); }
  J.emote?.kamera(dt);   // részeg kamera (kikapcsolható)
  if (J.feliratT > 0) { J.feliratT -= dt; if (J.feliratT <= 0) { $('jelenet').classList.remove('be'); document.body.classList.remove('felirat-be'); } }
  J.T.step(dt);   // történet: tutorial, jelenetek, reggeli Hírmondó
}
// ================================================================ hatósági pontok (sim/BEKOTES 2–3.)
/** Rendőr-ellenőrzőpont: a sim nyitja (esemény 'checkpoint', state.ellenorzopontok); a világban egy rendőr áll az út
 *  szélén. Ha a játékos H.igazoltatasTav-on belül elhalad: igazoltatás (egyszer pontonként). Határ: a sorompón
 *  (HELYSZINEK.hatar) áthaladva mindkét irányban hatarAtkeles(). */
const ELLENORZO = new Map();   // pont-id → {fig, kesz}
let hatarOldal = 0;
function hatosagiPontok(dt, p) {
  const E = J.E, lista = J.S.ellenorzopontok || [];
  const elo = new Set(lista.map(e => e.id));
  for (const [id, x] of ELLENORZO) if (!elo.has(id)) { scene.remove(x.fig.obj); ELLENORZO.delete(id); }
  for (const e of lista) {
    let x = ELLENORZO.get(e.id);
    if (!x) {
      const fig = szereplo(V5_TIPUS.rendor), [px, pz] = e.pos, fx = px + 3.2, fz = pz + 2.4;
      fig.obj.position.set(fx, V.talaj(fx, fz), fz); fig.obj.rotation.y = Math.atan2(px - fx, pz - fz);
      fig.anim('csipore'); fig.obj.name = 'ellenorzo:' + e.id; scene.add(fig.obj);
      x = { fig, kesz: false }; ELLENORZO.set(e.id, x);
    }
    x.fig.update(dt);
    if (!x.kesz && !x.fig.obj.userData.halott && Math.hypot(p.x - e.pos[0], p.z - e.pos[1]) < H.igazoltatasTav && E.igazoltatas) {
      x.kesz = true;
      J.felirat('IGAZOLTATÁS', HATOSAG_SOROK.rendor.all[Math.floor(Math.random() * HATOSAG_SOROK.rendor.all.length)], 3.5);
      utana(E.igazoltatas(), () => { J.idougras(); J.v5k?.frissit(); });
    }
  }
  const [hx, hz] = HELYSZINEK.hatar.pos, oldal = Math.sign(p.x - hx) || 1;
  if (hatarOldal && oldal !== hatarOldal && Math.abs(p.z - hz) < H.hatarSav && E.hatarAtkeles) {
    utana(E.hatarAtkeles(), r => {
      if (r?.ellenorzes) J.felirat('HATÁR', HATOSAG_SOROK.hataror.all[Math.floor(Math.random() * HATOSAG_SOROK.hataror.all.length)], 3.5);
      J.idougras(); J.v5k?.frissit();
    });
  }
  hatarOldal = oldal;
}

function render() { renderer.info.reset(); J.cull?.update(); if (G) G.render(); else renderer.render(scene, camera); cimkek(); }
// járműben a C a kamerát váltja (jarmu.js), nem a receptfüzetet: a UI capture-figyelője elé kerül, és a Bemenetnek adja
addEventListener('keydown', e => {
  if (J.mod !== 'jatek' || !jarmuvek.vezet || J.ui?.isOpen() || e.code !== 'KeyC') return;
  e.stopImmediatePropagation();
  if (!bemenet.keys.has(e.code)) bemenet.lenyomva.add(e.code);
  bemenet.keys.add(e.code);
}, true);
// L: lerakó mód / Építés panel (a UI kapja elsőként: js/ui/ui.js elfogo). Lerakás közben minden billentyű ide jön.
function lerakBillentyu(e) {
  const L = J.lerak; if (!L || J.mod !== 'jatek') return false;
  if (L.aktiv) return L.billentyu(e);
  const k = (e.key || '').toLowerCase();
  if (k !== 'l' || e.repeat || e.target?.matches?.('input, textarea') || J.zarolva || I.ust || jarmuvek.vezet || J.buszNyitva || J.ui.v5?.nyitva?.()) return false;
  const d = L.darab(I.celzott());
  if (d) { L.indit(d.id, d.uid); return true; }
  J.ui.open('epites');
  return true;
}
// bal klikk: a kézben tartott tárgy használata (iszik, telefonra néz) — csak gyalog, ha semmi nincs nyitva
renderer.domElement.addEventListener('mousedown', e => {
  if (e.button !== 0 || J.mod !== 'jatek' || !document.pointerLockElement || J.ui?.isOpen() || jarmuvek.vezet || I.ust || J.zarolva) return;
  if (J.fegyver?.hasznal()) return;
  if (J.eroszak?.hasznal()) return;
  if (J.csiny?.hasznal()) return;
  kezek.hasznal();
});
// jobb klikk: célzás a kézben lévő fegyverrel (nyomva tartva)
renderer.domElement.addEventListener('mousedown', e => { if (e.button === 2 && J.mod === 'jatek' && document.pointerLockElement) J.fegyver?.celoz(true); });
renderer.domElement.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mouseup', e => { if (e.button === 0) { J.fegyver?.elenged(); J.csiny?.elenged(); } if (e.button === 2) J.fegyver?.celoz(false); });
addEventListener('keydown', e => { if (J.fegyver?.palya?.billentyu(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);   // a pult alatti panel (fegyver/helyek.js) a Bemenet előtt
addEventListener('keydown', e => {
  if (J.sz?.buszBillentyu(e.code)) { e.preventDefault(); bemenet.lenyomva.delete(e.code); }
});

// v6 (TERV-v6, hangulat 2.): a kezdőképernyő mögött a tanya él aranyórában, a kamera lassan körbejár
const MENU = { ora: 16.7, kozep: [1, -3], r: 27, mag: 6.0, seb: 0.03, nez: 2.2 };
let menuT = 0;
function menuKep(dt) {
  menuT += dt;
  const a = 2.1 + menuT * MENU.seb, [cx, cz] = MENU.kozep, x = cx + Math.sin(a) * MENU.r, z = cz + Math.cos(a) * MENU.r;
  camera.position.set(x, V.talaj(x, z) + MENU.mag, z); camera.lookAt(cx, MENU.nez, cz);
  V.update(dt, MENU.ora, camera.position, camera); G?.update(dt, MENU.ora);
}
J.menuKep = menuKep;

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (J.mod === 'start' && !$('start').classList.contains('ki')) menuKep(dt);
  if (J.mod === 'alkoto') alkotoKep(dt);
  J.pad.frissit(dt);
  step(dt); render();
  bemenet.kockaVege();
  requestAnimationFrame(frame);
}
if (!TEST) requestAnimationFrame(frame);
else render();

// ================================================================ tesztkampók (Playwright: tools/probe_jatek.py, tools/jatek_kepek.py)
window.__teszt = {
  J, V, I, G, jatekos, jarmuvek, npc, hang, betoltes: J.betoltes, get csiny() { return J.csiny; }, get fegyver() { return J.fegyver; }, get eroszak() { return J.eroszak; },
  get E() { return J.E; }, get ui() { return J.ui; }, get sz() { return J.sz; }, get bsz() { return J.bsz; }, get elet() { return J.elet; },
  /** Új játék (seed), vagy a legutóbbi mentés folytatása. */
  async uj(seed = 7, karakter = null) { await ujJatek(seed, karakter || undefined); this.lep(0.05); return true; },
  /** v5: az alkotó megnyitása (a Promise az Indulás gombra old fel), a kötés, a kezek, a rádió, a hatósági pontok. */
  alkoto: () => alkotoMutat(),
  alkotoKep: (dt = 1 / 30) => { alkotoKep(dt); render(); },
  get v5k() { return J.v5k; }, kezek, radio,
  get lerak() { return J.lerak; },
  /** Lerakás tesztből: megnyitja (ha kell), raktárra adja, és lerakja (x, z, ry) — a valódi sim-API-n át. */
  eszkozLe(id, x, z, ry = 0) {
    const E = J.E, s = E.s?.eszkozok; if (!s) return { ok: false, hiba: 'nincs sim' };
    if (s.nyitva[id] == null) s.nyitva[id] = E.now();
    if (!(s.raktar[id] > 0)) s.raktar[id] = (s.raktar[id] || 0) + 1;
    const r = E.eszkozLerak(id, x, z, ry, J.lerak.padlo(x, z));
    J.S = E.state; J.lerak.szinkron(J.S); render(); return r;
  },
  ellenorzok: () => [...ELLENORZO.entries()].map(([id, x]) => ({ id, kesz: x.kesz, pos: [x.fig.obj.position.x, x.fig.obj.position.z] })),
  async folytat() { const m = legujabbMentes(); if (!m) return false; await indit(Empire.load(m.adat), m.jatek); this.lep(0.05); return true; },
  /** Közös játék: szobát nyit (új birodalom, seed) és indul; visszaad: a szobakód. */
  async coopHost(url, nev = 'Házigazda', seed = 7) { const kod = await coopNyit(url, nev, { uj: true, seed }); await coopIndit(); this.lep(0.05); return kod; },
  /** Közös játék: belép a kódú szobába, és indul vendégként. */
  async coopCsatlakozik(url, kod, nev = 'Vendég') { await coopBelep(url, kod, nev); this.lep(0.05); return true; },
  /** A közös játék állapota (szoba, játékosok, a társ-figurák). */
  coop() {
    const c = J.coop; if (!c) return null;
    return { kod: c.kod, szerep: c.szerep, allapot: c.allapot, te: c.te, rtt: c.rtt, jatekosok: c.jatekosok.map(j => ({ id: j.id, nev: j.nev, host: j.host, online: j.online, en: j.en })),
      tarsak: J.kj?.allapot() || [], meta: c.meta };
  },
  coopPanel: () => coopPanel,
  /** Időjárás: idojaras('eso', true) kézi állapot (true: átmenet nélkül), idojaras(null) vissza a menetrendhez; argumentum nélkül az állapot. */
  idojaras(k, azonnal = false) {
    if (k && typeof k === 'object') { const e = k.eso ?? 0; k = e > 0.5 ? 'eso' : e > 0.05 ? 'elallo' : null; azonnal = true; }   // régi alak: {eso: 0..1}
    if (k !== undefined) J.idj.kenyszer(k, azonnal); return J.idj.info();
  },
  ment: () => ment(),
  idougras: () => J.idougras(),
  /** A játékos (gyalog) helye és nézése fokban. */
  hely(x, z, yaw = 0, pitch = 0, rajz = true) { J.hely(x, z, yaw, pitch); J.S = J.E.state; if (rajz) render(); return [jatekos.pos.x, jatekos.pos.y, jatekos.pos.z]; },
  /** Állás (x, z), nézés a (tx, ty, tz) pontra. */
  nez(x, z, tx, ty, tz) { const y = V.talaj(x, z) + 1.65, dx = tx - x, dy = ty - y, dz = tz - z; return this.hely(x, z, Math.atan2(-dx, -dz) * 180 / Math.PI, Math.atan2(dy, Math.hypot(dx, dz)) * 180 / Math.PI); },
  /** Idő léptetése 30 Hz-es lépésekkel (valós mp), utána egy rajzolás. */
  lep(sec, rajz = true) { const n = Math.max(1, Math.round(sec * 30)); for (let i = 0; i < n; i++) { J.pad.frissit(1 / 30); step(1 / 30); bemenet.kockaVege(); } if (rajz) render(); },
  /** Gombnyomás (pl. 'KeyE'): egy lépés alatt lenyomva, vagy dur mp-ig nyomva tartva. */
  gomb(code, dur = 0, rajz = false) { bemenet.keys.add(code); bemenet.lenyomva.add(code); if (dur) this.lep(dur, false); else { step(1 / 30); bemenet.kockaVege(); } bemenet.keys.delete(code); if (rajz) render(); return this.allapot(); },
  /** A játékidő a mai nap adott órájára (előre léptetve; ha már elmúlt, a következő napra). */
  ora(h) { const E = J.E, most = E.now(), cel = Math.floor(most / 1440) * 1440 + h * 60; E.advance(cel >= most ? cel - most : cel + 1440 - most); J.idougras(); this.lep(0.05); return E.clock(); },
  celzott() { const c = I.celzott(); return c ? { kind: c.userData.kind, ...Object.fromEntries(Object.entries(c.userData).filter(([k, v]) => typeof v !== 'object')) } : null; },
  prompt: () => I.szoveg(I.celzott()),
  allapot() {
    const S = J.E.state, p = J.jatekosPoz();
    return { ido: S.ido.szoveg, perc: S.ido.perc, kp: S.penz.kp, szamla: S.penz.szamla, nalad: S.nalad, ust: !!I.ust, keziUst: !!S.keziUst, jarmu: jarmuvek.vezet?.tipus || null,
      x: p.x, z: p.z, regio: J.regioId(), modal: J.ui.isOpen(), jelenet: J.sz.jelenet?.tipus || null, jarorok: J.sz.jarorok.size, vevok: J.sz.vevok.size, uiValodi: J.uiValodi,
      gyanu: Object.fromEntries(S.regiok.map(r => [r.id, r.gyanu])), stat: S.stat };
  },
  /** A kamera r méteres körében járó gyalogosok elrejtése (a képen ne takarjon előtérben figura). */
  npcTavol(r = 9) { const c = camera.position; for (const n of npc.lista) { if (n.tipus !== 'gyalogos') continue; n.rejt = Math.hypot(n.obj.position.x - c.x, n.obj.position.z - c.z) < r; if (n.rejt) n.obj.visible = false; } render(); },
  beszall(tipus) { const r = jarmuvek.beszall(tipus, true); this.lep(0.05); return r; },
  kiszall() { jarmuvek.kiszall(true); this.lep(0.05); },
  kameraMod(m) { jarmuvek.kameraMod = m; jarmuvek.update(0); render(); },
  render, step,
  get horg() { return J.horg; }, horgasz: () => J.horg?.allapot(),
  /** Élő világ (A/B méréshez): madarak, por, levél, légkör, széllökés ki/be; állapot; időjárás-esemény próbája. */
  elo: be => J.elet?.eloKapcs(be), eloAllapot: () => J.elet?.eloAllapot(),
  idojarasEsemeny: d => dispatchEvent(new CustomEvent('idojaras:valtozott', { detail: d })),   // csak az esemény, az időjárás-rendszer nélkül
  culling: () => J.cull?.stat(),
  drawCalls() { render(); return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }; },
  fps(n = 20) {
    const gl = renderer.getContext(), px = new Uint8Array(4), sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    render(); sync();
    const t = performance.now(); for (let i = 0; i < n; i++) { step(1 / 60); render(); sync(); }
    const ms = (performance.now() - t) / n; return { fps: Math.round(1000 / ms * 10) / 10, ms: Math.round(ms * 10) / 10 };
  },
  /**
   * Előtér-takarás mérése: sugárrács a kamerából (nx × ny), az r méteren belüli találatok közül a fa / bokor / lámpás
   * aránya az összes sugárhoz képest. Fa: a 'fa:' és 'bokor:' rétegek, a tanya gyümölcsfái és a csemeték; lámpás: a kapu két lámpása.
   */
  takaras(r = 12, nx = 64, ny = 36) {
    camera.updateMatrixWorld(); scene.updateMatrixWorld();
    const ray = new THREE.Raycaster(); ray.far = r;
    const FAK = [[-7, 5], [-2.5, 8.5], [4.5, 6.5]], LAMPAK = [[-2.3, 12.2], [2.3, 12.2]];
    const celok = scene.children.filter(o => o.visible && !o.isLight);
    let fa = 0, lampa = 0, ossz = 0;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      ossz++;
      ray.setFromCamera(new THREE.Vector2((i + 0.5) / nx * 2 - 1, (j + 0.5) / ny * 2 - 1), camera);
      const h = ray.intersectObjects(celok, true).find(x => { const m = x.object.material; return !(m && m.transparent && m.opacity === 0) && x.object.visible; });
      if (!h) continue;
      let nev = '';
      for (let o = h.object; o; o = o.parent) if (o.name && /^(fa|bokor|kozep|kis|epulet|din):/.test(o.name)) { nev = o.name.split(':')[0]; break; }
      const p = h.point;
      const tanyaFa = FAK.some(([x, z]) => Math.hypot(p.x - x, p.z - z) < 2.6 && p.y > 0.4);
      const lamp = LAMPAK.some(([x, z]) => Math.hypot(p.x - x, p.z - z) < 0.7);
      let csemete = false; for (let o = h.object; o; o = o.parent) if (o.userData?.kind === 'fa') { csemete = true; break; }
      if (nev === 'fa' || nev === 'bokor' || tanyaFa || csemete) fa++;
      else if (lamp) lampa++;
    }
    return { fa: fa / ossz, lampa: lampa / ossz, osszesen: (fa + lampa) / ossz, sugarak: ossz };
  },
};
Object.assign(window.__teszt, J.T.tesztKampok({ render }));   // történet: introIndit/introLep/introUgrik, tutorialAllapot, jelenetInditas…
window.__kesz = true; performance.mark('k:kesz');
