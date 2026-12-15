// Kisüsti — közelségi hangcsevegés a közös játékban (proximity voice chat).
//
//   • A hang peer-to-peer megy (WebRTC, Opus), teljes háló: 2–4 főnél legfeljebb 3 kapcsolat játékosonként.
//   • A jelzés (SDP, ICE) a meglévő relén utazik: {t:'hv', cel, m} → relé → {t:'hv', ki, m} (coop.hangJel / 'hangJel' esemény).
//   • NAT: csak ingyenes STUN (Google, Cloudflare). TURN nincs — fizetős, ez tulajdonosi döntés (DECISIONS.md).
//   • Térhatás: a társ hangja a figurája szájából szól (PannerNode, HRTF), a hangerő a távolsággal csökken
//     (saját görbe, HCS.*), falon / épületen át tompítva (aluláteresztő + csillapítás, az ütközőrácsból számolva).
//   • Mikrofon: csak a Közös játék indításakor kérjük (mikrofonKer(), a gomb gesztusából). Ha nincs engedély,
//     a játékos hall, de nem beszél. Némítás: M (vagy az ikonra kattintva), push-to-talk: T nyomva tartva
//     (a mód: Shift+T vagy a „PTT” kapcsoló). Beszéd-jelző: a beszélő feje fölött, a sajátunk az ikonon.
//
//   const hcs = new Hangcsevego(J, coop, hang);   // jatek.js coopBekot()
//   hcs.update(dt)                                 // minden frame-ben
//   hcs.lebont()
import { HANG_JEL } from './protokoll.js';

/** Hangolható számok (mérve: tools/probe_hangcsevego.py, a görbe a captures/hangcsevego/ alatt). */
export const HCS = {
  refTav: 2,            // m: eddig teljes hangerő (egymás mellett állva)
  esesKitevo: 1.0,      // a (ref/d)^k esés kitevője ref fölött (1 = fizikai, 1/d)
  halkKezd: 22,         // m: innen a hang finoman elhal…
  maxTav: 32,           // m: …eddig; ezen túl néma (és a sávszélesség is áll: a vevő nem dolgozik)
  falCsill: 0.35,       // falanként ennyire szorzódik a hangerő
  falMin: 0.1,          // a takarás legfeljebb eddig halkít
  falSzuro: [16000, 1400, 650, 420],   // Hz: aluláteresztő határa 0, 1, 2, 3+ fal esetén
  falMagas: 1.6,        // m: ennél magasabb ütköző számít falnak (a kerítés, láda, hordó nem)
  falLepes: 0.4,        // m: a takarás-vizsgálat lépésköze a két fej között
  falHz: 6,             // takarás-újraszámolás ennyiszer másodpercenként (nem kell minden frame-ben)
  szajMagas: 1.6,       // m: a hangforrás a talp fölött
  simitas: 0.08,        // s: a hangerő/szűrő időállandója (nincs kattogás)
  beszedKuszob: 0.006,  // RMS: e fölött beszél (a zajszűrt, AGC-zett hamis beszéd a vevőnél 0,013–0,05; a csend < 0,001)
  beszedTartMs: 350,    // ms: ennyi ideig marad égve a jelző az utolsó hang után
  jelzoMagas: 2.45,     // m: a beszéd-jelző a talp fölött (a név, 2,05 m fölött)
  ujraMs: 2500,         // ms: sikertelen kapcsolat után ennyivel próbáljuk újra
  stun: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }],
};

const KULCS = 'kisusti.hang.';
const pref = (k, d) => { try { const v = localStorage.getItem(KULCS + k); return v == null ? d : v === '1'; } catch { return d; } };
const prefIr = (k, b) => { try { localStorage.setItem(KULCS + k, b ? '1' : '0'); } catch { /* */ } };

/** A távolság szerinti hangerő (a falak nélkül) — tiszta függvény, a próba ezt veti össze a mért szinttel. */
export function tavGorbe(d, H = HCS) {
  if (d >= H.maxTav) return 0;
  let g = d <= H.refTav ? 1 : Math.pow(H.refTav / d, H.esesKitevo);
  if (d > H.halkKezd) { const u = (d - H.halkKezd) / (H.maxTav - H.halkKezd); g *= 1 - u * u * (3 - 2 * u); }
  return g;
}

