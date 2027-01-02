// Effets dessinés par-dessus le plateau : trajectoires, impacts, auras. Une toile 2D, active seulement quand il y a de quoi dessiner.
import { shape } from './icons.js';
import { puff } from './fog.js';

const BONE = '#f1e7d0', INK = '#a5efdb', FIRE = '#ff8b3d', BLOOD = '#ff6079', TAU = Math.PI * 2;
const FLAMES = new Set(['torche', 'feu', 'enflammee', 'deflagration', 'cocktail']);
const STYLE = { ezekiel: 'arcane', seraphine: 'holy', nyra: 'shadow', silas: 'arrow', vesper: 'dark', morrigan: 'brew' };
const COLOR = { fire: FIRE, arcane: INK, holy: '#fff6dc', shadow: '#7fd0bd', arrow: BONE, dark: BLOOD, brew: '#8fe3c4', steel: BONE };
/** Style d'une carte : le feu d'abord, sinon celui de son héros. */
export const styleOf = (K) => (FLAMES.has(K.id) ? 'fire' : STYLE[K.cls] ?? 'steel');
const R = (a, b) => a + Math.random() * (b - a), out = (t) => 1 - (1 - t) ** 3, part = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));

export class Fx {
  constructor(canvas) { this.cv = canvas; this.g = canvas.getContext('2d'); this.live = new Set(); this.calm = matchMedia('(prefers-reduced-motion: reduce)'); this.pace = 1; }
  /** Ajoute un dessin de `ms` millisecondes ; `draw(g, t)` avec t de 0 à 1. */
  #add(ms, draw, delay = 0) {
    if (this.calm.matches || document.hidden) return Promise.resolve();
    return new Promise((done) => { this.live.add({ at: performance.now() + delay, ms: ms * this.pace, draw, done }); if (!this.run) { this.run = true; requestAnimationFrame((n) => this.#frame(n)); } });
  }
  /** Dessin libre, pour les grandes scènes. */
  draw(ms, f, delay = 0) { return this.#add(ms, f, delay); }
  clear() { for (const f of this.live) f.done(); this.live.clear(); }
  #frame(now) {
    const d = Math.min(2, devicePixelRatio || 1), w = Math.round(innerWidth * d), h = Math.round(innerHeight * d), g = this.g;
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; }
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight); g.lineCap = g.lineJoin = 'round';
    for (const f of this.live) {
      const t = (now - f.at) / f.ms;
      if (t < 0) continue;
      if (t >= 1) { this.live.delete(f); f.done(); continue; }
      g.save(); f.draw(g, t); g.restore();
    }
    if (this.live.size) requestAnimationFrame((n) => this.#frame(n)); else { this.run = false; g.clearRect(0, 0, innerWidth, innerHeight); }
  }
  /** Éclats : traits courts qui fusent et retombent. */
  sparks(p, color, n = 14, { s = 1, up = 0, fall = 260, ms = 520, wide = TAU, from = 0, delay = 0 } = {}) {
    const bits = Array.from({ length: n }, () => { const a = from + R(-wide / 2, wide / 2), v = R(70, 230) * s; return { x: Math.cos(a) * v, y: Math.sin(a) * v - up, w: R(1, 2.8), l: R(0.02, 0.06) }; });
    return this.#add(ms, (g, t) => {
      g.strokeStyle = color; g.globalAlpha = 1 - t * t; const k = t * ms / 1000;
      for (const b of bits) { const at = (q) => [p.x + b.x * q, p.y + b.y * q + fall * q * q]; g.lineWidth = b.w * (1 - t * 0.6); g.beginPath(); g.moveTo(...at(Math.max(0, k - b.l))); g.lineTo(...at(k)); g.stroke(); }
    }, delay);
  }
  /** Langues de feu qui montent. */
  flames(p, n = 12, s = 1) {
    const bits = Array.from({ length: n }, () => ({ x: R(-26, 26) * s, d: R(0, 0.35), r: R(5, 12) * s, v: R(45, 95) * s, w: R(-9, 9) }));
    return this.#add(700, (g, t) => { for (const b of bits) { const q = (t - b.d) / 0.65; if (q <= 0 || q >= 1) continue; const x = p.x + b.x + Math.sin(q * 7 + b.w) * 4, y = p.y - b.v * q, r = b.r * (1 - q); g.globalAlpha = 1 - q; for (const [k, c] of [[1, FIRE], [0.5, '#ffe2b0']]) { const z = r * k, w = Math.sin(q * 9 + b.w) * z * 0.5, h = y + r * 0.8 - z * 0.8; g.fillStyle = c; g.beginPath(); g.moveTo(x + w, h - z * 2.6); g.bezierCurveTo(x + w * 0.4, h - z * 1.4, x + z * 1.15, h - z * 0.8, x + z * 0.9, h + z * 0.1); g.bezierCurveTo(x + z * 0.7, h + z, x - z * 0.7, h + z, x - z * 0.9, h + z * 0.1); g.bezierCurveTo(x - z * 1.15, h - z * 0.8, x - z * 0.5, h - z * 1.1, x + w, h - z * 2.6); g.fill(); } } });
  }
  /** Onde au sol. */
  wave(p, color, r = 150, ms = 480) { return this.#add(ms, (g, t) => { g.strokeStyle = color; for (const k of [0, 0.16, 0.3]) { const q = out(Math.max(0, t - k)); g.globalAlpha = (1 - t) * (1 - k * 2); g.lineWidth = 5 * (1 - t) + 1; g.beginPath(); g.ellipse(p.x, p.y, r * q + 1, r * q * 0.46 + 1, 0, 0, TAU); g.stroke(); } }); }
  /** Taille de lame : un croissant qui s'ouvre d'un trait. */
  slash(p, color, s = 1, a = -0.7, delay = 0) {
    return this.#add(230, (g, t) => {
      const L = 62 * s, q = out(Math.min(1, t * 2)), e = out(Math.max(0, t * 2 - 1)), pt = (k, bow) => [-L + 2 * L * k, Math.sin(k * Math.PI) * bow];
      g.translate(p.x, p.y); g.rotate(a); g.fillStyle = color; g.shadowColor = color; g.shadowBlur = 14; g.globalAlpha = 1 - t * t; g.beginPath(); g.moveTo(...pt(e, -18 * s));
      for (let i = 1; i <= 12; i++) g.lineTo(...pt(e + (q - e) * i / 12, -18 * s)); for (let i = 11; i >= 0; i--) g.lineTo(...pt(e + (q - e) * i / 12, -6 * s)); g.fill();
    }, delay);
  }
  /** Trois griffures, pour les ennemis. */
  claws(p, s = 1) { for (let i = 0; i < 3; i++) this.slash({ x: p.x + (i - 1) * 15 * s, y: p.y + (i - 1) * 5 * s }, BLOOD, 0.62 * s, 1.15, i * 35); }
  bolt(a, b, color = INK, ms = 280) {
    let path = null, last = -1;
    return this.#add(ms, (g, t) => {
      const beat = Math.floor(t * 6);
      if (beat !== last) { last = beat; const n = 9, dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, w = Math.min(26, len * 0.1); path = Array.from({ length: n + 1 }, (_, i) => { const k = i / n, j = i && i < n ? R(-w, w) : 0; return [a.x + dx * k - dy / len * j, a.y + dy * k + dx / len * j]; }); }
      g.globalAlpha = 1 - t * 0.7;
      for (const [w, c] of [[20, `${color}22`], [12, `${color}44`], [6, color], [2.4, '#ffffff']]) { g.strokeStyle = c; g.lineWidth = w * (1 - t * 0.5); g.beginPath(); path.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.stroke(); }
    });
  }
  /** Trait qui file en ligne droite. */
  arrow(a, b, color = BONE) {
    const d = Math.hypot(b.x - a.x, b.y - a.y), r = Math.atan2(b.y - a.y, b.x - a.x);
    return this.#add(120 + d * 0.22, (g, t) => { const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, l = Math.min(d * t, 90), tail = g.createLinearGradient(-l, 0, 0, 0); tail.addColorStop(0, '#f1e7d000'); tail.addColorStop(1, color); g.translate(x, y); g.rotate(r); g.strokeStyle = tail; g.lineWidth = 3; g.beginPath(); g.moveTo(-l, 0); g.lineTo(0, 0); g.stroke(); g.fillStyle = color; g.beginPath(); g.moveTo(11, 0); g.lineTo(-5, -5); g.lineTo(-2, 0); g.lineTo(-5, 5); g.fill(); });
  }
  /** Boule à traîne ; `arc` la fait voler en cloche. */
  orb(a, b, color, { arc = 0, r = 11, ms } = {}) {
    const d = Math.hypot(b.x - a.x, b.y - a.y), at = (t) => [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * arc];
    return this.#add(ms ?? 170 + d * 0.3, (g, t) => { g.fillStyle = color; g.shadowColor = color; g.shadowBlur = 20; for (let i = 9; i >= 0; i--) { const q = t - i * 0.035; if (q < 0) continue; const [x, y] = at(q); g.globalAlpha = (1 - i / 10) * 0.8; g.beginPath(); g.arc(x + (i ? R(-2, 2) : 0), y + (i ? R(-2, 2) : 0), r * (1 - i / 11), 0, TAU); g.fill(); } const [x, y] = at(t); g.globalAlpha = 1; g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(x, y, r * 0.45, 0, TAU); g.fill(); });
  }
  /** Colonne de lumière. */
  pillar(p, color, h = 210, ms = 620) { return this.#add(ms, (g, t) => { const w = 34 * Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.5) * (1 - t * 0.5), c = g.createLinearGradient(0, p.y - h, 0, p.y); c.addColorStop(0, '#fff6dc00'); c.addColorStop(1, color); g.globalAlpha = 0.6 * (1 - t); g.fillStyle = c; g.beginPath(); g.moveTo(p.x - w * 0.5, p.y - h); g.lineTo(p.x + w * 0.5, p.y - h); g.lineTo(p.x + w, p.y); g.ellipse(p.x, p.y, w, w * 0.4, 0, 0, Math.PI); g.fill(); }); }
  /** Fumée qui gonfle, roule et monte. */
  smoke(p, color, s = 1) { const b = Array.from({ length: 13 }, (_, i) => ({ a: R(0, TAU), d: R(6, 50) * s, r: R(24, 46) * s, v: R(-1, 1), i, l: R(0, 0.16) })); return this.#add(1150, (g, t) => { for (const k of b) { const q = (t - k.l) / (1 - k.l); if (q <= 0) continue; const e = out(q), z = k.r * (0.35 + e * 0.95); g.save(); g.globalAlpha = Math.min(1, q * 7) * (1 - q) ** 1.3 * 0.95; g.translate(p.x + Math.cos(k.a) * k.d * e, p.y + Math.sin(k.a) * k.d * 0.55 * e - 46 * s * q); g.rotate(k.v * q * 0.9); g.drawImage(puff(color, k.i), -z, -z, z * 2, z * 2); g.restore(); } }); }
  /** Le dessin d'une icône, gravé dans l'air au-dessus de quelqu'un. */
  sigil(p, name, color, s = 1) { const path = new Path2D(shape(name)); return this.#add(720, (g, t) => { const k = (0.55 + 0.45 * out(Math.min(1, t * 3))) * 2.9 * s; g.translate(p.x, p.y - 26 * out(t)); g.scale(k, k); g.translate(-12, -12); g.globalAlpha = t < 0.6 ? 1 : (1 - t) / 0.4; g.shadowColor = color; g.shadowBlur = 18; for (const [w, c] of [[4, '#0b0a0d'], [1.5, color]]) { g.strokeStyle = c; g.lineWidth = w; g.stroke(path); } }); }
  motes(p, color, n = 14, s = 1) { const b = Array.from({ length: n }, () => ({ x: R(-30, 30) * s, y: R(-10, 30) * s, d: R(0, 0.4), r: R(1.5, 3.6) })); return this.#add(900, (g, t) => { g.fillStyle = color; g.shadowColor = color; g.shadowBlur = 9; for (const k of b) { const q = (t - k.d) / 0.6; if (q <= 0 || q >= 1) continue; g.globalAlpha = Math.sin(q * Math.PI); g.beginPath(); g.arc(p.x + k.x + Math.sin(q * 5 + k.x) * 5, p.y + k.y - 75 * s * q, k.r, 0, TAU); g.fill(); } }); }

  // --- Grandes cartes
  /** Lance de lumière tombée de la voûte jusqu'au sol. */
  beam(p, color, ms = 900, delay = 0) { return this.#add(ms, (g, t) => { const q = Math.min(1, t * 7), w = 30 * (1 - t) ** 0.6, y = p.y * q; for (const [k, c, o] of [[2.4, color, 0.3], [1, color, 0.85], [0.4, '#fffdf4', 1]]) { g.globalAlpha = o * (1 - t); g.fillStyle = c; g.fillRect(p.x - w * k / 2, 0, w * k, y); } if (q === 1) { g.globalAlpha = 1 - t; g.strokeStyle = color; g.lineWidth = 4 * (1 - t) + 1; g.beginPath(); g.ellipse(p.x, p.y, 95 * out(t), 42 * out(t), 0, 0, TAU); g.stroke(); } }, delay); }
  /** Un trait de lame d'un bord à l'autre de l'écran. */
  cut(p, color, a = 0, delay = 0) { const L = Math.hypot(innerWidth, innerHeight); return this.#add(420, (g, t) => { const q = out(Math.min(1, t * 4)), w = 9 * (1 - t) ** 2; g.translate(p.x, p.y); g.rotate(a); g.globalAlpha = 1 - t * t; for (const [k, c] of [[2.6, `${color}44`], [1, color]]) { g.fillStyle = c; g.beginPath(); g.moveTo(-L, 0); g.lineTo(-L + L * q, -w * k); g.lineTo(-L + 2 * L * q, 0); g.lineTo(-L + L * q, w * k); g.fill(); } }, delay); }
  /** Le dallage se fend. */
  cracks(p, color, r = 120) { const arms = Array.from({ length: 9 }, (_, i) => { let a = (i / 9) * TAU + R(-0.25, 0.25); const q = [[0, 0]]; let d = 0; const end = r * R(0.55, 1); while (d < end) { d += end / 5; a += R(-0.3, 0.3); q.push([Math.cos(a) * d, Math.sin(a) * d * 0.48]); } return q; }); return this.#add(1000, (g, t) => { const n = out(Math.min(1, t * 6)) * 5; g.translate(p.x, p.y); g.globalAlpha = 1 - part(t, 0.5, 1); for (const [w, c] of [[7, '#0b0a0d'], [2.2, color]]) { g.strokeStyle = c; for (const q of arms) { g.lineWidth = w * (1 - t * 0.5); g.beginPath(); q.forEach((k, i) => { if (i <= n) g.lineTo(...k); }); g.stroke(); } } }); }
  /** Mâchoires de piège qui claquent. */
  jaws(p, s = 1) { return this.#add(620, (g, t) => { const shut = Math.min(1, t * 6) ** 2, r = 34 * s; g.translate(p.x, p.y - 6 * s); g.globalAlpha = 1 - part(t, 0.6, 1); g.strokeStyle = BONE; g.fillStyle = '#0b0a0d'; g.lineWidth = 2.4 * s; for (const d of [-1, 1]) { g.save(); g.rotate(d * (1 - shut) * 1.25); g.beginPath(); g.moveTo(-r, 0); for (let i = 0; i <= 10; i++) { const a = Math.PI - (i / 10) * Math.PI, k = i % 2 ? 0.72 : 1; g.lineTo(Math.cos(a) * r * k + d * 3, -Math.sin(a) * r * k * 1.15); } g.stroke(); g.restore(); } }); }

  // --- Le lit du soleil
  /** Il fait jour : de grands rayons balaient tout l'écran depuis le soleil. */
  daybreak(p, ms = 2200) { const L = Math.hypot(innerWidth, innerHeight), b = Array.from({ length: 64 }, (_, i) => ({ a: (i / 64) * TAU + R(-0.03, 0.03), w: R(0.006, 0.028), l: R(0.35, 1) })); return this.#add(ms, (g, t) => { const q = out(Math.min(1, t * 2.2)), end = 1 - part(t, 0.55, 1); g.translate(p.x, p.y); for (const [c, k, o] of [[FIRE, 1, 0.5], ['#fff1d6', 0.6, 0.75]]) { g.fillStyle = c; g.globalAlpha = o * end; g.beginPath(); for (const r of b) { const a = r.a + t * 0.25 * k; g.moveTo(Math.cos(a - r.w) * 26, Math.sin(a - r.w) * 26); g.lineTo(Math.cos(a) * L * r.l * q * k, Math.sin(a) * L * r.l * q * k); g.lineTo(Math.cos(a + r.w) * 26, Math.sin(a + r.w) * 26); } g.fill(); } }); }
  /** Une paupière de fer se ferme sur l'écran, puis se rouvre à peine. */
  lid() { const W = innerWidth, H = innerHeight; return this.#add(1500, (g, t) => { const q = t < 0.34 ? (t / 0.34) ** 2 : 1 - out(part(t, 0.5, 1)); for (const d of [-1, 1]) { g.save(); g.translate(W / 2, d < 0 ? 0 : H); g.scale(1, -d); const h = H * 0.56 * q; g.fillStyle = '#100d11'; g.beginPath(); g.moveTo(-W, -10); g.lineTo(W, -10); g.lineTo(W, h * 0.8); g.quadraticCurveTo(0, h * 1.2, -W, h * 0.8); g.fill(); g.strokeStyle = BONE; g.lineWidth = 3; g.globalAlpha = 0.9 * q; g.beginPath(); g.moveTo(W, h * 0.8); g.quadraticCurveTo(0, h * 1.2, -W, h * 0.8); g.stroke(); g.lineWidth = 1; for (let i = 1; i < 16; i++) { g.globalAlpha = 0.28 * q; g.beginPath(); g.moveTo(W, h * 0.8 - i * 13); g.quadraticCurveTo(0, h * 1.2 - i * 13, -W, h * 0.8 - i * 13); g.stroke(); } g.globalAlpha = 0.8 * q; g.fillStyle = BONE; for (let i = -9; i <= 9; i++) { const x = (i / 9) * W * 0.5; g.beginPath(); g.arc(x, h * (1 - 0.8 * (x / W) ** 2) - 20, 3.2, 0, TAU); g.fill(); } g.restore(); } }); }

  // --- Moments de la partie
  /** Un voile coloré qui s'éteint aussitôt. */
  flash(color, k = 0.4, ms = 380) { return this.#add(ms, (g, t) => { g.globalAlpha = k * (1 - t) ** 2; g.fillStyle = color; g.fillRect(0, 0, innerWidth, innerHeight); }); }
  /** Les bords de l'écran se referment, puis lâchent. */
  choke(color = BLOOD, ms = 1100, k = 0.75) { const W = innerWidth, H = innerHeight, r = Math.hypot(W, H) / 2, n = Array.from({ length: 84 }, (_, i) => ({ a: (i / 84) * TAU, l: R(0.12, 0.42), w: R(0.006, 0.02) })); return this.#add(ms, (g, t) => { const q = Math.sin(Math.min(1, t * 2.4) * Math.PI / 2) * (1 - part(t, 0.4, 1)), c = g.createRadialGradient(W / 2, H / 2, r * (1 - 0.6 * q), W / 2, H / 2, r); c.addColorStop(0, `${color}00`); c.addColorStop(1, color); g.globalAlpha = k * q; g.fillStyle = c; g.fillRect(0, 0, W, H); g.globalAlpha = 0.9 * q; g.translate(W / 2, H / 2); g.scale(W / r / 1.9, H / r / 1.9); g.fillStyle = '#0b0a0d'; g.beginPath(); for (const s of n) { g.moveTo(Math.cos(s.a - s.w * 2) * r * 1.1, Math.sin(s.a - s.w * 2) * r * 1.1); g.lineTo(Math.cos(s.a) * r * (1.05 - s.l * q), Math.sin(s.a) * r * (1.05 - s.l * q)); g.lineTo(Math.cos(s.a + s.w * 2) * r * 1.1, Math.sin(s.a + s.w * 2) * r * 1.1); } g.fill(); }); }

  // --- Gestes
  /** La traînée d'une arme : le ruban que sa lame vient de balayer. `tip()` et `mid()` donnent sa pointe et son milieu. */
  trail(tip, mid, color, ms = 110, s = 1) {
    const pts = [], life = 150, all = ms + life;
    return this.#add(all, (g, t) => {
      const now = t * all; if (now <= ms * 1.25) pts.push({ a: tip(), b: mid(), at: now });
      const live = pts.filter((p) => now - p.at < life); if (live.length < 2) return;
      const mix = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }), edge = (k, l, first) => { const q = l.map((p) => p[k]); if (first) g.moveTo(q[0].x, q[0].y); else g.lineTo(q[0].x, q[0].y); for (let i = 1; i < q.length - 1; i++) { const m = mix(q[i], q[i + 1]); g.quadraticCurveTo(q[i].x, q[i].y, m.x, m.y); } g.lineTo(q.at(-1).x, q.at(-1).y); };
      const o = live[0], n = live.at(-1), sh = g.createLinearGradient(o.a.x, o.a.y, n.a.x + 0.01, n.a.y); sh.addColorStop(0, `${color}00`); sh.addColorStop(1, color);
      g.globalAlpha = Math.min(1, (all - now) / life) * 0.85; g.fillStyle = sh; g.shadowColor = color; g.shadowBlur = 12 * s; g.beginPath(); edge('a', live, true); edge('b', [...live].reverse(), false); g.fill();
      g.shadowBlur = 0; g.strokeStyle = sh; g.lineWidth = 3 * s; g.globalAlpha = Math.min(1, (all - now) / life); g.beginPath(); edge('a', live, true); g.stroke();
    });
  }
  /** L'instant du choc : une étoile d'encre, blanche, brève, tirée dans le sens du coup. */
  burst(p, color, a = 0, s = 1) {
    const n = 11, arms = Array.from({ length: n * 2 }, (_, i) => ({ a: (i / (n * 2)) * TAU + R(-0.08, 0.08), r: i % 2 ? R(9, 15) : R(30, 62) * (1 + 0.9 * Math.max(0, Math.cos((i / (n * 2)) * TAU))) }));
    return this.#add(190, (g, t) => { const q = out(Math.min(1, t * 3.2)), e = part(t, 0.45, 1); g.translate(p.x, p.y); g.rotate(a); g.globalAlpha = 1 - e * e; for (const [k, c] of [[1.16, '#0b0a0d'], [1, color], [0.62, '#fffdf4']]) { g.fillStyle = c; g.beginPath(); arms.forEach((m, i) => { const r = m.r * s * k * (i % 2 ? q * (1 - e) : q); g[i ? 'lineTo' : 'moveTo'](Math.cos(m.a) * r, Math.sin(m.a) * r); }); g.closePath(); g.fill(); } });
  }
  /** Un peu de poussière sous le socle. */
  dust(p, s = 1, n = 5) { const b = Array.from({ length: n }, () => ({ x: R(-22, 22) * s, v: R(-16, 16) * s, r: R(6, 13) * s, i: Math.floor(R(0, 9)) })); return this.#add(520, (g, t) => { const q = out(t); for (const k of b) { const z = k.r * (0.5 + q); g.globalAlpha = 0.42 * (1 - t); g.drawImage(puff('#8d8470', k.i), p.x + k.x + k.v * q - z, p.y - 8 * s * q - z, z * 2, z * 1.5); } }); }

  // --- Attaques des ennemis
  /** Un tireur ajuste : le trait se tend et tremble avant de partir. */
  aim(a, b) { return this.#add(260, (g, t) => { const q = out(Math.min(1, t * 1.6)); g.strokeStyle = BLOOD; g.globalAlpha = 0.35 + 0.5 * Math.abs(Math.sin(t * 16)); g.lineWidth = 1.6; g.setLineDash([9, 7]); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(a.x + (b.x - a.x) * q, a.y + (b.y - a.y) * q); g.stroke(); g.setLineDash([]); g.globalAlpha = t; g.lineWidth = 2; g.beginPath(); g.arc(b.x, b.y, 34 - 20 * t, 0, TAU); g.stroke(); }); }
  /** Une chaîne part, croche, et se tend. */
  chain(a, b, s = 1) { return this.#add(360, (g, t) => { const q = out(Math.min(1, t * 2.2)), n = 14, sag = 26 * s * (1 - q); g.strokeStyle = BLOOD; g.fillStyle = '#0b0a0d'; g.lineWidth = 2.2 * s; g.globalAlpha = 1 - part(t, 0.8, 1); for (let i = 0; i <= n * q; i++) { const k = i / n; g.beginPath(); g.ellipse(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k + Math.sin(k * Math.PI) * sag, (i % 2 ? 6 : 3.5) * s, 3.6 * s, Math.atan2(b.y - a.y, b.x - a.x), 0, TAU); g.stroke(); } const x = a.x + (b.x - a.x) * q, y = a.y + (b.y - a.y) * q; g.beginPath(); g.arc(x, y, 11 * s, -0.4, Math.PI * 1.2); g.lineWidth = 4 * s; g.stroke(); }); }
  /** Coup de masse : une entaille verticale, l'onde et la poussière. */
  crush(p, foot, s = 1) { this.slash({ x: p.x, y: p.y - 10 * s }, BLOOD, 1.3 * s, 1.5); this.wave(foot, BONE, 120 * s, 420); this.sparks(foot, '#a99c80', 16, { s: 0.9 * s, up: 150, wide: Math.PI, from: -Math.PI / 2 }); }
  /** Le trousseau de la Concierge s'abat : la clé tombe, puis frappe le sol. */
  async keyfall(p, s = 1, delay = 0) {
    const path = new Path2D(shape('key'));
    await this.#add(230, (g, t) => { const q = t * t, k = (5.2 - 1.6 * q) * s; g.translate(p.x, p.y - 210 * s * (1 - q)); g.rotate(0.9 - 0.2 * q); g.scale(k, k); g.translate(-20, -20); g.globalAlpha = Math.min(1, t * 3); g.shadowColor = BLOOD; g.shadowBlur = 16; for (const [w, c] of [[4.4, '#0b0a0d'], [1.8, BONE]]) { g.strokeStyle = c; g.lineWidth = w; g.stroke(path); } }, delay);
    this.wave(p, BLOOD, 95 * s, 420); this.sparks(p, BONE, 12, { s: 0.9 * s, up: 130, wide: Math.PI, from: -Math.PI / 2 });
  }
  /** Ce qui vit dans le noir ouvre les yeux. */
  eyes(p, s = 1, color = BLOOD) { return this.#add(520, (g, t) => { const o = Math.sin(t * Math.PI); g.fillStyle = color; g.shadowColor = color; g.shadowBlur = 16; for (const d of [-1, 1]) { g.beginPath(); g.ellipse(p.x + d * 11 * s, p.y - 26 * s, 6.5 * s, 4 * s * o + 0.2, d * 0.25, 0, TAU); g.fill(); } }); }

  /** Ce qui part du lanceur. `a`, `b` : torse du lanceur et de la cible ; `near` : au contact. */
  async cast(K, { a, b, foot, near, s, boost }) {
    const st = styleOf(K), c = boost ? FIRE : COLOR[st];
    if (boost) this.flames(foot, 16, 1.2 * s);
    if (!b) { // sans cible : l'effet vient du héros lui-même
      this.sigil({ x: a.x, y: a.y - 40 * s }, K.art, c, s);
      if (/ennemis|plateau|noir cette/.test(K.text)) { if (st === 'shadow') this.smoke(a, c, 1.5 * s); this.wave(foot, c, 190 * s); } else if (st === 'holy') this.pillar(foot, c); else if (st === 'shadow') this.smoke(a, c, s); else if (st === 'dark') this.motes(a, c, 16, s);
      return this.#add(200, () => {});
    }
    if (K.to.kind !== 'foe') { if (st === 'brew') await this.orb(a, b, c, { arc: 90 * s }); else if (!near) await this.orb(a, b, c, { r: 8 }); if (st === 'holy') this.pillar({ x: b.x, y: b.y + 26 * s }, c); this.sigil({ x: b.x, y: b.y - 30 * s }, K.art, c, s); return; }
    if (near && ['steel', 'shadow', 'arrow'].includes(st)) { if (boost) this.slash(b, c, s * 1.35); return; } // la lame a déjà laissé sa traînée
    if (st === 'arcane') return this.bolt(a, b, c);
    if (st === 'arrow' || st === 'steel') return this.arrow(a, b, c);
    if (st === 'brew' || K.id === 'cocktail') return this.orb(a, b, c, { arc: 90 * s, r: 9 });
    return this.orb(a, b, c, { r: boost ? 15 : 11 });
  }
  /** Ce que fait un coup en arrivant. */
  impact(st, p, n, s = 1) {
    if (st === 'claw') this.claws(p, s); else if (st === 'bite') this.smoke(p, BLOOD, 0.6 * s); else if (st === 'crush') this.wave({ x: p.x, y: p.y + 30 * s }, BLOOD, 80 * s, 320); else if (st === 'fire') { this.smoke({ x: p.x, y: p.y - 14 * s }, '#8d8470', 0.75 * s); this.flames({ x: p.x, y: p.y + 18 * s }, 14, s); } else if (st === 'dark' || st === 'shadow') this.smoke(p, COLOR[st], 0.7 * s); else if (st === 'brew') this.wave({ x: p.x, y: p.y + 30 * s }, COLOR.brew, 70 * s, 360);
    this.sparks(p, ['claw', 'crush', 'bite', 'quarrel'].includes(st) ? BLOOD : COLOR[st] ?? BONE, Math.min(26, 7 + n * 2), { s: s * Math.min(1.5, 0.75 + n * 0.06), up: 60 });
  }
}
