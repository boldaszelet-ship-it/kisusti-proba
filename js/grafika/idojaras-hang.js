// Kisüsti — az időjárás hangja a hang.js API-ján át:
//  • eső: a környezeti réteg felvett eső-ágya (hang.ambient {eso}) az erősség szerinti keveréssel (ambientMix);
//  • eresz: a legközelebbi két házfalnál (a világító ablakok helye) csorgó víz és kopogó cseppek, térben (PannerNode
//    a hang.js listenerével), az ázás mértékével; az eső után még egy darabig csöpög;
//  • köd: a környezeti busz aluláteresztő szűrőn megy át (a távoli hangok tompulnak), a távoli rétegek halkulnak.
// Saját csomópontjai a hang.js kontextusában élnek, és a sfxBus-ra / az ambBus és a kimenet közé kötődnek.

const clamp01 = x => Math.max(0, Math.min(1, x));

export class IdojarasHang {
  constructor(hang, V) {
    this.h = hang; this.V = V; this.kesz = false; this._ambT = 0; this._ereszT = 0; this.allapot = { tompitas: 1, eresz: 0 };
  }
  _epit() {
    const H = this.h, c = H.ctx;
    if (!c || !H.ambBus || !H.out || !H.sfxBus) return false;
    // köd: ambBus → aluláteresztő → kimenet (a hang.js gráfja egyszer épül, a kontextussal együtt)
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 20000; this.lp.Q.value = 0.5;
    try { H.ambBus.disconnect(H.out); } catch (e) { H.ambBus.disconnect(); }
    H.ambBus.connect(this.lp); this.lp.connect(H.out);
    // eresz: két térbeli forrás, mindkettő csorgás (szűrt zaj) + kopogó cseppek (rövid sávszűrt impulzusok)
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.zaj = buf;
    this.ereszek = [0, 1].map(() => {
      const p = c.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 2.5; p.rolloffFactor = 1.3;
      const g = c.createGain(); g.gain.value = 0; p.connect(g); g.connect(H.sfxBus);
      const s = c.createBufferSource(); s.buffer = buf; s.loop = true;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1900; bp.Q.value = 0.9;
      const cs = c.createGain(); cs.gain.value = 0;
      s.connect(bp); bp.connect(cs); cs.connect(p); s.start(c.currentTime, Math.random() * 1.5);
      return { p, g, cs, bp, next: c.currentTime + Math.random(), pos: null };
    });
    this.kesz = true;
    return true;
  }
  _csepp(e, t, vol) {
    const c = this.h.ctx, s = c.createBufferSource(); s.buffer = this.zaj;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400 + Math.random() * 2600; f.Q.value = 6 + Math.random() * 8;
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.05 + Math.random() * 0.05);
    s.connect(f); f.connect(g); g.connect(e.p); s.start(t, Math.random() * 1.8, 0.12);
  }
  /** o: {eso, kod, nedv, cam} */
  update(dt, o) {
    const H = this.h;
    if (!H.ctx || H.ctx.state !== 'running') return;
    if (!this.kesz && !this._epit()) return;
    const c = H.ctx, t = c.currentTime, eso = o.eso, kod = o.kod;
    // köd: 20 kHz → ~1,6 kHz sűrű ködben (eső is tompít kicsit: a cseppzaj elfedi a távoli magasakat)
    const fc = 20000 * Math.pow(0.08, clamp01(kod * 1.05)) * (1 - 0.35 * eso);
    this.lp.frequency.setTargetAtTime(Math.max(900, fc), t, 0.6);
    this.allapot.tompitas = fc / 20000;
    // környezeti réteg: fél másodpercenként (a hang.js maga is simít)
    if ((this._ambT += dt) > 0.5) {
      this._ambT = 0;
      const esik = eso > 0.03;
      H.ambient({ eso: esik });
      const tav = 1 - 0.65 * clamp01(kod);   // a távoli egyszeri hangok (kutya, harang, kakas, város) ködben halkabbak
      H.ambientMix({ eso: esik ? Math.min(2, 0.25 + 1.1 * eso) : 1, madar: esik ? Math.min(2, (1 - 0.85 * eso) / 0.2) * tav : tav,
        kutya: tav, kakas: tav, harang: 0.5 + 0.5 * tav, varos: tav, szel: 1 + 0.4 * eso });
    }
    // eresz: a két legközelebbi ablakfal (2,4 m-rel az ablak fölött, a fal síkjából kicsit kifelé)
    const cam = o.cam?.position, A = this.V?.ctx?.ablakok;
    if (cam && A && A.length && (this._ereszT -= dt) <= 0) {
      this._ereszT = 0.7;
      let b0 = null, b1 = null, d0 = 1e9, d1 = 1e9;
      for (const a of A) {
        const dd = (a.x - cam.x) ** 2 + (a.z - cam.z) ** 2;
        if (dd < d0) { if (b0 && Math.hypot(b0.x - a.x, b0.z - a.z) > 4) { b1 = b0; d1 = d0; } b0 = a; d0 = dd; }
        else if (dd < d1 && Math.hypot(b0.x - a.x, b0.z - a.z) > 4) { b1 = a; d1 = dd; }
      }
      [b0, b1].forEach((a, i) => { const e = this.ereszek[i]; e.pos = a && Math.sqrt(i ? d1 : d0) < 30 ? [a.x - Math.sin(a.ry) * 0.6, a.y + 2.4, a.z - Math.cos(a.ry) * 0.6] : null; });
    }
    const csorog = clamp01(eso * 1.4), csepeg = clamp01(o.nedv) * (1 - 0.6 * csorog);
    this.allapot.eresz = csorog;
    for (const e of this.ereszek) {
      const on = !!e.pos;
      if (on) { e.p.positionX.setTargetAtTime(e.pos[0], t, 0.1); e.p.positionY.setTargetAtTime(e.pos[1], t, 0.1); e.p.positionZ.setTargetAtTime(e.pos[2], t, 0.1); }
      e.g.gain.setTargetAtTime(on ? 1 : 0, t, 0.4);
      e.cs.gain.setTargetAtTime(0.22 * csorog, t, 0.8);
      e.bp.frequency.setTargetAtTime(1500 + 900 * csorog, t, 1);
      // kopogó cseppek: esőben sűrűn, utána ritkulva, ahogy a tető szárad
      if (on && csepeg + csorog > 0.03) while (e.next < t + 0.15) {
        const rate = 1.5 + 14 * csorog + 4 * csepeg;
        e.next = Math.max(e.next, t) + (-Math.log(1 - Math.random()) / rate);
        this._csepp(e, e.next, 0.05 + 0.18 * Math.random() * (0.4 + csepeg));
      }
      else e.next = t;
    }
  }
  dispose() {
    if (!this.kesz) return;
    for (const e of this.ereszek) { try { e.g.disconnect(); } catch (x) { /* már le */ } }
    try { this.h.ambBus.disconnect(this.lp); this.h.ambBus.connect(this.h.out); this.lp.disconnect(); } catch (x) { /* már le */ }
  }
}
