// L'expédition : exploration, butin, événements, bivouac, Remontée. Point d'entrée unique : perform().
import { act, begin, campHeal, darken, day, fail, foesOf, gain, grim, heroBudget, int, mourners, pick, rand, recruit, schemeCost, shuffle, spend, unit } from './combat.js';
import { CARDS, WEIGHT, card, findable } from './cards.js';
import { DEEPEST, EVENTS, FLOORS, HEROES, RELICS, SCHEMES, SUNBED, lair, starter } from './content.js';
import { doorsOf, makeFloor, reached, room } from './floor.js';

export const LIGHT = 10;
const newHero = (seat, cls, name = HEROES[cls].name, pack = false) => ({ seat, cls, name, pack, hp: HEROES[cls].hp, max: HEROES[cls].hp, deck: starter(cls, pack), relics: [], grudge: 0, wounds: 0, dead: false, shroud: false });

/** party : [{ seat, cls, grudge, player, pack }]. tombs : Précédents à placer, un par étage. deep : quelqu'un à la table a déjà éteint l'Allumeur ; kin : les morts de la table. */
export function createExpedition(party, seed, tombs = [], gloom = 0, { deep = false, kin = [] } = {}) {
  const S = { v: 2, depth: 1, floors: [], seed, rng: seed | 0, heroes: party.map((p) => ({ ...newHero(p.seat, p.cls, undefined, !!p.pack), player: p.player ?? '', grudge: p.grudge ?? 0 })), bearer: 0, gloom, light: gloom >= 1 ? 8 : LIGHT, shadow: 0, scheme: null, next: null, curses: {},
    floor: null, combat: null, phase: 'map', step: null, todo: [], treasure: 0, pool: [], ended: null, graves: [], tombs: tombs.slice(0, 2).map((g) => ({ ...g, met: false, rested: false, robbed: false, beaten: false, won: false })), ward: null, deep, kin, solo: new Set(party.map((p) => p.seat)).size === 1,
    stats: { kills: 0, falls: 0, spent: 0, cards: 0, rooms: 0, schemes: 0, greed: 0, deaths: [] } };
  if (grim(S, 9)) for (const h of S.heroes) { h.wounds = 1; h.deck.push('blessure'); }
  S.bearer = Math.max(0, S.heroes.findIndex((h) => h.cls !== 'nyra'));
  S.floor = haunt(S, makeFloor(S));
  S.pool = shuffle(S, Object.keys(RELICS));
  S.events = shuffle(S, [...FLOORS[1].events]);
  S.scheme = scheme(S); S.next = scheme(S);
  scout(S);
  return S;
}
/** Un Précédent par étage, au plus : il occupe une des salles de combat. */
function haunt(S, f) {
  const i = S.depth - 1;
  if (S.tombs?.[i]) { const r = pick(S, f.rooms.filter((k) => k.type === 'combat')); r.type = 'precedent'; r.tomb = i; }
  return f;
}
const scheme = (S) => { // de préférence un Dessein qui n'est pas déjà à l'œuvre
  const all = Object.keys(SCHEMES).filter((k) => k !== S.scheme && !SCHEMES[k].deep), idle = all.filter((k) => !S.curses[k]);
  return pick(S, idle.length ? idle : all);
};
const scout = (S) => { const all = S.heroes.some((h) => h.relics.includes('cle')); for (const c of doorsOf(S.floor)) { const r = room(S.floor, c); r.seen = true; if (all) r.known = true; } };

/** Applique une action au nom d'un siège. Ne modifie jamais S : renvoie { state, events }. */
export function perform(state, seat, a) {
  const S = structuredClone(state), ev = [];
  S.depth ??= 1; S.floors ??= []; // parties commencées avant l'étage 2
  const mine = (i) => { const H = S.heroes[i]; if (!H || H.seat !== seat) fail('Ce héros n’est pas le tien.'); return H; };
  if (a.t === 'undo') { undo(S, a, mine); return { state: S, events: ev }; }
  ({ map: onMap, combat: onCombat, reward: onReward, loot: onLoot, event: onEvent, grave: onGrave, camp: onCamp, climb: onClimb }[S.phase] ?? (() => fail('L’expédition est terminée.')))(S, ev, a, mine, seat);
  return { state: S, events: ev };
}

/** Reprendre son choix, tant que la table attend encore quelqu'un. */
function undo(S, a, mine) {
  const H = mine(a.h), st = S.step, late = () => fail('Trop tard : tout le monde a choisi.');
  if (S.phase === 'reward') {
    const t = st.took?.[a.h]; if (t === undefined || t === null) late();
    const k = t === 'none' ? -1 : H.deck.lastIndexOf(st.picks[a.h][t]); if (k >= 0) H.deck.splice(k, 1);
    if (k >= 0 && H.gifts && typeof st.from === 'number') { const g = H.gifts.findLastIndex((x) => x.ref === st.picks[a.h][t].replace('+', '')); if (g >= 0) H.gifts.splice(g, 1); }
    st.took[a.h] = null; st.done[a.h] = false;
  } else if ((S.phase === 'event' || S.phase === 'loot') && st.votes[a.h]) st.votes[a.h] = null; else late();
}

