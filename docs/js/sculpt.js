// Figurines et décor, modelés par le code. Une unité = une case ; les figurines regardent vers +z.
import * as THREE from '../vendor/three.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
export const MATTER = 0, EYE = 0.3, FLAME = 1, FLOOR = 2;

/** Assemble des morceaux en une seule géométrie. */
class Kit {
  parts = [];
  add(geo, { at = [0, 0, 0], rot = [0, 0, 0], scale = 1, lift = 0, kind = MATTER, fine = 22 } = {}) {
    const s = typeof scale === 'number' ? [scale, scale, scale] : scale;
    this.parts.push({ geo: geo.applyMatrix4(new THREE.Matrix4().compose(V(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), V(...s))), ink: [lift, kind, fine] });
    return this;
  }
  build() {
    let nv = 0, ni = 0;
    for (const { geo } of this.parts) { nv += geo.attributes.position.count; ni += (geo.index ?? geo.attributes.position).count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), ink = new Float32Array(nv * 3), idx = new Uint32Array(ni);
    let v = 0, i = 0;
    for (const { geo, ink: k } of this.parts) {
      const n = geo.attributes.position.count, c = (geo.index ?? geo.attributes.position).count;
      pos.set(geo.attributes.position.array, v * 3); nor.set(geo.attributes.normal.array, v * 3);
      for (let j = 0; j < n; j++) ink.set(k, (v + j) * 3);
      for (let j = 0; j < c; j++) idx[i++] = v + (geo.index ? geo.index.getX(j) : j);
      v += n; geo.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('aInk', new THREE.BufferAttribute(ink, 3));
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    return out;
  }
}
const ball = (r, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h);
const rod = (a, b, h, s = 12) => new THREE.CylinderGeometry(a, b, h, s);
const cone = (r, h, s = 14) => new THREE.ConeGeometry(r, h, s);
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const ring = (R, r) => new THREE.TorusGeometry(R, r, 8, 28);
function turned(profile, { folds = 0, count = 9, seg = 48, flat = 1, smooth = true } = {}) {
  let pts = profile.map(([x, y]) => new THREE.Vector2(x, y));
  if (smooth) pts = new THREE.SplineCurve(pts).getPoints(profile.length * 5).map((p) => (p.x = Math.max(p.x, 0.001), p));
  const g = new THREE.LatheGeometry(pts, seg), p = g.attributes.position, top = Math.max(...profile.map((k) => k[1]));
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 1 + folds * (1 - y / top) * Math.sin(Math.atan2(x, z) * count);
    p.setXYZ(i, x * f, y, z * f * flat);
  }
  g.computeVertexNormals();
  return g;
}
function limb(points, r, taper = () => 1, sides = 8) {
  const path = new THREE.CatmullRomCurve3(points.map((p) => V(...p))), seg = 16, g = new THREE.TubeGeometry(path, seg, r, sides), p = g.attributes.position, v = V(0, 0, 0);
  for (let i = 0; i <= seg; i++) { const c = path.getPointAt(i / seg), k = Math.max(taper(i / seg), 0.02); for (let j = 0; j <= sides; j++) { const n = i * (sides + 1) + j; v.fromBufferAttribute(p, n).sub(c).multiplyScalar(k).add(c); p.setXYZ(n, v.x, v.y, v.z); } }
  g.computeVertexNormals();
  return g;
}
const point = (t) => 1 - t ** 2;
const base = (k, r = 0.36) => k.add(turned([[0, 0.07], [r * 0.95, 0.07], [r, 0.04], [r * 1.04, 0]], { smooth: false }), { lift: -0.25, fine: 30 });
const flame = (k, at, s = 1) => k.add(turned([[0.001, 0], [0.045, 0.04], [0.035, 0.1], [0.001, 0.19]], { seg: 12 }), { at, scale: s, kind: FLAME });
const blade = (k, at, rot, len = 0.5, w = 0.05) => k.add(box(w, len, 0.015), { at, rot, lift: 0.35 });

