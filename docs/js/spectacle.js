// Mise en scène des cartes épiques et légendaires : le noir se fait, la carte se montre, éclate, puis joue sa propre scène sur le plateau.
// Purement visuel : l'état du jeu n'en dépend jamais, et un clic (ou Échap) passe à la suite.
import { shape } from './icons.js';
import { puff } from './fog.js';

const BONE = '#f1e7d0', INK = '#a5efdb', FIRE = '#ff8b3d', BLOOD = '#ff6079', GOLD = '#fff0c4', BLACK = '#0b0a0d', TAU = Math.PI * 2;
const R = (a, b) => a + Math.random() * (b - a), out = (t) => 1 - (1 - t) ** 3, clamp = (t) => Math.max(0, Math.min(1, t)), part = (t, a, b) => clamp((t - a) / (b - a));
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const SKIP = Symbol('passer');
export const GRAND = new Set(['epique', 'legendaire']);
const TINT = { serment: BONE, nid: INK, eclipse: INK, tempete: INK, absolution: GOLD, pascal: GOLD, avalanche: BONE, oeuvre: '#8fe3c4', mise: BONE, vepres: BLOOD, garde: BONE, chute: FIRE, paie: GOLD, jardin: '#8fe3c4', bete: INK, rupture: BLOOD };

// --- Dessins gravés, centrés sur zéro ------------------------------------------------------------
const BELL = new Path2D('M-44 58C-30 44-30 18-28-10C-26-42-14-58 0-58C14-58 26-42 28-10C30 18 30 44 44 58C20 66-20 66-44 58Z');
const BELL_IN = new Path2D('M-36 46C-12 53 12 53 36 46M-29 14C-10 19 10 19 29 14M-25-22C-8-17 8-17 25-22M-20 20L-25 42M-12 23L-15 46M14 23L18 46M22 21L28 42M-19-16L-22 8M17-16L20 8M8-9A10 10 0 108 9 8 8 0 018-9M-6-58V-68H6V-58M0-68V-420');
const CANDLE = new Path2D('M-24-50C-18-56 18-56 24-50V-20C27-14 23-8 24 0V90H-24V10C-27 4-22-4-24-12Z');
const CANDLE_IN = new Path2D('M-24-50C-16-44 16-44 24-50M-16-46V-6C-16 2-10 2-10-6V-44M6-44V20C6 28 12 28 12 20V-45M-18 20V84M-10 34V86M0 10V88M16 44V86M0-51V-60');
const HAMMER = new Path2D('M-34-60L30-66L36-22L-30-16ZM-5-19L7-20L9 92L-3 92Z');
const HAMMER_IN = new Path2D('M-34-60L-24-50L-21-17M-24-50L32-56M-14-47L-11-24M-4-48L-1-26M8-49L11-27M20-50L23-28M1-10V88M5 30L-2 36M6 44L-2 50M6 58L-1 64');
const SHIELD = new Path2D('M0-60L50-46C52 4 34 44 0 66C-34 44-52 4-50-46Z');
const SHIELD_IN = new Path2D('M0-51L42-39C43 4 28 38 0 56C-28 38-43 4-42-39ZM-42-8H42M0-51V56M-30-30V-16M-20-33V-16M-10-35V-16M10 2V40M20 2V30M30 2V16');
const DAGGER = new Path2D('M0 62L-7 44L-6-10H6L7 44ZM-17-10H17V-16H-17ZM-4-16H4V-40H-4ZM-6-40H6V-48H-6Z');
const FEATHER = new Path2D('M0-20C9-10 8 8 0 20C-8 8-9-10 0-20M0-20V26M0-6L6-11M0 2L6-3M0-6L-6-11M0 2L-6-3');
function engrave(g, body, lines, { fill = BLACK, line = BONE, w = 2 } = {}) { g.fillStyle = fill; g.fill(body); g.strokeStyle = line; g.lineWidth = w; g.stroke(body); if (lines) { g.lineWidth = w * 0.6; g.stroke(lines); } }
/** Rayons taillés au burin, autour de zéro. */
const rays = (n, a = 0.5, b = 1) => many(n, (i) => ({ a: (i / n) * TAU + R(-0.03, 0.03), w: R(0.008, 0.03), l: R(a, b) }));
function burst(g, list, r0, r1, turn = 0) { g.beginPath(); for (const k of list) { const a = k.a + turn, L = r0 + (r1 - r0) * k.l; g.moveTo(Math.cos(a - k.w) * r0, Math.sin(a - k.w) * r0); g.lineTo(Math.cos(a) * L, Math.sin(a) * L); g.lineTo(Math.cos(a + k.w) * r0, Math.sin(a + k.w) * r0); } g.fill(); }
function glow(g, x, y, r, color, o = 1) { const c = g.createRadialGradient(x, y, 0, x, y, r); c.addColorStop(0, color); c.addColorStop(1, `${color}00`); g.globalAlpha = o; g.fillStyle = c; g.fillRect(x - r, y - r, r * 2, r * 2); }
function flame(g, x, y, r, t) { const w = Math.sin(t * 40) * r * 0.16; for (const [k, c] of [[1, FIRE], [0.62, '#ffe2b0'], [0.3, '#fffdf4']]) { const z = r * k, h = y + r - z; g.fillStyle = c; g.beginPath(); g.moveTo(x + w * k, h - z * 2.8); g.bezierCurveTo(x + z * 0.3, h - z * 1.6, x + z * 1.1, h - z * 0.8, x + z * 0.8, h); g.bezierCurveTo(x + z * 0.5, h + z * 0.7, x - z * 0.5, h + z * 0.7, x - z * 0.8, h); g.bezierCurveTo(x - z * 1.1, h - z * 0.8, x - z * 0.3, h - z * 1.4, x + w * k, h - z * 2.8); g.fill(); } }

