// Kisüsti — Kisüstfalva temetője (2026-12-11, TERV-v9: a Hétfő a nagyapa temetése, a tor tömegverekedésbe fordul, aztán
// halottaskocsis üldözés indul a temetőből). A falu északi szélén, a Felvégi út keleti oldalán (középe 265, −90), ahogy
// az alföldi falvak temetője a falu végén, az út mellett fekszik:
//   – az út felől vakolt pillérek közt kovácsoltvas kerítés, kétszárnyú kapu „FELTÁMADUNK” ívvel, a másik három oldalon
//     a jellegzetes szürke betonelem-kerítés; a kapu előtt kavicsos parkoló (a halottaskocsi helye), kandeláber;
//   – a főút végén ravatalozó nyitott előcsarnokkal (ravatal fekete posztóval, gyertyatartók, fakereszt, kis haranglábbal);
//   – ~55 sír sorokban, vegyesen: fekete/szürke/vörös gránit kerettel és fedlappal, műkő (terrazzo) sírok kereszttel,
//     fejfák és kopjafák sírhanton, rozsdás öntöttvas keresztek a régi részen, elhanyagolt, gazos sírok;
//   – tujasorok a kerítés mentén, néhány öreg fa, kavicsos sétányok szegélykővel, nagy kőkereszt a keresztút végén,
//     pad, vízcsap kannákkal, konténer műanyag virággal;
//   – a Fekete család kettős sírja: a nagymama felén gránit fedlap, a nagyapáén a frissen ásott, nyitott sír (valódi
//     gödör 1,75 m mélyen, a száján át „portálként” rajzolva: a talaj magasságmezőjét nem kell kilyukasztani), mellette földkupac, rajta fejfa,
//     koszorúk szalaggal, a koporsó két gerendán, hevederen a sír fölött (külön, mozgatható tárgy: V.regiok.temeto.koporso);
//   – mécsesek a sírokon: nappal halvány láng, éjjel izzó műanyag pohár, fényudvar és fényfolt (egy példányháló, nincs új
//     fényforrás — a fényszám állandó, a shaderek nem fordulnak újra).
// Kötegelés: a ravatalozó az 'epulet', a sírok, a kerítés és a kellékek a 'kozep' réteg (anyagonként egy háló; a cella a
// streaming-buborékban épül), a tuják példányháló a 'bokor' rétegben, a gaz a 'kis' rétegben (KLASZTER).
// Horgonyok (V.anchors): 'temeto:kapu', 'temeto:sir', 'temeto:koporso', 'temeto:ravatalozo', 'temeto:halottaskocsi'
// (userData.ry: a menetirány), 'temeto:gyaszolo1'…'12' (userData.ry: arccal a sír felé), 'temeto:pap', 'temeto:kijarat',
// 'temeto:uressir1'…'6' (a „halott NPC nem tér vissza” sírhelyei); a 'hely:temeto' a regions.js HELYEK-ből jön.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Epito, hengerGeo, lapGeo, falGeo, oromGeo, dobozGeo } from './geo.js';
import { pbr, koszos } from '../grafika/anyagok.js';
import { tanyaAnyagok } from './tanyahaz.js';
import { talaj } from './terep.js';
import { rng } from './adat.js';
import { padBeton } from './faluhelyek.js';
import { lampaOszlop } from './falu.js';
import { SZEREPLOK } from '../../data/tortenet.js';
import { ph } from './polyhaven.js';
import { FU_KIVAG } from '../grafika/fu.js';

const PI = Math.PI;
/** A temető középe (világ), a kerítés fél-kiterjedése (helyi x kelet, z dél). */
export const TEMETO = { x: 265, z: -90, hx: 24, hz: 20 };
const NAGYAPA = (SZEREPLOK.nagyapa?.nev || 'Fekete Gáspár');
const CSALAD = NAGYAPA.split(' ')[0];
/** Hangolható: a nagyapa évszámai, a nagymama neve (a kettős sírkő), a fénylés napszakai. */
const HANGOL = {
  szuletett: 1941, meghalt: 2026, nagymama: `${CSALAD} ${NAGYAPA.split(' ')[1] || 'Gáspár'}né\nKis Ilona`, nagymamaEv: '1944–2019',
  este: [17.9, 19.0], hajnal: [5.4, 6.6],     // a mécsesek fénylése: ezek közt áll be (óra)
  sirMely: 1.75,                              // a nyitott sír mélysége (m)
};

// ================================================================== anyagok és textúrák
let AN = null;
function vaszonTex(w, h, rajz, o = {}) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; rajz(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = o.lin ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 4;
  if (o.ism) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  if (o.nearest) { t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; }
  return t;
}
/** Csiszolt gránit: apró, sűrű szemcse (földpát, kvarc, csillám) a megadott alapszínen. */
function granitTex(alap, szemcse, seed) {
  const R = rng(seed);
  return vaszonTex(256, 256, (c, w, h) => {
    c.fillStyle = alap; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) { c.fillStyle = szemcse[Math.floor(R() * szemcse.length)]; const s = 0.7 + R() * 2.4; c.globalAlpha = 0.35 + R() * 0.6; c.fillRect(R() * w, R() * h, s, s * (0.6 + R() * 0.8)); }
    c.globalAlpha = 1;
  }, { ism: true });
}
/** Frissen ásott föld: rögös barna alap, sötétebb nedves foltok, világosabb száraz rögök, apró kavics. */
function foldTex() {
  const R = rng(2026);
  const t = vaszonTex(256, 256, (c, w, h) => {
    c.fillStyle = '#5a4130'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) { c.fillStyle = `rgba(${40 + R() * 20},${28 + R() * 14},${20 + R() * 10},0.45)`; c.beginPath(); c.arc(R() * w, R() * h, 4 + R() * 14, 0, PI * 2); c.fill(); }
    for (let i = 0; i < 900; i++) { const r = 1 + R() * 4.5, x = R() * w, y = R() * h, l = 70 + R() * 50;
      c.fillStyle = `rgb(${l + 18},${l * 0.72 + 8},${l * 0.5})`; c.beginPath(); c.ellipse(x, y, r, r * (0.6 + R() * 0.5), R() * 3, 0, PI * 2); c.fill();
      c.fillStyle = 'rgba(25,16,10,0.5)'; c.beginPath(); c.ellipse(x + r * 0.35, y + r * 0.45, r * 0.8, r * 0.35, 0, 0, PI * 2); c.fill(); }
    for (let i = 0; i < 260; i++) { c.fillStyle = ['#9a9184', '#bdb4a4', '#6e665c'][Math.floor(R() * 3)]; c.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2); }
  }, { ism: true });
  return t;
}
/** Sírhant gyepe: zöld alap, rövid fűszál-vonások, itt-ott föld és száraz szál. */
function gyepTex() {
  const R = rng(31337);
  const t = vaszonTex(256, 256, (c, w, h) => {
    c.fillStyle = '#4a6328'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { c.fillStyle = 'rgba(92,70,44,0.35)'; c.beginPath(); c.arc(R() * w, R() * h, 3 + R() * 9, 0, PI * 2); c.fill(); }
    for (let i = 0; i < 4200; i++) { const x = R() * w, y = R() * h, a = -PI / 2 + (R() - 0.5) * 1.4, l = 3 + R() * 6; c.strokeStyle = ['#5d7a30', '#6e8a3a', '#47602a', '#86944a', '#3a5222', '#9a9258'][Math.floor(R() * 6)]; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
  }, { ism: true });
  t.repeat.set(2, 2); return t;
}
/** Színpaletta (16 × 1): a virágok, a mécsesek, a műanyag és a posztó egy anyagon — a geometria uv-je a cella közepére mutat. */
const PAL = ['#b3141a', '#ece8de', '#e2b11e', '#5e2f86', '#d86f8e', '#c4581e', '#3b5a26', '#9a4f2a', '#2c6a38', '#141215',
  '#5a1420', '#2f4f9e', '#cf9e3a', '#77746e', '#e6dcc2', '#223f1b'];
const P = { piros: 0, feher: 1, sarga: 2, lila: 3, rozsa: 4, rozsda: 5, level: 6, terrakotta: 7, kuka: 8, poszto: 9, bordo: 10, kek: 11, arany: 12, szurke: 13, krem: 14, sotetzold: 15 };
const pal = i => [(i + 0.5) / 16, 0.5];
/** Véletlen-sorozat kis seedből is jól szórva (az adat.js Park–Miller-generátora kis seeddel az első húzásokon ~0-t ad). */
const rr = seed => { const r = rng(1 + Math.abs(Math.imul(Math.round(seed) | 0, 2654435761) % 2147483646)); r(); r(); return r; };
function A() {
  if (AN) return AN;
  const M0 = tanyaAnyagok();
  const fel = 'Georgia, "Times New Roman", serif';
  // ---- feliratok atlasza (1024 × 1024, 4 × 8 cella, 256 × 128): fekete gránit alapon aranyozott vésett betű
  const NEVEK = [
    'Kovács János\n1928–1994', 'Szabó Istvánné\nTóth Mária\n1931–2008', 'Nagy Ferenc\n1950–2017', 'Horváth Lajos\n1919–1987',
    'Varga Erzsébet\n1937–2011', 'Kiss Sándor\n1944–2020', 'Molnár Józsefné\n1926–2003', 'Takács Imre\n1958–2015',
    'Farkas Pál\n1922–1979', 'Balogh Ilona\n1940–2022', 'Papp Géza\n1933–1999', 'Juhász Antal\n1912–1968',
    'Lakatos Béla\n1961–2019', 'Szűcs Margit\n1929–2013', 'Bokor László\n1935–2001', 'Oláh Teréz\n1918–1996',
    'Simon Gyula\n1947–2018', 'Fehér Károly\n1925–1990', 'Rácz Jolán\n1939–2016', 'Fazekas Mihály\n1916–1982',
    'Vincze Rozália\n1932–2005', 'Bíró Dénes\n1949–2023', 'Gál Ferencné\n1927–2009', 'Pintér Zoltán\n1966–2021',
    'Szalai István\n1920–1986', 'Kántor Ágnes\n1952–2024', 'Orbán Jenő\n1930–1997', 'Szekeres Rozi\n1945–2010',
  ];
  const granitAlap = (c, x, y, w, h) => {
    c.fillStyle = '#0d0d0f'; c.fillRect(x, y, w, h); const R = rng(x * 7 + y * 3 + 1);
    for (let i = 0; i < w * h / 40; i++) { c.fillStyle = R() < 0.5 ? '#3a3a40' : '#24242a'; c.globalAlpha = 0.5; c.fillRect(x + R() * w, y + R() * h, 1.4, 1.4); }
    c.globalAlpha = 1;
  };
  const arany = (c, szoveg, cx, cy, meret, lh) => {
    const sorok = szoveg.split('\n'); c.textAlign = 'center'; c.textBaseline = 'middle';
    sorok.forEach((s, i) => {
      const f = i === sorok.length - 1 && /\d/.test(s) ? 0.78 : 1;
      c.font = `${Math.round(meret * f)}px ${fel}`;
      const yy = cy + (i - (sorok.length - 1) / 2) * lh;
      c.fillStyle = '#3a2a0c'; c.fillText(s, cx + 1, yy + 1.5);          // a vésés árnyéka
      c.fillStyle = '#e4c068'; c.fillText(s, cx, yy);
    });
  };
  const atlasz = vaszonTex(1024, 1024, (c) => {
    // 0. sor: a Fekete család kettős sírköve (két cella), a nagyapa fejfájának táblája (fa alapon), a „család” sírfelirat
    granitAlap(c, 0, 0, 512, 128);
    c.strokeStyle = '#a88a46'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(256, 18); c.lineTo(256, 110); c.stroke();
    arany(c, `${NAGYAPA}\n${HANGOL.szuletett}–`, 128, 64, 30, 36);
    arany(c, `${HANGOL.nagymama}\n${HANGOL.nagymamaEv}`, 384, 60, 27, 31);
    { // fejfa-tábla: festett deszka, fekete betű
      const g = c.createLinearGradient(512, 0, 768, 128); g.addColorStop(0, '#e8dcc0'); g.addColorStop(1, '#d4c4a0'); c.fillStyle = g; c.fillRect(512, 0, 256, 128);
      c.strokeStyle = '#2a2018'; c.lineWidth = 4; c.strokeRect(518, 6, 244, 116);
      c.fillStyle = '#1a1410'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `bold 31px ${fel}`; c.fillText(NAGYAPA, 640, 46); c.font = `27px ${fel}`; c.fillText(`${HANGOL.szuletett}–${HANGOL.meghalt}`, 640, 88);
    }
    granitAlap(c, 768, 0, 256, 128); arany(c, 'Itt nyugszanak\nszeretteink', 896, 64, 26, 34);
    NEVEK.forEach((n, i) => { const k = i + 4, x = (k % 4) * 256, y = Math.floor(k / 4) * 128; granitAlap(c, x, y, 256, 128);
      // kis kereszt a név fölött
      c.fillStyle = '#d8b460'; c.fillRect(x + 126, y + 8, 3, 18); c.fillRect(x + 120, y + 13, 15, 3);
      arany(c, n, x + 128, y + 72, n.split('\n').length > 2 ? 22 : 27, n.split('\n').length > 2 ? 25 : 32); });
  });
  // ---- koszorúszalag-atlasz (512 × 512, 8 függőleges csík): szalagszín + aranyozott felirat
  const SZALAG = [['#4a2468', 'Nyugodj békében'], ['#f1eee6', 'Szerető unokád'], ['#151416', 'Utolsó üdvözlet'], ['#e9e2cf', 'Kisüstfalva Önkormányzata'],
    ['#6a1420', 'A Rozsdás Kancsó törzsasztala'], ['#f1eee6', 'Fájó szívvel a szomszédok'], ['#2e6a3c', 'Isten veled, Gazsi bácsi'], ['#4a2468', 'Örökké hiányzol']];
  const szalag = vaszonTex(512, 512, (c) => {
    SZALAG.forEach(([sz, t], i) => {
      const x = i * 64; c.fillStyle = sz; c.fillRect(x, 0, 64, 512);
      c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(x + 4, 0, 3, 512); c.fillRect(x + 57, 0, 3, 512);
      c.save(); c.translate(x + 32, 256); c.rotate(PI / 2); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `italic 600 28px ${fel}`; c.fillStyle = sz === '#f1eee6' || sz === '#e9e2cf' ? '#8a6a1e' : '#e2bd62'; c.fillText(t, 0, 0); c.restore();
    });
  });
  // ---- fenyőzöld (koszorú): sötét alap, sűrű rövid tűlevél-vonások
  const feny = vaszonTex(256, 256, (c, w, h) => {
    c.fillStyle = '#2e4a26'; c.fillRect(0, 0, w, h); const R = rng(77);
    for (let i = 0; i < 2600; i++) { const x = R() * w, y = R() * h, a = R() * PI, l = 4 + R() * 7; c.strokeStyle = ['#3f6232', '#4f7438', '#34552a', '#62843f', '#26401f'][Math.floor(R() * 5)]; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
  }, { ism: true });
  // ---- tuja-ágacska (alfa): lapos, legyezős pikkelylevél-ágak
  const tujaTex = vaszonTex(256, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h); const R = rng(12);
    const ag = (x, y, a, l, d) => {
      const n = Math.max(3, Math.floor(l / 3.2));
      for (let i = 0; i < n; i++) {
        const t = i / n, px = x + Math.cos(a) * l * t, py = y + Math.sin(a) * l * t, r = (1 - t * 0.6) * (d ? 2.6 : 1.8);
        c.fillStyle = ['#1d3314', '#26401a', '#30501f', '#3c6026', '#4d742e'][Math.min(4, Math.floor(R() * 3 + t * 2.2))];
        c.beginPath(); c.ellipse(px, py, r * 1.5, r, a, 0, PI * 2); c.fill();
        if (d > 0 && i % 2 === 0 && i > 0) for (const s of [-1, 1]) ag(px, py, a + s * (0.55 + R() * 0.25), l * (0.42 - t * 0.25), d - 1);
      }
    };
    for (let k = 0; k < 6; k++) ag(w / 2 + (R() - 0.5) * 60, h - 4, -PI / 2 + (R() - 0.5) * 0.9, h * (0.7 + R() * 0.25), 2);
  });
  const M = {
    ...M0,
    feliratok: new THREE.MeshStandardMaterial({ name: 'temeto-felirat', map: atlasz, roughness: 0.2, metalness: 0.05 }),
    szalag: new THREE.MeshStandardMaterial({ name: 'temeto-szalag', map: szalag, roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide }),
    granitF: new THREE.MeshStandardMaterial({ name: 'granit-fekete', map: granitTex('#141416', ['#3a3a42', '#26262c', '#55555e', '#0a0a0b'], 3), color: 0xffffff, roughness: 0.16, metalness: 0.05 }),
    granitSz: new THREE.MeshStandardMaterial({ name: 'granit-szurke', map: granitTex('#8d8b88', ['#3a3a3c', '#c8c6c2', '#5c5a58', '#e6e2dc', '#2a2a2c'], 5), roughness: 0.28, metalness: 0.02 }),
    granitV: new THREE.MeshStandardMaterial({ name: 'granit-voros', map: granitTex('#6a3a30', ['#2a1a16', '#9a5a48', '#c08070', '#1a1210', '#7a6a66'], 9), roughness: 0.24, metalness: 0.02 }),
    beton: koszos(pbr('PaintedPlaster010', { meret: 0.9, normal: 1.2, szin: 0xb4b0a6, nev: 'temeto-beton' }), { alapY: -1e4, szin: 0x4e5636, ero: 1.2 }),
    muko: koszos(pbr('PaintedPlaster010', { meret: 0.45, normal: 0.9, szin: 0xc8c2b6, nev: 'temeto-muko' }), { alapY: -1e4, szin: 0x5a5a40, ero: 1.0 }),
    vakolat: koszos(pbr('PaintedPlaster015', { meret: 2.4, normal: 0.6, szin: 0xe8e0cc, nev: 'ravatalozo-fal' }), { alapY: -1e4, fel: 0.7, szin: 0x6a5a48, ero: 1.0 }),
    fa: pbr('Planks012', { meret: 0.7, szin: 0xf2dcc0, nev: 'temeto-fa' }),
    kavics: pbr('Gravel023', { meret: 0.9, szin: 0xb0a694, nev: 'temeto-kavics' }),
    fold: new THREE.MeshStandardMaterial({ name: 'temeto-fold', map: foldTex(), roughness: 0.96, metalness: 0 }),
    // M3a: a nyitott sír fotó-anyagai (Poly Haven, CC0, 2K; ASSETS.md): a fal ásott lösz, ásónyommal; a kupac laza rög
    godorFal: pbr('excavated_soil_wall', { meret: 1.6, normal: 1.4, szin: 0xe2d2b8, vc: true, nev: 'sir-fal' }),
    godorAlj: pbr('brown_mud_03', { meret: 1.1, normal: 1.2, szin: 0xc8b090, vc: true, nev: 'sir-alj' }),
    foldKupac: pbr('excavated_soil_wall', { meret: 1.1, normal: 1.8, szin: 0xcdb89a, nev: 'sir-kupac' }),   // ugyanaz a lösz, mint a sír fala
    hant: new THREE.MeshStandardMaterial({ name: 'temeto-hant', map: gyepTex(), roughness: 0.95, metalness: 0 }),
    paletta: new THREE.MeshStandardMaterial({ name: 'temeto-paletta', map: vaszonTex(16, 1, (c) => PAL.forEach((s, i) => { c.fillStyle = s; c.fillRect(i, 0, 1, 1); }), { nearest: true }), roughness: 0.62, metalness: 0 }),
    koszoru: new THREE.MeshStandardMaterial({ name: 'koszoru-fenyo', map: feny, roughness: 0.9, metalness: 0 }),
    tuja: tujaAnyag(tujaTex),
    tujaMag: new THREE.MeshStandardMaterial({ name: 'tuja-mag', color: 0x1a2c14, roughness: 0.95, metalness: 0 }),
  };
  M.koszoru.map.repeat.set(4, 1);
  // 2026-12-14 (bírálat: „fényes, műanyag hatású vörös test”): a föld matt (érdesség ≥ 0,92, nem fém, gyenge környezeti
  // tükör), és a Poly Haven-lösz vörösét a magyar lösz szalmás barnája felé fakítjuk (a sír fala, alja és a kupac egyformán)
  for (const m of [M.godorFal, M.godorAlj, M.foldKupac]) matt(m, 0.55);
  M.vakolat.map = null;   // a PaintedPlaster015 hámló foltja nagy, sima falon leopárdmintává ismétlődik (templom.js) — a normál és az érdesség marad
  M.fold.userData.alapSzin = M.fold.color.clone();
  // a mécses pohara: a paletta színe éjjel saját fényként átszűrődik (a láng a pohárban)
  M.mecses = new THREE.MeshStandardMaterial({ name: 'mecses', map: M.paletta.map, emissive: 0xffffff, emissiveMap: M.paletta.map, emissiveIntensity: 0, roughness: 0.35, metalness: 0 });
  // a kapuív betűi: átlátszó vászon, kovácsoltvas színnel
  M.ivBetu = new THREE.MeshStandardMaterial({ name: 'kapuiv-betu', map: vaszonTex(1024, 128, (c, w, h) => {
    c.clearRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = `bold 92px ${fel}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('F E L T Á M A D U N K', w / 2, h / 2 + 4);
  }), color: 0x2a2826, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.5 });
  AN = M; return M;
}
/** Matt föld: az ARM érdessége alulról 0,92-re szorítva, fémesség 0, a szín a szürke felé fakítva (fak: 0 = szürke, 1 = eredeti). */
// Derítés (2026-12-14, 3. kör): naplementében a kupac és a gödör átlagos fényereje 18 és 12 volt (a vörös, lapos napfény
// és a bíbor égbolt alatt a sötét lösz elnyelt mindent). A föld-anyagok egy semleges-meleg derítőfényt kapnak, amelynek
// ereje a nap magasságából jön a shaderben (aranyórán teljes, nappal 15%); DERIT_U.hkDerit: szín × erő. Megosztott objektum.
export const DERIT_U = { hkDerit: { value: new THREE.Color(0.95, 0.86, 0.74) } };   // hangolva: kor4 (0,62: kupac 29,5, nyílás 26,1) → kor5
function matt(m, fak) {
  m.envMapIntensity = 0.55;
  const elozo = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    elozo?.call(m, sh, r);
    sh.uniforms.hkDerit = DERIT_U.hkDerit;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 hkDerit;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
  { float dY = normalize(transpose(mat3(viewMatrix)) * directionalLights[0].direction).y;
    float dA = smoothstep(-0.16, 0.0, dY) * (1.0 - smoothstep(0.1, 0.42, dY));   // aranyóra: a nap 0–24° között
    reflectedLight.indirectDiffuse += diffuseColor.rgb * hkDerit * (0.15 + dA); }
#endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', `roughnessFactor = max(roughnessFactor, 0.92); metalnessFactor = 0.0;
  { float fL = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)); diffuseColor.rgb = mix(vec3(fL), diffuseColor.rgb, ${fak.toFixed(2)}) * vec3(1.04, 1.0, 0.9); }
#include <normal_fragment_begin>`);
  };
  const kulcs = m.customProgramCacheKey.bind(m);
  m.customProgramCacheKey = () => kulcs() + '|matt';
}
/** Tuja-lomb: a fa5 lombjának áttetsző-fény trükkje (a nap felől átszűrődik), alfa-vágott ágacska-kártyák. */
function tujaAnyag(map) {
  const m = new THREE.MeshStandardMaterial({ name: 'tuja', map, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.88, metalness: 0 });
  m.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
  {
    vec3 lbL = directionalLights[ 0 ].direction;
    float lbAt = pow( saturate( dot( -geometryViewDir, lbL ) ), 3.0 );
    float lbWrap = saturate( -dot( normal, lbL ) * 0.6 + 0.4 );
    reflectedLight.indirectDiffuse += diffuseColor.rgb * directionalLights[ 0 ].color * RECIPROCAL_PI * ( lbAt * 0.8 + lbWrap * 0.35 ) * vec3( 0.95, 1.05, 0.7 );
  }
#endif`);
  };
  m.customProgramCacheKey = () => 'tuja-atteto1';
  return m;
}

