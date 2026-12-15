// Kisüsti UI — minitérkép (jobb lent, kör alakú, a nézés iránya felfelé). A pálya felülnézete egyszer, a felületi
// raszterből (út, udvar, szántó, szőlő, erdő, víz) és a domborzat árnyalásából készül, a betöltés után darabokban, hogy ne
// akadjon a játék. Rá kerülnek: épületek, a saját ingatlanok, a vállalt és új rendelések, a szállítmányok, a pénzügyőr
// fehér autója, és a mostani cél (küldetés vagy nagyapa cetlije) — ha kívül esik, a kör peremén, távolsággal.
import { BOUNDS, PROPERTIES } from '../../data/regions.js';

const M_PX = 1.5;   // a felülnézet felbontása: méter / képpont
// felületi kód → szín (js/vilag/adat.js F): fű, aszfalt, régi aszfalt, földút, padka, szántó, tarló, kukorica, udvar, burkolat,
// szőlő, rét, meder, beton, erdő, kert, sínek, lucerna, gazos, kaszált
const SZIN = {
  0: [86, 116, 62], 1: [214, 208, 192], 2: [196, 188, 168], 3: [176, 150, 104], 4: [150, 136, 100], 5: [122, 104, 72], 6: [156, 140, 86],
  7: [104, 120, 58], 8: [150, 140, 116], 9: [170, 162, 144], 10: [104, 92, 104], 11: [98, 126, 66], 12: [70, 112, 140], 13: [160, 158, 150],
  14: [52, 80, 48], 15: [94, 124, 70], 16: [92, 88, 84], 17: [92, 128, 70], 18: [112, 116, 70], 19: [104, 136, 72],
};

export class Minimap {
  /** forras: { poz() → [x, z], irany() → [fx, fz] (a nézés iránya a talajon), lathato() → bool, cel() → {x, z, cim, szoveg}|null,
   *  felulet(x, z) → kód, talaj(x, z) → m, viz(x, z) → bool, epuletMaszk(W, H, B) → Uint8Array, jarmuben() → bool } */
  constructor(root, forras) {
    this.f = forras;
    this.el = document.createElement('div');
    this.el.className = 'k5-mini';
    this.el.innerHTML = `<canvas></canvas><div class="k5-mini-cel" hidden><i></i><span></span><b></b></div>`;
    root.appendChild(this.el);
    this.c = this.el.querySelector('canvas');
    this.$cel = this.el.querySelector('.k5-mini-cel');
    this.k = 1.25; this.t = 0; this.alap = null;
    this._sutes();
  }

  /** A felülnézet elkészítése darabokban (soronként, ~8 ms-os adagokban). */
  _sutes() {
    const W = Math.ceil((BOUNDS.x1 - BOUNDS.x0) / M_PX), H = Math.ceil((BOUNDS.z1 - BOUNDS.z0) / M_PX);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d'), img = g.createImageData(W, H), d = img.data;
    const f = this.f; let j = 0; const t0 = performance.now();
    const sor = new Float32Array(W), elozo = new Float32Array(W);
    const adag = () => {
      const ki = performance.now() + 8;
      for (; j < H && performance.now() < ki; j++) {
        const z = BOUNDS.z0 + (j + 0.5) * M_PX;
        if (j) elozo.set(sor);
        for (let i = 0; i < W; i++) {
          const x = BOUNDS.x0 + (i + 0.5) * M_PX;
          let kod = f.felulet(x, z);
          if (f.viz?.(x, z)) kod = 12;
          const c = SZIN[kod] || SZIN[0];
          // domborzat: északnyugati fény (a lejtő a meredekség szerint sötétedik / világosodik)
          let arny = 1;
          if (f.talaj) {
            const h0 = f.talaj(x, z), hx = i ? sor[i - 1] : h0, hz = j ? elozo[i] : h0;   // hátrafelé vett különbség: pixelenként egy mintavétel
            sor[i] = h0; arny = 1 + Math.max(-0.35, Math.min(0.35, ((hx - h0) + (hz - h0)) * 0.3));
          }
          const zaj = 0.96 + ((i * 7919 + j * 104729) % 97) / 97 * 0.08;
          const p = (j * W + i) * 4;
          d[p] = c[0] * arny * zaj; d[p + 1] = c[1] * arny * zaj; d[p + 2] = c[2] * arny * zaj; d[p + 3] = 255;
        }
      }
      if (j < H) { setTimeout(adag, 0); return; }
      // épületek: sötét tető, világos perem (a felülről rajzolt maszkból)
      const m = f.epuletMaszk?.(W, H, BOUNDS);
      if (m) for (let jj = 1; jj < H - 1; jj++) for (let i = 1; i < W - 1; i++) {
        const k = jj * W + i; if (!m[k]) continue;
        const perem = !m[k - 1] || !m[k + 1] || !m[k - W] || !m[k + W], p = k * 4;
        if (perem) { d[p] = 236; d[p + 1] = 226; d[p + 2] = 204; } else { d[p] = 74; d[p + 1] = 62; d[p + 2] = 54; }
      }
      this.epuletDb = m ? m.reduce((a, v) => a + v, 0) : 0;
      g.putImageData(img, 0, 0);
      this.alap = cv; this.sutesMs = Math.round(performance.now() - t0);
    };
    setTimeout(adag, 0);
  }

