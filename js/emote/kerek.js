// Kisüsti — emote-kerék: a v5 körmenü (ui/v5/kormenu.js) szeleteit, egér-/kar-/nyílkezelését és lassítását örökli,
// csak a tartalma más: nyolc mozdulat, a közepe „abbahagyja”. G (nyomva) / kontroller LT (nyomva) nyitja, felengedésre indul.
import { KorMenu } from '../ui/v5/kormenu.js';
import { padMod } from '../ui/v5/bemenet.js';
import { ikonRegisztral } from '../ui/v5/targyikonok.js';
import { EMOTEK, EMOTE_SOR } from './emotek.js';

// 48×48-as vonalrajzok a tárgyikonok stílusában (currentColor, .a = áttetsző kitöltés)
ikonRegisztral('em_csardas', `<circle cx="24" cy="8" r="4"/><path d="M24 12v14M24 16l-7 6 5 3M24 16l7 6-5 3M24 26l-6 9-2 8M24 26l7 6 6-3"/><path class="a" d="M17 26h14l3 6H14z"/>`);
ikonRegisztral('em_lakodalmas', `<circle cx="24" cy="8" r="4"/><path d="M24 12v14M24 16l-9-5M24 16l8 9M24 26l-5 8 1 9M24 26l6 8 5 7"/><path d="M38 6l2 4M42 12l-3 1M8 18l3 1"/>`);
ikonRegisztral('em_mulatos', `<circle cx="24" cy="10" r="4"/><path d="M24 14v13M24 17l-6-8-1-5M24 17l6-8 1-5M24 27l-5 8v8M24 27l5 8v8"/><path d="M12 4l-2 3M36 4l2 3M9 10h3M36 10h3"/>`);
ikonRegisztral('em_cigi', `<path class="a" d="M6 28h30v6H6z"/><path d="M6 28h30v6H6zM28 28v6"/><path d="M36 28h4v6h-4z"/><path d="M40 24c3-3-1-6 2-9M35 22c2-3-1-5 1-8"/>`);
ikonRegisztral('em_pali', `<path class="a" d="M15 14h18l-3 26H18z"/><path d="M15 14h18l-3 26H18zM16.5 24h15"/><path d="M14 8l2 3M34 8l-2 3M24 5v3"/>`);
ikonRegisztral('em_integet', `<path class="a" d="M17 42c-5-6-7-12-6-18l4-1 3 7V10a2.5 2.5 0 0 1 5 0v12V7a2.5 2.5 0 0 1 5 0v15V9a2.5 2.5 0 0 1 5 0v15-9a2.5 2.5 0 0 1 5 0v15c0 6-3 10-7 12z"/><path d="M17 42c-5-6-7-12-6-18l4-1 3 7V10a2.5 2.5 0 0 1 5 0v12V7a2.5 2.5 0 0 1 5 0v15V9a2.5 2.5 0 0 1 5 0v15-9a2.5 2.5 0 0 1 5 0v15c0 6-3 10-7 12z"/><path d="M6 12c1-3 3-5 6-6M4 18c0-2 1-4 2-5"/>`);
ikonRegisztral('em_orul', `<circle cx="24" cy="14" r="4"/><path d="M24 18v13M24 21l-8-9-2-6M24 21l8-9 2-6M24 31l-5 12M24 31l5 12"/><path d="M10 26l-4 1M38 26l4 1"/>`);
ikonRegisztral('em_szid', `<circle cx="22" cy="12" r="4"/><path d="M22 16v14M22 19l9-6 2-8M22 20l-6 5 5 4M22 30l-5 13M22 30l5 13"/><path d="M36 4l3-2M38 8h3"/>`);
ikonRegisztral('em_kat', `<circle cx="24" cy="9" r="4"/><path d="M24 13v14M24 17l-8-6M24 17l8 7M24 27l-6 15M24 27l6 15"/>`);

const T = Object.fromEntries(EMOTE_SOR.map(id => [id, { nev: EMOTEK[id].nev, ikon: EMOTEK[id].ikon, kat: 'emote' }]));
const KAT = { emote: { nev: 'Mozdulatok', ikon: 'em_kat' } };

export class EmoteKerek extends KorMenu {
  /** v5: a valódi V5 (lassítás, hang); valaszt(id|null): a választás (null = abbahagyja); aktiv(): a futó emote id-je. */
  constructor(v5, root, { valaszt, aktiv }) {
    // a KorMenu a v5-ből olvas: itt egy vékony közvetítő a mozdulatok listájával
    const kozvetito = {
      T, KAT,
      get kezben() { return aktiv(); },
      kezbe: id => valaszt(id),
      ido: (sz, ki) => v5.ido(sz, ki === 'kormenu' ? 'emotekerek' : ki),
      hangot: id => v5.hangot(id),
      set tabLe(v) { v5.gLe = v; }, get tabLe() { return v5.gLe; },
    };
    super(kozvetito, root);
    this.el.classList.add('em-kerek');
    // a tál zománc-gradiense: saját id (a körmenü rejtett SVG-jében lévő azonos id-re a Chrome nem rajzol)
    this.el.querySelector('radialGradient').id = 'em-zom';
    this.el.querySelector('.k5-tal circle').setAttribute('fill', 'url(#em-zom)');
  }
  _lapok() { return [{ kat: 'emote', nev: KAT.emote.nev, ids: EMOTE_SOR.slice(0, 8), db: EMOTE_SOR.slice(0, 8).map(() => 1) }]; }
  nyit() { super.nyit(); this.$.lapok.hidden = true; }
  rajzol() {
    super.rajzol();
    this.$.sz.forEach(g => { g.querySelector('.k5-sz-db').textContent = ''; });
    this.$.sugo.innerHTML = padMod()
      ? '<span><kbd>LT</kbd> elenged: indul</span><span><kbd>A</kbd> indul</span><span><kbd>B</kbd> mégse</span>'
      : '<span><kbd>G</kbd> elenged: indul</span><span><kbd>bal klikk</kbd> indul</span><span><kbd>jobb klikk</kbd> mégse</span>';
  }
  _jelol() {
    super._jelol();
    const id = this.sel >= 0 ? EMOTE_SOR[this.sel] : null, akt = this.v5.kezben;
    this.$.talNev.textContent = id ? EMOTEK[id].nev : (akt ? 'Abbahagyja' : 'Semmi');
    this.$.talAl.textContent = id ? (id === akt ? 'most is ezt csinálod' : EMOTEK[id].al) : (akt ? 'vissza a munkához' : 'állsz, mint a cövek');
  }
}
