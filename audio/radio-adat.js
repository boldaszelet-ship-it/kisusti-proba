// Kisüsti – a rádió tartalma (E menet, 2026-11-16).
// Állomások, műsorrend, DJ-összekötők, reklámok, hírek és eseményreakciók.
// Ez az E menet saját PRÓBA-szövege; a végleges DJ- és reklámszöveget az F menet adja
// (narrativ/), és ugyanebbe az alakba kerül. Szabály (TERV-v5): valós élő személy, etnikum,
// vallás, fogyatékosság, szexuális irányultság nem céltábla; a poén a hatalmon, a kiskirályokon,
// a hivatalon és a pálinkán csattan. A „[sípszó]” a közszolgálati adón kisípolt szó.
//
// Helyőrzők a szövegben: {hely} (régió neve), {osszeg} (forint, ezres tagolással), {liter}, {rang}, {nap}, {db}.
//
// Összefésülés: az F menet szövegei (radio-f.js, a narrativ/radio.md-ből generálva) az elsődlegesek; az E menet
// saját mintái közül csak azok maradtak itt, amelyeknek nincs F-párjuk. A „[trágár]” jelű sort a
// Családbarát rádió kapcsoló kiszűri.

import { F_TARTALOM } from './radio-f.js';

export const REGIO_NEV = {
  tanya: 'a tanyák', falu: 'Kisüstfalva', felveg: 'a Felvég', szolohegy: 'a Szőlőhegy',
  major: 'a régi major', kisvaros: 'a Kisváros',
};

/** Hangok (a helyőrző „gagyogó” beszéd paraméterei): alaphang Hz, szótag/s, dallamív. */
export const HANGOK = {
  kolomper: { f0: 118, tempo: 6.4, iv: 0.22, nev: 'DJ Kolompér' },
  ilona:  { f0: 205, tempo: 4.6, iv: 0.10, nev: 'Bemondó Ilona' },
  miska:  { f0: 132, tempo: 5.6, iv: 0.28, nev: 'Miska a Túlpartról' },
  morcos: { f0: 98, tempo: 4.2, iv: 0.12, nev: 'Morcos Öreg' },
  hallgato: { f0: 178, tempo: 5.2, iv: 0.32, nev: 'Betelefonáló', telefon: true },
  reklam: { f0: 150, tempo: 7.2, iv: 0.30, nev: 'Reklám' },
  reklam2:{ f0: 230, tempo: 6.6, iv: 0.25, nev: 'Reklám' },
};