// --- Une scène par carte. `o` : repères du plateau et outils ----------------------------------------
const SCENES = {
  /** Une cloche immense sonne trois fois ; au troisième coup, l'office tombe sur les ennemis. */
  async vepres(o) {
    const { fx, U, W, H } = o, x = W / 2, y = H * 0.3, k = 2.7 * U, rr = rays(70), beat = 620, all = beat * 3 + 700;
    o.night(0.72, 200);
    fx.draw(all, (g, t) => {
      const ms = t * all, q = out(part(ms, 0, 380)), swing = Math.sin(((ms - 380) / beat) * Math.PI) * 0.3 * part(ms, 200, 500);
      g.globalAlpha = Math.min(1, t * 9, (1 - t) * 6); g.translate(x, y - 420 * U * (1 - q) - 130 * k); g.rotate(swing); g.translate(0, 130 * k); g.scale(k * 1.15, k);
      g.save(); g.rotate(-swing * 2.1); g.fillStyle = BONE; g.fillRect(-1.5, 20, 3, 44); g.beginPath(); g.arc(0, 68, 9, 0, TAU); g.fill(); g.restore();
      engrave(g, BELL, BELL_IN, { w: 1.8 });
    });
    await o.step(480);
    for (let i = 0; i < 3; i++) {
      const last = i === 2, c = last ? BLOOD : BONE;
      o.sound('toll', i); o.shake(last ? 1 : 0.5); o.flash(c, last ? 0.4 : 0.16);
      fx.draw(900, (g, t) => { g.translate(x, y + 20 * k); g.strokeStyle = c; for (const d of [0, 0.1, 0.2]) { const q = out(Math.max(0, t - d)); g.globalAlpha = (1 - t) * (1 - d * 3); g.lineWidth = (10 - d * 30) * (1 - t) * U + 1; g.beginPath(); g.arc(0, 0, W * 0.75 * q + 1, 0, TAU); g.stroke(); } g.fillStyle = c; g.globalAlpha = 0.4 * (1 - t); burst(g, rr, (60 + 260 * out(t)) * U, (160 + 700 * out(t)) * U); });
      o.foes.forEach((f, n) => { if (!last) { fx.eyes(f, 1.3 * o.s); fx.wave(f.foot, BLOOD, (60 + i * 30) * o.s, 560); } else { fx.beam(f.foot, BLOOD, 900, n * 50); fx.sigil({ x: f.x, y: f.y - 20 * o.s }, 'bell', BLOOD, 1.5 * o.s); fx.smoke(f, BLOOD, 1.3 * o.s); } });
      await o.step(last ? 480 : beat);
    }
    if (o.dread) for (let i = 0; i < 3; i++) fx.orb({ x, y: y + 60 * k }, o.dread, INK, { arc: 60 - i * 50, r: 9, ms: 560 + i * 90 });
    await o.step(350);
  },
  /** La lune mange le soleil. La lumière s'éteint, les yeux s'ouvrent. */
  async eclipse(o) {
    const { fx, U, W, H } = o, x = W / 2, y = H * 0.36, r = 92 * U, a = rays(90, 0.3, 1), b = rays(48, 0.4, 1), all = 2700;
    o.night(0.8, 250); o.sound('eclipse');
    fx.draw(all, (g, t) => {
      const ms = t * all, on = out(part(ms, 0, 450)), cover = part(ms, 350, 1350), q = cover * cover * (3 - 2 * cover), total = part(ms, 1300, 1500), end = 1 - part(ms, 2250, all);
      g.translate(x, y); glow(g, 0, 0, r * 4.2, total ? INK : GOLD, 0.45 * on * end);
      g.globalAlpha = on * end; g.fillStyle = total > 0.5 ? INK : GOLD; burst(g, a, r * 0.98, r * (1.5 + 0.7 * q + 1.5 * total * (0.85 + 0.15 * Math.sin(ms / 90))) * on, ms / 5200); g.fillStyle = '#fffdf4'; burst(g, b, r * 0.98, r * (1.25 + 0.8 * total) * on, -ms / 4200);
      g.beginPath(); g.arc(0, 0, r * on, 0, TAU); g.fill();
      g.fillStyle = BLACK; g.beginPath(); g.arc(r * 2.3 * (1 - q), -r * 0.5 * (1 - q), r * 1.01, 0, TAU); if (ms > 350) { g.fill(); g.strokeStyle = BONE; g.lineWidth = 1.5; g.stroke(); }
      const d = part(ms, 1230, 1330) * (1 - part(ms, 1400, 1800)); if (d) { g.translate(-r * 0.72, -r * 0.7); glow(g, 0, 0, r * 2.2 * d, '#ffffff', d); g.globalAlpha = d; g.fillStyle = '#fff'; for (const z of [0, Math.PI / 2]) { g.save(); g.rotate(z + 0.3); g.beginPath(); g.moveTo(-r * 2.6 * d, 0); g.lineTo(0, -4 * U); g.lineTo(r * 2.6 * d, 0); g.lineTo(0, 4 * U); g.fill(); g.restore(); } }
    });
    await o.step(1280); o.flash('#ffffff', 0.4); o.shake(0.9); o.sound('toll', 1); o.dark(0);
    fx.draw(900, (g, t) => { g.translate(x, y); g.strokeStyle = INK; for (const d of [0, 0.12]) { const q = out(Math.max(0, t - d)); g.globalAlpha = 1 - t; g.lineWidth = 9 * (1 - t) * U + 1; g.beginPath(); g.arc(0, 0, r + W * 0.7 * q, 0, TAU); g.stroke(); } });
    await o.step(420); o.night(0.95, 420);
    await o.step(330); // dans le noir, chacun n'est plus qu'un regard
    o.foes.forEach((f) => fx.eyes(f, 1.5 * o.s)); fx.draw(900, (g, t) => { const open = Math.sin(Math.min(1, t * 1.5) * Math.PI * 0.5) * (1 - part(t, 0.75, 1)); g.translate(o.me.x, o.me.y - 22 * o.s); g.fillStyle = INK; g.shadowColor = INK; g.shadowBlur = 24; for (const d of [-1, 1]) { g.beginPath(); g.ellipse(d * 15 * o.s, 0, 11 * o.s, 5 * o.s * open + 0.2, d * 0.28, 0, TAU); g.fill(); } });
    await o.step(260); o.sound('blades'); for (let i = 0; i < 3; i++) fx.cut({ x: W * (0.3 + i * 0.2), y: H * (0.42 + (i % 2) * 0.14) }, INK, [0.5, -0.45, 0.15][i], i * 110);
    await o.step(620);
  },
  /** Une flamme, seule dans le noir. Puis l'aube. */
  async pascal(o) {
    const { fx, U, W, H } = o, x = W / 2, y = H * 0.5, k = 1.9 * U, top = y - 62 * k, rr = rays(110, 0.35, 1), thin = rays(60), all = 2900, motes = many(50, () => ({ a: R(0, TAU), d: R(0.3, 1), v: R(0.6, 1.3) }));
    o.night(0.94, 200); o.sound('dawn');
    fx.draw(all, (g, t) => {
      const ms = t * all, lit = part(ms, 250, 420), grow = part(ms, 420, 1500), boom = part(ms, 1500, 2100), end = 1 - part(ms, 2300, all), E = grow * grow;
      glow(g, x, top, (90 + 420 * E) * U + Math.max(W, H) * boom, GOLD, (0.5 * lit + 0.2 * boom) * end);
      g.save(); g.translate(x, top - 10 * k); g.fillStyle = GOLD; g.globalAlpha = lit * end * 0.85; burst(g, rr, (34 + 20 * E) * U, (60 + 330 * E) * U + Math.hypot(W, H) * out(boom), ms / 6000); g.fillStyle = '#fffdf4'; burst(g, thin, 30 * U, (44 + 200 * E) * U + H * out(boom), -ms / 5000); g.restore();
      g.fillStyle = GOLD; for (const m of motes) { const q = (E * m.v + boom * 2) % 1.4; g.globalAlpha = E * end * Math.max(0, 1 - q); g.beginPath(); g.arc(x + Math.cos(m.a) * q * 380 * m.d * U, top + Math.sin(m.a) * q * 380 * m.d * U, 2.6 * U, 0, TAU); g.fill(); }
      g.save(); g.globalAlpha = (0.15 + 0.85 * lit) * end; g.translate(x, y); g.scale(k, k); engrave(g, CANDLE, CANDLE_IN, { fill: grow > 0.5 ? '#2b2519' : '#121015', w: 1.7 }); g.restore();
      if (lit) { g.globalAlpha = end; flame(g, x, top - 4 * k, (8 + 10 * E + 12 * boom) * k * lit, t); }
    });
    await o.step(260); fx.sparks({ x, y: top }, FIRE, 16, { s: 0.6, up: 90 });
    await o.step(1220); o.sound('beam'); o.flash(GOLD, 0.55); o.shake(1); o.night(0, 500); o.glare(3.2);
    for (const d of [0, 130, 260]) fx.wave(o.foot, GOLD, W * 0.7, 900 + d);
    o.foes.forEach((f, i) => { fx.beam(f.foot, GOLD, 1100, 160 + i * 110); fx.flames(f.foot, 12, 1.3 * o.s); });
    await o.step(Math.min(1000, 420 + o.foes.length * 110)); for (const h of o.allies) fx.motes(h, GOLD, 18, 1.2 * o.s);
    await o.step(250);
  },
  /** Le bouclier se referme, l'épée le scelle, et chacun en reçoit une part. */
  async serment(o) {
    const { fx, U, W, H } = o, x = W / 2, y = H * 0.4, k = 2.5 * U, rr = rays(60), all = 1300;
    o.night(0.5, 200); o.sound('leap');
    fx.draw(all, (g, t) => { const ms = t * all, q = part(ms, 0, 300) ** 2, lock = part(ms, 300, 420), sw = part(ms, 380, 540) ** 2, end = 1 - part(ms, 1000, all);
      g.translate(x, y); g.globalAlpha = lock * end * 0.8; g.fillStyle = BONE; burst(g, rr, 110 * U, (150 + 260 * out(lock)) * U, ms / 5000); g.scale(k, k);
      for (const d of [-1, 1]) { g.save(); g.translate(d * 190 * (1 - q), 0); g.rotate(d * 0.7 * (1 - q)); g.beginPath(); g.rect(d < 0 ? -80 : 0, -90, 80, 180); g.clip(); g.globalAlpha = Math.min(1, t * 8) * end; engrave(g, SHIELD, SHIELD_IN, { w: 2 }); g.restore(); }
      if (sw) { g.globalAlpha = end; g.translate(0, -210 * (1 - sw) + 4); g.scale(1.25, 1.25); engrave(g, DAGGER, null, { fill: BONE, line: BLACK, w: 2 }); } });
    await o.step(300); o.sound('block'); o.shake(0.5); fx.sparks({ x, y }, '#fffaf0', 26, { s: 1.5 });
    await o.step(240); o.sound('slam'); o.flash(BONE, 0.35); o.shake(0.9); fx.wave({ x, y: y + 60 * k }, BONE, W * 0.5, 700);
    await o.step(260); await Promise.race([Promise.all(o.allies.map((h, i) => fx.orb({ x, y }, h, BONE, { arc: 90 - i * 40, r: 13, ms: 380 + i * 60 }))), o.step(700)]);
    o.sound('guard'); o.allies.forEach((h) => { fx.sigil({ x: h.x, y: h.y - 10 * o.s }, 'shield', BONE, 1.7 * o.s); fx.wave(h.foot, BONE, 95 * o.s, 520); fx.sparks(h, BONE, 12, { s: 0.9 }); });
    await o.step(300);
  },
  /** Une pluie de lames cerne Nyra, puis les mâchoires se referment. */
  async nid(o) {
    const { fx, U } = o, ring = o.cells.length ? o.cells : many(6, (i) => ({ x: o.foot.x + Math.cos(i / 6 * TAU) * 90 * o.s, y: o.foot.y + Math.sin(i / 6 * TAU) * 42 * o.s }));
    o.night(0.5, 200); fx.smoke(o.me, INK, 2 * o.s); o.sound('blades');
    const falls = ring.flatMap((p) => many(2, () => ({ x: p.x + R(-16, 16) * o.s, y: p.y + R(-6, 6) * o.s }))).sort(() => R(-1, 1));
    falls.forEach((p, i) => { const lean = R(-0.3, 0.3), z = R(0.75, 1) * 1.1 * o.s, d = i * (560 / falls.length); fx.draw(1150 - d, (g, t) => { const ms = t * (1150 - d), q = part(ms, 0, 150); g.globalAlpha = 1 - part(t, 0.8, 1); g.translate(p.x - lean * 500 * U * (1 - q), p.y - 560 * U * (1 - q)); if (q < 1) { const c = g.createLinearGradient(0, -260 * U, 0, 0); c.addColorStop(0, '#a5efdb00'); c.addColorStop(1, INK); g.fillStyle = c; g.fillRect(-3, -260 * U, 6, 260 * U); } g.rotate(lean + (q === 1 ? Math.sin(ms / 14) * 0.07 * Math.max(0, 1 - ms / 420) : 0)); g.scale(z, z); g.translate(0, -52); engrave(g, DAGGER, null, { fill: '#173029', line: BONE, w: 2.2 }); }, d); fx.sparks(p, INK, 6, { s: 0.7, up: 90, delay: d + 150 }); });
    await o.step(320); o.shake(0.4); o.sound('blades'); await o.step(420); o.sound('trap'); o.shake(0.9); o.flash(INK, 0.28);
    for (const p of ring) { fx.jaws(p, o.s); fx.wave(p, INK, 70 * o.s, 460); }
    await o.step(480);
  },
  /** Un cercle de runes s'ouvre dans la voûte, et le ciel descend. */
  async tempete(o) {
    const { fx, U, W, H } = o, c = o.hot ? FIRE : INK, x = W / 2, y = H * 0.17, r = 210 * U, glyph = ['bolt', 'eye', 'shard', 'wave', 'burst', 'key', 'flame', 'bell'].map((n) => new Path2D(shape(n))), all = 1750;
    o.night(0.6, 200); o.sound('charge');
    fx.draw(all, (g, t) => { const on = out(part(t, 0, 0.22)), end = 1 - part(t, 0.85, 1); g.translate(x, y); glow(g, 0, 0, r * 1.7, c, 0.35 * on * end); g.globalAlpha = on * end; g.scale(1, 0.42); g.strokeStyle = c; g.rotate(t * 2.4);
      for (const [q, w] of [[1, 5], [0.9, 1.5], [0.62, 3], [0.3, 2]]) { g.lineWidth = w * U; g.beginPath(); g.arc(0, 0, r * q * on, 0, TAU); g.stroke(); }
      g.lineWidth = 2 * U; g.beginPath(); for (let i = 0; i <= 7; i++) g.lineTo(Math.cos(i * 3 / 7 * TAU) * r * 0.62 * on, Math.sin(i * 3 / 7 * TAU) * r * 0.62 * on); g.stroke();
      glyph.forEach((p, i) => { g.save(); g.rotate(i / 8 * TAU); g.translate(0, -r * 0.76 * on); g.scale(1.7 * U, 1.7 * U); g.translate(-12, -12); g.lineWidth = 2; g.strokeStyle = BONE; g.stroke(p); g.restore(); }); });
    await o.step(480);
    for (let i = 0; i < 3; i++) {
      o.sound('zap'); o.flash(c, 0.24); o.shake(0.45 + i * 0.25);
      for (const f of o.foes) { const a = { x: x + R(-0.7, 0.7) * r, y: y + R(-0.2, 0.2) * r }; fx.bolt(a, f, c, 330); fx.bolt(a, { x: f.x + R(-70, 70) * U, y: f.y + R(-50, 40) * U }, c, 200); fx.sparks(f, c, 14, { s: 1.2 }); fx.wave(f.foot, c, 80 * o.s, 360); }
      for (let j = 0; j < 3; j++) fx.bolt({ x: x + R(-1, 1) * r, y }, { x: R(0.05, 0.95) * W, y: R(0.3, 0.7) * H }, c, 190);
      await o.step(i === 2 ? 260 : 340);
    }
  },
  /** La voûte s'ouvre : la lumière descend, des plumes tombent, une couronne se pose sur chacun. */
  async absolution(o) {
    const { fx, U, W, H } = o, x = W / 2, shafts = many(11, (i) => ({ a: (i - 5) * 0.15 + R(-0.04, 0.04), w: R(0.02, 0.055), p: R(0, 6) })), crown = rays(16, 0.7, 1), feathers = many(26, () => ({ x: R(0.1, 0.9) * W, y: R(-0.3, 0.35) * H, v: R(0.25, 0.5) * H, p: R(0, 6), z: R(0.5, 1.1) })), all = 1700;
    o.night(0.45, 250); o.sound('dawn');
    fx.draw(all, (g, t) => { const on = out(part(t, 0, 0.25)), end = 1 - part(t, 0.75, 1), L = H * 1.25 * on; g.save(); g.translate(x, -40); for (const k of shafts) { const c = g.createLinearGradient(0, 0, 0, L + 1); c.addColorStop(0, GOLD); c.addColorStop(1, '#fff0c400'); g.globalAlpha = (0.24 + 0.1 * Math.sin(t * 9 + k.p)) * end; g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(k.a - k.w) * L, Math.cos(k.a - k.w) * L); g.lineTo(Math.sin(k.a + k.w) * L, Math.cos(k.a + k.w) * L); g.fill(); } g.restore();
      for (const f of feathers) { g.save(); g.globalAlpha = on * end; g.translate(f.x + Math.sin(t * 5 + f.p) * 30 * U, f.y + f.v * t); g.rotate(Math.sin(t * 5 + f.p + 1.2) * 0.9); g.scale(f.z * U, f.z * U); engrave(g, FEATHER, null, { fill: '#2b2519', line: GOLD, w: 1.8 }); g.restore(); } });
    await o.step(520);
    o.allies.forEach((h) => { const up = { x: h.x, y: h.y - 52 * o.s }; fx.beam(h.foot, GOLD, 1000); fx.draw(1000, (g, t) => { const q = out(part(t, 0, 0.35)); g.globalAlpha = Math.min(1, t * 5) * (1 - part(t, 0.75, 1)); g.translate(up.x, up.y - 190 * U * (1 - q)); g.strokeStyle = g.fillStyle = GOLD; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 25 * o.s, 0, TAU); g.stroke(); burst(g, crown, 28 * o.s, 50 * o.s, t * 1.4); }); });
    await o.step(330); o.sound('beam'); o.flash(GOLD, 0.35); o.glare(1.8); o.allies.forEach((h) => { fx.wave(h.foot, GOLD, 120 * o.s, 700); fx.motes(h, GOLD, 24, 1.4 * o.s); });
    await o.step(420);
  },
  /** Trois marteaux grands comme des portes, l'un après l'autre. */
  async avalanche(o) {
    const { fx, U, W } = o, p = o.target ?? o.me, k = 1.55 * U;
    o.night(0.5, 180); o.sound('heave');
    [-1, 1, 0].forEach((d, i) => { const at = 300 + i * 270, all = at + 260; fx.draw(all, (g, t) => { const ms = t * all, q = part(ms, at - 130, at) ** 2, up = out(part(ms, 0, 260)), px = p.x + d * 150 * U, py = p.foot.y - 20 * U, tilt = d || 0.35; g.globalAlpha = up * (1 - part(ms, at + 90, all)); g.translate(px + (p.x - px) * q, py - (260 + (i === 2 ? 70 : 0)) * U * (1 - q) - (1 - up) * 160 * U); g.rotate(tilt * (1.7 - 1.05 * q)); g.scale(k * (1.1 + 0.35 * (i === 2) ), k * (1.1 + 0.35 * (i === 2))); g.rotate(Math.PI); g.translate(0, 40); engrave(g, HAMMER, HAMMER_IN, { fill: '#151218', w: 2 }); }); });
    await o.step(300);
    for (let i = 0; i < 3; i++) { o.sound('quake', i); o.shake(0.6 + i * 0.35); if (i === 2) o.flash(BONE, 0.4); fx.cracks(p.foot, BONE, (90 + i * 75) * U); fx.wave(p.foot, BONE, (120 + i * 110) * U, 520); fx.sparks(p.foot, '#a99c80', 18 + i * 12, { s: 1.2 + i * 0.4, up: 240, wide: Math.PI, from: -Math.PI / 2, ms: 700 }); await o.step(i === 2 ? 300 : 270); }
  },
  /** Le cercle se trace, tout y est aspiré, puis la matière change d'avis. */
  async oeuvre(o) {
    const { fx, U, W } = o, p = (o.target ?? o.me).foot, c = o.hot ? FIRE : '#8fe3c4', r = 170 * U, rr = rays(80), glyph = ['flask', 'drop', 'flame', 'skull', 'eye', 'shard'].map((n) => new Path2D(shape(n))), dust = many(60, () => ({ a: R(0, TAU), d: R(1.1, 2.3), w: R(1, 3) })), puffs = many(26, () => ({ a: R(0, TAU), d: R(0.25, 1.15), r: R(0.24, 0.5), i: Math.floor(R(0, 3)), v: R(-0.6, 0.6) })), all = 1000;
    o.night(0.5, 200); o.sound('charge');
    fx.draw(all, (g, t) => { const q = part(t, 0, 0.5), suck = part(t, 0.62, 1) ** 2, z = 1 - 0.85 * suck; g.translate(p.x, p.y); g.strokeStyle = c; g.globalAlpha = 1;
      g.save(); g.scale(z, 0.46 * z); g.rotate(t * 1.6); g.lineWidth = 4 * U; for (const [k, s] of [[1, 1], [0.82, -1], [0.42, 1]]) { g.beginPath(); g.arc(0, 0, r * k, 0, TAU * q * s, s < 0); g.stroke(); }
      g.lineWidth = 2.5 * U; for (const d of [0, Math.PI]) { g.setLineDash([r * 5 * q, r * 5]); g.beginPath(); for (let i = 0; i <= 3; i++) g.lineTo(Math.cos(i / 3 * TAU + d) * r * 0.82, Math.sin(i / 3 * TAU + d) * r * 0.82); g.stroke(); } g.setLineDash([]);
      glyph.forEach((m, i) => { if (q * 6 < i) return; g.save(); g.rotate(i / 6 * TAU); g.translate(0, -r * 0.63); g.scale(1.5 * U, 1.5 * U); g.translate(-12, -12); g.strokeStyle = BONE; g.lineWidth = 2; g.stroke(m); g.restore(); }); g.restore();
      g.strokeStyle = BONE; for (const k of dust) { const d = r * k.d * (1 - ((t * 1.5 + k.d) % 1)); g.globalAlpha = q * 0.7; g.lineWidth = k.w; g.beginPath(); g.moveTo(Math.cos(k.a) * d, Math.sin(k.a) * d * 0.6); g.lineTo(Math.cos(k.a) * (d + 22 * U), Math.sin(k.a) * (d + 22 * U) * 0.6); g.stroke(); }
      glow(g, 0, -10 * U, (30 + 90 * suck) * U, '#ffffff', suck); });
    await o.step(480); fx.orb(o.me, { x: p.x, y: p.y - 20 * U }, c, { arc: 170 * U, r: 12, ms: 470 }); await o.step(520);
    o.sound('boom'); o.flash(o.hot ? FIRE : BONE, 0.5); o.shake(1.3); o.glare(2);
    fx.draw(950, (g, t) => { const q = out(t); g.translate(p.x, p.y - 20 * U); g.globalAlpha = 1 - t; g.fillStyle = BONE; burst(g, rr, r * 0.3 * q, r * 2.7 * q); glow(g, 0, 0, r * 1.9 * q + 1, c, 0.8 * (1 - t));
      for (const k of puffs) { const x = Math.cos(k.a) * k.d * r * q, y = Math.sin(k.a) * k.d * r * 0.62 * q - 90 * U * t, z = k.r * r * (0.4 + q * 0.7); g.save(); g.globalAlpha = (1 - t) ** 0.8; g.translate(x, y); g.rotate(k.v * t); g.drawImage(puff(k.d > 0.7 ? '#d8d2c2' : c, k.i), -z, -z, z * 2, z * 2); g.restore(); } });
    for (const d of [0, 1]) fx.wave(p, c, (260 + d * 160) * U, 620 + d * 150); fx.sparks(p, FIRE, 34, { s: 2, up: 200, ms: 850 });
    await o.step(430);
  },
  /** Le monde se tait. Une cible, une flèche, un trait blanc. */
  async mise(o) {
    const { fx, U, W, H } = o, a = o.me, b = o.target ?? o.me, d = Math.hypot(b.x - a.x, b.y - a.y) || 1, ang = Math.atan2(b.y - a.y, b.x - a.x), all = 900;
    o.night(0.25, 150); o.sound('hush');
    fx.draw(all + 120, (g, t) => { const q = out(part(t, 0, 0.7)), r = (230 - 170 * q) * U, c = g.createRadialGradient(b.x, b.y, r * 0.8, b.x, b.y, r * 2.1); c.addColorStop(0, '#0b0a0d00'); c.addColorStop(1, '#0b0a0de6'); g.globalAlpha = Math.min(1, t * 5); g.fillStyle = c; g.fillRect(0, 0, W, H); g.translate(b.x, b.y); g.rotate((1 - q) * 2.2); g.strokeStyle = BLOOD; g.lineWidth = 3 * U; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(0, 0, r, i * TAU / 4 + 0.25, i * TAU / 4 + TAU / 4 - 0.25); g.stroke(); g.save(); g.rotate(i * TAU / 4); g.beginPath(); g.moveTo(r * 0.72, 0); g.lineTo(r * 1.35, 0); g.stroke(); g.restore(); } g.beginPath(); g.arc(0, 0, 4 * U, 0, TAU); g.fillStyle = BLOOD; g.fill(); });
    fx.draw(all, (g, t) => { const q = t < 0.86 ? 0.16 * out(t / 0.86) : 0.16 + 0.84 * ((t - 0.86) / 0.14), L = 120 * U + d * 0.5 * part(t, 0.86, 1); g.globalAlpha = Math.min(1, t * 8); g.translate(a.x + (b.x - a.x) * q, a.y + (b.y - a.y) * q); g.rotate(ang); const c = g.createLinearGradient(-L, 0, 0, 0); c.addColorStop(0, '#f1e7d000'); c.addColorStop(1, '#ffffff'); g.fillStyle = c; g.fillRect(-L, -2.5 * U, L, 5 * U); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(30 * U, 0); g.lineTo(-10 * U, -11 * U); g.lineTo(-3 * U, 0); g.lineTo(-10 * U, 11 * U); g.fill(); });
    await o.step(all - 130); o.sound('arrow'); await o.step(130);
    o.sound('quake', 2); o.flash('#ffffff', 0.5); o.shake(1.2); fx.cut(b, '#ffffff', ang); fx.cut(b, BLOOD, ang + 0.02, 60); fx.sparks(b, BLOOD, 40, { s: 2.2, wide: 1.3, from: ang, ms: 700 }); fx.cracks(b.foot, BONE, 130 * U); fx.sigil({ x: b.x, y: b.y - 50 * o.s }, 'skull', BONE, 2.6 * U);
    await o.step(520);
  },
  /** Onze boucliers vides se dressent un à un autour d'Aldric. Le sien tombe le dernier, et tous les regards viennent à lui. */
  async garde(o) {
    const { fx, U, W } = o, f = o.foot, n = 11, all = 2500, r = 190 * U, seat = many(n, (i) => { const a = Math.PI / 2 + (i + 1) / (n + 1) * TAU; return { x: Math.cos(a) * r, y: Math.sin(a) * r * 0.5, at: 120 + i * 85 }; }).sort((a, b) => a.y - b.y), rr = rays(70);
    o.night(0.72, 200); o.sound('heave');
    const post = (g, t, front) => { const ms = t * all, end = 1 - part(ms, 2000, all), pull = part(ms, 1750, 2050) ** 2; for (const p of seat) { if ((p.y > 0) !== front) continue; const q = out(part(ms, p.at, p.at + 170)); if (!q) continue; g.save(); g.globalAlpha = q * end * 0.92; g.translate(f.x + p.x * (1 - pull * 0.8), f.y + p.y * (1 - pull * 0.8) - 46 * U + 70 * U * (1 - q)); g.scale(0.82 * U, 0.82 * U); engrave(g, SHIELD, SHIELD_IN, { fill: '#17151b', line: '#c9bfa8', w: 2.4 }); g.restore(); } };
    fx.draw(all, (g, t) => post(g, t, false)); fx.draw(all, (g, t) => post(g, t, true));
    for (let i = 0; i < n; i++) setTimeout(() => i % 2 || o.sound('guard'), (120 + i * 85) * fx.pace);
    fx.draw(all, (g, t) => { const ms = t * all, q = part(ms, 1120, 1300) ** 2, end = 1 - part(ms, 2050, all); if (!q) return; g.translate(f.x, f.y - 70 * U - 520 * U * (1 - q)); if (q === 1) { g.globalAlpha = 0.75 * end; g.fillStyle = BONE; burst(g, rr, 100 * U, (130 + 330 * out(part(ms, 1300, 1700))) * U, ms / 6000); } g.globalAlpha = end; g.scale(1.9 * U, 1.9 * U); engrave(g, SHIELD, SHIELD_IN, { w: 2 }); });
    await o.step(1300); o.sound('slam'); o.flash(BONE, 0.45); o.shake(1.2); fx.cracks(f, BONE, 210 * U); fx.wave(f, BONE, W * 0.55, 800); fx.sparks(f, '#a99c80', 40, { s: 1.9, up: 190, wide: Math.PI, from: -Math.PI / 2 });
    await o.step(260); o.sound('hush'); o.foes.forEach((e, i) => { fx.eyes(e, 1.5 * o.s); fx.draw(760, (g, t) => { const q = out(Math.min(1, t * 2)); g.globalAlpha = (1 - t) * 0.9; g.strokeStyle = BLOOD; g.lineWidth = 2.2; g.setLineDash([12, 9]); g.lineDashOffset = -t * 90; g.beginPath(); g.moveTo(e.x, e.y); g.lineTo(e.x + (o.me.x - e.x) * q, e.y + (o.me.y - e.y) * q); g.stroke(); }, 60 + i * 50); });
    await o.step(620); o.sound('block'); o.shake(0.5); fx.wave(f, BONE, 130 * o.s, 420); await o.step(260);
  },
  /** La voûte se fend, et le soleil passe au travers. */
  async chute(o) {
    const { fx, U, W, H } = o, p = (o.target ?? o.me).foot, a = rays(80, 0.35, 1), b = rays(40, 0.4, 1), all = 1750, sx = W * (p.x < W / 2 ? 0.72 : 0.28), spots = many(13, () => ({ a: R(0, TAU), d: R(0.1, 0.82), r: R(0.03, 0.09) })), debris = many(46, () => ({ a: R(0, TAU), d: R(0.5, 1.5), v: R(0.5, 1.2), r: R(3, 11) }));
    o.night(0.9, 250); o.sound('charge');
    fx.draw(620, (g, t) => { g.translate(sx, 0); g.strokeStyle = FIRE; g.globalAlpha = 1 - part(t, 0.8, 1); for (let i = 0; i < 9; i++) { let x = 0, y = 0; const ang = (i + 0.5) / 9 * Math.PI; g.lineWidth = 4 * U; g.beginPath(); g.moveTo(0, 0); for (let k = 1; k <= 6 * out(t); k++) { x += Math.cos(ang + Math.sin(i * 7 + k * 3) * 0.5) * 42 * U; y += Math.sin(ang + Math.sin(i * 7 + k * 3) * 0.5) * 26 * U; g.lineTo(x, y); } g.stroke(); } });
    await o.step(430); o.sound('eclipse'); o.shake(0.7); fx.sparks({ x: sx, y: 0 }, '#a99c80', 36, { s: 1.8, ms: 900, wide: Math.PI, from: Math.PI / 2 });
    fx.draw(all, (g, t) => { const q = t ** 2.3, x = sx + (p.x - sx) * q, y = -90 * U + (p.y - 30 * U + 90 * U) * q, r = (62 + 62 * q) * U; glow(g, x, y, r * (4 + 3 * q), FIRE, 0.75); g.globalAlpha = 1;
      const ang = Math.atan2(p.y + 90 * U, p.x - sx); for (let i = 0; i < 26; i++) { const k = (i * 0.618) % 1 - 0.5, L = r * (2.2 + 4 * ((i * 0.37 + t * 5) % 1)) * (0.4 + q); g.globalAlpha = 0.5; g.strokeStyle = i % 3 ? FIRE : '#ffe2b0'; g.lineWidth = (1.5 + 3 * (1 - Math.abs(k) * 2)) * U; const ox = -Math.sin(ang) * k * r * 1.9, oy = Math.cos(ang) * k * r * 1.9; g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox - Math.cos(ang) * L, y + oy - Math.sin(ang) * L); g.stroke(); }
      g.globalAlpha = 1; g.translate(x, y); g.rotate(t * 3); g.fillStyle = FIRE; burst(g, a, r * 0.95, r * 1.7); g.fillStyle = '#ffe2b0'; burst(g, b, r * 0.95, r * 1.35, 0.2); g.fillStyle = FIRE; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.fillStyle = '#ffcf8f'; g.beginPath(); g.arc(-r * 0.15, -r * 0.15, r * 0.7, 0, TAU); g.fill(); g.fillStyle = BLACK; for (const s of spots) { g.beginPath(); g.arc(Math.cos(s.a) * s.d * r, Math.sin(s.a) * s.d * r, s.r * r, 0, TAU); g.fill(); } g.strokeStyle = BLACK; g.lineWidth = 3 * U; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); });
    await o.step(all - 20); o.sound('boom'); o.sound('quake', 2); o.flash('#fff3dc', 0.85); o.shake(1.7); o.glare(4); o.night(0.15, 500);
    fx.draw(1300, (g, t) => { const q = out(t); g.translate(p.x, p.y - 24 * U); glow(g, 0, 0, (160 + 560 * q) * U, FIRE, 0.95 * (1 - t)); g.globalAlpha = 1 - t; g.fillStyle = '#ffe2b0'; burst(g, a, 60 * U * q, 620 * U * q, t * 0.3); g.fillStyle = BLACK; for (const d of debris) { g.save(); g.translate(Math.cos(d.a) * d.d * 300 * U * q, Math.sin(d.a) * d.d * 170 * U * q - 260 * U * d.v * (q - q * q * 1.3)); g.rotate(d.a * 9 * t); g.fillRect(-d.r, -d.r * 0.6, d.r * 2, d.r * 1.3); g.strokeStyle = FIRE; g.lineWidth = 1.5; g.strokeRect(-d.r, -d.r * 0.6, d.r * 2, d.r * 1.3); g.restore(); } });
    for (const d of [0, 1, 2]) fx.wave(p, d ? FIRE : '#fff3dc', (220 + d * 170) * U, 620 + d * 190); fx.cracks(p, FIRE, 260 * U); fx.smoke(p, '#8d8470', 2.4 * o.s);
    o.foes.forEach((f) => { fx.flames(f.foot, 26, 1.9 * o.s); fx.sparks(f, FIRE, 18, { s: 1.5, up: 150 }); }); await o.step(760);
  },
  /** Dix ans de gages, versés d'un coup de marteau. */
  async paie(o) {
    const { fx, U, W, H } = o, p = o.target ?? o.me, k = 2.5 * U, rain = many(54, () => ({ x: p.x + R(-240, 240) * U, d: R(0, 0.55), v: R(0.28, 0.42), s: R(7, 13) * U, w: R(9, 18), y: p.foot.y + R(-26, 60) * U })), blast = many(70, () => ({ a: R(-Math.PI, 0), v: R(260, 820) * U, s: R(6, 13) * U, w: R(8, 22) })), all = 1500, rr = rays(64);
    const coin = (g, s, turn) => { g.scale(Math.max(0.12, Math.abs(Math.cos(turn))), 1); g.fillStyle = Math.cos(turn) > 0 ? GOLD : '#8a7a4c'; g.strokeStyle = BLACK; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, s, 0, TAU); g.fill(); g.stroke(); g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, s * 0.62, 0, TAU); g.stroke(); };
    o.night(0.6, 200); o.sound('heave');
    fx.draw(all, (g, t) => { for (const c of rain) { const q = part(t, c.d, c.d + c.v); if (!q) continue; g.save(); g.globalAlpha = 1 - part(t, 0.94, 1); g.translate(c.x, q < 1 ? -30 + (c.y + 30) * q * q : c.y - Math.abs(Math.sin(part(t, c.d + c.v, c.d + c.v + 0.16) * Math.PI)) * 18 * U); if (q === 1) g.scale(1, 0.45); coin(g, c.s, q < 1 ? t * c.w : 0); g.restore(); } });
    for (const i of [0, 1, 2, 3]) setTimeout(() => o.sound('dice'), (380 + i * 190) * fx.pace);
    fx.draw(all + 330, (g, t) => { const ms = t * (all + 330), up = out(part(ms, 200, 900)), q = part(ms, all - 170, all) ** 2, end = 1 - part(ms, all + 60, all + 330); g.globalAlpha = up * end; g.translate(p.x + (150 * (1 - q)) * U, p.foot.y - (70 + Math.max(60, Math.min(330, p.foot.y / U - 215)) * up * (1 - q)) * U); g.rotate((0.9 + 0.35 * part(ms, 900, all - 170)) * (1 - q) - 0.12 * q); g.translate(0, 30 * k); g.scale(k, k); g.translate(0, -8); engrave(g, HAMMER, HAMMER_IN, { fill: '#1b181d', w: 1.8 }); });
    await o.step(all - 170); o.sound('sweep'); await o.step(170);
    o.sound('quake', 2); o.sound('anvil'); o.sound('loot'); o.flash(GOLD, 0.6); o.shake(1.6);
    fx.draw(1250, (g, t) => { const s = t * 1.25; g.save(); g.translate(p.x, p.foot.y - 20 * U); g.globalAlpha = (1 - t) * 0.9; g.fillStyle = GOLD; burst(g, rr, 50 * U * out(t), 420 * U * out(t)); g.restore(); for (const c of blast) { g.save(); g.globalAlpha = 1 - part(t, 0.7, 1); g.translate(p.x + Math.cos(c.a) * c.v * s, p.foot.y - 20 * U + Math.sin(c.a) * c.v * s + 720 * U * s * s); coin(g, c.s, t * c.w); g.restore(); } });
    fx.cracks(p.foot, GOLD, 220 * U); for (const d of [0, 1]) fx.wave(p.foot, d ? GOLD : BONE, (210 + d * 170) * U, 600 + d * 160); fx.slash(p, '#ffffff', 2 * o.s, 1.5); await o.step(640);
  },
  /** Entre les dalles, tout repousse en même temps. */
  async jardin(o) {
    const { fx, U, W, H } = o, c = o.hot ? GOLD : '#8fe3c4', all = 3000;
    const stem = (x, y, h, d) => { const bend = R(-0.5, 0.5), q = [[x, y]]; let a = -Math.PI / 2 + bend * 0.4, px = x, py = y; const k = 9; for (let i = 0; i < k; i++) { a += bend * 0.13 + R(-0.1, 0.1); px += Math.cos(a) * h / k; py += Math.sin(a) * h / k; q.push([px, py]); } return { q, d, k, petals: Math.floor(R(5, 9)), r: R(13, 25) * U, turn: R(0, 1), pale: Math.random() < 0.35 }; };
    const back = many(30, (i) => stem((i + R(0, 1)) / 30 * W, H * R(0.9, 1.02), H * R(0.28, 0.62), R(0, 0.22))), near = o.allies.flatMap((h) => many(4, () => stem(h.foot.x + R(-60, 60) * o.s, h.foot.y + R(-6, 16) * o.s, R(50, 120) * o.s, R(0.2, 0.36)))), seeds = many(70, () => ({ x: R(0, W), y: R(0.3, 1.1) * H, v: R(0.2, 0.6) * H, p: R(0, 6), r: R(1.5, 3.8) }));
    const plant = (g, t, s, z) => { const q = out(part(t, s.d, s.d + 0.3)) * s.k, open = out(part(t, s.d + 0.24, s.d + 0.42)); if (!q) return; for (const [w, col] of [[7 * z, BLACK], [2.6 * z, BONE]]) { g.strokeStyle = col; g.lineWidth = w * U; g.beginPath(); s.q.forEach(([x, y], i) => { if (i <= q) g.lineTo(x, y); }); g.stroke(); }
      for (let i = 2; i < q - 1; i += 2) { const [x, y] = s.q[i], d = i % 4 ? 1 : -1; g.save(); g.translate(x, y); g.rotate(d * 0.9); g.fillStyle = BLACK; g.strokeStyle = c; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(d * 11 * z * U, -12 * z * U, d * 26 * z * U, -5 * z * U); g.quadraticCurveTo(d * 12 * z * U, 5 * z * U, 0, 0); g.fill(); g.stroke(); g.restore(); }
      if (open) { const [x, y] = s.q[s.k], r = s.r * z * open; g.save(); g.translate(x, y); g.rotate(s.turn + t * 0.3); g.strokeStyle = BLACK; g.lineWidth = 2; g.fillStyle = s.pale ? BONE : c; for (let i = 0; i < s.petals; i++) { g.rotate(TAU / s.petals); g.beginPath(); g.ellipse(0, -r * 0.75, r * 0.36, r * 0.72, 0, 0, TAU); g.fill(); g.stroke(); } g.fillStyle = FIRE; g.beginPath(); g.arc(0, 0, r * 0.3, 0, TAU); g.fill(); g.stroke(); g.restore(); } };
    o.night(0.62, 300); o.sound('dawn');
    fx.draw(all, (g, t) => { g.globalAlpha = 1 - part(t, 0.84, 1); for (const s of back) plant(g, t, s, 1); });
    fx.draw(all, (g, t) => { const on = part(t, 0.3, 0.5), end = 1 - part(t, 0.84, 1); g.fillStyle = GOLD; for (const s of seeds) { g.globalAlpha = on * end * (0.4 + 0.6 * Math.abs(Math.sin(t * 9 + s.p))); g.beginPath(); g.arc(s.x + Math.sin(t * 4 + s.p) * 34 * U, s.y - s.v * t, s.r, 0, TAU); g.fill(); } g.globalAlpha = end; for (const s of near) plant(g, t, s, 0.62); });
    await o.step(820); o.sound('beam'); o.glare(1.6); for (const h of o.allies) { fx.pillar(h.foot, c, 260 * o.s, 1000); fx.motes(h, GOLD, 26, 1.4 * o.s); fx.wave(h.foot, c, 110 * o.s, 700); }
    await o.step(420); o.sound('chain'); o.shake(0.5);
    o.foes.forEach((f, n) => fx.draw(1150, (g, t) => { const q = out(part(t, 0, 0.45)), end = 1 - part(t, 0.8, 1); g.globalAlpha = end; for (const d of [-1, 1]) for (const [w, col] of [[9, BLACK], [3.4, c]]) { g.strokeStyle = col; g.lineWidth = w * o.s; g.beginPath(); for (let i = 0; i <= 26 * q; i++) { const a = i * 0.48 * d + n, y = f.foot.y - i * 4.1 * o.s, r = (34 - i * 0.75) * o.s; g.lineTo(f.foot.x + Math.cos(a) * r, y + Math.sin(a) * r * 0.35); } g.stroke(); } }, n * 50));
    await o.step(900);
  },
  /** Deux yeux s'ouvrent, grands comme des portes. Elle ne saute qu'une fois sur chacun. */
  async bete(o) {
    const { fx, U, W, H } = o, x = W / 2, y = H * 0.32, all = 1700, hair = many(90, (i) => ({ x: (i / 89 - 0.5) * 2, h: R(0.5, 1), l: R(-0.25, 0.25) })), prey = o.foes.slice(0, 3);
    o.night(0.95, 260); o.sound('hush');
    fx.draw(all, (g, t) => { const ms = t * all, open = out(part(ms, 260, 480)) * (1 - 0.95 * part(ms, 760, 800) * (1 - part(ms, 830, 900))), end = 1 - part(ms, 1520, all), lunge = part(ms, 1380, all) ** 2; g.translate(x, y); g.scale(1 + lunge * 1.5, 1 + lunge * 1.5); g.globalAlpha = end * part(ms, 200, 700) * 0.55; g.strokeStyle = BONE; g.lineWidth = 1.6; g.beginPath(); for (const h of hair) { const hx = h.x * 250 * U, hy = -120 * U * Math.cos(h.x * 1.4) + 40 * U; g.moveTo(hx, hy); g.lineTo(hx + (h.l + h.x * 0.5) * 70 * U, hy - 74 * h.h * U); } g.stroke();
      g.globalAlpha = end; for (const d of [-1, 1]) { g.save(); g.translate(d * 104 * U, 0); g.rotate(d * 0.22); glow(g, 0, 0, 130 * U, INK, 0.5 * open); g.globalAlpha = end; g.fillStyle = INK; g.beginPath(); g.ellipse(0, 0, 58 * U, 32 * U * open + 0.5, 0, 0, TAU); g.fill(); g.fillStyle = BLACK; g.beginPath(); g.ellipse(0, 0, (11 - 6 * part(ms, 900, 1100)) * U, 30 * U * open + 0.3, 0, 0, TAU); g.fill(); g.restore(); }
      const j = out(part(ms, 950, 1300)); if (j) { g.fillStyle = BONE; g.strokeStyle = BLACK; g.lineWidth = 2; for (const d of [-1, 1]) for (let i = -5; i <= 5; i++) { const tx = i * 30 * U, ty = (150 + d * -46 * j + Math.abs(i) * -6 * d) * U, L = (Math.abs(i) === 3 ? 52 : 28) * U * j; g.beginPath(); g.moveTo(tx - 13 * U, ty); g.lineTo(tx, ty + d * L); g.lineTo(tx + 13 * U, ty); g.fill(); g.stroke(); } } });
    await o.step(960); o.sound('grondement'); o.shake(0.8); await o.step(700); o.night(0.5, 200);
    let from = { x, y }; for (const [i, f] of prey.entries()) {
      const a = from, b = f; fx.draw(260, (g, t) => { g.fillStyle = BLACK; g.strokeStyle = INK; const at = (q) => [a.x + (b.x - a.x) * q, a.y + (b.y - a.y) * q - Math.sin(q * Math.PI) * 130 * U]; for (let k = 11; k >= 0; k--) { const [px, py] = at(Math.max(0, out(t) - k * 0.045)), z = (74 - k * 4.5) * U; g.save(); g.globalAlpha = 1 - k * 0.07; g.translate(px, py); g.rotate(k * 0.7); g.drawImage(puff('#1c2b2b', k), -z, -z, z * 2, z * 2); g.restore(); } const [hx, hy] = at(out(t)), dir = Math.sign(b.x - a.x) || 1; g.shadowColor = INK; g.shadowBlur = 18; for (const d of [-1, 1]) { g.fillStyle = INK; g.beginPath(); g.ellipse(hx + d * 17 * U + dir * 10 * U, hy - 8 * U, 12 * U, 6 * U, d * 0.3, 0, TAU); g.fill(); } g.shadowBlur = 0; g.fillStyle = BONE; for (let n = -3; n <= 3; n++) { g.beginPath(); g.moveTo(hx + dir * 10 * U + n * 10 * U - 5 * U, hy + 16 * U); g.lineTo(hx + dir * 10 * U + n * 10 * U, hy + 34 * U); g.lineTo(hx + dir * 10 * U + n * 10 * U + 5 * U, hy + 16 * U); g.fill(); } });
      o.sound('leap'); await o.step(210); o.sound('trap'); o.sound('blades'); o.flash(INK, 0.2); o.shake(0.7 + i * 0.3); fx.jaws({ x: b.x, y: b.y + 22 * U }, 2.3 * o.s); for (let k = 0; k < 4; k++) fx.slash({ x: b.x + (k - 1.5) * 20 * o.s, y: b.y }, k % 2 ? BONE : INK, 1.5 * o.s, 1.1, k * 28); fx.sparks(b, BLOOD, 24, { s: 1.7, up: 80 }); fx.smoke(b, INK, 1.1 * o.s); from = b; await o.step(250);
    }
    await o.step(280);
  },
  /** Le contrat se déplie, se déchire, et ce qu'il retenait s'échappe. */
  async rupture(o) {
    const { fx, U, W, H } = o, p = o.target ?? o.me, x = W / 2, y = H * 0.36, w = 104 * U, h = 138 * U, tear = many(13, (i) => [(i % 2 ? 9 : -9) * U * R(0.5, 1.3), (i / 12 * 2 - 1) * h]), lines = many(11, () => R(0.45, 0.95)), all = 1450, skull = new Path2D(shape('skull'));
    o.night(0.62, 200); o.sound('card');
    fx.draw(all, (g, t) => { const ms = t * all, q = out(part(ms, 0, 260)), rip = part(ms, 620, 820), off = part(ms, 820, all), end = 1 - part(ms, 1150, all); g.translate(x, y); g.globalAlpha = end;
      for (const d of [-1, 1]) { g.save(); g.translate(d * (16 * rip + 210 * off) * U, 260 * off * off * U); g.rotate(d * (0.07 * rip + 0.9 * off)); g.scale(1, q); g.beginPath(); tear.forEach(([a, b]) => g.lineTo(a, b)); g.lineTo(d * w, h); g.lineTo(d * w, -h); g.closePath(); g.fillStyle = '#e4d6b6'; g.fill(); g.strokeStyle = rip ? BLACK : '#e4d6b6'; g.lineWidth = 2.5; g.stroke(); g.strokeStyle = BLACK; g.clip(); g.lineWidth = 2; g.beginPath(); lines.forEach((l, i) => { const ly = (-0.8 + i * 0.125) * h; g.moveTo(-w * 0.8, ly); for (let k = 0; k < 18; k++) { const lx = (-0.8 + k / 17 * 1.6 * l) * w; g.lineTo(lx, ly + (k % 2 ? 3 : -3) * U); } }); g.stroke(); g.fillStyle = BLOOD; g.beginPath(); g.arc(0, h * 0.72, 25 * U, 0, TAU); g.fill(); g.stroke(); g.translate(-15 * U, h * 0.72 - 15 * U); g.scale(1.25 * U, 1.25 * U); g.lineWidth = 2; g.stroke(skull); g.restore(); } });
    await o.step(620); o.sound('blades'); o.shake(0.5); await o.step(190); o.sound('shatter'); o.flash(BLOOD, 0.35); fx.cut({ x, y }, BLOOD, Math.PI / 2); fx.sparks({ x, y }, '#e4d6b6', 34, { s: 1.9, ms: 800 });
    for (let i = 0; i < 7; i++) setTimeout(() => fx.orb({ x: x + R(-60, 60) * U, y: y + R(-60, 90) * U }, p, i % 2 ? '#ffa3b1' : BLOOD, { arc: R(-120, 170) * U, r: R(8, 13), ms: 520 }), i * 65 * fx.pace);
    await o.step(620); o.sound('cri'); o.sound('boom'); o.flash(BLOOD, 0.3); o.shake(1); fx.sigil({ x: p.x, y: p.y - 26 * o.s }, 'skull', BLOOD, 2.1 * o.s); fx.smoke(p, BLOOD, 1.6 * o.s); fx.wave(p.foot, BLOOD, 190 * o.s, 620); fx.sparks(p, '#ffa3b1', 26, { s: 1.7 }); fx.motes(o.me, '#c9f5e9', 20, 1.2 * o.s);
    await o.step(460);
  },
};

