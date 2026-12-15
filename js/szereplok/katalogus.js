// Kisüsti — szereplő-katalógus: a modulos ruharészek (Quaternius Ultimate Modular Men/Women, CC0) szerepkiosztása,
// a ruha- és hajkészletek, a színpaletták. A figuragyár (szereplo.js) ebből rakja össze a figurát; a színek
// csúcsszínként kerülnek a hálóra (egy közös anyag minden figurára → figuránként egy rajzhívás).
//
// Szerepek (a palettában ezekre lehet színt adni): bor, szem, szemfeher, szemoldok, haj, bajusz, felso, felso2, ing,
// nyakkendo, melleny, mellenycsik, also, also2, ov, cipo, cipo2, kalap, kalap2, kendo, koteny, szemuveg.

/** anyagnév → szerep, részenként (a GLB-ben „Ruha_Rész” a háló neve). '-' = elrejtve (pl. sisak, korona). */
export const RESZ = {
  f: {
    Farmer_Head: { Skin: 'bor', Beige: 'kalap', Red: 'kalap2', Eyebrows: 'szemoldok', Eye: 'szem' },
    Farmer_Body: { Brown: 'felso', LightBlue: 'also', Skin: 'bor', Beige: 'ov' },
    Farmer_Legs: { LightBlue: 'also' },
    Farmer_Feet: { Brown2: 'cipo2', Brown: 'cipo' },
    Worker_Head: { Worker_Yellow: '-', Skin: 'bor', Eyebrows: 'szemoldok', Eye: 'szem', Moustache: 'bajusz' },
    Worker_Body: { Worker_Yellow: 'mellenycsik', Worker_Vest: 'melleny', LightBrown: 'felso', Skin: 'bor' },
    Worker_Legs: { Brown2: 'also2', Brown: 'also' },
    Worker_Feet: { Black: 'cipo', Grey: 'cipo2' },
    Suit_Head: { Skin: 'bor', Hair: 'haj', Eyebrows: 'szemoldok', Eye: 'szem' },
    Suit_Body: { Suit: 'felso', White: 'ing', Tie: 'nyakkendo', Skin: 'bor' },
    Suit_Legs: { Suit: 'also' },
    Suit_Feet: { Black: 'cipo' },
    Casual_Head: { Skin: 'bor', Eyebrows: 'szemoldok', Eye: 'szem', Hair: 'haj' },
    Casual_Body: { Purple: 'felso', Skin: 'bor' },
    Casual_Legs: { Skin: 'bor', LightBlue: 'also' },
    Casual_Feet: { White: 'cipo2', Purple: 'cipo' },
    Casual2_Head: { Skin: 'bor', Skin_Darker: 'bor', Eyebrows: 'szemoldok', Eye: 'szem', Hair: 'haj' },
    Casual2_Body: { LightBrown: 'felso', Skin: 'bor' },
    Casual2_Legs: { LightBlue: 'also' },
    Casual2_Feet: { White: 'cipo2', Red_Dark: 'cipo' },
    Beach_Head: { Skin: 'bor', Eyebrows: 'szemoldok', Eye: 'szem', Hair: 'haj', Earrings: '-' },
    Beach_Body: { Skin: 'bor', LightBrown: 'felso' },
    Beach_Legs: { Skin: 'bor', Red_Dark: 'also', White: 'also2' },
    Beach_Feet: { Skin: 'bor', Red_Dark: 'cipo' },
    King_Head: { Skin: 'bor', Hair_White: 'haj', Eye: 'szem', Gold: '-' },
    Adventurer_Head: { Skin: 'bor', Eyebrows: 'szemoldok', Eye: 'szem', Hair: 'haj' },
    Adventurer_Body: { Green: 'felso', LightGreen: 'felso2', Skin: 'bor' },
    Adventurer_Legs: { Brown2: 'also2', Brown: 'also' },
    Adventurer_Feet: { Black: 'cipo', Grey: 'cipo2' },
  },
  n: {
    Casual_Head: { Skin: 'bor', Hair_Blond: 'haj', Hair_Brown: 'szemoldok', Brown: 'szem' },
    Casual_Body: { White: 'felso', Skin: 'bor' },
    Casual_Legs: { Orange: 'also' },
    Casual_Feet: { Skin: 'bor', Grey: 'cipo' },
    Worker_Head: { Skin: 'bor', Worker_Yellow: '-', DarkBrown: 'haj', Brown: 'szem' },
    Worker_Body: { Skin: 'bor', Worker_Vest: 'melleny', Worker_Yellow: 'mellenycsik', White: 'felso' },
    Worker_Legs: { Brown_02: 'also', Brown2: 'also2' },
    Worker_Feet: { Skin: 'bor', Black: 'cipo' },
    Suit_Head: { Skin: 'bor', Hair_Blond: 'haj', Hair_Brown: 'szemoldok', Brown: 'szem' },
    Suit_Body: { Black: 'felso', White: 'ing', Skin: 'bor' },
    Suit_Legs: { Black: 'also' },
    Suit_Feet: { Black: 'cipo', Skin: 'bor' },
    Formal_Head: { Skin: 'bor', Red: 'haj', Brown: 'szem+' },
    Formal_Body: { Skin: 'bor', LimeGreen: 'felso', Gold: 'ov' },
    Formal_Legs: { Skin: 'bor', LimeGreen: 'felso' },
    Formal_Feet: { Skin: 'bor', Red: 'cipo' },
    Adventurer_Head: { Skin: 'bor', Hair_Brown: 'haj', Brown: 'szem' },
    Soldier_Head: { Skin: 'bor', Hair_Brown: 'haj', Brown: 'szem' },
    Soldier_Body: { Black: 'felso', Swat: 'felso2', Skin: 'bor' },
    Medieval_Head: { Black: '-', DarkBrown: '-', Skin: 'bor', White: 'haj', Brown: 'szem+' },
    Witch_Head: { Purple: '-', Gold: '-', Skin: 'bor', Hair_Black: 'haj', Brown: 'szem' },
    Witch_Body: { Purple: 'felso', Skin: 'bor', Gold: 'ov', Brown2: 'ov' },
    Witch_Legs: { Purple: 'also', Gold: 'also', Brown: 'also2' },
    Witch_Feet: { Brown2: 'cipo' },
  },
};

