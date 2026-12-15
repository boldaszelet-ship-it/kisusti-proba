// Kisüsti — napszakos színkorrekció (a kompozit-shader paraméterei óránként, kulcskockák között simítva).
// A nap 6:00-kor kel és 18:00-kor nyugszik (vilag/eg.js). Szándék: hűvös hajnal → tiszta, enyhén meleg nappal →
// aranyóra (meleg csúcsfény, hűvös-türkiz árnyék) → kék óra → kékes, olvasható holdfényes éjszaka.
// 2026-11-25 (tulajdonos: „jobban látható pálya kell”): az éjszaka és a szürkület expozíciója és árnyék-emelése feljebb, köd nélkül.

// óra, expozíció, fehéregyensúly, kontraszt, telítettség, árnyék-tónus, csúcsfény-tónus, felemelés (lift), napfény-szórás, bloom
// 2026-11-28 (látvány-átdolgozás, tulajdonos: „de még mindig nem elég látványos”): erősebb, stilizált színkorrekció —
// telítettebb nappal, kékes-türkiz árnyék és meleg csúcsfény (osztott tónus), mélyebb aranyóra, kékebb éjszaka;
// az utolsó oszlop a napsugár (fénycsóva) ereje: alacsony napnál erős, délben halvány, éjjel nincs.
const K = [
  [0.0, 1.95, [0.88, 0.97, 1.10], 1.10, 0.74, [0.90, 0.96, 1.10], [1.06, 0.98, 0.92], [0.020, 0.026, 0.046], 0.00, 0.36, 0.00],
  [4.6, 1.95, [0.88, 0.97, 1.10], 1.10, 0.74, [0.90, 0.96, 1.10], [1.06, 0.98, 0.92], [0.020, 0.026, 0.046], 0.00, 0.36, 0.00],
  [5.6, 1.50, [0.92, 0.95, 1.12], 1.06, 0.98, [0.88, 0.95, 1.14], [1.10, 0.97, 0.90], [0.016, 0.016, 0.030], 0.30, 0.24, 0.30],
  [6.4, 1.12, [1.14, 0.98, 0.86], 1.10, 1.16, [0.86, 0.95, 1.14], [1.12, 0.99, 0.84], [0.006, 0.006, 0.014], 0.70, 0.18, 1.2],
  [8.0, 1.00, [1.06, 1.00, 0.93], 1.12, 1.16, [0.88, 0.97, 1.12], [1.07, 1.00, 0.91], [0.000, 0.006, 0.016], 0.25, 0.13, 0.7],
  [11.0, 0.98, [1.03, 1.00, 0.96], 1.13, 1.14, [0.88, 0.97, 1.12], [1.06, 1.00, 0.92], [0.000, 0.008, 0.020], 0.10, 0.11, 0.45],
  [15.0, 0.98, [1.04, 1.00, 0.95], 1.13, 1.14, [0.88, 0.97, 1.12], [1.07, 1.00, 0.91], [0.000, 0.008, 0.020], 0.14, 0.11, 0.5],
  [16.8, 1.16, [1.14, 0.99, 0.82], 1.13, 1.22, [0.85, 0.94, 1.15], [1.12, 0.98, 0.82], [0.010, 0.008, 0.018], 0.60, 0.16, 1.2],
  [17.8, 1.40, [1.20, 0.96, 0.78], 1.11, 1.24, [0.86, 0.92, 1.14], [1.14, 0.96, 0.80], [0.026, 0.014, 0.020], 0.90, 0.22, 1.6],
  [18.6, 1.48, [0.96, 0.93, 1.10], 1.07, 1.04, [0.86, 0.93, 1.16], [1.10, 0.95, 0.90], [0.016, 0.016, 0.034], 0.35, 0.28, 0.20],
  [19.8, 1.95, [0.88, 0.97, 1.10], 1.10, 0.74, [0.90, 0.96, 1.10], [1.06, 0.98, 0.92], [0.020, 0.026, 0.046], 0.00, 0.36, 0.00],
  [24.0, 1.95, [0.88, 0.97, 1.10], 1.10, 0.74, [0.90, 0.96, 1.10], [1.06, 0.98, 0.92], [0.020, 0.026, 0.046], 0.00, 0.36, 0.00],
];
const sm = t => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** A színkorrekció az adott órára: {exposure, wb, contrast, saturation, shadowTint, highTint, lift, szoras, bloom, sugar} */
export function napszakSzin(ora) {
  ora = ((ora % 24) + 24) % 24;
  let i = 0; while (i < K.length - 2 && K[i + 1][0] <= ora) i++;
  const a = K[i], b = K[i + 1], t = sm(Math.min(1, Math.max(0, (ora - a[0]) / (b[0] - a[0]))));
  return {
    exposure: lerp(a[1], b[1], t), wb: lerp3(a[2], b[2], t), contrast: lerp(a[3], b[3], t), saturation: lerp(a[4], b[4], t),
    shadowTint: lerp3(a[5], b[5], t), highTint: lerp3(a[6], b[6], t), lift: lerp3(a[7], b[7], t), szoras: lerp(a[8], b[8], t), bloom: lerp(a[9], b[9], t), sugar: lerp(a[10], b[10], t),
  };
}
