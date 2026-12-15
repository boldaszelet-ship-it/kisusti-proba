// Kisüsti coop — a protokoll közös része: hangolható számok, a metódusok besorolása és az ütközési kulcsok.
// Minden időzítés itt van, máshol a coop-kódban nincs szám-literál időre vagy frekvenciára.

export const HANGOLAS = {
  deltaHz: 10,              // állapotdelta a hostról (5–10 Hz a szerződés szerint)
  pozHz: 15,                // játékospozíció és -nézés
  interpMs: 100,            // a többiek figurája ennyivel a múltban, két minta között interpolálva (~1,5 pozíciócsomag)
  extrapolMaxMs: 150,       // csomagvesztésnél legfeljebb ennyit vetítünk előre, aztán megáll
  ustKeretMs: 50,           // a bérelt üst fűtés/vágás-sorát ennyi időnként küldjük a hostnak
  berletArvaMs: 2000,       // ha a bérlőtől ennyi ideig nem jön üst-keret, a host átveszi (fűtés 0: hűl, nem fut ki)
  fogasMs: 1500,            // egy sikeres parancs után ennyi ideig a játékosé a tárgy (hordó, üst, tétel, rendelés)
  alvasMs: 60000,           // az alvás-szavazás ennyi után elévül
  parancsTimeoutMs: 10000,  // válasz nélküli parancs ennyi után hibával zárul
  pingMs: 2000,             // körülfordulás-mérés a reléig
  mentesMp: 30,             // a host ennyi másodpercenként a relére is feltölti a mentést (ha a host gépe elszáll)
  hatterLepesMs: 500,       // ha a host fő hurka ennyi ideig nem léptet (háttérfül), a coop lépteti a szimulációt
  hatterPlafonMp: 60,       // a háttér-léptetés egy ütemben legfeljebb ennyi valós mp-et hoz be
  ujraKesleltetesMs: [250, 500, 1000, 2000, 3000, 5000],   // újracsatlakozási kísérletek (aztán 5 mp-enként, 30 mp-ig)
  ujracsatlakozasMs: 30000, // ennyi ideig tartja a relé a lecsatlakozott játékos helyét
  maxJatekos: 4,
  idojarasMs: 5000,         // a host ennyi időnként (és változáskor) kiküldi az időjárás kézi felülírását
};

/** Olvasó metódusok: a kliens a tükörből, szinkron válaszolja meg őket (a tiszta-ság mérve: tools/probe_coop.mjs). */
export const OLVASO = [
  'now', 'day', 'hour', 'isDay', 'clock', 'save', 'tetel', 'tetelekItt', 'literItt', 'mixPreview', 'recipes', 'knownEffects',
  'value', 'wishText', 'customers', 'messages', 'orders', 'dealers', 'suppliers', 'deliveries', 'suspicionAt', 'patrols',
  'inventory', 'cash', 'launderCapacity', 'employees', 'rankIdx', 'rangNev', 'rankInfo', 'regionOpen', 'regionName', 'quests',
  'activeQuest', 'fustol', 'ft', 'aNev', 'mellekAllapot', 'horgaszAllapot', 'eszkozok', 'lerakott', 'eszkozVan', 'eszkozEllenoriz', 'eszkozNyitva',
];

/** Parancsok: a hosthoz mennek, a válasz ígéret. Bármelyik játékos küldheti. */
export const PARANCS = [
  'carry', 'merge', 'split', 'store', 'plant', 'water', 'fertilize', 'spray', 'harvest', 'fillBarrel', 'startStill', 'setHeat',
  'cut', 'finishStill', 'upgradeStill', 'buyUpgrade', 'dilute', 'age', 'endAging', 'bottle', 'setAutoBottle', 'mix', 'giveSample',
  'markRead', 'acceptOrder', 'declineOrder', 'haggle', 'deliver', 'hireDealer', 'assign', 'stockDealer', 'collect', 'order',
  'pickup', 'searchPlayer', 'hide', 'appease', 'stash', 'unstash', 'deposit', 'withdraw', 'launder', 'buyBusiness', 'buyProperty',
  'hire', 'fire', 'setNightShift', 'buyVehicle', 'useVehicle', 'sleep', 'buyFruit', 'payFare', 'mellekAkcio',
  'horgaszJegy', 'halFog', 'halElad', 'halaszle', 'halorEllenoriz',   // horgászat (sim/horgaszat.js)
  'eszkozVesz', 'eszkozLerak', 'eszkozFelvesz',   // lerakható eszközök (sim/eszkozok.js)
];

