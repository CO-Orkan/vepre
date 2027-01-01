// La scène : le plateau, les figurines, la lanterne, et la mise en mouvement des événements.
import * as THREE from '../vendor/three.js';
import { BONE, DANGER, EMBER, Plate, VERDIGRIS, chasm, marker, painted, scratch, shared } from './ink.js';
import { figure, lantern, slab, prop } from './sculpt.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** Une figurine ne tourne jamais tout à fait le dos à la caméra : on doit la reconnaître. */
const front = (a) => a * 0.62;
const smooth = (t) => t * t * (3 - 2 * t);
const MARKS = { go: [VERDIGRIS, 0], foe: [BONE, 1], danger: [DANGER, 2], door: [DANGER, 3], exit: [VERDIGRIS, 4], chosen: [EMBER, 1], path: [DANGER, 0] };

// Hauteur des figurines dessinées, en cases. Tant que l'image n'est pas là, ou si elle manque, la figurine sculptée la remplace.
const TALL = { aldric: 1.46, nyra: 1.4, ezekiel: 1.52, seraphine: 1.46, brom: 1.42, morrigan: 1.46, silas: 1.46, vesper: 1.5, rampant: 0.82, veilleur: 1.62, mouchette: 1.2, arbaletrier: 1.28, portebraise: 1.34, concierge: 2.1, colonne: 1.35, eboulis: 0.8, cierge: 0.5 };
const LEAN = -0.36; // penchées en arrière, vers la caméra
const drawings = new Map();
const picture = (name, ready) => { const img = new Image(); img.onload = () => { const t = new THREE.Texture(img); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true; ready(t, img); }; img.onerror = () => ready(null); img.src = new URL(`../art/${name}.webp`, import.meta.url); };
function drawing(name) {
  if (!TALL[name]) return null;
  if (!drawings.has(name)) {
    const d = {}; drawings.set(name, d);
    d.wait = new Promise((ok) => picture(`f-${name}`, (t, img) => { if (t) { d.tex = t; d.geo = new THREE.PlaneGeometry((TALL[name] * img.width) / img.height, TALL[name]).translate(0, TALL[name] / 2, 0.3); } ok(); }));
  }
  return drawings.get(name);
}

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.autoClear = false;
    this.plate = new Plate(this.renderer);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(28, 1, 0.5, 80);
    this.units = new Map(); this.props = new Map(); this.marks = []; this.tweens = new Set();
    this.lampMesh = new THREE.Mesh(lantern(), scratch());
    this.scene.add(this.lampMesh);
    this.lamp = new THREE.Vector3(0, 1.1, 0);
    this.stats = { shake: 0 };
    this.insets = { top: 0, right: 0, bottom: 0, left: 0 };
    this.quality = 1; this.slow = 0; this.pace = 1;
    const stone = ['dalles', 'maconnerie'].map((n, i) => new Promise((ok) => picture(n, (t) => { if (t) { t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; shared[i ? 'uWall' : 'uPave'].value = t; } ok(t); })));
    Promise.all(stone).then((l) => { if (l.every(Boolean)) shared.uCut.value = 1; });
    picture('gouffre', (t) => { if (!t) return; t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; const m = new THREE.Mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), chasm(t)); m.position.y = -9; this.scene.add(m); });
    for (const k of Object.keys(TALL)) drawing(k);
    this.markGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.markMats = Object.fromEntries(Object.entries(MARKS).map(([k, [c, s]]) => [k, marker(c, s)]));
    this.ray = new THREE.Raycaster(); this.floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.flicker = 1; this.power = 1;
    addEventListener('resize', () => this.resize());
    this.home();
    this.resize();
    this.last = performance.now();
    this.renderer.setAnimationLoop((t) => this.#frame(t));
  }

  // --- Décors ---------------------------------------------------------------------
  #board(o) {
    if (this.ground) { this.scene.remove(this.ground); this.ground.geometry.dispose(); }
    this.w = o.w; this.h = o.h;
    for (const k of this.blocks ?? []) this.scene.remove(k.mesh);
    this.ground = new THREE.Mesh(slab(o), scratch());
    this.scene.add(this.ground);
    shared.uBoard.value.set(o.w, o.h);
    this.blocks = o.walls.map((c) => { // le même plan donne toujours le même décor
      const r = (o.seed * 31 + c * 47) % 97, k = { mesh: new THREE.Mesh(), size: 0.92 + (r % 7) * 0.03 };
      this.#skin(k, r % 9 < 4 ? 'colonne' : 'eboulis', r % 2); k.mesh.position.copy(this.at(c)); this.scene.add(k.mesh); return k;
    });
    shared.uMask.value?.dispose();
    this.mask = new Float32Array(o.w * o.h); this.maskTo = new Float32Array(o.w * o.h);
    this.maskBytes = new Uint8Array(o.w * o.h * 4);
    const t = new THREE.DataTexture(this.maskBytes, o.w, o.h);
    t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    shared.uMask.value = t;
  }
  #clear() {
    for (const u of this.units.values()) this.scene.remove(u.mesh);
    for (const m of this.props.values()) this.scene.remove(m);
    this.units.clear(); this.props.clear(); this.mark({});
  }
  /** Accueil et exploration : les héros autour de la lanterne posée au sol. */
  home(team = ['brom', 'seraphine', 'vesper', 'nyra'], power = 1) {
    const key = `home:${team.join()}`;
    this.power = power;
    if (this.key === key) return;
    this.key = key; this.mode = 'home';
    this.#clear();
    this.#board({ w: 7, h: 5, walls: [0, 6, 7], seed: 77 });
    const spots = team.length === 2 ? [[-1, 0.1, 0.75], [1, 0.1, -0.75]] : team.length === 3 ? [[-1.35, 0.1, 0.9], [0, -1, 0], [1.35, 0.1, -0.9]] : [[-1.75, 0.35, 1], [-0.72, -0.75, 0.4], [0.72, -0.75, -0.4], [1.75, 0.35, -1]];
    team.forEach((cls, i) => { const m = new THREE.Mesh(), k = { mesh: m, turn: spots[i][2], size: 1 }; this.#skin(k, cls); m.position.set(spots[i][0], 0, spots[i][1]); m.rotation.y = k.turn; this.scene.add(m); this.units.set(`home${i}`, k); });
    this.lampMesh.position.set(0, 0, 0.75); this.lampHome = this.lampMesh.position;
    this.maskTo.fill(1); this.mask.fill(0.0);
    for (let c = 0; c < 35; c++) { const d = Math.hypot((c % 7) - 3, Math.floor(c / 7) - 2.6); this.maskTo[c] = d < 2.7 ? 1 : 0; }
    this.resize();
  }
  /** Installe un combat. */
  arena(C, key) {
    if (this.key === key) return;
    this.key = key; this.mode = 'board'; this.lampHome = null; this.power = 1;
    this.#clear();
    this.#board({ w: C.w, h: C.h, walls: C.walls, doors: C.doors.map((d) => d.c), seed: 1 + C.walls.reduce((s, c) => s * 7 + c, 3) % 9999 });
    this.sync(C, true);
    this.resize();
  }
  at(c) { return new THREE.Vector3((c % this.w) - (this.w - 1) / 2, 0, Math.floor(c / this.w) - (this.h - 1) / 2); }

  /** Habille une unité : son dessin s'il est prêt, sinon la figurine sculptée. */
  #skin(k, look, flip = 0) {
    k.look = look;
    const d = drawing(look), put = () => {
      if (k.look !== look) return;
      const old = k.mesh.material.uniforms; k.flat = !!d?.tex;
      k.mesh.geometry = k.flat ? d.geo : ['colonne', 'eboulis'].includes(look) ? prop(look) : look === 'cierge' ? prop('taper') : figure(look); k.mesh.material = k.flat ? painted(d.tex, look === 'portebraise' || look === 'cierge') : scratch();
      if (old?.uFade) k.mesh.material.uniforms.uFade.value = old.uFade.value;
      k.mesh.scale.setScalar(k.size); if (flip && k.flat) k.mesh.scale.x *= -1; if (!k.down) k.mesh.rotation.x = this.#lean(k);
    };
    put(); if (d && !d.tex) d.wait.then(put);
  }
  #lean(k) { return k.flat ? (this.mode === 'home' ? -0.1 : LEAN) : 0; }
  #unit(u) {
    const look = u.side === 'hero' ? u.cls : u.hidden ? 'inconnu' : u.type;
    let k = this.units.get(u.id);
    if (k && k.look !== look) this.#skin(k, look);
    if (!k) {
      const mesh = new THREE.Mesh();
      k = { mesh, c: u.c, size: u.type === 'concierge' ? 1.1 : u.trait ? 1.36 : 1.2 }; this.#skin(k, look);
      mesh.position.copy(this.at(u.c)); mesh.rotation.y = u.side === 'hero' ? front(u.h % 2 ? -3 : 3) : 0;
      this.scene.add(mesh);
      this.units.set(u.id, k);
    }
    return k;
  }
  /** Aligne la scène sur l'état reçu. */
  sync(C, now = false) {
    const ids = new Set(C.units.filter((u) => !u.out).map((u) => u.id));
    for (const [id, k] of this.units) if (!ids.has(id)) { this.scene.remove(k.mesh); this.units.delete(id); }
    for (const u of C.units) {
      if (u.out) continue;
      const k = this.#unit(u), to = this.at(u.c);
      if (k.c !== u.c || k.mesh.position.distanceTo(to) > 0.01) { k.c = u.c; if (now) k.mesh.position.copy(to); else this.#tween(160, (t) => k.mesh.position.lerp(to, t)); }
      k.down = u.down; k.mesh.rotation.x = u.down ? -Math.PI / 2.15 : this.#lean(k); k.mesh.position.y = u.down ? 0.16 : 0;
      k.mesh.material.uniforms.uFade.value = 0;
      if (u.side === 'hero' && !u.down) this.#face(k, u, C);
    }
    C.lit.forEach((v, c) => { this.maskTo[c] = v ? 1 : 0; });
    if (now) this.mask.fill(0);
    // Objets posés : cierges dans un coin de la case, pièges au sol, nuages au-dessus.
    const want = new Map([[C.candles, 'taper', 0.3], [C.traps, 'jaws', 0], [C.clouds, 'fumes', 0]].flatMap(([l, kind, off]) => l.map((x) => [`${kind}${x.c}`, { kind, c: x.c, off }])));
    for (const [id, m] of this.props) if (!want.has(id)) { this.scene.remove(m); this.props.delete(id); }
    for (const [id, { kind, c, off }] of want) if (!this.props.has(id)) { const m = new THREE.Mesh(kind === 'taper' ? undefined : prop(kind), scratch()); if (kind === 'taper') this.#skin({ mesh: m, size: 1 }, 'cierge'); m.position.copy(this.at(c)).add(new THREE.Vector3(off, 0, off)); this.scene.add(m); this.props.set(id, m); }
    this.lampOn = C.lantern.on; this.lampAt = C.lantern.at;
    this.lampMesh.material.uniforms.uShade.value = 0;
  }
  #face(k, u, C) {
    const near = C.units.filter((o) => o.side === 'foe').sort((a, b) => this.at(a.c).distanceTo(this.at(u.c)) - this.at(b.c).distanceTo(this.at(u.c)))[0];
    if (near) { const d = this.at(near.c).sub(this.at(u.c)); k.turn = front(Math.atan2(d.x, d.z)); }
  }

  /** Marques au sol : { go: [cases], foe: [...], danger: [...], ... } */
  mark(sets) {
    for (const m of this.marks) this.scene.remove(m);
    this.marks = Object.entries(sets).flatMap(([k, cells]) => cells.map((c) => { const m = new THREE.Mesh(this.markGeo, this.markMats[k]); m.position.copy(this.at(c)); m.position.y = k === 'danger' ? 0.012 : 0.02; this.scene.add(m); return m; }));
  }

  // --- Cadrage ------------------------------------------------------------------------
  frame(insets) { Object.assign(this.insets, insets); this.resize(); }
  resize() {
    const w = innerWidth, h = innerHeight, i = this.insets, c = this.camera;
    this.dpr = Math.min(devicePixelRatio || 1, 2) * this.quality;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(Math.round(w * this.dpr), Math.round(h * this.dpr), false);
    const vw = Math.max(120, w - i.left - i.right), vh = Math.max(120, h - i.top - i.bottom);
    c.aspect = w / h;
    const home = this.mode === 'home', pitch = home ? 0.3 : w / h < 0.8 ? 1.02 : 0.86;
    // On s'approche jusqu'à ce que les coins du décor touchent les bords de la zone libre.
    const X = home ? 2.35 : this.w / 2 + 0.1, Z = home ? 1.3 : this.h / 2 + 0.1, pts = [[-X, 0, Z], [X, 0, Z], [-X, home ? 1.5 : 1, -Z], [X, home ? 1.5 : 1, -Z]].map((p) => new THREE.Vector3(...p)), p = new THREE.Vector3();
    c.clearViewOffset();
    let lo = 4, hi = 60, mid = 0, look = new THREE.Vector3();
    for (let n = 0; n < 26; n++) {
      const d = (lo + hi) / 2;
      let box;
      for (let m = 0; m < 3; m++) { // recentre verticalement, puis mesure
        look.set(0, home ? 0.5 : 0, mid); c.position.set(0, look.y + Math.sin(pitch) * d, look.z + Math.cos(pitch) * d); c.lookAt(look); c.updateMatrixWorld(); c.updateProjectionMatrix();
        box = [9, -9, 9, -9];
        for (const q of pts) { p.copy(q).project(c); box = [Math.min(box[0], p.x), Math.max(box[1], p.x), Math.min(box[2], p.y), Math.max(box[3], p.y)]; }
        if (!home) mid -= ((box[2] + box[3]) / 2) * d * 0.24 / Math.sin(pitch);
      }
      if (box[1] - box[0] > (2 * vw) / w || box[3] - box[2] > (2 * vh) / h) lo = d; else hi = d;
    }
    this.lookAt = look;
    c.setViewOffset(w, h, (i.right - i.left) / 2, (i.bottom - i.top) / 2, w, h);
    this.eye = c.position.clone();
  }
  /** Position à l'écran d'un point au-dessus d'une case ou d'une unité. */
  project(c, y = 0) { const p = (typeof c === 'number' ? this.at(c) : this.units.get(c)?.mesh.position.clone().setY(0) ?? new THREE.Vector3()); p.y = y; p.project(this.camera); return { x: ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight }; }
  height(id) { const k = this.units.get(id); if (!k) return 1; k.mesh.geometry.boundingBox ?? k.mesh.geometry.computeBoundingBox(); return k.down ? 0.4 : k.mesh.geometry.boundingBox.max.y * k.mesh.scale.y + (k.flat ? 0.24 : 0); }
  /** Case sous le pointeur ; les figurines comptent, pas seulement le sol. */
  pick(x, y) {
    if (this.mode !== 'board') return null;
    this.ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), this.camera);
    const hits = this.ray.intersectObjects([...this.units.values()].map((k) => k.mesh), false).map((x) => x.object), p = new THREE.Vector3(), ground = this.ray.ray.intersectPlane(this.floor, p);
    const cx = Math.round(p.x + (this.w - 1) / 2), cz = Math.round(p.z + (this.h - 1) / 2), c = ground && cx >= 0 && cz >= 0 && cx < this.w && cz < this.h ? cz * this.w + cx : null;
    return { cell: c, units: [...new Set(hits)].map((m) => [...this.units].find(([, k]) => k.mesh === m)[0]) }; // de l'avant vers l'arrière
  }

  // --- Mouvements ----------------------------------------------------------------------------
  #tween(ms, fn) {
    ms = (calm.matches ? Math.min(ms, 90) : ms) * this.pace;
    return new Promise((done) => this.tweens.add({ t: 0, ms, fn, done }));
  }
  /** Joue un événement du moteur. Renvoie une promesse tenue quand la suite peut commencer. */
  async play(e, C) {
    const k = this.units.get(e.id), f = k?.mesh.material.uniforms;
    switch (e.t) {
      case 'move': {
        if (!k) return;
        for (const c of e.path) { const a = k.mesh.position.clone(), b = this.at(c); if (!e.forced) k.turn = front(Math.atan2(b.x - a.x, b.z - a.z)); await this.#tween(e.forced ? 90 : 125, (t) => { k.mesh.position.lerpVectors(a, b, smooth(t)); k.mesh.position.y = e.forced ? 0 : Math.sin(t * Math.PI) * 0.12; }); }
        k.c = e.path.at(-1);
        return;
      }
      case 'strike': {
        const o = this.units.get(e.to);
        if (!k || !o) return;
        const a = k.mesh.position.clone(), d = o.mesh.position.clone().sub(a); k.turn = front(Math.atan2(d.x, d.z)); d.normalize().multiplyScalar(e.act === 'shoot' ? -0.18 : 0.42);
        await this.#tween(230, (t) => k.mesh.position.copy(a).addScaledVector(d, t < 0.6 ? -0.35 * smooth(t / 0.6) : -0.35 + 1.35 * ((t - 0.6) / 0.4)));
        this.#tween(200, (t) => k.mesh.position.copy(a).addScaledVector(d, 1 - smooth(t)));
        return;
      }
      case 'slam': this.shake = 0.5; this.mark({ danger: e.cells }); return wait(260 * this.pace);
      case 'play': {
        const t = typeof e.to === 'string' ? this.units.get(e.to) : null;
        if (k && t && t !== k) { const a = k.mesh.position.clone(), d = t.mesh.position.clone().sub(a); k.turn = front(Math.atan2(d.x, d.z)); d.normalize().multiplyScalar(0.25); await this.#tween(120, (q) => k.mesh.position.copy(a).addScaledVector(d, smooth(q))); this.#tween(160, (q) => k.mesh.position.copy(a).addScaledVector(d, 1 - smooth(q))); }
        return;
      }
      case 'hit': {
        if (!k) return;
        if (e.n > 0) { this.shake = Math.max(this.shake ?? 0, Math.min(0.5, e.n * 0.035)); if (e.id[0] === 'h') this.#tween(500, (t) => { this.plate.post.uniforms.uHurt.value = 1 - t; }); }
        this.#tween(260, (t) => { f.uFlash.value = (1 - t) * (e.n ? 0.95 : 0.35); });
        return wait(150 * this.pace);
      }
      case 'die': case 'gone': if (k) { await this.#tween(330, (t) => { f.uFade.value = t; k.mesh.rotation.z = t * 0.5; k.mesh.position.y = -t * 0.25; }); this.scene.remove(k.mesh); this.units.delete(e.id); } return;
      case 'fall': if (k) { k.down = true; return this.#tween(380, (t) => { k.mesh.rotation.x = -smooth(t) * Math.PI / 2.15; k.mesh.position.y = smooth(t) * 0.16; }); } return;
      case 'lift': if (k) { k.down = false; return this.#tween(300, (t) => { k.mesh.rotation.x = -(1 - smooth(t)) * Math.PI / 2.15 + smooth(t) * this.#lean(k); k.mesh.position.y = (1 - t) * 0.16; }); } return;
      case 'spawn': { const u = C?.units.find((x) => x.id === e.id); if (!u) return; const n = this.#unit(u), g = n.mesh.material.uniforms; return this.#tween(320, (t) => { g.uFade.value = 1 - t; }); }
      case 'trap': { this.shake = 0.3; const id = `jaws${e.c}`, m = this.props.get(id); if (m) { this.scene.remove(m); this.props.delete(id); } return wait(160 * this.pace); }
      case 'spend': this.flicker = 0.45; return;
      case 'ember': this.flicker = 1.6; return;
      case 'leave': if (k) { await this.#tween(260, (t) => { f.uFade.value = t; }); this.scene.remove(k.mesh); this.units.delete(e.id); } return;
      case 'foes': return wait(180 * this.pace);
    }
  }

  // --- Image ------------------------------------------------------------------------------------
  #frame(now) {
    const dt = Math.min(60, now - this.last); this.last = now;
    // Trop lent plusieurs secondes de suite : on réduit la définition plutôt que la fluidité.
    this.slow = document.visibilityState === 'visible' && dt > 34 ? this.slow + 1 : Math.max(0, this.slow - 2);
    if (this.slow > 70 && this.quality > 0.65) { this.quality *= 0.8; this.slow = 0; this.resize(); }
    for (const t of this.tweens) { t.t += dt; const p = Math.min(1, t.t / t.ms); t.fn(p); if (p === 1) { this.tweens.delete(t); t.done(); } }
    const s = now / 1000; shared.uTime.value = s;
    for (const k of this.units.values()) {
      if (k.turn === undefined || k.down) continue;
      if (k.flat) { // un dessin se retourne comme une carte
        const to = Math.sin(k.turn) < -0.2 ? -1 : 1; k.side = (k.side ?? to) + (to - (k.side ?? to)) * Math.min(1, dt / 80);
        k.mesh.rotation.y = 0; k.mesh.scale.x = k.size * (Math.abs(k.side) < 0.06 ? 0.06 : k.side); continue;
      }
      let d = k.turn - k.mesh.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); k.mesh.rotation.y += d * Math.min(1, dt / 110);
    }
    if (this.mode === 'board') {
      const k = this.units.get(this.lampOn), p = k ? k.mesh.position.clone().add(new THREE.Vector3(Math.cos(k.mesh.rotation.y) * -0.38, 0.5, k.flat ? 0.5 : 0.18)) : this.at(this.lampAt ?? 0);
      this.lampMesh.position.lerp(p, Math.min(1, dt / 90));
    }
    this.flicker += (1 - this.flicker) * Math.min(1, dt / 260);
    const gust = calm.matches ? 1 : 1 + Math.sin(s * 7.1) * 0.025 + Math.sin(s * 11.7) * 0.02;
    shared.uLamp.value.set(this.lampMesh.position.x, this.lampMesh.position.y + 0.75, this.lampMesh.position.z + 0.1, this.flicker * gust * this.power);
    const ease = Math.min(1, dt / 170);
    for (let c = 0; c < this.mask.length; c++) { this.mask[c] += (this.maskTo[c] - this.mask[c]) * ease; this.maskBytes[c * 4] = this.maskBytes[c * 4 + 3] = Math.round(this.mask[c] * 255); }
    shared.uMask.value.needsUpdate = true;
    this.shake = (this.shake ?? 0) * Math.exp(-dt / 90);
    const j = calm.matches ? 0 : this.shake * 0.3, sway = this.mode === 'home' && !calm.matches ? Math.sin(s * 0.25) * 0.35 : 0;
    this.camera.position.set(this.eye.x + sway + (Math.random() - 0.5) * j, this.eye.y + (Math.random() - 0.5) * j, this.eye.z);
    if (this.mode === 'home') this.camera.lookAt(this.lookAt);
    this.plate.print(this.scene, this.camera, { w: this.canvas.width, h: this.canvas.height, px: this.dpr * 1.05 });
    this.onFrame?.();
  }

  /** Portrait d'un héros ou d'un ennemi, en image à fond transparent. */
  portrait(name, w = 220, h = 264) {
    const key = `${name}${w}`;
    this.faces ??= new Map();
    if (this.faces.has(key)) return this.faces.get(key);
    const scene = new THREE.Scene(), mesh = new THREE.Mesh(figure(name), scratch()), cam = new THREE.PerspectiveCamera(20, w / h, 0.1, 20);
    mesh.geometry.computeBoundingBox();
    const top = mesh.geometry.boundingBox.max.y, lamp = shared.uLamp.value.clone(), mask = shared.uMask.value;
    mesh.rotation.y = -0.32; scene.add(mesh);
    cam.position.set(0, top * 0.8, top * 3.1 + 0.5); cam.lookAt(0, top * 0.56, 0); cam.updateMatrixWorld();
    const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true;
    shared.uMask.value = white; shared.uLamp.value.set(-0.9, top + 0.5, 1.6, 1.25);
    const url = this.plate.proof(scene, cam, w, h, 1.1);
    shared.uMask.value = mask; shared.uLamp.value.copy(lamp); white.dispose();
    this.faces.set(key, url);
    return url;
  }
}
