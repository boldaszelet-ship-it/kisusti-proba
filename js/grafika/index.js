// Kisüsti — Grafika: a világ képi rétege a renderer és a jelenet fölött. Az integrátor ezt hívja:
//
//   import { Grafika } from './js/grafika/index.js';
//   const G = new Grafika(renderer, scene, camera, { minoseg: 'magas', vilag: V });   // V = await epitVilag(...)
//   // képkockánként, a V.update(...) UTÁN:
//   G.update(dt, ora);          // ora: 0–24 (vagy {ora}); szél, napszak-színkorrekció, fű, füst, kontaktárnyék
//   G.render();                 // renderer.render(scene, camera) HELYETT
//   // ablakméret-változáskor, a renderer.setSize(...) UTÁN:
//   G.resize();
//   G.setMinoseg('kozepes');    // futás közben is (a shaderek egyszer újrafordulnak)
//   G.kontakt(obj, 0.45);       // kontaktárnyék egy mozgó tárgy alá (figura, jármű); G.kontaktTorol(obj)
//   G.ustFust(true|false);      // az üst kéményének füstje és a tűz (a játékállapot kapcsolja)
//
// Minőségszintek (mérés: tools/vilag_kepek.py --grafika-meres --gpu):
//   alacsony: közvetlen rajzolás (nincs utófeldolgozás), 1024-es árnyéktérkép, egyszerűbb ég; szél, füst, tűz,
//             kontaktárnyék, magassági köd, perem-fény, új víz — swiftshaderen is fut.
//   kozepes:  + HDR-lánc: bloom (lámpák, ablakok, tűz, nap), napszakos színkorrekció, vignetta, FXAA,
//             fűszálmező 30 m-en, 2048-as árnyéktérkép; 2026-11-28: napsugár-csóvák (negyed felbontás) és élesítés.
//   magas:    + mélységből számolt környezeti takarás (fél felbontás), fűszálmező 38 m-en, fémeken égbolt-tükröződés.
//             (4× MSAA mérve túl drága: HalfFloat többmintás cél ANGLE-Metalon +10…32 ms GPU; helyette FXAA.)
import * as THREE from 'three';
import './chunks.js';
import { Post } from './post.js';
import { napszakSzin } from './szin.js';
import { HANGULAT } from './hangulat.js';
import { SZEL, szelesAnyag, szelesKukorica, szelLep, szelLokesBe } from './szel.js';
import { FuMezo } from './fu.js';
import { Reszecskek, Nyomok, Legkor } from './reszecske.js';
import { KontaktArnyek } from './arnyek.js';
import { EG_U } from '../vilag/eg.js';
import { hash2 } from '../vilag/adat.js';
import { anyagMinoseg, PEREM_U } from './anyagok.js';
import { Matricak } from './matrica.js';
import { IDOJARAS } from './idojaras.js';
import { REGIONS, NODES, ROADS } from '../../data/regions.js';
import { TEREK, F } from '../vilag/adat.js';
import { realisKapcsol } from './realis/index.js';   // ?latvany=realis — kapcsolható realisztikus preset (TERV-v6)
import { IBL } from './ibl.js';   // M3a: HDRI-alapú környezeti fény (Magas)

export const MINOSEGEK = ['alacsony', 'kozepes', 'magas'];
// 2026-11-24 (látótáv-átalakítás, 185 m-es köd): a felszabaduló keret a közelre megy — fűmező 30/40 → 40/50 m,
// élesebb árnyék (44 → 40 m-es kiterjedés; magas: 4096-os térkép).
const PRESET = {
  alacsony: { post: null, fu: { sugar: 20, max: 20000, suruseg: 0.6 }, arnyek: 1024, arnyekE: 38, egLo: true, hdr: 1, perem: [0, 0] },
  kozepes: { post: { msaa: false, ao: false, bloom: true, fxaa: true, r11: true, bloomNegyed: true, sugar: true, eles: 0.6, mblur: 0.4, lut: 0.85, szemcse: 0.018 }, fu: { sugar: 40, max: 70000, suruseg: 0.85 }, arnyek: 2048, arnyekE: 40, egLo: false, hdr: 3, perem: [0.55, 0.35] },
  magas: { post: { msaa: false, ao: true, aoMinta: 6, bloom: true, fxaa: true, r11: true, bloomNegyed: true, sugar: true, eles: 0.7, mblur: 0.6, lut: 0.85, szemcse: 0.026, dof: true }, ibl: true, fu: { sugar: 50, max: 140000, suruseg: 0.95 }, arnyek: 4096, arnyekE: 40, egLo: false, hdr: 3, perem: [0.7, 0.55] },
};
export { PRESET };   // méréshez (A/B: egy-egy kapcsoló átírása, majd setMinoseg)
// növényréteg → [hajlékonyság, levélrezgés]
const SZEL_RETEG = { fa: [0.0045, 0.010], bokor: [0.02, 0.006], kis: [0.12, 0] };

