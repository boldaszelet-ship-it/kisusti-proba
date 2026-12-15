// Kisüsti — csínytevés: a lakók szövegei. Saját szöveg, falusi szatíra: a hatalom kicsinyessége és a falu pletykája a
// céltábla, nem valós csoport. Nincs sebzés, nincs vér; a káromkodás falusi, tájnyelvi, nem gyalázkodó.
// Néni / bácsi / hivatalos személy (a Szereplo spec.nev-e alapján) külön sorokat kaphat; a {} helyére semmi nem kerül.

export const SOROK = {
  csuzli: {
    f: ['Áú! A farom!', 'Mi csípett meg? Darázs novemberben?', 'Ki pöcköl itt, he?!', 'Valaki köpköd a kerítésről…'],
    n: ['Jaj! Megcsípett valami!', 'Jézusmária, a bokám!', 'Ki dobál itt magokkal?!'],
  },
  tojas: {
    f: ['A kutya mindenit, ki volt ez?!', 'Na megállj, te taknyos!', 'Ez nem tojás, ez bűncselekmény!', 'A vasárnapi kabátom!', 'Ezt a szagot hétfőig hordom!'],
    n: ['Jézusmária, a pongyolám!', 'Hogy száradna le a kezed!', 'Megmondalak az anyádnak!', 'Most mostam hajat, te csibész!', 'Ez záp! Ez ráadásul záp!'],
  },
  viz: {
    f: ['Nem esik, mégis vizes vagyok…', 'Szódát a nyakamba?!', 'Hideg! Hideg, te gazember!'],
    n: ['Most csináltattam a hajam!', 'Jaj, átáztam!', 'Szódával? Fröccs nélkül?!'],
  },
  buz: {
    f: ['Fúj, ki döglött meg?', 'Ez a csatorna, vagy a polgármester ebédelt?', 'Jaj, a gyomrom…', 'Ki eresztette el ezt?!',
      'A kutya úristenit, de büdös!', 'Az anyja keservit, ki rohadt meg itt?!', 'Fene egye meg, rosszabb, mint a disznóól!', 'Hogy a ragya verje ki, záptojás!'],
    n: ['Fúj, ki fingott?', 'Jaj, kinyílik a szemem tőle…', 'Ez a záptojás, vagy a szomszéd disznaja?',
      'Szentséges ég, ezt a pálinka se mossa le!', 'Jézus-Mária, elájulok!', 'A teremtésit, a muskátlim is elhervad!'],
  },
  buzUtana: {
    f: ['Hogy az a…! Még mindig érzem.', 'Ezt bejelentem a tanácsnál!', 'Ilyen bűz utoljára a választás előtt volt.'],
    n: ['Ezt a ruhát elégetem.', 'Hívom a polgármestert, szagolja ő is!', 'Fúj, még a hajamban is!'],
  },
  // a hivatal a bűzt is hivatalosan kezeli
  hivBuz: ['Ez merénylet a hivatal ellen!', 'Jegyzőkönyvezem a szagot. Három példányban.', 'Hatósági személyt büdösíteni?! Ezt még megbánja!',
    'Ez a szag nincs engedélyezve!'],
  petarda: {
    f: ['Szilveszter van?!', 'Lőnek! Mindenki a pincébe!', 'Majdnem ott maradtam!', 'A szívem! A szívem nem bírja!'],
    n: ['Jaj, a szívem!', 'Rendőrség! Robbantanak!', 'Kiugrott a műfogam!'],
  },
  tyuk: {
    f: ['Hess! Hess, te dög!', 'Kinek a tyúkjai ezek?!', 'Ne a cipőmet, a cipőmet ne!', 'Mi vagyok én, etető?!'],
    n: ['Jaj, ne csípj, te!', 'Hess innen! Hess!', 'Ki szórt rám darát?!'],
  },
  papucs: { f: ['Na, kapd el!', 'Visszajár, te!', 'Ezt is vidd!'], n: ['Repül a papucs!', 'Nesze, te betyár!', 'Kapd el, ha mered!'] },
  harag: {
    f: ['Nézd, megint itt a tojásos.', 'Ha még egyszer…', 'Tudom ám, ki volt.', 'Még mindig büdös a kabátom miattad.'],
    n: ['Ott jön az a csibész.', 'Még mindig mosom a pongyolát!', 'Ne is köszönj, te!'],
  },
  tanu: {
    f: ['Na jó, hívom a Pocsait!', 'Halló, Pocsai? Megint az a tanyasi…', 'Ezt a körzeti megbízott is hallani fogja!'],
    n: ['Hívom a rendőrt, de most rögtön!', 'Halló, Pocsai úr? Gyorsan jöjjön!', 'Megmondalak a polgármesternek!'],
  },
  // hivatalos személyek: ha őket találja el, az külön sor (és nagyobb botrány)
  hivatal: [
    'Hivatalos személyt?! Ezt még megbánja.', 'Ez hivatalos egyenruha, fiam!', 'Jegyzőkönyvezem. Mindent jegyzőkönyvezek.',
    'Tudja maga, ki vagyok én?', 'Felírom. Kétszer is felírom.',
  ],
};

