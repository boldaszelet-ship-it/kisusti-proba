// Kisüsti — erőszak: hangok (M4b, 2026-12-13). Rétegzett becsapódás: minden esemény 2–5 rétegből áll, rétegenként
// véletlen változattal (keverőzsák: ugyanaz a változat kétszer egymás után nem szól), hangmagasság- és hangerő-szórással.
//   puff   — mély test-puffanás (40–250 Hz, szintézis + felvétel); CSAK ez a réteg visz 150 Hz alattit, hogy ne sározzon
//   csatt  — bőr-csattanás (ököl tranziense, 1–4 kHz)        hus    — nedves hús
//   reccs  — csont-reccsenés (fejre, nehéz eszköz, halál)      froccs — vér
//   anyag  — az eszköz saját hangja: fem (franciakulcs, ásó), uveg (pálinkásüveg, demizson), fa (nyél), penge (fejsze, kés)
//   zuhan  — test a földre                                       suhog  — lendítés      lehelet — utolsó kilégzés (zöngétlen)
// A fájlok a game/audio/eroszak/ alatt (keszito/keszit.py építi CC0-forrásból és szintézisből; forras.json: licenc).
// Szint: minden réteg mérve normált (a puff -12, a többi -14…-20 dBFS a legerősebb 100/30 ms-os ablakban), az események
// hangereje a játék keverési szintjére hangolva (captures/v9/eroszak/hangmeres_*.json).
// Keverési prioritás: a játékost érő ütés és a halál mindig szól; sok egyidejű hangnál a távoli, kis prioritású esemény
// marad ki (MAX_RETEG), a 70 m-en túli verekedés nem szól. Térhatás: távolság szerinti csillapítás és levegő-elnyelés
// (alul áteresztő), sztereó irány, és a háta mögötti hang tompább (fej-árnyék) — a hátulról jövő veszély hallható.
import * as THREE from 'three';

const DIR = new URL('../../audio/eroszak/', import.meta.url).href;
/** készlet → változatok száma (fájl: <készlet><n>.ogg; ha 0: <készlet>.ogg) */
const KESZLET = { puff: 4, puffn: 0, csatt: 4, hus: 5, reccs: 4, fem: 3, uveg: 2, fa: 2, penge: 3, froccs: 3, zuhan: 4, suhog: 2, lehelet: 0 };
const FAJLOK = Object.entries(KESZLET).flatMap(([k, n]) => n ? Array.from({ length: n }, (_, i) => k + (i + 1)) : [k]);
/** eszköz → anyag-rétegek [készlet vagy fájl, hangerő, rate] (a közelharc-eszközök: adat.js KOZELHARC + a napok saját eszközei) */
const ANYAG = {
  okol: [['csatt', 0.9, 1]],
  uveg: [['uveg1', 0.9, 1.05], ['uveg2', 0.45, 1]],
  demizson: [['uveg1', 1.0, 0.8], ['uveg2', 0.35, 0.75]],
  kulcs: [['fem1', 0.62, 1], ['fem2', 0.46, 0.95]],
  aso: [['fem3', 0.68, 1]], lapat: [['fem3', 0.68, 1.08]],
  fejsze: [['penge', 0.72, 0.9], ['fem2', 0.3, 0.8]],
  kes: [['penge', 1.0, 1.1]], bicska: [['penge', 0.9, 1.2]],
  vasvilla: [['penge', 0.6, 0.85], ['fa', 0.7, 0.9]],
  tompa: [['fa', 0.9, 1]],
};
const ELES = new Set(['fejsze', 'kes', 'bicska', 'vasvilla']);
const RECCS_ESZKOZ = new Set(['kulcs', 'aso', 'lapat', 'fejsze', 'demizson']);
const MAX_RETEG = 28, TAV_MAX = 70, DUPLA_MP = 0.045, DUPLA_M = 3;
const _v = new THREE.Vector3(), _f = new THREE.Vector3(), _j = new THREE.Vector3();
const dB = x => Math.pow(10, x / 20);

