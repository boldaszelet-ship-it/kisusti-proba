// ideiglenes hibakereső (törlendő)
import fs from 'node:fs';
import * as THREE from 'three';
globalThis.fetch = async u => { const b = fs.readFileSync(decodeURIComponent(new URL(u).pathname)); return { ok: true, json: async () => JSON.parse(b) }; };
const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
GLTFLoader.prototype.loadAsync = function (u) { const b = fs.readFileSync(decodeURIComponent(new URL(u).pathname)); return new Promise((res, rej) => this.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '', res, rej)); };
const M = await import('../szereplo.js'); const { V5_TIPUS } = await import('../tipusok.js');
await M.szereplokBetolt();
const f = M.szereplo(V5_TIPUS.vadasz); f.anim('all', { atmenet: 0.001 }); f.update(0.5);
console.log('pant', JSON.stringify(f.pant), 'hatZ', f.hatZ);
f.obj.updateMatrixWorld(true);
const o = f.kellek.obj, e = o.matrixWorld.elements; console.log('rifle pos', e.slice(12, 15).map(x => x.toFixed(3)), 'z-axis', e.slice(8, 11).map(x => x.toFixed(3)), 'y-axis', e.slice(4, 7).map(x => x.toFixed(3)));
console.log('chest', f.cs.Chest.getWorldPosition(new THREE.Vector3()).toArray().map(x => x.toFixed(3)), 'hips', f.cs.Hips.getWorldPosition(new THREE.Vector3()).toArray().map(x => x.toFixed(3)));
