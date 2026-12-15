// Kisüsti — fegyverhangok: CC0 felvételek (game/audio/fegyver/, forras.json), a játék Hang-motorjának sfx-buszán.
// A lövés két rétegből áll: a közeli csattanás és a távoli dörej; a távolság dönti el a keverést (messziről csak a
// tompa, elnyúló dörej hallatszik), plusz levegő-elnyelés (aluláteresztő) és a házfalakról visszaverődő visszhang.
// Saját lövésnél (pos = null) a hang a fejben szól, kis sztereó szélességgel.
import * as THREE from 'three';

const DIR = new URL('../../audio/fegyver/', import.meta.url).href;
const FAJLOK = ['uvegtores', 'becsapodas', 'kohoges', 'sorees', 'tavoli', 'csukas', 'patron_be', 'hulyely', 'legpuska', 'gazpisztoly', 'kattan', 'gaz_sziszeg'];
const _v = new THREE.Vector3(), _f = new THREE.Vector3();

export class FegyverHangok {
  constructor(hang, camera) {
    this.hang = hang; this.camera = camera; this.buf = {}; this._p = null; this.szol = 0; this.utolso = null;
  }
  get ctx() { return this.hang?.ctx || null; }
  _kesz() { const c = this.ctx; return !!(c && c.state === 'running' && this.hang.sfxBus); }
  /** Egyszer: a felvételek betöltése (Promise). */
  betolt() {
    if (this._p) return this._p;
    const c = this.ctx; if (!c) return Promise.resolve(false);
    this._p = Promise.all(FAJLOK.map(n => fetch(DIR + n + '.ogg').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(ab => new Promise((ok, no) => c.decodeAudioData(ab, ok, no))).then(b => { this.buf[n] = b; }, e => console.warn('[fegyver] hang:', n, e?.message || e))))
      .then(() => true);
    return this._p;
  }
  /** Egy minta lejátszása egy pontra (pos null: fejben). o: {vol, rate, lp (Hz), kesl (mp), ref, roll} */
  _minta(nev, pos, o = {}) {
    const c = this.ctx, b = this.buf[nev]; if (!b) { this.betolt(); return null; }
    const s = c.createBufferSource(); s.buffer = b; s.playbackRate.value = (o.rate ?? 1) * (1 + (Math.random() * 2 - 1) * (o.szoras ?? 0.03));
    const g = c.createGain(), p = c.createStereoPanner(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = o.lp ?? 20000;
    let gain = o.vol ?? 1, pan = o.pan ?? 0;
    if (pos) {
      const cam = this.camera; _v.set(pos.x, pos.y, pos.z).sub(cam.position);
      const d = _v.length(), ref = o.ref ?? 8;
      gain *= 1 / (1 + Math.max(0, d - 1) / ref * (o.roll ?? 1));
      if (d > 0.5) { cam.getWorldDirection(_f); const jobb = new THREE.Vector3(-_f.z, 0, _f.x).normalize(); pan = THREE.MathUtils.clamp(_v.normalize().dot(jobb), -1, 1) * 0.8; }
    }
    g.gain.value = gain; p.pan.value = pan;
    s.connect(lp); lp.connect(g); g.connect(p); p.connect(this.hang.sfxBus);
    s.start(c.currentTime + 0.004 + (o.kesl ?? 0));
    s.onended = () => { try { s.disconnect(); lp.disconnect(); g.disconnect(); p.disconnect(); } catch (e) { /* */ } };
    this.szol++; this.utolso = nev;
    return { s, g, p, lp };
  }
  /** Visszhang: a lövés tompított, késleltetett másolatai (a falu házfalai, a pajta). */
  _visszhang(nev, pos, alap, n = 3, kesl = 0.19, vol = 0.32) {
    for (let i = 1; i <= n; i++) this._minta(nev, pos, { ...alap, vol: (alap.vol ?? 1) * vol * Math.pow(0.55, i - 1), lp: 1400 / i, kesl: kesl * i + Math.random() * 0.05, pan: (Math.random() * 2 - 1) * 0.6 });
  }

  /** A fegyver hangjai. pos: a forrás (null: a saját fegyvered). */
  play(id, pos = null, o = {}) {
    if (!this._kesz()) { if (this.ctx) this.betolt(); return; }
    try {
      const d = pos ? this.camera.position.distanceTo(pos) : 0;
      switch (id) {
        case 'soretes': {
          // közel a csattanás, messze a dörej; a kettő 40–250 m között vált
          const k = THREE.MathUtils.clamp((d - 40) / 210, 0, 1);
          if (k < 1) this._minta('sorees', pos, { vol: 1.15 * (1 - k), ref: 22, lp: 20000 * Math.exp(-d / 160) + 1200 });
          this._minta('tavoli', pos, { vol: 0.55 + k * 0.9, ref: 60, roll: 0.6, lp: 6000 * Math.exp(-d / 300) + 600, kesl: d / 343 * 0.2 });
          this._visszhang('tavoli', pos, { vol: o.falu ? 0.9 : 0.45, ref: 60 }, o.falu ? 3 : 2, o.falu ? 0.16 : 0.34);
          break;
        }
        case 'legpuska': this._minta('legpuska', pos, { vol: 0.85, ref: 5 }); break;
        case 'gaz': {
          const k = THREE.MathUtils.clamp((d - 40) / 210, 0, 1);
          this._minta('gazpisztoly', pos, { vol: 1.0 * (1 - k) + 0.1, ref: 18, lp: 20000 * Math.exp(-d / 140) + 1000 });
          this._minta('tavoli', pos, { vol: 0.25 + k * 0.6, ref: 50, rate: 1.25, lp: 4000 });
          this._minta('gaz_sziszeg', pos, { vol: 0.55, ref: 6, kesl: 0.05 });
          if (o.falu) this._visszhang('tavoli', pos, { vol: 0.5, ref: 50, rate: 1.25 }, 2, 0.17);
          break;
        }
        case 'nyit': this._minta('csukas', pos, { vol: 0.7, rate: 0.82, ref: 3 }); break;          // a csövek lebuknak
        case 'csuk': this._minta('csukas', pos, { vol: 0.95, ref: 3 }); break;                     // csattanva zár
        case 'patron': this._minta('patron_be', pos, { vol: 0.8, ref: 3 }); break;
        case 'hively': this._minta('hulyely', pos, { vol: 0.6, ref: 3, kesl: o.kesl ?? 0.25, rate: 0.95 + Math.random() * 0.1 }); break;
        case 'kattan': this._minta('kattan', pos, { vol: 0.75, ref: 3 }); break;
        case 'feszit': this._minta('csukas', pos, { vol: 0.55, rate: 1.25, ref: 3 }); this._minta('patron_be', pos, { vol: 0.35, rate: 0.7, ref: 3, kesl: 0.3 }); break;
        case 'tar': this._minta('patron_be', pos, { vol: 0.8, rate: 1.15, ref: 3 }); this._minta('csukas', pos, { vol: 0.5, rate: 1.5, ref: 3, kesl: 0.45 }); break;
        case 'uveg': this._minta('uvegtores', pos, { vol: 0.8, ref: 8 }); break;
        case 'becsapodas': this._minta('becsapodas', pos, { vol: 0.5, ref: 5, rate: 1.2 + Math.random() * 0.4 }); break;
        case 'kohoges': this._minta('kohoges', pos, { vol: 0.9, ref: 6, rate: o.rate ?? 1 }); break;
      }
    } catch (e) { /* a hang nem állíthatja meg a játékot */ }
  }
}
