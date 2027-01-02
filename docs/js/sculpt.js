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

/** La robe du Chœur. `side` : vers le voisin de droite (1) ou de gauche (-1) ; `both` : celui du milieu. */
function robe(k, side, both) {
  k.add(turned([[0.46, 0], [0.4, 0.3], [0.32, 0.7], [0.3, 1], [0.12, 1.2]], { folds: 0.09, count: 11, seg: 64 }), { lift: -0.04, fine: 15 });
  for (const [x, z, h] of [[-0.2, 0.5, 0.2], [0.02, 0.56, 0.12], [0.24, 0.49, 0.26]]) { k.add(rod(0.035, 0.045, h, 8), { at: [x, h / 2, z], lift: 0.5 }); flame(k, [x, h, z], 0.9); }
  for (const s of both ? [-1, 1] : [side]) { k.add(turned([[0.34, 0], [0.3, 0.3], [0.25, 0.62], [0.16, 0.84], [0.02, 0.92]], { folds: 0.1, count: 9 }), { at: [s * 0.36, 0, -0.02], fine: 15, lift: -0.12 }); for (let i = 0; i < 6; i++) k.add(box(0.17, 0.026, 0.03), { at: [s * 0.47, 0.1 + i * 0.12, 0.34 - i * 0.022], rot: [0, 0, i % 2 ? 0.35 : -0.35], lift: 0.55 }); } // la couture
}
/** Une tête renversée, bouche grande ouverte. `r` : tête ; `w`, `h` : bouche. */
function singer(k, y, r, w, h) {
  k.add(turned([[r * 1.25, 0], [r * 1.42, r * 0.7], [r * 1.35, r * 1.5], [r * 0.9, r * 2.3], [0.001, r * 2.75]], { folds: 0.05, count: 7 }), { at: [0, y - r * 1.15, -r * 0.42], rot: [-0.28, 0, 0], lift: -0.3, fine: 26 }); // capuche
  k.add(ball(r), { at: [0, y, 0.05], rot: [-0.4, 0, 0], scale: [0.92, 1.2, 1], lift: 0.16 }); k.add(ball(1), { at: [0, y - r * 0.18, 0.05 + r * 0.86], scale: [w, h, w * 0.7], lift: -0.98 });
  for (const s of [-1, 1]) k.add(box(r * 0.42, 0.02, 0.03), { at: [s * r * 0.4, y + r * 0.62, 0.05 + r * 0.72], rot: [-0.3, 0, s * 0.35], lift: -0.9 });
}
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
  // --- Étage 2, la Nef inverse
  choriste(k) {
    base(k, 0.33);
    k.add(turned([[0.27, 0.06], [0.2, 0.28], [0.14, 0.52], [0.18, 0.7], [0.07, 0.8]], { folds: 0.13, count: 10 }), { lift: 0.1 });
    k.add(turned([[0.07, 0], [0.24, 0.04], [0.26, 0.1], [0.1, 0.14]], { folds: 0.16, count: 14 }), { at: [0, 0.72, 0], lift: 0.25, fine: 34 }); // fraise
    k.add(turned([[0.15, 0], [0.175, 0.1], [0.15, 0.22], [0.08, 0.33], [0.001, 0.38]], { folds: 0.05, count: 7 }), { at: [0, 0.82, -0.05], rot: [-0.24, 0, 0], lift: -0.3, fine: 32 });
    k.add(ball(0.125), { at: [0, 0.96, 0.03], rot: [-0.35, 0, 0], scale: [0.9, 1.2, 0.95], lift: 0.16 }); k.add(ball(0.055), { at: [0, 0.94, 0.135], scale: [0.85, 1.5, 0.6], lift: -0.95 }); // bouche grande ouverte
    for (const s of [-1, 1]) { k.add(box(0.05, 0.012, 0.03), { at: [s * 0.05, 1.03, 0.135], rot: [0, 0, s * 0.3], lift: -0.8 }); k.add(limb([[s * 0.15, 0.68, 0], [s * 0.27, 0.56, 0.1], [s * 0.12, 0.56, 0.29]], 0.055)); k.add(box(0.17, 0.02, 0.22), { at: [s * 0.083, 0.6, 0.34], rot: [0.55, 0, s * 0.22], lift: 0.35, fine: 52 }); }
  },
  penitent(k) {
    base(k, 0.36);
    k.add(turned([[0.25, 0.06], [0.2, 0.3], [0.17, 0.52], [0.24, 0.7], [0.1, 0.84]], { folds: 0.1, count: 7 }), { rot: [0.16, 0, 0], lift: -0.02 });
    k.add(turned([[0.15, 0], [0.14, 0.14], [0.07, 0.42], [0.001, 0.72]]), { at: [0, 0.82, 0.12], rot: [0.12, 0, 0.05], lift: 0.14, fine: 30 }); // cagoule
    for (const s of [-1, 1]) { k.add(ball(0.024), { at: [s * 0.05, 0.96, 0.255], lift: -0.95 }); k.add(limb([[s * 0.19, 0.76, 0.06], [s * 0.36, 0.64, 0.1], [s * 0.34, 0.66, 0.3]], 0.065)); }
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; k.add(cone(0.022, 0.16, 5), { at: [Math.cos(a) * 0.245, 0.66, Math.sin(a) * 0.2 + 0.08], rot: [Math.sin(a) * 1.4, 0, -Math.cos(a) * 1.4], lift: 0.5 }); } // ceinture de pointes
    k.add(rod(0.022, 0.022, 0.3), { at: [0.35, 0.74, 0.34], rot: [0.3, 0, 0], lift: 0.2 }); for (const [x, l] of [[0.3, 0.3], [0.36, 0.22], [0.43, 0.34]]) { k.add(limb([[0.35, 0.9, 0.385], [x, 0.84, 0.45], [x + 0.02, 0.6, 0.47], [x + 0.03, l, 0.44]], 0.011), { lift: 0.45 }); k.add(ball(0.024), { at: [x + 0.03, l, 0.44], lift: 0.5 }); }
    k.add(turned([[0.29, 0], [0.24, 0.12], [0.12, 0.24]], { folds: 0.1, count: 8 }), { at: [0, 0.64, 0.06], rot: [0.16, 0, 0], lift: -0.25, fine: 32 }); // camail
  },
  reliquaire(k) { // une châsse d'orfèvre, sortie de sa niche sur ses propres pattes
    k.add(box(0.5, 0.34, 0.32), { at: [0, 0.5, 0], lift: 0.08, fine: 30 }); for (const s of [-1, 1]) k.add(box(0.56, 0.03, 0.25), { at: [0, 0.77, s * 0.085], rot: [s * 0.82, 0, 0], lift: 0.25, fine: 40 });
    for (const x of [-0.25, 0, 0.25]) k.add(cone(0.04, 0.16, 8), { at: [x, 0.93, 0], lift: 0.4 }); for (const x of [-0.16, 0, 0.16]) { k.add(box(0.1, 0.2, 0.02), { at: [x, 0.49, 0.165], lift: -0.85 }); k.add(ring(0.05, 0.012), { at: [x, 0.59, 0.17], lift: 0.5 }); }
    k.add(ball(0.04), { at: [0, 0.48, 0.17], lift: 0.9 }); for (const s of [-1, 1]) { for (const z of [-0.1, 0.1]) k.add(limb([[s * 0.2, 0.36, z], [s * 0.36, 0.34, z * 2], [s * 0.34, 0, z * 2.6]], 0.03, (t) => 1.1 - t * 0.5)); k.add(limb([[s * 0.24, 0.56, 0.1], [s * 0.42, 0.6, 0.26], [s * 0.24, 0.52, 0.46]], 0.032)); for (const d of [-0.05, 0, 0.05]) k.add(cone(0.014, 0.1, 5), { at: [s * 0.22 + d, 0.5, 0.52], rot: [1.5, 0, 0], lift: 0.4 }); }
  },
  bedeau(k) {
    base(k, 0.35);
    k.add(turned([[0.25, 0.06], [0.2, 0.4], [0.15, 0.72], [0.2, 0.95], [0.08, 1.06]], { folds: 0.06, count: 6 }), { lift: -0.04, fine: 18 });
    k.add(ball(0.11), { at: [0, 1.16, 0.04], scale: [0.85, 1.25, 0.95], lift: 0.18 }); for (const s of [-1, 1]) k.add(ball(0.022), { at: [s * 0.045, 1.18, 0.135], lift: -0.95 });
    k.add(rod(0.3, 0.3, 0.025, 4), { at: [0, 1.3, 0.01], rot: [0.08, 0.1, 0], lift: 0.05 }); k.add(turned([[0.13, 0], [0.12, 0.14], [0.001, 0.17]]), { at: [0, 1.3, 0.01], lift: -0.1 }); // bicorne plat
    k.add(limb([[-0.16, 0.92, 0], [-0.32, 0.76, 0.1], [-0.3, 0.72, 0.28]], 0.05)); k.add(limb([[0.16, 0.92, 0], [0.34, 0.86, 0.1], [0.36, 0.92, 0.26]], 0.05));
    k.add(rod(0.02, 0.022, 1.55), { at: [0.36, 0.78, 0.28], lift: 0.1 }); k.add(limb([[0.36, 1.52, 0.28], [0.34, 1.74, 0.3], [0.16, 1.78, 0.36], [0.06, 1.62, 0.4], [0.14, 1.5, 0.42]], 0.032, (t) => 1.1 - t * 0.8), { lift: 0.45 }); // la gaffe
    for (let i = 0; i < 6; i++) k.add(ring(0.032, 0.01), { at: [-0.3 + (i % 2) * 0.012, 0.66 - i * 0.055, 0.3], rot: [0, (i % 2) * Math.PI / 2, 0], lift: 0.4 });
  },
  ossuaire(k) {
    base(k, 0.45);
    k.add(turned([[0.38, 0.05], [0.36, 0.3], [0.27, 0.62], [0.33, 0.86], [0.12, 1.04]], { folds: 0.05, count: 9 }), { lift: -0.35, fine: 20 });
    const skull = (x, y, z, r, turn = 0) => { k.add(ball(r), { at: [x, y, z], rot: [0, turn, 0], scale: [0.9, 1, 1], lift: 0.3 }); for (const s of [-1, 1]) k.add(ball(r * 0.27), { at: [x + Math.sin(turn) * r * 0.85 + s * r * 0.36 * Math.cos(turn), y + r * 0.05, z + Math.cos(turn) * r * 0.85], lift: -0.95 }); k.add(box(r * 0.8, r * 0.5, r * 0.7), { at: [x + Math.sin(turn) * r * 0.4, y - r * 0.85, z + Math.cos(turn) * r * 0.4], rot: [0, turn, 0], lift: 0.15 }); };
    for (let i = 0; i < 15; i++) { const y = 0.2 + Math.floor(i / 5) * 0.25, a = (i % 5) * 0.72 - 1.44 + Math.floor(i / 5) * 0.3, R = 0.37 - Math.floor(i / 5) * 0.035; skull(Math.sin(a) * R, y, Math.cos(a) * R, 0.1, a); }
    skull(0, 1.16, 0.08, 0.17); k.add(limb([[-0.3, 0.84, 0], [-0.56, 0.72, 0.14], [-0.5, 0.34, 0.34]], 0.07)); k.add(limb([[0.3, 0.84, 0], [0.56, 0.9, 0.16], [0.52, 1.1, 0.34]], 0.07)); // un fémur pour massue
    k.add(rod(0.045, 0.04, 0.66), { at: [0.52, 1.3, 0.36], rot: [0.2, 0, -0.15], lift: 0.35 }); for (const s of [-1, 1]) k.add(ball(0.075), { at: [0.57 + s * 0.05, 1.63, 0.43], lift: 0.4 });
  },
  // Le Chœur : trois chanteurs dans la même robe, qui déborde d'une case à l'autre.
  basse(k) { robe(k, 1, 0); k.add(ball(0.33), { at: [0, 0.98, 0], scale: [1.15, 0.9, 0.9], fine: 15 }); singer(k, 1.36, 0.2, 0.09, 0.07); k.add(limb([[0, 1.22, 0.16], [0, 1.02, 0.3], [0.02, 0.76, 0.28]], 0.11, point), { lift: 0.15, fine: 40 }); },
  tenor(k) { robe(k, 1, 1); k.add(ball(0.24), { at: [0, 1.16, 0], scale: [1.1, 0.9, 0.9], fine: 17 }); singer(k, 1.56, 0.17, 0.07, 0.1); for (const s of [-1, 1]) { k.add(limb([[s * 0.22, 1.18, 0], [s * 0.44, 1.12, 0.14], [s * 0.3, 0.94, 0.42]], 0.07)); k.add(box(0.27, 0.025, 0.34), { at: [s * 0.13, 0.94, 0.5], rot: [0.6, 0, s * 0.18], lift: 0.4, fine: 50 }); } },
  soprano(k) { robe(k, -1, 0); k.add(ball(0.21), { at: [0, 1.28, 0], scale: [1, 1, 0.85], fine: 18 }); k.add(limb([[0, 1.3, 0], [0, 1.52, 0.02], [0, 1.72, 0.05]], 0.06), { lift: 0.2 }); singer(k, 1.88, 0.15, 0.065, 0.12); for (let i = 0; i < 9; i++) { const a = (i / 8) * Math.PI; k.add(rod(0.005, 0.012, 0.2, 6), { at: [Math.cos(a) * 0.27, 1.92 + Math.sin(a) * 0.27, -0.04], rot: [0, 0, a - Math.PI / 2], lift: 0.5 }); } for (const s of [-1, 1]) k.add(limb([[s * 0.18, 1.32, 0], [s * 0.4, 1.5, 0.08], [s * 0.36, 1.78, 0.2]], 0.045)); },
  // --- Étage 3, la Forge du couchant
  coulee(k) { // du métal qui s'est relevé : il n'a pas fini de prendre forme
    k.add(turned([[0.46, 0], [0.4, 0.05], [0.24, 0.14], [0.17, 0.4], [0.24, 0.66], [0.1, 0.82]], { folds: 0.14, count: 7 }), { lift: -0.2, fine: 18 });
    k.add(ball(0.12), { at: [0.02, 0.9, 0.06], scale: [0.9, 1.25, 0.95], lift: -0.1 }); k.add(ball(0.045), { at: [0.02, 0.87, 0.165], scale: [1, 1.5, 0.6], kind: FLAME });
    for (const s of [-1, 1]) { k.add(limb([[s * 0.2, 0.66, 0], [s * 0.4, 0.5, 0.12], [s * 0.38, 0.22, 0.26], [s * 0.42, 0.02, 0.3]], 0.075, (t) => 1.1 - t * 0.45), { lift: -0.1 }); k.add(ball(0.02), { at: [0.02 + s * 0.05, 0.95, 0.165], kind: FLAME }); }
    for (const [x, y, z, h] of [[-0.08, 0.5, 0.2, 0.26], [0.1, 0.42, 0.22, 0.3], [0, 0.24, 0.27, 0.2], [0.19, 0.6, 0.1, 0.16], [-0.12, 0.28, 0.2, 0.16]]) k.add(limb([[x, y + h / 2, z - 0.02], [x * 1.2, y, z], [x * 1.5, y - h / 2, z + 0.03]], 0.022, point), { kind: FLAME }); // la croûte est fendue
  },
  forgeur(k) {
    base(k, 0.42);
    k.add(turned([[0.3, 0.05], [0.28, 0.3], [0.26, 0.6], [0.4, 0.92], [0.24, 1.12]], { folds: 0.03, count: 6 }), { lift: 0.02, fine: 17 });
    k.add(box(0.4, 0.66, 0.05), { at: [0, 0.42, 0.3], rot: [-0.08, 0, 0], lift: -0.3, fine: 26 }); k.add(ring(0.28, 0.025), { at: [0, 0.68, 0.02], rot: [Math.PI / 2, 0, 0], lift: 0.3 }); // tablier de cuir
    k.add(ball(0.14), { at: [0, 1.2, 0.12], scale: [0.95, 1.05, 1], lift: 0.1 }); k.add(box(0.24, 0.07, 0.06), { at: [0, 1.22, 0.24], lift: -0.9 }); for (const s of [-1, 1]) k.add(ball(0.02), { at: [s * 0.055, 1.22, 0.275], kind: FLAME });
    k.add(limb([[-0.34, 1, 0], [-0.52, 0.76, 0.14], [-0.42, 0.52, 0.34]], 0.1)); k.add(box(0.1, 0.06, 0.34), { at: [-0.42, 0.5, 0.48], lift: 0.4 }); // tenaille
    k.add(limb([[0.34, 1.02, 0], [0.56, 1.14, 0.04], [0.5, 1.4, 0.14]], 0.115)); k.add(rod(0.03, 0.03, 0.72, 8), { at: [0.5, 1.5, 0.16], rot: [0.15, 0, -0.5], lift: 0.25 });
    k.add(box(0.24, 0.24, 0.42), { at: [0.68, 1.8, 0.2], rot: [0.15, 0, -0.5], lift: 0.3, fine: 24 }); // la masse
  },
  aveugle(k) { // maigre, à quatre pattes, la tête trop grande et la peau tirée sur les yeux
    k.add(limb([[0, 0.5, -0.4], [0, 0.6, -0.1], [0, 0.56, 0.22]], 0.13, (t) => 0.85 + t * 0.35), { lift: 0.25 }); for (let i = 0; i < 6; i++) k.add(ball(0.03), { at: [0, 0.66 + Math.sin(i / 2) * 0.04, -0.34 + i * 0.1], lift: 0.5 });
    k.add(ball(0.2), { at: [0, 0.68, 0.42], scale: [0.95, 1.05, 1.1], lift: 0.35 }); k.add(ball(0.08), { at: [0, 0.57, 0.58], scale: [1.3, 0.55, 0.7], lift: -0.95 });
    for (const s of [-1, 1]) { k.add(limb([[s * 0.13, 0.75, 0.57], [s * 0.07, 0.72, 0.63], [s * 0.02, 0.75, 0.62]], 0.014), { lift: -0.8 }); k.add(limb([[s * 0.17, 0.7, 0.36], [s * 0.34, 0.86, 0.3], [s * 0.37, 1, 0.22]], 0.05, point), { lift: 0.25 }); }
    for (const s of [-1, 1]) { k.add(limb([[s * 0.12, 0.54, 0.18], [s * 0.38, 0.6, 0.26], [s * 0.33, 0.04, 0.5]], 0.042)); k.add(limb([[s * 0.1, 0.48, -0.34], [s * 0.32, 0.56, -0.28], [s * 0.3, 0.03, -0.42]], 0.05)); for (const d of [-0.05, 0, 0.05]) k.add(cone(0.014, 0.13, 5), { at: [s * 0.33 + d, 0.03, 0.58], rot: [1.5, 0, 0], lift: 0.5 }); }
  },
  chainier(k) {
    base(k, 0.37);
    k.add(turned([[0.28, 0.06], [0.22, 0.36], [0.19, 0.66], [0.27, 0.9], [0.1, 1.04]], { folds: 0.08, count: 8 }), { lift: -0.12, fine: 20 });
    k.add(ball(0.125), { at: [0, 1.12, 0.04], scale: [0.9, 1.15, 0.95], lift: 0.1 }); k.add(rod(0.135, 0.145, 0.1, 14), { at: [0, 1.07, 0.04], lift: 0.35, fine: 40 }); // muselière de fer
    for (const s of [-1, 1]) k.add(ball(0.02), { at: [s * 0.045, 1.17, 0.145], lift: 0.95 });
    for (let j = 0; j < 3; j++) for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU, R = 0.245 - j * 0.012; k.add(ring(0.042, 0.014), { at: [Math.cos(a) * R, 0.56 + j * 0.13 + Math.sin(a + j * 2) * 0.05, Math.sin(a) * R * 0.95], rot: [0, -a + (i % 2) * 1.3, 0.5], lift: 0.45 }); }
    for (const s of [-1, 1]) { k.add(limb([[s * 0.23, 0.86, 0], [s * 0.42, 0.8, 0.14], [s * 0.4, 0.94, 0.34]], 0.06)); for (let i = 0; i < 9; i++) k.add(ring(0.04, 0.013), { at: [s * (0.4 + Math.sin(i * 0.5) * 0.05), 0.9 - i * 0.07, 0.37 + i * 0.012], rot: [0, (i % 2) * Math.PI / 2, 0], lift: 0.45 }); k.add(limb([[s * 0.44, 0.28, 0.48], [s * 0.45, 0.14, 0.56], [s * 0.38, 0.12, 0.64], [s * 0.35, 0.24, 0.63]], 0.028, (t) => 1.1 - t * 0.7), { lift: 0.5 }); }
  },
  mineur(k) { // tout petit sous une hotte pleine de morceaux de lumière
    k.add(turned([[0.17, 0], [0.19, 0.14], [0.14, 0.34], [0.06, 0.42]], { folds: 0.08, count: 6 }), { rot: [0.2, 0, 0], lift: -0.1 }); k.add(ball(0.11), { at: [0, 0.48, 0.15], lift: 0.12 }); k.add(turned([[0.15, 0], [0.13, 0.07], [0.001, 0.12]]), { at: [0, 0.52, 0.13], rot: [0.2, 0, 0], lift: 0.05, fine: 40 });
    flame(k, [0, 0.58, 0.24], 0.7); for (const s of [-1, 1]) k.add(ball(0.019), { at: [s * 0.04, 0.48, 0.25], lift: -0.95 });
    k.add(turned([[0.14, 0], [0.22, 0.16], [0.27, 0.42]], { smooth: false }), { at: [0, 0.26, -0.18], rot: [-0.18, 0, 0], lift: -0.05, fine: 34 }); for (const [x, y, z, r] of [[0, 0.82, -0.26, 0.1], [0.13, 0.74, -0.2, 0.08], [-0.12, 0.75, -0.24, 0.09], [0.03, 0.72, -0.1, 0.07]]) k.add(ball(r, 5, 3), { at: [x, y, z], rot: [x * 9, z * 9, 0], kind: FLAME });
    k.add(limb([[-0.14, 0.34, 0.08], [-0.28, 0.28, 0.18], [-0.2, 0.36, 0.34]], 0.035)); k.add(limb([[0.14, 0.34, 0.08], [0.28, 0.34, 0.18], [0.2, 0.44, 0.34]], 0.035)); k.add(rod(0.018, 0.02, 0.62, 7), { at: [0.05, 0.46, 0.38], rot: [0, 0, -1.05], lift: 0.25 }); k.add(limb([[0.2, 0.78, 0.38], [0.32, 0.62, 0.38], [0.4, 0.42, 0.38]], 0.032, (t) => 1.1 - Math.abs(t - 0.5) * 1.8), { lift: 0.45 });
  },
  allumeur(k) { // un manteau de cire qui a coulé, un haut chapeau, et rien dessous
    base(k, 0.44);
    k.add(turned([[0.46, 0.02], [0.37, 0.16], [0.26, 0.6], [0.22, 1.1], [0.31, 1.42], [0.14, 1.58]], { folds: 0.13, count: 13, seg: 72 }), { lift: 0.08, fine: 14 });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + 0.2, h = 0.18 + ((i * 7) % 5) * 0.09, y = 0.5 + ((i * 5) % 7) * 0.12; k.add(limb([[Math.cos(a) * 0.25, y + h, Math.sin(a) * 0.25], [Math.cos(a) * 0.29, y, Math.sin(a) * 0.29], [Math.cos(a) * 0.33, y - h, Math.sin(a) * 0.33]], 0.028, (t) => 0.6 + t), { lift: 0.35 }); } // coulures
    k.add(turned([[0.28, 0], [0.33, 0.1], [0.24, 0.24]], { folds: 0.1, count: 9 }), { at: [0, 1.42, 0], lift: -0.15, fine: 30 }); k.add(ball(0.15), { at: [0, 1.74, 0.03], scale: [0.85, 1.15, 0.9], lift: -0.98 }); // le vide sous le chapeau
    k.add(rod(0.27, 0.29, 0.03, 24), { at: [0, 1.87, 0.01], rot: [0.1, 0, 0.05], lift: 0.15 }); k.add(turned([[0.17, 0], [0.155, 0.2], [0.185, 0.46], [0.001, 0.48]], { smooth: false }), { at: [0, 1.87, 0], rot: [0.06, 0, 0.05], lift: -0.15, fine: 26 });
    k.add(limb([[-0.25, 1.38, 0], [-0.45, 1.06, 0.1], [-0.38, 0.84, 0.32]], 0.065)); k.add(limb([[0.25, 1.38, 0], [0.48, 1.22, 0.1], [0.44, 1.2, 0.34]], 0.065));
    k.add(rod(0.02, 0.024, 2.5, 8), { at: [0.45, 1.25, 0.36], lift: 0.15 }); k.add(limb([[0.45, 2.48, 0.36], [0.45, 2.62, 0.36], [0.33, 2.68, 0.38], [0.27, 2.56, 0.4]], 0.022), { lift: 0.4 }); k.add(turned([[0.075, 0], [0.06, 0.09], [0.001, 0.16]]), { at: [0.27, 2.42, 0.4], lift: 0.3 }); flame(k, [0.45, 2.52, 0.36], 1.2); // la perche, avec son éteignoir
    k.add(ring(0.07, 0.014), { at: [-0.37, 0.76, 0.38], lift: 0.4 }); for (let i = 0; i < 4; i++) k.add(ball(0.035), { at: [-0.42 + i * 0.035, 0.64 - (i % 2) * 0.04, 0.38], kind: FLAME }); // les braises volées
  },
  couvrefeu(k) { // un couvercle de fer grand comme une cloche, et les bras qui le portent
    base(k, 0.44);
    k.add(turned([[0.56, 0], [0.575, 0.06], [0.52, 0.14], [0.49, 0.36], [0.4, 0.62], [0.23, 0.78], [0.1, 0.83]], { seg: 64, smooth: false }), { at: [0, 1.18, 0], lift: -0.62, fine: 20 });
    for (const [y, r] of [[1.24, 0.565], [1.52, 0.5], [1.78, 0.41]]) k.add(ring(r, 0.022), { at: [0, y, 0], rot: [Math.PI / 2, 0, 0], lift: 0.3, fine: 30 });
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; k.add(ball(0.026, 8, 6), { at: [Math.cos(a) * 0.53, 1.34, Math.sin(a) * 0.53], lift: 0.55 }); if (i % 2) k.add(ball(0.022, 8, 6), { at: [Math.cos(a) * 0.47, 1.66, Math.sin(a) * 0.47], lift: 0.5 }); }
    k.add(ring(0.12, 0.03), { at: [0, 2.1, 0], lift: 0.4 }); k.add(rod(0.05, 0.07, 0.08, 10), { at: [0, 2.01, 0], lift: 0.2 });
    k.add(rod(0.5, 0.5, 0.02, 32), { at: [0, 1.17, 0], lift: -0.98 }); k.add(rod(0.016, 0.016, 0.34, 6), { at: [0, 1.02, 0], lift: 0.3 }); k.add(ball(0.08), { at: [0, 0.83, 0], scale: [1, 1.2, 1], lift: 0.35 }); // le battant
    for (let i = 0; i < 3; i++) k.add(box(0.15, 0.028, 0.02), { at: [(i - 1) * 0.17, 1.44 + (i % 2) * 0.03, 0.5 - Math.abs(i - 1) * 0.045], rot: [-0.14, (i - 1) * 0.36, (i - 1) * -0.1], kind: FLAME }); // le jour passe par les fentes
    for (let i = 0; i < 13; i++) { const a = (i / 13) * TAU + 0.15, c = Math.cos(a), s = Math.sin(a), R = 0.1 + (i % 3) * 0.05, e = 0.36 + ((i * 7) % 5) * 0.075, h = 0.42 + ((i * 5) % 4) * 0.1, w = ((i * 3) % 5 - 2) * 0.16, b = a + w; k.add(limb([[Math.cos(a - w) * R, 0.08, Math.sin(a - w) * R], [Math.cos(b) * e, h, Math.sin(b) * e], [Math.cos(a + w * 0.3) * 0.36, h + 0.34, Math.sin(a + w * 0.3) * 0.36], [c * 0.52, 1.17, s * 0.52]], 0.046, (t) => 1.2 - Math.abs(t - 0.45) * 0.9), { lift: -0.2, fine: 26 }); k.add(ball(0.05, 10, 8), { at: [Math.cos(b) * e, h, Math.sin(b) * e], lift: 0 }); k.add(ball(0.055, 10, 8), { at: [c * 0.53, 1.18, s * 0.53], scale: [1, 0.8, 1], lift: 0.25 }); for (const d of [-0.08, 0, 0.08]) k.add(limb([[Math.cos(a + d) * 0.55, 1.17, Math.sin(a + d) * 0.55], [Math.cos(a + d) * 0.61, 1.22, Math.sin(a + d) * 0.61], [Math.cos(a + d) * 0.57, 1.3, Math.sin(a + d) * 0.57]], 0.014, () => 1, 5), { lift: 0.4 }); }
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
function post(k) { k.add(turned([[0.26, 0], [0.24, 0.07], [0.12, 0.16], [0.07, 0.3]], { smooth: false }), { lift: 0.05 }); k.add(rod(0.035, 0.05, 1.05, 10), { at: [0, 0.75, 0], lift: 0.1 }); k.add(ring(0.065, 0.02), { at: [0, 0.8, 0], rot: [Math.PI / 2, 0, 0], lift: 0.4 }); k.add(rod(0.15, 0.09, 0.05, 6), { at: [0, 1.28, 0], lift: 0.25 }); for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6; k.add(rod(0.009, 0.009, 0.36, 5), { at: [Math.cos(a) * 0.145, 1.48, Math.sin(a) * 0.145], rot: [Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12], lift: 0.4 }); } k.add(cone(0.24, 0.2, 6), { at: [0, 1.76, 0], lift: 0.1 }); k.add(ball(0.035), { at: [0, 1.88, 0], lift: 0.4 }); }
const PROPS = {
  // Obstacles : une colonne dont le chapiteau est en bas, elle descend du plafond ; un tas de maçonnerie.
  colonne(k) { k.add(box(0.74, 0.12, 0.74), { at: [0, 0.06, 0], fine: 15 }); k.add(turned([[0.36, 0.12], [0.34, 0.2], [0.25, 0.28], [0.23, 0.95]], { folds: -0.05, count: 12, smooth: false }), { fine: 15 }); },
  eboulis(k) { for (let i = 0; i < 6; i++) k.add(box(0.42, 0.22, 0.4), { at: [i < 4 ? (i % 2 - 0.5) * 0.44 : 0, i < 4 ? 0.12 : 0.34 + (i - 4) * 0.2, i < 4 ? (Math.floor(i / 2) - 0.5) * 0.44 : 0], rot: [0, i * 0.3, 0], fine: 15 }); },
  // La Nef : un faisceau de colonnettes cassé net, des bancs tombés du plafond, un lustre qui brûle encore.
  pilier(k) { k.add(box(0.8, 0.1, 0.8), { at: [0, 0.05, 0], fine: 15 }); k.add(rod(0.2, 0.24, 1.3, 16), { at: [0, 0.72, 0], fine: 15 }); for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6, h = 1.05 + ((i * 5) % 6) * 0.09; k.add(rod(0.075, 0.085, h, 10), { at: [Math.cos(a) * 0.25, 0.1 + h / 2, Math.sin(a) * 0.25], lift: 0.06, fine: 17 }); } for (const y of [0.16, 0.82]) k.add(ring(0.33, 0.035), { at: [0, y, 0], rot: [Math.PI / 2, 0, 0], lift: 0.2 }); },
  bancs(k) { for (const [y, r, x] of [[0.1, 0.35, 0], [0.42, -0.55, 0.06]]) { const c = Math.cos(r), s = Math.sin(r), at = (a, h, b) => [x + a * c + b * s, y + h, b * c - a * s]; k.add(box(0.9, 0.05, 0.3), { at: at(0, 0.16, 0), rot: [0, r, 0.07], fine: 18, lift: 0.08 }); k.add(box(0.9, 0.34, 0.045), { at: at(0, 0.3, -0.16), rot: [-0.15, r, 0.07], fine: 18, lift: 0.02 }); for (const d of [-0.4, 0.4]) k.add(box(0.06, 0.38, 0.34), { at: at(d, 0.13, 0), rot: [0, r, 0.07], fine: 22 }); } },
  lustre(k) { k.add(ring(0.36, 0.035), { at: [0, 0.34, 0], rot: [Math.PI / 2 - 0.1, 0.08, 0], lift: 0.3 }); k.add(ring(0.2, 0.025), { at: [0, 0.6, 0], rot: [Math.PI / 2 - 0.1, 0.08, 0], lift: 0.3 }); k.add(rod(0.03, 0.05, 0.95, 8), { at: [0, 0.48, 0], rot: [0.06, 0, -0.05], lift: 0.2 }); k.add(ball(0.09), { at: [0, 0.1, 0], lift: 0.2 }); for (let i = 0; i < 4; i++) { const a = (i * TAU) / 4 + 0.4; k.add(limb([[0, 0.14, 0], [Math.cos(a) * 0.3, 0.05, Math.sin(a) * 0.3], [Math.cos(a) * 0.38, 0.34, Math.sin(a) * 0.38]], 0.022), { lift: 0.25 }); } for (let i = 0; i < 9; i++) { const up = i > 5, a = (i * TAU) / (up ? 3 : 6) + 0.2, R = up ? 0.2 : 0.36, y = up ? 0.62 : 0.36; k.add(rod(0.028, 0.03, 0.1, 8), { at: [Math.cos(a) * R, y + 0.05, Math.sin(a) * R], lift: 0.5 }); flame(k, [Math.cos(a) * R, y + 0.1, Math.sin(a) * R], 0.85); } },
  // La Forge : une enclume tombée du plafond avec sa chaîne, un fourneau froid, un creuset plein, les réverbères de l'Allumeur.
  enclume(k) { k.add(rod(0.3, 0.34, 0.34, 14), { at: [0, 0.17, 0], fine: 15, lift: -0.15 }); k.add(box(0.42, 0.12, 0.34), { at: [0, 0.4, 0], lift: 0.1, fine: 20 }); k.add(box(0.24, 0.18, 0.22), { at: [0, 0.53, 0], lift: -0.05, fine: 20 }); k.add(box(0.5, 0.16, 0.32), { at: [-0.06, 0.69, 0], lift: 0.25, fine: 20 }); k.add(cone(0.12, 0.38, 12), { at: [0.36, 0.7, 0], rot: [0, 0, -Math.PI / 2], lift: 0.3 }); for (let i = 0; i < 12; i++) k.add(ring(0.06, 0.018), { at: [-0.26 + Math.sin(i * 0.55) * 0.12, 0.8 - Math.min(i, 7) * 0.1, 0.2 + i * 0.02], rot: [0.3, (i % 2) * Math.PI / 2, 0.2], lift: 0.4 }); },
  fourneau(k) { for (let y = 0; y < 5; y++) for (let i = 0; i < 8; i++) { const a = ((i + (y % 2) / 2) * TAU) / 8, R = 0.37 - y * 0.032; if (y < 2 && Math.abs(Math.sin(a) - 1) < 0.25) continue; k.add(box(0.27 - y * 0.02, 0.17, 0.14), { at: [Math.cos(a) * R, 0.09 + y * 0.18, Math.sin(a) * R], rot: [0, Math.PI / 2 - a, 0], fine: 17, lift: -0.05 }); } k.add(rod(0.3, 0.3, 0.3, 12), { at: [0, 0.2, 0], lift: -0.95 }); k.add(rod(0.17, 0.2, 0.34, 12), { at: [0, 1.06, 0], lift: 0.05, fine: 17 }); k.add(ring(0.18, 0.03), { at: [0, 1.22, 0], rot: [Math.PI / 2, 0, 0], lift: 0.3 }); },
  creuset(k) { k.add(turned([[0.2, 0.02], [0.34, 0.16], [0.42, 0.42], [0.38, 0.58]], { smooth: true }), { lift: 0.02, fine: 18 }); k.add(ring(0.38, 0.045), { at: [0, 0.58, 0], rot: [Math.PI / 2, 0, 0], lift: 0.35 }); k.add(rod(0.35, 0.35, 0.03, 24), { at: [0, 0.55, 0], kind: FLAME }); for (const s of [-1, 1]) { k.add(ring(0.08, 0.025), { at: [s * 0.45, 0.44, 0], rot: [0, 0, 0], lift: 0.4 }); k.add(limb([[s * 0.1, 0.57, 0.36], [s * 0.13, 0.4, 0.42], [s * 0.12, 0.2, 0.37]], 0.03, (t) => 1.2 - t), { kind: FLAME }); } for (let i = 0; i < 3; i++) { const a = (i * TAU) / 3 + 0.5; k.add(limb([[Math.cos(a) * 0.3, 0.2, Math.sin(a) * 0.3], [Math.cos(a) * 0.42, 0.1, Math.sin(a) * 0.42], [Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4]], 0.04), { lift: 0.2 }); } },
  reverbere(k) { post(k); flame(k, [0, 1.32, 0], 1.9); k.add(ball(0.07), { at: [0, 1.42, 0], kind: FLAME }); },
  eteint(k) { post(k); k.add(limb([[0, 1.5, 0], [0.05, 1.62, 0.02], [-0.03, 1.78, 0]], 0.02, point), { lift: -0.4 }); },
  // Le soleil, à moitié pris dans la pierre, percé d'un trou par expédition.
  soleil(k) {
    k.add(ball(0.46, 36, 22), { at: [0, 0.16, 0], kind: FLAME });
    for (let i = 0; i < 26; i++) { const y = 0.1 + 0.84 * (((i * 7) % 26) / 26), a = i * 2.4, r = Math.sqrt(1 - y * y); k.add(ball(0.035 + (i % 3) * 0.013, 9, 7), { at: [Math.cos(a) * r * 0.45, 0.16 + y * 0.45, Math.sin(a) * r * 0.45], lift: -0.98 }); }
    for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU + (i % 2) * 0.12, h = 0.16 + ((i * 5) % 4) * 0.05; k.add(box(0.26, h, 0.15), { at: [Math.cos(a) * 0.46, h / 2 - 0.02, Math.sin(a) * 0.46], rot: [0.12, Math.PI / 2 - a, 0.1 * ((i % 3) - 1)], fine: 17, lift: 0.02 }); }
  },
  maillon(k) { k.add(new THREE.TorusGeometry(0.06, 0.02, 6, 12), { lift: 0.55 }); },
  // La sortie de la Remontée : un porche large de trois cases, et la herse qui s'y lève.
  porche(k) { for (const x of [-1.55, 1.55]) { k.add(box(0.3, 1.75, 0.34), { at: [x, 0.87, 0], fine: 15 }); k.add(box(0.42, 0.14, 0.46), { at: [x, 0.07, 0], lift: 0.1, fine: 15 }); k.add(box(0.4, 0.12, 0.44), { at: [x, 1.72, 0], lift: 0.15, fine: 15 }); } k.add(box(3.5, 0.24, 0.3), { at: [0, 1.88, 0], lift: 0.05, fine: 15 }); },
  herse(k) { for (let i = 0; i < 9; i++) { const x = -1.28 + i * 0.32; k.add(rod(0.035, 0.035, 1.5, 6), { at: [x, 0.88, 0], lift: 0.35 }); k.add(cone(0.06, 0.16, 6), { at: [x, 0.08, 0], rot: [Math.PI, 0, 0], lift: 0.5 }); } for (const y of [0.4, 0.85, 1.3]) k.add(box(2.75, 0.06, 0.07), { at: [0, y, 0], lift: 0.3 }); },
  taper(k) { k.add(turned([[0.13, 0], [0.09, 0.03], [0.06, 0.06], [0.055, 0.3]], { smooth: false }), { lift: 0.3 }); flame(k, [0, 0.3, 0], 1.1); },
  jaws(k) {
    k.add(ring(0.26, 0.022), { at: [0, 0.03, 0], rot: [Math.PI / 2, 0, 0], lift: 0.25 }); k.add(rod(0.08, 0.08, 0.03), { at: [0, 0.03, 0], lift: 0.4 });
    for (let i = 0; i < 12; i++) { const a = (i * TAU) / 12; k.add(cone(0.03, 0.15, 5), { at: [Math.cos(a) * 0.25, 0.1, Math.sin(a) * 0.25], rot: [-Math.sin(a) * 0.35, 0, Math.cos(a) * 0.35], lift: 0.45 }); }
  },
};
export function prop(name) { const k = new Kit(); PROPS[name](k); return k.build(); }

