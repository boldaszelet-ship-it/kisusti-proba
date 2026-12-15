// Kisüsti — a falu törzsvendégei és a pékségi reggeli sor (2026-12-10, a tulajdonos: „legyen kocsma alkeszekkel”,
// „pékség”). A falu.js eseményeivel szemben ezek nem véletlenek: napirendjük van, és ott vannak, ahol a falu tudja őket.
//   Jóska, Pista, Laci — a törzsvendégek:
//     reggel  6:00–10:30  a vegyesbolt előtt, a „Közterületen szeszesital-fogyasztás TILOS” tábla alatt, sörösüveggel
//     délután 13:00–17:30 Laci a piros padon a buszt várja (a busz késik: igyunk rá)
//     este    18:00–23:30 a kocsma sörkertjében, korsóval, dülöngélve, koccintva, dalolva
//     éjjel   23:30–5:30  Pista a pékség-sarki kék közkútnál alszik; E: betakarod
//   a pékségi sor 5:30–8:30: 3–4 figura az ajtó előtt, 20 mp-enként az első kenyérrel elmegy, hátul új jön.
// A poén a helyzeten és a Hivatalon csattan (D-topshelf-20261129-02 szellemében), nem a szegénységen.
//
// Teljesítmény: semmi nem épül, amíg a játékos 90 m-nél messzebb van a falutól; a figurák egyenként (képkockánként
// legfeljebb egy) épülnek, és 140 m-en túl eldobjuk őket. Jelenet csak akkor kapcsol be vagy ki, ha a játékos nem látja
// a helyét (35 m-en túl, vagy a háta mögött): a figurák nem pattannak elő a szeme előtt.
//
//   this.torzs = new Torzsvendegek(J, M);   // a Mokas konstruktorában
//   this.torzs.update(dt);                  // a Mokas.update-ben
import * as THREE from 'three';
import { szereplo, betoltve } from '../szereplok/szereplo.js';
import { V5_TIPUS } from '../szereplok/tipusok.js';
import { sorosKorso } from '../szereplok/kiegeszitok.js';
import { prop } from '../vilag/betolto.js';

export const TV = {
  falu: [222, 14], be: 90, ki: 140,          // a falu közepe; ennyin belül épül, ennyin túl eldobjuk
  hallo: 14, sorKoz: [6.5, 10],              // a beszéd: ennyi m-en belül, ennyi mp-enként
  pekseg: { ajto: [186, 21.25], tol: 5.5, ig: 8.5, kor: 20, max: 4, el: [174, 23.2], jon: [197.5, 20.6] },
};
const rnd = (a, b) => a + Math.random() * (b - a);
const vel = L => L[Math.floor(Math.random() * L.length)];
const ido = (ora, tol, ig) => tol <= ig ? ora >= tol && ora < ig : ora >= tol || ora < ig;
const _v = new THREE.Vector3(), _f = new THREE.Vector3();

// ---------------------------------------------------------------- kellékek
let UVEG_ANYAG = null;
/** Barna, félliteres sörösüveg (a vegyesbolt rekeszéből). */
function sorosUveg() {
  UVEG_ANYAG ??= {
    uveg: new THREE.MeshStandardMaterial({ name: 'sorosuveg-kez', color: 0x4a2a10, roughness: 0.15, metalness: 0.3 }),
    cimke: new THREE.MeshStandardMaterial({ name: 'sorosuveg-cimke', color: 0xe8d9a8, roughness: 0.8 }),
  };
  const g = new THREE.Group(); g.name = 'sorosuveg';
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.15, 10), UVEG_ANYAG.uveg); t.position.y = 0.0; g.add(t);
  const v = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.032, 0.05, 10), UVEG_ANYAG.uveg); v.position.y = 0.1; g.add(v);
  const n = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.05, 8), UVEG_ANYAG.uveg); n.position.y = 0.15; g.add(n);
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.0325, 0.0325, 0.06, 10, 1, true), UVEG_ANYAG.cimke); c.position.y = -0.01; g.add(c);
  return g;
}
let KENYER_ANYAG = null;
/** Egy kerek fehér kenyér (a pékségből kifelé jövők hóna alatt). */
function kenyer() {
  KENYER_ANYAG ??= new THREE.MeshStandardMaterial({ name: 'kenyer-kez', color: 0xb8742e, roughness: 0.8 });
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), KENYER_ANYAG); m.scale.set(1, 0.62, 1.2); m.name = 'kenyer';
  return m;
}