// --- Plan de l'étage --------------------------------------------------------------
function onMap(S, ev, a, mine, seat) {
  const f = S.floor;
  if (a.t === 'bearer') { mine(S.bearer); if (!S.heroes[a.h]) fail('Héros inconnu.'); S.bearer = a.h; if (S.wishes) S.wishes[a.h] = null; return; }
  if (a.t === 'wish') { // chacun montre la porte qu'il préfère ; le Porteur reste seul à l'ouvrir
    mine(a.h); if (a.h === S.bearer || !doorsOf(f).includes(a.room)) fail('Avis impossible ici.');
    const w = S.wishes ??= S.heroes.map(() => null); w[a.h] = w[a.h] === a.room ? null : a.room; return;
  }
  if (S.heroes[S.bearer].seat !== seat) fail('Seul le Porteur de la lanterne ouvre les portes.');
  const r = room(f, a.room);
  if (!r || !doorsOf(f).includes(a.room)) fail('Cette salle n’est pas à portée.');
  if (a.t === 'peek') {
    if (r.known) fail('Tu sais déjà ce qu’il y a là.');
    if (S.light < 1) fail('La lanterne est vide.');
    spend(S, ev, 1); r.known = true; menace(S, ev);
    return;
  }
  if (a.t !== 'go') fail('Action inconnue.');
  S.wishes = null;
  f.from = r.doors.find((d) => reached(f).has(d));
  const first = !r.visited;
  f.at = r.c; r.visited = r.known = true;
  if (first) { S.stats.rooms++; if (S.light > 0) spend(S, ev, 1); else darken(S, ev, 2); }
  ev.push({ t: 'enter', type: r.type });
  enter(S, ev, r);
}
/** Le donjon paie son Dessein dès qu'il le peut. Jamais pendant un combat. */
function menace(S, ev) {
  while (S.shadow >= schemeCost(S, S.scheme) && !S.curses[S.scheme]) {
    S.shadow -= schemeCost(S, S.scheme);
    S.stats.schemes++; S.wrath = (S.wrath ?? 0) + 1;
    if (!SCHEMES[S.scheme].now) S.curses[S.scheme] = true;
    ev.push({ t: 'scheme', id: S.scheme, cost: schemeCost(S, S.scheme), wrath: S.wrath });
    if (S.scheme === 'froid') for (const h of S.heroes) h.hp = Math.max(1, h.hp - 4);
    if (S.scheme === 'fievre') for (const h of S.heroes) if (h.wounds < 3) { h.wounds++; h.deck.push('blessure'); }
    if (S.scheme === 'faim') S.light = Math.max(0, S.light - 2);
    S.scheme = S.next; S.next = scheme(S);
    if (S.curses[S.scheme]) S.scheme = scheme(S);
  }
}
/** Budget d'ennemis d'un combat, Meutes comprises. */
const pack = (S, kind) => { const n = heroBudget(S.heroes.length, kind, S.depth); return grim(S, 4) ? Math.round(n * 1.25) : n; };
function fight(S, ev, r, kind) {
  const n = S.heroes.length, foes = r.foes ?? (kind === 'boss' ? FLOORS[S.depth].boss.map((type) => ({ type })) : recruit(S, pack(S, kind), { elite: kind === 'elite' }));
  for (const u of foes) if (u.type === 'revenant') u.soul ??= S.tombs[r.tomb];
  S.phase = 'combat'; S.fight = kind;
  begin(S, ev, { kind, foes, plan: r.plan, flip: r.flip });
}
function enter(S, ev, r) {
  if (S.curses.embuscade && ['brasero', 'evenement', 'coffre', 'bivouac'].includes(r.type)) {
    delete S.curses.embuscade; S.caught = true; S.todo = [{ k: 'room' }];
    ev.push({ t: 'tale', title: 'Embuscade', text: 'La porte claque derrière vous. Ils attendaient, cachés entre les piliers.' });
    return fight(S, ev, r, 'fight');
  }
  if (r.type === 'coffre' && S.curses.faim) {
    delete S.curses.faim; S.todo = [{ k: 'room' }];
    ev.push({ t: 'tale', title: 'Faim des murs', text: 'Le couvercle se soulève avant que vous y touchiez. Des griffes agrippent le bord.' });
    return fight(S, ev, r, 'elite');
  }
  if (r.type === 'precedent') {
    const T = S.tombs[r.tomb]; T.met = true;
    if (r.foes) return fight(S, ev, r, 'precedent');
    if (S.light >= CLEAR) { S.todo = [{ k: 'grave', i: r.tomb }]; return next(S, ev); }
    ev.push({ t: 'tale', title: 'Un pas familier', cls: T.cls, text: `La lanterne éclaire à peine. Quelqu’un marche devant vous, avec la démarche de ${short(T)}. La silhouette s’arrête, se retourne, et ramasse son arme.` });
    return raise(S, ev, r);
  }
  if (r.type === 'combat' || r.type === 'elite') return fight(S, ev, r, r.type === 'elite' ? 'elite' : 'fight');
  if (r.type === 'gardien') return fight(S, ev, r, 'boss');
  arrive(S, ev, r);
}
const short = (T) => T.name.split(' ')[0];
/** En dessous, on ne reconnaît plus un corps d'une silhouette. */
export const CLEAR = 4;
/** Le Précédent se lève. Quelques morts viennent avec lui dès que le groupe est nombreux. */
function raise(S, ev, r) {
  const n = S.heroes.length, band = recruit(S, Math.round(pack(S, 'fight') * 0.4)).slice(0, n > 2 ? 3 : 1);
  r.foes = [{ type: 'revenant', soul: S.tombs[r.tomb] }, ...band];
  fight(S, ev, r, 'precedent');
}
/** Effet propre d'une salle calme. */
function arrive(S, ev, r) {
  r.done = true;
  if (r.type === 'brasero') { gain(S, ev, 4); ev.push({ t: 'tale', title: 'Brasero', text: 'Les cendres sont encore chaudes. Vous récupérez 4 braises.' }); }
  if (r.type === 'coffre') { S.treasure += 2; S.todo.push({ k: 'loot' }); if (S.light <= 2) { S.todo.push({ k: 'loot' }); ev.push({ t: 'tale', title: 'Double fond', text: 'La lanterne éclaire à peine, vous fouillez à tâtons. Sous une planche mal clouée, il y a un second objet.' }); } }
  if (r.type === 'evenement') S.todo.push({ k: 'event', id: S.events.pop() ?? pick(S, FLOORS[S.depth].events) });
  if (r.type === 'bivouac') S.todo.push({ k: 'camp' });
  next(S, ev);
}
/** Passe à l'étape suivante, ou rend la main au Porteur. */
function next(S, ev) {
  const t = S.todo.shift();
  S.step = null;
  if (!t) { S.phase = 'map'; menace(S, ev); scout(S); return; }
  if (t.k === 'room') return arrive(S, ev, room(S.floor, S.floor.at));
  if (t.k === 'reward') { S.phase = 'reward'; S.step = { title: t.title ?? 'Une carte à emporter', from: t.from ?? null, picks: t.picks ?? S.heroes.map((h) => offer(S, h.cls)), done: S.heroes.map(() => false) }; for (const [i, p] of S.step.picks.entries()) if (!p?.length) S.step.done[i] = true; if (S.step.done.every(Boolean)) next(S, ev); return; }
  if (t.k === 'loot') { const id = S.pool.pop(); if (!id) return next(S, ev); S.phase = 'loot'; S.step = { relic: id, votes: S.heroes.map(() => null) }; return; }
  if (t.k === 'event') { S.phase = 'event'; S.step = { id: t.id, votes: S.heroes.map(() => null) }; return; }
  if (t.k === 'grave') { const T = S.tombs[t.i], own = [...new Set(T.deck)].filter((c) => !['base', 'wound'].includes(card(c).rar)), rest = [...new Set(T.deck)].filter((c) => card(c).cls && !own.includes(c)); S.phase = 'grave'; S.step = { i: t.i, cards: [...shuffle(S, own), ...shuffle(S, rest)].slice(0, 3), wishes: S.heroes.map(() => null) }; return; }
  if (t.k === 'camp') { S.phase = 'camp'; S.step = { acted: S.heroes.map(() => 0), ready: S.heroes.map(() => false) }; return; }
  if (t.k === 'sun') return fight(S, ev, S.floor.rooms[0], 'boss');
  if (t.k === 'climb') { S.phase = 'climb'; S.step = { down: !S.rising && (S.depth < DEEPEST || !!S.deep), wishes: S.heroes.map(() => null) }; }
}