// ---------------------------------------------------------------- mikrofon (a Közös játék gombjának gesztusából)
let _mikIgeret = null;
/** Egyszer kéri a mikrofont; ígéret: MediaStream vagy null (nincs engedély / nincs eszköz / nem biztonságos oldal). */
export function mikrofonKer() {
  if (_mikIgeret) return _mikIgeret;
  const md = typeof navigator !== 'undefined' && navigator.mediaDevices;
  if (!md?.getUserMedia) return (_mikIgeret = Promise.resolve(null));
  _mikIgeret = md.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }, video: false })
    .catch(e => { console.warn('[hang] nincs mikrofon:', e.name); _mikIgeret = null; return null; });
  return _mikIgeret;
}

// ---------------------------------------------------------------- a csevegő
export class Hangcsevego {
  constructor(J, coop, hang) {
    this.J = J; this.coop = coop; this.hang = hang;
    this.peerek = new Map();         // id → {pc, ajanlo, audio, src, gain, szuro, panner, an, buf, beszel, utolsoHang, falak, jelzo, ...}
    this.mik = null; this.mikTrack = null; this.mikAllapot = 'ker';   // 'ker' | 'van' | 'nincs'
    this.nemitva = pref('nemitva', false);
    this.ptt = pref('ptt', false);
    this.pttLe = false;
    this.enBeszel = false; this._enUtolso = 0;
    this._falT = 0; this._zarva = false; this._n = 0;   // _n: ajánlat-sorszám (az elavult válasz / jelölt kiszűrése)
    this.stat = { ajanlat: 0, valasz: 0, ice: 0, ujra: 0 };
    this._ui();
    this._billentyuk();
    this.le = coop.on(e => {
      if (e.type === 'hangJel') this._jel(e.ki, e.m);
      else if (e.type === 'jatekosok' || e.type === 'kapcsolat' || e.type === 'hostVissza') this._igazit();
    });
    mikrofonKer().then(s => this._mikrofon(s));
    this._igazit();
  }

  get ctx() { return this.hang?.ctx || null; }
  /** Adunk-e most hangot: van mikrofon, nincs némítva, és PTT-módban nyomva a T. */
  get ad() { return !!this.mikTrack && !this.nemitva && (!this.ptt || this.pttLe); }

  // ------------------------------------------------------------ mikrofon
  _mikrofon(s) {
    if (this._zarva) { s?.getTracks().forEach(t => t.stop()); return; }
    this.mik = s; this.mikTrack = s?.getAudioTracks()[0] || null; this.mikAllapot = s ? 'van' : 'nincs';
    if (this.mikTrack) {
      this.mikTrack.enabled = this.ad;
      for (const p of this.peerek.values()) p.kuldo?.replaceTrack(this.mikTrack).catch(() => {});
      this._mikMero();
    }
    this._rajz();
  }
  _mikMero() {
    const c = this.ctx, s = this.mik;
    if (c && s && !this._mikSrc) { this._mikSrc = c.createMediaStreamSource(s); this._mikAn = c.createAnalyser(); this._mikAn.fftSize = 512; this._mikSrc.connect(this._mikAn); this._mikBuf = new Float32Array(512); }
  }
  nemit(b = !this.nemitva) { this.nemitva = !!b; prefIr('nemitva', this.nemitva); this._sav(); }
  pttMod(b = !this.ptt) { this.ptt = !!b; prefIr('ptt', this.ptt); this._sav(); this.J.uzen?.(this.ptt ? 'Push-to-talk: beszédhez tartsd nyomva a T-t.' : 'Nyitott mikrofon (M: némítás).'); }
  _sav() { if (this.mikTrack) this.mikTrack.enabled = this.ad; this._rajz(); }

