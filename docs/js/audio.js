// Son : de vrais impacts (pierre, lame, bois, métal) superposés à des basses et à des cordes
// synthétisées, le tout dans la réverbération d'une grande salle. La nappe s'amincit avec la lanterne.
const BANK = { card: 3, cloth: 2, slash: 4, coins: 2, door: 2, creak: 1, pot: 1, tap: 2, punch: 5, stone: 5, plate: 3, wood: 3, glass: 3, bell: 2 };
const files = new Map(), clips = new Map();
let ctx, master, dry, hall;
export const levels = { fx: 0.8, music: 0.55 };
try {
  Object.assign(levels, JSON.parse(localStorage.getItem('vp-levels')));
} catch { /* stockage indisponible */ }

async function load(file) {
  const r = await fetch(new URL(`../audio/${file}.mp3`, import.meta.url));
  if (!r.ok) throw new Error(`${file} : ${r.status}`);
  return r.arrayBuffer();
}
for (const [name, n] of Object.entries(BANK)) for (let i = 0; i < n; i++) {
  files.set(name + i, load(`${name}${i}`).catch(() => load(`${name}${i}`)).catch(() => null)); // un second essai si le réseau flanche
}

/** Construit la table de mixage. Accepte un OfflineAudioContext, pour les tests. */
export async function setup(context) {
  ctx = context;
  const glue = ctx.createDynamicsCompressor(), clip = ctx.createWaveShaper();
  master = ctx.createGain();
  master.gain.value = levels.fx;
  glue.threshold.value = -16; glue.ratio.value = 4; glue.attack.value = 0.004; glue.release.value = 0.18;
  clip.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 1.3) * 0.92);
  master.connect(glue).connect(clip).connect(ctx.destination);
  dry = ctx.createGain(); dry.connect(master);
  // Réponse d'une salle de pierre : bruit décroissant, de plus en plus sourd.
  const len = Math.floor(ctx.sampleRate * 2.4), ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    let lp = 0;
    for (let i = 0; i < len; i++) { const t = i / len; lp += (Math.random() * 2 - 1 - lp) * (0.65 * (1 - t) ** 2 + 0.05); d[i] = lp * (1 - t) ** 3.2; }
  }
  const room = ctx.createConvolver(), pre = ctx.createDelay(0.1), level = ctx.createGain();
  room.buffer = ir; pre.delayTime.value = 0.018; level.gain.value = 0.75;
  hall = ctx.createGain(); hall.connect(pre).connect(room).connect(level).connect(master);
  await Promise.all([...files].map(async ([k, p]) => {
    const raw = await p;
    if (!raw) return;
    try {
      const buf = await ctx.decodeAudioData(raw.slice(0)), d = buf.getChannelData(0);
      let peak = 0, start = 0;
      for (const v of d) peak = Math.max(peak, Math.abs(v));
      while (start < d.length && Math.abs(d[start]) < peak * 0.03) start++; // saute le silence d'encodage
      clips.set(k, { buf, start: Math.max(0, start / ctx.sampleRate - 0.002), gain: 0.9 / (peak || 1) });
    } catch { /* extrait illisible : on s'en passe */ }
  }));
}

