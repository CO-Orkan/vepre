// Comment chaque figurine bouge. Une pose est une poignée de nombres ; un geste, une suite de poses.
// Angles en radians, positifs vers l'avant (sens des aiguilles d'une montre quand la figurine regarde à droite).
//   bend : le buste se penche · sq : tassé (<1) ou étiré (>1) · tilt : toute la figurine bascule avec son socle
//   a, ax, ay : bras armé (angle, décalage) · b, bx, by : autre bras · f : pas vers la cible, en cases
//   g : part du chemin jusqu'au contact (1 = au corps à corps) · y : hauteur · w : écart sur le côté
export const REST = { bend: 0, sq: 1, tilt: 0, a: 0, ax: 0, ay: 0, b: 0, bx: 0, by: 0, f: 0, g: 0, y: 0, w: 0 };
const ease = { io: (t) => t * t * (3 - 2 * t), in: (t) => t * t * t, out: (t) => 1 - (1 - t) ** 3, back: (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2, lin: (t) => t };
export const curve = (n) => ease[n] ?? ease.io;

// Une étape : [durée, pose, courbe, { hit: le coup porte, trail: l'arme laisse une traînée }]
const back = (ms = 300) => [ms, {}, 'io'];
/** Armer, tenir un instant, frapper, suivre le geste, revenir. */
const swing = (up, down, { wind = 190, hold = 60, blow = 105, past = 110, home = 300, trail = 'a' } = {}) => {
  const end = Object.fromEntries(Object.entries(down).map(([k, v]) => [k, 'ab'.includes(k) ? v + Math.sign(v - (up[k] ?? 0)) * 0.22 : k === 'bend' ? v * 1.15 : v]));
  return [[wind, up, 'out'], [hold, { ...up, sq: (up.sq ?? 1) - 0.02 }, 'lin'], [blow, down, 'in', { hit: true, trail }], [past, end, 'out'], back(home)];
};
const HEAVY = { wind: 340, hold: 130, blow: 105, past: 170, home: 420 };
/** Rassembler la lumière, la tendre, la lâcher. */
const spell = (up, out, o = {}) => [[o.wind ?? 240, up, 'out'], [o.hold ?? 90, { ...up, sq: (up.sq ?? 1) + 0.015 }, 'lin'], [110, out, 'in', { hit: true, trail: o.trail }], [150, out, 'lin'], back(320)];
const pounce = (up, mid, land) => [[170, { sq: 0.74, f: -0.22, bend: -0.08, ...up }, 'out'], [70, { sq: 0.7, f: -0.26, ...up }, 'lin'], [120, { g: 0.6, y: 0.62, sq: 1.16, bend: 0.1, ...mid }, 'out'], [90, { g: 1.08, y: 0.1, sq: 0.9, bend: 0.3, ...land }, 'in', { hit: true, trail: 'a' }], [90, { g: 1.05, sq: 0.78, bend: 0.34, ...land }, 'out'], [150, { g: 0.45, y: 0.34, sq: 1.08 }, 'out'], [130, { sq: 0.82 }, 'in'], back(160)];
const brace = (p) => [[120, { sq: 0.93, bend: -0.07, f: -0.05, ...p }, 'back'], [200, { sq: 0.95, bend: -0.05, f: -0.05, ...p }, 'lin'], back(240)];
const praise = (p) => [[220, { sq: 1.05, bend: -0.1, y: 0.03, ...p }, 'out', { hit: true }], [240, { sq: 1.05, bend: -0.08, y: 0.04, ...p }, 'lin'], back(280)];

export const MOVES = {
  aldric: {
    hit: swing({ a: -0.85, bend: -0.2, f: -0.16, sq: 0.96, b: 0.12 }, { a: 1.75, bend: 0.3, g: 1, sq: 1.04, b: -0.15 }),
    alt: [[170, { bend: -0.16, f: -0.2, bx: -0.08, a: -0.3, sq: 0.94 }, 'out'], [110, { bend: 0.26, g: 1.05, bx: 0.3, by: 0.06, b: -0.2, a: -0.5 }, 'in', { hit: true }], [120, { bend: 0.3, g: 1.05, bx: 0.34, a: -0.5 }, 'out'], back()],
    guard: brace({ bx: 0.2, by: 0.1, b: -0.12, a: -0.3 }),
  },
  nyra: {
    hit: [[130, { a: 0.5, b: 0.5, bend: -0.14, f: -0.2, sq: 0.86 }, 'out'], [95, { a: -1.5, b: 0.4, g: 1, bend: 0.3, sq: 1.06, w: 0.12 }, 'in', { hit: true, trail: 'a' }], [95, { a: -0.4, b: -1.9, g: 1.1, bend: 0.38, w: -0.12 }, 'io', { trail: 'b' }], [90, { a: -0.3, b: -2.1, g: 1.05, bend: 0.3 }, 'out'], [150, { f: 0.1, y: 0.3, sq: 1.08 }, 'out'], back(140)],
    far: swing({ a: 0.7, bend: -0.2, sq: 0.94 }, { a: -1.5, bend: 0.26, f: 0.12 }, { wind: 150 }),
    guard: brace({ a: -1.1, b: 1.1, sq: 0.88 }),
  },
  ezekiel: {
    hit: swing({ a: -0.45, ay: 0.06, bend: -0.18, f: -0.1 }, { a: 1.35, bend: 0.28, g: 1 }),
    far: spell({ a: -0.16, ay: 0.14, b: -0.5, bend: -0.16, sq: 1.04, y: 0.05 }, { a: 0.52, ax: 0.08, ay: 0.02, b: 0.35, bend: 0.2, f: 0.08 }, { trail: 'a' }),
    guard: brace({ a: -0.12, ay: 0.06, b: -0.3 }),
  },
  seraphine: {
    hit: spell({ ay: 0.05, bend: -0.16, sq: 1.05, y: 0.12 }, { ay: 0.03, ax: 0.04, bend: 0.22, f: 0.12 }),
    far: spell({ ay: 0.06, bend: -0.16, sq: 1.06, y: 0.14 }, { ay: 0.04, ax: 0.04, bend: 0.22, f: 0.1 }),
    guard: brace({ ay: 0.05 }),
  },
  brom: {
    hit: swing({ a: -1.05, bend: -0.28, f: -0.2, sq: 0.95 }, { a: 1, bend: 0.42, g: 1, sq: 0.97 }, { ...HEAVY, wind: 260, hold: 90 }),
    far: swing({ a: -0.9, bend: -0.25 }, { a: 0.9, bend: 0.4, f: 0.25 }, { wind: 260 }),
    guard: brace({ a: 0.35, sq: 0.9 }),
  },
  morrigan: {
    hit: swing({ a: -0.8, bend: -0.2, f: -0.1 }, { a: 1.3, bend: 0.3, g: 1 }),
    far: swing({ a: -0.95, bend: -0.24, sq: 0.95 }, { a: 1.15, bend: 0.28, f: 0.16, y: 0.05 }, { wind: 220 }),
    guard: brace({ a: 0.5 }),
  },
  silas: {
    hit: swing({ a: -0.5, bend: -0.16, f: -0.14 }, { a: 1.05, bend: 0.26, g: 1 }),
    far: [[260, { bx: -0.09, a: -0.08, bend: -0.1, sq: 0.98 }, 'out'], [130, { bx: -0.11, a: -0.1, bend: -0.12, sq: 0.98 }, 'lin'], [45, { bx: 0.02, a: 0.14, bend: -0.16, f: -0.08 }, 'in', { hit: true }], [130, { b: -0.3, a: 0.1, bend: -0.12, f: -0.1 }, 'out'], back()],
    guard: brace({ a: 0.4 }),
  },
  vesper: {
    hit: swing({ a: -0.5, b: 0.3, bend: -0.18 }, { a: 0.95, b: -0.2, bend: 0.3, g: 0.95 }),
    far: spell({ a: -0.35, b: 0.4, bend: -0.2, sq: 1.06, y: 0.1 }, { a: 0.6, b: -0.15, bend: 0.22, f: 0.1, y: 0.04 }, { trail: 'a' }),
    guard: brace({ a: 0.4, b: -0.4 }),
  },
  rampant: { hit: pounce({ a: -0.3, b: 0.2 }, { a: -1, b: 0.6 }, { a: 0.35, b: -0.5 }) },
  aveugle: { hit: pounce({ a: 0.15, b: 0.15 }, { a: -0.9, b: -0.5 }, { a: 0.2, b: -0.35 }) },
  veilleur: { hit: swing({ a: -0.55, ay: 0.08, bend: -0.24, f: -0.12, sq: 1.04 }, { a: 1.65, bend: 0.38, g: 1, sq: 0.96 }, HEAVY) },
  mouchette: { hit: [[140, { sq: 0.8, f: -0.15, a: 0.3, b: -0.3 }, 'out'], [130, { g: 0.5, w: 0.3, y: 0.2, sq: 1.1, tilt: 0.25 }, 'lin'], [120, { g: 1, w: -0.06, y: 0.12, a: -1.1, b: -0.9, bend: 0.3 }, 'in', { hit: true }], [90, { g: 1, a: 0.3, b: 0.3, bend: -0.1, sq: 0.86 }, 'out'], [150, { g: 0.4, w: -0.22, y: 0.22, tilt: -0.2 }, 'lin'], back(190)] },
  arbaletrier: { far: [[240, { a: -0.06, bend: 0.06, sq: 0.97 }, 'out'], [140, { a: -0.05, bend: 0.07, sq: 0.96 }, 'lin'], [45, { a: -0.16, ax: -0.13, bend: -0.16, f: -0.14 }, 'out', { hit: true }], [160, { a: -0.05, ax: -0.04, bend: -0.1, f: -0.1 }, 'out'], back()] },
  concierge: { hit: swing({ a: -2.5, b: 0.25, bend: -0.24, f: -0.1, sq: 1.04 }, { a: -0.75, b: -0.2, bend: 0.36, g: 0.9, sq: 0.93 }, HEAVY) },
  choriste: { far: spell({ ay: 0.05, bend: -0.2, sq: 1.07 }, { ay: 0.02, ax: 0.05, bend: 0.2, sq: 0.97, f: 0.06 }, { wind: 300 }) },
  penitent: { hit: swing({ a: 1.5, bend: -0.24, f: -0.15 }, { a: 4.2, b: 0, bend: 0.36, g: 0.82 }, { wind: 240, hold: 50, blow: 150, past: 130, home: 380 }) },
  reliquaire: { hit: swing({ a: -0.7, b: 0.8, bend: -0.16, sq: 1.08, y: 0.05 }, { a: -0.95, ax: 0.1, b: -1, bx: 0.1, bend: 0.3, g: 1, sq: 0.94 }, { wind: 260, hold: 90 }) },
  bedeau: { hit: swing({ a: -0.5, ay: 0.08, bend: -0.2, f: -0.12 }, { a: 1.45, bend: 0.34, g: 0.9 }, { wind: 250 }), far: swing({ a: -0.45, ay: 0.08, bend: -0.2 }, { a: 1.4, bend: 0.32, f: 0.16 }, { wind: 250 }) },
  ossuaire: { hit: swing({ a: -0.55, b: 0.3, bend: -0.26, f: -0.14, sq: 1.05 }, { a: 2.1, b: -0.35, bend: 0.4, g: 1, sq: 0.92 }, HEAVY) },
  basse: { hit: swing({ a: -0.7, b: 0.7, bend: -0.16, sq: 1.06 }, { a: 0.7, b: -0.6, bend: 0.34, g: 0.9, sq: 0.94 }, HEAVY), far: spell({ a: -0.55, b: 0.55, bend: -0.16, sq: 1.08, y: 0.04 }, { a: 0.2, b: -0.2, bend: 0.14, sq: 0.95 }, { wind: 320 }) },
  tenor: { hit: swing({ ay: 0.07, bend: -0.22, sq: 1.05 }, { ay: -0.08, ax: 0.14, a: 0.35, bend: 0.38, g: 1 }, { wind: 260 }), far: spell({ ay: 0.06, bend: -0.2, sq: 1.08 }, { ay: 0.03, bend: 0.16, sq: 0.96 }, { wind: 320 }) },
  soprano: { hit: swing({ a: -0.25, b: 0.25, bend: -0.2, y: 0.1 }, { a: 1, b: -0.4, bend: 0.34, g: 1 }, { wind: 240 }), far: spell({ a: -0.3, b: 0.3, bend: -0.24, sq: 1.1, y: 0.16 }, { a: 0.35, b: -0.35, bend: 0.14, y: 0.05 }, { wind: 320 }) },
  coulee: { hit: swing({ a: -2.2, b: -0.3, bend: -0.24, sq: 1.1 }, { a: -0.8, b: -0.9, bend: 0.42, g: 1, sq: 0.9 }, { wind: 300, hold: 80, blow: 120 }) },
  forgeur: { hit: swing({ a: -0.6, ay: 0.06, b: 0.2, bend: -0.28, f: -0.12, sq: 1.04 }, { a: 2.15, ax: 0.1, b: 0.4, bend: 0.42, g: 1, sq: 0.92 }, HEAVY) },
  chainier: { hit: swing({ a: 0.5, b: 0.3, bend: -0.2 }, { a: -1.5, b: -0.4, bend: 0.3, g: 0.8 }, { wind: 220 }), far: swing({ a: 0.7, b: 0.3, bend: -0.22, f: -0.1 }, { a: -1.6, b: -0.5, bend: 0.3, f: 0.14 }, { wind: 260 }) },
  mineur: { hit: swing({ a: -1.25, bend: -0.2, f: -0.14, sq: 0.95 }, { a: 0.3, bend: 0.34, g: 1, sq: 0.94 }, { wind: 240 }), far: swing({ a: -1.2, bend: -0.2 }, { a: 0.3, bend: 0.3, f: 0.12 }, { wind: 240 }) },
  allumeur: { hit: swing({ a: -0.6, ay: 0.1, bend: -0.22, f: -0.1, sq: 1.04 }, { a: 1.55, ax: 0.08, bend: 0.34, g: 0.8 }, HEAVY) },
  couvrefeu: { hit: swing({ tilt: -0.34, sq: 1.04, y: 0.1 }, { tilt: 0.3, sq: 0.9, f: 0.16 }, HEAVY) },
};
/** Ce que font les autres : un élan, un coup d'épaule. */
const PLAIN = { hit: swing({ bend: -0.24, f: -0.2, sq: 0.94 }, { bend: 0.36, g: 1, sq: 1.04 }, { trail: null }), far: spell({ bend: -0.18, sq: 1.05 }, { bend: 0.2, f: 0.08 }), guard: brace({}), bless: praise({ a: -0.3, ay: 0.06, b: 0.3 }) };
/** Le geste d'une figurine : hit, far, guard, bless ou alt. */
export const gesture = (look, kind) => { const m = MOVES[look]; return m?.[kind] ?? (kind === 'far' && m ? m.hit?.map(([t, p, c, o]) => [t, { ...p, g: 0 }, c, o]) : null) ?? (kind === 'alt' ? m?.hit : null) ?? (kind === 'hit' ? m?.far : null) ?? PLAIN[kind] ?? PLAIN.hit; };
/** Touché : `k` va de 0 à 1 selon la force du coup, `s` vaut 1 si le coup vient de face. */
export const recoil = (k, s) => [[65, { bend: -s * (0.16 + 0.34 * k), tilt: -s * 0.1 * k, sq: 1 - 0.1 * k, a: -s * 0.35 * k, b: -s * 0.3 * k, f: 0.07 + 0.2 * k }, 'out'], [70 + 80 * k, { bend: -s * (0.14 + 0.28 * k), sq: 0.96, a: -s * 0.25 * k, f: 0.07 + 0.2 * k }, 'lin'], [110, { bend: s * 0.06, sq: 1.02, f: 0.02 }, 'io'], back(130)];
// --- Poses dessinées (poses.js) : la figurine articulée arme le coup, le dessin le porte, puis elle revient ---
/** Le coup d'un héros : le dessin d'attaque arrive au milieu du geste, et tient le temps d'être lu. */
export const strike = (look, clip) => {
  if (look === 'silas') return [[170, { bend: -0.06, sq: 0.96 }, 'out'], [230, { bend: -0.1, sq: 1.01 }, 'out', { art: 'attaque' }], [90, { bend: -0.12, sq: 1 }, 'lin', { art: 'attaque' }], [45, { bend: 0.1, f: -0.06 }, 'in', { hit: true, art: 'lache' }], [230, { bend: 0.04, f: -0.08 }, 'out', { art: 'lache' }], [240, {}, 'io']];
  const hit = clip.findIndex(([, , , o]) => o?.hit); let held = false;
  return clip.map(([ms, p, c, o], i) => {
    const near = i > hit && i < clip.length - 1 && (i === hit + 1 || (p.g ?? 0) >= 0.9); if (i === hit) return [ms, p, c, { ...o, art: 'attaque', late: 0.35 }];
    if (!near) return [ms, p, c, o]; const long = held ? ms : Math.max(ms, 210); held = true; return [long, p, c, { ...o, art: 'attaque' }];
  });
};
/** Le héros encaisse : le dessin « touché » dès le choc, tenu un peu plus longtemps si le coup est fort. */
export const wince = (clip) => clip.map(([ms, p, c, o], i) => (i < 2 ? [ms + (i ? 90 : 0), p, c, { ...o, art: 'touche' }] : [ms, p, c, o]));