/** v5: szerep → anyagosztály (anyag.js ANYAGOSZTALY). A ruha `anyag` mezője felülírja, a `minta` mintát ad:
 *  minta: { szerep: [mintanév, másodszín] } — mintanév: ketcsik, virag, kocka, petty, csik, terep, halszalka. */
export const SZEREP_ANYAG = {
  bor: 'bor', szem: 'szem', szemfeher: 'szemfeher', szemoldok: 'haj', haj: 'haj', bajusz: 'haj',
  felso: 'pamut', felso2: 'pamut', ing: 'pamut', nyakkendo: 'szovet', melleny: 'szovet', mellenycsik: 'szovet',
  also: 'farmer', also2: 'farmer', ov: 'bor_cipo', cipo: 'bor_cipo', cipo2: 'gumi', kalap: 'szovet', kalap2: 'szovet',
  kendo: 'pamut', kendo2: 'pamut', koteny: 'pamut', szemuveg: 'muanyag', egyeb: 'pamut', gomb: 'fem', jelveny: 'fem',
  csik: 'fenyvissza', toll: 'haj', papir: 'pamut', tabla: 'muanyag',
  // M3b (2026-12-13)
  szaj: 'bor', ajak: 'bor', 'gallér': 'pamut', kituzo: 'szovet', kituzo2: 'fem', szalag: 'szovet', szalag2: 'szovet',
  csov: 'fem', fa: 'bor_cipo', szij: 'bor_cipo', fejpant: 'pamut', kabat: 'szovet', lencse: 'muanyag', virag1: 'pamut', virag2: 'pamut', virag3: 'pamut', fatyol: 'pamut',
};