function out(node, vol, wet, pan = 0) {
  const g = ctx.createGain(), p = ctx.createStereoPanner(), w = ctx.createGain();
  g.gain.value = vol; p.pan.value = pan; w.gain.value = wet;
  node.connect(g).connect(p);
  p.connect(dry); p.connect(w).connect(hall);
}
const last = {};
/** Joue un extrait au hasard dans sa famille, jamais deux fois le même de suite. */
function hit(name, { vol = 0.6, rate = 1, at = 0, wet = 0.25, pan = 0, low = 0 } = {}) {
  const n = BANK[name];
  let i = Math.floor(Math.random() * n);
  if (n > 1 && i === last[name]) i = (i + 1) % n;
  last[name] = i;
  const c = clips.get(name + i);
  if (!c) return;
  const s = ctx.createBufferSource();
  s.buffer = c.buf;
  s.playbackRate.value = rate * (0.96 + Math.random() * 0.08);
  let node = s;
  if (low) { node = ctx.createBiquadFilter(); node.type = 'lowpass'; node.frequency.value = low; s.connect(node); }
  out(node, vol * c.gain, wet, pan);
  s.start(ctx.currentTime + at, c.start);
}
/** Basse de choc : une note qui plonge. */
function sub(vol, { from = 130, to = 36, dur = 0.5, at = 0 } = {}) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur * 0.35);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); out(g, vol, 0.08);
  o.start(t); o.stop(t + dur + 0.02);
}
/** Souffle d'air filtré : montée avant un grand coup, ou sifflement. */
function air(vol, { from = 300, to = 3000, dur = 0.4, at = 0, swell = true, q = 1.4 } = {}) {
  const t = ctx.currentTime + at, n = Math.ceil(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) { const x = i / n; d[i] = (Math.random() * 2 - 1) * (swell ? x ** 2.4 * Math.min(1, (1 - x) * 30) : Math.sin(Math.PI * x) ** 2); }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
  s.buffer = b; f.type = 'bandpass'; f.Q.value = q;
  f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
  s.connect(f); out(f, vol, 0.3); s.start(t);
}
/** Corde pincée (Karplus-Strong) : cordes graves et lointaines. */
const strings = new Map();
function lute(freq, { vol = 0.4, at = 0, pan = 0, wet = 0.5, steel = false } = {}) {
  const key = freq + (steel ? 's' : ''), soft = steel ? 0.12 : 0.5; // une corde d'acier perd moins ses aigus
  let b = strings.get(key);
  if (!b || b.sampleRate !== ctx.sampleRate) {
    const sr = ctx.sampleRate, len = Math.floor(sr * 1.9), N = Math.round(sr / freq - soft); // compense le retard du filtre
    b = ctx.createBuffer(1, len, sr);
    const d = b.getChannelData(0);
    let prev = 0, mean = 0;
    for (let i = 0; i < N; i++) { prev += (Math.random() * 2 - 1 - prev) * (steel ? 0.95 : 0.55); d[i] = prev; mean += prev / N; }
    for (let i = 0; i < N; i++) d[i] -= mean; // un décalage constant, inaudible, fausserait le volume
    for (let i = N; i < len; i++) d[i] = 0.997 * (d[i - N] * (1 - soft) + d[i - N - (i > N ? 1 : 0)] * soft);
    for (let i = 0; i < 2000; i++) d[len - 1 - i] *= i / 2000;
    // Chaque corde part d'un bruit aléatoire : on égalise son niveau.
    let power = 0;
    const head = Math.floor(sr * 0.3);
    for (let i = 0; i < head; i++) power += d[i] * d[i];
    const level = 0.13 / Math.sqrt(power / head || 1);
    for (let i = 0; i < len; i++) d[i] *= level;
    strings.set(key, b);
  }
  const s = ctx.createBufferSource();
  s.buffer = b; out(s, vol, wet, pan); s.start(ctx.currentTime + at);
}
/** Son frappé : des partiels [rapport, niveau, durée] qui s'éteignent chacun à leur rythme. */
function struck(freq, partials, { vol = 0.3, wet = 0.5, at = 0 } = {}) {
  const t = ctx.currentTime + at, mix = ctx.createGain();
  for (const [ratio, level, dur] of partials) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = freq * ratio;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(level, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(mix);
    o.start(t); o.stop(t + dur + 0.02);
  }
  out(mix, vol, wet);
}

