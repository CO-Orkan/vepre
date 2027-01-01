// Génération d'un étage : un chemin direct, des salles annexes, quelques boucles, puis les types de salles.
import { int, pick, shuffle } from './combat.js';
import { FLOORS } from './content.js';

const N = 5, PATH = 6; // grille 5 × 5 ; entrée, trois salles, bivouac, gardien
const around = (c) => [c % N > 0 && c - 1, c % N < N - 1 && c + 1, c >= N && c - N, c < N * (N - 1) && c + N].filter((x) => x !== false);

export function makeFloor(S) {
  for (;;) { const f = attempt(S); if (f && valid(f)) return f; }
}
function attempt(S) {
  const path = [int(S, N)]; // l'entrée est toujours sur la rangée du haut : on descend
  while (path.length < PATH) {
    const free = around(path.at(-1)).filter((c) => !path.includes(c) && c >= path.at(-1) - 1);
    if (!free.length) return null;
    path.push(pick(S, free));
  }
  const rooms = new Map(path.map((c, i) => [c, { c, doors: [], main: i }])), link = (a, b) => { if (!rooms.get(a).doors.includes(b)) { rooms.get(a).doors.push(b); rooms.get(b).doors.push(a); } };
  for (let i = 1; i < path.length; i++) link(path[i - 1], path[i]);
  const boss = path.at(-1), camp = path.at(-2);
  // Annexes : jamais accrochées au gardien, pour que le bivouac reste un passage obligé.
  for (let n = 0; n < 4; n++) {
    const spots = [...rooms.keys()].filter((c) => c !== boss && c !== camp).flatMap((c) => around(c).filter((d) => !rooms.has(d)).map((d) => [c, d]));
    if (!spots.length) return null;
    const [a, b] = pick(S, spots);
    rooms.set(b, { c: b, doors: [], main: -1 }); link(a, b);
  }
  const loops = shuffle(S, [...rooms.keys()].flatMap((a) => around(a).filter((b) => a < b && rooms.has(b) && !rooms.get(a).doors.includes(b) && ![a, b].includes(boss) && ![a, b].includes(camp)).map((b) => [a, b])));
  for (const [a, b] of loops.slice(0, 2)) link(a, b);

  const type = new Map([[path[0], 'entree'], [camp, 'bivouac'], [boss, 'gardien']]);
  const middle = shuffle(S, ['combat', 'combat', 'evenement']), side = shuffle(S, ['brasero', 'elite', 'coffre', pick(S, ['combat', 'evenement'])]);
  path.slice(1, 4).forEach((c, i) => type.set(c, middle[i]));
  for (const r of rooms.values()) if (r.main < 0) type.set(r.c, side.pop());
  return { at: path[0], from: path[0], rooms: [...rooms.values()].map((r) => ({ ...r, type: type.get(r.c), plan: int(S, FLOORS[S.depth ?? 1].plans.length), flip: int(S, 2) === 1, seen: r.c === path[0], done: r.c === path[0], known: r.c === path[0], foes: null })) };
}
function valid(f) {
  const calm = new Set(['evenement', 'coffre', 'brasero']);
  const at = (c) => f.rooms.find((r) => r.c === c);
  return f.rooms.every((r) => !calm.has(r.type) || r.doors.every((d) => at(d).type !== r.type));
}
/** Salles atteignables sans rien payer : celles déjà réglées, de proche en proche. */
export function reached(f) {
  const ok = new Set([f.at]);
  for (const c of ok) for (const d of room(f, c).doors) if (room(f, d).done) ok.add(d); // un Set se parcourt pendant qu'il grandit
  return ok;
}
export const room = (f, c) => f.rooms.find((r) => r.c === c);
/** Portes ouvrables : salles non réglées voisines des salles atteignables. */
export const doorsOf = (f) => { const ok = reached(f); return f.rooms.filter((r) => !r.done && r.doors.some((d) => ok.has(d))).map((r) => r.c); };