/** Csak a host hívhatja (próba, bot, belső): kliensről elutasítva. */
export const CSAK_HOST = ['advance', 'travelTo', 'raid', 'addSuspicion', 'addXp'];

/**
 * Melyik tárgyat fogja meg a parancs. Ha egy tárgyat más játékos fogott az utolsó `fogasMs`-ben (vagy az üstöt bérli),
 * a host ütközésnek veszi: nem hajtja végre, és mindkét félnek jelzi, ki fogja.
 */
export function kulcsok(nev, a) {
  const t = id => (id == null ? [] : ['tetel:' + id]);
  const r = id => (id == null ? [] : ['rendeles:' + id]);
  switch (nev) {
    case 'fillBarrel': return [`hordo:${a[0]}:${a[1]}`];
    case 'eszkozLerak': return a[5] ? ['eszkoz:' + a[5]] : [];
    case 'eszkozFelvesz': return ['eszkoz:' + a[0]];
    case 'startStill': return [`ust:${a[0]}:${a[1]}`, `hordo:${a[0]}:${a[2]}`];
    case 'upgradeStill': return [`ust:${a[0]}:${a[1]}`];
    case 'buyUpgrade': return a[1] === 'csiga' ? [`ust:${a[0]}:${a[2] ?? 0}`] : [`ingatlan:${a[0]}`];
    case 'plant': case 'water': case 'fertilize': case 'spray': case 'harvest': return [`fak:${a[0]}`];
    case 'carry': case 'split': case 'store': case 'dilute': case 'age': case 'endAging': case 'bottle': case 'mix': case 'hide':
      return t(a[0]);
    case 'merge': return [...t(a[0]), ...t(a[1])];
    case 'giveSample': return t(a[1]);
    case 'appease': return t(a[1]);
    case 'acceptOrder': case 'declineOrder': case 'haggle': return r(a[0]);
    case 'deliver': return [...r(a[0]), ...t(a[1])];
    case 'stockDealer': return [`terjeszto:${a[0]}`, ...t(a[1])];
    case 'hireDealer': case 'collect': return [`terjeszto:${a[0]}`];
    case 'pickup': return [`szallitmany:${a[0]}`];
    case 'buyProperty': return [`ingatlan:${a[0]}`];
    case 'hire': case 'setNightShift': case 'setAutoBottle': return [`ingatlan:${a[0]}`];
    case 'fire': return [`alkalmazott:${a[0]}`];
    default: return [];
  }
}

/** Egyértelműen olvasható, könnyen bediktálható szobakód (nincs I/O/0/1). */
export const KOD_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const KOD_HOSSZ = 4;

/** Időjárás (grafika/idojaras.js): a host 'ce' coop-eseményként küldi, {type, k: állapot|null, perc}. A menetrend a
 *  játékidőből és a seedből determinisztikus, ezért csak a kézi felülírás utazik a hálózaton. */
export const IDOJARAS_ESEMENY = 'idojaras';