const N = { D2: 73.4, A2: 110, D3: 146.8, F3: 174.6, A3: 220, Bb3: 233.1, D4: 293.7, E4: 329.6, F4: 349.2, A4: 440, D5: 587.3 };
const strum = (notes, step, o = {}) => notes.forEach((n, i) => lute(N[n], { ...o, at: (o.at ?? 0) + i * step }));
/** La musique s'efface un moment derrière un grand coup. */
function duck(s) { if (!deck) return; const g = deck.level.gain, v = levels.music * 0.6, t = ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(v * 0.3, t, 0.12); g.setTargetAtTime(v, t + s, 0.7); }
const SOUNDS = {
  tap: () => hit('tap', { vol: 0.5, rate: 1.4, wet: 0.05 }),
  card: () => { hit('card', { vol: 0.6, wet: 0.12 }); hit('tap', { vol: 0.3, at: 0.06, wet: 0.1 }); },
  boost: () => { air(0.5, { from: 300, to: 2600, dur: 0.35 }); struck(587, [[1, 1, 0.9], [2.4, 0.4, 0.4]], { vol: 0.12, wet: 0.8, at: 0.1 }); },
  step: () => { hit('tap', { vol: 0.35, rate: 0.7, wet: 0.2 }); hit('cloth', { vol: 0.15 }); },
  hit: ({ n = 3 } = {}) => { const v = Math.min(0.9, 0.35 + n * 0.06); hit('slash', { vol: v * 0.6 }); hit('punch', { vol: v, wet: 0.15 }); if (n > 5) { hit('stone', { vol: v * 0.6, rate: 0.8 }); sub(v * 0.5); } },
  block: () => hit('plate', { vol: 0.45, rate: 1.2, wet: 0.4 }),
  plate: () => { hit('pot', { vol: 0.5, rate: 1.3 }); hit('glass', { vol: 0.5, wet: 0.4 }); },
  guard: () => hit('plate', { vol: 0.28, rate: 0.9, wet: 0.35 }),
  heal: () => strum(['D4', 'F4', 'A4'], 0.07, { vol: 0.22 }),
  die: () => { hit('creak', { vol: 0.35, rate: 0.8 }); for (let i = 0; i < 4; i++) hit('stone', { vol: 0.32 - i * 0.05, rate: 0.8 + Math.random() * 0.5, at: i * 0.07, wet: 0.4 }); },
  fall: () => { hit('cloth', { vol: 0.6 }); hit('stone', { vol: 0.6, rate: 0.6, at: 0.12 }); sub(0.6, { from: 80, to: 28, dur: 0.9, at: 0.1 }); strum(['F3', 'D3', 'A2'], 0.2, { vol: 0.3, at: 0.15 }); },
  // Une braise qui part : souffle descendant, et la pièce qui tombe de l'autre côté.
  spend: () => { air(0.3, { from: 1800, to: 240, dur: 0.4, swell: false }); hit('coins', { vol: 0.14, rate: 0.6, at: 0.3, wet: 0.9 }); },
  ember: () => { air(0.35, { from: 260, to: 2200, dur: 0.4 }); strum(['A3', 'D4', 'A4'], 0.08, { vol: 0.24 }); },
  scheme: () => { sub(0.6, { from: 52, to: 31, dur: 1.6 }); hit('creak', { vol: 0.5, rate: 0.5, wet: 0.8 }); hit('door', { vol: 0.4, rate: 0.5, at: 0.5, wet: 0.8 }); },
  door: () => { hit('door', { vol: 0.6, rate: 0.8, wet: 0.5 }); hit('creak', { vol: 0.35, at: 0.05 }); },
  smoke: () => { air(0.5, { from: 2600, to: 260, dur: 1.1, swell: false, q: 0.5 }); hit('cloth', { vol: 0.4, rate: 0.6, wet: 0.5 }); },
  slip: () => { air(0.5, { from: 1500, to: 90, dur: 0.42, swell: false, q: 0.8 }); sub(0.4, { from: 90, to: 38, dur: 0.5, at: 0.1 }); air(0.45, { from: 120, to: 2000, dur: 0.4, at: 0.55 }); hit('cloth', { vol: 0.5, rate: 0.7, at: 0.92, wet: 0.6 }); },
  // Grandes cartes
  legend: () => { duck(5); air(0.55, { from: 90, to: 2600, dur: 0.82 }); sub(0.5, { from: 42, to: 60, dur: 1 }); strum(['D2', 'A2', 'D3', 'F3', 'A3', 'D4'], 0.11, { vol: 0.3, wet: 0.9, at: 0.1 }); hit('stone', { vol: 0.9, rate: 0.55, at: 0.8, wet: 0.7 }); hit('bell', { vol: 0.5, rate: 0.5, at: 0.8, wet: 1 }); sub(1, { from: 120, to: 28, dur: 1.5, at: 0.8 }); strum(['D3', 'A3', 'D4', 'F4', 'A4', 'D5'], 0.02, { vol: 0.34, wet: 0.9, at: 0.82 }); },
  epic: () => { duck(3); air(0.45, { from: 200, to: 3000, dur: 0.34 }); hit('stone', { vol: 0.7, rate: 0.7, at: 0.32, wet: 0.5 }); hit('plate', { vol: 0.35, rate: 0.6, at: 0.32, wet: 0.7 }); sub(0.8, { from: 110, to: 34, dur: 0.8, at: 0.32 }); strum(['D3', 'A3', 'D4', 'F4'], 0.02, { vol: 0.3, wet: 0.8, at: 0.33 }); },
  shatter: () => { for (let i = 0; i < 6; i++) hit('glass', { vol: 0.5 - i * 0.06, rate: 0.7 + i * 0.17, at: i * 0.045, wet: 0.7 }); hit('stone', { vol: 0.6, rate: 0.8 }); sub(0.7, { from: 100, to: 32, dur: 0.6 }); },
  toll: (i = 0) => { const v = 0.3 + i * 0.07; struck(73.4, [[0.5, 0.7, 3.5], [1, 1, 3], [1.19, 0.6, 2.2], [1.5, 0.45, 1.8], [2, 0.6, 1.5], [2.74, 0.35, 0.9], [4.07, 0.2, 0.5]], { vol: v, wet: 0.9 }); hit('bell', { vol: v, rate: 0.35, wet: 1 }); sub(0.5 + i * 0.2, { from: 90, to: 32, dur: 1 }); },
  eclipse: () => { air(0.4, { from: 1800, to: 90, dur: 1.3 }); sub(0.5, { from: 58, to: 32, dur: 2.2 }); strum(['A3', 'F3', 'D3', 'A2', 'D2'], 0.25, { vol: 0.3, wet: 1 }); },
  dawn: () => { strum(['D3', 'A3', 'D4', 'E4', 'F4', 'A4', 'D5'], 0.19, { vol: 0.28, wet: 1 }); air(0.4, { from: 250, to: 3600, dur: 1.45 }); },
  beam: () => { struck(587.3, [[1, 1, 1.8], [1.5, 0.6, 1.5], [2, 0.5, 1.1], [3, 0.3, 0.7]], { vol: 0.2, wet: 1 }); hit('bell', { vol: 0.35, rate: 0.9, wet: 1 }); sub(0.9, { from: 130, to: 34, dur: 1.1 }); air(0.4, { from: 3400, to: 300, dur: 0.8, swell: false }); },
  charge: () => { air(0.5, { from: 120, to: 3200, dur: 0.95, q: 3 }); sub(0.45, { from: 38, to: 62, dur: 1 }); },
  zap: () => { air(0.7, { from: 5200, to: 500, dur: 0.16, swell: false, q: 0.6 }); hit('slash', { vol: 0.35, rate: 1.7 }); hit('stone', { vol: 0.5, rate: 0.9, at: 0.03 }); sub(0.7, { from: 160, to: 38, dur: 0.45 }); },
  blades: () => { for (let i = 0; i < 4; i++) hit('slash', { vol: 0.45, rate: 1.1 + i * 0.14, at: i * 0.07, wet: 0.4 }); },
  quake: (i = 0) => { hit('stone', { vol: 0.8, rate: 0.62 - i * 0.07, wet: 0.5 }); hit('punch', { vol: 0.7, rate: 0.7 }); sub(0.75 + i * 0.15, { from: 110, to: 28, dur: 0.6 + i * 0.3 }); },
  boom: () => { hit('glass', { vol: 0.6, rate: 0.7, wet: 0.5 }); hit('stone', { vol: 0.9, rate: 0.45, wet: 0.7 }); sub(1, { from: 150, to: 26, dur: 1.5 }); air(0.7, { from: 1600, to: 90, dur: 1, swell: false, q: 0.5 }); },
  hush: () => { air(0.3, { from: 900, to: 120, dur: 0.5 }); for (const at of [0.15, 0.55]) sub(0.6, { from: 62, to: 40, dur: 0.3, at }); hit('creak', { vol: 0.35, rate: 1.3, at: 0.25 }); },
  arrow: () => { hit('wood', { vol: 0.5, rate: 1.7, wet: 0.1 }); air(0.3, { from: 2400, to: 500, dur: 0.18, swell: false }); },
  leap: () => { hit('cloth', { vol: 0.4, rate: 1.5 }); air(0.22, { from: 400, to: 1600, dur: 0.25 }); },
  heave: () => { hit('creak', { vol: 0.35, rate: 0.55, wet: 0.4 }); hit('stone', { vol: 0.5, rate: 0.5, at: 0.36 }); sub(0.5, { from: 70, to: 34, dur: 0.5, at: 0.36 }); },
  foes: () => { sub(0.22, { from: 64, to: 46, dur: 0.5 }); hit('wood', { vol: 0.2, rate: 0.6, wet: 0.5 }); },
  round: () => strum(['D3', 'A3'], 0.1, { vol: 0.2 }),
  slam: () => { hit('plate', { vol: 0.7, rate: 0.5, wet: 0.5 }); hit('stone', { vol: 0.8, rate: 0.6 }); sub(0.9, { dur: 0.8 }); hit('coins', { vol: 0.5, rate: 0.7, at: 0.04 }); },
  // La Nef
  grondement: () => { sub(1, { from: 62, to: 27, dur: 1.9 }); struck(55, [[1, 1, 2.4], [1.5, 0.5, 2], [2.02, 0.5, 1.6]], { vol: 0.34, wet: 1 }); for (let i = 0; i < 3; i++) hit('stone', { vol: 0.6, rate: 0.5 + i * 0.08, at: 0.18 + i * 0.13, wet: 0.6 }); },
  appel: () => { for (let i = 0; i < 3; i++) struck(220, [[1, 1, 2], [1.19, 0.5, 1.6], [2.4, 0.3, 1]], { vol: 0.2, wet: 1, at: i * 0.26 }); hit('creak', { vol: 0.5, rate: 0.6, at: 0.5, wet: 0.7 }); },
  cri: () => { air(0.7, { from: 900, to: 5200, dur: 0.5, q: 5 }); struck(932, [[1, 1, 1.1], [1.06, 0.9, 1], [1.5, 0.5, 0.8], [2.1, 0.4, 0.5]], { vol: 0.24, wet: 1 }); hit('glass', { vol: 0.5, rate: 1.3, at: 0.3, wet: 0.8 }); },
  choke: () => { air(0.5, { from: 2400, to: 130, dur: 0.3, swell: false, q: 2 }); hit('glass', { vol: 0.5, rate: 0.6, wet: 0.6 }); hit('cloth', { vol: 0.5, at: 0.05 }); },
  // Le lit du soleil
  call: () => { for (let i = 0; i < 3; i++) struck(196 * [1, 1.189, 1.5][i], [[1, 1, 0.8], [2, 0.3, 0.5]], { vol: 0.13, wet: 0.9, at: i * 0.13 }); air(0.2, { from: 500, to: 1300, dur: 0.5, q: 4 }); },
  rally: () => { strum(['D3', 'A3', 'D4', 'F4', 'A4'], 0.06, { vol: 0.32, wet: 0.9 }); air(0.5, { from: 200, to: 3000, dur: 0.6 }); hit('bell', { vol: 0.35, rate: 1.2, at: 0.25, wet: 1 }); sub(0.7, { from: 50, to: 90, dur: 0.8 }); },
  iron: () => { hit('creak', { vol: 0.7, rate: 0.4, wet: 0.7 }); hit('plate', { vol: 0.9, rate: 0.35, at: 0.55, wet: 0.9 }); hit('stone', { vol: 0.9, rate: 0.45, at: 0.55 }); sub(1, { from: 90, to: 24, dur: 1.8, at: 0.55 }); air(0.6, { from: 2600, to: 90, dur: 1, swell: false, at: 0.5 }); },
  // La Forge
  anvil: () => { struck(620, [[1, 1, 1.1], [2.76, 0.6, 0.8], [5.4, 0.35, 0.5], [8.9, 0.2, 0.3]], { vol: 0.2, wet: 0.7 }); hit('plate', { vol: 0.5, rate: 0.8 }); sub(0.5, { from: 90, to: 40, dur: 0.3 }); },
  sear: () => { air(0.45, { from: 5200, to: 1500, dur: 0.55, swell: false, q: 0.7 }); hit('cloth', { vol: 0.2, rate: 1.6 }); },
  snuff: () => { air(0.6, { from: 2200, to: 110, dur: 0.6, swell: false }); struck(311, [[1, 0.7, 1.6], [1.5, 0.3, 1]], { vol: 0.13, wet: 1, at: 0.15 }); sub(0.5, { from: 70, to: 32, dur: 0.9, at: 0.1 }); },
  sweep: () => { air(0.8, { from: 300, to: 2400, dur: 0.4 }); hit('slash', { vol: 0.6, rate: 0.6, at: 0.2 }); air(0.6, { from: 2600, to: 180, dur: 0.8, swell: false, at: 0.35 }); sub(0.9, { from: 95, to: 30, dur: 0.9, at: 0.25 }); },
  chain: () => { for (let i = 0; i < 4; i++) hit('coins', { vol: 0.4, rate: 0.7 + i * 0.08, at: i * 0.05, wet: 0.3 }); hit('plate', { vol: 0.4, rate: 1.3, at: 0.18 }); },
  trap: () => { hit('plate', { vol: 0.7, rate: 1.25, wet: 0.4 }); hit('wood', { vol: 0.5, rate: 0.7, wet: 0.4 }); },
  dice: () => { for (let i = 0; i < 6; i++) hit('wood', { vol: 0.35 - i * 0.03, rate: 1.5 + Math.random() * 0.5, at: i * 0.12 + Math.random() * 0.05, wet: 0.1 }); },
  loot: () => { hit('coins', { vol: 0.45 }); strum(['D4', 'A4', 'D5'], 0.09, { vol: 0.28 }); },
  won: () => { strum(['D3', 'A3', 'D4', 'F4', 'A4', 'D5'], 0.11, { vol: 0.36, wet: 0.8 }); hit('bell', { vol: 0.35, rate: 0.8, at: 0.6, wet: 0.9 }); },
  lost: () => { strum(['A3', 'F3', 'E4', 'D3', 'A2', 'D2'], 0.28, { vol: 0.38, wet: 0.9 }); hit('bell', { vol: 0.5, rate: 0.35, at: 1.4, wet: 1 }); },
  alert: () => strum(['D4', 'A4'], 0.11, { vol: 0.3 }),
};