/**
 * 60fps (2026-11-23): a three a rejtett (visible=false) ágakat is végigszámolja a mátrixfrissítésben. A tanyán a
 * 10,7 ezer objektumból 8,9 ezer rejtett felső szintű csoportban ül (belső terek, távoli szereplők, faluélet, kis
 * réteg). A jelenet saját frissítője ezeket átugorja, és amikor egy csoport újra látszik, az egész ágát kényszerítve
 * frissíti. A rejtett ág world-mátrixa addig a legutóbbi; a getWorldPosition továbbra is helyes (maga frissít).
 */
function rejtettAtugro(scene) {
  if (scene._rejtettAtugro) return; scene._rejtettAtugro = true;
  scene.updateMatrixWorld = function (force) {
    if (this.matrixAutoUpdate) this.updateMatrix();
    if (this.matrixWorldNeedsUpdate || force) { this.matrixWorld.copy(this.matrix); this.matrixWorldNeedsUpdate = false; force = true; }
    const ch = this.children;
    for (let i = 0, l = ch.length; i < l; i++) {
      const c = ch[i];
      if (!c.visible) { c._mwRejt = true; continue; }
      if (c._mwRejt) { c._mwRejt = false; c.updateMatrixWorld(true); } else c.updateMatrixWorld(force);
    }
  };
}

export class Grafika {
  constructor(renderer, scene, camera, o = {}) {
    this.r = renderer; this.scene = scene; this.camera = camera; this.V = o.vilag || null;
    rejtettAtugro(scene);
    this.skala = 1; this.dinFelb = o.dinFelbontas !== false;
    this._t0 = performance.now(); this.autoLe = !!o.autoLe; this.onAutoLe = o.onAutoLe || null;   // 60fps: a minőség magától lejjebb lép, ha a felbontás alja sem elég
    this.ora = 10; this.ki = { ao: true, bloom: true, msaa: true, fu: true, reszecske: true, kontakt: true, szel: true };
    this.post = null; this.fu = null;
    this.reszecske = new Reszecskek(scene);
    // élő világ (2026-11-18): mozgó kibocsátók nyomai (por, levél) és a kamera körüli légkör (pollen, lepke, szentjánosbogár)
    this.nyomok = new Nyomok(scene); this.legkor = new Legkor(scene); this.eso = 0; this.ki.elo = true;
    this.kontaktok = new KontaktArnyek(scene, this.V ? this.V.talaj : () => 0);
    this._szelez();
    this._emitterek();
    this._matricak();
    this._femek();
    this.setMinoseg(o.minoseg || 'magas');
    // a foltozott shader-részek (köd, perem-fény) a már lefordított anyagokra is érvényesek legyenek
    scene.traverse(m => { if (m.material) for (const mt of [].concat(m.material)) mt.needsUpdate = true; });
    realisKapcsol(this);   // csak ?latvany=realis / Beállítások → Látvány: Realisztikus esetén (grafika/realis/)
  }

