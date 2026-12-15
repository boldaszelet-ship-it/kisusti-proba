// Kisüsti — a járókelők tudata (2026-11-27, „NPC-k viselkedése a GTA 6 alapján, erőforrás-takarékosan”).
// Az élő világ érzetét a nyílt világú városi játékok nem bonyolult MI-vel adják, hanem a játékosra adott apró,
// látható válaszokkal: odanéz, köszön, félrelép, ugrik az autó elől, utánakiabál, haragszik egy darabig.
// Ez a réteg pontosan ezt adja a meglévő gyalogosokra, új geometria és új hálóút nélkül:
//   • odanézés: 7 m-en belül, ha a játékos előtte van (120°-os látómező), 2–3,5 mp-ig követi a fejével;
//   • (a köszönést és az álló járókelő odafordulását a faluelet.js adja; a haragos járókelőt az kihagyja);
//   • személyes tér: 1,4 m-nél közelebb lágyan kitér (hátra, vagy ha ott pult/fal van, oldalra) (a játékos nem megy át rajta, ő sem a játékoson);
//   • lökdösődés: ha a játékos gyalog nekifut (> 2,5 m/s, 0,8 m), megtántorodik és rászól;
//   • autó elől: ha a játékos járműve 1,6 mp-en belül 2,4 m-nél közelebb érne hozzá, „ijedt” rándulás után
//     oldalra fut (a szabad oldalra), aztán utánakiabál és 8 mp-ig haragosan nézi — közben nem köszön;
//   • az autósok: ha a játékos 3 mp-nél tovább áll előttük az úton, rászólnak.
// Költség: a döntés 0,2 mp-enként fut, csak a 30 m-en belüli, látható gyalogosokra (14 figura: ~0,02 ms);
// képkockánként csak a kitérés tolása és a reakció-időzítők. A fej forgatását a szereplő (szereplo.js) már
// eleve csak 35 m-en belül számolja.
import * as THREE from 'three';

export const TUDAT = {
  tick: 0.2, hatokor: 30,
  nezTav: 7, nezKup: 0.5,            // cos(60°): a látómező fele
  terTav: 1.4, terEro: 5,
  lokTav: 0.8, lokSeb: 2.5,
  veszSeb: 4, veszIdo: 1.6, veszKoz: 2.4, veszTav: 18, kiterM: 3.2, rohanSeb: 4.4,
  haragIdo: 8, dudaIdo: 3,
};
const IJED = ['Hé! Majdnem elütött!', 'Vigyázzon már, az anyja keservit!', 'Részeg maga?!', 'Lassabban, nem a Hungaroringen van!'];
const LOK = ['Nem lát a szemétől?', 'Hohó, ne lökdösődjön!', 'Szépen kérem…', 'Na de kérem!'];
const DUDA = ['Na, menjen már arrébb!', 'Ott akar lakni az úton?', 'Haló! Itt közlekednek!'];

export class Jarokelok {
  /** npc: NpcRendszer. A játékos helyét és a vezetést az npc.jatekosPoz / npc.jatekosVezet adja. */
  constructor(npc) {
    this.npc = npc; this.t = 0;
    this.fej = new THREE.Vector3(); this.prev = null; this.v = new THREE.Vector2(); this.seb = 0;
    this.stat = { nez: 0, kiter: 0, ijed: 0, lok: 0, duda: 0, ms: 0 };
  }
  _mond(n, lista) {
    const r = this.npc.rnd, sor = lista[Math.floor(r() * lista.length)];
    return this.npc.onKiallt ? this.npc.onKiallt(n, sor) !== false : false;
  }
  _szereplo(n) { return n.obj.userData.szereplo || null; }
  _nez(n, ido) { const sz = this._szereplo(n); if (sz) sz.nez(this.fej); n.tuNezT = ido; }

