// Kisüsti — v9 MAX (TERV-MAX.md M1b, TERV-v9 3. pont): „Egy hét”, a negyedik nap, a CSÜTÖRTÖK („Gyónás”). Gépi forma.
// A motor: js/tortenet/csutortok.js (+ csutortokKellek.js); a statikus helyszín: js/vilag/nap_csutortok.js (Bence atya
// présháza a Szőlőhegyen, a Gyári raktára a Major udvarán). A Szerda zárókártyája után magától indul (reggel 8:00).
//
// Hangnem (TERV-v9 2.): R-es fekete komédia. A poén a hatalmon csattan: az egyház pénze (a pap perselypénzből mos, gyónás
// közben vesz át rendelést), a polgármester-klán (a tűzoltók mind Bokorok), a Gyári metanolja. A félmeztelen pap trikóban
// főz: R-humor, nem szexuális jelenet. Gyerek a présházban és a Majorban nincs.
//
// Minden kimondott sor egyedi azonosítóval (`id`), a Kedd sorainak formájában ({t, ig, ki, szoveg} az átvezetőkben,
// {ki, szoveg, mp} a sorozatokban): a szinkron-cső (M4a) innen hangosít. A `ki` a motor NEV-táblájának kulcsa.

/** Nagyapa cetlije a Csütörtökre. */
export const CETLI_CSUTORTOK = {
  cim: 'CSÜTÖRTÖK',
  pontok: [
    { id: 'uveg', szoveg: 'Vigyél egy üveget Bence atyának a présházba. A szilvát, ne a törkölyt.', utana: '(A törkölyt ő is főzi.)' },
    { id: 'gyonas', szoveg: 'Gyónj meg. Nem kötelező.', utana: '(Nekem se volt.)' },
    { id: 'raktar', szoveg: 'Gyújtsd fel a Gyári raktárát a Majorban. Vagy ne.', utana: '(Inkább igen.)' },
  ],
  alairas: '— G.',
};

/** A nap szereplői (név a feliratban; a típus a motorban, tartalékkal: ha a szereplő-csomag típusa még nincs meg). */
export const SZEREPLOK_CSUTORTOK = {
  pap:     { nev: 'Bence atya', tipus: 'pap', leiras: 'a présházban főz trikóban, a reverenda a szögön lóg' },
  teca:    { nev: 'Teca néni', tipus: 'neni_otthonka', leiras: 'a gyóntatószékben rendel öt litert a lagzira' },
  lacika:  { nev: 'Bokor Lacika', tipus: 'polgarmester', leiras: 'a Gyári gazdája, fél szemére vak a saját termékétől' },
  or1:     { nev: 'Gyári őr', tipus: 'munkas' },
  or2:     { nev: 'Gyári őr', tipus: 'munkas' },
  tuzolto: { nev: 'Bokor Dénes tűzoltóparancsnok', tipus: 'tuzolto', leiras: 'a polgármester öccse' },
  tuzolto2:{ nev: 'Bokor Gyuri önkéntes tűzoltó', tipus: 'tuzolto', leiras: 'a polgármester unokaöccse' },
};

/** Hangolás (mp, m, perc, óra). Minden tervezői szám itt; a motor nem tartalmaz bűvös konstanst. */
export const H4 = {
  ido: { szorzo: 0.2, kezd: 8, gyonas: 10, alkony: 20.5, este: 23 },   // óra; 1 valós mp ≈ 1,2 játékperc
  // preshaz: Bence atya présháza a Szőlőhegy keleti lankáján (a présházsor mögött); raktar: a Gyári raktára a Major udvarán (a csarnok helyi középpontja). A pontos számot a nap_csutortok.js horgonya adja; ez csak a tartalék.
  hely: { haza: [0.6, 13.9], uveg: [3.2, 8.6] },
  tav: { uveg: 2.0, erkez: 6.5, gyonoszek: 2.2, raktarErkez: 38, kanna: 2.0, hordo: 2.4, csik: 1.6, csikVeg: 2.6, rejtek: 2.4, raklap: 2.2, haza: 7, kitores: 5.5, menekul: 48 },
  locsol: { tartMp: 1.2, csikLepes: 0.45, csikTav: 1.5 },     // a hordók meglocsolása (E nyomva); a benzincsík pontjai menet közben
  csere: { tartMp: 1.5, db: 3 },                               // a metanolos kannák cseréje (E nyomva a raklapnál), három forduló
  tuz: { csikSeb: 3.2, hordoKesl: 1.4, robbanR: 5.0, robbanSebz: 140, terjedMp: 26, maxFolt: 22 },
  // az őrök: látótáv, fél nyílásszög (fok), a gyanú töltése (1/mp, közelről gyorsabb), a lemerülése, a riasztás után
  // ennyi mp kell a hajsza feladásához (a játékos a raktártól menekul m-nél messzebb); figyelMp: a gyanakvó őr ennyit néz a látott játékos felé
  or: { lat: 12, fok: 34, tolt: 1.15, kozelSzorzo: 2.4, lemerul: 0.45, feladMp: 7, figyelMp: 2.5, seb: 1.25, hp: 90, npcSebzes: 0.45, maxHarcMp: 150 },
  penz: { persely: 100000, zsarolas: 300000 },
  veresHatar: 1,
};