const FIGURES = {
  aldric(k) {
    base(k);
    k.add(turned([[0.25, 0.06], [0.22, 0.3], [0.17, 0.5], [0.25, 0.66], [0.22, 0.8], [0.09, 0.87]], { folds: 0.07, count: 7 }), { lift: 0.08 });
    for (const s of [-1, 1]) { k.add(ball(0.13), { at: [s * 0.26, 0.77, 0], scale: [1, 0.85, 1], lift: 0.15 }); k.add(limb([[s * 0.27, 0.74, 0], [s * 0.34, 0.58, 0.08], [s * 0.27, 0.46, 0.22]], 0.06)); }
    k.add(turned([[0.13, 0], [0.145, 0.12], [0.12, 0.25], [0.001, 0.3]]), { at: [0, 0.85, 0], lift: 0.12 });
    k.add(box(0.2, 0.025, 0.05), { at: [0, 1, 0.13], lift: -0.6 }); k.add(box(0.025, 0.14, 0.05), { at: [0, 0.94, 0.135], lift: -0.6 });
    k.add(limb([[0, 1.14, 0], [0, 1.3, -0.1], [0, 1.18, -0.3]], 0.05, point), { lift: 0.1, fine: 34 });
    const s = new THREE.Shape(); s.moveTo(-0.2, 0.25); s.quadraticCurveTo(0, 0.32, 0.2, 0.25); s.quadraticCurveTo(0.22, -0.1, 0, -0.35); s.quadraticCurveTo(-0.22, -0.1, -0.2, 0.25);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 });
    k.add(g, { at: [-0.27, 0.5, 0.25], rot: [0, -0.25, 0], lift: 0.16 });
    // Les fêlures réparées du bouclier.
    for (const [x, y, r, l] of [[-0.3, 0.6, 0.6, 0.2], [-0.24, 0.48, -0.7, 0.22], [-0.31, 0.36, 0.3, 0.16]]) k.add(box(0.012, l, 0.01), { at: [x, y, 0.302 + (x + 0.27) * 0.25], rot: [0, -0.25, r], lift: -0.9 });
    blade(k, [0.3, 0.72, 0.28], [0.25, 0, -0.1], 0.66); k.add(box(0.17, 0.03, 0.04), { at: [0.27, 0.42, 0.21], rot: [0.25, 0, -0.1] });
  },
  nyra(k) {
    base(k, 0.32);
    k.add(turned([[0.24, 0.06], [0.16, 0.35], [0.12, 0.58], [0.17, 0.74], [0.07, 0.84]], { folds: 0.14, count: 6 }), { lift: -0.06 });
    k.add(turned([[0.13, 0], [0.16, 0.09], [0.13, 0.22], [0.03, 0.34], [0.001, 0.37]]), { at: [0, 0.8, -0.03], rot: [-0.22, 0, 0], lift: -0.04 });
    k.add(ball(0.095), { at: [0, 0.91, 0.07], lift: 0.1 }); k.add(box(0.19, 0.04, 0.05), { at: [0, 0.925, 0.13], lift: -0.8 });
    k.add(limb([[0, 0.8, -0.08], [-0.16, 0.6, -0.26], [0.05, 0.36, -0.4], [-0.1, 0.16, -0.5]], 0.12, (t) => 1 - t * 0.75), { lift: -0.1 });
    for (const s of [-1, 1]) { k.add(limb([[s * 0.15, 0.72, 0], [s * 0.3, 0.6, 0.06], [s * 0.33, 0.5, 0.2]], 0.04)); blade(k, [s * 0.36, 0.5, 0.38], [1.25, 0, s * 0.35], 0.4, 0.04); }
  },
  ezekiel(k) {
    base(k);
    k.add(turned([[0.27, 0.06], [0.2, 0.32], [0.13, 0.6], [0.17, 0.78], [0.07, 0.88]], { folds: 0.12, count: 9 }));
    k.add(turned([[0.1, 0], [0.19, 0.12], [0.23, 0.26]], { smooth: false }), { at: [0, 0.8, -0.05], rot: [-0.18, 0, 0], lift: -0.15, fine: 32 }); // haut col
    k.add(ball(0.105), { at: [0, 0.97, 0.03], scale: [0.9, 1.15, 0.95], lift: 0.16 });
    k.add(limb([[0, 0.92, 0.12], [0, 0.8, 0.17], [0.02, 0.66, 0.16]], 0.05, point), { lift: 0.25, fine: 40 });
    k.add(turned([[0.2, 0], [0.11, 0.05], [0.07, 0.25], [0.001, 0.42]]), { at: [0, 1.04, 0.01], rot: [-0.14, 0, 0.06], lift: -0.1, fine: 30 });
    k.add(limb([[-0.15, 0.76, 0], [-0.33, 0.72, 0.1], [-0.36, 0.86, 0.24]], 0.05)); k.add(limb([[0.15, 0.76, 0], [0.29, 0.62, 0.08], [0.31, 0.6, 0.22]], 0.05));
    k.add(rod(0.018, 0.022, 1.2), { at: [0.33, 0.62, 0.24] }); k.add(ring(0.11, 0.016), { at: [0.33, 1.32, 0.24], lift: 0.35 }); k.add(ring(0.11, 0.012), { at: [0.33, 1.32, 0.24], rot: [0, Math.PI / 2, 0], lift: 0.35 }); k.add(ball(0.045), { at: [0.33, 1.32, 0.24], kind: EYE });
    for (const [x, y, z] of [[-0.36, 1.02, 0.28], [-0.45, 0.95, 0.2], [-0.29, 0.94, 0.36]]) k.add(ball(0.035, 4, 2), { at: [x, y, z], lift: 0.6 }); // éclats suspendus à sa main
  },
  seraphine(k) {
    base(k);
    k.add(turned([[0.3, 0.06], [0.23, 0.3], [0.14, 0.56], [0.17, 0.73], [0.07, 0.82]], { folds: 0.09, count: 12 }), { lift: 0.14 });
    k.add(ball(0.1), { at: [0, 0.92, 0.04], lift: 0.18 });
    k.add(turned([[0.2, 0], [0.17, 0.2], [0.13, 0.36], [0.001, 0.43]], { folds: 0.07, count: 9 }), { at: [0, 0.62, -0.06], lift: 0.06, fine: 30 }); // voile
    k.add(ring(0.22, 0.014), { at: [0, 1.02, -0.1], lift: 0.5 }); for (let i = 0; i < 12; i++) { const a = (i * TAU) / 12; k.add(rod(0.004, 0.011, i % 2 ? 0.09 : 0.15, 6), { at: [Math.cos(a) * 0.29, 1.02 + Math.sin(a) * 0.29, -0.1], rot: [0, 0, a - Math.PI / 2], lift: 0.45 }); }
    for (const s of [-1, 1]) k.add(limb([[s * 0.15, 0.7, 0], [s * 0.25, 0.58, 0.1], [s * 0.06, 0.55, 0.25]], 0.05));
    k.add(rod(0.04, 0.045, 0.24), { at: [0, 0.64, 0.27], lift: 0.35 }); flame(k, [0, 0.77, 0.27], 1.2);
    k.add(box(0.06, 0.4, 0.015), { at: [0, 0.27, 0.27], rot: [-0.14, 0, 0], lift: -0.4 });
  },
  brom(k) {
    base(k, 0.4);
    for (const s of [-1, 1]) k.add(limb([[s * 0.12, 0.45, 0], [s * 0.19, 0.25, 0.03], [s * 0.2, 0.06, 0.04]], 0.1));
    k.add(turned([[0.22, 0], [0.25, 0.16], [0.35, 0.4], [0.26, 0.54], [0.1, 0.6]], { folds: 0.03, count: 6, flat: 0.72 }), { at: [0, 0.38, 0], lift: 0.1 });
    k.add(turned([[0.27, 0], [0.24, 0.16], [0.2, 0.22]], { folds: 0.14, count: 9, flat: 0.8 }), { at: [0, 0.3, 0], lift: -0.3, fine: 34 });
    for (const s of [-1, 1]) k.add(ball(0.15), { at: [s * 0.35, 0.83, 0], scale: [1, 0.9, 0.95], lift: 0.08 });
    k.add(turned([[0.24, 0], [0.27, 0.09], [0.13, 0.17]], { folds: 0.12, count: 13 }), { at: [0, 0.85, -0.03], lift: -0.25, fine: 40 }); // fourrure
    k.add(ball(0.125), { at: [0, 1.06, 0.06], lift: 0.14 }); k.add(limb([[0, 1.02, 0.15], [0, 0.9, 0.22], [0, 0.78, 0.2]], 0.085, point), { lift: -0.2, fine: 42 });
    for (const s of [-1, 1]) k.add(limb([[s * 0.1, 1.13, 0.04], [s * 0.22, 1.18, 0.05], [s * 0.25, 1.32, 0.09]], 0.035, point), { lift: 0.35 });
    k.add(limb([[-0.38, 0.8, 0], [-0.43, 0.6, 0.16], [-0.2, 0.52, 0.34]], 0.085)); k.add(limb([[0.38, 0.8, 0], [0.48, 0.62, 0.14], [0.32, 0.62, 0.34]], 0.085));
    k.add(rod(0.026, 0.026, 0.95), { at: [0.1, 0.62, 0.37], rot: [0, 0, -0.75] }); k.add(box(0.19, 0.32, 0.2), { at: [0.42, 0.97, 0.37], rot: [0, 0, 0.82], lift: 0.25, fine: 18 }); // masse
  },
  morrigan(k) {
    base(k);
    k.add(turned([[0.28, 0.06], [0.22, 0.3], [0.15, 0.52], [0.18, 0.7], [0.08, 0.8]], { folds: 0.05, count: 6 }));
    k.add(ball(0.115), { at: [0, 0.9, 0.03], lift: 0.1 }); k.add(limb([[0, 0.9, 0.11], [0, 0.88, 0.25], [0, 0.8, 0.36]], 0.06, (t) => 1 - t * 0.85), { lift: 0.3 }); // masque à bec
    for (const s of [-1, 1]) { k.add(ring(0.038, 0.012), { at: [s * 0.055, 0.94, 0.13], lift: 0.5 }); k.add(ball(0.026), { at: [s * 0.055, 0.94, 0.13], lift: -0.9 }); }
    k.add(rod(0.29, 0.29, 0.025, 28), { at: [0, 1, 0], rot: [-0.1, 0, 0], lift: 0.05 }); k.add(rod(0.12, 0.14, 0.17, 20), { at: [0, 1.09, -0.01], rot: [-0.1, 0, 0], lift: -0.15, fine: 30 });
    for (const [x, y, r] of [[-0.14, 0.72, 0.085], [0.02, 0.78, 0.1], [0.17, 0.7, 0.08]]) { k.add(ball(r), { at: [x, y, -0.25], lift: 0.25 }); k.add(rod(0.025, 0.03, 0.12), { at: [x, y + r + 0.04, -0.25], lift: 0.4 }); } // ballons sur le dos
    k.add(limb([[-0.15, 0.7, 0], [-0.28, 0.58, 0.1], [-0.25, 0.52, 0.26]], 0.05)); k.add(limb([[0.15, 0.7, 0], [0.32, 0.72, 0.08], [0.34, 0.88, 0.22]], 0.05));
    k.add(turned([[0.001, 0], [0.085, 0.03], [0.07, 0.11], [0.024, 0.15], [0.024, 0.23]]), { at: [0.34, 0.9, 0.23], lift: 0.45 }); k.add(box(0.14, 0.1, 0.06), { at: [-0.24, 0.45, 0.28], lift: -0.3 });
  },
  silas(k) {
    base(k, 0.34);
    k.add(turned([[0.2, 0.06], [0.17, 0.35], [0.13, 0.56], [0.17, 0.74], [0.07, 0.83]], { folds: 0.05, count: 5 }));
    k.add(turned([[0.27, 0], [0.21, 0.3], [0.17, 0.48], [0.08, 0.54]], { folds: 0.13, count: 8 }), { at: [0, 0.3, -0.07], lift: -0.12, fine: 28 }); // cape
    k.add(turned([[0.13, 0], [0.155, 0.1], [0.11, 0.24], [0.001, 0.29]]), { at: [0, 0.82, -0.02], rot: [-0.1, 0, 0], lift: -0.06 }); k.add(ball(0.09), { at: [0, 0.92, 0.07], lift: 0.14 });
    k.add(rod(0.07, 0.055, 0.42), { at: [0.13, 0.76, -0.24], rot: [0.1, 0, -0.35], lift: 0.1 }); for (const [x, z] of [[0.2, -0.24], [0.24, -0.2], [0.17, -0.28]]) k.add(cone(0.028, 0.14, 4), { at: [x, 1.03, z], rot: [0, 0, -0.35], lift: 0.5 });
    k.add(limb([[-0.15, 0.73, 0], [-0.28, 0.7, 0.12], [-0.34, 0.69, 0.27]], 0.045)); k.add(limb([[0.15, 0.73, 0], [0.3, 0.64, 0.06], [0.14, 0.66, 0.2]], 0.045));
    k.add(limb([[-0.2, 1.24, 0.17], [-0.31, 1.04, 0.28], [-0.35, 0.69, 0.3], [-0.31, 0.34, 0.28], [-0.2, 0.14, 0.17]], 0.026, (t) => 1.15 - Math.abs(t - 0.5)), { lift: 0.35 }); // arc
    k.add(rod(0.005, 0.005, 1.1, 5), { at: [-0.2, 0.69, 0.17], lift: 0.5 }); k.add(rod(0.008, 0.008, 0.6, 5), { at: [-0.12, 0.68, 0.26], rot: [0, 0, Math.PI / 2], lift: 0.5 });
  },
  vesper(k) {
    base(k);
    k.add(turned([[0.33, 0.06], [0.21, 0.24], [0.12, 0.55], [0.15, 0.73], [0.06, 0.84]], { folds: 0.17, count: 7 }), { lift: -0.06 });
    k.add(ball(0.095), { at: [0, 0.94, 0.03], scale: [0.9, 1.15, 0.95], lift: 0.2 });
    k.add(limb([[0, 1, -0.05], [0.02, 0.78, -0.17], [-0.05, 0.48, -0.25]], 0.11, (t) => 1 - t * 0.6), { lift: -0.35, fine: 42 }); // cheveux
    for (const s of [-1, 1]) k.add(limb([[s * 0.05, 1.03, 0], [s * 0.21, 1.1, -0.02], [s * 0.2, 1.31, 0], [s * 0.08, 1.4, 0.02]], 0.032, point), { lift: 0.4 }); // croissant de cornes
    k.add(limb([[-0.13, 0.73, 0], [-0.28, 0.72, 0.1], [-0.3, 0.84, 0.25]], 0.042)); k.add(limb([[0.13, 0.73, 0], [0.26, 0.6, 0.1], [0.24, 0.6, 0.27]], 0.042));
    k.add(ball(0.085), { at: [-0.3, 0.98, 0.27], scale: [0.9, 1, 1], lift: 0.35 }); k.add(box(0.08, 0.05, 0.07), { at: [-0.3, 0.9, 0.3], lift: 0.3 }); for (const s of [-1, 1]) k.add(ball(0.022), { at: [-0.3 + s * 0.033, 0.985, 0.345], lift: -0.95 }); // crâne
    for (const s of [-1, 1]) k.add(box(0.14, 0.02, 0.19), { at: [0.25 + s * 0.068, 0.66, 0.31], rot: [0.35, 0, s * 0.25], lift: 0.3, fine: 50 }); // livre ouvert
  },
  rampant(k) {
    k.add(ball(0.17), { at: [0, 0.3, -0.04], scale: [1, 0.7, 1.6] }); k.add(ball(0.12), { at: [0, 0.3, 0.27], scale: [0.9, 0.8, 1.1], lift: 0.08 });
    for (let i = 0; i < 5; i++) k.add(cone(0.03, 0.12), { at: [0, 0.43 - Math.abs(i - 2) * 0.02, -0.24 + i * 0.1], rot: [-0.5, 0, 0], lift: 0.2 });
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const z = 0.2 - i * 0.2; k.add(limb([[s * 0.1, 0.3, z], [s * 0.32, 0.55, z + 0.1 - i * 0.08], [s * 0.42, 0.25, z + 0.14 - i * 0.14], [s * 0.47, 0, z + 0.2 - i * 0.2]], 0.035, (t) => 1 - t * 0.6)); }
    for (const s of [-1, 1]) k.add(cone(0.025, 0.14), { at: [s * 0.05, 0.22, 0.38], rot: [2.6, 0, 0], lift: 0.4 });
    k.add(ball(0.03), { at: [0, 0.35, 0.385], lift: 0.9 });
  },
  veilleur(k) {
    base(k, 0.38);
    k.add(turned([[0.28, 0.06], [0.24, 0.4], [0.2, 0.75], [0.27, 1], [0.14, 1.12]], { folds: 0.06, count: 5 }), { lift: 0.02, fine: 18 });
    k.add(ball(0.15), { at: [0, 1.24, 0.02], scale: [0.9, 1.15, 0.95], lift: 0.1 });
    for (let i = 0; i < 4; i++) k.add(ring(0.145 - Math.abs(i - 1.5) * 0.01, 0.018), { at: [0, 1.15 + i * 0.06, 0.02], rot: [Math.PI / 2 + (i % 2 ? 0.2 : -0.15), 0.1, 0], lift: 0.28 });
    for (const s of [-1, 1]) k.add(limb([[s * 0.24, 1, 0], [s * 0.37, 0.8, 0.06], [s * 0.3, 0.62, 0.24]], 0.07));
    k.add(rod(0.02, 0.02, 1.4), { at: [0.31, 0.75, 0.26] }); k.add(ball(0.16, 4, 2), { at: [0.31, 1.42, 0.26], scale: [1, 1.5, 0.15], lift: 0.35 });
  },
  mouchette(k) {
    k.add(turned([[0.13, 0], [0.17, 0.12], [0.1, 0.3], [0.05, 0.36]], { folds: 0.1, count: 6 }));
    // Un éteignoir en guise de chapeau.
    k.add(turned([[0.27, 0], [0.24, 0.05], [0.13, 0.32], [0.03, 0.52], [0.001, 0.54]]), { at: [0, 0.3, 0], rot: [0.16, 0, 0.08], lift: 0.1, fine: 17 }); k.add(ring(0.262, 0.02), { at: [0, 0.31, 0], rot: [Math.PI / 2 + 0.16, 0.08, 0], lift: 0.3 });
    k.add(limb([[0, 0.78, 0.1], [0.1, 0.92, 0], [0.2, 0.86, -0.1]], 0.025));
    for (const s of [-1, 1]) { k.add(ball(0.025), { at: [s * 0.06, 0.28, 0.15], lift: 0.9 }); k.add(limb([[s * 0.13, 0.2, 0.04], [s * 0.28, 0.24, 0.16], [s * 0.26, 0.38, 0.3]], 0.025)); k.add(limb([[s * 0.08, 0.05, 0], [s * 0.12, 0, 0.14]], 0.035)); }
  },
  arbaletrier(k) {
    for (let y = 0; y < 4; y++) for (let i = 0; i < 3; i++) { if (y === 3 && i === 1) continue; k.add(box(0.25, 0.16, 0.34 - y * 0.02), { at: [(i - 1) * 0.262 + (y % 2 ? 0.05 : -0.03), 0.085 + y * 0.172, -0.1], rot: [0, (i - 1) * 0.06 * (y - 1), 0], lift: -0.08, fine: 16 }); }
    k.add(turned([[0.17, 0], [0.15, 0.2], [0.18, 0.32], [0.07, 0.4]]), { at: [0, 0.5, -0.02] }); k.add(ball(0.115), { at: [0, 0.98, 0.02], lift: 0.12 });
    k.add(turned([[0.16, 0], [0.13, 0.08], [0.001, 0.14]]), { at: [0, 0.99, 0.01], lift: -0.05 });
    k.add(box(0.05, 0.05, 0.5), { at: [0.02, 0.74, 0.25] }); k.add(limb([[-0.34, 0.74, 0.28], [-0.2, 0.75, 0.42], [0.02, 0.75, 0.47], [0.24, 0.75, 0.42], [0.38, 0.74, 0.28]], 0.022), { lift: 0.3 });
    for (const s of [-1, 1]) k.add(limb([[s * 0.16, 0.8, 0], [s * 0.2, 0.68, 0.14], [s * 0.05, 0.72, 0.28]], 0.045)); k.add(cone(0.035, 0.12), { at: [0.02, 0.77, 0.56], rot: [Math.PI / 2, 0, 0], lift: 0.5 });
  },
  portebraise(k) {
    k.add(turned([[0.18, 0], [0.2, 0.15], [0.14, 0.32], [0.05, 0.38]], { folds: 0.1, count: 7 }), { rot: [0.3, 0, 0] }); k.add(ball(0.09), { at: [0, 0.4, 0.2], lift: 0.1 });
    k.add(turned([[0.06, 0], [0.19, 0.08], [0.23, 0.2]], { smooth: false }), { at: [0, 0.4, -0.08], lift: 0.05, fine: 30 });
    for (const [x, z, s] of [[0, -0.08, 1.5], [0.09, -0.04, 1], [-0.09, -0.1, 1.1], [0.03, -0.18, 0.9]]) flame(k, [x, 0.52, z], s);
    for (const s of [-1, 1]) k.add(limb([[s * 0.12, 0.28, 0.1], [s * 0.24, 0.36, 0.04], [s * 0.2, 0.5, -0.06]], 0.03));
  },
  concierge(k) {
    base(k, 0.47);
    k.add(turned([[0.44, 0.06], [0.45, 0.4], [0.42, 0.85], [0.46, 1.15], [0.3, 1.4], [0.1, 1.48]], { folds: 0.07, count: 11, seg: 72 }), { rot: [0.1, 0, 0], fine: 15 });
    k.add(ball(0.3), { at: [0, 1.28, -0.18], scale: [1.3, 0.9, 1], fine: 15 });
    k.add(ball(0.17), { at: [0, 1.3, 0.34], scale: [0.9, 1.1, 0.95], lift: 0.14 }); k.add(turned([[0.2, 0], [0.21, 0.1], [0.12, 0.24], [0.001, 0.27]], { folds: 0.05 }), { at: [0, 1.32, 0.3], rot: [0.2, 0, 0], lift: -0.15 });
    for (const s of [-1, 1]) k.add(ball(0.028), { at: [s * 0.06, 1.32, 0.495], lift: -0.9 }); k.add(limb([[0, 1.3, 0.5], [0, 1.22, 0.6], [0, 1.18, 0.53]], 0.03));
    k.add(limb([[-0.4, 1.15, 0], [-0.58, 0.8, 0.16], [-0.42, 0.55, 0.34]], 0.1)); k.add(limb([[0.4, 1.18, 0], [0.66, 1, 0.14], [0.6, 0.72, 0.36]], 0.11));
    // Le trousseau qui lui sert de main.
    k.add(ring(0.2, 0.025), { at: [0.6, 0.56, 0.42], rot: [0, 0.4, 0], lift: 0.35 });
    for (let i = 0; i < 6; i++) { const a = Math.PI + 0.2 + i * 0.55, x = 0.6 + Math.cos(a) * 0.2, y = 0.56 + Math.sin(a) * 0.2, l = 0.24 + (i % 3) * 0.05; k.add(rod(0.016, 0.016, l), { at: [x, y - l / 2, 0.42 + (i % 2) * 0.05], lift: 0.4 }); k.add(box(0.07, 0.05, 0.015), { at: [x + 0.03, y - l + 0.03, 0.42 + (i % 2) * 0.05], lift: 0.4 }); }
  },
  inconnu(k) { k.add(turned([[0.27, 0], [0.24, 0.3], [0.14, 0.6], [0.16, 0.78], [0.001, 0.92]], { folds: 0.16, count: 5 }), { lift: -0.4 }); for (const s of [-1, 1]) k.add(ball(0.035), { at: [s * 0.07, 0.72, 0.15], kind: EYE }); },
};
const made = new Map();
export function figure(name) { if (!made.has(name)) { const k = new Kit(); FIGURES[name](k); made.set(name, k.build()); } return made.get(name); }