/** Le plateau : dalles inégales, et dessous la ville bâtie à l'envers. */
export function slab({ w, h, doors = [], seed = 1, nave = false, forge = false, bed = false }) {
  let s = seed; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const k = new Kit(), X = (c) => (c % w) - (w - 1) / 2, Z = (c) => Math.floor(c / w) - (h - 1) / 2;
  for (let c = 0; c < w * h; c++) k.add(box(0.965, 0.16, 0.965), { at: [X(c), -0.08 - rnd() * 0.025, Z(c)], rot: [0, (rnd() - 0.5) * 0.02, 0], kind: FLOOR, fine: 7.5 });
  for (const c of doors) {
    const x = X(c), z = Z(c), side = Math.abs(x) > Math.abs(z) || z === 0, ox = side ? Math.sign(x) * 0.62 : 0, oz = side ? 0 : Math.sign(z) * 0.62, r = [0, side ? Math.PI / 2 : 0, 0];
    for (const d of [-1, 1]) k.add(box(0.16, 1.15, 0.18), { at: [x + ox + (side ? 0 : d * 0.5), 0.5, z + oz + (side ? d * 0.5 : 0)], rot: r, fine: 15 });
    k.add(box(1.2, 0.18, 0.22), { at: [x + ox, 1.14, z + oz], rot: r, fine: 15 });
  }
  // Façades renversées, accrochées sous les quatre bords : la caméra tourne autour.
  for (const [n, half, turn] of [[w, h / 2, 0], [h, w / 2, Math.PI / 2], [w, h / 2, Math.PI], [h, w / 2, -Math.PI / 2]]) for (let i = 0; i < n; i++) {
    const x = i - (n - 1) / 2, H = 0.9 + rnd() * 1.3, z = half - 0.35 - rnd() * 0.2, at = (a, y, b) => [a * Math.cos(turn) + b * Math.sin(turn), y, b * Math.cos(turn) - a * Math.sin(turn)];
    if (bed) { // sous le lit du soleil, des racines de pierre, et rien d'autre
      for (let j = 0; j < 3; j++) { const q = x + (j - 1) * 0.32, L = H * (0.8 + rnd()) + 0.5; k.add(limb([at(q, -0.1, z), at(q + (rnd() - 0.5) * 0.3, -L * 0.45, z + 0.06), at(q + (rnd() - 0.5) * 0.6, -L, z - 0.1)], 0.13 + rnd() * 0.07, (t) => 1.1 - t, 7), { lift: -0.25, kind: 3, fine: 11 }); }
      continue;
    }
    if (forge) { // sous la Forge, des cheminées la gueule en bas, et des enclumes au bout de leurs chaînes
      const L = H + 0.7, r = i % 2 ? 0.2 : 0.34;
      k.add(rod(r * 1.15, r, L, 14), { at: at(x, -0.18 - L / 2, z), kind: 3, lift: -0.1, fine: 11 }); k.add(rod(r * 1.05, r * 1.35, 0.14, 14), { at: at(x, -0.2 - L, z), kind: 3, lift: 0.1, fine: 11 }); k.add(rod(r * 0.8, r * 0.8, 0.03, 14), { at: at(x, -0.28 - L, z), kind: FLAME });
      for (let j = 1; j < L / 0.45; j++) k.add(ring(r * 1.1, 0.02), { at: at(x, -0.18 - j * 0.45, z), rot: [Math.PI / 2, 0, 0], lift: 0.2 });
      if (i % 2) { const n = 7 + Math.floor(rnd() * 8); for (let j = 0; j < n; j++) k.add(ring(0.05, 0.015), { at: at(x + 0.5, -0.22 - j * 0.085, z + 0.1), rot: [0, turn + (j % 2) * Math.PI / 2, 0], lift: 0.35 }); k.add(box(0.34, 0.12, 0.18), { at: at(x + 0.5, -0.3 - n * 0.085, z + 0.1), rot: [0, turn, 0], lift: 0.1 }); k.add(box(0.16, 0.14, 0.14), { at: at(x + 0.5, -0.43 - n * 0.085, z + 0.1), rot: [0, turn, 0], lift: 0 }); }
      continue;
    }
    if (nave) { // sous la Nef, des clochers la pointe en bas, et leurs fenêtres en ogive
      const L = H + 0.5, tip = 1.1 + rnd() * 0.9, slim = i % 2 ? 0.5 : 0.78;
      k.add(box(slim, L, slim * 0.72), { at: at(x, -0.18 - L / 2, z), rot: [0, turn, 0], kind: 3, lift: -0.1, fine: 11 }); k.add(cone(slim * 0.62, tip, 8), { at: at(x, -0.18 - L - tip / 2, z), rot: [Math.PI, 0, 0], kind: 3, lift: 0, fine: 11 });
      for (let j = 0; j < Math.floor(L / 0.6); j++) { const y = -0.5 - j * 0.6, f = z + slim * 0.36 + 0.005; k.add(box(0.13, 0.26, 0.02), { at: at(x, y, f), rot: [0, turn, 0], lift: -0.9 }); k.add(cone(0.092, 0.13, 4), { at: at(x, y - 0.19, f - 0.055), rot: [Math.PI, turn + Math.PI / 4, 0], lift: -0.9 }); }
      continue;
    }
    k.add(box(0.86, H, 0.6), { at: at(x, -0.18 - H / 2, z), rot: [0, turn, 0], kind: 3, lift: -0.1, fine: 11 }); k.add(cone(0.62, 0.55, 4), { at: at(x, -0.18 - H - 0.27, z), rot: [Math.PI, Math.PI / 4, 0], scale: [1, 1, 0.72], kind: 3, lift: -0.1, fine: 11 });
    for (let j = 0; j < Math.floor(H / 0.5); j++) if (rnd() < 0.8) k.add(box(0.16, 0.24, 0.02), { at: at(x + (rnd() - 0.5) * 0.35, -0.45 - j * 0.48, z + 0.305), rot: [0, turn, 0], lift: -0.9 });
  }
  return k.build();
}
