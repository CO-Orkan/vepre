// L'horizon : l'affiche de l'accueil, et le lever du soleil à la fin de L'Aube. Une toile 2D, sans rapport avec le plateau.
const BONE = '#f1e7d0', FIRE = '#ff8b3d', BLACK = '#0b0a0d', INK = '#58b09c', TAU = Math.PI * 2;
const calm = matchMedia('(prefers-reduced-motion: reduce)'), clamp = (t) => Math.max(0, Math.min(1, t)), smooth = (t) => t * t * (3 - 2 * t);
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
/** Hasard à graine : le même écran donne toujours la même ville. */
const dice = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const pictures = new Map();
const picture = (name) => { if (!pictures.has(name)) pictures.set(name, new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = new URL(`../art/${name}.webp`, import.meta.url); })); return pictures.get(name); };

/** Roue de rayons taillés au burin. */
function wheel(L, r, n, seed, color, reach) {
  const c = sheet(L * 2, L * 2), g = c.getContext('2d'), rnd = dice(seed), fade = g.createRadialGradient(0, 0, r, 0, 0, L); g.translate(L, L);
  fade.addColorStop(0, color); fade.addColorStop(0.35, `${color}aa`); fade.addColorStop(1, `${color}00`); g.fillStyle = fade; g.beginPath();
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU + (rnd() - 0.5) * 0.02, w = (0.16 + rnd() * 0.5) / n * 3, l = r + (L - r) * (i % 2 ? 0.28 + rnd() * 0.3 : reach * (0.6 + rnd() * 0.4)); g.moveTo(Math.cos(a - w) * r, Math.sin(a - w) * r); g.lineTo(Math.cos(a) * l, Math.sin(a) * l); g.lineTo(Math.cos(a + w) * r, Math.sin(a + w) * r); }
  g.fill(); return c;
}
/** Le disque : des tailles horizontales, plus serrées vers le bas, et les trous laissés par les lanternes. */
function disk(R) {
  const c = sheet(R * 2 + 8, R * 2 + 8), g = c.getContext('2d'), rnd = dice(41); g.translate(R + 4, R + 4);
  const body = g.createRadialGradient(-R * 0.15, -R * 0.35, R * 0.1, 0, 0, R); body.addColorStop(0, '#fff3d8'); body.addColorStop(0.45, '#ffc07f'); body.addColorStop(1, FIRE);
  g.fillStyle = body; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill(); g.save(); g.clip(); g.fillStyle = '#3a1608';
  for (let y = -R, i = 0; y < R; y += 3 + R / 70, i++) { const k = (y + R) / (2 * R), h = 0.5 + 2.6 * k ** 1.4, half = Math.sqrt(R * R - y * y); g.globalAlpha = 0.3 + 0.55 * k; g.beginPath(); g.moveTo(-half, y); for (let x = -half; x <= half; x += 14) g.lineTo(x, y + Math.sin(x * 0.045 + i * 1.7) * 0.8); for (let x = half; x >= -half; x -= 14) g.lineTo(x, y + h * (0.55 + 0.45 * Math.sin(x * 0.03 + i))); g.fill(); }
  g.globalAlpha = 1; for (let i = 0; i < 34; i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * 0.9, z = (0.018 + rnd() * 0.024) * R + 1, x = Math.cos(a) * d, y = Math.sin(a) * d, sq = Math.sqrt(1 - (d / R) ** 2); g.fillStyle = '#160a06'; g.beginPath(); g.ellipse(x, y, z * (0.45 + 0.55 * sq), z, a, 0, TAU); g.fill(); g.strokeStyle = '#ffe2b0'; g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, z * (0.45 + 0.55 * sq) + 0.5, z + 0.5, a, 0.3, 2.2); g.stroke(); }
  g.restore(); g.strokeStyle = '#fff3d8'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke(); return c;
}
/** Une rangée de maisons. `down` : 1, elles pendent sous terre ; -1, elles se tiennent debout. */
function town(W, H, { seed, down, scale, line, fill, glow = 0 }) {
  const c = sheet(W, H), g = c.getContext('2d'), rnd = dice(seed); if (down < 0) { g.translate(0, H); g.scale(1, -1); }
  g.lineJoin = 'round'; let x = -20;
  while (x < W + 20) {
    const w = (34 + rnd() * 62) * scale, kind = rnd(), h = Math.min(H * 0.82, (kind > 0.8 ? 150 + rnd() * 130 : 46 + rnd() * 92) * scale), tip = (kind > 0.8 ? 90 + rnd() * 60 : 24 + rnd() * 26) * scale, m = x + w / 2, out = 5 * scale;
    const shape = new Path2D(); shape.moveTo(x, -4); shape.lineTo(x, h); shape.lineTo(x - out, h); shape.lineTo(m, Math.min(H - 3, h + tip)); shape.lineTo(x + w + out, h); shape.lineTo(x + w, h); shape.lineTo(x + w, -4); shape.closePath(); g.fillStyle = fill; g.fill(shape);
    g.save(); g.clip(shape); g.strokeStyle = line; g.lineWidth = 1; g.globalAlpha = 0.5; g.beginPath(); for (let i = x + 4; i < m + w * 0.05; i += 3.4 * scale) { g.moveTo(i, 0); g.lineTo(i, h * (0.55 + 0.45 * rnd())); } for (let i = 0; i < tip; i += 4 * scale) { g.moveTo(x - out, h + i); g.lineTo(x + w + out, h + i + 2); } g.stroke(); g.restore();
    g.strokeStyle = line; g.lineWidth = 1.5; g.stroke(shape); g.beginPath(); g.moveTo(x - out, h); g.lineTo(x + w + out, h); g.stroke();
    if (kind > 0.8) { g.beginPath(); g.moveTo(m, h + tip); g.lineTo(m, Math.min(H, h + tip + 14 * scale)); g.stroke(); }
    for (let y = 14 * scale; y < h - 14 * scale; y += 26 * scale) for (let q = x + 9 * scale; q < x + w - 12 * scale; q += 17 * scale) { if (rnd() < 0.35) continue; const on = rnd() < glow; g.fillStyle = on ? '#ffb367' : '#060507'; g.fillRect(q, y, 7 * scale, 12 * scale); g.globalAlpha = 0.8; g.lineWidth = 0.8; g.strokeRect(q, y, 7 * scale, 12 * scale); g.globalAlpha = 1; }
    x += w + (rnd() < 0.3 ? 12 + rnd() * 30 : 2) * scale;
  }
  return c;
}
/** Un héros en contre-jour : son dessin presque noir, et un liseré de soleil. */
async function shade(cls, h, side, ghost) {
  const img = await picture(`f-${cls}`); if (!img) return null;
  const w = h * img.width / img.height, c = sheet(w + 12, h + 12), g = c.getContext('2d'), tint = (color, o) => { const t = sheet(w, h), k = t.getContext('2d'); k.drawImage(img, 0, 0, w, h); k.globalCompositeOperation = 'source-atop'; k.globalAlpha = o; k.fillStyle = color; k.fillRect(0, 0, w, h); return t; };
  const edge = tint(ghost ? '#ffe9c4' : FIRE, 1); g.globalAlpha = 0.95; g.drawImage(edge, 6 + side * 2.2, 4); g.drawImage(edge, 6, 3.4); g.globalAlpha = ghost ? 0.85 : 1; g.drawImage(tint(ghost ? '#5a2f1c' : BLACK, 0.72), 6, 6); return c;
}

