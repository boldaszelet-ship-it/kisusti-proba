// Kisüsti — beszélő NPC-k és mellékküldetések (egy forrás: minden sor, minden szabály itt).
// A sim (sim/mellek.js) csak a MELLEK-et olvassa: a küldetés fázisai és az akciók feltétele/hatása deklaratív.
// A kliens (js/beszelok.js) a BESZELOK-et: figura, hely napszak szerint, hang, párbeszéd-fa, odaszólások.
// Hangnem: 18+, nyers, szatirikus; céltábla a hivatal, a pályázati ipar, a kiskirály-rokonság, a pálinka.
// Minden szereplő kitalált (SZEREPLOK_V5 a data/tortenet.js-ben, Böske néni új); valós személy, párt, etnikum, vallás nincs.

// ------------------------------------------------------------------------------------------------ mellékküldetések
// fazis: 'nincs' → … → 'kesz'. akcio: { kell: {fazis, palinka (l), kp (Ft), napszak?}, ad: {kp, xp, gyanu: {regio: Δ}},
//   uj (az új fázis), flag: {kulcs: érték} (a világ ebből rajzolja a következményt), msg (napló), sms: [kitől, név, szöveg] }
export const MELLEK = {
  m_matrica: {
    cim: 'Kiváló Bio Matrica', npc: 'arpi', regio: 'felveg',
    leiras: 'Árpi mézét megbírságolták: a gyorsteszt nem talált rajta „Kiváló Bio” matricát, a jegyzőkönyvbe pedig „ismeretlen eredetű virágpor” került.',
    celok: { matrica: 'Szerezz „Kiváló Bio” matricát Vivitől (a piactéren).', visz: 'Vidd a matricát Árpinak a Felvégre.' },
    akciok: {
      elfogad: { kell: { fazis: 'nincs' }, uj: 'matrica' },
      vesz_kp: { kell: { fazis: 'matrica', kp: 8000 }, uj: 'visz', msg: 'Vivi: egy ív „Kiváló Bio” matrica, 8000 Ft „ügyintézési díj”.' },
      vesz_palinka: { kell: { fazis: 'matrica', palinka: 0.5 }, uj: 'visz', msg: 'Vivi: egy ív matrica fél liter „szakmai konzultációért”.' },
      atad: { kell: { fazis: 'visz' }, uj: 'kesz', ad: { kp: 15000, xp: 35 }, flag: { mezStand: true },
        msg: 'Árpi méze matricával: Kiváló Bio oklevél, 30 000 Ft díj, a felét neked adta.',
        sms: ['arpi', 'Árpi (méhész)', 'A Kamilla oklevelet adott a mézre. Ugyanarra, amit múlt héten megbírságolt. Kint a stand, gyere, kóstold meg.'] },
    },
  },
  m_kozhir: {
    cim: 'Közhírré tétetik, rekedten', npc: 'jeno', regio: 'falu',
    leiras: 'Jenő bácsinak ötszázszor kell kidobolnia a hirdetményt, mert ennyi van a pályázatban. A szöveg még nem jött meg a Hivataltól, a hangja viszont már elment.',
    celok: { torok: 'Vigyél Jenő bácsinak fél liter „hangszalag-kezelést”.', szoveg: 'Döntsd el, mi kerüljön a hirdetménybe.' },
    akciok: {
      elfogad: { kell: { fazis: 'nincs' }, uj: 'torok' },
      gyogyit: { kell: { fazis: 'torok', palinka: 0.5 }, uj: 'szoveg' },
      sz_nincs: { kell: { fazis: 'szoveg' }, uj: 'kesz', ad: { xp: 30, gyanu: { falu: -15, tanya: -10 } }, flag: { hirdetmeny: 'nincs' },
        msg: 'A hirdetmény szerint a Fekete-tanyán pálinka nincs. Ötszázszor kidobolva ez már hivatalos.' },
      sz_kostolo: { kell: { fazis: 'szoveg' }, uj: 'kesz', ad: { xp: 40, kp: 12000, gyanu: { falu: 12 } }, flag: { hirdetmeny: 'kostolo' },
        msg: 'A hirdetmény a fél falut kóstolóra hívta. A perselyben 12 000 Ft gyűlt össze. A pénzügyőr is elolvasta.' },
      sz_sogor: { kell: { fazis: 'szoveg' }, uj: 'kesz', ad: { xp: 25 }, flag: { hirdetmeny: 'sogor' },
        msg: 'A hirdetmény szerint a kidobolás pénzét a sógor cége kapta, a dobos ingyen dolgozik. Ez legalább igaz.',
        sms: ['polgi', 'Kerekes Ádám (polgármester)', 'Láttam a hirdetményt. Nem vicces. Bianka szerint nagyon is, már 40 ezer megtekintés. Szóval mégis vicces.'] },
    },
  },
  m_katyu: {
    cim: 'A kátyú, amit három éve mérnek', npc: 'boske', regio: 'falu',
    leiras: 'A falu bejáratánál a kátyúról kátyúfelmérési pályázat készült. Háromszor. Betömni nem volt keret.',
    celok: { dontes: 'Tömd be a kátyút (15 000 Ft aszfalt), vagy ültessetek bele virágot (fél liter a brigádnak).' },
    akciok: {
      elfogad: { kell: { fazis: 'nincs' }, uj: 'dontes' },
      aszfalt: { kell: { fazis: 'dontes', kp: 15000 }, uj: 'kesz', ad: { xp: 30, gyanu: { falu: -5 } }, flag: { katyu: 'aszfalt' },
        msg: 'A kátyú betömve, a te pénzedből. Másnapra tábla került mellé: „Megvalósította: Kerekes Ádám polgármester”.',
        sms: ['polgi', 'Kerekes Ádám (polgármester)', 'Ma átadtuk a felújított útszakaszt! Köszönöm a csapatnak. 🚧 #fejlődés #Kisüstfalva2030'] },
      virag: { kell: { fazis: 'dontes', palinka: 0.5 }, uj: 'kesz', ad: { xp: 40, kp: 5000 }, flag: { katyu: 'virag' },
        msg: 'A kátyúban muskátli nő. A megyei Virágos Falu versenyen III. díj, Böske néni a díj felét neked adta.' },
    },
  },
  m_kvota: {
    cim: 'Havi kvóta', npc: 'pocsai', regio: 'falu',
    leiras: 'Pocsai törzsőrmesternek a hónap végéig még egy elkövető kell a statisztikába. Bárki jó, aki nem a sógor.',
    celok: { dontes: 'Adj Pocsainak egy elkövetőt: a kakast (fél liter a jegyzőkönyvhöz), vagy saját magadat (5000 Ft bírság).' },
    akciok: {
      elfogad: { kell: { fazis: 'nincs' }, uj: 'dontes' },
      kakas: { kell: { fazis: 'dontes', palinka: 0.5 }, uj: 'kesz', ad: { xp: 35, gyanu: { falu: -20, tanya: -15 } }, flag: { kvota: 'kakas' },
        msg: 'A jegyzőkönyv szerint az elkövető a szomszéd kakasa, rendszeres hajnali csendháborítás. Őrizetbe vették.' },
      birsag: { kell: { fazis: 'dontes', kp: 5000 }, uj: 'kesz', ad: { xp: 20, gyanu: { falu: -10 } }, flag: { kvota: 'birsag' },
        msg: 'Megbírságoltak gyalogos gyorshajtásért. A kvóta megvan, a falu gyanúja lejjebb ment: „rendes gyerek, fizet”.' },
    },
  },
  m_ajanlat: {
    cim: 'Három független ajánlat', npc: 'vivi', regio: 'falu',
    leiras: 'A pályázathoz három független árajánlat kell. Kettő már megvan: a sógor két cégétől. A harmadik te leszel.',
    celok: { pecset: 'Vidd az ajánlatot Erzsihez, a kisvárosi könyvelőhöz, pecsétért (ügyfélfogadás 8–16).', vissza: 'Vidd vissza a lepecsételt ajánlatot Vivinek.' },
    akciok: {
      elfogad: { kell: { fazis: 'nincs' }, uj: 'pecset' },
      pecsetel: { kell: { fazis: 'pecset', kp: 3000 }, uj: 'vissza', msg: 'Erzsi lepecsételte az ajánlatot. 3000 Ft, a könyvelésben: pogácsa.' },
      lead: { kell: { fazis: 'vissza' }, uj: 'kesz', ad: { kp: 25000, xp: 45, gyanu: { falu: 5 } }, flag: { pihenopark: true },
        msg: 'A pályázat nyert: 18,4 millió egy padra. A sikerdíjból 25 000 Ft a tiéd, mert „vesztes ajánlattevőként” sokat segítettél.' },
    },
  },
  m_reel: {
    cim: 'Autentikus tartalom', npc: 'bianka', regio: 'falu',
    leiras: 'Biankának a Polgi reeljéhez „autentikus vidéki tartalom” kell. Konkrétan egy üveg, ami nem bolti.',
    celok: { uveg: 'Adj Biankának fél liter pálinkát a reelhez. Te döntöd el, mi álljon a címkén.' },
    akciok: {
      elfogad: { kell: { fazis: 'nincs' }, uj: 'uveg' },
      cimkes: { kell: { fazis: 'uveg', palinka: 0.5 }, uj: 'kesz', ad: { kp: 20000, xp: 35, gyanu: { falu: 10 } }, flag: { reel: 'tanya' },
        msg: 'A reelben a Fekete-tanya üvege. 20 000 Ft „reklámszerződés”, és az óriásplakáton is a te címkéd áll.',
        sms: ['polgi', 'Kerekes Ádám (polgármester)', 'Hagyomány és innováció! 🍑 A helyi termelők a jövő. (A címkét Bianka nem vágta ki. Beszélünk.)'] },
      gyumolcsle: { kell: { fazis: 'uveg', palinka: 0.5 }, uj: 'kesz', ad: { xp: 30, gyanu: { falu: -8 } }, flag: { reel: 'gyumolcsle' },
        msg: 'A reelben „hagyományos kisüstfalvi gyümölcslé” szerepel. A plakáton a Polgi issza. Senki sem hiszi el, de mindenki megosztja.',
        sms: ['polgi', 'Kerekes Ádám (polgármester)', 'Reggel egy pohár helyi gyümölcslé 🍑 és indulhat a munka! #egészség #Kisüstfalva2030'] },
    },
  },
};

