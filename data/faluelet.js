// Kisüsti — a falu élete: napszakhoz kötött beszélgető párok (elkapott félmondatok), ablakból szóló rádió, nyers táblák.
// Kliens: js/faluelet.js. Egy forrás: minden sor itt. Hangnem: 18+, nyers, szatirikus; valós személy, párt, etnikum, vallás nincs.
// jelenet: {tol, ig (óra), hely: {node, d, el} | {kocsma, el}, kik: [V5_TIPUS-kulcs, …], anim: [A, B], sorok: [[ki (0/1), szöveg], …]}

export const JELENETEK = {
  reggeli_frocs: {
    tol: 6, ig: 10, hely: { kocsma: true, el: 6 }, kik: ['bacsi_macko', 'munkas'], anim: ['iszik', 'beszel'],
    sorok: [
      [0, 'Egy kisfröccs reggel még nem ivás. Az csak a reggeli folyékony része.'],
      [1, 'Az asszony szerint én alkoholista vagyok. Mondom neki: csak hagyományőrző.'],
      [0, 'Hallottad, falunap lesz. A sógor cége szervezi, úgyhogy a sört is ő hozza.'],
      [1, 'Ki más. Tavaly is ő hozta. Tavaly is meleg volt.'],
      [0, 'Gazsi bácsi unokája, az a pesti… azt mondják, főz. Én nem mondtam semmit.'],
      [1, 'Én se. De ha főz, nekem egy liter. A derekamra.'],
      [0, 'A doktor azt mondta, igyak kevesebbet. Mondom, akkor maga is írjon kevesebbet.'],
      [1, 'Na. Még egy kör, aztán munka. Vagy még egy kör.'],
    ],
  },
  piaci_nenik: {
    tol: 8, ig: 13, hely: { node: 'falu_kp', d: 9, el: -6 }, kik: ['neni_otthonka', 'neni_macko'], anim: ['beszel', 'beszel'],
    sorok: [
      [0, 'Képzeld, Irénke azt mondta, a pénzügyőr szerelmes. Csak nem tudni, kibe vagy mibe.'],
      [1, 'Az üstbe, aranyom. Harminc éve keresi. Az már nem munka, az szerelem.'],
      [0, 'Piroska, a postás mondta, hogy a pesti unoka marad. Egy hétre jött, és már hordót vett.'],
      [1, 'Az unokám is pályázatíró lett. Tavaly még dolgozott.'],
      [0, 'Láttad a polgármestert a telefonban? Úgy mosolyog, mint aki most nyert. Mert most nyert.'],
      [1, 'Én csak a nyugdíjemelést várom. Meg a halált. Amelyik előbb jön.'],
      [0, 'A Kovácsné muskátlija megint szebb. Biztos pálinkával locsolja.'],
      [1, 'Persze, hogy azzal. Attól ilyen jókedvű. A muskátli is.'],
    ],
  },
  buszmegallo: {
    tol: 13, ig: 19, hely: { node: 'felveg_le', d: 8, el: -14 }, kik: ['fiatal', 'munkas'], anim: ['beszel', 'all'],
    sorok: [
      [0, 'A busz megint nem jött. A menetrend szerint jött, csak a busz nem tud róla.'],
      [1, 'Régen óránként járt. Aztán fejlesztették. Most naponta kétszer, de digitálisan.'],
      [0, 'Pesten azt mondják, a vidék kihal. Itt meg azt mondják, Pest a hibás. Mindkettő igaz.'],
      [1, 'Te, a tanyán állítólag van munka. Nem bejelentett, de legalább van.'],
      [0, 'A Polgi azt írta, ingyen wifi lesz a buszmegállóban. Busz nem lesz, de wifi igen.'],
      [1, 'Akkor majd online várjuk a buszt.'],
    ],
  },
  kerites_este: {
    tol: 17, ig: 21, hely: { node: 'felveg_kp', d: 7, el: 6 }, kik: ['neni_otthonka', 'bacsi_macko'], anim: ['beszel', 'all'],
    sorok: [
      [0, 'Gyurikám, a fehér autó ma háromszor ment el. Háromszor! Ezt felírom a naptárba.'],
      [1, 'Írd csak, Etus. A te naptárad több mindent tud, mint az adóhivatal.'],
      [0, 'A szomszédék lánya Pesten van. Azt mondja, ott mindenki boldog. Ezért jár haza minden hétvégén.'],
      [1, 'A kutyám megint megugatta a postást. Nem harap, csak politikai véleménye van.'],
      [0, 'A Gazsi tanyáján hajnalban megint füstölt valami. Én nem szólok senkinek. Csak neked.'],
      [1, 'Na, jó éjszakát. Ha a pénzügyőr kérdezi, én itt se voltam. Te se.'],
    ],
  },
  ejjeli_kocsma: {
    tol: 21, ig: 2, hely: { kocsma: true, el: 9 }, kik: ['kocsmaros', 'bacsi_macko'], anim: ['beszel', 'iszik'],
    sorok: [
      [1, 'Én mondom neked, ez a falu! Ennél jobb falu nincs! Mert másikat nem ismerek.'],
      [0, 'Misi, záróra van. Már akkor is az volt, amikor bejöttél.'],
      [1, 'A Gazsi! Na, az főzött! Az ilyet, mint ez itt, a kútba öntötte volna!'],
      [0, 'Misi, menj haza. Az asszony már kétszer telefonált. A harmadiknál én is félek.'],
      [1, 'Egy utolsót. Az utolsó utánit. Az a legfontosabb, az a hagyomány.'],
      [0, 'Na jó. Ezt a ház állja. A víz úgyis ingyen van.'],
    ],
  },
};

