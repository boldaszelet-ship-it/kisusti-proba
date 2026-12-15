// Kisüsti v6 (TERV-v6, 7. pont) — „A hét célja”: nagyapa füzetének hét előre kifizetett rendelése.
// A tor vendégei („Na, aranyom. Akkor holnap jövünk.”) még nagyapának fizettek. A füzet hátuljában hét boríték:
// amelyik rendelést vasárnap 20:00-ig kiszállítod, annak a borítéka a tiéd, a többi visszamegy a gazdájához.
// Ellenőrző: sim/hetcel.js. A szövegek a narratív kapun mennek át (narrativ/kapu.py).

/** nap: hányadik napon jön először a kapuhoz (1 = hétfő); ha nem találkoztok, másnap reggel újra jön.
 *  l, gyumolcs, minQ, minFok, maxFok: a rendelés (a vevő profiljától eltérhet: nagyapa ezt írta fel).
 *  jon: az SMS első mondata, amikor jön érte. */
export const HET_RENDELESEK = [
  { vevo: 'kovacs',    nap: 2, l: 1,   gyumolcs: 'szilva', minQ: 40, minFok: 50,
    jon: '„Hallod-e, fiam, ma beugrok érte. A gyomrom mán kérdezi.”' },
  { vevo: 'marika',    nap: 2, l: 0.5, gyumolcs: 'barack', minQ: 50, maxFok: 45,
    jon: '„Aranyom, a barackomat még a nagyapádnak fizettem ki. Délelőtt arra járok.”' },
  { vevo: 'kocsmaros', nap: 3, l: 2,   gyumolcs: 'szilva', minQ: 30,
    jon: '„Gazsi bácsi üvegének üres a helye a polcon. A törzsvendégek már kérdezik.”' },
  { vevo: 'piroska',   nap: 4, l: 0.5, gyumolcs: 'szilva', minQ: 40,
    jon: '„Úgyis arra visz a kör. Ki van fizetve, a nagyapád felírta.”' },
  { vevo: 'lajos',     nap: 4, l: 1.5, gyumolcs: 'szilva', minQ: 30, minFok: 60,
    jon: '„Szombaton lagzi. A nagyapád tudta, mi kell oda. Ma jövök érte.”' },
  { vevo: 'orvos',     nap: 5, l: 1,   gyumolcs: 'szilva', minQ: 60, minFok: 50,
    jon: '„Fertőtlenítésre, ahogy a nagyapjával megbeszéltük. Rendelés után beugrom.”' },
  { vevo: 'sogor',     nap: 6, l: 1,   gyumolcs: 'szilva', minQ: 70, minFok: 50,
    jon: '„A sógorom vasárnap vendégeket vár. Az ár megvolt, a minőség is legyen meg.”' },
];

export const HET_CEL = {
  hataridoNap: 7, hataridoOra: 20,     // vasárnap 20:00
  ablak: [8, 18],                      // a vevő ennyitől eddig vár a kapunál (vasárnap a határidőig)
  hely: 'kapu',
  // jutalom, ha mind a hét megvan; büntetés vevőnként, ha vasárnap estig nem kapta meg
  jutalom: { xp: 300, huseg: 15 },
  buntetes: { huseg: 25, szunetNap: 3 },
  cim: 'A hét célja: nagyapa füzete',
  nyito: 'Nagyapa füzetének utolsó írott oldalán hét név áll, mindegyik mellett a liter, a gyümölcs és egy szó: „fizetve”. ' +
    'Alatta kétszer aláhúzva: „Vasárnap estig.” A füzet hátuljában hét boríték, rajtuk ugyanezek a nevek.',
  inditas: 'Hét vendég még nagyapának fizetett. Vasárnap 20:00-ig mindegyik kapja meg a pálinkáját: amit átadsz, annak a borítéka a tiéd.',
  kesik: '„Hiába vártam a kapunál. Holnap megint jövök.”',
  elmaradt: '„Gazsi bácsi ötven évig egyszer sem késett. Kérem vissza a borítékot.”',
  kesz: 'Mind a hét név kipipálva. Az utolsó boríték alól előbukkan nagyapa kézírása a hátsó borítón: „Na. Mindenki megkapta a magáét. A pajta most már tényleg a tiéd.”',
  bukas: n => `Vasárnap este ${n} boríték visszament a gazdájához. A kocsmában azt beszélik, hogy a kis Gazsi nem állja a nagyapja szavát.`,
};
