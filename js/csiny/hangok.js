// Kisüsti — csínytevés: szintetizált hanghatások (WebAudio, a játék Hang-motorjának sfx-buszán). Mintafájl nincs:
// minden hang zajból és oszcillátorból áll, rövid, és helyhez kötött (távolság szerinti hangerő, sztereó irány).
import * as THREE from 'three';

const _v = new THREE.Vector3(), _f = new THREE.Vector3();

export class CsinyHangok {
  /** hang: a jatek.js Hang példánya (ctx, sfxBus); camera: a hallgató. */
  constructor(hang, camera) {
    this.hang = hang; this.camera = camera; this._zaj = null; this.szol = 0;
  }
  get ctx() { return this.hang?.ctx || null; }
  _kesz() { const c = this.ctx; return !!(c && c.state === 'running' && this.hang.sfxBus); }
  _zajBuf() {
    if (this._zaj) return this._zaj;
    const c = this.ctx, n = c.sampleRate * 2, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return (this._zaj = b);
  }
  /** Kimenet egy térbeli pontra: [gain → panner → sfxBus]. pos null: a hallgató fejében (saját hang). */
  _ki(pos, vol = 1, ref = 6) {
    const c = this.ctx, g = c.createGain(), p = c.createStereoPanner();
    let gain = vol, pan = 0;
    if (pos) {
      const cam = this.camera; _v.set(pos.x, pos.y, pos.z).sub(cam.position);
      const d = _v.length();
      gain = vol / (1 + Math.max(0, d - 1) / ref);
      if (d > 0.5) { cam.getWorldDirection(_f); const jobb = new THREE.Vector3(-_f.z, 0, _f.x).normalize(); pan = THREE.MathUtils.clamp(_v.normalize().dot(jobb), -1, 1) * 0.8; }
    }
    g.gain.value = gain; p.pan.value = pan;
    g.connect(p); p.connect(this.hang.sfxBus);
    return { g, p, gain, t: c.currentTime + 0.005 };
  }
  _zajF(ki, t, dur, { tip = 'bandpass', f = 1000, f2 = null, q = 1, a = 0.002, vol = 1, ofs = Math.random() * 1.5 } = {}) {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this._zajBuf();
    const fl = c.createBiquadFilter(); fl.type = tip; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(fl); fl.connect(g); g.connect(ki);
    s.start(t, ofs, dur + 0.05);
    return { s, fl, g };
  }
  _osc(ki, t, dur, { tip = 'sine', f = 200, f2 = null, a = 0.003, vol = 1 } = {}) {
    const c = this.ctx, o = c.createOscillator(); o.type = tip; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(ki); o.start(t); o.stop(t + dur + 0.05);
    return o;
  }
  /** Visszhang a falu házfalairól (két rövid, tompított késleltetés). */
  _visszhang(ki, t, mp = 0.16, n = 3, vol = 0.35) {
    const c = this.ctx, d = c.createDelay(1), fb = c.createGain(), lp = c.createBiquadFilter(), g = c.createGain();
    d.delayTime.value = mp; fb.gain.value = vol; lp.type = 'lowpass'; lp.frequency.value = 1800; g.gain.value = 0.8;
    ki.g.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(g); g.connect(ki.p);
    setTimeout(() => { try { d.disconnect(); fb.disconnect(); lp.disconnect(); g.disconnect(); } catch (e) { /* */ } }, (mp * n + 1.5) * 1000);
  }