// ---------------------------------------------------------------- a tanya–falu–kocsma tengely (az első óra útja) és a kisváros
// ul: 'pad' (egymás mellett ülnek) | 'asztal' (asztalnál, szemben); pos: [x, z] közvetlen hely (arccal az út felé)
Object.assign(JELENETEK, {
  kerites_tanya: {
    // 2026-11-22: 7 → 10, reggel a reggeli_szomszed áll ki helyettük (ugyanannyi figura, az fps nem esik)
    tol: 10, ig: 20, hely: { pos: [-21, 20.4] }, kik: ['neni_otthonka', 'neni_macko'], anim: ['beszel', 'all'],
    sorok: [
      [0, 'Láttad? A Gazsi unokája megint hajnalban gyújtott be. A füst nem hazudik.'],
      [1, 'Én nem láttam semmit. Én csak a muskátlit locsolom.'],
      [0, 'Az öreg Gazsi ötven évig főzött, és sose kapták el. Pedig az Ernő harminc évig kereste.'],
      [1, 'A temetésen ő is ott állt a kapuban. Levette a sapkáját. Szolgálatban!'],
      [0, 'Te mondtad, hogy a tanyán szellem jár. Szilvaszagú.'],
      [1, 'Mondtam. Tegnap este kettőt is láttam. Az egyik a te urad volt.'],
    ],
  },
  // 2026-11-22: az első reggel a kapuval szemközt (a tutorial 7. lépése, Kovács bácsi a kapuban); a tétet mondják ki, nem a HUD
  reggeli_szomszed: {
    tol: 6, ig: 10, hely: { pos: [7.5, 20.6] }, kik: ['neni_macko', 'bacsi_macko'], anim: ['beszel', 'all'],
    sorok: [
      [0, 'Hajnalban füstölt a Gazsi kéménye. Mondom az uramnak: na, a gyerek beindult.'],
      [1, 'Ha beindult, a Kovács már a kapuban áll. Negyven éve nem reggelizett kupica nélkül.'],
      [0, 'Hét név van az öreg füzetében. Hét kifizetett liter, vasárnapig.'],
      [1, 'Az öregnek előre fizettek. Most a gyereknek kell kifőzni. Ez a becsület.'],
      [0, 'Csak a fehér autó ne jöjjön. Az Ernő a temetésen is a kéményt nézte, nem a koporsót.'],
      [1, 'Az Ernő mindig a kéményt nézi. Szerintem azt se tudja, milyen színű az ég.'],
    ],
  },
  // 2026-11-23 (átvilágítás: „a játékos 30 m-es körében a látható emberek száma nem nőtt”): az első óra útján, a tanyától
  // a falu bejáratáig három új pár, hogy minden állomásról látsszon ember (a réten a tanya mellett, a Fő út padkáján, a falu szélén)
  ret_tanya: {
    tol: 7, ig: 19, hely: { pos: [27, 8] }, kik: ['munkas', 'fiatal'], anim: ['gesztikulal', 'all'],
    sorok: [
      [0, 'Ezt a rétet le kéne kaszálni. Mondom ezt harmadik éve.'],
      [1, 'Akkor idén is mondjuk. A hagyomány az hagyomány.'],
      [0, 'Az öreg Gazsi mindig azt mondta: a jó szilvához türelem kell. Meg egy jó pince.'],
      [1, 'Meg egy vak pénzügyőr. Az a legritkább.'],
      [0, 'Ha a gyerek főz, én viszem neki a cukrot. Csak hogy segítsek. Meg hogy kóstoljak.'],
    ],
  },
  padka_fout: {
    tol: 8, ig: 18, hely: { pos: [62, 20] }, kik: ['neni_otthonka', 'fiatal'], anim: ['beszel', 'all'],
    sorok: [
      [0, 'Fiam, gyalog mész a faluba? Régen ezért adtak kerékpárt.'],
      [1, 'Ellopták, mama. A kerékpárutat is, csak az még nem készült el.'],
      [0, 'Ha látod a fehér autót, ne integess. Az Ernő mindent felír, még a köszönést is.'],
      [1, 'Én csak a buszt várom. Azt nem írja fel senki, mert nem jön.'],
    ],
  },
  falu_szele: {
    tol: 7, ig: 20, hely: { pos: [195, 20] }, kik: ['bacsi_macko', 'munkas'], anim: ['gesztikulal', 'iszik'],
    sorok: [
      [0, 'Isten hozott Kisüstfalván! Ezt a táblát a sógor csináltatta. Három milláért.'],
      [1, 'Három millióért? Egy táblát?'],
      [0, 'Két táblát. A másikon az áll: viszontlátásra. Az a drágább, mert az kell gyakrabban.'],
      [1, 'Na, egészség. Ez már a reggeli utáni. Az ebéd előtti még hátravan.'],
    ],
  },
  pad_ut: {
    tol: 8, ig: 19, hely: { pos: [131, 21.2] }, ul: 'pad', kik: ['bacsi_macko', 'munkas'], anim: ['ul_beszel', 'ul'],
    sorok: [
      [0, 'Ezen a padon ülök negyven éve. Előttem az apám ült rajta.'],
      [1, 'Én csak azt nézem, ki megy a falu felé. Ma már három autó. Rekord.'],
      [0, 'A fehér autó is erre jár. A pénzügyőr. Mindig integet. Én vissza. Udvariasság.'],
      [1, 'Régen itt bolt volt. Most a mozgóbolt jön, keddenként. Múlt kedden szerdán jött.'],
      [0, 'Mondom az unokámnak: maradj itt. Azt mondja: minek? Mondom: hát a pad miatt.'],
    ],
  },
  kocsma_asztal: {
    tol: 10, ig: 23, hely: { kocsma: true, el: 14 }, ul: 'asztal', kik: ['munkas', 'bacsi_macko'], anim: ['ul_konyokol', 'ul_iszik'],
    sorok: [
      [0, 'Ulti? Nem, most nem. Most csak a kártya nélküli részét csináljuk.'],
      [1, 'Egészségedre! Na, ezt már a doktor is felírná. Ő is itt iszik csütörtökön.'],
      [0, 'A Polgi azt mondta, a kocsmából közösségi tér lesz. Mondom, eddig mi volt?'],
      [1, 'Közösségi tér. Akkor majd itt is reelt forgatnak. Én kimaradok, nekem nincs jó oldalam.'],
      [0, 'Hallottam, a Gazsi unokája megvenné a kocsmát. Akkor végre lesz pálinka is, nem csak szesz.'],
      [1, 'Csak ki ne derüljön. Akkor bezárják. Vagy kitüntetik. Itt a kettő ugyanaz.'],
    ],
  },
  kv_pad: {
    tol: 8, ig: 19, hely: { node: 'kv_kp', d: 9, el: -10 }, ul: 'pad', kik: ['neni_otthonka', 'bacsi_macko'], anim: ['ul_beszel', 'ul'],
    sorok: [
      [0, 'A kisvárosban minden drágább. Még a parkolás is, pedig itt mindig van hely.'],
      [1, 'Itt a téren régen piac volt. Most rendezvénytér. Egyszer volt rajta rendezvény: a rendezvénytér átadása.'],
      [0, 'Az unokám a hivatalban dolgozik. Nem tudom, mit csinál, de nagyon fáradt tőle.'],
    ],
  },
  kv_piac: {
    tol: 7, ig: 13, hely: { node: 'kv_kp', d: 9, el: 12 }, bolt: 'piac', kik: ['neni_macko', 'munkas'], anim: ['beszel', 'gesztikulal'],
    sorok: [
      [1, 'Paprika, krumpli, hagyma! Hazai, a saját kertemből!'],
      [0, 'Mennyi ez a paradicsom? Ennyi? A boltban fele ennyi.'],
      [1, 'A bolti piros. Ez meg paradicsom. Kóstolja meg, aztán alkudjon.'],
      [0, 'Adjon kettőt. Meg egy kis pálinkát, ha van. Csak úgy, a paradicsom mellé.'],
      [1, 'Ma nincs. Holnap reggel lesz, a kocsiban, a tök alatt.'],
    ],
  },
});

