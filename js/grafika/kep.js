// Kisüsti — textúra-betöltő háttérszálas dekódolással (betöltésgyorsítás, 2026-11-20).
//
// A THREE.TextureLoader <img>-et ad, amelyet a böngésző az első GPU-feltöltéskor a FŐ SZÁLON dekódol (texSubImage2D);
// a ~280 textúrán ez az első képkockában 1,3 mp volt (CPU-profil, tools/betoltes_elo.py). Itt a dekódolás a
// createImageBitmap-pel a háttérben fut, a feltöltés már kész képpontokból megy.
// Ugyanaz a felület, mint a TextureLoader.load(url, onLoad, onProgress, onError): azonnal Texture-t ad, a kép később jön.
// Az ImageBitmapnél a WebGL a flipY-t nem alkalmazza: a fordítást a dekódolás végzi (imageOrientation), a textúra flipY=false
// — ezt a klónok is öröklik (anyagok.js peldany), mert a load() már így adja vissza.
import * as THREE from 'three';

const VAN = typeof createImageBitmap === 'function';

export class KepToltes {
  load(url, onLoad, onProgress, onError) {
    if (!VAN) return new THREE.TextureLoader().load(url, onLoad, onProgress, onError);
    const t = new THREE.Texture();
    t.flipY = false;
    fetch(url)
      .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); })
      .then(b => createImageBitmap(b, {
        imageOrientation: 'flipY', premultiplyAlpha: 'none',
        // a TextureLoader-út (three) adat-textúránál nem konvertál színteret — itt is így
        colorSpaceConversion: t.colorSpace === THREE.NoColorSpace ? 'none' : 'default',
      }))
      .then(bmp => { t.image = bmp; t.needsUpdate = true; onLoad?.(t); })
      .catch(e => { if (onError) onError(e); else console.error('textúra nem töltődött: ' + url, e); });
    return t;
  }
}