  // ---------------------------------------------------------------- beállítás
  setMinoseg(q) {
    if (!PRESET[q]) q = 'magas';
    this.minoseg = q; const P = PRESET[q];
    this.post?.dispose(); this.post = null;
    if (P.post) this.post = new Post(this.r, { ...P.post, ao: P.post.ao && this.ki.ao, bloom: P.post.bloom && this.ki.bloom, msaa: P.post.msaa && this.ki.msaa, fxaa: P.post.fxaa || (P.post.msaa && !this.ki.msaa) });
    this.fu?.dispose(); this.fu = null;
    if (P.fu && this.V && this.ki.fu) this.fu = new FuMezo(this.scene, { ...P.fu, utk: this.V.utk });
    this.V?.ctx?.fak?.minoseg(q);   // v5b: a részletes fák köre
    this.legkorKi = q === 'alacsony';   // élő világ: alacsony preseten nincs pollen, lepke, szentjánosbogár
    this.matrica?.minoseg(q);
    anyagMinoseg(q);   // v5: alacsonyon a PBR normál- és ARM-térkép nélkül
    const tud = this.V?.terep?.material?.userData;
    if (tud?.uPbr) tud.uPbr.value = q === 'alacsony' ? 0 : 1;   // a talaj fotótextúrája (v4) „közepes” szinttől
    const eg = this.V?.eg;
    if (eg) {
      const L = eg.nap;
      if (L.shadow.mapSize.x !== P.arnyek || eg.arnyekE !== P.arnyekE) {
        L.shadow.mapSize.set(P.arnyek, P.arnyek); L.shadow.map?.dispose(); L.shadow.map = null;
        // v5: kisebb, a nézés irányába tolt árnyékkamera (eg.js) — éles közeli fa-árnyékok
        const E = P.arnyekE; Object.assign(L.shadow.camera, { left: -E, right: E, top: E, bottom: -E }); L.shadow.camera.updateProjectionMatrix(); eg.arnyekE = E;
        eg.texel = 2 * E / P.arnyek;
      }
      const sm = eg.sky.material, lo = !!P.egLo;
      if (!!sm.defines.EG_LO !== lo) { if (lo) sm.defines.EG_LO = 1; else delete sm.defines.EG_LO; sm.needsUpdate = true; }
      eg.hdr(P.hdr);
    }
    this.hdrK = P.hdr; this.perem = P.perem;
    // M3a: HDRI-környezet csak Magason (?ibl=0: kikapcsolva, A/B-méréshez); lejjebb lépve a régi félgömbfény és fém-környezet
    const iblBe = !!P.ibl && this.ki.ibl !== false && !/[?&]ibl=0/.test(typeof location !== 'undefined' ? location.search : '');
    if (iblBe && !this.ibl) this.ibl = new IBL(this);
    this.ibl?.kapcsol(iblBe);
    if (!iblBe && this.envRT) for (const m of this.fem || []) m.envMap = this.envRT.texture;
    this._kesz = false; this._kesz2 = false;
    return q;
  }
  /** Egy-egy réteg ki/bekapcsolása (méréshez): ao, bloom, msaa (helyette FXAA), fu, reszecske, kontakt, szel. */
  kapcsol(nev, be) {
    this.ki[nev] = be;
    if (nev === 'ao' || nev === 'bloom' || nev === 'fu' || nev === 'msaa') this.setMinoseg(this.minoseg);
    if (nev === 'reszecske') for (const M of Object.values(this.reszecske.meshes)) M.me.visible = be;
    if (nev === 'kontakt') this.kontaktok.im.visible = be;
    if (nev === 'szel') SZEL.ero.value = be ? 1 : 0;
    if (nev === 'elo') { this.nyomok.me.visible = be; this.legkor.por.visible = this.legkor.lepke.visible = be && !this.legkorKi; this.legkor.rajBe = be; szelLokesBe(be); for (const e of this.gozEmitterek || []) e.aktiv = be && this._ustBe !== false; this.reszecske.valT = 1; }
  }
  /**
   * v5b: dinamikus felbontás — a renderskála a mért képkockaidőhöz igazodik (cél: 60 fps). ms: az utolsó képkocka
   * ideje (a játékhurok dt-je ms-ban). Fél másodpercenként dönt (60fps, 2026-11-23; előtte 1 mp): 17,5 ms fölött
   * 0,08-dal lejjebb (25 ms fölött 0,15-dal), 13 ms alatt 0,05-dal feljebb; határ: alacsony 0,5, közepes/magas 0,6
   * (előtte 0,6/0,75) … 1. Ha a skála az alján van, és 6 döntésen át (3 mp) 20 ms fölött marad, és a játékos nem
   * választott minőséget (autoLe), egy fokkal lejjebb lép (magas → közepes, közepes → alacsony), menetenként egyszer,
   * az első 15 mp után. A HUD/UI nem érintett.
   */
  felbontasIgazit(ms) {
    if (!this.dinFelb) return this.skala;
    const a = this._fa ||= { n: 0, s: 0, lassu: 0 }; a.n++; a.s += ms;
    if (a.s < 500) return this.skala;
    const atl = a.s / a.n; a.n = 0; a.s = 0;
    const min = this.minoseg === 'alacsony' ? 0.5 : 0.6;
    let s = this.skala;
    if (atl > 17.5) s = Math.max(min, s - (atl > 25 ? 0.15 : 0.08)); else if (atl < 13) s = Math.min(1, s + 0.05);
    a.lassu = s <= min + 1e-6 && atl > 20 ? a.lassu + 1 : 0;
    if (a.lassu >= 6 && this.autoLe && !this._autoLeVolt && this.minoseg !== 'alacsony' && performance.now() - this._t0 > 15000) {   // az első 15 mp (shaderfordítás, betöltés) nem számít
      const q = this.minoseg === 'magas' ? 'kozepes' : 'alacsony';
      a.lassu = 0; this._autoLeVolt = true; this.setMinoseg(q); s = 0.8; this.onAutoLe?.(q);
    }
    if (s !== this.skala) this.skalaBeallit(s);
    return this.skala;
  }
  skalaBeallit(s) {
    this.alapPR ??= this.r.getPixelRatio();
    this.skala = s; this.r.setPixelRatio(this.alapPR * s); this.resize();
  }
  kontakt(obj, sx = 0.45, sz = sx, dy = 0) { this.kontaktok.add(obj, sx, sz, dy); }
  kontaktTorol(obj) { this.kontaktok.torol(obj); }
  ustFust(be) { this._ustBe = be; for (const e of this.ustEmitterek || []) e.aktiv = be; for (const e of this.gozEmitterek || []) e.aktiv = be && this.ki.elo; this.reszecske.valT = 1; }

