// Kisüsti — erőszak (v9, TERV-v9 2. pont, D-topshelf-20261211-01): hangolható számok és szövegek. A kód és a próba
// (tools/probe_eroszak.py) innen olvas; ami játékérzet (ütésidő, hit-stop, rázás), az képkockában ÉS ms-ban áll itt.
//
// Életerő: 100 = egy átlagos felnőtt. 0-n: tompa eszköz → kiütve (KO), éles/lőfegyver → halott. A kiütött testet tovább
// verve (−agyonver alá) meghal. Gyerek NPC nem sebezhető (kemény határ, TERV-v9 2. pont 1.): EH.gyerek.

/** Közelharc-eszközök. A kulcs a kezek-tárgy id-je (kezek/targyak.js); 'okol' = üres kéz vagy nem-fegyver tárgy.
 *  sebz: életerő-levonás · becsap: az ütés becsapódása a kattintástól (mp; 6 kocka = 0,1 mp → a válasz 100 ms-on belül)
 *  vege: a mozdulat vége (mp) · tav: elérés (m) · tompa: 0-n kiüt (true) vagy öl (false) · stop: hit-stop (mp)
 *  ledont: ekkora ütés egymagában is ledönt · loki: hátralökés (m/s) · ver: vér a találatnál (0–1). */
export const KOZELHARC = {
  okol:   { nev: 'ököl',          sebz: 22, becsap: 0.10, vege: 0.36, tav: 1.6, tompa: true,  stop: 0.05,  ledont: false, loki: 0.9, ver: 0.25 },
  uveg:   { nev: 'pálinkásüveg',  sebz: 38, becsap: 0.15, vege: 0.52, tav: 1.7, tompa: true,  stop: 0.075, ledont: true,  loki: 1.3, ver: 0.5 },
  kulcs:  { nev: 'franciakulcs',  sebz: 46, becsap: 0.15, vege: 0.55, tav: 1.7, tompa: true,  stop: 0.085, ledont: true,  loki: 1.5, ver: 0.7 },
  fejsze: { nev: 'fejsze',        sebz: 85, becsap: 0.2,  vege: 0.72, tav: 1.9, tompa: false, stop: 0.12,  ledont: true,  loki: 1.8, ver: 1.0 },
  // a temetési verekedés eszközei: kézi modell még nincs (kezek/targyak.js) — a küldetés-menet regisztrálja:
  //   J.eroszak.kozelharcEszkoz('demizson', { … }) és regisztral('demizson', …) a kezek-ben
};

/** Lőfegyver-sebzés (js/fegyver/): sörétszemenként / lövésenként. A sörétes közelről öl, a légpuska csak sebez
 *  (életerő legfeljebb `legpuskaMin`-ig megy le), a riasztó kábít (a fegyver-modul kabit()-ja) és nem sebez. */
export const LOVES = {
  soretes: { kozel: 24, messze: 4, kozelTav: 7, messzeTav: 40, fej: 2.0, loki: 3.6, ver: 1.0, stop: 0.1 },
  legpuska: { test: 14, fej: 30, min: 5, loki: 0.25, ver: 0.35, stop: 0.04 },
  gaz: { sebz: 0 },
};