// --- Combat -------------------------------------------------------------------------
function onCombat(S, ev, a, mine) {
  mine(a.h);
  act(S, ev, unit(S.combat, `h${a.h}`), a);
  if (S.combat.over) finish(S, ev);
}
function finish(S, ev) {
  const C = S.combat, r = room(S.floor, S.floor.at), how = C.over;
  for (const u of C.units) if (u.side === 'hero') S.heroes[u.h].hp = Math.max(1, u.hp);
  if (C.lantern.on) S.bearer = unit(C, C.lantern.on).h;
  const left = foesOf(C).map(({ type, trait, hp, soul }) => ({ type, trait, hp, ...(soul ? { soul } : {}) }));
  for (const h of S.heroes) if (h.dead && !h.buried) { h.buried = true; S.stats.deaths.push({ name: h.name, cls: h.cls, where: lair(r.type, S.depth).name }); bury(S, h, r); }
  const risen = C.sun !== undefined ? { day: day(C), names: C.units.filter((u) => u.soul).map((u) => ({ name: u.soul.name, player: u.soul.player, cls: u.soul.cls, ally: !!u.ally })) } : null;
  S.combat = null;
  if (risen && how === 'won') { S.treasure += 6 * S.depth; S.dawn = risen; for (const h of S.heroes) h.dead = false; return end(S, ev, true); } // plus personne ne reste en bas
  if (how === 'lost' || (C.kind === 'ascent' && !S.floors.length)) { if (how === 'lost') { for (const h of S.heroes) if (!h.buried) bury(S, h, r); const T = S.tombs?.[r.tomb]; if (T && C.kind === 'precedent') T.won = true; } return end(S, ev, how !== 'lost'); }
  if (C.kind === 'ascent') { // un étage de remonté, il en reste
    S.depth--; S.floor = S.floors.pop(); S.todo = [{ k: 'climb' }];
    S.heroes = S.heroes.map((h) => (h.dead ? rescue(S, ev, h) : { ...h, hp: Math.min(h.max, h.hp + 6) }));
    return next(S, ev);
  }
  const heritage = S.heroes.map((h) => h.dead && h.deck.filter((c) => !['base', 'wound'].includes(card(c).rar))).filter(Boolean).flat();
  if (heritage.length && S.heroes.some((h) => !h.dead)) S.todo.unshift({ k: 'reward', title: 'Un sac abandonné', picks: S.heroes.map((h) => (h.dead ? [] : shuffle(S, [...new Set(heritage)]).filter((c) => !card(c).cls || card(c).cls === h.cls).slice(0, 3))) });
  S.heroes = S.heroes.map((h) => (h.dead ? rescue(S, ev, h) : h));
  if (how === 'fled') {
    r.foes = left; S.floor.at = S.floor.from; S.todo = S.todo.filter((t) => t.title);
    ev.push({ t: 'tale', title: 'Fuite', text: 'Vous claquez la porte et vous la calez. Les ennemis restent dans la salle, avec les blessures que vous leur avez faites.' });
    return next(S, ev);
  }
  r.foes = null;
  const kind = C.kind;
  S.treasure += { fight: 1, precedent: 3, elite: 3, boss: 6 }[kind] * S.depth;
  if (kind === 'boss') { gain(S, ev, S.depth >= DEEPEST ? LIGHT : 3); r.done = true; S.todo.push({ k: 'reward', title: 'Ce que gardait le gardien', picks: S.heroes.map((h) => trophy(S, h)) }, { k: 'loot' }, { k: 'climb' }); } else {
    const then = S.todo.splice(0).filter((t) => t.title || t.k === 'room');
    S.todo.push(...then.filter((t) => t.title), { k: 'reward' }, ...(kind === 'elite' && r.type === 'elite' ? [{ k: 'loot' }] : []), ...then.filter((t) => t.k === 'room'));
    if (['combat', 'elite'].includes(r.type)) { r.done = true; r.fought = true; }
    if (kind === 'precedent') {
      const T = S.tombs[r.tomb], cards = [...new Set(T.deck)].filter((c) => card(c).cls); T.rested = T.beaten = r.done = r.fought = true;
      const k = S.todo.find((t) => t.k === 'reward' && !t.title); Object.assign(k, { title: `Les cartes de ${short(T)}`, from: r.tomb, picks: S.heroes.map(() => shuffle(S, [...cards]).slice(0, 3)) });
      ev.push({ t: 'tale', title: 'La silhouette s’assoit', cls: T.cls, text: `${short(T)} pose son arme contre le mur, puis s’assoit à côté. Son sac est ouvert. Vous y prenez ce que vous savez utiliser, et vous lui laissez la couverture.` });
    }
  }
  next(S, ev);
}
/** Un mort est remplacé par le rescapé d'une expédition plus ancienne. */
function rescue(S, ev, h) {
  const free = Object.keys(HEROES).filter((c) => !S.heroes.some((o) => o.cls === c));
  const cls = free.length ? pick(S, free) : h.cls;
  const H = { player: h.player ?? '', ...newHero(h.seat, cls, free.length ? HEROES[cls].name : pick(S, ['Aubin', 'Ysoline', 'Gaspard', 'Perrine', 'Lubin', 'Aliénor'])), grudge: h.grudge };
  for (const id of h.relics) S.pool.unshift(id);
  ev.push({ t: 'tale', title: 'Un rescapé', text: `Il faut laisser le corps de ${h.name} sur place. Plus loin, quelqu’un appelle à voix basse : ${H.name} se cache là depuis une autre expédition, et se joint à vous.` });
  return H;
}
/** Après un gardien : la première carte est toujours une épique ou une légendaire du héros, de préférence une qu'il n'a pas. */
function trophy(S, h) {
  const grand = findable(h.cls).filter((c) => c.cls && ['epique', 'legendaire'].includes(c.rar)).map((c) => c.id), fresh = grand.filter((id) => !h.deck.some((r) => r.replace('+', '') === id)), first = pick(S, fresh.length ? fresh : grand);
  return [first, ...offer(S, h.cls).filter((id) => id !== first)].slice(0, 3);
}
function offer(S, cls, rars = null) {
  const all = findable(cls).filter((c) => !rars || rars.includes(c.rar)), out = [];
  while (out.length < 3) {
    const left = all.filter((c) => !out.includes(c.id)), pool = (left.length ? left : findable(cls).filter((c) => !out.includes(c.id))).map((c) => [c.id, WEIGHT[c.rar] * (c.cls ? 2.2 : 1)]);
    let x = rand(S) * pool.reduce((s, [, w]) => s + w, 0);
    out.push(pool.find(([, w]) => (x -= w) < 0)?.[0] ?? pool[0][0]);
  }
  return out;
}