/** A nap lépései (a HUD célsora). */
export const K_CSUTORTOK = {
  id: 'csutortok',
  lepesek: [
    { id: 'reggel', cel: 'Nagyapa szilvája a pajtában. Vidd el Bence atyának.', hely: 'uveg' },
    { id: 'preshaz', cel: 'Bence atya présháza a Szőlőhegyen.', hely: 'preshaz' },
    { id: 'gyonas', cel: 'A gyóntatószék.', hely: 'gyonoszek' },
    { id: 'major', cel: 'A Gyári raktára a Majorban. Estére.', hely: 'raktar' },
    { id: 'raktar', cel: 'A Gyári raktára.', hely: 'raktar' },
    { id: 'este', cel: 'Menj haza.', hely: 'haza' },
  ],
};

// ---------------------------------------------------------------------------------------------------- a présház
/** Megérkezés a présházba (rel: 'preshaz' — x jobbra a kapuból nézve, z a hátsó faltól a kapu felé, y a padló fölött).
 *  Bence trikóban kavarja az üstöt; Teca néni a gyóntatószékben rendel a lagzira; a pap átveszi az üveget. */
export const ATV_PRESHAZ = {
  id: 'h4_preshaz', hossz: 47, rel: 'preshaz',
  kamera: [
    { t: 0, pos: [0.4, 1.7, 6.6], nez: [-1.2, 1.3, -1.6], fov: 52 },          // a kapuból: az üst, a pap háta, a szárítókötél
    { t: 6.9, pos: [0.2, 1.65, 4.6], nez: [-1.6, 1.3, -1.8], fov: 46 },
    { t: 7, vagas: true, pos: [-0.9, 1.55, 0.2], nez: [-2.75, 1.5, -1.3], fov: 38 },   // Bence közelije az üstnél
    { t: 14.9, pos: [-1.1, 1.55, 0.0], nez: [-2.75, 1.52, -1.3], fov: 34 },
    { t: 15, vagas: true, pos: [2.95, 1.5, -0.25], nez: [3.22, 1.38, -2.45], fov: 46 },  // a gyóntatószék szemből: Bence a fülkéjében, Teca a rácsnál (mindkét arc)
    { t: 24.9, pos: [3.02, 1.48, -0.6], nez: [3.22, 1.38, -2.45], fov: 42 },
    { t: 25, vagas: true, pos: [0.75, 1.5, 3.3], nez: [-0.75, 1.74, 0.45], fov: 44 },   // a szárítókötél a bankjegyekkel szemből, mögötte Bence, alatta a lavór
    { t: 32.9, pos: [0.55, 1.5, 2.85], nez: [-0.75, 1.74, 0.45], fov: 40 },
    { t: 33, vagas: true, pos: [0.3, 1.62, 1.6], nez: [-1.2, 1.55, -0.2], fov: 38 },   // Bence megkóstolja az üveget
    { t: 47, pos: [0.25, 1.62, 1.35], nez: [-1.2, 1.55, -0.2], fov: 34 },
  ],
  sorok: [
    { id: 'cs_p01', t: 0.8, ig: 6.2, ki: 'cetli', szoveg: 'Bence atya présháza. A templomban hideg van, itt meleg. Gazsi szerint ezért ilyen népes a mise.' },
    { id: 'cs_p02', t: 7.4, ig: 11.0, ki: 'pap', szoveg: 'Csukd be az ajtót, fiam. A gőz a lelkem, a többi a NAV-é.' },
    { id: 'cs_p03', t: 11.2, ig: 14.8, ki: 'pap', anim: 'interact-right', szoveg: 'Ne nézz így. Az Úr is borrá változtatta a vizet. Én csak továbbvittem.' },
    { id: 'cs_p04', t: 15.4, ig: 19.6, ki: 'teca', szoveg: 'Atyám, vétkeztem. Öt liter kell szombatra, a Bokor-lagzira. Barackot.' },
    { id: 'cs_p05', t: 19.8, ig: 24.6, ki: 'pap', szoveg: 'Feloldozlak, lányom. Öt liter barack, tizenötezer. Mondj el két Miatyánkot, és hozz üres demizsont.' },
    { id: 'cs_p06', t: 25.4, ig: 29.2, ki: 'cetli', szoveg: 'A kötélen száradó bankjegyek. Bence szó szerint mossa a perselypénzt.' },
    { id: 'cs_p07', t: 29.4, ig: 32.8, ki: 'pap', szoveg: 'Mosóporral jön le róla a legtöbb bűn. A hamisat a falu nem veszi észre.' },
    { id: 'cs_p08', t: 33.4, ig: 37.6, ki: 'pap', anim: 'holding-right', szoveg: 'Gazsi szilvája. Ötven fok, és sír benne a nyár.' },
    { id: 'cs_p09', t: 37.8, ig: 42.2, ki: 'pap', szoveg: 'Ezért a pohárért a fél egyházmegye eladná a lelkét. A püspök kétszer is.' },
    { id: 'cs_p10', t: 42.4, ig: 46.6, ki: 'pap', szoveg: 'Na. Ha már itt vagy: gyónsz, vagy csak iszol? Az egyik ingyen van.' },
  ],
  esemeny: [{ t: 0, mit: 'presAll' }, { t: 15.0, mit: 'tecaBe' }, { t: 24.8, mit: 'tecaEl' }, { t: 33.0, mit: 'uvegAtad' }, { t: 47, mit: 'dontes' }],
};

