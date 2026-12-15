// Kisüsti — lerakható termelőeszközök és a feloldási ív (GDD → „Eszközök és feloldás”, 2026-11-25).
// Tulajdonosi irány: „az eszközöket is mi rakhassuk le ahogy bővül a biznisz, ne szabadítsunk mindent egyszerre”.
// Az első napon csak nagyapa öröksége áll (fix: kisüst, két erjesztőhordó, pince, kút, demizson); minden más itt nyílik
// meg, a játékos veszi meg (L: építés), és maga rakja le a tanyán (szellemkép, rács, forgatás, áthelyezés).
//
// nyit: feltételcsoportok VAGY-kapcsolatban; egy csoporton belül minden feltétel kell (ÉS).
//   fejezet: ennyiedik fejezet lezárva (1 = „Nagyapa utolsó hordója”: az első fuvar a kocsmába)
//   bevetel: az eddigi teljes bevétel (stat.bevetel, Ft) · rang: a rang indexe (RANGOK: 0 Kontár … 4 Kisüsti Király)
// A második csoport a tartalék: aki a történetet kihagyja, az is továbbjut (nem ragad be a játék).
// meret: a talpfelület (m; w: helyi x, d: helyi z) — az ütközés, a tiltott zóna és a lejtő ebből számol.
// max: ennyi állhat belőle ingatlanonként. hatas: mit ad a simben (sim/eszkozok.js).

export const ESZKOZOK = {
  palackozo: { nev: 'Palackozóasztal', rovid: 'PALACKOZÓ', ar: 0, max: 1, meret: { w: 1.5, d: 0.9 }, kind: 'palack',
    hatas: 'Palackozás, címke, dugó: a palackozott pálinka többet ér.', ajandek: 'Nagyapa régi palackozóládája a padlásról.',
    nyit: [{ fejezet: 1 }, { bevetel: 20000 }] },
  hordo: { nev: 'Erjesztőhordó (60 l)', rovid: 'HORDÓ', ar: 8000, max: 4, meret: { w: 0.9, d: 0.9 }, kind: 'barrel', cap: 60,
    hatas: '+1 hordó cefrének: több gyümölcs erjedhet egyszerre.',
    nyit: [{ fejezet: 1 }, { bevetel: 20000 }] },
  kever: { nev: 'Keverőasztal', rovid: 'KEVERŐASZTAL', ar: 15000, max: 1, meret: { w: 1.9, d: 0.8 }, kind: 'kever',
    hatas: 'Ágyas és ízesítés: méz, meggy, dió a pálinkába.',
    nyit: [{ bevetel: 40000 }] },
  pres: { nev: 'Gyümölcsdaráló és prés', rovid: 'PRÉS', ar: 35000, max: 1, meret: { w: 1.2, d: 1.0 }, kind: 'pres', kihozatal: 1.12,
    hatas: '+12 % cefre ugyanannyi gyümölcsből (a hordó töltésekor).',
    nyit: [{ bevetel: 90000 }] },
  kad: { nev: 'Cefrés kád (150 l)', rovid: 'CEFRÉS KÁD', ar: 45000, max: 2, meret: { w: 1.7, d: 1.7 }, kind: 'barrel', cap: 150,
    hatas: 'Nagy erjesztőkád: 150 liter cefre egyben.',
    nyit: [{ rang: 1, bevetel: 120000 }] },
  ust2: { nev: 'Második kisüst', rovid: 'ÜST', ar: 180000, max: 1, meret: { w: 2.4, d: 1.7 }, kind: 'still',
    hatas: 'Még egy üst: kettő fő egyszerre (a másodikat Feri bácsi is viheti).',
    nyit: [{ rang: 2, bevetel: 300000 }] },
};
/** A feloldás sorrendje (a G-panel is így mutatja). */
export const ESZKOZ_SOR = ['palackozo', 'hordo', 'kever', 'pres', 'kad', 'ust2'];

/** Lerakási szabályok (m). */
export const LERAK = {
  racs: 0.25,            // a hely ekkora rácsra simul
  forgatas: Math.PI / 4, // R: ennyit fordít (a görgő 15°-ot)
  minTav: 1.2, maxTav: 6, // a szellemkép a nézés irányában, ennyi méteren belül
  lejto: 0.3,            // a talp sarkai között legfeljebb ennyi szintkülönbség (dombos terep)
  hezag: 0.15,           // két tárgy talpa között legalább ennyi
  // a tanya telke (a léckerítésen belül, x ±14, z −12…12) — más ingatlanon a horgony körüli 14 m
  tanya: { x0: -13.5, x1: 13.5, z0: -11.6, z1: 11.6 }, korSugar: 14,
};

/** Tiltott zónák a tanyán (tengelyhez igazított téglalap: x0, x1, z0, z1, ok). Ami nem ütköző, de a játék menete miatt
 *  szabadon kell maradjon: a kapu felől a ház felé vezető út, az üst kezelőhelye, a fák töve, a történet helyei. */
export const TILTOTT = {
  tanya: [
    [-3.2, 3.2, 8.4, 12.4, 'A kapubejáró: itt jönnek a vevők.'],
    [-12.8, -3.2, -9.2, -2.1, 'A ház: ide nem.'],
    [-4.4, -2.0, -3.4, -1.4, 'A pinceajtó előtt.'],
    [-12.4, -9.6, 1.6, 4.6, 'A kút körül.'],
    [5.0, 8.6, -8.6, -4.6, 'Az üst kezelőhelye.'],
    [9.3, 11.4, -7.0, -4.6, 'A munkapad és nagyapa demizsonja.'],
    [9.0, 10.9, -9.6, -7.0, 'Nagyapa hordói.'],
    [3.4, 4.5, -6.0, -4.8, 'A ládák.'],
    [3.4, 4.9, -9.8, -8.0, 'A farakás.'],
    [-8.6, -5.4, 3.4, 6.6, 'A szilvafa töve.'],
    [-4.1, -0.9, 6.9, 10.1, 'A szilvafa töve.'],
    [2.9, 6.1, 4.9, 8.1, 'A barackfa töve.'],
    [-11.4, -7.2, 6.4, 10.0, 'A kerti asztal.'],
    [-5.2, -2.8, 7.6, 10.4, 'Az MZ helye.'],
  ],
};

/** A feltétel szövege és teljesülése (sim és UI közös). m: {fejezet, bevetel, rang}. */
export function feltetelSzoveg(c, rangNev) {
  const r = [];
  if (c.fejezet) r.push(c.fejezet === 1 ? 'az első fuvar a kocsmába (I. fejezet)' : `a(z) ${c.fejezet}. fejezet`);
  if (c.rang) r.push(`${rangNev ? rangNev(c.rang) : c.rang + '.'} rang`);
  if (c.bevetel) r.push(`${Math.round(c.bevetel / 1000)} ezer Ft bevétel`);
  return r.join(' és ');
}
export function feltetelTeljesul(c, m) {
  return (!c.fejezet || m.fejezet >= c.fejezet) && (!c.rang || m.rang >= c.rang) && (!c.bevetel || m.bevetel >= c.bevetel);
}
/** 0..1: mennyire van közel a csoport (a leggyengébb tag). */
export function feltetelHaladas(c, m) {
  const a = [];
  if (c.fejezet) a.push(m.fejezet >= c.fejezet ? 1 : 0);
  if (c.rang) a.push(Math.min(1, m.rang / c.rang));
  if (c.bevetel) a.push(Math.min(1, m.bevetel / c.bevetel));
  return a.length ? Math.min(...a) : 1;
}