/** Ouvre la sortie audio à la demande. Renvoie null si le navigateur n'en a pas. */
export function boot() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!ctx && Ctx) { setup(new Ctx({ latencyHint: 'interactive' })); wake(); } // la musique n'attend pas que les bruitages soient décodés
  return ctx ?? null;
}
/** Dès que la sortie est ouverte, la musique part. Les gestes ci-dessous la réveillent si le navigateur l'avait retenue. */
function wake() { const go = () => { if (ctx.state !== 'running') return; ctx.removeEventListener('statechange', go); ambience(warmth, tune); }; ctx.addEventListener('statechange', go); go(); }
/** Ouvre le son. Sans geste du joueur, le navigateur peut refuser : renvoie alors faux, et il faut rappeler `enter` depuis un clic. */
export async function enter(ms = 400) {
  try { if (!boot()) return true; if (ctx.state !== 'running') await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, ms))]); return ctx.state === 'running'; } catch { return true; }
}
export function play(name, arg) {
  if (!levels.fx || !navigator.userActivation?.hasBeenActive) return;
  try { if (!boot()) return; if (ctx.state === 'suspended') ctx.resume(); SOUNDS[name]?.(arg); } catch (e) { console.warn('son', e); }
}
for (const e of ['click', 'touchend', 'keydown']) addEventListener(e, () => { if (ctx?.state !== 'running') enter(); }, { capture: true, passive: true }); // au doigt, `pointerdown` ne compte pas comme un geste
const first = new Audio(new URL('../audio/accueil.m4a', import.meta.url)); first.preload = 'auto'; // déjà chargé quand la porte s'ouvre