/** Emote (js/emote/: tánc, cigi, pálinka) — a protokoll rögzített alakja (2026-11-18):
 *    kliens → host   {t:'h', m:{t:'em', e, a?, c?, f?}}          host → mindenki más  {t:'m', kiveve:<küldő>, m:{t:'em', ki, e, a?, c?, f?}}
 *    e  az emote id-je (js/emote/emotek.js EMOTEK kulcsa), null = abbahagyta
 *    a  egyszeri akció a futó emote-ban: 'slukk' | 'korty' | 'koccint' (nincs: állapotváltás)
 *    c  koccintásnál a társ játékos-id-je (a társ figurája minden gépen együtt koccint)
 *    f  a figura iránya (yaw, rad, 2 tizedes), ha áll
 *  A küldő id-jét (ki) a host a relétől veszi, nem az üzenetből. A host a futó állapotokat ({e, f}) megjegyzi, és a belépő
 *  játékosnak elküldi; kilépéskor törli. Nem parancs: a szimulációhoz nem nyúl, ütközési kulcsa nincs. */
export const EMOTE_UZENET = 'em';
const EMOTE_AKCIO = ['slukk', 'korty', 'koccint'];
export function emoteTiszta(m) {
  if (!m || typeof m.ki !== 'string') return null;
  const e = m.e == null ? null : String(m.e).slice(0, 16);
  if (e !== null && !/^[a-z_]+$/.test(e)) return null;
  const o = { t: EMOTE_UZENET, ki: m.ki, e };
  if (e && EMOTE_AKCIO.includes(m.a)) o.a = m.a;
  if (o.a === 'koccint' && typeof m.c === 'string') o.c = m.c.slice(0, 40);
  if (typeof m.f === 'number' && Number.isFinite(m.f)) o.f = Math.round(m.f * 100) / 100;
  return o;
}
/** Hangcsevegés (coop/hangcsevego.js): WebRTC-jelzés két játékos között, a relén át, célzottan.
 *  ki: {t:'hv', cel, m} → relé → be: {t:'hv', ki, m}; m = {k:'sdp'|'ice'|'kesz', …}. A hang maga peer-to-peer megy. */
export const HANG_JEL = 'hv';
/** Kliens → host → mindenki relé (coop.esemeny): csak látvány, a sim állapotához nem nyúl. Ami nincs itt, azt a host eldobja.
 *  'csiny': csínytevő-eszközök (js/csiny/). Az emote ('em') és a hangcsevegés ('hv') saját utat használ. */
export const RELE_TIPUSOK = ['csiny'];

/** Horgászat (js/horgaszat/) — a protokoll rögzített alakja (2026-11-18):
 *    kliens → host   {t:'h', m:{t:'hg', a, x?, z?, f?, h?, kg?}}     host → mindenki más  {t:'m', kiveve:<küldő>, m:{t:'hg', ki, …}}
 *    a  'bot' (elővette) | 'el' (elrakta) | 'dob' (úszó a vízen: x, z) | 'kapas' | 'farad' (f: zsinórfeszülés 0–1,3)
 *       | 'fogott' (h: fajta, kg) | 'szakadt' | 'mellett' (lekéste)
 *  A host a futó állapotot (bot, úszó) megjegyzi, és a belépőnek elküldi; kilépéskor törli. Nem parancs: a pénz, a szák
 *  és a jegy a sim parancsain megy (PARANCS: horgaszJegy, halFog, halElad, halaszle, halorEllenoriz). */
export const HORGASZ_UZENET = 'hg';
const HORGASZ_AKCIO = ['bot', 'el', 'dob', 'kapas', 'farad', 'fogott', 'szakadt', 'mellett'];
export function horgaszTiszta(m) {
  if (!m || typeof m.ki !== 'string' || !HORGASZ_AKCIO.includes(m.a)) return null;
  const o = { t: HORGASZ_UZENET, ki: m.ki, a: m.a };
  const sz = v => typeof v === 'number' && Number.isFinite(v);
  if (sz(m.x) && sz(m.z)) { o.x = Math.round(m.x * 100) / 100; o.z = Math.round(m.z * 100) / 100; }
  if (sz(m.f)) o.f = Math.round(Math.max(0, Math.min(2, m.f)) * 100) / 100;
  if (typeof m.h === 'string' && /^[a-z]{2,16}$/.test(m.h)) o.h = m.h;
  if (sz(m.kg)) o.kg = Math.round(Math.max(0, Math.min(100, m.kg)) * 100) / 100;
  return o;
}
