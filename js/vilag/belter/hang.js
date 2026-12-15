// Kisüsti — a belső terek hangtere. A Hang motort (js/hang.js) NEM módosítja, a kimenetére köt:
//  · zengés: a hatáshang-busz (lépések, koccanás, ajtó…) egy szobaméretű visszhangon (Convolver) is átmegy, bent szól;
//  · a kinti környezeti hang (szél, madár, tücsök, eső) bent tompul: aluláteresztő + halkítás a környezeti buszon;
//  · kocsmazsivaj bent: a meglévő valódi kocsma-felvétel (H._rec.kocsma) teljes hangerőn, a lakók számával arányosan.
// Új hangréteg (falióra ketyegése, tűzropogás) csak ?belterhang=1-gyel szól: a TERV-v6 kapuja szerint a tulajdonos
// fülpróbája előtt nem kerül élesbe.
const Q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
export const UJ_HANG = Q.get('belterhang') === '1';

/** Szoba-impulzusválasz: exponenciálisan lecsengő, sztereó zaj, korai visszaverődésekkel. */
function impulzus(c, mp, R = Math.random) {
  const sr = c.sampleRate, n = Math.floor(sr * mp), b = c.createBuffer(2, n, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    for (let i = 0; i < n; i++) { const t = i / sr; d[i] = (R() * 2 - 1) * Math.exp(-t * 6.5 / mp) * (t < 0.004 ? t / 0.004 : 1); }
    for (const [t, a] of [[0.011, 0.5], [0.019, 0.35], [0.027, 0.3], [0.041, 0.22]]) { const i = Math.floor((t + ch * 0.002) * sr); if (i < n) d[i] += a; }
  }
  return b;
}

export class BelterHang {
  constructor(hang) { this.H = hang; this.kesz = false; this.akt = null; this.ir = new Map(); this._ora = 0; this._tuz = 0; }
  _epit() {
    const H = this.H, c = H.ctx;
    if (!c || !H.out || !H.ambBus || !H.sfxBus) return false;
    this.conv = c.createConvolver(); this.wet = c.createGain(); this.wet.gain.value = 0;
    H.sfxBus.connect(this.conv); this.conv.connect(this.wet); this.wet.connect(H.out);
    // a környezeti busz kimenete: ambBus → aluláteresztő → erősítés → out
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 18000; this.lp.Q.value = 0.5;
    this.ambG = c.createGain(); this.ambG.gain.value = 1;
    try { H.ambBus.disconnect(); } catch (e) { /* nincs kimenete */ }
    H.ambBus.connect(this.lp); this.lp.connect(this.ambG); this.ambG.connect(H.out);
    // bent szóló réteg (zsivaj, óra, tűz): száraz + zengő ág
    this.bent = c.createGain(); this.bent.gain.value = 0; this.bent.connect(H.out); this.bent.connect(this.conv);
    this.kesz = true;
    return true;
  }
  /** Képkockánként. a: {id, bent (0..1: mennyire vagy bent), zengés, ir (mp), zsivaj (0..1), ora, tuz} vagy null. */
  update(dt, a) {
    if (!this.kesz && !this._epit()) return;
    const c = this.H.ctx, t = c.currentTime, k = a ? a.bent : 0;
    if (a && this.akt !== a.id) {
      this.akt = a.id;
      if (!this.ir.has(a.id)) this.ir.set(a.id, impulzus(c, a.ir || 0.7));
      this.conv.buffer = this.ir.get(a.id);
    }
    this.wet.gain.setTargetAtTime(k * (a?.zenges ?? 0) * 0.55, t, 0.12);
    this.lp.frequency.setTargetAtTime(18000 * Math.pow(900 / 18000, k), t, 0.12);
    this.ambG.gain.setTargetAtTime(1 - 0.55 * k, t, 0.12);
    this.bent.gain.setTargetAtTime(k, t, 0.15);
    // kocsmazsivaj: a valódi felvétel, csak ha van
    const zs = (a?.zsivaj || 0);
    const rec = this.H._rec?.kocsma;
    if (zs > 0 && rec && !this.zsSrc) {
      this.zsSrc = c.createBufferSource(); this.zsSrc.buffer = rec; this.zsSrc.loop = true;
      this.zsG = c.createGain(); this.zsG.gain.value = 0; this.zsSrc.connect(this.zsG); this.zsG.connect(this.bent);
      this.zsSrc.start(t, Math.random() * rec.duration * 0.9);
    }
    if (this.zsG) this.zsG.gain.setTargetAtTime(zs * 0.42, t, 0.4);
    if (!UJ_HANG || !a || k < 0.05) return;
    // ---- új rétegek (fülpróbára vár): falióra, tűz
    if (a.ora) { this._ora -= dt; if (this._ora <= 0) { this._ora += 1; this._kattan(t, (this._oraI = !this._oraI) ? 2600 : 2100, 0.05); } }
    if (a.tuz) { this._tuz -= dt; if (this._tuz <= 0) { this._tuz = 0.04 + Math.random() * 0.35; this._kattan(t, 1200 + Math.random() * 3000, 0.02 + Math.random() * 0.05, 0.008); } }
  }
  _kattan(t, f, v, dur = 0.012) {
    const c = this.H.ctx, n = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / n * 5);
    const s = c.createBufferSource(); s.buffer = b; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 3;
    const g = c.createGain(); g.gain.value = v; s.connect(bp); bp.connect(g); g.connect(this.bent); s.start(t + 0.01);
  }
}