/** Pocsai törzsőrmester látogatása (a botrány harmadik foka). */
export const POCSAI = {
  nev: 'Pocsai törzsőrmester',
  erkezik: ['Na, mi ez a cirkusz itt?', 'Álljon meg a menet!', 'Hohó, megvan a tettes.'],
  kioktat: [
    'Garázdaság, csendháborítás, tojáspazarlás.',
    'A tojás is pénzbe kerül, fiam. Jegyzőkönyvezem.',
    'A polgármester úr is tudni fog róla. Ő mindenről tud.',
    'Most az egyszer szóban figyelmeztetem. Írásban is.',
  ],
  elmegy: ['Szem előtt lesz, fiam.', 'A falu figyel. Én is.'],
  szokik: ['Úgyis megtalálom! Ismerem a tanyát!'],
  felirat: 'GARÁZDASÁG',
  feliratSzoveg: 'Pocsai törzsőrmester felírt. A hatóság jobban figyel rád ezen a környéken.',
};

/** A másnapi Hírmondó főcímei (a legnagyobb aznapi csíny alapján). */
export const HIR = {
  tojas: 'Záptojás-zápor a faluban — Pocsai törzsőrmester: „Tudjuk, ki volt.”',
  buz: 'Rejtélyes bűzfelhő a Fő utcán: a hivatal a csatornára fogja',
  petarda: 'Petárdák a templom mögött — a plébános szerint „nem szilveszter van”',
  tyuk: 'Tyúkok rohamozták meg a falut: a gazdájuk ismeretlen',
  viz: 'Szódavíz-merénylet: a fodrász szerint „ez már a frizura ellen szól”',
  csuzli: 'Szilvamag-orvlövész tartja rettegésben a buszmegállót',
  rendor: 'Pocsai törzsőrmester helyszíni figyelmeztetést adott egy tanyasi fiatalnak',
};

/** Coopban a társak tájékoztatása: a név ragozatlanul áll (nincs „Pistát/Jóskát” hiba). */
export const TARS = {
  csuzli: (b, a) => `${b} kapott egy szilvamagot. Lőtte: ${a}.`,
  tojas: (b, a) => `${b} kapott egy záptojást. Dobta: ${a}.`,
  viz: (b, a) => `${b} kapott egy adag szódát. Spriccelte: ${a}.`,
  petarda: (b, a) => `${b} mellett durrant egy petárda. Dobta: ${a}.`,
  dara: (b, a) => `${b} nyakába tyúkok szálltak. A darát szórta: ${a}.`,
  papucs: b => `${b} kapott egy papucsot. Visszajárt.`,
  rendor: b => `Pocsai törzsőrmester jön. Keresi: ${b}.`,
};

export const vel = (t, R = Math.random) => t[Math.floor(R() * t.length)];
/** A figura neme (spec.nem: 'f' | 'n') szerinti sor; ha nincs külön, a férfié. */
export function sor(fajta, sz, R = Math.random) {
  const S = SOROK[fajta]; if (!S) return '';
  const t = (sz?.spec?.nem === 'n' && S.n) || S.f || S;
  return vel(t, R);
}
const HIVATAL = /rendőr|pénzügyőr|határőr|polgármester|ellenőr|törzsőrmester|kisbíró|referens/i;
/** Hivatalos személy-e (a Szereplo spec.nev-e vagy a beszélő NPC címe alapján). */
export const hivatalos = (sz, obj) => HIVATAL.test(sz?.spec?.nev || '') || HIVATAL.test(obj?.userData?.cim || '') || /pocsai|bianka/.test(obj?.name || '');

/** Ha téged talál el (a saját képernyődön). */
export const TE = {
  csuzli: a => `Szilvamag csípett meg. Lőtte: ${a}.`,
  tojas: a => `Záptojás a nyakadba. Dobta: ${a}.`,
  viz: a => `Szódát kaptál a nyakadba. Spriccelte: ${a}.`,
  petarda: a => `Melletted durrant egy petárda. Dobta: ${a}.`,
  dara: a => `Dara a gallérodban, jönnek a tyúkok. Szórta: ${a}.`,
  papucs: () => 'Papucs csattant a fejeden. Visszajárt.',
};
