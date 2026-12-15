// Kisüsti — v9 intró („Egy hét”, TERV-v9). Tulajdonos 2026-12-12: „még nincs intro, most csak egyből bedob a játékba”.
// Forgatókönyv (narratíva). A gépi formát (kamera-kulcsok, figurák, hang) a js/tortenet/intro.js lejátszó INTRO-formátuma
// szerint az építő tölti ki; a szöveg forrása ez. Hossz: ~95 mp, átugorható (Space/Esc/Enter 1 mp).
//
// Három rész: (1) HIDEG NYITÁS — nagyapa halála, éjjel, a pajtában (a gyilkos arca nem látszik); (2) CÍM; (3) ÉRKEZÉS —
// hajnal, a pesti busz, az unoka leszáll, Kovács bácsi a megállóban, séta a tanyáig, a konyhaasztalon a füzet → a Hétfő
// első lépése („Olvasd el nagyapa füzetét”) innen folytatódik, a játékos a konyhában áll.

export const INTRO_V9 = {
  reszek: [
    {
      id: 'hideg', cim: 'Hideg nyitás — a pajta, éjjel', hossz: 38,
      kep: [
        'Totál: a tanya éjjel, holdfény, a pajta ajtaja résnyire, bent a rézüst alatt parázs. Tücsök, a tűz pattog.',
        'Belső, alacsony szög: Gazsi bácsi (öreg, mackónadrág, kockás ing) a cefréshordó fölé hajol, kóstolja, elégedetten csettint.',
        'A háttérben, életlenül, egy második alak lép be az ajtón. Csak a csizmája és a keze látszik (bőrkesztyű). Az arca soha.',
        'Közeli: Gazsi bácsi nem fordul meg. Beszél, a hordóba nézve.',
        'Vágás: a kesztyűs kéz a tarkójára. Gyors mozdulat — a hordó tetején csobbanás, a cefre kilöttyen. Nagyapa keze a hordó peremén kapar (a köröm letörik — ez lesz a Hétfő nyoma).',
        'A kéz elernyed. Csend. Egy töltényhüvely koppan a seprőbe (a gyilkos fegyvere a zsebében: kiesik, amikor lehajol).',
        'Totál a pajta ajtajából kifelé: a kesztyűs alak kimegy, a távolban egy autó fényszórója kialszik. Fekete.',
      ],
      sorok: [
        { ki: 'nagyapa', szoveg: 'Későn jöttél. Az eleje már lement.' },
        { ki: 'nagyapa', szoveg: 'Tudom, ki küldött. Mondd meg neki, hogy a füzetet nem találja meg.' },
        { ki: 'nagyapa', szoveg: 'És hogy a szilvája szar volt. Ötven éve.' },
        { ki: 'idegen', szoveg: '(halkan, torzítva, arc nélkül) Megcsúszott, öreg. Megcsúszott.' },
      ],
      hang: ['tücsök', 'parázs pattog', 'csobbanás, bugyborékolás (rövid, nem nyújtott)', 'köröm a fán', 'hüvely koppan', 'távoli motor'],
    },
    {
      id: 'cim', cim: 'Címkártya', hossz: 6,
      kep: ['Fekete. Fehér betűkkel: KISÜSTI. Alatta kisebben: Egy hét.', 'A háttérben a csepegő cefre hangja.'],
      sorok: [],
    },
    {
      id: 'erkezes', cim: 'Érkezés — hajnal, a pesti busz', hossz: 50,
      kep: [
        'Felirat a kép alján: „Kisüstfalva. Hétfő, 6:40.” Ködös hajnal a Fő úton, a kék-fehér helyközi busz érkezik (js/busz.js modellje).',
        'A buszmegálló: a busz megáll, ajtónyitás. Az unoka (a karakteralkotóban összerakott figura) leszáll: napszemüveg, laptoptáska, gurulós bőrönd, másnapos. A busz elmegy, kipufogófüst az arcába.',
        'Közeli a telefonjára (a játék telefon-UI-ja): SMS Robitól (uzsorás).',
        'Kovács bácsi a megálló padján ül, kezében egy üveg. Feláll.',
        'Kettős: Kovács bácsi és az unoka. Kovács kínál, az unoka nem kér (vagy igen — nincs döntés, a kép mutatja, hogy elveszi).',
        'Séta-montázs (3 vágás): a bőrönd kereke beakad egy kátyúba; Kovácsné a kerítés mögött „locsol”; a pajta ajtaján rendőrségi szalag helyett egy cetli: „Nem bűntény. — Halmi E.”',
        'Belső: a tanyaház konyhája. Az asztalon nagyapa füzete, rajta egy kupica. A kamera a játékos szemmagasságába ereszkedik → átadás a játéknak.',
      ],
      sorok: [
        { ki: 'sms', felado: 'Robi (uzsorás)', szoveg: 'Hallom hazamentél a mamához. Kedden 2,8 milla. Vagy a térded. Részvét btw.' },
        { ki: 'kovacs', szoveg: 'Te vagy a kis Gazsi? A pesti? Hát megnőttél. Meg megsápadtál.' },
        { ki: 'kovacs', szoveg: 'Nagyapád megcsúszott. Így mondják. A hordóba. Fejjel.' },
        { ki: 'kovacs', szoveg: 'Én ötven éve iszom abból a hordóból, fiam, és még egyszer se csúsztam bele.' },
        { ki: 'kovacs', szoveg: 'Igyál. Ez az utolsó, amit főzött. Kicsit… erős.' },
        { ki: 'kovacsne', szoveg: '(a kerítés mögül) Én nem láttam semmit! Csak a muskátlit locsoltam! Éjjel kettőkor!' },
        { ki: 'cetli', szoveg: '„Nem bűntény. — Halmi E., pénzügyőr.” Egy pénzügyőr. Nem rendőr.' },
      ],
      hang: ['busz motor, fék, ajtó', 'reggeli kakas', 'bőrönd kereke kátyúban', 'SMS-hang', 'konyha csendje, falióra'],
    },
  ],
};

