// Kisüsti — v8 (TERV-v8): rendezett átvezető a futó világban. A kamera kulcskockákon megy (ease-in-out, `vagas`:
// kemény vágás), szélesvásznú csík, felirat a beszélő nevével; a szereplőket és a díszletet a hívó mozgatja az
// `esemeny` sávon át (cb(e)). A játék (J.mod === 'jatek') közben fut: a sim, a járőrök és a hang élnek, a játékos
// zárolva van, és a kamerát a fő hurok legvégén (Tortenet.step) írjuk felül, a rajzolás előtt.
// Átugrás: a Space nyomva tartása 1 mp-ig (mint az intróban); Enter: a felirat továbbléptetése nem kell (időzített).
import { easeInOut, q, sor, sorKi, sorCsend } from './kozos.js';

const ATUGRAS_MP = 1.0;

export class Atvezeto {
  constructor(J) {
    this.J = J; this.fut = null;
    addEventListener('keydown', e => {
      if (!this.fut) return;
      if (e.code === 'Space' || e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (this.fut.tartas == null && !e.repeat) this.fut.tartas = performance.now(); q('.tt-atugras').classList.add('be'); }
    }, true);
    addEventListener('keyup', e => {
      if (!this.fut) return;
      if (e.code === 'Space' || e.code === 'Escape') { this.fut.tartas = null; q('.tt-atugras .t').style.strokeDashoffset = '75.4'; }
    }, true);
  }

  /** def: {hossz, kamera:[{t,pos,nez,fov,vagas}], sorok:[{t,ig,ki,szoveg,anim}], esemeny:[{t,mit,...}], cim:[{t,ig,szoveg}]}
   *  o.esemeny(e): a díszlet mozgatása; o.beszel(ki, anim|null, be): a figura gesztusa; o.vege(atugorva). */
  indit(def, o = {}) {
    if (this.fut) return false;
    const J = this.J;
    this.fut = { def, o, t: 0, ki: -1, si: 0, ei: 0, ci: 0, akt: null, cim: null, tartas: null };
    J.zar(true); J.simAll = !J.coop;   // a sim órája áll (közös játékban nem: az idő mindenkié)
    this._takar(def.takar, o.sajat || []);
    if (J.ui?.el) J.ui.el.style.display = 'none';
    this.kezek = J.kezek?.g?.visible; if (J.kezek?.g) J.kezek.g.visible = false;
    document.body.classList.add('tt-atvezeto');
    this.fov0 = J.camera.fov;
    sorKi();
    q('.tt-atugras').classList.add('be'); setTimeout(() => { if (this.fut && this.fut.tartas == null) q('.tt-atugras').classList.remove('be'); }, 3500);
    this.lep(0);
    return true;
  }

  /** Egy lépés (valós mp); a Tortenet.step hívja a fő hurok végén. */
  lep(dt) {
    const F = this.fut; if (!F) return;
    const D = F.def;
    F.t += dt;
    if (F.tartas != null) {
      const a = Math.min(1, (performance.now() - F.tartas) / 1000 / ATUGRAS_MP);
      q('.tt-atugras .t').style.strokeDashoffset = String(75.4 * (1 - a));
      if (a >= 1) { this.vege(true); return; }
    }
    // események (díszlet) — átugráskor a maradék is lefut, hogy a világ a végállapotba kerüljön
    while (F.ei < (D.esemeny?.length || 0) && D.esemeny[F.ei].t <= F.t) F.o.esemeny?.(D.esemeny[F.ei++]);
    // feliratok
    const S = D.sorok || [];
    while (F.si < S.length && S[F.si].t <= F.t) {
      const s = S[F.si++];
      if (F.akt) F.o.beszel?.(F.akt.ki, null, false);
      F.akt = s; sor(s.ki, s.szoveg); F.o.beszel?.(s.ki, s.anim || null, true);
    }
    if (F.akt && F.t >= F.akt.ig) { F.o.beszel?.(F.akt.ki, null, false); F.akt = null; sorKi(); }
    // cím
    const C = D.cim || [];
    while (F.ci < C.length && C[F.ci].t <= F.t) { F.cim = C[F.ci++]; const el = q('.tt-cim'); el.textContent = F.cim.szoveg; el.classList.add('be'); }
    if (F.cim && F.t >= F.cim.ig) { q('.tt-cim').classList.remove('be'); F.cim = null; }
    this._takarLep();
    this._kamera(F.t);
    if (F.t >= D.hossz) this.vege(false);
  }

