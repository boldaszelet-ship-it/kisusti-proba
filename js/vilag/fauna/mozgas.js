// Kisüsti — állatok: eljárásos mozgás (2026-11-28). A csontváz minden képkockában a nyugalmi állásból indul, erre jön:
//  · a járásmód (lépés, ügetés, vágta / szökdelés) lábfázisokkal: a támasz alatt a láb hátrafelé söpör, a lendítésnél
//    a könyök / csánk behajlik és a pata felemelkedik; a test a lépés kétszeres ütemében billeg, a fej bólint;
//  · pózok súllyal (simán úsznak egymásba): fekszik, ül, alszik, legel, figyel, ugat, halott — madárnál csipeget, repül.
// A súlyokat a viselkedés (index.js) adja; ez a fájl csak rajzol.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const ss = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const kozel = (a, b, k) => a + (b - a) * k;

// lábfázisok: [eB, eJ, hB, hJ]
const JARASMOD = {
  lepes: { f: [0.25, 0.75, 0.0, 0.5], tam: 0.64, A: 0.34, flex: 0.7, bob: 0.012 },
  uget: { f: [0.0, 0.5, 0.5, 0.0], tam: 0.5, A: 0.48, flex: 1.0, bob: 0.02 },
  vagta: { f: [0.0, 0.1, 0.52, 0.62], tam: 0.38, A: 0.72, flex: 1.25, bob: 0.04 },
  szokdel: { f: [0.0, 0.06, 0.5, 0.52], tam: 0.32, A: 0.6, flex: 1.3, bob: 0.06 },
};

/**
 * Fajonkénti mozgás-paraméterek. lepesHossz: egy teljes ciklus hossza lépésben (m); uget / vagta: a váltási sebesség (m/s);
 * fek: a fekvés (gy süllyedés, lábhajlítások), ul: az ülés; fejLe: a legelés nyak/fej hajlása.
 */
export const MOZGAS = {
  kutya: { ciklus: 0.62, uget: 1.6, vagta: 3.6, fut: 'vagta', mag: 0.42,
    fek: { dy: -0.3, e: [-1.35, 0.15, -0.1], h: [-1.1, 2.0, -1.2], nyak: -0.25, fej: 0.25 }, ul: { med: -0.75, dy: -0.12, e: [0.75, 0, 0], h: [-0.55, 1.9, -1.1], nyak: -0.15 },
    fejLe: [0.85, 0.5], farokFel: 0.35 },
  macska: { ciklus: 0.34, uget: 1.1, vagta: 2.4, fut: 'vagta', mag: 0.21,
    fek: { dy: -0.15, e: [-1.0, 1.9, -1.3], h: [-1.1, 2.1, -1.3], nyak: -0.1, fej: 0.15 }, ul: { med: -0.7, dy: -0.06, e: [0.7, 0, 0], h: [-0.6, 2.0, -1.2], nyak: -0.2 },
    fejLe: [0.7, 0.4], farokFel: 1.1 },
  tehen: { ciklus: 1.55, uget: 1.9, vagta: 3.4, fut: 'uget', mag: 0.95,
    fek: { dy: -0.62, e: [0.35, 0.3, 2.6], h: [-1.0, 2.2, -1.5], nyak: -0.2, fej: 0.1 }, ul: null,
    fejLe: [1.05, 0.55], farokFel: 0.0 },
  kecske: { ciklus: 0.8, uget: 1.4, vagta: 3.0, fut: 'vagta', mag: 0.52,
    fek: { dy: -0.36, e: [0.3, 0.3, 2.5], h: [-1.0, 2.2, -1.4], nyak: -0.2, fej: 0.2 }, ul: null,
    fejLe: [1.0, 0.5], farokFel: 0.4 },
  oz: { ciklus: 0.95, uget: 1.6, vagta: 3.2, fut: 'vagta', mag: 0.64,
    fek: { dy: -0.45, e: [0.35, 0.3, 2.6], h: [-1.0, 2.25, -1.45], nyak: -0.35, fej: 0.25 }, ul: null,
    fejLe: [1.25, 0.45], farokFel: 0.5 },
  nyul: { ciklus: 0.42, uget: 0.9, vagta: 1.6, fut: 'szokdel', mag: 0.15,
    fek: { dy: -0.06, e: [-0.2, 0.6, -0.3], h: [-1.2, 2.3, -1.2], nyak: 0.05, fej: 0.05 }, ul: null,
    fejLe: [0.55, 0.3], farokFel: 0.3, guggol: true },
  tyuk: { ciklus: 0.28, madar: true, fejLe: [1.25, 0.6], mag: 0.18 },
  kakas: { ciklus: 0.32, madar: true, fejLe: [1.15, 0.55], mag: 0.2 },
  golya: { ciklus: 0.9, madar: true, fejLe: [1.2, 0.6], mag: 0.7, nagy: true },
};

