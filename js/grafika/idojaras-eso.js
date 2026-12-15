// Kisüsti — eső-részecskék: csak a kamera körüli dobozban, teljesen a GPU-n (egy rajzhívás, egy instancolt négyszög).
// A csepp helyét a csúcsárnyaló számolja az időből: a kiinduló pont + sebesség·idő, a kamera körüli dobozba
// tekerve (mod), így a CPU képkockánként csak néhány uniformot ír. A sűrűség az instanceCount: gyenge esőben
// kevesebb csepp rajzolódik, nem átlátszóbb. A csík a sebesség irányába nyúlik, és a kamera felé fordul.
import * as THREE from 'three';

const VERT = `
attribute vec3 aOff; attribute float aRnd;
uniform vec3 uCam, uBox, uSzin; uniform float uIdo, uSeb; uniform vec2 uSzel;
varying float vA; varying vec2 vUv;
void main() {
  vec3 vel = vec3( uSzel.x, - uSeb * ( 0.85 + 0.3 * aRnd ), uSzel.y );
  vec3 p = aOff * uBox + vel * uIdo;
  p = mod( p - uCam + uBox * 0.5, uBox ) - uBox * 0.5 + uCam;
  vec3 dir = normalize( vel ), toCam = cameraPosition - p;
  float d = length( toCam );
  vec3 side = normalize( cross( dir, toCam / max( d, 1e-3 ) ) );
  float w = 0.006 + 0.0016 * d, len = 0.45 + 0.4 * aRnd;
  vec3 wp = p + side * position.x * w + dir * position.y * len;
  vA = smoothstep( uBox.x * 0.5, uBox.x * 0.3, d ) * smoothstep( 0.35, 1.4, d ) * ( 0.55 + 0.45 * aRnd );
  vUv = position.xy + 0.5;
  gl_Position = projectionMatrix * viewMatrix * vec4( wp, 1.0 );
}`;
const FRAG = `
uniform vec3 uSzin; uniform float uAlfa;
varying float vA; varying vec2 vUv;
void main() {
  float a = ( 1.0 - abs( vUv.x - 0.5 ) * 2.0 ) * smoothstep( 0.0, 0.35, vUv.y ) * smoothstep( 1.0, 0.7, vUv.y );
  gl_FragColor = vec4( uSzin, a * vA * uAlfa );
  #include <colorspace_fragment>
}`;

export class EsoReszecske {
  constructor(scene, { n = 6000 } = {}) {
    this.n = n;
    const g = new THREE.InstancedBufferGeometry();
    const q = new THREE.PlaneGeometry(1, 1);
    g.index = q.index; g.setAttribute('position', q.getAttribute('position'));
    const off = new Float32Array(n * 3), rnd = new Float32Array(n);
    // sorrend: véletlen, így az instanceCount szerinti levágás egyenletesen ritkít
    for (let i = 0; i < n; i++) { off[i * 3] = Math.random(); off[i * 3 + 1] = Math.random(); off[i * 3 + 2] = Math.random(); rnd[i] = Math.random(); }
    g.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 3));
    g.setAttribute('aRnd', new THREE.InstancedBufferAttribute(rnd, 1));
    g.instanceCount = 0;
    this.u = {
      uCam: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(34, 20, 34) }, uSzin: { value: new THREE.Color(0.75, 0.8, 0.86) },
      uIdo: { value: 0 }, uSeb: { value: 9.5 }, uSzel: { value: new THREE.Vector2() }, uAlfa: { value: 0.55 },
    };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: false });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 1001; this.mesh.name = 'eso'; this.mesh.visible = false;
    this.g = g; scene.add(this.mesh);
  }
  /** int: 0–1; szel: [x, z] m/s; eg: az Egbolt (a csepp színe az égfény és a nap szerint). */
  update(dt, cam, int, szel, eg) {
    const k = Math.round(this.n * Math.min(1, int * 1.15));
    this.g.instanceCount = k; this.mesh.visible = k > 8;
    if (!this.mesh.visible) return;
    this.u.uIdo.value = (this.u.uIdo.value + dt) % 600;
    this.u.uCam.value.copy(cam.position);
    this.u.uSzel.value.set(szel[0] * (0.6 + int), szel[1] * (0.6 + int));
    if (eg) {
      const c = this.u.uSzin.value, h = eg.hemi;
      c.copy(h.color).multiplyScalar(0.35 + 0.45 * Math.min(1.5, h.intensity));
      c.r = Math.min(c.r, 0.9); c.g = Math.min(c.g, 0.92); c.b = Math.min(c.b, 0.95);
    }
  }
  lathato() { return this.mesh.visible ? this.g.instanceCount : 0; }
  dispose() { this.g.dispose(); this.mat.dispose(); this.mesh.removeFromParent(); }
}