  _kamera(t) {
    const J = this.J, K = this.fut.def.kamera, cam = J.camera;
    let i = 0; while (i < K.length - 1 && K[i + 1].t <= t) i++;
    const a = K[i], b = K[i + 1];
    const megy = b && !b.vagas;
    const u = megy ? easeInOut(Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t)))) : 0;
    const B = megy ? b : a, L = (x, y) => x + (y - x) * u;
    const x = L(a.pos[0], B.pos[0]), z = L(a.pos[2], B.pos[2]);
    // a kamera magassága a talaj fölött értendő (domborzat): a pos[1] a talajhoz adódik
    const ty = J.V.talaj(x, z);
    cam.position.set(x, ty + L(a.pos[1], B.pos[1]), z);
    const nx = L(a.nez[0], B.nez[0]), nz = L(a.nez[2], B.nez[2]);
    cam.lookAt(nx, J.V.talaj(nx, nz) + L(a.nez[1], B.nez[1]), nz);
    const fa = a.fov ?? 50, fb = B.fov ?? fa, fov = L(fa, fb);
    if (Math.abs(cam.fov - fov) > 1e-3) { cam.fov = fov; cam.updateProjectionMatrix(); }
    if (i !== this.fut.ki) { this.fut.ki = i; J.V.lodMost?.(cam.position); }
  }

  /** A kép közeléből ideiglenesen eltűnik, ami nem a jelenet része: parkoló jármű, járókelő, vevő, állat.
   *  t: {pos:[x,z], r}; sajat: a jelenet saját objektumai (ezek maradnak). */
  _takar(t, sajat) {
    this.rejtett = new Set(); this.kihagy = new Set(sajat); this.takarT = t || null;
    this._takarLep();
  }
  /** Képkockánként: a világ (LOD, faluélet, forgalom) maga is állítja a láthatóságot, ezért minden kockán újra. */
  _takarLep() {
    const t = this.takarT; if (!t) return;
    const J = this.J, [cx, cz] = t.pos, r = t.r ?? 18, vez = J.jarmuvek?.vezet?.obj;
    const kozel = o => Math.hypot(o.position.x - cx, o.position.z - cz) <= r;
    const rejt = o => { if (!o || this.kihagy.has(o) || o === vez || !kozel(o)) return; o.visible = false; this.rejtett.add(o); };
    for (const o of J.scene.children) {
      const n = o.name || '';
      if (n.startsWith('jarmu:') || n.startsWith('elet:') || n.startsWith('szereplo:') || n.startsWith('allat:') || (o.userData?.mixer && n !== 'jatekos:test')) rejt(o);
    }
    for (const n of J.npc?.lista || []) rejt(n.obj);
  }
  /** Saját objektum (a díszlet egy eseménynél születik): nem takarjuk. */
  sajat(o) { if (!o || !this.kihagy) return; this.kihagy.add(o); if (this.rejtett?.delete(o)) o.visible = true; }
  _mutat() { for (const o of this.rejtett || []) o.visible = true; this.rejtett = new Set(); this.takarT = null; }

  vege(atugorva = false) {
    const F = this.fut; if (!F) return;
    const J = this.J, D = F.def;
    // átugrás: a hátralévő díszlet-események lefutnak (a világ a végállapotba)
    while (F.ei < (D.esemeny?.length || 0)) F.o.esemeny?.({ ...D.esemeny[F.ei++], atugorva: true });
    if (F.akt) F.o.beszel?.(F.akt.ki, null, false);
    this.fut = null;
    sorKi(); sorCsend(); q('.tt-cim').classList.remove('be'); q('.tt-atugras').classList.remove('be');
    document.body.classList.remove('tt-atvezeto');
    if (J.ui?.el) J.ui.el.style.display = '';
    if (J.kezek?.g) J.kezek.g.visible = this.kezek ?? true;
    J.camera.fov = this.fov0; J.camera.updateProjectionMatrix();
    J.zar(false); J.simAll = false;
    this._mutat();
    J.bemenet?.keys?.clear?.();
    F.o.vege?.(atugorva);
  }
}