// ---------------------------------------------------------------- szövegek (a helyzet és a Hivatal, nem a szegénység)
export const TV_SOROK = {
  reggel: [
    'Reggeli fröccs. Orvosi javaslatra.',
    'Ez nem sör, fiam. Ez reggeli.',
    'A Hivatal szerint itt tilos inni. A Hivatal is itt iszik, csak bent.',
    'Kitették a táblát. Most legalább tudjuk, hol a helyünk.',
    'Korán van még a pálinkához. Addig iszunk egy sört.',
    'Hitelbe csak Jóskának adnak. Én vagyok a Jóska.',
    'A polgármester azt mondta, mi vagyunk a falu reggeli látképe.',
  ],
  busz: [
    'Megint késik a busz. Igyunk rá.',
    'Huszonhárom éve várom ezt a buszt. Egyszer fel is szállok.',
    'A menetrend tájékoztató jellegű. A sör is.',
    'Ha jön a busz, szólj. Ha nem jön, hozz még egyet.',
  ],
  este: [
    'Még egy kört! Utána még egyet.',
    'Én nem dülöngélek. A föld dől.',
    'A Hivatal betiltotta a hangoskodást. HANGOSAN tiltotta be.',
    'Hazamegyek. Csak megvárom, hogy hazamenjek.',
    'A polgármester is itt iszik. Mi csak ellenőrizzük.',
    '♪ Kis kece lányom, fehérbe vagyon… ♪',
    'Egészségünkre! Másnak úgyse kell.',
  ],
  alszik: ['Zzz… engedélyköteles… zzz…', 'Hm… a busz… majd holnap… zzz', 'Zzz… még egy kört… zzz'],
  takar: ['Köszönöm, anyukám…', 'A Hivatal… nem tudhatja meg…', 'Hány óra? Nyitott már a bolt?'],
  pek_sor: [
    'Kifli van még?',
    'Én már ötkor itt álltam. A pék még aludt.',
    'A Hivatalnak félretettek húsz kiflit. Hivatalból.',
    'Hétre elfogy, a táblán is ott van.',
    'Friss? Tegnap is ezt mondta.',
    'Ne tolakodjon, fiatalember, itt sor van!',
  ],
  pek_ki: ['Megvan a kenyér!', 'Kifli már nincs. Csak kenyér.', 'Ez még meleg! Ez még meleg!'],
};

// ---------------------------------------------------------------- a szereplők
const TORZS = {
  joska: { ...V5_TIPUS.bacsi_macko, seed: 4401, szinek: { felso: 0x6a7a8a, also: 0x2e3440 }, pir: 1.0 },
  pista: { ...V5_TIPUS.bacsi_macko, alkat: 'vekony', ruha: 'kantaros', kalap: 'svajci', seed: 4402, szinek: { felso: 0x7a5a3a }, pir: 1.0 },
  laci: { ...V5_TIPUS.kocsmaros, koteny: false, kalap: 'baseball', seed: 4403, szinek: { felso: 0xd8d2c4, also: 0x2a2f3a }, pir: 0.9 },
};
const VEVOK = [
  { ...V5_TIPUS.neni_otthonka, seed: 5101 }, { ...V5_TIPUS.neni_macko, seed: 5102 }, { ...V5_TIPUS.munkas, seed: 5103 },
  { ...V5_TIPUS.fiatal, seed: 5104 }, { ...V5_TIPUS.neni_otthonka, seed: 5105, szinek: { felso: 0x7a4a6a } }, { ...V5_TIPUS.bacsi_macko, seed: 5106 },
];