  /** Egy hang lejátszása. id: lásd lent; pos: {x,y,z} vagy null. */
  play(id, pos = null, o = {}) {
    if (!this._kesz()) return;
    const f = this['_' + id]; if (!f) return;
    try { f.call(this, pos, o); this.szol++; } catch (e) { /* a hang nem állíthatja meg a játékot */ }
  }
  // ----------------------------------------------------------------- a hangok
  _gumi(pos) {   // csúzli: a gumi csattanása és a mag süvítése
    const k = this._ki(pos, 0.55); const t = k.t;
    this._osc(k.g, t, 0.13, { tip: 'triangle', f: 210, f2: 70, vol: 0.9 });
    this._zajF(k.g, t, 0.035, { tip: 'highpass', f: 2500, vol: 0.7 });
    this._zajF(k.g, t + 0.02, 0.22, { f: 3200, f2: 1400, q: 6, vol: 0.18, a: 0.03 });
  }
  _suhint(pos) {   // dobás: suhintás
    const k = this._ki(pos, 0.45);
    this._zajF(k.g, k.t, 0.28, { f: 500, f2: 1800, q: 1.4, vol: 0.7, a: 0.08 });
  }
  _loccs(pos) {   // záptojás: reccsenő héj, tompa csattanás, cuppanás
    const k = this._ki(pos, 1.0, 7); const t = k.t;
    this._zajF(k.g, t, 0.03, { tip: 'highpass', f: 3000, vol: 0.8 });                 // a héj reccsen
    this._osc(k.g, t + 0.005, 0.09, { f: 140, f2: 55, vol: 0.9 });                     // tompa ütés
    this._zajF(k.g, t + 0.01, 0.3, { tip: 'lowpass', f: 1400, f2: 300, vol: 0.9, a: 0.004 });   // a szétfröccsenés
    for (let i = 0; i < 4; i++) this._osc(k.g, t + 0.06 + i * 0.045 + Math.random() * 0.03, 0.05, { f: 700 + Math.random() * 500, f2: 260, vol: 0.18 });   // cuppan
  }
  _pattan(pos) {   // a szilvamag testet ér
    const k = this._ki(pos, 0.8, 6);
    this._zajF(k.g, k.t, 0.06, { f: 1600, q: 1.2, vol: 1 });
    this._osc(k.g, k.t, 0.05, { f: 320, f2: 140, vol: 0.5 });
  }
  _koppan(pos) {   // a szilvamag falat, kerítést ér
    const k = this._ki(pos, 0.6, 7);
    this._zajF(k.g, k.t, 0.12, { f: 2400, q: 9, vol: 0.9 });
    this._osc(k.g, k.t, 0.08, { tip: 'triangle', f: 900, f2: 600, vol: 0.25 });
  }
  _szifon(pos, o) {   // szódásszifon: sziszegő sugár (o.mp hosszan)
    const k = this._ki(pos, 0.5, 5), mp = o.mp ?? 0.3;
    const z = this._zajF(k.g, k.t, mp + 0.12, { tip: 'highpass', f: 2600, vol: 0.9, a: 0.02 });
    z.g.gain.cancelScheduledValues(k.t); z.g.gain.setValueAtTime(0, k.t); z.g.gain.linearRampToValueAtTime(0.9, k.t + 0.02);
    z.g.gain.setValueAtTime(0.8, k.t + mp); z.g.gain.exponentialRampToValueAtTime(0.001, k.t + mp + 0.12);
    this._zajF(k.g, k.t, 0.05, { f: 900, q: 3, vol: 0.5 });   // a szelep pukkanása
  }
  _fuj(pos) {   // a szifon kifogyott: üres sziszegés
    const k = this._ki(pos, 0.35, 5);
    this._zajF(k.g, k.t, 0.4, { tip: 'highpass', f: 4000, f2: 7000, vol: 0.5, a: 0.02 });
  }
  _undor(pos, o) {   // bűz: „ffff-úúúj” (fújtatás, aztán zöngés ú-magánhangzó két formánssal) és egy öklendező „öhh”
    const k = this._ki(pos, pos ? 0.75 : 1.1, 6), t = k.t, c = this.ctx, m = o.mag ?? (0.92 + Math.random() * 0.16);
    this._zajF(k.g, t, 0.2, { tip: 'bandpass', f: 1600, f2: 2400, q: 0.9, vol: 0.55, a: 0.04 });   // ffff
    const hang = (t0, dur, f0, f1, F1, F2, vol) => {
      const s = c.createOscillator(); s.type = 'sawtooth'; s.frequency.setValueAtTime(f0 * m, t0); s.frequency.exponentialRampToValueAtTime(f1 * m, t0 + dur);
      const vib = c.createOscillator(), vg = c.createGain(); vib.frequency.value = 6.5; vg.gain.value = 4 * m; vib.connect(vg); vg.connect(s.frequency);
      const g = c.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.06); g.gain.setValueAtTime(vol * 0.85, t0 + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      for (const [fr, q, v] of [[F1 * m, 5, 1], [F2 * m, 7, 0.45]]) { const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = fr; bp.Q.value = q; const bg = c.createGain(); bg.gain.value = v; s.connect(bp); bp.connect(bg); bg.connect(g); }
      g.connect(k.g); s.start(t0); vib.start(t0); s.stop(t0 + dur + 0.05); vib.stop(t0 + dur + 0.05);
    };
    hang(t + 0.16, 0.55, 165, 118, 330, 820, 1.6);          // úúúj (lefelé hajló, undorodó)
    hang(t + 0.78, 0.28, 120, 90, 480, 1350, 1.1);          // öhh
    this._zajF(k.g, t + 0.78, 0.25, { tip: 'lowpass', f: 700, vol: 0.25, a: 0.02 });   // a torok hörgése
  }
  _csobban(pos) {   // a víz eltalál valakit
    const k = this._ki(pos, 0.6, 6);
    this._zajF(k.g, k.t, 0.22, { tip: 'lowpass', f: 2200, f2: 500, vol: 0.8 });
    for (let i = 0; i < 3; i++) this._osc(k.g, k.t + i * 0.03 + Math.random() * 0.03, 0.04, { f: 900 + Math.random() * 600, f2: 400, vol: 0.12 });
  }
  _sziszeg(pos, o) {   // a petárda kanóca
    const k = this._ki(pos, 0.45, 5), mp = o.mp ?? 1.2;
    for (let t = 0; t < mp; t += 0.02 + Math.random() * 0.04) this._zajF(k.g, k.t + t, 0.03, { tip: 'highpass', f: 3500 + Math.random() * 3000, vol: 0.25 + Math.random() * 0.4 });
  }
  _durr(pos) {   // petárda: éles csattanás, mély puffanás, visszhang a házakról
    const k = this._ki(pos, 1.5, 14), t = k.t;
    this._zajF(k.g, t, 0.06, { tip: 'highpass', f: 900, vol: 1, a: 0.0005 });
    this._zajF(k.g, t, 0.45, { tip: 'lowpass', f: 2500, f2: 180, vol: 0.9, a: 0.0008 });
    this._osc(k.g, t, 0.3, { f: 90, f2: 35, vol: 1, a: 0.001 });
    this._visszhang(k, t, 0.19, 3, 0.38);
  }
  _fulcseng() {   // közeli durranás után: halk fülcsengés
    const k = this._ki(null, 0.06);
    this._osc(k.g, k.t + 0.05, 1.8, { f: 3700, vol: 1, a: 0.08 });
  }
  _zacsko(pos) {   // a darászacskó szétreped, a dara szétpereg
    const k = this._ki(pos, 0.8, 6);
    this._zajF(k.g, k.t, 0.07, { f: 1800, q: 0.8, vol: 0.9 });
    for (let i = 0; i < 14; i++) this._zajF(k.g, k.t + 0.05 + Math.random() * 0.45, 0.02, { tip: 'highpass', f: 4000 + Math.random() * 3000, vol: 0.12 + Math.random() * 0.2 });
  }
  _kot(pos) {   // tyúk: két-három rövid „kot” és néha egy elnyújtott „kotkodács”
    const k = this._ki(pos, 0.5, 6), n = 2 + Math.floor(Math.random() * 3), alap = 520 + Math.random() * 160;
    for (let i = 0; i < n; i++) this._tyukHang(k.g, k.t + i * (0.11 + Math.random() * 0.05), 0.06, alap * (1 + Math.random() * 0.12));
    if (Math.random() < 0.4) this._tyukHang(k.g, k.t + n * 0.14 + 0.05, 0.32, alap * 1.35, true);
  }
  _tyukHang(ki, t, dur, f, hosszu = false) {
    const c = this.ctx, o = c.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(f * (hosszu ? 0.9 : 1.25), t); o.frequency.exponentialRampToValueAtTime(f * (hosszu ? 1.15 : 0.7), t + dur * (hosszu ? 0.4 : 1));
    if (hosszu) o.frequency.exponentialRampToValueAtTime(f * 0.6, t + dur);
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1300; bp.Q.value = 2.2;
    const bp2 = c.createBiquadFilter(); bp2.type = 'peaking'; bp2.frequency.value = 2800; bp2.gain.value = 8;
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 0.008); g.gain.setValueAtTime(0.45, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(bp); bp.connect(bp2); bp2.connect(g); g.connect(ki); o.start(t); o.stop(t + dur + 0.05);
  }
  _szarny(pos) {   // szárnycsapkodás
    const k = this._ki(pos, 0.5, 5);
    for (let i = 0; i < 5; i++) this._zajF(k.g, k.t + i * 0.06, 0.05, { f: 700, q: 0.7, vol: 0.5 });
  }
  _papucs(pos) {   // papucs csattan
    const k = this._ki(pos, 1.0, 6);
    this._zajF(k.g, k.t, 0.07, { f: 1100, q: 1.6, vol: 1, a: 0.0008 });
    this._osc(k.g, k.t, 0.06, { f: 200, f2: 90, vol: 0.6 });
  }
}