// ================================================================== geometria-segédek
const _cache = new Map();
/** A geometria uv-je mindenhol 0 (a paletta-anyaghoz: az Epito o.uv-je választja a színt). */
function pg(kulcs, f) { if (_cache.has(kulcs)) return _cache.get(kulcs); const g = f(); const u = g.attributes.uv; if (u) for (let i = 0; i < u.count; i++) u.setXY(i, 0, 0); else g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); _cache.set(kulcs, g); return g; }
/** A geometria uv-je 0 (palettás anyaghoz, nem gyorsítótárazott). */
function uvNull(g) { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 0, 0); return g; }
/** Palettás doboz: a dobozGeo méteres uv-je helyett 0 (az o.uv választja a színt). */
function pdoboz(E, x, y, z, w, h, d, ry = 0, rx = 0, rz = 0, o) { return E.add(uvNull(dobozGeo(w, h, d)), A().paletta, x, y, z, ry, rx, rz, o); }
/** Síklap az atlasz egy cellájával (u0, v0, du, dv a textúra arányában; a lap +z felé néz). */
function cellaLap(w, h, u0, v0, du, dv) {
  const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv;
  for (let i = 0; i < u.count; i++) u.setXY(i, u0 + u.getX(i) * du, v0 + u.getY(i) * dv);
  return g;
}
/** A feliratatlasz k-adik cellája (0. sor: 0–1 kettős kő, 2 fejfa-tábla, 3 családi; 4… a nevek). */
function felirat(k, w, h, szeles = 1) { const c = k % 4, r = Math.floor(k / 4); return cellaLap(w, h, c / 4, 1 - (r + 1) / 8, szeles / 4, 1 / 8); }
/** Félgömb-hant (sírhant, földkupac): w × h × l ellipszoid felső fele, zajos, rögös felszínnel; az uv a vízszintes
 *  vetület (méterben), így a textúra nem nyúlik meg a lejtőn. ro: a rögösség (0: sima sírhant, 1: frissen ásott kupac). */
function hantGeo(w, h, l, seed, ro = 0) {
  const g = new THREE.SphereGeometry(1, ro ? 22 : 14, ro ? 11 : 7, 0, PI * 2, 0, PI / 2), p = g.attributes.position, R = rng(seed + 7919);
  const fx = R() * 50, fz = R() * 50;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = Math.sin(x * 3.1 + fx) * Math.cos(z * 2.7 + fz) * 0.5 + Math.sin(x * 7.3 + z * 5.9 + fx) * 0.3 + Math.sin(x * 13.1 - z * 11.7 + fz) * 0.2;
    const k = 1 + (0.06 + ro * 0.1) * n * Math.min(1, y * 3);
    const yy = ro ? Math.pow(y, 0.75) * (1 + 0.18 * n) : y;   // a kupac teteje laposabb, rögös
    p.setXYZ(i, x * w / 2 * k, yy * h, z * l / 2 * k);
  }
  g.computeVertexNormals();
  // uv: háromszögenként a lap normáljához legjobban illő síkra vetítve (a kupac meredek oldalán sem nyúlik csíkká)
  const t = g.toNonIndexed(); t.computeVertexNormals();
  const P = t.attributes.position, uv = t.attributes.uv, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < P.count; i += 3) {
    a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1); c.fromBufferAttribute(P, i + 2);
    const n = c.clone().sub(b).cross(a.clone().sub(b)), ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
    for (let k = 0; k < 3; k++) { const q = [a, b, c][k]; uv.setXY(i + k, ...(ay >= ax && ay >= az ? [q.x, q.z] : ax >= az ? [q.z, q.y] : [q.x, q.y]).map(v => v * 0.9)); }
  }
  g.dispose(); return t;
}
/** Fenyőgally-koszorú csomói (r sugarú abroncs): 44 lapított, elforgatott ikozaéder, a méteres uv a fenyő-textúrához. */
const _kg = new Map();
function koszoruGeo(r) {
  if (_kg.has(r)) return _kg.get(r);
  const R = rng(911 + Math.round(r * 100)), L = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < 44; i++) {
    const a = i / 44 * PI * 2 + R() * 0.1, rr0 = r + (R() - 0.5) * r * 0.22, s = r * (0.16 + R() * 0.07);
    const g = new THREE.IcosahedronGeometry(1, 0).toNonIndexed();
    e.set(R() * 3, R() * 3, R() * 3); q.setFromEuler(e);
    g.applyMatrix4(m.compose(new THREE.Vector3(Math.cos(a) * rr0, Math.sin(a) * rr0, (R() - 0.5) * r * 0.12), q, new THREE.Vector3(s * 1.5, s * 0.8, s)));
    L.push(g);
  }
  const g = mergeGeometries(L, false); g.computeVertexNormals();
  const p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) * 3 + p.getZ(i) * 2; uv[i * 2 + 1] = p.getY(i) * 3; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  _kg.set(r, g); return g;
}
/** Egy kis virágfej (paletta). */
const VIRAG = () => pg('virag', () => new THREE.IcosahedronGeometry(0.034, 0));
const VIRAG2 = () => pg('virag2', () => { const g = new THREE.IcosahedronGeometry(0.052, 1); g.scale(1, 1, 0.6); return g; });
const LEVEL = () => pg('level', () => { const g = new THREE.SphereGeometry(0.17, 9, 5, 0, PI * 2, 0, PI / 2); g.scale(1, 0.75, 1); return g; });