const E_MINTAK = [
  {
    id: 'szilvas', nev: 'Szilvás FM', frekvencia: '96,6', szlogen: 'a hang, amitől a sógor is táncol',
    stilus: 'mulatos', djHang: 'kolomper',
    musor: ['jingle', 'dal', 'dj', 'dal', 'reklam', 'reklam', 'telefon', 'dal', 'kisbiro', 'dj', 'hir', 'dal', 'dj', 'reklam'],
    jingle: 'Szilvás FM, kilencvenhat-hat! Ha szól, valaki már főz.',
    dj: [
      'Jó reggelt, Nyírség! Itt DJ Kolompér, és ha a szomszéd megint füstöl, az nem gyár, az kultúra.',
      'Ez volt a kívánságműsor. Kérte a Felvégről Marika, aki üzeni a férjének, hogy a garázsban lévő „szódavíz” nem szódavíz, és ő tudja.',
      'Megjött a nyár, és vele a darazsak. A darázs is cefrét keres, csak neki nem kell engedély.',
      'Hírek után jön a hangulat, a hangulat után jön a hányás. Ez a lakodalom rendje, ezt nem én találtam ki.',
      'Üdvözlöm a hivatalt, ha hallgat: mi itt csak zenélünk. Szilvát meg csak úgy eszünk. Nyersen. Mind a négy mázsát.',
    ],
    reklam: [
      { hang: 'reklam', szoveg: 'Cefre-Mester háromezer! Az erjesztővödör, ami nem kérdez, és nem is mesél. Most két fedővel, ha az egyiket elviszik.' },
      { hang: 'reklam2', szoveg: 'Gyanútlan Kft. kamerás kapucsengő: tudja meg előbb, hogy a sógor csönget, vagy a pénzügyőr. A sógornak nyisson. Néha.' },
      { hang: 'reklam2', szoveg: 'Szőlőhegyi présház eladó! Kilátás mindenre, a rendőrség kilátása semmire. Érdeklődni a pincében, este, halkan.' },
    ],
    hir: [
      'Időjárás: holnap meleg, este hűvösebb, éjjel valaki megint főz a Szőlőhegyen. Jó szelet!',
    ],
    reakciok: {
      // élő világ (TERV-v7 5. pont): a játékos saját üldözései, körözése
      uldozes: [
        'Útinfó, testvérek: {hely} felé szirénázik a fehér autó, valaki nagyon siet. Siess, sógor, siess, a DJ veled van!',
        'Megy a hajsza {hely} környékén! Aki most hallgat minket a kormány mögül: a kanyarban fékezz, ne a pálinkán spórolj.',
      ],
      lerazta: [
        'Na, ezt lerázták! A fehér autó ott áll {hely} mellett, és nézi a térképet. Ez a dal neked szól, akárki vagy!',
      ],
      elfogtak: [
        'Rossz hír {hely} felől: elkaptak valakit. Egy perc néma csend a csomagtartóért. Na jó, fél perc.',
      ],
      korozes: [
        'Két autó, útzár a falu végén: ma valakit nagyon keresnek. Ha ismered, ne mondd meg, ha te vagy az, ne hallgass minket, vezess!',
      ],
      hazkutatas: [
        'A hivatal házkutatást rendelt egy tanyára. Ha ma este üres a kamra, az véletlen, hallod? Véletlen!',
      ],
      nagyEladas: [
        'Hú, valaki ma nagyon jól keresett {hely} környékén: {osszeg} forint! Testvér, ha hallasz, a Sörsátor felé is gurulhatnál.',
      ],
      igazoltatas: [
        'Útinfó: igazoltatnak az úton. Ha a csomagtartóban „vízvezeték-szerelő szerszám” van, az legyen vízvezeték-szerelő szerszám.',
      ],
      rang: [
        'Gratulálunk annak, aki ma feljebb lépett a ranglétrán: {rang}! A Szilvás FM büszke rád, és vár a stúdióban egy üveggel.',
      ],
      jaror: [
        'Hallottuk, hogy indul a járőr. Ez csak egy hír, ne vegye senki személyesnek, és a kéményt se.',
      ],
    },
  },
  {
    id: 'haza', nev: 'Haza Hangja', frekvencia: '88,0', szlogen: 'kistérségi közszolgálati adó – a mindig jó hírek rádiója',
    stilus: 'himnusz', djHang: 'ilona',
    musor: ['jingle', 'hir', 'dal', 'reklam', 'dj', 'dal', 'hir', 'reklam', 'dal', 'dj'],
    jingle: 'Haza Hangja. Közszolgálat. Amit hall, az igaz, mert mi mondjuk.',
    dj: [
      'Jó napot kívánok, a Haza Hangját hallják. Ma is minden rendben van. Ha önnél nincs rendben, az az ön hibája.',
      'Hallgatói levél érkezett: „Miért nincs orvos a faluban?” Kedves hallgatónk, van kilátó. A kilátóból jól látszik, hogy orvos nincs.',
      'A következő műsorszámot a Kistérségi Fejlesztési Tanács ajánlja. A tanács elnöke a tanács elnökét javasolta, és a döntés egyhangú volt.',
      'Felhívjuk a figyelmet, hogy az otthoni pálinkafőzés szabályozott tevékenység. A szabályozás négyszázhuszonhat oldal. Kérjük, főzés előtt olvassák el, főzés után nem fogják tudni.',
      'Egy hallgatónk azt kérdezi, mi lett a tavalyi uniós pénzzel. A válasz: pályázat. A pályázat eredménye: újabb pályázat. Ez a fenntarthatóság.',
      'A sajtószabadság nálunk teljes. Ezt a mondatot jóváhagyta a sajtóiroda, a sajtóiroda vezetője, és a vezető [sípszó] sógora.',
    ],
    reklam: [
      { hang: 'reklam2', szoveg: 'Nemzeti Kilátó Program: kétszáztizennégy kilátó, ahonnan a semmi még soha nem volt ilyen szép. Látogassa meg! Nyitva a pályázati ciklus végéig.' },
      { hang: 'reklam', szoveg: 'Pályázatíró Bt.: mi megírjuk, ön aláírja, a sógor megnyeri. Uniós forrásból, hazai lelkesedéssel.' },
    ],
    hir: [
      'A hivatal közleménye szerint a [sípszó] tűzifa-ellopások száma nulla. Az erdő területe szintén közelít a nullához; a két adat között nincs összefüggés.',
      'Időjárás: a mai napra kedvező időt rendeltünk el. Az esetleges esőért a hivatal nem vállal felelősséget, az ellenzéki felhőket figyeljük.',
    ],
    reakciok: {
      uldozes: [
        'Közlekedési hír: a hatóság {hely} térségében rendkívül sikeres, nagy sebességű közúti beszélgetést kezdeményezett egy állampolgárral.',
        'A rend {hely} közelében szirénával is gondoskodik a nyugalomról. Kérjük, a nyugalmat ne zavarja, és húzódjon le.',
      ],
      lerazta: [
        'A {hely} térségében zajló akció sikeresen véget ért. A gyanúsított nincs meg, ami bizonyítja, hogy a kistérségben nincs gyanúsított.',
      ],
      elfogtak: [
        'Eredmény: {hely} közelében a hatóság egy pálinkát és egy állampolgárt is biztonságba helyezett. A pálinka jól van.',
      ],
      korozes: [
        'Rendkívüli közlemény: a hatóság fokozott körözést rendelt el. A falu kijáratánál a közlekedés egy autóval csökken, a biztonság eggyel nő.',
      ],
      hazkutatas: [
        'A hivatal házkutatást rendelt el egy tanyán. A házkutatás nem büntetés, hanem udvarias látogatás, előre bejelentve, rögtön utána.',
      ],
      razzia: [
        'Rendkívüli közlemény. A hatóság a {hely} térségében átfogó, sikeres akciót indított a nemzeti pálinkabiztonság érdekében. Az akció sikeres, még mielőtt véget ért volna.',
      ],
      razziaUres: [
        'A {hely} térségében tartott ellenőrzés bizonyította: a kistérségben nincs illegális főzés. Ezt a hivatal kilencvennegyedszer bizonyította idén.',
      ],
      nagyEladas: [
        'Örömhír: a kistérség gazdasága egy délután alatt {osszeg} forinttal nőtt. A hivatal büszke a teljesítményre, és már keresi, kié.',
      ],
      igazoltatas: [
        'Közlekedési hírek: a rendőrség fokozott ellenőrzést tart. A fokozott ellenőrzés a nyugodt hétköznapok záloga. Kérjük, a [sípszó] csomagtartót ne nyissa ki magától.',
      ],
      rang: [
        'Egy helyi vállalkozó új szintre lépett: {rang}. A hivatal gratulál, és ezzel egy időben megnyitotta az adóellenőrzést. Gratulálunk!',
      ],
      jaror: [
        'A rend éber. A járőr úton van. Önnek nincs miért aggódnia, hacsak nincs miért aggódnia.',
      ],
    },
  },
  {
    id: 'tulpart', nev: 'Rádió Túlpart', frekvencia: '104,2', szlogen: 'szól a határ mindkét oldalán – amíg van térerő',
    stilus: 'csardas', djHang: 'miska',
    musor: ['jingle', 'dal', 'dj', 'reklam', 'dal', 'hir', 'dal', 'dj', 'reklam', 'dal'],
    jingle: 'Rádió Túlpart, száznégy-kettő! Mi hallunk titeket, ti hall… recseg?',
    dj: [
      'Szervusztok, itt Miska a Túlpartról! Odaát most fél tizenkettő, nálunk is fél tizenkettő, csak a sorban még tegnap van.',
      'A határon ma négy óra a várakozás. Aki a sorban áll, üdvözlöm: hallgassatok minket, ez a legrövidebb műsorunk, ami hosszabb, mint a sor.',
      'Üzenem a vámosnak a hármas sávban: Laci, a pótkerékben levegő van. Csak sok. És sűrű.',
      'Egy hallgató kérdezi, melyik ország ünnepnapja van ma. Mindkettőé, mert mindkét oldalon zárva a posta.',
      'Ha akadozik az adás, az nem a rádió hibája. A térerő is áll a sorban, a vámnál.',
      'Kérdezték, miért olyan drága odaát a cigaretta. Mondom, nem drága, csak a vámos is dohányzik, és neki is ki kell jönnie valamiből.',
    ],
    reklam: [
      { hang: 'reklam2', szoveg: 'Határ Menti Valutaváltó: az árfolyam óránként változik, a hangulat állandó. Nyitva, amíg a sor tart. Tehát mindig.' },
    ],
    hir: [
      'Hírek a Túlpartról. A határátkelőn bevezették az elektronikus sorszámot. A sorszámért is sorba kell állni.',
      'A két polgármester ismét egyeztetett a közös kerékpárútról. A kerékpárút a határig ér mindkét oldalon, csak nem ugyanott.',
      'Gazdasági hírek: a csempészet idén is a régió legmegbízhatóbb ágazata. Hivatalos statisztika nincs, de mindenki tudja a számot.',
    ],
    reakciok: {
      uldozes: [
        'Ide is hallatszik a sziréna {hely} felől. Nálunk ilyenkor mindenki hirtelen elfelejti, merre van a határ.',
        'Üzenet annak, akit most kergetnek {hely} környékén: a pótkerék nem bizonyíték, amíg nem nyitják ki.',
      ],
      lerazta: [
        'Lerázta! A túloldalon tapsolnak, a vámos is, de csak belül.',
      ],
      elfogtak: [
        'Elkapták {hely} mellett. Odaát már tudják, mennyi volt nála, ott mindig előbb tudják.',
      ],
      korozes: [
        'Útzár a falu végén, két kék fény az úton. Mi ezt úgy hívjuk: forgalmas kedd.',
      ],
      hazkutatas: [
        'Házkutatás egy tanyán. Tanács a túloldalról: a pince ajtaja elé tegyetek egy kecskét. Senki nem mer elmenni egy kecske mellett.',
      ],
      razzia: [
        'Hallottuk ám ide is: {hely} felé nagy a mozgás, kék fényekkel. Nálunk ilyenkor mindenki hirtelen sok almát vesz.',
      ],
      razziaTalalt: [
        'Rossz hír a túloldalról: {liter} liter elveszett. Odaát a hatóság ünnepel, itt a vámos szomorú, mert ő nem kapott belőle.',
      ],
      razziaUres: [
        'A túloldalon üres kézzel ment haza a hatóság. Nálunk ezt úgy hívják: szerencsés kedd.',
      ],
      nagyEladas: [
        'A határon túlra is elhallatszott: valaki {osszeg} forintot csinált egy nap alatt. A vámos már számolja, hány karton cigarettának felel ez meg.',
      ],
      igazoltatas: [
        'Ellenőrzés van az úton! A papírokat tartsátok kéznél, a pótkereket meg tartsátok távol.',
      ],
      rang: [
        'Odaát valaki feljebb jutott: {rang}. Ide is szólj, ha kell egy jó pótkerék!',
      ],
      jaror: [
        'A járőr kocsija épp elment előttünk. Lassan ment, mert ő is a sorban áll.',
      ],
    },
  },
  {
    id: 'tarlo', nev: 'Tarló Rádió', frekvencia: '91,3', szlogen: 'kopott hang, poros határ, semmi értelme',
    stilus: 'csardas', djHang: 'morcos',
    musor: ['jingle', 'dal', 'dj', 'dal', 'reklam', 'dal', 'hir', 'dal', 'dj', 'dal'],
    jingle: 'Tarló Rádió, kilencvenegy-három. Szól. Ennyi.',
    dj: [
      'Itt a Morcos Öreg. Nem kértem, hogy hallgassatok, de ha már itt vagytok, ne zörögjetek.',
      'Kint harminc fok, bent harmincegy. A ventilátor is csak forgatja a meleget, mint a polgi a pénzt.',
      'Egy hallgató kérdezi, miért nincs hírünk az időjárásról. Nézz ki az ablakon, fiam. Ingyen van.',
      'Az előző dalért elnézést nem kérek. A következőért se.',
      'Azt mondják, a rádió összeköt. Engem a kerítéshez köt, mert a kábel rövid.',
      'Reggel óta egy autó ment el a ház előtt. Kétszer. Ugyanaz. Eltévedt, vagy szeret.',
    ],
    reklam: [
      { hang: 'reklam', szoveg: 'Tarló Gumiszerviz: foltozunk, pumpálunk, és nem kérdezzük, mi volt a csomagtartóban. Nyitva, ha nyitva.' },
      { hang: 'reklam2', szoveg: 'Tücsök Presszó: hideg sör, meleg pogácsa, langyos társaság. Hétfőn zárva, kedden is, ha a Gizi beteg.' },
    ],
    hir: [
      'Hírek. A határban megint láttak egy traktort. Azóta is megy. Ennyi a hír.',
      'A tanyák felől babgulyás-szag érkezik, a meteorológia szerint estére erősödik.',
      'Elveszett egy papucs. Barna. A tulajdonos szerint a lábán volt, amikor elveszett.',
    ],
    reakciok: {
      uldozes: [
        'Na. Szirénáznak {hely} felé. Valaki megint sietett. Én sosem sietek, engem még sosem kergettek.',
        'Hallom a szirénát {hely} környékén. Aki fut: a kukoricásban nem keres senki, mert ott a szúnyog is fegyveres.',
      ],
      lerazta: ['Elhallgatott a sziréna. Vagy lerázták őket, vagy elfogyott a benzin. Mindkettő szép.'],
      elfogtak: ['Elkapták {hely} mellett. Na. Megmondtam, hogy ne siessen.'],
      korozes: ['Két kék fény az úton, útzár a falu végén. Ma senki nem megy sehova. Én eddig se mentem.'],
      hazkutatas: ['Házkutatás egy tanyán. Tanács: a pincébe tegyetek egy büdös zoknit. Az elriaszt mindenkit. Engem is.'],
      razzia: ['Mozgás van {hely} felé, kék fényekkel. Én ilyenkor lehalkítom a rádiót. Most nem, mert én vagyok a rádió.'],
      razziaTalalt: ['{liter} liter odaveszett. Gyászoljunk egy percet. ...Na, elég volt.'],
      razziaUres: ['A hatóság üres kézzel ment haza. Ritka szép nap ez.'],
      nagyEladas: ['Valaki {osszeg} forintot keresett ma. Én ennyiért egy évig nem szólnék senkihez. Így se szólok.'],
      igazoltatas: ['Igazoltatás az úton. Papírt elő, száj be, és ne kínáld meg a rendőrt pálinkával. Vagy igen. Rajtad áll.'],
      rang: ['Feljebb jutott valaki: {rang}. Gratulálok. Most már neked is lehet morcos rádiód.'],
      jaror: ['Elment előttem a járőr. Integettem. Nem integetett vissza. Morcos egy népség.'],
    },
  },
];