// Jelenetek: hol, mikor, ki, milyen pózban. hely: [x, z, ry]; ul: ülve; dul: dülöngélés (rad); kellek: 'uveg' | 'korso'.
const JELENETEK = {
  reggel: {
    tol: 6, ig: 10.5, kozep: [247.9, 9.0], sor: 'reggel',
    kik: [
      { ki: 'joska', hely: [248.25, 8.4, Math.PI], ul: true, kellek: 'uveg', dul: 0 },
      { ki: 'pista', hely: [247.0, 9.55, 2.3], kellek: 'uveg', dul: 0.04 },
      { ki: 'laci', hely: [248.3, 10.1, -2.6], kellek: 'uveg', dul: 0.03 },
    ],
  },
  busz: {
    tol: 13, ig: 17.5, kozep: [201.2, 21.0], sor: 'busz',
    kik: [{ ki: 'laci', hely: [200.85, 21.0, Math.PI], ul: true, kellek: 'uveg', dul: 0 }],
  },
  este: {
    tol: 18, ig: 23.5, kozep: [213, 9.35], sor: 'este',
    kik: [
      { ki: 'joska', hely: [212.25, 9.3, 1.75], kellek: 'korso', dul: 0.1 },
      { ki: 'pista', hely: [213.0, 10.15, Math.PI], kellek: 'korso', dul: 0.13, tancol: true },
      { ki: 'laci', hely: [213.75, 9.3, -1.75], kellek: 'korso', dul: 0.09 },
    ],
  },
  ejjel: {
    tol: 23.5, ig: 5.5, kozep: [182.2, 20.8], sor: 'alszik',
    kik: [{ ki: 'pista', hely: [182.35, 20.75, 1.2], fekszik: true, dul: 0 }],
  },
};

export class Torzsvendegek {
  constructor(J, M) {
    this.J = J; this.M = M;
    this.fig = {};            // ki → Szereplo (a törzsvendégek; jelenetek között újrahasznosítva)
    this.akt = null;          // az aktív jelenet neve
    this.t = 0; this.beszedT = 3; this.horkT = 1;
    this.pek = { vevok: [], szabad: [], kovT: TV.pekseg.kor, aktiv: false, i: 0 };
    this.stat = { epitett: 0, jelenetValt: 0, pekKi: 0, takar: 0 };
    this._epitSor = [];
  }
  get P() { return this.J.jatekosPoz(); }
  talaj(x, z) { return this.J.V?.talaj ? this.J.V.talaj(x, z) : 0; }
  /** Nem látja-e a játékos a pontot (messze van vagy a háta mögött) — ilyenkor lehet ki-be kapcsolni. */
  lathatatlan(x, z, r = 35) {
    if (this.J.TEST && !this.J.torzsLatszik) return true;   // próbában determinisztikus: azonnal vált
    const c = this.J.camera?.position, P = this.P; if (!c) return true;
    if (Math.hypot(x - P.x, z - P.z) > r) return true;
    this.J.camera.getWorldDirection(_f);
    return _f.x * (x - c.x) + _f.z * (z - c.z) < -2;
  }

  // ------------------------------------------------------------ figurák
  _figura(spec, nev) {
    const sz = szereplo({ ...spec, valtozo: true }); sz.obj.name = 'torzs:' + nev; sz.obj.visible = false;
    this.J.scene.add(sz.obj); this.stat.epitett++; return sz;
  }
  _kellek(sz, mi) {
    if (sz._kellek === mi) return; sz._kellek = mi;
    if (!mi) { sz.elenged('R'); return; }
    sz.fog(mi === 'korso' ? sorosKorso() : mi === 'kenyer' ? kenyer() : sorosUveg(), 'R', mi === 'kenyer' ? { poz: [0.02, -0.1, 0.08] } : undefined);
  }
  /** Minden figura eldobása (a játékos elment a faluból). */
  torol() {
    this.hordo?.removeFromParent(); this.hordo = null;
    for (const sz of [...Object.values(this.fig), ...this.pek.vevok.map(v => v.sz), ...this.pek.szabad]) { try { sz.dispose(); } catch (e) { sz.obj?.removeFromParent(); } }
    this.fig = {}; this.akt = null; this.pek = { vevok: [], szabad: [], kovT: TV.pekseg.kor, aktiv: false, i: 0 }; this._epitSor = [];
  }

