// Kisüsti — a négy belső tér berendezése (a ház helyi rendszerében: padló y = 0, homlokzat +z, közép 0,0).
// Mind a négy ugyanazt adja vissza: { lampak: [[x,y,z, szin, ero]], npc: [{spec, x, z, ry, anim, kellek, ido}],
// celok: [{x,y,z, kind, cimke, …}], hang: {zsivaj, zengés} }. A geometriát a kapott Épitőbe teszi (anyagonként egy háló).
import { M, felirat } from './anyag.js';
import { asztal, szek, loca, polc, uvegek, kupica, korso, fuggoLampa, kep, lap, szekreny, hordo, beles, padloPlafon, db, hg } from './butor.js';

const F = (o) => ({ seed: Math.floor(Math.random() * 1e6), ...o });

// ============================================================ Rozsdás Kancsó (kocsma)
export function kocsma(K) {
  const { E, h, B, R, ph } = K, P = h.H - 0.02;
  padloPlafon(E, h, { padlo: M.padloSotet, mennyezet: M.vakolatSarga, gerenda: M.faSotet, gerendaKoz: 1.2, plafon: P });
  beles(E, h, B, { fal: M.vakolatSarga, labazat: M.lambéria, labMag: 0.84, csik: M.faSotet, plafon: P });
  // ---- söntéspult a hátsó fal előtt (x 0,2…3,3), mögötte polcok
  const px0 = 0.2, px1 = 3.3, pz = -1.12, pm = 1.05, pw = px1 - px0, pc = (px0 + px1) / 2;
  E.doboz(M.lambéria, pc, pm / 2, pz, pw, pm, 0.5);
  E.doboz(M.faSotet, pc, pm + 0.03, pz + 0.02, pw + 0.12, 0.06, 0.66);
  E.doboz(M.rez, pc, 0.1, pz + 0.3, pw, 0.03, 0.03);                       // lábtartó rézrúd
  for (let x = px0 + 0.4; x < px1; x += 0.7) E.doboz(M.faSotet, x, pm / 2, pz + 0.255, 0.05, pm - 0.1, 0.02);
  // csapolófej, poharak, kassza, pálinkás üvegek a pulton
  hg(E, M.krom, 1.0, pz, 0, 0, pm + 0.25, 0, 0.035, 0.05, 0.4, 12);
  for (const dx of [-0.08, 0.08]) { hg(E, M.krom, 1.0 + dx, pz + 0.12, 0, 0, pm + 0.36, 0, 0.012, 0.012, 0.12, 8, Math.PI / 2); hg(E, M.fekete, 1.0 + dx, pz + 0.2, 0, 0, pm + 0.42, 0, 0.018, 0.014, 0.12, 8); }
  E.doboz(M.krom, 1.0, pm + 0.065, pz + 0.12, 0.4, 0.01, 0.16);
  for (let i = 0; i < 5; i++) kupica(E, 1.5 + i * 0.09, pm + 0.06, pz + 0.18, i < 2);
  korso(E, 2.25, pm + 0.06, pz + 0.12); korso(E, 0.6, pm + 0.06, pz + 0.18);
  E.doboz(M.fekete, 2.8, pm + 0.16, pz - 0.05, 0.36, 0.2, 0.3); E.doboz(M.krom, 2.8, pm + 0.28, pz - 0.12, 0.3, 0.04, 0.12);
  hg(E, M.uvegTiszta, 2.45, pz, 0, 0, pm + 0.2, 0, 0.06, 0.06, 0.28, 12); hg(E, M.palinka, 2.45, pz, 0, 0, pm + 0.16, 0, 0.055, 0.055, 0.18, 12);
  // hátsó fal: három polc üvegekkel, tükör, árlap
  const hz = -h.D / 2 + h.t + 0.15;
  for (const y of [1.25, 1.6, 1.95]) { polc(E, 1.75, y, hz, 0, 2.5, 0.24, M.faSotet); uvegek(E, 1.75, y + 0.015, hz, 0, 2.3, 13, R); }
  kep(E, 1.75, 0.95 + 0.02, -h.D / 2 + h.t + 0.03, 0, 2.3, 0.18, M.krom, M.faSotet, 0.03);
  kep(E, 1.75, 2.38, -h.D / 2 + h.t + 0.03, 0, 1.3, 0.3, felirat([['PÁLINKA 1 cl … 120 Ft', 1], ['FRÖCCS … 290 Ft', 0.8]], 512, 120, { hatter: '#1e2a22', szin: '#e6d49a', font: 'Courier New, monospace' }), M.faSotet, 0.03);
  // hordók a pult végénél és a sarokban
  hordo(E, 3.95, 0, -1.6, 0.32, 0.85); hordo(E, 4.35, 0, -0.95, 0.26, 0.7);
  hordo(E, 4.15, 0.85, -1.55, 0.25, 0.65, true, Math.PI / 2 + 0.2);
  // ---- két asztal az ablakos végen
  const T = [[-3.7, -1.2], [-3.7, 1.05]];
  for (const [x, z] of T) {
    asztal(E, x, z, 0, 1.15, 0.75, 0.76, M.fa, M.faSotet, M.abrosz);
    hg(E, M.kerámia, x + 0.25, z, 0, 0, 0.78, 0, 0.06, 0.05, 0.02, 12);          // hamutál
  }
  szek(E, -4.0, -1.8, 0); szek(E, -3.35, -0.6, Math.PI); szek(E, -3.35, -1.8, 0.15);
  szek(E, -3.35, 1.65, Math.PI); szek(E, -4.05, 0.45, 0.2);
  ph('plastic_monobloc_chair_01', -4.05, 1.68, Math.PI + 0.3);
  kupica(E, -3.95, 0.785, -1.05); kupica(E, -3.45, 0.785, -1.3); korso(E, -3.25, 0.785, -1.0);
  korso(E, -3.5, 0.785, 1.2); kupica(E, -3.8, 0.785, 0.95, false);
  hg(E, M.uvegZold, -3.7, -1.25, 0, 0, 0.78 + 0.13, 0, 0.04, 0.04, 0.26, 10);
  // ---- állóasztal (koccintó hely) az ajtó és a pult között
  const ax = -0.75, az = -0.35;
  hg(E, M.faSotet, ax, az, 0, 0, 1.08, 0, 0.36, 0.36, 0.05, 20); hg(E, M.vas, ax, az, 0, 0, 0.54, 0, 0.04, 0.04, 1.06, 10); hg(E, M.vas, ax, az, 0, 0, 0.02, 0, 0.26, 0.28, 0.04, 16);
  kupica(E, ax - 0.12, 1.105, az + 0.06); kupica(E, ax + 0.1, 1.105, az - 0.05); kupica(E, ax + 0.02, 1.105, az + 0.15, false);
  // ---- nyerőgép a keleti fal mellett (villog) és a rádió a polcon
  { const x = 4.45, z = 1.55; E.doboz(M.muanyagPiros, x, 0.85, z, 0.5, 1.7, 0.6); E.doboz(M.fekete, x - 0.255, 1.2, z, 0.02, 0.5, 0.45);
    E.doboz(M.krom, x - 0.27, 0.95, z, 0.03, 0.06, 0.5); K.villogo = { x: x - 0.27, y: 1.2, z, ry: -Math.PI / 2, w: 0.42, h: 0.44, tipus: 'nyero' }; }
  polc(E, 4.6, 1.55, 0.35, -Math.PI / 2, 0.7, 0.24, M.faSotet);
  db(E, M.festettBarna, 4.6, 0.35, -Math.PI / 2, 0, 1.69, 0, 0.42, 0.24, 0.16); db(E, M.textilBarna, 4.6, 0.35, -Math.PI / 2, -0.08, 1.69, 0.081, 0.2, 0.16, 0.005);
  K.radio = { x: 4.52, y: 1.7, z: 0.42, ry: -Math.PI / 2 };
  // ---- falak: kép, csapatzászló, céltábla, felirat a pult fölött, falinaptár
  kep(E, -3.7, 1.75, -h.D / 2 + h.t + 0.02, 0, 0.9, 0.6, felirat([['A FALU CSAPATA', 0.6], ['1987', 1.2]], 512, 340, { hatter: '#d8c8a0', szin: '#3a2a1a', keret: '#6a4a2a' }));
  kep(E, -1.2, 2.18, -h.D / 2 + h.t + 0.02, 0, 1.15, 0.32, felirat(['A pultra könyökölni', 'továbbra is ingyenes.'], 640, 180, { hatter: '#efe4c4', szin: '#5a1a14', font: 'Georgia, serif', vastag: false }), M.faSotet, 0.025);
  lap(E, -h.W / 2 + h.t + 0.02, 1.55, -0.1, Math.PI / 2, 0.34, 0.46, felirat([['NOVEMBER', 0.5], ['18', 1.6]], 200, 270, { hatter: '#f4f0e4', szin: '#a02a20' }));
  { const x = -2.2, y = 1.62, z = -h.D / 2 + h.t + 0.03; hg(E, M.textilPiros, x, z, 0, 0, y, 0, 0.23, 0.23, 0.03, 24, Math.PI / 2); hg(E, M.fekete, x, z + 0.016, 0, 0, y, 0, 0.17, 0.17, 0.005, 24, Math.PI / 2); hg(E, M.textilFeher, x, z + 0.02, 0, 0, y, 0, 0.1, 0.1, 0.005, 20, Math.PI / 2); hg(E, M.textilPiros, x, z + 0.024, 0, 0, y, 0, 0.03, 0.03, 0.006, 12, Math.PI / 2); }
  // ---- lámpák
  const L1 = fuggoLampa(E, -3.7, -1.2, P, 0.75), L2 = fuggoLampa(E, -3.7, 1.05, P, 0.75), L3 = fuggoLampa(E, 1.75, -0.95, P, 0.6), L4 = fuggoLampa(E, -0.75, -0.35, P, 0.55);
  K.lampak.push([...L3, 0xffc27a, 1], [...L1, 0xffb86a, 0.8], [...L2, 0xffb86a, 0.8], [...L4, 0xffc27a, 0.6]);
  // ---- a lakók: kocsmáros a pult mögött, ketten könyökölnek, asztaloknál ülők, az állóasztalnál koccintók
  const N = K.npc;
  N.push({ spec: 'kocsmaros', x: 1.55, z: -1.72, ry: 0, anim: 'konyokol', ido: [7, 2], pult: true });
  N.push({ spec: F({ nem: 'f', kor: 'idos', alkat: 'pocakos', ruha: 'ing', haj: 'rovid', bajusz: 'konya', kalap: 'svajci', melleny: true, szinek: { felso: 0xb8b0a0, melleny: 0x3a3a34, also: 0x3a3630 } }), x: 0.75, z: -0.5, ry: Math.PI, anim: 'konyokol', kellek: 'korso', ido: [9, 23] });
  N.push({ spec: F({ nem: 'f', kor: 'kozep', alkat: 'atlag', ruha: 'munkas', haj: 'bajszos', szinek: { felso: 0x6a5a40, melleny: 0x3a4a5a, also: 0x3a4a5a } }), x: 2.4, z: -0.5, ry: Math.PI - 0.25, anim: 'iszik', kellek: 'kupica', ido: [16, 24] });
  N.push({ spec: F({ nem: 'f', kor: 'idos', alkat: 'vekony', ruha: 'kantaros', haj: 'szalmakalap', bajusz: 'kefe', szinek: { felso: 0x8a8a6a, also: 0x4a5a3a } }), x: -4.0, z: -1.78, ry: 0, anim: 'ul_beszel', ul: true, kellek: 'kupica', ido: [14, 24] });
  N.push({ spec: F({ nem: 'n', kor: 'idos', alkat: 'testes', ruha: 'ruha', haj: 'konty', szinek: { felso: 0x5a6a8a, ov: 0x2a3040 } }), x: -3.35, z: -0.62, ry: Math.PI, anim: 'ul_iszik', ul: true, kellek: 'kupica', ido: [17, 23] });
  N.push({ spec: F({ nem: 'f', kor: 'idos', alkat: 'atlag', ruha: 'ing', haj: 'rovid', bajusz: 'konya', kalap: 'kalap', szinek: { felso: 0x8a8070, also: 0x4a4638, kalap: 0x3a3630 } }), x: -3.35, z: 1.63, ry: Math.PI, anim: 'ul_konyokol', ul: true, ido: [8, 24] });
  N.push({ spec: F({ nem: 'f', kor: 'fiatal', alkat: 'atlag', ruha: 'pulover', haj: 'tuskes', szinek: { felso: 0x7a3a3a, also: 0x3a4250 } }), x: ax - 0.5, z: az + 0.25, ry: 2.0, anim: 'gesztikulal', kellek: 'kupica', ido: [18, 1] });
  N.push({ spec: F({ nem: 'f', kor: 'kozep', alkat: 'pocakos', ruha: 'ing', haj: 'oldalt', bajusz: 'kefe', szinek: { felso: 0xd8d0c0, also: 0x2e3440 } }), x: ax + 0.45, z: az - 0.35, ry: -0.9, anim: 'beszel', kellek: 'kupica', ido: [18, 1] });
  K.utk.push([pc, pz, pw + 0.1, 0.62], [3.95, -1.6, 0.66, 0.66], [4.35, -0.95, 0.55, 0.55], [4.45, 1.55, 0.52, 0.62], ...T.map(([x, z]) => [x, z, 1.2, 0.8]), [ax, az, 0.5, 0.5]);
  K.koccinto = [{ x: ax, z: az, r: 1.4 }, { x: -3.7, z: -1.2, r: 1.3 }];
  K.hang = { zsivaj: 1, zenges: 0.55, ir: 0.75 };
}