  /** A növényzet anyagainak szeles másolata (InstancedMesh a fa/bokor/kis cellákban, a kukoricatábla oldala). */
  _szelez() {
    let n = 0;
    this.scene.traverse(o => {
      if (o.isInstancedMesh && o.parent?.name) {
        const L = SZEL_RETEG[o.parent.name.split(':')[0]];
        if (L && !o.material.userData?.szel) { o.material = szelesAnyag(o.material, L[0], L[1]); n++; }
      }
      if (o.isMesh && o.name === 'kukorica-oldal') szelesKukorica(o.material);
    });
    this.szelesHalok = n;
  }
  /** Füst a kémények egy részéből (háztartásonként más), az üst kéményéből és tűz az üst alatt, vízsugár a kutakból. */
  _emitterek() {
    const V = this.V; if (!V) return;
    for (const k of V.ctx.kemenyek || []) {
      const h = hash2(Math.floor(k.x * 3), Math.floor(k.z * 3));
      if (h < 0.45) this.reszecske.add('fust', { x: k.x, y: k.y, z: k.z }, 0.45 + h, 0.8 + h * 0.4);
    }
    this.ustEmitterek = [];
    const still = V.tanya?.still;
    if (still) {
      this.ustEmitterek.push(this.reszecske.add('fust', { obj: still, off: [0, 4.45, -0.5] }, 0.85, 0.7));
      this.ustEmitterek.push(this.reszecske.add('tuz', { obj: still, off: [0, 0.12, 0.62] }, 1, 0.75));
      // élő világ: gőz a hűtőkád és a csőcsatlakozás fölött
      this.gozEmitterek = [this.reszecske.add('goz', { obj: still, off: [1.55, 1.25, 0] }, 1, 0.9), this.reszecske.add('goz', { obj: still, off: [1.45, 2.0, 0] }, 0.5, 0.45)];
      this.ustEmitterek.push(...this.gozEmitterek);
    }
    for (const s of V.ctx.szokokutak || []) this.reszecske.add('viz', { x: s.x, y: s.y, z: s.z }, 1, s.meret || 1);
  }