// ================================================================== a gépi forma (a js/tortenet/intro.js lejátszónak)
/**
 * Az INTRO (data/tortenet.js) szerződése szerint, a különbségek:
 * - nincs asztalhoz igazítás: minden pont világkoordináta (x kelet, z dél, y fel; a megállónál a talaj −0,62 m);
 * - `szereplok[].spec`: a figura leírása (szereplo.js) vagy 'jatekos' (a karakteralkotó figurája); `alap`: a kezdő klip;
 *   `kameraTav`: ennél közelebbi kameránál rejtett (alap 0,9 m; a közeliken kisebb); `nemGesztus`: beszédnél nem gesztikulál;
 * - `anim[]`: {t, ki, anim | alap | anim: 'rejt', pos?, ry?, cel?, seb?, nez?} — `alap`: tartós klip (a beszéd nem írja
 *   felül), `pos`: azonnali áthelyezés (vágásnál), `cel`+`seb`: séta;
 * - `feliratok[]`: a 'sor' mellett `nev` (a megjelenő név felülírása), `belso` (dőlt, a játékos gondolata); 'hely'
 *   (helyszín bal alul), 'sms' (a telefon), 'cim2' (cím + alcím) — ezeket a díszlet rajzolja (introV9.js);
 * - `hang[]`: tipus 'eroszak' | 'fegyver' (a két hangbank mintái), `ut: 'busz'` (a busszal mozgó hurok);
 * - `busz[]`: {t, x, z, mod?: 'fek' | 'all' | 'indul'}; `diszletAdat`: a díszlet időzítései (introV9.js);
 * - `vegFekete: false`: a végén nincs elsötétítés (az utolsó kép a játékos szeme a konyhában; a Hétfő ébredése innen
 *   folytatódik, hetfo.js _ebredesBe ugyanide teszi a játékost).
 * Ív (103 mp): hideg nyitás a pajtában (0–42) → cím (42,6–49) → hajnal, busz, Kovács (49,5–85,4) → kapu, Kovácsné,
 * a cetli (85,6–97) → a konyha, átadás (97–103).
 */
const NAGYAPA_EJJEL = { nem: 'f', kor: 'idos', alkat: 'atlag', ruha: 'flanel', haj: 'oldalt', bajusz: 'konya', seed: 1941,
  szinek: { haj: 0xd8d4cc, felso: 0x7a3a2e, also: 0x3a3f4a, also2: 0x31353e, cipo: 0x2b211a, cipo2: 0x1a1512, bor: 0xd8bfae } };
// a gyilkos: sötét kabát, kalap, kesztyű (introV9.js festi), a feje soha nincs a képen — csak csizma, kéz, hát, sziluett
const IDEGEN = { nem: 'f', kor: 'kozep', alkat: 'atlag', ruha: 'oltony', haj: 'rovid', kalap: 'kalap', seed: 909,
  szinek: { felso: 0x1a1c20, also: 0x17181b, ing: 0x26282c, nyakkendo: 0x17181b, cipo: 0x0d0c0b, kalap: 0x141414, kalap2: 0x0e0e0e, haj: 0x141210, bor: 0x8a6c5c } };
const K_ = [-5.6, -5.25], FUZET = [-9.9, 0.88, -4.9];   // a Hétfő ébredése (hetfo.js _konyha: ebred) és a füzet (belter/terek.js)