/** Meggyónsz? (a cetli 2. pontja opcionális) */
export const D_GYONAS = {
  kerdes: 'Bence atya felveszi a lila stólát a trikóra, és a gyóntatószék felé int.',
  valaszok: [
    { id: 'gyon', szoveg: 'Meggyónsz.', sor: { id: 'cs_d01', ki: 'pap', szoveg: 'Ülj be. A térdeplő recseg, de csak a hazugságra.' } },
    { id: 'nem', szoveg: 'Nem gyónsz. Csak iszol.', sor: { id: 'cs_d02', ki: 'pap', szoveg: 'Okos fiú. Gazsi is így kezdte. Harminc év alatt egyszer gyónt.' } },
  ],
};

/** A gyónás három kérdése: a hétfő, a kedd és a persely. A kérdés a falu emlékezetéből áll össze (a motor választ):
 *  `ag` a hétfő/kedd címkéje szerint; minden válasz `vall` (bevallod) vagy `tagad` (tagadod), a persely `fizet`/`nem`. */
export const GYONAS = {
  hetfo: {
    veres: { kerdes: 'A temetésen meghalt valaki. Bence tudja. Mindenki tudja.',
      vall: { szoveg: '„Megöltem egy embert a temetésen.”', id: 'cs_g01', valasz: 'Láttam. A koporsóról jól látni. Gazsi mindig mondta, hogy jó helyen fekszik.' },
      tagad: { szoveg: '„Csak egy kis lökdösődés volt.”', id: 'cs_g02', valasz: 'Lökdösődés. Az özvegye is így hívja. A sírásók szerint másképp.' } },
    bekes: { kerdes: 'A temetésen a koporsó mellett verekedés volt. Bence ott állt.',
      vall: { szoveg: '„Megütöttem Bokor Lacikát.”', id: 'cs_g03', valasz: 'Ezért nem jár penitencia. Ezért jár egy pohár. Ezt a püspök is aláírná.' },
      tagad: { szoveg: '„Semmit nem csináltam.”', id: 'cs_g04', valasz: 'Persze. A Lacika orra magától tört el. Mint a pályázati pénz.' } },
  },
  kedd: {
    disznosajt: { kerdes: 'Kedden disznóvágás volt Kovácséknál. Gyári Csabi azóta nem jár a gyárba.',
      vall: { szoveg: '„Gyári Csabi a Gémeskútban van.”', id: 'cs_g05', valasz: 'Józsi, a pásztor már gyónt. Ötezerért ő se látott semmit. Te többet fizetsz.' },
      tagad: { szoveg: '„Disznót vágtunk. Csak disznót.”', id: 'cs_g06', valasz: 'Sovány disznó volt. Kovácsné szerint baseballsapkát hordott.' } },
    megfelemlit: { kerdes: 'Kedden Gyári Csabi bepisilt Kovácsék udvarán. A falu már tudja.',
      vall: { szoveg: '„Megégettem volna. Kis híján.”', id: 'cs_g07', valasz: 'A kis híján nem bűn. A kis híján politika.' },
      tagad: { szoveg: '„Magától pisilt be.”', id: 'cs_g08', valasz: 'A gyári nadrág tényleg gyenge. Ez nem mentség, de igaz.' } },
    elenged: { kerdes: 'Kedden elengedted Lacika emberét. Lacika ezt gyengeségnek veszi.',
      vall: { szoveg: '„Elengedtem. Mert bűnös voltam.”', id: 'cs_g09', valasz: 'Az irgalom a legdrágább bűn ebben a faluban. Kamatostul fizeted.' },
      tagad: { szoveg: '„Megszökött.”', id: 'cs_g10', valasz: 'Megkötözve. A kötél szerint te vágtad el. A kötél nem hazudik, fiam.' } },
  },
  persely: { kerdes: 'Bence a persely felé biccent. „És mit kap az Úr?”',
    fizet: { szoveg: 'Százezret a perselybe.', id: 'cs_g11', valasz: 'Az Úr nevében köszönöm. Holnapra tiszta lesz, mint a hó.' },
    nem: { szoveg: '„Az Úr tudja, hol lakom.”', id: 'cs_g12', valasz: 'Tudja. És én is.' } },
};