// ============================================================ falusi vegyesbolt
export function bolt(K) {
  const { E, h, B, R, ph, prop } = K, P = h.H - 0.02;
  padloPlafon(E, h, { padlo: M.linoleum, mennyezet: M.vakolat, plafon: P });
  beles(E, h, B, { fal: M.vakolat, labazat: M.olajKek, labMag: 0.68, csik: M.festettFeher, plafon: P });
  const R0 = R;
  // ---- pult a keleti fal előtt (x 2,1), a boltos mögötte
  const cx = 2.05, z0 = -1.9, z1 = 0.95, cm = 0.95;
  E.doboz(M.festettKrem, cx, cm / 2, (z0 + z1) / 2, 0.6, cm, z1 - z0);
  E.doboz(M.faVilagos, cx, cm + 0.025, (z0 + z1) / 2, 0.7, 0.05, z1 - z0 + 0.06);
  E.doboz(M.olajKek, cx - 0.305, cm / 2 - 0.05, (z0 + z1) / 2, 0.01, cm - 0.25, z1 - z0 - 0.1);
  // pénztárgép, mérleg, cukorkás üvegek, lottó-tartó
  { const x = cx, z = -0.3, y = cm + 0.05; E.doboz(M.muanyagFeher, x, y + 0.08, z, 0.34, 0.16, 0.36); E.doboz(M.fekete, x - 0.1, y + 0.17, z, 0.12, 0.04, 0.3, 0, 0, -0.5); E.doboz(M.muanyagFeher, x + 0.06, y + 0.23, z, 0.06, 0.14, 0.14); K.villogo = { x: x - 0.162, y: y + 0.17, z, ry: -Math.PI / 2, w: 0.1, h: 0.04, tipus: 'kassza' }; }
  { const x = cx, z = 0.55, y = cm + 0.05; E.doboz(M.muanyagFeher, x, y + 0.06, z, 0.3, 0.12, 0.32); E.doboz(M.krom, x, y + 0.13, z, 0.28, 0.01, 0.3); E.doboz(M.muanyagFeher, x + 0.1, y + 0.25, z, 0.08, 0.2, 0.22); }
  for (let i = 0; i < 3; i++) { hg(E, M.uvegTiszta, cx - 0.05, -1.3 + i * 0.22, 0, 0, cm + 0.17, 0, 0.08, 0.08, 0.24, 12); hg(E, [M.paprika, M.papirSarga, M.festettZold][i], cx - 0.05, -1.3 + i * 0.22, 0, 0, cm + 0.12, 0, 0.07, 0.07, 0.12, 10); }
  // ---- a boltos mögötti fal: polcok italokkal, pálinkával, olajjal
  const kx = h.W / 2 - h.t - 0.14;
  for (const y of [1.0, 1.38, 1.76, 2.14]) { polc(E, kx, y, 0.75, Math.PI / 2 * -1, 2.4, 0.26, M.festettFeher); uvegek(E, kx, y + 0.015, 0.75, -Math.PI / 2, 2.2, 14, R, y > 2 ? [M.uvegTiszta, M.palinka] : [M.uvegZold, M.uvegBarna, M.palinka, M.uvegTiszta]); }
  kep(E, kx + 0.12, 2.42, 0.75, -Math.PI / 2, 1.4, 0.2, felirat('HITELBE NEM ADUNK', 512, 72, { hatter: '#f6f2e6', szin: '#a0201a', font: 'Arial Black, Arial, sans-serif' }), M.festettFeher, 0.02);
  // ---- hátsó fal: árupolcok (dobozok, konzervek, zsákok), alatta fagyasztóláda
  const hz = -h.D / 2 + h.t + 0.17;
  const aruk = [M.textilPiros, M.papirSarga, M.festettZold, M.festettKek, M.papir, M.kenyér, M.muanyagPiros, M.festettKrem];
  for (const [x0, x1] of [[-3.3, -0.85], [0.85, 1.7]]) {
    const w = x1 - x0, xc = (x0 + x1) / 2;
    E.doboz(M.festettFeher, xc, 1.1, -h.D / 2 + h.t + 0.02, w, 2.2, 0.03);
    for (const y of [0.12, 0.55, 0.98, 1.41, 1.84]) {
      polc(E, xc, y, hz, 0, w, 0.32, M.festettFeher);
      let x = x0 + 0.05;
      while (x < x1 - 0.12) {
        const tip = R0(), bw = 0.08 + R0() * 0.16, bh = 0.12 + R0() * 0.2, m = aruk[Math.floor(R0() * aruk.length)];
        if (tip < 0.45) E.doboz(m, x + bw / 2, y + 0.015 + bh / 2, hz + (R0() - 0.5) * 0.04, bw, bh, 0.18 + R0() * 0.08);
        else if (tip < 0.8) { const r = 0.035 + R0() * 0.02, n = 2 + Math.floor(R0() * 3); for (let k = 0; k < n; k++) E.henger(k % 2 ? M.femSzurke : m, x + r, y + 0.015 + 0.055, hz - 0.08 + k * 0.08, r, r, 0.11, 10); }
        else E.doboz(M.papir, x + bw / 2, y + 0.015 + bh * 0.4, hz, bw * 1.2, bh * 0.8, 0.22, 0, 0, (R0() - 0.5) * 0.15);
        x += bw + 0.02 + R0() * 0.04;
      }
    }
  }
  { const x = 0, z = -h.D / 2 + h.t + 0.4; E.doboz(M.muanyagFeher, x, 0.42, z, 1.4, 0.84, 0.66); E.doboz(M.uvegTiszta, x, 0.86, z, 1.3, 0.02, 0.56); E.doboz(M.fekete, x, 0.851, z, 1.25, 0.005, 0.5);
    lap(E, x, 0.6, z + 0.331, 0, 0.6, 0.18, felirat('JÉGKRÉM', 300, 90, { hatter: '#2a6ab0', szin: '#ffffff', font: 'Arial Black, Arial, sans-serif' })); }
  // ---- középen kétoldalas állvány: liszt, cukor, száraztészta, mosópor
  { const x = -1.2, z = 0.15, L = 1.7;
    E.doboz(M.festettFeher, x, 0.7, z, 0.06, 1.4, L);
    for (const y of [0.12, 0.6, 1.05]) for (const s of [-1, 1]) {
      E.doboz(M.festettFeher, x + s * 0.2, y, z, 0.38, 0.03, L);
      for (let zz = z - L / 2 + 0.12; zz < z + L / 2 - 0.1; zz += 0.17 + R0() * 0.05) { const m = aruk[Math.floor(R0() * aruk.length)], hh = 0.18 + R0() * 0.14; E.doboz(R0() < 0.5 ? M.papir : m, x + s * 0.2, y + 0.015 + hh / 2, zz, 0.26, hh, 0.13); }
    }
    E.doboz(M.festettFeher, x, 1.43, z, 0.5, 0.04, L + 0.04);
    kep(E, x, 1.62, z, Math.PI / 2, 0.8, 0.26, felirat('AKCIÓ', 300, 100, { hatter: '#f2d020', szin: '#b0201a', font: 'Arial Black, Arial, sans-serif' }), M.fekete, 0.015); }
  // ---- ládák a nyugati ablakok alatt gyümölccsel, kenyeres kosár
  for (const [z, m] of [[-1.25, M.paprika], [1.25, M.papirSarga]]) {
    ph('wooden_crate_01', -h.W / 2 + h.t + 0.32, z, Math.PI / 2 + (R0() - 0.5) * 0.2);
    for (let k = 0; k < 16; k++) E.add(new (K.THREE.SphereGeometry)(0.04, 8, 6), m, -h.W / 2 + h.t + 0.18 + (k % 4) * 0.08 + R0() * 0.02, 0.36 + Math.floor(k / 8) * 0.05, z - 0.16 + (Math.floor(k / 4) % 2) * 0.08 + (k % 3) * 0.06 + R0() * 0.02);
  }
  ph('wicker_basket_01', -h.W / 2 + h.t + 0.3, 0, 0);
  for (let k = 0; k < 5; k++) E.add(new (K.THREE.CapsuleGeometry)(0.06, 0.18, 4, 8), M.kenyér, -h.W / 2 + h.t + 0.25 + (k % 3) * 0.08, 0.36 + Math.floor(k / 3) * 0.06, -0.12 + k * 0.06, 0, 0, Math.PI / 2);
  kep(E, -h.W / 2 + h.t + 0.02, 1.15, 0, Math.PI / 2, 0.5, 0.18, felirat('FRISS KENYÉR', 300, 100, { hatter: '#f4ecd0', szin: '#5a3a1a' }), M.festettFeher, 0.015);
  // ---- italhűtő a pult mögött (világító ajtó)
  { const x = h.W / 2 - h.t - 0.34, z = 1.75; E.doboz(M.muanyagPiros, x, 0.95, z, 0.6, 1.9, 0.6); E.doboz(M.uvegTiszta, x - 0.302, 0.98, z, 0.005, 1.45, 0.48);
    for (const y of [0.45, 0.85, 1.25, 1.62]) { E.doboz(M.krom, x - 0.05, y, z, 0.44, 0.01, 0.5); for (let k = 0; k < 5; k++) E.henger(k % 2 ? M.uvegBarna : M.uvegZold, x - 0.15, y + 0.12, z - 0.18 + k * 0.09, 0.03, 0.03, 0.22, 8); }
    K.hutofeny = { x: x - 0.25, y: 1.0, z, ry: -Math.PI / 2, w: 0.46, h: 1.4 };
    lap(E, x - 0.302, 1.8, z, -Math.PI / 2, 0.46, 0.12, felirat('HIDEG', 240, 64, { hatter: '#b0201a', szin: '#ffffff', font: 'Arial Black, Arial, sans-serif' })); }
  // ---- falon: kézzel írt cédula, naptár
  lap(E, 0.4, 1.7, -h.D / 2 + h.t + 0.04, 0, 0.42, 0.3, felirat([['Ma pénzért,', 1], ['holnap ingyen.', 1]], 300, 210, { hatter: '#fffbe8', szin: '#1a3a7a', font: 'Comic Sans MS, cursive', vastag: false }));
  lap(E, -h.W / 2 + h.t + 0.02, 1.5, 1.85, Math.PI / 2, 0.3, 0.42, felirat([['NOVEMBER', 0.5], ['18', 1.6]], 200, 270, { hatter: '#f4f0e4', szin: '#a02a20' }));
  // ---- fény: két fénycső
  for (const x of [-1.2, 1.2]) { E.doboz(M.muanyagFeher, x, P - 0.04, 0, 0.14, 0.06, 1.3); E.add(new (K.THREE.CylinderGeometry)(0.022, 0.022, 1.2, 8), M.neon, x, P - 0.085, 0, 0, Math.PI / 2, 0, { arnyek: false }); }
  K.lampak.push([-1.2, P - 0.2, 0, 0xfff0dc, 1.1], [1.2, P - 0.2, 0, 0xfff0dc, 1.1]);
  K.neon = true;
  const N = K.npc;
  N.push({ spec: F({ nem: 'n', kor: 'kozep', alkat: 'testes', ruha: 'otthonka', haj: 'konty', szinek: { haj: 0x4a3222, felso: 0x8a6a8a, ov: 0x8a6a8a } }), x: 2.75, z: -0.35, ry: -Math.PI / 2, anim: 'all', ido: [6, 20], pult: true });
  N.push({ spec: F({ nem: 'n', kor: 'idos', alkat: 'atlag', ruha: 'otthonka', haj: 'konty', kendo: true, szinek: { felso: 0x5f8a7a, ov: 0x5f8a7a, kendo: 0x9a6a2a } }), x: 1.35, z: -0.4, ry: Math.PI / 2, anim: 'beszel', ido: [7, 12] });
  N.push({ spec: F({ nem: 'f', kor: 'idos', alkat: 'vekony', ruha: 'ing', haj: 'rovid', kalap: 'svajci', bajusz: 'kefe', szinek: { felso: 0x9a8a68, also: 0x45536a } }), x: -0.45, z: 0.6, ry: -Math.PI / 2 + 0.3, anim: 'all', ido: [12, 19] });
  K.utk.push([cx, (z0 + z1) / 2, 0.7, z1 - z0], [0, -h.D / 2 + h.t + 0.4, 1.4, 0.66], [-1.2, 0.15, 0.82, 1.75], [h.W / 2 - h.t - 0.34, 1.75, 0.6, 0.6], [-h.W / 2 + h.t + 0.3, 0, 0.6, 3.6]);
  K.hang = { zsivaj: 0, zenges: 0.4, ir: 0.55 };
}