// --- Présentation de la carte, commune à toutes ----------------------------------------------------
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** Coupe la carte en éclats triangulaires (légendaire) ou en deux moitiés (épique). */
function pieces(box, legend, pace) {
  const inner = box.innerHTML, cut = [];
  if (legend) { const X = 4, Y = 5, pt = many((X + 1) * (Y + 1), (i) => { const x = i % (X + 1), y = Math.floor(i / (X + 1)); return [(x + (x && x < X ? R(-0.3, 0.3) : 0)) / X * 100, (y + (y && y < Y ? R(-0.3, 0.3) : 0)) / Y * 100]; }); for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) { const a = pt[y * (X + 1) + x], b = pt[y * (X + 1) + x + 1], c = pt[(y + 1) * (X + 1) + x + 1], d = pt[(y + 1) * (X + 1) + x]; cut.push([a, b, c], [a, c, d]); } } else cut.push([[0, 0], [100, 0], [100, 32], [0, 68]], [[0, 68], [100, 32], [100, 100], [0, 100]]);
  box.innerHTML = cut.map((p) => `<div class="g-bit" style="clip-path:polygon(${p.map(([x, y]) => `${x}% ${y}%`).join(',')});transform-origin:${p.reduce((s, q) => s + q[0], 0) / p.length}% ${p.reduce((s, q) => s + q[1], 0) / p.length}%">${inner}</div>`).join('');
  [...box.children].forEach((el, i) => { const p = cut[i], x = p.reduce((s, q) => s + q[0], 0) / p.length - 50, y = p.reduce((s, q) => s + q[1], 0) / p.length - 50, to = legend ? `translate3d(${x * R(4, 9)}px,${y * R(4, 8)}px,${R(-200, 320)}px) rotate3d(${R(-1, 1)},${R(-1, 1)},${R(-1, 1)},${R(200, 620)}deg)` : `translate(${i ? 90 : -90}px,${i ? 110 : -110}px) rotate(${i ? 16 : -16}deg)`; el.animate([{ transform: 'none', opacity: 1 }, { opacity: 1, offset: 0.45 }, { transform: to, opacity: 0 }], { duration: (legend ? 900 : 480) * pace, easing: 'cubic-bezier(.1,.7,.3,1)', fill: 'forwards' }); });
}
/**
 * Joue le spectacle d'une carte, et rend la main quand les coups doivent porter.
 * `v` : { K, html, name (héros), rarity, cls, from {x,y,w}, me, foot, target, foes, allies, cells, dread, s, hot }
 */