export class EroszakHangok {
  constructor(hang, camera) {
    this.hang = hang; this.camera = camera; this.buf = {}; this._p = null; this.szol = 0; this.utolso = null; this.naplo = [];
    this.rnd = Math.random;                    // a mérő determinisztikusra cserélheti
    this._zsak = {}; this._aktiv = []; this._utolsoUtes = null; this._halalLatott = 0;   // az erőszak-modul stat.halal-ja is 0-ról indul
    this.stat = { esemeny: 0, reteg: 0, eldobott: 0, halal: 0, tavoli: 0 };
  }
  get ctx() { return this.hang?.ctx || null; }
  _kesz() { const c = this.ctx; return !!(c && c.state === 'running' && this.hang.sfxBus); }
  betolt() {
    if (this._p) return this._p;
    const c = this.ctx; if (!c) return Promise.resolve(false);
    this._p = Promise.all(FAJLOK.map(n => fetch(DIR + n + '.ogg').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(ab => new Promise((ok, no) => c.decodeAudioData(ab, ok, no))).then(b => { this.buf[n] = b; }, e => console.warn('[eroszak] hang:', n, e?.message || e))))
      .then(() => true);
    return this._p;
  }
  /** Keverőzsák: a készlet változatai sorra, keverve; a zsák határán sem ismétlődik az előző. */
  _huz(k) {
    const n = KESZLET[k]; if (n === undefined) return k; if (!n) return k;
    let z = this._zsak[k];
    if (!z || !z.sor.length) {
      const s = Array.from({ length: n }, (_, i) => i + 1);
      for (let i = n - 1; i > 0; i--) { const j = (this.rnd() * (i + 1)) | 0; [s[i], s[j]] = [s[j], s[i]]; }
      if (z && n > 1 && s[0] === z.elozo) [s[0], s[n - 1]] = [s[n - 1], s[0]];
      z = this._zsak[k] = { sor: s, elozo: z?.elozo };
    }
    const v = z.sor.shift(); z.elozo = v; return k + v;
  }
  /** A térbeli paraméterek egy pontra (pos null: fejben, a játékost érő hang). */
  _ter(pos, ref) {
    if (!pos) return { gain: 1, pan: 0, lp: 20000, d: 0 };
    const cam = this.camera; _v.set(pos.x, pos.y, pos.z).sub(cam.position);
    const d = _v.length(); let gain = 1 / (1 + Math.max(0, d - 1) / ref), pan = 0;
    let lp = 16000 * Math.exp(-d / 45) + 700;                   // levegő-elnyelés: 20 m ≈ 11 kHz, 50 m ≈ 5,8 kHz
    if (d > 0.5) {
      cam.getWorldDirection(_f); _j.set(-_f.z, 0, _f.x).normalize(); _v.normalize();
      pan = THREE.MathUtils.clamp(_v.dot(_j), -1, 1) * 0.8;
      const elol = _v.x * _f.x + _v.z * _f.z;
      if (elol < -0.2) { const k = Math.min(1, (-elol - 0.2) / 0.6); lp *= 1 - 0.5 * k; gain *= 1 - 0.15 * k; }   // fej-árnyék: hátulról tompább
    }
    return { gain, pan, lp: Math.max(900, lp), d };
  }
  /** Egy réteg. o: {vol, rate, szor (rate-szórás), dbSzor, kesl, lp, prio} */
  _reteg(nev, T, o = {}) {
    const c = this.ctx, b = this.buf[nev]; if (!b) { this.betolt(); return null; }
    if (this._aktiv.length >= MAX_RETEG) {
      // a legkisebb prioritású szóló réteget kivesszük, ha az újnál kisebb; különben az új marad ki
      let mi = -1; for (let i = 0; i < this._aktiv.length; i++) if (mi < 0 || this._aktiv[i].prio < this._aktiv[mi].prio) mi = i;
      if (mi < 0 || this._aktiv[mi].prio >= (o.prio ?? 0)) { this.stat.eldobott++; return null; }
      const r = this._aktiv.splice(mi, 1)[0]; try { r.g.gain.setTargetAtTime(0, c.currentTime, 0.008); r.s.stop(c.currentTime + 0.05); } catch (e) { /* */ }
      this.stat.eldobott++;
    }
    const s = c.createBufferSource(); s.buffer = b;
    s.playbackRate.value = (o.rate ?? 1) * (1 + (this.rnd() * 2 - 1) * (o.szor ?? 0.06));
    const g = c.createGain(), p = c.createStereoPanner(), lp = c.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.value = Math.min(T.lp, o.lp ?? 20000); lp.Q.value = 0.5;
    g.gain.value = T.gain * (o.vol ?? 1) * dB((this.rnd() * 2 - 1) * (o.dbSzor ?? 1.0));
    p.pan.value = T.pan;
    s.connect(lp); lp.connect(g); g.connect(p); p.connect(this.hang.sfxBus);
    s.start(c.currentTime + 0.004 + (o.kesl ?? 0));
    const rec = { s, g, prio: o.prio ?? 0 }; this._aktiv.push(rec);
    s.onended = () => { const i = this._aktiv.indexOf(rec); if (i >= 0) this._aktiv.splice(i, 1); try { s.disconnect(); lp.disconnect(); g.disconnect(); p.disconnect(); } catch (e) { /* */ } };
    this.stat.reteg++; this.szol++; this.utolso = nev; this.naplo.push(nev); if (this.naplo.length > 40) this.naplo.shift();
    return s;
  }
  /** Az erőszak-modul állapota (eszköz, halálszám), ha elérhető. Az index.js nem adja át az eszközt: a futó ütésből olvassuk;
   *  ha a hívó `o.eszkoz` / `o.halal` opciót ad, az elsőbbséget élvez. */
  _modul() { try { return globalThis.__teszt?.eroszak || null; } catch (e) { return null; } }
  _eszkoz(o) { return o.eszkoz || this._modul()?.utes?.eszkoz || 'tompa'; }
  _halalVolt(o) {
    if (o.halal !== undefined) return !!o.halal;
    const h = this._modul()?.stat?.halal; if (h === undefined) return false;
    const uj = h > this._halalLatott; this._halalLatott = h; return uj;
  }
  /** Ugyanabban a pillanatban, ugyanott második becsapódás (a halál és az ütés ugyanabban a képkockában jön): nem duplázunk. */
  _dupla(pos) {
    const c = this.ctx, most = c.currentTime, u = this._utolsoUtes;
    const d = u && pos && u.pos ? Math.hypot(pos.x - u.pos.x, pos.y - u.pos.y, pos.z - u.pos.z) : (u && !pos && !u.pos ? 0 : 99);
    const dupla = !!(u && most - u.t < DUPLA_MP && d < DUPLA_M);
    this._utolsoUtes = { t: most, pos: pos ? { x: pos.x, y: pos.y, z: pos.z } : null };
    return dupla;
  }
  /** id: 'suhog' (lendítés) · 'utes' (ököl; pos null: a játékost érte) · 'nehez' (eszköz; halálnál is) · 'loves' (sörét a
   *  testbe) · 'csip' (kis találat a holttesten) · 'zuhan' (a test a földre). o: {rate, kesl, nehez, eszkoz, halal} */
  play(id, pos = null, o = {}) {
    if (!this._kesz()) { if (this.ctx) this.betolt(); return; }
    try {
      const ref = { suhog: 4, utes: 6, nehez: 7, loves: 8, csip: 5, zuhan: 8 }[id] ?? 6;
      const T = this._ter(pos, ref);
      if (pos && T.d > TAV_MAX) { this.stat.tavoli++; return; }
      const alap = pos ? 2 - T.d / 25 : 4;            // prioritás: a játékost érő hang a legfontosabb, a távoli a legkevésbé
      this.stat.esemeny++;
      const gv = THREE.MathUtils.clamp(o.vol ?? 1, 0, 2);   // a hívó hangereje (pl. szombat: kő 0,5) minden rétegre
      const R = (nev, ox = {}) => this._reteg(KESZLET[nev] !== undefined ? this._huz(nev) : nev, T, { prio: alap, ...ox, vol: (ox.vol ?? 1) * gv });
      switch (id) {
        case 'suhog': R('suhog', { vol: 0.7, rate: o.rate ?? 1, szor: 0.07, prio: alap - 1 }); break;
        case 'utes': {
          const halal = this._halalVolt(o), dupla = this._dupla(pos), k = dupla ? 0.55 : 1;
          if (!pos) {   // a játékost érte: tompa, mély, „belülről” szól — más, mint amikor te ütsz
            R('puff', { vol: 1.05, rate: 0.9, lp: 1600 }); R('csatt', { vol: 0.5, lp: 3200, kesl: 0.002 }); R('hus', { vol: 0.25, lp: 2500, kesl: 0.006 });
            break;
          }
          R('csatt', { vol: 1.1 * k }); if (!dupla) R('puff', { vol: 0.8, kesl: 0.003 }); R('hus', { vol: 0.42 * k, kesl: 0.007 });   // a bőr előbb, a test 3 ms-mal utána: kisebb csúcs, tisztább tranziens
          if (halal) this._halal(pos, T, alap);
          break;
        }
        case 'nehez': {
          const esz = this._eszkoz(o), halal = this._halalVolt(o), dupla = this._dupla(pos), k = dupla ? 0.55 : 1;
          if (!dupla) { R('puffn', { vol: 0.75, szor: 0.05, kesl: 0.003 }); R('puff', { vol: 0.36, kesl: 0.003 }); }   // 0,9/0,42 → kulcs, ásó 0 dBTP (mérve)
          for (const [a, v, r] of ANYAG[esz] || ANYAG.tompa) R(a, { vol: v * 0.95 * k, rate: r });
          R('hus', { vol: 0.64 * k, kesl: 0.007 });
          if (ELES.has(esz) || this.rnd() < 0.4) R('froccs', { vol: 0.55 * k, kesl: 0.02 + this.rnd() * 0.02 });
          if (!halal && (RECCS_ESZKOZ.has(esz) || this.rnd() < 0.3)) R('reccs', { vol: 0.4 * k, kesl: 0.012 });
          if (halal) this._halal(pos, T, alap);
          break;
        }
        case 'loves': {   // sörét a testbe: a lövés dörejének (300–400 Hz súlypont) a 1–4 kHz-es nedves csapás nem fedi el
          const halal = this._halalVolt(o), dupla = this._dupla(pos), k = dupla ? 0.55 : 1;
          R('hus', { vol: 1.35 * k }); if (!dupla) R('puff', { vol: 0.72, rate: 1.1, kesl: 0.003 }); R('froccs', { vol: 0.8 * k, kesl: 0.02 + this.rnd() * 0.02 });
          if (halal) this._halal(pos, T, alap); else if (this.rnd() < 0.3) R('reccs', { vol: 0.42, kesl: 0.01 });
          break;
        }
        case 'csip': R('froccs', { vol: 0.6, rate: 1.15 }); R('hus', { vol: 0.3, rate: 1.25, kesl: 0.004 }); break;
        case 'zuhan': {
          const kesl = o.kesl ?? 0, rz = o.rate ?? 1;   // rate > 1: kisebb tárgy (szombat: kő 2,2)
          R('zuhan', { vol: o.nehez ? 1.38 : 1.25, rate: rz, kesl, szor: 0.04, dbSzor: 0.5 });
          // a puff késése fix: a 12–16 ms-os véletlen késés a 80 Hz-es puffot a zuhan-réteggel hol erősítette, hol kioltotta (4,4 dB szórás)
          R(o.nehez ? 'puffn' : 'puff', { vol: o.nehez ? 0.3 : 0.22, rate: 0.85 * rz, kesl: kesl + 0.012, szor: 0.02, dbSzor: 0.5 });
          break;
        }
      }
    } catch (e) { /* a hang nem állíthatja meg a játékot */ }
  }
  /** Halál-visszaigazolás: csont-reccsenés a becsapódáson, és (közelről, nem mindig) az utolsó kilégzés a zuhanás után. */
  _halal(pos, T, alap) {
    this.stat.halal++;
    this._reteg(this._huz('reccs'), T, { vol: 0.5, kesl: 0.006, prio: alap + 1 });
    if (T.d < 25 && this.rnd() < 0.65) this._reteg('lehelet', T, { vol: 0.75, kesl: 0.95 + this.rnd() * 0.35, szor: 0.05, dbSzor: 1, prio: alap });
  }
}