// --- Nappe : un bourdon, et des voix qui s'éteignent une à une quand la lanterne baisse ---------
let pad = null, warmth = 1, tune = null;
// Morceaux : plusieurs versions qui s'enchaînent en fondu, lues au fil de l'eau pour ménager la mémoire des téléphones.
const TUNES = { accueil: ['accueil'], exploration: ['exploration'], combat: ['combat1', 'combat2'], concierge: ['concierge'],
  nef: ['nef'], choeur: ['choeur'], forge: ['forge'], allumeur: ['allumeur'], couvrefeu: ['couvrefeu'], aube: ['aube'], remontee: ['remontee'], victoire: ['victoire'], defaite: ['defaite'] }, FADE = 5;
const ONCE = { victoire: 'accueil', aube: 'accueil', defaite: null }; // joués une fois jusqu'à la dernière note, puis ce qui suit
const paused = {}; // ces morceaux reprennent là où un combat les a coupés, au lieu de toujours rejouer leur début
let deck = null;
function cue(name) {
  const el = name === 'accueil' && !first.used ? first : new Audio(new URL(`../audio/${name}.m4a`, import.meta.url)), g = ctx.createGain();
  first.used ||= el === first; el.preload = 'auto'; g.gain.value = 0;
  ctx.createMediaElementSource(el).connect(g).connect(deck.lamp);
  const t = { el, g, stop: () => { clearTimeout(t.timer); g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setTargetAtTime(0, ctx.currentTime, 0.8); setTimeout(() => { el.pause(); el.removeAttribute('src'); el.load(); g.disconnect(); }, 5000); } };
  el.addEventListener('timeupdate', () => { if (deck.now === t && !(deck.name in ONCE) && el.duration - el.currentTime < FADE) next(); });
  el.addEventListener('ended', () => { if (deck.now === t) next(); });
  el.play().then(() => g.gain.setTargetAtTime(1, ctx.currentTime, 1.3)).catch(() => { if (deck.now === t) deck.now = deck.name = null; }); // refusé par le navigateur, ou fichier absent : on garde la nappe
  return t;
}
function next(from = 0) { if (deck.now && deck.name in ONCE) { deck.now.stop(); deck.now = null; deck.after = ONCE[deck.name]; if (!deck.after) return; } const l = TUNES[deck.after ?? deck.name]; deck.now?.stop(); deck.i = (deck.i + 1) % l.length; deck.now = cue(l[deck.i]); if (from) deck.now.el.currentTime = from; }
/** Lance, change ou coupe le morceau, puis l'étouffe à mesure que la lanterne baisse. */
function score(name, light) {
  if (!deck) {
    const lamp = ctx.createBiquadFilter(), level = ctx.createGain(); lamp.type = 'lowpass'; lamp.Q.value = 0.4; level.gain.value = levels.music * 0.6;
    lamp.connect(level).connect(ctx.destination); deck = { lamp, level, name: null, now: null, i: Math.floor(Math.random() * 2) };
  }
  if (!levels.music) name = null;
  if (deck.name !== name) { if (deck.now && ['accueil', 'exploration', 'remontee'].includes(deck.name)) paused[deck.name] = deck.now.el.currentTime; deck.now?.stop(); deck.now = null; deck.name = name; deck.after = null; if (name) next(paused[name]); }
  deck.lamp.frequency.setTargetAtTime(260 * 62 ** Math.min(1, light * 1.25), ctx.currentTime, 1.2); // 0 braise : 260 Hz ; 8 et plus : tout le spectre
}
export const playing = () => deck?.now && { name: deck.name, at: deck.now.el.currentTime, gain: deck.now.g.gain.value, cut: deck.lamp.frequency.value }; // pour les essais
export function ambience(light, name = null) {
  warmth = light; tune = name;
  if (!ctx || !master || ctx.state === 'suspended') return; // la musique partira au réveil, depuis son début
  if (!pad) {
    pad = { out: ctx.createGain(), voices: [] };
    pad.out.gain.value = levels.music * 0.5; pad.out.connect(ctx.destination);
    const wet = ctx.createGain(); wet.gain.value = 0.5; pad.out.connect(wet).connect(hall);
    for (const [f, from, vol] of [[36.7, 0, 0.5], [73.4, 0, 0.22], [110, 0.15, 0.1], [146.8, 0.35, 0.07], [220, 0.55, 0.045], [174.6, 0.55, 0.045], [329.6, 0.75, 0.022], [440, 0.85, 0.014]]) {
      const g = ctx.createGain(), lp = ctx.createBiquadFilter(); g.gain.value = 0; lp.frequency.value = f * 3.2;
      for (const d of [-3.5, 3.5]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d; o.connect(lp); o.start(); }
      const lfo = ctx.createOscillator(), depth = ctx.createGain(), swell = ctx.createGain(); lfo.frequency.value = 0.05 + Math.random() * 0.07; depth.gain.value = 0.35; swell.gain.value = 0.65; lfo.connect(depth).connect(swell.gain); lfo.start();
      lp.connect(swell).connect(g).connect(pad.out);
      pad.voices.push({ g, from, vol });
    }
  }
  score(name, light);
  for (const v of pad.voices) v.g.gain.setTargetAtTime(light < v.from || (deck.now && v.from) ? 0 : deck.now ? v.vol * (light < 0.3 ? 0.8 : 0.35) : v.vol, ctx.currentTime, 1.6);
}
/** Règle un volume ('fx' ou 'music'), de 0 à 1, et le mémorise. */
export function setVolume(kind, v) {
  levels[kind] = v;
  if (ctx) { if (kind === 'fx') master.gain.setTargetAtTime(v, ctx.currentTime, 0.02); else { pad?.out.gain.setTargetAtTime(v * 0.5, ctx.currentTime, 0.1); deck?.level.gain.setTargetAtTime(v * 0.6, ctx.currentTime, 0.1); if (deck && !v !== !deck.now) ambience(warmth, tune); } }
  try { localStorage.setItem('vp-levels', JSON.stringify(levels)); } catch { /* stockage indisponible */ }
}