  /** G (2026-12-10): talaj-matricák a települések útjain és a major betonján; a lámpák tükörcsíkja a nedves aszfalton. */
  _matricak() {
    const V = this.V; if (!V) return;
    const tel = REGIONS.filter(r => ['falu', 'felveg', 'kisvaros', 'major'].includes(r.id));
    const bent = (x, z) => tel.some(r => Math.hypot(x - r.center[0], z - r.center[1]) < r.r * 1.15);
    const utak = ROADS.map(([a, b]) => [...NODES[a], ...NODES[b]]);
    const teruletek = TEREK.filter(t => t.kod === F.BETON || (t.kod === F.BURKOLAT && t.x > 430 && t.w * t.d > 600));
    this.matrica = new Matricak(this.scene, { talaj: V.talaj, utak, bent, teruletek, lampak: V.ctx?.lampak || V.eg?.lampak || [] });
  }
  /** Környezeti térkép a fémes anyagokra (réz üst, toronygomb, kerékpártartó): az ég színátmenetéből és a barnás
   *  talajból PMREM-mel. Közepes/magas minőségen félóránként (játékidő) frissül, alacsonyon egyszer készül. */
  _femek() {
    this.fem = [];
    this.scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) if (m.isMeshStandardMaterial && m.metalness >= 0.5 && !this.fem.includes(m)) this.fem.push(m); });
    if (!this.fem.length) return;
    this.pmrem = new THREE.PMREMGenerator(this.r);
    this.envScene = new THREE.Scene();
    this.envMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: { top: EG_U.top, hor: EG_U.hor, sunDir: EG_U.sunDir, sunCol: EG_U.sunCol, fold: { value: new THREE.Color(0x4a3e2c) } },
      vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 top, hor, sunDir, sunCol, fold; varying vec3 vD;
        void main(){ vec3 d = normalize(vD); vec3 c = mix(hor, top, pow(max(d.y, 0.0), 0.5));
          c = mix(c, fold * (0.4 + 0.6 * hor), smoothstep(0.02, -0.12, d.y));
          c += sunCol * pow(max(dot(d, sunDir), 0.0), 40.0) * 3.0;
          gl_FragColor = vec4(c, 1.0); }`,
    });
    this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), this.envMat));
    this.envOra = -99;
  }
  _kornyezetFrissit(ora, dt = 0) {
    if (this.ibl?.aktiv) {   // M3a: a HDRI-környezet a fémeken is (a régi égbolt-PMREM pihen)
      if (this.ibl.update(dt, ora)) for (const m of this.fem || []) { if (m.envMap !== this.ibl.rt.texture) { m.envMap = this.ibl.rt.texture; m.envMapIntensity = m.userData.envK ?? 1; m.needsUpdate = true; } }
      return;
    }
    if (!this.pmrem) return;
    if (this.minoseg === 'alacsony' ? this.envOra > -99 : Math.abs(ora - this.envOra) < 0.5) return;
    this.envOra = ora;
    const rt = this.pmrem.fromScene(this.envScene, 0, 0.1, 100, { size: 64 });
    for (const m of this.fem) { m.envMap = rt.texture; m.envMapIntensity = 0.9; m.needsUpdate = m.needsUpdate || !this.envRT; }
    this.envRT?.dispose(); this.envRT = rt;
  }

  // ---------------------------------------------------------------- képkocka
  /** dt: mp; napszak: óra (0–24) vagy {ora}. */
  update(dt, napszak) {
    const ora = typeof napszak === 'number' ? napszak : (napszak?.ora ?? this.ora);
    this.ora = ora;
    const cam = this.camera.position;
    if (this.ki.szel) szelLep(dt, cam); else SZEL.ido.value += dt;
    this._kornyezetFrissit(ora, dt);
    if (this.fu) { if (!this._kesz) this.fu.mostMind(cam, this.camera); else this.fu.update(cam, 2, this.camera); }
    this.V?.terep?.lod?.(cam);
    this._kesz = true;
    if (this.ki.kontakt) this.kontaktok.update(cam);
    // v5b: az árnyéktérkép minden második képkockán frissül (30 Hz-es árnyék: −40…50% árnyékköltség); kameraugrásnál
    // (teleport, beszállás) és minőségváltáskor azonnal. Az árnyékmátrix a térképpel együtt frissül, így nincs elcsúszás.
    const sm = this.r.shadowMap, cp = this._cp ||= cam.clone();
    sm.autoUpdate = false;
    this._fr = (this._fr || 0) + 1;
    sm.needsUpdate = this._fr % 2 === 0 || !this._kesz2 || cp.distanceToSquared(cam) > 4;
    cp.copy(cam); this._kesz2 = true;
    // füst színe: a félgömbfény (ég) és a nap járuléka; reggel és este erősebb (főzés, fűtés)
    const eg = this.V?.eg;
    if (eg && this.ki.reszecske) {
      const c = this._c1 ||= new THREE.Color(), c2 = this._c2 ||= new THREE.Color();
      c.copy(eg.hemi.color).multiplyScalar(eg.hemi.intensity * 0.5).add(c2.copy(eg.nap.color).multiplyScalar(eg.nap.intensity * 0.2));
      c.r = Math.min(c.r, 0.95); c.g = Math.min(c.g, 0.95); c.b = Math.min(c.b, 0.95);
      c2.copy(c).multiplyScalar(0.5);
      this.reszecske.update(dt, cam, c, c2);
    }
    if (eg && this.ki.elo) {
      // a nyomok és a légkör fénye: ég + nap; a pollen a nap felé nézve csillog, éjjel szentjánosbogarak
      const f = this._c3 ||= new THREE.Color();
      f.copy(eg.hemi.color).multiplyScalar(eg.hemi.intensity * 0.55).add((this._c4 ||= new THREE.Color()).copy(eg.nap.color).multiplyScalar(eg.nap.intensity * 0.35));
      f.r = Math.min(f.r, 1.2); f.g = Math.min(f.g, 1.2); f.b = Math.min(f.b, 1.2);
      this.nyomok.update(dt, f);
      const sy = EG_U.sunDir.value.y, nap = THREE.MathUtils.clamp(sy * 5, 0, 1) * (1 - this.eso), ej = THREE.MathUtils.clamp(-sy * 8, 0, 1) * (1 - this.eso) * (ora > 4 && ora < 12 ? 0 : 1);
      // szúnyograj: amikor a nap alacsonyan jár, de még fent van (alkony, hajnal) — ellenfényben látszik; éjjel nem
      const sm = THREE.MathUtils.smoothstep, raj = sm(sy, -0.03, 0.03) * (1 - sm(sy, 0.2, 0.34)) * (ora > 14 ? 1 : 0.7) * (1 - this.eso);
      if (this.legkorKi) this.legkor.por.visible = this.legkor.lepke.visible = this.legkor.raj.visible = false;
      else this.legkor.update(dt, cam, this.V.talaj(cam.x, cam.z), nap, ej, EG_U.sunCol.value, f, EG_U.sunDir.value, raj, this.V.talaj);
    }
    if (eg) {   // G: peremfény a szereplőkön és a járműveken — az ég és a nap színe, preset szerinti erővel; éjjel holdkék alsó határ
      const [pk, kt] = this.perem || [0, 0], c = this._c5 ||= new THREE.Color(), PU = PEREM_U.hkPerem.value;
      c.copy(eg.hemi.color).multiplyScalar(eg.hemi.intensity * 0.55).add((this._c6 ||= new THREE.Color()).copy(eg.nap.color).multiplyScalar(eg.nap.intensity * 0.45));
      PU.x = Math.max(c.r, 0.05) * pk; PU.y = Math.max(c.g, 0.07) * pk; PU.z = Math.max(c.b, 0.12) * pk; PU.w = kt;
    }
    if (this.matrica && eg) this.matrica.update(cam, !!eg.izzok?.visible, IDOJARAS.nedv, this.hdrK);
    if (this.post) {
      const S = napszakSzin(ora), U = this.post.u;
      // v6 hangulat-preset: a nappali szorzók a nap magasságával (eg.nap-ból) súlyozva; este és éjjel a régi korrekció
      const hN = eg ? THREE.MathUtils.clamp(EG_U.sunDir.value.y * 4, 0, 1) : 1, H = HANGULAT, m = (k, v) => 1 + (v - 1) * hN * (k ?? 1);
      U.exposure.value = S.exposure; U.wb.value.set(S.wb[0] * m(1, H.wb[0]), S.wb[1] * m(1, H.wb[1]), S.wb[2] * m(1, H.wb[2]));
      U.contrast.value = S.contrast * m(1, H.kontraszt); U.saturation.value = S.saturation * m(1, H.tel);
      U.shadowTint.value.set(...S.shadowTint); U.highTint.value.set(...S.highTint); U.lift.value.set(...S.lift);
      U.bloomK.value = S.bloom * this.post.bloomSzorzo; U.sunDir.value.copy(EG_U.sunDir.value);
      const sc = EG_U.sunCol.value, up = THREE.MathUtils.clamp(EG_U.sunDir.value.y * 6 + 0.3, 0, 1);
      U.sunCol.value.set(sc.r, sc.g, sc.b); U.szorasK.value = S.szoras * up * m(1, H.szoras);
      this.post.sugarAlap = S.sugar * (1 - this.eso);
      // M3a: LUT-súlyok a nap magassága szerint (nyár / aranyóra / éj); mélységélesség átvezetőben
      { const y = EG_U.sunDir.value.y, ss = THREE.MathUtils.smoothstep, nap = ss(y, 0.12, 0.42), ej = 1 - ss(y, -0.14, 0.0);
        U.lutW.value.set(nap, Math.max(0, 1 - nap - ej), ej);
        // 2026-12-14 (bírálat): naplementében a LUT 0,85-ös súlya a bordó fényre rátéve a tárgyakat feketébe nyomta — aranyórán ~0,5
        U.lutK.value = (this.post.o.lut ?? 0) * (1 - 0.42 * Math.max(0, 1 - nap - ej)); }
      this.post.dofCel = this.ki.dof !== false && typeof document !== 'undefined' && document.body.classList.contains('tt-atvezeto') ? 1 : 0;
      this.post.mblurK = this.ki.mblur === false ? 0 : THREE.MathUtils.smoothstep(this.jarmuSeb || 0, 25, 90);   // G: csak vezetés közben (jatek.js: G.jarmuSeb km/h)   // 2026-11-28: napsugár (fénycsóva) a napszak szerint
    }
  }
  render() {
    const most = performance.now();
    if (this._rt != null) { const d = most - this._rt; if (d < 100) this.felbontasIgazit(d); }   // szünet (lapváltás) nem számít
    this._rt = most;
    if (this.post) this.post.render(this.scene, this.camera);
    else { this.r.setRenderTarget(null); this.r.render(this.scene, this.camera); }
  }
  resize() {
    if (!this.post) return;
    const s = this.r.getDrawingBufferSize(new THREE.Vector2());
    this.post.setSize(s.x, s.y);
  }
  /** Állapot méréshez. */
  info() {
    return { minoseg: this.minoseg, fuSzalak: this.fu?.n ?? 0, szelesHalok: this.szelesHalok, emitterek: this.reszecske.emitterek.length, kontakt: this.kontaktok.lista.length, matrica: this.matrica?.db ?? 0, nyomok: this.nyomok.db, post: this.post ? { ...this.post.o } : null,
      ibl: this.ibl ? { aktiv: this.ibl.aktiv, frissites: this.ibl.db, w: this.ibl.w } : null, dof: this.post?.dofK ?? 0 };
  }
  dispose() { this.ibl?.dispose(); this.envRT?.dispose(); this.pmrem?.dispose(); this.post?.dispose(); this.fu?.dispose(); this.reszecske.dispose(); this.nyomok.dispose(); this.legkor.dispose(); this.kontaktok.dispose(); this.matrica?.dispose(); }
}
