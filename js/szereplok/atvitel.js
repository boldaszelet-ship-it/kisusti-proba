// Kisüsti — animáció-átvitel (retarget) Node alatt: Quaternius Universal Animation Library → a Kisüsti-figurák
// csontváza (Quaternius Ultimate Modular Men/Women, nemenként külön, mert a csontok nyugalmi helyzete eltér),
// plusz a saját, kulcskockázott mozdulatok (iszik, koccint, átad, ijedt, szid, örül), amelyek az átvitt
// álló-animációra épülnek. Kimenet: anim_ferfi.json, anim_no.json (AnimationClip.toJSON tömb + mért sebességek).
//
// Futtatás (a tools/szereplo_epit.py hívja):
//   node --import game/js/szereplok/node_three.js game/js/szereplok/atvitel.js <UAL1_Standard.glb> <kimeneti mappa>
//
// Módszer: mindkét csontváz T-pózban áll nyugalomban, ezért csontonként a világtérbeli elfordulás-különbséget
// visszük át:  Q_cél(t) = Q_forrás(t) · Q_forrás_nyug⁻¹ · Q_cél_nyug,  a csípő elmozdulását a lábhossz arányával.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import fs from 'node:fs';
import path from 'node:path';

const [ualPath, outDir] = process.argv.slice(2);
const FPS = 30;

const load = p => new Promise((res, rej) => {
  const b = fs.readFileSync(p);
  new GLTFLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '', res, rej);
});

// UAL-csont → figura-csont (a GLTFLoader a pontot kiveszi a nevekből: 'UpperArm.L' → 'UpperArmL')
const MAP = {
  pelvis: 'Hips', spine_01: 'Abdomen', spine_02: 'Torso', spine_03: 'Chest', neck_01: 'Neck', Head: 'Head',
};
for (const [s, t] of [['l', 'L'], ['r', 'R']]) {
  Object.assign(MAP, {
    [`clavicle_${s}`]: `Shoulder${t}`, [`upperarm_${s}`]: `UpperArm${t}`, [`lowerarm_${s}`]: `LowerArm${t}`, [`hand_${s}`]: `Wrist${t}`,
    [`thigh_${s}`]: `UpperLeg${t}`, [`calf_${s}`]: `LowerLeg${t}`, [`foot_${s}`]: `Foot${t}`,
  });
  for (const [f, F] of [['index', 'Index'], ['middle', 'Middle'], ['ring', 'Ring'], ['pinky', 'Pinky'], ['thumb', 'Thumb']])
    for (let i = 1; i <= 3; i++) MAP[`${f}_0${i}_${s}`] = `${F}${i}${t}`;
}

// a játék animációnevei → UAL-klip
const UAL = {
  all_feszes: 'Idle_Loop', setal: 'Walk_Loop', setal_hivatalos: 'Walk_Formal_Loop', fut: 'Jog_Fwd_Loop', rohan: 'Sprint_Loop',
  beszel: 'Idle_Talking_Loop', ul: 'Sitting_Idle_Loop', ul_beszel: 'Sitting_Talking_Loop', leul: 'Sitting_Enter', feláll: 'Sitting_Exit',
  tancol: 'Dance_Loop', vezet: 'Driving_Loop', felvesz: 'PickUp_Table', nyul: 'Interact', szerel: 'Fixing_Kneeling',
  megrezzen: 'Hit_Chest', guggol: 'Crouch_Idle_Loop', tol: 'Push_Loop',
};
// v9 (2026-12-11, js/eroszak/): a verekedés és a halál klipjei külön fájlba (anim_harc_<nem>.json), hogy a régi 32 klip
// bájtra azonos maradjon; a játék lustán tölti (eroszak/anim.js). Futtatás: … atvitel.js <UAL.glb> <mappa> --harc
const HARC = process.argv.includes('--harc');
// M3b (2026-12-13): bővített mozdulatkönyvtár külön fájlba (anim_bovit_<nem>.json): a UAL2 (CC0) klipjei, a UAL1 eddig
// nem használt klipjei és saját táncok/gesztusok (lagzi, pap, vadász). A régi 32 + 6 klip bájtra azonos marad.
// Futtatás: … atvitel.js <UAL1_Standard.glb> <mappa> --bovit <UAL2_Standard.glb>
const BOVIT = process.argv.includes('--bovit') ? process.argv[process.argv.indexOf('--bovit') + 1] : null;
const UAL_BOVIT = {
  karba: [2, 'Idle_FoldArms_Loop'], nemet_int: [2, 'Idle_No_Loop'], bolint: [2, 'Yes'], telefonal: [2, 'Idle_TalkingPhone_Loop'],
  cipel: [2, 'Walk_Carry_Loop'], dob: [2, 'OverhandThrow'], horog: [2, 'Melee_Hook'], hatraesik: [2, 'Hit_Knockback'],
  korlat: [2, 'Idle_Rail_Loop'], korlat_hiv: [2, 'Idle_Rail_Call'], lampas: [2, 'Idle_Lantern_Loop'], feltapaszkodik: [2, 'LayToIdle'],
  fat_vag: [2, 'TreeChopping_Loop'], ital: [2, 'Consume'], lada_nyit: [2, 'Chest_Open'], kapal: [2, 'Farm_Harvest'],
  lopakodik: [1, 'Crouch_Fwd_Loop'], gurul: [1, 'Roll'], pisztoly_celoz: [1, 'Pistol_Aim_Neutral'], pisztoly_lo: [1, 'Pistol_Shoot'],
  uszik: [1, 'Swim_Fwd_Loop'], uszik_all: [1, 'Swim_Idle_Loop'], faklya: [1, 'Idle_Torch_Loop'], ugrik: [1, 'Jump_Start'],
};
const UAL_HARC = { ut_jab: 'Punch_Jab', ut_kereszt: 'Punch_Cross', lendit: 'Sword_Attack', talalat_fej: 'Hit_Head', talalat_test: 'Hit_Chest', hal: 'Death01' };
const ISMETLODO_BOVIT = new Set(['karba', 'telefonal', 'cipel', 'korlat', 'lampas', 'fat_vag', 'lopakodik', 'pisztoly_celoz', 'uszik', 'uszik_all', 'faklya',
  'tanc_csardas', 'tanc_ugral', 'tanc_paros', 'tanc_lassu', 'tanc_fellepo', 'tapsol', 'imadkozik', 'puska_tart', 'reszeg', 'reszeg_setal', 'nemet_int']);
const ISMETLODO = new Set(['konyokol', 'ul_iszik', 'ul_konyokol', 'gesztikulal', 'csipore', 'ul_gesztikulal', 'all_feszes', 'all', 'setal', 'setal_hivatalos', 'fut', 'rohan', 'beszel', 'ul', 'ul_beszel', 'tancol', 'vezet', 'guggol', 'tol', 'ijedt', 'szid']);

function bonesOf(root) {
  const m = {}; root.traverse(o => { if (o.isBone) m[o.name] = o; }); return m;
}
function depthSorted(bones) {
  const d = b => { let n = 0; for (let p = b.parent; p; p = p.parent) n++; return n; };
  return Object.values(bones).sort((a, b) => d(a) - d(b));
}
const wq = o => o.getWorldQuaternion(new THREE.Quaternion());
/** A glTF-csomópontok alapállása nem a kötési (bind) póz: a csontvázat a kötési mátrixokból állítjuk vissza. */
function kotesiPoz(gltf) { let sk = null; gltf.scene.traverse(o => { if (o.isSkinnedMesh && !sk) sk = o.skeleton; }); sk.pose(); gltf.scene.updateMatrixWorld(true); }
const wp = o => o.getWorldPosition(new THREE.Vector3());

