// Kisüsti — beszélő NPC-k (data/beszelok.js BESZELOK) és a mellékküldetések látható következménye a világban.
//
//   J.bsz = new Beszelok(J);   // betöltéskor, egyszer: figurák, célzó-proxyk, díszletek, DOM — a shaderek a renderer.compile-ban
//   J.bsz.update(dt);          // képkockánként; a hely-, flag- és jelölő-frissítés csak másodpercenként fut
//   interakcio.js: kind 'beszelo' → J.bsz.felirat(obj) / J.bsz.megszolit(obj)
//
// Teljesítmény: hét figura, mind a betöltéskor épül (nincs futás közbeni klónozás, anyag- vagy shaderfordítás);
// a Szereplo.update maga ritkít távolság szerint (30/60/110 m), 140 m-en túl a figura nem látszik és nem frissül;
// a célzás egy 5-ös rétegű henger (a kamera nem rajzolja, a sugár nem a csontozott hálót vizsgálja).
// Hang: előre generált beszéd (js/beszed.js, Supertonic-3, tools/hang_tts.py); amihez nincs fájl, az néma. V: hang be/ki.
import * as THREE from 'three';
import { BESZELOK, MELLEK, napszak } from '../data/beszelok.js';
import { NODES, ROADS } from '../data/regions.js';
import { szereplo } from './szereplok/szereplo.js';
import { utana } from './ui/elemek.js';
import { Beszed } from './beszed.js';

const BH = {
  latotav: 140,        // m: ezen túl a figura rejtve, nem frissül
  odaTav: 5,           // m: odaszólás, ha ennyire közel mész
  odaSzunet: 75,       // mp: ugyanaz a szereplő ennyi ideig nem szól oda újra
  odaKozos: 9,         // mp: két odaszólás közt (bárkitől)
  fordulTav: 4.5,      // m: ezen belül feléd fordul
  gepeles: 55,         // karakter/mp
  ritka: 1,            // mp: hely, flag, jelölő frissítése
  reteg: 5,            // a célzó-proxyk rétege
};
export { BH as BESZELO_HANGOLAS };

const ADJ = {};
for (const [a, b] of ROADS) { (ADJ[a] ||= []).push(b); (ADJ[b] ||= []).push(a); }
const pick = (t, R = Math.random) => t[Math.floor(R() * t.length)];
const fmt = v => String(v).replace('.', ',');
/** Melyik NPC-nél teljesíthető a küldetés adott fázisa (ha nem a gazdájánál). */
const HOL = { m_matrica: { matrica: 'vivi', visz: 'arpi' }, m_ajanlat: { pecset: 'erzsi', vissza: 'vivi' } };

// ---------------------------------------------------------------- vászon-feliratok (táblák)
export function vaszon(w, h, rajz) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const ujra = (...a) => { rajz(c.getContext('2d'), w, h, ...a); t.needsUpdate = true; };
  ujra(); return { t, ujra };
}
export function sorok(g, szoveg, x, y, maxW, lh) {
  for (const bek of szoveg.split('\n')) {
    let sor = '';
    for (const sz of bek.split(' ')) { const p = sor ? sor + ' ' + sz : sz; if (g.measureText(p).width > maxW && sor) { g.fillText(sor, x, y); y += lh; sor = sz; } else sor = p; }
    g.fillText(sor, x, y); y += lh;
  }
  return y;
}
export const anyag = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...o });
export const doboz = (w, h, d, m, x = 0, y = 0, z = 0, p) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p?.add(o); return o; };

export class Beszelok {
  constructor(J) {
    this.J = J; this.V = J.V;
    this.lista = [];             // {id, d, sz, obj, proxy, jel, slot, odaT}
    this.nyitva = null;          // {n, node, opciok, sor, t, kijelol, pletykaI}
    this._acc = BH.ritka; this._odaKozos = 0; this._flagKulcs = '';
    // v6: a hang előre generált fájl (js/beszed.js, Supertonic) vagy néma; böngészős gépi hang és motyogás nincs
    this.hangMod = localStorage.getItem('kisusti.npcHang') === 'ki' ? 'ki' : 'beszed';
    this.beszed = new Beszed(J.hang);
    this._epitDom();
    this._jelek();
    for (const [id, d] of Object.entries(BESZELOK)) this._npc(id, d);
    this._diszlet();
    addEventListener('keydown', e => this._billentyu(e), true);
  }
  get E() { return this.J.E; }
  get S() { return this.J.S; }

  // ------------------------------------------------------------ helyek
  /** Szabad hely egy útcsomópont mellett (az út szélén d m-re, a csomóponttól el m-re az első szomszéd irányában). */
  _helyNode(node, d = 5.5, el = 0) {
    const V = this.V, [nx, nz] = NODES[node], nb = ADJ[node]?.[0];
    let dx = 1, dz = 0;
    if (nb) { dx = NODES[nb][0] - nx; dz = NODES[nb][1] - nz; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L; }
    const px = -dz, pz = dx;
    for (const k of [0, 2, -2, 4, -4, 7, -7]) for (const s of [1, -1]) for (const dd of [d, d + 1.5, d + 3]) {
      const x = nx + dx * (el + k) + px * s * dd, z = nz + dz * (el + k) + pz * s * dd;
      const rx = nx + dx * (el + k), rz = nz + dz * (el + k);   // az úton a szemközti pont: a köztes sáv is legyen szabad (onnan szólítod meg)
      const sav = [0.3, 0.55, 0.8].every(f => this._szabad(x + (rx - x) * f, z + (rz - z) * f, 0.45));
      if (sav && this._szabad(x, z) && Math.abs(V.talaj(x, z) - V.talaj(nx, nz)) < 1.6) return { x, z, ry: Math.atan2(nx + dx * (el + k) - x, nz + dz * (el + k) - z) };
    }
    return { x: nx + dx * el + px * d, z: nz + dz * el + pz * d, ry: Math.atan2(-px, -pz) };
  }
  _szabad(x, z, r = 0.7) { return !this.V.utk?.inside?.(x, z, r) && !this.V.vizben?.(x, z); }
  _slotHely(sl, id) {
    if (sl._hely) return sl._hely;
    let h;
    if (sl.pos) h = { x: sl.pos[0], z: sl.pos[1], ry: Math.atan2(0, 16.5 - sl.pos[1]) };
    else if (sl.kocsma && BESZELOK[id] && this.J.belter?.kocsmaHely?.(sl.el || 0)) h = this.J.belter.kocsmaHely(sl.el || 0);   // vilag/belter: a kocsmában, bent
    else if (sl.kocsma) {
      const k = this.V.anchors?.kocsma?.position, bx = k ? k.x : 214, bz = k ? k.z : 4;
      h = { x: bx - 4 + (sl.el || 0), z: bz + 6.5, ry: Math.PI };
      if (!this._szabad(h.x, h.z)) h = this._helyNode('falu_kp', 5, -4 + (sl.el || 0));
    } else h = this._helyNode(sl.node, sl.d, sl.el);
    return (sl._hely = h);
  }
  _aktSlot(d, ora) { return d.helyek.find(h => (h.tol <= h.ig ? ora >= h.tol && ora < h.ig : ora >= h.tol || ora < h.ig)) || null; }