  update(dt) {
    const N = this.npc, p = N.jatekosPoz; if (!p || dt <= 0) return;
    const t0 = performance.now();
    // a játékos sebessége (simítva) és a fej magassága
    if (this.prev) {
      const vx = (p.x - this.prev.x) / dt, vz = (p.z - this.prev.z) / dt;
      if (Math.hypot(vx, vz) < 60) { const k = Math.min(1, dt * 8); this.v.x += (vx - this.v.x) * k; this.v.y += (vz - this.v.y) * k; }
    } else this.prev = new THREE.Vector3();
    this.prev.copy(p); this.seb = this.v.length();
    this.fej.set(p.x, p.y + (N.jatekosVezet ? 1.3 : 1.65), p.z);

    // képkockánként: időzítők, személyes tér, reakciós fordulás
    for (const n of N.lista) {
      if (n.tipus !== 'gyalogos' || n.alszik) continue;
      if (n.tuNezT > 0 && (n.tuNezT -= dt) <= 0) { const sz = this._szereplo(n); if (sz && sz.nezCel === this.fej) sz.nez(null); }
      if (n.reag > 0) n.reag -= dt;
      if (n.rohan > 0) n.rohan -= dt;
      if (n.harag > 0) n.harag -= dt;
      if (n.tuCd > 0) n.tuCd -= dt;
      const o = n.obj.position, dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz);
      if (!N.jatekosVezet && d < TUDAT.terTav && d > 1e-3) {
        // lágy szétválás: a gyalogos tér ki (a játékost nem toljuk)
        // egyenesen hátra, ha ott fal/pult van, oldalra (±70°) lép ki
        const f = (TUDAT.terTav - d) / TUDAT.terTav * TUDAT.terEro * dt, ux = dx / d, uz = dz / d;
        for (const a of [0, 1.2, -1.2]) {
          const c = Math.cos(a), sn = Math.sin(a), nx = o.x + (ux * c - uz * sn) * f, nz = o.z + (ux * sn + uz * c) * f;
          if (!N._foglalt(nx, nz, 0.3)) { o.x = nx; o.z = nz; o.y = N.V.talaj(nx, nz); break; }
        }
        if (!n.tuTer) { n.tuTer = true; this.stat.kiter++; }
      } else if (d > TUDAT.terTav + 0.6) n.tuTer = false;
      if (n.fordulC && n.var > 0) {
        let dr = Math.atan2(this.fej.x - o.x, this.fej.z - o.z) - n.obj.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr));
        n.obj.rotation.y += dr * Math.min(1, dt * 5);
      } else if (n.var <= 0) n.fordulC = false;
    }

    this.t -= dt; if (this.t > 0) { this.stat.ms += performance.now() - t0; return; }
    this.t = TUDAT.tick;
    const R = N.rnd, vezet = N.jatekosVezet, sb = this.seb;
    for (const n of N.lista) {
      if (n.tipus === 'auto') { this._autos(n); continue; }
      if (n.tipus !== 'gyalogos' || n.alszik || !n.obj.visible) continue;
      const o = n.obj.position, dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz);
      if (d > TUDAT.hatokor) continue;
      if (n.uldoz) continue;

      // 1. jármű elől: legközelebbi megközelítés a játékos sebességvektora mentén
      if (vezet && sb > TUDAT.veszSeb && d < TUDAT.veszTav && !(n.rohan > 0)) {
        const vx = this.v.x, vz = this.v.y, tc = (dx * vx + dz * vz) / (sb * sb);
        if (tc > 0 && tc < TUDAT.veszIdo) {
          const mx = dx - vx * tc, mz = dz - vz * tc, miss = Math.hypot(mx, mz);
          if (miss < TUDAT.veszKoz) { this._kiter(n, vx / sb, vz / sb, mx, mz); continue; }
        }
      }
      // 2. lökdösődés gyalog
      if (!vezet && d < TUDAT.lokTav && sb > TUDAT.lokSeb && !(n.tuCd > 0)) {
        n.var = Math.max(n.var, 1.8); n.reag = 1.8; n.fordulC = true; n.tuCd = 6;
        this._szereplo(n)?.anim('szid'); this._nez(n, 4); this._mond(n, LOK); this.stat.lok++;
        continue;
      }
      // a haragos a játékost nézi (a faluelet.js köszönése kihagyja)
      if (n.harag > 0) { if (d < 20) this._nez(n, 0.5); continue; }
      if (vezet) continue;
      // a játékos az NPC látómezejében?
      const ry = n.obj.rotation.y, el = (-dx * Math.sin(ry) - dz * Math.cos(ry)) / (d || 1);
      // 4. odanézés
      if (d < TUDAT.nezTav && el > TUDAT.nezKup && !(n.tuNezT > 0) && !(n.tuCd > 0)) {
        this._nez(n, 2 + R() * 1.5); n.tuCd = 8 + R() * 7; this.stat.nez++;
      }
    }
    this.stat.ms += performance.now() - t0;
  }

  /** Kitérés a jármű elől: a szabadabb oldalra, a menetirányra merőlegesen. */
  _kiter(n, fx, fz, mx, mz) {
    const N = this.npc, o = n.obj.position;
    // amelyik oldalon már most van (a nyomvonalhoz képest), arra ugrik; ha az foglalt, a másikra
    let s = Math.sign(mx * -fz + mz * fx) || 1;
    const cel = sg => [o.x + -fz * sg * TUDAT.kiterM + fx * 0.8, o.z + fx * sg * TUDAT.kiterM + fz * 0.8];
    let c = cel(s); if (N._foglalt(c[0], c[1], 0.4)) { s = -s; c = cel(s); if (N._foglalt(c[0], c[1], 0.4)) c = cel(-s); }
    n.pts = [[o.x, o.z], c]; n.i = 1;
    n.var = 0.28; n.reag = 0.28; n.rohan = 1.6; n.harag = TUDAT.haragIdo; n.fordulC = false;
    n.tuIjedt = true;
    this._szereplo(n)?.anim('ijedt', { ujra: true });
    this._nez(n, 3);
    this.stat.ijed++;
    // a kiáltás a futás végén (a buborék a kitért figura fölött legyen olvasható)
    n.tuUtana = () => { n.var = Math.max(n.var, 2.2); n.reag = 2.2; n.fordulC = true; this._szereplo(n)?.anim('szid'); this._mond(n, IJED); };
  }

  /** Autós: ha a játékos sokáig áll előtte, rászól. */
  _autos(n) {
    // csak ha miatta áll (npc.js: a játékos a nyomvonalán, 14 m-en belül), nem a saját várakozásán
    if (!n.jatekosMiatt || n.var > 0 || !n.obj.visible) { n.dudaT = 0; return; }
    n.dudaT = (n.dudaT || 0) + TUDAT.tick;
    if (n.dudaT > TUDAT.dudaIdo && !(n.dudaCd > this.npc.ido)) {
      n.dudaCd = this.npc.ido + 12; this.stat.duda++;
      this.npc.onDuda?.(n);
      this._mond(n, DUDA);
    }
  }
}