export class Mozgato {
  /** R: peldany() eredménye; faj: a faj neve. */
  constructor(R, faj, seed = Math.random()) {
    this.R = R; this.b = R.b; this.rest = R.rest; this.faj = faj; this.P = MOZGAS[faj];
    this.fazis = seed * 10; this.t = seed * 100; this.seed = seed;
    // a viselkedés állítja: sebesség (m/s), fordulás (rad/s), pózcélok 0..1
    this.v = 0; this.cel = { fek: 0, ul: 0, alszik: 0, legel: 0, figyel: 0, ugat: 0, halott: 0, csipeg: 0, repul: 0, kapar: 0, riadt: 0, sebzett: 0 };
    this.w = { ...this.cel };
    this.mod = 'lepes'; this.modW = { lepes: 1, uget: 0, vagta: 0, szokdel: 0 };
    this.fejNez = 0;      // a fej oldalra fordulása (rad), pl. a játékos felé
    this.csovalas = 0;    // farokcsóválás erőssége
    this.szarnyF = 0; this.ugatF = 0; this.csukott = faj === 'tyuk' || faj === 'kakas'; this.halottOldal = seed < 0.5 ? 1 : -1;
    for (const k in this.b) this.b[k].rotation.order = /^sz[BJ]/.test(k) ? 'ZYX' : 'XYZ';
  }
  update(dt) {
    const P = this.P, b = this.b, w = this.w;
    this.t += dt;
    for (const k in this.cel) w[k] = kozel(w[k], this.cel[k], Math.min(1, dt * (k === 'halott' ? 3.2 : k === 'ugat' ? 9 : 3.5)));
    // alaphelyzet
    for (const k in b) { b[k].rotation.set(0, 0, 0); b[k].position.copy(this.rest[k]); }
    if (P.madar) return this._madar(dt);
    // ---- járásmód
    const v = Math.abs(this.v), fut = P.fut;
    const cel = v < 0.02 ? 'lepes' : v < P.uget ? 'lepes' : v < P.vagta ? 'uget' : fut;
    for (const m in this.modW) this.modW[m] = kozel(this.modW[m], m === cel ? 1 : 0, Math.min(1, dt * 4));
    const ciklus = P.ciklus * (cel === 'lepes' ? 1 : cel === 'uget' ? 1.5 : 2.4);
    this.fazis += dt * v / ciklus;
    const mozog = ss(v / 0.25);
    const statik = Math.max(w.fek, w.ul, w.halott);
    const jar = mozog * (1 - statik);
    let A = 0, flex = 0, bob = 0, tam = 0, f = [0, 0, 0, 0];
    for (const m in this.modW) {
      const J = JARASMOD[m], k = this.modW[m];
      A += J.A * k; flex += J.flex * k; bob += J.bob * k; tam += J.tam * k;
      for (let i = 0; i < 4; i++) f[i] += J.f[i] * k;
    }
    const nevek = ['eB', 'eJ', 'hB', 'hJ'];
    for (let i = 0; i < 4; i++) {
      const n = nevek[i], elol = i < 2, ph = ((this.fazis + f[i]) % 1 + 1) % 1;
      let sw, emel;
      if (ph < tam) { sw = 1 - 2 * ph / tam; emel = 0; }
      else { const s = (ph - tam) / (1 - tam); sw = -1 + 2 * ss(s); emel = Math.sin(Math.PI * s); }
      const a = A * sw * jar, fl = flex * emel * jar;
      if (elol) { b[n + '1'].rotation.x = -a * 0.9; b[n + '2'].rotation.x = fl * 0.25; b[n + '3'].rotation.x = fl * 1.25; }
      else { b[n + '1'].rotation.x = -a * 0.8 - fl * 0.3; b[n + '2'].rotation.x = fl * 0.75; b[n + '3'].rotation.x = -fl * 0.95; }
    }
    const lp = this.fazis * TAU;
    // test billegése (a lépés kétszeres ütemében), oldalra ringás, vágtában gerinchajlás
    b.gy.position.y += -Math.abs(Math.sin(lp)) * bob * jar * (P.mag / 0.5) + bob * 0.5 * jar;
    b.med.rotation.z = Math.sin(lp) * 0.035 * jar * this.modW.lepes;
    const vag = (this.modW.vagta + this.modW.szokdel) * jar;
    b.med.rotation.x = Math.sin(lp) * 0.12 * vag; b.mell.rotation.x = -Math.sin(lp) * 0.16 * vag;
    b.nyak.rotation.x = Math.sin(lp * 2) * 0.05 * jar * this.modW.lepes - 0.15 * vag;
    // ---- pózok
    const kozeli = (n, e) => { b[n + '1'].rotation.x = kozel(b[n + '1'].rotation.x, e[0], 1); b[n + '2'].rotation.x = kozel(b[n + '2'].rotation.x, e[1], 1); b[n + '3'].rotation.x = kozel(b[n + '3'].rotation.x, e[2], 1); };
    const fek = Math.max(w.fek, w.alszik);
    if (fek > 0.001 && P.fek) {
      const F = P.fek;
      b.gy.position.y += F.dy * ss(fek);
      for (const n of ['eB', 'eJ']) for (let j = 0; j < 3; j++) b[n + (j + 1)].rotation.x = kozel(b[n + (j + 1)].rotation.x, F.e[j], ss(fek));
      for (const n of ['hB', 'hJ']) for (let j = 0; j < 3; j++) b[n + (j + 1)].rotation.x = kozel(b[n + (j + 1)].rotation.x, F.h[j] * (n === 'hJ' ? 0.92 : 1), ss(fek));
      b.hB1.rotation.z = 0.25 * fek; b.hJ1.rotation.z = -0.1 * fek;
      b.nyak.rotation.x += F.nyak * fek; b.fej.rotation.x += F.fej * fek;
    }
    if (w.ul > 0.001 && P.ul) {
      const U = P.ul, u = ss(w.ul);
      b.med.rotation.x += U.med * u; b.gy.position.y += U.dy * u;
      for (const n of ['eB', 'eJ']) b[n + '1'].rotation.x = kozel(b[n + '1'].rotation.x, U.e[0], u);
      for (const n of ['hB', 'hJ']) for (let j = 0; j < 3; j++) b[n + (j + 1)].rotation.x = kozel(b[n + (j + 1)].rotation.x, U.h[j], u);
      b.nyak.rotation.x += U.nyak * u; b.far1.rotation.x -= 0.5 * u;
    }
    if (P.guggol) {   // a nyúl alapállása: a hátsó lábakon kuporog, a feje magasan
      const g = (1 - jar) * (1 - w.halott);
      for (const n of ['hB', 'hJ']) { b[n + '1'].rotation.x += -0.9 * g; b[n + '2'].rotation.x += 1.6 * g; b[n + '3'].rotation.x += -0.8 * g; }
      b.med.rotation.x += -0.12 * g; b.gy.position.y += -0.035 * g;
    }
    // legelés / szaglászás, figyelés, ugatás, alvás
    const le = w.legel * (1 - w.figyel);
    b.nyak.rotation.x += P.fejLe[0] * le * (1 - statik * 0.6); b.fej.rotation.x += P.fejLe[1] * le;
    if (le > 0.2) b.all.rotation.x = Math.max(0, Math.sin(this.t * 7.5 + this.seed * 9)) * 0.16 * le;   // rágás
    b.nyak.rotation.x -= 0.3 * w.figyel; b.fej.rotation.x += 0.1 * w.figyel;
    b.nyak.rotation.y = this.fejNez * 0.6; b.fej.rotation.y = this.fejNez * 0.4;
    if (w.ugat > 0.01) {
      this.ugatF += dt;
      const pul = Math.max(0, Math.sin(this.ugatF * 13)) ** 2;
      b.all.rotation.x = Math.max(b.all.rotation.x, 0.5 * pul * w.ugat);
      b.fej.rotation.x -= 0.18 * pul * w.ugat; b.nyak.rotation.x -= (0.15 + 0.08 * pul) * w.ugat;
      b.gy.position.y += 0.015 * pul * w.ugat;
      b.eB1.rotation.x -= 0.18 * w.ugat; b.eJ1.rotation.x -= 0.18 * w.ugat;
    }
    if (w.alszik > 0.01) { b.nyak.rotation.x += 0.35 * w.alszik; b.fej.rotation.x += 0.25 * w.alszik; b.fej.rotation.z = 0.4 * w.alszik; }
    // farok: lóg / felemelt / csóvál; a riadt őz és nyúl farka (tükre) fölcsap
    const tf = (P.farokFel ?? 0) * (0.3 + 0.7 * Math.max(w.figyel, jar * 0.6, w.riadt));
    b.far1.rotation.x += -0.35 + tf + 0.6 * w.riadt * (this.faj === 'oz' || this.faj === 'nyul' ? 1 : 0);
    b.far1.rotation.y = Math.sin(this.t * (this.csovalas > 0.3 ? 15 : 3.5) + this.seed * 7) * (0.08 + 0.55 * this.csovalas);
    b.far2.rotation.y = b.far1.rotation.y * 0.8;
    b.far2.rotation.x = this.faj === 'macska' ? -0.4 + Math.sin(this.t * 1.3) * 0.2 : this.faj === 'tehen' ? 0.05 : 0;
    if (this.faj === 'tehen' && jar < 0.5) b.far1.rotation.y += Math.max(0, Math.sin(this.t * 1.7 + this.seed * 13)) ** 8 * 0.9;   // a legyeket hajtja
    // fül: rezdülés, figyelésnél előre-fel, menekülésnél hátra
    const rez = Math.max(0, Math.sin(this.t * 0.9 + this.seed * 31)) ** 30 * 0.5;
    b.fulB.rotation.x = -0.25 * w.figyel + 0.4 * w.riadt * jar - rez; b.fulJ.rotation.x = -0.25 * w.figyel + 0.4 * w.riadt * jar;
    b.fulB.rotation.z = rez * 0.4; b.fulJ.rotation.z = -(Math.max(0, Math.sin(this.t * 1.1 + this.seed * 17)) ** 30) * 0.2;
    // légzés
    b.mell.scale.setScalar(1 + Math.sin(this.t * (jar > 0.5 ? 6 : 1.8)) * 0.012);
    // sebzett: sántít (a jobb hátsót kíméli)
    if (w.sebzett > 0.01) { b.hJ1.rotation.x = kozel(b.hJ1.rotation.x, -0.5, w.sebzett * 0.8); b.hJ2.rotation.x = kozel(b.hJ2.rotation.x, 1.0, w.sebzett * 0.8); }
    // halott: oldalára dől, a lábak elernyednek
    if (w.halott > 0.001) {
      const h = ss(w.halott), s = this.halottOldal;
      b.gy.rotation.z = s * 1.45 * h; b.gy.position.y += (P.mag * 0.42 - (P.mag * 0.42 + 0.02) * 0) * h - P.mag * 0.18 * h;
      b.gy.position.x += -s * P.mag * 0.0;
      for (const n of ['eB', 'eJ', 'hB', 'hJ']) { b[n + '1'].rotation.x = kozel(b[n + '1'].rotation.x, n[0] === 'e' ? -0.35 : 0.3, h); b[n + '2'].rotation.x = kozel(b[n + '2'].rotation.x, 0.25, h); b[n + '3'].rotation.x = kozel(b[n + '3'].rotation.x, 0.3, h); }
      b.nyak.rotation.x = kozel(b.nyak.rotation.x, 0.35, h); b.fej.rotation.x = kozel(b.fej.rotation.x, 0.2, h); b.all.rotation.x = 0.12 * h;
      b.mell.scale.setScalar(1);
    }
  }

