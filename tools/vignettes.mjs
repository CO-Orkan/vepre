// Grave les illustrations de l'étage 3 à partir des figurines du code, en attendant de vrais dessins.
// Usage : npm start, puis node tools/vignettes.mjs [nom…]. Écrit docs/art/*.webp. Ne remplace que les images listées ici.
import { chromium } from 'playwright-core';
import { writeFile } from 'node:fs/promises';
const only = process.argv.slice(2), b = await chromium.launch({ channel: 'msedge', args: ['--ignore-gpu-blocklist', '--mute-audio'] }), p = await b.newPage({ viewport: { width: 900, height: 700 } });
p.on('pageerror', (e) => console.log('ERREUR', e.message));
await p.goto('http://localhost:3000/'); await p.waitForFunction(() => window.vepre?.stage); await p.waitForTimeout(1200);
const made = await p.evaluate(async (only) => {
  const url = (n) => performance.getEntriesByType('resource').map((r) => r.name).find((u) => u.includes(n)); // la même copie des modules que le jeu
  const THREE = await import(url('/vendor/three.js')), { scratch, shared } = await import(url('/js/ink.js')), { workshop: W } = await import(url('/js/sculpt.js')), TAU = Math.PI * 2;
  const { ball, rod, cone, box, ring, turned, limb, point, flame, FIGURES, PROPS, FLAME } = W, { stage } = window.vepre, out = {};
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
  const hung = (k) => { for (const [x, y, n] of [[-2.2, 2.5, 9], [-0.9, 3.1, 6], [1.1, 2.9, 7], [2.3, 2.3, 11]]) { for (let i = 0; i < n + 6; i++) k.add(ring(0.07, 0.02), { at: [x, y + 0.2 + i * 0.12, -2.2], rot: [0, (i % 2) * Math.PI / 2, 0], lift: 0.3 }); k.add(box(0.62, 0.2, 0.34), { at: [x, y + 0.05, -2.2], lift: 0.1, fine: 16 }); k.add(box(0.28, 0.24, 0.26), { at: [x, y - 0.16, -2.2], fine: 16 }); k.add(box(0.46, 0.12, 0.34), { at: [x, y - 0.34, -2.2], fine: 16, lift: 0.08 }); } for (const x of [-3, 3]) k.add(rod(0.5, 0.42, 5, 16), { at: [x, 2.4, -2.9], fine: 12, lift: -0.2 }); };
  const gutter = (x0, z0, n, side) => (k) => { for (let i = 0; i < n; i++) k.add(box(side ? 1 : 0.34, 0.03, side ? 0.34 : 1), { at: [x0 + (side ? i : 0), 0.005, z0 - (side ? 0 : i)], kind: FLAME }); };
  for (const [n, top, half] of [['coulee', 1.14, 0.62], ['forgeur', 2.05, 0.85], ['aveugle', 1.1, 0.64], ['chainier', 1.35, 0.55], ['mineur', 1, 0.5], ['allumeur', 2.75, 0.75], ['enclume', 1.02, 0.66], ['fourneau', 1.35, 0.5], ['creuset', 0.86, 0.72], ['reverbere', 1.95, 0.4], ['eteint', 1.95, 0.4]]) {
    const h = 620, w = Math.round(Math.min(620, (h * half * 2.35) / top)), d = top * 2.9;
    await shoot(`f-${n}`, [[FIGURES[n] ?? PROPS[n], { turn: -0.28 }]], { cam: [0, top * 0.78, d], look: [0, top * 0.5, 0], fov: 2 * Math.atan((top * 0.56) / d) * 180 / Math.PI, w, h, lamp: [-1.9, top + 0.3, 1.1], flat: false });
  }
  await shoot('x-forge', [[ground], [hung], [gutter(-0.1, 1.4, 5)], [P('creuset'), { at: [1.35, 0, 0.2], size: 1.5 }], [P('enclume'), { at: [-1.4, 0, 0.4], size: 1.25, turn: 0.5 }]], { cam: [0, 1.7, 6.6], look: [0, 1.5, 0], fov: 32, lamp: [0.5, 1.4, 1.5], power: 1.8 });
  await shoot('x-allumeur', [[ground], [hung], [F('allumeur'), { turn: -0.2, size: 1.1 }], [P('reverbere'), { at: [-1.25, 0, 0.3], size: 1.05 }], [P('eteint'), { at: [1.35, 0, -0.5], size: 1.05 }]], { cam: [0, 1.4, 6.4], look: [0, 1.42, 0], fov: 29, lamp: [-0.9, 1.9, 1.5], power: 1.7 });
  const stall = (k) => { k.add(box(2.5, 0.04, 1.2), { at: [0, 0.03, 0.7], fine: 40, lift: -0.1 }); k.add(turned([[0.62, 0], [0.55, 0.3], [0.36, 0.75], [0.24, 0.95]], { folds: 0.12, count: 9 }), { at: [0, 0, -0.35], lift: -0.1, fine: 18 }); k.add(turned([[0.2, 0], [0.25, 0.14], [0.2, 0.36], [0.001, 0.48]], { folds: 0.06, count: 6 }), { at: [0, 0.9, -0.33], rot: [0.14, 0, 0], lift: -0.05, fine: 30 }); k.add(box(0.26, 0.06, 0.05), { at: [0, 1.12, -0.07], lift: -0.95 }); for (const s of [-1, 1]) { k.add(ball(0.022), { at: [s * 0.06, 1.12, -0.035], lift: 0.95 }); k.add(limb([[s * 0.34, 0.75, -0.3], [s * 0.48, 0.52, 0.05], [s * 0.14, 0.52, 0.3]], 0.085)); }
    for (let i = 0; i < 5; i++) k.add(box(0.15, 0.01, 0.22), { at: [-0.14 + i * 0.07, 0.6 + Math.abs(i - 2) * -0.012, 0.36], rot: [-0.9, 0, (2 - i) * 0.2], lift: 0.5 }); k.add(rod(0.1, 0.12, 0.16), { at: [-0.9, 0.12, 0.7], lift: 0.2 }); k.add(ring(0.13, 0.02), { at: [-0.45, 0.06, 0.95], rot: [Math.PI / 2, 0, 0], lift: 0.5 }); k.add(box(0.3, 0.1, 0.22), { at: [0.5, 0.1, 0.8], rot: [0, 0.4, 0], lift: 0.3 }); k.add(ball(0.12), { at: [0.95, 0.15, 0.55], lift: 0.3 }); for (const s of [-1, 1]) k.add(ball(0.03), { at: [0.95 + s * 0.045, 0.17, 0.655], lift: -0.95 }); k.add(limb([[-0.2, 0.07, 1.05], [0, 0.07, 1], [0.2, 0.07, 1.1]], 0.02), { lift: 0.5 }); };
  await shoot('e-marchand', [[ground], [stall], [P('taper'), { at: [-1.25, 0, 0.6], size: 1.2 }]], { cam: [0.2, 1.8, 5.2], look: [0, 0.62, 0.1], fov: 26, lamp: [-0.9, 1.5, 1.9], power: 1.6 });
  const blades = (k) => { for (const [x, r] of [[-0.14, 0.16], [0.1, -0.1]]) { k.add(box(0.07, 0.75, 0.02), { at: [x, 0.95, 0.02], rot: [0, 0, r], lift: 0.5 }); k.add(box(0.24, 0.04, 0.05), { at: [x - r * 0.4, 1.33, 0.02], rot: [0, 0, r], lift: 0.3 }); k.add(rod(0.025, 0.025, 0.2, 8), { at: [x - r * 0.53, 1.45, 0.02], rot: [0, 0, r], lift: 0.1 }); } };
  await shoot('e-creuset', [[ground], [hung], [P('creuset'), { size: 1.7 }], [blades, { size: 1.15 }], [gutter(0, 2.6, 2)]], { cam: [0, 1.9, 5], look: [0, 0.85, 0], fov: 26, lamp: [0, 1.7, 1.3], power: 1.6 });
  const bell = (k) => { k.add(turned([[0.001, 0.02], [0.5, 0], [0.47, 0.1], [0.33, 0.34], [0.27, 0.66], [0.12, 0.8], [0.001, 0.82]]), { at: [0, 2.1, 0], lift: 0.05, fine: 15 }); k.add(ring(0.48, 0.035), { at: [0, 2.13, 0], rot: [Math.PI / 2, 0, 0], lift: 0.3 }); k.add(ball(0.09), { at: [0, 2.03, 0], lift: 0.2 }); k.add(limb([[0, 2, 0], [0.03, 1.4, 0.05], [0, 0.75, 0.05]], 0.028), { lift: 0.3 }); k.add(ball(0.06), { at: [0, 0.74, 0.05], lift: 0.4 });
    for (const s of [-1, 1]) { k.add(box(0.75, 0.08, 1.5), { at: [s * 1.25, 0.34, -0.2], lift: 0.12, fine: 30 }); k.add(box(0.5, 0.12, 0.3), { at: [s * 1.25, 0.43, -0.75], lift: 0.45 }); for (const z of [-0.85, 0.45]) for (const d of [-0.33, 0.33]) k.add(box(0.06, 0.34, 0.06), { at: [s * 1.25 + d, 0.17, z], fine: 24 }); for (const d of [-0.1, 0.1]) k.add(ball(0.09), { at: [s * 1.05 + d, 0.06, 0.95], scale: [0.7, 0.7, 1.5], lift: 0.25 }); } };
  await shoot('e-cloche', [[ground], [bell], [P('taper'), { at: [0.5, 0, 0.8], size: 1.1 }]], { cam: [0.1, 1.6, 6.2], look: [0, 1.35, 0], fov: 27, lamp: [0.5, 1.4, 1.9], power: 1.7 });
  const maul = (k) => { k.add(rod(0.05, 0.06, 1.5, 12), { at: [0, 0, 0], fine: 30, lift: -0.05 }); k.add(box(0.95, 0.42, 0.42), { at: [0, 0.78, 0], lift: 0.15, fine: 20 }); for (const s of [-1, 1]) k.add(box(0.1, 0.5, 0.5), { at: [s * 0.46, 0.78, 0], lift: 0.4, fine: 26 }); k.add(box(0.1, 0.05, 0.1), { at: [0, 1.01, 0], lift: 0.5 }); for (let i = 0; i < 7; i++) k.add(ring(0.065, 0.014), { at: [0, -0.7 + i * 0.05, 0], rot: [Math.PI / 2, 0.2, 0], lift: 0.4 }); k.add(limb([[-0.3, 0.9, 0.22], [-0.12, 0.72, 0.225], [0.08, 0.82, 0.225], [0.3, 0.64, 0.22]], 0.016), { kind: FLAME }); };
  await shoot('r-marteau', [[maul, { roll: 0.6, turn: -0.35 }]], { cam: [0, 0.5, 4.8], look: [-0.12, 0.2, 0], fov: 25, lamp: [-1, 1.7, 1.8], power: 1.35 });
  const shard = (k) => { k.add(ball(0.42, 5, 3), { at: [0, 0.5, 0], rot: [0.3, 0.4, 0.2], scale: [0.8, 1.35, 0.7], kind: FLAME }); k.add(ball(0.2, 4, 3), { at: [0.3, 0.2, 0.1], rot: [1, 0.4, 0.6], scale: [0.7, 1.2, 0.7], kind: FLAME }); for (const a of [0.3, 1.7, 2.9, 4.2, 5.3]) k.add(limb([[Math.cos(a) * 0.2, -0.16, Math.sin(a) * 0.2], [Math.cos(a) * 0.44, 0.12, Math.sin(a) * 0.4], [Math.cos(a) * 0.36, 0.5, Math.sin(a) * 0.3]], 0.035, (t) => 1.2 - t * 0.7), { lift: 0.3 }); k.add(rod(0.2, 0.28, 0.1, 16), { at: [0, -0.18, 0], lift: 0.1 }); };
  await shoot('r-soleil', [[shard]], { cam: [0.3, 1, 4], look: [0.02, 0.45, 0], fov: 25, lamp: [-1, 1.5, 1.8], power: 1.3 });
  return out;
}, only);
for (const [n, d] of Object.entries(made)) await writeFile(`docs/art/${n}.webp`, Buffer.from(d, 'base64'));
console.log(Object.entries(made).map(([n, d]) => `${n} ${Math.round(d.length * 0.75 / 1024)} Ko`).join(' · '));
await b.close();