  // ------------------------------------------------------------ kapcsolatok (teljes háló)
  /** Ki a kezdeményező: a kisebb azonosítójú (j1 < j2 …) küld ajánlatot. A másik 'kesz' jelzéssel kér újat. */
  _ajanlo(id) { const n = s => Number(String(s).replace(/\D/g, '')) || 0; return n(this.coop.te) < n(id); }
  _igazit() {
    if (this._zarva) return;
    const c = this.coop, elok = new Set();
    for (const j of c.jatekosok) {
      if (j.en || !j.online) continue;
      elok.add(j.id);
      if (this.peerek.has(j.id)) continue;
      this._ujPeer(j.id);
    }
    for (const [id, p] of this.peerek) if (!elok.has(id)) this._zarPeer(id, p);
  }
  _ujPeer(id) {
    const ajanlo = this._ajanlo(id);
    const p = this._peerEpit(id, ajanlo);
    if (ajanlo) this._ajanlat(p);
    else this._kuld(id, { k: 'kesz' });   // ha az ajánló már próbált, de mi még nem éltünk: kérünk újat
    return p;
  }
  _peerEpit(id, ajanlo) {
    const pc = new RTCPeerConnection({ iceServers: HCS.stun });
    const p = { id, pc, ajanlo, n: ajanlo ? ++this._n : 0, beszel: false, utolsoHang: 0, falak: 0, g: 0, tav: null, jelzo: null, ice: [], tavLeiras: false };
    this.peerek.set(id, p);
    // az adó-vevő mindig megvan: a mikrofon később is bekerülhet (replaceTrack), nincs újratárgyalás
    if (ajanlo) { const tr = pc.addTransceiver('audio', { direction: 'sendrecv' }); p.kuldo = tr.sender; if (this.mikTrack) tr.sender.replaceTrack(this.mikTrack).catch(() => {}); }
    pc.onicecandidate = e => { if (e.candidate) { this.stat.ice++; this._kuld(id, { k: 'ice', c: e.candidate.toJSON(), n: p.n }); } };
    pc.ontrack = e => this._bejovoHang(p, e.streams[0] || new MediaStream([e.track]));
    pc.onconnectionstatechange = () => {
      const s = pc.connectionState;
      if (s === 'failed' && p.ajanlo && !this._zarva) {
        clearTimeout(p.ujraT); this.stat.ujra++;
        p.ujraT = setTimeout(() => { if (this.peerek.get(id) === p) { this._zarPeer(id, p); this._ujPeer(id); } }, HCS.ujraMs);
      }
      this._rajz();
    };
    return p;
  }
  async _ajanlat(p) {
    try {
      const o = await p.pc.createOffer();
      await p.pc.setLocalDescription(o);
      this.stat.ajanlat++;
      this._kuld(p.id, { k: 'sdp', d: p.pc.localDescription.toJSON(), n: p.n });
    } catch (e) { console.warn('[hang] ajánlat:', e.message); }
  }
  async _jel(ki, m) {
    if (this._zarva || !m) return;
    let p = this.peerek.get(ki);
    if (m.k === 'kesz') {
      // a túloldal most él: ha mi ajánlunk és még nincs élő kapcsolat, új ajánlat (tiszta lappal)
      if (this._ajanlo(ki) && (!p || p.pc.connectionState !== 'connected')) { if (p) this._zarPeer(ki, p); this._ujPeer(ki); }
      return;
    }
    if (m.k === 'sdp') {
      const d = m.d;
      if (d.type === 'offer') {
        if (p && p.ajanlo) return;                                     // mindkét fél ajánlott (nem fordulhat elő: rögzített szerep)
        if (p) this._zarPeer(ki, p);                                   // új ajánlat = újrakezdés
        p = this._peerEpit(ki, false); p.n = m.n;
        try {
          await p.pc.setRemoteDescription(d);
          const tr = p.pc.getTransceivers()[0];
          if (tr) { tr.direction = 'sendrecv'; p.kuldo = tr.sender; if (this.mikTrack) await tr.sender.replaceTrack(this.mikTrack); }
          p.tavLeiras = true; await this._iceUrit(p);
          const a = await p.pc.createAnswer();
          await p.pc.setLocalDescription(a);
          this.stat.valasz++;
          this._kuld(ki, { k: 'sdp', d: p.pc.localDescription.toJSON(), n: p.n });
        } catch (e) { console.warn('[hang] válasz:', e.message); }
      } else if (d.type === 'answer' && p && p.ajanlo && m.n === p.n && p.pc.signalingState === 'have-local-offer') {
        try { await p.pc.setRemoteDescription(d); p.tavLeiras = true; await this._iceUrit(p); } catch (e) { console.warn('[hang] válasz be:', e.message); }
      }
      return;
    }
    if (m.k === 'ice' && p && m.n === p.n) {
      if (!p.tavLeiras) { p.ice.push(m.c); return; }                  // a leírás előtt jött jelölt: sorban vár
      try { await p.pc.addIceCandidate(m.c); } catch (e) { /* elavult jelölt (újrakezdés után) */ }
    }
  }
  async _iceUrit(p) { const l = p.ice; p.ice = []; for (const c of l) { try { await p.pc.addIceCandidate(c); } catch { /* */ } } }
  _kuld(cel, m) { this.coop.hangJel?.(cel, m); }