// ------------------------------------------------------------------------------------------------ szereplők
// spec: a szereplo.js leírása (kiosztas.js mezői). hang: TTS-hangmagasság (0–2), tempó, és a „motyogás” alapfrekvenciája.
// helyek: [{tol, ig (óra), node, d, el}] — az első illeszkedő; ha egyik sem, a szereplő épp nincs a faluban.
const H = { fekete: 0x231c18, barna: 0x4a3222, szoke: 0xb08d58, oszes: 0x8a8580, osz: 0xb9b5ae, feher: 0xdedbd4, voros: 0x8a3a1e };

export const BESZELOK = {
  jeno: {
    nev: 'Jenő bácsi', cim: 'a kisbíró', mellek: ['m_kozhir'],
    spec: { nem: 'f', kor: 'idos', alkat: 'pocakos', ruha: 'macko', haj: 'rovid', bajusz: 'konya', kalap: 'kalap', melleny: true, seed: 101,
      szinek: { haj: H.osz, felso: 0x5a4a36, melleny: 0x2a2a30, also: 0x3a3a40, kalap: 0x2a2826, kalap2: 0xa02a2a } },
    hang: { pitch: 0.7, rate: 0.92, alap: 120 },
    helyek: [{ tol: 7, ig: 18, node: 'falu_kp', d: 5.5, el: 9 }, { tol: 18, ig: 23, kocsma: true }],
    udv: {
      reggel: ['Közhírré tétetik: jó reggelt! Ezt is ki kell dobolnom, benne van a pályázatban.', 'Korán kelsz, fiam. Csak a kisbíró meg a pénzügyőr kel ilyenkor.'],
      nap: ['Közhírré tétetik! Ja, csak te vagy. Hallod-e, mondjad.', 'Na, a kis Gazsi. Nagyapád is mindig délben jött pletykáért.'],
      este: ['Este már nem dobolok, fiam. Este csak mesélek, azt is halkan.', 'A kocsmában a hír ingyen van. A fröccs nem.'],
      ejjel: ['Éjjel a kisbíró alszik. A hír nem.'],
    },
    megjegyzes: [
      { ha: c => c.gyanu('falu') > 60, sor: 'A fehér autó háromszor kerülte meg ma az óratornyot. Én a helyedben nem doboltatnám ki, merre laksz.' },
      { ha: c => c.f('hirdetmeny') === 'nincs', sor: 'Ötszázszor kidoboltam, hogy nálatok pálinka nincs. Mostanra én is elhiszem.' },
      { ha: c => c.f('hirdetmeny') === 'kostolo', sor: 'A kóstolóra a fél falu eljött. A másik fele is, csak titokban.' },
      { ha: c => c.f('hirdetmeny') === 'sogor', sor: 'A sógoros hirdetmény óta a Polgi nem köszön. Bianka viszont lájkolta.' },
      { ha: c => c.kp > 300000, sor: 'Hallom, jól megy. A faluban ezt úgy mondják: „a Gazsi unokája pályázott”.' },
    ],
    pletyka: [
      'A Polgi új kilátót épít. Arra a dombra, ahonnan csak a sógor telkét látni.',
      'A kultúrházban ma pályázati tájékoztató volt. Rajtam kívül csak a nyertesek jöttek el.',
      'Ernő, a pénzügyőr, harminc éve keresi nagyapád üstjét. Szerintem már nem is akarja megtalálni, csak keresni szeret.',
      'A dobom is pályázatból van. Kétszer annyiba került, mint egy dob, és csak félig szól.',
    ],
    kezd: c => ({ nincs: 'ajanl', torok: 'torok', szoveg: 'szoveg', kesz: 'kesz' })[c.q('m_kozhir')],
    fa: {
      ajanl: { sor: 'Fiam, baj van. Ötszázszor kell kidobolnom egy hirdetményt. A pénzt a sógor cége kapta, a dobolás rám maradt. A szöveg még nincs meg, a hangom viszont már elment.',
        opciok: [
          { szoveg: 'És mit tehetnék én?', ugrik: 'ajanl2' },
          { szoveg: 'Mi újság a faluban?', pletyka: true },
          { szoveg: 'Majd jövök.', vege: true },
        ] },
      ajanl2: { sor: 'Nagyapád mindig azt mondta: a torkot belülről kell fertőtleníteni. Hozz fél litert, de ne a boltit. Cserébe azt dobolom ki, amit te mondasz. A Hivatal szövege úgyse jön meg.',
        opciok: [
          { szoveg: 'Hozok fél litert.', akcio: 'elfogad', utana: 'elfogadva' },
          { szoveg: 'Ez megvesztegetésnek hangzik.', ugrik: 'vesztegetes' },
          { szoveg: 'Inkább nem.', vege: true },
        ] },
      vesztegetes: { sor: 'Dehogy, fiam. A megvesztegetés az, amikor a sógor kapja. Ez hagyományőrzés.', opciok: [{ szoveg: 'Jó, hozok.', akcio: 'elfogad', utana: 'elfogadva' }, { szoveg: 'Majd meglátom.', vege: true }] },
      elfogadva: { sor: 'Köszönöm, fiam. Addig jelekkel dobolok. A falu úgyis tudja, mit akarok mondani.', opciok: [{ szoveg: 'Viszlát, Jenő bácsi.', vege: true }] },
      torok: { sor: c => c.nalad >= 0.5 ? 'Hoztad a gyógyszert, fiam? Már a gondolatától is jobban szól a dob.' : 'Fél liter, fiam. Addig csak suttogva tudom közhírré tenni, hogy rekedt vagyok.',
        opciok: [
          { szoveg: 'Tessék, fél liter. Egészségére!', akcio: 'gyogyit', utana: 'szoveg' },
          { szoveg: 'Mi újság a faluban?', pletyka: true },
          { szoveg: 'Még nincs nálam.', vege: true },
        ] },
      szoveg: { sor: 'Áááh. Na, megjött a hangom. KÖZHÍRRÉ TÉTETIK! Na, mit doboljak ki ötszázszor?',
        opciok: [
          { szoveg: '„A Fekete-tanyán pálinka nincs.”', akcio: 'sz_nincs', utana: 'v_nincs' },
          { szoveg: '„Kóstoló a Fekete-tanyán szombaton, önkéntes adomány.”', akcio: 'sz_kostolo', utana: 'v_kostolo' },
          { szoveg: '„A kidobolás pénzét a sógor cége kapta. A dobos ingyen dolgozik.”', akcio: 'sz_sogor', utana: 'v_sogor' },
        ] },
      v_nincs: { sor: 'Okos, fiam. Amit ötszázszor kidobolnak, az hivatalos. Amit hivatalosan nincs, azt a pénzügyőr se keresi.', opciok: [{ szoveg: 'Köszönöm, Jenő bácsi.', vege: true }] },
      v_kostolo: { sor: 'Merész. A pénzügyőr is meghallja. De ő is szomjas ember, csak szolgálatban nem iszik.', opciok: [{ szoveg: 'Majd figyelek.', vege: true }] },
      v_sogor: { sor: 'Hehe. Ezt a Polgi nem fogja szeretni. De ez az egyetlen hirdetmény idén, ami igaz.', opciok: [{ szoveg: 'Doboljon hangosan!', vege: true }] },
      kesz: { sor: 'Közhírré tétetik: a hirdetmény kint van a táblán. Mind az ötszázat kidoboltam. A Hivatal szövege azóta is úton van.',
        opciok: [{ szoveg: 'Mi újság a faluban?', pletyka: true }, { szoveg: 'Viszlát.', vege: true }] },
    },
    oda: ['Közhírré tétetik… csak halkan.', 'Szervusz, fiam!', 'Nagyapád is erre járt mindig.'],
  },

  arpi: {
    nev: 'Árpi', cim: 'a méhész', mellek: ['m_matrica'],
    spec: { nem: 'f', kor: 'kozep', alkat: 'vekony', ruha: 'flanel', haj: 'rovid', bajusz: 'kefe', kalap: 'svajci', seed: 102,
      szinek: { haj: H.barna, felso: 0x8a6a2a, also: 0x4a4a3a, kalap: 0x5a4a2a } },
    hang: { pitch: 0.95, rate: 1.0, alap: 150 },
    helyek: [{ tol: 6, ig: 20, node: 'felveg_le', d: 5.5, el: 0 }],
    udv: {
      reggel: ['Reggel a méh dolgozik, a hivatal alszik. Én a méhekkel tartok.', 'Jó reggelt. Ha a Kamillával jössz, én itt se vagyok.'],
      nap: ['Na. Aszongyák, a mézem túl természetes. Ilyen is van.', 'Szia. Ne állj a kaptár elé, ma ideges a nép. Én is.'],
      este: ['Este hazaszállnak a méhek. Én meg a bírságot számolom, az nem száll sehova.'],
      ejjel: ['Éjjel a méh alszik.'],
    },
    megjegyzes: [
      { ha: c => c.f('mezStand'), sor: 'Matricával ugyanaz a méz kétszer annyiért megy. Én nem változtattam semmit, csak ragasztottam.' },
      { ha: c => c.gyanu('felveg') > 60, sor: 'Irénke a függöny mögül rólad kérdezett. Én mondtam, hogy méhész vagy. Nem hitte.' },
    ],
    pletyka: [
      'A Kamilla, az ellenőr, a bolti lekvárra oklevelet adott. Abban egy szem gyümölcs nincs, de a matrica gyönyörű.',
      'A kistérségben én vagyok az egyetlen becsületes termelő. Ezért nem megy.',
      'Az erdész, Zsolt, a fát úgy adja el, hogy közben ő őrzi. Ő a tolvaj is, meg a rendőr is. Nagyon hatékony.',
    ],
    kezd: c => ({ nincs: 'ajanl', matrica: 'var', visz: 'visz', kesz: 'kesz' })[c.q('m_matrica')],
    fa: {
      ajanl: { sor: 'Megbírságoltak. A Kamilla nem a mézet nézte, hanem az üveget: nincs rajta „Kiváló Bio” matrica. A jegyzőkönyvbe azt írta: ismeretlen eredetű virágpor. A mézben! Virágpor!',
        opciok: [
          { szoveg: 'Honnan lehet ilyen matricát szerezni?', ugrik: 'ajanl2' },
          { szoveg: 'Mi újság?', pletyka: true },
          { szoveg: 'Sajnálom, Árpi. Mennem kell.', vege: true },
        ] },
      ajanl2: { sor: 'A Vivi, a pályázatíró, a piactéren. Egy egész doboz van neki. Nekem nem ad, mert én becsületes vagyok, azt ő messziről kiszagolja.',
        opciok: [{ szoveg: 'Szerzek neked egyet.', akcio: 'elfogad', utana: 'elfogadva' }, { szoveg: 'Majd meglátom.', vege: true }] },
      elfogadva: { sor: 'Ha sikerül, a díj felét neked adom. Ha nem, adok egy üveg mézet. Matrica nélkül, sajnos.', opciok: [{ szoveg: 'Megyek Vivihez.', vege: true }] },
      var: { sor: 'Megvan már a matrica? A Vivi a piactéren áll, kosztümben, napszemüvegben. Nem lehet eltéveszteni, akkor se, ha akarod.',
        opciok: [{ szoveg: 'Mi újság?', pletyka: true }, { szoveg: 'Még nincs meg.', vege: true }] },
      visz: { sor: 'Az ott a matrica? Add ide, mielőtt meggondolom magam, és becsületes maradok.',
        opciok: [{ szoveg: 'Tessék, ragaszd fel.', akcio: 'atad', utana: 'koszi' }, { szoveg: 'Még nem adom oda.', vege: true }] },
      koszi: { sor: 'Felragasztottam. A Kamilla épp erre járt, ránézett az üvegre, és oklevelet adott. A mézbe bele se kóstolt. A díj fele a tiéd.', opciok: [{ szoveg: 'Gratulálok, Árpi.', vege: true }] },
      kesz: { sor: 'Kint a stand, nézd meg. Az oklevelet bekereteztem. Meg a bírságot is. Egymás mellett lógnak.',
        opciok: [{ szoveg: 'Mi újság?', pletyka: true }, { szoveg: 'Viszlát, Árpi.', vege: true }] },
    },
    oda: ['Ne állj a kaptár elé!', 'Szia.', 'Aszongyák, túl természetes.'],
  },

  vivi: {
    nev: 'Vivi', cim: 'a pályázatíró', mellek: ['m_matrica', 'm_ajanlat'],
    spec: { nem: 'n', kor: 'fiatal', alkat: 'vekony', ruha: 'kosztum', haj: 'hosszu', szemuveg: true, seed: 103,
      szinek: { haj: H.szoke, felso: 0xe8e4dc, ov: 0x2a2630 } },
    hang: { pitch: 1.3, rate: 1.15, alap: 240 },
    helyek: [{ tol: 9, ig: 19, node: 'falu_kp', d: 5.5, el: -14 }],
    udv: {
      reggel: ['Szia! Most nem érek rá, ma reggel három pályázatot nyertünk. Holnap írjuk meg őket.'],
      nap: ['Szia! Röviden: a projekt horizontális célja a fenntarthatóság. A vertikális célja az én sikerdíjam.', 'Hello. Vigyázz, ez a napszemüveg többe került, mint a kultúrház felújítása. Az is pályázatból volt.'],
      este: ['Este már csak elszámolást írok. Az a legkreatívabb műfaj.'],
      ejjel: ['…'],
    },
    megjegyzes: [
      { ha: c => c.f('pihenopark'), sor: 'A pihenőpark gyönyörű lett. Egy pad, de horizontálisan fenntartható.' },
      { ha: c => c.kp > 200000, sor: 'Ha fölös tőkéd van, tudok egy „vidékfejlesztési” kiírást. Neked csak a tábla költségét kell állnod.' },
    ],
    pletyka: [
      'A titok: a pályázatot nem a projektre írjuk, hanem a kiírásra. A projekt utána jön. Ha jön.',
      'A Polgi idén négy kilátót akar. Mondtam neki, hogy dombból csak egy van. Azt mondta, majd a pályázatból lesz.',
      'A sikerdíj azért sikerdíj, mert nekem mindig siker.',
    ],
    kezd: c => {
      const m = c.q('m_matrica'), a = c.q('m_ajanlat');
      if (m === 'matrica') return 'matrica';
      if (a === 'vissza') return 'lead';
      if (a === 'pecset') return 'pecset_var';
      if (a === 'nincs') return 'ajanl';
      return 'kesz';
    },
    fa: {
      matrica: { sor: 'Kiváló Bio matrica? Persze. Nálam a minőség nem a termékben van, hanem a matricában. Ügyintézési díj nyolcezer. Vagy szakmai konzultáció, fél liter.',
        opciok: [
          { szoveg: 'Kifizetem a nyolcezret.', akcio: 'vesz_kp', mellek: 'm_matrica', utana: 'matrica_ok' },
          { szoveg: 'Inkább konzultáljunk. Fél liter.', akcio: 'vesz_palinka', mellek: 'm_matrica', utana: 'matrica_ok' },
          { szoveg: 'Mi számít bionak?', ugrik: 'bio' },
          { szoveg: 'Majd visszajövök.', vege: true },
        ] },
      bio: { sor: 'Ami a kiírásnak megfelel. A kiírás szerint bio, amin rajta van, hogy bio. Körkörös gazdaság.', opciok: [{ szoveg: 'Értem. Azt hiszem.', ugrik: 'matrica' }] },
      matrica_ok: { sor: 'Tessék, egy egész ív. Azt csinálsz vele, amit akarsz, de ha a Kamilla kérdezi, nem tőlem van.', opciok: [{ szoveg: 'Köszönöm.', vege: true }] },
      ajanl: { sor: 'Figyelj, kéne egy szívesség. A pályázathoz három független ajánlat kell. Kettő megvan, a sógor két cégétől. A harmadik ajánlattevő te lennél.',
        opciok: [
          { szoveg: 'És mit kell tennem?', ugrik: 'ajanl2' },
          { szoveg: 'Mi újság?', pletyka: true },
          { szoveg: 'Nem érdekel.', vege: true },
        ] },
      ajanl2: { sor: 'Semmit. Drágább leszel, mint a sógor, és kikapsz. Csak egy pecsét kell rá, a kisvárosi könyvelőtől, Erzsitől. A sikerdíjból kapsz egy szeletet.',
        opciok: [
          { szoveg: 'Benne vagyok.', akcio: 'elfogad', mellek: 'm_ajanlat', utana: 'ajanl_ok' },
          { szoveg: 'Ez nem csalás?', ugrik: 'csalas' },
          { szoveg: 'Majd meglátom.', vege: true },
        ] },
      csalas: { sor: 'Csalás az, ami kiderül. Ez piackonzultáció. Van róla útmutató, harminckét oldal, azt is én írtam.', opciok: [{ szoveg: 'Jó, benne vagyok.', akcio: 'elfogad', mellek: 'm_ajanlat', utana: 'ajanl_ok' }, { szoveg: 'Inkább nem.', vege: true }] },
      ajanl_ok: { sor: 'Szuper. Erzsi a kisváros főterén, ügyfélfogadás nyolctól négyig. Ha nincs ott, akkor is nyolctól négyig.', opciok: [{ szoveg: 'Indulok.', vege: true }] },
      pecset_var: { sor: 'Megvan a pecsét? Erzsi a kisvárosi főtéren. Ne alkudj vele, a sógornak is ennyiért pecsétel.', opciok: [{ szoveg: 'Mi újság?', pletyka: true }, { szoveg: 'Még nincs meg.', vege: true }] },
      lead: { sor: 'Pecsét, aláírás, és drágább vagy, mint a sógor. Tökéletes vesztes ajánlat. Gratulálok, nyertél azzal, hogy vesztettél!',
        opciok: [{ szoveg: 'Hol a szeletem?', akcio: 'lead', mellek: 'm_ajanlat', utana: 'lead_ok' }] },
      lead_ok: { sor: 'Huszonötezer, borítékban. A pályázat 18,4 millió, egy padra. Nézd meg a piactér szélén, gyönyörű, és tábla is van mellette, nagyobb, mint a pad.', opciok: [{ szoveg: 'Köszönöm, Vivi.', vege: true }] },
      kesz: { sor: 'Most nincs nyitott kiírás. Ilyenkor a fenntartási időszakot tartom fenn: öt évig vigyázok, hogy a pad megmaradjon. Legalább a fotón.', opciok: [{ szoveg: 'Mi újság?', pletyka: true }, { szoveg: 'Szia, Vivi.', vege: true }] },
    },
    oda: ['Horizontális cél, vertikális díj.', 'Szia! Siker van.', 'Ezt még elszámoljuk.'],
  },

  boske: {
    nev: 'Böske néni', cim: 'a kátyú szomszédja', mellek: ['m_katyu'],
    spec: { nem: 'n', kor: 'idos', alkat: 'testes', ruha: 'otthonka', haj: 'konty', kendo: true, koteny: true, seed: 104,
      szinek: { haj: H.osz, felso: 0x7a5a8a, ov: 0x7a5a8a, kendo: 0x2a5a3a, koteny: 0xe6dccb } },
    hang: { pitch: 1.2, rate: 0.95, alap: 210 },
    helyek: [{ tol: 6, ig: 21, pos: [150, 24.5] }],
    udv: {
      reggel: ['Jó reggelt, aranyom! Ettél már valamit? Pesten biztos nem főz rád senki.'],
      nap: ['Gyere, aranyom, állj meg egy percre. A lábam már nem bírja, a szám még igen.', 'Na, a kis Gazsi! Nagyapád is mindig megállt itt egy szóra. Kettőre.'],
      este: ['Este már bent vagyok, aranyom, csak a kapuig jöttem ki. Megnézni, ki jár erre.'],
      ejjel: ['…'],
    },
    megjegyzes: [
      { ha: c => c.f('katyu') === 'aszfalt', sor: 'Betömted, és a Polgi kiírta a táblára, hogy ő volt. Én tudom, hogy te. Meg a fél falu. A másik felét nem érdekli.' },
      { ha: c => c.f('katyu') === 'virag', sor: 'A muskátli gyönyörűen nő. A brigád minden reggel meglocsolja. Belülről is.' },
    ],
    pletyka: [
      'Háromszor mérték fel a kátyút. Egyszer lézerrel, egyszer drónnal, egyszer a sógor ránézett.',
      'A postás, Piroska, a kátyú miatt már gyalog hozza a nyugdíjat. Azt mondja, így legalább biztonságban van.',
      'Az unokám azt mondja, a kátyúnak már saját oldala van az interneten. Több követője van, mint a polgármesternek.',
    ],
    kezd: c => ({ nincs: 'ajanl', dontes: 'dontes', kesz: 'kesz' })[c.q('m_katyu')],
    fa: {
      ajanl: { sor: 'Látod ezt a kátyút, aranyom? Három éve mérik. Készült róla kátyúfelmérési tanulmány, kátyúmegelőzési stratégia és egy kátyúapplikáció. Betömni nem volt keret.',
        opciok: [
          { szoveg: 'Segítek, Böske néni.', akcio: 'elfogad', utana: 'dontes' },
          { szoveg: 'Mi újság?', pletyka: true },
          { szoveg: 'Majd a hivatal megoldja.', ugrik: 'hivatal' },
        ] },
      hivatal: { sor: 'A hivatal? Aranyom, a hivatal megoldotta: felmérte. A megoldás az lenne, ha betömné, de az már nem az ő kiírásuk.', opciok: [{ szoveg: 'Jó, segítek.', akcio: 'elfogad', utana: 'dontes' }, { szoveg: 'Viszlát.', vege: true }] },
      dontes: { sor: 'Két út van, aranyom. Veszel aszfaltot, tizenötezer, és betömik. Vagy adsz fél litert a brigádnak, és muskátlit ültetünk bele. Virágos Falu verseny van, hátha.',
        opciok: [
          { szoveg: 'Aszfalt. Itt a tizenötezer.', akcio: 'aszfalt', utana: 'v_aszfalt' },
          { szoveg: 'Muskátli. Fél liter a brigádnak.', akcio: 'virag', utana: 'v_virag' },
          { szoveg: 'Még gondolkodom.', vege: true },
        ] },
      v_aszfalt: { sor: 'Áldjon meg az Isten! Holnap reggelre sima lesz. Meglátod, a Polgi kitesz mellé egy táblát, hogy ő csinálta.', opciok: [{ szoveg: 'Biztos nem…', vege: true }] },
      v_virag: { sor: 'Muskátli a kátyúban! A brigád már iszik, akarom mondani, dolgozik. Az ilyen ötletért régen kitüntetés járt.', opciok: [{ szoveg: 'Szép lesz.', vege: true }] },
      kesz: { sor: 'Nézd meg, aranyom, milyen lett! Ilyen még a megyében sincs.', opciok: [{ szoveg: 'Mi újság?', pletyka: true }, { szoveg: 'Viszlát, Böske néni.', vege: true }] },
    },
    oda: ['Hova sietsz, aranyom?', 'Szervusz, aranyom!', 'Gyere, állj meg egy percre!'],
  },

  pocsai: {
    nev: 'Pocsai törzsőrmester', cim: 'a körzeti megbízott', mellek: ['m_kvota'],
    spec: { nem: 'f', kor: 'kozep', alkat: 'testes', ruha: 'rendor', haj: 'rovid', bajusz: 'kefe', kalap: 'tanyer', seed: 105, jaras: 'setal_hivatalos' },
    hang: { pitch: 0.6, rate: 0.9, alap: 105 },
    helyek: [{ tol: 8, ig: 18, node: 'falu_kp', d: 6, el: 22 }, { tol: 18, ig: 22, kocsma: true, el: 3 }],
    udv: {
      reggel: ['Jó reggelt. Teljesen véletlenszerű ellenőrzés. Maga az első véletlen.'],
      nap: ['Jó napot. Csak körülnézek. Hivatalból, véletlenszerűen, mindig ugyanott.', 'Igazoltatás? Nem, most nem. Most csak nézek. Az is munka.'],
      este: ['Szolgálaton kívül vagyok. Ilyenkor csak magánemberként gyanakszom.'],
      ejjel: ['…'],
    },
    megjegyzes: [
      { ha: c => c.f('kvota') === 'kakas', sor: 'A kakas tagad. A jegyzőkönyv szerint csak kukorékol, de az is beismerés.' },
      { ha: c => c.f('kvota') === 'birsag', sor: 'Maga rendes ember. Fizet. A statisztika szerint maga a falu legveszélyesebb gyalogosa.' },
      { ha: c => c.gyanu('falu') > 70, sor: 'Kérdezősködnek magáról. Nem én. A Hivatal. Én csak jegyzetelek, ha már itt vagyok.' },
    ],
    pletyka: [
      'A Polgi sógorát még sosem igazoltattam. Véletlenül mindig máshol vagyok, amikor ő jön.',
      'A traffipax a kultúrház mögött van. Ott senki se megy gyorsan, de így szép a statisztika.',
      'A pénzügyőrrel jóban vagyunk. Ő a pálinkát keresi, én az elkövetőt. Egyikünk se talál semmit.',
    ],
    kezd: c => ({ nincs: 'ajanl', dontes: 'dontes', kesz: 'kesz' })[c.q('m_kvota')],
    fa: {
      ajanl: { sor: 'Figyeljen. Hivatalosan nem mondom, nem hivatalosan se. A hónap végéig még egy elkövető kell a statisztikába. Bárki jó, aki nem rokon.',
        opciok: [
          { szoveg: 'És ehhez nekem mi közöm?', ugrik: 'ajanl2' },
          { szoveg: 'Mi újság a faluban?', pletyka: true },
          { szoveg: 'Viszontlátásra, biztos úr.', vege: true },
        ] },
      ajanl2: { sor: 'Maga sokfelé jár. Lát dolgokat. És maga tudja, hogy én is látok dolgokat. Például magát. Segítsünk egymásnak.',
        opciok: [{ szoveg: 'Rendben, segítek a kvótával.', akcio: 'elfogad', utana: 'dontes' }, { szoveg: 'Ez fenyegetés?', ugrik: 'fenyeget' }] },
      fenyeget: { sor: 'Nem. Ez közösségi rendészet. Van róla plakát is a hivatalban.', opciok: [{ szoveg: 'Jó, segítek.', akcio: 'elfogad', utana: 'dontes' }, { szoveg: 'Majd még gondolkodom.', vege: true }] },
      dontes: { sor: 'Na, ki legyen az elkövető? A szomszéd kakasa minden hajnalban csendet háborít, de a jegyzőkönyvhöz kell egy kis… tinta. Vagy magát bírságolom meg, ötezer, és mindenki boldog.',
        opciok: [
          { szoveg: 'A kakas. Itt a fél liter „tinta”.', akcio: 'kakas', utana: 'v_kakas' },
          { szoveg: 'Engem. Itt az ötezer.', akcio: 'birsag', utana: 'v_birsag' },
          { szoveg: 'Még nem tudom.', vege: true },
        ] },
      v_kakas: { sor: 'Őrizetbe vettük. Ellenállást nem tanúsított, csak kukorékolt. A ketrecet kiteszem ide, elrettentésnek.', opciok: [{ szoveg: 'Szegény kakas.', vege: true }] },
      v_birsag: { sor: 'Gyalogos gyorshajtás, az óratorony előtt. Rendes ember maga. A falu is ezt fogja mondani. Én elmondom nekik.', opciok: [{ szoveg: 'Köszönöm… azt hiszem.', vege: true }] },
      kesz: { sor: 'A kvóta megvan. Jövő hónapban újra kezdjük. Addig véletlenszerűen ellenőrzök.', opciok: [{ szoveg: 'Mi újság?', pletyka: true }, { szoveg: 'Viszontlátásra.', vege: true }] },
    },
    oda: ['Teljesen véletlenszerű.', 'Jó napot. Csak nézek.', 'Hm. Maga megint.'],
  },

  erzsi: {
    nev: 'Erzsi', cim: 'a könyvelő', mellek: ['m_ajanlat'],
    spec: { nem: 'n', kor: 'kozep', alkat: 'testes', ruha: 'ruha', haj: 'rovid', szemuveg: true, seed: 106,
      szinek: { haj: H.voros, felso: 0x3a4a6a, ov: 0x2a2630 } },
    hang: { pitch: 1.0, rate: 0.85, alap: 190 },
    helyek: [{ tol: 8, ig: 16, node: 'kv_kp', d: 5.5, el: 6 }],
    udv: {
      reggel: ['Ügyfélfogadás. Számot húzott? Nincs gép. Akkor maga az első.'],
      nap: ['Mondja. De röviden, mert minden perc könyvelési tétel.', 'Jó napot. Ha nyugtát kér, az külön ügyfélfogadás.'],
      este: ['Az ügyfélfogadásnak vége.'],
      ejjel: ['…'],
    },
    megjegyzes: [
      { ha: c => c.f('pihenopark'), sor: 'A pihenőpark elszámolása nálam van. Egy pad, tizennyolc millió. Minden számla megvan, csak a padról nincs.' },
      { ha: c => c.kp > 300000, sor: 'Magának sok a készpénze. Ezt hívjuk mi kockázatnak. Meg ügyfélnek.' },
    ],
    pletyka: [
      'Nálam minden pogácsa. A falunap, a kilátó, a sógor terepjárója. Az adóhivatal még sosem kérdezte meg, ki eszik ennyi pogácsát.',
      'A kocsmát jól lehetne könyvelni. Ha egyszer megveszi, keressen meg. Csak készpénzzel.',
      'A polgármester sógora tizenkét céget tart nálam. Mind veszteséges, és mind nyer.',
    ],
    kezd: c => ({ pecset: 'pecset', vissza: 'pecset_kesz' })[c.q('m_ajanlat')] || 'alap',
    fa: {
      alap: { sor: 'Miben segíthetek? Ha nem könyvelés, akkor semmiben.', opciok: [{ szoveg: 'Mi újság?', pletyka: true }, { szoveg: 'Semmi, viszlát.', vege: true }] },
      pecset: { sor: 'Független ajánlat a Vivitől? Látom. A sógor két cége után maga a harmadik független. Pecsétdíj háromezer. A könyvelésben pogácsa lesz.',
        opciok: [
          { szoveg: 'Tessék a háromezer.', akcio: 'pecsetel', mellek: 'm_ajanlat', utana: 'pecset_ok' },
          { szoveg: 'Miért pogácsa?', ugrik: 'pogacsa' },
          { szoveg: 'Majd visszajövök.', vege: true },
        ] },
      pogacsa: { sor: 'Mert a pogácsára még soha senki nem kérdezett rá. Húsz éve könyvelek. A pogácsa a legbiztonságosabb tétel a magyar könyvvitelben.', opciok: [{ szoveg: 'Értem. Fizetek.', akcio: 'pecsetel', mellek: 'm_ajanlat', utana: 'pecset_ok' }, { szoveg: 'Majd jövök.', vege: true }] },
      pecset_ok: { sor: 'Pecsét. Aláírás. Maga most hivatalosan drágább, mint a sógor. Gratulálok, ezt kevesen mondhatják el magukról.', opciok: [{ szoveg: 'Köszönöm.', vege: true }] },
      pecset_kesz: { sor: 'Már lepecsételtem. Vigye a Vivinek, a határidő nem vár. A sógor két ajánlata már tegnap ott volt.', opciok: [{ szoveg: 'Viszem.', vege: true }] },
    },
    oda: ['Következő!', 'Ügyfélfogadás nyolctól négyig.', 'Ez is tétel.'],
  },

  bianka: {
    nev: 'Bianka', cim: 'a Polgi kommunikációs referense', mellek: ['m_reel'],
    spec: { nem: 'n', kor: 'fiatal', alkat: 'vekony', ruha: 'polo', haj: 'felhosszu', seed: 107,
      szinek: { haj: H.fekete, felso: 0xd0a8b8, also: 0x2a2e36 } },
    hang: { pitch: 1.45, rate: 1.2, alap: 260 },
    helyek: [{ tol: 10, ig: 20, node: 'falu_kp', d: 5.5, el: -26 }],
    udv: {
      reggel: ['Szia! Ne állj a képbe, ez a reggeli reel. A polgármester úr épp spontán mosolyog, hatodszorra.'],
      nap: ['Szia! Mondj valamit, de úgy, hogy ki lehessen vágni.', 'Hello! Gimbal, fény. Ádám még nincs itt, de a felirat már kész.'],
      este: ['Este a kommentekre válaszolok. Ilyenkor a legnehezebb: mindenki ráér.'],
      ejjel: ['…'],
    },
    megjegyzes: [
      { ha: c => c.f('reel') === 'tanya', sor: 'A reel elment, a címkéddel. Ádám azt mondta, ki kellett volna vágni. Kétszázezer megtekintés, úgyhogy mégsem.' },
      { ha: c => c.f('reel') === 'gyumolcsle', sor: 'A gyümölcslés reel a legnézettebb a csatornán. A kommentek szerint mindenki tudja, mi az. Ettől lett hiteles.' },
      { ha: c => c.f('katyu') === 'aszfalt', sor: 'A kátyús reelt én vágtam. Ádám lapátot is fogott. Három másodpercre.' },
    ],
    pletyka: [
      'Ádám kampányszlogenje: „Kisüstfalva 2030”. Hogy mi lesz 2030-ban, azt még tesztelem a fókuszcsoporton. Az az anyukája.',
      'Ádám elektromos terepjárója a falu egyetlen töltőjén áll. A töltőt is pályázatból vettük. Csak ő tölt rajta.',
      'Minden plakátot én írok. Ha valami nem igaz rajta, az nem hazugság, hanem vizuális kommunikáció.',
    ],
    kezd: c => ({ nincs: 'ajanl', uveg: 'uveg', kesz: 'kesz' })[c.q('m_reel')],
    fa: {
      ajanl: { sor: 'Figyelj! Kéne „autentikus vidéki tartalom” a polgármester úr reeljéhez. Konkrétan egy üveg, ami nem bolti. A bolti üveg nem autentikus, azon vonalkód van.',
        opciok: [
          { szoveg: 'Mi van benne nekem?', ugrik: 'ajanl2' },
          { szoveg: 'Mi újság?', pletyka: true },
          { szoveg: 'Most nem.', vege: true },
        ] },
      ajanl2: { sor: 'Láthatóság! És ha a címke rajta marad, reklámszerződés. Ha nem, akkor Ádám issza, mint „hagyományos gyümölcslé”. Te döntöd el.',
        opciok: [{ szoveg: 'Benne vagyok, hozok egy üveget.', akcio: 'elfogad', utana: 'ajanl_ok' }, { szoveg: 'Nem kell láthatóság.', vege: true }] },
      ajanl_ok: { sor: 'Szuper! Fél liter elég, úgyis csak a fény a lényeg. Meg ami benne van, de azt nem mondjuk.', opciok: [{ szoveg: 'Hozom.', vege: true }] },
      uveg: { sor: c => c.nalad >= 0.5 ? 'Az ott egy autentikus üveg? Tökéletes! Mi álljon a címkén?' : 'Hoztad az üveget? Fél liter, nem bolti. A fénnyel én megoldom.',
        opciok: [
          { szoveg: '„Fekete-tanya” – maradjon rajta a címke.', akcio: 'cimkes', utana: 'v_cimkes' },
          { szoveg: '„Hagyományos gyümölcslé” – a Polgi issza.', akcio: 'gyumolcsle', utana: 'v_gyumolcsle' },
          { szoveg: 'Még nincs nálam.', vege: true },
        ] },
      v_cimkes: { sor: 'Merész. Imádom. Ádám utálni fogja, aztán amikor meglátja a számokat, imádni. Az óriásplakátra is ezt teszem.', opciok: [{ szoveg: 'Szép munkát.', vege: true }] },
      v_gyumolcsle: { sor: 'Okos. Ádám a kamera előtt belekortyol, rezzenéstelen arccal azt mondja: „gyümölcslé”, és nem köhög. Ez a hitelesség.', opciok: [{ szoveg: 'Egészségére.', vege: true }] },
      kesz: { sor: 'A reel kint van, a plakát a falu bejáratánál. Ha még van autentikus tartalmad, szólj. A választásig rengeteg reel kell.', opciok: [{ szoveg: 'Mi újság?', pletyka: true }, { szoveg: 'Szia, Bianka.', vege: true }] },
    },
    oda: ['Ne állj a képbe!', 'Ezt kivágom.', 'Szia! Spontán felvétel, hatodszorra.'],
  },
};

/** Napszak a játékórából (a köszönéshez és a helyekhez). */
export const napszak = h => h >= 5 && h < 9 ? 'reggel' : h >= 9 && h < 18 ? 'nap' : h >= 18 && h < 22 ? 'este' : 'ejjel';