/** A gyónás vége és a fordulat (a pap gyónásból tudja: nagyapát nem a Bokorék ölték meg — a saját kezükkel nem).
 *  `ag`: szovetseges (bevallottál, vagy fizettél és legalább egyet bevallottál), zsarolo (tagadtál), kihagy (nem gyóntál). */
export const FORDULAT = {
  szovetseges: [
    { id: 'cs_f01', ki: 'pap', szoveg: 'Ego te absolvo. Most figyelj, mert ezt csak egyszer mondom el, és nem józanul.', mp: 4.4 },
    { id: 'cs_f02', ki: 'pap', szoveg: 'Gazsi a halála előtti vasárnap itt ült, ahol te. Feljelentést akart tenni. A pályázat miatt.', mp: 4.8 },
    { id: 'cs_f03', ki: 'pap', szoveg: 'Nagyapádat nem Bokorék ölték meg. A saját kezükkel nem. Ők csak aláírnak, a piszkos munkát más végzi.', mp: 5.2 },
    { id: 'cs_f04', ki: 'pap', szoveg: 'A raktár hátsó ajtaját a sekrestyekulcs nyitja. Ne kérdezd, honnan tudom. Este nyolckor váltanak az őrök.', mp: 5.0 },
  ],
  zsarolo: [
    { id: 'cs_f05', ki: 'pap', szoveg: 'Hazudsz, fiam. A gyóntatószékben mikrofon van. A püspökség kérte, minőségbiztosítás.', mp: 4.8 },
    { id: 'cs_f06', ki: 'pap', szoveg: 'Háromszázezer péntekig, és a felvétel elveszik. Különben Halmi Ernő kapja meg. Ő szereti a hangomat.', mp: 5.2 },
    { id: 'cs_f07', ki: 'pap', szoveg: 'Ingyen is adok valamit, hogy lásd, mennyit ér, amit tudok: nagyapádat nem Bokorék ölték meg. A saját kezükkel nem.', mp: 5.4 },
    { id: 'cs_f08', ki: 'pap', szoveg: 'A többi pénzbe kerül. Mint minden ebben a házban, a feloldozást kivéve.', mp: 4.2 },
  ],
  kihagy: [
    { id: 'cs_f09', ki: 'pap', szoveg: 'Gazsi gyónt nálam a halála előtt. Nem mondhatom el, mit. Gyónási titok.', mp: 4.4 },
    { id: 'cs_f10', ki: 'pap', szoveg: 'De annyit igen: nem Bokorék ölték meg. A saját kezükkel nem. Ők ahhoz túl hülyék, és túl gazdagok.', mp: 5.2 },
    { id: 'cs_f11', ki: 'pap', szoveg: 'A Gyári raktára a Majorban van. Este nyolckor váltanak az őrök. Ezt nem gyónásból tudom, hanem a kocsmából.', mp: 5.0 },
  ],
};