/** Ruhák: felsőtest + láb + lábbeli (+ generált réteg: mellény, kötény). kopas: 0 (vasalt) … 1 (szétjárt). */
export const RUHAK = {
  f: {
    kantaros: { resz: ['Farmer_Body', 'Farmer_Legs', 'Farmer_Feet'], kopas: 0.8, minta: { felso: ['kocka', 0x4a3424] }, szin: { felso: 0x8a6a4a, also: 0x3d4f66, ov: 0x9a8a60, cipo: 0x4a3322, cipo2: 0x2a1d14 } },
    munkas: { resz: ['Worker_Body', 'Worker_Legs', 'Adventurer_Feet'], kopas: 0.85, anyag: { melleny: 'farmer', mellenycsik: 'farmer' }, szin: { felso: 0x6f6a5c, melleny: 0x3f5a6e, mellenycsik: 0x3f5a6e, also: 0x3a4a5e, also2: 0x2f3b4a, cipo: 0x2b211a, cipo2: 0x1a1512 } },
    ing: { resz: ['Casual2_Body', 'Casual2_Legs', 'Casual2_Feet'], kopas: 0.4, anyag: { also: 'szovet' }, szin: { felso: 0xb7aa8e, also: 0x45536a, cipo: 0x3b2a1e, cipo2: 0x8f8476 } },
    pulover: { resz: ['Casual_Body', 'Casual2_Legs', 'Casual_Feet'], kopas: 0.4, anyag: { felso: 'kotott' }, szin: { felso: 0x6b4a52, also: 0x4a5160, cipo: 0x2c2a2a, cipo2: 0xb9b0a0 } },
    triko: { resz: ['Beach_Body', 'Farmer_Legs', 'Adventurer_Feet'], kopas: 0.7, anyag: { also: 'kotott' }, szin: { felso: 0xd9d4c4, also: 0x4b5a4a, cipo: 0x3a2b1f, cipo2: 0x221a14 } },
    oltony: { resz: ['Suit_Body', 'Suit_Legs', 'Suit_Feet'], kopas: 0.25, anyag: { felso: 'szovet', also: 'szovet' }, minta: { felso: ['halszalka', 0], also: ['halszalka', 0] }, szin: { felso: 0x30353f, also: 0x30353f, ing: 0xe8e4da, nyakkendo: 0x7a2630, cipo: 0x1d1a18 } },
    zold_ing: { resz: ['Adventurer_Body', 'Adventurer_Legs', 'Adventurer_Feet'], kopas: 0.6, szin: { felso: 0x5c6440, felso2: 0x4c5436, also: 0x5a4a36, also2: 0x463a2c, cipo: 0x2b221b, cipo2: 0x1d1814 } },
    // ---- v5: falusi viselet
    // mackó: trikó + kinyúlt térdű melegítőnadrág két oldalcsíkkal (kitalált, nem márkajel), papucsszerű cipő
    macko: { resz: ['Beach_Body', 'Casual2_Legs', 'Casual_Feet'], kopas: 0.75, terd: 0.02, boseg: 0.016, anyag: { felso: 'pamut', also: 'kotott' }, minta: { also: ['ketcsik', 0xe8e4da] }, szin: { felso: 0xe4ddcc, also: 0x34466e, cipo: 0x3a3634, cipo2: 0x2a2826 } },
    // melegítő: felső és alsó is velúr, csíkkal (a kocsmai törzsvendég „ünneplője”)
    melegito: { resz: ['Casual_Body', 'Casual2_Legs', 'Casual_Feet'], kopas: 0.6, terd: 0.014, boseg: 0.012, anyag: { felso: 'kotott', also: 'kotott' }, minta: { felso: ['ketcsik', 0xe8e4da], also: ['ketcsik', 0xe8e4da] }, szin: { felso: 0x5a2230, also: 0x5a2230, cipo: 0xd8d4cc, cipo2: 0xe8e4dc } },
    // kockás flanelinges munkásruha: ing + vastag vászonnadrág
    flanel: { resz: ['Casual2_Body', 'Worker_Legs', 'Adventurer_Feet'], kopas: 0.8, anyag: { also: 'farmer', also2: 'farmer' }, minta: { felso: ['kocka', 0x2a2a30] }, szin: { felso: 0x9a3a2e, also: 0x3a4a5e, also2: 0x2f3b4a, cipo: 0x2b211a, cipo2: 0x1a1512 } },
    // ---- hatósági egyenruhák: KITALÁLT szabás és szín, embléma, felirat, valós jelzés NÉLKÜL; a típus a sziluettből
    // és a színkódból olvasható (sapka, mellény, kellék). A pénzügyőr marad a régi (olívzöld zubbony, tányérsapka).
    egyenruha: { resz: ['Suit_Body', 'Suit_Legs', 'Adventurer_Feet'], kopas: 0.15, anyag: { felso: 'szovet', also: 'szovet', nyakkendo: 'szovet' }, szin: { felso: 0x34402f, also: 0x2c3628, ing: 0xb8b59a, nyakkendo: 0x1f261c, cipo: 0x161412, cipo2: 0x0f0d0c } },
    // „Közrendőr”: palakék zubbony, fényvisszaverő sárgászöld mellény, tányérsapka
    rendor: { resz: ['Worker_Body', 'Suit_Legs', 'Adventurer_Feet'], kopas: 0.15, anyag: { felso: 'szovet', also: 'szovet', melleny: 'fenyvissza', mellenycsik: 'fenyvissza' }, szin: { felso: 0x3a4658, melleny: 0xc8dc3c, mellenycsik: 0xd8dcd8, also: 0x262c38, cipo: 0x141210, cipo2: 0x0c0b0a } },
    // határőr: kitalált foltos „határ-terep” gyakorló, barett
    hataror: { resz: ['Adventurer_Body', 'Adventurer_Legs', 'Adventurer_Feet'], kopas: 0.35, anyag: { felso: 'szovet', felso2: 'szovet', also: 'szovet', also2: 'szovet' }, minta: { felso: ['terep', 0x8a8458], felso2: ['terep', 0x8a8458], also: ['terep', 0x8a8458], also2: ['terep', 0x8a8458] }, szin: { felso: 0x5a5e44, felso2: 0x4e5240, also: 0x5a5e44, also2: 0x4e5240, cipo: 0x1c1a16, cipo2: 0x121110 } },
    // erdész: mohazöld zubbony, zergeszínű nadrág, kalap tollal
    erdesz: { resz: ['Adventurer_Body', 'Farmer_Legs', 'Adventurer_Feet'], kopas: 0.45, anyag: { felso: 'szovet', felso2: 'kotott', also: 'szovet' }, szin: { felso: 0x3e4a32, felso2: 0x55603e, also: 0x6a5a44, cipo: 0x3a2a1c, cipo2: 0x241a12 } },
    // élelmiszer-ellenőr: hófehér köpeny (hosszú héj elöl), kék nadrág, kezében írótábla
    ellenor: { resz: ['Casual2_Body', 'Suit_Legs', 'Suit_Feet'], kopas: 0.05, koteny: 'kopeny', szoknya: { fent: 'csipo', alj: 'terd', boseg: 0.025, szerep: 'koteny', redo: 0.003 }, anyag: { felso: 'pamut', also: 'szovet' }, szin: { felso: 0xf2f2ee, koteny: 0xf4f4f0, also: 0x2e3a52, cipo: 0xeaeae6 } },
    // ---- M3b (2026-12-13): a hét napjainak ruhái
    // reverenda: bokáig érő fekete talár (harang-szoknya a deréktól), fehér papi gallér; az öltöny hajtókája feketén eltűnik
    reverenda: { resz: ['Suit_Body', 'Suit_Legs', 'Suit_Feet'], kopas: 0.2, galler: 'papi', gombsor: true, szoknya: { alj: 'boka', fent: 'kabat', kabatVag: 0.05, boseg: 0.015, szerep: 'felso', redo: 0.004 }, anyag: { felso: 'szovet', ing: 'szovet', nyakkendo: 'szovet', also: 'szovet' }, szin: { felso: 0x16161a, ing: 0x16161a, nyakkendo: 0x16161a, also: 0x16161a, cipo: 0x0e0d0c } },
    // vadász: lódenzöld zubbony, bricsesz-szerű barna nadrág, bakancs, élénk narancs mellény (hajtóvadászaton kötelező
    // jelzőszín — a játékban innen tudod, honnan jönnek); kitalált, felirat nélkül
    vadasz: { resz: ['Adventurer_Body', 'Adventurer_Legs', 'Adventurer_Feet'], kopas: 0.5, anyag: { felso: 'szovet', felso2: 'kotott', also: 'szovet', also2: 'szovet', melleny: 'szovet' }, szin: { felso: 0x3e4a33, felso2: 0x323c2a, also: 0x4a4a36, also2: 0x3e3e2e, melleny: 0x55603f, cipo: 0x2a1e14, cipo2: 0x1a140e } },
    // (2. kör: a térdig érő vadászkabátot kipróbáltuk — harangként és héjként is doboznak/pelenkának hatott, ezért nincs;
    // jó változathoz külön modellezett kabáthálót kellene a csípőcsontokra súlyozni)
    // Rambó Feri: ugyanez kitalált terepmintás zubbonyban, narancs mellény nélkül (ő a vadászmester, nem hajt)
    // 2. kör: ujjatlan terepmintás trikó (csupasz, izmos kar) — a sziluettben a széles váll és a fejpánt viszi
    vadasz_terep: { resz: ['Beach_Body', 'Adventurer_Legs', 'Adventurer_Feet'], kopas: 0.45, anyag: { felso: 'szovet', also: 'szovet', also2: 'szovet' }, minta: { felso: ['terep', 0x6a6a44], also: ['terep', 0x6a6a44], also2: ['terep', 0x6a6a44] }, szin: { felso: 0x3e4630, felso2: 0x343c28, also: 0x3e4630, also2: 0x343c28, cipo: 0x1e1a14, cipo2: 0x141210 } },
    // kamionsofőr: kinyúlt fehér trikó, farmer, bakancs
    sofor_triko: { resz: ['Beach_Body', 'Casual2_Legs', 'Adventurer_Feet'], kopas: 0.85, anyag: { also: 'farmer' }, szin: { felso: 0xe2ddd0, also: 0x3a4a66, cipo: 0x3a2a1c, cipo2: 0x1e1610 } },
    // vőfély: fehér ing, hímzett fekete mellény (piros virágminta), fekete nadrág, csizma
    vofely: { resz: ['Casual2_Body', 'Suit_Legs', 'Adventurer_Feet'], kopas: 0.15, kituzo: true, anyag: { felso: 'pamut', also: 'szovet', melleny: 'szovet' }, minta: { melleny: ['virag', 0xc8323a] }, szin: { felso: 0xf2efe6, melleny: 0x18181c, also: 0x18181c, cipo: 0x141210, cipo2: 0x0e0c0a } },
    // ünneplő (lagzi-vendég): sötét öltöny, kitűző
    unneplo: { resz: ['Suit_Body', 'Suit_Legs', 'Suit_Feet'], kopas: 0.15, kituzo: true, anyag: { felso: 'szovet', also: 'szovet' }, szin: { felso: 0x2a2e38, also: 0x2a2e38, ing: 0xf0ece4, nyakkendo: 0x7a2630, cipo: 0x1a1816 } },
    // tűzoltó (kitalált): sötétkék védőruha, fényvisszaverő sávok, bakancs — embléma, felirat nincs
    // 2. kör: vastag, csípőig érő bevetési dzseki (a törzs héja, a sziluettben széles), fényvisszaverő sávok
    tuzolto: { resz: ['Worker_Body', 'Worker_Legs', 'Adventurer_Feet'], kopas: 0.55, koteny: 'kopeny', kopenyAlj: 'csipo', kopenyVastag: 0.024, minta: { koteny: ['savok', 0xd6d24a], felso: ['savok', 0xd6d24a] }, anyag: { felso: 'szovet', melleny: 'szovet', mellenycsik: 'fenyvissza', also: 'szovet', also2: 'szovet', koteny: 'szovet' }, szin: { felso: 0x1e2433, melleny: 0x232a3a, mellenycsik: 0xd6d24a, also: 0x1e2433, also2: 0x1a2030, koteny: 0x222a3c, cipo: 0x121010, cipo2: 0x2a2a2a } },
  },
  n: {
    otthonka: { resz: ['Formal_Body', 'Formal_Legs', 'Formal_Feet'], koteny: true, kopas: 0.6, minta: { felso: ['virag', 0xf0e6d6], ov: ['virag', 0xf0e6d6] }, anyag: { ov: 'pamut' }, szin: { felso: 0x6f86a8, ov: 0x6f86a8, cipo: 0x5a4a3e, koteny: 0xe6dccb } },
    ruha: { resz: ['Formal_Body', 'Formal_Legs', 'Formal_Feet'], kopas: 0.35, minta: { felso: ['petty', 0xe8e0d0] }, szin: { felso: 0x8a3a3a, ov: 0x3b2a22, cipo: 0x3a2a22 } },
    polo: { resz: ['Casual_Body', 'Casual_Legs', 'Casual_Feet'], kopas: 0.35, szin: { felso: 0xd8d0c0, also: 0x44506a, cipo: 0x6a5a4a } },
    kosztum: { resz: ['Suit_Body', 'Suit_Legs', 'Suit_Feet'], kopas: 0.2, anyag: { felso: 'szovet', also: 'szovet' }, szin: { felso: 0x2e3440, also: 0x2e3440, ing: 0xece6da, cipo: 0x1c1a19 } },
    munkas: { resz: ['Worker_Body', 'Worker_Legs', 'Worker_Feet'], kopas: 0.8, anyag: { melleny: 'farmer', mellenycsik: 'farmer' }, szin: { felso: 0xc9c1ae, melleny: 0x5a6b48, mellenycsik: 0x5a6b48, also: 0x4a4038, also2: 0x3a322c, cipo: 0x2b221b } },
    tunika: { resz: ['Witch_Body', 'Witch_Legs', 'Witch_Feet'], szin: { felso: 0x5b6e5a, ov: 0x3b2f26, also: 0x3a3634, also2: 0x3a3634, cipo: 0x3a2b20 } },
    fekete: { resz: ['Soldier_Body', 'Suit_Legs', 'Suit_Feet'], kopas: 0.2, anyag: { felso: 'szovet', felso2: 'szovet', also: 'szovet' }, szin: { felso: 0x24242a, felso2: 0x24242a, also: 0x2a2e3a, cipo: 0x1a1818 } },
    // v5: női mackó (pulóver + melegítőnadrág csíkkal), női egyenruhák
    macko: { resz: ['Casual_Body', 'Casual_Legs', 'Casual_Feet'], kopas: 0.7, terd: 0.014, boseg: 0.012, anyag: { felso: 'kotott', also: 'kotott' }, minta: { also: ['ketcsik', 0xe8e4da] }, szin: { felso: 0x8a5a6a, also: 0x2a3550, cipo: 0x6a5a4a } },
    rendor: { resz: ['Worker_Body', 'Suit_Legs', 'Suit_Feet'], kopas: 0.15, anyag: { felso: 'szovet', also: 'szovet', melleny: 'fenyvissza', mellenycsik: 'fenyvissza' }, szin: { felso: 0x3a4658, melleny: 0xc8dc3c, mellenycsik: 0xd8dcd8, also: 0x262c38, cipo: 0x141210 } },
    ellenor: { resz: ['Casual_Body', 'Suit_Legs', 'Suit_Feet'], kopas: 0.05, koteny: 'kopeny', anyag: { felso: 'pamut', also: 'szovet' }, szin: { felso: 0xf2f2ee, koteny: 0xf4f4f0, also: 0x2e3a52, cipo: 0xeaeae6 } },
    hataror: { resz: ['Soldier_Body', 'Suit_Legs', 'Worker_Feet'], kopas: 0.35, anyag: { felso: 'szovet', felso2: 'szovet', also: 'szovet' }, minta: { felso: ['terep', 0x8a8458], felso2: ['terep', 0x8a8458], also: ['terep', 0x8a8458] }, szin: { felso: 0x5a5e44, felso2: 0x4e5240, also: 0x5a5e44, cipo: 0x1c1a16 } },
    // ---- M3b (2026-12-13)
    // menyasszonyi ruha: fehér szatén, földig érő bő szoknya (a lépés alatt leng), fátyol és koszorú a típusban
    menyasszony: { resz: ['Formal_Body', 'Formal_Legs', 'Formal_Feet'], kopas: 0.0, szoknya: { alj: 'fold', boseg: 0.2, szerep: 'felso', redo: 0.01, rejt: true, fentPlusz: 0.05 }, anyag: { felso: 'szovet', ov: 'szovet' }, szin: { felso: 0xf4f0e8, ov: 0xe8dcc8, cipo: 0xf0ece4 } },
    // fellépő ruha (Dzsenifer): flitteres, combközépig érő, testhez álló ruha, magas sarok — a sziluett: hosszú haj,
    // rövid harang, csupasz kar és vádli. Takarás és vágás a jelenet dolga (TERV-MAX 6.); a figura felöltözött.
    fellepo: { resz: ['Formal_Body', 'Formal_Legs', 'Formal_Feet'], kopas: 0.0, szoknya: { alj: 'comb', boseg: 0.03, szerep: 'felso', redo: 0.004, rejt: true, fentPlusz: 0.05, vastag: 0.01 }, anyag: { felso: 'flitter', ov: 'flitter' }, szin: { felso: 0x8a1222, ov: 0xc8a040, cipo: 0x141012 } },
    // ünneplő ruha (lagzi-vendég): térd alá érő, bővülő szoknya
    unneplo: { resz: ['Formal_Body', 'Formal_Legs', 'Formal_Feet'], kopas: 0.1, kituzo: true, szoknya: { alj: 'labszar', boseg: 0.07, szerep: 'felso', redo: 0.006, rejt: true, fentPlusz: 0.05 }, anyag: { felso: 'szovet', ov: 'szovet' }, szin: { felso: 0x2f4a7a, ov: 0x1e2a44, cipo: 0x1c1a19 } },
  },
};