export const EH = {
  hp: { alap: 100, idos: 80, fiatal: 110, hatosag: 120 },
  agyonver: -60,            // a kiütött test életereje ez alá verve: halott
  ledontKombo: 3,           // ennyi ütés kombo-ablakon belül → ledől (akkor is, ha él)
  komboAblak: 2.4,          // mp
  ledontMp: 2.6,            // mp a földön ledöntés után (aztán feltápászkodik)
  koMp: 38,                 // mp kiütve; utána feltápászkodik és elmenekül
  felallMp: 1.5,            // a feltápászkodás (a zuhanás visszafelé, lassítva)
  tantorogMp: 0.42,         // a találat-rándulás hossza
  // a játékos ütése: puffer (ha a mozdulat vége előtt ennyivel kattintasz, a következő ütés sorban áll)
  puffer: 0.14,
  celKup: 0.62,             // rad: ekkora kúpban keres célpontot előre (vízszintesen)
  levegobe: true,           // üres kézzel a levegőbe is üt (azonnali visszajelzés)
  visszaut: 0.4,            // ennyi eséllyel üt vissza a megütött (férfi, nem idős, nem hivatalos) lakó: egyszemélyes verekedés
  // a játékos sebezhetősége (verekedésben)
  jatekosHp: 100, jatekosRegenKes: 4, jatekosRegen: 6, jatekosKoMp: 3.2,
  // verekedés (NPC-k): odamegy, üt, vár
  npcFutSeb: 3.4, npcUtTav: 1.15, npcUtKoz: [1.0, 2.1], npcSebz: 14, npcSebzNpc: 20, npcBecsap: { ut_jab: 0.3, ut_kereszt: 0.38, lendit: 0.55 },
  npcLatoTav: 30,           // m: ennyiről veszi észre a célpontot a verekedésben
  // vér
  tocsaMax: { soretes: 1.05, legpuska: 0.45, kozelharc: 0.6, fejsze: 0.95 },  // m (sugár) a holttest alatt
  tocsaNo: 26,              // mp alatt nő meg (lassuló)
  foltMax: 60,              // a földi vérfoltok felső száma (a legrégebbi megy)
  ruhaFoltR: 0.13,          // m: a ruhán sötétedő folt sugara találatonként
  // következmény (a tanúk számítanak)
  tanuTav: 45,              // m: ennyin belül a lakó látja
  gyanuTalalat: 12, gyanuKo: 20, gyanuHalal: 45, gyanuHolttest: 35,   // E.addSuspicion(régió, …)
  korozesTalalat: 1, korozesHalal: 2, korozesHatosag: 3,              // J.sz._korozesEmel
  botranyTalalat: 3, botranyHalal: 9,
  // a holttest
  testUpdateMp: 3.2,        // a zuhanás után ennyi ideig frissül a csontváz (utána áll: 0 CPU)
  maxHolttest: 24,          // ennyinél több látható holttest: a legrégebbi „eltűnik” (a nyilvántartásban marad)
  gyerek: { korok: ['gyerek', 'kisgyerek', 'kamasz', 'baba'], magassagMin: 0.82 },
  // rázás (J.razas, a beállítások csúszkája alatt): a forrás erejével arányos, 0,1–0,3 mp
  razas: { okol: 0.08, nehez: 0.16, kap: 0.22, halal: 0.12 },
};

/** Szövegek (R-es falu: úgy beszélnek, ahogy a kocsmában). */
export const SZ = {
  kap: ['Au, a kurva életbe!', 'Megőrültél?!', 'Az orrom! Eltörted az orrom!', 'Mi a faszt csinálsz?!', 'Jézusom, ez fáj!', 'Te állat!'],
  ledol: ['Ááá…', 'Úristen…', 'Hagyj már!'],
  felall: ['Hol vagyok…', 'Ki volt ez? Te voltál?!', 'Megjegyeztelek, te pesti…', 'Na megállj, ezt még megkeserülöd!'],
  tanuHalal: ['Megölte! Megölte!', 'Gyilkos! Hívjátok a rendőrt!', 'Jézusmária, vér!', 'Lelőtte, mint egy kutyát!', 'Te jó ég, ez meghalt!'],
  tanuTalalat: ['Verekedés! Verekedés!', 'Hagyd már, te barom!', 'Szólok a Pocsainak!', 'Megbolondult a pesti!'],
  verekedes: ['Gyere, te pesti senki!', 'Na, most kapsz!', 'Ezt a nagyapádért!', 'Fogd meg a sörömet!', 'Állj ki, ha férfi vagy!'],
  jatekosKo: 'Elsötétül minden… Valaki a zsebedben kotorászik.',
  holttestMegvan: n => n > 1 ? `Reggelre ${n} holttestet találtak. A falu suttog, a Hivatal kérdez.` : 'Reggelre megtalálták a holttestet. A falu suttog, a Hivatal kérdez.',
  hir: { halal: 'HOLTTESTET TALÁLTAK A FALUBAN — a rendőrség „balesetnek” nevezi', ko: 'Verekedés a faluban: „Csak a pesti volt”' },
};
