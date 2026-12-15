// Főmenü-zene: „Porta-keringő" (Suno, a tulajdonos Pro-fiókja; jóváhagyva 2026-11-18, zene/suno/00-fomenu.md).
// Önálló modul: a jatek.js-hez és a hang.js-hez nem nyúl. A menü láthatóságát figyeli (#start, #alkoto),
// és amíg a menü vagy a karakteralkotó látszik, hurokban szól; játékba lépéskor lehalkul és leáll.
// A hurok mintapontos (AudioBufferSourceNode, loopEnd = a vágott hossz), a varratot a tools/hurok_vago.py méri.
// Kikapcsolás próbához: ?menuzene=0. Hangerő: a játék beállításának „Hangerő" értéke (localStorage).

const FAJL = new URL('../zene/fomenu.ogg', import.meta.url).href;
const HUROK_MP = 1392151 / 44100;     // a vágott hurok pontos hossza (31,568 mp); a kódolás utáni párnázást levágja
const SZINT = 0.6;                    // a teljes hangerőhöz képest (a hurok −18 LUFS-re szintezve)
const BE_MP = 1.8, KI_MP = 1.2;

const ki = new URLSearchParams(location.search).get('menuzene') === '0';
const $ = id => document.getElementById(id);

function hangero() {
  try { const b = JSON.parse(localStorage.getItem('kisusti.beallitasok') || '{}'); return typeof b.hangero === 'number' ? b.hangero : 0.8; }
  catch (e) { return 0.8; }
}

function menuLatszik() {
  const s = $('start'), a = $('alkoto');
  return (s && !s.classList.contains('ki') && s.style.display !== 'none') || (a && !a.hidden);
}

let ctx = null, gain = null, buf = null, src = null, szol = false;

async function betolt() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  gain = ctx.createGain();
  gain.gain.value = 0;
  gain.connect(ctx.destination);
  const r = await fetch(FAJL);
  buf = await ctx.decodeAudioData(await r.arrayBuffer());
  igazit();
}

function indit() {
  if (!buf || szol) return;
  src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  src.loopStart = 0;
  src.loopEnd = Math.min(HUROK_MP, buf.duration);
  src.connect(gain);
  src.start();
  const t = ctx.currentTime;
  gain.gain.cancelScheduledValues(t);
  gain.gain.setValueAtTime(gain.gain.value, t);
  gain.gain.linearRampToValueAtTime(SZINT * hangero(), t + BE_MP);
  szol = true;
}

function leall() {
  if (!szol) return;
  szol = false;
  const t = ctx.currentTime, s = src;
  gain.gain.cancelScheduledValues(t);
  gain.gain.setValueAtTime(gain.gain.value, t);
  gain.gain.linearRampToValueAtTime(0, t + KI_MP);
  s.stop(t + KI_MP + 0.05);
  src = null;
}

// ── reggeli nyitány (2026-11-22, „a játék eleje olyan üres”): az új játék első reggelén, amikor az intró átadja a kamerát,
// a jóváhagyott Porta-keringő hurokja kétszer, csendesebben és tompítva (mintha a házból szólna) végigszól, a végén lassan elhal.
// A környezeti hang (madárkórus, kakas) alatta megmarad. Új nem indul, amíg ez szól; a menü vagy a szünet leállítja.
const REGGEL_SZINT = 0.55, REGGEL_BE = 4, REGGEL_KI = 9, REGGEL_SZURO = 3800, REGGEL_KOR = 2;   // a hurok kétszer (~63 mp)
let rsrc = null, rgain = null;
function reggel() {
  if (ki || !ctx || !buf || rsrc || szol) return false;
  if (ctx.state === 'suspended') ctx.resume();
  const t = ctx.currentTime + 0.05, hurok = Math.min(HUROK_MP, buf.duration), hossz = hurok * REGGEL_KOR;
  rgain = ctx.createGain(); rgain.gain.value = 0;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = REGGEL_SZURO; lp.Q.value = 0.5;
  rsrc = ctx.createBufferSource(); rsrc.buffer = buf; rsrc.loop = true; rsrc.loopStart = 0; rsrc.loopEnd = hurok;
  rsrc.connect(lp); lp.connect(rgain); rgain.connect(ctx.destination);
  const v = REGGEL_SZINT * hangero();
  rgain.gain.setValueAtTime(0, t);
  rgain.gain.linearRampToValueAtTime(v, t + REGGEL_BE);
  rgain.gain.setValueAtTime(v, t + hossz - REGGEL_KI);
  rgain.gain.linearRampToValueAtTime(0, t + hossz);
  rsrc.start(t); rsrc.stop(t + hossz + 0.05);
  const s = rsrc; s.onended = () => { if (rsrc === s) { rsrc = null; rgain = null; } };
  return true;
}
function reggelLeall(mp = 1.5) {
  if (!rsrc) return;
  const t = ctx.currentTime, s = rsrc, g = rgain;
  g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + mp);
  s.stop(t + mp + 0.05); rsrc = null; rgain = null;
}

function igazit() {
  if (!ctx || !buf) return;
  if (rsrc && (menuLatszik() || document.hidden)) reggelLeall(0.8);
  const kell = menuLatszik() && !document.hidden;
  if (kell && ctx.state === 'suspended') return;    // az első kattintás/billentyű oldja fel (böngésző-szabály)
  if (kell) indit(); else leall();
}

function felold() {
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume().then(igazit);
  else igazit();
}

if (!ki) {
  betolt().catch(e => console.warn('menüzene: nem tölthető', e));
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) addEventListener(ev, felold, { capture: true, passive: true });
  document.addEventListener('visibilitychange', igazit);
  const figyel = () => {
    const mo = new MutationObserver(igazit);
    for (const id of ['start', 'alkoto']) { const el = $(id); if (el) mo.observe(el, { attributes: true, attributeFilter: ['class', 'hidden', 'style'] }); }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', figyel); else figyel();
  // a játék beállításában állított hangerőt kövesse menü közben is
  addEventListener('storage', () => { if (szol) gain.gain.setTargetAtTime(SZINT * hangero(), ctx.currentTime, 0.2); });
  window.__menuzene = { allapot: () => ({ ctx: ctx?.state, betoltve: !!buf, szol, reggel: !!rsrc, hossz: buf?.duration, hurok: HUROK_MP, gain: gain?.gain.value }), reggel, reggelLeall };
}