// ============================================================ Hivatal (földszint: ügyfélszolgálat)
export function hivatal(K) {
  const { E, h, B, R, ph } = K, P = h.H - 0.03;
  padloPlafon(E, h, { padlo: M.linoleum, mennyezet: M.vakolat, plafon: P });
  beles(E, h, B, { fal: M.vakolatZold, labazat: M.olajZold, labMag: 0.68, csik: M.fekete, plafon: P });
  // ---- ügyfélpult üvegfallal végig (z = −1,1), három ablakkal
  const pz = -1.1, pm = 1.0, x0 = -5.6, x1 = 5.6, W = x1 - x0;
  E.doboz(M.festettBarna, 0, pm / 2, pz, W, pm, 0.5);
  E.doboz(M.faSotet, 0, pm + 0.025, pz + 0.04, W + 0.06, 0.05, 0.6);
  for (let x = x0; x <= x1 + 0.01; x += W / 6) E.doboz(M.femSzurke, x, pm + 0.05 + 0.7, pz, 0.05, 1.4, 0.05);
  E.doboz(M.femSzurke, 0, pm + 1.47, pz, W + 0.05, 0.06, 0.06);
  E.doboz(M.uvegTiszta, 0, pm + 0.8, pz, W, 1.3, 0.01);
  // a pult két vége a falig (nem lehet mögé sétálni)
  for (const s of [-1, 1]) E.doboz(M.festettBarna, s * (x1 + (h.W / 2 - h.t - x1) / 2), pm / 2 + 0.25, pz, h.W / 2 - h.t - x1, pm + 0.5, 0.5);
  K.falak = [{ x: 0, z: pz, w: h.W - 2 * h.t, d: 0.5 }];
  const ablakX = [-3.5, 0, 3.5], tabla = [['1', 'Adóügyek'], ['2', 'Engedélyek'], ['3', 'Pálinkafőzési engedély']];
  ablakX.forEach((x, i) => {
    E.doboz(M.fekete, x, pm + 0.12, pz, 0.5, 0.24, 0.02);     // beszélőnyílás
    kep(E, x, pm + 1.25, pz + 0.03, 0, 0.9, 0.3, felirat([[tabla[i][0] + '. ablak', 0.9], [tabla[i][1], 0.55]], 360, 120, { hatter: '#f4f2ea', szin: '#2a3a5a', font: 'Arial, sans-serif' }), M.femSzurke, 0.02);
  });
  lap(E, 3.5, pm + 0.7, pz + 0.012, 0, 0.5, 0.36, felirat([['ZÁRVA', 1], ['Ebédszünet', 0.5], ['9:00 – 15:00', 0.45]], 300, 216, { hatter: '#fff6d0', szin: '#a01a14', font: 'Arial, sans-serif' }));
  lap(E, -0.9, pm + 0.45, pz + 0.012, 0, 0.34, 0.24, felirat([['Kérjük, legyen türelemmel.', 0.5], ['Mi is azok vagyunk.', 0.5]], 340, 240, { hatter: '#ffffff', szin: '#222', font: 'Arial, sans-serif', vastag: false }));
  // pult mögött: íróasztalok, régi monitor, írógép, iratszekrények, dossziék
  for (const [i, x] of ablakX.entries()) {
    asztal(E, x, pz - 0.85, 0, 1.3, 0.7, 0.75, M.faVilagos, M.femSzurke);
    if (i !== 1) { E.doboz(M.muanyagFeher, x + 0.25, 0.75 + 0.18, pz - 0.95, 0.38, 0.34, 0.38); E.doboz(M.fekete, x + 0.25, 0.75 + 0.19, pz - 0.759, 0.3, 0.24, 0.005); E.doboz(M.muanyagFeher, x + 0.15, 0.765, pz - 0.65, 0.42, 0.025, 0.15); }
    else { E.doboz(M.textilZold, x, 0.75 + 0.07, pz - 0.85, 0.42, 0.12, 0.32); E.doboz(M.papir, x, 0.75 + 0.2, pz - 0.95, 0.2, 0.18, 0.01, 0, -0.2); }
    for (let k = 0; k < 4; k++) E.doboz(M.papir, x - 0.4 + R() * 0.05, 0.765 + k * 0.012, pz - 0.85 + R() * 0.05, 0.22, 0.012, 0.3, R() * 0.3);
    szek(E, x + 0.05, pz - 1.4, 0, M.femSzurke, M.textilZold);
  }
  for (let x = -6.6; x < 7; x += 0.55) {
    if (Math.abs(x - (-3.9)) < 0.75 || Math.abs(x - 1.3) < 0.75 || Math.abs(x - 6.5) < 0.75) continue;   // a hátsó ablakok
    szekreny(E, x, -h.D / 2 + h.t + 0.25, 0, 0.5, 1.35, 0.45, M.femSzurke, M.fekete);
    for (let k = 0; k < 6; k++) db(E, [M.textilPiros, M.festettKek, M.papirSarga, M.festettZold][Math.floor(R() * 4)], x, -h.D / 2 + h.t + 0.25, 0, -0.2 + k * 0.08, 1.42 + R() * 0.03, 0, 0.06, 0.26 + R() * 0.04, 0.3, 0, (R() - 0.5) * 0.2);
  }
  // ---- váróterem: összekapcsolt székek két sorban, sorszámhúzó, kijelző, fikusz, hirdetőtábla, óra
  for (const [zr, x0r, n] of [[1.0, -5.6, 6], [1.0, 1.9, 6], [2.25, -5.6, 6], [2.25, 1.9, 6]]) {
    E.doboz(M.femSzurke, x0r + n * 0.31, 0.25, zr, n * 0.62, 0.04, 0.06);
    for (let k = 0; k < n; k++) { const x = x0r + 0.31 + k * 0.62; db(E, M.textilPiros, x, zr, Math.PI, 0, 0.45, 0, 0.48, 0.05, 0.44); db(E, M.textilPiros, x, zr, Math.PI, 0, 0.72, -0.2, 0.48, 0.42, 0.04, -0.12); db(E, M.femSzurke, x, zr, Math.PI, 0, 0.22, 0, 0.04, 0.44, 0.04); }
  }
  { const x = -6.6, z = 2.7; E.doboz(M.muanyagPiros, x, 0.65, z, 0.36, 1.3, 0.3); E.doboz(M.fekete, x + 0.181, 1.05, z, 0.01, 0.16, 0.18); E.doboz(M.papir, x + 0.2, 0.9, z, 0.03, 0.06, 0.08);
    kep(E, x + 0.17, 1.42, z, Math.PI / 2, 0.42, 0.14, felirat('SORSZÁM', 240, 80, { hatter: '#ffffff', szin: '#a01a14', font: 'Arial Black, Arial, sans-serif' }), M.muanyagPiros, 0.015); }
  E.doboz(M.fekete, 0, 2.3, pz + 0.04, 0.9, 0.32, 0.08);
  K.kijelzo = { x: 0, y: 2.3, z: pz + 0.081, ry: 0, w: 0.8, h: 0.24 };
  { const x = 6.7, z = 2.9; hg(E, M.cserepZold, x, z, 0, 0, 0.22, 0, 0.22, 0.17, 0.44, 14); hg(E, M.faSotet, x, z, 0, 0, 0.9, 0, 0.025, 0.03, 1.0, 6);
    for (let k = 0; k < 26; k++) { const a = k * 2.4, y = 0.75 + (k / 26) * 0.95, r = 0.12 + R() * 0.2; E.add(new (K.THREE.PlaneGeometry)(0.16, 0.08), M.noveny, x + Math.cos(a) * r, y, z + Math.sin(a) * r, -a, -0.5 + R() * 0.4, 0, { arnyek: false }); } }
  { const x = -h.W / 2 + h.t + 0.03, z = -0.15; kep(E, x, 1.5, z + 0.0, Math.PI / 2, 1.5, 0.9, (() => { const m = felirat('', 512, 300, { hatter: '#b89a6a', rajz: (g) => { for (let k = 0; k < 9; k++) { g.fillStyle = ['#f6f2e6', '#fff6c0', '#e8f0ff', '#ffe0d8'][k % 4]; g.save(); g.translate(40 + (k % 3) * 150 + Math.random() * 20, 30 + Math.floor(k / 3) * 90); g.rotate((Math.random() - 0.5) * 0.12); g.fillRect(0, 0, 120, 78); g.fillStyle = '#333'; for (let l = 0; l < 6; l++) g.fillRect(10, 12 + l * 10, 70 + Math.random() * 30, 3); g.fillStyle = '#c02020'; g.beginPath(); g.arc(60, 5, 5, 0, 7); g.fill(); g.restore(); } } }); return m; })(), M.faSotet, 0.03); }
  { const x = 0, y = 2.25, z = -h.D / 2 + h.t + 0.03; }
  kep(E, -5.0, 1.85, pz + 0.27, 0, 0.36, 0.36, felirat('', 128, 128, { hatter: '#f4f0e6', rajz: (g) => { g.strokeStyle = '#222'; g.lineWidth = 6; g.beginPath(); g.arc(64, 64, 54, 0, 7); g.stroke(); g.lineWidth = 5; g.beginPath(); g.moveTo(64, 64); g.lineTo(64, 26); g.moveTo(64, 64); g.lineTo(92, 70); g.stroke(); } }), M.fekete, 0.02);
  // ---- kijárati jelzés (mindig világít) és fénycsövek
  lap(E, -1.3, 2.42, h.D / 2 - h.t - 0.02, Math.PI, 0.4, 0.14, felirat('KIJÁRAT', 240, 84, { hatter: '#1f8a3a', szin: '#ffffff', font: 'Arial Black, Arial, sans-serif', fenylo: true }));
  for (const x of [-5, -1.7, 1.7, 5]) for (const z of [-2.3, 1.5]) { E.doboz(M.muanyagFeher, x, P - 0.04, z, 1.3, 0.06, 0.16); E.add(new (K.THREE.CylinderGeometry)(0.022, 0.022, 1.2, 8), M.neon, x, P - 0.085, z, 0, 0, Math.PI / 2, { arnyek: false }); }
  K.lampak.push([-2.5, P - 0.2, 1.2, 0xf0f4ff, 1.2], [2.5, P - 0.2, -1.8, 0xf0f4ff, 1.0]);
  K.neon = true;
  const N = K.npc;
  N.push({ spec: 'titkar', x: -3.45, z: pz - 1.38, ry: 0, anim: 'ul', ul: true, ido: [8, 16], pult: true });
  N.push({ spec: F({ nem: 'n', kor: 'kozep', alkat: 'atlag', ruha: 'ruha', haj: 'konty', szemuveg: true, szinek: { haj: 0x6a3f24, felso: 0x6a5a7a, ov: 0x3a2a40 } }), x: 0.05, z: pz - 1.38, ry: 0, anim: 'ul_beszel', ul: true, ido: [8, 16], pult: true });
  N.push({ spec: F({ nem: 'f', kor: 'idos', alkat: 'pocakos', ruha: 'oltony', haj: 'rovid', bajusz: 'konya', kalap: 'kalap', szinek: { felso: 0x4a4a44, also: 0x3a3a34, nyakkendo: 0x5a2a2a, kalap: 0x2a2a28 } }), x: 0.0, z: pz + 0.75, ry: Math.PI, anim: 'beszel', ido: [8, 16] });
  N.push({ spec: F({ nem: 'n', kor: 'idos', alkat: 'testes', ruha: 'otthonka', haj: 'konty', kendo: true, szinek: { felso: 0xa87a5a, ov: 0xa87a5a, kendo: 0x2f4a7a } }), x: -4.98, z: 1.0, ry: Math.PI, anim: 'ul', ul: true, ido: [8, 16] });
  N.push({ spec: F({ nem: 'f', kor: 'kozep', alkat: 'vekony', ruha: 'munkas', haj: 'bajszos', szinek: { felso: 0x5a6a80, melleny: 0x2f4058, also: 0x2f4058 } }), x: 2.83, z: 1.0, ry: Math.PI, anim: 'ul_konyokol', ul: true, ido: [9, 16] });
  N.push({ spec: F({ nem: 'f', kor: 'fiatal', alkat: 'atlag', ruha: 'pulover', haj: 'tuskes', szinek: { felso: 0x3a6a5a, also: 0x3a4250 } }), x: -3.12, z: 2.25, ry: Math.PI, anim: 'ul', ul: true, ido: [10, 15] });
  K.utk.push([0, pz, h.W - 2 * h.t, 0.55], [-6.6, 2.7, 0.4, 0.34], [6.7, 2.9, 0.5, 0.5]);
  for (const [zr, x0r] of [[1.0, -5.6], [1.0, 1.9], [2.25, -5.6], [2.25, 1.9]]) K.utk.push([x0r + 1.86, zr, 3.72, 0.5]);
  K.hang = { zsivaj: 0, zenges: 0.8, ir: 1.25 };
}