// --- Récompenses ------------------------------------------------------------------------
function onReward(S, ev, a, mine) {
  const H = mine(a.h), p = S.step.picks[a.h];
  if (a.t !== 'take' || S.step.done[a.h]) fail('Ce choix est déjà fait.');
  if (a.i !== null) { if (!p[a.i]) fail('Carte inconnue.'); H.deck.push(p[a.i]); if (S.step.from !== null && S.step.from !== undefined) sign(S, H, p[a.i], S.step.from); }
  S.step.done[a.h] = true; (S.step.took ??= S.heroes.map(() => null))[a.h] = a.i ?? 'none';
  if (S.step.done.every(Boolean)) next(S, ev);
}
export const canNeed = (S, h, id) => RELICS[id].aff.includes(S.heroes[h].cls);
function onLoot(S, ev, a, mine, seat) {
  const id = S.step.relic, v = S.step.votes;
  if (S.solo && a.t === 'give') { give(S, ev, a.h, id, { mode: 'give', rolls: [] }); return next(S, ev); }
  mine(a.h);
  if (a.t !== 'loot' || !['need', 'greed', 'pass'].includes(a.v)) fail('Choix inconnu.');
  if (v[a.h]) fail('Ton choix est déjà fait.');
  if (a.v === 'need' && !canNeed(S, a.h, id)) fail('Besoin est réservé aux héros en affinité avec l’objet.');
  v[a.h] = a.v;
  if (v.some((x) => !x)) return;
  if (v.includes('greed')) S.stats.greed = (S.stats.greed ?? 0) + (v.includes('need') ? 0 : 1);
  const mode = v.includes('need') ? 'need' : v.includes('greed') ? 'greed' : null;
  if (!mode) { S.treasure++; ev.push({ t: 'loot', relic: id, votes: v, mode, rolls: [], winner: null }); return next(S, ev); }
  // D20 + Rancune ; on relance entre ex æquo.
  const first = v.flatMap((x, i) => (x === mode ? [i] : [])), rolls = [];
  let run = first;
  while (run.length > 1) {
    const r = run.map((h) => { const d = 1 + int(S, 20), g = rolls.length ? 0 : S.heroes[h].grudge * 2; return { h, d, g, sum: d + g }; });
    rolls.push(r);
    const top = Math.max(...r.map((x) => x.sum));
    run = r.filter((x) => x.sum === top).map((x) => x.h);
  }
  for (const h of first) if (h !== run[0]) S.heroes[h].grudge++;
  if (first.length > 1) S.heroes[run[0]].grudge = 0;
  give(S, ev, run[0], id, { mode, rolls, votes: v });
  if (mode === 'greed') darken(S, ev, 1);
  next(S, ev);
}
function give(S, ev, h, id, info) {
  const H = S.heroes[h];
  if (!H) fail('Héros inconnu.');
  if (H.relics.length >= 3) S.pool.unshift(H.relics.shift());
  H.relics.push(id);
  if (id === 'gant') { H.max += 4; H.hp += 4; }
  ev.push({ t: 'loot', relic: id, winner: h, ...info });
}