// nagyapa pózai (a klip fölé, introV9.js): kóstol (a hordó fölé hajol) → a csobbanás (fejjel a hordóba, a karja felcsap) →
// a kéz a peremen kapar (a csukló és az ujjak rángnak, a köröm itt törik le) → elernyed. A gyilkos: előrenyúl, tol.
const KOSTOL = { Hips: ['x', 0.35], Abdomen: ['x', 0.25], Chest: ['x', 0.15] };
// a hordóba bukás: a probe_intro_v9 --hangol rácskeresése szerint ez a legmélyebb fej (a cefre felszínén, 0,78 m), aminél
// semmi nem metszi a dongákat (a régi 1,2 / 0,45 / 0,4 / 0,3 a törzset 4–9 cm-re a hordó falába vitte)
const BENT = { Hips: ['x', 0.9], Abdomen: ['x', 0.3], Chest: ['x', 0.3], Neck: ['x', 0.7] };
const KAPAR = (k, u) => ({ ...BENT, WristR: ['x', 0.25 * u], ...Object.fromEntries(['Index', 'Middle', 'Ring', 'Pinky'].flatMap(f => [[f + '1R', ['x', k]], [f + '2R', ['x', k * 0.9]]])) });
const POZOK = [
  { t: 0, ki: 'nagyapa', mp: 0, poz: KOSTOL },
  { t: 26.3, ki: 'nagyapa', mp: 0.25, ease: 'ki', poz: { ...KOSTOL, Hips: ['x', 0.5], Neck: ['x', 0.25] } },   // a kéz a tarkón: lenyomja
  { t: 27.7, ki: 'nagyapa', mp: 0.2, ease: 'ki', poz: BENT },
  ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => ({ t: 29.1 + i * 0.3, ki: 'nagyapa', mp: 0.16, ease: 'ki', poz: KAPAR(i % 2 ? 0.9 : 0.2, i % 2 ? -1 : 1) })),
  { t: 31.6, ki: 'nagyapa', mp: 1.6, poz: KAPAR(0.05, 0.6) },   // elernyed
  { t: 26.15, ki: 'idegen', mp: 0.4, poz: { Hips: ['x', 0.2], Chest: ['x', 0.2] } },
  { t: 27.6, ki: 'idegen', mp: 0.2, ease: 'ki', poz: { Hips: ['x', 0.35], Chest: ['x', 0.3] } },
];