  // ------------------------------------------------------------ a fő hurok
  update(dt) {
    const J = this.J; if (!J.S?.ido || !betoltve() || !J.scene) return;
    const P = this.P, d = Math.hypot(P.x - TV.falu[0], P.z - TV.falu[1]);
    if (d > TV.ki) { if (Object.keys(this.fig).length || this.pek.vevok.length || this.pek.szabad.length) this.torol(); return; }
    if (d > TV.be && !Object.keys(this.fig).length) return;
    this.t += dt;
    const ora = (J.S.ido.perc % 1440) / 60;
    // lusta építés: képkockánként legfeljebb egy figura
    if (!this._epitettTorzs) { for (const k of Object.keys(TORZS)) this._epitSor.push(['torzs', k]); for (let i = 0; i < 5; i++) this._epitSor.push(['vevo', i]); this._epitettTorzs = true; }
    if (this._epitSor.length) {
      const [mi, k] = this._epitSor.shift();
      if (mi === 'torzs') this.fig[k] = this._figura(TORZS[k], k);
      else this.pek.szabad.push(this._figura(VEVOK[k % VEVOK.length], 'vevo' + k));
      return;
    }
    this._jelenet(dt, ora);
    this._pekseg(dt, ora);
  }

  // ------------------------------------------------------------ a törzsvendégek jelenetei
  _melyik(ora) { for (const [k, j] of Object.entries(JELENETEK)) if (ido(ora, j.tol, j.ig)) return k; return null; }
  _jelenet(dt, ora) {
    const kell = this._melyik(ora);
    if (kell !== this.akt) {
      // csak akkor vált, ha sem a régi, sem az új helyet nem látja a játékos
      const regi = this.akt && JELENETEK[this.akt], uj = kell && JELENETEK[kell];
      if ((!regi || this.lathatatlan(...regi.kozep)) && (!uj || this.lathatatlan(...uj.kozep))) this._valt(kell);
    }
    const j = this.akt && JELENETEK[this.akt]; if (!j) return;
    const P = this.P, H = this.M.hangok;
    for (const s of j.kik) {
      const sz = this.fig[s.ki]; if (!sz) continue;
      const o = sz.obj, f = s.fazis ?? (s.fazis = Math.random() * 6.28);
      sz.update(dt);
      if (s.fekszik) continue;
      if (s.dul) { o.rotation.z = Math.sin(this.t * 1.7 + f) * s.dul; o.rotation.x = Math.sin(this.t * 1.1 + f) * s.dul * 0.5; }
      // időnként iszik (egyszeri mozdulat, utána vissza az alapra); a táncos néha táncra perdül
      s.ivT = (s.ivT ?? rnd(2, 8)) - dt;
      if (s.ivT <= 0) {
        s.ivT = rnd(7, 14);
        if (s.tancol && Math.random() < 0.35) { sz.anim('tancol', { sebesseg: 0.5 }); s.tancT = rnd(4, 7); }
        else if (j === JELENETEK.este && Math.random() < 0.4) sz.anim('koccint', { utana: 'all' });
        else if (s.ul) { sz.anim('ul_iszik'); s.ulIszT = 3.2; }
        else sz.anim('iszik', { utana: 'all' });
      }
      if (s.ulIszT > 0 && (s.ulIszT -= dt) <= 0) sz.anim('ul');
      if (s.tancT > 0 && (s.tancT -= dt) <= 0) sz.anim('all');
      // a közeli játékos felé néz
      if (Math.hypot(o.position.x - P.x, o.position.z - P.z) < 8) sz.nez?.(this.J.camera.position); else sz.nez?.(null);
    }
    // beszéd: egyszerre egy buborék, ha a játékos hallótávon belül van
    const tav = Math.hypot(j.kozep[0] - P.x, j.kozep[1] - P.z);
    if (j.sor === 'alszik') {
      const sz = this.fig.pista, o = sz?.obj; if (!o) return;
      if (tav < 22) { this.horkT -= dt; if (this.horkT <= 0) { this.horkT = 3.4; H?.play('horkol', { x: o.position.x, y: o.position.y + 0.4, z: o.position.z }); if (Math.random() < 0.4 && tav < TV.hallo) this._bub(sz, vel(TV_SOROK.alszik), 2.6); } }
      if (tav < 2.8 && !this.J.jarmuvek?.vezet && !this._takarva) this.M.promptKer({ szoveg: 'Betakarod Pistát', fn: () => this._takar() });
      return;
    }
    if (tav > TV.hallo) return;
    this.beszedT -= dt;
    if (this.beszedT <= 0) {
      this.beszedT = rnd(...TV.sorKoz);
      const s = vel(j.kik), sz = this.fig[s.ki]; if (!sz) return;
      const sor = vel(TV_SOROK[j.sor]);
      if (!s.tancT && !s.ul) sz.anim(sor.startsWith('♪') ? 'tancol' : 'gesztikulal', sor.startsWith('♪') ? { sebesseg: 0.5 } : {});
      if (!s.ul) setTimeout(() => { if (sz.aktNev === 'gesztikulal') sz.anim('all'); }, 2600);
      this._bub(sz, sor, sor.startsWith('♪') ? 4 : 3.2, sor.startsWith('♪') ? 'mk-enek' : '');
    }
  }
  _valt(kell) {
    const regi = this.akt && JELENETEK[this.akt];
    if (regi) for (const s of regi.kik) { const sz = this.fig[s.ki]; if (sz) { sz.obj.visible = false; sz.obj.rotation.set(0, 0, 0); this._kellek(sz, null); } }
    this.akt = kell; this._takarva = false; this.stat.jelenetValt++;
    this.M.log?.('torzs:' + (kell || 'ures'));
    if (this.hordo) this.hordo.visible = kell === 'este';
    const j = kell && JELENETEK[kell]; if (!j) return;
    if (kell === 'este' && !this.hordo) {
      // a törzsvendégek saját hordóasztala a sörkert közepén: így a tömegből is kiolvasható, hogy ők egy társaság
      const g = this.hordo = new THREE.Group(); g.name = 'torzs:hordoasztal';
      const [hx, hz] = j.kozep; g.position.set(hx, this.talaj(hx, hz), hz);
      try { prop('survival-kit/barrel', 0, 0, 0, 3.6, 0.3, g); } catch (e) { /* a modell nélkül is megy */ }
      for (const [a, r] of [[0.4, 0.16], [2.5, 0.2], [4.4, 0.14]]) { const k = sorosKorso(); k.position.set(Math.cos(a) * r, 1.02, Math.sin(a) * r); k.scale.setScalar(1.6); g.add(k); }
      this.J.scene.add(g);
    }
    for (const s of j.kik) {
      const sz = this.fig[s.ki]; if (!sz) continue;
      const [x, z, ry] = s.hely, o = sz.obj;
      o.position.set(x, this.talaj(x, z), z); o.rotation.set(0, ry, 0); o.visible = true;
      this._kellek(sz, s.kellek || null);
      if (s.fekszik) { sz.anim('all'); o.rotation.set(-Math.PI / 2, ry, 0, 'YXZ'); o.position.y += 0.14; }
      else sz.anim(s.ul ? 'ul' : 'all', { fazis: Math.random() });
      s.ivT = rnd(1.5, 6); s.tancT = 0;
    }
  }
  _takar() {
    const sz = this.fig.pista; if (!sz || this._takarva) return;
    this._takarva = true; this.stat.takar++;
    this.M.hangok?.play('papir', { x: sz.obj.position.x, y: sz.obj.position.y + 0.3, z: sz.obj.position.z });
    this._bub(sz, vel(TV_SOROK.takar), 3.2);
    this.M.log?.('torzs:takar');
  }
  _bub(sz, s, mp, cls = '') { return this.M.buborek?.(sz.obj, s, mp, cls); }

