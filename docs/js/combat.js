// Moteur de combat. Aucune dépendance à l'affichage ni au réseau ; tout le hasard passe par S.rng.
// S : l'expédition entière. S.combat (C) : le combat en cours, en données simples et sérialisables.
import { card, values } from './cards.js';
import { ELDERS, FLOORS, FOES, HEROES, TRAITS, RELICS, SCHEMES, WRATH } from './content.js';

export const fail = (msg) => { throw Object.assign(new Error(msg), { userFacing: true }); };
export const HAND = 5, PA = 3, MAX_FOES = 7, NOISE = 7, BURN = 3; // BURN : dégâts d'une case brûlante, en fin de manche

/** La règle du palier `n` des Ténèbres s'applique-t-elle ? Lit l'état du moteur comme la vue d'un joueur. */
export const grim = (S, n) => (S.gloom ?? 0) >= n;
export const schemeCost = (S, id) => SCHEMES[id].cost - (grim(S, 3) ? 1 : 0);
export const darkBlow = (S) => (grim(S, 10) ? 2 : 1); // dégâts en plus par coup reçu dans le noir
export const campHeal = (S) => (grim(S, 5) ? 6 : 10);

// --- Hasard à graine (mulberry32) ---------------------------------------------
export function rand(S) {
  let t = (S.rng = (S.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const int = (S, n) => Math.floor(rand(S) * n);
export const pick = (S, a) => a[int(S, a.length)];
export function shuffle(S, a) { for (let i = a.length - 1; i > 0; i--) { const j = int(S, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// --- Géométrie ------------------------------------------------------------------
export const dist = (C, a, b) => Math.abs((a % C.w) - (b % C.w)) + Math.abs(Math.floor(a / C.w) - Math.floor(b / C.w));
export function neighbours(C, c) {
  const x = c % C.w, y = Math.floor(c / C.w), out = [];
  if (y > 0) out.push(c - C.w);
  if (x > 0) out.push(c - 1);
  if (x < C.w - 1) out.push(c + 1);
  if (y < C.h - 1) out.push(c + C.w);
  return out;
}
export const unit = (C, id) => C.units.find((u) => u.id === id);
export const unitAt = (C, c) => C.units.find((u) => u.c === c && !u.out);
export const foesOf = (C) => C.units.filter((u) => u.side === 'foe');
export const heroesOf = (C) => C.units.filter((u) => u.side === 'hero' && !u.out);
export const standing = (C) => heroesOf(C).filter((u) => !u.down);

/** Chemins depuis une case. `through(u)` : peut-on traverser cette unité ? Renvoie case → chemin. */
export function paths(C, from, steps, { through = () => false, climbs = false } = {}) {
  const seen = new Map([[from, []]]);
  let edge = [from];
  for (let s = 0; s < steps && edge.length; s++) {
    const next = [];
    for (const c of edge) for (const n of neighbours(C, c)) {
      if (seen.has(n) || (!climbs && C.walls.includes(n))) continue;
      const u = unitAt(C, n);
      if (u && !through(u)) continue;
      seen.set(n, [...seen.get(c), n]);
      next.push(n);
    }
    edge = next;
  }
  for (const c of [...seen.keys()]) if (c !== from && (unitAt(C, c) || C.walls.includes(c))) seen.delete(c);
  return seen;
}
/** Cases traversées en allant de a à b, b compris. */
function ray(C, a, b) {
  const ax = a % C.w, ay = Math.floor(a / C.w), bx = b % C.w, by = Math.floor(b / C.w);
  const n = Math.max(Math.abs(ax - bx), Math.abs(ay - by)) * 4, out = new Set([b]);
  for (let i = 1; i < n; i++) out.add(Math.round(ay + ((by - ay) * i) / n) * C.w + Math.round(ax + ((bx - ax) * i) / n));
  return out.delete(a), out;
}

/** Ligne de vue : aucun obstacle strictement entre les deux cases. */
export const sees = (C, a, b) => [...ray(C, a, b)].every((c) => c === b || !C.walls.includes(c));

// --- Lumière ----------------------------------------------------------------------
export const lanternAt = (C) => (C.lantern.on ? unit(C, C.lantern.on).c : C.lantern.at);
export function radius(S) {
  const C = S.combat; if (C.veiled) return -1;
  const full = S.light >= 7 ? 3 : S.light >= 3 ? 2 : S.light >= 1 ? 1 : -1, r = grim(S, 10) && full > 1 ? full - 1 : full;
  return r < 0 ? -1 : Math.max(0, r - C.dim + C.glow);
}
export function lit(S, c) {
  const C = S.combat;
  if (C.black) return false;
  if (C.sun !== undefined) { const d = day(C); if (d && (d >= SOULS || dist(C, c, C.sun) <= d)) return true; }
  return C.bright || ((C.stage ?? 1) < 3 && C.units.some((u) => u.type === 'allumeur' && u.c === c)) || C.burn?.some((k) => k.c === c) || C.posts?.some((k) => k.on && dist(C, c, k.c) <= 2) || C.units.some((u) => u.side === 'hero' && !u.out && dist(C, u.c, c) <= 1 && S.heroes[u.h].relics.includes('soleil')) || C.lamps?.some((k) => dist(C, c, k) <= 1) || dist(C, c, lanternAt(C)) <= radius(S) || C.candles.some((k) => dist(C, c, k.c) <= k.r);
}
// --- Le lit du soleil -------------------------------------------------------------------
// Quatre morts autour du soleil. Une unité « soul » est silencieuse ou alliée ; hostile, c'est un Revenant ordinaire, sous le même id.
export const SOULS = 4;
/** Le jour : autant de degrés que de morts ralliés. */
export const day = (C) => C.units.filter((u) => u.side === 'soul' && u.ally).length;
/** Un mort que vous avez veillé vous suit au premier mot. Aux autres, il faut parler deux fois, ou trois quand le groupe est nombreux. */
export const needOf = (S, u) => (u.soul.rested ? 1 : S.heroes.length > 2 ? 3 : 2);
/** Braises à donner pour rallier d'un coup. */
export const emberOf = (u) => (u.side === 'foe' ? 2 : 1);
export const ironOf = (S) => (SOULS - day(S.combat)) * (S.heroes.length + 1);
/** Qui attend en bas : vos morts d'abord, deux veillés et deux abandonnés au plus, puis la première expédition. */
export function mourners(S) {
  const met = new Set((S.tombs ?? []).map((t) => t.id)), kin = (S.kin ?? []).filter((g) => !met.has(g.id)), strip = ({ id, cls, name, player, deck }, ally) => ({ id, cls, name, player: player ?? '', deck: deck.length ? deck : ['frapper'], rested: ally, ally });
  const rested = [...(S.tombs ?? []).filter((t) => t.rested), ...kin.filter((g) => g.rested)], left = [...(S.graves ?? []), ...(S.tombs ?? []).filter((t) => !t.rested), ...kin.filter((g) => !g.rested)];
  const hostile = left.slice(0, 2).map((g) => strip(g, false)), friends = rested.slice(0, 2).map((g, i) => ({ ...strip(g, true), ally: i === 0 })); // un seul s'avance de lui-même
  const old = shuffle(S, [...ELDERS]).slice(0, SOULS - hostile.length - friends.length).map((e) => ({ ...strip(e, false), elder: e.id, line: e.line }));
  return [...hostile, ...old, ...friends];
}
const KNELL = 8;
const asSoul = (id, c, soul, ally) => ({ id, side: 'soul', type: 'soul', soul, c, ally, talk: 0, draw: [], intent: null, guard: 0, fire: 0 });
function turn(S, u, side) { // remplace l'unité : un coup en cours ne doit plus la toucher
  const C = S.combat, i = C.units.indexOf(u), id = u.id;
  if (side !== 'foe') { const s = asSoul(id, u.c, u.soul, side === 'ally'); C.units[i] = s; if (s.ally) hearten(S, s); return s; }
  const f = addFoe(S, { type: 'revenant', soul: u.soul }, u.c); C.units.pop(); Object.assign(f, { id, seen: true }); C.units[i] = f; return f;
}
/** L'allié annonce la carte de son ancien deck qu'il jouera à la fin de la manche. */
function hearten(S, u) { if (!u.draw.length) u.draw = shuffle(S, u.soul.deck.filter((r) => !card(r).dead)); u.intent = { act: 'card', ...haunting(u.draw.pop() ?? 'frapper', S) }; }
/** Ce que l'allié fera : il va vers l'ennemi le plus proche qu'il peut toucher. Sans hasard. */
export function soulPlan(S, u) {
  const C = S.combat, I = u.intent, foes = foesOf(C);
  if (!u.ally || !I || !foes.length) return { path: [], hit: null, dmg: 0 };
  const reach = paths(C, u.c, I.mv, { through: (o) => o.side !== 'foe' }); let best = null;
  for (const [c, p] of reach) for (const f of foes) if (dist(C, c, f.c) <= I.range && (I.range === 1 || sees(C, c, f.c))) { const k = p.length + (FOES[f.type].boss ? 0 : 0.5); if (!best || k < best.k) best = { k, path: p, hit: f.id }; }
  if (best) return { path: best.path, hit: best.hit, dmg: I.dmg };
  const t = foes.slice().sort((a, b) => dist(C, a.c, u.c) - dist(C, b.c, u.c))[0], far = walkMap(C, t.c); let path = [];
  for (const [c, p] of reach) if (far[c] < far[path.at(-1) ?? u.c]) path = p;
  return { path, hit: null, dmg: I.dmg, aim: t.id };
}
function soulsTurn(S, ev) {
  const C = S.combat;
  for (const u of C.units.filter((x) => x.side === 'soul' && x.ally)) {
    if (C.over || !C.units.includes(u)) continue;
    const p = soulPlan(S, u), I = u.intent; if (!I) continue;
    ev.push({ t: 'haunt', id: u.id, card: I.ref, ally: true });
    if (p.path.length) { u.c = p.path.at(-1); ev.push({ t: 'move', id: u.id, path: p.path, forced: false }); }
    const up = standing(C), near = (l) => l.slice().sort((a, b) => dist(C, a.c, u.c) - dist(C, b.c, u.c))[0];
    if (I.guard && up.length) { const h = near(up); h.guard += I.guard; ev.push({ t: 'guard', id: h.id, n: I.guard }); }
    if (I.heal && up.length) { const h = up.slice().sort((a, b) => a.hp / a.max - b.hp / b.max)[0], n = Math.min(I.heal, h.max - h.hp); if (n > 0) { h.hp += n; ev.push({ t: 'heal', id: h.id, n, hp: h.hp }); } }
    const f = p.hit && unit(C, p.hit);
    if (f) { ev.push({ t: 'strike', id: u.id, to: f.id, act: 'card', ally: true }); hurt(S, ev, f, p.dmg, u); if (I.fire && C.units.includes(f)) { f.fire += I.fire; ev.push({ t: 'burn', id: f.id }); } if (I.root && C.units.includes(f)) { f.root = true; ev.push({ t: 'note', id: f.id, text: 'Entravé' }); } }
    settle(S, ev);
  }
}
/** Début de manche au lit du soleil : le fer, la cloche, et le prochain mort que le donjon reprend. */
function curfew(S, ev) {
  const C = S.combat, b = C.units.find((u) => u.type === 'couvrefeu');
  if (!b) return;
  for (const u of C.units) if (u.side === 'soul' && u.ally) hearten(S, u);
  if (!C.veiled && b.hp <= b.max / 2) { C.veiled = true; ev.push({ t: 'veil' }, { t: 'phase', text: 'Une main de fer se referme sur la lanterne. Il ne reste que la lumière du soleil : ralliez les morts pour l’agrandir.' }); }
  if (C.round > 1) darken(S, ev, S.heroes.length > 2 ? 2 : 1);
  C.recall = null;
  const cost = schemeCost(S, 'rappel'), souls = C.units.filter((u) => u.side === 'soul'), quiet = souls.filter((u) => !u.ally), prey = quiet.length ? quiet : souls;
  if (S.shadow >= cost && prey.length) { S.shadow -= cost; S.stats.schemes++; C.recall = pick(S, prey).id; ev.push({ t: 'recall', id: C.recall, cost }); }
  b.guard = ironOf(S); if (b.guard) ev.push({ t: 'guard', id: b.id, n: b.guard });
  C.knell = null;
  if (C.veiled || C.round % 2 === 0) { // il sonne en plus de frapper ; la lanterne couverte, à chaque manche
    const near = C.near = !C.near; C.slam = Array.from({ length: C.w * C.h }, (_, c) => c).filter((c) => !C.walls.includes(c) && (near ? dist(C, c, b.c) <= 2 : dist(C, c, b.c) > 2));
    C.knell = { ring: near ? 'near' : 'far', dmg: KNELL + S.heroes.length + (grim(S, 6) ? 1 : 0) };
  }
}
/** Fin de manche : le rappel tombe, puis le plein jour brûle le fer. */
function nightfall(S, ev) {
  const C = S.combat, u = C.recall && unit(C, C.recall); C.recall = null;
  if (u?.side === 'soul') { if (u.ally) { turn(S, u, 'calm'); ev.push({ t: 'lose', id: u.id, to: 'calm' }); } else { const f = turn(S, u, 'foe'); f.intent = { act: 'rise', dmg: 0 }; ev.push({ t: 'lose', id: u.id, to: 'foe' }); } }
  const b = C.units.find((x) => x.type === 'couvrefeu');
  if (b && C.knell) { ev.push({ t: 'slam', id: b.id, cells: C.slam, ring: C.knell.ring }); for (const h of standing(C)) if (C.slam.includes(h.c)) hurt(S, ev, h, C.knell.dmg, b); settle(S, ev); if (C.over) return; }
  if (b && day(C) >= SOULS) { ev.push({ t: 'shine', id: b.id }); b.guard = 0; hurt(S, ev, b, 3 * S.heroes.length); settle(S, ev); }
}

export const nightly = (S, u) => !lit(S, u.c);
/** Position avantageuse de Nyra : elle est dans le noir, ou un allié touche déjà la cible. */
export const sly = (S, me, f) => nightly(S, me) || standing(S.combat).some((u) => u !== me && dist(S.combat, u.c, f.c) <= 1);
/** Ressource propre au héros (Mana, Rage, Réactifs, Âmes). */
function charge(S, ev, u, n) { const r = HEROES[u.cls].res, was = u.res; if (!r) return; u.res = Math.max(0, Math.min(r.max, u.res + n)); if (u.res > was) ev.push({ t: 'note', id: u.id, text: `+${u.res - was} ${r.name}` }); }

// --- Mise en place ------------------------------------------------------------------
const relic = (S, u, id) => S.heroes[u.h].relics.includes(id);
const fullOf = (S, u, id) => relic(S, u, id) && RELICS[id].aff.includes(u.cls); // effet complet

/** Un groupe nombreux se couvre bien mieux qu'un duo : ennemis et gardiens montent plus vite que le nombre de héros. Réglé en simulation, voir l'architecture. */
const CROWD = [1, 1, 1.12, 1.5, 1.54], BULK = [1, 1, 1.06, 1.2, 1.18];
export const heroBudget = (n, kind, depth = 1) => Math.round(({ fight: 4 * n - 1.8, elite: 4 * n - 1.8, ascent: (depth > 1 ? 2.4 : 2) * n }[kind] ?? 0) * CROWD[n] * (depth > 2 ? 1.4 : 1));

/** Compose un groupe d'ennemis pour un budget. */
export function recruit(S, budget, { elite = false } = {}) {
  const out = [], { pool, elite: chiefs, filler } = FLOORS[S.depth ?? 1];
  let left = budget;
  if (elite) { out.push({ type: pick(S, chiefs), trait: pick(S, Object.keys(TRAITS)) }); left -= FOES[out[0].type].cost + 1; }
  while (left > 0 && out.length < MAX_FOES) {
    const ok = pool.filter((t) => FOES[t].cost <= left && !(['mouchette', 'portebraise', 'choriste', 'chainier', 'mineur'].includes(t) && out.some((f) => f.type === t)));
    if (!ok.length) break;
    const type = pick(S, ok);
    out.push({ type }); left -= FOES[type].cost;
  }
  if (!out.some((f) => FOES[f.type].dmg > 1)) out[0] = { type: filler };
  for (const f of out) if (left >= 2 && !f.trait) { f.trait = pick(S, Object.keys(TRAITS)); left -= 2; } // plafond atteint : on renforce
  return out;
}

export const foeMax = (S, f) => Math.round(baseMax(S, f) * (FOES[f.type].boss && f.type !== 'couvrefeu' ? BULK[S.heroes.length] : 1) * (FOES[f.type].boss && grim(S, 8) ? 1.2 : 1) * (FOES[f.type].boss && f.type !== 'couvrefeu' ? 1 + WRATH * (S.wrath ?? 0) + (S.curses?.mue ? 0.2 : 0) : 1));
const baseMax = (S, f) => (f.type === 'couvrefeu' ? Math.round([0, 92, 184, 336, 482][S.heroes.length] * (1 + (S.heroes.length < 3 ? 0.18 : 0.055) * (S.souls ?? []).filter((s) => !s.elder).length + (S.heroes.length < 3 ? 0.06 : 0) * (S.souls ?? []).filter((s) => s.rested).length)) : f.type === 'revenant' && S.combat?.sun !== undefined ? (f.soul.elder ? 8 * S.heroes.length + 4 : 13 * S.heroes.length + 6) : f.type === 'revenant' ? (16 + 2 * (S.depth ?? 1)) * S.heroes.length + 4 : f.type === 'concierge' ? 41 * S.heroes.length - 21 : f.type === 'allumeur' ? 61 * S.heroes.length - 12 : FOES[f.type].voice ? 17 * S.heroes.length - 4 : Math.round(FOES[f.type].hp * (f.trait ? 1.5 : 1)));
function addFoe(S, f, c) {
  const C = S.combat, max = foeMax(S, f);
  const u = { ...(f.soul ? { soul: f.soul, draw: [] } : {}), id: `f${C.nextId++}`, side: 'foe', type: f.type, trait: f.trait ?? null, c, hp: f.hp ?? max, max, guard: 0, fire: 0, rift: false, root: false, stun: false, weak: 0, late: false, lure: null, mark: 0, intent: null, seen: !!FOES[f.type].boss, fresh: true };
  C.units.push(u);
  return u;
}

/** Ouvre un combat. kind : fight, elite, boss ou ascent. */
export function begin(S, ev, { kind, foes, plan = null, flip = false }) {
  const F = FLOORS[S.depth ?? 1], rows = kind === 'boss' ? F.bossPlan : F.plans[plan ?? int(S, F.plans.length)] ?? F.plans[0];
  const w = 7, h = rows.length, at = (ch) => {
    const out = [];
    rows.forEach((r, y) => [...r].forEach((k, x) => { if (ch.includes(k)) out.push(y * w + (flip ? w - 1 - x : x)); }));
    return out;
  };
  const C = S.combat = {
    id: (S.fights = (S.fights ?? 0) + 1), w, h, kind, round: 0, walls: at('#LRO'), burn: at('~').map((c) => ({ c, left: 99 })), posts: at('R').map((c) => ({ c, on: true, marked: false })), lamps: at('LBTS'), exit: at('E'), back: at('X'), units: [], candles: [], traps: [], clouds: [], lantern: null,
    dim: S.curses.courant ? 2 : 0, glow: 0, black: false, bright: false, wall: null,
    last: null, slam: [], doors: kind === 'boss' ? at('D').map((c) => ({ c, state: 'shut' })) : [], reinforce: S.curses.renfort ? [2, 4] : null, caught: !!S.caught, limit: { ascent: 6, boss: 13 }[kind] ?? 9, nextId: 1, over: null,
  };
  delete S.curses.courant; delete S.curses.renfort; delete S.caught;
  // À la Remontée, la sortie est en face : on traverse la salle dans l'autre sens.
  if (kind === 'ascent') C.exit = [C.back[0], C.back[0] - 1, C.back[0] + 1].filter((c) => !C.walls.includes(c));
  if (kind === 'ascent') C.gate = { done: 0, need: 2 * S.heroes.length + 2 };
  const spots = at('h');
  S.heroes.forEach((H, i) => {
    C.units.push({ id: `h${i}`, side: 'hero', h: i, cls: H.cls, c: spots[i], hp: H.hp, max: H.max, guard: 0, plates: H.cls === 'aldric' ? 3 : 0, res: HEROES[H.cls].res?.start ?? 0, spell: null, thorn: 0, firm: false, undying: false, rift: false, fire: 0, root: false,
      pa: PA, hand: [], draw: shuffle(S, [...H.deck]), disc: [], used: [], ready: false, keep: null, down: false, out: false, veil: false, bonus: 0, passed: false, boosts: 0, relayed: 0, guarded: false, acted: 0 });
  });
  C.lantern = { on: `h${Math.min(S.bearer, S.heroes.length - 1)}` };
  if (at('O').length) { C.sun = at('O')[0]; C.recall = null; C.veiled = false; }
  const list = foes.slice(0, MAX_FOES);
  if (S.curses.mue && kind !== 'boss') { for (const f of list.filter((x) => !x.trait && !x.soul && x.type !== 'portebraise').slice(0, Math.ceil(list.length / 2))) { f.trait = pick(S, Object.keys(TRAITS)); delete f.hp; } delete S.curses.mue; }
  const nests = shuffle(S, at('f'));
  for (const f of list) {
    let c = f.type === 'couvrefeu' ? at('C')[0] : f.type === 'allumeur' ? at('A')[0] : FOES[f.type].voice ? at({ basse: 'B', tenor: 'T', soprano: 'S' }[f.type])[0] : nests.pop();
    if (c === undefined) c = Array.from({ length: w * (h - 4) }, (_, i) => i).find((i) => !C.walls.includes(i) && !unitAt(C, i) && !C.exit.includes(i));
    addFoe(S, f, c);
  }
  if (C.sun !== undefined) {
    const seats = at('s'), all = S.souls ?? mourners(S), friend = all.filter((s) => s.rested || s.elder);
    all.forEach((soul, i) => { const id = `s${i}`; if (friend.includes(soul)) C.units.push(asSoul(id, seats[i], soul, soul.ally)); else { const f = addFoe(S, { type: 'revenant', soul }, seats[i]); Object.assign(f, { id, seen: true }); } });
  }
  if (kind === 'boss') delete S.curses.mue;
  ev.push({ t: 'combat', kind });
  startRound(S, ev);
}

// --- Manches ------------------------------------------------------------------------
function startRound(S, ev) {
  const C = S.combat;
  C.round++;
  Object.assign(C, { glow: 0, black: false, wall: null, slam: [] });
  if (Array.isArray(C.reinforce) && C.reinforce.includes(C.round)) {
    C.reinforce = C.reinforce.filter((n) => n > C.round); if (!C.reinforce.length) C.reinforce = null;
    for (let i = 0; i < (S.heroes.length > 2 ? 3 : 2) && foesOf(C).length < MAX_FOES; i++) { const c = freeNear(C, C.back[i % Math.max(1, C.back.length)] ?? 3); if (c >= 0) ev.push({ t: 'spawn', id: addFoe(S, { type: pick(S, FLOORS[S.depth ?? 1].chase) }, c).id }); }
  }
  if (C.gate && C.round <= C.limit && (S.heroes.length > 2 ? C.round > 1 : C.round % 2 === 0)) { // d'autres arrivent par les côtés tant que le groupe s'attarde
    const edge = Array.from({ length: 3 }, (_, y) => [(y + 1) * C.w, (y + 2) * C.w - 1]).flat();
    for (let i = 0; i < (S.heroes.length > 3 && C.round % 2 === 0 ? 2 : 1) && foesOf(C).length < MAX_FOES; i++) { const c = freeNear(C, pick(S, edge)); if (c >= 0) ev.push({ t: 'spawn', id: addFoe(S, { type: pick(S, FLOORS[S.depth ?? 1].chase) }, c).id }); }
  }
  for (const u of C.units) {
    if (u.side === 'soul') continue;
    if (u.side === 'foe') { if (u.type === 'forgeur') u.heat = u.sore || u.fresh ? 0 : Math.min(6, (u.heat ?? 0) + 2); Object.assign(u, { weak: 0, late: false, lure: null, stun: false, fresh: false, sore: false }); intend(S, u); continue; }
    if (u.out) continue;
    Object.assign(u, { pa: PA - (C.caught && C.round === 1 ? 1 : 0), root: !!u.snared, snared: false, ready: false, keep: null, veil: false, passed: false, acted: 0, guard: 0, thorn: 0, firm: false, undying: false });
    if (C.round > 1 && u.cls === 'ezekiel') charge(S, ev, u, 1);
    if (C.round > 1 && u.cls === 'brom') charge(S, ev, u, -1);
    if (!u.down && C.candles.some((k) => dist(C, k.c, u.c) <= 1)) { u.guard = 2; ev.push({ t: 'guard', id: u.id, n: 2 }); }
    if (fullOf(S, u, 'soleil') && !u.down) { u.guard += 2; ev.push({ t: 'guard', id: u.id, n: 2 }); }
    if (relic(S, u, 'marteau') && (C.round === 1 || fullOf(S, u, 'marteau'))) u.bonus = Math.max(u.bonus, C.round === 1 ? 3 : 1);
    if (fullOf(S, u, 'diapason')) u.relayed = 0;
    drawCards(S, u, HAND - u.hand.length);
    if (C.round === 1 && relic(S, u, 'psautier')) { drawCards(S, u, 1); if (fullOf(S, u, 'psautier')) u.pa++; }
  }
  if (C.round === 1) for (const u of standing(C).filter((x) => relic(S, x, 'encensoir'))) for (const o of standing(C)) if (o === u || (fullOf(S, u, 'encensoir') && dist(C, o.c, u.c) <= 1)) { o.guard += 4; ev.push({ t: 'guard', id: o.id, n: 4 }); }
  if (C.kind === 'boss') { bossOmens(S, ev); choir(S, ev); dusk(S, ev); curfew(S, ev); }
  reveal(S);
  ev.push({ t: 'round', n: C.round });
  if (C.round >= (grim(S, 2) ? 5 : NOISE) && C.kind !== 'boss') darken(S, ev, 1); // un combat qui traîne attire l'attention
}
function freeNear(C, c) { return [c, ...neighbours(C, c), ...neighbours(C, c).flatMap((n) => neighbours(C, n))].find((n) => !C.walls.includes(n) && !unitAt(C, n)) ?? -1; }

function intend(S, u) {
  const F = FOES[u.type];
  let act = F.act;
  if (u.fed) act = 'flee';
  u.intent = { act, dmg: F.dmg };
  if (act === 'card') {
    if (!u.draw.length) u.draw = shuffle(S, u.soul.deck.filter((r) => !card(r).dead));
    u.intent = { act, ...haunting(u.draw.pop() ?? 'frapper', S) };
  }
}
/** Ce que devient une carte de héros entre les mains d'un Revenant : portée, dégâts, et un effet simple à lire. */
export function haunting(ref, S) {
  const k = card(ref), n = values(ref), far = k.to.kind === 'foe', might = S.combat?.sun !== undefined ? 4 : 2 + (S.depth ?? 1);
  const out = { ref, dmg: 0, range: far ? k.to.range : 1, guard: 0, heal: 0, fire: 0, mv: 3, zone: false, root: false };
  if (far) out.dmg = Math.min(9, n.d ?? 3) + might;
  else if (n.d && k.to.kind === 'none') { out.zone = true; out.dmg = Math.min(6, n.d) + might - 1; } else out.dmg = 1 + might;
  if (n.g) out.guard = Math.min(6, n.g) + S.heroes.length;
  if (n.h && ['ally', 'none'].includes(k.to.kind)) out.heal = Math.min(6, n.h) + S.heroes.length;
  if (n.f) out.fire = 2;
  if (/Entrav/.test(k.text) && far) out.root = true;
  if (k.to.walk) out.mv = 6;
  return out;
}
/** Règles d'un ennemi à cet instant : celles de son espèce, sauf si la carte d'un Revenant les change. */
const rulesOf = (u) => (u.intent?.act === 'card' ? { ...FOES[u.type], range: u.intent.range, mv: u.intent.mv } : FOES[u.type]);
/** Un ennemi vu une fois reste identifié, même s'il retourne dans le noir. */
function reveal(S) { for (const f of foesOf(S.combat)) if (!f.seen && lit(S, f.c)) f.seen = true; }

function bossOmens(S, ev) {
  const C = S.combat, b = C.units.find((u) => u.type === 'concierge');
  if (!b) return;
  const rage = b.hp <= b.max / 2;
  if (rage && !C.rage) { C.rage = true; ev.push({ t: 'phase', text: 'La Concierge arrache les verrous de ses portes.' }); }
  const shut = C.doors.filter((d) => d.state !== 'open');
  for (const d of C.doors) if (d.state === 'open') d.state = 'shut';
  const many = (rage ? 2 : 1) - (S.heroes.length < 3 && C.round % 2 === 0 ? 1 : 0); // à deux, les portes soufflent une manche sur deux
  for (const d of shuffle(S, [...shut]).slice(0, many)) d.state = 'marked';
  if (C.round % 2 === 0) {
    const t = pick(S, standing(C));
    C.slam = Array.from({ length: C.w * C.h }, (_, c) => c).filter((c) => Math.max(Math.abs((c % C.w) - (t.c % C.w)), Math.abs(Math.floor(c / C.w) - Math.floor(t.c / C.w))) <= 1);
    b.intent = { act: 'slam', dmg: (rage ? 10 : 8) + S.heroes.length };
  }
}

// --- L'Allumeur -----------------------------------------------------------------------------
const TOLL = 4, THEFT = 3;
/** Ce que l'Allumeur ajoute à chaque coup : réverbères éteints, braises volées, puis l'addition de toute l'expédition. */
export const might = (C) => (C.posts ?? []).filter((k) => !k.on).length + (C.stolen ?? 0) + (C.toll ?? 0);
function dusk(S, ev) {
  const C = S.combat, b = C.units.find((u) => u.type === 'allumeur');
  if (!b) return;
  const stage = b.hp <= b.max / 3 ? 3 : b.hp <= (b.max * 2) / 3 ? 2 : 1;
  if (stage > 1 && (C.stage ?? 1) < 2) ev.push({ t: 'phase', text: 'L’Allumeur se tourne vers la lanterne. Il vise le Porteur, et chaque coup lui prend une braise.' });
  if (stage > 2 && (C.stage ?? 1) < 3) {
    C.toll = Math.min(TOLL, Math.floor(S.stats.spent / 6));
    for (const k of C.posts) if (k.on) { k.on = false; ev.push({ t: 'post', c: k.c, on: false }); }
    C.candles = [];
    ev.push({ t: 'phase', text: `Il souffle tout. Vous avez dépensé ${S.stats.spent} braises depuis le Seuil, et il les a gardées : +${C.toll} dégâts.` });
  }
  C.stage = Math.max(C.stage ?? 1, stage);
  for (const k of C.posts) k.marked = false;
  const on = C.posts.filter((k) => k.on), prey = (C.stage > 1 && C.lantern.on && unit(C, C.lantern.on)) || pick(S, standing(C));
  for (const k of shuffle(S, [...on]).slice(0, S.heroes.length > 2 ? 2 : 1)) k.marked = true;
  if (C.round % 2 === 0) { // la perche balaie la rangée et la colonne de sa cible
    C.slam = Array.from({ length: C.w * C.h }, (_, c) => c).filter((c) => (c % C.w === prey.c % C.w || Math.floor(c / C.w) === Math.floor(prey.c / C.w)) && !C.walls.includes(c));
    b.intent = { act: 'slam', dmg: 9 + S.heroes.length };
  }
  if (C.round % 3 === 0 && foesOf(C).length < Math.max(2, S.heroes.length)) { const c = freeNear(C, pick(S, [0, C.w - 1])); if (c >= 0) { const f = addFoe(S, { type: pick(S, ['coulee', 'chainier']) }, c); intend(S, f); ev.push({ t: 'spawn', id: f.id }); } } // ses ouvriers répondent
}
/** Fin de manche : le réverbère marqué s'éteint, sauf si un héros debout se tient à côté. Un Aveugle-né sort du noir. */
function snuffPosts(S, ev) {
  const C = S.combat;
  for (const k of C.posts ?? []) {
    if (!k.marked) continue;
    k.marked = false;
    if (!k.on || !foesOf(C).some((u) => u.type === 'allumeur')) continue;
    const h = standing(C).find((u) => dist(C, u.c, k.c) <= 1);
    if (h) { ev.push({ t: 'note', id: h.id, text: 'Réverbère gardé' }); continue; }
    k.on = false; ev.push({ t: 'post', c: k.c, on: false });
    if (foesOf(C).length < S.heroes.length) { const c = freeNear(C, k.c); if (c >= 0) ev.push({ t: 'spawn', id: addFoe(S, { type: 'aveugle' }, c).id }); }
  }
}

// --- Le Chœur ----------------------------------------------------------------------------
const voices = (C) => foesOf(C).filter((u) => FOES[u.type].voice);
const songDmg = (S, song) => (song === 'appel' ? 0 : (grim(S, 6) ? 1 : 0) + { grondement: 7 + S.heroes.length, cri: 4 + Math.ceil(S.heroes.length / 2) }[song] + (S.combat.cresc ?? 0));
export const CRESCENDO = 3;
/** Un mort laisse ses mesures aux autres : dès lors, deux chants par manche. Chaque chant mené au bout renforce les suivants ; en briser un fait tout retomber. */
function choir(S, ev) {
  const C = S.combat, left = voices(C);
  if (!left.length) return;
  C.cresc = Math.min(CRESCENDO, (C.cresc ?? 0) + (C.rang ?? 0)); C.rang = 0;
  C.score ??= []; C.score.splice(0, C.sung ?? 0);
  while (C.score.length < 6) { const bag = shuffle(S, ['grondement', 'appel', 'cri']); if (bag[0] !== C.score.at(-1)) C.score.push(...bag); }
  if (C.voices && left.length < C.voices) ev.push({ t: 'phase', text: left.length === 1 ? 'Il n’en reste qu’un. Il chante pour les deux autres.' : 'Une voix s’est tue. Les deux autres chantent ensemble : deux chants par manche.' });
  C.voices = left.length; C.sung = left.length < 3 ? 2 : 1;
  for (const song of C.score.slice(0, C.sung)) {
    const u = left.find((x) => FOES[x.type].voice === song) ?? left.find((x) => x.intent.act !== 'song') ?? left[0];
    if (u.intent.act === 'song') u.intent.songs.push(song); else u.intent = { act: 'song', songs: [song], dmg: 0, need: 5 * S.heroes.length + 2, took: 0 };
    if (song === 'grondement') { const x = pick(S, standing(C)).c % C.w; C.slam = Array.from({ length: C.w * C.h }, (_, c) => c).filter((c) => Math.abs((c % C.w) - x) <= 1 && !C.walls.includes(c)); }
  }
}
const sung = (S, u, song) => { const n = songDmg(S, song); return n && Math.max(0, n - u.weak + aura(S.combat, u)); };
function sing(S, ev, u, song) {
  const C = S.combat, n = sung(S, u, song), heard = standing(C).filter((h) => (song === 'grondement' ? C.slam.includes(h.c) : song === 'cri' && lit(S, h.c)));
  ev.push({ t: 'song', id: u.id, song, cells: song === 'grondement' ? C.slam : [], to: heard.map((h) => h.id) });
  for (const h of heard) hurt(S, ev, h, n, u);
  C.rang = (C.rang ?? 0) + 1;
  if (song === 'grondement') C.candles = C.candles.filter((k) => !C.slam.includes(k.c));
  if (song === 'cri' && heard.length) spend(S, ev, 1);
  if (song === 'appel') for (let i = 0; i < (S.heroes.length > 3 ? 2 : 1) && foesOf(C).length - voices(C).length < S.heroes.length; i++) { const c = freeNear(C, pick(S, [3, 5]) * C.w + pick(S, [0, C.w - 1])); if (c >= 0) ev.push({ t: 'spawn', id: addFoe(S, { type: pick(S, ['rampant', 'reliquaire']) }, c).id }); }
}
/** Dégâts annoncés qui ne visent pas un seul héros : zones, cases brûlantes, chaînes. */
export function threats(S) {
  const C = S.combat, out = {}, add = (h, n) => { out[h.id] = (out[h.id] ?? 0) + n; };
  if (C.knell) for (const h of standing(C)) if (C.slam.includes(h.c)) add(h, C.knell.dmg);
  for (const h of standing(C)) if (C.burn?.some((k) => k.c === h.c)) add(h, BURN);
  const tied = foesOf(C).flatMap((u) => (u.bind ? [u.bind] : []));
  if (tied.length) for (const u of foesOf(C)) { const p = plan(S, u); for (const b of tied) if (b.includes(p.hit)) { const o = unit(C, b.find((x) => x !== p.hit)); if (o && !o.down && !o.out) add(o, Math.ceil(p.dmg / 2)); } }
  for (const u of foesOf(C)) {
    if (u.intent?.act === 'slam') for (const h of standing(C)) if (C.slam.includes(h.c)) add(h, plan(S, u).dmg);
    if (u.intent?.zone) { const p = plan(S, u), c = p.path.at(-1) ?? u.c; if (p.hit) for (const h of standing(C)) if (h.id !== p.hit && dist(C, h.c, c) <= 1) add(h, p.dmg); }
    if (u.intent?.act === 'song') for (const s of u.intent.songs) for (const h of standing(C)) if (s === 'grondement' ? C.slam.includes(h.c) : s === 'cri' && lit(S, h.c)) add(h, sung(S, u, s));
  }
  return out;
}
/** Chaque Choriste rend les autres ennemis plus dangereux. */
const aura = (C, u) => foesOf(C).filter((f) => f.type === 'choriste' && f !== u && !f.stun).length;

export function drawCards(S, u, n) {
  for (let i = 0; i < n && u.hand.length < 9; i++) {
    if (!u.draw.length) { if (!u.disc.length) return; u.draw = shuffle(S, u.disc); u.disc = []; }
    u.hand.push(u.draw.pop());
  }
}

// --- Dégâts ----------------------------------------------------------------------------
/** `why` : ce qui a blessé, quand ce n'est pas un ennemi. Écrit au Registre si le héros n'en revient pas. */
function hurt(S, ev, u, n, src = null, why = null) {
  const C = S.combat;
  if (src && u.rift) { n += 2; u.rift = false; }
  if (src && u.mark) n += u.mark;
  if (u.side === 'foe' && u.trait === 'cuirasse' && src) n = Math.max(1, n - 1);
  if (u.side === 'hero' && src?.side === 'foe' && u.cls !== 'nyra' && !relic(S, u, 'verre') && nightly(S, u)) n += darkBlow(S);
  if (src && u.firm) n = Math.ceil(n / 2);
  if (n <= 0) return false;
  const blocked = Math.min(u.guard, n);
  u.guard -= blocked; n -= blocked;
  let plate = false;
  if (n > 0 && u.plates > 0 && src) { u.plates--; n = Math.max(0, n - 3); plate = true; }
  u.hp = Math.max(u.undying ? 1 : 0, u.hp - n); if (n > 0) u.sore = true;
  ev.push({ t: 'hit', id: u.id, by: src?.id ?? null, n, blocked, plate, hp: u.hp });
  if (u.intent?.act === 'song' && src?.side === 'hero' && (u.intent.took += n) >= u.intent.need && u.hp > 0) { if (u.intent.songs.includes('grondement')) C.slam = []; C.cresc = C.rang = 0; u.intent = { act: 'hush', dmg: 0 }; ev.push({ t: 'hush', id: u.id }); }
  if (u.side === 'hero' && src?.side === 'foe' && n > 0) for (const f of foesOf(C)) if (f.bind?.includes(u.id)) { const o = unit(C, f.bind.find((x) => x !== u.id)); if (o && !o.down && !o.out) { ev.push({ t: 'tied', id: u.id, to: o.id }); hurt(S, ev, o, Math.ceil(n / 2), null, 'une chaîne'); } }
  if (u.hp > 0) { if (n > 0 && u.cls === 'brom') charge(S, ev, u, 1); return false; }
  if (u.side === 'foe') { kill(S, ev, u); return true; }
  const H = S.heroes[u.h];
  if (relic(S, u, 'suaire') && !H.shroud) { H.shroud = true; u.hp = 1; if (fullOf(S, u, 'suaire')) u.guard += 6; ev.push({ t: 'note', id: u.id, text: 'Suaire' }); return false; }
  if (S.ward) { const w = S.ward; S.ward = null; u.hp = 1; u.guard += 5; ev.push({ t: 'ward', id: u.id, name: w.name }); return false; }
  H.by = src ? src.soul ? `le Revenant de ${src.soul.name.split(' ')[0]}` : FOES[src.type]?.name ?? null : why;
  fall(S, ev, u);
  return true;
}
function kill(S, ev, u) {
  const C = S.combat;
  if (u.soul && C.sun !== undefined) { turn(S, u, 'calm'); ev.push({ t: 'kneel', id: u.id }); for (const v of standing(C)) if (v.cls === 'vesper') charge(S, ev, v, 1); return; } // au lit du soleil, un mort vaincu se tait, et peut encore vous suivre
  C.units.splice(C.units.indexOf(u), 1);
  S.stats.kills++;
  ev.push({ t: 'die', id: u.id, c: u.c });
  if (u.intent?.act === 'song' && u.intent.songs.includes('grondement')) C.slam = [];
  for (const { h, ref } of u.loot ?? []) { unit(C, h)?.disc.push(ref); ev.push({ t: 'note', id: h, text: `Rendue : ${card(ref).name}` }); }
  if (u.type === 'ossuaire') for (let i = 0; i < 2; i++) { const c = freeNear(C, u.c); if (c >= 0) { const r = addFoe(S, { type: 'rampant', hp: 4 }, c); Object.assign(r, { seen: u.seen || r.seen, intent: { act: 'rise', dmg: 0 } }); ev.push({ t: 'spawn', id: r.id }); } }
  if (u.type === 'coulee') scorch(C, [u.c]);
  if (u.type === 'portebraise' || u.fed) gain(S, ev, 1);
  for (const v of standing(C)) if (v.cls === 'vesper') charge(S, ev, v, 1);
}
/** Ces cases brûlent jusqu'à la fin de la manche suivante. */
function scorch(C, cells) { C.burn ??= []; for (const c of cells) { const k = C.burn.find((x) => x.c === c); if (k) k.left = Math.max(k.left, 2); else C.burn.push({ c, left: 2 }); } }
function fall(S, ev, u) {
  const C = S.combat, H = S.heroes[u.h];
  Object.assign(u, { hp: 0, down: true, guard: 0, fire: 0, rift: false, root: false });
  if (C.lantern.on === u.id) C.lantern = { at: u.c };
  S.stats.falls++;
  if (H.wounds >= 3) { u.out = true; H.dead = true; ev.push({ t: 'death', id: u.id }); return; }
  H.wounds++;
  H.deck.push('blessure'); u.disc.push('blessure');
  ev.push({ t: 'fall', id: u.id });
}
export function gain(S, ev, n) { const k = Math.min(n, 10 - S.light); if (k > 0) { S.light += k; ev.push({ t: 'ember', n: k }); } }
/** Une braise dépensée ne disparaît pas : elle passe au donjon. */
export function spend(S, ev, n) { const k = Math.min(n, S.light); S.light -= k; S.shadow += k; S.stats.spent += k; if (k) ev.push({ t: 'spend', n: k }); return k; }
export function darken(S, ev, n) { S.shadow += n; ev.push({ t: 'shadow', n }); }

/** Pose une unité sur une case : portes ouvertes et sorties comprises. */
function place(S, ev, u, path, forced = false) {
  if (!path.length) return;
  const C = S.combat, i = u.side === 'foe' ? path.findIndex((c) => C.traps.some((t) => t.c === c) && !unitAt(C, c)) : -1;
  if (i >= 0) path = path.slice(0, i + 1);
  u.c = path.at(-1);
  ev.push({ t: 'move', id: u.id, path, forced });
  if (i >= 0) { const [t] = C.traps.splice(C.traps.findIndex((x) => x.c === u.c), 1); ev.push({ t: 'trap', c: u.c }); if (hurt(S, ev, u, t.d)) return; }
  const d = C.doors.find((k) => k.c === u.c);
  if (d && forced && u.side === 'foe' && u.type !== 'concierge' && (d.state === 'open' || C.rage)) { ev.push({ t: 'note', id: u.id, text: 'Avalé par la porte' }); kill(S, ev, u); }
}

// --- Outils donnés aux cartes --------------------------------------------------------------
function tools(S, ev, me) {
  const C = S.combat;
  const k = {
    C, fail, unit: (id) => unit(C, id), targets: (ref) => targets(S, me, ref), ends: (ref, u) => destinations(S, ref, u), sly: (f) => sly(S, me, f), lit: (c) => lit(S, c),
    near: (a, b) => dist(C, a.c, b.c) <= 1,
    allies: (r) => standing(C).filter((u) => u !== me && dist(C, u.c, me.c) <= r),
    around: (c, r, side) => C.units.filter((u) => !u.out && u.side === side && dist(C, u.c, c) <= r),
    foes: (r) => k.around(me.c, r, 'foe'),
    attack(f, n) {
      if (!C.units.includes(f)) return false;
      if (me.bonus) { n += me.bonus; me.bonus = 0; }
      if (me.cls === 'brom') n += me.res;
      if (relic(S, me, 'dent') && f.hp === f.max) n += fullOf(S, me, 'dent') ? 3 : 1;
      if (fullOf(S, me, 'verre') && nightly(S, me)) n++;
      const sting = f.type === 'penitent' && dist(C, f.c, me.c) <= 1, dead = hurt(S, ev, f, n, me);
      if (sting) hurt(S, ev, me, 2, null, 'Pénitent');
      return dead;
    },
    bleed: (u, n) => hurt(S, ev, u, n + u.guard, null, 'son propre sang'),
    guard(u, n) { if (u.down) return; if (!u.guarded && fullOf(S, u, 'gant')) n *= 2; u.guarded = true; u.guard += n; ev.push({ t: 'guard', id: u.id, n }); },
    heal(u, n) { if (u.down) return; const h = Math.min(n, u.max - u.hp); if (h > 0) { u.hp += h; ev.push({ t: 'heal', id: u.id, n: h, hp: u.hp }); } },
    plates(u, n) { u.plates = Math.min(5, u.plates + n); },
    fire: (u, n) => { if (C.units.includes(u)) { u.fire += n; ev.push({ t: 'burn', id: u.id }); } },
    rift: (u) => { if (C.units.includes(u)) { u.rift = true; ev.push({ t: 'note', id: u.id, text: 'Faille' }); } },
    root: (u) => { if (C.units.includes(u)) { u.root = true; ev.push({ t: 'note', id: u.id, text: 'Entravé' }); } },
    weaken: (u, n) => { if (C.units.includes(u)) { u.weak += n; ev.push({ t: 'note', id: u.id, text: `−${n} dégâts` }); } },
    stun(u) { if (!C.units.includes(u)) return; if (FOES[u.type].boss || FOES[u.type].tough) return k.weaken(u, 3); u.stun = true; ev.push({ t: 'note', id: u.id, text: 'Étourdi' }); },
    draw: (u, n) => { if (!u.down) drawCards(S, u, n); },
    pa: (u, n) => { u.pa += n; },
    res: (u, n) => charge(S, ev, u, n),
    mark: (u, n) => { if (C.units.includes(u)) { u.mark = Math.max(u.mark, n); u.seen = true; ev.push({ t: 'note', id: u.id, text: 'Marqué' }); } },
    /** Les ennemis sur la ligne qui va du lanceur à la cible, cible comprise. */
    line: (f) => { const on = ray(C, me.c, f.c); return foesOf(C).filter((u) => on.has(u.c)); },
    trap(c, d) { C.traps = C.traps.filter((t) => t.c !== c); C.traps.push({ c, d }); },
    cloud(c, n, left) { C.clouds.push({ c, n, left }); },
    free: (c) => neighbours(C, c).filter((n) => !C.walls.includes(n) && !unitAt(C, n)),
    fallen: () => heroesOf(C).filter((u) => u.down).sort((a, b) => dist(C, a.c, me.c) - dist(C, b.c, me.c)),
    raise(u, hp) { u.down = false; u.hp = Math.min(hp, u.max); ev.push({ t: 'lift', id: u.id, hp: u.hp }); },
    cleanse(u) { u.fire = 0; const i = u.hand.indexOf('blessure'); if (i >= 0) u.used.push(...u.hand.splice(i, 1)); },
    steal(n) { const s = Math.min(n, S.shadow); S.shadow -= s; if (s) ev.push({ t: 'note', id: me.id, text: `−${s} ombres` }); return s; },
    ember: (n) => gain(S, ev, n),
    shadow: (n) => darken(S, ev, n),
    walk(u, c, ghost) { const p = paths(C, u.c, 6, { through: ghost ? () => true : (o) => o.side !== 'foe' }).get(c); if (p) place(S, ev, u, p); },
    move(u, c) { const p = paths(C, u.c, 4).get(c); if (p) place(S, ev, u, p, true); },
    /** Repousse en ligne. Renvoie vrai si l'unité a heurté un obstacle. */
    push(u, from, n) {
      const dx = Math.sign((u.c % C.w) - (from % C.w)), dy = dx ? 0 : Math.sign(Math.floor(u.c / C.w) - Math.floor(from / C.w)), path = [];
      let c = u.c, wall = false;
      if (FOES[u.type]?.boss) n = Math.min(n, FOES[u.type].mv ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const x = (c % C.w) + dx, y = Math.floor(c / C.w) + dy, t = y * C.w + x;
        if (x < 0 || y < 0 || x >= C.w || y >= C.h || C.walls.includes(t) || unitAt(C, t)) { wall = true; break; }
        path.push(c = t);
      }
      place(S, ev, u, path, true);
      return wall;
    },
    pull(u, to, n) {
      let best = null;
      for (const [c, p] of paths(C, u.c, n)) if (!best || dist(C, c, to) < dist(C, best.at(-1) ?? u.c, to)) best = p;
      place(S, ev, u, best ?? [], true);
    },
    rush(u, f, n) { const p = [...paths(C, u.c, n, { through: (o) => o.side !== 'foe' })].filter(([c]) => dist(C, c, f.c) === 1).sort((a, b) => a[1].length - b[1].length)[0]; if (p) place(S, ev, u, p[1]); },
    candle(c, r) { C.candles = C.candles.filter((x) => x.c !== c); if (C.candles.length >= 3) C.candles.shift(); C.candles.push({ c, r }); ev.push({ t: 'candle', c }); },
  };
  return k;
}

// --- Visées valides ----------------------------------------------------------------------------
/** Cibles possibles d'une carte : ids d'unités, ou cases. null si la carte ne vise rien. */
export function targets(S, me, ref) {
  const C = S.combat, { to } = card(ref);
  switch (to.kind) {
    case 'foe': return foesOf(C).filter((f) => {
      const d = dist(C, f.c, me.c);
      if (d <= 1) return true;
      if (d > to.range) return false;
      if (to.dark) return lit(S, f.c) && [...paths(C, me.c, to.range, { through: (o) => o.side !== 'foe' }).keys()].some((c) => dist(C, c, f.c) === 1);
      return (lit(S, f.c) || me.cls === 'silas') && sees(C, me.c, f.c);
    }).map((f) => f.id);
    case 'ally': return standing(C).filter((u) => (u !== me || to.self) && dist(C, u.c, me.c) <= to.range).map((u) => u.id);
    case 'cell': {
      if (to.walk) return me.root || me.down ? [] : [...paths(C, me.c, to.range, { through: to.ghost ? () => true : (o) => o.side !== 'foe' }).keys()];
      return Array.from({ length: C.w * C.h }, (_, c) => c).filter((c) => dist(C, c, me.c) <= to.range && !C.walls.includes(c) && !C.candles.some((k) => k.c === c) && !(to.free && (unitAt(C, c) || C.traps.some((t) => t.c === c))));
    }
    default: return null;
  }
}
/** Second choix des cartes qui déplacent leur cible. */
export const destinations = (S, ref, u) => [...paths(S.combat, u.c, FOES[u.type]?.boss ? 1 : card(ref).to.steps).keys()].filter((c) => FOES[u.type]?.mv !== 0 || c === u.c);
export const steps = (S, me) => (me.root || me.down ? [] : [...paths(S.combat, me.c, 2, { through: (o) => o.side !== 'foe' }).keys()].filter((c) => c !== me.c));
export function relayOn(S, me) {
  const C = S.combat;
  return (C.last !== null && C.last !== me.id) || (relic(S, me, 'diapason') && me.relayed === 0);
}
export const freeBoosts = (S, me) => Math.max(0, (relic(S, me, 'meche') ? (fullOf(S, me, 'meche') ? 2 : 1) : 0) - me.boosts);
const mana = (me) => me.cls === 'ezekiel' && me.res >= 2;
/** Ce que coûterait un embrasement : 'gratuit', 'mana' ou 'braise'. */
export const boostCost = (S, me) => (freeBoosts(S, me) > 0 ? 'gratuit' : mana(me) ? 'mana' : 'braise');
export function canPlay(S, me, ref, boost = false) {
  const k = card(ref);
  if (k.dead) return 'Cette carte ne se joue pas.';
  if (me.down ? me.acted > 0 : k.cost > me.pa) return me.down ? 'À terre, tu ne joues qu’une carte par manche.' : 'Pas assez de points d’action.';
  const why = k.need?.({ C: S.combat }, me, values(ref));
  if (why) return why;
  if (boost) {
    if (!k.boost) return 'Cette carte ne s’embrase pas.';
    if (me.cls === 'nyra') return 'Nyra n’embrase jamais.';
    if (me.down) return 'À terre, on n’embrase pas.';
    if (nightly(S, me) && !mana(me)) return 'Il faut être dans la lumière pour embraser.';
    if (S.light < 1 && boostCost(S, me) === 'braise') return 'La lanterne est vide.';
  }
  return null;
}

/** La herse de la Remontée : chaque héros la lève d'un cran par manche. Une partie d'avant la herse n'en a pas. */
export const opened = (C) => !C.gate || C.gate.done >= C.gate.need;
export const atGate = (C, u) => C.exit.some((c) => dist(C, c, u.c) <= 1);

// --- Actions des héros ------------------------------------------------------------------------------
export function act(S, ev, me, a) {
  const C = S.combat;
  if (me.out) fail('Ce héros n’est plus dans la salle.');
  if (me.ready && a.t !== 'ready') fail('Tu as déjà fini ta manche.');
  switch (a.t) {
    case 'card': play(S, ev, me, a); break;
    case 'step': {
      if (me.down) fail('À terre, on ne se déplace pas.');
      if (me.root) fail('Entravé : impossible de bouger.');
      if (!(a.i in me.hand)) fail('Carte absente.');
      const p = paths(C, me.c, 2, { through: (o) => o.side !== 'foe' }).get(a.cell);
      if (!p?.length) fail('Case hors d’atteinte.');
      discard(me, a.i);
      if (me.cls === 'morrigan') charge(S, ev, me, 1);
      place(S, ev, me, p);
      break;
    }
    case 'pass': {
      const to = unit(C, a.to);
      if (C.lantern.on !== me.id) fail('Tu ne portes pas la lanterne.');
      if (C.passed === C.round) fail('La lanterne a déjà changé de mains cette manche.');
      if (!to || to.side !== 'hero' || to.down || to.out || dist(C, to.c, me.c) !== 1) fail('Il faut un allié debout juste à côté.');
      C.lantern = { on: to.id }; C.passed = C.round;
      ev.push({ t: 'lantern', id: to.id });
      break;
    }
    case 'grab':
      if (C.lantern.on || me.down || dist(C, C.lantern.at, me.c) > 1) fail('La lanterne n’est pas à portée.');
      pay(me, 1); C.lantern = { on: me.id }; ev.push({ t: 'lantern', id: me.id });
      break;
    case 'lift': {
      const u = unit(C, a.to);
      if (!u?.down || u.out || me.down || dist(C, u.c, me.c) > 1) fail('Personne à relever ici.');
      pay(me, S.light > 0 ? 1 : 2);
      spend(S, ev, 1);
      u.down = false; u.hp = Math.min(8, u.max);
      ev.push({ t: 'lift', id: u.id, hp: u.hp });
      break;
    }
    case 'relight': {
      const k = C.posts?.find((x) => x.c === a.c);
      if (!k || k.on) fail('Rien à rallumer ici.');
      if (me.down || dist(C, me.c, k.c) > 1) fail('Il faut être debout, à côté du réverbère.');
      if (S.light < 1) fail('La lanterne est vide.');
      pay(me, 1); spend(S, ev, 1); k.on = true;
      ev.push({ t: 'post', c: k.c, on: true, id: me.id });
      break;
    }
    case 'call': {
      const u = unit(C, a.to), calm = u?.side === 'soul' && !u.ally;
      if (C.sun === undefined || !(calm || (u?.soul && u.side === 'foe' && a.ember))) fail('Personne à rallier ici.');
      if (me.down || dist(C, u.c, me.c) > 1) fail('Il faut être debout, juste à côté.');
      if (a.ember) { if (S.light < emberOf(u)) fail('Il n’y a pas assez de braises.'); pay(me, 1); spend(S, ev, emberOf(u)); } else {
        if (me.called === C.round) fail('Une seule fois par héros et par manche.');
        pay(me, 1); me.called = C.round; u.talk++; ev.push({ t: 'call', id: me.id, to: u.id, n: u.talk, need: needOf(S, u) });
        if (u.talk < needOf(S, u)) break;
      }
      turn(S, u, 'ally'); ev.push({ t: 'rally', id: u.id, by: me.id, ember: !!a.ember, day: day(C) });
      { const b = C.units.find((x) => x.type === 'couvrefeu'); if (b) b.guard = Math.max(0, b.guard - S.heroes.length - 1); } // le jour gagne aussitôt sur le fer
      break;
    }
    case 'gate': {
      if (!C.gate || opened(C)) fail('Rien à lever ici.');
      if (me.down || !atGate(C, me)) fail('Il faut être debout, près de la herse.');
      if (me.heaved === C.round) fail('Un seul cran par héros et par manche.');
      pay(me, 1); me.heaved = C.round; C.gate.done++;
      ev.push({ t: 'gate', id: me.id, done: C.gate.done, need: C.gate.need });
      break;
    }
    case 'exit': {
      if (!opened(C)) fail('La herse est encore baissée.');
      if (me.down || !C.exit.includes(me.c)) fail('Il faut être debout, devant la porte.');
      if (C.kind === 'boss') fail('La porte est fermée à clé.');
      if (C.kind !== 'ascent' && heroesOf(C).some((u) => u.down)) fail('Impossible : un héros est à terre.');
      me.out = true;
      const heir = standing(C).sort((x, y) => dist(C, x.c, me.c) - dist(C, y.c, me.c))[0];
      if (C.lantern.on === me.id && heir) C.lantern = { on: heir.id };
      ev.push({ t: 'leave', id: me.id });
      break;
    }
    case 'ready': me.ready = a.v !== false; me.keep = Number.isInteger(a.keep) && a.keep in me.hand ? a.keep : null; break;
    default: fail('Action inconnue.');
  }
  reveal(S);
  settle(S, ev);
  if (!C.over && heroesOf(C).every((u) => u.ready)) foesTurn(S, ev);
}
function pay(me, n) { if (me.pa < n) fail('Pas assez de points d’action.'); me.pa -= n; }
function discard(me, i) { const [r] = me.hand.splice(i, 1); me.disc.push(r); return r; }

function play(S, ev, me, a) {
  const C = S.combat, ref = me.hand[a.i];
  if (ref === undefined) fail('Carte absente.');
  const K = card(ref), why = canPlay(S, me, ref, a.boost);
  if (why) fail(why);
  const x = { me, b: !!a.boost, v: values(ref), relay: relayOn(S, me), dose: !!K.dose && me.res > 0 };
  const list = targets(S, me, ref);
  if (list) {
    if (!list.includes(a.to)) fail('Cible hors d’atteinte.');
    if (['foe', 'ally'].includes(K.to.kind)) x[K.to.kind] = unit(C, a.to); else x.cell = a.to;
    if (K.to.then) { if (!destinations(S, ref, unit(C, a.to)).includes(a.cell)) fail('Case hors d’atteinte.'); x.cell = a.cell; }
  }
  if (!me.down) me.pa -= K.cost;
  me.hand.splice(a.i, 1);
  (K.once ? me.used : me.disc).push(ref);
  if (x.b) { const c = boostCost(S, me); if (c === 'mana') me.res -= 2; else if (c === 'braise') spend(S, ev, 1); else me.boosts++; }
  if (x.dose) me.res--;
  ev.push({ t: 'play', id: me.id, card: ref, boost: x.b, relay: x.relay && !!K.relay, to: a.to ?? null });
  if (x.relay && K.relay && (C.last === null || C.last === me.id)) me.relayed++;
  me.acted++;
  K.run(tools(S, ev, me), x);
  if (K.cls === 'ezekiel' && K.id !== 'echo') me.spell = { ref, to: a.to ?? null, cell: a.cell ?? null };
  C.last = me.id; S.heroes[me.h].last = ref;
  S.stats.cards++;
}

// --- Ennemis ---------------------------------------------------------------------------------------------
function target(S, u) {
  const C = S.combat, F = rulesOf(u), ranged = F.range > 1 && !F.boss;
  let pool = standing(C).filter((h) => !h.veil && !(ranged && h.cls === 'nyra' && nightly(S, h)));
  if (C.black) pool = pool.filter((h) => dist(C, h.c, u.c) <= 1);
  if (!pool.length) return null;
  const near = (l) => l.slice().sort((a, b) => dist(C, a.c, u.c) - dist(C, b.c, u.c) || a.hp - b.hp || a.h - b.h)[0];
  const lured = pool.find((h) => h.id === u.lure);
  let t = lured ?? null;
  if (!t && F.aim === 'last') t = pool.find((h) => h.id === C.last) ?? null;
  if (!t && F.aim === 'lantern') t = pool.find((h) => h.id === C.lantern.on) ?? null;
  if (!t && F.aim === 'dark') { const l = pool.filter((h) => nightly(S, h)); if (l.length) t = near(l); }
  if (!t && u.type === 'allumeur' && C.stage > 1) t = pool.find((h) => h.id === C.lantern.on) ?? null;
  if (!t && F.aim === 'farlit') {
    const l = pool.filter((h) => lit(S, h.c) && dist(C, h.c, u.c) <= F.range + F.mv);
    t = l.sort((a, b) => dist(C, b.c, u.c) - dist(C, a.c, u.c) || a.h - b.h)[0] ?? null;
  }
  t ??= near(pool);
  const w = C.wall && pool.find((h) => h.id === C.wall); // Rempart : le garde du corps s'interpose
  return w && t !== w && dist(C, w.c, t.c) <= 1 ? w : t;
}
/** Ce qu'un ennemi ferait maintenant. Sans hasard : sert aussi à prévenir les joueurs. */
export function plan(S, u) {
  const C = S.combat, F = rulesOf(u), { dmg } = u.intent ?? {};
  let act = u.intent?.act ?? 'none';
  if (u.stun || ['none', 'rise', 'hush'].includes(act)) return { path: [], hit: null, dmg: 0 };
  const n = Math.max(0, dmg - u.weak + (u.trait === 'enrage' && u.hp <= u.max / 2 ? 2 : 0) + (dmg ? aura(C, u) + (grim(S, 6) ? 1 : 0) : 0) + (u.heat ?? 0) + (u.type === 'allumeur' ? might(C) : 0) + (u.type === 'couvrefeu' && C.veiled ? 2 : 0));
  if (act === 'song') return { path: [], hit: null, dmg: Math.max(...u.intent.songs.map((s) => sung(S, u, s))) };
  if (act === 'slam') return { path: [], hit: null, dmg: n };
  const reach = u.root ? new Map([[u.c, []]]) : paths(C, u.c, F.mv, { climbs: F.climbs, through: (o) => o.side !== 'hero' });
  const hot = (c) => (!F.ash && C.burn?.some((k) => k.c === c) ? 2 : 0); // ils évitent de finir sur une case qui brûle
  const toward = (score) => { let best = [], s = score(u.c) + hot(u.c); for (const [c, p] of reach) { const k = score(c) + hot(c) + p.length * 0.01; if (k < s) { s = k; best = p; } } return best; };
  if (act === 'run') { const goal = C.exit[0] ?? 0, far = walkMap(C, goal); return { path: toward((c) => far[c]), hit: null, dmg: 0 }; }
  if (act === 'flee') return { path: toward((c) => (lit(S, c) ? 50 : 0) - Math.min(...standing(C).map((h) => dist(C, h.c, c)), 9)), hit: null, dmg: 0 };
  if (act === 'stoke') { if (S.shadow > 0 && foesOf(C).length > 1) return { path: toward((c) => -Math.min(...standing(C).map((h) => dist(C, h.c, c)), 9)), hit: null, dmg: 0 }; act = 'strike'; }
  const t = target(S, u);
  if (!t) return { path: [], hit: null, dmg: n, act };
  const harm = u.type === 'aveugle' && nightly(S, t) ? n * 2 : n;
  const ok = (c) => dist(C, c, t.c) <= F.range && (F.range === 1 || sees(C, c, t.c));
  const spots = [...reach].filter(([c]) => ok(c)).sort((a, b) => a[1].length + hot(a[0]) - b[1].length - hot(b[0]));
  if (spots.length) return { path: spots[0][1], hit: t.id, dmg: harm, act };
  if (!F.mv) return { path: [], hit: null, dmg: n };
  const far = walkMap(C, t.c, F.climbs);
  return { path: toward((c) => far[c]), hit: null, dmg: harm, aim: t.id, act };
}
export function walkMap(C, from, climbs) {
  const d = Array(C.w * C.h).fill(99); d[from] = 0;
  for (let q = [from]; q.length;) { const c = q.shift(); for (const n of neighbours(C, c)) if (d[n] === 99 && (climbs || !C.walls.includes(n))) { d[n] = d[c] + 1; q.push(n); } }
  return d;
}

export function foesTurn(S, ev) {
  const C = S.combat;
  ev.push({ t: 'foes' });
  for (const u of foesOf(C)) u.guard = 0;
  soulsTurn(S, ev); if (C.over) return; // leurs coups passent sous le fer
  const order = foesOf(C).sort((a, b) => a.late - b.late);
  for (const u of order) {
    if (!C.units.includes(u) || C.over) continue;
    if (u.stun) { ev.push({ t: 'note', id: u.id, text: 'Étourdi' }); continue; }
    const p = plan(S, u);
    if (u.intent.act === 'slam') {
      ev.push({ t: 'slam', id: u.id, cells: C.slam });
      for (const h of standing(C)) if (C.slam.includes(h.c)) hurt(S, ev, h, p.dmg, u);
    } else if (u.intent.act === 'song') for (const s of u.intent.songs) sing(S, ev, u, s); else {
      const from = u.c; place(S, ev, u, p.path);
      if (u.type === 'coulee' && u.c !== from) scorch(C, [from, ...p.path.slice(0, p.path.indexOf(u.c) + 1)]);
      if (!C.units.includes(u)) { settle(S, ev); continue; } // un piège l'a tué en chemin
      if (u.intent.act === 'card') {
        const I = u.intent;
        ev.push({ t: 'haunt', id: u.id, card: I.ref });
        if (I.guard) { u.guard += I.guard; ev.push({ t: 'guard', id: u.id, n: I.guard }); }
        if (I.heal && u.hp < u.max) { const n = Math.min(I.heal, u.max - u.hp); u.hp += n; ev.push({ t: 'heal', id: u.id, n, hp: u.hp }); }
      }
      const F = rulesOf(u), t = p.hit && unit(C, p.hit), h = t && dist(C, u.c, t.c) <= F.range && (F.range === 1 || sees(C, u.c, t.c)) ? t : null; // ou l'a arrêté trop loin
      if (h) {
        ev.push({ t: 'strike', id: u.id, to: h.id, act: u.intent.act });
        const before = h.hp;
        hurt(S, ev, h, p.dmg, u);
        if (u.intent.act === 'card') { const I = u.intent; if (I.zone) for (const o of standing(C)) if (o !== h && dist(C, o.c, u.c) <= 1) hurt(S, ev, o, p.dmg, u); if (!h.down) { if (I.fire) { h.fire += I.fire; ev.push({ t: 'burn', id: h.id }); } if (I.root) h.snared = true; } }
        if (u.intent.act === 'snuff') { if (spend(S, ev, 1)) { ev.push({ t: 'note', id: h.id, text: 'Braise volée' }); u.fed = true; } }
        if (u.intent.act === 'hook' && !h.down && !h.out && !h.firm) { // tiré vers le Bedeau, souvent hors de la lumière
          let best = [];
          for (const [c, q] of paths(C, h.c, 3)) if (dist(C, c, u.c) < dist(C, best.at(-1) ?? h.c, u.c)) best = q;
          place(S, ev, h, best, true);
        }
        if (u.type === 'reliquaire' && !h.down && (u.loot?.length ?? 0) < 2) { const i = h.disc.findLastIndex((r) => !card(r).dead); if (i >= 0) { const [ref] = h.disc.splice(i, 1); (u.loot ??= []).push({ h: h.id, ref }); ev.push({ t: 'note', id: h.id, text: `Volée : ${card(ref).name}` }); } }
        if (u.type === 'allumeur' && C.stage > 1 && h.hp < before && C.lantern.on === h.id && spend(S, ev, 1)) C.stolen = Math.min(THEFT, (C.stolen ?? 0) + 1);
        if (u.intent.act === 'bind' && !h.down) { const o = standing(C).filter((x) => x !== h).sort((x, y) => dist(C, x.c, h.c) - dist(C, y.c, h.c))[0]; if (o) { u.bind = [h.id, o.id]; ev.push({ t: 'bind', id: u.id, to: u.bind }); } }
        if (u.trait === 'avide' && h.hp < before) darken(S, ev, 1);
        if (h.thorn && !h.down && dist(C, u.c, h.c) <= 1 && hurt(S, ev, u, h.thorn, h)) { settle(S, ev); continue; }
      }
      if (u.intent.act === 'stoke' && !p.act) { const l = foesOf(C).filter((f) => f !== u); if (l.length && S.shadow > 0) { S.shadow--; ev.push({ t: 'stoke', id: u.id }); for (const f of l) { f.guard += 4; ev.push({ t: 'guard', id: f.id, n: 4 }); } } }
      if ((u.intent.act === 'run' && C.exit.includes(u.c)) || (u.intent.act === 'flee' && !lit(S, u.c))) { C.units.splice(C.units.indexOf(u), 1); ev.push({ t: 'gone', id: u.id }); }
    }
    settle(S, ev);
  }
  if (C.over) return;
  // Portes de la Concierge.
  for (const d of C.doors.filter((k) => k.state === 'marked')) {
    const u = unitAt(C, d.c);
    d.state = 'open';
    if (u?.side === 'hero') { d.state = 'shut'; ev.push({ t: 'note', id: u.id, text: 'Porte bloquée' }); }
    else if (!u && foesOf(C).length < Math.min(MAX_FOES, 2 + S.heroes.length)) ev.push({ t: 'spawn', id: addFoe(S, { type: 'rampant' }, d.c).id });
  }
  snuffPosts(S, ev);
  if (C.sun !== undefined) { nightfall(S, ev); if (C.over) return; }
  for (const u of [...C.units]) if (u.side !== 'soul' && !u.out && !u.down && !FOES[u.type]?.ash && C.burn?.some((k) => k.c === u.c)) { ev.push({ t: 'sear', id: u.id }); hurt(S, ev, u, BURN, null, 'les flammes'); }
  if (C.burn) C.burn = C.burn.filter((k) => k.left > 90 || --k.left > 0);
  for (const k of C.clouds) { for (const u of foesOf(C)) if (dist(C, u.c, k.c) <= 1) hurt(S, ev, u, k.n); k.left--; }
  C.clouds = C.clouds.filter((k) => k.left > 0);
  for (const u of [...C.units]) {
    if (u.out || u.down || u.side === 'soul') continue;
    if (u.fire > 0) { hurt(S, ev, u, u.fire, null, 'les flammes'); u.fire--; }
    u.root = false;
  }
  if (C.round >= C.limit) for (const u of standing(C)) { ev.push({ t: 'dark', id: u.id }); hurt(S, ev, u, 3 * (C.round - C.limit + 1), null, 'l’obscurité'); }
  for (const u of heroesOf(C)) {
    const keep = u.keep !== null ? u.hand.splice(u.keep, 1) : [];
    u.disc.push(...u.hand); u.hand = keep;
  }
  settle(S, ev);
  if (!C.over) startRound(S, ev);
}

/** Le combat est-il fini ? */
function settle(S, ev) {
  const C = S.combat;
  if (C.over) return;
  const all = C.units.filter((u) => u.side === 'hero'), left = all.filter((u) => u.out && !S.heroes[u.h].dead), up = standing(C);
  if (!up.length) {
    if (!left.length) C.over = 'lost';
    else { C.over = 'fled'; if (C.kind === 'ascent') for (const u of heroesOf(C)) { S.heroes[u.h].dead = true; S.heroes[u.h].left = true; ev.push({ t: 'death', id: u.id }); } }
  } else if (C.kind !== 'ascent' && (C.kind === 'boss' ? !foesOf(C).some((u) => FOES[u.type].boss) : !foesOf(C).length)) C.over = 'won';
  if (C.over) ev.push({ t: 'over', how: C.over });
}
