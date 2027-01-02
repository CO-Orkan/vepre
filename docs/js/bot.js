// Automate : remplace un joueur absent, et joue des milliers de parties pour régler le jeu.
// En combat, il essaie chaque coup sur une copie, laisse les ennemis répondre, et garde le meilleur résultat.
import { act, atGate, emberOf, needOf, canPlay, destinations, dist, foesOf, foesTurn, opened, standing, steps, targets, unit, walkMap } from './combat.js';
import { card } from './cards.js';
import { EVENTS, FOES, RELICS } from './content.js';
import { doorsOf, room } from './floor.js';

const copy = (S) => ({ ...S, heroes: S.heroes.map((h) => ({ ...h, deck: [...h.deck] })), stats: { ...S.stats }, curses: { ...S.curses }, combat: JSON.parse(JSON.stringify(S.combat)) });

const ways = new Map();
/** Pas réels entre deux cases, murs compris. À vol d'oiseau, il restait bloqué derrière un mur, à trois cases de la sortie. */
function walk(C, to, from) {
  const key = `${C.w}:${to}:${C.walls}`;
  if (!ways.has(key)) { if (ways.size > 800) ways.clear(); ways.set(key, walkMap(C, to)); }
  return Math.min(ways.get(key)[from], 30);
}
/** `careless` : n'anticipe pas la réponse des ennemis, comme un joueur distrait. */
function score(S, careless) {
  let C = S.combat, v = 0;
  if (!C.over && !careless) { const T = copy(S); foesTurn(T, []); S = T; C = T.combat; }
  if (C.over === 'lost') return -1000;
  if (C.over === 'won') v += 60;
  v += S.light * 2.6 - S.shadow * 0.4;
  const foes = foesOf(C), climb = C.kind === 'ascent';
  for (const f of foes) { const F = FOES[f.type]; v -= climb ? (opened(C) ? 0.3 : 0.8) * f.hp : ((f.type === 'ossuaire' ? 34 : 0) + f.hp * (F.boss ? 1.4 : 1) + 4 + F.dmg + (f.fed ? 3 : 0)) * (0.9 + C.round * 0.15); v += Math.min(f.fire, 4) * 0.8 + (f.rift ? 1 : 0) + f.mark * 1.5 + Math.min(f.hp, C.clouds.reduce((s, k) => s + (dist(C, k.c, f.c) <= 1 ? k.n * k.left : 0), 0)) * 0.6; }
  if (C.posts?.length && foes.some((f) => f.type === 'allumeur')) v += 5 * C.posts.filter((k) => k.on).length;
  if (C.sun !== undefined) for (const u of C.units) if (u.side === 'soul') v += u.ally ? 16 : 5 * u.talk / needOf(S, u);
  if (C.gate) v += 16 * Math.min(C.gate.done, C.gate.need);
  v += Math.min(4, C.traps.length) * 2.5;
  for (const u of C.units) {
    if (u.side !== 'hero') continue;
    if (S.heroes[u.h].dead) { v -= 90; continue; }
    if (u.out) { v += 30 + u.hp * 0.5; continue; }
    if (u.down) { v -= 32; continue; }
    v += Math.min(u.hp, 10) * 1.5 + Math.max(0, u.hp - 10) * 0.9 + u.plates + u.res * 0.7 + Math.min(u.bonus, 8) * 0.5;
    if (careless && C.burn?.some((k) => k.c === u.c)) v -= 5; // même distrait, on voit qu'on a les pieds dans le feu
    if (climb) v -= 5 * Math.min(...C.exit.map((c) => walk(C, c, u.c)));
    else if (foes.length) v -= 0.5 * Math.min(...foes.map((f) => walk(C, f.c, u.c)));
  }
  return v;
}

function options(S, me) {
  const C = S.combat, out = [], seen = new Set();
  me.hand.forEach((ref, i) => {
    if (seen.has(ref)) return;
    seen.add(ref);
    for (const boost of [false, true]) {
      if (canPlay(S, me, ref, boost)) continue;
      const list = targets(S, me, ref);
      if (!list) { out.push({ t: 'card', i, boost }); continue; }
      for (const to of list.length > 14 ? list.filter((_, k) => k % 2 === C.round % 2) : list) {
        if (!card(ref).to.then) out.push({ t: 'card', i, boost, to });
        else destinations(S, ref, unit(C, to)).forEach((cell, k) => { if (k % 2 === 0) out.push({ t: 'card', i, boost, to, cell }); });
      }
    }
  });
  if (me.hand.length) {
    const worth = (r) => (card(r).dead ? -1 : canPlay(S, me, r) ? 0 : 1 + card(r).cost);
    const i = me.hand.map((r, k) => [worth(r), k]).sort((a, b) => a[0] - b[0])[0][1];
    for (const cell of steps(S, me)) out.push({ t: 'step', i, cell });
  }
  if (!me.down) {
    if (!C.lantern.on && me.pa > 0 && dist(C, C.lantern.at, me.c) <= 1) out.push({ t: 'grab' });
    for (const u of C.units) if (u.down && !u.out && dist(C, u.c, me.c) <= 1 && me.pa >= (S.light ? 1 : 2)) out.push({ t: 'lift', to: u.id });
    if (me.pa > 0 && S.light > 1) for (const k of C.posts ?? []) if (!k.on && dist(C, k.c, me.c) <= 1) out.push({ t: 'relight', c: k.c });
    if (C.sun !== undefined && me.pa > 0) for (const u of C.units) if (u.soul && !u.ally && dist(C, u.c, me.c) <= 1) { if (u.side === 'soul' && me.called !== C.round) out.push({ t: 'call', to: u.id }); if (S.light >= emberOf(u)) out.push({ t: 'call', to: u.id, ember: true }); }
    if (C.gate && !opened(C) && me.pa > 0 && me.heaved !== C.round && atGate(C, me)) out.push({ t: 'gate' });
    if (C.kind === 'ascent' && opened(C) && C.exit.includes(me.c)) out.push({ t: 'exit' });
  }
  return out;
}