/** Hajak (= fejváltozatok). A 'szakall' a fejbe épített szakáll. */
export const HAJAK = {
  f: {
    oldalt: 'Suit_Head', gondor: 'Casual_Head', rovid: 'Casual2_Head', tuskes: 'Beach_Head',
    hosszu_szakall: 'Adventurer_Head', osz_szakall: 'King_Head', bajszos: 'Worker_Head', szalmakalap: 'Farmer_Head',
  },
  n: {
    hosszu: 'Casual_Head', felhosszu: 'Suit_Head', konty: 'Formal_Head', osz_hosszu: 'Medieval_Head',
    bubi: 'Witch_Head', barna_hosszu: 'Soldier_Head', barna_rovid: 'Worker_Head', rovid: 'Adventurer_Head',
  },
};

// ------------------------------------------------------------------ színkészletek (sRGB)
export const BOR = [0xe8b896, 0xdcaa86, 0xc99a74, 0xb88660, 0xe3bfa2];
/** v5 karakteralkotó: 5 bőrszín-árnyalat (index 0–4; ez megy a sim-be, lásd BEKOTES.md). Világostól a sötétig. */
export const BORSZIN5 = [
  { id: 0, nev: 'nagyon világos', hex: 0xf0cdb4 },
  { id: 1, nev: 'világos', hex: 0xdcaa86 },
  { id: 2, nev: 'közepes', hex: 0xb98462 },
  { id: 3, nev: 'barna', hex: 0x8e5b3e },
  { id: 4, nev: 'sötétbarna', hex: 0x5c3a27 },
];
export const HAJSZIN = { fekete: 0x231c18, barna: 0x4a3222, gesztenye: 0x6a3f24, szoke: 0xb08d58, voros: 0x8a3a1e, oszes: 0x8a8580, osz: 0xb9b5ae, feher: 0xdedbd4 };
export const FELSO = [0x8a6a4a, 0x6b7a5a, 0x5f6f86, 0x8a4a42, 0xb7aa8e, 0x6e5a7a, 0x9a8a68, 0x4f6a6a, 0xa86a3a, 0x7a7a72];
export const ALSO = [0x3d4f66, 0x45536a, 0x4a4038, 0x5a4a36, 0x3a3634, 0x52564a, 0x2e3440];
export const KENDO = [0x8a2f3a, 0x2f4a7a, 0x3a5a3a, 0x6a3a6a, 0x9a6a2a, 0x2a2a3a];
export const OTTHONKA = [0x6f86a8, 0x8a6a8a, 0x5f8a7a, 0xa87a5a, 0x7a8a5a, 0x9a5a5a];

/** Testalkat: has (a derék kidomborítása, m), csipo (csípő), magassag-szorzó. */
export const ALKAT = {
  vekony: { has: -0.006, csipo: -0.006, torzs: -0.014 },
  atlag: { has: 0.0, csipo: 0.0, torzs: 0.0 },
  testes: { has: 0.045, csipo: 0.035, torzs: 0.035 },
  pocakos: { has: 0.085, csipo: 0.025, torzs: 0.025 },
  // M3b: sörhas (kamionsofőr) és izmos-tagbaszakadt (Rambó Feri)
  sorhas: { has: 0.075, csipo: 0.07, torzs: 0.095 },
  izmos: { has: 0.006, csipo: 0.004, torzs: 0.05, mell: 0.03 },
};