  // ------------------------------------------------------------ a pékségi sor
  _sorHely(i) {
    const [ax, az] = TV.pekseg.ajto;
    return i === 0 ? [ax, az, 0] : [ax + 0.55 + i * 0.78, az - 0.45, -Math.PI / 2 + 0.12 * (i % 2 ? 1 : -1)];
  }
  _pekseg(dt, ora) {
    const T = TV.pekseg, K = this.pek, P = this.P;
    const nyitva = ido(ora, T.tol, T.ig);
    // indulás: a sor egyszerre áll be (amikor a játékos nem nézi a pékséget)
    if (nyitva && !K.aktiv && this.lathatatlan(...T.ajto)) {
      K.aktiv = true;
      const n = 3 + (Math.random() < 0.5 ? 1 : 0);
      for (let i = 0; i < n && K.szabad.length; i++) this._vevoBe(i, true);
    }
    if (!nyitva && K.aktiv && !K.vevok.length) K.aktiv = false;
    if (!K.aktiv) return;
    // záráskor (vagy ha nem nézik) a maradék eltűnik
    if (!nyitva && this.lathatatlan(...T.ajto)) { for (const v of K.vevok) this._vevoKi(v); K.vevok = []; K.aktiv = false; return; }
    // 20 mp-enként az első elmegy
    K.kovT -= dt;
    if (K.kovT <= 0 && K.vevok.length) {
      K.kovT = T.kor;
      const elso = K.vevok.find(v => v.fazis === 'sor' && v.i === 0);
      if (elso) {
        elso.fazis = 'el'; this._kellek(elso.sz, 'kenyer'); this.stat.pekKi++;
        if (Math.hypot(elso.sz.obj.position.x - P.x, elso.sz.obj.position.z - P.z) < TV.hallo) this._bub(elso.sz, ora >= 7 ? TV_SOROK.pek_ki[1] : vel(TV_SOROK.pek_ki), 2.6);
        for (const v of K.vevok) if (v !== elso && v.i > 0) v.i--;
        const n = K.vevok.filter(v => v.fazis !== 'el').length;
        if (nyitva && K.szabad.length && n < T.max) this._vevoBe(n, false);
      }
    }
    // mozgás
    for (const v of [...K.vevok]) {
      const sz = v.sz, o = sz.obj; sz.update(dt);
      if (v.fazis === 'el') {
        if (this._lep(sz, T.el[0], T.el[1], 1.15, dt) || (this.lathatatlan(o.position.x, o.position.z, 18) && v.t > 6)) { this._vevoKi(v); K.vevok.splice(K.vevok.indexOf(v), 1); }
        v.t = (v.t || 0) + dt;
      } else {
        const [x, z, ry] = this._sorHely(v.i);
        if (this._lep(sz, x, z, v.fazis === 'jon' ? 1.1 : 0.8, dt)) {
          if (v.fazis !== 'sor' || sz.aktNev === 'setal') { v.fazis = 'sor'; sz.anim('all', { fazis: Math.random() }); }
          o.rotation.y = ry;
        }
      }
    }
    // morgolódás a sorban
    const tav = Math.hypot(T.ajto[0] - P.x, T.ajto[1] - P.z);
    if (tav < TV.hallo && K.vevok.length > 1) {
      K.beszedT = (K.beszedT ?? 2) - dt;
      if (K.beszedT <= 0) {
        K.beszedT = rnd(7, 11);
        const v = vel(K.vevok.filter(x => x.fazis === 'sor')); if (v) { v.sz.anim('gesztikulal'); setTimeout(() => v.sz.aktNev === 'gesztikulal' && v.sz.anim('all'), 2400); this._bub(v.sz, vel(TV_SOROK.pek_sor), 3); }
      }
    }
  }
  _vevoBe(i, azonnal) {
    const K = this.pek, sz = K.szabad.shift(); if (!sz) return;
    const v = { sz, i, fazis: azonnal ? 'sor' : 'jon', t: 0 };
    const [x, z, ry] = azonnal ? this._sorHely(i) : [TV.pekseg.jon[0], TV.pekseg.jon[1], -Math.PI / 2];
    sz.obj.position.set(x, this.talaj(x, z), z); sz.obj.rotation.set(0, ry, 0); sz.obj.visible = true;
    this._kellek(sz, null); sz.anim(azonnal ? 'all' : 'setal', { fazis: Math.random() });
    K.vevok.push(v);
  }
  _vevoKi(v) { v.sz.obj.visible = false; this._kellek(v.sz, null); this.pek.szabad.push(v.sz); }
  _lep(sz, x, z, seb, dt) {
    const o = sz.obj.position, dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz);
    if (d < 0.08) return true;
    const s = Math.min(d, seb * dt); o.x += dx / d * s; o.z += dz / d * s; o.y = this.talaj(o.x, o.z);
    sz.obj.rotation.y = Math.atan2(dx, dz);
    if (sz.aktNev !== 'setal') sz.anim('setal', { sebesseg: seb / 1.1 });
    return false;
  }

  allapot() {
    return { akt: this.akt, figurak: Object.keys(this.fig).length, pekSor: this.pek.vevok.map(v => v.fazis + v.i), pekAktiv: this.pek.aktiv, ...this.stat };
  }
}