// ================================================================== a temető
/**
 * A temető felépítése. Visszaad: {koporso, sir, horgonyok, mecsesek, sirok}
 * (koporso: a koporsó csoportja — dinamikus, mozgatható; a mission áthelyezheti, pl. a halottaskocsiba).
 */
export function epitTemeto(ctx) {
  const M = A(), CX = TEMETO.x, CZ = TEMETO.z, Y0 = talaj(CX, CZ);
  const ty = (lx, lz) => talaj(CX + lx, CZ + lz) - Y0;
  const R = rr(20261211);
  const Ek = new Epito(), Es = new Epito(), Ep = new Epito(), Eh = new Epito();   // kerítés, sírok, kellékek, ravatalozó
  const LANG = [];          // mécseslángok helye (helyi): [x, y, z, meret]
  const FOLT = [];          // fényfoltok (helyi): [x, y, z, r]
  const W = (lx, lz) => [CX + lx, CZ + lz];
  const utk = (lx, lz, w, d, ry = 0, h = 99) => ctx.utk.obb(CX + lx, CZ + lz, w, d, ry, h);
  const horgonyok = {};
  const SAJAT = new Set(), sajat = (x, z) => SAJAT.add(Math.round(x * 10) + '|' + Math.round(z * 10));   // a temető saját szórt növényei (világ)
  const horgony = (id, lx, lz, y = null, data = {}) => { const o = ctx.horgony('temeto:' + id, CX + lx, CZ + lz, y == null ? null : Y0 + y, { tipus: 'temeto', ...data }); horgonyok[id] = o; return o; };

  // ---------------------------------------------------------------- kerítés
  const HX = TEMETO.hx, HZ = TEMETO.hz;
  /** Betonelem-kerítés két pont közt (helyi): 2 m-es mezők, horonyos oszlop, mezőnként három vízszintes elem. */
  const betonKerites = (ax, az, bx, bz, seed) => {
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 2.0)), ry = Math.atan2(-(bz - az), bx - ax), Rk = rr(seed);
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = ty(x, z);
      Ek.doboz(M.beton, x, y + 0.82, z, 0.15, 1.85, 0.15, ry);
      Ek.doboz(M.beton, x, y + 1.76, z, 0.19, 0.05, 0.19, ry);
      if (i === n) break;
      const t2 = (i + 0.5) / n, mx = ax + (bx - ax) * t2, mz = az + (bz - az) * t2, my = Math.min(ty(x, z), ty(ax + (bx - ax) * (i + 1) / n, az + (bz - az) * (i + 1) / n));
      const hossz = L / n - 0.13;
      for (let k = 0; k < 3; k++) {
        if (Rk() < 0.025) continue;                                          // kitört elem
        const ferde = Rk() < 0.04 ? 0.05 : 0;
        Ek.doboz(M.beton, mx, my + 0.22 + k * 0.5, mz, hossz, 0.47, 0.05, ry, 0, ferde, { uv: [Rk() * 3, Rk() * 2] });
        // a felső elem díszítése: rombuszos áttörés helyett mélyített sáv (a falusi elem két bordája)
        if (k === 2) Ek.doboz(M.beton, mx, my + 1.16, mz, hossz, 0.04, 0.075, ry);
      }
    }
    const cx = (ax + bx) / 2, cz = (az + bz) / 2; utk(cx, cz, Math.abs(bx - ax) + 0.2, Math.abs(bz - az) + 0.2, 0, 2.2);
  };
  betonKerites(-HX, -HZ, HX, -HZ, 11); betonKerites(HX, -HZ, HX, HZ, 12); betonKerites(HX, HZ, -HX, HZ, 13);
  // az út felőli oldal: vakolt pillérek, lábazat, kovácsoltvas mezők; a kapunyílás z = ±1,8
  const KAPU = 1.8;
  const pillerVakolt = (x, z, w, h) => {
    const y = ty(x, z);
    Ek.doboz(M.vakolat, x, y + h / 2 - 0.2, z, w, h + 0.4, w);
    Ek.doboz(M.beton, x, y + h + 0.04, z, w + 0.1, 0.08, w + 0.1);
    Ek.doboz(M.beton, x, y + h + 0.12, z, w - 0.06, 0.08, w - 0.06);
    return y + h + 0.16;
  };
  const vasMezo = (x, z0, z1) => {   // a lábazat a talajt követi, a rács a pillérek közt
    const y = Math.max(ty(x, z0), ty(x, z1)), L = z1 - z0, zc = (z0 + z1) / 2;
    Ek.doboz(M.vakolat, x, y + 0.08, zc, 0.32, 0.6, L);
    Ek.doboz(M.beton, x, y + 0.42, zc, 0.38, 0.06, L);
    for (const yy of [0.58, 1.5]) Ek.doboz(M.vas, x, y + yy, zc, 0.04, 0.045, L);
    for (let zz = z0 + 0.07; zz < z1 - 0.03; zz += 0.13) {
      Ek.doboz(M.vas, x, y + 1.06, zz, 0.022, 1.05, 0.022);
      Ek.add(pg('hegy', () => new THREE.ConeGeometry(0.03, 0.11, 4)), M.vas, x, y + 1.63, zz, PI / 4);
    }
    // középen díszes kör (öntöttvas rozetta)
    Ek.add(pg('rozetta', () => new THREE.TorusGeometry(0.16, 0.017, 5, 16)), M.vas, x, y + 1.04, zc, PI / 2);
  };
  for (const s of [-1, 1]) {
    const zs = [s * (KAPU + 0.3)];
    for (let z = KAPU + 0.3 + 2.75; z < HZ - 0.5; z += 2.75) zs.push(s * z);
    zs.push(s * HZ);
    zs.forEach((z, i) => {
      if (i === 0) return;
      pillerVakolt(-HX, z, 0.42, 1.7);
      const a = Math.min(zs[i - 1], z) + 0.21 + (i === 1 ? 0.12 : 0), b = Math.max(zs[i - 1], z) - 0.21 - (i === 1 ? 0.12 : 0);
      vasMezo(-HX, a, b);
    });
    utk(-HX, s * (KAPU + 0.3 + HZ) / 2, 0.5, HZ - KAPU - 0.3, 0, 2.2);
  }
  // kapupillérek (nagyobbak, gömbbel) és a kétszárnyú kapu, befelé kitárva
  for (const s of [-1, 1]) {
    const z = s * (KAPU + 0.3), yt = pillerVakolt(-HX, z, 0.6, 2.25);
    Ek.add(pg('gomb', () => new THREE.SphereGeometry(0.17, 14, 10)), M.granitSz, -HX, yt + 0.16, z);
    utk(-HX, z, 0.6, 0.6, 0, 2.5);
    // szárny: a pillér belső élén forog, 1,75 m széles, ívelt felső sínnel
    const sz = new THREE.Group(), y0 = ty(-HX, s * KAPU), sw = KAPU - 0.02, nyit = -s * 1.15;   // befelé (kelet felé) kitárva
    const Esz = new Epito();
    for (const yy of [0.12, 0.9]) Esz.doboz(M.vas, 0, yy, s * -sw / 2, 0.04, 0.05, sw);
    for (let k = 0; k <= 12; k++) {
      const t = k / 12, zz = s * -(0.03 + t * (sw - 0.06)), hh = 1.5 + 0.3 * Math.sin(t * PI * 0.5);   // a két szárny közepe felé ívelve emelkedik
      Esz.doboz(M.vas, 0, 0.12 + hh / 2, zz, 0.022, hh, 0.022);
      Esz.add(pg('hegy', () => new THREE.ConeGeometry(0.03, 0.11, 4)), M.vas, 0, 0.12 + hh + 0.05, zz, PI / 4);
    }
    Esz.add(pg('rozetta', () => new THREE.TorusGeometry(0.16, 0.017, 5, 16)), M.vas, 0, 0.55, s * -sw / 2, PI / 2);
    for (const k of [0, 1]) Esz.doboz(M.vas, 0, 0.5, s * -(0.2 + k * (sw - 0.4)), 0.05, 0.9, 0.05);
    sz.add(Esz.epit('kapuszarny')); sz.position.set(CX - HX, Y0 + y0, CZ + s * KAPU); sz.rotation.y = nyit;
    ctx.statikus(sz, 'kozep');
  }
  { // kapuív a két kapupillér közt: két egyenes sín közt a felirat, fölötte lapos kovácsolt ív küllőkkel, a csúcsán kereszt
    const yt = Math.max(ty(-HX, -KAPU - 0.3), ty(-HX, KAPU + 0.3)) + 2.3, r = KAPU + 0.02, lap = 0.38;
    for (const yy of [0, 0.42]) Ek.doboz(M.vas, -HX, yt + yy, 0, 0.045, 0.045, 2 * r);
    Ek.add(new THREE.PlaneGeometry(2 * r - 0.25, 0.34), M.ivBetu, -HX - 0.012, yt + 0.21, 0, -PI / 2);
    const iv = new THREE.TorusGeometry(r, 0.025, 5, 32, PI); iv.scale(1, lap, 1);
    Ek.add(iv, M.vas, -HX, yt + 0.42, 0, PI / 2);
    for (let k = 1; k < 14; k++) { const zz = -r + 2 * r * k / 14, h = lap * Math.sqrt(Math.max(0, r * r - zz * zz)); Ek.doboz(M.vas, -HX, yt + 0.42 + h / 2, zz, 0.018, h, 0.018); }
    Ek.add(pg('rozetta', () => new THREE.TorusGeometry(0.16, 0.017, 5, 16)), M.vas, -HX, yt + 0.42 + lap * r * 0.5, 0, PI / 2);
    Ek.doboz(M.vas, -HX, yt + 0.42 + lap * r + 0.28, 0, 0.04, 0.6, 0.04); Ek.doboz(M.vas, -HX, yt + 0.42 + lap * r + 0.38, 0, 0.04, 0.04, 0.3);
  }
  const ker = Ek.epit('temeto-kerites'); ker.position.set(CX, Y0, CZ); ctx.statikus(ker, 'kozep');

  // ---------------------------------------------------------------- sétányok (kavics, szegélykő)
  /** Kavicssáv (helyi téglalap), 1 m-es rácson a talajra simítva. */
  const kavicsSav = (x0, x1, z0, z1, m = M.kavics, dy = 0.035) => {
    const nx = Math.max(1, Math.ceil(x1 - x0)), nz = Math.max(1, Math.ceil(z1 - z0)), pos = [], uv = [];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const xa = x0 + (x1 - x0) * i / nx, xb = x0 + (x1 - x0) * (i + 1) / nx, za = z0 + (z1 - z0) * j / nz, zb = z0 + (z1 - z0) * (j + 1) / nz;
      const v = [[xa, za], [xa, zb], [xb, zb], [xa, za], [xb, zb], [xb, za]];
      for (const [x, z] of v) { pos.push(x, ty(x, z) + dy, z); uv.push(x + CX, -(z + CZ)); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    Ep.add(g, m, 0, 0, 0, 0, 0, 0, { arnyek: false });
  };
  kavicsSav(-HX - 7.6, -HX, -11, 15);                     // parkoló (az út padkájától a kapuig)
  kavicsSav(-HX, 9.6, -1.3, 1.3);                         // főút
  kavicsSav(-6.05, -3.95, -19, -1.3); kavicsSav(-6.05, -3.95, 1.3, 19);   // keresztút
  kavicsSav(9.6, 13.4, -4.6, 4.6);                        // a ravatalozó előtere
  const szegely = (x0, x1, z) => { for (let x = x0; x < x1 - 0.05; x += 1.0) { const xe = Math.min(x1, x + 1.0), xm = (x + xe) / 2; Ep.doboz(M.beton, xm, ty(xm, z) + 0.03, z, xe - x - 0.02, 0.12, 0.09); } };
  for (const s of [-1, 1]) { szegely(-HX + 0.3, -5.95, s * 1.35); szegely(-4.05, 9.6, s * 1.35); }

  // ---------------------------------------------------------------- mécses, virág, koszorú (a sírok kellékei)
  const mecses = (E, x, y, z, szin) => {
    E.add(pg('mecses', () => hengerGeo(0.043, 0.04, 0.12, 8)), M.mecses, x, y + 0.06, z, 0, 0, 0, { uv: pal(szin), arnyek: false });
    E.add(pg('mecsesTeto', () => hengerGeo(0.046, 0.046, 0.018, 8)), M.rez, x, y + 0.125, z, 0, 0, 0, { arnyek: false });
    LANG.push([x, y + 0.14, z]);
  };
  const csokor = (E, x, y, z, szin, n = 7, Rr = R) => {   // vázában vágott virág
    for (let i = 0; i < n; i++) { const a = Rr() * PI * 2, r = Rr() * 0.07; E.add(VIRAG(), M.paletta, x + Math.cos(a) * r, y + 0.22 + Rr() * 0.12, z + Math.sin(a) * r, 0, 0, 0, { uv: pal(i % 3 === 2 ? P.feher : szin), arnyek: false }); }
    for (let i = 0; i < 4; i++) E.add(pg('szar', () => hengerGeo(0.006, 0.006, 0.24, 3)), M.paletta, x + (Rr() - 0.5) * 0.06, y + 0.12, z + (Rr() - 0.5) * 0.06, 0, (Rr() - 0.5) * 0.4, (Rr() - 0.5) * 0.4, { uv: pal(P.level), arnyek: false });
  };
  const krizantem = (E, x, y, z, szin, Rr = R) => {      // cserepes krizantém (ősszel minden sírra kerül)
    E.add(pg('cserep', () => hengerGeo(0.11, 0.085, 0.16, 10)), M.paletta, x, y + 0.08, z, 0, 0, 0, { uv: pal(P.terrakotta) });
    E.add(LEVEL(), M.paletta, x, y + 0.14, z, Rr() * 6, 0, 0, { uv: pal(P.sotetzold) });
    for (let i = 0; i < 16; i++) { const a = Rr() * PI * 2, e = Rr() * 1.2; E.add(VIRAG(), M.paletta, x + Math.cos(a) * Math.sin(e) * 0.15, y + 0.15 + Math.cos(e) * 0.12, z + Math.sin(a) * Math.sin(e) * 0.15, 0, 0, 0, { uv: pal(szin), arnyek: false }); }
  };
  /** Koszorú: fenyőzöld abroncs, alul virágcsokor, két lelógó szalag (a szalag-atlasz k-adik csíkja). A +z felé néz. */
  const koszoru = (E, x, y, z, ry, dol, szin, k, r = 0.34) => {
    const o = new THREE.Object3D(); o.position.set(x, y, z); o.rotation.set(-dol, ry, 0, 'YXZ'); o.updateMatrix();
    const at = (lx, ly, lz) => new THREE.Vector3(lx, ly, lz).applyMatrix4(o.matrix);
    // az abroncs: fenyőgally-csomókból (nem sima tórusz): a körív mentén szórt, lapított gömbcsomók
    E.add(pg('koszoruMag' + r, () => new THREE.TorusGeometry(r, r * 0.17, 5, 18)), M.koszoru, x, y, z, ry, -dol);
    E.add(koszoruGeo(r), M.koszoru, x, y, z, ry, -dol);
    // a virágdísz: az abroncs alsó harmadán sűrű csokor (rózsa, szegfű, krizantém), a tetején kisebb kísérő csokor
    const Rv = rr(Math.round(x * 131 + z * 71 + k));
    for (let i = 0; i < 26; i++) { const a = -PI / 2 + (Rv() - 0.5) * 1.9, rr2 = r + (Rv() - 0.5) * r * 0.45, p = at(Math.cos(a) * rr2, Math.sin(a) * rr2, 0.05 + Rv() * 0.05); E.add(VIRAG2(), M.paletta, p.x, p.y, p.z, ry, -dol, 0, { uv: pal(Rv() < 0.28 ? P.feher : Rv() < 0.15 ? P.sarga : szin), arnyek: false }); }
    for (let i = 0; i < 7; i++) { const a = PI / 2 + (Rv() - 0.5) * 0.7, p = at(Math.cos(a) * r, Math.sin(a) * r, 0.06); E.add(VIRAG(), M.paletta, p.x, p.y, p.z, 0, 0, 0, { uv: pal(i % 3 ? szin : P.feher), arnyek: false }); }
    for (const s of [-1, 1]) {
      const p = at(s * 0.06, -r - 0.27, 0.06);
      E.add(cellaLap(0.075, 0.55, k / 8, 0, 1 / 8, 1), M.szalag, p.x, p.y, p.z, ry, -dol, s * 0.12, { arnyek: false });
    }
  };

  // ---------------------------------------------------------------- sírok
  const sirok = [];
  /** dir: +1 = a fejrész délen (a kő észak felé, a főút felé néz), −1 = a fejrész északon. */
  const sir = (lx, lz, dir, tipus, nev, Rr) => {
    const ryF = dir > 0 ? PI : 0, hz = lz + dir * 0.98;   // a kő helye; a felirat a −dir irányba néz
    let yb = -1e9; for (const [dx, dz] of [[-0.5, -1.1], [0.5, -1.1], [-0.5, 1.1], [0.5, 1.1]]) yb = Math.max(yb, ty(lx + dx, lz + dz));
    const E = new Epito(), kofelé = -dir;
    const kellek = (y, sok) => {   // mécsesek, virág a fedlapon / a kő előtt
      const zk = hz + kofelé * 0.34;
      const n = sok ? 1 + Math.floor(Rr() * 3) : (Rr() < 0.45 ? 1 : 0);
      for (let i = 0; i < n; i++) mecses(E, lx + (i - (n - 1) / 2) * 0.13 + (Rr() - 0.5) * 0.04, y, zk + (Rr() - 0.5) * 0.06, [P.piros, P.piros, P.feher, P.rozsda, P.bordo][Math.floor(Rr() * 5)]);
      if (Rr() < 0.55) krizantem(E, lx + (Rr() < 0.5 ? -0.28 : 0.28), y, lz + kofelé * -0.2 + (Rr() - 0.5) * 0.4, [P.sarga, P.feher, P.lila, P.rozsda, P.rozsa][Math.floor(Rr() * 5)], Rr);
      if (n) FOLT.push([lx, y + 0.01, zk, 0.55]);
    };
    if (tipus === 'granit' || tipus === 'granitSz' || tipus === 'granitV') {
      const m = tipus === 'granit' ? M.granitF : tipus === 'granitSz' ? M.granitSz : M.granitV;
      const kh = 0.2;
      for (const sx of [-1, 1]) E.doboz(m, lx + sx * 0.47, yb + kh / 2 - 0.06, lz, 0.12, kh + 0.12, 2.1);
      for (const sz of [-1, 1]) E.doboz(m, lx, yb + kh / 2 - 0.06, lz + sz * 0.99, 0.82, kh + 0.12, 0.12);
      const fedett = Rr() < 0.7;
      if (fedett) E.doboz(m, lx, yb + kh + 0.02, lz - dir * 0.12, 0.84, 0.05, 1.78);
      else kavicsLap(E, lx, yb + kh - 0.04, lz, 0.82, 1.86);
      // a kő: talapzat + tábla, egyenes vagy íves tetővel
      E.doboz(m, lx, yb + kh + 0.06, hz, 1.0, 0.14, 0.3);
      const ivesKo = Rr() < 0.45, kh2 = 0.72 + Rr() * 0.32, kw = ivesKo ? 0.9 : 0.78 + Rr() * 0.14, y0 = yb + kh + 0.13;
      E.doboz(m, lx, y0 + kh2 / 2, hz, kw, kh2, 0.13);
      if (ivesKo) E.add(pg('ivteto', () => { const g = hengerGeo(0.45, 0.45, 0.13, 20); g.rotateX(PI / 2); g.scale(1, 0.32, 1); return g; }), m, lx, y0 + kh2, hz, 0, 0, 0);
      E.add(felirat(nev, kw * 0.82, kw * 0.41), M.feliratok, lx, y0 + kh2 * 0.6, hz + kofelé * 0.067, ryF, 0, 0, { arnyek: false });
      // gránit váza
      if (Rr() < 0.6) { const vx = lx + (Rr() < 0.5 ? -0.3 : 0.3), vz = hz + kofelé * 0.3; E.add(pg('vaza', () => hengerGeo(0.07, 0.05, 0.22, 10)), m, vx, yb + kh + 0.15, vz); csokor(E, vx, yb + kh + 0.05, vz, [P.piros, P.feher, P.sarga, P.rozsa][Math.floor(Rr() * 4)], 7, Rr); }
      kellek(yb + kh + 0.045, true);
      utk(lx, lz, 1.06, 2.2, 0, 0.45);
    } else if (tipus === 'muko') {
      const kh = 0.28;
      for (const sx of [-1, 1]) E.doboz(M.muko, lx + sx * 0.46, yb + kh / 2 - 0.08, lz, 0.1, kh + 0.16, 2.0);
      for (const sz of [-1, 1]) E.doboz(M.muko, lx, yb + kh / 2 - 0.08, lz + sz * 0.95, 0.82, kh + 0.16, 0.1);
      if (Rr() < 0.5) kavicsLap(E, lx, yb + kh - 0.07, lz, 0.82, 1.8); else E.add(hantGeo(0.78, 0.16, 1.75, Math.floor(Rr() * 1e6)), M.hant, lx, yb + 0.05, lz);
      const kh2 = 0.75 + Rr() * 0.2;
      E.doboz(M.muko, lx, yb + kh2 / 2, hz, 0.66, kh2, 0.12);
      E.doboz(M.muko, lx, yb + kh2 + 0.04, hz, 0.74, 0.08, 0.17);
      // kereszt a kő tetején
      E.doboz(M.muko, lx, yb + kh2 + 0.36, hz, 0.09, 0.56, 0.09); E.doboz(M.muko, lx, yb + kh2 + 0.45, hz, 0.36, 0.09, 0.09);
      // fekete tábla a műkőn
      E.doboz(M.granitF, lx, yb + kh2 * 0.62, hz + kofelé * 0.065, 0.5, 0.27, 0.012);
      E.add(felirat(nev, 0.46, 0.23), M.feliratok, lx, yb + kh2 * 0.62, hz + kofelé * 0.072, ryF, 0, 0, { arnyek: false });
      kellek(yb + kh - 0.04, Rr() < 0.6);
      utk(lx, lz, 1.0, 2.1, 0, 0.45);
    } else if (tipus === 'fa' || tipus === 'kopjafa') {
      E.add(hantGeo(0.85, 0.3, 1.9, Math.floor(Rr() * 1e6)), M.hant, lx, yb - 0.04, lz);
      const ky = ty(lx, hz);
      if (tipus === 'fa') {   // fejfa bádogtetővel
        E.doboz(M.fa, lx, ky + 0.55, hz, 0.12, 1.3, 0.09);
        E.doboz(M.fa, lx, ky + 0.95, hz, 0.56, 0.1, 0.08);
        for (const s of [-1, 1]) E.doboz(M.badog, lx + s * 0.14, ky + 1.27, hz, 0.32, 0.015, 0.2, 0, 0, s * 0.5);
        E.doboz(M.granitF, lx, ky + 0.68, hz + kofelé * 0.05, 0.1, 0.13, 0.01);
      } else {                 // kopjafa: faragott oszlop, rovátkák, csúcsos fejrész
        E.doboz(M.fa, lx, ky + 0.7, hz, 0.15, 1.5, 0.12);
        for (const yy of [0.5, 0.85, 1.15]) E.doboz(M.fa, lx, ky + yy, hz, 0.19, 0.05, 0.15);
        E.add(pg('kopjafej', () => new THREE.ConeGeometry(0.11, 0.28, 4)), M.fa, lx, ky + 1.58, hz, PI / 4);
        E.add(pg('kopjagomb', () => new THREE.OctahedronGeometry(0.09, 0)), M.fa, lx, ky + 1.33, hz);
      }
      kellek(ty(lx, hz + kofelé * 0.34) + 0.02, Rr() < 0.5);
      utk(lx, lz, 0.9, 2.0, 0, 0.35);
    } else if (tipus === 'vas') {   // régi öntöttvas kereszt kőtalpon, hanton
      E.add(hantGeo(0.8, 0.22, 1.8, Math.floor(Rr() * 1e6)), M.hant, lx, yb - 0.05, lz);
      const ky = ty(lx, hz);
      E.doboz(M.muko, lx, ky + 0.12, hz, 0.42, 0.34, 0.3);
      const m = Rr() < 0.6 ? M.rozsda : M.vas;
      E.doboz(m, lx, ky + 0.82, hz, 0.06, 1.1, 0.04); E.doboz(m, lx, ky + 1.1, hz, 0.56, 0.06, 0.04);
      E.add(pg('vaskor', () => new THREE.TorusGeometry(0.13, 0.014, 5, 16)), m, lx, ky + 1.1, hz);
      for (const [dx, dy] of [[0, 1.4], [-0.3, 1.1], [0.3, 1.1]]) E.add(pg('vasgomb', () => new THREE.SphereGeometry(0.04, 8, 6)), m, lx + dx, ky + dy, hz);
      pdoboz(E, lx, ky + 0.9, hz + kofelé * 0.03, 0.12, 0.16, 0.01, 0, 0, 0, { uv: pal(P.krem) });   // zománctábla
      if (Rr() < 0.4) mecses(E, lx + 0.08, ky + 0.29, hz + kofelé * 0.05, P.piros);
      { sajat(CX + lx + 0.3, CZ + lz); ctx.szoro.addKlaszter('fu', CX + lx + 0.3, Y0 + yb, CZ + lz, 0.9, Rr() * 6); }
      utk(lx, lz, 0.9, 1.9, 0, 0.35);
    } else if (tipus === 'elhagyott') {   // besüppedt hant, megdőlt fejfa vagy ledőlt műkő, gaz
      E.add(hantGeo(0.8, 0.1, 1.7, Math.floor(Rr() * 1e6)), M.hant, lx, yb - 0.04, lz);
      const ky = ty(lx, hz);
      if (Rr() < 0.55) { E.doboz(M.fa, lx, ky + 0.42, hz, 0.1, 1.0, 0.08, Rr() * 0.4, 0.12 * kofelé, (Rr() - 0.5) * 0.5); E.doboz(M.fa, lx + 0.05, ky + 0.66, hz - kofelé * 0.04, 0.48, 0.08, 0.07, 0.2, 0, 0.25); }
      else { E.doboz(M.muko, lx, ky + 0.06, hz + kofelé * 0.45, 0.62, 0.12, 0.8, 0.15, 0, 0.06); E.doboz(M.muko, lx - 0.1, ky + 0.28, hz, 0.62, 0.36, 0.12, 0.1, 0, 0.2); }
      for (let i = 0; i < 3; i++) { const gx = CX + lx + (Rr() - 0.5) * 0.6, gz = CZ + lz + (Rr() - 0.5) * 1.4; sajat(gx, gz); ctx.szoro.addKlaszter(i ? 'nad' : 'fu2', gx, Y0 + yb, gz, 0.8 + Rr() * 0.4, Rr() * 6); }
      utk(lx, lz, 0.85, 1.9, 0, 0.3);
    }
    { const g = E.epit('temeto-sir'); g.position.set(CX, Y0, CZ); ctx.statikus(g, 'kozep'); }
    sirok.push({ x: CX + lx, z: CZ + lz, tipus });
  };
  function kavicsLap(E, x, y, z, w, d) { E.add(pg('kavlap' + w + 'x' + d, () => { const g = new THREE.PlaneGeometry(w, d); g.rotateX(-PI / 2); return g; }), M.kavics, x, y, z, 0, 0, 0, { arnyek: false }); }

  // a parcella: oszlopok és sorok; a fenntartott helyek (a Fekete-sír köre, a kapu melletti kellékek, a keresztút) üresen
  const OSZLOP = []; for (let x = -21.4; x <= 9.4; x += 2.2) if (Math.abs(x + 5.0) > 1.6) OSZLOP.push(+x.toFixed(2));
  const SOR = [3.35, 6.6, 9.85, 13.1];
  const foglalt = (x, z) =>
    (z < 0 && z > -8.3 && x > -3.4 && x < 4.4) ||   // a Fekete család sírja, a földkupac, a gyászolók
    (Math.abs(z) < 4.6 && x < -20.2);              // vízcsap, konténer a kapu mellett
  const URES = [];
  let nevI = 0;
  const TIPUSOK = [['granit', 0.34], ['granitSz', 0.1], ['granitV', 0.07], ['muko', 0.24], ['fa', 0.09], ['kopjafa', 0.05], ['vas', 0.04], ['elhagyott', 0.07]];
  const valaszt = (Rr, regi) => {
    let r = Rr();
    if (regi) return r < 0.35 ? 'vas' : r < 0.6 ? 'elhagyott' : r < 0.8 ? 'fa' : 'muko';
    for (const [t, p] of TIPUSOK) { if (r < p) return t; r -= p; }
    return 'granit';
  };
  for (const s of [-1, 1]) for (const [si, sz] of SOR.entries()) for (const x of OSZLOP) {
    const z = s * sz;
    if (foglalt(x, z)) continue;
    const Rr = rr(((x + 50) * 97 + (z + 50) * 131));
    // üres sírhely: az első két sorban a jövő sírjai (horgony); a hátsó sor a régi, ritkuló parcella
    if (Rr() < (si === 3 ? 0.7 : 0.25 + si * 0.08)) { if (si < 2) URES.push([x, z]); continue; }
    const regi = si === 3;
    sir(x, z, -1, valaszt(Rr, regi), 4 + (nevI++ % 28), Rr);   // minden sírkő dél felé néz (a sorok egy irányba)
  }
  // a régi rész a ravatalozó két oldalán: öntöttvas keresztek, fejfák, elhagyott sírok
  for (const s of [-1, 1]) for (const z of [11.4]) for (const x of [15.2, 17.5, 19.8, 22.1]) {
    const Rr = rr((x * 53 + (s * z + 40) * 71));
    if (Rr() < 0.25) continue;
    sir(x, s * z, -1, valaszt(Rr, true), 4 + (nevI++ % 28), Rr);
  }

  // ---------------------------------------------------------------- a Fekete család sírja
  // a főút északi oldalán; a fejrész északon (Fi = −1), a kettős sírkő dél felé, a főút felé néz (déli fényben olvasható,
  // a gyászolók a főúton állnak)
  const SIR = { x: 0.6, z: -3.5, hx: 0.56, hz: 1.2 }, Fi = -1, ryK = Fi > 0 ? PI : 0;   // a nyitott sír (helyi), fél-kiterjedés
  const yS = Math.max(ty(SIR.x - 0.6, SIR.z - 1.3), ty(SIR.x + 0.6, SIR.z + 1.3), ty(SIR.x, SIR.z));
  { // a nagymama fele: fekete gránit keret és fedlap; a közös kő a fejrésznél
    const lx = -0.72, E = Es, m = M.granitF;   // Es: a Fekete-sír (a nagymama fele, a kő)
    for (const sx of [-1, 1]) E.doboz(m, lx + sx * 0.47, yS + 0.04, SIR.z, 0.12, 0.32, 2.3);
    E.doboz(m, lx, yS + 0.04, SIR.z - Fi * 1.09, 0.82, 0.32, 0.12);
    E.doboz(m, lx, yS + 0.22, SIR.z, 0.84, 0.05, 2.1);
    const hz = SIR.z + Fi * 1.42, yk = yS + 0.1;
    E.doboz(m, -0.06, yk + 0.06, hz, 2.5, 0.14, 0.34);
    E.doboz(m, -0.06, yk + 0.13 + 0.5, hz, 2.3, 1.0, 0.14);
    E.add(pg('ketiv', () => { const g = hengerGeo(1.15, 1.15, 0.14, 28); g.rotateX(PI / 2); g.scale(1, 0.2, 1); return g; }), m, -0.06, yk + 1.13, hz);
    E.add(felirat(0, 2.0, 0.5, 2), M.feliratok, -0.06, yk + 0.72, hz - Fi * 0.071, ryK, 0, 0, { arnyek: false });
    E.doboz(M.rez, -0.06, yk + 1.19, hz - Fi * 0.075, 0.03, 0.22, 0.01); E.doboz(M.rez, -0.06, yk + 1.23, hz - Fi * 0.075, 0.12, 0.03, 0.01);
    // a nagymama sírján: mécsessor, két váza
    for (let i = 0; i < 6; i++) mecses(E, lx - 0.3 + i * 0.12, yS + 0.245, SIR.z + Fi * (0.75 + (i % 2) * 0.08), [P.piros, P.feher, P.piros, P.rozsda, P.piros, P.feher][i]);
    for (const vx of [-0.62, 0.5]) { E.add(pg('vaza', () => hengerGeo(0.07, 0.05, 0.22, 10)), m, vx, yk + 0.24, hz - Fi * 0.3); csokor(E, vx, yk + 0.14, hz - Fi * 0.3, vx < 0 ? P.feher : P.piros, 9); }
    FOLT.push([lx, yS + 0.25, SIR.z + Fi * 0.8, 0.8]);
    utk(lx, SIR.z, 1.06, 2.4, 0, 0.5); utk(-0.06, hz, 2.5, 0.4, 0, 1.6);
  }
  { // a nyitott sír: deszkakeret a perem körül (zsaluzat), a mélység interior mapping
    const { x, z, hx, hz } = SIR, E = Es;
    for (const s of [-1, 1]) {
      E.doboz(M.fa, x + s * (hx + 0.05), yS + 0.04, z, 0.1, 0.18, 2 * hz + 0.2);
      E.doboz(M.fa, x, yS + 0.04, z + s * (hz + 0.05), 2 * hx, 0.18, 0.1);
    }
    // M3a (2026-12-13/14): valódi gödör — a talaj magasságmezője nem lyukasztható, ezért a gödör falai és alja valódi
    // geometria a talaj alatt, és „portálként” csak a sír száján át rajzolódnak (sirGodor): a talajt a szájban felülírják,
    // a sír előtt álló tárgyakat nem. A fény, az árnyék, a köd és a parallaxis valódi; a mélységpufferben a száj síkja áll.
    const godor = sirGodor(M, CX + x, Y0 + yS + 0.1, CZ + z, hx, hz, HANGOL.sirMely);
    FU_KIVAG.push([CX + x - hx - 0.3, CZ + z - hz - 0.3, CX + x + hx + 0.3, CZ + z + hz + 0.3]);   // a sírba és a deszkák közé ne nőjön fű
    for (const g of godor) ctx.dinamikus(g);   // NEM statikus: a kötegelő anyagonként összevonna, és elveszne a rajzolási sorrend
    // földkupac (frissen ásott löszös föld, kelet felé), a lábánál zöld műfű-takaró, a tetején a fejfa
    E.add(hantGeo(1.8, 0.8, 2.8, 4242, 1), M.foldKupac, x + 1.8, yS - 0.1, z - Fi * 0.05);
    E.add(hantGeo(1.2, 0.5, 1.5, 4243, 1), M.foldKupac, x + 2.35, yS - 0.05, z - Fi * 0.95);
    for (let i = 0; i < 40; i++) { const a = R() * PI * 2, r = 1.0 + R() * 0.6, gx = x + 1.8 + Math.cos(a) * r * 0.75, gz = z + Math.sin(a) * r * 1.2; E.add(pg('rog', () => new THREE.DodecahedronGeometry(0.06, 0)), M.foldKupac, gx, ty(gx, gz) + 0.02, gz, R() * 3, R() * 3, R() * 3); }   // rögök a kupac lábánál
    // rögök a kupac tetején és oldalán (2026-12-14, bírálat: a kupac sima „test” volt): három méret, félig a földbe ülve
    for (let i = 0; i < 46; i++) {
      const a = R() * PI * 2, r = Math.sqrt(R()) * 0.85, dx = Math.cos(a) * r * 0.9, dz = Math.sin(a) * r * 1.4;
      const hh = 0.8 * Math.pow(Math.max(0, 1 - r * r), 0.375) * 0.94, m = i % 3;
      E.add(pg('rogK' + m, () => new THREE.DodecahedronGeometry([0.05, 0.08, 0.11][m], 0).scale(1, 0.62, 0.84)), M.foldKupac, x + 1.8 + dx, yS - 0.1 + hh, z - Fi * 0.05 + dz, R() * 3, R() * 3, R() * 3, { arnyek: m === 2 });
    }
    // rögök a sír peremén (a kiemelt föld lepereg), a nyugati (gyászolók felőli) oldalon kevesebb
    for (let i = 0; i < 26; i++) { const s = R() < 0.75 ? 1 : -1, gx = x + s * (hx + 0.16 + R() * 0.35), gz = z + (R() - 0.5) * 2 * hz; E.add(pg('rog2', () => new THREE.DodecahedronGeometry(0.045, 0)), M.foldKupac, gx, ty(gx, gz) + 0.015, gz, R() * 3, R() * 3, R() * 3, { arnyek: false }); }
    // két ásó a kupacba szúrva (Poly Haven rusted_spade_01, ha be van töltve), és két járódeszka a sír hosszanti oldalán
    for (const [dx, dz, rz, ry] of [[2.05, -0.55, -0.32, 0.4], [1.55, 0.75, 0.26, -0.9]]) {
      const ax = x + dx, az = z + Fi * dz, asoG = ph('rusted_spade_01', 0, 0, 0, ry);
      asoG.name = 'temeto:aso';   // a próba (probe_temeto 1.) a temető saját tárgyait névről ismeri fel
      if (asoG.children.length) { asoG.position.set(CX + ax, Y0 + ty(ax, az) + 0.32, CZ + az); asoG.rotation.set(0, ry, rz); asoG.updateMatrixWorld(true); ctx.statikus(asoG, 'kozep'); }
    }
    for (const s of [-1, 1]) E.doboz(M.fa, x + s * (hx + 0.42), yS + 0.035, z + s * 0.08, 0.28, 0.045, 2.6, s * 0.03);
    E.add(uvNull(new THREE.PlaneGeometry(0.9, 2.5).rotateX(-PI / 2)), M.paletta, x + 1.0, yS + 0.075, z, 0, 0, -0.32, { uv: pal(P.level), arnyek: false });
    { const fx = x + 1.7, fz = z + Fi * 1.05, fy = yS + 0.5;
      E.doboz(M.fa, fx, fy + 0.55, fz, 0.12, 1.5, 0.08, 0, -Fi * 0.04);
      E.doboz(M.fa, fx, fy + 0.95, fz, 0.66, 0.1, 0.08);
      E.add(felirat(2, 0.5, 0.25), M.feliratok, fx, fy + 0.62, fz - Fi * 0.045, ryK, 0, 0, { arnyek: false }); }
    // gerendák a sír fölött, hevederek
    const yg = yS + 0.19;
    for (const dz of [-0.6, 0.6]) E.doboz(M.fa, x, yg, z + dz, 1.7, 0.1, 0.1);
    for (const dz of [-0.48, 0.48]) {   // heveder: a gerendákon a koporsó alatt, a keret fölött a földre hajlik, a vége feltekerve
      pdoboz(E, x, yg + 0.056, z + dz, 1.3, 0.012, 0.06, 0, 0, 0, { uv: pal(P.rozsda) });
      for (const s of [-1, 1]) {
        const ya = yg + 0.056, yb = ty(x + s * 1.05, z + dz) + 0.01, dl = Math.hypot(0.4, ya - yb);
        pdoboz(E, x + s * 0.85, (ya + yb) / 2, z + dz, dl, 0.012, 0.06, 0, 0, s * -Math.atan2(ya - yb, 0.4), { uv: pal(P.rozsda) });
        E.add(pg('tekercs', () => new THREE.TorusGeometry(0.07, 0.025, 5, 10)), M.paletta, x + s * 1.15, yb + 0.03, z + dz, 0, -PI / 2, 0, { uv: pal(P.rozsda) });
      }
    }
    // koszorúk: a kupacnak és a sírkőnek támasztva, három állványon (a ry a −Fi tükrözése: PI − ry)
    const T = ry => Fi > 0 ? ry : PI - ry;
    koszoru(E, x + 1.02, yS + 0.42, z - Fi * 0.65, T(-2.25), 0.6, P.feher, 1);
    koszoru(E, x + 1.05, yS + 0.46, z + Fi * 0.35, T(-2.0), 0.62, P.piros, 6);
    koszoru(E, x + 1.25, yS + 0.62, z + Fi * 1.15, T(-2.6), 0.5, P.lila, 0, 0.3);
    koszoru(E, -1.0, yS + 0.66, z + Fi * 1.06, ryK, 0.22, P.sarga, 3, 0.3);        // a nagymama sírkövének támasztva
    for (const [kx, kz, ry, szin, k] of [[-1.95, 5.45, PI - 0.35, P.feher, 2], [3.3, 5.5, PI + 0.4, P.rozsa, 5], [3.55, 3.4, -PI / 2 - 0.2, P.sarga, 7]]) {
      const kzz = Fi * kz, r2 = T(ry), yy = ty(kx, kzz);
      for (const s of [-1, 1]) E.doboz(M.fa, kx + Math.sin(r2) * -0.12 + Math.cos(r2) * s * 0.25, yy + 0.55, kzz + Math.cos(r2) * -0.12 - Math.sin(r2) * s * 0.25, 0.04, 1.15, 0.04, r2, 0.1);
      E.doboz(M.fa, kx - Math.sin(r2) * 0.28, yy + 0.5, kzz - Math.cos(r2) * 0.28, 0.04, 1.05, 0.04, r2, -0.32);
      koszoru(E, kx, yy + 0.85, kzz, r2, 0.12, szin, k);
    }
    // mécsesek a sír lábánál (a gyászolók gyújtják)
    for (let i = 0; i < 7; i++) { const mx = x - 0.35 + i * 0.12, mz = z - Fi * (hz + 0.42 + (i % 2) * 0.08); mecses(E, mx, ty(mx, mz), mz, [P.piros, P.feher, P.piros, P.piros, P.rozsda, P.feher, P.piros][i]); }
    FOLT.push([x, ty(x, z - Fi * (hz + 0.46)), z - Fi * (hz + 0.46), 0.9]);
    utk(x + 1.85, z, 1.8, 2.8, 0, 0.9);       // a földkupac
    utk(x, z, 2 * hx + 0.25, 2 * hz + 0.25, 0, 0.5);   // a sír (ne lépjen bele senki)
  }
  // a koporsó: dinamikus (a jelenet mozgathatja, a halottaskocsiba teheti), a gerendákon a sír fölött
  const koporso = koporsoObj(M);
  koporso.position.set(CX + SIR.x, Y0 + yS + 0.245, CZ + SIR.z); koporso.rotation.y = Fi > 0 ? 0 : PI;   // a feszület a fejrész felé
  ctx.dinamikus(koporso);
  const koporsoUtk = utk(SIR.x, SIR.z, 0.72, 2.05, 0, 0.8);

  // ---------------------------------------------------------------- ravatalozó
  const RV = { x0: 13.2, x1: 21.6, hz: 3.8, fal: 3.5 };
  let yR;
  {
    const E = Eh, { x0, x1, hz } = RV, cx = (x0 + x1) / 2, D = x1 - x0;
    let lo = 1e9, hi = -1e9; for (const [x, z] of [[x0 - 1.6, -hz], [x0 - 1.6, hz], [x1, -hz], [x1, hz], [cx, 0]]) { const y = ty(x, z); lo = Math.min(lo, y); hi = Math.max(hi, y); }
    yR = hi + 0.42; const Y = yR, H = RV.fal;
    // a vakolat kosza: a lábazatnál felfröccsent sár, az eresz alól lefolyó csíkok (a kapupillérek is ezt az anyagot viselik)
    { const k = M.vakolat.userData.kosz; k.kAlap.value = Y0 + lo; k.kEresz.value = Y0 + Y + H; }
    // lábazat, lépcső
    E.doboz(M.beton, cx, (lo - 0.3 + Y) / 2, 0, D + 0.3, Y - lo + 0.3, 2 * hz + 0.3);
    for (let i = 0; i < 3; i++) { const h = (Y - lo + 0.05) * (3 - i) / 3; E.doboz(M.beton, x0 - 0.45 - i * 0.38, lo - 0.05 + h / 2, 0, 0.4, h, 4.2 - i * 0.2); }
    // falak: hátsó, két oldalsó (üvegtégla ablakkal); a homlokzat nyitott, két pillérrel
    E.doboz(M.vakolat, x1 - 0.15, Y + H / 2, 0, 0.3, H, 2 * hz);
    for (const s of [-1, 1]) {
      E.add(falGeo(D, H, 0.3, [{ x: 1.4, y: 1.15, w: 1.1, h: 1.35 }]), M.vakolat, cx, Y, s * (hz - 0.15), 0);
      // üvegtégla-ablak: rácsos osztás
      E.doboz(M.uveg, cx + 1.4, Y + 1.15 + 0.675, s * (hz - 0.15), 1.1, 1.35, 0.06);
      for (let k = 1; k < 5; k++) E.doboz(M.beton, cx + 1.4 - 0.55 + k * 0.22, Y + 1.825, s * (hz - 0.15), 0.025, 1.35, 0.1);
      for (let k = 1; k < 6; k++) E.doboz(M.beton, cx + 1.4, Y + 1.15 + k * 0.225, s * (hz - 0.15), 1.1, 0.025, 0.1);
      E.doboz(M.beton, cx + 1.4, Y + 1.1, s * (hz + 0.02), 1.3, 0.06, 0.16);
    }
    for (const s of [-1, 1]) { E.doboz(M.vakolat, x0 + 0.25, Y + H / 2, s * 2.15, 0.5, H, 0.5); E.doboz(M.beton, x0 + 0.25, Y + 0.12, s * 2.15, 0.58, 0.24, 0.58); }
    E.doboz(M.vakolat, x0 + 0.25, Y + H - 0.28, 0, 0.5, 0.56, 2 * hz);   // áthidaló
    E.doboz(M.beton, x0 + 0.25, Y + H + 0.04, 0, 0.62, 0.08, 2 * hz + 0.12);
    // belső: padló, mennyezet, posztóval borított ravatal, gyertyatartók, fakereszt, drapéria, padok
    E.doboz(M.muko, cx, Y + 0.01, 0, D - 0.3, 0.03, 2 * hz - 0.6);
    E.doboz(M.vakolat, cx, Y + H - 0.03, 0, D, 0.06, 2 * hz);
    const xr = x1 - 2.4;
    pdoboz(E, xr, Y + 0.38, 0, 0.95, 0.75, 2.3, 0, 0, 0, { uv: pal(P.poszto) });
    pdoboz(E, xr, Y + 0.765, 0, 0.5, 0.02, 2.36, 0, 0, 0, { uv: pal(P.lila) });
    for (let k = 0; k < 9; k++) pdoboz(E, xr - 0.49, Y + 0.36, -1.1 + k * 0.275, 0.03, 0.7, 0.14, 0, 0, 0, { uv: pal(P.poszto) });   // a posztó redői
    for (const s of [-1, 1]) {
      const z = s * 1.55;
      E.add(pg('gyt', () => hengerGeo(0.03, 0.03, 1.4, 6)), M.rez, xr - 0.2, Y + 0.7, z);
      E.add(pg('gytTalp', () => hengerGeo(0.2, 0.24, 0.06, 10)), M.rez, xr - 0.2, Y + 0.03, z);
      E.add(pg('gytTanyer', () => hengerGeo(0.09, 0.05, 0.04, 10)), M.rez, xr - 0.2, Y + 1.41, z);
      E.add(pg('gyertya', () => hengerGeo(0.035, 0.035, 0.36, 8)), M.paletta, xr - 0.2, Y + 1.61, z, 0, 0, 0, { uv: pal(P.krem) });
      LANG.push([xr - 0.2, Y + 1.83, z, 1.4]);
      krizantem(E, xr - 0.75, Y, s * 0.75, s > 0 ? P.feher : P.sarga);
      // pad a fal mentén
      E.doboz(M.fa, cx - 0.8, Y + 0.45, s * (hz - 0.55), 2.4, 0.05, 0.36);
      for (const dx of [-1.0, 1.0]) E.doboz(M.fa, cx - 0.8 + dx, Y + 0.22, s * (hz - 0.55), 0.06, 0.44, 0.32);
    }
    // a hátsó falon: drapéria (fekete, redőzött) és fakereszt
    for (let k = 0; k < 15; k++) pdoboz(E, x1 - 0.33 - (k % 2) * 0.05, Y + 1.55, -1.5 + k * 0.215, 0.06, 2.9, 0.22, 0, 0, 0, { uv: pal(k % 5 === 2 ? P.lila : P.poszto) });
    E.doboz(M.fa, x1 - 0.45, Y + 2.0, 0, 0.1, 2.0, 0.16); E.doboz(M.fa, x1 - 0.45, Y + 2.45, 0, 0.1, 0.14, 1.1);
    // tető: nyeregtető, a gerinc kelet–nyugat; elöl 0,9 m-es kinyúlás az előcsarnok fölött
    const ye = Y + H, hh = 2.3, eh = hz + 0.55, yEresz = ye - 0.55 * hh / hz;
    for (const s of [-1, 1]) {
      const lap = [[x0 - 0.9, yEresz, s * eh], [x1 + 0.4, yEresz, s * eh], [x1 + 0.4, ye + hh, 0], [x0 - 0.9, ye + hh, 0]];
      E.add(lapGeo(lap, [0, 1, s]), M.cserep); E.add(lapGeo(lap, [0, 1, s], 0.08), M.gerenda);
      E.add(pg('csatorna', () => { const g = hengerGeo(0.07, 0.07, D + 1.3, 8); g.rotateZ(PI / 2); return g; }), M.badog, cx - 0.25, yEresz - 0.08, s * (eh + 0.03));
      E.doboz(M.badog, x1 + 0.3, (yEresz + ty(x1 + 0.3, s * (eh - 0.1))) / 2, s * (eh - 0.05), 0.07, yEresz - ty(x1 + 0.3, s * (eh - 0.1)), 0.07);
    }
    E.add(pg('gerinc', () => { const g = hengerGeo(0.13, 0.13, D + 1.3, 8); g.rotateZ(PI / 2); return g; }), M.cserep, cx - 0.25, ye + hh + 0.03, 0);
    for (const xx of [x0 + 0.25, x1 - 0.15]) E.add(oromGeo(2 * hz, hh, 0.3), M.vakolat, xx, ye, 0, PI / 2);
    // homlokzati kereszt az orom csúcsán, kis harangláb a gerincen
    E.doboz(M.vas, x0 - 0.9, ye + hh + 0.55, 0, 0.06, 0.95, 0.06); E.doboz(M.vas, x0 - 0.9, ye + hh + 0.72, 0, 0.06, 0.06, 0.48);
    { const hx = x0 + 1.6, yb = ye + hh - 0.05;
      for (const [dx, dz] of [[-0.42, -0.42], [0.42, -0.42], [0.42, 0.42], [-0.42, 0.42]]) E.doboz(M.gerenda, hx + dx, yb + 0.55, dz, 0.1, 1.1, 0.1);
      E.doboz(M.gerenda, hx, yb + 1.12, 0, 0.98, 0.08, 0.98);
      E.add(pg('harangteto', () => new THREE.ConeGeometry(0.85, 0.75, 4)), M.badog, hx, yb + 1.53, 0, PI / 4);
      E.add(pg('harang', () => new THREE.LatheGeometry([[0, 0.42], [0.08, 0.41], [0.12, 0.34], [0.14, 0.18], [0.2, 0.04], [0.22, 0]].map(([r, y]) => new THREE.Vector2(r, y)), 14)), M.rez, hx, yb + 0.55, 0);
      E.doboz(M.vas, hx, yb + 2.12, 0, 0.04, 0.5, 0.04); E.doboz(M.vas, hx, yb + 2.2, 0, 0.04, 0.04, 0.26); }
    // homlokzat: sarok-lizénák, a főpárkány alatt fríz, az oromban kerek (ökörszem) ablak kőkerettel
    for (const s of [-1, 1]) { E.doboz(M.vakolat, x0 + 0.05, Y + H / 2, s * (hz - 0.3), 0.12, H, 0.62); E.doboz(M.beton, x0 + 0.06, Y + 0.25, s * (hz - 0.3), 0.18, 0.5, 0.7); }
    E.doboz(M.beton, x0 + 0.0, Y + H - 0.62, 0, 0.12, 0.05, 2 * hz - 0.2);
    E.add(pg('okorszem', () => new THREE.TorusGeometry(0.42, 0.07, 6, 24)), M.beton, x0 + 0.08, ye + 1.0, 0, PI / 2);
    E.add(new THREE.CircleGeometry(0.42, 24), M.uveg, x0 + 0.12, ye + 1.0, 0, -PI / 2);
    for (const a of [0, PI / 2]) E.doboz(M.vas, x0 + 0.1, ye + 1.0, 0, 0.03, 0.84, 0.03, 0, a);
    // fali lámpa az előcsarnok fölött
    E.doboz(M.vas, x0 + 0.05, Y + H - 0.62, 0, 0.12, 0.08, 0.12);
    E.add(pg('bura', () => new THREE.SphereGeometry(0.13, 10, 8)), M.uveg, x0 - 0.05, Y + H - 0.75, 0);
    ctx.lampa(CX + x0 - 0.05, Y0 + Y + H - 0.7, CZ, 7, 'fal');
    // ütközők: hátsó és oldalfalak, pillérek, ravatal, lábazat (a lépcső járható)
    // a játékos a talajon jár (a lábazatra nem lép fel): az egész épület a lépcsővel együtt ütköző, mint a templomé
    utk(cx - 0.75, 0, D + 1.8, 2 * hz + 0.3);
  }
  const rav = Eh.epit('ravatalozo'); rav.position.set(CX, Y0, CZ); ctx.statikus(rav, 'epulet');

  // ---------------------------------------------------------------- kellékek: kőkereszt, pad, vízcsap, konténer, parkoló
  { // a nagy kőkereszt a keresztút északi végén (1896-os, lépcsős talapzat)
    const x = -5.0, z = -17.4, y = ty(x, z), E = new Epito(); try {
    E.doboz(M.muko, x, y + 0.1, z, 1.7, 0.3, 1.7); E.doboz(M.muko, x, y + 0.35, z, 1.25, 0.25, 1.25);
    E.doboz(M.muko, x, y + 1.05, z, 0.62, 1.2, 0.62); E.doboz(M.muko, x, y + 1.7, z, 0.78, 0.12, 0.78);
    E.doboz(M.muko, x, y + 3.0, z, 0.26, 2.5, 0.22); E.doboz(M.muko, x, y + 3.55, z, 1.3, 0.24, 0.22);
    E.doboz(M.granitF, x, y + 1.1, z + 0.315, 0.42, 0.5, 0.01);
    E.add(felirat(3, 0.4, 0.2), M.feliratok, x, y + 1.1, z + 0.322, 0, 0, 0, { arnyek: false });
    for (let i = 0; i < 4; i++) mecses(E, x - 0.3 + i * 0.2, y + 0.475, z + 0.5, i % 2 ? P.feher : P.piros);
    krizantem(E, x + 0.6, y + 0.475, z + 0.4, P.feher); krizantem(E, x - 0.65, y + 0.475, z + 0.35, P.sarga);
    FOLT.push([x, y + 0.48, z + 0.5, 0.8]);
    utk(x, z, 1.8, 1.8, 0, 3.8);
    } finally { const g = E.epit('temeto-kokereszt'); g.position.set(CX, Y0, CZ); ctx.statikus(g, 'kozep'); }
  }
  padBeton(ctx, CX + 11.7, CZ - 7.6, 0); padBeton(ctx, CX + 11.7, CZ + 7.6, PI); padBeton(ctx, CX - 4.0, CZ - 14.6, 0);
  { // vízcsap a kapu mellett: betonoszlop, csőcsap, horganyzott vödör, zöld kannák; vizes folt
    const x = -21.4, z = -3.0, y = ty(x, z), E = new Epito();
    E.doboz(M.beton, x, y + 0.5, z, 0.2, 1.0, 0.2); E.doboz(M.beton, x, y + 0.02, z + 0.25, 0.7, 0.06, 0.8);
    E.add(pg('cso', () => { const g = hengerGeo(0.025, 0.025, 0.25, 8); g.rotateX(PI / 2); return g; }), M.badog, x, y + 0.82, z + 0.18);
    E.add(pg('csap', () => hengerGeo(0.03, 0.025, 0.08, 8)), M.rez, x, y + 0.78, z + 0.3); E.doboz(M.rez, x, y + 0.86, z + 0.3, 0.12, 0.02, 0.02);
    E.add(pg('vodor', () => hengerGeo(0.15, 0.12, 0.28, 12, true)), M.badog, x, y + 0.2, z + 0.34);
    E.add(uvNull(new THREE.CircleGeometry(0.45, 14).rotateX(-PI / 2)), M.paletta, x + 0.05, y + 0.06, z + 0.3, 0, 0, 0, { uv: pal(P.szurke), arnyek: false });
    for (const [dx, dz, ry] of [[0.45, 0.1, 0.4], [0.42, 0.6, 2.2]]) kanna(E, M, x + dx, y + 0.06, z + dz, ry);
    utk(x, z, 0.3, 0.3, 0, 1.0);
    const g = E.epit('temeto-vizcsap'); g.position.set(CX, Y0, CZ); ctx.statikus(g, 'kozep');
  }
  { // konténer (zöld 240 l-es kuka) műanyag virággal, régi koszorúval, kiégett mécsesekkel
    const x = -21.6, z = 3.2, y = ty(x, z), E = new Epito();
    E.add(pg('kuka', () => { const g = new THREE.CylinderGeometry(0.42, 0.36, 1.0, 4, 1); g.rotateY(PI / 4); g.scale(1, 1, 1.25); return g; }), M.paletta, x, y + 0.53, z, 0, 0, 0, { uv: pal(P.kuka) });
    pdoboz(E, x - 0.33, y + 1.12, z, 0.06, 0.48, 0.74, 0, 0, 0.7, { uv: pal(P.kuka) });   // a fedél hátrabillentve
    for (const dz of [-0.25, 0.25]) E.add(pg('kerek', () => { const g = hengerGeo(0.1, 0.1, 0.05, 10); g.rotateZ(PI / 2); return g; }), M.paletta, x - 0.32, y + 0.1, z + dz, 0, 0, 0, { uv: pal(P.poszto) });
    for (let i = 0; i < 36; i++) E.add(VIRAG(), M.paletta, x + (R() - 0.5) * 0.5, y + 1.05 + R() * 0.2, z + (R() - 0.5) * 0.6, 0, 0, 0, { uv: pal([P.piros, P.feher, P.sarga, P.lila, P.rozsa][i % 5]), arnyek: false });
    koszoru(E, x + 0.1, y + 1.12, z + 0.05, PI / 2, 1.2, P.feher, 2, 0.26);
    for (let i = 0; i < 5; i++) E.add(pg('mecses', () => hengerGeo(0.043, 0.04, 0.12, 8)), M.paletta, x + 0.45 + R() * 0.3, y + 0.04, z + (R() - 0.5) * 0.7, 0, PI / 2, R() * 3, { uv: pal(i % 2 ? P.piros : P.feher), arnyek: false });
    utk(x, z, 0.85, 0.95, 0, 1.2);
    const g = E.epit('temeto-kuka'); g.position.set(CX, Y0, CZ); ctx.statikus(g, 'kozep');
  }
  { // a parkoló: kandeláber, a kapu felé vezető kavics; a halottaskocsi helye (jarmu.js veszi fel a horgonyról)
    lampaOszlop(ctx, CX - HX - 1.4, CZ - 3.2, 4.0);
  }
  const kell = Ep.epit('temeto-setanyok'); kell.position.set(CX, Y0, CZ); ctx.statikus(kell, 'kozep');
  const sirG = Es.epit('temeto-fekete-sir'); sirG.position.set(CX, Y0, CZ); ctx.statikus(sirG, 'kozep');

  // ---------------------------------------------------------------- tuják, fák
  const tuja = tujaParts(M);
  const tujaHely = [];
  for (const s of [-1, 1]) for (let x = -22.4; x <= 22.6; x += 2.05) if (!(s < 0 && x > 17.4 && x < 21.0)) tujaHely.push([x, s * 18.55, 1]);
  for (const s of [-1, 1]) { tujaHely.push([-22.7, s * 2.75, 1.15]); tujaHely.push([11.6, s * 4.4, 1.25]); tujaHely.push([22.8, s * 5.5, 1.1]); }
  for (const [x, z, k] of tujaHely) {
    const Rr = rr((x * 17 + z * 29 + 7)), s = k * (0.85 + Rr() * 0.3);
    sajat(CX + x, CZ + z);
    ctx.szoro.addGeo('tuja', tuja, CX + x, Y0 + ty(x, z) - 0.05, CZ + z, [s * (0.9 + Rr() * 0.2), s * (0.9 + Rr() * 0.25), s * (0.9 + Rr() * 0.2)], Rr() * PI * 2, { layer: 'bokor' });
    ctx.utk.kor(CX + x, CZ + z, 0.45 * s, 3);
  }
  for (const [x, z, fa, s] of [[19.0, -16.0, 'tree_oak', 6.2], [-21.5, -16.2, 'tree_akac', 5.4], [-19.5, 16.0, 'tree_dio', 5.2], [23.0, 16.5, 'tree_akac', 5.0]]) {
    sajat(CX + x, CZ + z); ctx.szoro.add('nature-kit/' + fa, CX + x, Y0 + ty(x, z), CZ + z, s, R() * 6);
    ctx.utk.kor(CX + x, CZ + z, 0.4, 99);
  }

  // ---------------------------------------------------------------- mécseslángok és fényfoltok (egy-egy példányháló)
  const lang = langHalo(LANG, CX, Y0, CZ), folt = foltHalo(FOLT, CX, Y0, CZ);
  for (const m of [lang.mesh, folt.mesh]) ctx.dinamikus(m);
  const LANG_TAV = 170;   // m: ezen túl a mécseslángok és a fényfoltok nem rajzolnak (egy-két képpont, két rajzhívás)
  let ido = 0;
  ctx.frissitok.push((dt, ora, cam) => {
    ido += dt || 0; LANG_U.uIdo.value = ido;
    if (cam) lang.mesh.visible = folt.mesh.visible = Math.hypot(cam.x - CX, cam.z - CZ) < LANG_TAV;
    if (ora == null) return;
    const [e0, e1] = HANGOL.este, [h0, h1] = HANGOL.hajnal;
    const ej = ora >= e0 ? Math.min(1, (ora - e0) / (e1 - e0)) : ora <= h1 ? Math.min(1, (h1 - ora) / (h1 - h0)) : 0;
    LANG_U.uEj.value = ej;
    M.mecses.emissiveIntensity = 0.04 + ej * 0.9;
  });

  // ---------------------------------------------------------------- horgonyok
  horgony('kapu', -HX - 1.2, 0, null, { ry: -PI / 2 });
  horgony('sir', SIR.x, SIR.z, yS);
  horgony('koporso', SIR.x, SIR.z, yS + 0.75);
  horgony('ravatalozo', RV.x0 - 2.2, 0, null, { ry: -PI / 2 });
  horgony('halottaskocsi', -HX - 3.5, 7.2, null, { ry: 0 });   // délre néz (a falu felé), a hátsó ajtaja a kapu felé
  // gyászolók: a főút déli felén két sorban, és a sír nyugati oldalán; arccal a sír felé
  const gy = [[-2.3, 0.85], [-1.2, 0.85], [-0.1, 0.85], [1.0, 0.85], [2.1, 0.85], [3.2, 0.85],
    [-1.7, -0.35], [-0.5, -0.35], [0.7, -0.35], [1.9, -0.35], [-2.55, 2.6], [-2.55, 3.85]].map(([x, z]) => [x, Fi * z]);
  gy.forEach(([x, z], i) => horgony('gyaszolo' + (i + 1), x, z, null, { ry: Math.atan2(SIR.x - x, SIR.z - z) }));
  horgony('pap', 3.6, Fi * 1.9, null, { ry: Math.atan2(SIR.x - 3.6, SIR.z - Fi * 1.9) });
  horgony('kijarat', 230 - CX, -70 - CZ, null, { ry: 0 });
  const URES6 = URES.length <= 6 ? URES : [0, 1, 2, 3, 4, 5].map(k => URES[Math.floor(k * URES.length / 6)]);
  URES6.forEach(([x, z], i) => horgony('uressir' + (i + 1), x, z, null, { ry: z > 0 ? PI : 0 }));

  /** A később futó tájszórás (novenyzet.js: bokor, fűcsomó a kerítésen kívüli gyepen) a temető és a parkoló téglalapjába eső
   *  idegen példányait kiveszi — az index.js az epitNovenyzet után hívja. Visszaad: a kivett példányok száma. */
  const tisztit = () => {
    const x0 = CX - TEMETO.hx - 9, x1 = CX + TEMETO.hx + 1, z0 = CZ - TEMETO.hz - 1, z1 = CZ + TEMETO.hz + 1;
    const bent = (x, z) => x > x0 && x < x1 && z > z0 && z < z1 && !SAJAT.has(Math.round(x * 10) + '|' + Math.round(z * 10));
    let n = 0;
    if (ctx.fak?.lista) { const L = ctx.fak.lista, u = L.filter(f => !bent(f.x, f.z)); n += L.length - u.length; L.length = 0; L.push(...u); }
    for (const g of ctx.szoro.groups.values()) { const u = g.list.filter(r => !bent(r[0], r[2])); n += g.list.length - u.length; g.list = u; }
    return n;
  };
  return { koporso, koporsoUtk, tisztit, sir: SIR, horgonyok, sirok: sirok.length, mecsesek: LANG.length, tujak: tujaHely.length, uresSirhely: URES6.length };
}