export const INTRO_V9_GEP = {
  id: 'v9', diszlet: 'v9',
  hossz: 103.4, kihagyhato: true, kihagyasTartas: 1.0, kihagyasCetli: null, vegFekete: false,
  latvanyOra: 2.1,
  ambient: { napszak: 2.1 / 24, regio: 'tanya' },
  szereplok: [
    // nagyapa 2 cm-rel a hordótól: a könyöklő klip ciklusában a bal hüvelykujja különben 1,2 cm-re a hordó abroncsába ér (probe)
    { ki: 'nagyapa', spec: NAGYAPA_EJJEL, pos: [9.4, -7.3], ry: Math.PI, alap: 'konyokol', kameraTav: 0, nemGesztus: true },
    { ki: 'idegen', spec: IDEGEN, pos: [8.85, -4.95], ry: Math.PI + 0.2, rejtve: true, kameraTav: 0, nemGesztus: true },
    { ki: 'unoka', spec: 'jatekos', pos: [222.65, 13.6], ry: Math.PI, rejtve: true, kameraTav: 0.5 },
    { ki: 'kovacs', spec: 'kovacs', pos: [222.15, 11.07], ry: 0, alap: 'ul', kameraTav: 0.5 },
    { ki: 'kovacsne', spec: 'kovacsne', pos: [-16.2, 5.2], ry: Math.PI / 2, kameraTav: 0.5 },
  ],
  kamera: [
    // A — a tanya éjjel: a pajta nyitott eleje, bent az üst alatt parázs (feketéből nyílik, lassan közelít)
    { t: 0,    pos: [3.2, 1.45, 2.4],  nez: [8.4, 1.0, -7.0], fov: 42, kezi: 0.02, vagas: true, elsotet: 1 },
    { t: 2.4,  pos: [3.4, 1.45, 2.0],  nez: [8.4, 1.0, -7.0], fov: 42, kezi: 0.02, elsotet: 0 },
    { t: 6.4,  pos: [4.0, 1.42, 0.9],  nez: [8.5, 1.0, -7.1], fov: 40, kezi: 0.02 },
    // B — alsó szög, a viharlámpa fényében: nagyapa a hordó fölé hajol, kóstol
    { t: 6.5,  pos: [8.15, 0.72, -6.55], nez: [9.3, 1.1, -7.55], fov: 40, kezi: 0.01, vagas: true, szabad: true },
    { t: 11,   pos: [8.22, 0.74, -6.62], nez: [9.3, 1.1, -7.55], fov: 38, kezi: 0.01 },
    // C — a padló szintjén: csizma lép be a pajtába (a fej nincs a képen)
    //     a hordó tövéből, a padlón: jobb szélen nagyapa sarka (előtér), a csizmák a lámpafény-tócsába lépnek, és megállnak
    //     a sarka mögött (a lámpa fénye erre a képre a padlóra csalva, diszletAdat.lampas.csalas)
    { t: 11.05, pos: [10.15, 0.1, -7.6], nez: [7.7, 0.2, -5.3], fov: 38, kezi: 0.004, vagas: true, szabad: true },
    { t: 14.4, pos: [10.15, 0.1, -7.6], nez: [8.1, 0.2, -5.6], fov: 38, kezi: 0.004 },
    // D — nagyapa a cefrébe néz és beszél; mögötte a kabát és a kesztyűs kéz
    //     a hordó mellől, alacsonyan: nagyapa arca profilban a bal felső harmadban, a hordóba néz; jobbra mögötte a kabát
    //     és a kesztyűs kéz (a gyilkos feje a képkereten kívül), lassú ráközelítés a három mondat alatt
    { t: 14.45, pos: [8.45, 1.06, -8.25], nez: [9.5, 1.0, -7.6], fov: 41, kezi: 0.006, vagas: true, szabad: true },
    { t: 26.1, pos: [8.5, 1.06, -8.22], nez: [9.5, 1.0, -7.6], fov: 36, kezi: 0.006 },
    // E — a gyilkos válla mögül (csak a kalap karimája és a kabát a kép szélén): a kesztyűs kéz a tarkóra
    { t: 26.15, pos: [9.9, 1.45, -6.62], nez: [9.35, 1.12, -7.6], fov: 40, kezi: 0.004, vagas: true, szabad: true },
    { t: 27.6, pos: [9.88, 1.43, -6.66], nez: [9.35, 1.08, -7.62], fov: 38, kezi: 0.004 },
    // F — felülről a hordóba: csobbanás
    { t: 27.65, pos: [9.75, 2.3, -6.75], nez: [9.4, 0.8, -7.9], fov: 46, kezi: 0.03, vagas: true, szabad: true },   // felülről, a gyilkos háta mögül: az arca a kamerától el
    { t: 29.0, pos: [9.72, 2.25, -6.82], nez: [9.4, 0.8, -7.9], fov: 44, kezi: 0.01 },
    // G — a kéz a peremen kapar (a köröm letörik)
    { t: 29.05, pos: [8.55, 1.08, -7.5], nez: [9.08, 0.88, -7.62], fov: 34, kezi: 0.004, vagas: true, szabad: true },
    { t: 31.8, pos: [8.57, 1.07, -7.5], nez: [9.08, 0.88, -7.62], fov: 33, kezi: 0.004 },
    // H — csend: a hordó oldalról, a kéz elernyed
    { t: 31.85, pos: [7.3, 1.0, -7.55], nez: [9.4, 0.82, -7.6], fov: 42, kezi: 0.006, vagas: true, szabad: true },
    { t: 35.5, pos: [7.4, 0.99, -7.56], nez: [9.4, 0.82, -7.6], fov: 41, kezi: 0.006 },
    // I — a töltényhüvely a peremről a cefrébe
    { t: 35.55, pos: [9.78, 1.32, -8.3], nez: [9.4, 0.79, -7.86], fov: 32, kezi: 0.003, vagas: true, szabad: true },
    { t: 38.6, pos: [9.76, 1.3, -8.28], nez: [9.4, 0.79, -7.86], fov: 31, kezi: 0.003 },
    // J — a pajta mélyéből kifelé: a kabátos alak kimegy, a távolban egy fényszóró kialszik; elsötétül
    { t: 38.65, pos: [9.9, 1.25, -9.2], nez: [7.2, 1.15, -1.0], fov: 45, kezi: 0.01, vagas: true, szabad: true },
    { t: 41.2, pos: [9.9, 1.25, -9.2], nez: [7.0, 1.15, -1.0], fov: 45, kezi: 0.01, elsotet: 0 },
    { t: 42.4, pos: [9.9, 1.25, -9.2], nez: [7.0, 1.15, -1.0], fov: 45, elsotet: 1 },
    // cím (fekete)
    { t: 42.6, pos: [9.9, 1.25, -9.2], nez: [7.0, 1.15, -1.0], fov: 45, elsotet: 1, vagas: true },
    // K — hajnal a Fő úton, a megállónál: jön a busz (a látvány órája 6:40)
    { t: 49.5, pos: [213.8, 1.1, 16.4], nez: [240, 0.9, 13.6], fov: 40, kezi: 0.02, vagas: true, elsotet: 1, latvanyOra: 6.67 },
    { t: 51.0, pos: [213.9, 1.1, 16.3], nez: [240, 0.9, 13.6], fov: 40, kezi: 0.02, elsotet: 0 },
    { t: 56.1, pos: [214.6, 1.05, 16.0], nez: [226, 0.9, 13.4], fov: 42, kezi: 0.02 },
    // L — a busz áll, az unoka leszáll a bőrönddel
    //     a járdáról, a fülke mellől: a busz oldala a jobb kétharmad, az unoka az ajtóban a bal harmadban lép le
    { t: 56.15, pos: [220.2, 0.7, 12.6], nez: [222.7, 0.85, 13.0], fov: 44, kezi: 0.015, vagas: true, szabad: true },
    { t: 60.4, pos: [220.3, 0.7, 12.55], nez: [222.5, 0.8, 12.6], fov: 42, kezi: 0.015, szabad: true },
    // M — az út túloldaláról: a busz elhúz, a kipufogófüst az arcába
    { t: 60.45, pos: [222.3, 0.5, 20.5], nez: [222.4, 0.55, 12.0], fov: 36, kezi: 0.02, vagas: true },
    { t: 65.0, pos: [222.3, 0.5, 19.8], nez: [222.4, 0.55, 12.0], fov: 34, kezi: 0.02 },
    // N — közeli: a telefon (SMS)
    //     szemből, az arca a bal harmadban, a telefon (a felület) jobbra; mögötte a padon Kovács már nézi
    { t: 65.05, pos: [222.05, 0.88, 13.15], nez: [222.44, 0.82, 11.91], fov: 36, kezi: 0.01, vagas: true },
    { t: 69.6, pos: [222.07, 0.88, 13.05], nez: [222.44, 0.82, 11.91], fov: 35, kezi: 0.01 },
    // O — Kovács bácsi feláll; kettős
    //     a kettős (master): Kovács a bal harmadban, szemből; az unoka háttal, jobbra
    { t: 69.65, pos: [220.45, 0.95, 13.65], nez: [222.2, 0.8, 11.55], fov: 38, kezi: 0.012, vagas: true },
    { t: 77.4, pos: [220.55, 0.95, 13.55], nez: [222.2, 0.8, 11.55], fov: 36, kezi: 0.012 },
    //     tiszta közeli (az unoka a képen kívül): Kovács arca a bal harmadban, a tekintete jobbra, az unoka felé
    { t: 77.45, pos: [221.58, 1.0, 12.32], nez: [222.4, 0.9, 11.1], fov: 36, kezi: 0.008, vagas: true },
    { t: 81.8, pos: [221.6, 0.99, 12.26], nez: [222.4, 0.9, 11.1], fov: 35, kezi: 0.008 },
    //     vissza a kettősbe, szorosabban: az üveg átadása (a kép mutatja, hogy elveszi)
    { t: 81.85, pos: [220.9, 0.95, 13.35], nez: [222.3, 0.75, 11.6], fov: 36, kezi: 0.012, vagas: true },
    { t: 85.5, pos: [220.95, 0.95, 13.25], nez: [222.3, 0.75, 11.6], fov: 35, kezi: 0.012 },
    // P — a tanya kapuja: befelé húzza a bőröndöt
    { t: 85.55, pos: [1.6, 1.45, 6.6], nez: [0.2, 1.05, 13.5], fov: 42, kezi: 0.015, vagas: true },
    { t: 89.2, pos: [1.5, 1.45, 6.8], nez: [0.1, 1.05, 12.0], fov: 42, kezi: 0.015 },
    // Q — Kovácsné a kerítés mögött, locsolókannával
    { t: 89.25, pos: [-12.0, 1.6, 6.8], nez: [-16.2, 1.4, 5.2], fov: 38, kezi: 0.012, vagas: true },
    { t: 93.0, pos: [-12.2, 1.6, 6.7], nez: [-16.2, 1.4, 5.2], fov: 37, kezi: 0.012 },
    // R — a cetli a pajta oszlopán
    { t: 93.05, pos: [8.3, 1.47, -4.02], nez: [8.3, 1.45, -4.5], fov: 40, kezi: 0.006, vagas: true },
    { t: 97.0, pos: [8.3, 1.46, -4.12], nez: [8.3, 1.45, -4.5], fov: 38, kezi: 0.006 },
    // S — a konyha: belép, leteszi a bőröndöt; az asztalon a füzet; a kamera az ő szemébe száll (átadás)
    { t: 97.05, pos: [-9.3, 1.55, -5.75], nez: [-6.9, 1.15, -3.6], fov: 50, kezi: 0.01, vagas: true, szabad: true },
    { t: 100.6, pos: [-9.25, 1.55, -5.8], nez: [-6.6, 1.15, -4.4], fov: 50, kezi: 0.01 },
    { t: 100.65, pos: [-8.95, 1.55, -3.95], nez: [-9.7, 0.85, -4.95], fov: 46, kezi: 0.004, vagas: true, szabad: true },
    { t: 102.0, pos: [-9.05, 1.48, -4.05], nez: [-9.72, 0.85, -4.95], fov: 42, kezi: 0.004 },
    { t: 102.05, pos: [K_[0], 0.04 + 1.65, K_[1]], nez: [FUZET[0], FUZET[1] - 0.04, FUZET[2]], fov: 'jatek', vagas: true, szabad: true },
    { t: 103.4, pos: [K_[0], 0.04 + 1.65, K_[1]], nez: [FUZET[0], FUZET[1] - 0.04, FUZET[2]], fov: 'jatek' },
  ],
  anim: [
    // a pajta
    { t: 10.9, ki: 'idegen', cel: [9.38, -6.95], seb: 0.62, ry: Math.PI },
    { t: 14.4, ki: 'idegen', alap: 'all' },
    { t: 26.15, ki: 'idegen', alap: 'atad', atmenet: 0.3 },
    { t: 27.6, ki: 'idegen', alap: 'tol', atmenet: 0.15 },
    // a vágáson (27,65) 10,5 cm-rel hátrébb: a hordóba bukott test karja a perem fölött lóg, nem a dongákban (probe: a hordó fala)
    { t: 27.65, ki: 'nagyapa', pos: [9.4, -7.215], dy: 0.045, ry: Math.PI },   // + 4,5 cm (a hordóra borulva a sarka felemelkedik): a törzs és a felkar a perem fölött (probe --hangol)
    // (a bukás alatt a könyöklő klip marad: az álló klippel a hajlított törzs a hordó falába ért)
    { t: 31.85, ki: 'idegen', anim: 'rejt' },
    { t: 38.65, ki: 'idegen', pos: [9.15, -6.6], ry: -0.32 },   // már a kijárat felé fordulva: a pajta mélyéből csak a hátát látjuk
    { t: 38.7, ki: 'idegen', cel: [6.4, 1.8], seb: 1.35, ry: 0 },
    { t: 42.6, ki: 'idegen', anim: 'rejt' },
    { t: 42.6, ki: 'nagyapa', anim: 'rejt' },
    // a megálló
    { t: 56.6, ki: 'unoka', pos: [222.65, 13.6], ry: Math.PI },   // a busz ajtaja előtt, a padkán
    { t: 56.7, ki: 'unoka', cel: [222.4, 12.05], seb: 0.8, ry: 0 },
    { t: 62.6, ki: 'unoka', anim: 'megrezzen', mp: 0.8 },
    { t: 65.05, ki: 'unoka', alap: 'all', nez: [222.4, 0.0, 12.6] },
    { t: 69.4, ki: 'kovacs', anim: 'feláll', mp: 1.0 },
    { t: 70.4, ki: 'kovacs', alap: 'all' },
    { t: 69.65, ki: 'unoka', pos: [222.4, 12.05], ry: Math.PI - 0.5, nez: [222.2, 1.0, 11.1] },
    // a tiszta közelin az unoka rejtve (a képen kívül állna, de a csupasz válla és az arcéle a jobb szélbe lógott, csalással is),
    // a kettősre (81,85) a pos-ütem hozza vissza ugyanoda
    { t: 77.45, ki: 'unoka', anim: 'rejt' },
    { t: 81.85, ki: 'unoka', pos: [222.4, 12.05], ry: Math.PI - 0.5, nez: [222.2, 1.0, 11.1] },
    { t: 81.9, ki: 'kovacs', anim: 'atad', mp: 2.2 },
    // a kapu
    { t: 85.55, ki: 'unoka', pos: [0.6, 17.6], ry: Math.PI },
    { t: 85.6, ki: 'unoka', cel: [0.0, 9.6], seb: 1.25, ry: Math.PI },
    { t: 89.25, ki: 'kovacsne', anim: 'interact-right', mp: 3.5 },
    { t: 93.05, ki: 'unoka', anim: 'rejt' },
    // a konyha: belép az ajtón, a bőrönd le, az asztal felé fordul
    { t: 97.05, ki: 'unoka', pos: [-7.8, -2.6], ry: Math.PI },
    { t: 97.1, ki: 'unoka', cel: [K_[0], K_[1]], seb: 1.0, ry: -Math.PI / 2 - 0.15 },
    { t: 100.65, ki: 'unoka', anim: 'rejt' },
  ],
  feliratok: [
    { t: 15.0, ig: 18.3, ki: 'nagyapa', tipus: 'sor', szoveg: 'Későn jöttél. Az eleje már lement.' },
    { t: 18.6, ig: 22.7, ki: 'nagyapa', tipus: 'sor', szoveg: 'Tudom, ki küldött. Mondd meg neki, hogy a füzetet nem találja meg.' },
    { t: 23.0, ig: 26.0, ki: 'nagyapa', tipus: 'sor', szoveg: 'És hogy a szilvája szar volt. Ötven éve.' },
    { t: 32.4, ig: 35.3, ki: 'idegen', nev: '', tipus: 'sor', szoveg: 'Megcsúszott, öreg. Megcsúszott.' },
    { t: 43.0, ig: 48.6, ki: null, tipus: 'cim2', szoveg: 'KISÜSTI', alcim: 'Egy hét' },
    { t: 50.6, ig: 55.8, ki: null, tipus: 'hely', szoveg: 'Kisüstfalva. Hétfő, 6:40.' },
    { t: 65.6, ig: 69.5, ki: null, tipus: 'sms', felado: 'Robi (uzsorás)', ora: '6:42', szoveg: 'Hallom, hazamentél a mamához. Kedden 2,8 milla. Vagy a térded. Részvét btw.' },
    { t: 70.0, ig: 73.6, ki: 'kovacs', tipus: 'sor', szoveg: 'Te vagy a kis Gazsi? A pesti? Hát megnőttél. Meg megsápadtál.' },
    { t: 73.8, ig: 77.3, ki: 'kovacs', tipus: 'sor', szoveg: 'Nagyapád megcsúszott. Így mondják. A hordóba. Fejjel.' },
    { t: 77.6, ig: 81.7, ki: 'kovacs', tipus: 'sor', szoveg: 'Én ötven éve iszom abból a hordóból, fiam, és még egyszer se csúsztam bele.' },
    { t: 81.9, ig: 85.4, ki: 'kovacs', tipus: 'sor', szoveg: 'Igyál. Ez az utolsó, amit főzött. Kicsit… erős.' },
    { t: 89.4, ig: 92.9, ki: 'kovacsne', tipus: 'sor', szoveg: 'Én nem láttam semmit! Csak a muskátlit locsoltam! Éjjel kettőkor!' },
    { t: 94.2, ig: 97.0, ki: null, nev: '', belso: true, tipus: 'sor', szoveg: 'Egy pénzügyőr. Nem rendőr.' },
  ],
  hang: [
    { t: 0.2,  id: 'tuz', tipus: 'loop', pos: [6.2, 0.4, -7.6], vol: 0.45 },
    { t: 3.4,  id: 'kutya', tipus: 'play', pos: [-60, 1, -40], vol: 0.25 },
    { t: 11.6, id: 'lepes_fold', tipus: 'play', pos: [8.9, 0, -5.3], vol: 0.55 },
    { t: 12.6, id: 'lepes_fold', tipus: 'play', pos: [9.0, 0, -5.8], vol: 0.6 },
    { t: 13.6, id: 'lepes_fa', tipus: 'play', pos: [9.1, 0, -6.2], vol: 0.6 },
    { t: 27.75, id: 'nehez', tipus: 'eroszak', pos: [9.4, 0.9, -7.6] },
    { t: 27.8, id: 'loves', tipus: 'eroszak', pos: [9.4, 0.85, -7.9] },
    { t: 27.85, id: 'hordo', tipus: 'play', pos: [9.4, 0.8, -7.9], vol: 0.9 },
    { t: 29.3, id: 'hordo_fedel', tipus: 'play', pos: [9.2, 0.86, -7.7], vol: 0.5, param: { rate: 1.6 } },
    { t: 30.1, id: 'hordo_fedel', tipus: 'play', pos: [9.2, 0.86, -7.7], vol: 0.45, param: { rate: 1.9 } },
    { t: 30.7, id: 'uveg', tipus: 'play', pos: [9.2, 0.86, -7.7], vol: 0.28, param: { rate: 1.8 } },   // a köröm (mint a Hétfőn)
    { t: 31.85, id: 'tuz', tipus: 'stop', mp: 0.6 },
    { t: 31.9, id: 'tuz', tipus: 'loop', pos: [6.2, 0.4, -7.6], vol: 0.18 },
    { t: 36.5, id: 'hively', tipus: 'fegyver', pos: [9.4, 0.85, -7.9], param: { kesl: 0 } },
    { t: 39.2, id: 'lepes_fa', tipus: 'play', pos: [8.6, 0, -5.4], vol: 0.45 },
    { t: 40.0, id: 'lepes_fold', tipus: 'play', pos: [8.0, 0, -3.5], vol: 0.4 },
    { t: 39.0, id: 'motor_kisauto', tipus: 'loop', pos: [3.0, 0.8, 17.8], vol: 0.35, param: { rpm: 0.12, gaz: 0.2 } },
    { t: 41.1, id: 'motor_kisauto', tipus: 'stop', mp: 0.5 },
    { t: 42.0, id: 'tuz', tipus: 'stop', mp: 1.0 },
    { t: 42.6, id: 'csepeges', tipus: 'loop', pos: [9.9, 1.0, -9.0], vol: 0.7 },
    { t: 49.0, id: 'csepeges', tipus: 'stop', mp: 0.8 },
    { t: 49.3, tipus: 'ambient', napszak: 6.67 / 24, regio: 'falu' },
    { t: 49.6, id: 'motor_kisauto', tipus: 'loop', ut: 'busz', vol: 0.8, param: { rpm: 0.35, gaz: 0.5, pitch: 0.55 } },
    { t: 51.5, id: 'kakas', tipus: 'play', pos: [190, 1, -20], vol: 0.6 },
    { t: 55.2, id: 'fek', tipus: 'play', pos: [227, 1, 13.9], vol: 0.8 },
    { t: 56.3, id: 'ajto_csapas', tipus: 'play', pos: [222.6, 1.2, 12.7], vol: 0.35, param: { rate: 0.7 } },
    { t: 57.3, id: 'lepes_aszfalt', tipus: 'play', pos: [222.6, 0, 12.4], vol: 0.6 },
    { t: 58.3, id: 'lepes_aszfalt', tipus: 'play', pos: [222.5, 0, 12.1], vol: 0.6 },
    { t: 64.0, id: 'motor_kisauto', tipus: 'stop', mp: 3 },
    { t: 85.6, tipus: 'ambient', napszak: 6.75 / 24, regio: 'tanya' },
    { t: 86.2, id: 'lepes_fold', tipus: 'play', pos: [0.3, 0, 14], vol: 0.5 },
    { t: 87.2, id: 'lepes_fold', tipus: 'play', pos: [0.2, 0, 12.5], vol: 0.5 },
    { t: 89.3, id: 'vodor', tipus: 'play', pos: [-16.2, 0.6, 5.4], vol: 0.35 },
    { t: 97.3, id: 'lepes_fa', tipus: 'play', pos: [-7.5, 0, -3.6], vol: 0.55 },
    { t: 98.5, id: 'lepes_fa', tipus: 'play', pos: [-6.6, 0, -4.4], vol: 0.55 },
    { t: 100.3, id: 'lepes_fa', tipus: 'play', pos: [-5.7, 0, -5.1], vol: 0.4 },
  ],
  busz: [
    { t: 49.5, x: 274, z: 15.15 },   // a Fő út (z = 16,5; 5,4 m) jobb sávja: −x felé haladva a jobb kéz a −z
    { t: 56.0, x: 226.5, z: 15.15, mod: 'fek' },
    { t: 60.5, x: 226.5, z: 15.15, mod: 'all' },   // a leszállás képe alatt áll (különben az oldala a kamerára csúszik); a túloldali képen indul
    { t: 66.0, x: 190, z: 15.15, mod: 'indul' },
  ],
  diszletAdat: {
    cefreY: 0.78, cefreR: 0.3,
    tuz: [0, 38.62], tuzEro: 5.5,
    lampas: { pos: [8.55, 1.95, -9.62], ig: 38.62, ero: 7, tav: 7.5, fenyEltol: [0.1, 0, 0.35],
      csalas: [{ t0: 11.05, t1: 14.45, pos: [8.7, 0.7, -6.6], ero: 4, tav: 4 }] },
    kesztyu: ['idegen'],
    csobbanas: { t: 27.75, db: 50, ero: 2.6 },
    huvely: { t: 35.9, mp: 1.8 },
    fenyszoro: { pos: [3.0, 0.8, 17.8], be: 38.6, ki: 41.0 },
    pajtaCetli: { pos: [8.3, 1.45, -4.505], ry: 0, szoveg: ['Nem bűntény.', 'Halmi E.', 'pénzügyőr'] },
    belter: 97.0,
    // a megálló kiürítve, amíg ott forgatunk: csak Kovács és az unoka (a falu többi lakója nem takar a közeliben)
    urit: [{ t0: 49.0, t1: 85.55, x: 222.6, z: 13.0, r: 24 }, { t0: 0, t1: 42.6, x: 9, z: -4, r: 45 }],   // és éjjel 2-kor senki az udvaron
    kellekek: [
      { t: 0, ki: 'kovacs', mit: 'uveg', oldal: 'R' },
      { t: 0, ki: 'unoka', mit: 'borond', oldal: 'R', poz: [0.02, -0.03, 0.05], rot: [0, 0, -Math.PI / 2] },
      { t: 65.0, ki: 'unoka', mit: 'telefon', oldal: 'L', poz: [0.02, -0.05, 0.06], rot: [-0.9, 0, 0] },
      { t: 69.6, ki: 'unoka', mit: null, oldal: 'L' },
      { t: 83.6, ki: 'kovacs', mit: null, oldal: 'R' },
      { t: 83.6, ki: 'unoka', mit: 'uveg', oldal: 'L' },
      { t: 85.5, ki: 'unoka', mit: null, oldal: 'L' },
      { t: 0, ki: 'kovacsne', mit: 'locsolo', oldal: 'R', poz: [0, -0.12, 0.08] },
      { t: 100.0, ki: 'unoka', mit: null, oldal: 'R' },
    ],
    // a csontpózok (a klip fölé): {t, ki, mp, ease, poz: {Csont: [tengely, rad] | [[tengely, rad], …]}}
    pozok: POZOK,
  },
};