/** Une action pour un héros en combat. */
export function combatMove(S, h, careless = false) {
  const me = unit(S.combat, `h${h}`);
  const now = score(S, careless);
  let best = { t: 'ready' }, top = now + 0.4;
  for (const o of options(S, me)) {
    const T = copy(S);
    try { act(T, [], unit(T.combat, me.id), o); } catch { continue; }
    const s = score(T, careless) - (o.t === 'step' ? 0.3 : 0);
    if (s > top) { top = s; best = o; }
  }
  return { ...best, h };
}

/** Prochaine action d'un siège, ou null s'il n'a rien à faire. */
export function botMove(S, seat, careless = false) {
  const own = S.heroes.flatMap((h, i) => (h.seat === seat ? [i] : []));
  const lead = own.includes(S.bearer);
  switch (S.phase) {
    case 'combat': { const h = own.find((i) => { const u = unit(S.combat, `h${i}`); return !u.out && !u.ready; }); return h === undefined ? null : combatMove(S, h, careless); }
    case 'reward': { const h = own.find((i) => !S.step.done[i]); if (h === undefined) return null; const p = S.step.picks[h]; const rank = { legendaire: 4, epique: 3, rare: 2, commune: 1, maudite: 0 }; return { t: 'take', h, i: p.map((c, i) => [rank[card(c).rar] + (card(c).cls ? 0.5 : 0), i]).sort((a, b) => b[0] - a[0])[0][1] }; }
    case 'loot': { const h = own.find((i) => !S.step.votes[i]); if (h === undefined) return null; const { aff } = RELICS[S.step.relic]; return { t: 'loot', h, v: aff.includes(S.heroes[h].cls) ? 'need' : S.heroes[h].relics.length ? 'pass' : 'greed' }; }
    case 'event': {
      if (!EVENTS[S.step.id].secret) return lead ? { t: 'choose', h: S.bearer, v: { morts: S.heroes.some((h) => h.wounds > 1) ? 'veiller' : 'fouiller', tronc: S.light >= 7 ? 'donner' : 'forcer', enfant: S.light < 5 ? 'prendre' : 'raccompagner', marchand: S.light >= 6 ? 'payer' : 'souvenir', cloche: S.shadow >= 3 ? 'sonner' : 'dormir' }[S.step.id] } : null;
      const h = own.find((i) => !S.step.votes[i]); if (h === undefined) return null;
      const H = S.heroes[h];
      return { t: 'choose', h, v: S.step.id === 'confession' ? (H.hp > 9 ? 'avouer' : 'taire') : S.step.id === 'creuset' ? (H.hp > 11 && h > 0 ? 'tremper' : 'retenir') : S.step.id === 'table' ? (H.hp < H.max - 5 ? 'manger' : 'jeuner') : h % 2 ? 'garder' : 'jeter' };
    }
    case 'grave': { // en forme, il prend une carte ; blessé, il veille
      if (!lead) return null;
      const st = S.step, w = (st.wishes ?? []).filter(Boolean), worn = S.heroes.reduce((s, h) => s + h.hp / h.max, 0) / S.heroes.length < 0.7;
      const v = w.length ? w[0] : worn && S.light >= 3 ? 'veiller' : 'prendre', i = 0, to = S.heroes.findIndex((h) => h.cls === card(st.cards[0] ?? 'parer').cls);
      return v === 'prendre' && !st.cards.length ? { t: 'grave', v: 'reveiller' } : { t: 'grave', v, i, to: Math.max(0, to) };
    }
    case 'camp': {
      const h = own.find((i) => !S.step.ready[i]); if (h === undefined) return null;
      if (S.step.acted[h]) return { t: 'leave', h };
      const weak = S.heroes.map((x, i) => [x.max - x.hp, i]).sort((a, b) => b[0] - a[0])[0];
      if (weak[0] >= 6) return { t: 'rest', h, to: weak[1] };
      const i = S.heroes[h].deck.findIndex((c) => !c.endsWith('+') && card(c).cls);
      return i < 0 ? { t: 'leave', h } : { t: 'hone', h, i };
    }
    case 'climb': { // il suit l'avis des autres ; sans avis, il descend si le groupe tient debout
      if (!lead) return null;
      const w = S.step.wishes ?? [], lean = w.filter((x) => x === 'descend').length - w.filter((x) => x === 'climb').length, fit = S.heroes.reduce((s, h) => s + h.hp / h.max, 0) / S.heroes.length > 0.5 && S.light >= 4;
      return { t: S.step.down && (lean || (fit ? 1 : -1)) > 0 ? 'descend' : 'climb' };
    }
    case 'map': {
      if (!lead) return null;
      const want = { brasero: S.light < 7 ? 6 : 3, coffre: 5, evenement: 4, elite: 3, combat: 3, precedent: 3.5, bivouac: 1, gardien: 0 };
      const hurt = S.heroes.reduce((s, h) => s + h.hp / h.max, 0) / S.heroes.length < 0.55;
      // Une porte inconnue vaut la moyenne des salles possibles ; blessé, le groupe va au plus court.
      const rate = (c) => { const r = room(S.floor, c); return (r.known ? want[r.type] - (hurt && ['elite', 'combat'].includes(r.type) ? 4 : 0) : 3.5) + (r.type === 'bivouac' && hurt ? 4 : 0); };
      return { t: 'go', room: doorsOf(S.floor).sort((a, b) => rate(b) - rate(a))[0] };
    }
    default: return null;
  }
}
