// Nuages et fumées. Des bouffées toujours face à la caméra, éclairées par le haut, qui se fondent dans les figurines
// et le sol grâce à la profondeur déjà calculée par la plaque (ink.js).
import * as THREE from '../vendor/three.js';
import { shared } from './ink.js';

// --- Bruit en volutes, raccordé sur ses bords ---------------------------------------------------
const N = 128, tile = new Float32Array(N * N);
{
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let sum = 0;
  for (const [n, k] of [[4, 0.5], [8, 0.27], [16, 0.15], [32, 0.08]]) {
    const g = Array.from({ length: n * n }, rnd), at = (x, y) => g[(y % n) * n + (x % n)], s = (t) => t * t * (3 - 2 * t); sum += k;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * n, v = y / N * n, i = Math.floor(u), j = Math.floor(v), a = s(u - i), b = s(v - j), q = (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; tile[y * N + x] += k * Math.sqrt(Math.abs(q * 2 - 1)); } // bosses rondes, creux nets : des volutes
  }
  let lo = 9, hi = 0; for (const v of tile) { lo = Math.min(lo, v); hi = Math.max(hi, v); } for (let i = 0; i < tile.length; i++) tile[i] = (tile[i] - lo) / (hi - lo);
}
const grain = (x, y) => tile[(((Math.floor(y * N) % N) + N) % N) * N + (((Math.floor(x * N) % N) + N) % N)];

const sprites = new Map();
/** Bouffée dessinée une fois pour toutes, pour les fumées de passage (fx.js). */
export function puff(color, i = 0) {
  const key = color + (i % 3); if (sprites.has(key)) return sprites.get(key);
  const S = 128, cv = Object.assign(document.createElement('canvas'), { width: S, height: S }), g = cv.getContext('2d'), img = g.createImageData(S, S), c = [1, 3, 5].map((k) => parseInt(color.slice(k, k + 2), 16)), o = (i % 3) * 0.31, dens = (u, v) => { const r = Math.hypot(u, v), n = grain(u * 0.3 + o, v * 0.3 + o * 2); return Math.max(0, (1 - r) * 1.3 - (1 - n) * 0.7); };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S * 2 - 1, v = y / S * 2 - 1, d = dens(u, v), l = Math.max(0, Math.min(1, 0.36 - v * 0.34 - u * 0.12 + (d - dens(u - 0.1, v - 0.16)) * 1.5)), p = (y * S + x) * 4; for (let k = 0; k < 3; k++) img.data[p + k] = 14 + (c[k] * 0.95 - 14) * l; img.data[p + 3] = 255 * Math.min(1, d * 2.3); }
  g.putImageData(img, 0, 0); sprites.set(key, cv); return cv;
}

// --- Nuages posés sur le plateau ------------------------------------------------------------------
const KIND = {
  /** Nuage toxique : couvre sa case et les quatre voisines, comme dans la règle. */
  toxic: { n: 24, light: '#a9efb9', dark: '#0e2a20', alpha: 0.72, size: [0.58, 0.9], place: (i) => { const arm = i % 5, a = arm * Math.PI / 2, d = arm === 4 ? 0 : 0.95; return [Math.cos(a) * d + R(-0.36, 0.36), R(0.08, 0.62), Math.sin(a) * d + R(-0.36, 0.36)]; }, spin: 0.1 },
  /** Voile de fumée : tourne autour du héros et le suit. */
  veil: { n: 20, light: '#e2dccb', dark: '#16151b', alpha: 0.9, size: [0.4, 0.64], place: (i, n) => { const a = i / n * Math.PI * 2 * 3, d = R(0.34, 0.62); return [Math.cos(a) * d, 0.08 + (i / n) * 0.85 * R(0.7, 1), Math.sin(a) * d]; }, spin: 0.55 },
  /** Ombre vive : ce que Nyra laisse derrière elle. */
  shade: { n: 12, light: '#4f9c8b', dark: '#050507', alpha: 0.85, size: [0.28, 0.5], place: (i, n) => { const a = i / n * Math.PI * 4, d = R(0.1, 0.5); return [Math.cos(a) * d, R(0.05, 0.75), Math.sin(a) * d]; }, spin: 1.5 },
};
const R = (a, b) => a + Math.random() * (b - a);
const still = matchMedia('(prefers-reduced-motion: reduce)');