// --- Événements ----------------------------------------------------------------------------
function onEvent(S, ev, a, mine) {
  const E = EVENTS[S.step.id], v = S.step.votes;
  if (a.t === 'wish') { // un avis, visible de tous : il ne décide de rien, et se change ou se retire à volonté
    mine(a.h); if (E.secret || a.h === S.bearer || !E.options.some(([k]) => k === a.v)) fail('Avis impossible ici.');
    const w = S.step.wishes ??= S.heroes.map(() => null); w[a.h] = w[a.h] === a.v ? null : a.v; return;
  }
  if (a.t !== 'choose' || !E.options.some(([k]) => k === a.v)) fail('Choix inconnu.');
  if (E.secret) { mine(a.h); if (v[a.h]) fail('Ton choix est déjà fait.'); v[a.h] = a.v; if (v.some((x) => !x)) return; } else mine(S.bearer);
  const who = (k) => v.flatMap((x, i) => (x === k ? [i] : [])), names = (l) => l.map((i) => S.heroes[i].name.split(' ')[0]).join(', ').replace(/, ([^,]+)$/, ' et $1');
  const tale = (text) => ev.push({ t: 'tale', title: E.name, text, votes: E.secret ? v.map((k) => E.options.find(([o]) => o === k)[1]) : null });
  const heal = (h, n) => { h.hp = Math.min(h.max, h.hp + n); };
  if (S.step.id === 'puits') {
    const l = who('jeter');
    for (const i of l) { const d = S.heroes[i].deck, j = d.findIndex((c) => c === 'frapper' || c === 'parer'); if (j >= 0) d.splice(j, 1); }
    if (!l.length) tale('Vous ne jetez rien. La voix reprend la liste au début.');
    else if (l.length === 1) { S.todo.unshift({ k: 'reward', title: 'Le puits répond', picks: S.heroes.map((h, i) => (i === l[0] ? shuffle(S, findable(h.cls).filter((c) => ['epique', 'legendaire'].includes(c.rar)).map((c) => c.id)).slice(0, 2) : [])) }); tale(`${names(l)} jette une carte dans le puits. Le seau remonte, bien plus lourd qu’avant.`); } else { S.todo.unshift({ k: 'reward', title: 'Le puits répond', picks: S.heroes.map((h, i) => (l.includes(i) ? offer(S, h.cls).filter((c) => CARDS[c].rar !== 'legendaire') : [])) }); tale(`${names(l)} jettent une carte dans le puits. Le seau remonte avec de quoi les remplacer.`); }
  }
  if (S.step.id === 'table') {
    const l = who('manger'), j = who('jeuner');
    for (const i of l) heal(S.heroes[i], 8);
    if (!j.length) { darken(S, ev, 4); tale('Tout le monde mange. Quand vous relevez la tête, la moitié des bougies sont éteintes. Le donjon gagne 4 ombres.'); } else if (j.length === 1) { gain(S, ev, 1); tale(`${names(j)} ne touche à rien et soulève son assiette. Dessous, une braise encore rouge.`); } else tale(l.length ? `${names(l)} ${l.length > 1 ? 'mangent et reprennent' : 'mange et reprend'} des forces. Les autres surveillent la porte.` : 'Personne ne mange. Vous repartez le ventre vide.');
  }
  if (S.step.id === 'morts') {
    if (a.v === 'fouiller') { darken(S, ev, 3); S.todo.unshift({ k: 'loot' }); tale('Au fond d’un sac, un objet enveloppé dans un linge. Le donjon gagne 3 ombres.'); } else {
      for (const h of S.heroes) { const j = h.deck.indexOf('blessure'); if (j >= 0) { h.deck.splice(j, 1); h.wounds--; } else heal(h, 5); }
      tale('Vous leur fermez les yeux et vous lisez leurs noms dans le carnet. Puis vous dormez un peu, à côté d’eux.');
    }
  }
  if (S.step.id === 'confession') {
    const l = who('avouer'), told = [];
    for (const i of l) { const h = S.heroes[i], c = shuffle(S, h.deck.flatMap((r, k) => (r.endsWith('+') || card(r).dead ? [] : [k])))[0]; h.hp = Math.max(1, h.hp - 4); if (c !== undefined) { told.push(`${h.name.split(' ')[0]} affûte ${card(h.deck[c]).name}`); h.deck[c] += '+'; } }
    if (!l.length) darken(S, ev, 4);
    tale(l.length ? `Le volet se referme. ${told.join(', ')}.` : 'Vous vous taisez. Derrière la grille, une plume gratte longtemps. Le donjon gagne 4 ombres.');
  }
  if (S.step.id === 'tronc') {
    if (a.v === 'donner') { if (S.light < 2) fail('Il faut 2 braises.'); spend(S, ev, 2); S.todo.unshift({ k: 'reward', title: 'La main s’ouvre', picks: S.heroes.map((h) => offer(S, h.cls, ['rare', 'epique', 'legendaire'])) }); tale('Les deux braises disparaissent dans la fente. Le bronze grince, et la paume se retourne.'); } else { darken(S, ev, 4); S.todo.unshift({ k: 'loot' }); tale('Le couvercle cède au troisième coup. Les doigts de bronze se referment une seconde trop tard. Le donjon gagne 4 ombres.'); }
  }
  if (S.step.id === 'enfant') {
    if (a.v === 'prendre') { gain(S, ev, 4); darken(S, ev, 3); tale('Il ne se débat pas. Quand vous vous retournez, le banc est vide. La lanterne gagne 4 braises, le donjon 3 ombres.'); } else {
      for (const h of S.heroes) heal(h, 6);
      for (const r of S.floor.rooms) r.seen = r.known = true;
      tale('Il marche devant vous, dit ce qu’il y a derrière chaque porte, et partage son pain. Au dernier pilier, il souffle sa bougie et s’en va.');
    }
  }
  if (S.step.id === 'marchand') {
    if (a.v === 'payer') { if (S.light < 2) fail('Il faut 2 braises.'); spend(S, ev, 2); S.todo.unshift({ k: 'loot' }); tale('Les braises disparaissent sous la couverture. On vous tend un objet, emballé dans une page de livre.'); } else {
      const lost = [];
      for (const h of S.heroes) { const j = shuffle(S, h.deck.flatMap((c, k) => (['base', 'wound'].includes(card(c).rar) ? [] : [k])))[0]; if (j !== undefined) lost.push(`${h.name.split(' ')[0]} oublie ${card(h.deck.splice(j, 1)[0]).name}`); }
      S.todo.unshift({ k: 'loot' }, { k: 'loot' }); tale(`Le geste part, et vous cherchez un moment ce qui vous manque.${lost.length ? ` ${lost.join(', ')}.` : ''}`);
    }
  }
  if (S.step.id === 'creuset') {
    const l = who('tremper'), told = [];
    for (const i of l) { const h = S.heroes[i]; h.hp = Math.max(1, h.hp - 5); for (const c of shuffle(S, h.deck.flatMap((r, k) => (r.endsWith('+') || card(r).dead ? [] : [k]))).slice(0, 2)) { told.push(card(h.deck[c]).name); h.deck[c] += '+'; } }
    if (l.length === S.heroes.length) darken(S, ev, 4);
    tale(!l.length ? 'Personne n’approche. La surface se ride encore un moment, puis elle se calme.' : `${names(l)} ${l.length > 1 ? 'plongent leurs armes' : 'plonge ses armes'} dans le métal. Affûtées : ${told.join(', ')}.${l.length === S.heroes.length ? ' Personne ne tenait le creuset, et il a débordé. Le donjon gagne 4 ombres.' : ''}`);
  }
  if (S.step.id === 'cloche') {
    if (a.v === 'sonner') { S.shadow = 0; S.curses.embuscade = true; tale('Le son descend très bas. Les coups de marteau s’arrêtent partout à la fois. Puis des sabots se mettent en marche. Le donjon n’a plus une ombre en réserve.'); } else { for (const h of S.heroes) heal(h, 8); darken(S, ev, 3); tale('Les draps sentent le savon. À votre réveil, quelqu’un a aligné vos chaussures avec les sabots. Le donjon gagne 3 ombres.'); }
  }
  next(S, ev);
}