const unio = (f = [], e = []) => [...f, ...e];
/** Az állomások: F (elsődleges) + E mintái. A jingle lista (váltakozik). */
export const ALLOMASOK = E_MINTAK.map(e => {
  const f = F_TARTALOM[e.id] || {};
  const reakciok = { ...e.reakciok };
  for (const [k, v] of Object.entries(f.reakciok || {})) reakciok[k] = unio(v, e.reakciok[k]);
  return {
    ...e,
    jingle: unio(f.jingle, [e.jingle]).filter((x, i, a) => a.indexOf(x) === i),
    dj: unio(f.dj, e.dj), reklam: unio(f.reklam, e.reklam), hir: unio(f.hir, e.hir), reakciok,
    kuldetes: f.kuldetes || {}, kisbiro: f.kisbiro || [], telefon: f.telefon || [],
  };
});

/**
 * A dalok. A szöveg és a Suno-stílusprompt a zene/suno/<id>.md fájlban van.
 * tragar: true = Családbarát módban kimarad.
 * fajl: null = még nincs meghallgatott, jóváhagyott Suno-felvétel → a rádió helyőrző dallamot játszik.
 * A tulajdonos fülpróbája után ide kerül a fájl: 'audio/dalok/<id>.mp3'.
 */
export const DALOK = [
  { id: 'hajnali-cefre',      cim: 'Hajnali cefre',              eloado: 'Cefre Band',          allomas: 'szilvas', tempo: 138, hang: 62, moll: false, fajl: null },
  { id: 'penzugyor-is-ember', cim: 'A pénzügyőr is ember',       eloado: 'Kolompér és a Szilvák',  allomas: 'szilvas', tempo: 146, hang: 65, moll: false, fajl: null },
  { id: 'otven-fok',          cim: 'Ötven fok a lelkem',         eloado: 'Hajnali Duó',         allomas: 'szilvas', tempo: 112, hang: 57, moll: true,  fajl: null },
  { id: 'sogor-palyazat',     cim: 'Sógorom nyerte a pályázatot', eloado: 'Cefre Band',         allomas: 'szilvas', tempo: 150, hang: 60, moll: false, fajl: null },
  { id: 'kilato-a-semmire',   cim: 'Kilátó a semmire',           eloado: 'Kistérségi Díszkórus', allomas: 'haza',   tempo: 72,  hang: 58, moll: false, fajl: null },
  { id: 'boldogsagindex',     cim: 'Száztizenkét százalék',      eloado: 'A Hivatal Fúvósai',   allomas: 'haza',    tempo: 104, hang: 63, moll: false, fajl: null },
  { id: 'potkerek-csardas',   cim: 'Pótkerék-csárdás',           eloado: 'Pótkerék Banda',      allomas: 'tulpart', tempo: 164, hang: 57, moll: true,  fajl: null },
  { id: 'nincs-terero',             cim: 'Nincs térerő',               eloado: 'Térerő Trió',         allomas: 'tulpart', tempo: 128, hang: 64, moll: true,  fajl: null },
  { id: 'viszket-a-tokom',    cim: 'Viszket a tököm',            eloado: 'Morcos Öreg és a Kasza', allomas: 'tarlo', tempo: 104, hang: 57, moll: false, tragar: true, fajl: 'audio/dalok/viszket-a-tokom.mp3' },
  { id: 'hol-a-papucsom',     cim: 'Hol a papucsom',             eloado: 'Morcos Öreg és a Kasza', allomas: 'tarlo', tempo: 112, hang: 53, moll: false, tragar: true, fajl: 'audio/dalok/hol-a-papucsom.mp3' },
  { id: 'fingok-a-traktoron', cim: 'Fingok a traktoron',         eloado: 'Morcos Öreg és a Kasza', allomas: 'tarlo', tempo: 96,  hang: 55, moll: false, tragar: true, fajl: 'audio/dalok/fingok-a-traktoron.mp3' },
  { id: 'legy-a-sorben',      cim: 'Légy a sörben',              eloado: 'Diófa Duó',              allomas: 'tarlo', tempo: 70,  hang: 51, moll: false, tragar: true, fajl: 'audio/dalok/legy-a-sorben.mp3' },
];

