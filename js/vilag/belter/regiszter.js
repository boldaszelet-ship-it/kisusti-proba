// Kisüsti — bejárható belső terek: melyik ház kap belsőt, és a héj adatai (falak, nyílások), amelyeket a
// házépítő (epulet.js haz() → haz5.js, tanyahaz.js parasztHaz()) az összevonás ELŐTT rögzít ide.
//
// A horog az épületépítőkben (additív):
//   const B = belterKeres(x, z);             // null, ha a ház nem kap belsőt (vagy ?belter=0)
//   … falak építése: B.oldalak.push({ side, L, wx, wz, r, ny: [{x, y, w, h, ajto}] }) a földszinti falakra
//   … ajtólap / ajtóüveg, sötét belső doboz és az ablak mögötti sötét lap kimarad, az ablaküveg csak kifelé néz
//   B.hej = { X, Y, Z, ry, W, D, t, H };     // H: a földszint belmagassága
//   belterHej(ctx, B);                        // a tömör ház-ütköző helyett falütközők, ajtórésekkel
//
// Helyi rendszer (mint a haz5-ben): közép (X, Z), padló Y, elforgatás ry; a homlokzat („s”) a +z felé.
// Egy fal helyi rendszere: x a fal mentén, +z kifelé; a fal közepe (wx, wz) a ház helyi rendszerében, forgatása r.

const KI = typeof location !== 'undefined' && new URLSearchParams(location.search).get('belter') === '0';

/** A belsőt kapó házak: az épületépítő hívásának (x, z) pontja azonosítja őket. */
export const BELTER_HAZAK = [
  { id: 'kocsma', nev: 'Rozsdás Kancsó', x: 213, z: 1.2 },
  { id: 'bolt', nev: 'Vegyesbolt', x: 244, z: 4.6 },
  { id: 'hivatal', nev: 'Hivatal', x: 570, z: 278 },
  { id: 'konyha', nev: 'Nagyapa konyhája', x: -8, z: -5.7 },
];
for (const B of BELTER_HAZAK) { B.oldalak = []; B.hej = null; }

export function belterKeres(x, z) {
  if (KI) return null;
  return BELTER_HAZAK.find(b => Math.abs(b.x - x) < 0.01 && Math.abs(b.z - z) < 0.01) || null;
}

/** Ház helyi (lx, lz) → világ (x, z). */
export function hazbol(h, lx, lz) {
  const c = Math.cos(h.ry), s = Math.sin(h.ry);
  return [h.X + lx * c + lz * s, h.Z - lx * s + lz * c];
}
/** Világ (x, z) → ház helyi (lx, lz). */
export function hazba(h, x, z) {
  const c = Math.cos(h.ry), s = Math.sin(h.ry), dx = x - h.X, dz = z - h.Z;
  return [dx * c - dz * s, dx * s + dz * c];
}
/** Fal helyi (fx, fz) → ház helyi (lx, lz). */
export function falbol(O, fx, fz) {
  const c = Math.cos(O.r), s = Math.sin(O.r);
  return [O.wx + fx * c + fz * s, O.wz - fx * s + fz * c];
}

/** A tömör ütköző helyett falütközők (az ajtók helyén rés), és az ajtók adatai (portál, küszöb). */
export function belterHej(ctx, B) {
  const h = B.hej; if (!h) return;
  B.ajtok = [];
  // „padló-ütköző”: a ház alapterülete h = −1 magassággal. A kitolás (resolve) átengedi, de az inside() látja: a fű nem nő
  // be, a jármű nem hajt be, a harmadik személyű kamera nem akad meg rajta. A takarás-gyűjtő a .belter jelzésről ismeri fel.
  const [cx, cz] = hazbol(h, 0, 0);
  ctx.utk.obb(cx, cz, h.W - 2 * h.t + 0.04, h.D - 2 * h.t + 0.04, h.ry, -1).belter = B.id;
  for (const O of B.oldalak) {
    const ajtok = O.ny.filter(N => N.ajto).sort((a, b) => a.x - b.x);
    let x0 = -O.L / 2;
    const szakasz = (a, b) => {
      if (b - a < 0.05) return;
      const [lx, lz] = falbol(O, (a + b) / 2, 0), [x, z] = hazbol(h, lx, lz);
      ctx.utk.obb(x, z, b - a, h.t + 0.02, h.ry + O.r);
    };
    for (const N of ajtok) {
      szakasz(x0, N.x - N.w / 2 + 0.06);
      x0 = N.x + N.w / 2 - 0.06;
      // portál: az ajtó közepe (a fal síkjában) és a kifelé mutató normál, világban
      const [lx, lz] = falbol(O, N.x, 0), [x, z] = hazbol(h, lx, lz);
      const [ox, oz] = falbol(O, N.x, 1), [x2, z2] = hazbol(h, ox, oz);
      B.ajtok.push({ x, y: h.Y + N.h / 2, z, nx: x2 - x, nz: z2 - z, w: N.w, h: N.h, O, N });
    }
    szakasz(x0, O.L / 2);
  }
}

/** A padló magassága, ha (x, z) a ház belsejében vagy egy küszöbén van; különben null. */
export function belterPadlo(B, x, z) {
  const h = B.hej; if (!h) return null;
  const [lx, lz] = hazba(h, x, z);
  if (Math.abs(lx) < h.W / 2 - h.t + 0.05 && Math.abs(lz) < h.D / 2 - h.t + 0.05) return h.Y;
  for (const A of B.ajtok || []) {
    const O = A.O, c = Math.cos(O.r), s = Math.sin(O.r), dx = lx - O.wx, dz = lz - O.wz;
    const fx = dx * c - dz * s, fz = dx * s + dz * c;
    if (Math.abs(fx - A.N.x) < A.N.w / 2 && fz > -h.t && fz < h.t / 2 + 0.35) return h.Y;
  }
  return null;
}
/** Bent van-e (a belső téglalapon, a küszöb nélkül). pad: tűrés. */
export function belterBent(B, x, z, pad = 0) {
  const h = B.hej; if (!h) return false;
  const [lx, lz] = hazba(h, x, z);
  return Math.abs(lx) < h.W / 2 - h.t + pad && Math.abs(lz) < h.D / 2 - h.t + pad;
}