// Az állatok helyei 2026-11-29 óta: js/vilag/fauna/helyek.js (FIX).

/** Ruhaszárító: két oszlop, kötél, száradó ruhák (lengenek a szélben). */
export const RUHASZARITOK = [
  { pos: [-28, 26.8], ry: 1.62, ruhak: [0xe8e2d4, 0x5a7aa8, 0xc83a3a, 0xf0f0f0, 0x6a8a4a] },
  { pos: [228, -52], ry: 1.5, ruhak: [0xd8c8a8, 0x3a4a6a, 0xe8a0b0, 0xf0f0f0] },
];

/** Az ablakból szóló rádió: egy falusi ház nyitott ablaka (Tarló/Szilvás FM), nappal szól, éjjel csend. */
export const ABLAK_RADIO = { node: 'felveg_le', d: 14, el: 8, tol: 7, ig: 22, hatotav: 38, hangero: 0.55 };

/** Nyers táblák a világban (fa tábla két lábon). */
export const TABLAK = [
  { hely: { node: 'felveg_le', d: 7.5, el: 20 }, cim: 'VIGYÁZAT!', szoveg: 'A kutya harap.\nA gazda is.\nA kutya legalább szól előtte.', szin: '#e8e2d0' },
  { hely: { node: 'falu_kp', d: 8, el: 14 }, cim: 'PARKOLNI TILOS', szoveg: 'Kivéve: a polgármester,\na sógor, a sógor sógora,\nés aki ismeri őket.', szin: '#f0e6c8' },
  { hely: { kocsma: true, el: -3 }, cim: 'HITEL', szoveg: 'Hitelt csak 90 év felett\nadunk, szülői kísérettel.', szin: '#e6dcc4' },
];