// ───────────────────────── szinkron (2026-11-28): a kimondott sorok és a helyőrzők változatai ─────────────────────────
// A rádió beszéde előre generált fájl (js/beszed.js, tools/hang_tts.py). A kulcs a KIÍRT sor, ezért a helyőrzős sor
// minden kitöltése külön fájl. A szám-helyőrzőt a rádió kerek értékre igazítja (a bemondó is kerekít), így véges
// sok változat van; a felirat ugyanazt a kerek számot írja, amit a hang mond.

export const tisztit = sz => sz.replace(/\[trágár\]\s*/g, '');
/** A kiírt és kimondott alak (a kulcs ebből készül): trim, nagy kezdőbetű. */
export const radioKimond = s => { s = String(s).trim(); return s.charAt(0).toUpperCase() + s.slice(1); };

const OSSZEG = [40000, 50000, 75000, 100000, 150000, 200000, 300000, 500000, 1000000];
const OSSZEG_KEVES = [50000, 100000, 200000, 500000];          // ha a sorban {hely} is van (a változatszám szorzódik)
const LITER = [5, 10, 20, 30, 50, 100];
const LITER_KEVES = [10, 20, 50, 100];
export const RADIO_RANGOK = ['Kontár', 'Főzőlegény', 'Üstmester', 'Pálinkabáró', 'Kisüsti Király'];   // data/tartalom.js RANGOK
const legkozelebb = (L, x) => L.reduce((a, b) => (Math.abs(Math.log(b / x)) < Math.abs(Math.log(a / x)) ? b : a));
const ezres = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const szorRag = n => ({ 1: 'szer', 2: 'szer', 3: 'szor', 4: 'szer', 5: 'ször', 6: 'szor', 7: 'szer', 8: 'szor', 9: 'szer' })[n % 10] || 'szor';

