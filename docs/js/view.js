// Ce que chaque siège a le droit de savoir. Rien de caché ne quitte l'hôte.
import { base } from './cards.js';
import { foesOf, grim, day, lit, might, needOf, plan, radius, relayOn, soulPlan, threats } from './combat.js';
import { FOES, lair } from './content.js';
import { doorsOf } from './floor.js';

export function viewFor(S, seat) {
  const mine = (i) => S.heroes[i].seat === seat;
  const C = S.combat;
  const heroes = S.heroes.map((h, i) => ({ ...h, deck: mine(i) ? h.deck : null, size: h.deck.length }));
  const doors = doorsOf(S.floor);
  const rooms = S.floor.rooms.filter((r) => r.seen).map((r) => ({
    c: r.c, doors: r.doors, done: r.done, visited: !!r.visited, open: doors.includes(r.c), type: r.known ? r.type : null, sign: grim(S, 7) && !r.known ? null : lair(r.type, S.depth).sign, fled: !!r.foes,
  }));
  let step = S.step;
  if (step?.picks) step = { ...step, picks: step.picks.map((p, i) => (mine(i) ? p : null)) };
  if (step?.took) step = { ...step, took: step.took.map((v, i) => (mine(i) ? v : null)) };
  if (step?.votes) step = { ...step, votes: step.votes.map((v, i) => (v === null ? null : mine(i) ? v : 'secret')) };
  if (S.phase === 'grave') { const { deck, ...T } = S.tombs[step.i]; step = { ...step, soul: { ...T, size: deck.length } }; }
  return {
    ward: S.ward ?? null, gloom: S.gloom ?? 0, depth: S.depth ?? 1, rising: !!S.rising, phase: S.phase, step, heroes, bearer: S.bearer, light: S.light, shadow: S.shadow, scheme: S.scheme, wrath: S.wrath ?? 0, next: S.heroes.some((h) => h.relics.includes('bouche')) ? S.next : null,
    curses: Object.keys(S.curses), treasure: S.treasure, solo: S.solo, ended: S.ended, stats: S.stats, seed: S.ended ? S.seed : null,
    floor: { at: S.floor.at, rooms, wishes: S.wishes ?? [] }, combat: C && combatView(S, C, mine),
  };
}
function combatView(S, C, mine) {
  const units = C.units.map((u) => {
    if (u.side === 'hero') {
      const { draw, hand, disc, used, ...pub } = u;
      return { ...pub, hand: mine(u.h) ? hand : null, held: hand.length, draw: mine(u.h) ? [...draw].sort((a, b) => base(a).localeCompare(base(b))) : null, drawn: draw.length, disc: mine(u.h) ? disc : null, relay: relayOn(S, u) };
    }
    if (u.side === 'soul') { const { draw, soul, intent, ...pub } = u, p = soulPlan(S, u); return { ...pub, soul: { cls: soul.cls, name: soul.name, player: soul.player, elder: soul.elder, line: soul.line }, need: needOf(S, u), intent: u.ally && intent ? { ...intent, dmg: p.dmg, hit: p.hit, aim: p.hit ?? p.aim ?? null, path: p.path } : null }; }
    const see = lit(S, u.c);
    if (!see && !u.seen) return { id: u.id, side: 'foe', c: u.c, hidden: true, dark: true };
    const { intent, fresh, draw: secret, soul, ...pub } = u;
    if (soul) pub.soul = { cls: soul.cls, name: soul.name, player: soul.player, elder: soul.elder, line: soul.line };
    if (!see && !FOES[u.type].voice) return { ...pub, dark: true }; // le Chœur s'entend même dans le noir
    const p = plan(S, u);
    return { ...pub, dark: !see, intent: { ...(intent.songs ? { songs: intent.songs, need: intent.need, took: intent.took } : {}), ...(intent.act === 'card' ? { ref: intent.ref, range: intent.range, guard: intent.guard, heal: intent.heal, fire: intent.fire, root: intent.root, zone: intent.zone } : {}), act: u.stun ? 'none' : p.act ?? intent.act, dmg: p.dmg, hit: p.hit ?? null, aim: p.hit ?? p.aim ?? null, path: p.path } };
  });
  return { id: C.id, dim: C.dim, glow: C.glow, bright: C.bright, w: C.w, h: C.h, kind: C.kind, round: C.round, limit: C.limit, walls: C.walls, lamps: C.lamps ?? [], score: C.score?.slice(0, 4) ?? null, sung: C.sung, cresc: C.cresc ?? 0, gate: C.gate ?? null, burn: C.burn ?? [], posts: C.posts ?? [], ties: foesOf(C).flatMap((u) => (u.bind && u.bind.every((id) => C.units.some((h) => h.id === id && !h.down && !h.out)) ? [u.bind] : [])), ...(C.sun !== undefined ? { sun: C.sun, day: day(C), veiled: !!C.veiled, recall: C.recall ?? null, knell: C.knell ?? null } : {}), might: might(C), stage: C.stage ?? 1, threat: threats(S), exit: C.exit, candles: C.candles, traps: C.traps, clouds: C.clouds, lantern: C.lantern, doors: C.doors, slam: C.slam, rage: !!C.rage,
    radius: radius(S), black: C.black, lit: Array.from({ length: C.w * C.h }, (_, c) => lit(S, c)), passed: C.passed === C.round, reinforce: C.reinforce, last: C.last, wall: C.wall, units, left: foesOf(C).length };
}