// --- Précédents ------------------------------------------------------------------------------
/** Écrit la mort d'un héros : de quoi le retrouver dans une autre expédition. */
function bury(S, h, r) {
  h.buried = true; S.graves ??= [];
  S.graves.push({ id: `${(S.seed >>> 0).toString(36)}-${S.graves.length}`, seat: h.seat, cls: h.cls, name: h.name, player: h.player ?? '', deck: h.deck.filter((c) => !card(c).dead), depth: S.depth, where: lair(r.type, S.depth).name, by: h.left ? 'la herse, refermée' : h.by ?? null, last: h.last ?? null });
}
/** Une carte reprise à un Précédent garde son nom. */
function sign(S, H, ref, i) { const T = S.tombs[i]; (H.gifts ??= []).push({ ref: ref.replace('+', ''), from: T.player || short(T) }); }
function onGrave(S, ev, a, mine) {
  const st = S.step, T = S.tombs[st.i], r = room(S.floor, S.floor.at);
  if (!['prendre', 'veiller', 'reveiller'].includes(a.v)) fail('Choix inconnu.');
  if (a.t === 'wish') { mine(a.h); if (a.h === S.bearer) fail('Tu portes la lanterne : c’est toi qui décides.'); st.wishes[a.h] = st.wishes[a.h] === a.v ? null : a.v; return; }
  if (a.t !== 'grave') fail('Action inconnue.');
  mine(S.bearer);
  if (a.v === 'prendre') {
    const H = S.heroes[a.to], ref = st.cards[a.i];
    if (!H) fail('Héros inconnu.'); if (!ref) fail('Carte inconnue.');
    H.deck.push(ref); sign(S, H, ref, st.i); T.robbed = true; r.done = true; darken(S, ev, 3);
    ev.push({ t: 'tale', title: 'Une carte en moins', cls: T.cls, text: `Il faut desserrer les doigts un par un. ${H.name.split(' ')[0]} range « ${card(ref).name} » avec les siennes. Le donjon gagne 3 ombres.` });
    return next(S, ev);
  }
  if (a.v === 'veiller') {
    if (S.light < 1) fail('La lanterne est vide.');
    spend(S, ev, 1); T.rested = true; r.done = true; S.ward = { name: short(T) };
    for (const h of S.heroes) h.hp = Math.min(h.max, h.hp + 5);
    ev.push({ t: 'tale', title: 'La veillée', cls: T.cls, text: `Vous posez une braise près de ${short(T)} et vous restez jusqu’à ce qu’elle noircisse. En partant, vous êtes un de plus à marcher. Personne ne se retourne pour compter.` });
    return next(S, ev);
  }
  ev.push({ t: 'tale', title: 'Debout', cls: T.cls, text: `Vous dites son nom tout haut. ${short(T)} ouvre les yeux, et ne vous reconnaît pas.` });
  S.todo = []; S.step = null; raise(S, ev, r);
}

