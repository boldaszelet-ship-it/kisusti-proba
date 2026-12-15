// Kisüsti — v9 MAX (TERV-MAX.md): a még meg nem épített nap csonkja. A Szerda–Vasárnap modul (szerda.js … vasarnap.js)
// addig ezt adja vissza, amíg a nap írója a Kedd (kedd.js) mintájára ki nem cseréli a teljes osztályra. A felület ugyanaz,
// amit az index.js nap-lánca hív: id, auto, H, aktiv(), indit(o), ujraKot(), step(dt), aktivCel(), kampok().
export function csonk(id) {
  return class {
    constructor(J, T) { this.J = J; this.T = T; this.id = id; this.auto = false; this.csonk = true; }
    get H() { return this.T.TS?.[id] || null; }
    aktiv() { return false; }
    indit() { return false; }
    ujraKot() {}
    step() {}
    aktivCel() { return null; }
    kampok() { return {}; }
  };
}
