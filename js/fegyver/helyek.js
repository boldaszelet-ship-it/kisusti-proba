// Kisüsti — a fegyverek helyei a világban (2026-11-28, FEGYVEREK.md):
//   · Zsuzsi a pajta hátsó falán, két fogason (E: leveszed; 10 patron és egy 1994-ben lejárt engedély mellé)
//   · célba lövő deszka a pajta mögött, öt üres üveggel (naponta újra kirakva)
//   · a gazdabolt mellett egy láda „VADÁSZ · HORGÁSZ” táblával: a pult alatti kínálat (DOM-panel, készpénz)
// Az interakció kind:'sajat' — az interakcio.js a userData.felirat() / userData.e() függvényt hívja.
//
//   fg.helyek = new Helyek(J, fg); fg.palya = fg.helyek   (a Fegyverek.update hívja az update-jét)
//   .zsuzsiFel()  .boltNyit()  .boltZar()  .vesz(i)  .billentyu(code)  .uvegekUjra()
import * as THREE from 'three';
import { EPITOK } from './modellek.js';
import { FEGYVEREK, LOSZER, KINALAT, SZ } from './adat.js';
import { vaszon } from '../../models/jarmuvek/alap.js';
import { utana } from '../ui/elemek.js';

/** A helyek (x, z; a Zsuzsinál a harmadik szám a pajta padlója fölötti magasság). */
export const HELY = { zsuzsi: [9.6, -9.5, 1.45], celtabla: [7.2, -17.5], bolt: [207.4, 35.15] };   // a láda a gazdabolt homlokzata előtt, az ajtó mellett (falu.js: a bolt 204, 38.4, a fal z≈35,8)
const ft = n => `${Math.round(n).toLocaleString('hu-HU').replace(/ /g, ' ')} Ft`;
const fa = new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.92 });
const faSot = new THREE.MeshStandardMaterial({ color: 0x4a3220, roughness: 0.95 });