// ================================================================== kanna
function kanna(E, M, x, y, z, ry) {
  const c = Math.cos(ry), s = Math.sin(ry), at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  E.add(pg('kannaTest', () => hengerGeo(0.11, 0.12, 0.3, 10)), M.paletta, x, y + 0.15, z, 0, 0, 0, { uv: pal(P.kuka) });
  const [sx, sz] = at(0.17, 0); E.add(pg('kannaCso', () => hengerGeo(0.015, 0.025, 0.36, 6)), M.paletta, sx, y + 0.24, sz, ry, 0, -0.9, { uv: pal(P.kuka) });
  E.add(pg('kannaFul', () => new THREE.TorusGeometry(0.09, 0.012, 4, 10, PI)), M.paletta, x, y + 0.3, z, ry, 0, 0, { uv: pal(P.kuka) });
}

// ================================================================== koporsó
/** Fényezett diófa koporsó: lépcsős fedél, sárgaréz fogantyúk, a fedélen feszület és névtábla. Helyi y = 0 az alja. */
/** M3a: a koporsó másolata (ugyanaz a modell és anyag) — a halottaskocsi rakterében mutatja a berakott koporsót (hetfoKellek.js). */
export function koporsoMasolat() { const g = koporsoObj(A()); g.name = 'halottas:koporso'; return g; }
function koporsoObj(M) {
  const E = new Epito();
  // fényezett diófa: hosszanti erezet (vászon), a lakk csillogása — nem deszkasor
  const R = rng(1941), erezet = vaszonTex(512, 128, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#6e3e22'); g.addColorStop(0.5, '#7c4828'); g.addColorStop(1, '#663820'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 140; i++) { const y = R() * h, a = 2 + R() * 6, f = 0.01 + R() * 0.03; c.strokeStyle = `rgba(${40 + R() * 30},${20 + R() * 14},${10 + R() * 8},${0.25 + R() * 0.35})`; c.lineWidth = 0.6 + R() * 1.4;
      c.beginPath(); for (let x = 0; x <= w; x += 8) { const yy = y + Math.sin(x * f + i) * a; x ? c.lineTo(x, yy) : c.moveTo(x, yy); } c.stroke(); }
  }, { ism: true });
  erezet.repeat.set(0.8, 2.5);
  const dio = new THREE.MeshStandardMaterial({ name: 'koporso-dio', map: erezet, roughness: 0.32, metalness: 0, envMapIntensity: 0.8 });
  const L = 1.98, Wb = 0.6, Wt = 0.66;
  E.doboz(dio, 0, 0.03, 0, Wb - 0.06, 0.06, L - 0.06);
  // test és fedél: trapéz keresztmetszet a hossz mentén kihúzva (a test fölfelé szélesedik, a fedél oldala lejt, a teteje lapos)
  const trapez = (wa, wf, h, hossz) => { const sh = new THREE.Shape([new THREE.Vector2(-wa / 2, 0), new THREE.Vector2(wa / 2, 0), new THREE.Vector2(wf / 2, h), new THREE.Vector2(-wf / 2, h)]);
    const g = new THREE.ExtrudeGeometry(sh, { depth: hossz, bevelEnabled: false }); g.translate(0, 0, -hossz / 2); return g; };
  E.add(trapez(Wb, Wt, 0.36, L), dio, 0, 0.06, 0);
  E.doboz(dio, 0, 0.44, 0, Wt + 0.04, 0.05, L + 0.04);
  E.add(trapez(Wt - 0.04, 0.34, 0.14, L - 0.08), dio, 0, 0.465, 0);
  for (const s of [-1, 1]) for (const dz of [-0.6, 0, 0.6]) { E.doboz(M.rez, s * (Wt / 2 + 0.03), 0.3, dz, 0.03, 0.03, 0.22); E.doboz(M.rez, s * (Wt / 2 + 0.015), 0.3, dz - 0.1, 0.03, 0.04, 0.025); E.doboz(M.rez, s * (Wt / 2 + 0.015), 0.3, dz + 0.1, 0.03, 0.04, 0.025); }
  E.doboz(M.rez, 0, 0.611, 0.3, 0.05, 0.012, 0.56); E.doboz(M.rez, 0, 0.611, 0.42, 0.28, 0.012, 0.05);
  E.add(felirat(2, 0.22, 0.11), M.feliratok, 0, 0.607, -0.45, 0, -PI / 2, 0, { arnyek: true });
  const g = E.epit('koporso'); g.name = 'temeto:koporso';
  return g;
}