// --- Bivouac ----------------------------------------------------------------------------------
function onCamp(S, ev, a, mine) {
  const st = S.step, H = mine(a.h);
  if (a.t === 'leave') { st.ready[a.h] = a.v !== false; if (st.ready.every(Boolean)) next(S, ev); return; }
  if (st.ready[a.h]) fail('Tu es déjà prêt à partir.');
  if (st.acted[a.h] > 0 && S.light < 1) fail('La lanterne est vide.');
  if (a.t === 'watch' && S.depth === SUNBED) fail('Le donjon n’a plus qu’une idée.');
  if (a.t === 'rest') { const T = S.heroes[a.to]; if (!T) fail('Héros inconnu.'); if (T.hp >= T.max) fail('Ce héros est déjà en pleine forme.'); T.hp = Math.min(T.max, T.hp + campHeal(S)); } else if (a.t === 'hone') {
    if (!H.deck[a.i] || H.deck[a.i].endsWith('+') || card(H.deck[a.i]).dead) fail('Cette carte ne s’affûte pas.');
    H.deck[a.i] += '+';
  } else if (a.t === 'forget') {
    if (H.deck.length <= 8) fail('Un deck garde au moins 8 cartes.');
    if (H.deck[a.i] === undefined) fail('Carte inconnue.');
    if (H.deck.splice(a.i, 1)[0] === 'blessure') H.wounds--;
  } else if (a.t === 'watch') { S.scheme = S.next; S.next = scheme(S); } else fail('Action inconnue.');
  if (st.acted[a.h]++ > 0) spend(S, ev, 1);
  ev.push({ t: 'camp', h: a.h, what: a.t });
}