  _madar(dt) {
    const P = this.P, b = this.b, w = this.w, v = Math.abs(this.v);
    const rep = ss(w.repul), jar = ss(v / 0.15) * (1 - rep) * (1 - w.halott);
    this.fazis += dt * v / (P.ciklus * (v > 1 ? 1.6 : 1)) * (1 - rep);
    const ph = this.fazis * TAU;
    // lábak: váltott lépés, a térd (valójában a csüd) hátrahajlik a lendítésnél
    for (const [n, o] of [['lB', 0], ['lJ', Math.PI]]) {
      const s = Math.sin(ph + o), emel = Math.max(0, Math.cos(ph + o));
      b[n + '1'].rotation.x = -s * 0.5 * jar - 0.9 * rep - emel * 0.3 * jar;
      b[n + '2'].rotation.x = emel * 0.9 * jar + 1.2 * rep;
    }
    // test: lépésenként billeg és oldalra dől; fej: a tyúk feje egy helyben marad, aztán előrebök (lépésütem)
    b.gy.position.y += -Math.abs(Math.sin(ph)) * 0.012 * jar * (P.nagy ? 2 : 1);
    b.test.rotation.z = Math.sin(ph) * 0.06 * jar;
    const bok = P.nagy ? Math.sin(ph) * 0.06 : ((ph / TAU) % 0.5) / 0.5 * 0.45 - 0.22;
    b.nyak.rotation.x = bok * jar;
    // csipegetés: gyors lebökések
    const cs = w.csipeg * (1 - rep);
    if (cs > 0.01) {
      const pul = Math.max(0, Math.sin(this.t * (P.nagy ? 2.2 : 5.5) + this.seed * 9)) ** (P.nagy ? 2 : 6);
      b.nyak.rotation.x += (P.fejLe[0] * pul + 0.25) * cs; b.fej.rotation.x += P.fejLe[1] * pul * cs;
      b.test.rotation.x += 0.25 * cs * pul;
    }
    b.nyak.rotation.x -= 0.25 * w.figyel; b.nyak.rotation.y = this.fejNez * 0.7;
    // kaparás (tyúk): az egyik láb hátrarúg
    if (w.kapar > 0.01) { const k = Math.max(0, Math.sin(this.t * 9)) ** 2; b.lB1.rotation.x += 0.7 * k * w.kapar; b.lB2.rotation.x += 0.5 * k * w.kapar; b.nyak.rotation.x += 0.5 * w.kapar; }
    // szárny: nyugalomban a test mellé hajtva (függőleges sík, hátrafelé), repülésben kitárva és csapkod
    this.szarnyF += dt * (P.nagy ? 2.2 : 13) * (0.3 + rep);
    const fold = 1 - rep * (P.nagy ? 1 : 0.85), cs2 = Math.sin(this.szarnyF);
    const riad = w.riadt * (1 - rep) * (P.nagy ? 0 : 1);
    if (b.csB) {   // gólya: az összecsukott és a repülő szárny cseréje; repülésben a kar és a kéz csap, a kéz késik
      const be = Math.max(1e-3, ss((rep - 0.05) / 0.25)), ki = Math.max(1e-3, 1 - be);
      for (const [n, s] of [['szB', 1], ['szJ', -1]]) {
        b[n].scale.setScalar(be); b['cs' + n.slice(2)].scale.setScalar(ki);
        b[n].rotation.z = s * (0.42 * cs2 + 0.05) * rep; b[n].rotation.y = -s * 0.08 * rep;
        b[n + '2'].rotation.z = s * 0.38 * Math.sin(this.szarnyF - 0.9) * rep;
        // riadtan (felszállás előtt) a csukott szárnyat kicsit megemeli
        b['cs' + n.slice(2)].rotation.z = s * 0.25 * riad;
      }
    } else for (const [n, s] of [['szB', 1], ['szJ', -1]]) {
      if (this.csukott) {   // összecsukott nyugalmi szárny: emelés (oldalra-fel) és csapkodás
        const em = Math.max(rep, riad) * (0.55 + 0.45 * cs2);
        b[n].rotation.z = s * em * 1.1; b[n].rotation.y = -s * em * 0.5;
        b[n + '2'].rotation.y = -s * em * 0.4;
        continue;
      }
      b[n].rotation.y = s * 1.5 * fold;
      b[n].rotation.z = s * (-(P.nagy ? 0.45 : 1.35) * fold + (rep * (P.nagy ? 0.35 : 0.9) + riad * 0.8) * cs2 + riad * 0.4);
      b[n + '2'].rotation.y = s * fold * (P.nagy ? 0 : 0.2);
      b[n + '2'].scale.setScalar(P.nagy ? 1 - 0.6 * fold : 1);   // a gólya kézrésze összecsukva a farkáig ér, nem túl
      b[n + '2'].rotation.z = s * rep * (P.nagy ? 0.25 : 0.4) * Math.sin(this.szarnyF - 0.6);
    }
    if (rep > 0.01) {   // repülés: a test vízszintes, a nyak előre (gólya), a lábak hátra
      b.test.rotation.x += (P.nagy ? 0.18 : -0.05) * rep; b.nyak.rotation.x += (P.nagy ? 0.9 : 0.2) * rep; b.fej.rotation.x -= (P.nagy ? 0.7 : 0.1) * rep;
      b.gy.position.y += Math.sin(this.szarnyF) * 0.02 * rep;
    }
    b.farok.rotation.x = -0.1 + Math.sin(this.t * 2 + this.seed * 5) * 0.04 + 0.3 * w.riadt;
    // gólya: kelepelés (a fej hátracsap, a csőr csattog) — a figyel súly helyett az ugat
    if (w.ugat > 0.01) { const k = Math.sin(this.t * 22); b.nyak.rotation.x -= 1.6 * w.ugat; b.fej.rotation.x -= 0.9 * w.ugat + k * 0.06 * w.ugat; }
    if (w.halott > 0.001) { const h = ss(w.halott); b.gy.rotation.z = this.halottOldal * 1.4 * h; b.gy.position.y += P.mag * 0.1 * h - P.mag * 0.25 * h; b.nyak.rotation.x += 0.8 * h; for (const n of ['lB', 'lJ']) b[n + '1'].rotation.x = kozel(b[n + '1'].rotation.x, -0.6, h); }
  }
}