// ============================================================ nagyapa konyhája (a tanyaházban)
export function konyha(K) {
  const { E, h, B, R, ph } = K, P = h.H - 0.02;
  padloPlafon(E, h, { padlo: M.padlo, mennyezet: M.vakolat, gerenda: M.faSotet, gerendaKoz: 1.25, mestergerenda: true, plafon: P });
  beles(E, h, B, { fal: M.vakolat, labazat: M.olajKek, labMag: 0.85, csik: M.festettKek, plafon: P });
  const hz = -h.D / 2 + h.t;   // a hátsó fal belső síkja
  // ---- csempe a tűzhely mögött
  E.add(new (K.THREE.PlaneGeometry)(2.2, 1.0), M.csempe, -2.6, 1.35, hz + 0.045, 0, 0, 0, { arnyek: false });
  // ---- sparhelt (öntöttvas lap, zománcozott oldal, sütőajtó, parázsnyílás), kályhacső a plafonig
  const sx = -2.75, sz = hz + 0.38;
  E.doboz(M.zomanc, sx, 0.4, sz, 1.0, 0.8, 0.6); E.doboz(M.vas, sx, 0.82, sz, 1.04, 0.04, 0.64);
  for (const k of [-0.25, 0.22]) { E.henger(M.vas, sx + k, 0.845, sz + 0.05, 0.11, 0.11, 0.012, 16); E.henger(M.vas, sx + k, 0.85, sz + 0.05, 0.06, 0.06, 0.012, 12); }
  E.doboz(M.vas, sx - 0.25, 0.48, sz + 0.302, 0.34, 0.26, 0.02); E.doboz(M.krom, sx - 0.25, 0.58, sz + 0.32, 0.2, 0.02, 0.02);
  E.doboz(M.vas, sx + 0.22, 0.32, sz + 0.302, 0.4, 0.34, 0.02); E.doboz(M.krom, sx + 0.22, 0.46, sz + 0.32, 0.3, 0.02, 0.02);
  E.doboz(M.parazs, sx - 0.25, 0.4, sz + 0.311, 0.24, 0.03, 0.005, 0, 0, 0, { arnyek: false });   // izzó rés a tűztér ajtaja alatt
  E.henger(M.vas, sx + 0.4, 1.7, sz - 0.12, 0.07, 0.07, 1.8, 12);
  E.doboz(M.faSotet, sx, 1.95, hz + 0.1, 1.4, 0.04, 0.2);   // polc a tűzhely fölött: fazekak
  K.phY('pot_enamel_01', sx - 0.5, 1.97, hz + 0.12, 0.4, 0.8); K.phY('jug_01', sx + 0.1, 1.97, hz + 0.11, -0.4, 0.8);
  // ---- a kisüst a tűzhelyen: rézüst, sisak, hattyúnyak, hűtőhordó csigával, a csőből a demizsonba csöpög
  { const ux = sx + 0.22, uz = sz + 0.05, uy = 0.86;
    E.henger(M.rez, ux, uy + 0.17, uz, 0.2, 0.17, 0.34, 20); E.henger(M.rez, ux, uy + 0.36, uz, 0.12, 0.2, 0.06, 20);
    const sis = new (K.THREE.SphereGeometry)(0.15, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2); E.add(sis, M.rez, ux, uy + 0.39, uz);
    E.henger(M.rez, ux, uy + 0.58, uz, 0.03, 0.05, 0.08, 10);
    for (let k = 0; k < 8; k++) { const t = k / 8, x = ux + t * 0.85, y = uy + 0.62 + Math.sin(t * Math.PI) * 0.1 - t * 0.35; E.henger(M.rez, x, y, uz, 0.022, 0.022, 0.13, 8, 0, 0, Math.PI / 2 + 0.35 - Math.cos(t * Math.PI) * 0.5); }
    for (let k = 0; k < 6; k++) E.henger(M.rez, ux + 0.06 + k * 0.012, uy + 0.05 + k * 0.05, uz + 0.205, 0.006, 0.006, 0.05, 6);   // hőmérő-szalag nélkül: szegecsek
  }
  { const bx = sx + 1.22, bz = sz + 0.02; K.phY('wooden_bucket_01', bx, 0.0, bz, 0.3, 1.5);
    E.henger(M.rez, bx + 0.12, 0.27, bz + 0.2, 0.016, 0.016, 0.22, 8, 0, Math.PI / 2 - 0.3);
    E.henger(M.uvegZold, bx + 0.12, 0.13, bz + 0.38, 0.12, 0.13, 0.26, 14); E.henger(M.uvegZold, bx + 0.12, 0.3, bz + 0.38, 0.03, 0.08, 0.1, 10); E.henger(M.palinka, bx + 0.12, 0.09, bz + 0.38, 0.11, 0.12, 0.16, 14);
    K.csepp = { x: bx + 0.12, y0: 0.23, y1: 0.18, z: bz + 0.33 }; K.ustGoz = { x: sx + 0.22, y: 1.5, z: sz + 0.05 }; }
  // ---- kredenc a nyugati falnál, tányérokkal
  { const kx = -h.W / 2 + h.t + 0.24, kz = 1.35;
    szekreny(E, kx, kz, Math.PI / 2, 1.15, 0.9, 0.48, M.festettZold, M.faSotet);
    db(E, M.festettZold, kx - 0.08, kz, Math.PI / 2, 0, 1.4, 0, 1.15, 1.0, 0.3);
    for (const y of [1.15, 1.5]) for (let k = 0; k < 5; k++) { const [a, b] = [kx + 0.02, kz - 0.42 + k * 0.21]; E.henger(k % 2 ? M.kerámia : M.zomanc, a, y + 0.1, b, 0.09, 0.09, 0.012, 16, 0, 0, Math.PI / 2 - 0.2); }
    E.doboz(M.faSotet, kx - 0.08, 1.92, kz, 0.36, 0.06, 1.2); }
  // ---- konyhaasztal viaszosvászonnal, székek, lóca; rajta nagyapa füzete, pálinka, kenyér
  const tx = -1.65, tz = 0.75;
  asztal(E, tx, tz, 0, 1.25, 0.8, 0.78, M.fa, M.faSotet, M.abrosz);
  szek(E, tx - 0.35, tz - 0.6, 0); szek(E, tx + 0.4, tz - 0.6, -0.15); szek(E, tx + 0.9, tz + 0.05, -Math.PI / 2 + 0.1);
  loca(E, tx, tz + 0.72, 0, 1.5, M.fa, M.faSotet);
  { const y = 0.79; E.doboz(M.textilBarna, tx - 0.25, y + 0.015, tz + 0.05, 0.21, 0.025, 0.29, 0.25); E.doboz(M.papir, tx - 0.25, y + 0.03, tz + 0.05, 0.2, 0.006, 0.28, 0.25);
    K.fuzet = { x: tx - 0.25, y: y + 0.05, z: tz + 0.05 };
    E.henger(M.uvegTiszta, tx + 0.2, y + 0.14, tz - 0.05, 0.045, 0.045, 0.28, 12); E.henger(M.palinka, tx + 0.2, y + 0.1, tz - 0.05, 0.04, 0.04, 0.18, 12); E.henger(M.fekete, tx + 0.2, y + 0.3, tz - 0.05, 0.016, 0.02, 0.04, 8);
    kupica(E, tx + 0.36, y, tz + 0.1); kupica(E, tx + 0.05, y, tz - 0.2, false);
    E.add(new (K.THREE.SphereGeometry)(0.13, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.kenyér, tx + 0.4, y, tz + 0.25);
    E.henger(M.festettFeher, tx + 0.4, y + 0.005, tz + 0.25, 0.2, 0.2, 0.01, 16); }
  // paprikafüzér és fokhagyma a mestergerendáról, falióra, naptár
  for (let k = 0; k < 14; k++) E.add(new (K.THREE.ConeGeometry)(0.025, 0.12, 6), M.paprika, -3.2 + (k % 2) * 0.03, P - 0.35 - k * 0.07, 0.02 + (k % 2) * 0.03, k, Math.PI, 0);
  E.henger(M.textilBarna, -3.2, P - 0.2, 0.03, 0.004, 0.004, 0.4, 4);
  for (let k = 0; k < 7; k++) E.add(new (K.THREE.SphereGeometry)(0.035, 8, 6), M.fokhagyma, -2.95 + (k % 2) * 0.04, P - 0.4 - k * 0.06, 0.0, 0);
  { const x = 0.75, y = 1.85, z = hz + 0.05; E.doboz(M.faSotet, x, y - 0.25, z, 0.3, 0.85, 0.1); E.henger(M.festettFeher, x, y, z + 0.052, 0.11, 0.11, 0.005, 20, 0, Math.PI / 2); E.doboz(M.fekete, x, y + 0.03, z + 0.056, 0.008, 0.08, 0.002); E.doboz(M.fekete, x + 0.025, y, z + 0.056, 0.06, 0.007, 0.002);
    K.inga = { x, y: y - 0.12, z: z + 0.055, L: 0.42 }; }
  lap(E, -0.6, 1.5, hz + 0.02, 0, 0.34, 0.46, felirat([['1987', 0.4], ['NOVEMBER', 0.5], ['18', 1.6]], 200, 270, { hatter: '#f4f0e4', szin: '#2a4a8a' }));
  // ---- nagyapa szobarésze: vetett ágy a párnákkal (alvás), szekrény, gyászszalagos fénykép, mécses
  const ax = h.W / 2 - h.t - 1.0, az = h.D / 2 - h.t - 0.55;
  E.doboz(M.festettBarna, ax, 0.25, az, 1.95, 0.5, 0.95); E.doboz(M.festettBarna, ax + 0.98, 0.55, az, 0.06, 1.1, 1.0); E.doboz(M.festettBarna, ax - 0.98, 0.42, az, 0.06, 0.84, 1.0);
  E.doboz(M.textilFeher, ax, 0.56, az, 1.88, 0.14, 0.9); E.doboz(M.textilPiros, ax - 0.2, 0.66, az, 1.4, 0.08, 0.92);
  // a vetett ágy párnái: egyre kisebb, egymásra rakott dunyhák
  for (const [k, s] of [[0, 0.9], [1, 0.74], [2, 0.58]]) { const g = new (K.THREE.SphereGeometry)(0.5, 14, 8); g.scale(0.5 * s, 0.17, 0.9 * s); E.add(g, M.textilFeher, ax + 0.6, 0.72 + k * 0.13, az); }
  K.celok.push({ x: ax, y: 0.8, z: az, w: 1.9, h: 0.6, d: 0.9, kind: 'house', cimke: 'ÁGY' });
  szekreny(E, 2.55, hz + 0.3, 0, 1.2, 1.95, 0.55, M.festettBarna, M.faSotet);
  { const x = h.W / 2 - h.t - 0.03, y = 1.65, z = -0.05;
    kep(E, x, y, z, -Math.PI / 2, 0.34, 0.44, felirat('', 170, 220, { hatter: '#d8ccb0', rajz: (g, w, hh) => { const gr = g.createRadialGradient(w / 2, hh * 0.42, 10, w / 2, hh * 0.45, 90); gr.addColorStop(0, '#8a7a62'); gr.addColorStop(1, '#3a3024'); g.fillStyle = gr; g.fillRect(14, 14, w - 28, hh - 28); g.fillStyle = '#c8b898'; g.beginPath(); g.ellipse(w / 2, hh * 0.38, 30, 38, 0, 0, 7); g.fill(); g.fillStyle = '#4a4034'; g.fillRect(w / 2 - 50, hh * 0.62, 100, hh * 0.3); g.fillStyle = '#6a6050'; g.fillRect(w / 2 - 34, hh * 0.26, 68, 10); } }), M.faSotet, 0.035);
    db(E, M.fekete, x, z, -Math.PI / 2, 0.14, y + 0.17, 0.02, 0.04, 0.16, 0.01, 0, 0.7); db(E, M.fekete, x, z, -Math.PI / 2, 0.19, y + 0.12, 0.02, 0.04, 0.14, 0.01, 0, -0.7);
    db(E, M.faSotet, x, z, -Math.PI / 2, 0, 1.12, 0.12, 0.5, 0.03, 0.24);
    hg(E, M.textilPiros, x, z, -Math.PI / 2, 0.05, 1.17, 0.14, 0.035, 0.035, 0.07, 10);
    K.mecses = { x: x - 0.14, y: 1.23, z: z - 0.05 }; }
  // rongyszőnyeg az ágy előtt
  E.add(new (K.THREE.PlaneGeometry)(1.6, 0.7), (() => felirat('', 256, 112, { hatter: '#a04a3a', rajz: (g, w, hh) => { for (let k = 0; k < 14; k++) { g.fillStyle = ['#6a7a9a', '#d8c8a0', '#4a6a4a', '#8a3a2a', '#e0d8c8'][k % 5]; g.fillRect(0, k * 8, w, 6); } } }))(), ax, 0.012, az - 0.95, 0, -Math.PI / 2, 0, { arnyek: false });
  // ---- lámpa az asztal fölött (zománcbura) és a tűzhely parázsfénye
  const L1 = fuggoLampa(E, tx, tz, P, 0.7);
  K.lampak.push([...L1, 0xffc68a, 1.0], [sx - 0.25, 0.5, sz + 0.6, 0xff7a2a, 0.5, 'tuz'], [K.mecses.x, K.mecses.y + 0.1, K.mecses.z - 0.1, 0xffa04a, 0.25, 'gyertya']);
  K.utk.push([sx + 0.3, sz, 1.6, 0.66], [-h.W / 2 + h.t + 0.28, 1.35, 0.56, 1.2], [tx, tz, 1.3, 0.85], [ax, az, 2.0, 1.0], [2.55, hz + 0.3, 1.2, 0.6]);
  K.hang = { zsivaj: 0, zenges: 0.45, ir: 0.6, ora: true, tuz: true };
}