async function main() {
  const src = await load(ualPath);
  const rmPath = ualPath.replace(/\.glb$/, '_RM.glb');
  const srcRM = fs.existsSync(rmPath) ? await load(rmPath) : null;
  kotesiPoz(src); if (srcRM) kotesiPoz(srcRM);
  // M3b (2026-12-13): több forrás (UAL1 + UAL2, azonos „universal” csontváz) — a mintavétel az aktuális F-ből olvas
  function forrasOf(g, rm = null) {
    const S = bonesOf(g.scene), sRestQ = {}, sRestP = {};
    for (const n in S) { sRestQ[n] = wq(S[n]); sRestP[n] = wp(S[n]); }
    return { g, rm, S, sRestQ, sRestP, sLeg: sRestP.pelvis.y - sRestP.foot_l.y };
  }
  const F1 = forrasOf(src, srcRM);
  let F2 = null;
  if (BOVIT) { const g2 = await load(BOVIT); kotesiPoz(g2); F2 = forrasOf(g2); }
  let F = F1;
  const { S, sRestQ, sRestP, sLeg } = F1;

  for (const [nem, fajl, umcCache] of [['ferfi', 'ferfi.glb', 'M_Farmer.glb'], ['no', 'no.glb', 'W_Casual.glb']]) {
    const tgt = await load(path.join(outDir, fajl));
    kotesiPoz(tgt);
    const T = bonesOf(tgt.scene);
    const order = depthSorted(T);
    const tRestQ = {}, tRestLocal = {}, tRestP = {};
    for (const n in T) { tRestQ[n] = wq(T[n]); tRestLocal[n] = T[n].quaternion.clone(); tRestP[n] = wp(T[n]); }
    const tLeg = tRestP.Hips.y - tRestP.FootL.y;
    let k = tLeg / sLeg;
    const inv = {}; for (const s in MAP) inv[MAP[s]] = s;
    // A Quaternius-figura csontváza: Root → Body → {Hips → törzs, UpperLeg → LowerLeg}, a FootL/R viszont a Root
    // gyereke (IK-cél). Ezért (1) a csípő elmozdulását a Body viszi (különben a comb a helyén marad, és ülésnél a
    // térd a csípő fölé kerül), (2) a lábfej helyét a lábszár végéből számoljuk minden kockán.
    const POZ = ['Body', 'Hips', 'FootL', 'FootR'];
    const restPos = {}; for (const n of POZ) restPos[n] = T[n].position.clone();
    const bodyParentInv = T.Body.parent.matrixWorld.clone().invert();
    const labfejOffset = {}; for (const o of ['L', 'R']) labfejOffset[o] = T[`LowerLeg${o}`].worldToLocal(tRestP[`Foot${o}`].clone());
    /** a lábfejek pozíciója a lábszár végén (a többi csont már beállítva, a mátrixok frissítve) */
    function labfejek(pos) {
      for (const o of ['L', 'R']) pos[`Foot${o}`] = T[`Foot${o}`].parent.worldToLocal(T[`LowerLeg${o}`].localToWorld(labfejOffset[o].clone()));
    }
    const kimenet = [], meta = { lab: k, seb: {} };

    /** Egy forrásállapotból (a forrásjelenet aktuális pózából) a cél lokális kvaterniói és pozíciói. */
    function poseFromSource() {
      const worldQ = {}, local = {};
      for (const b of order) {
        const pw = T[b.parent.name] && worldQ[b.parent.name] ? worldQ[b.parent.name] : wq(b.parent);
        let w;
        if (inv[b.name] && F.S[inv[b.name]]) {
          const s = inv[b.name];
          w = wq(F.S[s]).multiply(F.sRestQ[s].clone().invert()).multiply(tRestQ[b.name]);
          local[b.name] = pw.clone().invert().multiply(w);
        } else {
          local[b.name] = tRestLocal[b.name].clone();
          w = pw.clone().multiply(local[b.name]);
        }
        worldQ[b.name] = w;
      }
      const d = wp(F.S.pelvis).sub(F.sRestP.pelvis).multiplyScalar(k);
      const pos = { Hips: restPos.Hips.clone(), Body: tRestP.Body.clone().add(d).applyMatrix4(bodyParentInv) };
      for (const n in local) T[n].quaternion.copy(local[n]);
      for (const n in pos) T[n].position.copy(pos[n]);
      tgt.scene.updateMatrixWorld(true);
      labfejek(pos);
      return { local, pos };
    }
    function toClip(name, frames, dur) {
      const times = frames.map((_, i) => Math.min(dur, i / FPS));
      const tracks = [];
      for (const n of Object.keys(frames[0].local)) {
        if (!inv[n]) continue;          // csak az átvitt csontok kapnak sávot
        const v = []; for (const f of frames) { const q = f.local[n]; v.push(q.x, q.y, q.z, q.w); }
        tracks.push(new THREE.QuaternionKeyframeTrack(n + '.quaternion', times, v));
      }
      for (const n of POZ) {
        const v = []; for (const f of frames) { const p = f.pos[n]; v.push(p.x, p.y, p.z); }
        tracks.push(new THREE.VectorKeyframeTrack(n + '.position', times, v));
      }
      const c = new THREE.AnimationClip(name, dur, tracks); c.optimize();
      return c;
    }
    function sampleUAL(clipName, forras = F1) {
      F = forras; k = tLeg / F.sLeg;
      const src = F.g;
      const clip = src.animations.find(a => a.name === clipName);
      if (!clip) throw new Error('nincs ilyen klip a forrásban: ' + clipName);
      const mixer = new THREE.AnimationMixer(src.scene);
      const act = mixer.clipAction(clip); act.play();
      const n = Math.max(2, Math.round(clip.duration * FPS) + 1), frames = [];
      for (let i = 0; i < n; i++) {
        mixer.setTime(Math.min(clip.duration, i / FPS));
        src.scene.updateMatrixWorld(true);
        frames.push(poseFromSource());
      }
      act.stop(); mixer.uncacheRoot(src.scene);
      // nyugalmi helyzet vissza
      for (const nm in S) { /* a következő klip mixere úgyis felülírja */ }
      return { frames, dur: clip.duration };
    }
    const kesz = {};
    for (const [nev, cn] of Object.entries(HARC ? UAL_HARC : BOVIT ? UAL_BOVIT : UAL)) {
      const [forras, klipnev] = Array.isArray(cn) ? [cn[0] === 2 ? F2 : F1, cn[1]] : [F1, cn];
      const { frames, dur } = sampleUAL(klipnev, forras);
      kesz[nev] = { frames, dur };
      kimenet.push(toClip(nev, frames, dur));
    }
    if (BOVIT) for (const [nev, cn] of [['_setal', 'Walk_Loop']]) kesz[nev] = sampleUAL(cn, F1);   // csak alapnak
    if (HARC) {
      const json = kimenet.map(c => { const j = THREE.AnimationClip.toJSON(c); j.loop = false; for (const t of j.tracks) { t.times = t.times.map(x => +x.toFixed(4)); t.values = t.values.map(x => +x.toFixed(3)); } return j; });
      const out = path.join(outDir, `anim_harc_${nem}.json`);
      fs.writeFileSync(out, JSON.stringify({ forras: 'Quaternius Universal Animation Library [Standard] (CC0) → retarget: Punch_Jab, Punch_Cross, Sword_Attack, Hit_Head, Hit_Chest, Death01', fps: FPS, klipek: json }));
      console.log(`${path.basename(out)}: ${json.length} klip, ${Math.round(fs.statSync(out).size / 1024)} KB`);
      continue;
    }
    // természetes haladási sebesség (m/s, a cél lábhosszával skálázva) a gyökérmozgásos változatból
    if (srcRM && !BOVIT) {
      for (const nev of ['setal', 'setal_hivatalos', 'fut', 'rohan']) {
        const clip = srcRM.animations.find(a => a.name === UAL[nev]);
        const mixer = new THREE.AnimationMixer(srcRM.scene); const act = mixer.clipAction(clip); act.play();
        const R = bonesOf(srcRM.scene);
        mixer.setTime(0); srcRM.scene.updateMatrixWorld(true); const a = wp(R.pelvis);
        mixer.setTime(clip.duration - 1e-4); srcRM.scene.updateMatrixWorld(true); const b = wp(R.pelvis);
        meta.seb[nev] = +(Math.hypot(b.x - a.x, b.z - a.z) / clip.duration * k).toFixed(3);
        act.stop();
      }
    }

    // a modulos csomag saját klipjei (azonos csontváz, átvitel nélkül): a nyugodt falusi állás és az integetés
    const umc = path.join(process.env.HOME, '.cache/kisusti-szereplok', umcCache);
    const ug = await load(umc); kotesiPoz(ug);
    function sampleTarget(clip) {
      const mixer = new THREE.AnimationMixer(T.Root || order[0]);
      const tr = clip.tracks.filter(t => {
        const [b, p] = t.name.split('.');
        return (p === 'quaternion' && inv[b]) || (p === 'position' && POZ.includes(b));
      });
      const c = new THREE.AnimationClip(clip.name, clip.duration, tr);
      for (const b of order) b.quaternion.copy(tRestLocal[b.name]);
      for (const n of POZ) T[n].position.copy(restPos[n]);
      const act = mixer.clipAction(c); act.play();
      const n = Math.max(2, Math.round(clip.duration * FPS) + 1), frames = [];
      for (let i = 0; i < n; i++) {
        mixer.setTime(Math.min(clip.duration, i / FPS));
        const local = {}; for (const b of order) local[b.name] = b.quaternion.clone();
        const pos = {}; for (const p of POZ) pos[p] = T[p].position.clone();
        frames.push({ local, pos });
      }
      act.stop(); mixer.uncacheRoot(mixer.getRoot());
      return { frames, dur: clip.duration };
    }
    for (const [sajat, eredeti] of [['all', 'CharacterArmature|Idle_Neutral'], ['integet', 'CharacterArmature|Wave']]) {
      const c = ug.animations.find(a => a.name === eredeti);
      const f = sampleTarget(c); kesz[sajat] = f;
      if (!BOVIT) kimenet.push(toClip(sajat, f.frames, f.dur));
    }
    // ---------------------------------------------------------------- saját mozdulatok az álló pózra építve
    const V = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
    const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
    const smooth = t => t * t * (3 - 2 * t);
    /** csatorna-kulcsok: [[t, érték, súly]] — érték: irányvektor (aim) vagy szög (fok, forgatás) */
    function sample(keys, t) {
      if (t <= keys[0][0]) return [keys[0][1], keys[0][2]];
      for (let i = 1; i < keys.length; i++) {
        const [t1, v1, w1] = keys[i], [t0, v0, w0] = keys[i - 1];
        if (t <= t1) {
          const a = smooth((t - t0) / Math.max(1e-6, t1 - t0));
          const v = typeof v0 === 'number' ? v0 + (v1 - v0) * a : v0.clone().lerp(v1, a).normalize();
          return [v, w0 + (w1 - w0) * a];
        }
      }
      const l = keys[keys.length - 1]; return [l[1], l[2]];
    }
    function applyLocal(fr) {
      for (const n in fr.local) T[n].quaternion.copy(fr.local[n]);
      for (const n in fr.pos) T[n].position.copy(fr.pos[n]);
      tgt.scene.updateMatrixWorld(true);
    }
    const tmpQ = new THREE.Quaternion();
    function setWorld(b, nw) { const pw = wq(b.parent); b.quaternion.copy(pw.invert().multiply(nw)); b.updateMatrixWorld(true); }
    function aim(bn, cn, dir, w) {
      const b = T[bn], c = T[cn];
      const cur = wp(c).sub(wp(b)).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(cur, dir);
      tmpQ.identity().slerp(q, w);
      setWorld(b, tmpQ.clone().multiply(wq(b)));
    }
    function turn(bn, axis, deg, w) {
      const q = new THREE.Quaternion().setFromAxisAngle(axis, THREE.MathUtils.degToRad(deg * w));
      setWorld(T[bn], q.multiply(wq(T[bn])));
    }
    /** csat: [{tipus:'aim', csont, gyerek, kulcsok} | {tipus:'fordit', csont, tengely, kulcsok, rezges?:[fok, Hz]}] */
    function author(nev, dur, csat, alap = 'all') {
      const base = kesz[alap];
      const n = Math.round(dur * FPS) + 1, frames = [];
      for (let i = 0; i < n; i++) {
        const t = Math.min(dur, i / FPS);
        const bi = Math.round((t % base.dur) * FPS) % base.frames.length;
        applyLocal(base.frames[bi]);
        // M3b: a talp helye az alapkockán (a láb-IK ehhez tér vissza, ha a test süllyed vagy oldalra lép)
        let ik = false; const talp = {}, labFel = { L: 0, R: 0 };
        if (csat.some(c => c.tipus === 'emel' || c.tipus === 'oldal' || c.tipus === 'labemel')) {
          tgt.scene.updateMatrixWorld(true);
          for (const o of ['L', 'R']) talp[o] = T[`LowerLeg${o}`].localToWorld(labfejOffset[o].clone());
        }
        for (const c of csat) {
          const [v, w] = sample(c.kulcsok, t);
          if (w <= 1e-4) continue;
          if (c.tipus === 'emel' || c.tipus === 'oldal') {
            // a test (Body) eltolása világtérben, méterben: emel = függőleges (térdhajlítás, ugrás), oldal = súlyáthelyezés
            const d = new THREE.Vector3(c.tipus === 'oldal' ? v * w : 0, c.tipus === 'emel' ? v * w : 0, 0);
            T.Body.position.copy(T.Body.parent.worldToLocal(wp(T.Body).add(d))); T.Body.updateMatrixWorld(true);
            ik = true; continue;
          }
          if (c.tipus === 'labemel') { labFel[c.oldal] = v * w; ik = true; continue; }
          if (c.tipus === 'aim') aim(c.csont, c.gyerek, c.mod ? c.mod(v.clone(), t) : v, w);
          else turn(c.csont, c.tengely, v + (c.rezges ? c.rezges[0] * Math.sin(t * c.rezges[1] * Math.PI * 2) : 0), w);
        }
        if (ik) for (const o of ['L', 'R']) labIK(o, talp[o].clone().add(new THREE.Vector3(0, labFel[o], labFel[o] * 0.35)));
        const local = {}; for (const b of order) local[b.name] = b.quaternion.clone();
        const pos = {}; for (const p of POZ) pos[p] = T[p].position.clone();
        if (ik) { tgt.scene.updateMatrixWorld(true); labfejek(pos); }
        frames.push({ local, pos });
      }
      kimenet.push(toClip(nev, frames, dur));
    }
    /** kétcsontos láb-IK: a comb és a lábszár úgy fordul, hogy a lábszár vége (a talp) C-be érjen; a térd előre hajlik */
    function iranyit(b, honnan, hova) {
      const p = wp(b), a = honnan.clone().sub(p).normalize(), c = hova.clone().sub(p).normalize();
      setWorld(b, new THREE.Quaternion().setFromUnitVectors(a, c).multiply(wq(b)));
    }
    function labIK(o, C) {
      tgt.scene.updateMatrixWorld(true);
      const U = T[`UpperLeg${o}`], L = T[`LowerLeg${o}`];
      const A = wp(U), Kc = wp(L), E = L.localToWorld(labfejOffset[o].clone());
      const l1 = A.distanceTo(Kc), l2 = Kc.distanceTo(E);
      const AC = C.clone().sub(A);
      const d = THREE.MathUtils.clamp(AC.length(), Math.abs(l1 - l2) + 1e-3, (l1 + l2) * 0.9995);
      const dir = AC.normalize();
      const cosA = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
      const elo = new THREE.Vector3(0, 0, 1); const perp = elo.sub(dir.clone().multiplyScalar(elo.dot(dir))).normalize();
      const K = A.clone().add(dir.clone().multiplyScalar(l1 * cosA)).add(perp.multiplyScalar(l1 * sinA));
      iranyit(U, Kc, K);
      tgt.scene.updateMatrixWorld(true);
      iranyit(L, L.localToWorld(labfejOffset[o].clone()), A.clone().add(dir.multiplyScalar(d)));
    }
    // irányok világtérben: a figura +Z felé néz, a bal keze +X, fent +Y
    const J = s => s === 'L' ? 1 : -1;   // tükrözés
    const kar = (o, felso, also, kulcs) => [
      { tipus: 'aim', csont: `UpperArm${o}`, gyerek: `LowerArm${o}`, kulcsok: kulcs.map(([t, w]) => [t, felso, w]) },
      { tipus: 'aim', csont: `LowerArm${o}`, gyerek: `Wrist${o}`, kulcsok: kulcs.map(([t, w]) => [t, also, w]) },
    ];
    if (!BOVIT) {
    // iszik: jobb kéz a szájhoz, fej hátra a kortynál
    author('iszik', 3.2, [
      { tipus: 'aim', csont: 'UpperArmR', gyerek: 'LowerArmR', kulcsok: [[0, V(-0.15, -0.45, 0.88), 0], [0.7, V(-0.15, -0.45, 0.88), 1], [1.1, V(-0.12, -0.25, 0.96), 1], [2.1, V(-0.12, -0.25, 0.96), 1], [2.5, V(-0.15, -0.45, 0.88), 1], [3.2, V(-0.15, -0.45, 0.88), 0]] },
      { tipus: 'aim', csont: 'LowerArmR', gyerek: 'WristR', kulcsok: [[0, V(0.15, 0.93, -0.33), 0], [0.7, V(0.2, 0.9, -0.3), 1], [1.1, V(0.25, 0.85, -0.45), 1], [2.1, V(0.25, 0.85, -0.45), 1], [2.5, V(0.2, 0.9, -0.3), 1], [3.2, V(0.15, 0.93, -0.33), 0]] },
      { tipus: 'fordit', csont: 'Head', tengely: X, kulcsok: [[0, 0, 0], [0.8, 0, 1], [1.2, -24, 1], [2.0, -24, 1], [2.4, 0, 1], [3.2, 0, 0]] },
      { tipus: 'fordit', csont: 'Chest', tengely: X, kulcsok: [[0, 0, 0], [0.8, 0, 1], [1.2, -6, 1], [2.0, -6, 1], [2.4, 0, 1], [3.2, 0, 0]] },
    ]);
    // koccint: pohár előre-fel, kis koccanás, aztán ivás
    author('koccint', 4.0, [
      { tipus: 'aim', csont: 'UpperArmR', gyerek: 'LowerArmR', kulcsok: [[0, V(-0.2, -0.3, 0.93), 0], [0.6, V(-0.2, -0.2, 0.96), 1], [0.9, V(-0.1, -0.05, 1), 1], [1.15, V(-0.2, -0.2, 0.96), 1], [1.6, V(-0.15, -0.45, 0.88), 1], [1.9, V(-0.12, -0.25, 0.96), 1], [2.9, V(-0.12, -0.25, 0.96), 1], [3.3, V(-0.15, -0.45, 0.88), 1], [4.0, V(-0.15, -0.45, 0.88), 0]] },
      { tipus: 'aim', csont: 'LowerArmR', gyerek: 'WristR', kulcsok: [[0, V(0.1, 0.5, 0.86), 0], [0.6, V(0.1, 0.55, 0.83), 1], [0.9, V(0.05, 0.45, 0.9), 1], [1.15, V(0.1, 0.55, 0.83), 1], [1.6, V(0.2, 0.9, -0.3), 1], [1.9, V(0.25, 0.85, -0.45), 1], [2.9, V(0.25, 0.85, -0.45), 1], [3.3, V(0.2, 0.9, -0.3), 1], [4.0, V(0.2, 0.9, -0.3), 0]] },
      { tipus: 'fordit', csont: 'Head', tengely: X, kulcsok: [[0, 0, 0], [1.6, 0, 1], [2.0, -24, 1], [2.8, -24, 1], [3.2, 0, 1], [4.0, 0, 0]] },
    ]);
    // átad: két kéz előre, enyhe meghajlás
    const elore = [[0, 0], [0.5, 1], [1.5, 1], [2.2, 0]];
    author('atad', 2.2, [
      ...kar('R', V(-0.12, -0.5, 0.86), V(-0.02, -0.05, 1), elore),
      ...kar('L', V(0.12, -0.5, 0.86), V(0.02, -0.05, 1), elore),
      { tipus: 'fordit', csont: 'Chest', tengely: X, kulcsok: [[0, 0, 0], [0.5, 9, 1], [1.5, 9, 1], [2.2, 0, 0]] },
      { tipus: 'fordit', csont: 'Head', tengely: X, kulcsok: [[0, 0, 0], [0.5, 8, 1], [1.5, 8, 1], [2.2, 0, 0]] },
    ]);
    // ijedt (ismétlődő): kezek az arc elé, tenyérrel kifelé, hátradőlés, remegés
    const ij = [[0, 1], [2.0, 1]];
    author('ijedt', 2.0, [
      ...kar('R', V(-0.55, -0.55, 0.62), V(0.2, 0.85, 0.48), ij),
      ...kar('L', V(0.55, -0.55, 0.62), V(-0.2, 0.85, 0.48), ij),
      { tipus: 'fordit', csont: 'Chest', tengely: X, kulcsok: [[0, -11, 1], [2.0, -11, 1]], rezges: [1.2, 7] },
      { tipus: 'fordit', csont: 'Head', tengely: X, kulcsok: [[0, -6, 1], [2.0, -6, 1]] },
      { tipus: 'fordit', csont: 'Head', tengely: Y, kulcsok: [[0, 0, 1], [2.0, 0, 1]], rezges: [9, 0.5] },
    ]);
    // szid (ismétlődő): jobb mutatóujj fenn, csóválva; bal kéz csípőn; fej előre, bólogat
    author('szid', 2.4, [
      { tipus: 'aim', csont: 'UpperArmR', gyerek: 'LowerArmR', kulcsok: [[0, V(-0.4, -0.4, 0.82), 1], [2.4, V(-0.4, -0.4, 0.82), 1]] },
      { tipus: 'aim', csont: 'LowerArmR', gyerek: 'WristR', kulcsok: [[0, V(-0.05, 0.78, 0.62), 1], [2.4, V(-0.05, 0.78, 0.62), 1]], mod: (v, t) => v.add(new THREE.Vector3(0.32 * Math.sin(t * Math.PI * 2 * 2.5), 0, 0)).normalize() },
      ...kar('L', V(0.66, -0.72, -0.25), V(-0.6, -0.73, 0.33), [[0, 1], [2.4, 1]]),
      { tipus: 'fordit', csont: 'Chest', tengely: X, kulcsok: [[0, 6, 1], [2.4, 6, 1]] },
      { tipus: 'fordit', csont: 'Head', tengely: X, kulcsok: [[0, 4, 1], [2.4, 4, 1]], rezges: [5, 1.25] },
    ]);
    // örül: két kar a magasba, kis ugrás nélkül (a régi 'jump' helyett)
    author('orul', 1.6, [
      ...kar('R', V(-0.45, 0.88, 0.15), V(-0.25, 0.96, 0.1), [[0, 0], [0.25, 1], [1.1, 1], [1.6, 0]]),
      ...kar('L', V(0.45, 0.88, 0.15), V(0.25, 0.96, 0.1), [[0, 0], [0.25, 1], [1.1, 1], [1.6, 0]]),
      { tipus: 'fordit', csont: 'Chest', tengely: X, kulcsok: [[0, 0, 0], [0.25, -8, 1], [1.1, -8, 1], [1.6, 0, 0]], rezges: [3, 3] },
    ]);
    // ---------------------------------------------------------------- v5: csoportjelenet-mozdulatok
    const mindig = [[0, 1], [9, 1]];
    // könyököl (pult, ~1,05 m): törzs előre dől, mindkét alkar a pulton, fej fel, a nézés előre; lassú súlyáthelyezés
    author('konyokol', 6.0, [
      ...kar('R', V(-0.2, -0.78, 0.6), V(0.42, -0.1, 0.9), mindig),
      ...kar('L', V(0.22, -0.76, 0.61), V(-0.4, -0.08, 0.91), mindig),
      { tipus: 'fordit', csont: 'Abdomen', tengely: X, kulcsok: [[0, 15, 1], [3, 17, 1], [6, 15, 1]] },
      { tipus: 'fordit', csont: 'Chest', tengely: X, kulcsok: [[0, 26, 1], [3, 28, 1], [6, 26, 1]] },
      { tipus: 'fordit', csont: 'Neck', tengely: X, kulcsok: [[0, -16, 1], [6, -16, 1]] },
      { tipus: 'fordit', csont: 'Head', tengely: X, kulcsok: [[0, -20, 1], [3, -15, 1], [6, -20, 1]] },
      { tipus: 'fordit', csont: 'Chest', tengely: Z, kulcsok: [[0, -3, 1], [3, 3, 1], [6, -3, 1]] },
    ]);
    // ülve könyököl (asztal, ~0,76 m): alkarok az asztalon, enyhe előredőlés
    author('ul_konyokol', 6.0, [
      ...kar('R', V(-0.16, -0.78, 0.6), V(0.38, -0.02, 0.93), mindig),
      ...kar('L', V(0.16, -0.78, 0.6), V(-0.38, -0.02, 0.93), mindig),
      { tipus: 'fordit', csont: 'Chest', tengely: X, kulcsok: [[0, 14, 1], [3, 16, 1], [6, 14, 1]] },
      { tipus: 'fordit', csont: 'Head', tengely: X, kulcsok: [[0, -10, 1], [6, -10, 1]] },
    ], 'ul');
    // ülve iszik: a bal alkar az asztalon, jobb kéz a pohárral a szájhoz, aztán le az asztalra
    author('ul_iszik', 5.0, [
      ...kar('L', V(0.16, -0.78, 0.6), V(-0.38, -0.02, 0.93), [[0, 1], [5, 1]]),
      { tipus: 'aim', csont: 'UpperArmR', gyerek: 'LowerArmR', kulcsok: [[0, V(-0.18, -0.75, 0.62), 1], [1.4, V(-0.18, -0.75, 0.62), 1], [2.0, V(-0.12, -0.25, 0.96), 1], [3.0, V(-0.12, -0.25, 0.96), 1], [3.6, V(-0.18, -0.75, 0.62), 1], [5.0, V(-0.18, -0.75, 0.62), 1]] },
      { tipus: 'aim', csont: 'LowerArmR', gyerek: 'WristR', kulcsok: [[0, V(0.2, 0.02, 0.98), 1], [1.4, V(0.2, 0.02, 0.98), 1], [2.0, V(0.25, 0.85, -0.45), 1], [3.0, V(0.25, 0.85, -0.45), 1], [3.6, V(0.2, 0.02, 0.98), 1], [5.0, V(0.2, 0.02, 0.98), 1]] },
      { tipus: 'fordit', csont: 'Head', tengely: X, kulcsok: [[0, 0, 1], [1.9, 0, 1], [2.2, -24, 1], [2.9, -24, 1], [3.3, 0, 1], [5.0, 0, 1]] },
      { tipus: 'fordit', csont: 'Chest', tengely: X, kulcsok: [[0, 10, 1], [1.9, 6, 1], [2.2, -4, 1], [2.9, -4, 1], [3.3, 8, 1], [5.0, 10, 1]] },
    ], 'ul');
    // gesztikulál (állva): magyarázó két kéz, nyitott tenyér, váltakozva; a törzs is mozdul
    author('gesztikulal', 4.0, [
      { tipus: 'aim', csont: 'UpperArmR', gyerek: 'LowerArmR', kulcsok: [[0, V(-0.3, -0.78, 0.4), 1], [0.7, V(-0.45, -0.55, 0.6), 1], [1.4, V(-0.3, -0.75, 0.45), 1], [2.2, V(-0.5, -0.45, 0.65), 1], [3.0, V(-0.28, -0.8, 0.4), 1], [4.0, V(-0.3, -0.78, 0.4), 1]] },
      { tipus: 'aim', csont: 'LowerArmR', gyerek: 'WristR', kulcsok: [[0, V(-0.1, 0.25, 0.96), 1], [0.7, V(-0.5, 0.45, 0.74), 1], [1.4, V(0.1, 0.3, 0.95), 1], [2.2, V(-0.6, 0.6, 0.5), 1], [3.0, V(0.0, 0.2, 0.98), 1], [4.0, V(-0.1, 0.25, 0.96), 1]] },
      { tipus: 'aim', csont: 'UpperArmL', gyerek: 'LowerArmL', kulcsok: [[0, V(0.25, -0.85, 0.35), 1], [1.0, V(0.25, -0.85, 0.35), 1], [1.6, V(0.42, -0.6, 0.6), 1], [2.6, V(0.35, -0.7, 0.55), 1], [3.4, V(0.25, -0.85, 0.35), 1], [4.0, V(0.25, -0.85, 0.35), 1]] },
      { tipus: 'aim', csont: 'LowerArmL', gyerek: 'WristL', kulcsok: [[0, V(0.1, 0.1, 0.99), 1], [1.0, V(0.1, 0.1, 0.99), 1], [1.6, V(0.5, 0.5, 0.7), 1], [2.6, V(0.2, 0.35, 0.9), 1], [3.4, V(0.1, 0.1, 0.99), 1], [4.0, V(0.1, 0.1, 0.99), 1]] },
      { tipus: 'fordit', csont: 'Chest', tengely: Y, kulcsok: [[0, 0, 1], [0.7, -7, 1], [2.2, 6, 1], [4.0, 0, 1]] },
      { tipus: 'fordit', csont: 'Head', tengely: X, kulcsok: [[0, 0, 1], [4.0, 0, 1]], rezges: [3, 1.5] },
    ], 'beszel');
    // ülve gesztikulál (a tor „szónoka”): a jobb kéz magyaráz, a bal az asztalon
    author('ul_gesztikulal', 4.0, [
      ...kar('L', V(0.16, -0.78, 0.6), V(-0.38, -0.02, 0.93), [[0, 1], [4, 1]]),
      { tipus: 'aim', csont: 'UpperArmR', gyerek: 'LowerArmR', kulcsok: [[0, V(-0.3, -0.7, 0.5), 1], [1.0, V(-0.45, -0.5, 0.66), 1], [2.0, V(-0.3, -0.72, 0.5), 1], [3.0, V(-0.5, -0.4, 0.7), 1], [4.0, V(-0.3, -0.7, 0.5), 1]] },
      { tipus: 'aim', csont: 'LowerArmR', gyerek: 'WristR', kulcsok: [[0, V(-0.1, 0.3, 0.95), 1], [1.0, V(-0.5, 0.55, 0.66), 1], [2.0, V(0.1, 0.35, 0.93), 1], [3.0, V(-0.55, 0.65, 0.5), 1], [4.0, V(-0.1, 0.3, 0.95), 1]] },
      { tipus: 'fordit', csont: 'Chest', tengely: X, kulcsok: [[0, 8, 1], [4, 8, 1]] },
      { tipus: 'fordit', csont: 'Chest', tengely: Y, kulcsok: [[0, 0, 1], [1.0, -6, 1], [3.0, 6, 1], [4.0, 0, 1]] },
    ], 'ul_beszel');
    // csípőre tett kéz (hatósági állás): mindkét kéz a csípőn, mellkas kidüllesztve
    author('csipore', 4.0, [
      ...kar('L', V(0.66, -0.72, -0.25), V(-0.6, -0.73, 0.33), mindig),
      ...kar('R', V(-0.66, -0.72, -0.25), V(0.6, -0.73, 0.33), mindig),
      { tipus: 'fordit', csont: 'Chest', tengely: X, kulcsok: [[0, -5, 1], [2, -6, 1], [4, -5, 1]] },
      { tipus: 'fordit', csont: 'Head', tengely: X, kulcsok: [[0, -3, 1], [4, -3, 1]] },
    ]);
    }   // !BOVIT
    if (BOVIT) sajatBovit({ author, kar, V, X, Y, Z, kesz });
    // kerekítés: 3 tizedes (kvaternió, ~0,1°) — szemmel nem látható, a JSON fele akkora
    const json = kimenet.map(c => {
      const j = THREE.AnimationClip.toJSON(c);
      j.loop = ISMETLODO.has(c.name) || ISMETLODO_BOVIT.has(c.name);
      for (const t of j.tracks) { t.times = t.times.map(x => +x.toFixed(4)); t.values = t.values.map(x => +x.toFixed(3)); }
      return j;
    });
    if (BOVIT) {
      // kulcs-ritkítás (csak a bővített fájlban): a lineárisan kiadódó kulcs kimarad (tűrés 0,003 kvaternió-komponens /
      // 1 mm), a sáv végpontjai maradnak — a fájl harmada, szemmel nem látható különbség
      for (const j of json) for (const t of j.tracks) {
        const n = t.type === 'quaternion' ? 4 : 3, tol = n === 4 ? 0.003 : 0.001, T0 = t.times, V0 = t.values;
        if (T0.length < 3) continue;
        const keep = [0];
        for (let i = 1; i < T0.length - 1; i++) {
          const a = keep[keep.length - 1], u = (T0[i] - T0[a]) / (T0[i + 1] - T0[a]);
          let ki = false; for (let c = 0; c < n; c++) { const lin = V0[a * n + c] + (V0[(i + 1) * n + c] - V0[a * n + c]) * u; if (Math.abs(lin - V0[i * n + c]) > tol) { ki = true; break; } }
          if (ki) keep.push(i);
        }
        keep.push(T0.length - 1);
        t.times = keep.map(i => T0[i]); t.values = keep.flatMap(i => V0.slice(i * n, i * n + n));
      }
      const out = path.join(outDir, `anim_bovit_${nem}.json`);
      fs.writeFileSync(out, JSON.stringify({ forras: 'Quaternius Universal Animation Library 1–2 [Standard] (CC0) → retarget; saját (Topshelf): táncok, taps, áldás, ima, puska, részeg', fps: FPS, klipek: json }));
      console.log(`${path.basename(out)}: ${json.length} klip, ${Math.round(fs.statSync(out).size / 1024)} KB`);
      continue;
    }
    const out = path.join(outDir, `anim_${nem}.json`);
    fs.writeFileSync(out, JSON.stringify({ forras: 'Quaternius Universal Animation Library [Standard] (CC0) → retarget; saját: iszik, koccint, atad, ijedt, szid, orul, konyokol, ul_konyokol, ul_iszik, gesztikulal, ul_gesztikulal, csipore; integet: Quaternius UMC Wave (CC0)', fps: FPS, meta, klipek: json }));
    console.log(`${path.basename(out)}: ${json.length} klip, ${Math.round(fs.statSync(out).size / 1024)} KB, lábarány ${k.toFixed(3)}, sebesség ${JSON.stringify(meta.seb)}`);
  }
}