export class Helyek {
  constructor(J, fg) {
    this.J = J; this.fg = fg; this.uvegek = []; this._nap = null; this.boltNyitva = false;
    this._zsuzsi(); this._celtabla(); this._bolt();
  }
  _celpont(obj, kind, felirat, e) {
    obj.userData = { kind, felirat, e }; obj.traverse(o => { if (o !== obj) o.userData.root = obj; });
    this.J.scene.add(obj); this.J.celok.push(obj);
  }
  // ---------------------------------------------------------------- Zsuzsi a pajtában
  _zsuzsi() {
    const J = this.J, [x, z, h] = HELY.zsuzsi, y0 = J.V.tanya?.pajtaY ?? J.V.talaj(x, z);
    const g = new THREE.Group(); g.name = 'fegyver:zsuzsi-fogas';
    g.position.set(x, y0 + h, z);
    const m = EPITOK.fg_zsuzsi(); m.rotation.set(0, Math.PI / 2, 0); g.add(m);   // a cső a +x felé, a falon fekve
    for (const dx of [-0.32, 0.3]) {   // két fa fogas a falban
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.16), faSot); f.position.set(dx, -0.045, -0.04); g.add(f);
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.03), faSot); c.position.set(dx, -0.01, 0.03); g.add(c);
    }
    const doboz = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.1), new THREE.MeshStandardMaterial({ color: 0x9a2b1c, roughness: 0.8 }));
    doboz.position.set(0.05, -0.62, 0.02); g.add(doboz);   // a patronos doboz a polcon alatta
    const polc = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.03, 0.2), fa); polc.position.set(0, -0.67, 0); g.add(polc);
    // láthatatlan találati doboz: a vékony csövet és a fogast könnyű legyen „megnézni” (E)
    const hit = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 0.35), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(0, -0.3, 0); hit.name = 'fegyver:zsuzsi-hit'; g.add(hit);
    this.zsuzsiObj = g;
    this._celpont(g, 'sajat', () => (this.fg.A.zsuzsi ? '' : 'E – leveszed: Zsuzsi, nagyapa duplacsövűje'), () => this.zsuzsiFel());
    g.visible = !this.fg.A.zsuzsi;
  }
  zsuzsiFel() {
    const A = this.fg.A; if (A.zsuzsi) return false;
    A.zsuzsi = true; this.fg.ad('fg_zsuzsi', { patron: 10 });
    this.zsuzsiObj.visible = false;
    this.J.uzen?.(SZ.zsuzsiFel);
    this.J.hang?.play?.('ui_click', { vol: 0.5, pitch: 0.7 });
    this.J.v5k?.frissit?.();
    const v5 = this.J.ui?.v5; if (!(v5?.kezbe?.('fg_zsuzsi'))) this.fg.kezek.kezbe('fg_zsuzsi');
    this.J.T?.esemeny?.({ type: 'fegyverFel', fegyver: 'fg_zsuzsi' });
    return true;
  }
  // ---------------------------------------------------------------- célba lövő deszka
  _celtabla() {
    const J = this.J, [x, z] = HELY.celtabla, y = J.V.talaj(x, z);
    const g = new THREE.Group(); g.name = 'fegyver:celtabla'; g.position.set(x, y, z); g.rotation.y = 0;
    for (const dx of [-0.85, 0.85]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.0, 0.09), faSot); l.position.set(dx, 0.5, 0); g.add(l); }
    const d = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.05, 0.28), fa); d.position.y = 1.0; g.add(d);
    // szalmabála-háttér (golyófogó): a sárga bálán a sötét üvegek messziről is olvashatók
    const szalma = new THREE.MeshStandardMaterial({ color: 0xd9b45a, roughness: 1 });
    for (const [bx, by] of [[-0.62, 0.45], [0.62, 0.45], [0, 1.35]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 0.8), szalma); b.position.set(bx, by, -0.75); b.rotation.y = (bx || 0.3) * 0.08; b.castShadow = b.receiveShadow = true; g.add(b);
    }
    for (const o of g.children) o.castShadow = true;
    J.scene.add(g); this.tabla = g;
    const szinek = [0x2f8a3a, 0xa8641c, 0xcfe6d8, 0x2a6a2e, 0x2a64a8];
    for (let i = 0; i < 5; i++) {
      const szin = szinek[i], M = new THREE.MeshStandardMaterial({ color: szin, roughness: 0.15, metalness: 0.05, transparent: true, opacity: 0.82 });
      const u = new THREE.Group(); u.name = 'fegyver:uveg' + i;
      const test = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.19, 12), M); test.position.y = 0.095; u.add(test);
      const nyak = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.03, 0.09, 10), M); nyak.position.y = 0.235; u.add(nyak);
      u.position.set(-0.72 + i * 0.36, 1.025, 0); u.scale.setScalar(1.35); g.add(u);
      const c = this.fg.celpontAdd({ obj: u, r: 0.095, h: 0.38, fajta: 'uveg', nev: 'üveg', szin });
      this.uvegek.push(c);
    }
  }
  /** Minden üveg vissza a deszkára (új nap, vagy próbához). */
  uvegekUjra() { for (const c of this.uvegek) { c.halott = false; c.obj.visible = true; } }
  // ---------------------------------------------------------------- a gazdabolt pult alatti kínálata
  _bolt() {
    const J = this.J, [x, z] = HELY.bolt, y = J.V.talaj(x, z);
    const g = new THREE.Group(); g.name = 'fegyver:bolt-lada'; g.position.set(x, y, z); g.rotation.y = 0;   // a tábla az utca (−z) felé
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.62, 0.55), fa); l.position.y = 0.31; g.add(l);
    const fedel = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.05, 0.59), faSot); fedel.position.y = 0.645; g.add(fedel);
    const tex = vaszon(512, 128, (c, w, h) => {
      c.fillStyle = '#e9e2c8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#5a2a18'; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10);
      c.fillStyle = '#5a2a18'; c.font = 'bold 58px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('VADÁSZ · HORGÁSZ', w / 2, h / 2 + 4);
    });
    const t = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.215), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
    t.position.set(0, 0.36, -0.281); t.rotation.y = Math.PI; g.add(t);
    this.boltObj = g;
    this._celpont(g, 'sajat', () => 'E – a pult alól: fegyver és lőszer', () => this.boltNyit());
  }
  _nap0() { try { return this.J.E?.day?.() ?? this.J.S?.day ?? 1; } catch { return 1; } }
  boltNyit() {
    if (this.boltNyitva) return true;
    let el = document.getElementById('fgbolt');
    if (!el) {
      el = document.createElement('div'); el.id = 'fgbolt'; document.body.appendChild(el);
      const st = document.createElement('style'); st.textContent = `
#fgbolt{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(560px,92vw);background:#1f1a14ee;color:#efe6cf;border:2px solid #8a6a3a;border-radius:10px;padding:18px 20px;font:15px/1.35 Georgia,serif;z-index:60;display:none;box-shadow:0 10px 40px #000a}
#fgbolt.be{display:block}#fgbolt h3{margin:0 0 4px;letter-spacing:.12em;font-size:17px;color:#f2c86a}#fgbolt .b-al{opacity:.7;font-size:13px;margin-bottom:10px}
#fgbolt button{display:grid;grid-template-columns:28px 1fr auto;gap:10px;align-items:center;width:100%;text-align:left;background:#2c251c;color:inherit;border:1px solid #5a4a30;border-radius:6px;padding:8px 10px;margin:5px 0;font:inherit;cursor:pointer}
#fgbolt button:hover:not([disabled]){background:#3a3024;border-color:#c89a4a}#fgbolt button[disabled]{opacity:.45;cursor:default}#fgbolt b{color:#f2c86a}#fgbolt small{opacity:.8;white-space:nowrap}
#fgbolt .p-zseb{margin-top:8px;font-size:13px;opacity:.8}`;
      document.head.appendChild(st);
      el.onclick = e => { const b = e.target.closest('button[data-i]'); if (b && !b.disabled) this.vesz(+b.dataset.i); };
    }
    this.boltEl = el; this.boltNyitva = true; this.fg.boltNyitva = true;
    this._boltRajzol();
    el.classList.add('be');
    this.J.menuNyitva?.(true);
    return true;
  }
  _boltSorok() {
    const A = this.fg.A, nap = this._nap0();
    return KINALAT.map((k, i) => {
      if (k.id) {
        const F = FEGYVEREK[k.id], van = !!A.van[k.id], korai = k.napTol && nap < k.napTol;
        return { i, k, nev: F.nev, ar: k.ar, tilt: van || korai, megj: van ? 'már nálad' : korai ? 'holnapra hozza be a sógor' : ft(k.ar), szoveg: k.szoveg };
      }
      const L = LOSZER[k.loszer];
      return { i, k, nev: `${L.nev} × ${L.csomag}`, ar: L.ar, tilt: false, megj: `${ft(L.ar)} · van ${A.loszer[k.loszer] || 0}`, szoveg: k.szoveg };
    });
  }
  _boltRajzol() {
    const sor = this._boltSorok(); this._sor = sor;
    let zseb = ''; try { zseb = ft(this.J.S?.money ?? this.J.E?.core?.money ?? 0); } catch { /* */ }
    this.boltEl.innerHTML = `<h3>VADÁSZ · HORGÁSZ · a pult alól</h3><div class="b-al">Számbillentyű vagy kattintás. Esc vagy E: mégse. Csak készpénz, blokk nincs.</div>` +
      sor.map(s => `<button data-i="${s.i}" ${s.tilt ? 'disabled' : ''}><b>${s.i + 1}</b><span>${s.nev}<br><small>${s.szoveg}</small></span><small>${s.megj}</small></button>`).join('') +
      `<div class="p-zseb">Zsebedben: ${zseb}</div>`;
  }
  boltZar() {
    if (!this.boltNyitva) return;
    this.boltEl?.classList.remove('be'); this.boltNyitva = false; this.fg.boltNyitva = false;
    this.J.menuNyitva?.(false);
  }
  vesz(i) {
    const J = this.J, s = this._sor?.find(x => x.i === i); if (!s || s.tilt) return false;
    // készpénzből (zseb + dunyha); a coop-kliensen a gazda szimulációja fizet (payFare: ugyanaz a kp-levonás)
    const r0 = typeof J.E?._fizet === 'function' ? { ok: J.E._fizet(s.ar, 'kp') } : J.E?.payFare?.(s.ar);
    utana(r0, r => {
      if (!r?.ok) { J.uzen?.(`${ft(s.ar)} kell. Nincs ennyi a zsebedben.`, true); return; }
      if (s.k.id) { this.fg.ad(s.k.id, s.k.plusz || {}); J.v5k?.frissit?.(); }
      else this.fg.A.loszer[s.k.loszer] = (this.fg.A.loszer[s.k.loszer] || 0) + LOSZER[s.k.loszer].csomag;
      this.fg.stat.vett = (this.fg.stat.vett || 0) + 1;
      J.hang?.play?.('penz_erme', { vol: 0.6 });
      J.uzen?.(s.k.id ? `${s.nev}: a tiéd. Papírba csomagolva adja át.` : `${s.nev}: a zsebedben.`);
      J.S = J.E?.state ?? J.S;
      if (this.boltNyitva) this._boltRajzol();
    });
    return true;
  }
  billentyu(code) {
    if (!this.boltNyitva) return false;
    if (code === 'Escape' || code === 'KeyE') { this.boltZar(); return true; }
    const d = /^(Digit|Numpad)([1-9])$/.exec(code);
    if (d) { this.vesz(+d[2] - 1); return true; }
    return false;
  }
  // ---------------------------------------------------------------- fő hurok
  update() {
    const nap = this._nap0();
    if (this._nap !== nap) { if (this._nap != null) this.uvegekUjra(); this._nap = nap; }
    if (this.zsuzsiObj) this.zsuzsiObj.visible = !this.fg.A.zsuzsi;
  }
}