// ---------------------------------------------------------------------------------------------------- a raktár
/** A Major, este: a Gyári raktára (rel: 'raktar' — x jobbra a kapuból nézve, z a hátsó faltól a kapu felé). Lacika telefonál
 *  a kapuban, aztán elhajt; két őr marad zseblámpával. A végén a döntés. */
export const ATV_RAKTAR = {
  id: 'h4_raktar', hossz: 30, rel: 'raktar',
  kamera: [
    { t: 0, pos: [-14.0, 3.2, 22.0], nez: [0, 2.2, 0], fov: 50 },              // a kerítés mögül: a raktár reflektorfényben
    { t: 6.9, pos: [-11.5, 2.6, 19.0], nez: [0.5, 2.0, 2.0], fov: 46 },
    { t: 7, vagas: true, pos: [3.4, 1.6, 12.4], nez: [1.2, 1.55, 9.0], fov: 36 },     // Lacika a kapuban, telefonnal
    { t: 21.9, pos: [3.2, 1.6, 12.0], nez: [1.2, 1.55, 9.0], fov: 32 },
    { t: 22, vagas: true, pos: [-2.55, 1.6, 5.7], nez: [-2.55, 1.5, 8.7], fov: 46 },    // a két őr az asztaluknál, szemből (mögöttük a sör, a kártya)
    { t: 30, pos: [-2.55, 1.6, 6.1], nez: [-2.55, 1.5, 8.7], fov: 42 },
  ],
  sorok: [
    { id: 'cs_r01', t: 0.6, ig: 5.8, ki: 'cetli', szoveg: 'A Gyári raktára. Régen tehénistálló volt. A szaga alig változott.' },
    { id: 'cs_r02', t: 7.4, ig: 11.6, ki: 'lacika', anim: 'interact-right', szoveg: 'Holnap kétszáz liter megy a lagziba. A címke: pálinka-jellegű szeszesital.' },
    { id: 'cs_r03', t: 11.8, ig: 16.2, ki: 'lacika', szoveg: 'A jellegű a lényeg, Lajoskám. A jellegűért nem jár börtön, csak vakság.' },
    { id: 'cs_r04', t: 16.4, ig: 21.6, ki: 'lacika', szoveg: 'Mi? Az én szemem? Az a félszemem a minőségbiztosítás. Csókolom a jegyzőnőt.' },
    { id: 'cs_r05', t: 22.4, ig: 25.8, ki: 'or1', szoveg: 'Te, ha a főnök megvakul, ki írja alá a fizetésünket?' },
    { id: 'cs_r06', t: 26.0, ig: 29.6, ki: 'or2', szoveg: 'A polgármester. Ő úgyis vakon ír alá mindent.' },
  ],
  esemeny: [{ t: 0, mit: 'raktarAll' }, { t: 21.8, mit: 'lacikaEl' }, { t: 21.9, mit: 'orokAsztal' }, { t: 30, mit: 'dontes' }],
};