export class Fog {
  constructor() {
    this.scene = new THREE.Scene(); this.all = new Map();
    const px = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) px.fill(Math.round(tile[i] * 255), i * 4, i * 4 + 4);
    this.noise = new THREE.DataTexture(px, N, N); Object.assign(this.noise, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true });
    this.geo = { value: null }; this.res = { value: new THREE.Vector2() };
  }
  /** Fait naître un nuage, ou met à jour sa force. `at()` rend sa position, suivie à chaque image. */
  set(id, kind, at, force = 1) {
    const old = this.all.get(id); if (old && !old.gone) { old.at = at; old.to = force; return; }
    if (old) this.#drop(id);
    const K = KIND[kind], g = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(2, 2); g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.instanceCount = K.n;
    const pos = new THREE.InstancedBufferAttribute(new Float32Array(K.n * 4), 4), seed = new THREE.InstancedBufferAttribute(new Float32Array(K.n * 2), 2); g.setAttribute('aPos', pos); g.setAttribute('aSeed', seed);
    const mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false,
      uniforms: { uNoise: { value: this.noise }, tGeo: this.geo, uRes: this.res, uLamp: shared.uLamp, uTime: { value: 0 }, uLight: { value: new THREE.Color(K.light) }, uDark: { value: new THREE.Color(K.dark) }, uAlpha: { value: 0 } },
      vertexShader: 'in vec4 aPos; in vec2 aSeed; out vec2 vU, vSeed; out float vZ, vFar; uniform vec4 uLamp; void main(){ vU=position.xy; vSeed=aSeed; vFar=distance(aPos.xyz,uLamp.xyz); vec4 m=viewMatrix*vec4(aPos.xyz,1.); m.xy+=position.xy*aPos.w; vZ=-m.z; gl_Position=projectionMatrix*m; }',
      fragmentShader: /* glsl */`
        precision highp float; in vec2 vU, vSeed; in float vZ, vFar; out vec4 o; uniform sampler2D uNoise, tGeo; uniform vec2 uRes; uniform vec4 uLamp; uniform float uTime, uAlpha; uniform vec3 uLight, uDark;
        vec2 w;
        float dens(vec2 u){ return max(0.,(1.-length(u))*1.35-(1.-texture(uNoise,u*.2+vSeed+w).r)*.78); }
        void main(){
          if(dot(vU,vU)>1.) discard; float t=uTime*.025; w=vec2(0.,-t)+(texture(uNoise,vU*.11-vSeed.yx+t).r-.5)*.12;
          float d=dens(vU); if(d<.01) discard;
          float back=texture(tGeo,gl_FragCoord.xy/uRes).a, soft=back<.01?1.:smoothstep(-.12,.34,back-vZ); // se fond dans ce qu'il touche
          float l=clamp(.27+vU.y*.36-vU.x*.1+(d-dens(vU+vec2(-.1,.16)))*1.7,0.,1.);
          float cut=abs(fract(length(vU-vec2(.2,-.5))*9.+d*3.)-.5)*2., ink=smoothstep(l*1.5-.25,l*1.5+.05,cut); // l'ombre du nuage est gravée, comme le reste
          vec3 col=mix(uDark,uLight,clamp(l*1.25,0.,1.))*(1.-ink*.34)*(.5+.75*uLamp.w/(1.+vFar*vFar*.12));
          o=vec4(col,min(1.,d*2.6)*uAlpha*soft);
        }`,
    });
    const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; this.scene.add(mesh); quad.dispose();
    this.all.set(id, { mesh, K, at, to: force, a: 0, age: 0, pos, seed, puffs: Array.from({ length: K.n }, (_, i) => { const p = K.place(i, K.n); return { x: p[0], y: p[1], z: p[2], r: R(...K.size), s: [Math.random(), Math.random()], w: R(0, 6.28), v: R(0.6, 1.4) }; }) });
  }
  /** Bouffée qui naît et se dissipe toute seule. */
  burst(kind, p, ms) { const id = `${kind}${Math.random()}`, at = p.clone(); this.set(id, kind, () => at); const k = this.all.get(id); k.a = 0.5; k.until = ms / 1000; }
  /** Ne garde que ces nuages ; les autres se dissipent. */
  keep(ids) { for (const [id, k] of this.all) if (!ids.has(id) && !k.until) k.gone = true; }
  #drop(id) { const k = this.all.get(id); this.scene.remove(k.mesh); k.mesh.geometry.dispose(); k.mesh.material.dispose(); this.all.delete(id); }
  clear() { for (const id of [...this.all.keys()]) this.#drop(id); }
  print(renderer, camera, tex, w, h, dt) {
    if (!this.all.size) return;
    const e = camera.matrixWorldInverse.elements, calm = still.matches;
    for (const [id, k] of this.all) {
      k.age += dt / 1000; if (k.until && k.age > k.until) k.gone = true; k.a += ((k.gone ? 0 : k.to) - k.a) * Math.min(1, dt / (k.gone ? 380 : 260)); if (k.gone && k.a < 0.02) { this.#drop(id); continue; }
      const c = k.at(); if (!c) { k.gone = true; continue; }
      const grow = calm ? 1 : 1 - Math.exp(-k.age * 3.2), t = calm ? 0 : k.age, out = k.gone ? 1 + (1 - k.a) * 0.45 : 1, l = k.puffs.map((p) => { const a = t * k.K.spin * p.v, x = (p.x * Math.cos(a) - p.z * Math.sin(a)) * grow * out, z = (p.x * Math.sin(a) + p.z * Math.cos(a)) * grow * out, X = c.x + x + Math.sin(t * 0.5 * p.v + p.w) * 0.07, Y = c.y + p.y * (0.4 + 0.6 * grow) + Math.sin(t * 0.7 * p.v + p.w) * 0.05 + (k.gone ? (1 - k.a) * 0.4 : 0), Z = c.z + z; return [X, Y, Z, p.r * (0.3 + 0.7 * grow) * out, p.s, e[2] * X + e[6] * Y + e[10] * Z]; }).sort((a, b) => a[5] - b[5]); // du plus loin au plus près
      l.forEach((p, i) => { k.pos.setXYZW(i, p[0], p[1], p[2], p[3]); k.seed.setXY(i, ...p[4]); }); k.pos.needsUpdate = k.seed.needsUpdate = true;
      k.mesh.material.uniforms.uAlpha.value = k.a * k.K.alpha; k.mesh.material.uniforms.uTime.value = t;
    }
    this.geo.value = tex; this.res.value.set(w, h); renderer.setRenderTarget(null); renderer.render(this.scene, camera);
  }
}