/** Az esemény nyers adatából a rádió kerek, kimondható értékei (a kitöltés ezekkel megy). */
export function radioKerekit(adat, sablon = '') {
  const o = { ...adat }, hely = /\{hely\}/.test(sablon);
  if (typeof o.osszeg === 'number' || /^\d[\d\s .]*$/.test(String(o.osszeg ?? ''))) {
    const n = Number(String(o.osszeg).replace(/\D/g, '')); if (n > 0) o.osszeg = ezres(legkozelebb(hely ? OSSZEG_KEVES : OSSZEG, n));
  }
  if (typeof o.liter === 'number' && o.liter > 0) o.liter = legkozelebb(hely ? LITER_KEVES : LITER, o.liter);
  if (typeof o.db === 'number') o.db = Math.max(3, Math.min(9, Math.round(o.db)));
  if (typeof o.rang === 'string') { const r = RADIO_RANGOK.find(x => o.rang.startsWith(x)); o.rang = r || o.rang; }
  return o;
}
/** A nyers (tisztított) sablon kitöltése: ugyanez fut a játékban és a hang-kigyűjtőben. */
export function radioKitolt(nyers, adat) {
  const a = radioKerekit(adat, nyers);
  const s = tisztit(nyers).replace(/\{db\}-szor/g, () => `${a.db}-${szorRag(a.db)}`).replace(/\{(\w+)\}/g, (_, k) => a[k] ?? '');
  return radioKimond(s);
}
/** Egy sablon összes kimondható változata (a kigyűjtőnek). */
export function radioValtozatok(nyers) {
  const kell = new Set([...nyers.matchAll(/\{(\w+)\}/g)].map(m => m[1]));
  if (!kell.size) return [radioKimond(tisztit(nyers))];
  const hely = kell.has('hely');
  const ertekek = {
    hely: [...Object.values(REGIO_NEV), 'a környék'],
    osszeg: hely ? OSSZEG_KEVES : OSSZEG, liter: [...(hely ? LITER_KEVES : LITER), 'jó pár'],
    db: [3, 4, 5, 6, 7, 8, 9], rang: RADIO_RANGOK, nap: ['vasárnap', 'hétfő', 'kedd', 'szerda', 'csütörtök', 'péntek', 'szombat'],
  };
  let kombok = [{}];
  for (const k of kell) kombok = kombok.flatMap(o => (ertekek[k] || ['']).map(v => ({ ...o, [k]: v })));
  return [...new Set(kombok.map(o => radioKitolt(nyers, o)))];
}
/** Egy állomás minden kimondott sablonja: {hang, szoveg (nyers), forras}. */
export function radioReszek(a) {
  const ki = [], t = (hang, s, forras) => { if (typeof s === 'string' && s.trim()) ki.push({ hang, szoveg: s, forras }); };
  (a.jingle || []).forEach((s, i) => t(a.djHang, s, 'jingle.' + i));
  for (const k of ['dj', 'hir', 'kisbiro']) (a[k] || []).forEach((s, i) => t(a.djHang, typeof s === 'string' ? s : s.szoveg, `${k}.${i}`));
  (a.reklam || []).forEach((r, i) => t(r.hang, r.szoveg, 'reklam.' + i));
  (a.telefon || []).forEach((f, i) => f.forEach(([h, s], j) => t(h === 'dj' ? a.djHang : 'hallgato', s, `telefon.${i}.${j}`)));
  for (const [k, l] of Object.entries(a.reakciok || {})) (l || []).forEach((s, i) => t(a.djHang, typeof s === 'string' ? s : s.szoveg, `reakcio.${k}.${i}`));
  for (const [k, s] of Object.entries(a.kuldetes || {})) t(a.djHang, typeof s === 'string' ? s : s?.szoveg, 'kuldetes.' + k);
  return ki;
}
