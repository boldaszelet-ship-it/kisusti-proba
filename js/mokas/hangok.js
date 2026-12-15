// Kisüsti — a mókás réteg hangjai (2026-11-28): szintetizált, rövid, mulatságos jelzések a játékos tetteire.
// A csíny hangmotorjára épül (ugyanaz a térbeli kimenet, zaj és oszcillátor), csak új hangokkal.
//   const h = new MokasHangok(hang, camera); h.play('csing'); h.play('horkol', {x,y,z});
import { CsinyHangok } from '../csiny/hangok.js';

export class MokasHangok extends CsinyHangok {
  /** Pénztárgép: „csing-csing" és egy fiókcsattanás. */
  _csing(pos, o) {
    const ki = this._ki(pos, 0.55 * (o.vol ?? 1)), t = ki.t;
    this._zajF(ki.g, t, 0.05, { tip: 'highpass', f: 2500, vol: 0.5 });
    this._osc(ki.g, t + 0.02, 0.35, { tip: 'triangle', f: 2093, vol: 0.5 });
    this._osc(ki.g, t + 0.02, 0.4, { tip: 'sine', f: 4186, vol: 0.18 });
    this._osc(ki.g, t + 0.13, 0.55, { tip: 'triangle', f: 2637, vol: 0.5 });
    this._osc(ki.g, t + 0.13, 0.6, { tip: 'sine', f: 5274, vol: 0.12 });
  }
  /** Kis „pop" (felirat, pipa). */
  _pop(pos, o) {
    const ki = this._ki(pos, 0.4 * (o.vol ?? 1)), t = ki.t, f = o.f ?? 520;
    this._osc(ki.g, t, 0.12, { tip: 'sine', f, f2: f * 2.6, vol: 0.8 });
  }
  /** Rézfúvós „tusch": dúr hármashangzat felfelé, és a végén együtt. */
  _tusch(pos, o) {
    const ki = this._ki(pos, 0.32 * (o.vol ?? 1)), t = ki.t;
    const hangok = [523, 659, 784];
    hangok.forEach((f, i) => { this._osc(ki.g, t + i * 0.09, 0.16, { tip: 'sawtooth', f, vol: 0.32 }); this._osc(ki.g, t + i * 0.09, 0.16, { tip: 'square', f: f / 2, vol: 0.12 }); });
    for (const f of [...hangok, 1046]) this._osc(ki.g, t + 0.3, 0.7, { tip: 'sawtooth', f, a: 0.01, vol: 0.16 });
  }
  /** Szomorú harsona: négy lefelé csúszó hang, az utolsó remegve. */
  _wahwah(pos, o) {
    const ki = this._ki(pos, 0.3 * (o.vol ?? 1)), c = this.ctx, t = ki.t;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 4; lp.connect(ki.g);
    const fs = [392, 370, 349, 330];
    fs.forEach((f, i) => {
      const d = i === 3 ? 0.9 : 0.32, o2 = c.createOscillator(), g = c.createGain(), t0 = t + i * 0.36;
      o2.type = 'sawtooth'; o2.frequency.setValueAtTime(f, t0); o2.frequency.linearRampToValueAtTime(f * 0.94, t0 + d);
      if (i === 3) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 6; lg.gain.value = 9; l.connect(lg); lg.connect(o2.frequency); l.start(t0); l.stop(t0 + d + 0.05); }
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.5, t0 + 0.04); g.gain.setValueAtTime(0.5, t0 + d * 0.7); g.gain.exponentialRampToValueAtTime(0.001, t0 + d);
      o2.connect(g); g.connect(lp); o2.start(t0); o2.stop(t0 + d + 0.05);
    });
  }
  /** Rugós „boing". */
  _boing(pos, o) {
    const ki = this._ki(pos, 0.45 * (o.vol ?? 1)), c = this.ctx, t = ki.t;
    const o2 = c.createOscillator(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain();
    o2.type = 'triangle'; o2.frequency.setValueAtTime(180, t); o2.frequency.exponentialRampToValueAtTime(420, t + 0.08); o2.frequency.exponentialRampToValueAtTime(140, t + 0.5);
    l.frequency.setValueAtTime(18, t); l.frequency.linearRampToValueAtTime(6, t + 0.5); lg.gain.value = 40; l.connect(lg); lg.connect(o2.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.7, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    o2.connect(g); g.connect(ki.g); o2.start(t); l.start(t); o2.stop(t + 0.6); l.stop(t + 0.6);
  }
  /** Csúszósíp lefelé (esés). */
  _csuszas(pos, o) {
    const ki = this._ki(pos, 0.35 * (o.vol ?? 1)), t = ki.t;
    this._osc(ki.g, t, 0.75, { tip: 'sine', f: 1700, f2: 260, a: 0.02, vol: 0.6 });
  }
  /** Tompa puffanás (földet ér). */
  _puff(pos, o) {
    const ki = this._ki(pos, 0.8 * (o.vol ?? 1)), t = ki.t;
    this._zajF(ki.g, t, 0.25, { tip: 'lowpass', f: 380, f2: 90, vol: 1 });
    this._osc(ki.g, t, 0.18, { tip: 'sine', f: 110, f2: 45, vol: 0.8 });
  }
  /** Papírzizegés (szétszóródó levelek). */
  _papir(pos, o) {
    const ki = this._ki(pos, 0.5 * (o.vol ?? 1)), t = ki.t;
    for (let i = 0; i < 6; i++) this._zajF(ki.g, t + i * 0.07 + Math.random() * 0.04, 0.08, { tip: 'highpass', f: 3000 + Math.random() * 2000, vol: 0.5 });
  }
  /** Horkolás: orrhangú brummogás, aztán a kifújás „fííí". */
  _horkol(pos, o) {
    const ki = this._ki(pos, 0.55 * (o.vol ?? 1), 4), c = this.ctx, t = ki.t;
    const o2 = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
    o2.type = 'sawtooth'; o2.frequency.setValueAtTime(70, t); o2.frequency.linearRampToValueAtTime(95, t + 1.1);
    lp.type = 'lowpass'; lp.frequency.value = 600; lp.Q.value = 3;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 0.5); g.gain.linearRampToValueAtTime(0.0, t + 1.2);
    o2.connect(lp); lp.connect(g); g.connect(ki.g); o2.start(t); o2.stop(t + 1.25);
    this._zajF(ki.g, t + 1.5, 0.8, { tip: 'bandpass', f: 1400, f2: 2600, q: 2, a: 0.3, vol: 0.35 });
  }
  /** Hangosbemondó: kéthangú gong és recsegés. */
  _hangszoro(pos, o) {
    const ki = this._ki(pos, 0.5 * (o.vol ?? 1), 30), t = ki.t;
    this._osc(ki.g, t, 0.9, { tip: 'sine', f: 784, vol: 0.4 }); this._osc(ki.g, t, 0.9, { tip: 'sine', f: 1568, vol: 0.1 });
    this._osc(ki.g, t + 0.45, 1.2, { tip: 'sine', f: 659, vol: 0.4 }); this._osc(ki.g, t + 0.45, 1.2, { tip: 'sine', f: 1318, vol: 0.1 });
    for (let i = 0; i < 10; i++) this._zajF(ki.g, t + 1.4 + i * 0.12 + Math.random() * 0.06, 0.05, { tip: 'bandpass', f: 1800, q: 3, vol: 0.25 });
  }
  /** Csuklás (a részeg). */
  _csuklik(pos, o) {
    const ki = this._ki(pos, 0.6 * (o.vol ?? 1), 4), t = ki.t;
    this._osc(ki.g, t, 0.09, { tip: 'triangle', f: 300, f2: 620, vol: 0.7 });
    this._zajF(ki.g, t, 0.06, { tip: 'bandpass', f: 900, q: 2, vol: 0.4 });
  }
}