// ---------------------------------------------------------------- M3b: saját táncok és gesztusok (Topshelf, 2026-12-13)
// A lagzi zenéje ~128 BPM: egy ütem B = 0,469 mp; a táncok 2 vagy 4 ütemes hurkok, így bármelyik zenére ráülnek.
// A test süllyedése / oldalra lépése a láb-IK-val jár (a talp a földön marad, a térd hajlik).
function sajatBovit({ author, kar, V, X, Y, Z }) {
  const B = 60 / 128, B2 = 2 * B, B4 = 4 * B;
  const aimK = (csont, gyerek, p) => ({ tipus: 'aim', csont, gyerek, kulcsok: p.map(([t, v]) => [t, v, 1]) });
  const ford = (csont, tengely, p, rezges) => ({ tipus: 'fordit', csont, tengely, kulcsok: p.map(([t, a]) => [t, a, 1]), rezges });
  const szam = (tipus, p, extra = {}) => ({ tipus, kulcsok: p.map(([t, a]) => [t, a, 1]), ...extra });
  const tukor = v => new THREE.Vector3(-v.x, v.y, v.z);
  const csipoL = kar('L', V(0.66, -0.72, -0.25), V(-0.6, -0.73, 0.33), [[0, 1], [99, 1]]);
  const csipoR = kar('R', V(-0.66, -0.72, -0.25), V(0.6, -0.73, 0.33), [[0, 1], [99, 1]]);
  const ritmus = (n, le, fel = 0) => { const p = []; for (let i = 0; i <= n * 2; i++) p.push([i * B / 2, i % 2 ? fel : le]); return p; };

  // lakodalmas csárdás-féle: jobb kéz a magasban (ütemre int), bal a csípőn; súly jobbra-balra, a szabad láb fel
  author('tanc_csardas', B4, [
    ...csipoL,
    aimK('UpperArmR', 'LowerArmR', [[0, V(-0.55, 0.75, 0.12)], [B, V(-0.45, 0.85, 0.18)], [B2, V(-0.55, 0.75, 0.12)], [3 * B, V(-0.45, 0.85, 0.18)], [B4, V(-0.55, 0.75, 0.12)]]),
    aimK('LowerArmR', 'WristR', [[0, V(-0.3, 0.92, 0.2)], [B, V(0.15, 0.95, 0.2)], [B2, V(-0.3, 0.92, 0.2)], [3 * B, V(0.15, 0.95, 0.2)], [B4, V(-0.3, 0.92, 0.2)]]),
    szam('emel', ritmus(4, -0.045, 0)),
    szam('oldal', [[0, 0.035], [B2, -0.035], [B4, 0.035]]),
    szam('labemel', [[0, 0], [1.4 * B, 0], [2 * B, 0.13], [2.6 * B, 0], [B4, 0]], { oldal: 'L' }),
    szam('labemel', [[0, 0.13], [0.6 * B, 0], [3.4 * B, 0], [B4, 0.13]], { oldal: 'R' }),
    ford('Chest', Y, [[0, -9], [B2, 9], [B4, -9]]),
    ford('Chest', Z, [[0, 4], [B2, -4], [B4, 4]]),
    ford('Head', Z, [[0, -4], [B2, 4], [B4, -4]]),
  ]);
  // lakodalmas ugrálás: két kar a magasban, integetve, rugózó térd (2 ütem)
  author('tanc_ugral', B2, [
    aimK('UpperArmR', 'LowerArmR', [[0, V(-0.45, 0.88, 0.15)], [B, V(-0.6, 0.75, 0.15)], [B2, V(-0.45, 0.88, 0.15)]]),
    aimK('LowerArmR', 'WristR', [[0, V(-0.25, 0.96, 0.1)], [B, V(0.1, 0.98, 0.1)], [B2, V(-0.25, 0.96, 0.1)]]),
    aimK('UpperArmL', 'LowerArmL', [[0, V(0.6, 0.75, 0.15)], [B, V(0.45, 0.88, 0.15)], [B2, V(0.6, 0.75, 0.15)]]),
    aimK('LowerArmL', 'WristL', [[0, V(-0.1, 0.98, 0.1)], [B, V(0.25, 0.96, 0.1)], [B2, V(-0.1, 0.98, 0.1)]]),
    szam('emel', ritmus(2, -0.075, 0.01)),
    ford('Chest', X, [[0, 6], [B / 2, -4], [B, 6], [1.5 * B, -4], [B2, 6]]),
    ford('Head', X, [[0, -8], [B2, -8]], [4, 1 / B]),
  ]);
  // páros tánc (tartás): jobb kéz a társ vállán, bal kéz fogja a társ kezét oldalt; ringás, apró lépések
  author('tanc_paros', B4, [
    aimK('UpperArmR', 'LowerArmR', [[0, V(-0.3, -0.25, 0.92)], [B4, V(-0.3, -0.25, 0.92)]]),
    aimK('LowerArmR', 'WristR', [[0, V(0.05, 0.3, 0.95)], [B4, V(0.05, 0.3, 0.95)]]),
    aimK('UpperArmL', 'LowerArmL', [[0, V(0.62, -0.35, 0.7)], [B4, V(0.62, -0.35, 0.7)]]),
    aimK('LowerArmL', 'WristL', [[0, V(0.5, 0.3, 0.81)], [B4, V(0.5, 0.3, 0.81)]]),
    szam('emel', ritmus(4, -0.03, 0)),
    szam('oldal', [[0, 0.05], [B2, -0.05], [B4, 0.05]]),
    szam('labemel', [[0, 0], [1.5 * B, 0], [2 * B, 0.06], [2.5 * B, 0], [B4, 0]], { oldal: 'L' }),
    szam('labemel', [[0, 0.06], [0.5 * B, 0], [3.5 * B, 0], [B4, 0.06]], { oldal: 'R' }),
    ford('Chest', Y, [[0, -6], [B2, 6], [B4, -6]]),
  ]);
  // lassú (hajnali) tánc: két kar előre, a társ dereka köré; lassú ringás 8 ütemre
  author('tanc_lassu', 2 * B4, [
    aimK('UpperArmR', 'LowerArmR', [[0, V(-0.22, -0.35, 0.91)], [2 * B4, V(-0.22, -0.35, 0.91)]]),
    aimK('LowerArmR', 'WristR', [[0, V(0.45, 0.1, 0.89)], [2 * B4, V(0.45, 0.1, 0.89)]]),
    aimK('UpperArmL', 'LowerArmL', [[0, V(0.22, -0.35, 0.91)], [2 * B4, V(0.22, -0.35, 0.91)]]),
    aimK('LowerArmL', 'WristL', [[0, V(-0.45, 0.1, 0.89)], [2 * B4, V(-0.45, 0.1, 0.89)]]),
    szam('oldal', [[0, 0.04], [B4, -0.04], [2 * B4, 0.04]]),
    szam('emel', [[0, -0.015], [B4 / 2, 0], [B4, -0.015], [1.5 * B4, 0], [2 * B4, -0.015]]),
    szam('labemel', [[0, 0], [B4 - B, 0], [B4, 0.035], [B4 + B, 0], [2 * B4, 0]], { oldal: 'L' }),
    szam('labemel', [[0, 0.035], [B, 0], [2 * B4 - B, 0], [2 * B4, 0.035]], { oldal: 'R' }),
    ford('Chest', Z, [[0, -3], [B4, 3], [2 * B4, -3]]),
    ford('Head', Z, [[0, 7], [2 * B4, 7]]),
    ford('Head', X, [[0, 6], [2 * B4, 6]]),
  ]);
  // fellépő tánc (a lagzi táncosnője): csípőringatás ütemre, a karok felváltva a fej fölött / a csípőn — nem kihívó
  // póz, a jelenet takarással és vágással dolgozik (TERV-MAX 6.)
  const fel = V(-0.18, 0.97, 0.12), felAl = V(0.45, 0.88, 0.1), le = V(-0.35, -0.9, 0.22), leAl = V(-0.05, -0.85, 0.5);
  author('tanc_fellepo', B4, [
    aimK('UpperArmR', 'LowerArmR', [[0, fel], [1.6 * B, fel], [2 * B, le], [3.6 * B, le], [B4, fel]]),
    aimK('LowerArmR', 'WristR', [[0, felAl], [1.6 * B, felAl], [2 * B, leAl], [3.6 * B, leAl], [B4, felAl]]),
    aimK('UpperArmL', 'LowerArmL', [[0, tukor(le)], [1.6 * B, tukor(le)], [2 * B, tukor(fel)], [3.6 * B, tukor(fel)], [B4, tukor(le)]]),
    aimK('LowerArmL', 'WristL', [[0, tukor(leAl)], [1.6 * B, tukor(leAl)], [2 * B, tukor(felAl)], [3.6 * B, tukor(felAl)], [B4, tukor(leAl)]]),
    szam('oldal', [[0, 0.05], [B, -0.05], [B2, 0.05], [3 * B, -0.05], [B4, 0.05]]),
    ford('Abdomen', Z, [[0, -6], [B, 6], [B2, -6], [3 * B, 6], [B4, -6]]),
    ford('Chest', Z, [[0, -4], [B, 4], [B2, -4], [3 * B, 4], [B4, -4]]),
    szam('labemel', [[0, 0], [B / 2, 0.05], [B, 0], [B4, 0]], { oldal: 'L' }),
    szam('labemel', [[0, 0], [1.5 * B, 0], [2.5 * B, 0.05], [3 * B, 0], [B4, 0]], { oldal: 'R' }),
    ford('Head', Z, [[0, 5], [B, -5], [B2, 5], [3 * B, -5], [B4, 5]]),
  ]);
  // taps ütemre (a lagzi körül állók), enyhe rugózással
  const nyit = V(-0.12, 0.42, 0.9), csuk = V(0.5, 0.35, 0.79);
  const tapsK = [[0, csuk], [B / 2, nyit], [B, csuk], [1.5 * B, nyit], [B2, csuk]];
  author('tapsol', B2, [
    aimK('UpperArmR', 'LowerArmR', [[0, V(-0.25, -0.62, 0.74)], [B2, V(-0.25, -0.62, 0.74)]]),
    aimK('LowerArmR', 'WristR', tapsK),
    aimK('UpperArmL', 'LowerArmL', [[0, V(0.25, -0.62, 0.74)], [B2, V(0.25, -0.62, 0.74)]]),
    aimK('LowerArmL', 'WristL', tapsK.map(([t, v]) => [t, tukor(v)])),
    szam('emel', ritmus(2, -0.025, 0)),
    ford('Head', Y, [[0, 0], [B2, 0]], [6, 0.5 / B]),
  ]);
  // áldás (a pap): jobb kéz fel, kereszt a levegőben (fel–le, bal–jobb), aztán le
  author('aldas', 3.2, [
    aimK('UpperArmR', 'LowerArmR', [[0, V(-0.1, -1, 0.05)], [0.6, V(-0.3, -0.1, 0.95)], [2.5, V(-0.3, -0.1, 0.95)], [3.2, V(-0.1, -1, 0.05)]]),
    aimK('LowerArmR', 'WristR', [[0, V(-0.05, -1, 0.1)], [0.6, V(-0.05, 0.85, 0.5)], [1.0, V(-0.05, 0.85, 0.5)], [1.35, V(-0.05, 0.2, 0.98)], [1.6, V(-0.05, 0.6, 0.8)], [1.85, V(0.4, 0.55, 0.73)], [2.15, V(-0.5, 0.55, 0.67)], [2.5, V(-0.05, 0.6, 0.8)], [3.2, V(-0.05, -1, 0.1)]]),
    ford('Head', X, [[0, 0], [0.6, 8], [2.5, 8], [3.2, 0]]),
  ]);
  // imádkozik: összetett kéz a mellkas előtt, lehajtott fej
  author('imadkozik', 4.0, [
    aimK('UpperArmR', 'LowerArmR', [[0, V(-0.18, -0.78, 0.6)], [4, V(-0.18, -0.78, 0.6)]]),
    aimK('LowerArmR', 'WristR', [[0, V(0.5, 0.62, 0.6)], [4, V(0.5, 0.62, 0.6)]]),
    aimK('UpperArmL', 'LowerArmL', [[0, V(0.18, -0.78, 0.6)], [4, V(0.18, -0.78, 0.6)]]),
    aimK('LowerArmL', 'WristL', [[0, V(-0.5, 0.62, 0.6)], [4, V(-0.5, 0.62, 0.6)]]),
    ford('Head', X, [[0, 20], [2, 23], [4, 20]]),
    ford('Chest', X, [[0, 6], [4, 6]]),
  ]);
  // meghajol (a vőfély köszöntője): derékból, kar a mellkason
  author('meghajol', 2.2, [
    aimK('UpperArmR', 'LowerArmR', [[0, V(-0.1, -1, 0.05)], [0.5, V(-0.25, -0.75, 0.6)], [1.6, V(-0.25, -0.75, 0.6)], [2.2, V(-0.1, -1, 0.05)]]),
    aimK('LowerArmR', 'WristR', [[0, V(-0.05, -1, 0.1)], [0.5, V(0.75, 0.45, 0.48)], [1.6, V(0.75, 0.45, 0.48)], [2.2, V(-0.05, -1, 0.1)]]),
    ford('Abdomen', X, [[0, 0], [0.6, 14], [1.4, 14], [2.2, 0]]),
    ford('Chest', X, [[0, 0], [0.6, 20], [1.4, 20], [2.2, 0]]),
    ford('Head', X, [[0, 0], [0.6, 10], [1.4, 10], [2.2, 0]]),
  ]);
  // puska kézben (vadász, „készenlétben”): a fegyver ferdén a test előtt, cső balra fel
  author('puska_tart', 3.0, [
    aimK('UpperArmR', 'LowerArmR', [[0, V(-0.18, -0.9, 0.36)], [3, V(-0.18, -0.9, 0.36)]]),
    aimK('LowerArmR', 'WristR', [[0, V(0.38, -0.2, 0.9)], [3, V(0.38, -0.2, 0.9)]]),
    aimK('UpperArmL', 'LowerArmL', [[0, V(0.22, -0.62, 0.75)], [3, V(0.22, -0.62, 0.75)]]),
    aimK('LowerArmL', 'WristL', [[0, V(-0.4, 0.55, 0.73)], [3, V(-0.4, 0.55, 0.73)]]),
    ford('Chest', X, [[0, 0], [1.5, 2], [3, 0]]),
  ]);
  // (célzás puskával: 2026-12-15 törölve — a UAL-alapú póz a jobb alkart és vállat a tusba vitte, 16/16 mintán
  // átmetszett, és egyetlen jelenet sem használta; a 'celoz_puska' név a 'puska_tart'-ra mutat, szereplo.js ALIAS)
  // részeg ácsorgás: körkörös dülöngélés, lógó fej, a súly lassan át-áthelyeződik
  author('reszeg', 4.0, [
    ford('Chest', Z, [[0, 0], [4, 0]], [6, 0.25]),
    ford('Abdomen', X, [[0, 7], [2, 11], [4, 7]]),
    ford('Head', X, [[0, 14], [1, 20], [2.5, 10], [4, 14]]),
    ford('Head', Z, [[0, 0], [4, 0]], [9, 0.5]),
    szam('oldal', [[0, 0.04], [2, -0.04], [4, 0.04]]),
    szam('emel', [[0, -0.02], [4, -0.02]]),
  ]);
  // részeg séta (a séta-klipre): oldalra dülöngél, a fej lóg
  author('reszeg_setal', 4.0, [
    ford('Chest', Z, [[0, 7], [2, -7], [4, 7]]),
    ford('Abdomen', X, [[0, 7], [4, 7]]),
    ford('Head', Z, [[0, -8], [2, 8], [4, -8]]),
    ford('Head', X, [[0, 12], [4, 12]]),
  ], '_setal');
}

main().catch(e => { console.error(e); process.exit(1); });