// --- La Remontée --------------------------------------------------------------------------------
function onClimb(S, ev, a, mine) {
  const st = S.step;
  if (a.t === 'wish') { mine(a.h); if (!st.down || a.h === S.bearer || !['climb', 'descend'].includes(a.v)) fail('Avis impossible ici.'); st.wishes[a.h] = st.wishes[a.h] === a.v ? null : a.v; return; }
  mine(S.bearer);
  if (a.t === 'descend') { if (!st.down) fail('L’escalier s’arrête ici.'); return S.depth === DEEPEST ? sink(S, ev) : descend(S, ev); }
  if (a.t !== 'climb') fail('Action inconnue.');
  S.rising = true;
  const fled = S.floor.rooms.filter((r) => r.foes), r = fled.length ? pick(S, fled) : pick(S, S.floor.rooms.filter((k) => k.fought).concat(S.floor.rooms.find((k) => k.type === 'combat')));
  const hunters = recruit(S, pack(S, 'ascent') + Math.floor(S.shadow / 2)).filter((f) => f.type !== 'portebraise');
  S.shadow = 0;
  S.floor.at = r.c; S.phase = 'combat'; S.step = null;
  ev.push({ t: 'tale', title: 'La Remontée', text: fled.length ? 'Vous repassez par la salle que vous aviez fuie. Ils y sont encore, et d’autres les ont rejoints. Au fond, la herse est baissée.' : 'Vous aviez vidé cette salle. Entre-temps, d’autres sont arrivés. Au fond, la herse est baissée.' });
  begin(S, ev, { kind: 'ascent', foes: [...(r.foes ?? []), ...hunters], plan: r.plan, flip: r.flip });
}
/** Un étage plus bas. Celui qu'on quitte reste en l'état : on y repassera en remontant. */
function descend(S, ev) {
  S.floors.push(S.floor); S.depth++; S.wrath = 0; S.deepest = S.depth - 1; S.floor = haunt(S, makeFloor(S)); S.events = shuffle(S, [...FLOORS[S.depth].events]);
  for (const h of S.heroes) h.hp = Math.min(h.max, h.hp + Math.ceil(h.max / 3));
  S.step = S.wishes = null; S.phase = 'map';
  ev.push({ t: 'tale', title: FLOORS[S.depth].name, text: FLOORS[S.depth].arrive });
  menace(S, ev); scout(S);
}
/** Par le trou de l'Allumeur : un dernier feu, puis le lit du soleil. Ni carte, ni Remontée. */
function sink(S, ev) {
  S.floors.push(S.floor); S.depth = SUNBED; S.deepest = SUNBED - 1;
  S.floor = { at: 0, from: 0, rooms: [{ c: 0, type: 'gardien', doors: [], main: 0, plan: 0, flip: false, seen: true, known: true, visited: true, done: false, foes: null }] };
  for (const h of S.heroes) h.hp = Math.min(h.max, h.hp + Math.ceil(h.max / 3));
  Object.assign(S, { wishes: null, curses: {}, scheme: 'rappel', next: 'rappel', shadow: Math.min(S.shadow, 2), souls: mourners(S), todo: [{ k: 'camp' }, { k: 'sun' }] });
  ev.push({ t: 'tale', title: FLOORS[SUNBED].name, text: FLOORS[SUNBED].arrive });
  next(S, ev);
}
function end(S, ev, won) {
  S.phase = 'end'; S.step = null;
  const kin = new Set([...(S.kin ?? []), ...(S.tombs ?? []), ...(S.graves ?? [])].map((g) => g.id)).size;
  S.ended = { gloom: S.gloom ?? 0, won, dawn: S.dawn ? { ...S.dawn, kin } : null, depth: 1 + Math.max(S.floors.length, S.deepest ?? 0), treasure: won ? S.treasure + S.light : Math.floor(S.treasure / 2), light: S.light, lost: S.heroes.filter((h) => h.dead).map((h) => h.name),
    graves: S.dawn ? [] : S.graves ?? [], tombs: (S.tombs ?? []).map(({ id, name, cls, player, met, rested, robbed, beaten, won: victor }) => ({ id, name, cls, player, met, rested, robbed, beaten, won: victor })) };
  ev.push({ t: 'end', won });
}