export function lantern() {
  const k = new Kit();
  k.add(rod(0.09, 0.1, 0.03), { lift: 0.2 }); k.add(cone(0.11, 0.09), { at: [0, 0.27, 0], lift: 0.2 }); k.add(ring(0.045, 0.01), { at: [0, 0.35, 0] });
  for (let i = 0; i < 4; i++) k.add(rod(0.008, 0.008, 0.2, 6), { at: [Math.cos(i * TAU / 4) * 0.08, 0.12, Math.sin(i * TAU / 4) * 0.08], lift: 0.3 });
  flame(k, [0, 0.02, 0], 1.15);
  return k.build();
}
// Objets posés sur le plateau.
const PROPS = {
  taper(k) { k.add(turned([[0.13, 0], [0.09, 0.03], [0.06, 0.06], [0.055, 0.3]], { smooth: false }), { lift: 0.3 }); flame(k, [0, 0.3, 0], 1.1); },
  jaws(k) {
    k.add(ring(0.26, 0.022), { at: [0, 0.03, 0], rot: [Math.PI / 2, 0, 0], lift: 0.25 }); k.add(rod(0.08, 0.08, 0.03), { at: [0, 0.03, 0], lift: 0.4 });
    for (let i = 0; i < 12; i++) { const a = (i * TAU) / 12; k.add(cone(0.03, 0.15, 5), { at: [Math.cos(a) * 0.25, 0.1, Math.sin(a) * 0.25], rot: [-Math.sin(a) * 0.35, 0, Math.cos(a) * 0.35], lift: 0.45 }); }
  },
  fumes(k) { for (const [x, y, z, r] of [[-0.26, 0.12, 0.1, 0.13], [0.2, 0.16, 0.2, 0.15], [0.05, 0.1, -0.28, 0.14], [-0.1, 0.3, -0.12, 0.1], [0.28, 0.33, -0.1, 0.09], [-0.3, 0.38, -0.05, 0.07], [0.02, 0.1, 0.34, 0.1]]) k.add(ball(r, 12, 8), { at: [x, y, z], scale: [1.25, 0.8, 1.1], lift: -0.15, fine: 46 }); },
};
export function prop(name) { const k = new Kit(); PROPS[name](k); return k.build(); }