// ================================================================== tuja (oszlopos, 'Smaragd')
let TUJA = null;
function tujaParts(M) {
  if (TUJA) return TUJA;
  const R = rng(4711), H = 3.2;
  // a 'Smaragd' tuja: alul a legszélesebb (~0,9 m), egyenletesen keskenyedő, csúcsos oszlop
  const sugar = y => { const t = Math.min(1, Math.max(0, y / H)); return 0.46 * Math.pow(1 - t, 0.85) * Math.min(1, 0.62 + t * 5); };
  // mag: zajos, csúcsos oszlop (a kártyák közti réseken ez sötétlik)
  const prof = []; for (let i = 0; i <= 14; i++) { const t = i / 14; prof.push(new THREE.Vector2(sugar(t * H) * 0.82 + 0.01, t * H)); }
  const mag = new THREE.LatheGeometry(prof, 12), mp = mag.attributes.position;
  for (let i = 0; i < mp.count; i++) { const x = mp.getX(i), y = mp.getY(i), z = mp.getZ(i), k = 0.88 + 0.2 * Math.abs(Math.sin(x * 9.1 + y * 5.3) * Math.cos(z * 8.3 - y * 3.7)); mp.setXYZ(i, x * k, y, z * k); }
  mag.computeVertexNormals();
  // kártyák: a felszínen, kifelé-fölfelé dőlve, a normál a tengelytől kifelé
  const pos = [], nor = [], uv = [];
  for (let i = 0; i < 230; i++) {
    const y = 0.12 + Math.pow(R(), 0.8) * (H - 0.2), a = R() * PI * 2, r = sugar(y) * (0.8 + R() * 0.28);
    const w = 0.24 + R() * 0.16, h = w * 1.15, cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    const ex = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), dol = 0.2 + R() * 0.35, ey = new THREE.Vector3(Math.cos(a) * Math.sin(dol), Math.cos(dol), Math.sin(a) * Math.sin(dol));
    const base = new THREE.Vector3(cx, y - h * 0.5, cz), V = [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]].map(([u, v]) => base.clone().addScaledVector(ex, u).addScaledVector(ey, v));
    const UV = [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(V[k].x, V[k].y, V[k].z); const n = new THREE.Vector3(V[k].x, 0.3, V[k].z).normalize(); nor.push(n.x, n.y, n.z); uv.push(UV[k][0], UV[k][1]); }
  }
  const kart = new THREE.BufferGeometry();
  kart.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); kart.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); kart.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  kart.computeBoundingSphere(); mag.computeBoundingSphere();
  TUJA = [{ geo: mag, mat: M.tujaMag }, { geo: kart, mat: M.tuja }];
  return TUJA;
}