  frissit(S, dt, lathato = true) {
    const f = this.f;
    const lat = lathato && (f.lathato?.() ?? true);
    if (this.el.hidden === lat) this.el.hidden = !lat;
    if (!lat) return;
    this.t += dt;
    if (this.t < 1 / 30) return;   // 30 Hz elég
    this.t = 0;
    this._rajz(S);
  }

  _rajz(S) {
    const f = this.f, c = this.c, dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = c.clientWidth, R = W / 2;
    if (!W) return;
    if (c.width !== Math.round(W * dpr)) { c.width = c.height = Math.round(W * dpr); }
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, W);
    const [px, pz] = f.poz(), [fx, fz] = f.irany();
    const a = Math.atan2(fx, -fz), ca = Math.cos(-a), sa = Math.sin(-a);
    const kCel = (f.jarmuben?.() ? 0.55 : 1.25) * W / 200;
    this.k += (kCel - this.k) * 0.08;
    const k = this.k;
    const kepre = (x, z) => { const dx = x - px, dz = z - pz; return [R + (dx * ca - dz * sa) * k, R + (dx * sa + dz * ca) * k]; };

    g.save();
    g.beginPath(); g.arc(R, R, R - 1, 0, Math.PI * 2); g.clip();
    g.fillStyle = '#56743e'; g.fillRect(0, 0, W, W);
    g.save();
    g.translate(R, R); g.rotate(-a); g.scale(k, k); g.translate(-px, -pz);
    if (this.alap) { g.imageSmoothingEnabled = true; g.drawImage(this.alap, BOUNDS.x0, BOUNDS.z0, this.alap.width * M_PX, this.alap.height * M_PX); }
    g.restore();
    // enyhe sötét perem (a kör széle felé), hogy a jelek kiugorjanak
    const vg = g.createRadialGradient(R, R, R * 0.55, R, R, R);
    vg.addColorStop(0, 'rgba(10,12,10,0)'); vg.addColorStop(1, 'rgba(10,12,10,.38)');
    g.fillStyle = vg; g.fillRect(0, 0, W, W);

    // jelek
    const jelek = [];
    for (const P of PROPERTIES) { const p = S.ingatlanok?.find(x => x.id === P.id); if (p?.owned && Math.hypot(P.pos[0] - px, P.pos[1] - pz) > 25) jelek.push({ pos: P.pos, tip: 'haz', perem: true }); }
    for (const r of S.rendelesek || []) if (r.pos) jelek.push({ pos: r.pos, tip: r.allapot === 'elfogadva' ? 'rend' : 'rendu', perem: r.allapot === 'elfogadva' });
    for (const d of S.szallitmanyok || []) if (d.pos) jelek.push({ pos: d.pos, tip: 'szall' });
    for (const j of S.jarorok || []) if (j.pos) jelek.push({ pos: j.pos, tip: 'jaror', perem: true });
    const cel = f.cel?.();
    if (cel && cel.x != null) jelek.push({ pos: [cel.x, cel.z], tip: cel.uldoz ? 'uldoz' : 'cel', perem: true });
    for (const m of jelek) {
      let [sx, sy] = kepre(m.pos[0], m.pos[1]);
      const dx = sx - R, dy = sy - R, d = Math.hypot(dx, dy), max = R - 9;
      let szelen = false;
      if (d > max) { if (!m.perem) continue; sx = R + dx / d * max; sy = R + dy / d * max; szelen = true; }
      this._jel(g, m.tip, sx, sy, szelen);
    }
    g.restore();