  // ------------------------------------------------------------ figurák
  _npc(id, d) {
    const sz = szereplo(d.spec), obj = sz.obj;
    obj.name = 'beszelo:' + id;
    this.J.scene.add(obj);
    // célzó-proxy: külön csoport (nem a csontozott háló), 5-ös rétegen — a kamera nem rajzolja
    const proxy = new THREE.Group();
    const henger = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.85, 8), new THREE.MeshBasicMaterial());
    henger.position.y = 0.92; henger.layers.set(BH.reteg); proxy.add(henger);
    proxy.userData = { kind: 'beszelo', id }; proxy.traverse(o => { o.userData.root = proxy; });
    this.J.scene.add(proxy); this.J.celok.push(proxy);
    const jel = new THREE.Sprite(this._jelAnyag.ures); jel.scale.set(0.5, 0.5, 1); jel.position.y = 2.35; jel.visible = false; obj.add(jel);
    sz.anim('all');
    const n = { id, d, sz, obj, proxy, jel, slot: undefined, odaT: -1e9, ry0: 0, t: Math.random() * 10 };
    // kezdő hely: az első slot (a betöltéskor a shaderek a láthatón fordulnak le)
    this._athelyez(n, d.helyek[0]);
    this.lista.push(n);
  }
  _athelyez(n, sl) {
    n.slot = sl;
    if (!sl) { n.obj.visible = false; n.proxy.visible = false; n.ki = true; return; }
    const h = this._slotHely(sl, n.id);
    n.obj.position.set(h.x, this.V.talaj(h.x, h.z), h.z); n.obj.rotation.y = n.ry0 = h.ry;
    n.proxy.position.copy(n.obj.position);
    n.ki = false; n.obj.visible = true; n.proxy.visible = true;
  }
  _jelek() {
    const mk = (jel, szin) => {
      const { t } = vaszon(128, 128, (g, w, h) => {
        g.clearRect(0, 0, w, h);
        g.fillStyle = 'rgba(20,14,8,0.75)'; g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2); g.fill();
        g.strokeStyle = szin; g.lineWidth = 7; g.stroke();
        g.fillStyle = szin; g.font = 'bold 78px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(jel, 64, 70);
      });
      return new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true });
    };
    this._jelAnyag = { uj: mk('!', '#f2c14e'), lep: mk('?', '#9fd36a'), ures: new THREE.SpriteMaterial({ visible: false }) };
  }

  // ------------------------------------------------------------ állapot-segédek
  _q(id) { return this.S?.mellek?.q?.[id] || 'nincs'; }
  _ctx() {
    const S = this.S || {}, f = S.mellek?.flag || {};
    const ora = ((S.ido?.perc ?? 600) % 1440) / 60;
    return {
      S, ora, napszak: napszak(ora), kp: S.penz?.kp ?? 0, nalad: S.nalad ?? 0,
      q: id => this._q(id), f: k => f[k], gyanu: r => S.regiok?.find(x => x.id === r)?.gyanu ?? 0,
    };
  }
  /** Milyen jel legyen a fején: '!' új küldetés, '?' itt teljesíthető lépés, null semmi. */
  _jel(n) {
    let jel = null;
    for (const [qid, m] of Object.entries(MELLEK)) {
      const fz = this._q(qid);
      if (fz === 'kesz') continue;
      if (fz === 'nincs') { if (m.npc === n.id && !jel) jel = 'uj'; continue; }
      if ((HOL[qid]?.[fz] || m.npc) === n.id) return 'lep';
    }
    return jel;
  }

  // ------------------------------------------------------------ képkocka
  update(dt) {
    const J = this.J, cam = J.camera.position;
    if (!this._retegKesz && J.I) { J.I.ray.layers.enable(BH.reteg); this._retegKesz = true; }
    if (!this._kontaktKesz && J.G?.kontakt) { for (const n of this.lista) J.G.kontakt(n.obj, 0.42, 0.42); this._kontaktKesz = true; }
    this._acc += dt; this._odaKozos -= dt;
    if (this._acc >= BH.ritka && this.S) { this._acc = 0; this._ritka(cam); }
    const p = J.jatekosPoz?.() || cam;
    for (const n of this.lista) {
      if (n.ki) continue;
      const o = n.obj, tav = Math.hypot(o.position.x - cam.x, o.position.z - cam.z);
      const lat = tav < BH.latotav;
      o.visible = lat;
      if (!lat) continue;
      n.t += dt;
      const beszel = this.nyitva?.n === n;
      if (beszel || tav < BH.fordulTav) {
        const cel = Math.atan2(p.x - o.position.x, p.z - o.position.z);
        let dr = cel - o.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr));
        o.rotation.y += dr * Math.min(1, dt * 5);
        n.sz.nez?.(J.camera);
      } else {
        o.rotation.y += ((n.ry0 + Math.sin(n.t * 0.35) * 0.3) - o.rotation.y) * Math.min(1, dt * 2);
        if (tav < 12) n.sz.nez?.(null);
      }
      n.sz.update(dt);
      // odaszólás: ha elsétálsz mellette
      if (!this.nyitva && tav < BH.odaTav && n.t - n.odaT > BH.odaSzunet && this._odaKozos <= 0 && !J.jarmuvek?.vezet && J.mod === 'jatek') {
        n.odaT = n.t; this._odaKozos = BH.odaKozos;
        this._oda(n, pick(n.d.oda));
      }
    }
    this._buborekFrissit(dt);
    if (this.nyitva) this._parbeszedLep(dt);
    this._pad();
  }
  _ritka(cam) {
    const c = this._ctx();
    // helyek napszak szerint: csak akkor ugrik, ha nem látod (messze van, vagy épp nem beszéltek)
    for (const n of this.lista) {
      const sl = this._aktSlot(n.d, c.ora);
      if (sl === n.slot || this.nyitva?.n === n) continue;
      const o = n.obj, tav = Math.hypot(o.position.x - cam.x, o.position.z - cam.z);
      const cel = sl ? this._slotHely(sl, n.id) : null;
      const celTav = cel ? Math.hypot(cel.x - cam.x, cel.z - cam.z) : 1e9;
      if ((tav > 45 || n.ki) && celTav > 45) this._athelyez(n, sl);
    }
    for (const n of this.lista) { const j = this._jel(n); n.jel.material = j ? this._jelAnyag[j] : this._jelAnyag.ures; n.jel.visible = !!j; }
    const fk = JSON.stringify(c.S.mellek?.flag || {});
    if (fk !== this._flagKulcs) { this._flagKulcs = fk; this._kovetkezmeny(c.S.mellek?.flag || {}); }
    this._naploFrissit(c);
  }

  // ------------------------------------------------------------ interakció (interakcio.js hívja)
  _n(obj) { return this.lista.find(n => n.proxy === obj); }
  felirat(obj) {
    const n = this._n(obj); if (!n) return '';
    const j = this._jel(n);
    return `E – Beszélgetés: ${n.d.nev}, ${n.d.cim}${j === 'uj' ? ' · új küldetés' : j === 'lep' ? ' · küldetés' : ''}`;
  }
  megszolit(obj) {
    const n = this._n(obj); if (!n || this.nyitva) return false;
    this.J.zar(true);
    this._buborekKi();
    const c = this._ctx(), d = n.d;
    const udv = pick(d.udv[c.napszak] || d.udv.nap);
    const megj = (d.megjegyzes || []).filter(m => { try { return m.ha(c); } catch (e) { return false; } });
    const nodeId = d.kezd(c);
    this.nyitva = { n, nodeId, pletykaI: Math.floor(Math.random() * (d.pletyka?.length || 1)), kijelol: 0 };
    n.sz.anim('integet', { utana: 'all' });
    this.$.root.classList.add('be');
    this.$.nev.textContent = d.nev; this.$.cim.textContent = d.cim;
    // Az első oldal: köszönés (vagy, ha van, a világállapotra reagáló megjegyzés), utána a csomópont saját sora —
    // különben a küldetés ajánlata sosem hangzana el, és az opciók („És mit tehetnék én?”) a levegőben lógnának.
    const node = d.fa[nodeId], nodeSor = node ? (typeof node.sor === 'function' ? node.sor(c) : node.sor) : '';
    // Hosszú csomópontsornál (küldetés-ajánlat) a köszönés elmarad, hogy az első oldal ne nőjön túl (~4 mp gépelés).
    const elso = megj.length ? pick(megj).sor : udv;
    const reszek = !nodeSor ? [elso] : elso.length + nodeSor.length <= 200 ? [elso, nodeSor] : [nodeSor];
    this._mutat(reszek.join(' '), nodeId, reszek);   // a hang részenként szól: minden rész külön előre generált fájl
    return true;
  }
  /** Egy oldal: a szereplő sora (gépelve) és a csomópont opciói. */
  _mutat(sor, nodeId, reszek) {
    const ny = this.nyitva, d = ny.n.d, node = d.fa[nodeId], c = this._ctx();
    if (!node) return this.bezar();
    ny.nodeId = nodeId; ny.sor = sor ?? (typeof node.sor === 'function' ? node.sor(c) : node.sor); ny.t = 0; ny.kijelol = 0;
    ny.opciok = node.opciok.filter(o => !o.ha || o.ha(c)).map(o => ({ ...o, tilt: this._tilt(o, ny.n, c) }));
    this.$.sor.textContent = ''; this.$.sor.classList.remove('hiba');
    this._opciokRajz(false);
    this._szol(ny.n, ny.sor, reszek);
    ny.n.sz.anim('beszel');
  }
  /** Ha egy opció akciója most nem teljesíthető: az ok (az opció szürke, de látszik). */
  _tilt(o, n, c) {
    if (!o.akcio) return null;
    const qid = o.mellek || n.d.mellek[0], a = MELLEK[qid]?.akciok[o.akcio], k = a?.kell || {};
    if (!a) return 'hiba';
    if (k.palinka && c.nalad < k.palinka - 1e-6) return `${fmt(k.palinka)} l pálinka kell nálad`;
    if (k.kp && c.kp < k.kp) return `${k.kp.toLocaleString('hu-HU')} Ft kell a zsebedben`;
    return null;
  }
  _opciokRajz(lathato) {
    const ny = this.nyitva, ol = this.$.opc;
    ol.innerHTML = '';
    ny.opciok.forEach((o, i) => {
      const li = document.createElement('li');
      li.className = (o.tilt ? 'tilt ' : '') + (i === ny.kijelol ? 'kij' : '');
      li.innerHTML = `<kbd>${i + 1}</kbd><span></span>${o.tilt ? '<em></em>' : ''}`;
      li.querySelector('span').textContent = o.szoveg;
      if (o.tilt) li.querySelector('em').textContent = o.tilt;
      li.onclick = () => this._valaszt(i);
      ol.appendChild(li);
    });
    ol.style.visibility = lathato ? 'visible' : 'hidden';
  }
  _parbeszedLep(dt) {
    const ny = this.nyitva, J = this.J;
    if (ny.t < ny.sor.length) {
      ny.t = Math.min(ny.sor.length, ny.t + dt * BH.gepeles);
      this.$.sor.textContent = ny.sor.slice(0, Math.floor(ny.t));
      if (ny.t >= ny.sor.length) { this._opciokRajz(true); ny.n.sz.anim('all'); }
    }
    const o = ny.n.obj.position;
    J.nezRa?.(o.x, o.y + 1.55, o.z, dt);
  }
  _valaszt(i) {
    const ny = this.nyitva; if (!ny) return;
    if (ny.t < ny.sor.length) { ny.t = ny.sor.length; this.$.sor.textContent = ny.sor; this._opciokRajz(true); ny.n.sz.anim('all'); return; }
    const o = ny.opciok[i]; if (!o) return;
    if (o.tilt) { this._hiba(o.tilt); return; }
    const d = ny.n.d;
    if (o.vege) return this.bezar();
    if (o.pletyka) { const t = d.pletyka || ['…']; ny.pletykaI = (ny.pletykaI + 1) % t.length; return this._mutat(t[ny.pletykaI], ny.nodeId); }
    if (o.ugrik) return this._mutat(null, o.ugrik);
    if (o.akcio) {
      const qid = o.mellek || d.mellek[0];
      this.$.opc.style.visibility = 'hidden';
      utana(this.E.mellekAkcio(qid, o.akcio), r => {
        if (!this.nyitva) return;
        this.J.S = this.E.state;
        this.J.v5k?.frissit?.();
        if (!r?.ok) { this._opciokRajz(true); return this._hiba(r?.hiba || 'Nem sikerült.'); }
        this.J.hang?.play?.(o.akcio === 'elfogad' ? 'ui_click' : 'penz', {});
        if (r.fazis === 'kesz') ny.n.sz.anim('orul', { utana: 'all' });
        this._acc = BH.ritka;   // jelölők, következmények azonnal
        if (o.utana) this._mutat(null, o.utana); else this.bezar();
      });
    }
  }
  _hiba(t) { this.$.sor.textContent = this.nyitva.sor; const s = document.createElement('div'); s.className = 'b-hiba'; s.textContent = t; this.$.sor.appendChild(s); }
  bezar() {
    const ny = this.nyitva; if (!ny) return;
    this.nyitva = null;
    this.$.root.classList.remove('be');
    ny.n.sz.anim('all');
    this.beszed.stop('npc');
    this.J.zar(false);
    this.J.bemenet?.lenyomva?.delete('KeyE');
  }
  _billentyu(e) {
    if (!this.nyitva) return;
    const k = e.code, ny = this.nyitva;
    let kezelt = true;
    if (/^(Digit|Numpad)[1-9]$/.test(k)) this._valaszt(+k.slice(-1) - 1);
    else if (k === 'KeyE' || k === 'Space' || k === 'Enter') this._valaszt(ny.t < ny.sor.length ? 0 : ny.kijelol);
    else if (k === 'ArrowDown' || k === 'KeyS') { ny.kijelol = (ny.kijelol + 1) % ny.opciok.length; this._opciokRajz(ny.t >= ny.sor.length); }
    else if (k === 'ArrowUp' || k === 'KeyW') { ny.kijelol = (ny.kijelol + ny.opciok.length - 1) % ny.opciok.length; this._opciokRajz(ny.t >= ny.sor.length); }
    else if (k === 'Escape' || k === 'Tab') this.bezar();
    else if (k === 'KeyV') { this.hangMod = this.hangMod === 'ki' ? 'beszed' : 'ki'; if (this.hangMod === 'ki') this.beszed.stop('npc'); localStorage.setItem('kisusti.npcHang', this.hangMod); this.$.sugo.textContent = this._sugo(); }
    else kezelt = false;
    if (kezelt) { e.preventDefault(); e.stopImmediatePropagation(); }
  }
  /** Kontroller: a d-pad választ, A elfogad, B kilép (csak nyitott párbeszédnél). */
  _pad() {
    if (!this.nyitva || typeof navigator === 'undefined' || !navigator.getGamepads) return;
    const gp = [...navigator.getGamepads()].find(g => g?.connected); if (!gp) return;
    const b = i => !!gp.buttons[i]?.pressed, ny = this.nyitva, most = { a: b(0), b: b(1), le: b(13) || gp.axes[1] > 0.6, fel: b(12) || gp.axes[1] < -0.6 };
    const el = this._padElozo || {}; this._padElozo = most;
    if (most.a && !el.a) this._valaszt(ny.t < ny.sor.length ? 0 : ny.kijelol);
    else if (most.b && !el.b) this.bezar();
    else if (most.le && !el.le) { ny.kijelol = (ny.kijelol + 1) % ny.opciok.length; this._opciokRajz(ny.t >= ny.sor.length); }
    else if (most.fel && !el.fel) { ny.kijelol = (ny.kijelol + ny.opciok.length - 1) % ny.opciok.length; this._opciokRajz(ny.t >= ny.sor.length); }
  }

  // ------------------------------------------------------------ hang
  _szol(n, szoveg, reszek) {
    this.beszed.stop('npc');
    if (this.hangMod === 'ki' || !szoveg) return;
    // a részek egymás után (köszönés + a csomópont sora); ha valamelyikhez nincs fájl: az a rész néma, csak a felirat
    const L = reszek && reszek.length > 1 ? reszek : [szoveg];
    const kov = i => { if (i < L.length && this.hangMod !== 'ki') if (!this.beszed.mond(n.id, L[i], { csatorna: 'npc', vol: 0.9, utana: () => kov(i + 1) })) kov(i + 1); };
    kov(0);
  }

  // ------------------------------------------------------------ odaszólás (buborék a fej fölött)
  _oda(n, sor) {
    this._buborek = { n, t: 3.2 };
    this.$.bub.textContent = sor; this.$.bub.classList.add('be');
    if (this.hangMod !== 'ki') this._szol(n, sor);
  }
  /** Járókelő kiáltása (élő forgalom, a sziréna láttán; ijedség, lökdösődés, dudálás, falusi események): buborék + a
   *  járókelő neme szerinti két hang egyike (jarokelo_no1/no2/ferfi1/ferfi2, tools/hang_tts.py); beszélgetés és meglévő
   *  buborék alatt nem. Az `ido` a buborék legrövidebb ideje; a hang hosszánál nem rövidebb. */
  kiallt(n, sor, ido = 2.4) {
    if (this.nyitva || this._buborek) return false;
    const sz = n.obj?.userData?.szereplo, hossz = this.beszed.hossz(this._kialtoHang(n), sor);
    this._buborek = { n, t: Math.max(ido, hossz + 0.4) };
    this.$.bub.textContent = '„' + sor + '”'; this.$.bub.classList.add('be');
    if (this.hangMod !== 'ki' && !this.beszed.szol('npc')) this.beszed.mond(this._kialtoHang(n), sor, { csatorna: 'kialtas', vol: sz ? 0.8 : 0.7 });
    return true;
  }
  _kialtoHang(n) {
    const sp = n.obj?.userData?.szereplo?.spec, id = String(n.id ?? n.obj?.id ?? 0);
    let h = 7; for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0;
    return `jarokelo_${sp?.nem === 'n' ? 'no' : 'ferfi'}${(Math.abs(h) % 2) + 1}`;   // szereplo.js: nem 'f' = férfi, 'n' = nő
  }
  _buborekKi() { this._buborek = null; this.$.bub.classList.remove('be'); }
  _buborekFrissit(dt) {
    const b = this._buborek; if (!b) return;
    b.t -= dt;
    if (b.t <= 0 || !b.n.obj.visible) return this._buborekKi();
    const v = this._v ||= new THREE.Vector3();
    v.copy(b.n.obj.position); v.y += 2.15; v.project(this.J.camera);
    if (v.z > 1) { this.$.bub.style.opacity = 0; return; }
    this.$.bub.style.opacity = '';
    this.$.bub.style.transform = `translate(-50%, -100%) translate(${(v.x * 0.5 + 0.5) * innerWidth}px, ${(-v.y * 0.5 + 0.5) * innerHeight}px)`;
  }

  // ------------------------------------------------------------ küldetésnapló (bal oldalt, csak az aktívak)
  _naploFrissit(c) {
    const aktiv = (c.S.mellek?.lista || []).filter(x => !x.kesz);
    const k = aktiv.map(x => x.id + x.fazis).join();
    if (k === this._naploKulcs) return; this._naploKulcs = k;
    this.$.naplo.innerHTML = aktiv.length ? '<h4>Mellékküldetések</h4>' : '';
    for (const x of aktiv.slice(0, 4)) {
      const d = document.createElement('div'); d.className = 'b-q';
      d.innerHTML = '<b></b><span></span>'; d.querySelector('b').textContent = x.cim; d.querySelector('span').textContent = x.cel || '';
      this.$.naplo.appendChild(d);
    }
  }

  // ------------------------------------------------------------ DOM
  _sugo() { return `1–${4} vagy ↑↓ + E: válasz · Esc: kilépés · V: hang (${{ beszed: 'beszéd', ki: 'néma' }[this.hangMod]})`; }
  _epitDom() {
    const st = document.createElement('style');
    st.textContent = `
#beszed{position:fixed;left:50%;bottom:4.5vh;transform:translate(-50%,12px);width:min(760px,92vw);background:rgba(24,18,12,.92);color:#f3e9d6;
  border:1px solid rgba(242,193,78,.45);border-radius:10px;padding:16px 20px 12px;font:16px/1.45 Georgia,'Times New Roman',serif;
  box-shadow:0 10px 40px rgba(0,0,0,.55);opacity:0;pointer-events:none;transition:opacity .18s,transform .18s;z-index:60}
#beszed.be{opacity:1;transform:translate(-50%,0);pointer-events:auto}
#beszed .b-fej{display:flex;gap:10px;align-items:baseline;margin-bottom:6px}
#beszed .b-fej b{font-size:19px;color:#f2c14e;letter-spacing:.02em}
#beszed .b-fej span{font-style:italic;color:#c9b99a;font-size:14px}
#beszed .b-sor{min-height:3em;margin:0 0 10px;font-size:17px}
#beszed .b-hiba{margin-top:6px;color:#ff9a7a;font:italic 14px system-ui,sans-serif}
#beszed ol{list-style:none;margin:0;padding:0;display:grid;gap:4px}
#beszed li{display:flex;gap:10px;align-items:baseline;padding:5px 8px;border-radius:6px;cursor:pointer;font:15px/1.35 system-ui,sans-serif}
#beszed li:hover,#beszed li.kij{background:rgba(242,193,78,.14)}
#beszed li kbd{min-width:20px;text-align:center;border:1px solid #8a7a5a;border-radius:4px;font:12px system-ui;padding:1px 4px;color:#f2c14e}
#beszed li.tilt{opacity:.5}
#beszed li em{margin-left:auto;font-size:12px;color:#d9a07a}
#beszed .b-sugo{margin-top:8px;font:12px system-ui,sans-serif;color:#9d8f76;text-align:right}
#beszed-bub{position:fixed;left:0;top:0;max-width:260px;background:rgba(250,244,230,.95);color:#2a2014;padding:6px 10px;border-radius:10px;
  font:14px/1.3 Georgia,serif;pointer-events:none;opacity:0;transition:opacity .2s;z-index:55;box-shadow:0 3px 12px rgba(0,0,0,.35)}
#beszed-bub.be{opacity:1}
#beszed-naplo{position:fixed;left:14px;top:38vh;max-width:280px;color:#f3e9d6;font:13px/1.35 system-ui,sans-serif;pointer-events:none;z-index:20;text-shadow:0 1px 3px #000}
#beszed-naplo h4{margin:0 0 4px;font:600 12px system-ui;letter-spacing:.08em;text-transform:uppercase;color:#f2c14e}
#beszed-naplo .b-q{margin-bottom:6px;background:rgba(20,14,8,.45);padding:5px 8px;border-left:3px solid #9fd36a;border-radius:3px}
#beszed-naplo .b-q b{display:block;font-weight:600}
#beszed-naplo .b-q span{color:#d8ccb4}
body.modal #beszed-naplo{display:none}`;
    document.head.appendChild(st);
    const root = document.createElement('div'); root.id = 'beszed';
    root.innerHTML = '<div class="b-fej"><b></b><span></span></div><p class="b-sor"></p><ol></ol><div class="b-sugo"></div>';
    document.body.appendChild(root);
    const bub = document.createElement('div'); bub.id = 'beszed-bub'; document.body.appendChild(bub);
    const naplo = document.createElement('div'); naplo.id = 'beszed-naplo'; document.body.appendChild(naplo);
    this.$ = { root, bub, naplo, nev: root.querySelector('b'), cim: root.querySelector('.b-fej span'), sor: root.querySelector('.b-sor'), opc: root.querySelector('ol'), sugo: root.querySelector('.b-sugo') };
    this.$.sugo.textContent = this._sugo();
  }

  // ------------------------------------------------------------ következmények a világban (flag → díszlet)
  _diszlet() {
    const V = this.V, sc = this.J.scene, D = this.D = {};
    const ide = (x, z, ry = 0) => { const g = new THREE.Group(); g.position.set(x, V.talaj(x, z), z); g.rotation.y = ry; sc.add(g); return g; };
    const fa = anyag(0x6a4a30), sotetFa = anyag(0x3e2c1c), feher = anyag(0xe8e2d4), fem = anyag(0x5a5e62, { metalness: 0.4, roughness: 0.6 });
    const tabla = (p, w, h, tex, y = 1.2, oszlop = true) => {
      if (oszlop) { doboz(0.08, y + h / 2, 0.08, sotetFa, -w / 2 + 0.1, (y + h / 2) / 2, -0.04, p); doboz(0.08, y + h / 2, 0.08, sotetFa, w / 2 - 0.1, (y + h / 2) / 2, -0.04, p); }
      const lap = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
      lap.position.set(0, y + h / 2 - 0.1, 0.01); lap.castShadow = true; p.add(lap);
      doboz(w + 0.08, h + 0.08, 0.04, fa, 0, y + h / 2 - 0.1, -0.02, p);
      return lap;
    };
    // 1) hirdetőtábla a piactéren (m_kozhir)
    {
      const h = this._helyNode('falu_kp', 7.5, 3);
      const g = D.hirdetmeny = ide(h.x, h.z, h.ry);
      D.hirdetmenyTex = vaszon(512, 400, (c, w, hh, flag) => {
        c.fillStyle = '#d9c9a3'; c.fillRect(0, 0, w, hh);
        c.fillStyle = 'rgba(90,60,30,.18)'; for (let i = 0; i < 40; i++) c.fillRect(Math.random() * w, Math.random() * hh, 2 + Math.random() * 30, 1);
        c.fillStyle = '#2a1a0c'; c.textAlign = 'center';
        c.font = 'bold 44px Georgia, serif'; c.fillText('KÖZHÍRRÉ TÉTETIK', w / 2, 62);
        c.fillRect(60, 80, w - 120, 3);
        c.font = '30px Georgia, serif';
        const t = { nincs: 'A Fekete-tanyán\npálinka NINCS.\nEzt ötszázszor\nkidoboltuk.', kostolo: 'KÓSTOLÓ\na Fekete-tanyán szombaton.\nÖnkéntes adomány.\nA pénzügyőr is jöhet.',
          sogor: 'A hirdetmény kidobolását\na Szépjövő Generál Kft.\nnyerte el, 4,2 millióért.\n(Egyetlen ajánlat.)' }[flag];
        sorok(c, t || 'Hagyományőrző hirdetmény\n372 / 500 kidobolva.\nA kisbíró berekedt.\nFolytatás: pályázat szerint.', w / 2, 140, w - 80, 46);
        c.font = 'italic 20px Georgia, serif'; c.fillText('Kisüstfalva Önkormányzata · Hagyományőrző Program', w / 2, hh - 24);
      });
      tabla(g, 1.6, 1.25, D.hirdetmenyTex.t, 1.0);
    }
    // 2) a kátyú (m_katyu) a falu bejáratánál, az úton
    {
      const kx = 150, kz = 16.5, y = V.talaj(kx, kz);
      const g = D.katyu = new THREE.Group(); g.position.set(kx, y, kz); sc.add(g);
      const lyuk = D.katyuLyuk = new THREE.Mesh(new THREE.CircleGeometry(1.25, 20), anyag(0x17130f, { roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }));
      lyuk.rotation.x = -Math.PI / 2; lyuk.position.y = 0.035; lyuk.scale.set(1.25, 0.85, 1); lyuk.receiveShadow = true; g.add(lyuk);
      const viz = new THREE.Mesh(new THREE.CircleGeometry(0.8, 16), anyag(0x3a4450, { roughness: 0.1, metalness: 0.2, polygonOffset: true, polygonOffsetFactor: -3 }));
      viz.rotation.x = -Math.PI / 2; viz.position.set(0.2, 0.04, 0.1); viz.scale.set(1.2, 0.7, 1); g.add(viz); D.katyuViz = viz;
      const folt = D.katyuFolt = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.2), anyag(0x1e1e20, { roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2 }));
      folt.rotation.x = -Math.PI / 2; folt.position.y = 0.04; folt.receiveShadow = true; g.add(folt);
      // bóják (a lyuk körül), virágok (a virágos változathoz)
      const narancs = anyag(0xe2602a), csik = feher;
      D.katyuBoja = new THREE.Group(); g.add(D.katyuBoja);
      for (const [x, z] of [[-1.9, -1.2], [1.9, -1.1], [-1.8, 1.2], [1.9, 1.2]]) {
        const b = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.55, 10), narancs); b.position.set(x, 0.28, z); b.castShadow = true; D.katyuBoja.add(b);
        const s = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.08, 10), csik); s.position.set(x, 0.32, z); D.katyuBoja.add(s);
      }
      D.katyuVirag = new THREE.Group(); g.add(D.katyuVirag);
      const fold = new THREE.Mesh(new THREE.CircleGeometry(1.2, 20), anyag(0x4a3424, { polygonOffset: true, polygonOffsetFactor: -3 }));
      fold.rotation.x = -Math.PI / 2; fold.position.y = 0.05; fold.scale.set(1.25, 0.85, 1); D.katyuVirag.add(fold);
      const level = anyag(0x3f7a34), szirmok = [anyag(0xd2283a), anyag(0xe8506a), anyag(0xf0f0e8), anyag(0xc83a8a)];
      const lg = new THREE.SphereGeometry(0.16, 8, 6), vg = new THREE.SphereGeometry(0.075, 6, 5);
      for (let i = 0; i < 26; i++) {
        const a = i * 2.4, r = 0.25 + (i % 7) * 0.15, x = Math.cos(a) * r * 1.25, z = Math.sin(a) * r * 0.85;
        const l = new THREE.Mesh(lg, level); l.position.set(x, 0.14, z); l.scale.y = 0.7; D.katyuVirag.add(l);
        for (let k = 0; k < 2; k++) { const v = new THREE.Mesh(vg, szirmok[(i + k) % 4]); v.position.set(x + (k - 0.5) * 0.12, 0.27 + k * 0.03, z + 0.04); D.katyuVirag.add(v); }
      }
      // tábla az út szélén
      const tg = D.katyuTabla = ide(kx + 2.5, kz + 6.2, Math.PI);
      D.katyuTex = vaszon(512, 320, (c, w, h, flag) => {
        const bg = { aszfalt: '#1d4f8a', virag: '#2f6a34' }[flag] || '#e8e2d0';
        c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = flag ? '#ffffff' : '#2a2014'; c.textAlign = 'center';
        if (flag === 'aszfalt') { c.font = 'bold 34px system-ui, sans-serif'; c.fillText('ÚTFELÚJÍTÁS', w / 2, 60); c.font = '26px system-ui, sans-serif'; sorok(c, 'Megvalósította:\nKerekes Ádám polgármester\n#Kisüstfalva2030', w / 2, 120, w - 50, 38); }
        else if (flag === 'virag') { c.font = 'bold 36px Georgia, serif'; c.fillText('VIRÁGOS KÁTYÚ', w / 2, 64); c.font = '26px Georgia, serif'; sorok(c, 'Virágos Falu verseny\nmegyei III. díj\nGondozza: Böske néni és a brigád', w / 2, 122, w - 50, 38); }
        else { c.fillStyle = '#c8202a'; c.fillRect(0, 0, w, 54); c.fillStyle = '#fff'; c.font = 'bold 30px system-ui'; c.fillText('FIGYELEM', w / 2, 38); c.fillStyle = '#2a2014'; c.font = '25px system-ui'; sorok(c, 'Kátyúfelmérési projekt\n3. ütem folyamatban\nA kátyú védett. Ne töltse ki!', w / 2, 100, w - 40, 36); }
      });
      tabla(tg, 1.4, 0.88, D.katyuTex.t, 0.9);
    }
    // 3) Árpi mézes standja (m_matrica)
    {
      const sl = BESZELOK.arpi.helyek[0], h = this._slotHely(sl, 'arpi');
      const ry = h.ry, fx = Math.sin(ry), fz = Math.cos(ry), rx = Math.cos(ry), rz = -Math.sin(ry);
      const g = D.mez = ide(h.x + fx * 1.3 + rx * 0.2, h.z + fz * 1.3 + rz * 0.2, ry);
      const kaptar = (p, x, z, sz) => { const k = new THREE.Group(); k.position.set(x, 0, z); p.add(k); doboz(0.55, 0.12, 0.45, sotetFa, 0, 0.06, 0, k); doboz(0.5, 0.32, 0.42, sz, 0, 0.28, 0, k); doboz(0.5, 0.32, 0.42, sz, 0, 0.61, 0, k); doboz(0.6, 0.06, 0.5, anyag(0x7a6a5a), 0, 0.8, 0, k); return k; };
      // utána: asztal mézesüvegekkel, két festett kaptár, „Kiváló Bio” tábla
      D.mezUj = new THREE.Group(); g.add(D.mezUj);
      doboz(1.5, 0.05, 0.62, fa, 0, 0.78, 0, D.mezUj);
      for (const [x, z] of [[-0.68, -0.26], [0.68, -0.26], [-0.68, 0.26], [0.68, 0.26]]) doboz(0.05, 0.78, 0.05, sotetFa, x, 0.39, z, D.mezUj);
      const mez = anyag(0xd8901c, { roughness: 0.25 }), fedo = anyag(0xd8c8a0);
      const ug = new THREE.CylinderGeometry(0.06, 0.06, 0.13, 10), fg = new THREE.CylinderGeometry(0.065, 0.065, 0.025, 10);
      for (let i = 0; i < 9; i++) { const x = -0.6 + (i % 5) * 0.28 + (i > 4 ? 0.14 : 0), z = i > 4 ? 0.12 : -0.1; const u = new THREE.Mesh(ug, mez); u.position.set(x, 0.875, z); D.mezUj.add(u); const f = new THREE.Mesh(fg, fedo); f.position.set(x, 0.95, z); D.mezUj.add(f); }
      kaptar(D.mezUj, -1.3, -0.9, anyag(0xe8c84a)); kaptar(D.mezUj, 1.3, -0.9, anyag(0x7ab0d0));
      const mt = vaszon(512, 256, c => { c.fillStyle = '#2f5a2a'; c.fillRect(0, 0, 512, 256); c.fillStyle = '#f2c14e'; c.textAlign = 'center'; c.font = 'bold 54px Georgia, serif'; c.fillText('★ KIVÁLÓ BIO ★', 256, 90); c.fillStyle = '#fff'; c.font = '34px Georgia, serif'; c.fillText('Árpi méze — matricával', 256, 150); c.font = 'italic 24px Georgia, serif'; c.fillText('(ugyanaz, mint tavaly, csak kiváló)', 256, 205); });
      const tg = new THREE.Group(); tg.position.z = -0.34; D.mezUj.add(tg); tabla(tg, 1.3, 0.65, mt.t, 1.0);
      // előtte: egy árva, kopott kaptár, rajta a bírság
      D.mezRegi = new THREE.Group(); g.add(D.mezRegi);
      kaptar(D.mezRegi, 0, 0, anyag(0xb8ac8a));
      const bt = vaszon(256, 320, c => { c.fillStyle = '#f2efe6'; c.fillRect(0, 0, 256, 320); c.fillStyle = '#b01e1e'; c.textAlign = 'center'; c.font = 'bold 40px system-ui'; c.fillText('BÍRSÁG', 128, 60); c.fillStyle = '#222'; c.font = '22px system-ui'; sorok(c, 'Ok: a termék virágport tartalmaz.\nMatrica: nincs.\nÖsszeg: 60 000 Ft\nNyári K. ellenőr', 128, 110, 220, 32); });
      const papir = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.38), new THREE.MeshStandardMaterial({ map: bt.t, roughness: 1 })); papir.position.set(0, 0.45, 0.215); D.mezRegi.add(papir);
    }
    // 4) a kakas őrizetben (m_kvota)
    {
      const sl = BESZELOK.pocsai.helyek[0], h = this._slotHely(sl, 'pocsai');
      const rx = Math.cos(h.ry), rz = -Math.sin(h.ry);
      const g = D.kakas = ide(h.x + rx * 1.4, h.z + rz * 1.4, h.ry);
      const racs = fem;
      doboz(0.9, 0.05, 0.7, sotetFa, 0, 0.025, 0, g); doboz(0.9, 0.04, 0.7, racs, 0, 0.92, 0, g);
      for (let i = 0; i <= 6; i++) { const x = -0.45 + i * 0.15; doboz(0.02, 0.9, 0.02, racs, x, 0.47, 0.35, g); doboz(0.02, 0.9, 0.02, racs, x, 0.47, -0.35, g); }
      for (let i = 1; i < 5; i++) { const z = -0.35 + i * 0.14; doboz(0.02, 0.9, 0.02, racs, 0.45, 0.47, z, g); doboz(0.02, 0.9, 0.02, racs, -0.45, 0.47, z, g); }
      const k = D.kakasTest = new THREE.Group(); k.position.y = 0.05; g.add(k);
      const toll = anyag(0x8a3a1a), feket = anyag(0x1a2a2a, { roughness: 0.4 }), piros = anyag(0xd01e1e), sarga = anyag(0xe8b030);
      const test = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), toll); test.scale.set(1, 0.9, 1.3); test.position.y = 0.32; test.castShadow = true; k.add(test);
      const fej = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), toll); fej.position.set(0, 0.5, 0.16); k.add(fej);
      const taraj = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.07, 0.11), piros); taraj.position.set(0, 0.59, 0.15); k.add(taraj);
      const csor = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.07, 6), sarga); csor.rotation.x = Math.PI / 2; csor.position.set(0, 0.49, 0.25); k.add(csor);
      for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.32, 6), feket); f.position.set((i - 1.5) * 0.04, 0.45, -0.24); f.rotation.x = -0.6 - i * 0.12; k.add(f); }
      for (const x of [-0.06, 0.06]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 5), sarga); l.position.set(x, 0.12, 0); k.add(l); }
      const kt = vaszon(384, 192, c => { c.fillStyle = '#e8e4da'; c.fillRect(0, 0, 384, 192); c.fillStyle = '#1d3a6a'; c.fillRect(0, 0, 384, 44); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = 'bold 28px system-ui'; c.fillText('ŐRIZETES', 192, 32); c.fillStyle = '#222'; c.font = '24px system-ui'; sorok(c, 'Csendháborítás, rendszeres,\nhajnali. Ellenállást\nnem tanúsított.', 192, 84, 360, 32); });
      const lap = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.35), new THREE.MeshStandardMaterial({ map: kt.t, roughness: 1 })); lap.position.set(0, 1.12, 0.36); g.add(lap);
      doboz(0.04, 0.3, 0.04, sotetFa, 0, 1.0, 0.33, g);
    }
    // 5) pihenőpark a piactér szélén (m_ajanlat)
    {
      const h = this._helyNode('falu_kp', 7, 34);
      const g = D.park = ide(h.x, h.z, h.ry);
      doboz(1.7, 0.06, 0.42, fa, 0, 0.45, 0, g); doboz(1.7, 0.38, 0.05, fa, 0, 0.72, -0.2, g);
      for (const x of [-0.75, 0.75]) { doboz(0.06, 0.45, 0.4, fem, x, 0.225, 0, g); }
      const pt = vaszon(768, 512, c => {
        c.fillStyle = '#ffffff'; c.fillRect(0, 0, 768, 512); c.fillStyle = '#1d4f8a'; c.fillRect(0, 0, 768, 120);
        c.fillStyle = '#f2c14e'; c.textAlign = 'center'; c.font = 'bold 70px system-ui, sans-serif'; c.fillText('PIHENŐPARK', 384, 88);
        c.fillStyle = '#1d2a3a'; c.font = '34px system-ui'; sorok(c, 'Közösségi rekreációs tér kialakítása\nKisüstfalván', 384, 180, 700, 44);
        c.font = 'bold 60px system-ui'; c.fillText('18 400 000 Ft', 384, 330);
        c.font = '28px system-ui'; c.fillText('Kivitelező: Szépjövő Generál Kft.', 384, 400); c.fillText('Elemek: 1 db pad (fenntartható)', 384, 444);
      });
      const tg = new THREE.Group(); tg.position.z = -0.9; g.add(tg); tabla(tg, 2.6, 1.75, pt.t, 1.6);
    }
    // 6) óriásplakát a falu bejáratánál (m_reel)
    {
      const bx = 108, bz = 16.5 + 11;
      const g = D.plakat = ide(bx, bz, Math.PI);
      doboz(0.18, 3.4, 0.18, fem, -2.6, 1.7, 0, g); doboz(0.18, 3.4, 0.18, fem, 2.6, 1.7, 0, g);
      D.plakatTex = vaszon(1024, 512, (c, w, h, flag) => {
        if (flag === 'tanya' || flag === 'gyumolcsle') {
          const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#f7d38a'); gr.addColorStop(1, '#e8734a'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
          c.fillStyle = '#1d2a3a'; c.font = 'bold 64px system-ui, sans-serif'; c.textAlign = 'left'; c.fillText('KISÜSTFALVA 2030', 50, 100);
          c.font = '40px system-ui'; c.fillText('Hagyomány és innováció', 50, 160);
          // üveg
          const x = 760, y = 120;
          c.fillStyle = 'rgba(230,240,235,.85)'; c.fillRect(x, y + 90, 120, 260); c.fillRect(x + 40, y, 40, 100);
          c.fillStyle = flag === 'tanya' ? '#e8c060' : '#f08a3a'; c.fillRect(x + 5, y + 200, 110, 145);
          c.fillStyle = '#2a1a0c'; c.textAlign = 'center'; c.font = 'bold 22px Georgia, serif';
          if (flag === 'tanya') { c.fillText('FEKETE-', x + 60, y + 240); c.fillText('TANYA', x + 60, y + 268); c.font = '16px Georgia'; c.fillText('kisüsti', x + 60, y + 300); }
          else { c.font = 'bold 18px Georgia'; c.fillText('HAGYOM.', x + 60, y + 240); c.fillText('GYÜMÖLCS-', x + 60, y + 266); c.fillText('LÉ', x + 60, y + 292); }
          c.textAlign = 'left'; c.fillStyle = '#1d2a3a'; c.font = 'italic 36px Georgia, serif';
          sorok(c, flag === 'tanya' ? '„A helyi termelők a jövő.”\n— Kerekes Ádám, polgármester' : '„Reggel egy pohár helyi\ngyümölcslé, és mehet a munka!”\n— Kerekes Ádám', 50, 260, 620, 50);
          c.font = '24px system-ui'; c.fillText('Fotó: Bianka · #Kisüstfalva2030', 50, 470);
        } else {
          c.fillStyle = '#eeeae0'; c.fillRect(0, 0, w, h); c.fillStyle = '#3a3a3a'; c.textAlign = 'center';
          c.font = 'bold 72px system-ui, sans-serif'; c.fillText('HIRDETÉSI FELÜLET', w / 2, 200);
          c.font = '40px system-ui'; c.fillText('Pályázatból létesült. Bérelhető.', w / 2, 280);
          c.font = '30px system-ui'; c.fillText('Érdeklődni: a polgármester sógoránál', w / 2, 350);
        }
      });
      const lap = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.8), new THREE.MeshStandardMaterial({ map: D.plakatTex.t, roughness: 0.8 }));
      lap.position.set(0, 3.4 + 1.4 - 0.6, 0.11); lap.castShadow = true; g.add(lap);
      doboz(5.8, 3.0, 0.12, anyag(0x2a2a2a), 0, 3.4 + 1.4 - 0.6, 0, g);
    }
    this._kovetkezmeny({});
  }
  /** A flagek szerint mutatja/rejti a díszletet és újrarajzolja a táblákat (csak flagváltozáskor fut). */
  _kovetkezmeny(f) {
    const D = this.D;
    D.hirdetmenyTex.ujra(f.hirdetmeny);
    const k = f.katyu;
    D.katyuLyuk.visible = D.katyuViz.visible = !k || k === 'virag'; D.katyuViz.visible = !k;
    D.katyuFolt.visible = k === 'aszfalt'; D.katyuBoja.visible = !k; D.katyuVirag.visible = k === 'virag';
    D.katyuTex.ujra(k);
    D.mezUj.visible = !!f.mezStand; D.mezRegi.visible = !f.mezStand;
    D.kakas.visible = f.kvota === 'kakas';
    D.park.visible = !!f.pihenopark;
    D.plakatTex.ujra(f.reel);
  }

  // ------------------------------------------------------------ tesztkampók
  allapot() {
    return { nyitva: this.nyitva ? { npc: this.nyitva.n.id, node: this.nyitva.nodeId, sor: this.nyitva.sor, opciok: this.nyitva.opciok.map(o => o.szoveg + (o.tilt ? ` (${o.tilt})` : '')) } : null,
      npc: this.lista.map(n => ({ id: n.id, x: +n.obj.position.x.toFixed(1), z: +n.obj.position.z.toFixed(1), lat: n.obj.visible, ki: !!n.ki, jel: this._jel(n) })),
      hang: { mod: this.hangMod, fajlok: this.beszed.jegyzek ? Object.keys(this.beszed.jegyzek).length : null, szol: this.beszed.szol('npc') } };
  }
}
