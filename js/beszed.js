// Kisüsti — előre generált beszéd (szinkron, 2026-11-28). Minden kimondott sor (beszélő NPC-k, a falu párjai, a történet
// jelenetei és küldetései, a vevők, a járókelők kiáltásai, a rádió) a ház saját, helyben futó TTS-éből készül
// (Supertonic-3, tools/hang_tts.py), fájlként: game/audio/beszed/<kulcs>.ogg. Jegyzék: game/audio/beszed/jegyzek.json
// ({kulcs: hossz_mp}, ~40 KB, az első híváskor egyszer töltődik). A hangfájl LUSTÁN töltődik: csak amikor a sor szól
// (vagy előtöltéskor, pl. a rádió következő elemére), és dekódolva gyorsítótárban marad. A kulcs a szereplő és a KIÍRT
// sor szövege, így az átírt sorhoz új fájl kell; amihez nincs fájl, az néma marad (a felirat igen).
// Gépi hang (D-hq-20261006-01, OpenRAIL-M): a kiadott játékban jelölendő — a stáblistában / a leírásban.
//
//   import { Beszed, beszedKulcs } from './beszed.js';
//   const B = new Beszed(hang);  B.mond(szerep, szoveg, {vol, csatorna, utana, dest}) → {stop()} | null;  B.stop(csatorna)
//   (utana: a sor végén hívódik, ha nem állították le — így szólnak egymás után a részek)
//   B.hossz(szerep, szoveg) → mp | 0 (a jegyzékből; a felirat ennyi ideig marad)
//   Beszed.kozos: az első példány (a történeti réteg és a rádió ezen át szól, ugyanazzal a gyorsítótárral)

export function beszedKulcs(szerep, szoveg) {
  // FNV-1a 32 bit az UTF-16 kódegységeken; a Python-oldal (tools/hang_tts.py) ugyanezt a node-os kigyűjtőből kapja
  const s = szerep + '|' + String(szoveg).trim();
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return szerep + '_' + (h >>> 0).toString(16).padStart(8, '0');
}

const DIR = typeof location !== 'undefined' ? new URL('../audio/beszed/', import.meta.url).href : '';

// a jegyzék egyszer töltődik, minden példány ugyanazt látja
let JEGYZEK = null, JP = null;
export function beszedJegyzek() {
  if (!JP) JP = typeof fetch === 'function' && DIR
    ? fetch(DIR + 'jegyzek.json').then(r => r.ok ? r.json() : {}).then(j => (JEGYZEK = j), () => (JEGYZEK = {}))
    : Promise.resolve(JEGYZEK = {});
  return JP;
}
export const jegyzekMost = () => JEGYZEK;
const BUF = new Map();   // kulcs → Promise<AudioBuffer|null> (közös gyorsítótár)
export const beszedStat = { betoltott: 0, kb: 0, hiba: 0 };

/** A sor mondatokra bontva, ha egészben nincs hozzá fájl, de részenként igen (pl. „Tizenkétezer.” + a farok). */
function reszek(szerep, szoveg) {
  const J = JEGYZEK; if (!J) return null;
  const s = String(szoveg).trim();
  if (J[beszedKulcs(szerep, s)]) return [s];
  const m = s.split(/(?<=[.!?…])\s+/); if (m.length < 2) return null;
  for (let i = 1; i < m.length; i++) {        // az első vágás, amelynél az eleje fájl, a maradék (rekurzívan) is az
    const eleje = m.slice(0, i).join(' '), maradek = reszek(szerep, m.slice(i).join(' '));
    if (J[beszedKulcs(szerep, eleje)] && maradek) return [eleje, ...maradek];
  }
  return null;
}

export class Beszed {
  constructor(hang, o = {}) {
    this.H = hang; this._szol = new Map();
    this._jP = beszedJegyzek();
    if (!Beszed.kozos && o.kozos !== false) Beszed.kozos = this;
  }
  get jegyzek() { return JEGYZEK; }
  /** Van-e hangfájl ehhez a sorhoz (egészben vagy mondatonként; a jegyzék betöltése után). */
  van(szerep, szoveg) { return !!reszek(szerep, szoveg); }
  /** A sor hossza másodpercben (a részek közti levegővel), 0, ha nincs hangja. */
  hossz(szerep, szoveg) {
    const R = reszek(szerep, szoveg); if (!R) return 0;
    return R.reduce((a, s) => a + JEGYZEK[beszedKulcs(szerep, s)], 0) + (R.length - 1) * 0.25;
  }
  puffer(k) {
    let p = BUF.get(k); if (p) return p;
    const c = this.H?.ctx; if (!c) return Promise.resolve(null);
    p = fetch(DIR + k + '.ogg').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(ab => { beszedStat.kb += ab.byteLength / 1024; return new Promise((ok, no) => c.decodeAudioData(ab, ok, no)); })
      .then(b => { beszedStat.betoltott++; return b; })
      .catch(e => { beszedStat.hiba++; console.warn('[beszed] nem tölthető:', k, e?.message || e); return null; });
    BUF.set(k, p); return p;
  }
  /** Előtöltés (pl. párbeszéd megnyitásakor a következő sorokra). */
  elore(szerep, szovegek) {
    if (!this.H?.ctx || !JEGYZEK) return;
    for (const s of szovegek) for (const r of reszek(szerep, s) || []) this.puffer(beszedKulcs(szerep, r));
  }
  stop(csatorna = 'npc') {
    const x = this._szol.get(csatorna); if (!x) return;
    this._szol.delete(csatorna); x.stop();
  }
  /** A sor lejátszása, ha van hozzá fájl. A csatornán egyszerre egy sor szól: az új elnémítja az előzőt. */
  mond(szerep, szoveg, o = {}) {
    const H = this.H, csatorna = o.csatorna || 'npc';
    this.stop(csatorna);
    if (!H?.ctx || H.ctx.state !== 'running' || !JEGYZEK) return null;
    const R = reszek(szerep, szoveg); if (!R) return null;
    const c = H.ctx, g = c.createGain(); g.gain.value = o.vol ?? 1; g.connect(o.dest || H.sfxBus || c.destination);
    let src = null, ki = false;
    const h = { stop: () => { ki = true; if (src) { try { g.gain.setTargetAtTime(0, c.currentTime, 0.03); src.stop(c.currentTime + 0.12); } catch (e) { /* már leállt */ } } } };
    this._szol.set(csatorna, h);
    const kulcsok = R.map(s => beszedKulcs(szerep, s));
    kulcsok.forEach(k => this.puffer(k));
    const resz = i => this.puffer(kulcsok[i]).then(buf => {
      if (ki) return;
      if (!buf) return i + 1 < kulcsok.length ? resz(i + 1) : vege();
      src = c.createBufferSource(); src.buffer = buf; src.connect(g); src.start();
      src.onended = () => { if (ki) return; if (i + 1 < kulcsok.length) setTimeout(() => resz(i + 1), 250); else vege(); };
    });
    const vege = () => {
      try { g.disconnect(); } catch (e) { /* kész */ }
      if (this._szol.get(csatorna) === h) this._szol.delete(csatorna);
      if (!ki && o.utana) setTimeout(o.utana, 250);   // a következő rész (kis levegővétel után)
    };
    resz(0);
    return h;
  }
  /** Szól-e most valami ezen a csatornán. */
  szol(csatorna = 'npc') { return this._szol.has(csatorna); }
}
Beszed.kozos = null;
