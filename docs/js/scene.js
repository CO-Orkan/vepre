// La scène : le plateau, les figurines, la lanterne, et la mise en mouvement des événements.
import * as THREE from '../vendor/three.js';
import { Fog } from './fog.js';
import { BONE, DANGER, EMBER, Plate, VERDIGRIS, chasm, marker, painted, scratch, shared, pool, molten, daylight } from './ink.js';
import { figure, lantern, slab, prop } from './sculpt.js';
import { REST, curve, gesture, recoil, strike, wince } from './moves.js';
import { RIGS } from './rigs.js';
import { POSES } from './poses.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** Une figurine ne tourne jamais tout à fait le dos à la caméra : on doit la reconnaître. */
const front = (a, yaw) => yaw + Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw)) * 0.62;
const smooth = (t) => t * t * (3 - 2 * t);
const MARKS = { go: [VERDIGRIS, 0], foe: [BONE, 1], danger: [DANGER, 2], door: [DANGER, 3], exit: [VERDIGRIS, 4], chosen: [EMBER, 1], path: [DANGER, 0] };

// Hauteur des figurines dessinées, en cases. Tant que l'image n'est pas là, ou si elle manque, la figurine sculptée la remplace.
const TALL = { aldric: 1.46, nyra: 1.4, ezekiel: 1.52, seraphine: 1.46, brom: 1.42, morrigan: 1.46, silas: 1.46, vesper: 1.5, rampant: 0.82, veilleur: 1.62, mouchette: 1.2, arbaletrier: 1.28, portebraise: 1.34, concierge: 2.1, choriste: 1.4, penitent: 1.5, reliquaire: 1.35, bedeau: 1.66, ossuaire: 1.6, basse: 1.72, tenor: 1.78, soprano: 2, coulee: 1.45, forgeur: 1.75, aveugle: 1, chainier: 1.5, mineur: 1.3, allumeur: 2.35, couvrefeu: 1.95, enclume: 1.05, creuset: 0.95, reverbere: 1.95, eteint: 1.95, pilier: 1.2, colonne: 1.35, eboulis: 0.8, cierge: 0.5 };
const INKS = { 1: VERDIGRIS, 2: '#a678b8', 3: '#6c93bd', 4: '#c98f93' }; // l'encre de chaque étage
const BLOCKS = { colonne: 'colonne', eboulis: 'eboulis', pilier: 'pilier', bancs: 'bancs', lustre: 'lustre', enclume: 'enclume', fourneau: 'fourneau', creuset: 'creuset', reverbere: 'reverbere', eteint: 'eteint', soleil: 'soleil' };
const LIT = new Set(['portebraise', 'cierge', 'basse', 'tenor', 'soprano', 'coulee', 'forgeur', 'mineur', 'creuset', 'reverbere', 'allumeur']); // leurs flammes éclairent même dans le noir
const lift = ({ done, need }) => 1.32 * Math.min(1, done / need); // hauteur de la herse
const LEAN = -0.36; // penchées en arrière, vers la caméra
const drawings = new Map();
const picture = (name, ready) => { const img = new Image(); img.onload = () => { const t = new THREE.Texture(img); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true; ready(t, img); }; img.onerror = () => ready(null); img.src = new URL(`../art/${name}.webp`, import.meta.url); };
/** Une pose entière, dessinée à part. Le socle est resserré à la taille de celui du repos, le buste garde la sienne. */
function posed(W, H, [x0, y0, x1, y1, mid, pinch, tx, ty]) {
  const g = puppet(W, H, { box: [x0, y0, x1, y1], body: [1, 1], parts: [] }), p = g.attributes.position, c = (mid - 0.5) * W;
  for (let i = 0; i < p.count; i++) { const t = Math.min(1, Math.max(0, (p.getY(i) / H - 0.1) / 0.34)); p.setX(i, c + (p.getX(i) - c) * (pinch + (1 - pinch) * smooth(t))); }
  g.userData.point = [(tx - 0.5) * W, (1 - ty) * H]; return g;
}
/** Le corps en grille souple, puis chaque morceau mobile posé devant. */
function puppet(W, H, rig = { body: [1, 1], parts: [] }) {
  const pos = [], uv = [], part = [], nor = [], idx = [], X = (x) => (x - 0.5) * W, Y = (y) => (1 - y) * H;
  const sheet = ([x0, y0, x1, y1], [u0, v0, u1, v1], nx, ny, z, at, n) => {
    const from = pos.length / 3;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const a = i / nx, b = j / ny; pos.push(X(x0 + (x1 - x0) * a), Y(y0 + (y1 - y0) * b), z); uv.push(u0 + (u1 - u0) * a, 1 - v0 - (v1 - v0) * b); nor.push(0, 0, 1); part.push(at ? X(at[0]) : 0, at ? Y(at[1]) : 0, n); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = from + j * (nx + 1) + i, b = a + nx + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  };
  sheet(rig.box ?? [0, 0, 1, 1], [0, 0, ...rig.body], 10, 18, 0.3, null, 0);
  rig.parts.forEach((p, i) => sheet(p.box, p.uv, 1, 1, 0.33 - i * 0.012, p.at, i + 1));
  const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
  g.setAttribute('position', F(pos, 3)); g.setAttribute('uv', F(uv, 2)); g.setAttribute('normal', F(nor, 3)); g.setAttribute('aPart', F(part, 3)); g.setIndex(idx);
  g.userData = { W, H, low: H * 0.1, tips: rig.parts.map((p) => ({ at: [X(p.at[0]), Y(p.at[1])], tip: [X(p.tip[0]), Y(p.tip[1])] })) };
  return g;
}
function drawing(name) {
  if (!TALL[name]) return null;
  if (!drawings.has(name)) {
    const d = {}; drawings.set(name, d);
    const rig = RIGS[name], flat = (ok) => picture(`f-${name}`, (t, img) => { if (t) { d.tex = t; d.geo = puppet(TALL[name] * img.width / img.height, TALL[name]); } ok(); });
    d.wait = new Promise((ok) => (rig ? picture(`g-${name}`, (t) => { if (!t) return flat(ok); d.tex = t; d.geo = puppet(TALL[name] * rig.w / rig.h, TALL[name], rig); ok(); }) : flat(ok)));
    d.poses = {}; if (rig && POSES[name]) d.wait.then(() => { for (const [p, at] of Object.entries(POSES[name])) picture(`p-${name}-${p}`, (t) => { if (t) { d.poses[p] = { tex: t, geo: posed(TALL[name] * rig.w / rig.h, TALL[name], at) }; if (p === 'muet') delete d.poses[p].geo.userData.point; d.ready?.forEach((f) => f()); } }); });
  }
  return drawings.get(name);
}

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.autoClear = false;
    this.plate = new Plate(this.renderer);
    this.scene = new THREE.Scene(); this.fog = new Fog();
    this.camera = new THREE.PerspectiveCamera(28, 1, 0.5, 80);
    this.units = new Map(); this.props = new Map(); this.marks = []; this.tweens = new Set();
    this.hangs = new Map();
    this.lampMesh = new THREE.Mesh(lantern(), scratch()); picture('lanterne', (t, img) => { if (!t) return; this.lampMesh.geometry = new THREE.PlaneGeometry(0.5 * img.width / img.height, 0.5).translate(0, 0.25, 0); this.lampMesh.material = painted(t, true); this.lampFlat = true; });
    this.scene.add(this.lampMesh);
    this.lamp = new THREE.Vector3(0, 1.1, 0);
    this.stats = { shake: 0 };
    this.view = { yaw: 0, tilt: 0, zoom: 1, pan: new THREE.Vector3() }; this.goal = { ...this.view, pan: new THREE.Vector3() }; // écarts choisis par le joueur : affichés, visés
    this.yaw = 0;
    this.insets = { top: 0, right: 0, bottom: 0, left: 0 };
    this.quality = 1; this.slow = 0; this.pace = 1;
    const stone = [['paves', 'uPave'], ['paves-relief', 'uRelief'], ['maconnerie', 'uWall'], ['facade-1', 'uFace']].map(([n, u]) => new Promise((ok) => picture(n, (t) => { if (t) { if (u === 'uWall') t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; if (u === 'uFace') { t.wrapS = THREE.RepeatWrapping; this.hangs.set(1, t); } shared[u].value = t; } ok(t); })));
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
    this.fog.clear();
    if (this.ground) { this.scene.remove(this.ground); this.ground.geometry.dispose(); }
    this.w = o.w; this.h = o.h; this.#hang(this.depth);
    for (const k of this.blocks ?? []) this.scene.remove(k.mesh);
    shared.uHue.value.set(INKS[this.depth] ?? VERDIGRIS);
    this.ground = new THREE.Mesh(slab(o), scratch());
    this.scene.add(this.ground);
    shared.uBoard.value.set(o.w, o.h);
    for (const m of this.burns?.values() ?? []) this.scene.remove(m);
    for (const l of this.links ?? []) for (const m of l.rings) this.scene.remove(m);
    this.burns = new Map(); this.links = [];
    if (this.sun) { this.scene.remove(this.sun.halo); this.sun = null; }
    const posts = new Set(o.posts ?? []), rough = { 1: (r) => (r % 9 < 4 ? 'colonne' : 'eboulis'), 2: (r) => (r % 9 < 5 ? 'pilier' : 'bancs'), 3: (r) => (r % 9 < 5 ? 'enclume' : 'fourneau') }[this.depth] ?? (() => 'eboulis');
    this.blocks = o.walls.map((c) => { // le même plan donne toujours le même décor
      const r = (o.seed * 31 + c * 47) % 97, k = { mesh: new THREE.Mesh(), size: posts.has(c) ? 1 : 0.92 + (r % 7) * 0.03, c };
      this.#skin(k, c === o.sun ? 'soleil' : posts.has(c) ? 'reverbere' : o.lamps?.includes(c) ? (this.depth > 2 ? 'creuset' : 'lustre') : rough(r), posts.has(c) ? 0 : r % 2); k.mesh.position.copy(this.at(c)); this.scene.add(k.mesh); return k;
    });
    if (o.sun !== undefined) { const halo = new THREE.Mesh(new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2), daylight()); halo.position.copy(this.at(o.sun)).setY(0.008); this.scene.add(halo); this.sun = { halo, block: this.blocks.find((k) => k.c === o.sun), day: 0, to: 0, at: this.at(o.sun) }; }
    shared.uMask.value?.dispose();
    this.mask = new Float32Array(o.w * o.h); this.maskTo = new Float32Array(o.w * o.h);
    this.maskBytes = new Uint8Array(o.w * o.h * 4);
    const t = new THREE.DataTexture(this.maskBytes, o.w, o.h);
    t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    shared.uMask.value = t;
  }
  /** Ce qui pend sous le plateau change avec l'étage. */
  #hang(depth) {
    const use = (t) => { if (t && this.depth === depth) shared.uFace.value = t; }, f = this.hangs;
    if (f.has(depth)) return use(f.get(depth)); if (depth === 1) return; f.set(depth, null);
    picture(`facade-${depth}`, (t) => { if (t) { t.wrapS = THREE.RepeatWrapping; f.set(depth, t); use(t); } });
  }
  #clear() {
    for (const u of this.units.values()) this.scene.remove(u.mesh);
    for (const m of this.props.values()) this.scene.remove(m);
    for (const m of this.gate ?? []) this.scene.remove(m);
    this.gate = null; this.units.clear(); this.props.clear(); this.mark({});
  }
  /** Accueil et exploration : les héros autour de la lanterne posée au sol. */
  home(team = ['brom', 'seraphine', 'vesper', 'nyra'], power = 1, depth = 1) {
    const key = `home:${depth}:${team.join()}`;
    this.power = power; this.depth = depth;
    if (this.key === key) return;
    this.key = key; this.mode = 'home';
    this.#clear();
    this.#board({ w: 7, h: 5, walls: [0, 6, 7], seed: 77 });
    const spots = team.length === 2 ? [[-1, 0.1, 0.75], [1, 0.1, -0.75]] : team.length === 3 ? [[-1.35, 0.1, 0.9], [0, -1, 0], [1.35, 0.1, -0.9]] : [[-1.75, 0.35, 1], [-0.72, -0.75, 0.4], [0.72, -0.75, -0.4], [1.75, 0.35, -1]];
    team.forEach((cls, i) => { const m = new THREE.Mesh(), k = { mesh: m, turn: spots[i][2], size: 1 }; this.#skin(k, cls); m.position.set(spots[i][0], 0, spots[i][1]); k.home = m.position.clone(); m.rotation.y = k.turn; this.scene.add(m); this.units.set(`home${i}`, k); });
    this.lampMesh.position.set(0, 0, 0.75); this.lampHome = this.lampMesh.position;
    this.maskTo.fill(1); this.mask.fill(0.0);
    for (let c = 0; c < 35; c++) { const d = Math.hypot((c % 7) - 3, Math.floor(c / 7) - 2.6); this.maskTo[c] = d < 2.7 ? 1 : 0; }
    this.resize();
  }
  /** Installe un combat. */
  arena(C, key, depth = 1) {
    if (this.key === key) return;
    this.depth = depth;
    this.key = key; this.mode = 'board'; this.lampHome = null; this.power = 1;
    this.goal.zoom = this.view.zoom = 1; this.goal.pan.set(0, 0, 0); this.view.pan.set(0, 0, 0); // l'angle choisi reste d'un combat à l'autre
    this.#clear();
    this.#board({ w: C.w, h: C.h, walls: C.walls, lamps: C.lamps, posts: C.posts?.map((k) => k.c), sun: C.sun, doors: C.doors.map((d) => d.c), seed: 1 + C.walls.reduce((s, c) => s * 7 + c, 3) % 9999 });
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
      k.mesh.geometry = k.flat ? d.geo : BLOCKS[look] ? prop(look) : look === 'cierge' ? prop('taper') : figure(look); k.mesh.material = k.flat ? painted(d.tex, LIT.has(look)) : scratch();
      if (k.flat) { const u = k.mesh.material.uniforms, g = d.geo.userData; u.uGhost.value = k.ghost ? 1 : 0; if (g.H) u.uSize.value.set(g.low, g.H); k.mesh.frustumCulled = false; }
      if (old?.uFade) k.mesh.material.uniforms.uFade.value = old.uFade.value;
      k.mesh.rotation.order = 'YXZ'; k.mesh.userData.flat = k.flat; k.mesh.scale.setScalar(k.size); if (flip && k.flat) k.mesh.scale.x *= -1; if (!k.down) k.mesh.rotation.x = this.#lean(k); this.#art(k, k.art);
    };
    put(); if (d && !d.tex) d.wait.then(put);
  }
  /** Change de dessin : une pose entière (`attaque`, `touche`…), ou la figurine articulée. Sans geste, un choriste muet garde sa bouche fermée. */
  #art(k, name = null) {
    const d = drawings.get(k.look); k.art = name; if (!k.flat || !d?.tex) return;
    const p = d.poses[name ?? (k.down ? 'touche' : k.mute ? 'muet' : null)] ?? d; if (k.mesh.geometry === p.geo) return;
    k.mesh.geometry = p.geo; k.mesh.material.uniforms.uArt.value = p.tex;
  }
  /** Une voix du Chœur s'ouvre ou se tait. */
  voice(id, on, now = false) {
    const k = this.units.get(id); if (!k || k.mute === !on) return; const first = k.mute === undefined; k.mute = !on;
    if (now || first) { this.#art(k); const d = drawings.get(k.look); (d.ready ??= new Set()).add(() => this.units.get(id) === k && !k.art && this.#art(k)); return; }
    this.#art(k); const f = k.mesh.material.uniforms.uFlash; if (f) this.#tween(on ? 420 : 260, (t) => { f.value = (1 - t) ** 2 * (on ? 0.8 : 0.25); });
    this.#run(k, on ? [[1, { sq: 0.9, bend: 0.12 }, 'lin'], [200, { sq: 1.08, bend: -0.12 }, 'back'], [260, {}, 'io']] : [[1, { sq: 1.05 }, 'lin'], [170, { sq: 0.92, bend: 0.08 }, 'out'], [240, {}, 'io']]); this.onVoice?.(id, on);
  }
  #lean(k) { return k.flat ? (this.mode === 'home' ? -0.1 : LEAN) : 0; }
  #unit(u) {
    const look = u.side === 'hero' ? u.cls : u.hidden ? 'inconnu' : u.soul?.cls ?? u.type;
    let k = this.units.get(u.id);
    if (k && k.look !== look) this.#skin(k, look);
    if (k && k.ghost !== (!!u.soul && !u.ally)) { k.ghost = !!u.soul && !u.ally; const g = k.mesh.material.uniforms.uGhost; if (g) g.value = k.ghost ? 1 : 0; }
    if (!k) {
      const mesh = new THREE.Mesh();
      k = { mesh, c: u.c, ghost: !!u.soul && !u.ally, size: ['concierge', 'basse', 'tenor', 'soprano', 'allumeur', 'couvrefeu'].includes(u.type) ? 1.1 : u.trait ? 1.36 : 1.2 }; this.#skin(k, look);
      mesh.position.copy(this.at(u.c)); k.home = mesh.position.clone(); k.turn = u.side === 'hero' ? 3 : 0;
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
      if (k.c !== u.c || k.home.distanceTo(to) > 0.01) { k.c = u.c; if (now) k.home.copy(to); else this.#tween(160, (t) => k.home.lerp(to, t)); }
      k.down = u.down; k.lie = u.down ? 1 : 0; k.worn = u.side === 'hero' && !u.down && u.hp <= u.max / 3; if (!k.art) this.#art(k);
      k.mesh.material.uniforms.uFade.value = 0;
      if (POSES[k.look]?.muet) this.voice(u.id, u.intent?.act === 'song', now);
      if (u.side === 'hero' && !u.down) this.#face(k, u, C);
    }
    C.lit.forEach((v, c) => { this.maskTo[c] = v ? 1 : 0; });
    if (now) this.mask.fill(0);
    if (C.gate) {
      if (!this.gate) { const p = C.exit.reduce((v, c) => v.add(this.at(c)), new THREE.Vector3()).divideScalar(C.exit.length); this.gate = ['porche', 'herse'].map((n) => { const m = new THREE.Mesh(prop(n), scratch()); m.position.set(Math.round(p.x), 0, p.z - 0.68); this.scene.add(m); return m; }); }
      this.gate[1].position.y = lift(C.gate);
    }
    for (const k of C.posts ?? []) this.#post(k.c, k.on);
    this.#embers(C.burn ?? []);
    const ties = C.ties ?? [], key = ties.join('|');
    if (key !== this.tied) { for (const l of this.links) for (const m of l.rings) this.scene.remove(m); this.tied = key; this.links = ties.map(([a, b]) => ({ a, b, rings: Array.from({ length: 13 }, () => { const m = new THREE.Mesh(prop('maillon'), scratch()); this.scene.add(m); return m; }) })); }
    // Objets posés : cierges dans un coin de la case, pièges au sol.
    const want = new Map([[C.candles, 'taper', 0.3], [C.traps, 'jaws', 0]].flatMap(([l, kind, off]) => l.map((x) => [`${kind}${x.c}`, { kind, c: x.c, off }])));
    for (const [id, m] of this.props) if (!want.has(id)) { this.scene.remove(m); this.props.delete(id); }
    for (const [id, { kind, c, off }] of want) if (!this.props.has(id)) { const m = new THREE.Mesh(kind === 'taper' ? undefined : prop(kind), scratch()); if (kind === 'taper') this.#skin({ mesh: m, size: 1 }, 'cierge'); m.position.copy(this.at(c)).add(new THREE.Vector3(off, 0, off)); this.scene.add(m); this.props.set(id, m); }
    const mist = new Set();
    for (const k of C.clouds) { const id = `toxic${k.c}`; mist.add(id); this.cloud('toxic', k.c, 0.55 + 0.15 * Math.min(3, k.left)); }
    for (const u of C.units) if (u.veil && !u.out) { mist.add(`veil${u.id}`); this.cloud('veil', u.id); }
    this.fog.keep(mist);
    if (this.sun) { this.sun.to = C.day ?? 0; this.veiled = !!C.veiled; if (now) this.sun.day = this.sun.to; } else this.veiled = false;
    this.lampOn = C.lantern.on; this.lampAt = C.lantern.at;
    this.lampMesh.material.uniforms.uShade.value = 0;
  }
  #post(c, on) { const k = this.blocks.find((x) => x.c === c), look = on ? 'reverbere' : 'eteint'; if (k && k.look !== look) this.#skin(k, look); }
  /** Cases brûlantes : le métal s'étale en arrivant, et se rétracte en refroidissant. */
  #embers(list) {
    const on = new Set(list.map((k) => k.c));
    for (const [c, m] of this.burns) if (!on.has(c)) { this.burns.delete(c); this.#tween(500, (t) => { m.material.uniforms.uSize.value = 1 - t; }).then(() => this.scene.remove(m)); }
    for (const c of on) if (!this.burns.has(c)) { const m = new THREE.Mesh(this.markGeo, molten()); m.position.copy(this.at(c)); m.position.y = 0.006; this.scene.add(m); this.burns.set(c, m); this.#tween(420, (t) => { m.material.uniforms.uSize.value = t; }); }
  }
  /** Où tombent les ombres : sous chaque figurine et chaque obstacle. */
  #shadows() {
    const feet = shared.uFeet.value, dx = Math.sin(this.yaw) * 0.3, dz = Math.cos(this.yaw) * 0.3; let n = 0;
    for (const k of [...this.units.values(), ...this.blocks]) { if (n >= feet.length) break; if (!k.mesh.visible || k.mesh.material.uniforms?.uFade.value > 0.5) continue; const s = k.flat && !k.down ? k.size : 0, p = k.mesh.position; feet[n++].set(p.x + dx * s, p.z + dz * s, k.down ? 0.34 : 0.36 * Math.min(1.2, k.size)); }
    shared.uFeetN.value = n;
  }
  /** Les chaînes du Chaînier pendent entre deux héros et suivent leurs pas. */
  #sag() {
    for (const { a, b, rings } of this.links ?? []) {
      const p = this.units.get(a)?.mesh.position, q = this.units.get(b)?.mesh.position;
      rings.forEach((m, i) => { m.visible = !!p && !!q; if (!m.visible) return; const t = (i + 0.5) / rings.length; m.position.lerpVectors(p, q, t); m.position.y = 0.52 - Math.sin(t * Math.PI) * 0.36; m.rotation.set((i % 2) * Math.PI / 2, Math.atan2(q.x - p.x, q.z - p.z) + Math.PI / 2, 0); });
    }
  }
  /** Nuage sur une case, ou voile autour d'une unité. Reste jusqu'au prochain état qui ne le contient plus. */
  cloud(kind, on, force = 1) { const p = typeof on === 'number' ? this.at(on) : null; this.fog.set(kind + on, kind, () => p ?? this.units.get(on)?.mesh.position, force); }
  #face(k, u, C) {
    const near = C.units.filter((o) => o.side === 'foe').sort((a, b) => this.at(a.c).distanceTo(this.at(u.c)) - this.at(b.c).distanceTo(this.at(u.c)))[0];
    if (near) { const d = this.at(near.c).sub(this.at(u.c)); k.turn = Math.atan2(d.x, d.z); }
  }

  /** Marques au sol : { go: [cases], foe: [...], danger: [...], ... } */
  mark(sets) {
    for (const m of this.marks) this.scene.remove(m);
    this.marks = Object.entries(sets).flatMap(([k, cells]) => cells.map((c) => { const m = new THREE.Mesh(this.markGeo, this.markMats[k]); m.position.copy(this.at(c)); m.position.y = k === 'danger' ? 0.012 : 0.02; this.scene.add(m); return m; }));
  }

  // --- Cadrage ------------------------------------------------------------------------
  frame(insets) { Object.assign(this.insets, insets); this.resize(); }
  resize() {
    this.dpr = Math.min(devicePixelRatio || 1, 2) * this.quality;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(Math.round(innerWidth * this.dpr), Math.round(innerHeight * this.dpr), false);
    this.#aim();
  }
  /** Angle de départ : sur un écran large, un plateau tout en longueur se regarde de côté. */
  get #rest() { const wide = innerWidth / innerHeight > 1.05; return { yaw: wide && this.h > this.w ? Math.PI / 2 - 0.05 : 0, tilt: wide ? 0.76 : 1 }; }
  /** Cadre le plateau dans la zone libre, puis applique l'angle et le zoom du joueur. */
  #aim() {
    const w = innerWidth, h = innerHeight, i = this.insets, c = this.camera, v = this.view, home = this.mode === 'home', rest = this.#rest;
    const yaw = this.yaw = home ? 0 : rest.yaw + v.yaw, pitch = home ? 0.3 : Math.min(1.35, Math.max(0.42, rest.tilt + v.tilt));
    const vw = Math.max(120, w - i.left - i.right), vh = Math.max(120, h - i.top - i.bottom), dir = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    c.aspect = w / h; c.clearViewOffset();
    // On s'approche jusqu'à ce que les coins du décor, et les têtes du fond, touchent les bords de la zone libre.
    const X = home ? 2.35 : this.w / 2 + 0.1, Z = home ? 1.3 : this.h / 2 + 0.1, pts = [[-X, Z], [X, Z], [-X, -Z], [X, -Z]].map(([x, z]) => new THREE.Vector3(x, 0, z)), p = new THREE.Vector3(), look = new THREE.Vector3();
    for (const q of pts.slice()) if (q.dot(dir) < 0) pts.push(q.clone().setY(home ? 1.5 : i.head ?? 1));
    const place = (d) => { c.position.copy(look).addScaledVector(dir, Math.cos(pitch) * d); c.position.y += Math.sin(pitch) * d; c.lookAt(look); c.updateMatrixWorld(); };
    c.updateProjectionMatrix();
    let lo = 4, hi = 60, mid = 0;
    for (let n = 0; n < 20; n++) {
      const d = (lo + hi) / 2;
      let box;
      for (let m = 0; m < 3; m++) { // recentre verticalement, puis mesure
        look.copy(dir).multiplyScalar(mid).setY(home ? 0.5 : 0); place(d);
        box = [9, -9, 9, -9];
        for (const q of pts) { p.copy(q).project(c); box = [Math.min(box[0], p.x), Math.max(box[1], p.x), Math.min(box[2], p.y), Math.max(box[3], p.y)]; }
        if (!home) mid -= ((box[2] + box[3]) / 2) * d * 0.24 / Math.sin(pitch);
      }
      if (box[1] - box[0] > (2 * vw) / w || box[3] - box[2] > (2 * vh) / h) lo = d; else hi = d;
    }
    look.copy(dir).multiplyScalar(mid).setY(home ? 0.5 : 0); this.base = look.clone();
    if (!home) look.add(v.pan);
    place(home ? hi : hi / v.zoom);
    this.lookAt = look;
    c.setViewOffset(w, h, (i.right - i.left) / 2, (i.bottom - i.top) / 2, w, h);
    this.eye = c.position.clone();
  }

  // --- Caméra du joueur ------------------------------------------------------------------
  /** Point du sol sous un point de l'écran. */
  #ground(x, y) { this.ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), this.camera); return this.ray.ray.intersectPlane(this.floor, new THREE.Vector3()); }
  #pan(v) { const g = this.goal; g.pan.copy(v).setY(0).clampLength(0, (g.zoom - 1) * 3.2); }
  /** Tourne et incline, en radians. `now` : suit le doigt, sans glissement. */
  turn(yaw, tilt = 0, now = false) {
    const g = this.goal, r = this.#rest.tilt;
    g.yaw += yaw; g.tilt = Math.min(1.35 - r, Math.max(0.42 - r, g.tilt + tilt));
    if (now || calm.matches) { this.view.yaw = g.yaw; this.view.tilt = g.tilt; this.#aim(); }
  }
  /** Zoome en gardant sous le pointeur le point qui s'y trouve. */
  zoom(f, x = innerWidth / 2, y = innerHeight / 2) {
    const g = this.goal, was = g.zoom, at = this.#ground(x, y); g.zoom = Math.min(2.6, Math.max(1, was * f));
    if (at) this.#pan(this.base.clone().add(g.pan).sub(at).multiplyScalar(was / g.zoom).add(at).sub(this.base));
  }
  slide(x0, y0, x1, y1) { const a = this.#ground(x0, y0), b = this.#ground(x1, y1); if (a && b) { this.#pan(this.goal.pan.clone().add(a).sub(b)); this.view.pan.copy(this.goal.pan); this.#aim(); } }
  recenter() { const g = this.goal; this.view.yaw = Math.atan2(Math.sin(this.view.yaw), Math.cos(this.view.yaw)); g.yaw = g.tilt = 0; g.zoom = 1; g.pan.set(0, 0, 0); }
  #glide(dt) {
    const v = this.view, g = this.goal, off = Math.abs(g.yaw - v.yaw) + Math.abs(g.tilt - v.tilt) + Math.abs(g.zoom - v.zoom) + g.pan.distanceTo(v.pan);
    if (this.mode !== 'board' || !off) return;
    const k = calm.matches || off < 0.002 ? 1 : 1 - Math.exp(-dt / 90);
    v.yaw += (g.yaw - v.yaw) * k; v.tilt += (g.tilt - v.tilt) * k; v.zoom += (g.zoom - v.zoom) * k; v.pan.lerp(g.pan, k);
    this.#aim();
  }
  /** Position à l'écran d'un point au-dessus d'une case ou d'une unité. */
  project(c, y = 0) { const p = (typeof c === 'number' ? this.at(c) : this.units.get(c)?.mesh.position.clone().setY(0) ?? new THREE.Vector3()); p.y = y; p.project(this.camera); return { x: ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight }; }
  spot(at) { const p = at.clone().setY(0.02).project(this.camera); return { x: ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight }; }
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
  /** Pas de l'ombre : elle fond dans le sol, file en flaque sous les pieds des ennemis, et se relève ailleurs. */
  async #slip(k, cell) {
    const m = k.mesh, u = m.material.uniforms, a = k.home.clone(), b = this.at(cell), d = b.clone().sub(a), far = d.length(), spot = new THREE.Mesh(this.markGeo, pool()), size = spot.material.uniforms.uSize;
    k.turn = Math.atan2(d.x, d.z); spot.position.copy(a).setY(0.03); spot.rotation.order = 'YXZ'; spot.rotation.y = -Math.atan2(d.z, d.x); spot.scale.set(1.7, 1, 1.7); this.scene.add(spot);
    try {
      this.#tween(170, (t) => { size.value = smooth(t); });
      await this.#tween(150, (t) => { u.uShade.value = t; });
      this.fog.burst('shade', a, 0.35);
      await this.#tween(230, (t) => { const q = t * t; m.scale.y = k.size * (1 + 0.16 * Math.sin(Math.min(1, t * 2.4) * Math.PI) - 0.97 * q); u.uFade.value = Math.max(0, t - 0.55) * 1.5; });
      m.visible = false;
      await this.#tween(170 + far * 75, (t) => { const q = smooth(t), run = Math.sin(t * Math.PI); k.home.lerpVectors(a, b, q); spot.position.copy(k.home).setY(0.03); spot.scale.set(1.7 + run * 1.5, 1, 1.7 - run * 0.75); });
      k.home.copy(b); k.c = cell; m.visible = true; this.fog.burst('shade', b, 0.5);
      await this.#tween(260, (t) => { const q = 1 - (1 - t) ** 3; m.scale.y = k.size * (0.03 + q * 0.97 + 0.22 * Math.sin(t * Math.PI)); u.uFade.value = Math.max(0, 0.6 - t * 1.4); });
      this.#tween(300, (t) => { size.value = 1 - t; }).then(() => { this.scene.remove(spot); spot.material.dispose(); });
      await this.#tween(260, (t) => { u.uShade.value = 1 - t; });
    } finally { m.visible = true; m.scale.y = k.size; k.home.copy(b); u.uFade.value = u.uShade.value = 0; }
  }
  /** Fond une pose dans la suivante. `cue` : le coup porte ; `done` : la figurine est revenue à elle. */
  #run(k, clip, { dir = null, reach = 0, trail = null } = {}) {
    let cue; const my = k.stir = (k.stir ?? 0) + 1, hit = new Promise((ok) => { cue = ok; }); k.pose ??= { ...REST }; k.dir = dir ?? k.dir;
    const go = async () => {
      for (const [ms, to, c, o] of clip) {
        if (k.stir !== my) break;
        const a = { ...k.pose }, b = { ...REST, ...to }, e = curve(c); if (b.g) { b.f = b.g * reach; b.g = 0; }
        const art = o?.art ?? null, late = o?.late ?? 0; if (!late) this.#art(k, art);
        if (o?.trail && trail) trail(o.trail, ms);
        await this.#tween(ms, (t) => { if (k.stir !== my) return; if (late && t >= late && k.art !== art) this.#art(k, art); for (const n in b) k.pose[n] = a[n] + (b[n] - a[n]) * e(t); });
        if (o?.hit) cue();
      }
      cue(); if (k.stir === my && !k.down) this.#art(k);
    };
    return { hit, done: go() };
  }
  /** Un geste, vers une unité ou une case s'il y a une cible. Tenu quand le coup porte. */
  gesture(id, kind, to = null) {
    const k = this.units.get(id); if (!k || k.down) return Promise.resolve();
    const o = typeof to === 'number' ? this.at(to) : to && to !== id ? this.units.get(to)?.home : null, d = o ? o.clone().sub(k.home).setY(0) : null, far = d?.length() ?? 0;
    if (d && far > 0.05) { k.turn = Math.atan2(d.x, d.z); d.normalize(); }
    const drawn = drawings.get(k.look)?.poses?.attaque && ['hit', 'far'].includes(kind), side = d ? Math.abs(d.x * Math.cos(this.yaw) - d.z * Math.sin(this.yaw)) : 0; // la pose tend déjà l'arme d'une demi-case sur le côté
    return this.#run(k, drawn ? strike(k.look, gesture(k.look, kind)) : gesture(k.look, kind), { dir: far > 0.05 ? d : null, reach: Math.max(drawn ? 0.08 : 0.2, far - 0.62 - (drawn ? 0.42 * side : 0)), trail: (n, ms) => this.onTrail?.(id, n, ms) }).hit;
  }
  /** Encaisse : repoussée à l'opposé du coup. */
  #struck(k, e) {
    const o = this.units.get(e.by), d = o && o !== k ? k.home.clone().sub(o.home).setY(0) : new THREE.Vector3(Math.sin(k.turn ?? 0), 0, Math.cos(k.turn ?? 0)).negate(); if (d.lengthSq() < 0.01) d.set(0, 0, 1); d.normalize();
    const x = d.x * Math.cos(this.yaw) - d.z * Math.sin(this.yaw), s = Math.abs(x) < 0.25 ? 1 : Math.sign(-x) * ((k.side ?? 1) < 0 ? -1 : 1); k.from = s; k.away = d;
    if (!e.n) { this.gesture(e.id, 'guard'); return; }
    if (drawings.get(k.look)?.poses?.touche) { k.turn = Math.atan2(-d.x, -d.z); k.from = 1; this.#run(k, wince(recoil(Math.min(1, e.n / 10), 1)), { dir: d }); return; }
    this.#run(k, recoil(Math.min(1, e.n / 10), s), { dir: d });
  }
  /** Marche d'une traite, le socle qui balance d'un pied sur l'autre. */
  async #walk(k, path, forced) {
    const pts = [k.home.clone(), ...path.map((c) => this.at(c))], n = path.length, quick = ['rampant', 'aveugle', 'mouchette', 'portebraise'].includes(k.look), my = k.stir = (k.stir ?? 0) + 1; k.pose ??= { ...REST }; let last = -1;
    if (forced) { await this.#tween(70 + n * 60, (t) => { const q = (1 - (1 - t) ** 3) * n, i = Math.min(n - 1, Math.floor(q)); k.home.lerpVectors(pts[i], pts[i + 1], q - i); k.pose.bend = -0.3 * Math.sin(t * Math.PI); k.pose.f = 0; }); return; }
    await this.#tween(90 + n * (quick ? 115 : 165), (t) => {
      const q = (t < 0.5 ? t : t) * n, i = Math.min(n - 1, Math.floor(q)), a = pts[i], b = pts[i + 1], u = q - i; k.home.lerpVectors(a, b, u); k.turn = Math.atan2(b.x - a.x, b.z - a.z);
      if (k.stir !== my) return;
      const two = q * 2, hop = Math.abs(Math.sin(two * Math.PI / 2 * (quick ? 2 : 1))), fade = Math.min(1, t * 6, (1 - t) * 6); Object.assign(k.pose, REST, { y: hop * (quick ? 0.06 : 0.1), tilt: Math.sin(two * Math.PI / 2) * (quick ? 0.06 : 0.1) * fade, bend: 0.12 * fade, sq: 1 + (hop - 0.55) * 0.09 * fade, a: Math.sin(two * Math.PI) * (quick ? 0.35 : 0.12) * fade, b: -Math.sin(two * Math.PI) * (quick ? 0.35 : 0.12) * fade });
      if (i !== last) { last = i; if (i) this.onStep?.(k.home); }
    });
    if (k.stir === my) { this.onStep?.(k.home); this.#run(k, [[60, { sq: 0.9 }, 'out'], [130, {}, 'back']]); }
  }
  /** Pose et respiration, appliquées à chaque image. */
  #pose(k, s) {
    if (!k.home) return; const p = k.pose ??= { ...REST }, m = k.mesh, u = m.material.uniforms, lie = k.lie ?? 0, still = calm.matches || k.down; k.beat ??= Math.random() * 9; const t = s + k.beat, br = still ? 0 : Math.sin(t * (k.worn ? 3.1 : 1.9)), d = k.dir;
    m.position.copy(k.home); m.position.y = p.y * k.size + lie * (k.flat ? 0.3 : 0.16); if (this.mode !== 'home') m.rotation.x = k.flat ? this.#lean(k) * (1 + lie * 1.2) : -lie * Math.PI / 2.15;
    if (k.flat && lie) { const q = lie * 0.62 * (k.side ?? 1); m.position.x += Math.cos(this.yaw) * q; m.position.z -= Math.sin(this.yaw) * q; } // renversée sur le dos, socle en l'air, au milieu de sa case
    if (d && p.f) m.position.addScaledVector(d, p.f); if (d && p.w) { m.position.x -= d.z * p.w; m.position.z += d.x * p.w; }
    if (!k.flat) { m.rotation.z = -p.tilt - p.bend * 0.6; if (m.visible && !k.flat) m.scale.y = k.size * p.sq; return; }
    if (this.spot1 && k === this.units.get(this.spot1)) { u.uFlash.value = 0.16 + 0.1 * Math.sin(s * 6); k.lit1 = true; } else if (k.lit1) { k.lit1 = false; u.uFlash.value = 0; }
    if (!u.uBody) return;
    u.uArmA.value.set(p.a + br * 0.025, p.ax * k.size, p.ay * k.size, 0); u.uArmB.value.set(p.b - br * 0.025, p.bx * k.size, p.by * k.size, 0);
    const drawn = k.art ? 0.3 : 1; // une pose dessinée penche déjà
    u.uBody.value.set(p.bend * drawn + br * 0.012 + (k.worn ? 0.09 : 0), p.sq * (1 + br * (k.worn ? 0.02 : 0.011)) * (k.worn ? 0.975 : 1), p.tilt - lie * 1.38, still ? 0 : 1);
  }
  /** Où est la pointe de l'arme, à l'écran. `part` : 'a' ou 'b' ; `q` : de l'épaule (0) à la pointe (1). */
  tip(id, part = 'a', q = 1) {
    const k = this.units.get(id), g = k?.mesh.geometry.userData, P = k?.flat && g?.point, T = k?.flat && g?.tips?.[part === 'b' ? 1 : 0]; if (!T && !P) return this.project(id, this.height(id) * 0.6);
    const u = k.mesh.material.uniforms, A = (part === 'b' ? u.uArmB : u.uArmA).value, B = u.uBody.value, L = u.uSize.value, rot = (x, y, a) => [x * Math.cos(a) + y * Math.sin(a), y * Math.cos(a) - x * Math.sin(a)];
    let x, y, h;
    if (P) { x = P[0] * q; y = P[1] + (g.H * 0.55 - P[1]) * (1 - q); h = Math.min(1, y / L.y); }
    else { [x, y] = rot((T.tip[0] - T.at[0]) * q, (T.tip[1] - T.at[1]) * q, A.x); x += T.at[0] + A.y; y += T.at[1] + A.z; h = Math.min(1, Math.max(0, (T.at[1] - L.x) / (L.y - L.x))); }
    [x, y] = rot(x, y - L.x, B.x * h * (2 - h)); [x, y] = rot(x / Math.sqrt(B.y), L.x + y * B.y, B.z);
    const p = new THREE.Vector3(x, y, 0.33); k.mesh.updateMatrixWorld(); p.applyMatrix4(k.mesh.matrixWorld).project(this.camera); return { x: ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight };
  }
  async play(e, C) {
    const k = this.units.get(e.id), f = k?.mesh.material.uniforms;
    switch (e.t) {
      case 'move': {
        if (!k) return;
        if (e.shade && !calm.matches) return this.#slip(k, e.path.at(-1));
        await this.#walk(k, e.path, e.forced);
        k.c = e.path.at(-1);
        return;
      }
      case 'strike': return this.gesture(e.id, ['shoot', 'chant', 'hook', 'bind', 'cast'].includes(e.act) ? 'far' : 'hit', e.to);
      case 'gate': { if (k) this.gesture(e.id, 'bless'); const m = this.gate?.[1], a = m?.position.y, b = lift(e); this.shake = 0.25; if (m) await this.#tween(380, (t) => { m.position.y = a + (b - a) * (1 - (1 - t) ** 3); }); return; }
      case 'post': this.#post(e.c, e.on); return wait(260 * this.pace);
      case 'slam': this.shake = 0.5; this.hold = 50; this.mark({ danger: e.cells }); return wait(260 * this.pace);
      case 'hit': {
        if (!k) return;
        if (!k.down) this.#struck(k, e);
        if (e.n > 0) { this.shake = Math.max(this.shake ?? 0, Math.min(0.6, e.n * 0.045)); this.hold = Math.min(130, 45 + e.n * 8); this.punch = { at: k.home.clone(), k: Math.min(1, 0.25 + e.n / 14) }; if (e.id[0] === 'h') this.#tween(500, (t) => { this.plate.post.uniforms.uHurt.value = 1 - t; }); }
        this.#tween(260, (t) => { f.uFlash.value = (1 - t) ** 2 * (e.n ? 0.85 : 0.3); });
        return wait(150 * this.pace);
      }
      case 'gone': if (k) { await this.#tween(420, (t) => { f.uFade.value = t; }); this.scene.remove(k.mesh); this.units.delete(e.id); } return;
      case 'die': { // le coup de trop : soulevée, renversée, puis elle part en cendres
        if (!k) return; const s = k.from ?? 1, P = (k.pose = { ...k.pose }), a = { ...P }, d = (k.away ?? new THREE.Vector3()).clone(), h = k.home.clone(); k.stir = (k.stir ?? 0) + 1; if (drawings.get(k.look)?.poses?.touche) this.#art(k, 'touche');
        await this.#tween(520, (t) => { const q = 1 - (1 - t) ** 2; P.tilt = a.tilt - s * 1.25 * q * q; P.bend = a.bend - s * 0.3 * Math.sin(t * Math.PI); P.a = a.a - s * 1.4 * q; P.b = a.b - s * 0.9 * q; P.y = Math.sin(Math.min(1, t * 1.5) * Math.PI) * 0.26; P.f = 0; k.home.copy(h).addScaledVector(d, 0.42 * q); f.uFade.value = Math.max(0, t - 0.34) * 1.52; });
        this.scene.remove(k.mesh); this.units.delete(e.id); return;
      }
      case 'fall': if (k) { await this.#run(k, [[170, { sq: 0.8, bend: 0.3, a: 0.6, b: -0.3 }, 'out', { art: 'touche' }], [160, { sq: 0.72, bend: 0.42, a: 0.9, b: -0.4 }, 'lin', { art: 'touche' }]]).done; k.down = true; this.#art(k); const p = { ...k.pose }; await this.#tween(300, (t) => { const q = t * t; k.lie = q; for (const c in REST) k.pose[c] = p[c] + (REST[c] - p[c]) * q; }); this.shake = 0.5; } return;
      case 'lift': if (k) { await this.#tween(380, (t) => { k.lie = 1 - smooth(t); }); k.down = false; this.#art(k); this.gesture(e.id, 'bless'); } return;
      case 'guard': if (k && !k.down) this.gesture(e.id, 'guard'); return;
      case 'heal': if (k && !k.down) this.gesture(e.id, 'bless'); return;
      case 'spawn': { // elle sort du sol, d'un coup d'épaule
        const u = C?.units.find((x) => x.id === e.id); if (!u) return; const n = this.#unit(u), g = n.mesh.material.uniforms; n.pose ??= { ...REST }; this.shake = 0.25;
        await this.#tween(430, (t) => { const q = 1 - (1 - t) ** 3; g.uFade.value = Math.max(0, 0.7 - t * 1.5); n.pose.y = -1.1 * (1 - q); n.pose.tilt = 0.25 * Math.sin(t * 9) * (1 - t); n.pose.sq = 1 + 0.14 * Math.sin(t * Math.PI); }); Object.assign(n.pose, REST); return;
      }
      case 'trap': { this.shake = 0.3; const id = `jaws${e.c}`, m = this.props.get(id); if (m) { this.scene.remove(m); this.props.delete(id); } return wait(160 * this.pace); }
      case 'spend': this.flicker = 0.45; return;
      case 'ember': this.flicker = 1.6; return;
      case 'leave': if (k) { const a = k.home.clone(); await this.#tween(340, (t) => { f.uFade.value = t * t; k.home.copy(a).add(new THREE.Vector3(0, 0, -0.7 * t)); k.pose.y = Math.abs(Math.sin(t * 9)) * 0.08; }); this.scene.remove(k.mesh); this.units.delete(e.id); } return;
      case 'foes': return wait(180 * this.pace);
      case 'rally': { if (k) { k.ghost = false; if (f.uGhost) f.uGhost.value = 0; this.#tween(700, (t) => { f.uFlash.value = (1 - t) * 0.95; }); } if (this.sun) this.sun.to = e.day; this.flicker = 1.7; return wait(260 * this.pace); }
      case 'lose': if (k) { k.ghost = true; if (f.uGhost) f.uGhost.value = 1; this.#tween(420, (t) => { f.uShade.value = Math.sin(t * Math.PI); }); } if (this.sun) this.sun.to = Math.max(0, this.sun.to - (e.to === 'calm' ? 1 : 0)); return wait(300 * this.pace);
      case 'veil': this.flicker = 0.1; this.veiled = true; this.shake = 0.5; return wait(500 * this.pace);
      case 'shine': this.flicker = 2.4; this.shake = 0.6; return wait(300 * this.pace);
    }
  }

  // --- Image ------------------------------------------------------------------------------------
  #frame(now) {
    const dt = Math.min(60, now - this.last); this.last = now;
    if (this.asleep) return; // l'accueil a sa propre toile
    // Trop lent plusieurs secondes de suite : on réduit la définition plutôt que la fluidité.
    this.slow = this.onShow ? 0 : document.visibilityState === 'visible' && dt > 34 ? this.slow + 1 : Math.max(0, this.slow - 2);
    if (this.slow > 70 && this.quality > 0.65) { this.quality *= 0.8; this.slow = 0; this.resize(); }
    const beat = this.hold > 0 ? dt * 0.06 : dt; this.hold = Math.max(0, (this.hold ?? 0) - dt); // au contact, tout se fige un instant
    for (const t of this.tweens) { t.t += beat; const p = Math.min(1, t.t / t.ms); t.fn(p); if (p === 1) { this.tweens.delete(t); t.done(); } }
    this.#glide(dt);
    const s = now / 1000; shared.uTime.value = s;
    for (const k of this.blocks) if (k.flat) k.mesh.rotation.y = this.yaw;
    for (const m of this.props.values()) if (m.userData.flat) m.rotation.y = this.yaw;
    for (const k of this.units.values()) {
      if (k.flat && k.down) k.mesh.rotation.y = this.yaw;
      if (k.turn === undefined || k.down) continue;
      if (k.flat) { // un dessin se retourne comme une carte
        const to = Math.sin(k.turn - this.yaw) < -0.2 ? -1 : 1; k.side = (k.side ?? to) + (to - (k.side ?? to)) * Math.min(1, dt / 80);
        k.mesh.rotation.y = this.yaw; k.mesh.scale.x = k.size * (Math.abs(k.side) < 0.06 ? 0.06 : k.side); continue;
      }
      let d = front(k.turn, this.yaw) - k.mesh.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); k.mesh.rotation.y += d * Math.min(1, dt / 110);
    }
    for (const k of this.units.values()) this.#pose(k, s);
    this.#sag(); this.#shadows();
    if (this.lampFlat) this.lampMesh.rotation.y = this.yaw;
    if (this.mode === 'board') {
      const k = this.units.get(this.lampOn), p = k ? k.mesh.position.clone().add(new THREE.Vector3(-0.38, 0.5, k.flat ? 0.5 : 0.18).applyAxisAngle(this.scene.up, this.yaw)) : this.at(this.lampAt ?? 0);
      this.lampMesh.position.lerp(p, Math.min(1, dt / 90));
    }
    this.flicker += (1 - this.flicker) * Math.min(1, dt / 260);
    const gust = calm.matches ? 1 : 1 + Math.sin(s * 7.1) * 0.025 + Math.sin(s * 11.7) * 0.02;
    if (this.sun) { const S = this.sun; S.day += (S.to - S.day) * Math.min(1, dt / 420); S.halo.material.uniforms.uDay.value = S.day; if (S.block) { const z = 0.92 + S.day * 0.1 + (calm.matches ? 0 : Math.sin(s * 1.6) * 0.012); S.block.mesh.scale.setScalar(z); } }
    if (this.sun && this.veiled) shared.uLamp.value.set(this.sun.at.x, 1.3, this.sun.at.z, (0.55 + this.sun.day * 0.16) * this.flicker * this.power); // la lanterne couverte, c'est le soleil qui éclaire
    else shared.uLamp.value.set(this.lampMesh.position.x, this.lampMesh.position.y + 0.75, this.lampMesh.position.z + 0.1, this.flicker * gust * this.power);
    const ease = Math.min(1, dt / 170);
    for (let c = 0; c < this.mask.length; c++) { this.mask[c] += (this.maskTo[c] - this.mask[c]) * ease; this.maskBytes[c * 4] = this.maskBytes[c * 4 + 3] = Math.round(this.mask[c] * 255); }
    shared.uMask.value.needsUpdate = true;
    this.shake = (this.shake ?? 0) * Math.exp(-dt / 90);
    const j = calm.matches ? 0 : this.shake * 0.3, sway = this.mode === 'home' && !calm.matches ? Math.sin(s * 0.25) * 0.35 : 0;
    this.camera.position.set(this.eye.x + sway + (Math.random() - 0.5) * j, this.eye.y + (Math.random() - 0.5) * j, this.eye.z);
    if (this.punch && !calm.matches) { const p = this.punch; p.k *= Math.exp(-dt / 130); if (p.k > 0.01) this.camera.position.lerp(p.at, p.k * 0.07); else this.punch = null; }
    if (this.mode === 'home') this.camera.lookAt(this.lookAt);
    if (!this.lazy || (this.beat = ((this.beat ?? 0) + 1) % 3) === 0) { // presque caché par une grande carte : une image sur trois suffit
      this.plate.print(this.scene, this.camera, { w: this.canvas.width, h: this.canvas.height, px: this.dpr * 1.05 });
      if (this.mode === 'board') this.fog.print(this.renderer, this.camera, this.plate.main.textures[1], this.canvas.width, this.canvas.height, dt * (this.lazy ? 3 : 1));
    }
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