// ================================================================== mécsesláng, fényudvar, fényfolt
const LANG_U = { uIdo: { value: 0 }, uEj: { value: 0 } };
/** Lángkártya: a vászon bal fele a láng (csepp), a jobb fele a fényudvar (lágy kör). */
function langTex() {
  return vaszonTex(128, 64, (c) => {
    c.clearRect(0, 0, 128, 64);
    const g = c.createRadialGradient(32, 40, 1, 32, 36, 26); g.addColorStop(0, 'rgba(255,250,220,1)'); g.addColorStop(0.3, 'rgba(255,190,80,0.95)'); g.addColorStop(0.7, 'rgba(255,110,20,0.35)'); g.addColorStop(1, 'rgba(255,80,0,0)');
    c.save(); c.translate(32, 40); c.scale(0.5, 1.15); c.translate(-32, -40); c.fillStyle = g; c.beginPath(); c.arc(32, 36, 26, 0, PI * 2); c.fill(); c.restore();
    const h = c.createRadialGradient(96, 32, 0, 96, 32, 30); h.addColorStop(0, 'rgba(255,200,120,0.9)'); h.addColorStop(0.35, 'rgba(255,150,60,0.35)'); h.addColorStop(1, 'rgba(255,120,40,0)');
    c.fillStyle = h; c.fillRect(64, 0, 64, 64);
  });
}
function langHalo(lista, CX, Y0, CZ) {
  // két kártya egy geometriában: a láng (kicsi, a kanóc fölött) és az udvar (nagyobb, a láng körül); a csúcs-shader a kamera
  // felé fordítja, lobogtatja (példányonként más fázis), az udvar éjjel erősödik
  const g = new THREE.BufferGeometry(), P = [], U = [], K = [];
  const kartya = (w, h, y0, u0, k) => { for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { P.push((a - 0.5) * w, y0 + b * h, 0); U.push(u0 + a * 0.5, b); K.push(k); } };
  kartya(0.034, 0.075, -0.012, 0, 0); kartya(0.36, 0.36, -0.15, 0.5, 1);
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('kartya', new THREE.Float32BufferAttribute(K, 1));
  const m = new THREE.MeshBasicMaterial({ map: langTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: true });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, LANG_U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uIdo, uEj;\nattribute float kartya;\nvarying float vEro;')
      .replace('#include <project_vertex>', `
        vec4 kp = vec4(0.0, 0.0, 0.0, 1.0);
        float sk = 1.0;
        #ifdef USE_INSTANCING
          kp = instanceMatrix * kp; sk = length(instanceMatrix[0].xyz);
        #endif
        float ph = fract(sin(dot(kp.xz, vec2(12.9898, 78.233))) * 43758.5453) * 6.2831;
        float lob = 0.86 + 0.1 * sin(uIdo * 9.0 + ph) + 0.06 * sin(uIdo * 23.0 + ph * 2.7);
        vec4 mvPosition = modelViewMatrix * kp;
        vec2 off = transformed.xy * sk;
        if (kartya < 0.5) { off.y *= lob; off.x += sin(uIdo * 6.0 + ph) * 0.004 * transformed.y / 0.07; }
        else off *= 0.55 + 0.45 * uEj;
        mvPosition.xy += off;
        vEro = kartya < 0.5 ? 0.75 + 1.5 * uEj : uEj * (0.75 + 0.25 * lob);
        gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vEro;')
      .replace('#include <opaque_fragment>', 'outgoingLight *= vEro * 2.2; diffuseColor.a *= min(1.0, vEro);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'temeto-lang1';
  const im = new THREE.InstancedMesh(g, m, Math.max(1, lista.length)), m4 = new THREE.Matrix4();
  lista.forEach(([x, y, z, s = 1], i) => im.setMatrixAt(i, m4.makeScale(s, s, s).setPosition(x, y, z)));
  im.count = lista.length; im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.boundingSphere.radius += 1;
  im.castShadow = false; im.receiveShadow = false; im.renderOrder = 4; im.name = 'temeto:langok';
  im.position.set(CX, Y0, CZ); im.updateMatrix();   // a temető közepén: a din-cella és a vágás a temetőé
  return { mesh: im };
}
function foltHalo(lista, CX, Y0, CZ) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d');
  const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
  const m = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), color: 0xff9a40, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, LANG_U);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uEj;').replace('#include <opaque_fragment>', 'outgoingLight *= uEj * 0.8;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'temeto-folt1';
  const g = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2);
  const im = new THREE.InstancedMesh(g, m, Math.max(1, lista.length)), m4 = new THREE.Matrix4();
  lista.forEach(([x, y, z, r], i) => im.setMatrixAt(i, m4.makeScale(r * 2.4, 1, r * 2.4).setPosition(x, y + 0.02, z)));
  im.count = lista.length; im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere();
  im.castShadow = false; im.receiveShadow = false; im.renderOrder = 3; im.name = 'temeto:fenyfoltok';
  im.position.set(CX, Y0, CZ); im.updateMatrix();
  return { mesh: im };
}

// ================================================================== a nyitott sír: valódi gödör (M3a, 2026-12-13)
/** A sír gödre világkoordinátában: [mélység-törlő száj, falak, alj]. (cx, y0, cz): a száj közepe; hx, hz: fél-kiterjedés; mely: m.
 *  A száj a talaj után rajzolódik (renderOrder 3): ahol a talaj látszik benne, a mélységet a távolsíkra írja, színt nem;
 *  a falak és az alj utána (renderOrder 4) a valódi mélységgel töltik ki. A falak kézzel ásottak: lefelé 6 cm-t szűkülnek,
 *  ásónyom-hullám és rögös zaj; a csúcsszín sült „környezeti takarás”: lefelé és a sarkokban sötétedik (a gödör alja nem
 *  kap égfényt — a mélységből számolt AO a falon túl nem lát). */
function sirGodor(M, cx, y0, cz, hx, hz, mely) {
  const R = rng(1941);
  const zaj = (a, b) => Math.sin(a * 5.3 + b * 2.1) * 0.5 + Math.sin(a * 11.7 - b * 7.3) * 0.3 + Math.sin(a * 23.1 + b * 17.9) * 0.2;
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // ---- falak: négy oldal, oldalanként (nu × nv) rács; a felső sor 3 cm-rel a szájon kívül (rés ne maradjon)
  const pos = [], uv = [], col = [], idx = [];
  const oldal = (ox, oz, tx, tz, L) => {   // (ox, oz): a fal síkja (a középtől), befelé mutató normál = −(ox, oz) iránya; (tx, tz): a fal menti irány
    const nu = Math.max(6, Math.round(L / 0.12)), nv = 14, b0 = pos.length / 3, nx = -Math.sign(ox), nz = -Math.sign(oz);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, t = j / nv, s = (u - 0.5) * L;
      const be = 0.06 * t + (j === 0 ? -0.03 : (0.022 * zaj(s * 1.3 + ox * 3, t * 4) + 0.012 * Math.sin(s * 15 + t * 2)) * sm(0, 0.12, t));
      const sarok = Math.min(u, 1 - u) * L;   // a sarokban a két fal találkozik: ott a zaj elhal (ne nyíljon rés)
      const k = sm(0, 0.2, sarok);
      const px = ox + tx * s + nx * be * k, pz = oz + tz * s + nz * be * k;
      const py = j === 0 ? 0.0 : -mely * t + 0.02 * zaj(s * 2.1, t * 6) * k * (j < nv ? 1 : 0);
      pos.push(cx + px, y0 + py, cz + pz); uv.push(s, py);
      const ao = (0.58 + 0.42 * Math.pow(1 - t, 1.3)) * (0.8 + 0.2 * k);   // 2026-12-14: 0,3-ról — a gödör alja feketébe bukott (godor5)
      col.push(ao, ao, ao);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = b0 + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  };
  oldal(hx, 0, 0, 1, 2 * hz); oldal(-hx, 0, 0, 1, 2 * hz); oldal(0, hz, 1, 0, 2 * hx); oldal(0, -hz, 1, 0, 2 * hx);
  const gF = new THREE.BufferGeometry();
  gF.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gF.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  gF.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); gF.setIndex(idx);
  gF.computeVertexNormals();
  // a háromszögek körüljárása oldalanként a befelé néző normálra igazítva (a rács iránya oldalanként más)
  { const n = gF.attributes.normal, p = gF.attributes.position, I = gF.index.array;
    for (let f = 0; f < I.length; f += 6) {
      const v = I[f], dx = cx - p.getX(v), dz = cz - p.getZ(v);
      if (n.getX(v) * dx + n.getZ(v) * dz < 0) for (let q = 0; q < 6; q += 3) { const t = I[f + q + 1]; I[f + q + 1] = I[f + q + 2]; I[f + q + 2] = t; }
    }
    gF.index.needsUpdate = true; gF.computeVertexNormals(); }
  // ---- alj: rögös, laza föld (a szélén sötétebb), egy kicsit a falakon túl (a sarokba is érjen)
  const gA = new THREE.PlaneGeometry(2 * hx + 0.04, 2 * hz + 0.04, 10, 20); gA.rotateX(-PI / 2);
  { const p = gA.attributes.position, c = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), e = Math.min(hx - Math.abs(x), hz - Math.abs(z));
      p.setY(i, 0.035 * zaj(x * 3, z * 2) + 0.02 * R());
      const ao = 0.55 + 0.15 * sm(0, 0.3, e); c.push(ao, ao, ao);
      p.setX(i, cx + x * (1 - 0.06 / hx)); p.setZ(i, cz + z * (1 - 0.06 / hz)); p.setY(i, y0 - mely + p.getY(i));
    }
    gA.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    const u = gA.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) - cx, p.getZ(i) - cz);
    gA.computeVertexNormals(); }
  // ---- „portál”: a falak és az alj csak a sír száján át látszanak (2026-12-14, a mélység-törlő lap helyett).
  // A régi száj-lap gl_FragDepth = 1-et írt — de ha a shader mélységet ír, a mélységpróba is AZT az értéket veti össze, így
  // a lap a talaj mögött mindig elbukott, és a szájban fű látszott (captures/max/latvany_meres/godor4). Most a gödör minden
  // pixele kiszámolja, hol metszi a kamerából jövő sugár a száj síkját (Q): ha a téglalapon kívül, eldobja; ha belül, a Q
  // mélységét írja. Q a talaj fölött van, így a talajt a szájban felülírja, de ami a sír ELŐTT áll (sírkő, koporsó, szereplő),
  // azt nem. Minden presetnél működik (nincs stencil, nincs rajzolási sorrend), +0 rajzhívás.
  const portal = m => {
    const u = { sirC: { value: new THREE.Vector3(cx, y0, cz) }, sirH: { value: new THREE.Vector2(hx + 0.02, hz + 0.02) } };
    const elozo = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => {
      elozo?.call(m, sh, r);
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSirW;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvSirW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSirW; uniform vec3 sirC; uniform vec2 sirH; uniform mat4 projectionMatrix;')
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
  {
    vec3 sD = vSirW - cameraPosition;
    if (cameraPosition.y <= sirC.y || sD.y > -1e-4) discard;        // a kamera a száj alatt: a gödör nem látszik
    vec3 sQ = cameraPosition + sD * ((sirC.y - cameraPosition.y) / sD.y);
    if (abs(sQ.x - sirC.x) > sirH.x || abs(sQ.z - sirC.z) > sirH.y) discard;
    vec4 sK = projectionMatrix * viewMatrix * vec4(sQ, 1.0);
    gl_FragDepth = clamp(sK.z / sK.w * 0.5 + 0.5, 0.0, 1.0);
  }`)
        // a nap a gödörben: a pont akkor kap közvetlen fényt, ha a nap felé húzott sugara a szájon lép ki (analitikus, pontos
        // árnyék; a talaj árnyéktérképe a szájat is fedi, azzal a gödör egésze fekete volt). A mélyebb rész kevesebb égfényt kap.
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
  {
    vec3 sL = normalize(transpose(mat3(viewMatrix)) * directionalLights[0].direction);
    float sV = 0.0;
    if (sL.y > 0.02) { vec3 sP = vSirW + sL * ((sirC.y - vSirW.y) / sL.y); vec2 sd = abs(sP.xz - sirC.xz) - sirH; sV = 1.0 - smoothstep(-0.05, 0.05, max(sd.x, sd.y)); }
    reflectedLight.directDiffuse *= sV; reflectedLight.directSpecular *= sV;
  }
#endif
  reflectedLight.indirectDiffuse *= mix(1.15, 0.8, smoothstep(0.0, 1.8, sirC.y - vSirW.y));`);
    };
    const kulcs = m.customProgramCacheKey.bind(m);
    m.customProgramCacheKey = () => kulcs() + '|sirportal';
    m.needsUpdate = true;
    return m;
  };
  const falak = new THREE.Mesh(gF, portal(M.godorFal)); falak.name = 'temeto:sirfal'; falak.castShadow = false; falak.receiveShadow = false;
  const alj = new THREE.Mesh(gA, portal(M.godorAlj)); alj.name = 'temeto:siralj'; alj.receiveShadow = false; alj.castShadow = false;
  // a dinamikus réteg a tárgy helye szerint választ LOD-cellát: a háló a sír közepén áll, a geometria ahhoz képest
  for (const me of [falak, alj]) { me.geometry.translate(-cx, -y0, -cz); me.geometry.computeBoundingSphere(); me.position.set(cx, y0, cz); me.updateMatrixWorld(true); }
  return [falak, alj];
}