/** Le plateau : dalles inégales, obstacles, et dessous la ville bâtie à l'envers. */
export function slab({ w, h, walls = [], doors = [], seed = 1 }) {
  let s = seed; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const k = new Kit(), X = (c) => (c % w) - (w - 1) / 2, Z = (c) => Math.floor(c / w) - (h - 1) / 2;
  for (let c = 0; c < w * h; c++) k.add(box(0.965, 0.16, 0.965), { at: [X(c), -0.08 - rnd() * 0.025, Z(c)], rot: [0, (rnd() - 0.5) * 0.02, 0], kind: FLOOR, fine: 7.5 });
  for (const c of walls) {
    const x = X(c), z = Z(c), t = rnd();
    if (t < 0.45) { // colonne dont le chapiteau est en bas : elle descend du plafond
      const H = 0.7 + rnd() * 0.45;
      k.add(box(0.74, 0.12, 0.74), { at: [x, 0.06, z], fine: 15 }); k.add(turned([[0.36, 0.12], [0.34, 0.2], [0.25, 0.28], [0.23, H]], { folds: -0.05, count: 12, smooth: false }), { at: [x, 0, z], fine: 15 }); k.add(rod(0.2, 0.23, 0.07, 7), { at: [x, H + 0.02, z], rot: [0.14, rnd() * 3, 0.1], fine: 15 });
    } else { // maçonnerie éboulée
      for (let i = 0; i < 6; i++) k.add(box(0.34 + rnd() * 0.18, 0.2 + rnd() * 0.06, 0.34 + rnd() * 0.16), { at: [x + (i < 4 ? (i % 2 - 0.5) * 0.44 : (rnd() - 0.5) * 0.3), i < 4 ? 0.12 : 0.34 + (i - 4) * 0.2, z + (i < 4 ? (Math.floor(i / 2) - 0.5) * 0.44 : (rnd() - 0.5) * 0.25)], rot: [0, (rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.08], fine: 15 });
    }
  }
  for (const c of doors) {
    const x = X(c), z = Z(c), side = Math.abs(x) > Math.abs(z) || z === 0, ox = side ? Math.sign(x) * 0.62 : 0, oz = side ? 0 : Math.sign(z) * 0.62, r = [0, side ? Math.PI / 2 : 0, 0];
    for (const d of [-1, 1]) k.add(box(0.16, 1.15, 0.18), { at: [x + ox + (side ? 0 : d * 0.5), 0.5, z + oz + (side ? d * 0.5 : 0)], rot: r, fine: 15 });
    k.add(box(1.2, 0.18, 0.22), { at: [x + ox, 1.14, z + oz], rot: r, fine: 15 });
  }
  // Façades renversées, accrochées sous le bord avant.
  for (let i = 0; i < w; i++) {
    const x = i - (w - 1) / 2, H = 0.9 + rnd() * 1.3, z = h / 2 - 0.35 - rnd() * 0.2;
    k.add(box(0.86, H, 0.6), { at: [x, -0.18 - H / 2, z], lift: -0.1, fine: 11 }); k.add(cone(0.62, 0.55, 4), { at: [x, -0.18 - H - 0.27, z], rot: [Math.PI, Math.PI / 4, 0], scale: [1, 1, 0.72], lift: -0.1, fine: 11 });
    for (let j = 0; j < Math.floor(H / 0.5); j++) if (rnd() < 0.8) k.add(box(0.16, 0.24, 0.02), { at: [x + (rnd() - 0.5) * 0.35, -0.45 - j * 0.48, z + 0.305], lift: -0.9 });
  }
  return k.build();
}