    // a játékos: nyíl középen, felfelé
    g.save(); g.translate(R, R);
    g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R * 0.42, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(0, -8); g.lineTo(6, 6); g.lineTo(0, 3); g.lineTo(-6, 6); g.closePath();
    g.fillStyle = '#ffffff'; g.strokeStyle = 'rgba(0,0,0,.65)'; g.lineWidth = 1.5; g.fill(); g.stroke();
    g.restore();
    // észak a peremen
    const nx = R + sa * (R - 10), ny = R - ca * (R - 10);   // a (0, -1) világirány (észak) a forgatás után
    g.fillStyle = 'rgba(16,18,16,.85)'; g.beginPath(); g.arc(nx, ny, 8, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f2c46a'; g.font = '700 10px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('É', nx, ny + 0.5);

    // a cél felirata a kör alatt: távolság
    if (cel && cel.x != null) {
      const tav = Math.round(Math.hypot(cel.x - px, cel.z - pz));
      const t = tav > 999 ? (tav / 1000).toFixed(1).replace('.', ',') + ' km' : tav + ' m';
      const nev = cel.cim || 'Cél';
      if (this._celT !== nev + t) { this._celT = nev + t; this.$cel.querySelector('span').textContent = nev; this.$cel.querySelector('b').textContent = t; }
      this.$cel.classList.toggle('uldoz', !!cel.uldoz);
      if (this.$cel.hidden) this.$cel.hidden = false;
    } else if (!this.$cel.hidden) this.$cel.hidden = true;
  }

  _jel(g, tip, x, y, szelen) {
    g.save(); g.translate(x, y);
    const korv = (r, fill, stroke, lw = 1.5) => { g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fillStyle = fill; g.fill(); if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } };
    if (tip === 'cel' || tip === 'uldoz') {
      const p = (performance.now() / 900) % 1;
      g.strokeStyle = `rgba(242,196,106,${1 - p})`; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 7 + p * 8, 0, Math.PI * 2); g.stroke();
      g.rotate(Math.PI / 4); g.fillStyle = tip === 'uldoz' ? '#e0483a' : '#f2c46a'; g.strokeStyle = '#2a1a08'; g.lineWidth = 1.6;
      g.fillRect(-5.5, -5.5, 11, 11); g.strokeRect(-5.5, -5.5, 11, 11);
    } else if (tip === 'haz') {
      g.beginPath(); g.moveTo(-6, 5); g.lineTo(-6, -1); g.lineTo(0, -7); g.lineTo(6, -1); g.lineTo(6, 5); g.closePath();
      g.fillStyle = '#e8a54a'; g.strokeStyle = '#2a1a08'; g.lineWidth = 1.5; g.fill(); g.stroke();
    } else if (tip === 'rend' || tip === 'rendu') {
      korv(5.5, tip === 'rend' ? '#4fb3ff' : 'rgba(20,26,32,.8)', tip === 'rend' ? '#0d2233' : '#4fb3ff', 2);
      if (tip === 'rend') korv(2, '#0d2233');
    } else if (tip === 'szall') {
      g.fillStyle = '#e8a23a'; g.strokeStyle = '#2a1a08'; g.lineWidth = 1.4; g.fillRect(-4.5, -4.5, 9, 9); g.strokeRect(-4.5, -4.5, 9, 9);
    } else if (tip === 'jaror') {
      korv(9, 'rgba(224,72,58,.22)');
      g.fillStyle = '#ffffff'; g.strokeStyle = '#a3241a'; g.lineWidth = 2; g.beginPath(); g.roundRect(-6, -3.5, 12, 7, 2); g.fill(); g.stroke();
    }
    g.restore();
  }
}