/** A csúcspont döntése: tűz, csere (lopakodás), vagy semmi. */
export const D_RAKTAR = {
  kerdes: 'A raktárban a lagzi kétszáz litere: kék kannák, krétával: LAGZI. Mellettük benzines hordók.',
  valaszok: [
    { id: 'tuz', szoveg: 'Felgyújtod. Benzin, gyufa, Isten nevében.', cimke: null, sor: { id: 'cs_d03', ki: 'jatekos_belso', szoveg: 'A kanna a Gyári furgonja mellett. A hordók a csarnokban.' } },
    { id: 'csere', szoveg: 'Kicseréled a metanolos kannákat. Csendben.', cimke: 'bekes', sor: { id: 'cs_d04', ki: 'jatekos_belso', szoveg: 'Három kanna kútvíz a hátsó kerítésnél. Az őrök ne lássanak.' } },
    { id: 'semmi', szoveg: 'Hazamész. Vagy ne, írta. Te a ne-t választod.', cimke: 'bekes', sor: { id: 'cs_d05', ki: 'jatekos_belso', szoveg: 'A kétszáz liter holnap a lagziban lesz. Ez már a péntek gondja.' } },
  ],
};

/** Az őrök beszólásai (a motor a helyzethez választ). */
export const OR_SOROK = {
  gyanu: [
    { id: 'cs_o01', ki: 'or1', szoveg: 'Ki van ott? Ha a róka, hagyjon békén. Ha Lacika, nem aludtam.' },
    { id: 'cs_o02', ki: 'or2', szoveg: 'Hallottad ezt? Na mindegy. Biztos a metanol beszél.' },
    { id: 'cs_o03', ki: 'or1', szoveg: 'Valami mozgott. Vagy csak megint kettőt látok.' },
  ],
  riado: [
    { id: 'cs_o04', ki: 'or1', szoveg: 'Hé! Te vagy a Gazsi unokája! Lacika ezért prémiumot ad!' },
    { id: 'cs_o05', ki: 'or2', szoveg: 'Fogd meg! A pesti! Én a lábát, te a többit!' },
  ],
  harc: [
    { id: 'cs_o06', ki: 'or1', szoveg: 'Minimálbérért ezt nem csinálom! De azért csinálom!' },
    { id: 'cs_o07', ki: 'or2', szoveg: 'Vigyázz, ott a benzin! Ha meggyullad, a főnök levonja!' },
    { id: 'cs_o08', ki: 'or1', szoveg: 'A pálinka-jellegű fejjel ütlek meg, az jellegű fájdalom!' },
  ],
  felad: [
    { id: 'cs_o09', ki: 'or2', szoveg: 'Elment. Mondjuk azt, hogy nem jött. A főnök úgyis csak fél szemmel olvassa a jelentést.' },
  ],
  menekul: [
    { id: 'cs_o10', ki: 'or1', szoveg: 'Ég! Ég a raktár! A biztosítás kifizeti, ugye? Ugye?!' },
    { id: 'cs_o11', ki: 'or2', szoveg: 'Mentsd a kannákat! Nem, mentsd magad! Nem, a kannákat!' },
  ],
};