  // ------------------------------------------------------------ a társ hangja: tér, távolság, fal
  _bejovoHang(p, stream) {
    p.stream = stream;
    const c = this.ctx; if (!c || p.src) return;   // nincs még AudioContext: az update() később beköti
    // Chrome: a távoli WebRTC-folyam csak akkor ad mintát a WebAudiónak, ha egy (néma) <audio> is fogyasztja
    p.audio = new Audio(); p.audio.muted = true; p.audio.srcObject = stream; p.audio.play?.().catch(() => {});
    p.src = c.createMediaStreamSource(stream);
    p.an = c.createAnalyser(); p.an.fftSize = 2048; p.buf = new Float32Array(2048);       // beszéd-jelző (a forrásszint)
    p.gain = c.createGain(); p.gain.gain.value = 0;
    p.szuro = c.createBiquadFilter(); p.szuro.type = 'lowpass'; p.szuro.frequency.value = HCS.falSzuro[0]; p.szuro.Q.value = 0.5;
    p.anKi = c.createAnalyser(); p.anKi.fftSize = 2048; p.bufKi = new Float32Array(2048);  // mérés: a távolság-görbe a térbe tétel előtt
    p.panner = c.createPanner();
    Object.assign(p.panner, { panningModel: 'HRTF', distanceModel: 'linear', refDistance: 1, maxDistance: 1e4, rolloffFactor: 0 });   // az esést mi adjuk (tavGorbe)
    p.src.connect(p.an);
    p.src.connect(p.szuro); p.szuro.connect(p.gain); p.gain.connect(p.anKi); p.gain.connect(p.panner);
    p.panner.connect(this._kimenet());
    this._rajz();
  }
  /** A hangcsevegés saját kimenete: a játék hangerejétől / némításától független, a destinationre megy. */
  _kimenet() {
    if (!this._ki) { const c = this.ctx; this._ki = c.createGain(); this._ki.gain.value = 1; this._ki.connect(c.destination); }
    return this._ki;
  }
  /** Hány fal (magas ütköző) van a két pont között, az ütközőrácsból. A fák (kör-ütközők) nem számítanak. */
  falakKozott(ax, az, bx, bz) {
    const utk = this.J.V?.utk; if (!utk?.inside) return 0;
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / HCS.falLepes), lat = new Set();
    let bent = null;
    for (let i = 1; i < n; i++) {
      const u = i / n, x = ax + (bx - ax) * u, z = az + (bz - az) * u, c = utk.inside(x, z, 0);
      if (c && c.t !== 2 && c.h >= HCS.falMagas) { if (c !== bent && !lat.has(c)) lat.add(c); bent = c; } else bent = null;
    }
    return lat.size;
  }

  update(dt) {
    if (this._zarva) return;
    const c = this.ctx, J = this.J, co = this.coop;
    // a saját beszéd (az ikonhoz): a mikrofon szintje, csak ha adunk
    const most = performance.now();
    if (this._mikAn && this.ad) { this._mikAn.getFloatTimeDomainData(this._mikBuf); if (rms(this._mikBuf) > HCS.beszedKuszob) this._enUtolso = most; }
    const en = this.ad && most - this._enUtolso < HCS.beszedTartMs;
    if (en !== this.enBeszel) { this.enBeszel = en; this._rajz(); }
    if (!c) return;
    if (!this._mikSrc) this._mikMero();
    const lp = J.jatekosPoz?.(); if (!lp) return;
    this._falT -= dt; const falMost = this._falT <= 0; if (falMost) this._falT = 1 / HCS.falHz;
    const t = c.currentTime;
    for (const p of this.peerek.values()) {
      const q = co.jatekosPoz(p.id);
      if (!p.src && p.stream) this._bejovoHang(p, p.stream);
      if (!p.gain) { this._jelzo(p, false); continue; }
      if (!q) { p.gain.gain.setTargetAtTime(0, t, HCS.simitas); this._jelzo(p, false); continue; }
      const d = Math.hypot(q.x - lp.x, q.y - lp.y, q.z - lp.z);
      if (falMost) p.falak = d < HCS.maxTav ? this.falakKozott(lp.x, lp.z, q.x, q.z) : 0;
      const fal = Math.max(HCS.falMin, Math.pow(HCS.falCsill, p.falak));
      const g = tavGorbe(d) * (p.falak ? fal : 1);
      p.tav = d; p.g = g;
      p.gain.gain.setTargetAtTime(g, t, HCS.simitas);
      p.szuro.frequency.setTargetAtTime(HCS.falSzuro[Math.min(p.falak, HCS.falSzuro.length - 1)], t, HCS.simitas);
      const y = q.y + HCS.szajMagas, P = p.panner;
      if (P.positionX) { P.positionX.setTargetAtTime(q.x, t, 0.04); P.positionY.setTargetAtTime(y, t, 0.04); P.positionZ.setTargetAtTime(q.z, t, 0.04); }
      else P.setPosition(q.x, y, q.z);
      // beszéd-jelző: a forrás szintje (a távolságtól független: aki beszél, annak jelez, ha látod)
      p.an.getFloatTimeDomainData(p.buf);
      const r = rms(p.buf); p.szint = r;
      if (r > HCS.beszedKuszob) p.utolsoHang = most;
      this._jelzo(p, g > 0 && most - p.utolsoHang < HCS.beszedTartMs);
    }
  }
  _jelzo(p, be) {
    if (p.beszel === be && (!be || p.jelzo)) return;
    p.beszel = be;
    if (!p.jelzo) {
      const t = this.J.kj?.tarsak?.get(p.id); if (!t || !this.J.cimke) return;
      p.jelzo = this.J.cimke(t.obj, '', HCS.jelzoMagas, 18); p.jelzo.tav = 45;
      p.jelzo.el?.classList.add('hcs-jel');
    }
    p.jelzo.text = be ? '\u00a0' : '';   // a sávokat a CSS rajzolja (.hcs-jel); üres szöveg = rejtve
  }

  // ------------------------------------------------------------ felület: ikon a sarokban + billentyűk
  _ui() {
    if (!document.getElementById('hcs-stilus')) {
      const s = document.createElement('style'); s.id = 'hcs-stilus';
      s.textContent = `
.hcs{position:fixed;right:20px;bottom:136px;z-index:60;display:flex;gap:6px;align-items:center;font:600 12px/1 system-ui,sans-serif;color:#f4ead6;user-select:none}
.hcs button{all:unset;cursor:pointer;display:flex;align-items:center;gap:6px;padding:7px 10px;border-radius:999px;background:rgba(20,16,12,.62);box-shadow:inset 0 0 0 1px rgba(255,235,200,.18)}
.hcs button:hover{background:rgba(40,30,20,.8)}
.hcs .hcs-mik svg{width:16px;height:16px;fill:currentColor}
.hcs .hcs-mik.beszel{background:rgba(52,120,58,.85);box-shadow:0 0 0 3px rgba(120,220,120,.35)}
.hcs .hcs-mik.nemitva{color:#ff9a8a}
.hcs .hcs-mik.nincs{opacity:.55}
.hcs .hcs-ptt{opacity:.55}.hcs .hcs-ptt.be{opacity:1;box-shadow:inset 0 0 0 1px #e8c46a;color:#e8c46a}
.hcs small{opacity:.75;font-weight:500}
.lbl.hcs-jel{display:flex;gap:3px;align-items:center;height:20px;padding:3px 6px;border-radius:8px;background:rgba(20,40,22,.55);text-shadow:none;color:transparent;font-size:0!important}
.lbl.hcs-jel::before,.lbl.hcs-jel::after{content:'';display:block;width:4px;height:16px;border-radius:2px;background:#8fe39a;box-shadow:0 0 6px #5fd36e;animation:hcsSav .42s ease-in-out infinite alternate}
.lbl.hcs-jel::after{animation-delay:-.21s;height:11px}
@keyframes hcsSav{from{transform:scaleY(.35)}to{transform:scaleY(1)}}`;
      document.head.appendChild(s);
    }
    const el = this.el = document.createElement('div'); el.className = 'hcs';
    el.innerHTML = `<button class="hcs-mik" title="Hangcsevegés — M: némítás"><svg viewBox="0 0 24 24"><path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11z"/></svg><span></span></button><button class="hcs-ptt" title="Push-to-talk (Shift+T) — beszéd: T nyomva">PTT</button>`;
    el.querySelector('.hcs-mik').addEventListener('click', () => { if (this.mikAllapot === 'nincs') { _mikIgeret = null; mikrofonKer().then(s => this._mikrofon(s)); } else this.nemit(); });
    el.querySelector('.hcs-ptt').addEventListener('click', () => this.pttMod());
    document.body.appendChild(el);
    this._rajz();
  }
  _rajz() {
    if (!this.el) return;
    const m = this.el.querySelector('.hcs-mik'), sp = m.querySelector('span');
    const kapcs = [...this.peerek.values()].filter(p => p.pc.connectionState === 'connected').length;
    m.classList.toggle('nincs', this.mikAllapot !== 'van'); m.classList.toggle('nemitva', this.nemitva && this.mikAllapot === 'van');
    m.classList.toggle('beszel', this.enBeszel);
    sp.innerHTML = this.mikAllapot === 'ker' ? 'mikrofon…' : this.mikAllapot === 'nincs' ? 'csak hallgatsz <small>(nincs mikrofon)</small>'
      : this.nemitva ? 'némítva <small>M</small>' : this.ptt ? (this.pttLe ? 'beszélsz' : 'T: beszéd') : this.enBeszel ? 'beszélsz' : 'élő <small>M: némít</small>';
    if (this.peerek.size) sp.innerHTML += ` <small>· ${kapcs}/${this.peerek.size}</small>`;
    this.el.querySelector('.hcs-ptt').classList.toggle('be', this.ptt);
  }
  _billentyuk() {
    const gepel = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) || e.target?.isContentEditable;
    this._le = e => {
      if (this.J.mod !== 'jatek' || gepel(e) || e.repeat) return;
      if (e.code === 'KeyM' && !e.ctrlKey && !e.metaKey) this.nemit();
      else if (e.code === 'KeyT' && e.shiftKey) this.pttMod();
      else if (e.code === 'KeyT' && this.ptt) { this.pttLe = true; this._sav(); }
    };
    this._fel = e => { if (e.code === 'KeyT' && this.pttLe) { this.pttLe = false; this._sav(); } };
    this._blur = () => { if (this.pttLe) { this.pttLe = false; this._sav(); } };
    addEventListener('keydown', this._le); addEventListener('keyup', this._fel); addEventListener('blur', this._blur);
  }

  // ------------------------------------------------------------ lebontás
  _zarPeer(id, p) {
    clearTimeout(p.ujraT);
    try { p.pc.close(); } catch { /* */ }
    for (const n of [p.src, p.an, p.szuro, p.gain, p.anKi, p.panner]) try { n?.disconnect(); } catch { /* */ }
    if (p.audio) { p.audio.srcObject = null; }
    if (p.jelzo) this.J.cimkeTorol?.(p.jelzo);
    if (this.peerek.get(id) === p) this.peerek.delete(id);
    this._rajz();
  }
  lebont() {
    this._zarva = true;
    this.le?.();
    for (const [id, p] of [...this.peerek]) this._zarPeer(id, p);
    removeEventListener('keydown', this._le); removeEventListener('keyup', this._fel); removeEventListener('blur', this._blur);
    try { this._mikSrc?.disconnect(); this._ki?.disconnect(); } catch { /* */ }
    this.mik?.getTracks().forEach(t => t.stop()); _mikIgeret = null;
    this.el?.remove();
  }

  /** Tesztkampó / mérés: a kapcsolatok és a hangszintek. */
  allapot() {
    return {
      mik: this.mikAllapot, nemitva: this.nemitva, ptt: this.ptt, ad: this.ad, enBeszel: this.enBeszel, stat: this.stat,
      peerek: [...this.peerek.values()].map(p => {
        let rmsKi = null, rmsBe = null;   // ugyanabban a pillanatban, ugyanakkora ablakkal: az arányuk = a lánc erősítése
        if (p.anKi) { p.anKi.getFloatTimeDomainData(p.bufKi); rmsKi = rms(p.bufKi); p.an.getFloatTimeDomainData(p.buf); rmsBe = rms(p.buf); }
        return { id: p.id, ajanlo: p.ajanlo, kapcsolat: p.pc.connectionState, ice: p.pc.iceConnectionState, hang: !!p.src,
          tav: p.tav == null ? null : +p.tav.toFixed(2), falak: p.falak, g: +(p.g || 0).toFixed(4), forras: rmsBe ?? p.szint ?? null, ki: rmsKi,
          beszel: p.beszel, jelzo: !!p.jelzo?.text, szuro: p.szuro ? Math.round(p.szuro.frequency.value) : null };
      }),
    };
  }
}

function rms(b) { let s = 0; for (let i = 0; i < b.length; i++) s += b[i] * b[i]; return Math.sqrt(s / b.length); }

export { HANG_JEL };
