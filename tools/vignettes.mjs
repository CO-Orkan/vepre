// Grave les illustrations de l'étage 2 à partir des figurines du code, en attendant de vrais dessins.
// Usage : npm start, puis node tools/vignettes.mjs [nom…]. Écrit docs/art/*.webp. Ne remplace que les images listées ici.
import { chromium } from 'playwright-core';
import { writeFile } from 'node:fs/promises';
const only = process.argv.slice(2), b = await chromium.launch({ channel: 'msedge', args: ['--ignore-gpu-blocklist', '--mute-audio'] }), p = await b.newPage({ viewport: { width: 900, height: 700 } });
p.on('pageerror', (e) => console.log('ERREUR', e.message));
await p.goto('http://localhost:3000/'); await p.waitForFunction(() => window.vepre?.stage); await p.waitForTimeout(1200);
const made = await p.evaluate(async (only) => {
  const url = (n) => performance.getEntriesByType('resource').map((r) => r.name).find((u) => u.includes(n)); // la même copie des modules que le jeu
  const THREE = await import(url('/vendor/three.js')), { scratch, shared } = await import(url('/js/ink.js')), { workshop: W } = await import(url('/js/sculpt.js')), TAU = Math.PI * 2;
  const { ball, rod, cone, box, ring, turned, limb, point, flame, FIGURES, PROPS } = W, { stage } = window.vepre, out = {};
  const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true;
  /** `parts` : [dessin(k), { at, turn, size }]. `cam` : position, `look` : point visé. */
  const shoot = async (name, parts, { cam, look, fov = 24, w = 390, h = 390, lamp, power = 1.25, flat = true }) => {
    if (only.length && !only.includes(name)) return;
    const S = new THREE.Scene(), C = new THREE.PerspectiveCamera(fov, w / h, 0.1, 40);
    for (const [draw, o = {}] of parts) { const k = new W.Kit(); draw(k); for (const q of k.parts) q.ink = [q.ink[0] - (flat ? 0.12 : 0.05), q.ink[1], q.ink[2] * (flat ? 2 : 1.75)]; const m = new THREE.Mesh(k.build(), scratch()); m.position.set(...(o.at ?? [0, 0, 0])); m.rotation.set(o.tip ?? 0, o.turn ?? 0, o.roll ?? 0); m.scale.setScalar(o.size ?? 1); S.add(m); }
    C.position.set(...cam); C.lookAt(...look); C.updateMatrixWorld(); S.updateMatrixWorld(true);
    const keep = { mask: shared.uMask.value, lamp: shared.uLamp.value.clone(), cut: shared.uCut.value };
    shared.uMask.value = white; shared.uLamp.value.set(...lamp, power * (flat ? 0.66 : 0.78)); shared.uCut.value = 0;
    const src = stage.plate.proof(S, C, w * 2, h * 2, 2.1);
    shared.uMask.value = keep.mask; shared.uLamp.value.copy(keep.lamp); shared.uCut.value = keep.cut;
    const img = new Image(); img.src = src; await img.decode();
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d');
    if (flat) { g.fillStyle = '#0b0a0d'; g.fillRect(0, 0, w, h); } g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h);
    if (flat) { const v = g.createRadialGradient(w / 2, h / 2, w * 0.36, w / 2, h / 2, w * 0.74); v.addColorStop(0, '#0b0a0d00'); v.addColorStop(1, '#0b0a0d'); g.fillStyle = v; g.fillRect(0, 0, w, h); }
    out[name] = c.toDataURL('image/webp', 0.9).split(',')[1];
  };
  const F = (n) => FIGURES[n], P = (n) => PROPS[n], ground = (k) => { for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) k.add(box(0.96, 0.1, 0.96), { at: [x, -0.06 - ((x * 7 + z * 13) & 3) * 0.012, z], fine: 9, lift: -0.18 }); };
  const arcade = (k) => { for (const x of [-2.1, -0.7, 0.7, 2.1]) { k.add(rod(0.16, 0.2, 3.4, 14), { at: [x, 1.7, -2.4], fine: 14, lift: -0.15 }); } for (const x of [-1.4, 0, 1.4]) for (const s of [-1, 1]) k.add(limb([[x + s * 0.7, 3, -2.4], [x + s * 0.55, 3.6, -2.4], [x, 4.15, -2.4]], 0.11), { lift: -0.1, fine: 14 }); };
  // Ennemis : même cadrage que les autres portraits, fond transparent.
  for (const [n, top, half] of [['choriste', 1.2, 0.42], ['penitent', 1.6, 0.6], ['reliquaire', 1.05, 0.55], ['bedeau', 1.85, 0.5], ['ossuaire', 1.75, 0.68], ['basse', 1.75, 0.75], ['tenor', 1.85, 0.7], ['soprano', 2.3, 0.7]]) {
    const h = 620, w = Math.round(Math.min(620, (h * half * 2.35) / top)), d = top * 2.9;
    await shoot(`f-${n}`, [[F(n), { turn: -0.28 }]], { cam: [0, top * 0.78, d], look: [0, top * 0.5, 0], fov: 2 * Math.atan((top * 0.56) / d) * 180 / Math.PI, w, h, lamp: [-1.9, top + 0.3, 1.1], flat: false });
  }
  await shoot('x-choeur', [[ground], [arcade], [F('basse'), { at: [-0.92, 0, 0] }], [F('tenor')], [F('soprano'), { at: [0.92, 0, 0] }]], { cam: [0, 1.25, 6.6], look: [0, 1.28, 0], fov: 27, lamp: [-0.3, 2.3, 2.1], power: 1.5 });
  await shoot('x-nef', [[ground], [arcade], [P('bancs'), { at: [-1.25, 2.9, -0.4], roll: Math.PI, turn: 0.3 }], [P('bancs'), { at: [1.3, 3.05, -0.8], roll: Math.PI, turn: -0.2 }], [P('lustre'), { at: [0.55, 0, 0.3], size: 1.25 }], [P('pilier'), { at: [-1.25, 0, 0.1], size: 1.1 }]], { cam: [0, 1.5, 6.4], look: [0, 1.5, 0], fov: 30, lamp: [0.55, 1.3, 1.3], power: 1.7 });
  const wood = (k) => { k.add(box(2.1, 0.14, 0.9), { at: [0, 0.07, 0], fine: 16 }); for (const x of [-1, -0.34, 0.34, 1]) k.add(rod(0.07, 0.08, 2.3, 10), { at: [x, 1.2, 0.36], fine: 20, lift: 0.12 }); k.add(box(2.2, 0.16, 0.95), { at: [0, 2.38, 0], fine: 16, lift: 0.1 }); for (const x of [-0.67, 0, 0.67]) k.add(cone(0.3, 0.55, 4), { at: [x, 2.72, 0.1], rot: [0, Math.PI / 4, 0], fine: 18 }); k.add(box(2, 2.2, 0.05), { at: [0, 1.2, -0.35], lift: -0.55 });
    for (const x of [-0.67, 0.67]) { k.add(box(0.58, 1.05, 0.06), { at: [x, 0.62, 0.34], fine: 24 }); k.add(limb([[x - 0.27, 2.2, 0.36], [x - 0.16, 1.5, 0.44], [x - 0.27, 1.15, 0.38]], 0.09), { fine: 30, lift: 0.05 }); }
    k.add(box(0.62, 2.1, 0.05), { at: [0, 1.2, 0.3], fine: 24 }); k.add(box(0.4, 0.5, 0.03), { at: [0, 1.52, 0.34], lift: -0.95 }); for (let i = -3; i <= 3; i++) { k.add(rod(0.012, 0.012, 0.5, 5), { at: [i * 0.06, 1.52, 0.37], lift: 0.55 }); k.add(rod(0.012, 0.012, 0.4, 5), { at: [0, 1.52 + i * 0.075, 0.38], rot: [0, 0, Math.PI / 2], lift: 0.55 }); }
    for (const s of [-1, 1]) k.add(ball(0.03), { at: [s * 0.06, 1.56, 0.33], kind: 0.3 }); for (let i = 0; i < 4; i++) k.add(limb([[-0.13 + i * 0.05, 1.3, 0.34], [-0.13 + i * 0.05, 1.28, 0.44], [-0.13 + i * 0.05, 1.22, 0.42]], 0.02), { lift: 0.5 }); };
  await shoot('e-confession', [[ground], [wood], [P('taper'), { at: [-1.15, 0, 1], size: 1.3 }], [P('taper'), { at: [-0.9, 0, 1.2], size: 1 }]], { cam: [0.9, 1.75, 6.2], look: [0, 1.38, 0], fov: 28, lamp: [-0.9, 1.5, 2], power: 1.55 });
  const alms = (k) => { PROPS.pilier(k); k.add(box(0.62, 0.44, 0.34), { at: [0, 0.62, 0.42], fine: 24, lift: 0.05 }); for (const y of [0.46, 0.78]) k.add(box(0.66, 0.05, 0.38), { at: [0, y, 0.42], lift: 0.35 }); k.add(ring(0.05, 0.016), { at: [0.2, 0.6, 0.6], lift: 0.5 });
    k.add(limb([[0, 0.72, 0.56], [0, 0.72, 0.78], [0, 0.78, 0.92]], 0.075), { lift: 0.2, fine: 34 }); k.add(ball(0.13), { at: [0, 0.79, 1.02], scale: [0.95, 0.35, 1.05], lift: 0.25, fine: 34 }); k.add(box(0.1, 0.012, 0.018), { at: [0, 0.838, 1.03], lift: -0.95 }); for (let i = 0; i < 4; i++) { const x = -0.085 + i * 0.057; k.add(limb([[x, 0.79, 1.1], [x * 1.25, 0.83, 1.24], [x * 1.3, 0.93 - Math.abs(i - 1.5) * 0.02, 1.3]], 0.026), { lift: 0.35, fine: 40 }); } k.add(limb([[-0.11, 0.79, 0.98], [-0.2, 0.84, 1.06], [-0.19, 0.93, 1.12]], 0.028), { lift: 0.35 }); };
  await shoot('e-tronc', [[ground], [alms, { turn: -0.42, size: 1.25 }], [P('taper'), { at: [0.85, 0, 0.7], size: 1.25 }]], { cam: [0.3, 1.95, 4.6], look: [0, 0.95, 0.35], fov: 25, lamp: [0.9, 1.7, 2], power: 1.5 });
  const child = (k) => { k.add(turned([[0.27, 0], [0.24, 0.16], [0.15, 0.4], [0.07, 0.5]], { folds: 0.08, count: 7 }), { lift: 0.05 }); k.add(ball(0.13), { at: [0, 0.62, 0.05], scale: [0.95, 1.08, 1], lift: 0.22 }); k.add(turned([[0.155, 0], [0.16, 0.08], [0.1, 0.19], [0.001, 0.22]]), { at: [0, 0.61, 0], rot: [-0.2, 0, 0], lift: -0.3, fine: 44 }); for (const s of [-1, 1]) { k.add(ball(0.017), { at: [s * 0.045, 0.61, 0.175], lift: -0.95 }); k.add(limb([[s * 0.14, 0.4, 0.04], [s * 0.22, 0.3, 0.16], [s * 0.07, 0.3, 0.29]], 0.045)); k.add(limb([[s * 0.1, 0.07, 0.12], [s * 0.13, 0.16, 0.34], [s * 0.11, 0, 0.44]], 0.05)); } k.add(rod(0.028, 0.032, 0.17), { at: [0, 0.34, 0.31], lift: 0.5 }); flame(k, [0, 0.43, 0.31], 1); };
  const pew = (k) => { k.add(box(2.6, 0.07, 0.42), { at: [0, 0.42, 0], fine: 18 }); k.add(box(2.6, 0.55, 0.06), { at: [0, 0.72, -0.2], rot: [-0.12, 0, 0], fine: 18, lift: -0.04 }); for (const x of [-1.3, 1.3]) k.add(box(0.08, 1, 0.5), { at: [x, 0.5, 0], fine: 20, lift: 0.08 }); };
  await shoot('e-enfant', [[ground], [arcade], [pew, { at: [0.1, 0, -0.75] }], [pew, { at: [0.1, 0, -1.75] }], [child, { turn: 0.2, size: 1.3 }]], { cam: [0.2, 1.15, 4.4], look: [0.02, 0.62, 0], fov: 25, lamp: [0.1, 0.85, 1.1], power: 1.6 });
  const censer = (k) => { k.add(turned([[0.001, 0], [0.2, 0.03], [0.34, 0.2], [0.36, 0.32]], { smooth: true }), { lift: 0.15 }); k.add(ring(0.36, 0.03), { at: [0, 0.33, 0], rot: [Math.PI / 2, 0, 0], lift: 0.4 }); k.add(turned([[0.35, 0], [0.3, 0.14], [0.16, 0.28], [0.08, 0.34], [0.001, 0.46]]), { at: [0, 0.35, 0], lift: 0.1, fine: 30 }); for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8; k.add(box(0.05, 0.11, 0.05), { at: [Math.cos(a) * 0.29, 0.45, Math.sin(a) * 0.29], rot: [0, -a, 0], lift: -0.95 }); } k.add(turned([[0.18, 0], [0.1, 0.05], [0.06, 0.12]], { smooth: false }), { at: [0, -0.1, 0], lift: 0.2 });
    for (const a of [0.5, 2.6, 4.7]) for (let i = 0; i < 9; i++) { const q = i / 9, R = 0.36 * (1 - q); k.add(ring(0.035, 0.011), { at: [Math.cos(a) * R, 0.36 + q * 0.95, Math.sin(a) * R], rot: [0.3, a + (i % 2) * Math.PI / 2, 0], lift: 0.45 }); } k.add(ring(0.09, 0.018), { at: [0, 1.36, 0], lift: 0.5 }); for (const [x, y, r] of [[0.2, 0.2, -0.7], [0.13, 0.1, 0.5], [0.24, 0.28, 0.4]]) k.add(box(0.014, 0.16, 0.02), { at: [x, y, 0.28], rot: [0, 0.6, r], lift: -0.95 }); };
  await shoot('r-encensoir', [[censer]], { cam: [0.3, 1.1, 4.2], look: [0, 0.62, 0], fov: 25, lamp: [-1, 1.7, 1.8], power: 1.35 });
  const psalter = (k) => { k.add(box(0.95, 0.07, 1.25), { at: [0, 0, 0], lift: 0.1, fine: 22 }); k.add(box(0.88, 0.2, 1.17), { at: [0.02, 0.13, 0], lift: 0.35, fine: 60 }); k.add(box(0.95, 0.07, 1.25), { at: [0, 0.27, 0], lift: 0.1, fine: 22 }); k.add(box(0.08, 0.33, 1.25), { at: [-0.47, 0.135, 0], lift: 0.02, fine: 20 }); k.add(ring(0.2, 0.025), { at: [0, 0.31, 0], rot: [Math.PI / 2, 0, 0], lift: 0.5 }); k.add(box(0.05, 0.02, 0.6), { at: [0, 0.315, 0], lift: 0.5 }); k.add(box(0.42, 0.02, 0.05), { at: [0, 0.315, -0.08], lift: 0.5 }); for (const z of [-0.36, 0.36]) { k.add(box(0.2, 0.04, 0.1), { at: [0.42, 0.32, z], lift: 0.45 }); k.add(box(0.04, 0.34, 0.1), { at: [0.5, 0.14, z], lift: 0.45 }); } for (const x of [-0.38, 0.38]) for (const z of [-0.53, 0.53]) k.add(cone(0.05, 0.06, 6), { at: [x, 0.33, z], lift: 0.5 }); for (let i = 0; i < 7; i++) k.add(box(0.1, 0.014, 0.014), { at: [-0.5, 0.06 + (i % 2) * 0.14, -0.5 + i * 0.165], rot: [0, 0.5, 0], lift: 0.5 }); };
  await shoot('r-psautier', [[psalter, { turn: 0.55, tip: 0.25 }]], { cam: [0, 2.7, 3], look: [0, 0.1, 0], fov: 27, lamp: [-0.9, 1.7, 1.2], power: 1.35 });
  return out;
}, only);
for (const [n, d] of Object.entries(made)) await writeFile(`docs/art/${n}.webp`, Buffer.from(d, 'base64'));
console.log(Object.entries(made).map(([n, d]) => `${n} ${Math.round(d.length * 0.75 / 1024)} Ko`).join(' · '));
await b.close();