/** A tűz után: a tűzoltók, mind Bokorok (rel: 'raktar'). A sógor furgonját mentik, a raktárt nem. */
export const ATV_TUZOLTOK = {
  id: 'h4_tuzoltok', hossz: 30, rel: 'raktar',
  kamera: [
    { t: 0, pos: [-16.0, 2.4, 20.0], nez: [0, 3.0, 0], fov: 52 },                // a kerítés mögül: a lángoló raktár
    { t: 8.9, pos: [-14.0, 2.2, 18.0], nez: [0, 3.2, 0], fov: 48 },
    { t: 9, vagas: true, pos: [3.5, 1.65, 12.5], nez: [5.6, 1.55, 10.3], fov: 42 },     // a parancsnok szemből, mögötte a furgon és az égő csarnok
    { t: 19.9, pos: [3.8, 1.65, 12.2], nez: [5.6, 1.55, 10.3], fov: 38 },
    { t: 20, vagas: true, pos: [7.9, 1.55, 7.3], nez: [6.9, 1.45, 9.6], fov: 48 },      // Gyuri félprofilban a tömlővel, jobbra a furgon, mögötte (külön) a parancsnok
    { t: 24.9, pos: [7.8, 1.55, 7.5], nez: [6.9, 1.45, 9.6], fov: 44 },
    { t: 25, vagas: true, pos: [3.7, 1.65, 12.1], nez: [5.5, 1.55, 10.5], fov: 34 },    // vissza a parancsnokra: a poén az övé
    { t: 30, pos: [3.9, 1.65, 11.9], nez: [5.5, 1.55, 10.5], fov: 32 },
  ],
  sorok: [
    { id: 'cs_t01', t: 0.6, ig: 7.8, ki: 'cetli', szoveg: 'Huszonhét perc múlva megjön az önkéntes tűzoltóság. Mind Bokor. A szirénát a jegyzőnő autójáról szerelték le.' },
    { id: 'cs_t02', t: 9.4, ig: 13.6, ki: 'tuzolto', szoveg: 'Gyuri! Először a sógor furgonját! A raktár biztosítva van, a furgon lízingben!' },
    { id: 'cs_t03', t: 13.8, ig: 19.6, ki: 'tuzolto', szoveg: 'És jegyzőkönyvbe: elektromos zárlat. Egy tehénistállóban. Áram nélkül. Szóval nagyon zárlat.' },
    { id: 'cs_t04', t: 20.4, ig: 24.8, ki: 'tuzolto2', szoveg: 'Parancsnok úr, a kannákból is folyik valami. Szagra pálinka.' },
    { id: 'cs_t05', t: 25.0, ig: 29.6, ki: 'tuzolto', szoveg: 'Az pálinka-jellegű, Gyuri. Azzal nem oltunk. Azzal a lagzin oltunk.' },
  ],
  esemeny: [{ t: 0, mit: 'tuzoltokBe' }, { t: 20, mit: 'tomlo' }],
};

/** A csere vége (a harmadik kanna után). */
export const CSERE_VEGE = [
  { id: 'cs_c01', ki: 'jatekos_belso', szoveg: 'Három kanna kútvíz a lagzira. A Gémeskútból. Abban legalább csak egy gyári munkás van, nem metanol.', mp: 5.0, csakHa: 'kut' },
  { id: 'cs_c02', ki: 'jatekos_belso', szoveg: 'Három kanna kútvíz a lagzira. A vendégek józanul táncolnak majd. Az is büntetés.', mp: 4.6, csakHa: 'nemkut' },
];

/** A nap zárása. */
export const ZARAS_CSUTORTOK = {
  cim: 'CSÜTÖRTÖK — VÉGE',
  falu: {
    bekes: 'A falu szerint: „a kis Gazsi gyónni járt”. Teca néni szerint szentebb, mint a pap. Ez nem nagy szó.',
    vegyes: 'A falu szerint: „a pesti a Majorban”. Senki nem tudja, mit csinált ott. Mindenki tudja.',
    veres: 'A falu szerint: „a pesti gyújtogató”. A Majorból három faluig látszott a láng. Lacika fél szeme is.',
  },
  smsPap: {
    szovetseges: { ki: 'Bence atya', szoveg: 'Isten veled, fiam. A sekrestyekulcsot hozd vissza. A szilvát nem kell.' },
    zsarolo: { ki: 'Bence atya', szoveg: 'Háromszázezer, péntekig. A mikrofon mindent hall. Áldjon meg az Isten.' },
    kihagy: { ki: 'Bence atya', szoveg: 'Az ajtóm nyitva. A gyóntatószék is. Az árak is.' },
  },
  smsLacika: {
    tuz: { ki: 'Bokor Lacika', szoveg: 'Tudom, hogy te voltál. A tűzoltók is tudják. Mind a sógoraim.' },
    csere: { ki: 'Bokor Lacika', szoveg: 'Holnap lagzi. Hozom a kétszáz litert. Gyere el te is, igyál egyet a nevemre.' },
    semmi: { ki: 'Bokor Lacika', szoveg: 'Holnap lagzi. Kétszáz liter. Ha nem jössz, majd viszek neked egy kannával.' },
  },
  sms: [
    { ki: 'Halmi Ernő', szoveg: 'Holnap péntek. Félmillió, borítékban, a kocsma mögött. A pap is fizetett.' },
  ],
  kovetkezo: 'PÉNTEK — Lagzi',
};