export async function spectacle(v, { fx, stage, sound }) {
  const legend = v.K.rar === 'legendaire', pace = Math.max(0.7, stage.pace), W = innerWidth, H = innerHeight, U = Math.min(W / 620, H / 720, 1.5), tint = v.hot ? FIRE : TINT[v.K.id] ?? BONE, el = document.createElement('div'), ground = [document.querySelector('#stage'), document.querySelector('#tags')];
  let leave, over = false; const skipped = new Promise((r) => { leave = r; }), born = performance.now();
  el.className = `grand ${legend ? 'g-legend' : 'g-epic'}`; el.style.setProperty('--tint', tint);
  el.innerHTML = `<div class="g-night"></div>${legend ? `<img class="g-mural" src="art/${v.K.id}.webp" alt=""><div class="g-halo"></div><div class="g-halo g-back"></div>` : `<div class="g-band"><i></i><img src="art/h-${v.cls}.webp" alt=""></div>`}<div class="g-relic"></div><div class="g-name"><small>${v.name} · ${v.rarity}</small><b>${[...v.K.name].map((c, i) => `<span style="--i:${i}">${c === ' ' ? '&nbsp;' : c}</span>`).join('')}</b></div><i class="g-bar"></i><i class="g-bar g-low"></i><div class="g-flash"></div><p class="g-pass">Toucher pour passer</p>`;
  const $ = (q) => el.querySelector(q), box = $('.g-relic'), night = $('.g-night'), moves = [];
  const move = (n, frames, ms, o = {}) => { const a = n.animate(frames, { duration: ms * pace, fill: 'forwards', easing: 'ease-out', ...o, delay: (o.delay ?? 0) * pace }); moves.push(a); return a; };
  const step = async (ms) => { await Promise.race([wait(ms * pace), skipped]); if (over) throw SKIP; };
  const quit = () => { if (performance.now() - born < 350 || over) return; over = true; leave(); }, key = (e) => { if (e.key === 'Escape' || e.key === ' ') { e.preventDefault(); e.stopImmediatePropagation(); quit(); } };
  const shade = (k, ms) => move(night, [{ opacity: getComputedStyle(night).opacity }, { opacity: k }], ms);
  const flash = (c, k) => { const f = $('.g-flash'); f.style.background = c; move(f, [{ opacity: k }, { opacity: 0 }], 380); };
  stage.onShow = stage.lazy = true; document.body.classList.add('cinema');
  const before = fx.pace; fx.pace = pace; box.innerHTML = v.html; document.body.append(el); el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); quit(); }); addEventListener('keydown', key, true);
  try {
    const tall = W < 760, k = Math.min((legend ? 0.47 : 0.42) * H / 204, (legend ? 0.66 : 0.56) * W / 156, legend ? 2.3 : 1.9), c = { x: W / 2, y: H * (tall ? 0.42 : 0.4) }, from = v.from ?? { ...v.me, w: 20 }, at = (p, z, more = '') => `translate(${p.x - 78}px,${p.y - 102}px) perspective(900px) scale(${z}) ${more}`, T1 = legend ? 900 : 400, hold = legend ? 1150 : 620;
    sound(legend ? 'legend' : 'epic'); shade(legend ? 0.94 : 0.72, legend ? 450 : 200);
    for (const n of ground) { n.style.transformOrigin = `${v.me.x}px ${v.me.y}px`; move(n, [{ transform: 'scale(1)' }, { transform: `scale(${legend ? 1.3 : 1.14})` }], T1 + hold); }
    if (legend) for (let i = 0; i < 5; i++) fx.motes({ x: W * (0.1 + i * 0.2), y: H * 0.8 }, tint, 12, 3 * U);
    move(box, [{ transform: at(from, from.w / 156, 'rotateY(0deg)') }, { transform: at(c, k, `rotateY(${legend ? 1080 : 360}deg)`) }], T1, { easing: legend ? 'cubic-bezier(.3,.1,.2,1)' : 'cubic-bezier(.2,.7,.2,1)' });
    el.classList.add('g-in'); await step(T1 - (legend ? 130 : 90));
    // La carte se pose : tout part d'elle.
    el.classList.add('g-struck'); el.style.setProperty('--y', `${c.y}px`); flash(tint, legend ? 0.5 : 0.25); stage.shake = legend ? 0.9 : 0.45; fx.sparks(c, tint, legend ? 60 : 26, { s: legend ? 3.2 : 2, ms: legend ? 1000 : 600 }); fx.wave(c, tint, W * (legend ? 0.7 : 0.45), legend ? 900 : 600);
    await step(130); move(box, [{ transform: at(c, k, 'rotateY(0deg) rotateX(0deg)') }, { transform: at(c, k * 1.05, 'rotateY(-13deg) rotateX(7deg)'), offset: 0.3 }, { transform: at(c, k * 1.08, 'rotateY(12deg) rotateX(-5deg)'), offset: 0.75 }, { transform: at(c, k * 1.12, 'rotateY(0deg)') }], hold, { easing: 'ease-in-out' });
    await step(hold * 0.45); if (legend) fx.motes({ x: c.x, y: c.y + 100 * k }, tint, 26, 3 * U); await step(hold * 0.55);
    // Elle se brise, et le plateau reprend sa place.
    sound(legend ? 'shatter' : 'blades'); stage.shake = legend ? 1 : 0.5; if (!legend) fx.cut(c, tint, Math.atan2(-0.36 * 204, 156)); pieces(box, legend, pace); fx.sparks(c, tint, legend ? 50 : 20, { s: 2.6, ms: 800 }); flash(tint, 0.3);
    el.classList.add('g-open'); for (const n of ground) move(n, [{ transform: `scale(${legend ? 1.3 : 1.14})` }, { transform: 'scale(1)' }], 260, { easing: 'cubic-bezier(.3,0,.2,1)' });
    stage.lazy = false; await step(legend ? 380 : 270);
    await SCENES[v.K.id]?.({ ...v, fx, U, W, H, step, sound, flash, night: shade, shake: (n) => { stage.shake = n; }, glare: (n) => { stage.flicker = n; }, dark: (n) => { stage.power = n; } });
  } catch (e) { if (e !== SKIP) console.error(e); } finally { // quoi qu'il arrive, la partie continue
    removeEventListener('keydown', key, true); stage.onShow = stage.lazy = false; document.body.classList.remove('cinema'); if (over) fx.clear(); fx.pace = before; el.style.pointerEvents = 'none';
    for (const n of ground) { n.style.transformOrigin = ''; } for (const a of moves) if (ground.includes(a.effect?.target)) a.cancel();
    const end = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: over ? 140 : 450, fill: 'forwards' }); setTimeout(() => { el.remove(); end.cancel(); stage.power = 1; }, over ? 160 : 470);
  }
}
