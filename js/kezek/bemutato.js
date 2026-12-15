// Kisüsti — jármű- és kézbemutató (B menet): a jarmu-proba.html ?bemutato=<id> módja. Világ nélküli, gyors tér:
// talaj, ég-környezet (PMREM), alacsony nap hosszú árnyékkal — a modellek és a kezek önálló vizsgálatára.
// Query: bemutato=kombi|platos|mz|bicikli|kezek, nezet=34|oldal|hat|elol|belso|felul|kerek, szog, mag, tav, targy.
import * as THREE from 'three';

export async function bemutato(renderer, Q) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(Number(Q.get('fov') || 40), innerWidth / innerHeight, 0.03, 400);
  // ég: gradiens gömb → környezeti térkép (a krómnak és a festéknek kell tükröződés)
  const egG = new THREE.SphereGeometry(200, 32, 16), egM = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'varying vec3 p; void main(){ float h = p.y; vec3 c = mix(vec3(0.78,0.74,0.62), vec3(0.38,0.55,0.78), smoothstep(0.0,0.5,h)); c = mix(c, vec3(0.28,0.25,0.2), smoothstep(0.0,-0.25,h)); gl_FragColor = vec4(c,1.); }',
  });
  const eg = new THREE.Mesh(egG, egM); scene.add(eg);
  const pm = new THREE.PMREMGenerator(renderer); const envScene = new THREE.Scene(); envScene.add(eg.clone());
  const sun = new THREE.Mesh(new THREE.SphereGeometry(8, 16, 8), new THREE.MeshBasicMaterial({ color: 0xfff1d0 })); sun.position.set(120, 45, 60); envScene.add(sun);
  scene.environment = pm.fromScene(envScene, 0.02).texture; scene.environmentIntensity = 0.75;
  scene.fog = new THREE.Fog(0xb9b49a, 40, 180);
  const hemi = new THREE.HemisphereLight(0xcfe0f0, 0x6b5a3a, 0.55); scene.add(hemi);
  const nap = new THREE.DirectionalLight(0xffe2b0, 3.0); nap.position.set(9, 5, 4.5); nap.castShadow = true;
  nap.shadow.mapSize.set(2048, 2048); Object.assign(nap.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 0.5, far: 40 }); nap.shadow.bias = -0.0004; nap.shadow.normalBias = 0.02;
  scene.add(nap); scene.add(nap.target);
  // talaj: földút-sáv a fűben (vászon)
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const c = cv.getContext('2d');
  c.fillStyle = '#5d6b35'; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) { c.fillStyle = Math.random() < 0.5 ? '#4b5a2a' : '#73823f'; c.fillRect(Math.random() * 512, Math.random() * 512, 2, 4); }
  c.fillStyle = '#8a7656'; c.fillRect(150, 0, 212, 512);
  for (let i = 0; i < 5000; i++) { c.fillStyle = Math.random() < 0.5 ? '#6f5d43' : '#a08a66'; c.fillRect(150 + Math.random() * 212, Math.random() * 512, 3, 3); }
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(1, 8);
  const talaj = new THREE.Mesh(new THREE.PlaneGeometry(14, 112), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.95 }));
  talaj.rotation.x = -Math.PI / 2; talaj.receiveShadow = true; scene.add(talaj);
  const kint = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x55622f, roughness: 1 }));
  kint.rotation.x = -Math.PI / 2; kint.position.y = -0.01; kint.receiveShadow = true; scene.add(kint);
  return { scene, camera, nap };
}

/** Kamera-előbeállítás a bemutatóban: a jármű méretéhez igazítva. */
export function bemutatoKamera(camera, nezet, m, Q, szem) {
  const h = m?.mag ?? 1.4, L = m?.hossz ?? 4;
  const P = {
    '34': [L * 0.75, h * 0.95, L * 0.95, 0, h * 0.42, 0],
    'oldal': [L * 1.25, h * 0.6, 0.0, 0, h * 0.45, 0],
    'hat': [-L * 0.6, h * 1.1, -L * 0.95, 0, h * 0.45, 0],
    'elol': [0.4, h * 0.7, L * 1.15, 0, h * 0.45, 0],
    'felul': [L * 0.5, h * 2.8, -L * 0.3, 0, 0.5, 0],
    'kerek': [L * 0.32, 0.55, L * 0.42, L * 0.1, 0.32, L * 0.25],
  }[nezet];
  if (nezet === 'belso' && szem) {
    camera.position.set(...szem); camera.rotation.set(Number(Q.get('pitch') ?? -8) * Math.PI / 180, Math.PI + Number(Q.get('yaw') ?? 0) * Math.PI / 180, 0, 'YXZ');
    return;
  }
  const p = P || P['34'];
  camera.position.set(p[0], p[1], p[2]); camera.lookAt(p[3], p[4], p[5]);
}