export class Horizon {
  constructor(canvas) {
    this.cv = canvas; this.g = canvas.getContext('2d'); this.on = false; this.px = this.py = this.tx = this.ty = 0; this.sparks = [];
    addEventListener('resize', () => this.on && this.#build());
    addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { this.tx = e.clientX / innerWidth - 0.5; this.ty = e.clientY / innerHeight - 0.5; } });
  }
  /** mode : 'home' (le soleil à demi avalé) ou 'dawn' (il se lève). crowd : [{ cls, ghost }]. */
  show({ mode = 'home', crowd = [], high = 0, spot = null } = {}) {
    const at = spot?.(), key = JSON.stringify([mode, crowd, high, at && [at.cx, at.hz, at.R].map((v) => Math.round(v / 3))]); this.spot = spot;
    if (this.on && this.key === key) return;
    const same = this.on && this.mode === mode; if (same) { this.key = key; return void this.#build(); } // la page a bougé : le soleil la suit, sans se relever
    Object.assign(this, { key, mode, crowd, high, on: true, born: performance.now() }); document.documentElement.classList.add('sky'); this.cv.hidden = false;
    this.#build();
  }
  /** La toile accompagne le défilement de la page. */
  slide(y) { this.cv.style.transform = y ? `translateY(${-y}px)` : ''; }
  hide() { if (!this.on) return; this.on = false; this.key = null; document.documentElement.classList.remove('sky'); this.cv.hidden = true; }
  async #build() {
    const W = innerWidth, H = innerHeight, d = Math.min(1.5, devicePixelRatio || 1), tall = W < 760, flat = H < 520, home = this.mode !== 'dawn', n = this.turn = (this.turn ?? 0) + 1;
    this.cv.width = W * d; this.cv.height = H * d;
    const at = this.mode === 'hall' && this.spot?.(), hz = at ? at.hz : home ? (flat ? H * 0.72 : tall ? H * 0.37 : H * 0.5) : H * (tall ? 0.46 : 0.6), cx = at ? at.cx : home && flat ? W * 0.25 : W / 2, R = at ? at.R : home ? (flat ? H * 0.3 : tall ? W * 0.34 : Math.min(H * 0.3, W * 0.2)) : Math.min(H * 0.22, W * 0.24), L = Math.hypot(W, H) * 0.62;
    const crowd = this.crowd.slice(0, home && flat ? 4 : tall ? (home ? 4 : 6) : 12), size = home ? (flat ? H * 0.27 : tall ? H * 0.115 : H * 0.185) : H * (tall ? 0.1 : 0.16), span = home ? (flat ? W * 0.44 : tall ? W * 0.76 : Math.min(W * 0.74, 1060)) : Math.min(W * (tall ? 0.94 : 0.7), crowd.length * size * 0.72);
    const people = await Promise.all(crowd.map(async (p, i) => { const k = crowd.length > 1 ? i / (crowd.length - 1) - 0.5 : 0, z = size * (0.94 + ((i * 37) % 5) * 0.03); return { x: cx + k * span, w: k, img: await shade(p.cls, z, k > 0 ? -1 : 1, p.ghost) }; }));
    if (n !== this.turn || !this.on) return; // l'écran a changé entre-temps
    Object.assign(this, { W, H, d, hz, cx, R, people, rays: wheel(L, R * 1.05, 150, 7, FIRE, 1), thin: wheel(L * 0.8, R * 1.05, 96, 19, '#ffe2b0', 0.7), sun: disk(R) });
    this.far = town(W + 80, H - hz + 20, { seed: 91, down: 1, scale: tall ? 0.95 : 1.25, line: '#24443d', fill: '#0c1211' }); this.near = town(W + 120, (H - hz) * 0.62, { seed: 23, down: 1, scale: tall ? 0.7 : 0.95, line: '#3c7568', fill: '#0b0d0e' });
    if (!home) { this.up = town(W + 60, H * 0.24, { seed: 57, down: -1, scale: tall ? 0.62 : 0.85, line: '#7a4a2c', fill: '#120c0b', glow: 0 }); }
    const rnd = dice(5); this.ridge = Array.from({ length: 90 }, (_, i) => [i / 89, (rnd() - 0.5) * (tall ? 5 : 8)]);
    cancelAnimationFrame(this.raf); this.#draw(performance.now());
  }
  #draw(now) {
    if (!this.on) return;
    if (!calm.matches) this.raf = requestAnimationFrame((t) => this.#draw(t));
    if (now - (this.last ?? 0) < 24 && !calm.matches) return; // une quarantaine d'images par seconde suffisent ici
    const dt = Math.min(80, now - (this.last ?? now)); this.last = now;
    const { g, W, H, hz, cx, R } = this, home = this.mode !== 'dawn', hall = this.mode === 'hall', s = calm.matches ? 0 : now / 1000, age = calm.matches ? 9e9 : now - this.born, rise = smooth(clamp(home ? age / 1900 : (age - 500) / 6500));
    this.px += (this.tx - this.px) * 0.06; this.py += (this.ty - this.py) * 0.06; const X = this.px, Y = this.py;
    const low = home ? 0.95 : 1.25, top = hall ? -0.62 : home ? 0.1 - this.high * 0.5 : -1.05, sy = hz + R * (low + (top - low) * rise) + Y * 8, sx = cx - X * 16;
    g.setTransform(this.d, 0, 0, this.d, 0, 0); g.globalAlpha = 1; g.fillStyle = BLACK; g.fillRect(0, 0, W, H);
    g.save(); g.beginPath(); g.rect(0, 0, W, hz + 4); g.clip();
    const halo = g.createRadialGradient(sx, sy, R * 0.5, sx, sy, R * (home ? 3.2 : 5.5)); halo.addColorStop(0, home ? '#ff8b3d66' : '#ffb36788'); halo.addColorStop(0.5, '#b8502022'); halo.addColorStop(1, '#0b0a0d00'); g.fillStyle = halo; g.globalAlpha = 0.35 + 0.65 * rise; g.fillRect(0, 0, W, hz + 4);
    for (const [img, a, o] of [[this.rays, s * 0.012, home ? 0.62 : 0.85], [this.thin, -s * 0.017, home ? 0.42 : 0.6]]) { g.save(); g.translate(sx, sy); g.rotate(a); g.globalAlpha = o * (0.2 + 0.8 * rise) * (1 + Math.sin(s * 1.3) * 0.04) * (hall ? 0.75 : 1); g.drawImage(img, -img.width / 2, -img.height / 2); g.restore(); }
    g.globalAlpha = 1; g.drawImage(this.sun, sx - this.sun.width / 2, sy - this.sun.height / 2); if (hall) { g.globalAlpha = 0.5; g.fillStyle = '#1a0d08'; g.beginPath(); g.arc(sx, sy, R + 1, 0, TAU); g.fill(); } g.restore();
    if (!home) { g.globalAlpha = 1; g.drawImage(this.up, -30 - X * 12, hz - this.up.height + 6); }
    // Sous la terre : la ville bâtie à l'envers, de plus en plus noire.
    g.fillStyle = BLACK; g.fillRect(0, hz + 2, W, H);
    if (home) { g.globalAlpha = 0.9; g.drawImage(this.far, -40 + X * 10, hz); g.globalAlpha = 1; g.drawImage(this.near, -60 + X * 26, hz + Y * 4); }
    const deep = g.createLinearGradient(0, hz, 0, H); deep.addColorStop(0, '#0b0a0d00'); deep.addColorStop(home ? 0.55 : 0.12, home ? '#0b0a0d99' : BLACK); deep.addColorStop(1, '#0b0a0df2'); g.fillStyle = deep; g.fillRect(0, hz, W, H - hz);
    if (home) { const warm = g.createRadialGradient(sx, hz, 10, sx, hz, R * 2.3); warm.addColorStop(0, '#ff8b3d55'); warm.addColorStop(1, '#ff8b3d00'); g.globalCompositeOperation = 'lighter'; g.fillStyle = warm; g.globalAlpha = 0.55 * rise; g.fillRect(0, hz, W, R * 2.3); g.globalCompositeOperation = 'source-over'; }
    // La croûte du sol, éclairée au plus près du soleil.
    g.globalAlpha = 1; g.fillStyle = '#0d0b0e'; g.beginPath(); g.moveTo(-10, hz + 16); for (const [k, h] of this.ridge) g.lineTo(k * W, hz + h); g.lineTo(W + 10, hz + 16); for (const [k, h] of this.ridge.slice().reverse()) g.lineTo(k * W, hz + 15 + h * 0.7); g.fill();
    const lit = g.createLinearGradient(sx - W * 0.55, 0, sx + W * 0.55, 0); lit.addColorStop(0, '#f1e7d011'); lit.addColorStop(0.35, '#ff8b3dbb'); lit.addColorStop(0.5, '#fff3d8'); lit.addColorStop(0.65, '#ff8b3dbb'); lit.addColorStop(1, '#f1e7d011'); g.strokeStyle = lit; g.lineWidth = 2.4; g.beginPath(); for (const [k, h] of this.ridge) g.lineTo(k * W, hz + h); g.stroke();
    g.lineWidth = 1; g.globalAlpha = 0.5; g.beginPath(); for (let i = 0; i < W; i += 7) { const q = 4 + ((i * 13) % 9); g.moveTo(i, hz + 3); g.lineTo(i - 4, hz + 3 + q); } g.stroke(); g.globalAlpha = 1;
    for (const p of this.people) if (p.img) { const inn = home ? smooth(clamp((age - 500 - Math.abs(p.w) * 900) / 900)) : smooth(clamp((age - 2600 - Math.abs(p.w) * 2400) / 1300)); g.globalAlpha = inn; g.drawImage(p.img, p.x - p.img.width / 2 - X * 22, hz + 9 - p.img.height + (1 - inn) * 16); }
    g.globalAlpha = 1;
    // Des braises montent du soleil.
    if (!calm.matches) {
      if (this.sparks.length < (W < 760 ? 26 : 54) && Math.random() < 0.5) this.sparks.push({ x: sx + (Math.random() - 0.5) * R * 3, y: hz - 4, v: 16 + Math.random() * 34, w: Math.random() * 6, r: 0.8 + Math.random() * 1.9, t: 0, l: 3.5 + Math.random() * 5 });
      g.fillStyle = '#ffb367'; g.shadowColor = FIRE; g.shadowBlur = 8;
      this.sparks = this.sparks.filter((k) => { k.t += dt / 1000; if (k.t > k.l) return false; g.globalAlpha = Math.sin((k.t / k.l) * Math.PI) * 0.9 * rise; g.beginPath(); g.arc(k.x + Math.sin(k.t * 1.3 + k.w) * 14 - X * 30, k.y - k.v * k.t, k.r, 0, TAU); g.fill(); return true; });
      g.shadowBlur = 0; g.globalAlpha = 1;
    }
    const edge = g.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.5, W / 2, H * 0.5, Math.hypot(W, H) * 0.62); edge.addColorStop(0, '#0b0a0d00'); edge.addColorStop(1, '#0b0a0dcc'); g.fillStyle = edge; g.fillRect(0, 0, W, H);
  }
}
